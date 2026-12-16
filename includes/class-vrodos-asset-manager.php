<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class VRodos_Asset_Manager {

	public function __construct() {
		add_action( 'wp_enqueue_scripts', $this->register_scripts(...) );
		add_action( 'admin_enqueue_scripts', $this->register_scripts(...) );
		add_action( 'wp_enqueue_scripts', $this->register_styles(...) );
		add_action( 'admin_enqueue_scripts', $this->register_styles(...) );
		add_action( 'admin_enqueue_scripts', $this->enqueue_dashboard_scripts(...) );
		add_action( 'wp_enqueue_scripts', $this->enqueue_asset_editor_scripts(...), 999 );
		add_action( 'wp_enqueue_scripts', $this->enqueue_scene_editor_scripts(...), 999 );
		add_action( 'wp_enqueue_scripts', $this->enqueue_project_manager_scripts(...), 999 );
		add_action( 'wp_enqueue_scripts', $this->enqueue_assets_list_scripts(...), 999 );
		add_action( 'wp_enqueue_scripts', $this->enqueue_immerse_hub_assets(...), 999 );
		add_action( 'admin_enqueue_scripts', $this->enqueue_asset_admin_scripts(...) );

        // Modern stats-gl module loader
		add_filter( 'script_loader_tag', $this->filter_stats_gl_tag(...), 10, 3 );
	}

	private function is_matching_page_template( string $template ): bool {
		foreach ( VRodos_Path_Manager::page_template_meta_values( $template ) as $meta_value ) {
			if ( is_page_template( $meta_value ) || is_page_template( ltrim( $meta_value, '/' ) ) ) {
				return true;
			}
		}

		return false;
	}

	private function enqueue_script_handles( array $handles ): void {
		foreach ( $handles as $handle ) {
			wp_enqueue_script( $handle );
		}
	}

	public function enqueue_dashboard_scripts( $hook ) {
		if ( 'toplevel_page_vrodos-plugin' !== $hook ) {
			return;
		}

		wp_enqueue_style( 'vrodos_modern_compiled' );
		wp_enqueue_script( 'lucide-icons' );
		// Initialize Lucide icons
		wp_add_inline_script( 'lucide-icons', 'window.addEventListener("DOMContentLoaded", function() { lucide.createIcons(); });' );
	}

	public function enqueue_asset_admin_scripts( $hook ): void {
		if ( ! in_array( $hook, [ 'post.php', 'post-new.php' ], true ) ) {
			return;
		}

		$screen = get_current_screen();
		if ( ! $screen || ! in_array( $screen->post_type, [ 'vrodos_asset3d', 'vrodos_game' ], true ) ) {
			return;
		}

		wp_enqueue_style( 'vrodos_backend' );
		if ( 'vrodos_asset3d' === $screen->post_type ) {
			$this->enqueue_three_vendor_bundle();
			wp_enqueue_script( 'vrodos_loader_decoder_config' );
		}
	}

	private function enqueue_asset_sharing(): void {
		wp_enqueue_script(
			'vrodos_asset_sharing', VRodos_Path_Manager::editor_ajax_js_url( 'share_asset.js' ), [],
			(string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ajax/share_asset.js' ) ), true
		);
		wp_localize_script( 'vrodos_asset_sharing', 'vrodosAssetSharing', [
			'url' => admin_url( 'admin-ajax.php' ),
			'nonce' => wp_create_nonce( 'post_nonce' ),
			'sharedListUrl' => home_url( '/vrodos-assets-list-page/' ),
		] );
	}

	public function enqueue_assets_list_scripts() {
		if ( ! $this->is_matching_page_template( 'vrodos-assets-list-template.php' ) &&
             ! is_page( VRodos_Core_Manager::vrodos_getEditpage( 'assetslist' )[0]->ID ?? -1 ) ) {
			return;
		}

		wp_enqueue_style( 'vrodos_frontend_stylesheet' );
		wp_enqueue_style( 'vrodos_modern_compiled' );
        wp_enqueue_script( 'lucide-icons' );
		// Fetch icons early, before the asset preview requests start.
		wp_script_add_data( 'lucide-icons', 'group', 0 );

		$isAdmin = is_admin() ? 'back' : 'front';
		wp_enqueue_script( 'vrodos_namespace' );
		wp_add_inline_script( 'vrodos_namespace', 'var isAdmin="' . $isAdmin . '";', 'before' );

		wp_enqueue_script( 'ajax-script_deleteasset' );
		$this->enqueue_asset_sharing();
		wp_localize_script(
			'vrodos_namespace',
			'vrodos_api_config',
			[
				'ajax_url'           => admin_url( 'admin-ajax.php' ),
				'isAdmin'            => $isAdmin,
				'assetMutationNonce' => wp_create_nonce( 'post_nonce' ),
            ]
		);

	}

	public function enqueue_project_manager_scripts() {
		if ( ! $this->is_matching_page_template( 'vrodos-project-manager-template.php' ) &&
             ! is_page( VRodos_Core_Manager::vrodos_getEditpage( 'game' )[0]->ID ?? -1 ) ) {
			return;
		}
		wp_enqueue_script( 'ajax-script_delete_game' );
		wp_enqueue_script( 'ajax-script_create_game' );
		wp_enqueue_script( 'ajax-script_rename_game' );
		wp_enqueue_script( 'vrodos_project_manager' );

		wp_enqueue_style( 'vrodos_frontend_stylesheet' );
		wp_enqueue_style( 'vrodos_modern_compiled' );
        wp_enqueue_script( 'lucide-icons' );

		$user                = wp_get_current_user();
		$perma_structure     = (bool) get_option( 'permalink_structure' );
		$parameter_Scenepass = $perma_structure ? '?vrodos_scene=' : '&vrodos_scene=';
		$isAdmin             = is_admin() ? 'back' : 'front';
		wp_enqueue_script( 'vrodos_namespace' );
		wp_localize_script(
			'vrodos_namespace',
			'vrodos_api_config',
			[
                'ajax_url'            => admin_url( 'admin-ajax.php' ),
                'current_user_id'     => $user->ID,
                'parameter_Scenepass' => $parameter_Scenepass,
                'isAdmin'             => $isAdmin
            ]
		);
	}

	public function enqueue_scene_editor_scripts() {
		$edit_scene_page = VRodos_Core_Manager::vrodos_getEditpage( 'scene' );
		if ( ! $edit_scene_page || ! is_page( $edit_scene_page[0]->ID ) ) {
			return;
		}

		// Styles
		wp_enqueue_style( 'vrodos_frontend_stylesheet' );
		wp_enqueue_style( 'vrodos_modern_compiled' );
		wp_enqueue_script( 'lucide-icons' );
		wp_enqueue_style( 'vrodos_lilgui' );
		wp_enqueue_style( 'vrodos_3D_editor' );
		wp_enqueue_style( 'vrodos_3D_editor_browser' );

		$scene_editor_foundation_handles = [
			'vrodos_namespace',
			'vrodos_scene_light_artifacts',
			'vrodos_editor_core_utils',
			'vrodos_editor_diagnostics',
			'vrodos_scripts',
			'vrodos_UndoEngine',
			'stats-gl',
		];
		$this->enqueue_script_handles( $scene_editor_foundation_handles );

		$this->enqueue_three_vendor_bundle();

		$scene_editor_runtime_handles = [
			'vrodos_icons',
			'vrodos_cefr_badges',
			'vrodos_HierarchyViewer',
			'vrodos_load_lilgui',
			'vrodos_scene_settings_schema',
			'vrodos_scene_settings_sync',
			'vrodos_ScenePersistence',
			'vrodos_editor_environment_helpers',
			'vrodos_editor_performance_profile',
			'vrodos_editor_renderer_lifecycle',
			'vrodos_editor_cameras',
			'vrodos_editor_director_helpers',
			'vrodos_editor_scene_environment',
			'vrodos_editor_environment_bootstrap',
			'vrodos_3d_editor_environmentals',
			'vrodos_scene_registry',
			'vrodos_scene_transforms',
			'vrodos_scene_selection',
			'vrodos_scene_object_factory',
			'vrodos_editor_services',
			'vrodos_editor_render_loop',
			'vrodos_keyButtons',
			'ajax-script_surface_texture',
			'vrodos_rayCasters',
			'vrodos_auxControlers',
			'vrodos-measurements',
			'vrodos_BordersFinder',
			'vrodos_teleport',
			'vrodos_loader_object_factories',
			'vrodos_loader_resource_metadata',
			'vrodos_loader_scene_asset_helpers',
			'vrodos_loader_light_assets',
			'vrodos_loader_pawn_assets',
			'vrodos_LightsPawn_Loader',
			'vrodos_loader_director_camera',
			'vrodos_loader_generated_assets',
			'vrodos_loader_glb_assets',
			'vrodos_LoaderMulti',
			'vrodos_loader_scene_lifecycle',
			'vrodos_movePointerLocker',
			'vrodos_scene_disposal',
			'vrodos_addRemoveOne',
			'vrodos_ui_helpers',
			'vrodos_scene_snapshot_ui',
			'vrodos_scene_canvas_drop_ui',
			'vrodos_scene_canvas_events_ui',
			'vrodos_scene_list_ui',
			'vrodos_floating_panels',
			'vrodos_editor_shell_ui',
			'vrodos_editor_toolbar_ui',
			'vrodos_compile_dialog_ui',

			'vrodos_scene_editor_ui_controller',
			'vrodos_fetch_asset_scenes_request',
			'vrodos_compile_dialogue',
		];
		$this->enqueue_script_handles( $scene_editor_runtime_handles );

		// Prepare all data for localization
		$template_data = VRodos_Scene_CPT_Manager::prepare_scene_editor_data();
		$scene_data    = VRodos_Scene_CPT_Manager::get_scene_dat_for_script();
		if ( VRodos_Spatial_Diary::can_edit( (int) $template_data['project_id'], (int) $template_data['current_scene_id'] ) ) {
			$diary_script = 'js/editor/ui/vrodos_diary_editor.js';
			$diary_style = 'css/editor/vrodos_diary_editor.css';
			$grid_script = 'js/editor/ui/vrodos_excavation_grid.js';
			wp_enqueue_script( 'vrodos-excavation-grid', VRodos_Path_Manager::asset_url( $grid_script ), [ 'vrodos_HierarchyViewer', 'vrodos-measurements' ], (string) filemtime( VRodos_Path_Manager::asset_path( $grid_script ) ), true );
			wp_enqueue_script( 'vrodos-diary-editor', VRodos_Path_Manager::asset_url( $diary_script ), [ 'vrodos-excavation-grid' ], (string) filemtime( VRodos_Path_Manager::asset_path( $diary_script ) ), true );
			wp_enqueue_style( 'vrodos-diary-editor', VRodos_Path_Manager::asset_url( $diary_style ), [], (string) filemtime( VRodos_Path_Manager::asset_path( $diary_style ) ) );
		}

		// Scripts & Localization from template
		$this->enqueue_script_handles(
			[
				'ajax-script_compile',
				'ajax-script_deletescene',
				'ajax-script_filebrowse',
				'ajax-script_savescene',
				'ajax-script_hdri',
				'ajax-script_deleteasset',
				'ajax-script_fetchasset',
			]
		);

        wp_localize_script(
            'vrodos_namespace',
            'vrodos_api_config',
            [
                'ajax_url'  => admin_url( 'admin-ajax.php' ),
                'projectId' => $template_data['project_id'],
                'slug'      => $template_data['projectSlug'],
                'sceneId'   => $template_data['current_scene_id'],
				'isAdmin'   => $template_data['isAdmin'],
				'compileNonce' => wp_create_nonce( 'vrodos_compile_scene' ),
				'exportNonce'  => wp_create_nonce( 'vrodos_export_scene_zip' ),
				'assetMutationNonce' => wp_create_nonce( 'post_nonce' ),
			]
		);

		$hdri_script = 'js/runtime/master/lib/vrodos-runtime-hdri.bundle.js';
		$localized_data = [
			'scene_data'          => $scene_data,
			'pluginPath'          => $template_data['pluginpath'],
			'paths'               => VRodos_Path_Manager::frontend_paths(),
			'uploadDir'           => $template_data['upload_url'],
			'projectId'           => $template_data['project_id'],
			'projectSlug'         => $template_data['projectSlug'],
			'isAdmin'             => $template_data['isAdmin'],
			'isUserAdmin'         => $template_data['is_user_admin'],
			'urlforAssetEdit'     => $template_data['urlforAssetEdit'],
			'scene_id'            => $template_data['current_scene_id'],
			'game_type'           => strtolower( (string) $template_data['project_type'] ),
			'is_immerse_project' => ! empty( $template_data['is_immerse_project'] ),
			'user_email'          => $template_data['user_email'],
			'current_user_id'     => $template_data['current_user_id'],
			'siteurl'             => site_url(),
			// Phase 2 localization
			'hdri'                => VRodos_Scene_HDRI::status( (int) $template_data['current_scene_id'] ),
			'hdriScript'          => add_query_arg( 'ver', filemtime( VRodos_Path_Manager::asset_path( $hdri_script ) ), VRodos_Path_Manager::asset_url( $hdri_script ) ),
			'scene_mutation_nonce' => wp_create_nonce( 'vrodos_scene_mutation' ),
			'asset_mutation_nonce' => wp_create_nonce( 'post_nonce' ),
			'compile_nonce'       => wp_create_nonce( 'vrodos_compile_scene' ),
			'export_nonce'        => wp_create_nonce( 'vrodos_export_scene_zip' ),
			'isPaused'            => false,
			'isAnyLight'          => true,
			'mapActions'          => new stdClass(),
			'showPawnPositions'   => "false",
			'sceneType'           => get_post_meta( $template_data['current_scene_id'], 'vrodos_scene_environment', true ) ?: ''
		];

		wp_localize_script( 'vrodos_scripts', 'vrodos_data', $localized_data );

		// Editor Initialization module (Phase 2)
		wp_enqueue_script( 'vrodos_EditorInitializer' );

	}

	public function enqueue_asset_editor_scripts() {

		$asset_editor_page = VRodos_Core_Manager::vrodos_getEditpage( 'asset' );
		if ( ! $asset_editor_page || ! is_page( $asset_editor_page[0]->ID ) ) {
			return;
		}

		// Styles
		wp_enqueue_style( 'vrodos_frontend_stylesheet' );
		wp_enqueue_style( 'vrodos_modern_compiled' );
		wp_enqueue_style( 'vrodos_asseteditor_stylesheet' );
		wp_enqueue_script( 'lucide-icons' );
		$isAdmin = is_admin() ? 'back' : 'front';

		// Three js : for simple rendering
		wp_enqueue_script( 'vrodos_namespace' );
		wp_localize_script(
			'vrodos_namespace',
			'vrodos_api_config',
			[
				'ajax_url' => admin_url( 'admin-ajax.php' ),
				'isAdmin'  => $isAdmin,
				'editor_load_nonce' => wp_create_nonce( 'vrodos_scene_mutation' ),
			]
		);
		wp_enqueue_script( 'vrodos_scripts' );

		// 1. Three js library
		$this->enqueue_three_vendor_bundle();

		// Load single asset: Load existing asset
		wp_enqueue_script( 'vrodos_AssetViewer_3D_kernel' );
		wp_enqueue_script( 'stats-gl' );

		// Load scripts for asset editor
		wp_enqueue_script( 'vrodos_asset_editor_scripts' );
		$this->enqueue_asset_sharing();
	}

	public function register_scripts() {
		$runtime_config           = VRodos_Render_Runtime_Manager::get_config();
		$three_vendor_dir         = (string) $runtime_config['three_vendor_dir'];
		$three_vendor_bundle      = (string) $runtime_config['three_vendor_bundle'];
		$browser_library_versions = (array) $runtime_config['browser_library_versions'];
		$create_project_version   = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ajax/create_project.js' ) );
		$project_manager_version  = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/vrodos_project_manager.js' ) );
		$compile_postfx_version    = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/compile/vrodos_compile_ui_postfx.js' ) );
		$compile_dialogue_version  = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/compile/vrodos_compile_dialogue.js' ) );
		$compile_profiles_version  = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/compile/vrodos_compile_ui_profiles.js' ) );
		$compile_dialog_ui_version = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_compile_dialog_ui.js' ) );
		$compile_request_version   = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ajax/vrodos_request_compile.js' ) );
		$scene_persistence_version = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_persistence.js' ) );
		$save_scene_version        = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ajax/vrodos_save_scene_ajax.js' ) );
		$ui_helpers_version        = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_ui_helpers.js' ) );
		$asset_browser_version     = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_asset_browser_toolbar.js' ) );
		$scene_lifecycle_version   = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_scene_lifecycle.js' ) );
		$scene_object_version     = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_object_actions.js' ) );
		$editor_toolbar_version   = (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_editor_toolbar_ui.js' ) );

		$scripts = [
      // Foundation
      ['vrodos_namespace', VRodos_Path_Manager::editor_js_url( 'vrodos_namespace.js' ), [], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/vrodos_namespace.js' ) )],
      ['vrodos_surface_material', VRodos_Path_Manager::runtime_master_url( 'vrodos_surface_material.js' ), ['vrodos_three_vendor_bundle']],
      ['vrodos_scene_light_artifacts', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_light_artifacts.js' ), ['vrodos_namespace', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_light_artifacts.js' ) )],
      ['vrodos_editor_core_utils', VRodos_Path_Manager::editor_js_url( 'core/vrodos_editor_core_utils.js' ), ['vrodos_namespace']],
      ['vrodos_editor_diagnostics', VRodos_Path_Manager::editor_js_url( 'core/vrodos_editor_diagnostics.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils']],
      ['vrodos_runtime_settings_contract', VRodos_Path_Manager::runtime_master_url( 'lib/vrodos-runtime-settings-contract.generated.js' ), ['vrodos_namespace'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/runtime/master/lib/vrodos-runtime-settings-contract.generated.js' ) )],
      // General Scripts
      ['vrodos_asset_editor_scripts', VRodos_Path_Manager::editor_js_url( 'vrodos_asset_editor_scripts.js' ), ['vrodos_namespace'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/vrodos_asset_editor_scripts.js' ) )],
      ['vrodos_scripts', VRodos_Path_Manager::editor_js_url( 'core/vrodos_editor_legacy_helpers.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/core/vrodos_editor_legacy_helpers.js' ) )],
      ['vrodos_UndoEngine', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_undo_engine.js' ), ['vrodos_namespace', 'vrodos_ScenePersistence', 'vrodos_scene_light_artifacts', 'vrodos_scene_disposal'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_undo_engine.js' ) )],
      ['vrodos_scene_settings_schema', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_settings_schema.js' ), ['vrodos_namespace', 'vrodos_runtime_settings_contract']],
      ['vrodos_scene_settings_sync', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_settings_sync.js' ), ['vrodos_namespace', 'vrodos_scene_settings_schema'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_settings_sync.js' ) )],
      ['vrodos_ScenePersistence', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_persistence.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_scene_settings_schema'], $scene_persistence_version],
      ['stats-gl', VRodos_Path_Manager::vendor_url( 'stats-gl/main.js' ), [], $browser_library_versions['stats-gl']],
      // AJAX Scripts
      ['ajax-script_compile', VRodos_Path_Manager::editor_ajax_js_url( 'vrodos_request_compile.js' ), ['vrodos_namespace', 'vrodos_ui_helpers'], $compile_request_version],
      ['ajax-script_deletescene', VRodos_Path_Manager::editor_ajax_js_url( 'delete_scene.js' ), ['vrodos_namespace']],
      ['ajax-script_filebrowse', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_asset_browser_toolbar.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_ui_helpers', 'vrodos_cefr_badges'], $asset_browser_version],
      ['ajax-script_savescene', VRodos_Path_Manager::editor_ajax_js_url( 'vrodos_save_scene_ajax.js' ), ['vrodos_namespace', 'vrodos_ScenePersistence'], $save_scene_version],
      ['ajax-script_hdri', VRodos_Path_Manager::editor_ajax_js_url( 'hdri.js' ), ['vrodos_namespace', 'ajax-script_savescene'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ajax/hdri.js' ) )],
      ['ajax-script_surface_texture', VRodos_Path_Manager::editor_ajax_js_url( 'vrodos_surface_texture.js' ), ['vrodos_namespace', 'ajax-script_savescene'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ajax/vrodos_surface_texture.js' ) )],
      ['ajax-script_fetchasset', VRodos_Path_Manager::editor_ajax_js_url( 'fetch_asset.js' ), ['vrodos_namespace']],
      ['ajax-script_delete_game', VRodos_Path_Manager::editor_ajax_js_url( 'delete_game_scene_asset.js' ), ['vrodos_namespace']],
      ['ajax-script_deleteasset', VRodos_Path_Manager::editor_ajax_js_url( 'delete_asset.js' ), ['vrodos_namespace']],
      ['ajax-script_create_game', VRodos_Path_Manager::editor_ajax_js_url( 'create_project.js' ), ['vrodos_namespace'], $create_project_version],
      ['ajax-script_rename_game', VRodos_Path_Manager::editor_ajax_js_url( 'rename_project.js' ), ['vrodos_namespace']],
      // 3D Editor & Viewer Scripts
      ['vrodos_glb_lighting', VRodos_Path_Manager::runtime_master_url( 'vrodos_glb_lighting.js' ), [], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/runtime/master/vrodos_glb_lighting.js' ) )],
      ['vrodos_AssetViewer_3D_kernel', VRodos_Path_Manager::editor_js_url( 'vrodos_AssetViewer_3D_kernel.js' ), ['vrodos_namespace', 'vrodos_loader_decoder_config', 'vrodos_glb_lighting'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/vrodos_AssetViewer_3D_kernel.js' ) )],

      ['vrodos_scene_editor_ui_controller', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_scene_editor_ui_controller.js' ), ['vrodos_namespace', 'vrodos_compile_dialog_ui', 'vrodos_editor_shell_ui', 'vrodos_scene_list_ui', 'vrodos_scene_snapshot_ui', 'vrodos_floating_panels', 'vrodos_editor_toolbar_ui', 'vrodos_scene_canvas_events_ui']],
      ['vrodos_editor_environment_helpers', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_environment_helpers.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/render/vrodos_editor_environment_helpers.js' ) )],
      ['vrodos_editor_performance_profile', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_performance_profile.js' ), ['vrodos_namespace', 'vrodos_editor_environment_helpers']],
      ['vrodos_editor_renderer_lifecycle', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_renderer_lifecycle.js' ), ['vrodos_namespace', 'vrodos_editor_environment_helpers', 'vrodos_editor_performance_profile']],
      ['vrodos_editor_cameras', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_cameras.js' ), ['vrodos_namespace', 'vrodos_editor_environment_helpers', 'vrodos_editor_renderer_lifecycle', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/render/vrodos_editor_cameras.js' ) )],
      ['vrodos_editor_director_helpers', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_director_helpers.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_editor_environment_helpers', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/render/vrodos_editor_director_helpers.js' ) )],
      ['vrodos_editor_scene_environment', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_scene_environment.js' ), ['vrodos_namespace', 'vrodos_editor_environment_helpers', 'vrodos_editor_director_helpers', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/render/vrodos_editor_scene_environment.js' ) )],
      ['vrodos_editor_environment_bootstrap', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_environment_bootstrap.js' ), ['vrodos_namespace', 'vrodos_editor_environment_helpers', 'vrodos_editor_performance_profile', 'vrodos_editor_renderer_lifecycle', 'vrodos_editor_cameras', 'vrodos_editor_director_helpers', 'vrodos_editor_scene_environment', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/render/vrodos_editor_environment_bootstrap.js' ) )],
      ['vrodos_3d_editor_environmentals', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_environmentals.js' ), ['vrodos_namespace', 'vrodos_editor_environment_bootstrap']],
      ['vrodos_scene_registry', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_registry.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_registry.js' ) )],
      ['vrodos_scene_transforms', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_transforms.js' ), ['vrodos_namespace', 'vrodos_scene_light_artifacts', 'vrodos_scene_registry', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_transforms.js' ) )],
      ['vrodos_scene_selection', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_selection.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_scene_light_artifacts', 'vrodos_scene_registry', 'vrodos_scene_transforms', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_selection.js' ) )],
      ['vrodos_scene_object_factory', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_object_factory.js' ), ['vrodos_namespace', 'vrodos_scene_registry', 'vrodos_scene_selection']],
      ['vrodos_editor_services', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_editor_services_compat.js' ), ['vrodos_namespace', 'vrodos_scene_registry', 'vrodos_scene_transforms', 'vrodos_scene_selection', 'vrodos_scene_object_factory', 'vrodos_three_vendor_bundle']],
      ['vrodos_editor_render_loop', VRodos_Path_Manager::editor_js_url( 'render/vrodos_editor_render_loop.js' ), ['vrodos_namespace', 'vrodos_editor_services', 'vrodos_keyButtons'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/render/vrodos_editor_render_loop.js' ) )],
      ['vrodos_keyButtons', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_keyboard_controls.js' ), ['vrodos_namespace', 'vrodos_editor_environment_helpers', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_keyboard_controls.js' ) )],
      ['vrodos_rayCasters', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_raycasting.js' ), ['vrodos_namespace', 'vrodos_scene_light_artifacts', 'vrodos_editor_services', 'vrodos_auxControlers'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_raycasting.js' ) )],
      ['vrodos_property_panel', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_property_panel.js' ), ['vrodos_namespace'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_property_panel.js' ) )],
      ['vrodos-measurements', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_measurements.js' ), ['vrodos_namespace'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_measurements.js' ) )],
      ['vrodos_property_categories', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_property_categories.js' ), ['vrodos_namespace'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_property_categories.js' ) )],
      ['vrodos_auxControlers', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_property_controls.js' ), ['vrodos_namespace', 'vrodos_UndoEngine', 'vrodos_property_panel', 'vrodos_property_categories', 'vrodos_editor_core_utils', 'vrodos_ui_helpers', 'vrodos_scene_light_artifacts', 'vrodos_editor_services', 'vrodos_loader_generated_assets', 'ajax-script_surface_texture'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_property_controls.js' ) )],
      ['vrodos_BordersFinder', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_bounds.js' ), ['vrodos_namespace', 'vrodos_scene_registry', 'vrodos_three_vendor_bundle']],
      ['vrodos_teleport', VRodos_Path_Manager::asset_url( 'js/runtime/master/vrodos_teleport.js' ), ['vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/runtime/master/vrodos_teleport.js' ) )],
      ['vrodos_loader_object_factories', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_object_factories.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_three_vendor_bundle', 'vrodos_teleport'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_object_factories.js' ) )],
      ['vrodos_editor_raycast_bvh', VRodos_Path_Manager::vendor_url( 'three-mesh-bvh/editor-bvh.js' ), ['vrodos_three_vendor_bundle'], filemtime( VRodos_Path_Manager::asset_path( 'vendor/three-mesh-bvh/editor-bvh.js' ) ) . '-' . filemtime( VRodos_Path_Manager::asset_path( 'vendor/three-mesh-bvh/generateMeshBVH.worker.js' ) )],
      ['vrodos_loader_glb_asset_cache', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_glb_asset_cache.js' ), ['vrodos_namespace', 'vrodos_editor_diagnostics', 'vrodos_three_vendor_bundle', 'vrodos_glb_lighting', 'vrodos_editor_raycast_bvh'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_glb_asset_cache.js' ) )],
      ['vrodos_loader_decoder_config', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_decoder_config.js' ), ['vrodos_namespace', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_decoder_config.js' ) )],
      ['vrodos_model_origin', VRodos_Path_Manager::runtime_master_url( 'vrodos_model_origin.js' ), ['vrodos_three_vendor_bundle']],
      ['vrodos_loader_scene_asset_helpers', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_scene_asset_helpers.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_loader_object_factories', 'vrodos_editor_services']],
      ['vrodos_loader_light_assets', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_light_assets.js' ), ['vrodos_namespace', 'vrodos_loader_scene_asset_helpers', 'vrodos_scene_light_artifacts', 'vrodos_editor_services', 'vrodos_three_vendor_bundle']],
      ['vrodos_loader_pawn_assets', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_pawn_assets.js' ), ['vrodos_namespace', 'vrodos_loader_scene_asset_helpers', 'vrodos_loader_decoder_config']],
      ['vrodos_loader_resource_metadata', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_resource_metadata.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_scene_settings_sync', 'vrodos_editor_services']],
      ['vrodos_loader_director_camera', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_director_camera.js' ), ['vrodos_namespace', 'vrodos_loader_object_factories', 'vrodos_editor_services', 'vrodos_three_vendor_bundle'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_director_camera.js' ) )],
      ['vrodos_loader_generated_assets', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_generated_assets.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_loader_object_factories', 'vrodos_editor_services', 'vrodos_three_vendor_bundle', 'vrodos_surface_material', 'vrodos_loader_decoder_config', 'vrodos_loader_glb_asset_cache']],
      ['vrodos_loader_glb_assets', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_glb_assets.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_loader_object_factories', 'vrodos_editor_services', 'vrodos_loader_decoder_config', 'vrodos_loader_glb_asset_cache', 'vrodos_model_origin'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_glb_assets.js' ) )],
      ['vrodos_LoaderMulti', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_multi.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_loader_object_factories', 'vrodos_loader_resource_metadata', 'vrodos_loader_director_camera', 'vrodos_loader_generated_assets', 'vrodos_loader_glb_assets', 'vrodos_loader_decoder_config', 'vrodos_scene_settings_sync', 'vrodos_editor_services'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/loaders/vrodos_loader_multi.js' ) )],
      ['vrodos_LightsPawn_Loader', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_lights_pawn.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_loader_resource_metadata', 'vrodos_loader_light_assets', 'vrodos_loader_pawn_assets', 'vrodos_editor_services', 'vrodos_three_vendor_bundle']],
      ['vrodos_loader_scene_lifecycle', VRodos_Path_Manager::editor_js_url( 'loaders/vrodos_loader_scene_lifecycle.js' ), ['vrodos_namespace', 'vrodos_editor_diagnostics', 'vrodos_editor_services', 'vrodos_editor_render_loop', 'vrodos_ScenePersistence', 'vrodos_BordersFinder', 'vrodos_HierarchyViewer', 'vrodos_auxControlers', 'vrodos_scene_disposal', 'vrodos_LoaderMulti', 'vrodos_LightsPawn_Loader'], $scene_lifecycle_version],
      ['vrodos_movePointerLocker', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_pointer_lock_controls.js' ), ['vrodos_namespace', 'vrodos_editor_services', 'vrodos_3d_editor_environmentals', 'vrodos_BordersFinder', 'vrodos_keyButtons'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_pointer_lock_controls.js' ) )],
      ['vrodos_scene_disposal', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_disposal.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_loader_glb_asset_cache'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/scene/vrodos_scene_disposal.js' ) )],
      ['vrodos_addRemoveOne', VRodos_Path_Manager::editor_js_url( 'scene/vrodos_scene_object_actions.js' ), ['vrodos_namespace', 'vrodos_scene_light_artifacts', 'vrodos_editor_core_utils', 'vrodos_ScenePersistence', 'vrodos_editor_services', 'vrodos_scene_disposal', 'vrodos_loader_object_factories', 'vrodos_loader_generated_assets', 'vrodos_loader_light_assets', 'vrodos_loader_pawn_assets', 'vrodos_loader_scene_lifecycle', 'vrodos_HierarchyViewer'], $scene_object_version],
      ['vrodos_ui_helpers', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_ui_helpers.js' ), ['vrodos_namespace', 'wp-date'], $ui_helpers_version],
      ['vrodos_scene_snapshot_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_scene_snapshot_ui.js' ), ['vrodos_namespace', 'vrodos_ui_helpers', 'vrodos_ScenePersistence', 'vrodos_three_vendor_bundle']],
      ['vrodos_scene_canvas_drop_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_scene_canvas_drop_ui.js' ), ['vrodos_namespace', 'vrodos_editor_shell_ui', 'vrodos_editor_core_utils', 'vrodos_editor_services', 'vrodos_rayCasters', 'vrodos_addRemoveOne'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_scene_canvas_drop_ui.js' ) )],
      ['vrodos_scene_canvas_events_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_scene_canvas_events_ui.js' ), ['vrodos_namespace', 'vrodos_scene_canvas_drop_ui', 'vrodos_rayCasters', 'ajax-script_savescene'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_scene_canvas_events_ui.js' ) )],
      ['vrodos_scene_list_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_scene_list_ui.js' ), ['vrodos_namespace', 'vrodos_ui_helpers', 'ajax-script_deletescene'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_scene_list_ui.js' ) )],
      ['vrodos_floating_panels', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_floating_panels.js' ), ['vrodos_namespace', 'vrodos_ui_helpers']],
      ['vrodos_editor_shell_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_editor_shell_ui.js' ), ['vrodos_namespace', 'vrodos_ui_helpers', 'vrodos_editor_services', 'vrodos_auxControlers', 'vrodos_scripts', 'ajax-script_hdri'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_editor_shell_ui.js' ) )],
      ['vrodos_editor_toolbar_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_editor_toolbar_ui.js' ), ['vrodos_namespace', 'vrodos_ui_helpers', 'vrodos_editor_services', 'vrodos_3d_editor_environmentals', 'vrodos_BordersFinder', 'vrodos_movePointerLocker', 'vrodos_scripts', 'ajax-script_savescene', 'vrodos_addRemoveOne'], $editor_toolbar_version],
      ['vrodos_compile_dialog_ui', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_compile_dialog_ui.js' ), ['vrodos_namespace', 'vrodos_editor_toolbar_ui', 'vrodos_ui_helpers', 'vrodos_compile_dialogue', 'vrodos_CompileUI_Profiles', 'ajax-script_compile', 'ajax-script_savescene'], $compile_dialog_ui_version],
      ['vrodos_icons', VRodos_Path_Manager::editor_js_url( 'vrodos_icons.js' ), ['vrodos_namespace'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/vrodos_icons.js' ) )],
      ['vrodos_cefr_badges', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_cefr_badges.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils']],
      ['vrodos_HierarchyViewer', VRodos_Path_Manager::editor_js_url( 'ui/vrodos_hierarchy_viewer.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_ui_helpers', 'vrodos_ScenePersistence', 'vrodos_cefr_badges', 'vrodos_icons'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/ui/vrodos_hierarchy_viewer.js' ) )],
      ['vrodos_CompileUI_Shared', VRodos_Path_Manager::editor_js_url( 'ui/compile/vrodos_compile_ui_shared.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_runtime_settings_contract']],
      ['vrodos_CompileUI_General', VRodos_Path_Manager::editor_js_url( 'ui/compile/vrodos_compile_ui_general.js' ), ['vrodos_namespace', 'vrodos_CompileUI_Shared']],
      ['vrodos_CompileUI_PostFX', VRodos_Path_Manager::editor_js_url( 'ui/compile/vrodos_compile_ui_postfx.js' ), ['vrodos_namespace', 'vrodos_CompileUI_Shared'], $compile_postfx_version],
      ['vrodos_CompileUI_Atmosphere', VRodos_Path_Manager::editor_js_url( 'ui/compile/vrodos_compile_ui_atmosphere.js' ), ['vrodos_namespace', 'vrodos_CompileUI_Shared']],
      ['vrodos_compile_dialogue', VRodos_Path_Manager::editor_js_url( 'ui/compile/vrodos_compile_dialogue.js' ), ['vrodos_namespace', 'vrodos_CompileUI_Shared', 'vrodos_CompileUI_General', 'vrodos_CompileUI_PostFX', 'vrodos_CompileUI_Atmosphere', 'ajax-script_hdri'], $compile_dialogue_version],
      ['vrodos_CompileUI_Profiles', VRodos_Path_Manager::editor_js_url( 'ui/compile/vrodos_compile_ui_profiles.js' ), ['vrodos_namespace', 'vrodos_compile_dialogue', 'vrodos_runtime_settings_contract'], $compile_profiles_version],
      ['vrodos_project_manager', VRodos_Path_Manager::editor_js_url( 'vrodos_project_manager.js' ), ['vrodos_namespace', 'ajax-script_create_game', 'ajax-script_rename_game'], $project_manager_version],
      ['vrodos_EditorInitializer', VRodos_Path_Manager::editor_js_url( 'core/vrodos_editor_initializer.js' ), ['vrodos_namespace', 'vrodos_editor_core_utils', 'vrodos_ui_helpers', 'vrodos_ScenePersistence', 'vrodos_editor_diagnostics', 'vrodos_editor_services', 'vrodos_editor_render_loop', 'vrodos_scripts', 'vrodos_scene_settings_sync', 'ajax-script_savescene', 'vrodos_loader_scene_lifecycle', 'vrodos_3d_editor_environmentals', 'vrodos_addRemoveOne', 'vrodos_scene_editor_ui_controller'], (string) filemtime( VRodos_Path_Manager::asset_path( 'js/editor/core/vrodos_editor_initializer.js' ) )],
      // Active Three vendor bundle paired with the pinned A-Frame runtime.
      ['vrodos_three_vendor_bundle', VRodos_Path_Manager::vendor_url( $three_vendor_dir . '/' . $three_vendor_bundle ), [], (string) filemtime( VRodos_Path_Manager::vendor_path( $three_vendor_dir . '/' . $three_vendor_bundle ) )],
      // Other Libraries
      ['vrodos_load_lilgui', VRodos_Path_Manager::vendor_url( 'lil-gui/lil-gui.umd.js' ), [], $browser_library_versions['lil-gui']],
      ['lucide-icons', VRodos_Path_Manager::vendor_url( 'lucide/lucide.min.js' ), [], $browser_library_versions['lucide']],
  ];

		foreach ( $scripts as $script ) {
			$dependencies = $script[2] ?? [];
			$version      = $script[3] ?? null;
			wp_register_script(
				$script[0],
				$script[1],
				$dependencies,
				$version,
				[
					'in_footer' => true,
					'strategy'  => 'defer',
				]
			);
		}
	}

	public function register_styles() {
		$runtime_config           = VRodos_Render_Runtime_Manager::get_config();
		$browser_library_versions = (array) $runtime_config['browser_library_versions'];
		$asset_browser_css_path    = VRodos_Path_Manager::asset_path( 'css/editor/vrodos_3D_editor_browser.css' );
		$asset_browser_css_version = (string) filemtime( $asset_browser_css_path );
		wp_register_style( 'vrodos_backend', VRodos_Path_Manager::css_url( 'admin/vrodos_backend.css' ) );
		wp_register_style( 'vrodos_3D_editor', VRodos_Path_Manager::css_url( 'editor/vrodos_3D_editor.css' ), [], (string) filemtime( VRodos_Path_Manager::asset_path( 'css/editor/vrodos_3D_editor.css' ) ) );
		wp_register_style( 'vrodos_lilgui', VRodos_Path_Manager::vendor_url( 'lil-gui/lil-gui.css' ), [], $browser_library_versions['lil-gui'] );
		wp_register_style( 'vrodos_dashboard_table', VRodos_Path_Manager::css_url( 'admin/vrodos_dashboard_table_style.css' ) );
		wp_register_style( 'vrodos_3D_editor_browser', VRodos_Path_Manager::css_url( 'editor/vrodos_3D_editor_browser.css' ), [], $asset_browser_css_version );
		wp_register_style( 'vrodos_frontend_stylesheet', VRodos_Path_Manager::css_url( 'frontend/vrodos_frontend.css' ) );
		$hub_css_path = VRodos_Path_Manager::asset_path( 'css/frontend/vrodos_immerse_hub.css' );
		wp_register_style( 'vrodos_immerse_hub', VRodos_Path_Manager::css_url( 'frontend/vrodos_immerse_hub.css' ), [], file_exists( $hub_css_path ) ? (string) filemtime( $hub_css_path ) : null );
		wp_register_style( 'vrodos_asseteditor_stylesheet', VRodos_Path_Manager::css_url( 'editor/vrodos_asseteditor.css' ) );
		$modern_css_path    = VRodos_Path_Manager::asset_path( 'css/vrodos_modern_compiled.css' );
		$modern_css_version = (string) filemtime( $modern_css_path );
		wp_register_style( 'vrodos_modern_compiled', VRodos_Path_Manager::css_url( 'vrodos_modern_compiled.css' ), [], $modern_css_version );
		wp_register_style( 'vrodos_runtime', VRodos_Path_Manager::css_url( 'runtime/vrodos_runtime.css' ) );
	}

	public function enqueue_immerse_hub_assets(): void {
		if ( ! $this->is_matching_page_template( 'vrodos-immerse-hub-template.php' ) || ! VRodos_Immerse_Hub::enabled() ) {
			return;
		}
		wp_enqueue_style( 'vrodos_immerse_hub' );
		wp_enqueue_script( 'lucide-icons' );
		wp_add_inline_script( 'lucide-icons', 'if (window.lucide) { window.lucide.createIcons(); }', 'after' );
	}

	private function enqueue_three_vendor_bundle(): void {
		wp_enqueue_script( 'vrodos_three_vendor_bundle' );

		$runtime_config = VRodos_Render_Runtime_Manager::get_config();
		$three_vendor_dir = (string) ( $runtime_config['three_vendor_dir'] ?? VRodos_Render_Runtime_Manager::get_three_vendor_dir() );
		$three_vendor_base = VRodos_Path_Manager::vendor_url( $three_vendor_dir . '/' );
		$three_draco_decoder_url = (string) $runtime_config['three_draco_decoder_url'];
		$three_basis_transcoder_url = (string) $runtime_config['three_basis_transcoder_url'];
		$three_meshopt_decoder_url = (string) $runtime_config['three_meshopt_decoder_url'];
		$takram_cloud_assets = [
			'baseUrl' => $runtime_config['takram_clouds_assets_base_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-clouds/' ),
			'localWeatherUrl' => $runtime_config['takram_clouds_local_weather_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-clouds/local_weather.png' ),
			'shapeUrl' => $runtime_config['takram_clouds_shape_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-clouds/shape.bin' ),
			'shapeDetailUrl' => $runtime_config['takram_clouds_shape_detail_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-clouds/shape_detail.bin' ),
			'turbulenceUrl' => $runtime_config['takram_clouds_turbulence_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-clouds/turbulence.png' ),
			'stbnUrl' => $runtime_config['takram_clouds_stbn_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-clouds/stbn.bin' ),
		];
		$inline_script = 'window.vrodos_three_vendor_dir = ' . wp_json_encode( $three_vendor_dir ) . ';'
			. 'window.vrodos_three_vendor_base = ' . wp_json_encode( $three_vendor_base ) . ';'
			. 'window.vrodos_three_decoder_path = ' . wp_json_encode( $three_vendor_base . 'draco/' ) . ';'
			. 'window.vrodos_three_draco_decoder_path = ' . wp_json_encode( $three_draco_decoder_url ) . ';'
			. 'window.vrodos_three_basis_transcoder_path = ' . wp_json_encode( $three_basis_transcoder_url ) . ';'
			. 'window.vrodos_three_meshopt_decoder_path = ' . wp_json_encode( $three_meshopt_decoder_url ) . ';'
			. 'window.vrodos_takram_stars_data_url = ' . wp_json_encode( $runtime_config['takram_stars_data_url'] ?? VRodos_Path_Manager::vendor_url( 'takram-atmosphere/stars.bin' ) ) . ';'
			. 'window.vrodos_takram_moon_color_url = ' . wp_json_encode( $runtime_config['takram_moon_color_url'] ?? VRodos_Path_Manager::vendor_url( 'nasa-moon/lroc_color_poles_1k.jpg' ) ) . ';'
			. 'window.vrodos_takram_cloud_assets = ' . wp_json_encode( $takram_cloud_assets ) . ';'
			. 'window.vrodos_render_runtime = ' . wp_json_encode( $runtime_config ) . ';';
		wp_add_inline_script( 'vrodos_three_vendor_bundle', $inline_script, 'before' );
	}

	/**
	 * Filters the script tag for stats-gl to load it as a module and assign to window.Stats.
	 */
	public function filter_stats_gl_tag( $tag, $handle, $src ) {
		if ( 'stats-gl' !== $handle ) {
			return $tag;
		}

		// Use a module loader to safely import and assign to window.Stats with fallback
		return sprintf(
			'<script type="module">
                import("%1$s")
                    .then(m => { window.Stats = m.default; })
                    .catch(e => { console.warn("VRodos Error: local stats-gl failed to load. Scene will continue without performance overlay.", e); });
            </script>',
			esc_url( $src )
		);
	}
}
