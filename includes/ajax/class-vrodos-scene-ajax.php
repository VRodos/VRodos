<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once plugin_dir_path( __FILE__ ) . '../vrodos-scene-model.php';
require_once plugin_dir_path( __FILE__ ) . '../class-vrodos-compiler-manager.php';
require_once plugin_dir_path( __FILE__ ) . '../class-vrodos-compiler-build-state.php';
require_once plugin_dir_path( __FILE__ ) . '../class-vrodos-scene-standalone-exporter.php';
require_once plugin_dir_path( __FILE__ ) . '../class-vrodos-url-normalizer.php';
require_once plugin_dir_path( __FILE__ ) . '../class-vrodos-scene-settings-merger.php';
require_once __DIR__ . '/../class-vrodos-scene-poi-images.php';
require_once __DIR__ . '/../class-vrodos-immerse-hub.php';

class VRodos_Scene_AJAX {
	private const SURFACE_TEXTURE_ROLE = 'surface-textures';
	private const SURFACE_TEXTURE_FIELDS = [
		'surfaceAlbedoAttachmentId',
		'surfaceNormalAttachmentId',
		'surfaceRoughnessAttachmentId',
		'surfaceAoAttachmentId',
		'surfaceMetalnessAttachmentId',
		'surfaceDisplacementAttachmentId',
	];

	public function __construct() {
		add_action( 'wp_ajax_vrodos_save_scene_async_action', [ $this, 'save_scene_async_action_callback' ] );
		add_action( 'wp_ajax_vrodos_save_scene_settings_action', [ $this, 'save_scene_settings_action_callback' ] );
		add_action( 'wp_ajax_vrodos_delete_scene_action', [ $this, 'delete_scene_frontend_callback' ] );
		add_action( 'wp_ajax_vrodos_reorder_scenes_action', [ $this, 'reorder_scenes_callback' ] );
		add_action( 'wp_ajax_image_upload_action', [ $this, 'image_upload_action_callback' ] );
		add_action( 'wp_ajax_vrodos_upload_surface_texture_action', [ $this, 'upload_surface_texture_action_callback' ] );
		add_action( 'wp_ajax_vrodos_upload_poi_image_action', [ $this, 'upload_poi_image_action_callback' ] );
		add_action( 'wp_ajax_vrodos_upload_surface_material_package_action', [ $this, 'upload_surface_material_package_action_callback' ] );
		add_action( 'wp_ajax_vrodos_delete_surface_texture_action', [ $this, 'delete_surface_texture_action_callback' ] );
		add_action( 'wp_ajax_vrodos_compile_action', [ $this, 'compile_action_callback' ] );
		add_action( 'wp_ajax_vrodos_cancel_compile_action', [ $this, 'cancel_compile_action_callback' ] );
		add_action( 'wp_ajax_vrodos_export_scene_zip_action', [ $this, 'export_scene_zip_action_callback' ] );
	}

	/**
	 * Saves the scene via AJAX.
	 */
	public function save_scene_async_action_callback() {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_scene_mutation', 'nonce', false ) ) {
			wp_send_json_error( 'Invalid security token.', 403 );
		}
		$scene_id = absint( $_POST['scene_id'] ?? 0 );
		if ( $scene_id <= 0 ) {
			wp_send_json_error( 'Invalid scene id.', 400 );
		}
		if ( 'vrodos_scene' !== get_post_type( $scene_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}

		$scene_json = isset( $_POST['scene_json'] ) ? wp_unslash( $_POST['scene_json'] ) : '';
		if ( ! is_string( $scene_json ) || trim( $scene_json ) === '' ) {
			wp_send_json_error( 'Missing scene JSON.', 400 );
		}
		$scene_model = new Vrodos_Scene_Model( $scene_json );
		if ( ! $scene_model->is_valid() ) {
			wp_send_json_error( 'Invalid scene JSON: ' . $scene_model->get_error_message(), 400 );
		}
		$poi_image_ids = VRodos_Scene_POI_Images::ids( $scene_model->objects );
		try {
			foreach ( $poi_image_ids as $id ) {
				VRodos_Scene_POI_Images::validate( $id, $scene_id );
			}
		} catch ( RuntimeException $error ) {
			wp_send_json_error( $error->getMessage(), 400 );
		}
		$surface_texture_ids = $this->surface_texture_ids_from_objects( $scene_model->objects );
		foreach ( $surface_texture_ids as $attachment_id ) {
			if (
				! VRodos_Storage_Manager::attachment_is_owned_by( $attachment_id, 'scene', $scene_id )
				|| ! VRodos_Storage_Manager::attachment_has_role( $attachment_id, self::SURFACE_TEXTURE_ROLE )
			) {
				wp_send_json_error( 'A plane surface texture does not belong to this scene.', 400 );
			}
		}

		$pending_screenshot_id = 0;
		// Stage the screenshot; its canonical reference switches only after the scene update succeeds.
		if ( isset( $_POST['scene_screenshot'] ) ) {
			$pending_screenshot_id = (int) VRodos_Upload_Manager::upload_scene_screenshot(
				$_POST['scene_screenshot'],
				'scene_' . $scene_id . '_featimg',
				$scene_id,
				'jpg'
			);

			if ( ! $pending_screenshot_id ) {
				wp_send_json_error( 'Scene screenshot upload failed.', 500 );
			}
		}

		// Save json of scene
		$scene_new_info = [
			'ID'           => $scene_id,
			'post_title'   => sanitize_text_field( wp_unslash( $_POST['scene_title'] ?? '' ) ),
			'post_content' => $scene_model->to_json()
		];

		$previous_scene = [ 'ID' => $scene_id, 'post_title' => (string) get_post_field( 'post_title', $scene_id ), 'post_content' => (string) get_post_field( 'post_content', $scene_id ) ];
		$res = wp_update_post( wp_slash( $scene_new_info ), true );
		if ( is_wp_error( $res ) ) {
			if ( $pending_screenshot_id ) { VRodos_Storage_Manager::delete_attachment_if_owned_by( $pending_screenshot_id, 'scene', $scene_id ); }
			wp_send_json_error( 'Scene save failed: ' . $res->get_error_message(), 500 );
		}
		if ( ! $res ) {
			if ( $pending_screenshot_id ) { VRodos_Storage_Manager::delete_attachment_if_owned_by( $pending_screenshot_id, 'scene', $scene_id ); }
			wp_send_json_error( 'Scene save failed.', 500 );
		}
		if ( $pending_screenshot_id ) {
			$switched = VRodos_Storage_Manager::replace_attachment_references( $scene_id, 'scene', [ '_thumbnail_id' ], $pending_screenshot_id );
			if ( is_wp_error( $switched ) ) {
				wp_update_post( wp_slash( $previous_scene ) );
				wp_send_json_error( 'Scene screenshot switch failed: ' . $switched->get_error_message(), 500 );
			}
		}

		update_post_meta( $scene_id, 'vrodos_scene_caption', sanitize_textarea_field( wp_unslash( $_POST['scene_caption'] ?? '' ) ) );
		$retained_texture_ids = json_decode( wp_unslash( (string) ( $_POST['retained_surface_texture_ids'] ?? '[]' ) ), true );
		$retained_texture_ids = is_array( $retained_texture_ids ) ? array_map( 'absint', $retained_texture_ids ) : [];
		$retained_texture_ids = array_values(
			array_filter(
				$retained_texture_ids,
				static fn( int $attachment_id ): bool =>
					VRodos_Storage_Manager::attachment_is_owned_by( $attachment_id, 'scene', $scene_id )
					&& VRodos_Storage_Manager::attachment_has_role( $attachment_id, self::SURFACE_TEXTURE_ROLE )
			)
		);
		$this->cleanup_unreferenced_surface_textures( $scene_id, array_merge( $surface_texture_ids, $retained_texture_ids ) );
		$retained_poi_ids = json_decode( wp_unslash( (string) ( $_POST['retained_poi_image_ids'] ?? '[]' ) ), true );
		VRodos_Scene_POI_Images::cleanup( $scene_id, array_merge( $poi_image_ids, is_array( $retained_poi_ids ) ? array_map( 'absint', $retained_poi_ids ) : [] ) );
		if ( $pending_screenshot_id ) {
			$preview_updated = VRodos_Immerse_Hub::refresh_scene_preview( $scene_id );
			if ( is_wp_error( $preview_updated ) ) {
				wp_send_json_error( 'Scene saved, but its Immerse preview was not updated: ' . $preview_updated->get_error_message(), 500 );
			}
		}

		wp_send_json_success( [
			'scene_id' => $scene_id,
		] );
	}

	/** Saves build settings by merging metadata into the latest canonical scene. */
	public function save_scene_settings_action_callback(): void {
		if ( ! check_ajax_referer( 'vrodos_scene_mutation', 'nonce', false ) ) {
			wp_send_json_error( 'Invalid security token.', 403 );
		}
		$scene_id = absint( $_POST['scene_id'] ?? 0 );
		if ( $scene_id <= 0 ) {
			wp_send_json_error( 'Invalid scene id.', 400 );
		}
		if ( 'vrodos_scene' !== get_post_type( $scene_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}

		$metadata_json = isset( $_POST['scene_metadata'] ) ? wp_unslash( $_POST['scene_metadata'] ) : '';
		if ( ! is_string( $metadata_json ) || '' === trim( $metadata_json ) ) {
			wp_send_json_error( 'Missing scene settings.', 400 );
		}

		try {
			$scene = VRodos_Scene_Settings_Merger::merge_json(
				(string) get_post_field( 'post_content', $scene_id ),
				$metadata_json
			);
		} catch ( InvalidArgumentException $error ) {
			wp_send_json_error( $error->getMessage(), 400 );
		} catch ( RuntimeException $error ) {
			wp_send_json_error( 'Scene settings validation failed: ' . $error->getMessage(), 500 );
		}

		$encoded_scene = wp_json_encode( $scene, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );
		if ( ! is_string( $encoded_scene ) || '' === $encoded_scene ) {
			wp_send_json_error( 'Scene settings could not be encoded.', 500 );
		}
		$result = wp_update_post(
			wp_slash( [
				'ID'           => $scene_id,
				'post_content' => $encoded_scene,
			] ),
			true
		);
		if ( is_wp_error( $result ) ) {
			wp_send_json_error( 'Scene settings save failed: ' . $result->get_error_message(), 500 );
		}
		if ( ! $result ) {
			wp_send_json_error( 'Scene settings save failed.', 500 );
		}

		wp_send_json_success(
			[
				'scene_id'     => $scene_id,
				'object_count' => (int) $scene->metadata->objects,
			]
		);
	}

	public function upload_surface_texture_action_callback(): void {
		$this->upload_scene_image( self::SURFACE_TEXTURE_ROLE );
	}

	public function upload_poi_image_action_callback(): void {
		$this->upload_scene_image( VRodos_Scene_POI_Images::ROLE );
	}

	private function upload_scene_image( string $role ): void {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_scene_mutation', 'nonce', false ) ) {
			wp_send_json_error( 'Invalid security token.', 403 );
		}
		$project_id = absint( $_POST['project_id'] ?? 0 );
		$scene_id   = absint( $_POST['scene_id'] ?? 0 );
		$slot       = sanitize_key( (string) ( $_POST['slot'] ?? '' ) );
		if ( ! $this->can_edit_project_scene( $project_id, $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}
		if ( self::SURFACE_TEXTURE_ROLE === $role && ! in_array( $slot, [ 'albedo', 'normal', 'roughness', 'ao', 'metalness', 'displacement' ], true ) ) {
			wp_send_json_error( 'Unsupported surface texture slot.', 400 );
		}

		$file = $_FILES['texture'] ?? null;
		if ( ! is_array( $file ) || UPLOAD_ERR_OK !== (int) ( $file['error'] ?? UPLOAD_ERR_NO_FILE ) ) {
			wp_send_json_error( 'The texture upload is incomplete.', 400 );
		}
		$path = (string) ( $file['tmp_name'] ?? '' );
		$size = is_file( $path ) ? filesize( $path ) : false;
		if ( ! is_int( $size ) || $size <= 0 || $size > 10 * 1024 * 1024 ) {
			wp_send_json_error( 'Images must be 10 MiB or smaller.', 413 );
		}
		$extension = strtolower( pathinfo( (string) ( $file['name'] ?? '' ), PATHINFO_EXTENSION ) );
		if ( ! in_array( $extension, [ 'jpg', 'jpeg', 'png', 'webp' ], true ) ) {
			wp_send_json_error( 'Images must be JPEG, PNG, or WebP.', 415 );
		}
		$image = function_exists( 'wp_getimagesize' ) ? wp_getimagesize( $path ) : getimagesize( $path );
		$mime  = is_array( $image ) ? strtolower( (string) ( $image['mime'] ?? '' ) ) : '';
		if ( ! is_array( $image ) || ! in_array( $mime, [ 'image/jpeg', 'image/png', 'image/webp' ], true ) ) {
			wp_send_json_error( 'The uploaded file is not a supported image.', 415 );
		}
		if ( (int) $image[0] > 2048 || (int) $image[1] > 2048 ) {
			wp_send_json_error( 'Images may be at most 2048 pixels on either axis.', 413 );
		}

		$attachment_id = VRodos_Storage_Manager::store_uploaded_attachment( $file, $scene_id, 'scene', $role );
		if ( is_wp_error( $attachment_id ) ) {
			wp_send_json_error( $attachment_id->get_error_message(), 500 );
		}
		$url = VRodos_Storage_Manager::authoring_url_for_attachment( (int) $attachment_id );
		wp_send_json_success(
			[
				'attachmentId' => (int) $attachment_id,
				'url'          => ( new VRodos_URL_Normalizer() )->normalize( $url ),
				'width'        => (int) $image[0],
				'height'       => (int) $image[1],
			]
		);
	}

	public function upload_surface_material_package_action_callback(): void {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_scene_mutation', 'nonce', false ) ) {
			wp_send_json_error( 'Invalid security token.', 403 );
		}
		$project_id = absint( $_POST['project_id'] ?? 0 );
		$scene_id   = absint( $_POST['scene_id'] ?? 0 );
		if ( ! $this->can_edit_project_scene( $project_id, $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}

		$file = $_FILES['surface_package'] ?? null;
		if ( ! is_array( $file ) || UPLOAD_ERR_OK !== (int) ( $file['error'] ?? UPLOAD_ERR_NO_FILE ) ) {
			wp_send_json_error( 'The PBR ZIP upload is incomplete. Check the active PHP upload limits and try again.', 400 );
		}
		$path = (string) ( $file['tmp_name'] ?? '' );
		$size = is_file( $path ) ? filesize( $path ) : false;
		if ( ! is_int( $size ) || $size <= 0 || $size > VRodos_Surface_Material_Package::MAX_PACKAGE_BYTES ) {
			wp_send_json_error( 'PBR ZIP packages must be 128 MiB or smaller.', 413 );
		}
		if ( 'zip' !== strtolower( pathinfo( (string) ( $file['name'] ?? '' ), PATHINFO_EXTENSION ) ) ) {
			wp_send_json_error( 'Choose a .zip PBR material package.', 415 );
		}

		$result = VRodos_Surface_Material_Package::import( $path, $scene_id );
		if ( is_wp_error( $result ) ) {
			$data   = $result->get_error_data();
			$status = is_array( $data ) ? absint( $data['status'] ?? 400 ) : 400;
			wp_send_json_error(
				[ 'code' => $result->get_error_code(), 'message' => $result->get_error_message() ],
				$status > 0 ? $status : 400
			);
		}
		wp_send_json_success( $result );
	}

	public function delete_surface_texture_action_callback(): void {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_scene_mutation', 'nonce', false ) ) {
			wp_send_json_error( 'Invalid security token.', 403 );
		}
		$scene_id      = absint( $_POST['scene_id'] ?? 0 );
		$attachment_id = absint( $_POST['attachment_id'] ?? 0 );
		if ( ! $scene_id || 'vrodos_scene' !== get_post_type( $scene_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}
		if (
			! VRodos_Storage_Manager::attachment_is_owned_by( $attachment_id, 'scene', $scene_id )
			|| ! VRodos_Storage_Manager::attachment_has_role( $attachment_id, self::SURFACE_TEXTURE_ROLE )
		) {
			wp_send_json_error( 'Surface texture not found.', 404 );
		}
		$saved_scene = new Vrodos_Scene_Model( (string) get_post_field( 'post_content', $scene_id ) );
		if ( in_array( $attachment_id, $this->surface_texture_ids_from_objects( $saved_scene->objects ), true ) ) {
			wp_send_json_error( 'The surface texture is still used by the saved scene.', 409 );
		}
		VRodos_Storage_Manager::delete_attachment_if_owned_by( $attachment_id, 'scene', $scene_id );
		wp_send_json_success( [ 'attachmentId' => $attachment_id ] );
	}

	/**
	 * REORDER SCENES
	 */
	public function reorder_scenes_callback() {
		$this->require_storage_schema();
		check_ajax_referer( 'post_nonce', 'nonce' );

		$scene_ids = array_map( 'absint', $_POST['scene_ids'] ?? [] );
		foreach ( $scene_ids as $order => $scene_id ) {
			if ( $scene_id > 0 && 'vrodos_scene' === get_post_type( $scene_id ) && current_user_can( 'edit_post', $scene_id ) ) {
				wp_update_post( [ 'ID' => $scene_id, 'menu_order' => $order ] );
			} else {
				wp_send_json_error( 'Insufficient permissions.', 403 );
			}
		}
		wp_send_json_success();
	}

	/**
	 * DELETE specific SCENE
	 */
	public function delete_scene_frontend_callback() {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_scene_mutation', 'nonce', false ) ) {
			wp_send_json_error( 'Invalid security token.', 403 );
		}
		$scene_id = absint( $_POST['scene_id'] ?? 0 );
		if ( ! $scene_id || 'vrodos_scene' !== get_post_type( $scene_id ) || ! current_user_can( 'delete_post', $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}
		$title = get_the_title( $scene_id );
		VRodos_Storage_Manager::delete_owned_attachments( 'scene', $scene_id );
		wp_delete_post( $scene_id, true );
		wp_send_json_success( [ 'title' => $title ] );
	}

	/**
	 * Upload background image for a scene
	 */
	public function image_upload_action_callback() {
		$this->require_storage_schema();
		check_ajax_referer( 'vrodos_scene_upload_image_nonce' ) || wp_die( 'Security check failed.' );

		$project_id = absint( $_POST['projectid'] ?? 0 );
		$scene_id   = absint( $_POST['sceneid'] ?? 0 );

		if ( ! $project_id || ! $scene_id ) {
			wp_send_json_error( 'Invalid project or scene ID.', 400 );
		}
		if ( 'vrodos_game' !== get_post_type( $project_id ) || 'vrodos_scene' !== get_post_type( $scene_id ) || ! current_user_can( 'edit_post', $project_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( 'Insufficient permissions.', 403 );
		}

		$image_data = $_POST['image'] ?? '';
		$ext        = sanitize_key( $_POST['imagetype'] ?? 'jpg' );
		if ( ! in_array( $ext, [ 'jpg', 'jpeg', 'png', 'webp' ], true ) ) {
			wp_send_json_error( 'Unsupported scene background type.', 415 );
		}
		if ( ! is_string( $image_data ) || ! preg_match( '#^data:image/(?:jpeg|jpg|png|webp);base64,#i', $image_data ) ) {
			wp_send_json_error( 'Invalid scene background data.', 400 );
		}

		// Ensure we have a unique filename
		$hashed_filename = $project_id . '_' . time() . '_' . $scene_id . '_bg.' . $ext;

		// Decode base64 image
		$decoded_image = base64_decode( substr( $image_data, strpos( $image_data, ',' ) + 1 ), true );
		if ( ! is_string( $decoded_image ) || '' === $decoded_image ) {
			wp_send_json_error( 'Invalid scene background data.', 400 );
		}

		$mime          = in_array( $ext, [ 'jpg', 'jpeg' ], true ) ? 'image/jpeg' : 'image/' . $ext;
		$attachment_id = VRodos_Storage_Manager::store_attachment_bytes( (string) $decoded_image, $hashed_filename, $mime, $scene_id, 'scene', 'backgrounds' );
		if ( is_wp_error( $attachment_id ) ) {
			wp_send_json_error( $attachment_id->get_error_message(), 500 );
		}

		// Update the scene's background image meta
		$switched = VRodos_Storage_Manager::replace_attachment_references( $scene_id, 'scene', [ 'vrodos_scene_bg_image' ], (int) $attachment_id );
		if ( is_wp_error( $switched ) ) {
			wp_send_json_error( $switched->get_error_message(), 500 );
		}

		// Prepare the final normalized URL for the editor
		$final_path = VRodos_Storage_Manager::authoring_url_for_attachment( (int) $attachment_id );
		$final_path = ( new VRodos_URL_Normalizer() )->normalize( $final_path );

		wp_send_json( [ 'url' => $final_path ] );
	}

	/**
	 * Compile scene to A-Frame
	 */
	public function compile_action_callback() {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_compile_scene', 'nonce', false ) ) {
			wp_send_json_error( [ 'code' => 'invalid_nonce', 'message' => 'Compile security check failed.' ], 403 );
		}

		$scene_id   = absint( $_POST['vrodos_scene'] ?? 0 );
		$project_id = absint( $_POST['projectId'] ?? 0 );
		if ( $scene_id <= 0 || $project_id <= 0 ) {
			wp_send_json_error( [ 'code' => 'invalid_ids', 'message' => 'Invalid project or scene.' ], 400 );
		}

		$project = get_post( $project_id );
		$scene   = get_post( $scene_id );
		if ( ! $project instanceof WP_Post || 'vrodos_game' !== $project->post_type || ! $scene instanceof WP_Post || 'vrodos_scene' !== $scene->post_type ) {
			wp_send_json_error( [ 'code' => 'invalid_posts', 'message' => 'Invalid project or scene.' ], 400 );
		}
		if ( ! current_user_can( 'edit_post', $project_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( [ 'code' => 'forbidden', 'message' => 'You are not allowed to compile this project.' ], 403 );
		}

		$project_term = get_term_by( 'slug', (string) $project->post_name, 'vrodos_scene_pgame' );
		if ( ! $project_term || is_wp_error( $project_term ) ) {
			wp_send_json_error( [ 'code' => 'missing_project_term', 'message' => 'Project has no scene taxonomy term.' ], 400 );
		}
		$scene_ids = VRodos_Core_Manager::vrodos_get_all_sceneids_of_game( (int) $project_term->term_id );
		if ( ! in_array( $scene_id, array_map( 'absint', $scene_ids ), true ) ) {
			wp_send_json_error( [ 'code' => 'scene_project_mismatch', 'message' => 'Selected scene does not belong to this project.' ], 400 );
		}
		foreach ( $scene_ids as $candidate_scene_id ) {
			if ( ! current_user_can( 'edit_post', absint( $candidate_scene_id ) ) ) {
				wp_send_json_error( [ 'code' => 'forbidden_scene', 'message' => 'You cannot compile every scene in this project.' ], 403 );
			}
		}

		$runtime_mode = sanitize_text_field( wp_unslash( $_POST['runtimeMode'] ?? '' ) );
		if ( ! in_array( $runtime_mode, [ 'networked', 'single-player' ], true ) ) {
			wp_send_json_error( [ 'code' => 'invalid_runtime_mode', 'message' => 'Invalid compile runtime mode.' ], 400 );
		}
		$build_target = sanitize_text_field( wp_unslash( $_POST['buildTarget'] ?? '' ) );
		$profile_setting    = VRodos_Runtime_Settings_Contract::setting( 'buildTarget' );
		$allowed_profiles   = is_array( $profile_setting['allowed'] ?? null ) ? $profile_setting['allowed'] : [];
		if ( ! in_array( $build_target, $allowed_profiles, true ) ) {
			wp_send_json_error( [ 'code' => 'invalid_build_target', 'message' => 'Invalid compile build target.' ], 400 );
		}

		$headset_quality = wp_unslash( $_POST['vrHeadsetAssetQuality'] ?? 'low' );
		$quality_setting = VRodos_Runtime_Settings_Contract::setting( 'vrHeadsetAssetQuality' );
		if ( ! is_string( $headset_quality ) || ! in_array( $headset_quality, $quality_setting['allowed'], true ) ) {
			wp_send_json_error( [ 'code' => 'invalid_headset_asset_quality', 'message' => 'Invalid headset object quality.' ], 400 );
		}

		$request = new VRodos_Compile_Request(
			$project_id,
			$scene_id,
			$scene_ids,
			$runtime_mode,
			$build_target,
			VRodos_Runtime_Settings_Contract::normalize_bool( wp_unslash( $_POST['showPawnPositions'] ?? 'false' ), false ),
			VRodos_Compiler_Build_State::normalize_build_id( sanitize_text_field( wp_unslash( $_POST['buildId'] ?? '' ) ) ),
			$headset_quality,
			VRodos_Runtime_Settings_Contract::normalize_bool( wp_unslash( $_POST['vrHeadsetBakedLightingEnabled'] ?? 'false' ), false ),
			VRodos_Runtime_Settings_Contract::normalize_bool( wp_unslash( $_POST['preserveUploadedTextures'] ?? 'true' ), true )
		);
		try {
			$result = ( new VRodos_Compiler_Manager() )->compile( $request );
		} catch ( Throwable $error ) {
			error_log( '[VRodos] Compiler initialization failed: ' . $error->getMessage() );
			wp_send_json_error(
				[ 'code' => 'runtime_contract_invalid', 'message' => 'Scene compilation is unavailable because the runtime contract is invalid.' ],
				500
			);
		}
		if ( is_wp_error( $result ) ) {
			$data   = $result->get_error_data();
			$status = is_array( $data ) ? absint( $data['status'] ?? 500 ) : 500;
			$error_payload = [ 'code' => $result->get_error_code(), 'message' => $result->get_error_message() ];
			if ( is_array( $data ) ) {
				$error_payload = array_merge( $error_payload, array_intersect_key( $data, array_flip( [ 'pending', 'phase', 'ready', 'total', 'percent', 'profiles', 'retryAfterMs' ] ) ) );
			}
			if ( 202 === $status && ! empty( $error_payload['pending'] ) ) {
				wp_send_json( array_merge( [ 'status' => 'pending' ], $error_payload ), 202 );
			}
			wp_send_json_error(
				$error_payload,
				$status > 0 ? $status : 500
			);
		}

		wp_send_json( $result->to_public_payload() );
	}

	/**
	 * Cancels one compile orchestration request. Shared derivative jobs already running
	 * may finish and remain available for a later build.
	 */
	public function cancel_compile_action_callback(): void {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_compile_scene', 'nonce', false ) ) {
			wp_send_json_error( [ 'code' => 'invalid_nonce', 'message' => 'Compile security check failed.' ], 403 );
		}

		$project_id = absint( $_POST['projectId'] ?? 0 );
		$scene_id   = absint( $_POST['vrodos_scene'] ?? 0 );
		$build_id   = VRodos_Compiler_Build_State::normalize_build_id( sanitize_text_field( wp_unslash( $_POST['buildId'] ?? '' ) ) );
		if ( $project_id <= 0 || $scene_id <= 0 || '' === $build_id ) {
			wp_send_json_error( [ 'code' => 'invalid_cancel_request', 'message' => 'Invalid build cancellation request.' ], 400 );
		}
		if ( 'vrodos_game' !== get_post_type( $project_id ) || 'vrodos_scene' !== get_post_type( $scene_id ) || ! current_user_can( 'edit_post', $project_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( [ 'code' => 'forbidden', 'message' => 'You are not allowed to cancel this build.' ], 403 );
		}

		VRodos_Compiler_Build_State::cancel( $build_id, $project_id );
		wp_send_json_success( [ 'buildId' => $build_id ] );
	}

	/**
	 * Streams a static ZIP package for the selected compiled scene.
	 */
	public function export_scene_zip_action_callback(): void {
		$this->require_storage_schema();
		if ( ! check_ajax_referer( 'vrodos_export_scene_zip', 'nonce', false ) ) {
			wp_send_json_error( [ 'code' => 'invalid_nonce', 'message' => 'Export security check failed.' ], 403 );
		}

		$scene_id   = absint( $_POST['vrodos_scene'] ?? 0 );
		$project_id = absint( $_POST['projectId'] ?? 0 );
		if ( $scene_id <= 0 || $project_id <= 0 ) {
			wp_send_json_error( [ 'code' => 'invalid_ids', 'message' => 'Invalid project or scene.' ], 400 );
		}

		$project = get_post( $project_id );
		$scene   = get_post( $scene_id );
		if ( ! $project instanceof WP_Post || 'vrodos_game' !== $project->post_type || ! $scene instanceof WP_Post || 'vrodos_scene' !== $scene->post_type ) {
			wp_send_json_error( [ 'code' => 'invalid_posts', 'message' => 'Invalid project or scene.' ], 400 );
		}
		if ( ! current_user_can( 'edit_post', $project_id ) || ! current_user_can( 'edit_post', $scene_id ) ) {
			wp_send_json_error( [ 'code' => 'forbidden', 'message' => 'You are not allowed to export this scene.' ], 403 );
		}

		$project_term = get_term_by( 'slug', (string) $project->post_name, 'vrodos_scene_pgame' );
		if ( ! $project_term || is_wp_error( $project_term ) ) {
			wp_send_json_error( [ 'code' => 'missing_project_term', 'message' => 'Project has no scene taxonomy term.' ], 400 );
		}
		$scene_ids = array_map( 'absint', VRodos_Core_Manager::vrodos_get_all_sceneids_of_game( (int) $project_term->term_id ) );
		if ( ! in_array( $scene_id, $scene_ids, true ) ) {
			wp_send_json_error( [ 'code' => 'scene_project_mismatch', 'message' => 'Selected scene does not belong to this project.' ], 400 );
		}

		$package = ( new VRodos_Scene_Standalone_Exporter() )->build( $project_id, $scene_id );
		if ( is_wp_error( $package ) ) {
			$data   = $package->get_error_data();
			$status = is_array( $data ) ? absint( $data['status'] ?? 500 ) : 500;
			wp_send_json_error(
				[ 'code' => $package->get_error_code(), 'message' => $package->get_error_message() ],
				$status > 0 ? $status : 500
			);
		}

		$zip_path = $package['path'];
		$temp_dir = $package['temp_dir'];
		register_shutdown_function(
			static function () use ( $zip_path, $temp_dir ): void {
				if ( is_file( $zip_path ) ) {
					wp_delete_file( $zip_path );
				}
				if ( is_dir( $temp_dir ) ) {
					@rmdir( $temp_dir );
				}
			}
		);

		while ( ob_get_level() > 0 ) {
			ob_end_clean();
		}
		nocache_headers();
		header( 'Content-Type: application/zip' );
		header( 'Content-Disposition: attachment; filename="' . sanitize_file_name( $package['filename'] ) . '"' );
		header( 'Content-Length: ' . (string) filesize( $zip_path ) );
		header( 'X-Content-Type-Options: nosniff' );
		readfile( $zip_path );
		exit;
	}

	/** @return int[] */
	private function surface_texture_ids_from_objects( $objects ): array {
		if ( ! is_object( $objects ) ) {
			return [];
		}

		$attachment_ids = [];
		foreach ( get_object_vars( $objects ) as $object ) {
			if ( ! is_object( $object ) || 'primitive-plane' !== sanitize_title( (string) ( $object->category_slug ?? $object->category_name ?? '' ) ) ) {
				continue;
			}
			foreach ( self::SURFACE_TEXTURE_FIELDS as $field ) {
				$attachment_id = absint( $object->{$field} ?? 0 );
				if ( $attachment_id > 0 ) {
					$attachment_ids[] = $attachment_id;
				}
			}
		}

		return array_values( array_unique( $attachment_ids ) );
	}

	/** @param int[] $retained_attachment_ids */
	private function cleanup_unreferenced_surface_textures( int $scene_id, array $retained_attachment_ids ): void {
		$retained_attachment_ids = array_values( array_unique( array_filter( array_map( 'absint', $retained_attachment_ids ) ) ) );
		foreach ( VRodos_Storage_Manager::owned_attachment_ids( 'scene', $scene_id, self::SURFACE_TEXTURE_ROLE ) as $attachment_id ) {
			if ( ! in_array( $attachment_id, $retained_attachment_ids, true ) ) {
				VRodos_Storage_Manager::delete_attachment_if_owned_by( $attachment_id, 'scene', $scene_id );
			}
		}
	}

	private function can_edit_project_scene( int $project_id, int $scene_id ): bool {
		if (
			$project_id <= 0
			|| $scene_id <= 0
			|| 'vrodos_game' !== get_post_type( $project_id )
			|| 'vrodos_scene' !== get_post_type( $scene_id )
			|| ! current_user_can( 'edit_post', $project_id )
			|| ! current_user_can( 'edit_post', $scene_id )
		) {
			return false;
		}

		$project = get_post( $project_id );
		if ( ! $project instanceof WP_Post ) {
			return false;
		}
		$project_term = get_term_by( 'slug', (string) $project->post_name, 'vrodos_scene_pgame' );
		if ( ! $project_term || is_wp_error( $project_term ) ) {
			return false;
		}

		$scene_ids = array_map( 'absint', VRodos_Core_Manager::vrodos_get_all_sceneids_of_game( (int) $project_term->term_id ) );
		return in_array( $scene_id, $scene_ids, true );
	}

	private function require_storage_schema(): void {
		if ( ! VRodos_Storage_Manager::storage_schema_ready() ) {
			wp_send_json_error( 'VRodos storage migration must be verified first.', 503 );
		}
	}
}
