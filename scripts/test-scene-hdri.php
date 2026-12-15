<?php
declare(strict_types=1);

define( 'ABSPATH', __DIR__ . '/' );
require_once dirname( __DIR__ ) . '/includes/class-vrodos-runtime-settings-contract.php';
require_once dirname( __DIR__ ) . '/includes/class-vrodos-compiler-entity-policy.php';
require_once dirname( __DIR__ ) . '/includes/class-vrodos-compiler-resource-publisher.php';

function check_hdri( bool $condition, string $message ): void {
	if ( ! $condition ) throw new RuntimeException( $message );
}

class VRodos_Path_Manager {
	public static function plugin_path( string $name ): string { return dirname( __DIR__ ) . '/' . $name; }
}
class VRodos_Runtime_URL_Resolver {
	public function runtime_url_for_published_file( $project, $role, $filename ): string { return '/media/' . $filename; }
}
class VRodos_Project_Compile_Plan {
	public object $request;
	public array $targets = [];
	public array $scenes;
}
class VRodos_Storage_Manager {
	public static function ensure_published_cache_policy(): bool { return true; }
	public static function temporary_directory( $role ): string {
		$path = $GLOBALS['dir'] . $role . '/';
		if ( ! is_dir( $path ) ) mkdir( $path );
		return $path;
	}
	public static function published_project_directory(): string { return $GLOBALS['dir']; }
	public static function attachment_is_owned_by( int $id, string $type, int $scene ): bool {
		return 42 === $scene && 'scene' === $type && isset( $GLOBALS['files'][ $id ] );
	}
	public static function attachment_has_role( $id, $role ): bool { return 'backgrounds' === $role; }
	public static function import_existing_file( $path, $name ): int {
		$id = ++$GLOBALS['next'];
		copy( $path, $GLOBALS['dir'] . $name );
		$GLOBALS['files'][ $id ] = $GLOBALS['dir'] . $name;
		return $id;
	}
	public static function replace_attachment_references( $scene, $type, $keys, $id ): bool {
		return update_post_meta( $scene, $keys[0], $id );
	}
	public static function delete_attachment_if_owned_by( $id, $type, $scene ): void { unset( $GLOBALS['files'][ $id ] ); }
}

function get_post_meta( $id, $key ) { return $GLOBALS['meta'][ $id ][ $key ] ?? ''; }
function update_post_meta( $id, $key, $value ): bool { $GLOBALS['meta'][ $id ][ $key ] = $value; return true; }
function delete_post_meta( $id, $key ): void { unset( $GLOBALS['meta'][ $id ][ $key ] ); }
function get_attached_file( $id ): string { return $GLOBALS['files'][ $id ]; }
function get_post_thumbnail_id(): int { return 0; }
function absint( $value ): int { return abs( (int) $value ); }
function sanitize_key( $value ): string { return $value; }
function apply_filters( $key, $value ) { return $value; }
function wp_generate_password(): string { return 'test'; }
function wp_delete_file( $file ): void { if ( is_file( $file ) ) unlink( $file ); }
function is_wp_error( $value ): bool { return false; }

$dir = sys_get_temp_dir() . '/vrodos-hdri-' . bin2hex( random_bytes( 6 ) ) . '/';
mkdir( $dir );
$next = 100;
try {
	$hdr = "#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 2 +X 4\n" . str_repeat( "\xff\x80\x00\x83", 8 );
	$package = $dir . 'sky.zip';
	foreach ( [ ['sky.exr'], ['../bad.hdr'], ['a.exr', 'b.hdr'], [] ] as $entries ) {
		$zip = new ZipArchive();
		$zip->open( $package, ZipArchive::CREATE | ZipArchive::OVERWRITE );
		$zip->addFromString( 'sky_TONEMAPPED.jpg', 'ignore' );
		foreach ( $entries as $entry ) $zip->addFromString( $entry, 'panorama' );
		$zip->close();
		$selected = null;
		try {
			$selected = VRodos_Scene_HDRI::extract( $package, $dir . 'extracted' );
		} catch ( RuntimeException $error ) {
			check_hdri( ['sky.exr'] !== $entries, $error->getMessage() );
		}
		check_hdri( ( ['sky.exr'] === $entries ) === ( 'sky.exr' === $selected ), 'ZIP selection failed' );
		wp_delete_file( $dir . 'extracted' );
	}

	foreach ( [ 1 => $hdr, 2 => 'invalid replacement' ] as $id => $bytes ) {
		$files[ $id ] = $dir . "$id.hdr";
		file_put_contents( $files[ $id ], $bytes );
		$meta[42]['_vrodos_hdri_job'] = [ 'id' => $id, 'state' => 'queued', 'name' => "$id.hdr" ];
		VRodos_Scene_HDRI::process( 42, $id );
		check_hdri( 1 === ( $meta[42]['vrodos_scene_bg_image'] ?? null ), 'Preserve the last valid source: ' . json_encode( $meta ) );
		check_hdri( 4 === VRodos_Scene_HDRI::variants( 42, 2048, 1024 )['width'], 'Small HDR must not be upscaled' );
	}
	check_hdri( 'failed' === $meta[42]['_vrodos_hdri_job']['state'] && ! isset( $files[2] ), 'Rejected upload cleanup' );

	// Distinct fixtures let the real resource publisher identify each selected resolution.
	$meta[1]['_vrodos_hdri_files'] = [ 'width' => 16384, 'files' => [] ];
	foreach ( [ 512, 1024, 2048, 4096, 8192 ] as $width ) {
		$meta[1]['_vrodos_hdri_files']['files'][ $width ] = $width;
		$files[ $width ] = $dir . "$width.exr";
		file_put_contents( $files[ $width ], (string) $width );
	}
	foreach ( [
		[ 'desktop', 'low', '4k', true, true, [4096, 1024] ],
		[ 'pc-rendered-vr', 'low', '8k', true, true, [8192, 1024] ],
		[ 'headset', 'low', '8k', true, true, [1024, 512] ],
		[ 'headset', 'medium', '4k', true, true, [2048, 512] ],
		[ 'headset', 'high', '8k', true, true, [2048, 512] ],
		[ 'desktop', 'low', '4k', false, true, [4096] ],
		[ 'headset', 'low', '8k', true, false, [1024] ],
	] as [ $target, $quality, $resolution, $lighting, $reflections, $expected ] ) {
		$settings = VRodos_Runtime_Settings_Contract::wire_settings_from_metadata( (object) [
			'backgroundStyleOption' => 3, 'hdriLighting' => $lighting, 'hdriResolution' => $resolution,
			'aframeReflectionsEnabled' => $reflections,
		] );
		$settings['vrRuntimeProfile'] = $target;
		$plan = new VRodos_Project_Compile_Plan();
		$plan->request = (object) [ 'project_id' => 7, 'runtime_mode' => 'single-player', 'build_target' => $target,
			'vr_headset_baked_lighting_enabled' => false, 'vr_headset_asset_quality' => $quality ];
		$plan->scenes = [ (object) [ 'scene_id' => 42, 'scene_json' => (object) [ 'metadata' => new stdClass() ],
			'settings' => $settings, 'desktop_profiles' => [] ] ];
		$media = ( new VRodos_Compiler_Resource_Publisher() )->prepare_plan( $plan );
		$actual = array_column( $media, 'attachmentId' );
		sort( $actual );
		sort( $expected );
		check_hdri( $actual === $expected, "$target/$quality publication: " . json_encode( $actual ) );
	}
	unset( $meta[1]['_vrodos_hdri_files'] );
	try {
		( new VRodos_Compiler_Resource_Publisher() )->prepare_plan( $plan );
		throw new RuntimeException( 'A legacy background must block compilation.' );
	} catch ( RuntimeException $error ) {
		check_hdri( str_contains( $error->getMessage(), 'Upload an HDRI' ), $error->getMessage() );
	}
} finally {
	foreach ( glob( $dir . 'compiler-locks/*' ) ?: [] as $path ) wp_delete_file( $path );
	foreach ( glob( $dir . '*' ) ?: [] as $path ) is_dir( $path ) ? rmdir( $path ) : wp_delete_file( $path );
	rmdir( $dir );
}
echo "Scene HDRI processing and target publication passed.\n";
