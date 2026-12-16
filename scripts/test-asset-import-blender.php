<?php
/** Run the full format matrix with VRODOS_TEST_BLENDER set to an absolute Blender executable. */
declare(strict_types=1);

require __DIR__ . '/asset-import-blender-fixtures.php';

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
	check_saved_model( $file );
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

	prepare_blender_fixtures();
	file_put_contents( ROOT . 'ascii.fbx', '; FBX 7.4.0 project file' );
	$ascii = VRodos_Asset_Import_Blender_Converter::convert_to_glb( ROOT . 'ascii.fbx', 'fbx', ROOT . 'ascii.glb', ROOT, '' );
	check( 'unsupported-ascii-fbx' === $ascii['code'], 'Expected ASCII FBX rejection' );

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
