<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class VRodos_Asset_Import_Blender_Converter {
	private const OPTION_KEY                 = 'vrodos_asset_import_settings';
	private const VERSION_TIMEOUT_SECONDS    = 10;
	private const COLLADA_TIMEOUT_SECONDS    = 90;
	private const CONVERSION_TIMEOUT_SECONDS = 300;
	private const RENDER_TIMEOUT_SECONDS     = 180;

	public static function get_settings(): array {
		$settings = get_option( self::OPTION_KEY, [] );
		$settings = is_array( $settings ) ? $settings : [];

		return wp_parse_args(
			$settings,
			[
				'blender_path' => '',
			]
		);
	}

	public static function get_configured_path(): string {
		$settings = self::get_settings();
		return (string) ( $settings['blender_path'] ?? '' );
	}

	public static function get_configured_status(): array {
		return self::validate_executable_path( self::get_configured_path() );
	}

	public static function test_path( string $path ): array {
		$status = self::validate_executable_path( $path );
		if ( empty( $status['success'] ) ) {
			return $status;
		}

		$result = self::run_command( [ $status['path'], '--version' ], self::VERSION_TIMEOUT_SECONDS );
		if ( empty( $result['success'] ) ) {
			return [
				'success' => false,
				'code'    => 'invalid',
				'label'   => 'Invalid path',
				'message' => 'Blender could not be executed: ' . self::summarize_process_output( $result ),
				'path'    => $status['path'],
			];
		}

		$output  = trim( (string) ( $result['stdout'] ?? '' ) . "\n" . (string) ( $result['stderr'] ?? '' ) );
		$version = '';
		if ( preg_match( '/Blender\s+([0-9][^\s]*)/i', $output, $matches ) ) {
			$version = (string) $matches[1];
		}

		return [
			'success' => true,
			'code'    => 'ready',
			'label'   => 'Ready',
			'message' => '' !== $version ? 'Blender is ready: ' . $version : 'Blender is ready.',
			'path'    => $status['path'],
			'version' => $version,
			'output'  => self::truncate_text( $output, 1200 ),
		];
	}

	public static function convert_to_glb( string $source_path, string $source_extension, string $output_path, string $working_dir, string $thumbnail_path, ?callable $progress_callback = null ): array {
		$status = self::validate_executable_path( self::get_configured_path() );
		if ( empty( $status['success'] ) ) {
			return $status;
		}

		$source_extension = strtolower( ltrim( $source_extension, '.' ) );
		if ( ! in_array( $source_extension, [ 'blend', 'fbx', 'obj', 'dae', 'gltf', 'glb' ], true ) ) {
			return [
				'success' => false,
				'code'    => 'unsupported',
				'label'   => 'Unsupported format',
				'message' => 'Blender conversion does not support .' . $source_extension . ' files.',
			];
		}

		if ( 'fbx' === $source_extension && self::is_ascii_fbx( $source_path ) ) {
			return [
				'success' => false,
				'code'    => 'unsupported-ascii-fbx',
				'label'   => 'Unsupported FBX encoding',
				'message' => 'This is an ASCII FBX file. Blender only supports binary FBX import, so re-export the model as Binary FBX, glTF/GLB, OBJ, DAE, or package it as a ZIP with a supported source.',
			];
		}

		@unlink( $output_path );
		if ( '' !== $thumbnail_path ) {
			@unlink( $thumbnail_path );
		}
		if ( $progress_callback ) {
			$progress_callback( 3, 'Starting Blender...' );
		}

		// Blender 5 no longer ships a COLLADA importer.
		$dae_input = '';
		if ( 'dae' === $source_extension ) {
			$dae_input = $output_path . '.gltf';
			$node      = (string) apply_filters( 'vrodos_asset_optimizer_node_command', 'node' );
			$prepared  = self::run_command(
				[ $node, __DIR__ . '/prepare-collada.mjs', $source_path, $dae_input ],
				self::COLLADA_TIMEOUT_SECONDS,
				$working_dir
			);
			if ( ! $prepared['success'] || ! is_file( $dae_input ) ) {
				@unlink( $dae_input );
				return [
					'success' => false,
					'code'    => 'dae-import-failed',
					'message' => 'COLLADA preparation failed. ' . self::summarize_process_output( $prepared ),
				];
			}
			$source_path      = $dae_input;
			$source_extension = 'gltf';
		}

		$command = self::blender_command( $status['path'], $source_path, $source_extension, $output_path );
		if ( '' !== $thumbnail_path ) {
			array_push( $command, '--thumbnail', $thumbnail_path );
		}
		try {
			$result = self::run_command( $command, self::CONVERSION_TIMEOUT_SECONDS, $working_dir, $progress_callback );
		} finally {
			if ( '' !== $dae_input ) {
				@unlink( $dae_input );
			}
		}

		// A headless driver can crash or time out after the GLB has finished exporting.
		if (
			! $result['success'] && '' !== $thumbnail_path && ! empty( $result['render_started'] )
			&& is_file( $output_path ) && ! is_wp_error( VRodos_Asset_Import_Glb_Normalizer::inspect_file( $output_path ) )
		) {
			@unlink( $thumbnail_path );
			error_log( '[VRodos Asset Import] Thumbnail rendering stopped after GLB export.' );
		} elseif ( empty( $result['success'] ) ) {
			$failure_code = (string) ( $result['code'] ?? '' ) === 'process-start-failed'
				? 'invalid'
				: 'conversion-failed';
			$output = trim( (string) ( $result['stderr'] ?? '' ) . "\n" . (string) ( $result['stdout'] ?? '' ) );
			$message = 'fbx' === $source_extension && stripos( $output, 'ASCII FBX files are not supported' ) !== false
				? 'This is an ASCII FBX file. Blender only supports binary FBX import, so re-export the model as Binary FBX, glTF/GLB, OBJ, DAE, or package it as a ZIP with a supported source.'
				: self::summarize_process_output( $result );

			return [
				'success' => false,
				'code'    => $failure_code,
				'label'   => 'Conversion failed',
				'message' => $message,
				'stdout'  => self::truncate_text( (string) ( $result['stdout'] ?? '' ), 2000 ),
				'stderr'  => self::truncate_text( (string) ( $result['stderr'] ?? '' ), 2000 ),
			];
		}

		if ( ! file_exists( $output_path ) || filesize( $output_path ) <= 0 ) {
			return [
				'success' => false,
				'code'    => 'conversion-failed',
				'label'   => 'Conversion failed',
				'message' => 'Blender finished without producing a GLB file.',
				'stdout'  => self::truncate_text( (string) ( $result['stdout'] ?? '' ), 2000 ),
				'stderr'  => self::truncate_text( (string) ( $result['stderr'] ?? '' ), 2000 ),
			];
		}

		return [
			'success'        => true,
			'code'           => 'converted',
			'message'        => 'Blender exported GLB successfully.',
			'path'           => $output_path,
			'output_path'    => $output_path,
			'size'           => filesize( $output_path ),
			'stdout'         => self::truncate_text( (string) ( $result['stdout'] ?? '' ), 1000 ),
			'stderr'         => self::truncate_text( (string) ( $result['stderr'] ?? '' ), 1000 ),
			'geometry_stats' => self::parse_geometry_stats( (string) ( $result['stdout'] ?? '' ) ),
			'texture_stats'  => self::parse_texture_stats( (string) ( $result['stdout'] ?? '' ) ),
		];
	}

	private static function blender_command( string $blender, string $input, string $type, string $output ): array {
		return [
			$blender, '--background', '--factory-startup', '--disable-autoexec',
			'--python-exit-code', '10', '--python', __DIR__ . '/blender-import.py',
			'--', '--input', $input, '--output', $output, '--type', $type,
		];
	}

	/** Return only complete preview images produced by the import renderer. */
	public static function read_thumbnail_png( string $png ): string {
		if ( ! is_file( $png ) || filesize( $png ) <= 1024 ) {
			return '';
		}
		$image = wp_getimagesize( $png );
		if ( ! $image || IMAGETYPE_PNG !== $image[2] || 512 !== $image[0] || 512 !== $image[1] ) {
			return '';
		}

		$binary = file_get_contents( $png );
		return false !== $binary && str_ends_with( $binary, "IEND\xaeB\x60\x82" ) ? $binary : '';
	}

	public static function render_glb_thumbnail( string $glb_path, string $output_png ): bool {
		$status = self::get_configured_status();
		if ( empty( $status['success'] ) || ! is_file( $glb_path ) ) {
			return false;
		}

		@unlink( $output_png );
		$command = self::blender_command( $status['path'], $glb_path, 'thumbnail', $output_png );
		$result  = self::run_command( $command, self::RENDER_TIMEOUT_SECONDS, dirname( $glb_path ) );
		return ! empty( $result['success'] );
	}

	private static function validate_executable_path( string $path ): array {
		$path = trim( $path, " \t\n\r\0\x0B\"'" );

		if ( ! self::can_run_processes() ) {
			return [
				'success' => false,
				'code'    => 'disabled',
				'label'   => 'PHP command execution disabled',
				'message' => 'PHP command execution is disabled, so Blender cannot be run from WordPress.',
				'path'    => $path,
			];
		}

		if ( '' === $path ) {
			return [
				'success' => false,
				'code'    => 'missing',
				'label'   => 'Missing',
				'message' => 'Blender executable path is not configured.',
				'path'    => '',
			];
		}

		if ( ! file_exists( $path ) ) {
			return [
				'success' => false,
				'code'    => 'invalid',
				'label'   => 'Invalid path',
				'message' => 'Blender executable path does not exist.',
				'path'    => $path,
			];
		}

		if ( ! self::is_executable_path( $path ) ) {
			return [
				'success' => false,
				'code'    => 'invalid',
				'label'   => 'Invalid path',
				'message' => 'Blender executable path exists but is not executable.',
				'path'    => $path,
			];
		}

		return [
			'success' => true,
			'code'    => 'ready',
			'label'   => 'Ready',
			'message' => 'Blender path is configured.',
			'path'    => $path,
		];
	}

	private static function can_run_processes(): bool {
		if ( ! function_exists( 'proc_open' ) ) {
			return false;
		}

		$disabled = array_filter(
			array_map(
				static fn( $name ) => strtolower( trim( (string) $name ) ),
				explode( ',', (string) ini_get( 'disable_functions' ) )
			)
		);

		return ! in_array( 'proc_open', $disabled, true );
	}

	private static function is_executable_path( string $path ): bool {
		if ( is_executable( $path ) ) {
			return true;
		}

		if ( strtoupper( substr( PHP_OS, 0, 3 ) ) === 'WIN' ) {
			return in_array( strtolower( pathinfo( $path, PATHINFO_EXTENSION ) ), [ 'exe', 'bat', 'cmd' ], true );
		}

		return false;
	}

	private static function is_ascii_fbx( string $path ): bool {
		if ( ! is_file( $path ) || ! is_readable( $path ) ) {
			return false;
		}

		$handle = @fopen( $path, 'rb' );
		if ( ! $handle ) {
			return false;
		}
		$header = (string) fread( $handle, 4096 );
		fclose( $handle );

		if ( str_starts_with( $header, "Kaydara FBX Binary  \x00\x1a\x00" ) ) {
			return false;
		}

		if ( preg_match( '/^\s*(;|FBXHeaderExtension\s*:|Kaydara FBX)/i', $header ) ) {
			return true;
		}

		return ! str_contains( $header, "\x00" ) && stripos( $header, 'FBXHeaderExtension' ) !== false;
	}

	private static function run_command( array $command, int $timeout_seconds, string $cwd = '', ?callable $progress_callback = null ): array {
		$descriptor_spec = [
			0 => [ 'pipe', 'r' ],
			1 => [ 'pipe', 'w' ],
			2 => [ 'pipe', 'w' ],
		];

		$process = @proc_open(
			$command,
			$descriptor_spec,
			$pipes,
			'' !== $cwd ? $cwd : null,
			null,
			[ 'bypass_shell' => true ]
		);

		if ( ! is_resource( $process ) ) {
			return [
				'success' => false,
				'code'    => 'process-start-failed',
				'message' => 'Could not start import process.',
				'stdout'  => '',
				'stderr'  => '',
			];
		}

		fclose( $pipes[0] );
		stream_set_blocking( $pipes[1], false );
		stream_set_blocking( $pipes[2], false );

		$stdout          = '';
		$stderr          = '';
		$stdout_progress = '';
		$stderr_progress = '';
		$start           = time();
		$exit_code       = null;
		$timed_out       = false;
		$render_started  = false;

		while ( true ) {
			$stdout_chunk = (string) stream_get_contents( $pipes[1] );
			$stderr_chunk = (string) stream_get_contents( $pipes[2] );
			$stdout      .= $stdout_chunk;
			$stderr      .= $stderr_chunk;
			self::dispatch_progress_markers( $stdout_progress, $stdout_chunk, $progress_callback );
			self::dispatch_progress_markers( $stderr_progress, $stderr_chunk, $progress_callback );

			if ( ! $render_started && str_contains( $stdout, 'VRODOS_GLB_EXPORTED' ) ) {
				$render_started  = true;
				$start           = time();
				$timeout_seconds = self::RENDER_TIMEOUT_SECONDS;
			}

			$status = proc_get_status( $process );
			if ( empty( $status['running'] ) ) {
				$exit_code = isset( $status['exitcode'] ) ? (int) $status['exitcode'] : null;
				break;
			}

			if ( time() - $start > $timeout_seconds ) {
				$timed_out = true;
				proc_terminate( $process );
				break;
			}

			usleep( 100000 );
		}

		$stdout_chunk = (string) stream_get_contents( $pipes[1] );
		$stderr_chunk = (string) stream_get_contents( $pipes[2] );
		$stdout      .= $stdout_chunk;
		$stderr      .= $stderr_chunk;
		self::dispatch_progress_markers( $stdout_progress, $stdout_chunk, $progress_callback );
		self::dispatch_progress_markers( $stderr_progress, $stderr_chunk, $progress_callback );
		fclose( $pipes[1] );
		fclose( $pipes[2] );
		$close_code = proc_close( $process );
		$render_started = $render_started || str_contains( $stdout, 'VRODOS_GLB_EXPORTED' );
		if ( null === $exit_code || $exit_code < 0 ) {
			$exit_code = (int) $close_code;
		}

		return [
			'success'        => ! $timed_out && 0 === $exit_code,
			'code'           => $timed_out ? 'timeout' : ( 0 === $exit_code ? 'ok' : 'non-zero' ),
			'exit_code'      => $exit_code,
			'timed_out'      => $timed_out,
			'render_started' => $render_started,
			'stdout'         => self::truncate_text( $stdout, 8000 ),
			'stderr'         => self::truncate_text( $stderr, 8000 ),
		];
	}

	private static function dispatch_progress_markers( string &$buffer, string $chunk, ?callable $progress_callback ): void {
		if ( '' === $chunk || ! is_callable( $progress_callback ) ) {
			return;
		}

		$buffer .= $chunk;
		$lines   = preg_split( "/\r\n|\n|\r/", $buffer );
		$buffer  = (string) array_pop( $lines );
		foreach ( $lines as $line ) {
			if ( preg_match( '/^VRODOS_PROGRESS\s+(\d{1,3})\s*(.*)$/', trim( (string) $line ), $matches ) ) {
				$percent = max( 0, min( 100, (int) $matches[1] ) );
				$message = trim( (string) ( $matches[2] ?? '' ) );
				$progress_callback( $percent, '' !== $message ? $message : 'Blender conversion running...' );
			}
		}
	}

	private static function summarize_process_output( array $result ): string {
		if ( ! empty( $result['timed_out'] ) ) {
			return 'Import command timed out.';
		}

		$exit_code = isset( $result['exit_code'] ) ? ' Exit code: ' . (int) $result['exit_code'] . '.' : '';
		$output    = trim( (string) ( $result['stderr'] ?? '' ) );
		if ( '' === $output ) {
			$output = trim( (string) ( $result['stdout'] ?? '' ) );
		}

		return trim( $exit_code . ' ' . self::truncate_text( '' !== $output ? $output : 'No process output.', 1200 ) );
	}

	private static function parse_geometry_stats( string $stdout ): array {
		if ( preg_match( '/Imported geometry:\s*(\d+)\s*mesh object\(s\),\s*(\d+)\s*vertices,\s*(\d+)\s*faces/i', $stdout, $matches ) ) {
			return [
				'mesh_objects' => (int) $matches[1],
				'vertices'     => (int) $matches[2],
				'faces'        => (int) $matches[3],
			];
		}

		return [];
	}

	private static function parse_texture_stats( string $stdout ): array {
		$stats = [];
		if ( preg_match( '/Texture search:\s*(\d+)\s*texture file\(s\) available,\s*(\d+)\s*missing image path\(s\) resolved,\s*(\d+)\s*image\(s\) still missing/i', $stdout, $matches ) ) {
			$stats = [
				'available_files'        => (int) $matches[1],
				'resolved_missing_paths' => (int) $matches[2],
				'still_missing_images'   => (int) $matches[3],
			];
		}

		if ( preg_match( '/Material cleanup:\s*(\d+)\s*material\(s\) forced opaque,\s*(\d+)\s*material\(s\) kept with linked alpha/i', $stdout, $matches ) ) {
			$stats['forced_opaque_materials'] = (int) $matches[1];
			$stats['alpha_materials']         = (int) $matches[2];
		}

		return $stats;
	}

	private static function truncate_text( string $text, int $limit ): string {
		$text = trim( $text );
		if ( strlen( $text ) <= $limit ) {
			return $text;
		}

		return substr( $text, 0, max( 0, $limit - 3 ) ) . '...';
	}
}
