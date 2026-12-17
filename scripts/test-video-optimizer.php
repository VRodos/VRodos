<?php
/** Queue, replacement and ownership regressions. Real FFmpeg smoke test via VRODOS_TEST_VIDEO. */
define( 'ABSPATH', __DIR__ );
require_once dirname( __DIR__ ) . '/includes/class-vrodos-video-manager.php';

function check_video( bool $value, string $message ): void {
	if ( ! $value ) {
		throw new RuntimeException( $message );
	}
}

class WP_Error {
	public function __construct( public string $code, public string $message ) {}
}
function is_wp_error( $value ): bool { return $value instanceof WP_Error; }
function wp_generate_uuid4(): string { return bin2hex( random_bytes( 16 ) ); }
function get_post_type( $id ): string { return 'vrodos_asset3d'; }
function get_post_mime_type( $id ): string { return 'video/mp4'; }
function get_attached_file( $id, $raw ): string { return __FILE__; }
function get_post_meta( $id, $key, $single ) { return $GLOBALS['meta'][ $key ] ?? ''; }
function update_post_meta( $id, $key, $value, $prev = null ): bool {
	if ( null !== $prev && $prev !== get_post_meta( $id, $key, true ) ) {
		return false;
	}
	$GLOBALS['meta'][ $key ] = $value;
	return true;
}
function wp_schedule_single_event( $ts, $hook, $args, $errors ): bool {
	$GLOBALS['event'] = $args;
	return $GLOBALS['schedule'];
}
function wp_next_scheduled( $hook, $args ): bool { return $GLOBALS['event'] === $args; }
function wp_clear_scheduled_hook( $hook, $args ): void { $GLOBALS['event'] = []; }
function apply_filters( $name, $value, ...$args ) { return $value; }
function do_action( $name, ...$args ): void {}

class VRodos_Storage_Manager {
	public static function attachment_is_owned_by( $id, $type, $owner ): bool { return 7 === $owner && in_array( $id, [ 11, 12, 13 ], true ); }
	public static function attachment_has_role( $id, $role ): bool { return ( 13 === $id ? 'derivatives' : 'source' ) === $role; }
	public static function delete_unreferenced_attachment_if_owned_by( $id, $type, $owner ): void { $GLOBALS['released'][] = $id; }
}

$meta = [ VRodos_Video_Manager::PLAY => 13, VRodos_Video_Manager::SOURCE => 11 ];
$schedule = true;
check_video( is_wp_error( VRodos_Video_Manager::queue( 7, 99 ) ), 'Unowned source accepted.' );
check_video( is_wp_error( VRodos_Video_Manager::queue( 7, 13 ) ), 'Playback copy accepted as source.' );
check_video( true === VRodos_Video_Manager::queue( 7, 12 ), 'Upload was not queued.' );
$stale = $event;
VRodos_Video_Manager::queue( 7, 0, 'revision' );
$next = $event;
VRodos_Video_Manager::queue( 7, 0, 'revision' );
check_video( [ 12 ] === $released && $next === $event, 'Superseded upload or repeated import mishandled.' );
VRodos_Video_Manager::process( ...$stale );
check_video( 'queued' === $meta[ VRodos_Video_Manager::JOB ]['state'], 'Stale event took over.' );
VRodos_Video_Manager::process( ...$event );
check_video( 'failed' === $meta[ VRodos_Video_Manager::JOB ]['state'] && 13 === $meta[ VRodos_Video_Manager::PLAY ], 'Missing download changed playback.' );
$schedule = false;
check_video( is_wp_error( VRodos_Video_Manager::queue( 7, 12 ) ) && [ 12, 12 ] === $released, 'Failed scheduling leaked the upload.' );

$source = getenv( 'VRODOS_TEST_VIDEO' );
if ( $source ) {
	$dir = sys_get_temp_dir() . '/vrodos-video-' . wp_generate_uuid4() . '/';
	mkdir( $dir, 0700 );
	try {
		$result = VRodos_Video_Optimizer::prepare( realpath( $source ), $dir );
		VRodos_Video_Optimizer::thumbnail( $dir );
		$header = file_get_contents( $dir . 'play.mp4', false, null, 0, 256 );
		check_video( str_contains( $header, 'moov' ) && $result['bytes'] > 0 && is_file( $dir . 'poster.jpg' ), 'Missing fast-start MP4 or poster.' );
	} finally {
		foreach ( glob( $dir . '*' ) as $file ) {
			unlink( $file );
		}
		rmdir( $dir );
	}
}
echo "Video optimizer tests passed.\n";
