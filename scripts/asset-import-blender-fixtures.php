<?php
/** Shared CLI fixtures for the VRodos and Immerse Blender integration tests. */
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
function wp_delete_file( $path ) { if ( is_file( $path ) ) { unlink( $path ); } }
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

function check_saved_model( string $file ): void {
	check( ! is_wp_error( VRodos_Asset_Import_Glb_Normalizer::inspect_file( ROOT . 'saved.glb' ) ), 'Invalid GLB' );
	if ( 'direct.glb' !== $file ) {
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
}

function prepare_blender_fixtures(): void {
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
}
