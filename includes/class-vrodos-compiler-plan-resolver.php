<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-vrodos-compiler-types.php';
require_once __DIR__ . '/class-vrodos-compiler-scene-settings.php';
require_once __DIR__ . '/class-vrodos-compiler-runtime-script-planner.php';
require_once __DIR__ . '/class-vrodos-compiler-entity-policy.php';
require_once __DIR__ . '/class-vrodos-desktop-performance-profiles.php';
require_once __DIR__ . '/class-vrodos-compiler-runtime-context.php';
require_once __DIR__ . '/class-vrodos-spatial-diary.php';

/**
 * Converts repository data plus one project target into an effective compile plan.
 */
final class VRodos_Compiler_Plan_Resolver {
	private VRodos_Compiler_Scene_Settings $scene_settings;
	private VRodos_Compiler_Runtime_Script_Planner $script_planner;
	private VRodos_Compiler_Entity_Policy $entity_policy;

	public function __construct(
		VRodos_Compiler_Scene_Settings $scene_settings,
		VRodos_Compiler_Runtime_Script_Planner $script_planner
	) {
		$this->scene_settings = $scene_settings;
		$this->script_planner = $script_planner;
		$this->entity_policy  = new VRodos_Compiler_Entity_Policy();
	}

	public function resolve( VRodos_Compile_Request $request, array $context ): VRodos_Project_Compile_Plan {
		$scene_plans = [];
		$scene_ids   = array_values( (array) ( $context['valid_scene_ids'] ?? [] ) );
		$scene_json  = array_values( (array) ( $context['scene_json'] ?? [] ) );
		$scene_title = array_values( (array) ( $context['scene_title'] ?? [] ) );
		$project_type_slug = (string) ( $context['project_type_slug'] ?? '' );

		foreach ( $scene_ids as $index => $scene_id ) {
			$source = $scene_json[ $index ] ?? null;
			if ( ! is_object( $source ) ) {
				throw new RuntimeException( '[VRodos] Compile plan received invalid scene JSON for scene #' . (int) $scene_id );
			}

			$normalized_scene = $this->clone_scene( $source );
			unset( $normalized_scene->spatial_diary );
			$this->normalize_entities( $normalized_scene, (int) $scene_id );
			if ( VRodos_Project_Type::supports_diaries( $project_type_slug ) ) {
				try {
					VRodos_Spatial_Diary::prepare_scene( $normalized_scene, $request->project_id, (int) $scene_id, $request->runtime_mode );
				} catch ( InvalidArgumentException $error ) {
					throw new RuntimeException( 'Scene #' . $scene_id . ': ' . $error->getMessage(), 409, $error );
				}
			}
			$runtime_context = null;
			foreach ( $request->runtime_profiles() as $runtime_profile ) {
				$variant_scene = $this->clone_scene( $normalized_scene );
				$metadata         = is_object( $variant_scene->metadata ?? null ) ? $variant_scene->metadata : new stdClass();
				$variant_scene->metadata = $metadata;
				$metadata->aframeBuildTarget = $request->build_target;

				// These two fields are build-target policy, not per-scene artistic settings.
				$metadata->aframeRuntimeMode = $request->runtime_mode;
				$profile_key                  = VRodos_Runtime_Settings_Contract::metadata_key( 'vrRuntimeProfile' );
				$metadata->{$profile_key}     = $runtime_profile;
				$quality_key = VRodos_Runtime_Settings_Contract::metadata_key( 'vrHeadsetAssetQuality' );
				$metadata->{$quality_key} = $request->vr_headset_asset_quality;
				$metadata->aframeVrHeadsetBakedLightingEnabled = $request->vr_headset_baked_lighting_enabled;

				// Full headset rendering is a build policy, never a saved UI override.
				$headset_baseline = 'headset' === $runtime_profile ? [
					'postFXEngine' => 'pmndrs',
					'postFXEnabled' => '1',
					'vrHeadsetStereoPostFxEnabled' => '1',
					'renderQuality' => 'high',
					'pmndrsAAMode' => 'none',
					'pmndrsToneMappingMode' => 'aces-filmic',
					'pmndrsAtmosphereEnabled' => 'true',
					'pmndrsAtmosphereQuality' => 'quality',
					'vrFramebufferScale' => '1',
					'vrFoveationStrength' => '0.5',
				] : [];
				foreach ( $headset_baseline as $key => $value ) {
					$metadata_key = VRodos_Runtime_Settings_Contract::metadata_key( $key );
					$metadata->{$metadata_key} = $value;
				}

				$diagnostics = [];
				$settings    = $this->scene_settings->build_settings(
					$metadata,
					$variant_scene,
					$request->project_id,
					$diagnostics
				);
				$settings['runtimeMode']     = $request->runtime_mode;
				$settings['vrRuntimeProfile'] = $runtime_profile;
				$settings['vrHeadsetAssetQuality'] = $request->vr_headset_asset_quality;
				// Legacy composite metadata must not override the target policy either.
				$settings = array_replace( $settings, $headset_baseline );
				if ( '3' === (string) $settings['selChoice'] ) {
					$settings['pmndrsAtmosphereEnabled'] = 'false';
					$settings['pmndrsCloudsEnabled'] = 'false';
					if ( '1' === $settings['hdriLighting'] ) {
						$settings['reflectionSource'] = 'hdr';
					}
				}
				if ( ! empty( $variant_scene->spatial_diary->changesWalkableLayout ) && 'walkable' !== ( $settings['navigationMode'] ?? '' ) ) {
					throw new RuntimeException( 'Scene #' . $scene_id . ': Use Walkable Surface navigation when diary entries change collision.', 409 );
				}
				$runtime_context ??= VRodos_Compiler_Runtime_Context::resolve(
					$request->project_id, (int) $scene_id, (string) ( $scene_title[ $index ] ?? '' ), $variant_scene, $settings
				);

				$desktop_profiles = [];
				if ( 'desktop' === $runtime_profile ) {
					$desktop_profiles = VRodos_Desktop_Performance_Profiles::resolve( $metadata, $settings, $request->preserve_uploaded_textures );
					$profile_errors = VRodos_Desktop_Performance_Profiles::validate_monotonic( $desktop_profiles );
					if ( $profile_errors ) {
						throw new RuntimeException( implode( ' ', $profile_errors ), 409 );
					}
					$capabilities = [];
					$chunk_ids = [];
					$compiled_profile_ids = 'adaptive' === (string) ( $desktop_profiles['buildMode'] ?? 'custom' )
						? [ 'low', 'medium', 'high' ]
						: [ 'custom' ];
					foreach ( $compiled_profile_ids as $profile_id ) {
						$desktop_profile = &$desktop_profiles['profiles'][ $profile_id ];
						$profile_capabilities = $this->script_planner->capabilities_for_resolved_scene( $variant_scene, $desktop_profile['settings'], $runtime_context );
						$profile_chunk_ids = $this->script_planner->script_ids_for_capabilities( $profile_capabilities );
						$desktop_profile['capabilities'] = $profile_capabilities;
						$desktop_profile['chunkIds'] = $profile_chunk_ids;
						$capabilities = array_merge( $capabilities, $profile_capabilities );
						$chunk_ids = array_merge( $chunk_ids, $profile_chunk_ids );
					}
					unset( $desktop_profile );
					$capabilities = array_values( array_unique( $capabilities ) );
					$chunk_ids = array_values( array_unique( $chunk_ids ) );
				} else {
					$capabilities = $this->script_planner->capabilities_for_resolved_scene( $variant_scene, $settings, $runtime_context );
					$chunk_ids    = $this->script_planner->script_ids_for_capabilities( $capabilities );
				}
				$hover        = VRodos_Runtime_Settings_Contract::normalize_bool( $metadata->aframeHoveringInteractables ?? true, true );

				$scene_plans[] = new VRodos_Scene_Compile_Plan(
					(int) $scene_id,
					(string) ( $scene_title[ $index ] ?? '' ),
					$variant_scene,
					$settings,
					$capabilities,
					$chunk_ids,
					$diagnostics,
					$hover,
					$desktop_profiles,
					$runtime_context
				);
			}
		}

		$targets           = $this->build_targets( $request, $project_type_slug, $scene_plans );

		return new VRodos_Project_Compile_Plan(
			$request,
			(string) ( $context['project_title'] ?? '' ),
			$project_type_slug,
			$scene_plans,
			$targets
		);
	}

	private function normalize_entities( object $scene, int $scene_id ): void {
		$objects = $scene->objects ?? null;
		if ( ! is_object( $objects ) && ! is_array( $objects ) ) {
			return;
		}
		foreach ( $objects as $object_key => $entity ) {
			if ( ! is_object( $entity ) ) {
				continue;
			}
			$category = trim( (string) ( $entity->category_slug ?? $entity->category_name ?? '' ) );
			if ( '' === $category ) {
				continue;
			}
			$this->entity_policy->normalize( $entity, $scene_id, (string) $object_key );
		}
	}

	/** @param VRodos_Scene_Compile_Plan[] $scene_plans */
	private function build_targets( VRodos_Compile_Request $request, string $project_type_slug, array $scene_plans ): array {
		$targets          = [];
		$networked        = VRodos_Compiler_Runtime_Feature_Flags::RUNTIME_MODE_NETWORKED === $request->runtime_mode;
		$include_companions = $networked && ! VRodos_Project_Type::uses_exhibition_runtime( $project_type_slug );

		$entries = [];
		foreach ( $scene_plans as $scene_plan ) {
			$scene_id = $scene_plan->scene_id;
			$primary = ! isset( $entries[ $scene_id ] );
			if ( $primary ) {
				$entries[ $scene_id ] = true;
				$targets[] = new VRodos_Runtime_Target_Plan(
					VRodos_Runtime_Target_Plan::INDEX, 'device_index_prototype.html', 'index_' . $scene_id . '.html',
					$scene_plan, $request->runtime_mode, [], []
				);
			}
			$targets[] = new VRodos_Runtime_Target_Plan(
				VRodos_Runtime_Target_Plan::MASTER, 'Master_Client_prototype.html',
				VRodos_Runtime_Target_Plan::master_filename( $scene_id, $scene_plan->settings['vrRuntimeProfile'], 'automatic' === $request->build_target ),
				$scene_plan, $request->runtime_mode, $scene_plan->capabilities, $scene_plan->chunk_ids
			);
			if ( $primary && $include_companions ) {
				$targets[] = new VRodos_Runtime_Target_Plan(
					VRodos_Runtime_Target_Plan::ROLES, 'index_prototype.html', 'roles_' . $scene_id . '.html',
					$scene_plan, $request->runtime_mode, [ 'index-ui' ], []
				);
				$targets[] = new VRodos_Runtime_Target_Plan(
					VRodos_Runtime_Target_Plan::SIMPLE, 'Simple_Client_prototype.html', 'Simple_Client_' . $scene_id . '.html',
					$scene_plan, $request->runtime_mode, [], [ 'scene-components' ]
				);
			}
		}

		return $targets;
	}

	private function clone_scene( object $scene ): object {
		$json = function_exists( 'wp_json_encode' ) ? wp_json_encode( $scene ) : json_encode( $scene );
		$copy = is_string( $json ) ? json_decode( $json ) : null;
		if ( ! is_object( $copy ) ) {
			throw new RuntimeException( '[VRodos] Scene could not be normalized into a compile plan.' );
		}

		return $copy;
	}
}
