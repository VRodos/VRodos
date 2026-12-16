<?php
/** Run the full format matrix with VRODOS_TEST_BLENDER set to an absolute Blender executable. */
declare(strict_types=1);

define( 'ABSPATH', __DIR__ . '/' );
define( 'DAY_IN_SECONDS', 86400 );
define( 'MINUTE_IN_SECONDS', 60 );
define( 'ROOT', sys_get_temp_dir() . '/vr-import-' . bin2hex( random_bytes( 8 ) ) . '/' );

class WP_Error {
	public function __construct( public string $code, public string $message ) {}
	public function get_error_message() { return $this->message; }
}
function check( $ok, $message ) {
	if ( ! $ok ) {
		throw new RuntimeException( $message );
	}
}
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function wp_parse_args( $args, $defaults ) { return $args + $defaults; }
function get_option( $key, $default ) {
	++$GLOBALS['calls'];
	return [ 'blender_path' => is_file( ROOT . 'blender' ) ? ROOT . 'blender' : getenv( 'VRODOS_TEST_BLENDER' ) ];
}
function wp_mkdir_p( $dir ) { return is_dir( $dir ) || mkdir( $dir, 0700, true ); }
function wp_generate_uuid4() { return bin2hex( random_bytes( 12 ) ); }
function wp_getimagesize( $file ) { return getimagesize( $file ); }
function wp_upload_dir() { return [ 'basedir' => ROOT, 'baseurl' => 'https://example.test' ]; }
function admin_url( $url ) { return $url; }
function add_query_arg( $args, $url ) { return $url . '?' . http_build_query( $args ); }
function esc_url_raw( $url ) { return $url; }
function wp_json_encode( $value ) { return json_encode( $value ); }
function wp_normalize_path( $value ) { return str_replace( '\\', '/', $value ); }
function wp_delete_file( $path ) { unlink( $path ); }
function wp_raise_memory_limit() {}
function wp_next_scheduled() { return false; }
function wp_schedule_single_event() {}
function get_transient() { return false; }
function set_transient() {}
function delete_transient() {}
function get_post_type( $id ) { return 1 === $id ? 'vrodos_game' : 'vrodos_asset3d'; }
function get_current_user_id() { return 3; }
function is_user_logged_in() { return true; }
function current_user_can() { return true; }
function get_post_meta( $id, $key ) { return $GLOBALS['meta'][$key] ?? ''; }
function update_post_meta( $id, $key, $value ) { $GLOBALS['meta'][$key] = $value; }
function delete_post_meta( $id, $key ) { unset( $GLOBALS['meta'][$key] ); }
function set_post_thumbnail( $id, $value ) { $GLOBALS['featured'] = $value; }
function get_attached_file( $id ) { return ROOT . 'saved.glb'; }
function apply_filters( $name, $value ) { return $value; }
function sanitize_key( $text ) { return $text; }
function sanitize_text_field( $text ) { return $text; }
function sanitize_file_name( $text ) { return basename( $text ); }
function absint( $value ) { return abs( (int) $value ); }
function trailingslashit( $value ) { return rtrim( $value, '/\\' ) . '/'; }

class VRodos_Shared_Repository_Manager {
	public static function is_shared_asset( $id ) { return false; }
}
class VRodos_Immerse_Access_Manager {
	public static function object_belongs_to_project( $asset, $project ) { return 2 === $asset && 1 === $project; }
}
class VRodos_Storage_Manager {
	public static function private_site_root() { return ROOT; }
	public static function temporary_directory( $type, $token ) {
		$dir = ROOT . 'tmp/' . $type . '/' . $token . '/';
		wp_mkdir_p( $dir );
		return $dir;
	}
	public static function promote_private_temporary_glb( $path ) {
		check( rename( $path, ROOT . 'saved.glb' ), 'Could not promote GLB' );
		return 10;
	}
	public static function replace_attachment_references() { return true; }
}
class VRodos_Upload_Manager {
	public static function upload_asset_screenshot( $url ) {
		$GLOBALS['png'] = base64_decode( explode( ',', $url )[1], true );
		return 99;
	}
}
$imports = dirname( __DIR__ ) . '/includes/asset-import/';
require $imports . 'class-vrodos-asset-import-execution.php';
require $imports . 'class-vrodos-asset-import-blender-converter.php';
require $imports . 'class-vrodos-asset-import-zip-package.php';

function glb( array $json ): string {
	$data = json_encode( $json );
	$data .= str_repeat( ' ', ( 4 - strlen( $data ) % 4 ) % 4 );
	return 'glTF' . pack( 'VVV', 2, strlen( $data ) + 20, strlen( $data ) ) . 'JSON' . $data;
}

function package( string $name, array $files ): void {
	$zip = new ZipArchive();
	check( $zip->open( ROOT . $name, ZipArchive::CREATE ) === true, 'Open ZIP' );
	foreach ( $files as $file ) {
		$zip->addFile( ROOT . $file, 'sub/' . $file );
	}
	$zip->close();
}

function exercise( string $file, bool $queued = false, bool $existing = false, int $target_id = 0 ): void {
	global $calls, $meta, $png, $featured;
	$calls = 0;
	file_put_contents( ROOT . 'calls', '' );
	$meta = $existing ? [ 'vrodos_asset3d_screenimage' => 80 ] : [];
	$png = $featured = null;
	$ext = pathinfo( $file, PATHINFO_EXTENSION );
	$token = wp_generate_uuid4();
	$dir = VRodos_Asset_Import_Session::staged_session_dir( ROOT, 3, $token );
	wp_mkdir_p( $dir );
	copy( ROOT . $file, "$dir/upload.$ext" );
	check( VRodos_Asset_Import_Execution::valid_model_signature( "$dir/upload.$ext", $ext ), "Signature $file" );
	VRodos_Asset_Import_Session::write_staged_manifest( $dir, [
		'file_name' => $file, 'extension' => $ext, 'project_id' => 1, 'user_id' => 3, 'asset_id' => $target_id,
	] );
	if ( ! $queued && 'glb' !== $ext ) {
		$result = VRodos_Asset_Import_Execution::prepare_staged_upload( $token );
		check( $result['success'], "$file prepare " . json_encode( $result ) );
		$again = VRodos_Asset_Import_Execution::prepare_staged_upload( $token );
		check( $again['success'], "Repeated prepare $file" );
		if ( $result['requires_blender'] ) {
			check( is_file( "$dir/thumbnail.png" ) === ! $existing, "Wrong staged preview decision for $file" );
		}
	}
	$result = VRodos_Asset_Import_Execution::consume_staged_upload( $token, 2, 1, 7 );
	if ( $queued ) {
		check( 'pending' === $result['status'], 'Expected queued job' );
		$result = VRodos_Asset_Import_Execution::process_asset_import_job( 2 );
	}
	check( 'ready' === $result['status'], "$file save " . json_encode( $result ) );
	check( ! is_dir( $dir ), 'Session leaked' );
	if ( is_file( ROOT . 'blender' ) ) {
		$commands = file_get_contents( ROOT . 'calls' );
		$calls = substr_count( $commands, "\n" );
		if ( $existing ) {
			check( ! str_contains( $commands, '--thumbnail' ), "Requested an unused preview for $file" );
		}
	}
	check( $calls === ( 'glb' === $ext ? 0 : 1 ), "Blender requests for $file = $calls" );
	check( ! is_wp_error( VRodos_Asset_Import_Glb_Normalizer::inspect_file( ROOT . 'saved.glb' ) ), 'Invalid GLB' );
	if ( 'glb' !== $ext ) {
		$glb = file_get_contents( ROOT . 'saved.glb' );
		$length = unpack( 'V', substr( $glb, 12, 4 ) )[1];
		$model = json_decode( substr( $glb, 20, $length ), true, 512, JSON_THROW_ON_ERROR );
		check( ! empty( $model['meshes'] ) && empty( $model['cameras'] ), "Unexpected geometry or camera in $file" );
		if ( ! str_starts_with( $file, 'model.' ) && 'textures.zip' !== $file ) {
			check( ! empty( $model['animations'] ), "Lost animation in $file" );
		}
		if ( 'textures.zip' === $file ) {
			check( isset( $model['images'][0]['bufferView'] ), 'Missing embedded texture' );
		}
	}
	if ( 'glb' === $ext || $existing ) {
		check( null === $featured && null === $png, 'Unexpected thumbnail replacement' );
	} else {
		check( 99 === $featured && 512 === getimagesizefromstring( $png )[0], "Missing thumbnail for $file" );
	}
	if ( $existing ) {
		check( 80 === $meta['vrodos_asset3d_screenimage'], 'Existing screenshot changed' );
	}
	echo ( $queued ? 'Queued' : 'Staged' ) . ( $existing ? ' with screenshot' : '' ) . " $file OK\n";
}

try {
	wp_mkdir_p( ROOT );
	file_put_contents( ROOT . 'direct.glb', glb( [ 'asset' => [ 'version' => '2.0' ] ] ) );
	exercise( 'direct.glb' );

	// Saving a completed conversion with a missing preview must never launch Blender again.
	$token = wp_generate_uuid4();
	$dir = VRodos_Asset_Import_Session::staged_session_dir( ROOT, 3, $token );
	wp_mkdir_p( $dir );
	file_put_contents( "$dir/upload.obj", "v 0 0 0\n" );
	copy( ROOT . 'direct.glb', "$dir/prepared.glb" );
	VRodos_Asset_Import_Session::write_staged_manifest( $dir, [
		'file_name' => 'sample.obj', 'extension' => 'obj', 'project_id' => 1, 'user_id' => 3,
		'prepared_glb' => 'prepared.glb', 'prepared_conversion_tool' => 'blender', 'asset_id' => 2,
	] );
	$wrong_target = VRodos_Asset_Import_Execution::consume_staged_upload( $token, 4, 1, 7 );
	check( ! $wrong_target['success'] && is_file( "$dir/prepared.glb" ), 'Replacement token reused for a different asset' );
	$result = VRodos_Asset_Import_Execution::consume_staged_upload( $token, 2, 1, 7 );
	check( 'ready' === $result['status'] && 0 === $calls && ! is_dir( $dir ), 'Preview failure should preserve the GLB without retry' );
	if ( ! getenv( 'VRODOS_TEST_BLENDER' ) ) {
		echo "Set VRODOS_TEST_BLENDER for Blender integration cases.\n";
		return;
	}

	// Count actual launches on Linux, including any unexpected second invocation during save.
	if ( 'Linux' === PHP_OS_FAMILY ) {
		$wrapper = <<<'SH'
#!/bin/sh
echo "$@" >> "$(dirname "$0")/calls"
exec "$VRODOS_TEST_BLENDER" "$@"
SH;
		file_put_contents( ROOT . 'blender', str_replace( "\r", '', $wrapper ) );
		chmod( ROOT . 'blender', 0700 );
	}
	file_put_contents( ROOT . 'ascii.fbx', '; FBX 7.4.0 project file' );
	$ascii = VRodos_Asset_Import_Blender_Converter::convert_to_glb( ROOT . 'ascii.fbx', 'fbx', ROOT . 'ascii.glb', ROOT, '' );
	check( 'unsupported-ascii-fbx' === $ascii['code'], 'Expected ASCII FBX rejection' );

	$fixture = <<<'PY'
import bpy, json, base64, os
from pathlib import Path
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
bpy.ops.mesh.primitive_cube_add(location=(4, 2, 1))
obj = bpy.context.object
obj.keyframe_insert(data_path="location", frame=1)
obj.location.x += 1
obj.keyframe_insert(data_path="location", frame=10)
bpy.context.scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath("fixture.blend"))
bpy.ops.export_scene.fbx(filepath=os.path.abspath("fixture.fbx"))
bpy.ops.export_scene.gltf(filepath=os.path.abspath("fixture.glb"), export_format="GLB")
bpy.ops.export_scene.gltf(filepath=os.path.abspath("separate.gltf"), export_format="GLTF_SEPARATE")
model = json.loads(Path("separate.gltf").read_text())
for buffer in model["buffers"]:
    buffer["uri"] = "data:application/octet-stream;base64," + base64.b64encode(Path(buffer["uri"]).read_bytes()).decode()
Path("embedded.gltf").write_text(json.dumps(model))
image = bpy.data.images.new("albedo", width=16, height=16)
image.filepath_raw = os.path.abspath("albedo.png")
image.file_format = "PNG"
image.save()
PY;
	file_put_contents( ROOT . 'fixtures.py', $fixture );
	$process = proc_open( [ getenv( 'VRODOS_TEST_BLENDER' ), '-b', '--factory-startup', '--python-exit-code', '1', '--python', ROOT . 'fixtures.py' ], [], $pipes, ROOT );
	check( 0 === proc_close( $process ), 'Fixture generation' );
	file_put_contents( ROOT . 'model.obj', "v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n" );
	file_put_contents( ROOT . 'model.dae', <<<'XML'
<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
<asset><unit meter="1"/><up_axis>Y_UP</up_axis></asset>
<library_geometries><geometry id="mesh"><mesh>
<source id="points"><float_array id="coords" count="12">0 0 0 1 0 0 0 1 0 0 0 1</float_array>
<technique_common><accessor source="#coords" count="4" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
<vertices id="verts"><input semantic="POSITION" source="#points"/></vertices>
<triangles count="4"><input semantic="VERTEX" source="#verts" offset="0"/><p>0 2 1 0 1 3 0 3 2 1 2 3</p></triangles>
</mesh></geometry></library_geometries>
<library_visual_scenes><visual_scene id="scene"><node id="shape"><instance_geometry url="#mesh"/></node></visual_scene></library_visual_scenes>
<scene><instance_visual_scene url="#scene"/></scene>
</COLLADA>
XML
	);
	file_put_contents( ROOT . 'textured.obj', "mtllib test.mtl\nusemtl red\n" . file_get_contents( ROOT . 'model.obj' ) );
	file_put_contents( ROOT . 'test.mtl', "newmtl red\nKd 1 1 1\nmap_Kd albedo.png\n" );
	package( 'textures.zip', [ 'textured.obj', 'test.mtl', 'albedo.png' ] );
	package( 'packed.zip', [ 'fixture.glb' ] );
	package( 'nested.zip', [ 'packed.zip' ] );
	package( 'sidecars.zip', [ 'separate.gltf', 'separate.bin' ] );
	file_put_contents( ROOT . 'external.glb', glb( json_decode( file_get_contents( ROOT . 'separate.gltf' ), true ) ) );
	package( 'repack.zip', [ 'external.glb', 'separate.bin' ] );
	foreach ( [ 'fixture.blend', 'fixture.fbx', 'model.obj', 'model.dae', 'embedded.gltf' ] as $file ) {
		exercise( $file );
		package( "$file.zip", [ $file ] );
		exercise( "$file.zip", true );
	}
	exercise( 'textures.zip' );
	exercise( 'sidecars.zip' );
	exercise( 'repack.zip' );
	exercise( 'repack.zip', true );
	exercise( 'nested.zip' );
	exercise( 'packed.zip', true );
	exercise( 'model.obj', true );
	exercise( 'model.obj', true, true );
	exercise( 'model.obj', false, true, 2 );
	exercise( 'model.obj', false, false, 2 );
	exercise( 'sidecars.zip', false, true, 2 );
	exercise( 'repack.zip', false, true, 2 );
} finally {
	VRodos_Asset_Import_Zip_Package::cleanup_paths( [ ROOT ] );
}
