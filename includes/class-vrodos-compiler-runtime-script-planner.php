<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-vrodos-compiler-runtime-feature-flags.php';

class VRodos_Compiler_Runtime_Script_Planner {
	private const BASELINE_CHUNK_IDS = [ 'scene-components', 'core-runtime', 'aframe-components' ];
	private VRodos_Compiler_Runtime_Manifest $manifest;
	private VRodos_Compiler_Runtime_Feature_Flags $feature_flags;

	public function __construct( VRodos_Compiler_Runtime_Manifest $manifest, ?VRodos_Compiler_Runtime_Feature_Flags $feature_flags = null ) {
		$this->manifest      = $manifest;
		$this->feature_flags = $feature_flags ?: new VRodos_Compiler_Runtime_Feature_Flags();
	}

	public function script_ids_for_scene( $scene_json, string $runtime_mode = 'networked' ): array {
		return $this->script_ids_for_capabilities( $this->capabilities_for_scene( $scene_json, $runtime_mode ) );
	}

	/**
	 * Capabilities must be derived from effective settings, after legacy overlay
	 * and project target policy have been resolved.
	 *
	 * @return string[]
	 */
	public function capabilities_for_resolved_scene( $scene_json, array $settings, array $runtime_context = [] ): array {
		$effective_scene = is_object( $scene_json ) ? clone $scene_json : new stdClass();
		$metadata        = is_object( $effective_scene->metadata ?? null ) ? clone $effective_scene->metadata : new stdClass();
		foreach ( VRodos_Runtime_Settings_Contract::settings() as $setting_key => $definition ) {
			$wire_key = VRodos_Runtime_Settings_Contract::wire_key( (string) $setting_key );
			if ( ! is_array( $definition ) || ! array_key_exists( $wire_key, $settings ) ) {
				continue;
			}
			$metadata_key              = VRodos_Runtime_Settings_Contract::metadata_key( (string) $setting_key );
			$metadata->{$metadata_key} = $settings[ $wire_key ];
		}
		$effective_scene->metadata = $metadata;

		$capabilities = $this->capabilities_for_scene(
			$effective_scene,
			(string) ( $settings['runtimeMode'] ?? VRodos_Compiler_Runtime_Feature_Flags::RUNTIME_MODE_SINGLE_PLAYER )
		);
		$results = $runtime_context['immerseResults'] ?? [];
		if ( is_array( $results ) && false !== ( $results['enabled'] ?? true ) &&
			! empty( $results['restUrl'] ) && ! empty( $results['projectId'] ) && ! empty( $results['sceneId'] ) && ! empty( $results['token'] ) ) {
			$capabilities[] = 'assessment';
		}
		return array_values( array_unique( $capabilities ) );
	}

	/** @return string[] */
	public function capabilities_for_scene( $scene_json, string $runtime_mode = 'networked' ): array {
		$metadata     = $this->feature_flags->metadata( $scene_json );
		$capabilities = [];
		if ( 3 === (int) ( $metadata->backgroundStyleOption ?? 0 ) ) {
			$capabilities[] = 'hdri';
		}

		if ( $this->feature_flags->has_assessment_content( $scene_json ) ) {
			$capabilities[] = 'assessment';
		}

		if ( $this->feature_flags->has_spatial_ui_content( $scene_json ) ) {
			$capabilities[] = 'spatial-ui';
		}
		if ( ! empty( $scene_json->spatial_diary ) ) {
			$capabilities[] = 'spatial-diary';
			$capabilities[] = 'collision-bvh';
		}

		if ( $this->feature_flags->is_networked_runtime( $runtime_mode ) ) {
			$capabilities[] = 'networking';
		}

		if ( $this->feature_flags->is_fps_meter_enabled( $metadata ) ) {
			$capabilities[] = 'fps-meter';
		}

		if ( $this->feature_flags->is_static_collision_enabled( $metadata ) || $this->feature_flags->has_mesh_selection_content( $scene_json ) ) {
			$capabilities[] = 'collision-bvh';
		}

		if ( $this->feature_flags->is_post_fx_enabled( $metadata ) ) {
			$capabilities[] = VRodos_Compiler_Runtime_Feature_Flags::POST_FX_ENGINE_PMNDRS === $this->feature_flags->post_fx_engine( $metadata )
				? 'postfx:pmndrs'
				: 'postfx:legacy';
		}

		if ( $this->feature_flags->is_pmndrs_atmosphere_enabled( $metadata ) ) {
			$capabilities[] = 'atmosphere:takram';
		}

		if ( $this->feature_flags->is_pmndrs_clouds_enabled( $metadata ) ) {
			$capabilities[] = 'clouds:takram';
		}

		return array_values( array_unique( $capabilities ) );
	}

	/** @return string[] */
	public function script_ids_for_capabilities( array $capabilities ): array {
		$requested = array_merge( self::BASELINE_CHUNK_IDS, $this->manifest->chunk_ids_for_activation_capabilities( $capabilities ) );

		return $this->manifest->resolve_chunk_ids( $requested );
	}

	public function render_scripts_for_scene( $scene_json, string $runtime_mode = 'networked' ): string {
		return $this->render_scripts_for_chunk_ids( $this->script_ids_for_scene( $scene_json, $runtime_mode ) );
	}

	public function render_scripts_for_chunk_ids( array $chunk_ids ): string {
		$chunks = $this->manifest->chunks_for_ids( $this->manifest->resolve_chunk_ids( $chunk_ids ) );
		$tags   = [];

		foreach ( $chunks as $chunk ) {
			$tags[] = $this->render_chunk( $chunk );
		}

		return implode( "\n    ", array_filter( $tags ) );
	}

	private function render_chunk( array $chunk ): string {
		if ( 'script' === (string) $chunk['type'] ) {
			return '<script src="' . $this->escape_attr( $this->cache_busted_script_src( (string) $chunk['src'], $chunk ) ) . '"></script>';
		}

		if ( 'inline-module' === (string) $chunk['type'] ) {
			return $this->render_inline_module_chunk( $chunk );
		}

		throw new RuntimeException( '[VRodos] Unsupported runtime chunk type: ' . (string) $chunk['type'] );
	}

	private function cache_busted_script_src( string $src, array $chunk ): string {
		$version = $this->manifest->script_version_for_chunk( $chunk );
		if ( '' === $version ) {
			return $src;
		}

		$separator = str_contains( $src, '?' ) ? '&' : '?';
		return $src . $separator . 'ver=' . rawurlencode( $version );
	}

	private function render_inline_module_chunk( array $chunk ): string {
		$ready_global = $this->safe_global_name( (string) ( $chunk['readyGlobal'] ?? '' ) );
		$global       = $this->safe_global_name( (string) ( $chunk['global'] ?? '' ) );
		$export       = (string) ( $chunk['export'] ?? 'default' );
		$module_url   = (string) $chunk['moduleImport'];

		if ( '' === $ready_global || '' === $global || '' === $module_url ) {
			throw new RuntimeException( '[VRodos] Runtime inline module chunk is incomplete: ' . (string) $chunk['id'] );
		}

		$export_expression = 'default' === $export ? 'm.default' : 'm[' . json_encode( $export, JSON_UNESCAPED_SLASHES ) . ']';
		$module_json       = json_encode( $module_url, JSON_UNESCAPED_SLASHES );

		return '<script type="module">
        window.' . $ready_global . ' = import(' . $module_json . ')
            .then((m) => { window.' . $global . ' = ' . $export_expression . '; return window.' . $global . '; })
            .catch((e) => { console.warn("VRodos Error: runtime module failed to load.", e); return null; });
    </script>';
	}

	private function safe_global_name( string $name ): string {
		return preg_match( '/^[A-Za-z_$][A-Za-z0-9_$]*$/', $name ) ? $name : '';
	}

	private function escape_attr( string $value ): string {
		return htmlspecialchars( $value, ENT_QUOTES, 'UTF-8' );
	}
}
