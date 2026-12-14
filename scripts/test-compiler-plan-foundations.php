<?php

define( 'ABSPATH', __DIR__ );

function admin_url( string $path = '' ): string { return 'https://example.test/wp-admin/' . $path; }
function apply_filters( string $name, $value, ...$args ) {
	if ( 'vrodos_compiled_runtime_context' === $name && isset( $GLOBALS['fixture_result_delivery'] ) ) {
		$GLOBALS['fixture_context_calls']++;
		$GLOBALS['fixture_context_profiles'][] = $args[3]['vrRuntimeProfile'];
		$value['immerseResults'] = $GLOBALS['fixture_result_delivery'];
	}
	return $value;
}

if ( ! class_exists( 'VRodos_Path_Manager' ) ) {
	class VRodos_Path_Manager {
		public static function vendor_url( string $relative = '' ): string { return '/plugin/assets/vendor/' . $relative; }
		public static function plugin_path( string $relative = '' ): string {
			return dirname( __DIR__ ) . '/' . ltrim( str_replace( '\\', '/', $relative ), '/' );
		}
	}
}
if ( ! class_exists( 'VRodos_Core_Manager' ) ) {
	class VRodos_Core_Manager {
		public static function get_builtin_audio_marker_url(): string { return '/plugin/assets/models/runtime/speaker.glb'; }
	}
}
if ( ! function_exists( 'wp_http_validate_url' ) ) {
	function wp_http_validate_url( string $url ) { return filter_var( $url, FILTER_VALIDATE_URL ); }
}

if ( ! function_exists( 'wp_json_encode' ) ) {
	function wp_json_encode( $value, $flags = 0 ) {
		return json_encode( $value, $flags );
	}
}
if ( ! function_exists( 'wp_mkdir_p' ) ) {
	function wp_mkdir_p( string $directory ): bool {
		return is_dir( $directory ) || mkdir( $directory, 0777, true );
	}
}
if ( ! function_exists( 'wp_generate_uuid4' ) ) {
	function wp_generate_uuid4(): string {
		return sprintf( '%08x-%04x-4%03x-a%03x-%012x', random_int( 0, 0xffffffff ), random_int( 0, 0xffff ), random_int( 0, 0xfff ), random_int( 0, 0xfff ), random_int( 0, 0xffffffffffff ) );
	}
}
if ( ! function_exists( 'sanitize_title' ) ) {
	function sanitize_title( string $value ): string {
		$value = strtolower( trim( $value ) );
		$value = preg_replace( '/[^a-z0-9]+/', '-', $value ) ?? $value;
		return trim( $value, '-' );
	}
}
if ( ! function_exists( 'sanitize_text_field' ) ) {
	function sanitize_text_field( string $value ): string {
		return trim( strip_tags( $value ) );
	}
}
if ( ! function_exists( 'sanitize_key' ) ) {
	function sanitize_key( string $value ): string {
		return preg_replace( '/[^a-z0-9_\-]/', '', strtolower( $value ) ) ?? '';
	}
}
if ( ! function_exists( 'sanitize_hex_color' ) ) {
	function sanitize_hex_color( string $value ): string {
		return preg_match( '/^#[0-9a-f]{6}$/i', $value ) ? strtolower( $value ) : '';
	}
}
if ( ! function_exists( 'absint' ) ) {
	function absint( $value ): int {
		return abs( (int) $value );
	}
}
if ( ! function_exists( 'wp_check_filetype' ) ) {
	function wp_check_filetype( string $filename ): array {
		return [ 'type' => str_ends_with( $filename, '.png' ) ? 'image/png' : '' ];
	}
}
if ( ! function_exists( 'wp_parse_url' ) ) {
	function wp_parse_url( string $url, int $component = -1 ) {
		return -1 === $component ? parse_url( $url ) : parse_url( $url, $component );
	}
}
if ( ! function_exists( 'trailingslashit' ) ) {
	function trailingslashit( string $value ): string {
		return rtrim( $value, '/\\' ) . '/';
	}
}
if ( ! function_exists( 'wp_normalize_path' ) ) {
	function wp_normalize_path( string $value ): string {
		return str_replace( '\\', '/', $value );
	}
}
if ( ! function_exists( 'home_url' ) ) {
	function home_url( string $path = '' ): string {
		return 'https://example.test/' . ltrim( $path, '/' );
	}
}
if ( ! function_exists( 'wp_strip_all_tags' ) ) {
	function wp_strip_all_tags( string $value ): string {
		return strip_tags( $value );
	}
}
if ( ! function_exists( 'get_post_meta' ) ) {
	function get_post_meta( int $post_id, string $key, bool $single = false ) {
		if ( isset( $GLOBALS['image_dialog_meta'][ $post_id ][ $key ] ) ) {
			return $GLOBALS['image_dialog_meta'][ $post_id ][ $key ];
		}
		if ( 'vrodos_asset3d_glb' === $key && $post_id > 0 ) {
			return '/uploads/source-' . $post_id . '.glb';
		}
		return $single ? '' : [];
	}
}

require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-assets.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-scene-repository.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-aframe-entity-renderer.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-entity-policy.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-artifact-transaction.php';
require_once __DIR__ . '/../includes/class-vrodos-runtime-settings-contract.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-feature-flags.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-manifest.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-script-planner.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-scene-settings.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-plan-resolver.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-target-renderer.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-link-publisher.php';
require_once __DIR__ . '/../includes/asset-optimization/trait-vrodos-asset-optimization-desktop-profiles.php';

final class VRodos_Test_Desktop_Profile_Asset_Collector {
	use VRodos_Asset_Optimization_Desktop_Profiles;

	public static function collect( $scene_json ): array {
		$assets = [];
		self::collect_desktop_profile_assets( $scene_json, $assets );
		return $assets;
	}
}

function vrodos_foundation_assert( bool $condition, string $label ): void {
	if ( $condition ) {
		return;
	}
	fwrite( STDERR, $label . " failed.\n" );
	exit( 1 );
}

function vrodos_foundation_remove_tree( string $directory ): void {
	if ( ! is_dir( $directory ) ) {
		return;
	}
	foreach ( scandir( $directory ) ?: [] as $entry ) {
		if ( '.' === $entry || '..' === $entry ) {
			continue;
		}
		$path = $directory . DIRECTORY_SEPARATOR . $entry;
		if ( is_dir( $path ) ) {
			vrodos_foundation_remove_tree( $path );
		} else {
			unlink( $path );
		}
	}
	rmdir( $directory );
}

function vrodos_foundation_element_by_id( DOMDocument $dom, string $id ): ?DOMElement {
	$matches = ( new DOMXPath( $dom ) )->query( '//*[@id="' . $id . '"]' );
	$element = false !== $matches ? $matches->item( 0 ) : null;
	return $element instanceof DOMElement ? $element : null;
}

$normalizer = new VRodos_Compiler_Entity_Policy();
$source     = (object) [
	'category_name'  => 'lightSun',
	'position'       => [ 1, 2, 3 ],
	'rotation'       => [ 0, 0, 0 ],
	'scale'          => [ 1, 1, 1 ],
	'follow_camera'  => true,
];
$first      = $normalizer->normalize( $source, 42, 'lightSun0' );
$second     = $normalizer->normalize( $source, 42, 'lightSun0' );
vrodos_foundation_assert( 'light-sun' === $first->category_slug, 'camelCase light category normalization' );
vrodos_foundation_assert( $first->uuid === $second->uuid, 'deterministic object id' );
vrodos_foundation_assert( $first === $source, 'compile-plan entity normalization avoids a redundant JSON clone' );
vrodos_foundation_assert( ! property_exists( $source, 'follow_camera' ), 'compile-plan entity drops compatibility-only fields' );

$registry = new VRodos_Compiler_Entity_Policy();
$light_aliases = [
	'light-sun'     => [ 'lightSun', 'lightsun', 'light-sun' ],
	'light-spot'    => [ 'lightSpot', 'lightspot', 'light-spot' ],
	'light-lamp'    => [ 'lightLamp', 'lightlamp', 'light-lamp' ],
	'light-ambient' => [ 'lightAmbient', 'lightambient', 'light-ambient' ],
];
foreach ( $light_aliases as $expected => $aliases ) {
	foreach ( $aliases as $alias ) {
		$canonical = $normalizer->canonical_category( $alias );
		vrodos_foundation_assert( $expected === $canonical, 'canonical light category: ' . $alias );
		vrodos_foundation_assert( 'light' === $registry->family_for( $canonical ), 'light alias renderer family: ' . $alias );
	}
}
foreach ( [ 'walkableSurface' => 'walkable-surface', 'collisionProxy' => 'collision-proxy', 'poiLink' => 'poi-link', 'poiChat' => 'poi-chat', 'poiImageText' => 'poi-imagetext', '3dText' => '3d-text', 'primitivePlane' => 'primitive-plane' ] as $alias => $expected ) {
	vrodos_foundation_assert( $expected === $normalizer->canonical_category( $alias ), 'canonical entity category: ' . $alias );
}
vrodos_foundation_assert( 'primitive' === $registry->family_for( 'primitive-plane' ), 'plane uses the primitive renderer family' );
vrodos_foundation_assert( 'teleport' === $registry->family_for( 'teleport-point' ), 'teleport points have a procedural renderer family' );

vrodos_foundation_assert(
	'walkable-surface' === $normalizer->effective_category( (object) [ 'category_slug' => 'decoration', 'sceneAssetRole' => 'walkable-surface' ] ),
	'decoration placement can resolve as walkable'
);
vrodos_foundation_assert(
	'decoration' === $normalizer->effective_category( (object) [ 'category_slug' => 'walkable-surface', 'sceneAssetRole' => 'decoration' ] ),
	'walkable placement can resolve as decoration'
);
vrodos_foundation_assert(
	'decoration' === $normalizer->effective_category( (object) [ 'category_slug' => 'decoration', 'sceneAssetRole' => 'invalid' ] ),
	'invalid placement role is ignored'
);
vrodos_foundation_assert(
	'door' === $normalizer->effective_category( (object) [ 'category_slug' => 'door', 'sceneAssetRole' => 'walkable-surface' ] ),
	'placement role on an ineligible category is ignored'
);
vrodos_foundation_assert(
	'door' === $normalizer->effective_category( (object) [ 'category_slug' => 'decoration', 'sceneAssetRole' => 'door' ] ),
	'decoration placement can resolve as a door'
);
vrodos_foundation_assert(
	'primitive-plane' === $normalizer->effective_category( (object) [ 'category_slug' => 'primitive-plane', 'sceneAssetRole' => 'door' ] ),
	'planes cannot use the GLB door role'
);

if ( class_exists( 'DOMDocument' ) ) {
	$dom     = new DOMDocument( '1.0', 'UTF-8' );
	$scene   = $dom->createElement( 'a-scene' );
	$assets  = $dom->createElement( 'a-assets' );
	$dom->appendChild( $scene );
	$scene->appendChild( $assets );
	$renderer = new VRodos_Compiler_AFrame_Entity_Renderer(
		new VRodos_Compiler_Runtime_Assets(),
		new VRodos_Compiler_Scene_Repository(),
		static fn ( $url ) => $url
	);
	$renderer->configure( '/plugin/', true );
	foreach ( [ 'desktop', 'headset', 'pc-rendered-vr' ] as $teleport_profile ) {
		$teleport_dom = new DOMDocument( '1.0', 'UTF-8' );
		$teleport_scene = $teleport_dom->appendChild( $teleport_dom->createElement( 'a-scene' ) );
		$teleport_assets = $teleport_scene->appendChild( $teleport_dom->createElement( 'a-assets' ) );
		$world = $renderer->get_or_create_authored_world_container( $teleport_dom, $teleport_scene );
		$renderer->render_scene_objects( $teleport_dom, $teleport_scene, $teleport_assets, [ 'destination' => (object) [
			'category_slug' => 'teleport-point', 'uuid' => 'destination',
			'asset_name' => 'Temple "entrance" & gallery',
			'position' => [ 8, 3, -4 ], 'rotation' => [ 0, M_PI / 2, 0 ], 'scale' => [ 2, 1, 2 ],
		], 'second' => (object) [
			'category_slug' => 'teleport-point', 'uuid' => 'second', 'asset_name' => 'Courtyard',
			'position' => [ 1, 0, 2 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
		] ], 1, 42, [ 'container' => $world, 'scene_settings' => [ 'vrRuntimeProfile' => $teleport_profile ] ] );
		$teleport = ( new DOMXPath( $teleport_dom ) )->query( '//*[@vrodos-teleport-point]' )->item( 0 );
		$second = ( new DOMXPath( $teleport_dom ) )->query( '//*[@vrodos-teleport-point]' )->item( 1 );
		vrodos_foundation_assert( '1' === $teleport->getAttribute( 'data-vrodos-teleport-order' ) && '2' === $second->getAttribute( 'data-vrodos-teleport-order' ), "$teleport_profile numbers follow authoring order and reset per variant" );
		vrodos_foundation_assert( 'Temple "entrance" & gallery' === $teleport->getAttribute( 'data-vrodos-teleport-label' ), 'authored display names reach the destination menu' );
		vrodos_foundation_assert( str_contains( $teleport_dom->saveHTML(), '&amp; gallery' ), 'destination labels are escaped as HTML attributes' );
		vrodos_foundation_assert( $teleport instanceof DOMElement && $teleport->parentNode === $world, "$teleport_profile teleport belongs to the authored world" );
		vrodos_foundation_assert( '8 3 -4' === $teleport->getAttribute( 'position' ), 'teleport position is the authored floor destination' );
		vrodos_foundation_assert( '0 90 0' === $teleport->getAttribute( 'rotation' ) && '2 1 2' === $teleport->getAttribute( 'scale' ), 'teleport appearance preserves authored transforms' );
		vrodos_foundation_assert( 'raycastable hideable' === $teleport->getAttribute( 'class' ), 'teleport is clickable without navigation collision' );
		vrodos_foundation_assert( ! $teleport->hasAttribute( 'gltf-model' ) && ! $teleport->hasAttribute( 'vrodos-float' ), 'teleport needs no model and does not float' );
		vrodos_foundation_assert( 'cast: false; receive: false' === $teleport->getAttribute( 'shadow' ), 'teleport does not cast or receive shadows' );
		vrodos_foundation_assert( 0 === $teleport_assets->childNodes->length, 'teleport publishes no external media' );
	}
	$renderer->render_scene_objects(
		$dom,
		$scene,
		$assets,
		[
			'sun' => (object) [
				'category_name' => 'lightSun',
				'position' => [ 0, 3, 0 ],
				'rotation' => [ 0, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
				'lightcolor' => [ 1, 1, 1 ],
				'lightintensity' => 1,
			],
			'unknown' => (object) [
				'category_name' => 'futureEntity',
				'position' => [ 0, 0, 0 ],
				'rotation' => [ 0, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			],
			'convertedWalkable' => (object) [
				'category_slug' => 'decoration',
				'sceneAssetRole' => 'walkable-surface',
				'vrodosAssetOriginMode' => 'bounds-center',
				'asset_id' => 701,
				'glb_path' => '/converted-walkable.glb',
				'walkableBehavior' => 'auto',
				'position' => [ 100, 0, 0 ],
				'rotation' => [ 0, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			],
			'convertedDecoration' => (object) [
				'vrodosCollisionBounds' => [ 'schemaVersion' => 1, 'min' => [ -1, -2, -3 ], 'max' => [ 1, 2, 3 ], 'center' => [ 0, 0, 0 ] ],
				'category_slug' => 'walkable-surface',
				'sceneAssetRole' => 'decoration',
				'asset_id' => 702,
				'glb_path' => '/converted-decoration.glb',
				'compiledCollisionEnabled' => true,
				'walkableBehavior' => 'precise',
				'position' => [ 100, 0, 0 ],
				'rotation' => [ 0, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			],
			'defaultCollidableDecoration' => (object) [
				'vrodosCollisionBounds' => [ 'schemaVersion' => 1, 'min' => [ -1, -2, -3 ], 'max' => [ 1, 2, 3 ], 'center' => [ 0, 0, 0 ] ],
				'category_slug' => 'decoration',
				'asset_id' => 703,
				'glb_path' => '/default-collidable-decoration.glb',
				'position' => [ 100, 0, 0 ],
				'rotation' => [ 0, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			],
			'disabledCollisionDecoration' => (object) [
				'category_slug' => 'decoration',
				'asset_id' => 704,
				'glb_path' => '/disabled-collision-decoration.glb',
				'compiledCollisionEnabled' => false,
				'position' => [ 100, 0, 0 ],
				'rotation' => [ 0, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			],
			'proceduralGround' => (object) [
				'category_slug' => 'primitive-plane',
				'planeWidth' => 30,
				'planeDepth' => 12,
				'surfaceColor' => '#d0d0d0',
				'surfaceRoughness' => 0.8,
				'surfaceMetalness' => 0.1,
				'surfaceTileSizeMeters' => 3,
				'surfaceNormalScale' => 0.75,
				'surfaceAoIntensity' => 0.6,
				'surfaceAlbedoUrl' => '/published/ground-albedo.jpg',
				'surfaceNormalUrl' => '/published/ground-normal.jpg',
				'surfaceRoughnessUrl' => '/published/ground-roughness.jpg',
				'surfaceAoUrl' => '/published/ground-ao.jpg',
				'surfaceMetalnessUrl' => '/published/ground-metalness.jpg',
				'surfaceDisplacementUrl' => '/private/ground-displacement.jpg',
				'surfaceNormalYSign' => -1,
				'surfaceAntiTilingEnabled' => true,
				'surfaceAntiTilingPatchTiles' => 1.25,
				'surfaceAntiTilingBlendSharpness' => 4,
				'position' => [ 0, 0, 0 ],
				'rotation' => [ -pi() / 2, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			],
		],
		1,
		42,
		[ 'scene_settings' => [ 'vrRuntimeProfile' => 'desktop' ], 'container' => $scene ]
	);
	// Image dialogs keep the normal image renderer and only add interaction for nonblank text.
	foreach ( [
		'title' => [ 'Έκθεμα; "τίτλος"', '' ],
		'description' => [ '', "Πρώτη γραμμή;\n<b>Literal text</b> & \"quotes\"" ],
		'both' => [ 'Title', 'Description' ],
		'blank' => [ " \t", "\n " ],
		'empty' => [ '', '' ],
	] as $case => [ $title, $description ] ) {
		$image_dom = new DOMDocument( '1.0', 'UTF-8' );
		$image_scene = $image_dom->appendChild( $image_dom->createElement( 'a-scene' ) );
		$image_assets = $image_scene->appendChild( $image_dom->createElement( 'a-assets' ) );
		$renderer->render_scene_objects( $image_dom, $image_scene, $image_assets, [ 'picture' => (object) [
			'uuid' => 'picture', 'category_slug' => 'image', 'image_path' => '/picture.png',
			'poi_img_title' => $title, 'poi_img_content' => $description, 'poi_img_path' => '/must-not-appear.jpg',
			'position' => [ 2, 3, 4 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 2, 1, 1 ],
		] ], 1, 42 );
		$xpath = new DOMXPath( $image_dom );
		$parent = $xpath->query( '//*[@id="image-display_picture"]' )->item( 0 );
		$plane = $xpath->query( './a-plane', $parent )->item( 0 );
		$interactive = '' !== trim( $title ) || '' !== trim( $description );
		vrodos_foundation_assert( $interactive === $plane->hasAttribute( 'info-panel' ), "$case image interaction" );
		vrodos_foundation_assert( $interactive === str_contains( $plane->getAttribute( 'class' ), 'raycastable' ), "$case image raycast target" );
		vrodos_foundation_assert( '2 3 4' === $parent->getAttribute( 'position' ) && '2 1 1' === $parent->getAttribute( 'scale' ), 'image keeps transforms on its parent' );
		vrodos_foundation_assert( str_contains( $plane->getAttribute( 'material' ), 'side: double' ), 'image remains visible and selectable from both faces' );
		if ( $interactive ) {
			vrodos_foundation_assert( trim( $title ) === $plane->getAttribute( 'data-vrodos-poi-title' ) && trim( $description ) === $plane->getAttribute( 'data-vrodos-poi-description' ), 'image text preserves Unicode, punctuation and literal markup safely in attributes' );
			vrodos_foundation_assert( '' === $plane->getAttribute( 'data-vrodos-poi-image-src' ) && ! str_contains( $image_dom->saveHTML(), 'must-not-appear' ), 'image is a trigger, not a dialog photo' );
		}
	}
	$poi_dom = new DOMDocument( '1.0', 'UTF-8' );
	foreach ( [ 'terrain', 'building', 'invalid' ] as $surface_type ) {
		foreach ( [ 'auto', 'receiver', 'none' ] as $shadow_override ) {
			$building_dom = new DOMDocument( '1.0', 'UTF-8' );
			$building_scene = $building_dom->createElement( 'a-scene' );
			$building_dom->appendChild( $building_scene );
			$building_assets = $building_dom->createElement( 'a-assets' );
			$building_scene->appendChild( $building_assets );
			$renderer->render_scene_objects( $building_dom, $building_scene, $building_assets, [ 'room' => (object) [
				'category_slug' => 'walkable-surface', 'asset_id' => 710, 'glb_path' => '/room.glb',
				'walkableSurfaceType' => $surface_type, 'vrodosShadowRole' => $shadow_override,
				'compiledCollisionEnabled' => true,
				'position' => [ 0, 0, 0 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
			] ], 1, 42 );
			$building_entity = ( new DOMXPath( $building_dom ) )->query( '//*[@data-vrodos-asset-id="710"]' )->item( 0 );
			$expected_type = 'building' === $surface_type ? 'building' : 'terrain';
			$expected_shadow = 'auto' === $shadow_override ? ( 'building' === $surface_type ? 'caster-receiver' : 'receiver' ) : $shadow_override;
			vrodos_foundation_assert( $expected_type === $building_entity->getAttribute( 'data-vrodos-walkable-type' ), 'walkable classification is explicit and defaults to terrain' );
			vrodos_foundation_assert( $expected_shadow === $building_entity->getAttribute( 'data-vrodos-shadow-role' ), 'buildings block sun while terrain and authored overrides retain their policy' );
			vrodos_foundation_assert( 'navmesh' === $building_entity->getAttribute( 'data-vrodos-collision-role' ), 'building classification retains walking collision' );
		}
	}
	$poi_scene = $poi_dom->createElement( 'a-scene' );
	$poi_dom->appendChild( $poi_scene );
	$poi_assets = $poi_dom->createElement( 'a-assets' );
	$poi_scene->appendChild( $poi_assets );
	$poi_objects = [];
	foreach ( [ 'decoration', 'walkable-surface' ] as $physical ) {
		$poi_objects[ $physical ] = $normalizer->normalize( (object) [
			'category_slug' => 'decoration', 'sceneAssetRole' => 'poi-imagetext', 'scenePoiPhysicalRole' => $physical,
			'uuid' => 'poi-' . $physical, 'glb_path' => '/same-model.glb', 'asset_id' => 701,
			'vrodosAssetOriginMode' => 'bounds-center',
			'vrodosCollisionBounds' => [ 'schemaVersion' => 1, 'min' => [ -1, -1, -1 ], 'max' => [ 1, 1, 1 ], 'center' => [ 0, 0, 0 ] ],
			'poi_img_title' => 'Έκθεμα', 'poi_img_content' => "Πρώτη γραμμή\nAsegúrate de que encaja con la sartén. ¿Puedes continuar?",
			'poi_img_path' => 'decoration' === $physical ? '/published/photo.jpg' : '',
			'compiledCollisionEnabled' => true, 'walkableBehavior' => 'auto',
			'position' => [ 2, 3, 4 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 2, 2, 2 ],
		], 42, $physical );
	}
	$renderer->render_scene_objects( $poi_dom, $poi_scene, $poi_assets, $poi_objects, 1, 42 );
	$poi_xpath = new DOMXPath( $poi_dom );
	foreach ( $poi_objects as $physical => $poi ) {
		$entity = $poi_xpath->query( '//*[@info-panel="poi-' . $physical . '"]' )->item( 0 );
		vrodos_foundation_assert( $entity instanceof DOMElement, 'converted model has POI interaction' );
		vrodos_foundation_assert( 'Έκθεμα' === $entity->getAttribute( 'data-vrodos-poi-title' ) && $poi->poi_img_content === $entity->getAttribute( 'data-vrodos-poi-description' ), 'POI preserves Greek and Spanish multiline content' );
		vrodos_foundation_assert( $poi->poi_img_path === $entity->getAttribute( 'data-vrodos-poi-image-src' ), 'each placement has its own optional photo' );
		vrodos_foundation_assert( ! str_contains( $entity->getAttribute( 'class' ), 'menu-button' ), 'converted model does not adopt POI button presentation' );
		vrodos_foundation_assert( ( 'decoration' === $physical ) === $entity->hasAttribute( 'vrodos-door-indicator' ) && ! $entity->hasAttribute( 'vrodos-hypnotic-hover' ), 'converted decorative POIs replace floating with a diamond indicator' );
		vrodos_foundation_assert( '2 3 4' === $entity->getAttribute( 'position' ) && '2 2 2' === $entity->getAttribute( 'scale' ), 'conversion preserves transforms' );
		vrodos_foundation_assert( ( 'walkable-surface' === $physical ) === $entity->hasAttribute( 'data-vrodos-navmesh' ), 'POI keeps original navigation role' );
		if ( 'decoration' === $physical ) {
			vrodos_foundation_assert( 1 === $poi_xpath->query( './a-entity[@vrodos-box-collider]', $entity )->length, 'converted decoration keeps its source-bounds box' );
		}
	}
	$no_hover_renderer = new VRodos_Compiler_AFrame_Entity_Renderer(
		new VRodos_Compiler_Runtime_Assets(),
		new VRodos_Compiler_Scene_Repository(),
		static fn ( $url ) => $url
	);
	$no_hover_renderer->configure( '/plugin/', false );
	$no_hover_dom = new DOMDocument( '1.0', 'UTF-8' );
	$no_hover_scene = $no_hover_dom->createElement( 'a-scene' );
	$no_hover_dom->appendChild( $no_hover_scene );
	$no_hover_assets = $no_hover_dom->createElement( 'a-assets' );
	$no_hover_scene->appendChild( $no_hover_assets );
	$no_hover_renderer->render_scene_objects( $no_hover_dom, $no_hover_scene, $no_hover_assets, [ 'decoration' => $poi_objects['decoration'] ], 1, 42 );
	vrodos_foundation_assert( 0 === ( new DOMXPath( $no_hover_dom ) )->query( '//*[@vrodos-door-indicator or @vrodos-hypnotic-hover]' )->length, 'converted decoration respects disabled scene indicators' );
	vrodos_foundation_assert( ( new VRodos_Compiler_Runtime_Feature_Flags() )->has_spatial_ui_content( (object) [ 'objects' => (object) $poi_objects ] ), 'converted POIs require spatial UI' );

	$media_dom = new DOMDocument( '1.0', 'UTF-8' );
	$media_scene = $media_dom->createElement( 'a-scene' );
	$media_assets = $media_dom->createElement( 'a-assets' );
	$media_dom->appendChild( $media_scene );
	$media_scene->appendChild( $media_assets );
	$media_renderer = new VRodos_Compiler_AFrame_Entity_Renderer(
		new VRodos_Compiler_Runtime_Assets(), new VRodos_Compiler_Scene_Repository(), static fn ( $url ) => $url
	);
	$media_renderer->configure( '/plugin/', true );
	$media_renderer->render_scene_objects( $media_dom, $media_scene, $media_assets, [
		'video' => (object) [
			'uuid' => 'two-faced-video', 'category_slug' => 'video',
			'video_path' => '/sample.mp4', 'screenshot_path' => '/poster.png',
			'video_autoplay' => '1', 'video_loop' => '0',
			'position' => [ -2.5, 0, 0 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
		],
		'loop-only-video' => (object) [
			'uuid' => 'loop-only-video', 'category_slug' => 'video',
			'video_path' => '/sample.mp4', 'video_autoplay' => '0', 'video_loop' => '1',
			'position' => [ -2.5, 0, 2 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
		],
		'text' => (object) [
			'uuid' => 'two-faced-text', 'category_slug' => '3d-text', 'text_content' => "¿Puedes identificar los ingredientes? ÁÉÍÓÚÜÑ àèòçï · Ελληνικά άέήίόύώ\nSecond line",
			'position' => [ 1, 0, 0 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
		],
	], 1, 42, [ 'scene_settings' => [ 'vrRuntimeProfile' => 'desktop' ], 'container' => $media_scene ] );
	$media_xpath = new DOMXPath( $media_dom );
	$video_display = $media_xpath->query( '//*[@id="video-display_two-faced-video"]' )->item( 0 );
	vrodos_foundation_assert( $video_display instanceof DOMElement, 'video emits one display entity' );
	vrodos_foundation_assert( 'true' === $video_display->getAttribute( 'data-vrodos-video-autoplay' ) && 'false' === $video_display->getAttribute( 'data-vrodos-video-loop' ), 'compiled video autoplay and loop are independent' );
	$loop_only_display = $media_xpath->query( '//*[@id="video-display_loop-only-video"]' )->item( 0 );
	vrodos_foundation_assert( $loop_only_display instanceof DOMElement && 'false' === $loop_only_display->getAttribute( 'data-vrodos-video-autoplay' ) && 'true' === $loop_only_display->getAttribute( 'data-vrodos-video-loop' ), 'compiled loop-only video stays interactive' );
	vrodos_foundation_assert( 'primitive: vrodos-two-sided-plane; width: 4; height: 3' === $video_display->getAttribute( 'geometry' ), 'video uses readable front and rear geometry' );
	vrodos_foundation_assert( str_contains( $video_display->getAttribute( 'material' ), 'side: front' ), 'video renders only outward faces' );
	vrodos_foundation_assert( 1 === $media_xpath->query( 'self::*[@video-controls]', $video_display )->length, 'both video faces share one playback controller' );
	vrodos_foundation_assert( 2 === $media_xpath->query( './a-entity[@vrodos-3d-play-icon]', $video_display )->length, 'video has two play hints' );
	vrodos_foundation_assert( 0 === $media_xpath->query( './/*[@vrodos-door-indicator or @vrodos-hypnotic-hover]', $video_display )->length, 'video play hints have no floating indicators' );
	$rear_hint = $media_xpath->query( './a-entity[@id="video-playhint-back_two-faced-video"]', $video_display )->item( 0 );
	vrodos_foundation_assert( '0 0 -0.1' === $rear_hint->getAttribute( 'position' ) && '0 180 0' === $rear_hint->getAttribute( 'rotation' ), 'rear play hint faces outwards' );
	$text_panel = $media_xpath->query( '//*[@id="text-panel_two-faced-text"]' )->item( 0 );
	$text_faces = $media_xpath->query( './a-entity', $text_panel );
	vrodos_foundation_assert( 2 === $text_faces->length, 'text slab has two face containers' );
	vrodos_foundation_assert( '0 180 0' === $text_faces->item( 1 )->getAttribute( 'rotation' ), 'rear text face rotates as a whole to retain left alignment' );
	foreach ( $text_faces as $text_face ) {
		$face_label = $media_xpath->query( './a-text', $text_face )->item( 0 );
		vrodos_foundation_assert( '/plugin/assets/vendor/fonts/noto-sans/NotoSans-Regular-msdf.json' === $face_label->getAttribute( 'font' ), 'both text faces use the bundled multilingual font' );
		vrodos_foundation_assert( '/plugin/assets/vendor/fonts/noto-sans/NotoSans-Regular-msdf.png' === $face_label->getAttribute( 'font-image' ), 'both text faces use the local font atlas image' );
		vrodos_foundation_assert( 'msdf' === $face_label->getAttribute( 'shader' ), 'both text faces use the MSDF shader' );
		vrodos_foundation_assert( 'false' === $face_label->getAttribute( 'negate' ), 'generated positive-inside MSDF glyphs render ink rather than their bounding rectangles' );
		vrodos_foundation_assert( "¿Puedes identificar los ingredientes? ÁÉÍÓÚÜÑ àèòçï · Ελληνικά άέήίόύώ\nSecond line" === $face_label->getAttribute( 'value' ), 'both text faces preserve multiline content' );
		vrodos_foundation_assert( 'left' === $face_label->getAttribute( 'align' ) && 'side: front; transparent: true' === $face_label->getAttribute( 'material' ), 'text faces retain readable orientation and alignment' );
		vrodos_foundation_assert( 4 === $media_xpath->query( './a-box', $text_face )->length, 'both text faces have identical borders' );
	}

	$lights = $dom->getElementsByTagName( 'a-light' );
	vrodos_foundation_assert( 1 === $lights->length, 'light renderer emits a-light' );
	vrodos_foundation_assert( str_contains( $lights->item( 0 )->getAttribute( 'light' ), 'type: directional' ), 'sun renderer emits directional light' );
	$role_xpath = new DOMXPath( $dom );
	$converted_walkable = $role_xpath->query( '//*[@data-vrodos-asset-id="701"]' )->item( 0 );
	$converted_decoration = $role_xpath->query( '//*[@data-vrodos-asset-id="702"]' )->item( 0 );
	$default_collidable_decoration = $role_xpath->query( '//*[@data-vrodos-asset-id="703"]' )->item( 0 );
	$disabled_collision_decoration = $role_xpath->query( '//*[@data-vrodos-asset-id="704"]' )->item( 0 );
	vrodos_foundation_assert( $converted_walkable instanceof DOMElement, 'converted walkable is rendered' );
	vrodos_foundation_assert( $converted_walkable->hasAttribute( 'vrodos-glb-animation' ), 'critical authored GLBs autoplay embedded animations' );
	vrodos_foundation_assert( 'bounds-center' === $converted_walkable->getAttribute( 'vrodos-model-origin' ), 'marked GLBs emit the bounds-center runtime component' );
	vrodos_foundation_assert( 'true' === $converted_walkable->getAttribute( 'data-vrodos-navmesh' ), 'converted walkable emits navmesh attributes' );
	vrodos_foundation_assert( 'auto' === $converted_walkable->getAttribute( 'data-vrodos-walk-behavior' ), 'converted walkable keeps Auto behavior' );
	vrodos_foundation_assert( 'critical' === $converted_walkable->getAttribute( 'data-vrodos-load-phase' ), 'converted walkable loads critically' );
	vrodos_foundation_assert( 'navmesh' === $converted_walkable->getAttribute( 'data-vrodos-collision-role' ), 'converted walkable collision resolves as navmesh' );
	vrodos_foundation_assert( $converted_decoration instanceof DOMElement, 'converted decoration is rendered' );
	vrodos_foundation_assert( $converted_decoration->hasAttribute( 'vrodos-glb-animation' ), 'lazy authored GLBs autoplay embedded animations' );
	vrodos_foundation_assert( ! $converted_decoration->hasAttribute( 'vrodos-model-origin' ), 'unmarked legacy GLBs preserve their authored origin' );
	vrodos_foundation_assert( ! $converted_decoration->hasAttribute( 'data-vrodos-navmesh' ), 'converted decoration omits navmesh attributes' );
	vrodos_foundation_assert( 'lazy' === $converted_decoration->getAttribute( 'data-vrodos-load-phase' ), 'converted decoration uses normal deferred loading' );
	vrodos_foundation_assert( ! $converted_decoration->hasAttribute( 'data-vrodos-collider' ), 'decoration visual does not enter collision world' );
	vrodos_foundation_assert( 1 === $role_xpath->query( './a-entity[@vrodos-box-collider]', $converted_decoration )->length, 'converted decoration has one box collider' );
	vrodos_foundation_assert( 1 === $role_xpath->query( './a-entity[@vrodos-box-collider]', $default_collidable_decoration )->length, 'default decoration has one box collider' );
	vrodos_foundation_assert( ! $disabled_collision_decoration->hasAttribute( 'data-vrodos-collider' ), 'explicitly disabled decoration collision remains disabled' );
	$procedural_ground = $dom->getElementsByTagName( 'a-plane' )->item( 0 );
	vrodos_foundation_assert( $procedural_ground instanceof DOMElement, 'primitive plane emits an A-Frame plane' );
	vrodos_foundation_assert( '30' === $procedural_ground->getAttribute( 'width' ) && '12' === $procedural_ground->getAttribute( 'height' ), 'primitive plane keeps authored dimensions' );
	vrodos_foundation_assert( '-90 0 0' === $procedural_ground->getAttribute( 'rotation' ), 'primitive plane keeps its horizontal editor rotation' );
	vrodos_foundation_assert( 'true' === $procedural_ground->getAttribute( 'data-vrodos-navmesh' ), 'primitive plane defaults to a walkable navmesh' );
	vrodos_foundation_assert( 'navmesh' === $procedural_ground->getAttribute( 'data-vrodos-collision-role' ), 'primitive plane collision is a navigation surface' );
	vrodos_foundation_assert( 'walkable-surface' === $procedural_ground->getAttribute( 'data-vrodos-collision-category' ), 'primitive plane exposes its semantic collision category' );
	$plane_material = VRodos_Compiler_AFrame_DOM_Helper::parse_component_attribute( $procedural_ground->getAttribute( 'material' ) );
	vrodos_foundation_assert( '10 4' === $plane_material['repeat'], 'plane albedo repeats by metres per tile' );
	vrodos_foundation_assert( '10 4' === $plane_material['normalTextureRepeat'], 'plane normal map repeat stays aligned' );
	vrodos_foundation_assert( '10 4' === $plane_material['roughnessTextureRepeat'], 'plane roughness map repeat stays aligned' );
	vrodos_foundation_assert( '10 4' === $plane_material['ambientOcclusionTextureRepeat'], 'plane AO map repeat stays aligned' );
	vrodos_foundation_assert( '10 4' === $plane_material['metalnessTextureRepeat'], 'plane metalness map repeat stays aligned' );
	vrodos_foundation_assert( '0.75 -0.75' === $plane_material['normalScale'], 'DirectX normal packages invert the compiled normal Y scale' );
	vrodos_foundation_assert( $procedural_ground->hasAttribute( 'vrodos-stochastic-tiling' ), 'textured planes emit the stochastic PBR tiling component' );
	$variation = VRodos_Compiler_AFrame_DOM_Helper::parse_component_attribute( $procedural_ground->getAttribute( 'vrodos-stochastic-tiling' ) );
	vrodos_foundation_assert( '1.25' === ( $variation['patchTiles'] ?? '' ) && '4' === ( $variation['blendSharpness'] ?? '' ), 'compiled stochastic tiling preserves authored patch controls' );
	vrodos_foundation_assert( ! str_contains( $procedural_ground->getAttribute( 'material' ), 'displacement' ), 'stored displacement remains authoring-only' );
	vrodos_foundation_assert( 5 === $assets->getElementsByTagName( 'img' )->length, 'active plane PBR maps are emitted as A-Frame image assets' );
	$render_diagnostics = $renderer->build_compile_diagnostics( $dom );
	vrodos_foundation_assert( 1 === count( $render_diagnostics['warnings'] ?? [] ), 'unknown categories emit one diagnostic' );

	foreach ( [ 'headset', 'desktop', 'pc-rendered-vr' ] as $plane_profile ) {
		$plane_dom = new DOMDocument( '1.0', 'UTF-8' );
		$plane_scene = $plane_dom->appendChild( $plane_dom->createElement( 'a-scene' ) );
		$plane_assets = $plane_scene->appendChild( $plane_dom->createElement( 'a-assets' ) );
		$renderer->render_scene_objects(
			$plane_dom, $plane_scene, $plane_assets,
			[ 'profileGround' => (object) [
				'category_slug' => 'primitive-plane',
				'planeWidth' => 130,
				'planeDepth' => 190,
				'surfaceTileSizeMeters' => 4,
				'surfaceAlbedoUrl' => '/published/ground-albedo.jpg',
				'surfaceNormalUrl' => '/published/ground-normal.jpg',
				'surfaceNormalYSign' => 1,
				'surfaceAntiTilingEnabled' => true,
				'position' => [ 0, 0, 0 ],
				'rotation' => [ -pi() / 2, 0, 0 ],
				'scale' => [ 1, 1, 1 ],
			], 'surveyCube' => (object) [
				'category_slug' => 'decoration', 'asset_id' => 78, 'glb_path' => '/survey-cube.glb',
				'vrodosCollisionBounds' => [ 'schemaVersion' => 1, 'min' => [ -500, -500, -500 ], 'max' => [ 500, 500, 500 ], 'center' => [ 0, 0, 0 ] ],
				'compiledCollisionEnabled' => true,
				'position' => [ 15.25, 0.5, -4 ], 'rotation' => [ 0, M_PI / 4, 0 ], 'scale' => [ 0.001, 0.001, 0.001 ],
			] ],
			1, 42, [ 'scene_settings' => [ 'vrRuntimeProfile' => $plane_profile ], 'container' => $plane_scene ]
		);
		$survey_box = ( new DOMXPath( $plane_dom ) )->query( '//*[@vrodos-box-collider]' )->item( 0 );
		vrodos_foundation_assert( $survey_box instanceof DOMElement && 'center: 0 0 0; size: 1000 1000 1000' === $survey_box->getAttribute( 'vrodos-box-collider' )
			&& '0.001 0.001 0.001' === $survey_box->parentNode->getAttribute( 'scale' )
			&& '15.25 0.5 -4' === $survey_box->parentNode->getAttribute( 'position' ), $plane_profile . ' preserves a calibrated one-metre cube and scales its source collider exactly once' );
		$profile_ground = $plane_dom->getElementsByTagName( 'a-plane' )->item( 0 );
		vrodos_foundation_assert( ( 'headset' !== $plane_profile ) === $profile_ground->hasAttribute( 'vrodos-stochastic-tiling' ), $plane_profile . ' applies plane texture variation policy' );
		$profile_material = VRodos_Compiler_AFrame_DOM_Helper::parse_component_attribute( $profile_ground->getAttribute( 'material' ) );
		vrodos_foundation_assert( isset( $profile_material['src'], $profile_material['normalMap'] ) && '32.5 47.5' === $profile_material['repeat'] && '32.5 47.5' === $profile_material['normalTextureRepeat'], $plane_profile . ' preserves plane PBR maps and authored tiling' );
		vrodos_foundation_assert( 'navmesh' === $profile_ground->getAttribute( 'data-vrodos-collision-role' ), $plane_profile . ' preserves walkable plane collision' );
	}

	$profile_object = (object) [
		'category_slug' => 'decoration',
		'vrodosAssetOriginMode' => 'bounds-center',
		'asset_id' => 77,
		'vrodosCollisionBounds' => [ 'schemaVersion' => 1, 'min' => [ -1, -2, -3 ], 'max' => [ 1, 2, 3 ], 'center' => [ 0, 0, 0 ] ],
		'glb_path' => '/published/low.glb',
		'desktop_profile_glb_urls' => (object) [
			'low' => '/published/low.glb',
			'medium' => '/published/medium.glb',
			'high' => '/published/high.glb',
		],
		'position' => [ 0, 0, 0 ],
		'rotation' => [ 0, 0, 0 ],
		'scale' => [ 1, 1, 1 ],
	];
	$adaptive_dom = new DOMDocument( '1.0', 'UTF-8' );
	$adaptive_scene = $adaptive_dom->createElement( 'a-scene' );
	$adaptive_assets = $adaptive_dom->createElement( 'a-assets' );
	$adaptive_dom->appendChild( $adaptive_scene );
	$adaptive_scene->appendChild( $adaptive_assets );
	$adaptive_renderer = new VRodos_Compiler_AFrame_Entity_Renderer( new VRodos_Compiler_Runtime_Assets(), new VRodos_Compiler_Scene_Repository(), static fn ( $url ) => $url );
	$adaptive_renderer->configure( '/plugin/', true, true, 'high' );
	$adaptive_renderer->render_scene_objects( $adaptive_dom, $adaptive_scene, $adaptive_assets, [ 'profiled' => $profile_object ], 1, 42, [ 'scene_settings' => [ 'vrRuntimeProfile' => 'desktop' ], 'container' => $adaptive_scene ] );
	$adaptive_xpath = new DOMXPath( $adaptive_dom );
	$adaptive_asset = $adaptive_xpath->query( '//*[@data-vrodos-profile-asset="true"]' )->item( 0 );
	$adaptive_entity = $adaptive_xpath->query( '//*[@vrodos-model-origin="bounds-center"]' )->item( 0 );
	vrodos_foundation_assert( $adaptive_asset instanceof DOMElement, 'Master client emits adaptive critical-asset attributes' );
	vrodos_foundation_assert( $adaptive_entity instanceof DOMElement, 'Master client renders the adaptive GLB entity' );
	vrodos_foundation_assert( 'bounds-center' === $adaptive_entity->getAttribute( 'vrodos-model-origin' ), 'adaptive GLBs keep the centered-origin component before profile selection' );
	vrodos_foundation_assert( '#' . $adaptive_asset->getAttribute( 'id' ) === $adaptive_entity->getAttribute( 'gltf-model' ), 'Master client points the entity at its selected critical asset' );
	vrodos_foundation_assert( '/published/medium.glb' === $adaptive_asset->getAttribute( 'data-vrodos-profile-src-medium' ), 'Master client carries the Medium derivative URL before download' );

	$fixed_dom = new DOMDocument( '1.0', 'UTF-8' );
	$fixed_scene_element = $fixed_dom->createElement( 'a-scene' );
	$fixed_assets = $fixed_dom->createElement( 'a-assets' );
	$fixed_dom->appendChild( $fixed_scene_element );
	$fixed_scene_element->appendChild( $fixed_assets );
	$fixed_renderer = new VRodos_Compiler_AFrame_Entity_Renderer( new VRodos_Compiler_Runtime_Assets(), new VRodos_Compiler_Scene_Repository(), static fn ( $url ) => $url );
	$fixed_renderer->configure( '/plugin/', true, false, 'medium' );
	$fixed_renderer->render_scene_objects( $fixed_dom, $fixed_scene_element, $fixed_assets, [ 'profiled' => $profile_object ], 1, 42, [ 'scene_settings' => [ 'vrRuntimeProfile' => 'desktop' ], 'container' => $fixed_scene_element ] );
	$fixed_markup = $fixed_dom->saveHTML();
	vrodos_foundation_assert( str_contains( $fixed_markup, 'vrodos-model-origin="bounds-center"' ), 'fixed-profile GLBs keep the centered-origin component' );
	vrodos_foundation_assert( str_contains( $fixed_markup, '/published/medium.glb' ), 'Simple/fixed renderer uses the selected Medium derivative' );
	vrodos_foundation_assert( ! str_contains( $fixed_markup, '/published/low.glb' ) && ! str_contains( $fixed_markup, '/published/high.glb' ), 'Simple/fixed renderer omits unselected derivative URLs' );

	$rig_builder = new VRodos_Compiler_Target_Renderer();
	$vrexpo_dom  = new DOMDocument( '1.0', 'UTF-8' );
	$vrexpo_scene = $vrexpo_dom->createElement( 'a-scene' );
	$vrexpo_player = $vrexpo_dom->createElement( 'a-entity' );
	$vrexpo_player->setAttribute( 'id', 'player' );
	$vrexpo_dom->appendChild( $vrexpo_scene );
	$vrexpo_scene->appendChild( $vrexpo_player );
	$rig_builder->apply_player_rig( $vrexpo_dom, $vrexpo_player, 'vrexpo_games', [ 'cam_position' => '1 2 3', 'cam_rotation_x' => 25, 'cam_rotation_y' => 180 ], true, false );
	vrodos_foundation_assert( ! $vrexpo_player->hasAttribute( 'position' ), 'VRExpo tracking rig stays unpositioned' );
	$vrexpo_camera = vrodos_foundation_element_by_id( $vrexpo_dom, 'cameraA' );
	$vrexpo_right_controller = vrodos_foundation_element_by_id( $vrexpo_dom, 'oculusRight' );
	vrodos_foundation_assert( $vrexpo_camera instanceof DOMElement && '1 2 3' === $vrexpo_camera->getAttribute( 'position' ), 'VRExpo camera keeps authored position' );
	vrodos_foundation_assert( '25 180 0' === $vrexpo_camera->getAttribute( 'rotation' ), 'VRExpo camera receives direct Director pitch and yaw' );
	vrodos_foundation_assert( 'pitch: 25; yaw: 180' === $vrexpo_camera->getAttribute( 'vrodos-camera-start' ), 'VRExpo seeds the camera look-controls state' );
	vrodos_foundation_assert( ! $vrexpo_player->hasAttribute( 'rotation' ), 'VRExpo tracking rig stays unrotated' );
	vrodos_foundation_assert( $vrexpo_right_controller instanceof DOMElement && $vrexpo_right_controller->parentNode === $vrexpo_player, 'VRExpo controller stays under player rig' );

	$standard_dom  = new DOMDocument( '1.0', 'UTF-8' );
	$standard_scene = $standard_dom->createElement( 'a-scene' );
	$standard_player = $standard_dom->createElement( 'a-entity' );
	$standard_player->setAttribute( 'id', 'player' );
	$standard_dom->appendChild( $standard_scene );
	$standard_scene->appendChild( $standard_player );
	$rig_builder->apply_player_rig( $standard_dom, $standard_player, 'virtualproduction_games', [ 'cam_position' => '4 5 6', 'cam_rotation_x' => -15, 'cam_rotation_y' => 45 ], false, true );
	vrodos_foundation_assert( '4 5 6' === $standard_player->getAttribute( 'position' ), 'standard rig keeps authored position on player' );
	$standard_camera = vrodos_foundation_element_by_id( $standard_dom, 'cameraA' );
	vrodos_foundation_assert( $standard_camera instanceof DOMElement && '0 0 0' === $standard_camera->getAttribute( 'position' ), 'standard camera remains local to player' );
	vrodos_foundation_assert( '-15 45 0' === $standard_player->getAttribute( 'rotation' ), 'standard look-controls host receives Director orientation' );
	vrodos_foundation_assert( 'pitch: -15; yaw: 45' === $standard_player->getAttribute( 'vrodos-camera-start' ), 'standard rig seeds look-controls without rotating the camera twice' );
	vrodos_foundation_assert( ! $standard_camera->hasAttribute( 'rotation' ), 'standard child camera remains unrotated' );
	vrodos_foundation_assert( ! $standard_player->hasAttribute( 'show-position' ), 'lean headset omits position UI component' );

	$fragment_dom = new DOMDocument( '1.0', 'UTF-8' );
	@$fragment_dom->loadHTML(
		'<a-scene id="aframe-scene-container"><a-assets><template id="avatar-template"><a-entity class="avatar"></a-entity></template></a-assets><a-plane id="videoPlaneGreen"></a-plane><a-plane id="screenPlane"></a-plane></a-scene>',
		LIBXML_HTML_NOIMPLIED | LIBXML_NOBLANKS | LIBXML_NOERROR
	);
	( new VRodos_Compiler_Target_Renderer() )->apply_networking( $fragment_dom );
	$fragment_avatar = ( new DOMXPath( $fragment_dom ) )->query( '//*[@id="avatar-template"]//a-entity' )->item( 0 );
	$fragment_video  = vrodos_foundation_element_by_id( $fragment_dom, 'videoPlaneGreen' );
	vrodos_foundation_assert( $fragment_avatar instanceof DOMElement && $fragment_avatar->hasAttribute( 'networked-audio-source' ), 'network target adapter adds avatar audio fragment' );
	vrodos_foundation_assert( $fragment_video instanceof DOMElement && $fragment_video->hasAttribute( 'networked-video-source' ), 'network target adapter adds video fragment' );
}

class VRodos_Test_Plan_Scene_Repository extends VRodos_Compiler_Scene_Repository {
	public function get_project_type_slug( int $project_id ): string {
		return 'vrexpo_games';
	}
}

function vrodos_foundation_chunk( string $id, int $order, array $activation = [], array $dependencies = [] ): array {
	$chunk = [
		'id' => $id,
		'type' => 'script',
		'src' => $id . '.js',
		'file' => $id . '.js',
		'order' => $order,
		'dependencies' => $dependencies,
		'features' => [ $id ],
	];
	if ( ! empty( $activation ) ) {
		$chunk['activationCapabilities'] = $activation;
	}
	return $chunk;
}

$plan_manifest = new VRodos_Compiler_Runtime_Manifest(
	null,
	[
		'schemaVersion' => 2,
		'runtimeRoot' => 'assets/js/runtime/master/lib',
		'chunks' => [
			'scene-components' => vrodos_foundation_chunk( 'scene-components', 10 ),
			'networked-components' => vrodos_foundation_chunk( 'networked-components', 15, [ 'networking' ] ),
			'core-runtime' => vrodos_foundation_chunk( 'core-runtime', 20 ),
			'collision-bvh-vendor' => vrodos_foundation_chunk( 'collision-bvh-vendor', 30, [ 'collision-bvh' ] ),
			'pmndrs-postfx' => vrodos_foundation_chunk( 'pmndrs-postfx', 40, [ 'postfx:pmndrs' ], [ 'core-runtime' ] ),
			'takram-atmosphere' => vrodos_foundation_chunk( 'takram-atmosphere', 50, [ 'atmosphere:takram', 'clouds:takram' ], [ 'pmndrs-postfx' ] ),
			'aframe-components' => vrodos_foundation_chunk( 'aframe-components', 90, [], [ 'core-runtime' ] ),
		],
	]
);
$plan_repository = new VRodos_Test_Plan_Scene_Repository();
$plan_flags      = new VRodos_Compiler_Runtime_Feature_Flags();
$plan_settings   = new VRodos_Compiler_Scene_Settings( $plan_repository, $plan_flags );
$director_scene = (object) [ 'objects' => (object) [ 'avatarCamera' => (object) [
	'position' => [ 0, 2.7669967459107, -12.87772082322 ],
	'rotation' => [ pi() / 6, pi(), 0 ],
	// Historical exporter quaternions must not override the current camera convention.
	'quaternion_player' => [ 0, 0, 0, 1 ],
] ] ];
$director_pose = VRodos_Compiler_Camera_Pose::resolve( $director_scene );
$director_settings = $plan_settings->build_settings( (object) [], $director_scene, 9 );
foreach ( $director_pose as $key => $value ) {
	vrodos_foundation_assert( $director_settings[ $key ] === $value, 'compiler settings share Director pose: ' . $key );
}
vrodos_foundation_assert( '0 2.7669967459107 -12.87772082322' === $director_pose['cam_position'], 'Director position retains all authored coordinates' );
vrodos_foundation_assert( abs( $director_pose['cam_rotation_x'] - 30 ) < 1e-6 && 180.0 === $director_pose['cam_rotation_y'], 'Director rotations convert radians directly to degrees' );
vrodos_foundation_assert( [ 'cam_position' => '0 1.6 0', 'cam_rotation_x' => 0.0, 'cam_rotation_y' => 0.0 ] === VRodos_Compiler_Camera_Pose::resolve( (object) [] ), 'unconfigured scenes retain default camera pose' );
$orientation_dom = new DOMDocument( '1.0', 'UTF-8' );
@$orientation_dom->loadHTML( file_get_contents( __DIR__ . '/../templates/runtime/aframe/Simple_Client_prototype.html' ), LIBXML_HTML_NOIMPLIED | LIBXML_NOERROR );
$simple_player = vrodos_foundation_element_by_id( $orientation_dom, 'player' );
$simple_player->setAttribute( 'position', $director_pose['cam_position'] );
( new VRodos_Compiler_Target_Renderer() )->apply_camera_orientation( $simple_player, $director_pose );
vrodos_foundation_assert( '0 2.7669967459107 -12.87772082322' === $simple_player->getAttribute( 'position' ), 'Simple client receives Director position' );
vrodos_foundation_assert( str_contains( $simple_player->getAttribute( 'vrodos-camera-start' ), 'yaw: 180' ), 'Simple client seeds Director orientation' );
vrodos_foundation_assert( 'fly:true' === $simple_player->getAttribute( 'wasd-controls' ) && $simple_player->hasAttribute( 'networked' ), 'Simple camera pose preserves its movement and networking flow' );
$plan_planner    = new VRodos_Compiler_Runtime_Script_Planner( $plan_manifest, $plan_flags );
$plan_resolver   = new VRodos_Compiler_Plan_Resolver( $plan_settings, $plan_planner );
$bloom_defaults = VRodos_Runtime_Settings_Contract::wire_settings_from_metadata( (object) [ 'aframePostFXBloomEnabled' => true ] );
vrodos_foundation_assert( 0.3 === $bloom_defaults['pmndrsBloomIntensity'] && 0.3 === $bloom_defaults['pmndrsBloomThreshold'], 'bloom multiplier and threshold default to 0.30' );
$authored_bloom = VRodos_Runtime_Settings_Contract::wire_settings_from_metadata( (object) [ 'aframePmndrsBloomIntensity' => 0.8, 'aframePmndrsBloomThreshold' => 0.5 ] );
vrodos_foundation_assert( 0.8 === $authored_bloom['pmndrsBloomIntensity'] && 0.5 === $authored_bloom['pmndrsBloomThreshold'], 'compiler preserves authored bloom settings' );
$light_shaft_defaults = VRodos_Runtime_Settings_Contract::wire_settings_from_metadata( (object) [] );
vrodos_foundation_assert( 'true' === $light_shaft_defaults['pmndrsCloudsLightShaftsEnabled'], 'cloud light shafts default to enabled' );
$light_shaft_disabled = $plan_settings->build_settings(
	(object) [ 'aframePmndrsCloudsLightShaftsEnabled' => false ],
	(object) [ 'objects' => (object) [] ],
	9
);
vrodos_foundation_assert( 'false' === $light_shaft_disabled['pmndrsCloudsLightShaftsEnabled'], 'compiler preserves explicit cloud light shafts disable' );
vrodos_foundation_assert(
	str_contains( $plan_settings->serialize_settings( $light_shaft_disabled ), 'pmndrsCloudsLightShaftsEnabled: false' ),
	'compiler serializes cloud light shafts setting'
);
$scene_one = (object) [
	'metadata' => (object) [
		'aframeRuntimeMode' => 'single-player',
		'aframeVrRuntimeProfile' => 'desktop',
		'aframeRenderQuality' => 'high',
		'aframeVrHeadsetAssetQuality' => 'medium',
		'aframeHoveringInteractables' => true,
	],
	'objects' => (object) [
		'avatarCamera' => (object) [
			'position' => [ 0, 1.6, 0 ],
			'rotation' => [ 0, 0, 0 ],
		],
		'decoration0' => (object) [
			'category_name' => 'decoration',
			'asset_id' => 77,
			'follow_camera' => true,
		],
	],
];
$scene_two = (object) [
	'metadata' => (object) [
		'aframeRuntimeMode' => 'single-player',
		'aframeVrRuntimeProfile' => 'pc-rendered-vr',
		'aframeRenderQuality' => 'performance',
		'aframeVrHeadsetAssetQuality' => 'low',
		'aframePostFXEngine' => 'legacy',
		'aframePostFXEnabled' => false,
		'aframeVrHeadsetStereoPostFxEnabled' => false,
		'aframePmndrsToneMappingMode' => 'agx',
		'aframePmndrsAAMode' => 'smaa',
		'aframeVrFramebufferScale' => 1.5,
		'aframeVrFoveationStrength' => 1,
		'aframeHoveringInteractables' => false,
	],
	'objects' => (object) [],
];
$project_plan = $plan_resolver->resolve(
	new VRodos_Compile_Request( 9, 102, [ 101, 102 ], 'networked', 'headset', true, '', 'high' ),
	[
		'project_title' => 'Fixture',
		'project_type_slug' => 'vrexpo_games',
		'valid_scene_ids' => [ 101, 102 ],
		'scene_title' => [ 'One', 'Two' ],
		'scene_json' => [ $scene_one, $scene_two ],
	]
);
vrodos_foundation_assert( 'networked' === $project_plan->scenes[0]->settings['runtimeMode'], 'project runtime mode overrides first scene metadata' );
vrodos_foundation_assert( 'networked' === $project_plan->scenes[1]->settings['runtimeMode'], 'project runtime mode overrides every scene metadata' );
vrodos_foundation_assert( 'headset' === $project_plan->scenes[0]->settings['vrRuntimeProfile'], 'project VR target overrides every scene' );
foreach ( $project_plan->scenes as $scene_plan ) {
	vrodos_foundation_assert( 'high' === $scene_plan->settings['vrHeadsetAssetQuality'], 'project quality overrides every scene setting' );
	vrodos_foundation_assert( 'high' === $scene_plan->scene_json->metadata->aframeVrHeadsetAssetQuality, 'project quality overrides normalized metadata' );
	foreach ( [ 'postFXEngine' => 'pmndrs', 'postFXEnabled' => '1', 'vrHeadsetStereoPostFxEnabled' => '1', 'pmndrsAAMode' => 'none', 'pmndrsToneMappingMode' => 'aces-filmic', 'vrFramebufferScale' => '1', 'vrFoveationStrength' => '0.5', 'pmndrsAtmosphereQuality' => 'quality' ] as $key => $expected ) {
		vrodos_foundation_assert( $expected === $scene_plan->settings[ $key ], 'headset baseline overrides saved ' . $key );
	}
}
vrodos_foundation_assert( 'medium' === $scene_one->metadata->aframeVrHeadsetAssetQuality, 'compile does not mutate authored quality' );
vrodos_foundation_assert( 'low' === ( new VRodos_Compile_Request( 9, 101, [ 101 ], 'single-player', 'headset', false ) )->vr_headset_asset_quality, 'absent quality defaults to Low' );
try {
	new VRodos_Compile_Request( 9, 101, [ 101 ], 'single-player', 'headset', false, '', 'ultra' );
	vrodos_foundation_assert( false, 'invalid supplied quality must be rejected' );
} catch ( InvalidArgumentException $error ) {
	vrodos_foundation_assert( str_contains( $error->getMessage(), 'quality' ), 'invalid quality produces explicit error' );
}
vrodos_foundation_assert( 'high' === $project_plan->scenes[0]->settings['renderQuality'], 'first scene artistic settings remain local' );
vrodos_foundation_assert( 'high' === $project_plan->scenes[1]->settings['renderQuality'], 'headset renderer quality is fixed across scenes' );
vrodos_foundation_assert( 'agx' === $scene_two->metadata->aframePmndrsToneMappingMode, 'headset compilation preserves source authoring settings' );
if ( class_exists( 'DOMDocument' ) ) {
	$aa_scene = clone $project_plan->scenes[1]->scene_json;
	$aa_scene->metadata = clone $aa_scene->metadata;
	$aa_scene->metadata->aframeRendererAntialias = false;
	$aa_dom = new DOMDocument();
	$aa_element = $aa_dom->createElement( 'a-scene' );
	$aa_dom->appendChild( $aa_element );
	$aa_element->setAttribute( 'renderer', 'antialias: false' );
	$plan_settings->apply( $aa_dom, $aa_element, $aa_scene, 9, static fn ( $url ) => $url, $project_plan->scenes[1]->settings );
	vrodos_foundation_assert( str_contains( $aa_element->getAttribute( 'renderer' ), 'antialias: true' ), 'headset native AA cannot be disabled by saved renderer metadata' );
}
vrodos_foundation_assert( $project_plan->scenes[0]->hover_enabled && ! $project_plan->scenes[1]->hover_enabled, 'hover remains scene-specific' );
vrodos_foundation_assert( in_array( 'networked-components', $project_plan->scenes[0]->chunk_ids, true ), 'project capability plan activates networking' );
$planned_decoration = $project_plan->scenes[0]->scene_json->objects->decoration0;
vrodos_foundation_assert( ! empty( $planned_decoration->uuid ), 'compile plan normalizes entity identity once' );
vrodos_foundation_assert( true === $planned_decoration->compiledCollisionEnabled, 'compile plan defaults decoration collision to enabled' );
vrodos_foundation_assert( ! property_exists( $planned_decoration, 'follow_camera' ), 'compile plan strips compatibility-only entity fields' );
vrodos_foundation_assert( ! property_exists( $scene_one->objects->decoration0, 'uuid' ), 'compile plan does not mutate source scene entities' );
vrodos_foundation_assert( ! property_exists( $scene_one->objects->decoration0, 'compiledCollisionEnabled' ), 'compile plan leaves source decoration collision metadata untouched' );
vrodos_foundation_assert( property_exists( $scene_one->objects->decoration0, 'follow_camera' ), 'source scene compatibility fields remain intact' );
vrodos_foundation_assert( ! property_exists( $project_plan->scenes[0]->scene_json->objects->avatarCamera, 'uuid' ), 'camera configuration is not normalized as an entity' );

$role_scene_one = (object) [
	'metadata' => (object) [],
	'objects' => (object) [
		'convertedWalkable' => (object) [
			'category_slug' => 'decoration',
			'sceneAssetRole' => 'walkable-surface',
			'asset_id' => 801,
			'compiledCollisionEnabled' => false,
		],
		'siblingDecoration' => (object) [
			'category_slug' => 'decoration',
			'asset_id' => 801,
			'compiledCollisionEnabled' => false,
		],
		'convertedDecoration' => (object) [
			'category_slug' => 'walkable-surface',
			'sceneAssetRole' => 'decoration',
			'asset_id' => 802,
			'compiledCollisionEnabled' => false,
		],
	],
];
$role_scene_two = (object) [
	'metadata' => (object) [],
	'objects' => (object) [
		'otherScenePlacement' => (object) [
			'category_slug' => 'decoration',
			'asset_id' => 801,
			'compiledCollisionEnabled' => false,
		],
	],
];
$role_plan = $plan_resolver->resolve(
	new VRodos_Compile_Request( 9, 201, [ 201, 202 ], 'single-player', 'desktop', true ),
	[
		'project_title' => 'Scene role fixture',
		'project_type_slug' => 'virtualproduction_games',
		'valid_scene_ids' => [ 201, 202 ],
		'scene_title' => [ 'Override', 'Inherited' ],
		'scene_json' => [ $role_scene_one, $role_scene_two ],
	]
);
$role_objects = $role_plan->scenes[0]->scene_json->objects;
vrodos_foundation_assert( 'walkable-surface' === $role_objects->convertedWalkable->category_slug, 'compile plan applies Decoration to Walkable override' );
vrodos_foundation_assert( 'decoration' === $role_objects->siblingDecoration->category_slug, 'two placements of one asset keep independent roles' );
vrodos_foundation_assert( 'decoration' === $role_objects->convertedDecoration->category_slug, 'compile plan applies Walkable to Decoration override' );
vrodos_foundation_assert( 'decoration' === $role_plan->scenes[1]->scene_json->objects->otherScenePlacement->category_slug, 'the same asset in another scene remains unchanged' );
vrodos_foundation_assert( 'decoration' === $role_scene_one->objects->convertedWalkable->category_slug, 'compile plan leaves the persisted source category untouched' );
$role_profile_assets = VRodos_Test_Desktop_Profile_Asset_Collector::collect( $role_plan->scenes[0]->scene_json );
$other_scene_profile_assets = VRodos_Test_Desktop_Profile_Asset_Collector::collect( $role_plan->scenes[1]->scene_json );
vrodos_foundation_assert( ! empty( $role_profile_assets[801]['protectGeometry'] ), 'converted walkable protects desktop-profile geometry' );
vrodos_foundation_assert( empty( $role_profile_assets[802]['protectGeometry'] ), 'converted decoration does not retain walkable geometry protection' );
vrodos_foundation_assert( empty( $other_scene_profile_assets[801]['protectGeometry'] ), 'geometry protection remains scene-specific' );

$mixed_media = (object) [
	'objects' => (object) [
		'image' => (object) [ 'asset_id' => 801, 'category_slug' => 'image' ],
		'video' => (object) [ 'asset_id' => 802, 'category_slug' => 'video' ],
		'door' => (object) [ 'asset_id' => 802, 'category_slug' => 'door' ],
	],
];
vrodos_foundation_assert(
	[ 802 ] === array_keys( VRodos_Test_Desktop_Profile_Asset_Collector::collect( $mixed_media ) ),
	'GLB preflight ignores stale media references and still checks models used by a door'
);

$link_publisher = new VRodos_Compiler_Link_Publisher(
	static fn ( int $project_id, string $filename, ?string $mode, string $runtime_mode ): string => $project_id . ':' . ( $mode ?: 'primary' ) . ':' . $runtime_mode . ':' . $filename,
	'both',
	'local'
);
$vrexpo_result = $link_publisher->publish( $project_plan, [] );
vrodos_foundation_assert( str_ends_with( $vrexpo_result->links['MasterClient'], 'Master_Client_101.html' ), 'VRExpo master link keeps first-scene convention' );
vrodos_foundation_assert( str_ends_with( $vrexpo_result->links['CurrentSceneMasterClient'], 'Master_Client_102.html' ), 'selected-scene master link is explicit' );
vrodos_foundation_assert( ! isset( $vrexpo_result->links['SimpleClient'] ), 'VRExpo omits Simple client link' );
vrodos_foundation_assert( isset( $vrexpo_result->to_public_payload()['artifacts'] ), 'public result exposes artifact summaries' );

$standard_plan = $plan_resolver->resolve(
	$project_plan->request,
	[
		'project_title' => 'Fixture',
		'project_type_slug' => 'virtualproduction_games',
		'valid_scene_ids' => [ 101, 102 ],
		'scene_title' => [ 'One', 'Two' ],
		'scene_json' => [ $scene_one, $scene_two ],
	]
);
$standard_result = $link_publisher->publish( $standard_plan, [] );
vrodos_foundation_assert( str_ends_with( $standard_result->links['MasterClient'], 'Master_Client_102.html' ), 'standard master link keeps last-scene convention' );
vrodos_foundation_assert( str_ends_with( $standard_result->links['index'], 'index_102.html' ), 'standard index filename remains stable' );
vrodos_foundation_assert( str_ends_with( $standard_result->links['SimpleClient'], 'Simple_Client_102.html' ), 'standard Simple filename remains stable' );
vrodos_foundation_assert( 8 === count( $standard_plan->targets ), 'networked standard plan declares Master/Simple/Index/Roles for every scene' );
vrodos_foundation_assert( 4 === count( $project_plan->targets ), 'VRExpo plan declares Master and entry targets' );
$simple_target = $standard_plan->target( VRodos_Runtime_Target_Plan::SIMPLE, 102 );
vrodos_foundation_assert( $simple_target instanceof VRodos_Runtime_Target_Plan, 'standard plan exposes selected Simple target' );
vrodos_foundation_assert( [ 'scene-components' ] === $simple_target->chunk_ids, 'Simple target preserves its lean dependency plan' );

$single_player_plan = $plan_resolver->resolve(
	new VRodos_Compile_Request( 9, 102, [ 101, 102 ], 'single-player', 'desktop', true ),
	[
		'project_title' => 'Fixture',
		'project_type_slug' => 'virtualproduction_games',
		'valid_scene_ids' => [ 101, 102 ],
		'scene_title' => [ 'One', 'Two' ],
		'scene_json' => [ $scene_one, $scene_two ],
	]
);
vrodos_foundation_assert( 4 === count( $single_player_plan->targets ), 'single-player plan declares Master and entry targets per scene' );
foreach ( $single_player_plan->targets as $target ) {
	vrodos_foundation_assert( in_array( $target->kind, [ VRodos_Runtime_Target_Plan::MASTER, VRodos_Runtime_Target_Plan::INDEX ], true ), 'single-player target matrix excludes network companion pages' );
	vrodos_foundation_assert( ! in_array( 'networked-components', $target->chunk_ids, true ), 'single-player target excludes network chunk' );
}
$desktop_profiles = $single_player_plan->scenes[0]->desktop_profiles;
$texture_scenes = [
	(object) [ 'metadata' => (object) [ 'desktopPerformanceProfiles' => (object) [ 'schemaVersion' => 2, 'buildMode' => 'custom', 'preserveUploadedTextures' => false ] ] ],
	(object) [ 'metadata' => (object) [ 'desktopPerformanceProfiles' => (object) [ 'schemaVersion' => 2, 'buildMode' => 'adaptive', 'preserveUploadedTextures' => true ] ] ],
];
foreach ( [
	'preserve' => new VRodos_Compile_Request( 9, 102, [ 101, 102 ], 'single-player', 'automatic', false ),
	'optimized' => new VRodos_Compile_Request( 9, 101, [ 101, 102 ], 'single-player', 'automatic', false, preserve_uploaded_textures: false ),
] as $texture_mode => $texture_request ) {
	$texture_plan = $plan_resolver->resolve( $texture_request, [
		'valid_scene_ids' => [ 101, 102 ], 'scene_json' => $texture_scenes, 'scene_title' => [ 'Custom', 'Adaptive' ], 'project_type_slug' => 'vrexpo_games',
	] );
	foreach ( [ 101 => [ 'custom' ], 102 => [ 'low', 'medium', 'high' ] ] as $scene_id => $slots ) {
		$profiles = $texture_plan->target( VRodos_Runtime_Target_Plan::MASTER, $scene_id, 'desktop' )->scene->desktop_profiles['profiles'];
		foreach ( $slots as $slot ) {
			$expected = 'preserve' === $texture_mode && in_array( $slot, [ 'custom', 'high' ], true );
			vrodos_foundation_assert( $expected === $profiles[ $slot ]['assets']['preserveUploadedTextures'], "Project texture mode governs the $slot tier in scene #$scene_id" );
			$expected_cap = $expected ? 8192 : ( 'low' === $slot ? 2048 : 4096 );
			vrodos_foundation_assert( $expected_cap === $profiles[ $slot ]['assets']['textureMaxSize'], "Only preserving desktop tiers allow 8K textures in scene #$scene_id" );
		}
	}
}
// Automatic expands each scene independently and keeps authoring settings untouched.
$automatic_plan = $plan_resolver->resolve(
	new VRodos_Compile_Request( 9, 102, [ 101, 102 ], 'single-player', 'automatic', true, '', 'medium' ),
	[ 'project_title' => 'Automatic fixture', 'project_type_slug' => 'vrexpo_games', 'valid_scene_ids' => [ 101, 102 ], 'scene_title' => [ 'One', 'Two' ], 'scene_json' => [ $scene_one, $scene_two ] ]
);
vrodos_foundation_assert( 6 === count( $automatic_plan->scenes ) && 8 === count( $automatic_plan->targets ), 'Automatic creates three variants and one entry for every scene' );
vrodos_foundation_assert( [ 101, 102 ] === $automatic_plan->scene_ids(), 'Automatic scene IDs exclude repeated variant IDs' );
$automatic_files = [ 'desktop' => 'Master_Client_102.html', 'headset' => 'Master_Client_102_headset.html', 'pc-rendered-vr' => 'Master_Client_102_pc-rendered-vr.html' ];
vrodos_foundation_assert( $automatic_files === $automatic_plan->master_filenames( 102 ), 'Automatic variant filenames' );
foreach ( $automatic_files as $profile => $filename ) {
	$variant = $automatic_plan->target( VRodos_Runtime_Target_Plan::MASTER, 102, $profile )->scene;
	vrodos_foundation_assert( $profile === $variant->settings['vrRuntimeProfile'], 'Automatic emits concrete profile ' . $profile );
	vrodos_foundation_assert( 'medium' === $variant->settings['vrHeadsetAssetQuality'], 'Automatic retains requested headset quality' );
	vrodos_foundation_assert( ( 'headset' === $profile ? 'high' : 'performance' ) === $variant->settings['renderQuality'], 'isolated target renderer settings ' . $profile );
	vrodos_foundation_assert( ( 'headset' === $profile ? 'aces-filmic' : 'agx' ) === $variant->settings['pmndrsToneMappingMode'], 'headset baseline does not alter PC or PCVR artistic settings' );
	vrodos_foundation_assert( ! in_array( 'networked-components', $variant->chunk_ids, true ), 'Automatic single-player chunks stay lean' );
	$door_dom = new DOMDocument();
	$door_scene = $door_dom->createElement( 'a-scene' );
	$door_dom->appendChild( $door_scene );
	$door_assets = $door_dom->createElement( 'a-assets' );
	$door_scene->appendChild( $door_assets );
	( new VRodos_Compiler_AFrame_Entity_Renderer( new VRodos_Compiler_Runtime_Assets(), $plan_repository, static fn( $url ) => $url ) )->render_scene_objects( $door_dom, $door_scene, $door_assets, [ 'door' => (object) [
		'category_slug' => 'door', 'sceneID_target' => 102, 'glb_path' => '/door.glb', 'position' => [ 0, 0, 0 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
	], 'converted-door' => (object) [
		'category_slug' => 'decoration', 'sceneAssetRole' => 'door', 'sceneID_target' => 102, 'glb_path' => '/decoration.glb', 'compiledCollisionEnabled' => false,
		'position' => [ 1, 2, 3 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
	] ], 9, 101, [ 'scene_settings' => $variant->settings, 'buildTarget' => 'automatic', 'container' => $door_scene ] );
	$doors = ( new DOMXPath( $door_dom ) )->query( '//*[@door-listener]' );
	vrodos_foundation_assert( 2 === $doors->length, 'native and converted GLB doors are interactive ' . $profile );
	foreach ( $doors as $door ) {
		vrodos_foundation_assert( $filename === $door->getAttribute( 'door-listener' ), 'door retains destination variant ' . $profile );
	}
}
$desktop_decoration = $automatic_plan->scenes[0]->scene_json->objects->decoration0;
$headset_decoration = $automatic_plan->scenes[1]->scene_json->objects->decoration0;
vrodos_foundation_assert( $desktop_decoration !== $headset_decoration && $desktop_decoration->uuid === $headset_decoration->uuid, 'variants clone one normalized entity identity' );
$automatic_links = $link_publisher->publish( $automatic_plan, [] )->links;
vrodos_foundation_assert( 'automatic' === $automatic_links['BuildTarget'] && str_ends_with( $automatic_links['CurrentSceneIndex'], 'index_102.html' ), 'Automatic result exposes shared selected-scene entry' );
foreach ( $automatic_files as $profile => $filename ) {
	vrodos_foundation_assert( str_ends_with( $automatic_links['CurrentSceneVariants'][ $profile ], $filename ), 'Automatic direct result link ' . $profile );
}
vrodos_foundation_assert( 2 === $desktop_profiles['schemaVersion'], 'desktop profiles use schema v2' );
vrodos_foundation_assert( 'custom' === $desktop_profiles['buildMode'], 'desktop profiles default to Custom-only build mode' );
vrodos_foundation_assert( 'custom' === $desktop_profiles['defaultProfile'], 'default desktop builds select the Custom cache identity' );
vrodos_foundation_assert( isset( $desktop_profiles['profiles']['custom'] ), 'desktop profiles include the independently cached Custom build' );
vrodos_foundation_assert( 'standard' === $desktop_profiles['profiles']['low']['settings']['renderQuality'], 'Low inherits the previous Medium render quality' );
vrodos_foundation_assert( 'high' === $desktop_profiles['profiles']['medium']['settings']['renderQuality'], 'Medium uses high rendering with a bounded pixel budget' );
vrodos_foundation_assert( 'high' === $desktop_profiles['profiles']['high']['settings']['renderQuality'], 'High preset remains the visual maximum' );
vrodos_foundation_assert( 'false' === $desktop_profiles['profiles']['low']['settings']['pmndrsCloudsEnabled'], 'Low does not enable clouds absent from High' );
vrodos_foundation_assert( 'false' === $desktop_profiles['profiles']['medium']['settings']['pmndrsCloudsEnabled'], 'Medium does not enable clouds absent from High' );
vrodos_foundation_assert( [] === VRodos_Desktop_Performance_Profiles::validate_monotonic( $desktop_profiles ), 'desktop preset defaults are monotonic' );
$invalid_desktop_profiles = $desktop_profiles;
$invalid_desktop_profiles['buildMode'] = 'adaptive';
$invalid_desktop_profiles['profiles']['low']['settings']['shadowQuality'] = 'high';
vrodos_foundation_assert( [] !== VRodos_Desktop_Performance_Profiles::validate_monotonic( $invalid_desktop_profiles ), 'desktop profile validation rejects a lower slot that exceeds Medium' );

$cloud_scene = json_decode( wp_json_encode( $scene_one ) );
$cloud_scene->metadata->aframePostFXEngine = 'pmndrs';
$cloud_scene->metadata->aframePostFXEnabled = true;
$cloud_scene->metadata->aframePmndrsAtmosphereEnabled = true;
$cloud_scene->metadata->aframePmndrsAtmosphereQuality = 'cinematic';
$cloud_scene->metadata->aframePmndrsCloudsEnabled = true;
$cloud_scene->metadata->aframePmndrsCloudsLightShaftsEnabled = true;
$cloud_scene->metadata->aframePmndrsCloudsQuality = 'ultra';
$cloud_plan = $plan_resolver->resolve(
	new VRodos_Compile_Request( 9, 101, [ 101 ], 'single-player', 'desktop', true ),
	[
		'project_title' => 'Cloud fixture',
		'project_type_slug' => 'virtualproduction_games',
		'valid_scene_ids' => [ 101 ],
		'scene_title' => [ 'Clouds' ],
		'scene_json' => [ $cloud_scene ],
	]
);
$cloud_profiles = $cloud_plan->scenes[0]->desktop_profiles['profiles'];
vrodos_foundation_assert( 'true' === $cloud_profiles['low']['settings']['pmndrsAtmosphereEnabled'], 'Low keeps authored atmosphere enabled' );
vrodos_foundation_assert( 'balanced' === $cloud_profiles['low']['settings']['pmndrsAtmosphereQuality'], 'Low caps atmosphere at Balanced quality' );
vrodos_foundation_assert( 'true' === $cloud_profiles['medium']['settings']['pmndrsAtmosphereEnabled'], 'Medium keeps authored atmosphere enabled' );
vrodos_foundation_assert( 'quality' === $cloud_profiles['medium']['settings']['pmndrsAtmosphereQuality'], 'Medium caps atmosphere at Quality' );
vrodos_foundation_assert( 'false' === $cloud_profiles['low']['settings']['pmndrsCloudsEnabled'], 'Low defaults to no clouds even when authored on' );
vrodos_foundation_assert( 'low' === $cloud_profiles['low']['settings']['pmndrsCloudsQuality'], 'Low stores inexpensive cloud quality' );
vrodos_foundation_assert( 'false' === $cloud_profiles['low']['settings']['pmndrsCloudsLightShaftsEnabled'], 'Low disables cloud light shafts' );
vrodos_foundation_assert( 'true' === $cloud_profiles['medium']['settings']['pmndrsCloudsEnabled'], 'Medium retains authored clouds' );
vrodos_foundation_assert( 'low' === $cloud_profiles['medium']['settings']['pmndrsCloudsQuality'], 'Medium defaults to Low cloud quality' );
vrodos_foundation_assert( 'false' === $cloud_profiles['medium']['settings']['pmndrsCloudsLightShaftsEnabled'], 'Medium disables cloud light shafts' );
vrodos_foundation_assert( 'true' === $cloud_profiles['high']['settings']['pmndrsCloudsLightShaftsEnabled'], 'High preserves authored cloud light shafts' );
vrodos_foundation_assert( 'web-medium' === $cloud_profiles['low']['assets']['profile'] && 2048 === $cloud_profiles['low']['assets']['textureMaxSize'], 'Low prepares and publishes existing Web Medium textures' );
vrodos_foundation_assert( 'web-high' === $cloud_profiles['medium']['assets']['profile'] && 4096 === $cloud_profiles['medium']['assets']['textureMaxSize'], 'Medium uses Web High assets' );
vrodos_foundation_assert( 3700000 === $cloud_profiles['low']['renderBudget']['pixelBudget'], 'Low inherits the previous Medium pixel budget' );
vrodos_foundation_assert( 5000000 === $cloud_profiles['medium']['renderBudget']['pixelBudget'], 'Medium has a bounded intermediate pixel budget' );
vrodos_foundation_assert( 'ultra' === $cloud_profiles['high']['settings']['pmndrsAAPreset'] && 'smaa' === $cloud_profiles['high']['settings']['pmndrsAAMode'], 'High uses Ultra SMAA, which remains compatible with SSAO' );
vrodos_foundation_assert( 'high' === $cloud_profiles['high']['settings']['shadowQuality'] && 'dynamic' === $cloud_profiles['high']['settings']['shadowUpdateMode'], 'High maximizes shadow quality and updates' );
vrodos_foundation_assert( 2.0 === $cloud_profiles['high']['renderBudget']['maxPixelRatio'], 'High permits DPR 2' );
$adaptive_cloud_profiles = $cloud_plan->scenes[0]->desktop_profiles;
$adaptive_cloud_profiles['buildMode'] = 'adaptive';
vrodos_foundation_assert( [] === VRodos_Desktop_Performance_Profiles::validate_monotonic( $adaptive_cloud_profiles ), 'rebalanced adaptive defaults remain monotonic' );
$saved_defaults = (object) [ 'desktopPerformanceProfiles' => (object) [
	'schemaVersion' => 2,
	'buildMode' => 'adaptive',
	'profiles' => (object) [
		'high' => (object) [
			'presetSettings' => (object) [ 'pmndrsCloudsQuality' => 'high', 'pmndrsAtmosphereQuality' => 'balanced', 'shadowQuality' => 'medium' ],
			'settings' => (object) [ 'pmndrsCloudsQuality' => 'high', 'pmndrsAtmosphereQuality' => 'balanced', 'shadowQuality' => 'off' ],
		],
	],
] ];
$refreshed = VRodos_Desktop_Performance_Profiles::resolve( $saved_defaults, $cloud_plan->scenes[0]->settings );
vrodos_foundation_assert( 'high' === $refreshed['profiles']['high']['settings']['pmndrsCloudsQuality'], 'saved default cloud quality follows the current preset' );
vrodos_foundation_assert( 'cinematic' === $refreshed['profiles']['high']['settings']['pmndrsAtmosphereQuality'], 'saved default atmosphere follows the current preset' );
vrodos_foundation_assert( 'off' === $refreshed['profiles']['high']['settings']['shadowQuality'], 'author modifications survive a preset refresh' );

$fixed_scene = json_decode( wp_json_encode( $scene_one ) );
$fixed_scene->metadata->desktopPerformanceProfiles = (object) [
	'schemaVersion' => 1,
	'activeProfile' => 'medium',
	'autoSelect' => false,
	'profiles' => (object) [
		'medium' => (object) [
			'presetSettings' => (object) [ 'renderQuality' => 'standard' ],
			'settings' => (object) [ 'renderQuality' => 'performance' ],
		],
	],
];
$fixed_plan = $plan_resolver->resolve(
	new VRodos_Compile_Request( 9, 101, [ 101 ], 'single-player', 'desktop', true ),
	[
		'project_title' => 'Fixed fixture',
		'project_type_slug' => 'virtualproduction_games',
		'valid_scene_ids' => [ 101 ],
		'scene_title' => [ 'Fixed' ],
		'scene_json' => [ $fixed_scene ],
	]
);
$fixed_profiles = $fixed_plan->scenes[0]->desktop_profiles;
vrodos_foundation_assert( 'custom' === $fixed_profiles['buildMode'], 'v1 fixed build migrates to Custom-only mode' );
vrodos_foundation_assert( 'custom' === $fixed_profiles['defaultProfile'], 'Custom-only build selects the Custom cache identity' );
vrodos_foundation_assert( 'performance' === $fixed_profiles['profiles']['custom']['settings']['renderQuality'], 'v1 selected tier quality migrates into Custom' );
vrodos_foundation_assert( isset( $fixed_profiles['profiles']['custom']['chunkIds'] ), 'Custom-only build plans the Custom chunk set' );
vrodos_foundation_assert( ! isset( $fixed_profiles['profiles']['low']['chunkIds'] ), 'Custom-only build does not plan Low chunks' );
vrodos_foundation_assert( ! isset( $fixed_profiles['profiles']['medium']['chunkIds'] ), 'Custom-only build does not plan Medium chunks' );
vrodos_foundation_assert( ! isset( $fixed_profiles['profiles']['high']['chunkIds'] ), 'Custom-only build does not plan High chunks' );

$legacy_diagnostics = [];
$legacy_settings = $plan_settings->build_settings(
	(object) [
		'aframeRenderQuality' => 'high',
		'aframeRuntimeMode' => 'networked',
		'composite_params' => 'renderQuality: performance; fogdensity: 9; runtimeMode: single-player; unknownSetting: unsafe',
	],
	(object) [ 'objects' => (object) [] ],
	9,
	$legacy_diagnostics
);
vrodos_foundation_assert( 'performance' === $legacy_settings['renderQuality'], 'allowlisted legacy overlay keeps compatibility' );
vrodos_foundation_assert( 1.0 === $legacy_settings['fogdensity'], 'legacy overlay values use contract normalization' );
vrodos_foundation_assert( 'networked' === $legacy_settings['runtimeMode'], 'legacy build target field cannot override normalized metadata' );
vrodos_foundation_assert( ! str_contains( $plan_settings->serialize_settings( $legacy_settings ), 'unknownSetting' ), 'unknown legacy setting is not serialized' );
vrodos_foundation_assert( count( $legacy_diagnostics ) >= 2, 'legacy overlay emits migration diagnostics' );

$legacy_capability_settings = $plan_settings->build_settings(
	(object) [
		'aframeVrRuntimeProfile' => 'desktop',
		'aframePostFXEnabled' => false,
		'aframePostFXEngine' => 'legacy',
		'composite_params' => 'postFXEnabled: true',
	],
	(object) [ 'objects' => (object) [] ],
	9
);
$legacy_capabilities = $plan_planner->capabilities_for_resolved_scene(
	(object) [
		'metadata' => (object) [
			'aframeVrRuntimeProfile' => 'desktop',
			'aframePostFXEnabled' => false,
			'aframePostFXEngine' => 'legacy',
		],
		'objects' => (object) [],
	],
	$legacy_capability_settings
);
vrodos_foundation_assert( in_array( 'postfx:legacy', $legacy_capabilities, true ), 'capabilities derive after effective legacy settings' );

$test_dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'vrodos-compiler-transaction-' . bin2hex( random_bytes( 6 ) );
wp_mkdir_p( $test_dir );
file_put_contents( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_1.html', 'old-master' );
file_put_contents( $test_dir . DIRECTORY_SEPARATOR . 'Simple_Client_1.html', 'old-simple' );
$artifacts = [
	new VRodos_Compile_Artifact( 'Master_Client_1.html', 'new-master', 'master', 1 ),
	new VRodos_Compile_Artifact( 'Simple_Client_1.html', 'new-simple', 'simple', 1 ),
	new VRodos_Compile_Artifact( 'Master_Client_2.html', 'new-scene-master', 'master', 2 ),
];
$failing_transaction = new VRodos_Compiler_Artifact_Transaction(
	$test_dir,
	static function ( VRodos_Compile_Artifact $artifact, int $committed ): void {
		if ( 1 === $committed ) {
			throw new RuntimeException( 'Injected publish failure.' );
		}
	}
);
try {
	$failing_transaction->commit( 99, $artifacts );
	vrodos_foundation_assert( false, 'transaction failure injection' );
} catch ( RuntimeException $error ) {
	vrodos_foundation_assert( 'old-master' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_1.html' ), 'master rollback' );
	vrodos_foundation_assert( 'old-simple' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Simple_Client_1.html' ), 'simple rollback' );
}

( new VRodos_Compiler_Artifact_Transaction( $test_dir ) )->commit( 99, $artifacts );
vrodos_foundation_assert( 'new-master' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_1.html' ), 'master transaction commit' );
vrodos_foundation_assert( 'new-simple' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Simple_Client_1.html' ), 'simple transaction commit' );
vrodos_foundation_assert( 'new-scene-master' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_2.html' ), 'second scene transaction commit' );

$stale_rollback_transaction = new VRodos_Compiler_Artifact_Transaction(
	$test_dir,
	static function ( VRodos_Compile_Artifact $artifact, int $committed ): void {
		if ( 0 === $committed ) {
			throw new RuntimeException( 'Injected stale cleanup failure.' );
		}
	}
);
try {
	$stale_rollback_transaction->commit( 99, [ new VRodos_Compile_Artifact( 'Master_Client_1.html', 'latest-master', 'master', 1 ) ] );
	vrodos_foundation_assert( false, 'stale cleanup rollback injection' );
} catch ( RuntimeException $error ) {
	vrodos_foundation_assert( 'new-master' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_1.html' ), 'replacement restored after stale cleanup rollback' );
	vrodos_foundation_assert( 'new-simple' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Simple_Client_1.html' ), 'stale artifact restored after rollback' );
	vrodos_foundation_assert( 'new-scene-master' === file_get_contents( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_2.html' ), 'removed scene artifact restored after rollback' );
}

( new VRodos_Compiler_Artifact_Transaction( $test_dir ) )->commit(
	99,
	[ new VRodos_Compile_Artifact( 'Master_Client_1.html', 'latest-master', 'master', 1 ) ]
);
vrodos_foundation_assert( ! is_file( $test_dir . DIRECTORY_SEPARATOR . 'Simple_Client_1.html' ), 'stale Simple client removed from project inventory' );
vrodos_foundation_assert( ! is_file( $test_dir . DIRECTORY_SEPARATOR . 'Master_Client_2.html' ), 'removed scene artifact removed from project inventory' );
$inventory = json_decode( (string) file_get_contents( $test_dir . DIRECTORY_SEPARATOR . '.manifests' . DIRECTORY_SEPARATOR . 'project-99.json' ), true );
vrodos_foundation_assert( [ 'Master_Client_1.html' ] === $inventory['artifacts'], 'project artifact inventory records the complete published set' );

$lock_path = $test_dir . DIRECTORY_SEPARATOR . '.locks' . DIRECTORY_SEPARATOR . 'project-99.lock';
$held_lock = fopen( $lock_path, 'c+' );
vrodos_foundation_assert( is_resource( $held_lock ) && flock( $held_lock, LOCK_EX | LOCK_NB ), 'fixture acquires project compile lock' );
try {
	( new VRodos_Compiler_Artifact_Transaction( $test_dir ) )->commit(
		99,
		[ new VRodos_Compile_Artifact( 'Master_Client_1.html', 'blocked-master', 'master', 1 ) ]
	);
	vrodos_foundation_assert( false, 'concurrent compile rejection' );
} catch ( RuntimeException $error ) {
	vrodos_foundation_assert( 409 === $error->getCode(), 'concurrent compile reports conflict' );
} finally {
	flock( $held_lock, LOCK_UN );
	fclose( $held_lock );
}
vrodos_foundation_remove_tree( $test_dir );

// A failure after several automatic variants were published restores the whole set.
$test_dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'vrodos-automatic-rollback-' . bin2hex( random_bytes( 6 ) );
$old_artifacts = array_map( static fn( $target ) => new VRodos_Compile_Artifact( $target->filename, 'previous-' . $target->filename, $target->kind, $target->scene->scene_id ), $automatic_plan->targets );
$new_artifacts = array_map( static fn( $target ) => new VRodos_Compile_Artifact( $target->filename, 'next-' . $target->filename, $target->kind, $target->scene->scene_id ), $automatic_plan->targets );
( new VRodos_Compiler_Artifact_Transaction( $test_dir ) )->commit( 99, $old_artifacts );
$previous_inventory = file_get_contents( $test_dir . '/.manifests/project-99.json' );
try {
	( new VRodos_Compiler_Artifact_Transaction( $test_dir, static function ( $artifact, int $committed ): void {
		if ( 6 === $committed ) throw new RuntimeException( 'Injected automatic variant failure.' );
	} ) )->commit( 99, $new_artifacts );
	vrodos_foundation_assert( false, 'automatic failure injection' );
} catch ( RuntimeException $error ) {
	foreach ( $old_artifacts as $artifact ) {
		vrodos_foundation_assert( $artifact->content === file_get_contents( $test_dir . '/' . $artifact->filename ), 'automatic rollback restores ' . $artifact->filename );
	}
	vrodos_foundation_assert( $previous_inventory === file_get_contents( $test_dir . '/.manifests/project-99.json' ), 'automatic rollback retains the publication inventory' );
}
try {
	( new VRodos_Compiler_Artifact_Transaction( $test_dir ) )->commit( 99, $new_artifacts, static function (): void {
		throw new RuntimeException( 'Injected publication inventory failure.' );
	} );
	vrodos_foundation_assert( false, 'inventory publication failure injection' );
} catch ( RuntimeException $error ) {
	foreach ( $old_artifacts as $artifact ) {
		vrodos_foundation_assert( $artifact->content === file_get_contents( $test_dir . '/' . $artifact->filename ), 'inventory failure restores automatic client ' . $artifact->filename );
	}
	vrodos_foundation_assert( $previous_inventory === file_get_contents( $test_dir . '/.manifests/project-99.json' ), 'inventory failure restores the previous artifact inventory' );
}
vrodos_foundation_remove_tree( $test_dir );

// Every target/profile uses the same resolved result-delivery context, once per scene.
$capability_resolver = new VRodos_Compiler_Plan_Resolver( $plan_settings, new VRodos_Compiler_Runtime_Script_Planner( new VRodos_Compiler_Runtime_Manifest() ) );
foreach ( [ 'automatic', 'desktop', 'headset', 'pc-rendered-vr' ] as $target ) {
	foreach ( [ 'custom', 'adaptive' ] as $build_mode ) {
		foreach ( [ 'single-player', 'networked' ] as $runtime_mode ) {
			foreach ( [ false, true ] as $delivery ) {
				$GLOBALS['fixture_result_delivery'] = [ 'enabled' => $delivery, 'restUrl' => '/results', 'projectId' => 9, 'sceneId' => 101, 'token' => 'fixture' ];
				$GLOBALS['fixture_context_calls'] = 0;
				$GLOBALS['fixture_context_profiles'] = [];
				$scene = (object) [ 'metadata' => (object) [ 'desktopPerformanceProfiles' => (object) [ 'schemaVersion' => 2, 'buildMode' => $build_mode ] ], 'objects' => (object) [] ];
				$project = $capability_resolver->resolve( new VRodos_Compile_Request( 9, 101, [ 101 ], $runtime_mode, $target, false ), [
					'valid_scene_ids' => [ 101 ], 'scene_json' => [ $scene ], 'scene_title' => [ 'Capability fixture' ], 'project_type_slug' => 'vrexpo_games',
				] );
				vrodos_foundation_assert( 1 === $GLOBALS['fixture_context_calls'], 'resolve runtime context once per scene' );
				vrodos_foundation_assert( [ 'automatic' === $target ? 'desktop' : $target ] === $GLOBALS['fixture_context_profiles'], 'Automatic resolves extension context using desktop settings' );
				foreach ( $project->scenes as $plan ) {
					vrodos_foundation_assert( $delivery === in_array( 'assessment-runtime', $plan->chunk_ids, true ), "$target/$build_mode/$runtime_mode delivery chunk" );
					vrodos_foundation_assert( $plan->runtime_context['immerseResults'] === $GLOBALS['fixture_result_delivery'], 'emitted context equals capability selection context' );
					if ( 'desktop' === $plan->settings['vrRuntimeProfile'] ) {
						foreach ( ( 'adaptive' === $build_mode ? [ 'low', 'medium', 'high' ] : [ 'custom' ] ) as $profile_id ) {
							vrodos_foundation_assert( $delivery === in_array( 'assessment-runtime', $plan->desktop_profiles['profiles'][ $profile_id ]['chunkIds'], true ), "$profile_id delivery chunk" );
						}
					}
				}
			}
		}
	}
}
unset( $GLOBALS['fixture_result_delivery'] );

// Defaults must resolve before capabilities for every Automatic variant and adaptive tier.
$GLOBALS['image_dialog_meta'][800] = [ 'vrodos_asset3d_poi_imgtxt_title' => 'Default title', 'vrodos_asset3d_poi_imgtxt_content' => "Κείμενο\nΔεύτερη γραμμή" ];
foreach ( [ [], [ 'poi_img_title' => '', 'poi_img_content' => '' ], [ 'poi_img_title' => 'Own title', 'poi_img_content' => '' ] ] as $text ) {
	$image = (object) ( [ 'category_slug' => 'image', 'asset_id' => 800 ] + $text );
	$scene = (object) [ 'metadata' => (object) [ 'desktopPerformanceProfiles' => (object) [ 'schemaVersion' => 2, 'buildMode' => 'adaptive' ] ], 'objects' => (object) [ 'image' => $image ] ];
	$project = $capability_resolver->resolve( new VRodos_Compile_Request( 9, 101, [ 101 ], 'single-player', 'automatic', false ), [
		'valid_scene_ids' => [ 101 ], 'scene_json' => [ $scene ], 'scene_title' => [ 'Image fixture' ], 'project_type_slug' => 'vrexpo_games',
	] );
	$expected = ! $text || '' !== $text['poi_img_title'];
	foreach ( $project->scenes as $plan ) {
		vrodos_foundation_assert( $expected === in_array( 'spatial-ui', $plan->chunk_ids, true ), 'image defaults select spatial UI before publication' );
		vrodos_foundation_assert( ( $text['poi_img_content'] ?? "Κείμενο\nΔεύτερη γραμμή" ) === $plan->scene_json->objects->image->poi_img_content, 'explicit empty placement text wins over asset defaults' );
		if ( 'desktop' === $plan->settings['vrRuntimeProfile'] ) {
			foreach ( [ 'low', 'medium', 'high' ] as $tier ) {
				vrodos_foundation_assert( $expected === in_array( 'spatial-ui', $plan->desktop_profiles['profiles'][$tier]['chunkIds'], true ), 'image capability is consistent across adaptive tiers' );
			}
		}
	}
	vrodos_foundation_assert( property_exists( $image, 'poi_img_content' ) === array_key_exists( 'poi_img_content', $text ), 'compilation does not mutate the source scene' );
}
echo "Compiler plan foundation tests passed.\n";
