<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** One active source attachment owns a complete set of private EXR derivatives. */
final class VRodos_Scene_HDRI {
	private const SOURCE = 'vrodos_scene_bg_image';
	private const FILES  = '_vrodos_hdri_files';
	private const JOB    = '_vrodos_hdri_job';
	private const LIMIT  = 1073741824;
	public const HOOK    = 'vrodos_prepare_scene_hdri';

	private static function store_source( int $scene, string $path, string $name ): int {
		$id = VRodos_Storage_Manager::import_existing_file( $path, $name, 'application/octet-stream', $scene, 'scene', 'backgrounds' );
		if ( is_wp_error( $id ) ) {
			throw new RuntimeException( $id->get_error_message() );
		}
		return $id;
	}

	/** Stream one unambiguous panorama to a fixed private filename, never unpack the archive. */
	public static function extract( string $path, string $destination ): string {
		if ( ! class_exists( ZipArchive::class ) ) {
			throw new RuntimeException( 'ZIP support is unavailable. Upload the EXR or HDR directly.' );
		}
		$zip = new ZipArchive();
		if ( true !== $zip->open( $path, ZipArchive::RDONLY ) ) {
			throw new RuntimeException( 'The HDRI ZIP could not be opened.' );
		}
		try {
			if ( $zip->numFiles > 64 ) {
				throw new RuntimeException( 'Choose a ZIP containing at most 64 entries.' );
			}
			$selected = null;
			for ( $i = 0; $i < $zip->numFiles; $i++ ) {
				$entry = $zip->statIndex( $i );
				$name = str_replace( '\\', '/', $entry['name'] ?? '' );
				if ( ! preg_match( '/\.(exr|hdr)$/i', $name ) || str_starts_with( $name, '__MACOSX/' ) ) {
					continue;
				}
				if ( $selected || preg_match( '~(^/|^[a-z]:|(?:^|/)\.\.?(?:/|$)|\x00)~i', $name )
					|| ! empty( $entry['encryption_method'] ) || $entry['size'] < 1 || $entry['size'] > self::LIMIT ) {
					throw new RuntimeException( 'Upload one unencrypted EXR or HDR panorama directly.' );
				}
				$selected = $entry;
			}
			if ( ! $selected ) {
				throw new RuntimeException( 'The archive contains no EXR or HDR panorama.' );
			}
			$stream = $zip->getStream( $selected['name'] );
			$output = fopen( $destination, 'xb' );
			if ( ! $stream || ! $output ) {
				if ( $stream ) {
					fclose( $stream );
				}
				if ( $output ) {
					fclose( $output );
				}
				throw new RuntimeException( 'Could not open the HDRI package for extraction.' );
			}
			try {
				$written = stream_copy_to_stream( $stream, $output, $selected['size'] + 1 );
			} finally {
				fclose( $output );
				fclose( $stream );
			}
			if ( $written !== $selected['size'] || hash_file( 'crc32b', $destination ) !== sprintf( '%08x', $selected['crc'] ) ) {
				throw new RuntimeException( 'The panorama in the ZIP is damaged.' );
			}
			return basename( $selected['name'] );
		} finally {
			$zip->close();
		}
	}

	public static function upload( int $scene, array $file ): void {
		$path = $file['tmp_name'] ?? '';
		if ( UPLOAD_ERR_OK !== ( $file['error'] ?? null ) || ! is_uploaded_file( $path ) || filesize( $path ) > self::LIMIT ) {
			throw new RuntimeException( 'Upload failed. Check the PHP upload limit and choose a file up to 1 GiB.' );
		}
		$name = sanitize_file_name( $file['name'] );
		$ext = strtolower( pathinfo( $name, PATHINFO_EXTENSION ) );
		if ( 'zip' === $ext ) {
			$dir = self::workspace();
			try {
				$name = self::extract( $path, $dir . 'panorama' );
				$id = self::store_source( $scene, $dir . 'panorama', $name );
			} finally {
				wp_delete_file( $dir . 'panorama' );
				@rmdir( $dir );
			}
		} elseif ( in_array( $ext, [ 'hdr', 'exr' ], true ) ) {
			$id = self::store_source( $scene, $path, $name );
		} else {
			throw new RuntimeException( 'Choose an EXR, HDR or ambientCG ZIP.' );
		}
		$job = [ 'id' => $id, 'state' => 'queued', 'start' => time(), 'name' => sanitize_file_name( $name ) ];
		if ( ! update_post_meta( $scene, self::JOB, $job ) || ! wp_schedule_single_event( time(), self::HOOK, [ $scene, $id ] ) ) {
			delete_post_meta( $scene, self::JOB, $job );
			VRodos_Storage_Manager::delete_attachment_if_owned_by( $id, 'scene', $scene );
			throw new RuntimeException( 'Could not queue HDRI processing. Check WordPress cron.' );
		}
	}

	private static function workspace(): string {
		$dir = VRodos_Storage_Manager::temporary_directory( 'hdri' );
		if ( is_wp_error( $dir ) ) {
			throw new RuntimeException( $dir->get_error_message() );
		}
		return $dir;
	}

	private static function owned( int $scene, int $id ): bool {
		return $id > 0 && VRodos_Storage_Manager::attachment_is_owned_by( $id, 'scene', $scene )
			&& VRodos_Storage_Manager::attachment_has_role( $id, 'backgrounds' );
	}

	public static function process( int $scene, int $id ): void {
		$job = get_post_meta( $scene, self::JOB, true );
		if ( ! self::owned( $scene, $id ) || (int) ( $job['id'] ?? 0 ) !== $id || 'queued' !== $job['state'] ) {
			return;
		}
		$running = array_merge( $job, [ 'state' => 'processing' ] );
		if ( ! update_post_meta( $scene, self::JOB, $running, $job ) ) {
			return;
		}
		$dir = '';
		$files = [];
		try {
			$dir = self::workspace();
			if ( ! function_exists( 'proc_open' ) ) {
				throw new RuntimeException( 'HDRI preparation requires PHP proc_open and Node.js.' );
			}
			$node = trim( (string) apply_filters( 'vrodos_asset_optimizer_node_command', 'node' ) );
			$command = [ $node, VRodos_Path_Manager::plugin_path( 'scripts/prepare-hdri.mjs' ), get_attached_file( $id, true ), $dir ];
			$proc = @proc_open( $command, [ 1 => [ 'pipe', 'w' ], 2 => [ 'file', $dir . 'error.log', 'w' ] ], $pipes );
			if ( ! is_resource( $proc ) ) {
				throw new RuntimeException( 'Could not start the Node.js HDRI processor.' );
			}
			$result = json_decode( stream_get_contents( $pipes[1] ), true );
			fclose( $pipes[1] );
			if ( 0 !== proc_close( $proc ) || empty( $result['sizes'] ) ) {
				$error = trim( (string) file_get_contents( $dir . 'error.log', false, null, 0, 400 ) );
				throw new RuntimeException( 'Could not prepare HDRI. ' . $error );
			}
			foreach ( $result['sizes'] as $width ) {
				$files[ $width ] = self::store_source( $scene, $dir . $width . '.exr', "hdri-$id-$width.exr" );
			}
			$manifest = [ 'width' => $result['width'], 'height' => $result['height'], 'name' => $job['name'], 'files' => $files ];
			if ( ! update_post_meta( $id, self::FILES, $manifest ) || get_post_meta( $scene, self::JOB, true ) !== $running ) {
				throw new RuntimeException( 'HDRI processing was superseded.' );
			}
			$switched = VRodos_Storage_Manager::replace_attachment_references( $scene, 'scene', [ self::SOURCE ], $id );
			if ( is_wp_error( $switched ) ) {
				throw new RuntimeException( $switched->get_error_message() );
			}
			delete_post_meta( $scene, self::JOB, $running );
		} catch ( Throwable $error ) {
			foreach ( $files as $file ) {
				VRodos_Storage_Manager::delete_attachment_if_owned_by( $file, 'scene', $scene );
			}
			VRodos_Storage_Manager::delete_attachment_if_owned_by( $id, 'scene', $scene );
			update_post_meta( $scene, self::JOB, [ 'state' => 'failed', 'error' => $error->getMessage() ], $running );
		} finally {
			if ( $dir ) {
				foreach ( glob( $dir . '*.exr' ) ?: [] as $path ) {
					wp_delete_file( $path );
				}
				wp_delete_file( $dir . 'error.log' );
				@rmdir( $dir );
			}
		}
	}

	public static function delete_variants( int $id ): void {
		$manifest = get_post_meta( $id, self::FILES, true );
		if ( ! empty( $manifest['files'] ) ) {
			$scene = (int) wp_get_post_parent_id( $id );
			foreach ( $manifest['files'] as $file ) {
				if ( self::owned( $scene, $file ) ) {
					VRodos_Storage_Manager::delete_attachment_if_owned_by( $file, 'scene', $scene );
				}
			}
		}
	}

	public static function remove( int $scene ): void {
		$id = (int) get_post_meta( $scene, self::SOURCE, true );
		if ( $id && delete_post_meta( $scene, self::SOURCE, $id ) ) {
			VRodos_Storage_Manager::delete_unreferenced_attachment_if_owned_by( $id, 'scene', $scene );
		}
		delete_post_meta( $scene, self::JOB );
	}

	public static function variants( int $scene, int $sky, int $lighting ): ?array {
		$source = (int) get_post_meta( $scene, self::SOURCE, true );
		$data = self::owned( $scene, $source ) ? get_post_meta( $source, self::FILES, true ) : null;
		if ( empty( $data['files'] ) ) {
			return null;
		}
		foreach ( [ 'sky' => $sky, 'lighting' => $lighting ] as $key => $cap ) {
			$id = (int) ( $data['files'][ min( $cap, $data['width'] ) ] ?? 0 );
			if ( ! self::owned( $scene, $id ) ) {
				return null;
			}
			$data[ $key ] = $id;
		}
		unset( $data['files'] );
		return $data;
	}

	public static function status( int $scene ): array {
		$job = get_post_meta( $scene, self::JOB, true );
		$data = self::variants( $scene, 2048, 1024 );
		if ( $data ) {
			foreach ( [ 'sky', 'lighting' ] as $key ) {
				$data[ $key ] = VRodos_Storage_Manager::authoring_url_for_attachment( $data[ $key ] );
			}
		}
		$state = $job['state'] ?? 'idle';
		$busy = in_array( $state, [ 'queued', 'processing' ], true );
		if ( $busy && time() - $job['start'] > 900 ) {
			$busy = false;
			$job['error'] = 'HDRI preparation timed out. Check the WordPress scheduler and upload again.';
		}
		return [ 'busy' => $busy, 'state' => $state, 'error' => $job['error'] ?? '', 'asset' => $data ];
	}
}
