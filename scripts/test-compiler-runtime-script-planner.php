<?php

define( 'ABSPATH', __DIR__ );

if ( ! class_exists( 'VRodos_Path_Manager' ) ) {
	class VRodos_Path_Manager {
		public static function plugin_path( string $relative = '' ): string {
			return dirname( __DIR__ ) . '/' . ltrim( str_replace( '\\', '/', $relative ), '/' );
		}
	}
}

require_once __DIR__ . '/../includes/class-vrodos-runtime-settings-contract.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-feature-flags.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-manifest.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-script-planner.php';

function vrodos_test_scene( array $metadata, $objects = null ) {
	$scene = (object) [
		'metadata' => (object) $metadata,
	];
	if ( null !== $objects ) {
		$scene->objects = $objects;
	}

	return $scene;
}

function vrodos_assert_same( array $expected, array $actual, string $label ): void {
	if ( $expected === $actual ) {
		return;
	}

	fwrite( STDERR, $label . " failed.\nExpected: " . implode( ', ', $expected ) . "\nActual:   " . implode( ', ', $actual ) . "\n" );
	exit( 1 );
}

function vrodos_assert_true( bool $condition, string $label ): void {
	if ( $condition ) {
		return;
	}

	fwrite( STDERR, $label . " failed.\n" );
	exit( 1 );
}

function vrodos_assert_false( bool $condition, string $label ): void {
	vrodos_assert_true( ! $condition, $label );
}

function vrodos_assert_contains( string $haystack, string $needle, string $label ): void {
	if ( str_contains( $haystack, $needle ) ) {
		return;
	}

	fwrite( STDERR, $label . " failed: missing " . $needle . "\n" );
	exit( 1 );
}

function vrodos_assert_not_contains( string $haystack, string $needle, string $label ): void {
	if ( ! str_contains( $haystack, $needle ) ) {
		return;
	}

	fwrite( STDERR, $label . " failed: unexpected " . $needle . "\n" );
	exit( 1 );
}

function vrodos_assert_order( string $haystack, string $first, string $second, string $label ): void {
	$first_pos  = strpos( $haystack, $first );
	$second_pos = strpos( $haystack, $second );
	if ( false !== $first_pos && false !== $second_pos && $first_pos < $second_pos ) {
		return;
	}

	fwrite( STDERR, $label . " failed: expected " . $first . " before " . $second . "\n" );
	exit( 1 );
}

function vrodos_test_chunk( string $id, string $type, string $src, int $order, array $dependencies = [], array $extra = [] ): array {
	$chunk = array_merge(
		[
			'id'           => $id,
			'type'         => $type,
			'src'          => $src,
			'order'        => $order,
			'dependencies' => $dependencies,
			'features'     => [ $id ],
		],
		$extra
	);
	if ( 'script' === $type ) {
		$chunk['file'] = basename( $src );
	}
	return $chunk;
}

function vrodos_assert_manifest_error( array $manifest, string $expected_message, string $label ): void {
	try {
		new VRodos_Compiler_Runtime_Manifest( null, $manifest );
	} catch ( RuntimeException $error ) {
		if ( str_contains( $error->getMessage(), $expected_message ) ) {
			return;
		}

		fwrite( STDERR, $label . " failed with wrong error.\nExpected message containing: " . $expected_message . "\nActual: " . $error->getMessage() . "\n" );
		exit( 1 );
	}

	fwrite( STDERR, $label . " failed: manifest was accepted.\n" );
	exit( 1 );
}

$manifest = new VRodos_Compiler_Runtime_Manifest(
	null,
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'scene-components'             => vrodos_test_chunk( 'scene-components', 'script', 'js/master/lib/vrodos-runtime-scene-components.bundle.js', 10 ),
			'assessment-runtime'           => vrodos_test_chunk( 'assessment-runtime', 'script', 'js/master/lib/vrodos-runtime-assessment.bundle.js', 11, [ 'scene-components' ], [ 'activationCapabilities' => [ 'assessment' ] ] ),
			'spatial-ui'                   => vrodos_test_chunk( 'spatial-ui', 'script', 'js/master/lib/vrodos-runtime-spatial-ui.bundle.js', 12, [ 'scene-components' ], [ 'activationCapabilities' => [ 'spatial-ui' ] ] ),
			'networked-components'         => vrodos_test_chunk( 'networked-components', 'script', 'js/master/lib/vrodos-runtime-networked-components.bundle.js', 15, [], [ 'activationCapabilities' => [ 'networking' ] ] ),
			'core-runtime'                 => vrodos_test_chunk( 'core-runtime', 'script', 'js/master/lib/vrodos-runtime-core.bundle.js', 20 ),
			'fps-meter'                    => vrodos_test_chunk( 'fps-meter', 'inline-module', '', 30, [], [
				'moduleImport' => 'VRODOS_PLUGIN_URL_PLACEHOLDERassets/vendor/stats-gl/main.js',
				'readyGlobal'  => 'VRODOS_STATS_READY',
				'global'       => 'Stats',
				'export'       => 'default',
				'activationCapabilities' => [ 'fps-meter' ],
			] ),
			'collision-bvh-vendor'         => vrodos_test_chunk( 'collision-bvh-vendor', 'script', 'js/master/lib/vrodos-collision-bvh.bundle.js', 32, [], [ 'activationCapabilities' => [ 'collision-bvh' ] ] ),
			'pmndrs-postprocessing-vendor' => vrodos_test_chunk( 'pmndrs-postprocessing-vendor', 'script', 'js/master/lib/vrodos-postprocessing.bundle.js', 35 ),
			'legacy-postfx'                => vrodos_test_chunk( 'legacy-postfx', 'script', 'js/master/lib/vrodos-runtime-legacy-postfx.bundle.js', 40, [], [ 'activationCapabilities' => [ 'postfx:legacy' ] ] ),
			'takram-atmosphere'            => vrodos_test_chunk( 'takram-atmosphere', 'script', 'js/master/lib/vrodos-takram-atmosphere.bundle.js', 45, [ 'pmndrs-postprocessing-vendor' ], [ 'activationCapabilities' => [ 'atmosphere:takram' ] ] ),
			'takram-clouds'                => vrodos_test_chunk( 'takram-clouds', 'script', 'js/master/lib/vrodos-takram-clouds.bundle.js', 46, [ 'takram-atmosphere' ], [ 'activationCapabilities' => [ 'clouds:takram' ] ] ),
			'pmndrs-postfx'                => vrodos_test_chunk( 'pmndrs-postfx', 'script', 'js/master/lib/vrodos-runtime-pmndrs-postfx.bundle.js', 50, [ 'pmndrs-postprocessing-vendor' ], [ 'activationCapabilities' => [ 'postfx:pmndrs' ] ] ),
			'aframe-components'            => vrodos_test_chunk( 'aframe-components', 'script', 'js/master/lib/vrodos-runtime-aframe-components.bundle.js', 90, [ 'core-runtime' ] ),
		],
	]
);

$planner = new VRodos_Compiler_Runtime_Script_Planner( $manifest );
$feature_flags = new VRodos_Compiler_Runtime_Feature_Flags();

$headset_no_stereo_metadata = (object) [
	'aframeVrRuntimeProfile'              => 'headset',
	'aframePostFXEnabled'                 => true,
	'aframePostFXEngine'                  => 'pmndrs',
	'aframePmndrsAtmosphereEnabled'       => false,
	'aframeVrHeadsetStereoPostFxEnabled'  => false,
];
vrodos_assert_false( $feature_flags->is_post_fx_enabled( $headset_no_stereo_metadata ), 'headset PMNDRS stays post-FX disabled without explicit stereo opt-in' );
vrodos_assert_false( $feature_flags->is_headset_stereo_post_fx_enabled( $headset_no_stereo_metadata ), 'headset stereo post-FX opt-in flag remains off' );
vrodos_assert_true( VRodos_Compiler_Runtime_Feature_Flags::POST_FX_ENGINE_LEGACY === $feature_flags->post_fx_engine( $headset_no_stereo_metadata ), 'headset no-stereo post-FX engine resolves to legacy fallback' );

$headset_stereo_metadata = (object) [
	'aframeVrRuntimeProfile'              => 'headset',
	'aframePostFXEnabled'                 => true,
	'aframePostFXEngine'                  => 'pmndrs',
	'aframePmndrsAtmosphereEnabled'       => false,
	'aframeVrHeadsetStereoPostFxEnabled'  => true,
];
vrodos_assert_true( $feature_flags->is_post_fx_enabled( $headset_stereo_metadata ), 'headset stereo PMNDRS post-FX opt-in enables post-FX' );
vrodos_assert_true( $feature_flags->is_headset_stereo_post_fx_enabled( $headset_stereo_metadata ), 'headset stereo PMNDRS post-FX opt-in is detected' );
vrodos_assert_true( VRodos_Compiler_Runtime_Feature_Flags::POST_FX_ENGINE_PMNDRS === $feature_flags->post_fx_engine( $headset_stereo_metadata ), 'headset stereo post-FX engine resolves to PMNDRS' );

$versioned_manifest = new VRodos_Compiler_Runtime_Manifest(
	null,
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'scene-components' => vrodos_test_chunk(
				'scene-components',
				'script',
				'js/master/lib/vrodos-runtime-scene-components.bundle.js',
				10,
				[],
				[ 'version' => 'cache-test-1' ]
			),
		],
	]
);
$versioned_planner  = new VRodos_Compiler_Runtime_Script_Planner( $versioned_manifest );
vrodos_assert_contains(
	$versioned_planner->render_scripts_for_chunk_ids( [ 'scene-components' ] ),
	'vrodos-runtime-scene-components.bundle.js?ver=cache-test-1',
	'runtime script cache busting'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [] ) ),
	'no post-FX'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene(
		vrodos_test_scene(
			[
				'aframeVrRuntimeProfile'              => 'headset',
				'aframePostFXEnabled'                 => false,
				'aframePostFXEngine'                  => 'pmndrs',
				'aframePmndrsAtmosphereEnabled'       => false,
				'aframeVrHeadsetStereoPostFxEnabled'  => false,
			]
		)
	),
	'headset no post-FX stable path'
);

vrodos_assert_same(
	[ 'scene-components', 'assessment-runtime', 'spatial-ui', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene(
		vrodos_test_scene(
			[],
			(object) [
				'assessment_one' => (object) [
					'category_slug'     => 'assessment',
					'assessment_group'  => 'Question',
					'assessment_levels' => 'WyJBMSJd',
				],
			]
		)
	),
	'assessment spatial UI'
);

vrodos_assert_same(
	[ 'scene-components', 'assessment-runtime', 'spatial-ui', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene(
		vrodos_test_scene(
			[],
			(object) [
				'cefr_attachment' => (object) [
					'category_slug'         => 'image',
					'immerse_object_type'   => 'attachment',
					'immerse_cefr_levels'   => 'WyJBMiJd',
				],
			]
		)
	),
	'CEFR spatial UI'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene(
		vrodos_test_scene(
			[],
			(object) [
				'video_one' => (object) [
					'category_slug' => 'video',
					'video_url'     => 'https://example.test/video.mp4',
				],
			]
		)
	),
	'video direct playback without spatial UI'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'legacy-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'legacy' ] ) ),
	'legacy post-FX'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => false ] ) ),
	'PMNDRS without Takram'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => false, 'aframePmndrsGeospatialEnabled' => true ] ) ),
	'PMNDRS geospatial disabled by Takram atmosphere gate'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'takram-atmosphere', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true ] ) ),
	'PMNDRS with Takram'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'takram-atmosphere', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframeVrRuntimeProfile' => 'headset' ] ) ),
	'headset Takram keeps PMNDRS vendor without post-FX adapter'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => false, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => true ] ) ),
	'headset stereo PMNDRS post-FX opt-in'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'takram-atmosphere', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => true ] ) ),
	'headset stereo PMNDRS post-FX with Takram'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'takram-atmosphere', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframePmndrsCloudsEnabled' => true, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => true ] ) ),
	'headset stereo PMNDRS post-FX keeps Takram clouds disabled'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'takram-atmosphere', 'takram-clouds', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframePmndrsCloudsEnabled' => true ] ) ),
	'PMNDRS with Takram clouds'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'pmndrs-postfx', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => false, 'aframePmndrsCloudsEnabled' => true ] ) ),
	'PMNDRS clouds disabled by Takram atmosphere gate'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'fps-meter', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframeFPSMeterEnabled' => true ] ) ),
	'FPS meter'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframeFPSMeterEnabled' => true, 'aframeVrRuntimeProfile' => 'headset' ] ) ),
	'headset suppresses FPS meter'
);

vrodos_assert_same(
	[ 'scene-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [] ), 'single-player' ),
	'single-player no networked components'
);

vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'core-runtime', 'aframe-components' ],
	$planner->script_ids_for_scene( vrodos_test_scene( [ 'aframeCollisionMode' => 'off' ] ) ),
	'collision disabled'
);

$no_postfx_html = $planner->render_scripts_for_scene( vrodos_test_scene( [] ) );
vrodos_assert_contains( $no_postfx_html, 'vrodos-runtime-scene-components.bundle.js', 'no post-FX script tags' );
vrodos_assert_contains( $no_postfx_html, 'vrodos-runtime-networked-components.bundle.js', 'no post-FX script tags' );
vrodos_assert_contains( $no_postfx_html, 'vrodos-runtime-core.bundle.js', 'no post-FX script tags' );
vrodos_assert_contains( $no_postfx_html, 'vrodos-collision-bvh.bundle.js', 'no post-FX script tags' );
vrodos_assert_contains( $no_postfx_html, 'vrodos-runtime-aframe-components.bundle.js', 'no post-FX script tags' );
vrodos_assert_not_contains( $no_postfx_html, 'vrodos-runtime-spatial-ui.bundle.js', 'no post-FX script tags' );
vrodos_assert_not_contains( $no_postfx_html, 'vrodos-postprocessing.bundle.js', 'no post-FX script tags' );
vrodos_assert_not_contains( $no_postfx_html, 'vrodos-takram-atmosphere.bundle.js', 'no post-FX script tags' );

$assessment_html = $planner->render_scripts_for_scene(
	vrodos_test_scene(
		[],
		(object) [
			'assessment_one' => (object) [
				'category_name' => 'Assessment',
			],
		]
	)
);
vrodos_assert_contains( $assessment_html, 'vrodos-runtime-spatial-ui.bundle.js', 'assessment spatial UI script tags' );
vrodos_assert_order( $assessment_html, 'vrodos-runtime-scene-components.bundle.js', 'vrodos-runtime-spatial-ui.bundle.js', 'assessment spatial UI script order' );
vrodos_assert_order( $assessment_html, 'vrodos-runtime-spatial-ui.bundle.js', 'vrodos-runtime-networked-components.bundle.js', 'assessment spatial UI script order' );

$pmndrs_takram_html = $planner->render_scripts_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true ] ) );
vrodos_assert_order( $pmndrs_takram_html, 'vrodos-postprocessing.bundle.js', 'vrodos-takram-atmosphere.bundle.js', 'PMNDRS Takram script order' );
vrodos_assert_order( $pmndrs_takram_html, 'vrodos-takram-atmosphere.bundle.js', 'vrodos-runtime-pmndrs-postfx.bundle.js', 'PMNDRS Takram script order' );
vrodos_assert_not_contains( $pmndrs_takram_html, 'vrodos-takram-clouds.bundle.js', 'PMNDRS Takram script order' );

$headset_takram_html = $planner->render_scripts_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframeVrRuntimeProfile' => 'headset' ] ) );
vrodos_assert_contains( $headset_takram_html, 'vrodos-postprocessing.bundle.js', 'headset Takram script tags' );
vrodos_assert_contains( $headset_takram_html, 'vrodos-takram-atmosphere.bundle.js', 'headset Takram script tags' );
vrodos_assert_not_contains( $headset_takram_html, 'vrodos-takram-atmosphere-headset.bundle.js', 'headset Takram script tags' );
vrodos_assert_not_contains( $headset_takram_html, 'vrodos-runtime-pmndrs-postfx.bundle.js', 'headset Takram script tags' );

$headset_no_postfx_html = $planner->render_scripts_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => false, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => false, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => false ] ) );
vrodos_assert_not_contains( $headset_no_postfx_html, 'vrodos-postprocessing.bundle.js', 'headset no post-FX script tags' );
vrodos_assert_not_contains( $headset_no_postfx_html, 'vrodos-takram-atmosphere.bundle.js', 'headset no post-FX script tags' );
vrodos_assert_not_contains( $headset_no_postfx_html, 'vrodos-runtime-pmndrs-postfx.bundle.js', 'headset no post-FX script tags' );

$headset_direct_sky_metadata = (object) [ 'aframePostFXEnabled' => false, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => false ];
vrodos_assert_true( $feature_flags->is_pmndrs_atmosphere_enabled( $headset_direct_sky_metadata ), 'headset atmosphere survives disabling post-FX' );
vrodos_assert_true( 'pmndrs' === $feature_flags->post_fx_engine( $headset_direct_sky_metadata ), 'headset direct sky retains its atmosphere engine' );
vrodos_assert_false( $feature_flags->is_post_fx_enabled( $headset_direct_sky_metadata ), 'headset direct sky does not enable the composer' );
$headset_direct_sky_ids = [ 'scene-components', 'core-runtime', 'collision-bvh-vendor', 'pmndrs-postprocessing-vendor', 'takram-atmosphere', 'aframe-components' ];
vrodos_assert_same( $headset_direct_sky_ids, $planner->script_ids_for_scene( vrodos_test_scene( (array) $headset_direct_sky_metadata ), 'single-player' ), 'headset direct sky loads vendor dependencies without composer or clouds' );
vrodos_assert_same(
	$headset_direct_sky_ids,
	$planner->script_ids_for_capabilities( $planner->capabilities_for_resolved_scene( vrodos_test_scene( [] ), [
		'runtimeMode' => 'single-player', 'vrRuntimeProfile' => 'headset', 'postFXEngine' => 'pmndrs',
		'postFXEnabled' => '0', 'pmndrsAtmosphereEnabled' => 'true', 'vrHeadsetStereoPostFxEnabled' => '0',
	] ) ),
	'resolved headset settings preserve direct sky without post-FX'
);

$headset_stereo_html = $planner->render_scripts_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => false, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => true ] ) );
vrodos_assert_contains( $headset_stereo_html, 'vrodos-postprocessing.bundle.js', 'headset stereo PMNDRS script tags' );
vrodos_assert_contains( $headset_stereo_html, 'vrodos-runtime-pmndrs-postfx.bundle.js', 'headset stereo PMNDRS script tags' );
vrodos_assert_not_contains( $headset_stereo_html, 'vrodos-takram-atmosphere.bundle.js', 'headset stereo PMNDRS script tags' );

$headset_stereo_takram_clouds_html = $planner->render_scripts_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframePmndrsCloudsEnabled' => true, 'aframeVrRuntimeProfile' => 'headset', 'aframeVrHeadsetStereoPostFxEnabled' => true ] ) );
vrodos_assert_contains( $headset_stereo_takram_clouds_html, 'vrodos-postprocessing.bundle.js', 'headset stereo Takram script tags' );
vrodos_assert_contains( $headset_stereo_takram_clouds_html, 'vrodos-takram-atmosphere.bundle.js', 'headset stereo Takram script tags' );
vrodos_assert_contains( $headset_stereo_takram_clouds_html, 'vrodos-runtime-pmndrs-postfx.bundle.js', 'headset stereo Takram script tags' );
vrodos_assert_not_contains( $headset_stereo_takram_clouds_html, 'vrodos-takram-clouds.bundle.js', 'headset stereo Takram keeps clouds script disabled' );

$pmndrs_clouds_html = $planner->render_scripts_for_scene( vrodos_test_scene( [ 'aframePostFXEnabled' => true, 'aframePostFXEngine' => 'pmndrs', 'aframePmndrsAtmosphereEnabled' => true, 'aframePmndrsCloudsEnabled' => true ] ) );
vrodos_assert_contains( $pmndrs_clouds_html, 'vrodos-takram-clouds.bundle.js', 'PMNDRS clouds script tags' );
vrodos_assert_order( $pmndrs_clouds_html, 'vrodos-takram-atmosphere.bundle.js', 'vrodos-takram-clouds.bundle.js', 'PMNDRS clouds script order' );
vrodos_assert_order( $pmndrs_clouds_html, 'vrodos-takram-clouds.bundle.js', 'vrodos-runtime-pmndrs-postfx.bundle.js', 'PMNDRS clouds script order' );

$single_player_html = $planner->render_scripts_for_scene( vrodos_test_scene( [] ), 'single-player' );
vrodos_assert_not_contains( $single_player_html, 'vrodos-runtime-networked-components.bundle.js', 'single-player script tags' );

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'a.js', 10 ),
			'b' => vrodos_test_chunk( 'b', 'script', 'b.js', 10 ),
		],
	],
	'share order',
	'duplicate chunk order validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'a.js', 10, [ 'missing' ] ),
		],
	],
	'undeclared dependency',
	'undeclared dependency validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'a.js', 10, [], [ 'features' => [] ] ),
		],
	],
	'no feature coverage',
	'feature coverage validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'a.js', 10, [], [ 'activationCapabilities' => [ 'same-capability' ] ] ),
			'b' => vrodos_test_chunk( 'b', 'script', 'b.js', 20, [], [ 'activationCapabilities' => [ 'same-capability' ] ] ),
		],
	],
	'declared by multiple chunks',
	'duplicate activation capability validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'a.js', 10, [ 'b' ] ),
			'b' => vrodos_test_chunk( 'b', 'script', 'b.js', 20, [ 'a' ] ),
		],
	],
	'dependency cycle',
	'dependency cycle validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', '../a.js', 10 ),
		],
	],
	'invalid chunk source',
	'path traversal validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'safe/%2e%2e/a.js', 10 ),
		],
	],
	'invalid chunk source',
	'encoded path traversal validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'inline-module', '', 10, [], [ 'moduleImport' => '../unsafe.js' ] ),
		],
	],
	'invalid module import',
	'inline module path traversal validation'
);

vrodos_assert_manifest_error(
	[
		'schemaVersion' => 2,
		'runtimeRoot'   => 'assets/js/runtime/master/lib',
		'chunks'        => [
			'a' => vrodos_test_chunk( 'a', 'script', 'a.js', 10, [ 'b' ] ),
			'b' => vrodos_test_chunk( 'b', 'script', 'b.js', 20 ),
		],
	],
	'dependency order is invalid',
	'dependency order validation'
);

$actual_manifest = new VRodos_Compiler_Runtime_Manifest();
vrodos_assert_true(
	in_array( 'assets/js/runtime/components/chat_component.js', $actual_manifest->chunk( 'networked-components' )['sourceFiles'], true ),
	'networked chunk includes VRODOSChat implementation'
);
vrodos_assert_same(
	[ 'networked-components', 'takram-atmosphere', 'takram-clouds', 'collision-bvh-vendor' ],
	$actual_manifest->chunk_ids_for_activation_capabilities( [ 'networking', 'collision-bvh', 'atmosphere:takram', 'clouds:takram' ] ),
	'actual manifest capability lookup'
);
vrodos_assert_same(
	[ 'scene-components', 'networked-components', 'three-addons-vendor', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ],
	$actual_manifest->resolve_chunk_ids( [ 'scene-components', 'networked-components', 'core-runtime', 'collision-bvh-vendor', 'aframe-components' ] ),
	'actual generated manifest validation'
);

$selection_planner = new VRodos_Compiler_Runtime_Script_Planner( $actual_manifest );
foreach ( [
	[ '', '', false ], [ 'Title', '', true ], [ '', 'Description', true ], [ " \t", "\n ", false ],
] as [ $title, $description, $expected ] ) {
	$scene = vrodos_test_scene( [ 'aframeCollisionMode' => 'off' ], [ (object) [ 'category_slug' => 'image', 'poi_img_title' => $title, 'poi_img_content' => $description ] ] );
	$ids = $selection_planner->script_ids_for_scene( $scene, 'single-player' );
	vrodos_assert_true( $expected === in_array( 'spatial-ui', $ids, true ), 'only Images with text select spatial UI' );
	vrodos_assert_false( in_array( 'assessment-runtime', $ids, true ), 'Image dialog does not require assessment runtime' );
}
foreach ( [ 'desktop', 'headset', 'pc-rendered-vr' ] as $target ) {
	foreach ( [ 'single-player', 'networked' ] as $mode ) {
		foreach ( [
			'empty' => [ [], [], false ],
			'poi' => [ [ (object) [ 'category_slug' => 'poi-imagetext' ] ], [], false ],
			'assessment' => [ [ (object) [ 'children' => [ (object) [ 'category_slug' => 'assessment' ] ] ] ], [], true ],
			'cefr' => [ [ (object) [ 'category_slug' => 'decoration', 'immerse_cefr_levels' => 'A1' ] ], [], true ],
			'delivery' => [ [], [ 'immerseResults' => [ 'restUrl' => '/results', 'projectId' => 1, 'sceneId' => 2, 'token' => 'fixture' ] ], true ],
			'disabled-delivery' => [ [], [ 'immerseResults' => [ 'enabled' => false, 'restUrl' => '/results', 'projectId' => 1, 'sceneId' => 2, 'token' => 'fixture' ] ], false ],
		] as $case => [ $objects, $context, $expected ] ) {
			$capabilities = $selection_planner->capabilities_for_resolved_scene( vrodos_test_scene( [], $objects ), [ 'vrRuntimeProfile' => $target, 'runtimeMode' => $mode ], $context );
			$ids = $selection_planner->script_ids_for_capabilities( $capabilities );
			vrodos_assert_true( $expected === in_array( 'assessment-runtime', $ids, true ), "$target/$mode/$case assessment capability" );
			if ( $expected ) {
				vrodos_assert_true( array_search( 'scene-components', $ids, true ) < array_search( 'assessment-runtime', $ids, true ), 'resource initialization precedes assessment' );
			}
		}
	}
}
foreach ( [ 'poi-imagetext', 'door', 'poi-link' ] as $selection_category ) {
	$selection_scene = vrodos_test_scene(
		[ 'aframeNavigationMode' => 'fly', 'aframeCollisionMode' => 'off' ],
		[ (object) [ 'category_slug' => $selection_category ] ]
	);
	vrodos_assert_true(
		in_array( 'collision-bvh-vendor', $selection_planner->script_ids_for_scene( $selection_scene, 'single-player' ), true ),
		$selection_category . ' selection acceleration does not depend on walking collision'
	);
}
vrodos_assert_false(
	in_array( 'collision-bvh-vendor', $selection_planner->script_ids_for_scene(
		vrodos_test_scene( [ 'aframeNavigationMode' => 'fly' ], [ (object) [ 'category_slug' => 'decoration' ] ] ),
		'single-player'
	), true ),
	'noninteractive fly scene keeps BVH lazy'
);

foreach ( [ 0, 1, 2, 3, 4 ] as $style ) {
	$ids = $selection_planner->script_ids_for_scene( vrodos_test_scene( [ 'backgroundStyleOption' => $style ] ), 'single-player' );
	vrodos_assert_true( ( 3 === $style ) === in_array( 'hdri', $ids, true ), 'EXR decoder must be selected only for HDRI skies' );
}

echo "Runtime script planner fixtures passed.\n";
