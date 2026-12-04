<?php
declare(strict_types=1);
define( 'ABSPATH', __DIR__ . DIRECTORY_SEPARATOR );

function admin_url( string $path ): string { return 'https://vrodos.test/wp-admin/' . $path; }
function wp_parse_url( string $url ): array|false { return parse_url( $url ); }
function get_post_field( string $field, int $id ): string|int { return $field === 'post_name' ? 'test-project' : $id + 100; }
function get_post_type( int $id ): string { return 'vrodos_asset3d'; }
function has_term( string $slug, string $taxonomy, int $id ): bool { return $slug === 'test-project' && $taxonomy === 'vrodos_asset3d_pgame' && $id === 107; }
function wp_attachment_is_image( int $id ): bool { return in_array( $id, [ 7, 8 ], true ); }
function get_attached_file( int $id, bool $unfiltered ): string { return $GLOBALS['fixture_image']; }
function wp_json_encode( $value ): string { return json_encode( $value, JSON_THROW_ON_ERROR ); }
function wp_generate_password( int $length, bool $special, bool $extra ): string { return str_repeat( 'a', $length ); }
function sanitize_key( string $value ): string { return $value; }
function is_wp_error( $value ): bool { return false; }

class VRodos_Storage_Manager {
	public static function attachment_is_owned_by( int $id, string $type, int $owner ): bool { return $type === 'asset' && $owner === $id + 100; }
	public static function published_project_directory( int $project, string $role ): string { return $GLOBALS['fixture_dir'] . DIRECTORY_SEPARATOR; }
}
class VRodos_Shared_Repository_Manager {
	public static function is_shared_asset( int $id ): bool { return false; }
}
class VRodos_Runtime_URL_Resolver {
	public function runtime_url_for_published_file( int $project, string $role, string $file, $index, string $mode ): string { return "/published/{$project}/{$role}/{$file}"; }
}

require_once __DIR__ . '/../includes/class-vrodos-compiler-resource-publisher.php';

$fixture_dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'vrodos-assessment-image-' . bin2hex( random_bytes( 6 ) );
mkdir( $fixture_dir );
$fixture_image = $fixture_dir . DIRECTORY_SEPARATOR . 'toledo.jpg';
file_put_contents( $fixture_image, 'assessment-image-fixture' );
$published = $fixture_dir . DIRECTORY_SEPARATOR . hash_file( 'sha256', $fixture_image ) . '.jpg';
try {
	$publisher = new VRodos_Compiler_Resource_Publisher();
	( new ReflectionProperty( $publisher, 'project_id' ) )->setValue( $publisher, 42 );
	$publish = new ReflectionMethod( $publisher, 'publish_assessment_images' );
	$private = admin_url( 'admin-ajax.php?action=vrodos_private_media&id=7' );
	$external = 'https://external.test/wp-admin/admin-ajax.php?action=vrodos_private_media&id=8';
	$encode = static fn( array $questions ): string => base64_encode( wp_json_encode( [ 'questions' => $questions ] ) );
	$payload = $encode( [ [ 'imageUrl' => $private ], [ 'imageUrl' => $private ], [ 'imageUrl' => $external ], [ 'question' => 'No image' ] ] );
	$compiled = json_decode( base64_decode( $publish->invoke( $publisher, $payload ) ), true )['questions'];
	$expected = '/published/42/media/' . basename( $published );
	if ( ! is_file( $published ) || $compiled[0]['imageUrl'] !== $expected || $compiled[1]['imageUrl'] !== $expected
		|| $compiled[2]['imageUrl'] !== $external || isset( $compiled[3]['imageUrl'] ) ) {
		throw new RuntimeException( 'Assessment questions must share the published photo without altering external or absent images.' );
	}
	try {
		$publish->invoke( $publisher, $encode( [ [ 'imageUrl' => admin_url( 'admin-ajax.php?action=vrodos_private_media&id=8' ) ] ] ) );
		throw new LogicException( 'The compiler accepted a private image from another project.' );
	} catch ( RuntimeException $error ) {
		if ( ! str_contains( $error->getMessage(), 'Assessment image #8' ) ) {
			throw $error;
		}
	}
} finally {
	foreach ( [ $fixture_image, $published ] as $file ) {
		if ( is_file( $file ) ) unlink( $file );
	}
	rmdir( $fixture_dir );
}

echo "Assessment image publication checks passed.\n";
