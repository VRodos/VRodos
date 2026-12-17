<?php

/**
 * Plugin Name: VRodos
 * Plugin URI: https://vrodos.iti.gr
 * Description: Make your WordPress website a VR site
 * Author: Anastasios Papazoglou Chalikias, Elias Kouslis, Dimitrios Ververidis
 * Author URI: https://vrodos.iti.gr
 * Version: 3.0
 * Requires at least: 6.8
 * Requires PHP: 8.3
 */

// Exit if accessed directly
if (!defined('ABSPATH')) {
    exit;
}

if ( ! defined( 'VRODOS_PLUGIN_FILE' ) ) {
    define( 'VRODOS_PLUGIN_FILE', __FILE__ );
}

// @ini_set( 'memory_limit', '512M');
@ini_set( 'max_execution_time', '2400' );

// Project Scopes:
// 2: 3D Exposition (VRExpo)
// 3: Virtual Production (MediaVerse)
$project_scope = 2;

require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-path-manager.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-storage-manager.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-deployment-health.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-shared-repository-manager.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-immerse-access-manager.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-immerse-hub.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-render-runtime-manager.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-text-asset-helper.php');
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-asset-origin.php');
add_action( 'admin_notices', [ VRodos_Render_Runtime_Manager::class, 'render_admin_notice' ] );
require_once plugin_dir_path( __FILE__ ) . 'includes/class-vrodos-admin-date-formatter.php';
new VRodos_Admin_Date_Formatter();
new VRodos_Immerse_Access_Manager();

// Asset Manager Class
require_once __DIR__ . '/includes/class-vrodos-project-type.php';
require_once __DIR__ . '/includes/class-vrodos-spatial-diary.php';
VRodos_Spatial_Diary::register_hooks();
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-asset-manager.php');
new VRodos_Asset_Manager();

// Post Type Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-post-type-manager.php');
new VRodos_Post_Type_Manager();

// Game CPT Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-game-cpt-manager.php');
new VRodos_Game_CPT_Manager();

// Scene CPT Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-scene-cpt-manager.php');
new VRodos_Scene_CPT_Manager();

// Roles Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-roles-manager.php');
new VRodos_Roles_Manager();

// Menu Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-menu-manager.php');
new VRodos_Menu_Manager();

// Asset CPT Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-asset-cpt-manager.php');
new VRodos_Asset_CPT_Manager();

// Install Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-install-manager.php');
new VRodos_Install_Manager();

// Pages Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-pages-manager.php');
new VRodos_Pages_Manager();

// Core Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-core-manager.php');
new VRodos_Core_Manager();

// Asset Optimization Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-asset-optimization-manager.php');
new VRodos_Asset_Optimization_Manager();

// Default Scene Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-default-scene-manager.php');

// Upload Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-upload-manager.php');
VRodos_Upload_Manager::register_hooks();
require_once plugin_dir_path( __FILE__ ) . 'includes/class-vrodos-video-backfill.php';
VRodos_Video_Backfill::register_hooks();
VRodos_Storage_Manager::register_hooks();

// Asset Import Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/asset-import/class-vrodos-asset-import-glb-normalizer.php');
require_once(plugin_dir_path(__FILE__) . 'includes/asset-import/class-vrodos-image-door.php');
VRodos_Image_Door::register_hooks();
require_once(plugin_dir_path(__FILE__) . 'includes/asset-import/class-vrodos-asset-import-blender-converter.php');
require_once(plugin_dir_path(__FILE__) . 'includes/asset-import/class-vrodos-asset-import-zip-package.php');
require_once(plugin_dir_path(__FILE__) . 'includes/asset-import/class-vrodos-surface-material-package.php');
require_once(plugin_dir_path(__FILE__) . 'includes/asset-import/class-vrodos-asset-import-manager.php');
new VRodos_Asset_Import_Manager();

// Portable deployment and background-processing diagnostics.
new VRodos_Deployment_Health();

require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-background-jobs.php');
new VRodos_Background_Jobs();

// Default Data Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-default-data-manager.php');
new VRodos_Default_Data_Manager();

// Settings Manager Class
require_once(plugin_dir_path(__FILE__) . 'includes/class-vrodos-settings-manager.php');
new VRodos_Settings_Manager();

// AJAX Handler Class
require_once(plugin_dir_path(__FILE__) . 'includes/ajax/class-vrodos-ajax-handler.php');
new VRodos_AJAX_Handler();

if ( defined( 'WP_CLI' ) && WP_CLI ) {
    require_once plugin_dir_path( __FILE__ ) . 'includes/class-vrodos-storage-cli-command.php';
    WP_CLI::add_command( 'vrodos storage', VRodos_Storage_CLI_Command::class );
}
