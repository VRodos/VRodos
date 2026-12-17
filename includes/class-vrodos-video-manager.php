<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-vrodos-video-optimizer.php';

/** One WP-Cron job for a private upload or a connector-provided source. */
final class VRodos_Video_Manager {
	public const JOB = '_vrodos_video_job';
	public const SOURCE = '_vrodos_video_source';
	public const PLAY = 'vrodos_asset3d_video';
	private const EVENT = 'vrodos_prepare_video';

	public static function register_hooks(): void {
		add_action( self::EVENT, [ self::class, 'process' ], 10, 2 );
	}

	/** Read-only. Never start a download or alter the active source during inventory. */
	public static function existing_plan( int $asset ): array {
		$job = get_post_meta( $asset, self::JOB, true );
		$state = $job['state'] ?? '';
		if ( in_array( $state, [ 'running', 'queued' ], true ) ) {
			return [ 'status' => ucfirst( $state ) ];
		}
		$play = (string) get_post_meta( $asset, self::PLAY, true );
		$original = (int) get_post_meta( $asset, self::SOURCE, true );
		$retry = 'failed' === $state ? ' (retry) ' . ( $job['error'] ?? '' ) : '';
		if ( self::has_playback( $asset ) ) {
			return [ 'status' => 'Optimized' . ( $retry ? ' (last replacement failed)' : '' ) ];
		}
		if ( ctype_digit( $play ) ) {
			$source = $original ?: (int) $play;
			if ( self::owned_source( $asset, $source ) && ( ! $original || $source === (int) $play
				|| ( VRodos_Storage_Manager::attachment_is_owned_by( (int) $play, 'asset', $asset )
					&& VRodos_Storage_Manager::attachment_has_role( (int) $play, 'derivatives' ) ) ) ) {
				return [ 'status' => 'Local' . $retry, 'source' => $source, 'key' => '' ];
			}
			return [ 'status' => 'Check local source or ownership' ];
		}
		$key = (string) apply_filters( 'vrodos_existing_video_key', '', $asset, $play );
		if ( '' !== $key ) {
			return [ 'status' => 'Immerse' . $retry, 'source' => 0, 'key' => $key ];
		}
		return [ 'status' => '' === $play ? 'Missing source' : 'Unverified external source' ];
	}

	public static function queue( int $asset, int $source, string $import_key = '', bool $existing = false ): bool|WP_Error {
		if ( 'vrodos_asset3d' !== get_post_type( $asset ) || ( $source ? ! self::owned_source( $asset, $source ) : '' === $import_key ) ) {
			return new WP_Error( 'invalid_video', 'The video source is missing or belongs to another asset.' );
		}
		$old = get_post_meta( $asset, self::JOB, true );
		if ( $existing ) {
			$plan = self::existing_plan( $asset );
			if ( ( $plan['source'] ?? null ) !== $source || $plan['key'] !== $import_key ) {
				return new WP_Error( 'changed_video', 'The video has changed since the preview.' );
			}
		}
		if ( $import_key && ( $old['key'] ?? '' ) === $import_key ) {
			$state = $old['state'] ?? '';
			if ( 'ready' === $state && self::has_playback( $asset ) && self::owned_source( $asset, (int) get_post_meta( $asset, self::SOURCE, true ) ) ) {
				return true;
			}
			if ( ( 'queued' === $state && wp_next_scheduled( self::EVENT, [ $asset, $old['token'] ] ) )
				|| ( 'running' === $state && time() - $old['started'] < 3900 ) ) {
				return true;
			}
		}
		$token = wp_generate_uuid4();
		$job = [ 'token' => $token, 'state' => 'queued', 'source' => $source, 'key' => $import_key, 'existing' => $existing ];
		if ( $existing ) {
			$job['active'] = (string) get_post_meta( $asset, self::PLAY, true );
		}
		if ( ! update_post_meta( $asset, self::JOB, $job ) ) {
			self::release( $asset, $source );
			return new WP_Error( 'video_job', 'Could not save the video job.' );
		}
		if ( 'queued' === ( $old['state'] ?? '' ) ) {
			wp_clear_scheduled_hook( self::EVENT, [ $asset, $old['token'] ] );
			self::release( $asset, (int) $old['source'] );
		}
		$scheduled = wp_schedule_single_event( time(), self::EVENT, [ $asset, $token ], true );
		if ( is_wp_error( $scheduled ) || ! $scheduled ) {
			self::release( $asset, $source );
			update_post_meta( $asset, self::JOB, [ 'state' => 'failed', 'error' => 'Could not schedule video processing.' ], $job );
			return new WP_Error( 'video_schedule', 'Could not schedule video processing.' );
		}
		return true;
	}

	private static function owned_source( int $asset, int $id ): bool {
		return $id > 0 && VRodos_Storage_Manager::attachment_is_owned_by( $id, 'asset', $asset )
			&& VRodos_Storage_Manager::attachment_has_role( $id, 'source' )
			&& str_starts_with( (string) get_post_mime_type( $id ), 'video/' )
			&& is_readable( (string) get_attached_file( $id, true ) );
	}

	private static function has_playback( int $asset ): bool {
		$id = (int) get_post_meta( $asset, self::PLAY, true );
		return $id > 0 && VRodos_Storage_Manager::attachment_is_owned_by( $id, 'asset', $asset )
			&& VRodos_Storage_Manager::attachment_has_role( $id, 'derivatives' )
			&& is_readable( (string) get_attached_file( $id, true ) );
	}

	private static function release( int $asset, int $id ): void {
		if ( $id > 0 ) {
			VRodos_Storage_Manager::delete_unreferenced_attachment_if_owned_by( $id, 'asset', $asset );
		}
	}

	public static function process( int $asset, string $token ): void {
		$job = get_post_meta( $asset, self::JOB, true );
		if ( ( $job['token'] ?? '' ) !== $token || 'queued' !== ( $job['state'] ?? '' ) ) {
			return;
		}
		$running = array_merge( $job, [ 'state' => 'running', 'started' => time() ] );
		// The reference scheduler bounds one run of all due events to 30 minutes.
		// Leave room for a download, encode and verification, then yield to the next tick.
		if ( time() - (int) ( $_SERVER['REQUEST_TIME'] ?? time() ) > 600
			&& true === wp_schedule_single_event( time() + 60, self::EVENT, [ $asset, $token ], true ) ) {
			return;
		}
		if ( ! update_post_meta( $asset, self::JOB, $running, $job ) ) {
			return;
		}
		$source = $job['source'];
		$play = $poster = 0;
		$dir = '';
		try {
			$existing = ! empty( $job['existing'] );
			$active = get_post_meta( $asset, self::PLAY, true );
			if ( $existing && ( (string) $active !== $job['active'] || ! has_term( 'video', 'vrodos_asset3d_cat', $asset )
				|| ( $source && $source !== (int) $active && $source !== (int) get_post_meta( $asset, self::SOURCE, true ) )
				|| ( ! $source && $job['key'] !== apply_filters( 'vrodos_existing_video_key', '', $asset, (string) $active ) ) ) ) {
				throw new RuntimeException( 'The existing video changed. Refresh the inventory.' );
			}
			if ( ! $source ) {
				$source = (int) apply_filters( 'vrodos_import_video_source', 0, $asset, $job['key'] );
			}
			if ( ! self::owned_source( $asset, $source ) ) {
				throw new RuntimeException( 'Cannot read the private video. Retry the upload or import.' );
			}
			$path = get_attached_file( $source, true );
			$hash = hash_file( 'sha256', $path );
			$previous = get_post_meta( $asset, '_vrodos_video_metrics', true );
			if ( $hash && ( $previous['sha256'] ?? '' ) === $hash && self::has_playback( $asset )
				&& self::owned_source( $asset, (int) get_post_meta( $asset, self::SOURCE, true ) ) ) {
				self::ready( $asset, $running );
				return;
			}
			$dir = VRodos_Storage_Manager::temporary_directory( 'video' );
			if ( is_wp_error( $dir ) ) {
				throw new RuntimeException( 'Cannot prepare private video storage.' );
			}
			$metrics = VRodos_Video_Optimizer::prepare( $path, $dir );
			$keep_poster = $existing && ( get_post_meta( $asset, 'vrodos_asset3d_screenimage', true ) || get_post_thumbnail_id( $asset ) );
			if ( ! $keep_poster ) {
				VRodos_Video_Optimizer::thumbnail( $dir );
				$poster = self::store( $asset, $dir . 'poster.jpg', 'image/jpeg', 'previews' );
			}
			$play = self::store( $asset, $dir . 'play.mp4', 'video/mp4', 'derivatives' );
			// A replacement or asset deletion while FFmpeg ran invalidates this result.
			wp_cache_delete( $asset, 'post_meta' );
			if ( get_post_meta( $asset, self::JOB, true ) !== $running || ! self::owned_source( $asset, $source ) ) {
				return;
			}
			if ( $existing && $active !== get_post_meta( $asset, self::PLAY, true ) ) {
				throw new RuntimeException( 'The active video changed during processing.' );
			}
			$refs = [ self::SOURCE => $source, self::PLAY => $play ];
			if ( $poster ) {
				$refs['vrodos_asset3d_screenimage'] = $poster;
				$refs['_thumbnail_id'] = $poster;
			}
			$switched = VRodos_Storage_Manager::replace_attachment_reference_map( $asset, 'asset', $refs );
			if ( is_wp_error( $switched ) ) {
				throw new RuntimeException( 'Could not activate the optimized video.' );
			}
			update_post_meta( $asset, '_vrodos_video_metrics', $metrics + [ 'sha256' => $hash ] );
			self::ready( $asset, $running );
		} catch ( Throwable $error ) {
			$message = $error instanceof RuntimeException ? $error->getMessage() : 'Video processing failed. Check the scheduler and FFmpeg installation.';
			if ( update_post_meta( $asset, self::JOB, [ 'state' => 'failed', 'error' => $message ], $running ) ) {
				do_action( 'vrodos_video_failed', $asset, $message );
			}
		} finally {
			foreach ( [ $source, $play, $poster ] as $id ) {
				self::release( $asset, $id );
			}
			if ( is_string( $dir ) && $dir ) {
				foreach ( [ 'play.mp4', 'poster.jpg' ] as $name ) {
					if ( is_file( $dir . $name ) ) {
						wp_delete_file( $dir . $name );
					}
				}
				@rmdir( $dir );
			}
		}
	}

	private static function ready( int $asset, array $running ): void {
		if ( update_post_meta( $asset, self::JOB, [ 'state' => 'ready', 'key' => $running['key'] ], $running ) ) {
			VRodos_Shared_Repository_Manager::clear_asset_list_cache();
			do_action( 'vrodos_video_ready', $asset, (int) get_post_meta( $asset, self::PLAY, true ) );
		}
	}

	private static function store( int $asset, string $path, string $mime, string $role ): int {
		$id = VRodos_Storage_Manager::import_existing_file( $path, basename( $path ), $mime, $asset, 'asset', $role, 'video' );
		if ( is_wp_error( $id ) ) {
			throw new RuntimeException( 'Could not save optimized video or preview.' );
		}
		return (int) $id;
	}
}
