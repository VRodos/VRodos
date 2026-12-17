<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Local paths only. The caller owns a fresh private workspace and its cleanup. */
final class VRodos_Video_Optimizer {
	private const TIMESTAMP_ERROR = 1;
	private const INPUT = [ '-protocol_whitelist', 'file', '-format_whitelist', 'mov,matroska,webm,ogg', '-threads', '3', '-i' ];

	public static function prepare( string $source, string $dir ): array {
		$input = self::probe( $source );
		$video = $input['video'];
		$audio = $input['audio'];
		$resize = self::needs_resize( $video );
		$compatible = 'h264' === $video['codec_name'] && 'yuv420p' === $video['pix_fmt'] && ! $resize;
		$encode = ! $compatible || (int) ( $video['bit_rate'] ?? 0 ) > 2000000;
		$path = $dir . 'play.mp4';
		$ssim = null;
		$args = [ ...self::INPUT, $source, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1' ];
		$mux = [ '-c:a', 'copy' ];
		if ( $audio && 'aac' !== $audio['codec_name'] ) {
			$mux = [ '-c:a', 'aac', '-b:a', '128k' ];
		}
		array_push( $mux, '-movflags', '+faststart', $path );
		if ( $encode ) {
			$scale = $resize ? [ '-vf', 'scale=if(gt(iw\,ih)\,1920\,1080):if(gt(iw\,ih)\,1080\,1920):force_original_aspect_ratio=decrease:force_divisible_by=2' ] : [ '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2' ];
			try {
				self::ffmpeg( [ '-xerror', ...$args, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-threads', '8', '-pix_fmt', 'yuv420p', '-fps_mode', 'passthrough', '-enc_time_base:v', '-1', ...$scale, ...$mux ], $dir );
			} catch ( RuntimeException $error ) {
				// Some H.264 edits have out-of-order presentation times. Keep the original packets.
				if ( ! $compatible || self::TIMESTAMP_ERROR !== $error->getCode() ) {
					throw $error;
				}
				$encode = false;
			}
			if ( $compatible ) {
				// Compare corresponding decoded frames, independent of container time bases.
				if ( $encode && filesize( $path ) <= 0.9 * filesize( $source ) ) {
					$graph = '[0:v]settb=1/25,setpts=N[a];[1:v]settb=1/25,setpts=N[b];[a][b]ssim=shortest=1';
					$log = self::ffmpeg( [ ...self::INPUT, $source, ...self::INPUT, $path, '-filter_complex_threads', '2', '-lavfi', $graph, '-an', '-f', 'null', '-' ], $dir, 'info' );
					if ( preg_match( '/All:([0-9.]+)/', $log, $match ) ) {
						$ssim = (float) $match[1];
					}
				}
				if ( null === $ssim || $ssim < 0.99 ) {
					unlink( $path );
					clearstatcache( true, $path );
					$encode = false;
				}
			}
		}
		if ( ! $encode ) {
			self::ffmpeg( [ ...$args, '-c:v', 'copy', ...$mux ], $dir );
		}
		$output = self::probe( $path );
		if ( 'h264' !== $output['video']['codec_name'] || 'yuv420p' !== $output['video']['pix_fmt']
			|| self::needs_resize( $output['video'] )
			|| (bool) $audio !== (bool) $output['audio']
			|| ( $audio && 'aac' !== $output['audio']['codec_name'] )
			|| abs( $input['duration'] - $output['duration'] ) > 1.0
			|| ( ! empty( $video['nb_frames'] ) && $video['nb_frames'] !== ( $output['video']['nb_frames'] ?? '' ) ) ) {
			throw new RuntimeException( 'Video verification failed. Check the duration, frame count and audio tracks.' );
		}
		return [
			'encoded' => $encode, 'audio_encoded' => $audio && 'aac' !== $audio['codec_name'],
			'candidate_ssim' => $ssim, 'source_bytes' => filesize( $source ), 'bytes' => filesize( $path ),
			'width' => $output['video']['width'], 'height' => $output['video']['height'], 'duration' => $output['duration'],
		];
	}

	private static function needs_resize( array $video ): bool {
		return max( $video['width'], $video['height'] ) > 1920 || min( $video['width'], $video['height'] ) > 1080;
	}

	public static function thumbnail( string $dir ): void {
		self::ffmpeg( [ ...self::INPUT, $dir . 'play.mp4', '-frames:v', '1', '-vf', 'thumbnail=30,scale=512:-2', '-update', '1', $dir . 'poster.jpg' ], $dir );
	}

	private static function probe( string $path ): array {
		$fields = 'format=duration:stream=codec_type,codec_name,width,height,pix_fmt,bit_rate,nb_frames,color_transfer:stream_disposition=attached_pic';
		$json = self::run( [ 'ffprobe', '-v', 'error', '-of', 'json', '-show_entries', $fields, ...self::INPUT, $path ], dirname( $path ) );
		$data = json_decode( $json, true );
		$result = [ 'duration' => (float) ( $data['format']['duration'] ?? 0 ), 'audio' => null ];
		foreach ( $data['streams'] ?? [] as $stream ) {
			$type = $stream['codec_type'];
			if ( ! in_array( $type, [ 'video', 'audio' ], true ) || isset( $result[ $type ] ) || ! empty( $stream['disposition']['attached_pic'] ) ) {
				throw new RuntimeException( 'Use one video track and at most one audio track.' );
			}
			$result[ $type ] = $stream;
		}
		$v = $result['video'] ?? [];
		if ( empty( $v['width'] ) || empty( $v['height'] ) || $result['duration'] <= 0 || in_array( $v['color_transfer'] ?? '', [ 'smpte2084', 'arib-std-b67' ], true ) ) {
			throw new RuntimeException( 'A readable, standard dynamic range video is required.' );
		}
		return $result;
	}

	private static function ffmpeg( array $args, string $dir, string $level = 'error' ): string {
		return self::run( [ 'ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-v', $level, ...$args ], $dir );
	}

	private static function run( array $command, string $dir ): string {
		// Avoid pipe deadlocks, shell interpolation and exposing private filenames in errors.
		$log = tmpfile();
		$proc = $log && function_exists( 'proc_open' ) ? @proc_open( $command, [ 1 => $log, 2 => $log ], $pipes, $dir ) : false;
		if ( ! is_resource( $proc ) ) {
			throw new RuntimeException( 'Video processing requires FFmpeg, FFprobe and PHP proc_open.' );
		}
		try {
			$deadline = min( (int) ( $_SERVER['REQUEST_TIME'] ?? time() ) + 1680, time() + ( 'ffprobe' === $command[0] ? 60 : 1200 ) );
			do {
				$status = proc_get_status( $proc );
				if ( ! $status['running'] ) {
					break;
				}
				if ( time() >= $deadline ) {
					proc_terminate( $proc, 9 );
					throw new RuntimeException( 'Video processing timed out.' );
				}
				usleep( 100000 );
			} while ( true );
			rewind( $log );
			$output = stream_get_contents( $log, 65536 );
			if ( 0 !== $status['exitcode'] ) {
				$code = str_contains( $output, 'Non-monotonic DTS in output stream' ) ? self::TIMESTAMP_ERROR : 0;
				throw new RuntimeException( $command[0] . ' failed. Check the video format and worker installation.', $code );
			}
			return $output;
		} finally {
			proc_close( $proc );
			fclose( $log );
		}
	}
}
