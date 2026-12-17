<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-vrodos-asset-origin.php';
require_once __DIR__ . '/class-vrodos-compiler-asset-policy.php';
require_once __DIR__ . '/class-vrodos-surface-texture-optimizer.php';

require_once __DIR__ . '/class-vrodos-text-asset-helper.php';
require_once __DIR__ . '/class-vrodos-scene-poi-images.php';
require_once __DIR__ . '/class-vrodos-scene-hdri.php';

/** Publishes immutable, content-addressed copies required by one build. */
final class VRodos_Compiler_Resource_Publisher {
	private const INVENTORY_META = '_vrodos_published_inventory';
	private const LARGE_SOURCE_PUBLISH_GATE_BYTES = 104857600;
	private const SURFACE_TEXTURE_ROLE = 'surface-textures';
	private const SURFACE_TEXTURE_URL_FIELDS = [
		'surfaceAlbedoAttachmentId'    => 'surfaceAlbedoUrl',
		'surfaceNormalAttachmentId'    => 'surfaceNormalUrl',
		'surfaceRoughnessAttachmentId' => 'surfaceRoughnessUrl',
		'surfaceAoAttachmentId'        => 'surfaceAoUrl',
		'surfaceMetalnessAttachmentId' => 'surfaceMetalnessUrl',
	];
	private int $project_id = 0;
	private array $media = [];
	private array $scene_previews = [];
	private array $created_files = [];
	private array $previous_media = [];
	private string $runtime_mode = '';
	private string $build_target = 'automatic';
	private array $entrypoints = [];
	private array $variants = [];
	private string $runtime_profile = 'desktop';
	private string $vr_asset_profile = 'web-low';
	private bool $desktop_profiles_enabled = false;
	private bool $headset_baked_lighting_enabled = false;
	private array $desktop_profile_slots = [];
	private array $desktop_profile_recipes = [];
	private array $desktop_profile_definitions = [];
	private array $warnings = [];
	private VRodos_Runtime_URL_Resolver $url_resolver;
	/** @var resource|null */
	private $lock_handle = null;

	public function __construct( ?VRodos_Runtime_URL_Resolver $url_resolver = null ) {
		$this->url_resolver = $url_resolver ?? new VRodos_Runtime_URL_Resolver();
	}

	public function prepare_plan( VRodos_Project_Compile_Plan $plan ): array {
		$this->project_id = $plan->request->project_id;
		$this->media      = [];
		$this->scene_previews = [];
		$this->created_files = [];
		$this->runtime_mode = $plan->request->runtime_mode;
		$this->build_target = $plan->request->build_target;
		$this->headset_baked_lighting_enabled = $plan->request->vr_headset_baked_lighting_enabled;
		$this->entrypoints = [];
		$this->variants = [];
		foreach ( $plan->targets as $target ) {
			if ( VRodos_Runtime_Target_Plan::INDEX === $target->kind ) {
				$this->entrypoints[ $target->scene->scene_id ] = $target->filename;
			} elseif ( VRodos_Runtime_Target_Plan::MASTER === $target->kind ) {
				$this->variants[ $target->scene->scene_id ][ $target->scene->settings['vrRuntimeProfile'] ] = $target->filename;
			}
		}
		$this->warnings = [];
		$cache_policy = VRodos_Storage_Manager::ensure_published_cache_policy();
		if ( is_wp_error( $cache_policy ) ) {
			$this->warnings[] = $cache_policy->get_error_message();
			error_log( '[VRodos] Published cache policy warning: ' . $cache_policy->get_error_message() );
		}
		$this->acquire_lock();
		try {
			foreach ( $plan->scenes as $scene ) {
				$this->runtime_profile = $scene->settings['vrRuntimeProfile'];
				$this->vr_asset_profile = VRodos_Compiler_Asset_Policy::vr_profile( $this->runtime_profile, $plan->request->vr_headset_asset_quality );
				$this->desktop_profiles_enabled = 'desktop' === $this->runtime_profile;
				$this->desktop_profile_slots = 'adaptive' === (string) ( $scene->desktop_profiles['buildMode'] ?? 'custom' )
					? [ 'low', 'medium', 'high' ]
					: [ 'custom' ];
				$this->desktop_profile_recipes = [];
				$this->desktop_profile_definitions = [];
				foreach ( $this->desktop_profile_slots as $slot ) {
					$definition = (array) ( $scene->desktop_profiles['profiles'][ $slot ]['assets'] ?? [] );
					$this->desktop_profile_recipes[ $slot ] = sanitize_key( (string) ( $definition['profile'] ?? ( 'custom' === $slot ? 'web-high' : 'web-' . $slot ) ) );
					$this->desktop_profile_definitions[ $slot ] = $definition;
				}
				$this->hydrate_value( $scene->scene_json );
				$this->hydrate_scene_surface_textures( $scene->scene_json, $scene->scene_id );
				VRodos_Scene_POI_Images::hydrate_placements( VRodos_Compiler_Entity_Policy::scene_placements( $scene->scene_json ), $scene->scene_id,
					fn( int $id ): string => $this->publish_attachment( $id, 'scene-' . $scene->scene_id . '-poi-image' ) );
				$preview_id = absint( get_post_thumbnail_id( $scene->scene_id ) );
				if ( 'immerse' === get_post_meta( $this->project_id, '_immerse_source', true ) && $preview_id && wp_attachment_is_image( $preview_id ) && VRodos_Storage_Manager::attachment_is_owned_by( $preview_id, 'scene', $scene->scene_id ) ) {
					try {
						$preview_path = get_attached_file( $preview_id, true );
						if ( is_string( $preview_path ) && is_file( $preview_path ) ) {
							$extension = sanitize_key( strtolower( pathinfo( $preview_path, PATHINFO_EXTENSION ) ) );
							if ( in_array( $extension, [ 'jpg', 'jpeg', 'png', 'webp', 'gif' ], true ) ) {
								$preview_url = $this->publish_attachment( $preview_id, 'scene-' . $scene->scene_id . '-preview' );
								$this->scene_previews[ $scene->scene_id ] = basename( (string) wp_parse_url( $preview_url, PHP_URL_PATH ) );
							}
						}
					} catch ( Throwable $preview_error ) {
						$this->warnings[] = 'Scene #' . $scene->scene_id . ' preview could not be published; the Immerse hub will use a placeholder.';
					}
				}
				if ( '3' === (string) ( $scene->settings['selChoice'] ?? '' ) ) {
					$headset = 'headset' === $this->runtime_profile;
					$sky_cap = $headset ? min( 2048, VRodos_Compiler_Asset_Policy::texture_cap( $this->vr_asset_profile ) )
						: ( '8k' === $scene->settings['hdriResolution'] ? 8192 : 4096 );
					$files = VRodos_Scene_HDRI::variants( $scene->scene_id, $sky_cap, $headset ? 512 : 1024 );
					if ( ! $files ) {
						throw new RuntimeException( "[VRodos] Scene #{$scene->scene_id}: Upload an HDRI or select another background style before building." );
					}
					$metadata = $scene->scene_json->metadata;
					$metadata->hdriSkyUrl = $this->publish_attachment( $files['sky'], "scene-{$scene->scene_id}-sky" );
					$metadata->hdriLightUrl = '';
					if ( '1' === $scene->settings['hdriLighting'] ) {
						foreach ( $this->desktop_profile_slots as $slot ) {
							$settings = $scene->desktop_profiles['profiles'][ $slot ]['settings'] ?? $scene->settings;
							if ( VRodos_Runtime_Settings_Contract::normalize_bool( $settings['reflectionsEnabled'] ?? true, true ) ) {
								$metadata->hdriLightUrl = $this->publish_attachment( $files['lighting'], "scene-{$scene->scene_id}-lighting" );
								break;
							}
						}
					}
				}
			}
		} catch ( Throwable $error ) {
			$this->abort();
			throw $error;
		}
		ksort( $this->media, SORT_STRING );
		return array_values( $this->media );
	}

	public function warnings(): array {
		return $this->warnings;
	}

	public function publish_inventory( array $artifacts ): void {
		$clients = [];
		foreach ( $artifacts as $artifact ) {
			if ( $artifact instanceof VRodos_Compile_Artifact ) {
				$clients[] = $artifact->filename;
			}
		}
		sort( $clients, SORT_STRING );
		$previous = get_post_meta( $this->project_id, self::INVENTORY_META, true );
		$this->previous_media = is_array( $previous ) && is_array( $previous['media'] ?? null ) ? $previous['media'] : [];
		$inventory = [
			'schemaVersion' => 2,
			'projectId'     => $this->project_id,
			'publishedAt'   => current_time( 'mysql', true ),
			'runtimeMode'   => $this->runtime_mode,
			'buildTarget'   => $this->build_target,
			'entrypoints'   => $this->entrypoints,
			'variants'      => $this->variants,
			'scenePreviews' => $this->scene_previews,
			'clients'       => $clients,
			'media'         => array_values( $this->media ),
		];
		$updated = update_post_meta( $this->project_id, self::INVENTORY_META, $inventory );
		if ( false === $updated && $previous !== $inventory ) {
			throw new RuntimeException( '[VRodos] Could not store the project publication inventory.' );
		}
	}

	public function finalize(): void {
		try {
			$this->remove_stale_media( $this->previous_media, array_values( $this->media ) );
			$this->created_files = [];
		} finally {
			$this->release_lock();
		}
	}

	public function abort(): void {
		$media_dir = $this->project_id > 0 ? VRodos_Storage_Manager::published_project_directory( $this->project_id, 'media' ) : null;
		if ( is_wp_error( $media_dir ) || ! is_string( $media_dir ) ) {
			$this->release_lock();
			return;
		}
		foreach ( $this->created_files as $path ) {
			if ( is_file( $path ) && VRodos_Storage_Manager::path_is_within( $path, $media_dir ) ) {
				wp_delete_file( $path );
			}
		}
		$this->created_files = [];
		$this->release_lock();
	}

	public function __destruct() {
		$this->release_lock();
	}

	private function acquire_lock(): void {
		$lock_dir = VRodos_Storage_Manager::temporary_directory( 'compiler-locks', 'shared' );
		if ( is_wp_error( $lock_dir ) ) {
			throw new RuntimeException( $lock_dir->get_error_message() );
		}
		$this->lock_handle = fopen( $lock_dir . 'project-' . $this->project_id . '-publication.lock', 'c+' );
		if ( ! is_resource( $this->lock_handle ) || ! flock( $this->lock_handle, LOCK_EX | LOCK_NB ) ) {
			$this->release_lock();
			throw new RuntimeException( '[VRodos] This project is already being compiled.', 409 );
		}
	}

	private function release_lock(): void {
		if ( is_resource( $this->lock_handle ) ) {
			flock( $this->lock_handle, LOCK_UN );
			fclose( $this->lock_handle );
		}
		$this->lock_handle = null;
	}

	private function hydrate_value( &$value ): void {
		if ( is_array( $value ) ) {
			foreach ( $value as &$child ) {
				$this->hydrate_value( $child );
			}
			return;
		}
		if ( ! is_object( $value ) ) {
			return;
		}
		$asset_id = absint( $value->asset_id ?? 0 );
		if ( $asset_id ) {
			$this->hydrate_asset_object( $value, $asset_id );
		}
		if ( is_string( $value->assessment_content ?? null ) ) {
			$value->assessment_content = $this->publish_assessment_images( $value->assessment_content );
		}
		foreach ( get_object_vars( $value ) as $property => $child ) {
			if ( 'asset_id' !== $property ) {
				$this->hydrate_value( $value->{$property} );
			}
		}
	}

	private function publish_assessment_images( string $encoded ): string {
		$json = base64_decode( $encoded, true );
		$data = is_string( $json ) ? json_decode( $json ) : null;
		if ( ! is_array( $data->questions ?? null ) ) {
			return $encoded;
		}

		$endpoint = wp_parse_url( admin_url( 'admin-ajax.php' ) );
		$project_slug = (string) get_post_field( 'post_name', $this->project_id );
		$changed = false;
		foreach ( $data->questions as $question ) {
			$url = is_string( $question->imageUrl ?? null ) ? wp_parse_url( $question->imageUrl ) : false;
			if ( ! is_array( $url ) || ( $url['path'] ?? '' ) !== $endpoint['path']
				|| strcasecmp( $url['host'] ?? '', $endpoint['host'] ) !== 0 || ( $url['port'] ?? null ) !== ( $endpoint['port'] ?? null ) ) {
				continue;
			}
			parse_str( $url['query'] ?? '', $query );
			if ( 'vrodos_private_media' !== ( $query['action'] ?? '' ) ) {
				continue;
			}

			$image_id = is_string( $query['id'] ?? null ) && ctype_digit( $query['id'] ) ? (int) $query['id'] : 0;
			$owner_id = $image_id > 0 ? (int) get_post_field( 'post_parent', $image_id ) : 0;
			if ( ! $owner_id || ! wp_attachment_is_image( $image_id ) || 'vrodos_asset3d' !== get_post_type( $owner_id )
				|| ! VRodos_Storage_Manager::attachment_is_owned_by( $image_id, 'asset', $owner_id )
				|| ( ! has_term( $project_slug, 'vrodos_asset3d_pgame', $owner_id ) && ! VRodos_Shared_Repository_Manager::is_shared_asset( $owner_id ) ) ) {
				throw new RuntimeException( sprintf( '[VRodos] Assessment image #%d is not an image owned by this project or a shared asset.', $image_id ) );
			}
			$question->imageUrl = $this->publish_attachment( $image_id, 'assessment-image-' . $image_id );
			$changed = true;
		}
		if ( ! $changed ) {
			return $encoded;
		}
		return base64_encode( wp_json_encode( $data ) );
	}

	private function hydrate_scene_surface_textures( object $scene, int $scene_id ): void {
		if ( ! is_object( $scene->objects ?? null ) ) {
			return;
		}

		foreach ( get_object_vars( $scene->objects ) as $object_key => $object ) {
			if ( ! is_object( $object ) || 'primitive-plane' !== sanitize_title( (string) ( $object->category_slug ?? $object->category_name ?? '' ) ) ) {
				continue;
			}
			foreach ( self::SURFACE_TEXTURE_URL_FIELDS as $attachment_field => $url_field ) {
				unset( $object->{$url_field} );
				$attachment_id = absint( $object->{$attachment_field} ?? 0 );
				if ( $attachment_id <= 0 ) {
					continue;
				}
				if (
					! VRodos_Storage_Manager::attachment_is_owned_by( $attachment_id, 'scene', $scene_id )
					|| ! VRodos_Storage_Manager::attachment_has_role( $attachment_id, self::SURFACE_TEXTURE_ROLE )
				) {
					throw new RuntimeException( sprintf( '[VRodos] Plane surface attachment #%d is not owned by scene #%d.', $attachment_id, $scene_id ) );
				}
				$context = sprintf( 'scene-%d-plane-%s-%s', $scene_id, sanitize_key( (string) $object_key ), sanitize_key( $attachment_field ) );
				$source = get_attached_file( $attachment_id, true );
				if ( ! is_string( $source ) || ! is_readable( $source ) ) {
					throw new RuntimeException( '[VRodos] Missing plane surface texture.' );
				}
				$cap = VRodos_Compiler_Asset_Policy::texture_cap( $this->vr_asset_profile );
				$object->{$url_field} = VRodos_Surface_Texture_Optimizer::publish(
					$source, $cap, 'surfaceAlbedoUrl' !== $url_field,
					fn( string $path ): string => $this->publish_file( $path, $context, $attachment_id )
				);
			}
		}
	}

	private function hydrate_asset_object( object $object, int $asset_id ): void {
		$policy = new VRodos_Compiler_Entity_Policy();
		if ( 'video' === $policy->physical_category( $object ) ) {
			$job = get_post_meta( $asset_id, '_vrodos_video_job', true );
			if ( in_array( $job['state'] ?? '', [ 'queued', 'running' ], true ) ) {
				throw new RuntimeException( sprintf( '[VRodos] Video #%d is still processing. Retry publication when ready.', $asset_id ) );
			}
			if ( ! get_post_meta( $asset_id, 'vrodos_asset3d_video', true ) ) {
				throw new RuntimeException( sprintf( '[VRodos] Video #%d has no playable file. Check its upload or import.', $asset_id ) );
			}
		}
		if ( 'decoration' === $policy->physical_category( $object ) ) {
			$bounds = VRodos_Asset_Optimization_Manager::collision_bounds_for_asset( $asset_id );
			if ( is_wp_error( $bounds ) ) {
				throw new RuntimeException( sprintf( '[VRodos] Decoration asset #%d: %s', $asset_id, $bounds->get_error_message() ) );
			}
			$object->vrodosCollisionBounds = $bounds;
		}
		$origin_mode = VRodos_Asset_Origin::mode_for_asset( $asset_id );
		if ( '' !== $origin_mode ) {
			$object->vrodosAssetOriginMode = $origin_mode;
		} else {
			unset( $object->vrodosAssetOriginMode );
		}

		$field_map = [
			'glb_path'        => 'vrodos_asset3d_glb',
			'screenshot_path' => 'vrodos_asset3d_screenimage',
			'audio_path'      => 'vrodos_asset3d_audio',
			'video_path'      => 'vrodos_asset3d_video',
			'image_path'      => 'vrodos_asset3d_image',
			'poi_img_path'    => 'vrodos_asset3d_poi_imgtxt_image',
		];
		if ( ! $policy->uses_glb( $object ) ) {
			unset( $field_map['glb_path'], $object->glb_path, $object->desktop_profile_glb_urls, $object->vrodosBakedLighting );
		}
		$protect_geometry = $policy->requires_protected_geometry( $object );
		foreach ( $field_map as $property => $meta_key ) {
			if ( 'poi_img_path' === $property && property_exists( $object, VRodos_Scene_POI_Images::FIELD ) ) {
				continue;
			}
			$meta = get_post_meta( $asset_id, $meta_key, true );
			if ( 'screenshot_path' === $property && ! absint( $meta ) ) {
				$meta = get_post_thumbnail_id( $asset_id );
			}
			if ( 'glb_path' === $property ) {
				$baked = VRodos_Headset_Baked_Asset::selected_path( $asset_id, $this->runtime_profile, $this->headset_baked_lighting_enabled, $this->runtime_profile_texture_cap( $this->vr_asset_profile ) );
				$object->vrodosBakedLighting = '' !== $baked;
				if ( '' !== $baked ) {
					$object->{$property} = $this->publish_file( $baked, 'asset-' . $asset_id . '-headset-baked' );
					continue;
				}
				if ( is_string( $meta ) && '' !== $meta && $meta === VRodos_Core_Manager::get_builtin_audio_marker_url() ) {
					$marker = 'headset' === $this->runtime_profile ? 'speaker-headset.glb' : 'speaker.glb';
					$object->{$property} = $this->publish_file( VRodos_Path_Manager::asset_path( 'models/runtime/' . $marker ), 'asset-' . $asset_id . '-audio-marker', 0, 'glb' );
					continue;
				}
				if ( $this->desktop_profiles_enabled && absint( $meta ) > 0 ) {
					$profile_urls = [];
					foreach ( $this->desktop_profile_slots as $slot ) {
						$profile = $this->desktop_profile_recipes[ $slot ] ?? ( 'custom' === $slot ? 'web-high' : 'web-' . $slot );
						$definition = (array) ( $this->desktop_profile_definitions[ $slot ] ?? [] );
						$options = VRodos_Compiler_Asset_Policy::desktop_derivative_options( $profile, $definition, $protect_geometry );
						$path = VRodos_Asset_Optimization_Manager::runtime_profile_derivative_path(
							$asset_id,
							$profile,
							$options
						);
						if ( '' === $path ) {
							if ( $options['preserveUploadedTextures'] ) {
								throw new RuntimeException( sprintf( '[VRodos] Asset #%d has no verified desktop derivative with uploaded textures for %s.', $asset_id, ucfirst( $slot ) ) );
							}
							$this->ensure_source_fallback_allowed( $asset_id, $meta, $profile );
							$path = get_attached_file( absint( $meta ), true );
							if ( ! is_string( $path ) || ! is_file( $path ) ) {
								throw new RuntimeException( sprintf( '[VRodos] Asset #%d has neither a ready %s derivative nor a readable source.', $asset_id, $profile ) );
							}
						}
						$profile_urls[ $slot ] = $this->publish_file( $path, 'asset-' . $asset_id . '-' . $profile );
					}
					if ( count( $profile_urls ) === count( $this->desktop_profile_slots ) && count( $profile_urls ) > 1 ) {
						$object->desktop_profile_glb_urls = (object) $profile_urls;
					}
					if ( $profile_urls ) {
						$object->{$property} = (string) reset( $profile_urls );
						continue;
					}
				}
				$profile = $this->vr_asset_profile;
				$derivative = VRodos_Asset_Optimization_Manager::runtime_profile_derivative_path(
					$asset_id,
					$profile,
					[
						'protectGeometry' => $protect_geometry,
						'textureMaxSize'  => $this->runtime_profile_texture_cap( $profile ),
						'recipe'          => $profile,
					]
				);
				if ( '' !== $derivative ) {
					$object->{$property} = $this->publish_file( $derivative, 'asset-' . $asset_id . '-' . $profile );
					continue;
				}
				$this->ensure_source_fallback_allowed( $asset_id, $meta, $profile );
			}
			if ( is_numeric( $meta ) && absint( $meta ) ) {
				if ( ! VRodos_Storage_Manager::attachment_is_owned_by( absint( $meta ), 'asset', $asset_id ) ) {
					throw new RuntimeException( sprintf( '[VRodos] Asset attachment #%d must be migrated to private asset storage before compilation.', absint( $meta ) ) );
				}
				$object->{$property} = $this->publish_attachment(
					absint( $meta ),
					'asset-' . $asset_id . '-' . $property,
					'glb_path' === $property ? 'glb' : ''
				);
			} elseif ( is_string( $meta ) && wp_http_validate_url( $meta ) ) {
				$object->{$property} = esc_url_raw( $meta );
			}
		}

		$text_attachment_id = absint( get_post_meta( $asset_id, 'vrodos_asset3d_text_file', true ) );
		$text_result = null;
		if ( $text_attachment_id && 'manual' !== get_post_meta( $asset_id, 'vrodos_asset3d_text_format', true ) ) {
			if ( ! VRodos_Storage_Manager::attachment_is_owned_by( $text_attachment_id, 'asset', $asset_id ) ) {
				throw new RuntimeException( sprintf( '[VRodos] Text attachment #%d must be migrated to private asset storage before compilation.', $text_attachment_id ) );
			}
			$text_path = get_attached_file( $text_attachment_id, true );
			$format    = is_string( $text_path ) ? VRodos_Text_Asset_Helper::detect_format( $text_path, get_post_mime_type( $text_attachment_id ) ?: '' ) : '';
			$text_result = VRodos_Text_Asset_Helper::extract_from_file( is_string( $text_path ) ? $text_path : '', $format );
			if ( empty( $text_result['success'] ) ) {
				throw new RuntimeException( sprintf( '[VRodos] Text attachment #%d for asset #%d could not be read.', $text_attachment_id, $asset_id ) );
			}
		}
		$text_content = is_array( $text_result ) ? (string) $text_result['text'] : get_post_meta( $asset_id, 'vrodos_asset3d_text_content', true );
		if ( is_string( $text_content ) && '' !== $text_content ) {
			$object->text_content   = $text_content;
			$object->text_format    = is_array( $text_result ) ? (string) $text_result['format'] : sanitize_key( (string) get_post_meta( $asset_id, 'vrodos_asset3d_text_format', true ) );
			$object->text_truncated = is_array( $text_result ) ? ! empty( $text_result['truncated'] ) : '1' === (string) get_post_meta( $asset_id, 'vrodos_asset3d_text_truncated', true );
		}
		if ( isset( $object->poi_image_path ) && isset( $object->poi_img_path ) ) {
			$object->poi_image_path = $object->poi_img_path;
		}
	}

	private function runtime_profile_texture_cap( string $profile ): int {
		return VRodos_Compiler_Asset_Policy::texture_cap( $profile );
	}

	private function ensure_source_fallback_allowed( int $asset_id, $source_attachment_id, string $profile ): void {
		$source_path = is_numeric( $source_attachment_id ) ? get_attached_file( absint( $source_attachment_id ), true ) : '';
		$source_bytes = is_string( $source_path ) && is_file( $source_path ) ? filesize( $source_path ) : 0;
		if ( is_int( $source_bytes ) && $source_bytes > self::LARGE_SOURCE_PUBLISH_GATE_BYTES ) {
			throw new RuntimeException( sprintf( '[VRodos] Asset #%d is larger than 100 MiB and cannot fall back to its source because the required %s derivative is unavailable.', $asset_id, $profile ) );
		}
	}

	private function publish_attachment( int $attachment_id, string $context, string $forced_extension = '' ): string {
		$path = get_attached_file( $attachment_id, true );
		if ( ! is_string( $path ) || ! is_file( $path ) || ! is_readable( $path ) ) {
			throw new RuntimeException( sprintf( '[VRodos] Missing attachment #%d required by %s.', $attachment_id, $context ) );
		}
		return $this->publish_file( $path, $context, $attachment_id, $forced_extension );
	}

	private function publish_file( string $source, string $context, int $attachment_id = 0, string $forced_extension = '' ): string {
		$hash = hash_file( 'sha256', $source );
		if ( ! is_string( $hash ) || '' === $hash ) {
			throw new RuntimeException( '[VRodos] Could not hash ' . $context . '.' );
		}
		$extension = '' !== $forced_extension ? sanitize_key( $forced_extension ) : strtolower( pathinfo( $source, PATHINFO_EXTENSION ) );
		$filename  = $hash . ( '' !== $extension ? '.' . sanitize_key( $extension ) : '' );
		$media_dir = VRodos_Storage_Manager::published_project_directory( $this->project_id, 'media' );
		if ( is_wp_error( $media_dir ) ) {
			throw new RuntimeException( $media_dir->get_error_message() );
		}
		$destination = $media_dir . $filename;
		if ( ! is_file( $destination ) ) {
			$temporary = $destination . '.' . wp_generate_password( 20, false, false ) . '.partial';
			if ( ! @copy( $source, $temporary ) || filesize( $source ) !== filesize( $temporary ) || hash_file( 'sha256', $temporary ) !== $hash || ! @rename( $temporary, $destination ) ) {
				wp_delete_file( $temporary );
				throw new RuntimeException( '[VRodos] Failed to publish ' . $context . '.' );
			}
			$this->created_files[] = $destination;
		}
		$url = $this->url_resolver->runtime_url_for_published_file( $this->project_id, 'media', $filename, null, $this->runtime_mode );
		if ( '' === $url ) {
			throw new RuntimeException( '[VRodos] Could not resolve the published media URL.' );
		}
		$this->media[ $filename ] = [
			'file'         => $filename,
			'sha256'       => $hash,
			'sizeBytes'    => (int) filesize( $source ),
			'attachmentId' => $attachment_id,
			'context'      => $context,
		];
		return $url;
	}

	private function remove_stale_media( array $previous, array $current ): void {
		$current_files = array_column( $current, 'file' );
		$media_dir     = VRodos_Storage_Manager::published_project_directory( $this->project_id, 'media' );
		if ( is_wp_error( $media_dir ) ) {
			return;
		}
		foreach ( $previous as $entry ) {
			$filename = is_array( $entry ) ? basename( (string) ( $entry['file'] ?? '' ) ) : '';
			if ( '' === $filename || in_array( $filename, $current_files, true ) ) {
				continue;
			}
			$path = $media_dir . $filename;
			if ( is_file( $path ) && VRodos_Storage_Manager::path_is_within( $path, $media_dir ) ) {
				wp_delete_file( $path );
			}
		}
	}
}
