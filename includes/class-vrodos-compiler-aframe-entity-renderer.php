<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/class-vrodos-compiler-aframe-dom-helper.php';
require_once __DIR__ . '/class-vrodos-compiler-types.php';
require_once __DIR__ . '/class-vrodos-compiler-entity-policy.php';
require_once __DIR__ . '/class-vrodos-compiler-entity-dispatcher.php';
require_once __DIR__ . '/asset-optimization/class-vrodos-asset-collision-bounds.php';

class VRodos_Compiler_AFrame_Entity_Renderer {
	private const GLTF_LOAD_PHASE_CRITICAL = 'critical';
	private const GLTF_LOAD_PHASE_LAZY     = 'lazy';
	private const CRITICAL_GLTF_CATEGORIES = [ 'walkable-surface', 'collision-proxy' ];
	private const NEAR_GLTF_DISTANCE_METERS = 35.0;
	private const INTERACTIVE_GLTF_DISTANCE_METERS = 60.0;
	private const SMALL_GLTF_ASSET_BYTES = 5 * 1024 * 1024;

	private VRodos_Compiler_Runtime_Assets $runtime_assets;
	private VRodos_Compiler_Scene_Repository $scene_repository;
	private VRodos_Compiler_Entity_Policy $entity_policy;
	private VRodos_Compiler_Entity_Dispatcher $entity_dispatcher;
	private $normalize_url;
	private string $plugin_path_url = '';
	private bool $isHoverEnabled = true;
	private array $compile_camera_position = [ 0.0, 1.6, 0.0 ];
	private array $diagnostic_asset_refs = [];
	private array $diagnostic_asset_entries = [];
	private array $diagnostic_warning_keys = [];
	private array $diagnostic_warnings = [];
	private array $diagnostic_notes = [];
	private array $diagnostic_category_counts = [];
	private array $diagnostic_load_phases = [];
	private array $critical_gltf_asset_dom_ids = [];
	private array $surface_image_asset_ids = [];
	private bool $suppress_flat_media_shadow_casting = false;
	private bool $use_flat_media_materials = false;
	private string $runtime_profile = 'desktop';
	private bool $automatic_build = false;
	private bool $adaptive_desktop_sources = false;
	private string $desktop_profile_slot = 'high';
	private int $diagnostic_object_count = 0;
	private int $diagnostic_collider_count = 0;
	private int $current_project_id = 0;
	private int $current_scene_id = 0;
	private int $teleport_order = 0;

	public function __construct( VRodos_Compiler_Runtime_Assets $runtime_assets, VRodos_Compiler_Scene_Repository $scene_repository, callable $normalize_url ) {
		$this->runtime_assets   = $runtime_assets;
		$this->scene_repository = $scene_repository;
		$this->normalize_url    = $normalize_url;
		$this->entity_policy     = new VRodos_Compiler_Entity_Policy();
		$this->entity_dispatcher = new VRodos_Compiler_Entity_Dispatcher(
			[
				new VRodos_Compiler_Model_Light_Pawn_Renderer(
					[
						'light' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_light_entity( $context->dom, $context->scene, $context->entity );
						},
						'gltf' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_gltf_entity( $context->dom, $context->scene, $context->assets, $context->entity, (int) ( $context->config['scene_id'] ?? 0 ) );
						},
						'pawn' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_pawn_entity( $context->dom, $context->scene, $context->assets, $context->entity, $context->config );
						},
						'primitive' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_primitive_plane_entity( $context->dom, $context->scene, $context->assets, $context->entity );
						},
						'teleport' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_teleport_point_entity( $context->dom, $context->scene, $context->entity );
						},
					]
				),
				new VRodos_Compiler_Media_Audio_Text_POI_Renderer(
					[
						'audio' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_audio_entity( $context->dom, $context->scene, $context->assets, $context->entity );
						},
						'media' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_media_entity( $context->dom, $context->scene, $context->assets, $context->entity );
						},
						'text' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_3d_text_entity( $context->dom, $context->scene, $context->entity );
						},
						'poi-imagetext' => function ( VRodos_Compiler_Entity_Render_Context $context ): void {
							$this->render_poi_imagetext_entity( $context->dom, $context->scene, $context->assets, $context->entity );
						},
					]
				),
				new VRodos_Compiler_Assessment_Renderer(
					function ( VRodos_Compiler_Entity_Render_Context $context ): void {
						if ( $this->is_immerse_project( (int) ( $context->config['project_id'] ?? 0 ) ) ) {
							$this->append_immerse_assessment_entity( $context->dom, $context->scene, $context->assets, $context->entity );
						}
					}
				),
			]
		);
	}

	public function configure( string $plugin_path_url, bool $is_hover_enabled, bool $adaptive_desktop_sources = false, string $desktop_profile_slot = 'high' ): void {
		$this->plugin_path_url = $plugin_path_url;
		$this->isHoverEnabled = $is_hover_enabled;
		$this->adaptive_desktop_sources = $adaptive_desktop_sources;
		$this->desktop_profile_slot = in_array( $desktop_profile_slot, [ 'custom', 'low', 'medium', 'high' ], true ) ? $desktop_profile_slot : 'high';
	}

	public function reset_compile_diagnostics(): void {
		$this->diagnostic_asset_refs      = [];
		$this->diagnostic_asset_entries   = [];
		$this->diagnostic_warning_keys    = [];
		$this->diagnostic_warnings        = [];
		$this->diagnostic_notes           = [];
		$this->diagnostic_category_counts = [];
		$this->diagnostic_load_phases     = [];
		$this->critical_gltf_asset_dom_ids = [];
		$this->surface_image_asset_ids    = [];
		$this->diagnostic_object_count    = 0;
		$this->diagnostic_collider_count  = 0;
	}

	private function normalize_url( $url ) {
		return call_user_func( $this->normalize_url, $url );
	}

	private function runtime_image_url( string $relative ): string {
		return $this->runtime_assets->runtime_image_url( $relative );
	}

	private function track_runtime_asset( string $type, string $url, string $context ): void {
		$url = trim( $url );
		if ( '' === $url ) {
			return;
		}

		$key = $type . '|' . $url;
		if ( ! isset( $this->diagnostic_asset_refs[ $key ] ) ) {
			$this->diagnostic_asset_refs[ $key ] = [
				'type'     => $type,
				'url'      => $url,
				'contexts' => [],
			];
		}
		$this->diagnostic_asset_refs[ $key ]['contexts'][] = $context;

		if ( isset( $this->diagnostic_asset_entries[ $key ] ) ) {
			$this->diagnostic_asset_entries[ $key ]['contexts'][] = $context;
			return;
		}

		$size = $this->resolve_local_asset_size( $url );
		$this->diagnostic_asset_entries[ $key ] = [
			'type'      => $type,
			'url'       => $url,
			'sizeBytes' => $size,
			'sizeLabel' => null !== $size ? $this->format_bytes( $size ) : null,
			'contexts'  => [ $context ],
		];

		$this->maybe_add_asset_size_warning( $type, $url, $size, $context );
	}

	private function annotate_runtime_asset_entry( string $type, string $url, array $attributes ): void {
		$key = trim( $type ) . '|' . trim( $url );
		if ( ! isset( $this->diagnostic_asset_entries[ $key ] ) ) {
			return;
		}

		$this->diagnostic_asset_entries[ $key ] = array_merge( $this->diagnostic_asset_entries[ $key ], $attributes );
	}

	private function resolve_local_asset_size( string $url ): ?int {
		$path = wp_parse_url( $url, PHP_URL_PATH );
		if ( ! is_string( $path ) || '' === $path ) {
			return null;
		}

		$path       = rawurldecode( $path );
		$candidates = [];
		if ( defined( 'ABSPATH' ) ) {
			$candidates[] = trailingslashit( ABSPATH ) . ltrim( $path, '/\\' );
			$home_path    = wp_parse_url( home_url( '/' ), PHP_URL_PATH );
			if ( is_string( $home_path ) && '' !== $home_path && 0 === strpos( $path, $home_path ) ) {
				$candidates[] = trailingslashit( ABSPATH ) . ltrim( substr( $path, strlen( $home_path ) ), '/\\' );
			}
		}

		foreach ( array_unique( $candidates ) as $candidate ) {
			if ( is_file( $candidate ) && is_readable( $candidate ) ) {
				$size = filesize( $candidate );
				return false === $size ? null : (int) $size;
			}
		}

		return null;
	}

	private function maybe_add_asset_size_warning( string $type, string $url, ?int $size, string $context ): void {
		if ( null === $size ) {
			return;
		}

		$is_model = in_array( $type, [ 'gltf', 'gltf-inline', 'audio-model' ], true );
		$is_image = in_array( $type, [ 'image', 'video-poster', 'poi-image' ], true );
		$limit = $is_model ? 20 * 1024 * 1024 : ( $is_image ? 2 * 1024 * 1024 : 0 );
		if ( $limit <= 0 || $size <= $limit ) {
			return;
		}

		$this->add_diagnostic_warning(
			'large-asset|' . $type . '|' . $url,
			sprintf(
				'Large %s asset (%s) in %s: %s. Consider mesh/texture optimization, Meshopt/Draco where appropriate, and KTX2 texture compression.',
				$type,
				$this->format_bytes( $size ),
				$context,
				$url
			)
		);
	}

	private function is_image_texture_url( string $url ): bool {
		$url = trim( $url );
		if ( '' === $url ) {
			return false;
		}

		$lower_url = strtolower( $url );
		if ( str_starts_with( $lower_url, 'data:image/' ) ) {
			return true;
		}
		if ( str_starts_with( $lower_url, 'data:' ) ) {
			return false;
		}

		$path = wp_parse_url( $url, PHP_URL_PATH );
		if ( ! is_string( $path ) || '' === $path ) {
			$path = $url;
		}

		$path = rawurldecode( $path );
		$type = wp_check_filetype( $path );
		$mime = (string) ( $type['type'] ?? '' );
		if ( str_starts_with( strtolower( $mime ), 'image/' ) ) {
			return true;
		}

		return in_array(
			strtolower( pathinfo( $path, PATHINFO_EXTENSION ) ),
			[ 'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg' ],
			true
		);
	}

	private function resolve_video_poster_url( $obj, string $uuid ): string {
		$context    = 'video:' . ( '' !== $uuid ? $uuid : 'unnamed' );
		$poster_url = $this->normalize_url( (string) ( $obj->screenshot_path ?? '' ) );

		if ( '' !== $poster_url && ! $this->is_image_texture_url( $poster_url ) ) {
			$this->add_diagnostic_warning(
				'invalid-video-poster|' . $context . '|' . $poster_url,
				sprintf(
					'Skipped video poster for %s because the URL is not an image texture: %s.',
					$context,
					$poster_url
				)
			);
			$poster_url = '';
		}

		if ( '' !== $poster_url || empty( $obj->asset_id ) ) {
			return $poster_url;
		}

		$immerse_url = (string) get_post_meta( (int) $obj->asset_id, '_immerse_original_url', true );
		if ( '' !== trim( $immerse_url ) ) {
			$immerse_url = $this->normalize_url( $immerse_url );
			if ( $this->is_image_texture_url( $immerse_url ) ) {
				return $immerse_url;
			}
		}

		return '';
	}

	private function add_diagnostic_warning( string $key, string $message ): void {
		if ( isset( $this->diagnostic_warning_keys[ $key ] ) ) {
			return;
		}

		$this->diagnostic_warning_keys[ $key ] = true;
		$this->diagnostic_warnings[]          = $message;
	}

	private function format_bytes( int $bytes ): string {
		if ( $bytes >= 1024 * 1024 ) {
			return round( $bytes / ( 1024 * 1024 ), 1 ) . ' MB';
		}

		if ( $bytes >= 1024 ) {
			return round( $bytes / 1024, 1 ) . ' KB';
		}

		return $bytes . ' B';
	}

	private function load_phase_label( string $phase ): string {
		return self::GLTF_LOAD_PHASE_LAZY === $phase ? 'lazy' : 'critical';
	}

	private function set_load_phase_stat( string $phase ): void {
		$phase = $this->load_phase_label( $phase );
		$this->diagnostic_load_phases[ $phase ] = ( $this->diagnostic_load_phases[ $phase ] ?? 0 ) + 1;
	}

	private function extract_vector3( $value ): ?array {
		if ( is_object( $value ) ) {
			$value = [
				$value->x ?? null,
				$value->y ?? null,
				$value->z ?? null,
			];
		}

		if ( ! is_array( $value ) || count( $value ) < 3 ) {
			return null;
		}

		$vector = [];
		for ( $index = 0; $index < 3; $index++ ) {
			if ( ! is_numeric( $value[ $index ] ) ) {
				return null;
			}
			$vector[] = (float) $value[ $index ];
		}

		return $vector;
	}

	private function extract_camera_position( $objects ): array {
		if ( ! is_object( $objects ) || empty( $objects->avatarCamera ) || ! is_object( $objects->avatarCamera ) ) {
			return [ 0.0, 1.6, 0.0 ];
		}

		return $this->extract_vector3( $objects->avatarCamera->position ?? null ) ?: [ 0.0, 1.6, 0.0 ];
	}

	private function object_distance_to_camera( $obj ): ?float {
		$position = $this->extract_vector3( $obj->position ?? null );
		if ( null === $position ) {
			return null;
		}

		$dx = $position[0] - $this->compile_camera_position[0];
		$dy = $position[1] - $this->compile_camera_position[1];
		$dz = $position[2] - $this->compile_camera_position[2];

		return sqrt( $dx * $dx + $dy * $dy + $dz * $dz );
	}

	private function resolve_gltf_load_plan( $obj, string $glb_url, ?int $size_bytes ): array {
		$cat      = sanitize_title( (string) ( $obj->category_slug ?? $obj->category_name ?? '' ) );
		$distance = $this->object_distance_to_camera( $obj );
		$priority = 500;
		$phase    = self::GLTF_LOAD_PHASE_LAZY;
		$reason   = 'deferred optional asset';

		if ( in_array( $cat, self::CRITICAL_GLTF_CATEGORIES, true ) ) {
			$phase    = self::GLTF_LOAD_PHASE_CRITICAL;
			$priority = 10;
			$reason   = 'navigation or collision shell';
		} elseif ( null !== $distance && $distance <= self::NEAR_GLTF_DISTANCE_METERS ) {
			$phase    = self::GLTF_LOAD_PHASE_CRITICAL;
			$priority = 50 + (int) round( $distance );
			$reason   = 'near initial camera';
		} elseif ( in_array( $cat, VRodos_Compiler_Entity_Policy::INTERACTIVE_GLTF_CATEGORIES, true ) && null !== $distance && $distance <= self::INTERACTIVE_GLTF_DISTANCE_METERS ) {
			$phase    = self::GLTF_LOAD_PHASE_CRITICAL;
			$priority = 120 + (int) round( $distance );
			$reason   = 'near interaction target';
		} elseif ( null !== $size_bytes && $size_bytes <= self::SMALL_GLTF_ASSET_BYTES ) {
			$priority = 250 + ( null !== $distance ? min( 200, (int) round( $distance ) ) : 100 );
			$reason   = 'small deferred asset';
		} else {
			$priority = 400 + ( null !== $distance ? min( 300, (int) round( $distance ) ) : 150 );
		}

		$this->set_load_phase_stat( $phase );

		return [
			'phase'     => $phase,
			'priority'  => $priority,
			'distance'  => $distance,
			'reason'    => $reason,
			'sizeBytes' => $size_bytes,
			'url'       => $glb_url,
		];
	}

	private function apply_gltf_load_plan_attributes( DOMElement $entity, array $load_plan ): void {
		$entity->setAttribute( 'data-vrodos-load-phase', $this->load_phase_label( (string) $load_plan['phase'] ) );
		$entity->setAttribute( 'data-vrodos-load-priority', (string) (int) $load_plan['priority'] );
		$entity->setAttribute( 'data-vrodos-load-reason', $this->sanitize_text_attr( (string) $load_plan['reason'] ) );

		if ( null !== $load_plan['distance'] ) {
			$entity->setAttribute( 'data-vrodos-load-distance', number_format( (float) $load_plan['distance'], 2, '.', '' ) );
		}

		if ( null !== $load_plan['sizeBytes'] ) {
			$entity->setAttribute( 'data-vrodos-asset-size-bytes', (string) (int) $load_plan['sizeBytes'] );
			$entity->setAttribute( 'data-vrodos-asset-size-label', $this->format_bytes( (int) $load_plan['sizeBytes'] ) );
		}
	}

	private function apply_compiled_gltf_source(
		DOMDocument $dom,
		?DOMElement $assets,
		DOMElement $entity,
		$obj,
		string $glb_url,
		string $asset_dom_id,
		string $asset_type,
		string $context
	): array {
		$glb_url      = $this->normalize_url( $glb_url );
		$asset_dom_id = sanitize_key( $asset_dom_id );
		$profile_urls = is_object( $obj->desktop_profile_glb_urls ?? null )
			? get_object_vars( $obj->desktop_profile_glb_urls )
			: [];
		if ( $profile_urls && ! $this->adaptive_desktop_sources ) {
			$glb_url = $this->normalize_url( (string) ( $profile_urls[ $this->desktop_profile_slot ] ?? $profile_urls['high'] ?? reset( $profile_urls ) ) );
			$profile_urls = [];
		}
		if ( '' === $glb_url || '' === $asset_dom_id ) {
			return [];
		}
		if ( ! empty( $obj->vrodosDiaryDeferred ) ) {
			$entity->setAttribute( 'data-vrodos-diary-src', $glb_url );
			$this->track_runtime_asset( $asset_type, $glb_url, $context );
			foreach ( $profile_urls as $slot => $url ) {
				$url = $this->normalize_url( (string) $url );
				$entity->setAttribute( 'data-vrodos-diary-src-' . $slot, $url );
				$this->track_runtime_asset( $asset_type . '-' . $slot, $url, $context . ':' . $slot );
			}
			return [];
		}

		$glb_size_bytes = $this->resolve_local_asset_size( $glb_url );
		$load_plan      = $this->resolve_gltf_load_plan( $obj, $glb_url, $glb_size_bytes );
		$this->track_runtime_asset( $asset_type, $glb_url, $context );
		$this->annotate_runtime_asset_entry(
			$asset_type,
			$glb_url,
			[
				'loadPhase'    => $this->load_phase_label( (string) $load_plan['phase'] ),
				'loadPriority' => (int) $load_plan['priority'],
				'loadDistance' => null !== $load_plan['distance'] ? round( (float) $load_plan['distance'], 2 ) : null,
				'loadReason'   => (string) $load_plan['reason'],
			]
		);

		$this->apply_gltf_load_plan_attributes( $entity, $load_plan );
		if ( ! empty( $obj->asset_id ) ) {
			$entity->setAttribute( 'data-vrodos-asset-id', (string) absint( $obj->asset_id ) );
		}
		if ( $profile_urls ) {
			if ( self::GLTF_LOAD_PHASE_CRITICAL === $load_plan['phase'] && $assets instanceof DOMElement ) {
				$asset_item = $dom->createElement( 'a-asset-item' );
				$asset_item->setAttribute( 'id', $asset_dom_id );
				$asset_item->setAttribute( 'src', $this->normalize_url( (string) ( $profile_urls['high'] ?? reset( $profile_urls ) ) ) );
				$asset_item->setAttribute( 'response-type', 'arraybuffer' );
				$asset_item->setAttribute( 'crossorigin', 'anonymous' );
				$asset_item->setAttribute( 'data-vrodos-profile-asset', 'true' );
				$asset_item->setAttribute( 'data-vrodos-critical', 'true' );
				$asset_item->setAttribute( 'data-vrodos-critical-role', $this->sanitize_text_attr( (string) $load_plan['reason'] ) );
				$asset_item->setAttribute( 'data-vrodos-load-phase', self::GLTF_LOAD_PHASE_CRITICAL );
				$asset_item->setAttribute( 'data-vrodos-load-priority', (string) (int) $load_plan['priority'] );
				foreach ( [ 'low', 'medium', 'high' ] as $slot ) {
					$url = $this->normalize_url( (string) ( $profile_urls[ $slot ] ?? '' ) );
					if ( '' === $url ) {
						continue;
					}
					$asset_item->setAttribute( 'data-vrodos-profile-src-' . $slot, $url );
					$size = $this->resolve_local_asset_size( $url );
					if ( null !== $size ) {
						$asset_item->setAttribute( 'data-vrodos-profile-size-' . $slot, (string) $size );
					}
				}
				$assets->appendChild( $asset_item );
				$entity->setAttribute( 'gltf-model', '#' . $asset_dom_id );
				return $load_plan;
			}
			foreach ( [ 'low', 'medium', 'high' ] as $slot ) {
				$url = $this->normalize_url( (string) ( $profile_urls[ $slot ] ?? '' ) );
				if ( '' === $url ) {
					continue;
				}
				$entity->setAttribute( 'data-vrodos-profile-gltf-' . $slot, $url );
				$this->track_runtime_asset( $asset_type . '-' . $slot, $url, $context . ':' . $slot );
			}
			$entity->setAttribute( 'data-vrodos-profile-gltf', 'true' );
			$entity->setAttribute( 'data-vrodos-lazy-state', self::GLTF_LOAD_PHASE_LAZY === $load_plan['phase'] ? 'queued' : 'critical' );
			return $load_plan;
		}

		if ( self::GLTF_LOAD_PHASE_CRITICAL === $load_plan['phase'] && $assets instanceof DOMElement ) {
			if ( isset( $this->critical_gltf_asset_dom_ids[ $glb_url ] ) ) {
				$entity->setAttribute( 'gltf-model', '#' . $this->critical_gltf_asset_dom_ids[ $glb_url ] );
				$entity->setAttribute( 'data-vrodos-deduped-gltf-asset', 'true' );
				return $load_plan;
			}

			$asset_item = $dom->createElement( 'a-asset-item' );
			$asset_item->setAttribute( 'id', $asset_dom_id );
			$asset_item->setAttribute( 'src', $glb_url );
			$asset_item->setAttribute( 'response-type', 'arraybuffer' );
			$asset_item->setAttribute( 'crossorigin', 'anonymous' );
			$asset_item->setAttribute( 'data-vrodos-load-phase', self::GLTF_LOAD_PHASE_CRITICAL );
			$asset_item->setAttribute( 'data-vrodos-load-priority', (string) (int) $load_plan['priority'] );
			$asset_item->setAttribute( 'data-vrodos-critical', 'true' );
			$asset_item->setAttribute( 'data-vrodos-critical-role', $this->sanitize_text_attr( (string) $load_plan['reason'] ) );
			if ( null !== $load_plan['sizeBytes'] ) {
				$asset_item->setAttribute( 'data-vrodos-asset-size-bytes', (string) (int) $load_plan['sizeBytes'] );
				$asset_item->setAttribute( 'data-vrodos-asset-size-label', $this->format_bytes( (int) $load_plan['sizeBytes'] ) );
			}
			$assets->appendChild( $asset_item );
			$this->critical_gltf_asset_dom_ids[ $glb_url ] = $asset_dom_id;
			$entity->setAttribute( 'gltf-model', '#' . $asset_dom_id );
		} else {
			$entity->setAttribute( 'data-vrodos-lazy-gltf-src', 'url(' . $glb_url . ')' );
			$entity->setAttribute( 'data-vrodos-lazy-state', 'queued' );
		}

		return $load_plan;
	}

	public function build_compile_diagnostics( DOMDocument $dom ): array {
		foreach ( $this->diagnostic_asset_refs as $asset ) {
			$type = $asset['type'];
			if ( ! in_array( $type, [ 'gltf', 'gltf-inline', 'audio-model', 'image', 'poi-image', 'video-poster' ], true ) ) {
				continue;
			}

			$contexts = array_values( array_unique( $asset['contexts'] ) );
			if ( count( $contexts ) > 1 ) {
				$this->add_diagnostic_warning(
					'duplicate-asset|' . $type . '|' . $asset['url'],
					sprintf(
						'Duplicate %s asset URL is referenced %d times: %s.',
						$type,
						count( $contexts ),
						$asset['url']
					)
				);
			}
		}

		$xpath = new DOMXPath( $dom );
		$metrics = [
			'objects'              => $this->diagnostic_object_count,
			'categories'           => $this->diagnostic_category_counts,
			'gltfModelElements'    => $xpath->query( '//*[@gltf-model]' )->length,
			'lazyGltfElements'     => $xpath->query( '//*[@data-vrodos-lazy-gltf-src]' )->length,
			'assetItems'           => $dom->getElementsByTagName( 'a-asset-item' )->length,
			'images'               => $dom->getElementsByTagName( 'img' )->length,
			'videos'               => $dom->getElementsByTagName( 'video' )->length,
			'raycastableElements'  => $xpath->query( '//*[contains(concat(" ", normalize-space(@class), " "), " raycastable ")]' )->length,
			'shadowAttributes'        => $xpath->query( '//*[@shadow]' )->length,
			'shadowRoleAttributes'    => $xpath->query( '//*[@data-vrodos-shadow-role]' )->length,
			'authoredWorldContainers' => $xpath->query( '//*[@data-vrodos-authored-world]' )->length,
			'clearFrustumElements'    => $xpath->query( '//*[@clear-frustum-culling]' )->length,
			'playerColliders'         => $this->diagnostic_collider_count,
			'gltfLoadPhases'          => $this->diagnostic_load_phases,
		];

		if ( $metrics['clearFrustumElements'] > 0 ) {
			$this->diagnostic_notes[] = sprintf(
				'%d entities use clear-frustum-culling. It no longer forces shadow participation; runtime lighting profiles decide cast/receive shadows.',
				$metrics['clearFrustumElements']
			);
		}

		$total_gltf_entities = (int) $metrics['gltfModelElements'] + (int) $metrics['lazyGltfElements'];
		if ( $total_gltf_entities > 8 || $metrics['assetItems'] > 8 ) {
			$this->diagnostic_notes[] = 'Scene has many GLTF/model entries. Compare profiler draw calls and consider asset merging or instancing for repeated static props.';
		}

		if ( $metrics['lazyGltfElements'] > 0 ) {
			$this->diagnostic_notes[] = sprintf(
				'%d GLB entities are deferred to the progressive runtime loader so first render waits only for critical navigation, collision, and nearby scene assets.',
				$metrics['lazyGltfElements']
			);
		}

		$asset_entries = array_map(
			static function ( array $asset ): array {
				if ( isset( $asset['contexts'] ) && is_array( $asset['contexts'] ) ) {
					$asset['contexts'] = array_values( array_unique( array_filter( array_map( 'strval', $asset['contexts'] ) ) ) );
				}
				return $asset;
			},
			array_values( $this->diagnostic_asset_entries )
		);

		return [
			'schemaVersion' => 1,
			'metrics'       => $metrics,
			'assets'        => $asset_entries,
			'warnings'      => $this->diagnostic_warnings,
			'notes'         => array_values( array_unique( $this->diagnostic_notes ) ),
		];
	}

	private function is_immerse_project( int $project_id ): bool {
		return $this->scene_repository->is_immerse_project( $project_id );
	}
	private function sanitize_text_attr( $value ): string {
		$value = (string) ( $value ?? '' );
		$value = $this->decode_display_text( $value );
		$value = wp_strip_all_tags( $value );
		$value = str_replace( [ "\r", "\n", ';' ], [ ' ', ' ', ',' ], $value );
		return trim( $value );
	}

	private function sanitize_multiline_text_attr( $value ): string {
		$value = (string) ( $value ?? '' );
		$value = $this->decode_display_text( $value );
		$value = wp_strip_all_tags( $value );
		$value = str_replace( [ "\r\n", "\r" ], "\n", $value );
		$value = preg_replace( "/[ \t]+/", ' ', $value ) ?? $value;
		$value = preg_replace( "/\n{3,}/", "\n\n", $value ) ?? $value;
		$value = str_replace( ';', ',', $value );
		$value = trim( $value );

		if ( function_exists( 'mb_substr' ) ) {
			return mb_substr( $value, 0, 2000 );
		}

		return substr( $value, 0, 2000 );
	}

	private function decode_display_text( string $value ): string {
		$text = trim( $value );
		if ( $text === '' ) {
			return '';
		}

		for ( $i = 0; $i < 2 && preg_match( '/%[0-9a-fA-F]{2}/', $text ); $i++ ) {
			$decoded = rawurldecode( $text );
			if ( ! is_string( $decoded ) || $decoded === '' || $decoded === $text ) {
				break;
			}

			$text = $decoded;
		}

		$text = html_entity_decode( $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' );

		for ( $i = 0; $i < 3 && preg_match( '/(?:\\\\+u|u)[0-9a-fA-F]{4}/', $text ); $i++ ) {
			$decoded = preg_replace_callback(
				'/(?:\\\\+u|u)([0-9a-fA-F]{4})/',
				static function ( array $matches ): string {
					return mb_convert_encoding( pack( 'H*', strtolower( $matches[1] ) ), 'UTF-8', 'UCS-2BE' );
				},
				$text
			);

			if ( ! is_string( $decoded ) || $decoded === '' || $decoded === $text ) {
				break;
			}

			$text = $decoded;
		}

		return $text;
	}

	private function append_immerse_assessment_entity( DOMDocument $dom, DOMElement $ascene, DOMElement $assets, $contentObject ): void {
		$assessment_title   = $this->sanitize_text_attr( (string) ( $contentObject->assessment_title ?? 'Assessment' ) );
		$assessment_type    = $this->sanitize_text_attr( (string) ( $contentObject->assessment_type ?? '' ) );
		$assessment_group   = $this->sanitize_text_attr( (string) ( $contentObject->assessment_group ?? '' ) );
		$assessment_content = (string) ( $contentObject->assessment_content ?? '' );
		$assessment_levels  = (string) ( $contentObject->assessment_levels ?? '' );
		$assessment_source  = $this->sanitize_text_attr( (string) ( $contentObject->assessment_source_id ?? '' ) );
		$asset_id           = absint( $contentObject->asset_id ?? 0 );
		$scene_object_id    = $this->sanitize_text_attr( (string) ( $contentObject->name ?? $contentObject->uuid ?? '' ) );
		$is_supported       = (string) ( $contentObject->assessment_supported ?? 'false' );
		$uuid               = $contentObject->uuid ?? wp_generate_uuid4();

		$anchor = $dom->createElement( 'a-entity' );
		$this->setAffineTransformations( $anchor, $contentObject );

		$model = $dom->createElement( 'a-entity' );
		$this->apply_compiled_gltf_source(
			$dom,
			$assets,
			$model,
			$contentObject,
			VRodos_Path_Manager::model_url( 'runtime/assessment-web.glb' ),
			'assessment_' . $uuid,
			'gltf-inline',
			'assessment:' . $uuid
		);
		$model->setAttribute( 'rotation', '-90 0 0' );
		$model->setAttribute( 'class', 'raycastable hideable non-vr' );
		$model->setAttribute( 'highlight', 'assessment_' . $uuid );
		$this->apply_compiled_collision_attributes( $model, $contentObject, 'assessment-model' );
		if ( $this->isHoverEnabled ) {
			$model->setAttribute( 'vrodos-door-indicator', '' );
		}
		$model->setAttribute( 'vrodos-shared-model-textures', '' );
		$model->setAttribute( 'immerse-assessment-launcher', '' );
		$model->setAttribute( 'id', 'vrodos-assessment-' . sanitize_html_class( (string) $uuid ) );
		$this->set_world_lighting_attributes( $model, $this->flat_media_shadow_role() );
		$model->setAttribute( 'data-assessment-title', $assessment_title );
		$model->setAttribute( 'data-assessment-type', $assessment_type );
		$model->setAttribute( 'data-assessment-group', $assessment_group );
		$model->setAttribute( 'data-assessment-content', $assessment_content );
		$model->setAttribute( 'data-assessment-levels', $assessment_levels );
		$model->setAttribute( 'data-assessment-supported', $is_supported );
		$model->setAttribute( 'data-assessment-asset-id', (string) $asset_id );
		$model->setAttribute( 'data-assessment-source-id', $assessment_source );
		$model->setAttribute( 'data-vrodos-project-id', (string) absint( $this->current_project_id ) );
		$model->setAttribute( 'data-vrodos-scene-id', (string) absint( $this->current_scene_id ) );
		$model->setAttribute( 'data-vrodos-scene-title', $this->sanitize_text_attr( (string) get_the_title( absint( $this->current_scene_id ) ) ) );
		$model->setAttribute( 'data-vrodos-scene-object-id', $scene_object_id );

		$anchor->appendChild( $model );
		$ascene->appendChild( $anchor );
	}

	private function apply_immerse_cefr_gating_attributes( DOMElement $element, $contentObject ): void {
		$is_attachment = strtolower( trim( (string) ( $contentObject->immerse_object_type ?? '' ) ) ) === 'attachment';
		$cefr_levels   = trim( (string) ( $contentObject->immerse_cefr_levels ?? '' ) );

		if ( ! $is_attachment || $cefr_levels === '' ) {
			return;
		}

		$element->setAttribute( 'data-immerse-cefr-levels', $cefr_levels );
		$element->setAttribute( 'immerse-cefr-asset', '' );
	}

	public function markDelayedRevealEntities( DOMDocument $dom ) {
		$xpath          = new DOMXPath( $dom );
		$hideable_nodes = $xpath->query( "//*[contains(concat(' ', normalize-space(@class), ' '), ' hideable ')]" );

		if ( ! $hideable_nodes ) {
			return;
		}

		foreach ( $hideable_nodes as $node ) {
			if ( ! $node instanceof DOMElement ) {
				continue;
			}

			for ( $parent = $node->parentNode; $parent; $parent = $parent->parentNode ) {
				if ( $parent instanceof DOMElement && strtolower( $parent->tagName ) === 'template' ) {
					continue 2;
				}
			}

			$visible_attr = strtolower( trim( $node->getAttribute( 'visible' ) ) );
			if ( $node->hasAttribute( 'visible' ) && $visible_attr === 'false' ) {
				continue;
			}

			$node->setAttribute( 'visible', 'false' );
			$node->setAttribute( 'data-vrodos-delayed-reveal', 'true' );
		}
	}

	private function setAffineTransformations( $entity, $contentObject, bool $preserve_editor_rotation = false ) {
		VRodos_Compiler_AFrame_DOM_Helper::apply_transform( $entity, $contentObject, $preserve_editor_rotation );
	}

	private function apply_model_origin( DOMElement $entity, $content_object ): void {
		if ( isset( $content_object->vrodosCollisionBounds['center'] ) ) {
			$entity->setAttribute( 'data-vrodos-source-center', implode( ' ', $content_object->vrodosCollisionBounds['center'] ) );
		}
		if ( 'bounds-center' === (string) ( $content_object->vrodosAssetOriginMode ?? '' ) ) {
			$entity->setAttribute( 'vrodos-model-origin', 'bounds-center' );
		}
	}

	private function colorRGB2Hex( $colorRGB ) {
		if ( ! is_array( $colorRGB ) || count( $colorRGB ) < 3 ) {
			return '#ffffff';
		}
		return sprintf( '#%02x%02x%02x', 255 * $colorRGB[0], 255 * $colorRGB[1], 255 * $colorRGB[2] );
	}

	private function setMaterial( &$material, $contentObject ) {
		if ( isset( $contentObject->color ) ) {
			$color     = ltrim( $contentObject->color, '#' );
			$material .= 'color:#' . $color . ';';
		}
		if ( isset( $contentObject->emissive ) ) {
			$emissive  = ltrim( $contentObject->emissive, '#' );
			$material .= 'emissive:#' . $emissive . ';';
		}
		if ( isset( $contentObject->emissiveIntensity ) ) {
			$material .= 'emissiveIntensity:' . $contentObject->emissiveIntensity . ';';
		}
		if ( isset( $contentObject->roughness ) ) {
			$material .= 'roughness:' . $contentObject->roughness . ';';
		}
		if ( isset( $contentObject->metalness ) ) {
			$material .= 'metalness:' . $contentObject->metalness . ';';
		}
		if ( isset( $contentObject->videoTextureSrc ) ) {
			$material .= 'src:url(' . $this->normalize_url( $contentObject->videoTextureSrc ) . ');';
		}
		if ( isset( $contentObject->videoTextureRepeatX ) ) {
			$material .= 'repeat:' . $contentObject->videoTextureRepeatX . ' ' . $contentObject->videoTextureRepeatY . ';';
		}
	}

	private function normalize_shadow_role( string $role ): string {
		return in_array( $role, [ 'caster-receiver', 'receiver', 'none' ], true ) ? $role : 'caster-receiver';
	}

	private function should_suppress_flat_media_shadow_casting( array $scene_settings ): bool {
		$profile = (string) ( $scene_settings['vrRuntimeProfile'] ?? 'desktop' );
		if ( ! in_array( $profile, [ 'desktop', 'pc-rendered-vr' ], true ) ) {
			return true;
		}

		$value = $scene_settings['flatMediaShadowCasting'] ?? '1';
		return ! ( true === $value || 'true' === $value || '1' === (string) $value || 1 === $value );
	}

	private function should_use_flat_media_materials( array $scene_settings ): bool {
		$profile = (string) ( $scene_settings['vrRuntimeProfile'] ?? 'desktop' );
		return ! in_array( $profile, [ 'desktop', 'pc-rendered-vr' ], true );
	}

	private function flat_media_shadow_role(): string {
		return $this->suppress_flat_media_shadow_casting ? 'receiver' : 'caster-receiver';
	}

	private function normalize_authored_shadow_role( $value ): string {
		$role = strtolower( trim( (string) ( $value ?? '' ) ) );
		return in_array( $role, [ 'auto', 'caster-receiver', 'receiver', 'none' ], true ) ? $role : 'auto';
	}

	private function normalize_authored_material_role( $value ): string {
		$role = strtolower( trim( (string) ( $value ?? '' ) ) );
		return in_array( $role, [ 'auto', 'terrain-matte', 'authored-pbr', 'wet-glossy' ], true ) ? $role : 'auto';
	}

	private function resolve_object_shadow_role( $obj, string $default_role = 'caster-receiver' ): string {
		$authored_role = 'auto';
		if ( is_object( $obj ) ) {
			if ( property_exists( $obj, 'vrodosShadowRole' ) ) {
				$authored_role = $this->normalize_authored_shadow_role( $obj->vrodosShadowRole );
			} elseif ( property_exists( $obj, 'shadowRole' ) ) {
				$authored_role = $this->normalize_authored_shadow_role( $obj->shadowRole );
			}
		}

		return 'auto' === $authored_role ? $this->normalize_shadow_role( $default_role ) : $this->normalize_shadow_role( $authored_role );
	}

	private function has_authored_shadow_role( $obj ): bool {
		if ( ! is_object( $obj ) ) {
			return false;
		}

		if ( property_exists( $obj, 'vrodosShadowRole' ) ) {
			return 'auto' !== $this->normalize_authored_shadow_role( $obj->vrodosShadowRole );
		}

		if ( property_exists( $obj, 'shadowRole' ) ) {
			return 'auto' !== $this->normalize_authored_shadow_role( $obj->shadowRole );
		}

		return false;
	}

	private function resolve_object_material_role( $obj ): string {
		if ( is_object( $obj ) ) {
			if ( property_exists( $obj, 'vrodosMaterialRole' ) ) {
				return $this->normalize_authored_material_role( $obj->vrodosMaterialRole );
			}
			if ( property_exists( $obj, 'materialRole' ) ) {
				return $this->normalize_authored_material_role( $obj->materialRole );
			}
		}

		return 'auto';
	}

	private function shadow_attribute_for_role( string $role ): string {
		switch ( $this->normalize_shadow_role( $role ) ) {
			case 'receiver':
				return 'cast: false; receive: true';
			case 'none':
				return 'cast: false; receive: false';
			default:
				return 'cast: true; receive: true';
		}
	}

	private function set_world_lighting_attributes( DOMElement $entity, string $shadow_role = 'caster-receiver' ): void {
		$shadow_role = $this->normalize_shadow_role( $shadow_role );
		VRodos_Compiler_AFrame_DOM_Helper::apply_world_lighting_attributes(
			$entity,
			$shadow_role,
			$this->shadow_attribute_for_role( $shadow_role )
		);
	}

	private function world_media_material( string $src, string $side = 'double', bool $transparent = true ): string {
		return VRodos_Compiler_AFrame_DOM_Helper::world_media_material( $src, $side, $transparent );
	}

	private function flat_media_material( string $src, string $side = 'double', bool $transparent = true ): string {
		return VRodos_Compiler_AFrame_DOM_Helper::flat_media_material( $src, $side, $transparent );
	}

	private function media_material( string $src, string $side = 'double', bool $transparent = true ): string {
		if ( $this->use_flat_media_materials ) {
			return $this->flat_media_material( $src, $side, $transparent );
		}

		return $this->world_media_material( $src, $side, $transparent );
	}

	private function is_compiled_collision_enabled( $obj ): bool {
		$source_category = is_object( $obj )
			? $this->normalize_runtime_category( (string) ( $obj->category_slug ?? $obj->category_name ?? '' ) )
			: '';
		$default_enabled = is_object( $obj ) && (
			in_array( $this->semantic_entity_category( $obj ), [ 'decoration', 'walkable-surface' ], true )
			|| 'primitive-plane' === $source_category
		);
		if ( is_object( $obj ) && property_exists( $obj, 'compiledCollisionEnabled' ) ) {
			$value = $obj->compiledCollisionEnabled;
			if ( is_bool( $value ) ) {
				return $value;
			}
			if ( null === $value || '' === trim( (string) $value ) ) {
				return $default_enabled;
			}

			$normalized = strtolower( trim( (string) $value ) );
			return ! in_array( $normalized, [ '0', 'false', 'no', 'off' ], true );
		}

		return $default_enabled;
	}

	private function semantic_entity_category( $obj ): string {
		if ( ! is_object( $obj ) ) {
			return '';
		}
		$category = $this->entity_policy->physical_category( $obj );
		if ( 'primitive-plane' !== $category ) {
			return $category;
		}

		$scene_role = $this->entity_policy->canonical_category( (string) ( $obj->sceneAssetRole ?? '' ) );
		return in_array( $scene_role, [ 'decoration', 'walkable-surface' ], true ) ? $scene_role : 'walkable-surface';
	}

	private function normalize_runtime_category( string $category ): string {
		return $this->entity_policy->canonical_category( $category );
	}

	private function append_class( DOMElement $entity, string $class_name ): void {
		VRodos_Compiler_AFrame_DOM_Helper::append_class( $entity, $class_name );
	}

	private function apply_compiled_collision_attributes( DOMElement $entity, $obj, string $source = 'mesh' ): void {
		if ( ! $this->is_compiled_collision_enabled( $obj ) ) {
			return;
		}

		$category = $this->semantic_entity_category( $obj );
		if ( 'box' === $this->entity_policy->collision_shape( $obj ) ) {
			$bounds = $obj->vrodosCollisionBounds ?? null;
			if ( ! VRodos_Asset_Collision_Bounds::valid( $bounds ) ) {
				throw new RuntimeException( '[VRodos] Decoration ' . ( $obj->name ?? '' ) . ' has no valid source collision bounds.' );
			}
			$center = $bounds['center'];
			if ( 'bounds-center' === ( $obj->vrodosAssetOriginMode ?? '' ) ) {
				$center = [ 0, 0, 0 ];
			}
			$size = array_map( static fn( $min, $max ) => max( 0.001, $max - $min ), $bounds['min'], $bounds['max'] );
			$collider = $entity->ownerDocument->createElement( 'a-entity' );
			VRodos_Compiler_AFrame_DOM_Helper::apply_collision_attributes( $collider, 'box', 'solid', $category, (string) ( $obj->uuid ?? '' ) );
			$collider->setAttribute( 'vrodos-box-collider', 'center: ' . implode( ' ', $center ) . '; size: ' . implode( ' ', $size ) );
			$entity->appendChild( $collider );
			$this->diagnostic_collider_count++;
			return;
		}
		$uuid     = $this->sanitize_text_attr( (string) ( $obj->uuid ?? $obj->name ?? '' ) );
		$role     = 'walkable-surface' === $category ? 'navmesh' : 'solid';
		$hidden_collision = 'collision-proxy' === $category;

		VRodos_Compiler_AFrame_DOM_Helper::apply_collision_attributes(
			$entity,
			$source,
			$role,
			$category,
			$uuid,
			$hidden_collision,
			$hidden_collision ? $this->shadow_attribute_for_role( 'none' ) : ''
		);

		$this->diagnostic_collider_count++;
	}


	private function includeDoorFunctionality( $a_entity, $door_link ) {
		// Use a relative path for the baked HTML door link so it works across IPs/localhost without CORS.
		$a_entity->setAttribute( 'door-listener', VRodos_Runtime_Target_Plan::master_filename( (int) $door_link, $this->runtime_profile, $this->automatic_build ) );
	}


	public function get_or_create_assets_container( DOMDocument $dom, DOMElement $ascene ): DOMElement {
		return VRodos_Compiler_AFrame_DOM_Helper::get_or_create_assets_container( $dom, $ascene );
	}

	public function get_or_create_authored_world_container( DOMDocument $dom, DOMElement $ascene ): DOMElement {
		$existing = $dom->getElementById( 'vrodos-authored-world' );
		if ( $existing instanceof DOMElement ) {
			$existing->setAttribute( 'data-vrodos-authored-world', 'true' );
			return $existing;
		}

		$container = $dom->createElement( 'a-entity' );
		$container->setAttribute( 'id', 'vrodos-authored-world' );
		$container->setAttribute( 'data-vrodos-authored-world', 'true' );
		$ascene->appendChild( $container );

		return $container;
	}

	/**
	 * Modularized Object Renderer
	 */
	public function render_scene_objects( $dom, $ascene, $assets, $objects, $project_id, $scene_id, $config = [] ) {
		$this->reset_compile_diagnostics();
		$this->teleport_order = 0;
		$this->current_project_id = absint( $project_id );
		$this->current_scene_id = absint( $scene_id );
		$this->compile_camera_position = $this->extract_camera_position( $objects );
		$scene_settings = is_array( $config['scene_settings'] ?? null ) ? $config['scene_settings'] : [];
		$render_container = $config['container'] ?? $ascene;
		if ( ! $render_container instanceof DOMElement ) {
			$render_container = $ascene;
		}
		$this->suppress_flat_media_shadow_casting = $this->should_suppress_flat_media_shadow_casting( $scene_settings );
		$this->use_flat_media_materials = $this->should_use_flat_media_materials( $scene_settings );
		$this->runtime_profile = (string) ( $scene_settings['vrRuntimeProfile'] ?? 'desktop' );
		$this->automatic_build = 'automatic' === (string) ( $config['buildTarget'] ?? 'desktop' );
		foreach ( $objects as $object_key => $obj ) {
			if ( ! is_object( $obj ) ) {
				continue;
			}
			$category = trim( (string) ( $obj->category_slug ?? $obj->category_name ?? '' ) );
			if ( '' === $category ) {
				continue;
			}
			if ( ! $this->entity_policy->is_normalized( $obj ) ) {
				$obj = $this->entity_policy->normalize( $obj, $this->current_scene_id, (string) $object_key );
			}

			$this->render_scene_object( $dom, $render_container, $assets, $obj, array_merge( $config, [
				'project_id' => $project_id,
				'scene_id'   => $scene_id
			] ) );
		}
	}

	public function render_diary_templates( DOMDocument $dom, DOMElement $ascene, DOMElement $assets, object $models, array $timed_ids, array $config ): void {
		$timed = array_fill_keys( $timed_ids, true );
		$config['scene_id'] = $this->current_scene_id;
		$config['project_id'] = $this->current_project_id;
		foreach ( get_object_vars( $models ) as $id => $model ) {
			$template = $dom->createElement( 'template' );
			$template->setAttribute( 'data-vrodos-diary-model', (string) $id );
			if ( isset( $timed[ $id ] ) ) {
				$template->setAttribute( 'data-vrodos-diary-timed', 'true' );
			}
			$model = clone $model;
			$model->vrodosDiaryDeferred = true;
			$this->render_scene_object( $dom, $template, $assets, $model, $config );
			if ( 1 !== $template->childNodes->length ) {
				throw new RuntimeException( 'Diary placement ' . $id . ' could not be rendered. Check its asset and media in the scene editor.', 409 );
			}
			$ascene->parentNode->appendChild( $template );
		}
	}

	private function render_scene_object( $dom, $ascene, $assets, $obj, $config = [] ) {
		$cat    = $this->normalize_runtime_category( (string) ( $obj->category_slug ?? $obj->category_name ?? '' ) );
		$family = $this->entity_policy->family_for( $cat );
		$this->diagnostic_object_count++;
		$this->diagnostic_category_counts[ $cat ] = ( $this->diagnostic_category_counts[ $cat ] ?? 0 ) + 1;

		$context = new VRodos_Compiler_Entity_Render_Context( $dom, $ascene, $assets, $obj, $cat, (string) $family, $config );
		if ( ! $this->entity_dispatcher->dispatch( $context ) && '' !== trim( (string) $cat ) ) {
			$this->add_diagnostic_warning(
				'unhandled-category|' . sanitize_key( (string) $cat ),
				sprintf(
					'Skipped unsupported compiled asset category "%s". Add it to VRodos_Compiler_Entity_Dispatcher before relying on it in compiled scenes.',
					(string) $cat
				)
			);
		}
	}

	private function render_pawn_entity( $dom, $ascene, $assets, $obj, $config ) {
		if ( isset( $config['showPawnPositions'] ) && $config['showPawnPositions'] === 'true' ) {
			$uuid = $obj->uuid ?? wp_generate_uuid4();
			$pawn = $dom->createElement( 'a-entity' );
			$this->apply_compiled_gltf_source(
				$dom,
				$assets,
				$pawn,
				$obj,
				VRodos_Path_Manager::model_url( 'editor/pawn.glb' ),
				'pawn_' . $uuid,
				'gltf-inline',
				'pawn:' . $uuid
			);
			$this->setAffineTransformations( $pawn, $obj );
			$ascene->appendChild( $pawn );
		}
	}

	private function render_3d_text_entity( DOMDocument $dom, DOMElement $ascene, $obj ): void {
		$uuid = $obj->uuid ?? wp_generate_uuid4();
		$text = $this->sanitize_multiline_text_attr( $obj->text_content ?? $obj->asset_name ?? 'Text asset' );
		if ( $text === '' ) {
			return;
		}

		$panel_width  = '1.25';
		$panel_height = '1.77';
		$panel_depth  = '0.035';

		$entity = $dom->createElement( 'a-entity' );
		$entity->setAttribute( 'id', 'text-panel_' . $uuid );
		$entity->setAttribute( 'vrodos-text-panel', '' );
		$entity->setAttribute( 'class', 'hideable' );
		$this->apply_compiled_collision_attributes( $entity, $obj, 'text-panel' );
		$entity->setAttribute( 'clear-frustum-culling', '' );
		$this->set_world_lighting_attributes( $entity );
		$this->setAffineTransformations( $entity, $obj );
		$this->apply_immerse_cefr_gating_attributes( $entity, $obj );

		$backing = $dom->createElement( 'a-box' );
		$backing->setAttribute( 'data-vrodos-text-backing', '' );
		$backing->setAttribute( 'width', $panel_width );
		$backing->setAttribute( 'height', $panel_height );
		$backing->setAttribute( 'depth', $panel_depth );
		$backing->setAttribute( 'material', 'color: #faf7ef; roughness: 0.78; metalness: 0' );
		$backing->setAttribute( 'position', '0 0 0' );
		$this->set_world_lighting_attributes( $backing );

		$border_material = 'color: #1f2937; opacity: 0.45; transparent: true; roughness: 0.9; metalness: 0';
		$border_specs    = [
			[ '1.18', '0.008', '0.006', '0 0.84 0.021' ],
			[ '1.18', '0.008', '0.006', '0 -0.84 0.021' ],
			[ '0.008', '1.68', '0.006', '-0.59 0 0.021' ],
			[ '0.008', '1.68', '0.006', '0.59 0 0.021' ],
		];
		$border_elements  = [];
		foreach ( $border_specs as $index => $border_spec ) {
			$border = $dom->createElement( 'a-box' );
			$border->setAttribute( 'data-vrodos-text-border', [ 'top', 'bottom', 'left', 'right' ][ $index ] );
			$border->setAttribute( 'width', $border_spec[0] );
			$border->setAttribute( 'height', $border_spec[1] );
			$border->setAttribute( 'depth', $border_spec[2] );
			$border->setAttribute( 'position', $border_spec[3] );
			$border->setAttribute( 'material', $border_material );
			$border_elements[] = $border;
		}

		$label = $dom->createElement( 'a-text' );
		$label->setAttribute( 'value', $text );
		$label->setAttribute( 'font', VRodos_Path_Manager::vendor_url( 'fonts/noto-sans/NotoSans-Regular-msdf.json' ) );
		$label->setAttribute( 'font-image', VRodos_Path_Manager::vendor_url( 'fonts/noto-sans/NotoSans-Regular-msdf.png' ) );
		$label->setAttribute( 'shader', 'msdf' );
		$label->setAttribute( 'negate', 'false' );
		$label->setAttribute( 'color', '#111827' );
		$label->setAttribute( 'align', 'left' );
		$label->setAttribute( 'anchor', 'left' );
		$label->setAttribute( 'baseline', 'top' );
		$label->setAttribute( 'wrap-count', '28' );
		$label->setAttribute( 'width', '1.08' );
		$label->setAttribute( 'position', '-0.54 0.71 0.026' );
		$label->setAttribute( 'material', 'side: front; transparent: true' );

		$entity->appendChild( $backing );
		$front_face = $dom->createElement( 'a-entity' );
		foreach ( $border_elements as $border ) {
			$front_face->appendChild( $border );
		}
		$front_face->appendChild( $label );
		$rear_face = $front_face->cloneNode( true );
		$rear_face->setAttribute( 'rotation', '0 180 0' );
		$entity->appendChild( $front_face );
		$entity->appendChild( $rear_face );
		$ascene->appendChild( $entity );
	}

	private function render_light_entity( $dom, $ascene, $obj ) {
		$uuid = $obj->uuid ?? '';
		$cat  = $this->normalize_runtime_category( (string) ( $obj->category_slug ?? $obj->category_name ?? '' ) );
		$type = $this->map_light_type( $cat );

		$a_light = $dom->createElement( 'a-light' );
		$a_light->appendChild( $dom->createTextNode( '' ) );
		$this->setAffineTransformations( $a_light, $obj );
		$a_light->setAttribute( 'data-vrodos-light-category', sanitize_title( (string) $cat ) );
		$a_light->setAttribute( 'data-vrodos-light-type', $type );

		if ( 'light-sun' === $cat ) {
			$a_light->setAttribute( 'id', 'lighttarget' );
			$a_light->setAttribute( 'data-vrodos-celestial-light', 'true' );
		}

		$color = $this->colorRGB2Hex( $obj->lightcolor ?? null );
		$intensity = $obj->lightintensity ?? '1';
		$light_attr = "type: $type; color: $color; intensity: $intensity";

		if ( in_array( $type, [ 'directional', 'spot' ] ) && ! empty( $obj->targetposition ) ) {
			$target_id = $uuid . 'target';
			$target = $dom->createElement( 'a-entity' );
			$target->setAttribute( 'id', $target_id );
			$target->setAttribute( 'position', implode( ' ', (array) $obj->targetposition ) );
			$ascene->appendChild( $target );
			$a_light->setAttribute( 'target', '#' . $target_id );

			if ( $type === 'directional' ) {
				$is_casting_shadow = isset( $obj->castingShadow ) ? ( $obj->castingShadow == '1' ? 'true' : 'false' ) : 'false';
				$light_attr .= '; castShadow: ' . $is_casting_shadow;
				$light_attr .= '; shadowMapHeight: ' . ( $obj->shadowMapHeight ?? '512' );
				$light_attr .= '; shadowMapWidth: ' . ( $obj->shadowMapWidth ?? '512' );
				$light_attr .= '; shadowCameraTop: ' . ( $obj->shadowCameraTop ?? '5' );
				$light_attr .= '; shadowCameraRight: ' . ( $obj->shadowCameraRight ?? '5' );
				$light_attr .= '; shadowCameraLeft: ' . ( $obj->shadowCameraLeft ?? '-5' );
				$light_attr .= '; shadowCameraBottom: ' . ( $obj->shadowCameraBottom ?? '-5' );
				$light_attr .= '; shadowBias: ' . ( $obj->shadowBias ?? '0' );
				$light_attr .= '; shadowCameraVisible: false';

				// a-sun-sky logic
				if ( 'headset' !== $this->runtime_profile && isset( $obj->sunSky ) && $obj->sunSky == '1' && !empty($obj->position) && !empty($obj->targetposition) ) {
					$a_sun_sky = $dom->createElement( 'a-sun-sky' );
					$sun_pos = (array) $obj->position;
					$targ_pos = (array) $obj->targetposition;
					if (count($sun_pos) >= 3 && count($targ_pos) >= 3) {
						$sky_sun = [$sun_pos[0] - $targ_pos[0], $sun_pos[1] - $targ_pos[1], $sun_pos[2] - $targ_pos[2]];
						$a_sun_sky->setAttribute('material', "side:back; sunPosition: {$sky_sun[0]} {$sky_sun[1]} {$sky_sun[2]}");
						$ascene->appendChild( $a_sun_sky );
					}
				}
			}
		} elseif ( $type === 'point' ) {
			$light_attr .= '; distance: ' . ($obj->lightdistance ?? '0');
			$light_attr .= '; decay: ' . ($obj->lightdecay ?? '1');
		}

		$a_light->setAttribute( 'light', $light_attr );
		$ascene->appendChild( $a_light );
	}

	private function render_teleport_point_entity( DOMDocument $dom, DOMElement $ascene, object $obj ): void {
		$entity = $dom->createElement( 'a-entity' );
		$entity->setAttribute( 'id', 'teleport_' . sanitize_key( (string) $obj->uuid ) );
		$entity->setAttribute( 'class', 'raycastable hideable' );
		$entity->setAttribute( 'vrodos-teleport-point', '' );
		$entity->setAttribute( 'data-vrodos-teleport-order', (string) ++$this->teleport_order );
		$label = trim( (string) ( $obj->asset_name ?? '' ) );
		$entity->setAttribute( 'data-vrodos-teleport-label', $this->sanitize_text_attr( '' !== $label ? $label : (string) $obj->name ) );
		$entity->setAttribute( 'shadow', 'cast: false; receive: false' );
		VRodos_Compiler_AFrame_DOM_Helper::apply_transform( $entity, $obj, true );
		$ascene->appendChild( $entity );
	}

	private function render_primitive_plane_entity( DOMDocument $dom, DOMElement $ascene, DOMElement $assets, object $obj ): void {
		if ( 'primitive-plane' !== $this->normalize_runtime_category( (string) ( $obj->category_slug ?? $obj->category_name ?? '' ) ) ) {
			return;
		}

		$uuid      = $this->sanitize_text_attr( (string) ( $obj->uuid ?? $obj->name ?? '' ) );
		$width     = $this->bounded_number( $obj->planeWidth ?? 100, 0.1, 10000, 100 );
		$depth     = $this->bounded_number( $obj->planeDepth ?? 100, 0.1, 10000, 100 );
		$tile_size = $this->bounded_number( $obj->surfaceTileSizeMeters ?? 2, 0.01, 10000, 2 );
		if ( '' === $uuid ) {
			return;
		}

		$repeat_u = $width / $tile_size;
		$repeat_v = $depth / $tile_size;
		$repeat   = $this->number_attribute( $repeat_u ) . ' ' . $this->number_attribute( $repeat_v );
		$color    = sanitize_hex_color( (string) ( $obj->surfaceColor ?? '#ffffff' ) ) ?: '#ffffff';
		$material = [
			'shader'    => 'standard',
			'color'     => $color,
			'roughness' => $this->number_attribute( $this->bounded_number( $obj->surfaceRoughness ?? 1, 0, 1, 1 ) ),
			'metalness' => $this->number_attribute( $this->bounded_number( $obj->surfaceMetalness ?? 0, 0, 1, 0 ) ),
			'side'      => 'front',
		];

		$texture_fields = [
			'surfaceAlbedoUrl'    => [ 'src', 'repeat', null ],
			'surfaceNormalUrl'    => [ 'normalMap', 'normalTextureRepeat', 'normalScale' ],
			'surfaceRoughnessUrl' => [ 'roughnessMap', 'roughnessTextureRepeat', null ],
			'surfaceAoUrl'        => [ 'ambientOcclusionMap', 'ambientOcclusionTextureRepeat', 'ambientOcclusionMapIntensity' ],
			'surfaceMetalnessUrl' => [ 'metalnessMap', 'metalnessTextureRepeat', null ],
		];
		$has_albedo = false;
		foreach ( $texture_fields as $field => [ $map_property, $repeat_property, $strength_property ] ) {
			$url = $this->normalize_url( (string) ( $obj->{$field} ?? '' ) );
			if ( '' === $url ) {
				continue;
			}
			$asset_id = $this->get_or_create_surface_image_asset( $dom, $assets, $url, 'primitive-plane:' . $uuid . ':' . $field );
			$material[ $map_property ]    = '#' . $asset_id;
			$material[ $repeat_property ] = $repeat;
			if ( 'surfaceAlbedoUrl' === $field ) {
				$has_albedo = true;
			}
			if ( 'normalScale' === $strength_property ) {
				$strength = $this->bounded_number( $obj->surfaceNormalScale ?? 1, 0, 2, 1 );
				$normal_y_sign = is_numeric( $obj->surfaceNormalYSign ?? 1 ) && (float) $obj->surfaceNormalYSign < 0 ? -1 : 1;
				$material[ $strength_property ] = $this->number_attribute( $strength ) . ' ' . $this->number_attribute( $strength * $normal_y_sign );
			} elseif ( 'ambientOcclusionMapIntensity' === $strength_property ) {
				$material[ $strength_property ] = $this->number_attribute( $this->bounded_number( $obj->surfaceAoIntensity ?? 1, 0, 2, 1 ) );
			}
		}

		$entity = $dom->createElement( 'a-plane' );
		$entity->setAttribute( 'id', 'plane_' . sanitize_key( $uuid ) );
		$entity->setAttribute( 'width', $this->number_attribute( $width ) );
		$entity->setAttribute( 'height', $this->number_attribute( $depth ) );
		$entity->setAttribute( 'material', VRodos_Compiler_AFrame_DOM_Helper::serialize_component_attribute( $material ) );
		$entity->setAttribute( 'class', 'override-materials hideable' );
		$entity->setAttribute( 'data-vrodos-surface-tile-size', $this->number_attribute( $tile_size ) );
		$anti_tiling_enabled = ! property_exists( $obj, 'surfaceAntiTilingEnabled' ) || ! in_array( $obj->surfaceAntiTilingEnabled, [ false, 0, '0', 'false' ], true );
		// Multi-sample stochastic PBR tiling overloads large ground surfaces on Quest.
		// Headset builds retain the authored maps and repeats using standard sampling.
		if ( $has_albedo && $anti_tiling_enabled && 'headset' !== $this->runtime_profile ) {
			$seed = hexdec( hash( 'fnv1a32', $uuid ) ) / 4294967295;
			$entity->setAttribute(
				'vrodos-stochastic-tiling',
				VRodos_Compiler_AFrame_DOM_Helper::serialize_component_attribute(
					[
						'enabled'        => true,
						'patchTiles'     => $this->number_attribute( $this->bounded_number( $obj->surfaceAntiTilingPatchTiles ?? 1.25, 0.5, 4, 1.25 ) ),
						'blendSharpness' => $this->number_attribute( $this->bounded_number( $obj->surfaceAntiTilingBlendSharpness ?? 4, 1, 12, 4 ) ),
						'seed'           => $this->number_attribute( $seed ),
					]
				)
			);
		}
		$this->setAffineTransformations( $entity, $obj, true );

		$semantic_category = $this->semantic_entity_category( $obj );
		if ( 'walkable-surface' === $semantic_category ) {
			$this->append_class( $entity, 'vrodos-navmesh' );
			$entity->setAttribute( 'data-vrodos-navmesh', 'true' );
			$walk_behavior = 'auto' === strtolower( trim( (string) ( $obj->walkableBehavior ?? '' ) ) ) ? 'auto' : 'precise';
			$entity->setAttribute( 'data-vrodos-walk-behavior', $walk_behavior );
		}
		$this->apply_compiled_collision_attributes( $entity, $obj, 'primitive-plane' );
		$shadow_role = $this->resolve_object_shadow_role( $obj, 'receiver' );
		$this->set_world_lighting_attributes( $entity, $shadow_role );
		if ( $this->has_authored_shadow_role( $obj ) ) {
			$entity->setAttribute( 'data-vrodos-shadow-role-authored', 'true' );
		}
		$material_role = $this->resolve_object_material_role( $obj );
		$entity->setAttribute( 'data-vrodos-material-role', 'auto' === $material_role ? 'authored-pbr' : $material_role );
		$entity->setAttribute( 'clear-frustum-culling', '' );
		$this->apply_immerse_cefr_gating_attributes( $entity, $obj );
		$ascene->appendChild( $entity );
	}

	private function get_or_create_surface_image_asset( DOMDocument $dom, DOMElement $assets, string $url, string $context ): string {
		if ( isset( $this->surface_image_asset_ids[ $url ] ) ) {
			$this->track_runtime_asset( 'image', $url, $context );
			return $this->surface_image_asset_ids[ $url ];
		}

		$asset_id = 'surface_' . substr( hash( 'sha256', $url ), 0, 16 );
		$image = $dom->createElement( 'img' );
		$image->setAttribute( 'id', $asset_id );
		$image->setAttribute( 'src', $url );
		$image->setAttribute( 'crossorigin', 'anonymous' );
		$assets->appendChild( $image );
		$this->surface_image_asset_ids[ $url ] = $asset_id;
		$this->track_runtime_asset( 'image', $url, $context );
		return $asset_id;
	}

	private function bounded_number( $value, float $minimum, float $maximum, float $fallback ): float {
		$number = is_numeric( $value ) ? (float) $value : $fallback;
		if ( ! is_finite( $number ) ) {
			$number = $fallback;
		}
		return min( $maximum, max( $minimum, $number ) );
	}

	private function number_attribute( float $value ): string {
		$value = abs( $value ) < 0.0000005 ? 0.0 : $value;
		return rtrim( rtrim( number_format( $value, 6, '.', '' ), '0' ), '.' );
	}

	private function render_gltf_entity( $dom, $ascene, $assets, $obj, $scene_id = 0 ) {
		$uuid = $obj->uuid ?? '';
		$cat  = $this->entity_policy->physical_category( $obj );
		$context = $cat . ':' . ( $uuid !== '' ? $uuid : (string) ( $obj->name ?? 'unnamed' ) );

		$glb_resolution = $this->resolve_compiled_gltf_asset_url( $obj, (string) ( $obj->glb_path ?? '' ) );
		$glb_url        = $this->normalize_url( $glb_resolution['url'] );

		if ( $uuid === '' || $glb_url === '' ) {
			$this->add_diagnostic_warning(
				'missing-gltf|' . $context,
				sprintf(
					'Skipped %s because it has no compiled GLB source. Re-select or remove the asset in the scene editor.',
					$context
				)
			);
			return;
		}

		// Create entity
		$entity = $dom->createElement( 'a-entity' );
		$this->apply_compiled_gltf_source( $dom, $assets, $entity, $obj, $glb_url, $uuid, 'gltf', $context );
		$entity->setAttribute( 'vrodos-glb-animation', '' );
		$this->apply_model_origin( $entity, $obj );
		$this->track_gltf_derivative_usage( $glb_resolution, $obj, $context );

		$sc_x = $obj->scale[0] ?? 1;
		$sc_y = $obj->scale[1] ?? 1;
		$sc_z = $obj->scale[2] ?? 1;
		$entity->setAttribute( 'original-scale', "$sc_x $sc_y $sc_z" );

		$this->setAffineTransformations( $entity, $obj, true );

		$is_collision_proxy = 'collision-proxy' === $cat;
		$class = $is_collision_proxy ? 'override-materials' : 'override-materials hideable';
		$shadow_role = $is_collision_proxy ? 'none' : 'caster-receiver';

		if ( $cat === 'walkable-surface' ) {
			$class .= ' vrodos-navmesh';
			$walkable_type = ( $obj->walkableSurfaceType ?? '' ) === 'building' ? 'building' : 'terrain';
			$entity->setAttribute( 'data-vrodos-walkable-type', $walkable_type );
			$shadow_role = 'building' === $walkable_type ? 'caster-receiver' : 'receiver';
			$walk_behavior = ( isset( $obj->walkableBehavior ) && 'auto' === strtolower( (string) $obj->walkableBehavior ) ) ? 'auto' : 'precise';
			$entity->setAttribute( 'data-vrodos-navmesh', 'true' );
			$entity->setAttribute( 'data-vrodos-walk-behavior', $walk_behavior );
		} elseif ( $cat === 'door' ) {
			$class .= ' raycastable';
			$entity->setAttribute( 'id', "entity_$uuid" );
			$entity->setAttribute( 'highlight', "entity_$uuid" );
			if ( $this->isHoverEnabled ) {
				$entity->setAttribute( 'vrodos-door-indicator', '' );
			}
			$door_target_scene = ! empty( $obj->sceneID_target )
				? $obj->sceneID_target
				: ( $obj->vrodos_asset3d_scene ?? '' );
			if ( '' !== trim( (string) $door_target_scene ) ) {
				$this->includeDoorFunctionality( $entity, $door_target_scene );
			}
		} elseif ( $cat === 'poi-link' ) {
			$class .= ' raycastable';
			$entity->setAttribute( 'link-listener', (string) ($obj->poi_link_url ?? '') );
			$entity->setAttribute( 'highlight', $uuid );
			if ( $this->isHoverEnabled ) {
				$entity->setAttribute( 'vrodos-door-indicator', '' );
			}
		} elseif ( $cat === 'chat' || $cat === 'poi-chat' ) {
			// Help Chat POI
			$class .= ' raycastable';
			$entity->setAttribute( 'id', "entity_$uuid" );
			$entity->setAttribute( 'highlight', "entity_$uuid" );

			// Unify properties using fallback chain
			$chat_title = $this->sanitize_text_attr( $obj->poi_chat_title ?? $obj->poi_help_title ?? 'Help' );
			$chat_participants = $obj->poi_chat_participants ?? $obj->poi_help_max_participants ?? '2';
			$chat_indicators = $obj->poi_chat_indicators ?? 'false';

			$entity->setAttribute( 'title', $chat_title );
			$entity->setAttribute( 'chat-poi', "scene_id: " . ($obj->sceneID_target ?? $scene_id) . "; num_participants: " . $chat_participants );

			// Add availability indicator logic if enabled
			if ( filter_var( $chat_indicators, FILTER_VALIDATE_BOOLEAN ) ) {
				$entity->setAttribute( 'indicator-availability', "num_participants: " . $chat_participants );
				$entity->setAttribute( 'poi_chat_indicators', 'true' );
			}

			if ( $this->isHoverEnabled ) {
				$entity->setAttribute( 'vrodos-door-indicator', '' );
			}
		}

		if ( 'poi-imagetext' === ( $obj->sceneAssetRole ?? '' ) ) {
			$class .= ' raycastable';
			$entity->setAttribute( 'highlight', $uuid );
			$this->apply_poi_interaction_attributes( $entity, $obj );
			if ( 'decoration' === $cat && $this->isHoverEnabled ) {
				$entity->setAttribute( 'vrodos-door-indicator', '' );
			}
		}

		$material = '';
		$this->setMaterial( $material, $obj );
		$entity->setAttribute( 'material', $material );
		$entity->setAttribute( 'class', $class );
		$this->apply_compiled_collision_attributes( $entity, $obj, 'gltf' );
		$entity->setAttribute( 'clear-frustum-culling', '' );
		if ( ! $is_collision_proxy ) {
			$shadow_role = $this->resolve_object_shadow_role( $obj, $shadow_role );
		}
		$this->set_world_lighting_attributes( $entity, $shadow_role );
		if ( $this->has_authored_shadow_role( $obj ) ) {
			$entity->setAttribute( 'data-vrodos-shadow-role-authored', 'true' );
		}
		if ( ! $is_collision_proxy ) {
			$entity->setAttribute( 'data-vrodos-material-role', $this->resolve_object_material_role( $obj ) );
			if ( ! empty( $obj->vrodosBakedLighting ) ) {
				$entity->setAttribute( 'data-vrodos-baked-lighting', 'true' );
			}
		}
		$this->apply_immerse_cefr_gating_attributes( $entity, $obj );

		$ascene->appendChild( $entity );
	}

	private function resolve_compiled_gltf_asset_url( $obj, string $source_url ): array {
		return [
			'url'        => $source_url,
			'derivative' => null,
			'profiles'   => is_object( $obj->desktop_profile_glb_urls ?? null ) ? get_object_vars( $obj->desktop_profile_glb_urls ) : [],
		];
	}

	private function track_gltf_derivative_usage( array $resolution, $obj, string $context ): void {
		if ( ! empty( $resolution['profiles'] ) ) {
			$this->diagnostic_notes[] = sprintf(
				'Using adaptive desktop GLB derivatives for asset %d in %s.',
				! empty( $obj->asset_id ) ? absint( $obj->asset_id ) : 0,
				$context
			);
			return;
		}
		if ( empty( $resolution['derivative'] ) || ! is_array( $resolution['derivative'] ) ) {
			return;
		}

		$derivative = $resolution['derivative'];
		$asset_id   = ! empty( $obj->asset_id ) ? absint( $obj->asset_id ) : 0;
		$profile    = (string) ( $derivative['profile'] ?? 'optimized' );
		$saved      = ! empty( $derivative['reductionBytes'] ) ? $this->format_bytes( (int) $derivative['reductionBytes'] ) : 'unknown size';

		$this->diagnostic_notes[] = sprintf(
			'Using %s GLB derivative for asset %d in %s (%s saved).',
			$profile,
			$asset_id,
			$context,
			$saved
		);
	}

	private function render_audio_entity( $dom, $ascene, $assets, $obj ) {
		$uuid       = $obj->uuid ?? '';
		$audio_path = $this->normalize_url( (string) ( $obj->audio_path ?? '' ) );
		$glb_path   = $this->normalize_url( (string) ( $obj->glb_path ?? '' ) );

		if ( $uuid === '' || $audio_path === '' || $glb_path === '' ) {
			return;
		}

		$audio_asset_id = 'audio_src_' . $uuid;
		$audio_asset = $dom->createElement( 'audio' );
		$audio_asset->setAttribute( 'id', $audio_asset_id );
		$audio_asset->setAttribute( 'src', $audio_path );
		// A-Frame waits for fully buffered audio with preload=auto. The controls load it after scene startup.
		$audio_asset->setAttribute( 'preload', 'metadata' );
		$audio_asset->setAttribute( 'crossorigin', 'anonymous' );
		$assets->appendChild( $audio_asset );
		$this->track_runtime_asset( 'audio', $audio_path, 'audio:' . $uuid );

		$entity = $dom->createElement( 'a-entity' );
		$entity->setAttribute( 'id', 'audio_entity_' . $uuid );
		$this->apply_compiled_gltf_source( $dom, $assets, $entity, $obj, $glb_path, $uuid, 'audio-model', 'audio:' . $uuid );
		$this->apply_model_origin( $entity, $obj );
		$entity->setAttribute( 'clear-frustum-culling', '' );
		$this->set_world_lighting_attributes( $entity );
		$entity->setAttribute( 'material', '' );
		$entity->setAttribute( 'original-scale', implode( ' ', [
			(float) ( $obj->scale[0] ?? 1 ),
			(float) ( $obj->scale[1] ?? 1 ),
			(float) ( $obj->scale[2] ?? 1 ),
		] ) );
		$this->setAffineTransformations( $entity, $obj, true );

		$audio_loop           = filter_var( $obj->audio_loop ?? false, FILTER_VALIDATE_BOOLEAN ) ? 'true' : 'false';
		$audio_volume         = (float) ( $obj->audio_volume ?? 1 );
		$audio_ref_distance   = (float) ( $obj->audio_ref_distance ?? 2 );
		$audio_max_distance   = (float) ( $obj->audio_max_distance ?? 20 );
		$audio_rolloff_factor = (float) ( $obj->audio_rolloff_factor ?? 1 );
		$audio_mode           = 'autoplay' === ( $obj->audio_playback_mode ?? '' ) ? 'autoplay' : 'interact';
		$distance_model       = (string) ( $obj->audio_distance_model ?? 'inverse' );
		$entity_class         = 'override-materials';

		if ( $audio_mode === 'interact' ) {
			$entity_class .= ' raycastable clickable';
			$entity->setAttribute( 'highlight', 'audio_entity_' . $uuid );
			if ( $this->isHoverEnabled ) {
				$entity->setAttribute( 'vrodos-door-indicator', '' );
			}
		}

		$entity->setAttribute( 'class', $entity_class );
		$this->apply_compiled_collision_attributes( $entity, $obj, 'audio-marker' );

		$entity->setAttribute(
			'sound',
			sprintf(
				'src: #%1$s; positional: true; autoplay: false; loop: %2$s; volume: %3$s; refDistance: %4$s; maxDistance: %5$s; rolloffFactor: %6$s; distanceModel: %7$s; poolSize: 1',
				$audio_asset_id,
				$audio_loop,
				$audio_volume,
				$audio_ref_distance,
				$audio_max_distance,
				$audio_rolloff_factor,
				$distance_model
			)
		);
		$entity->setAttribute(
			'audio-source-controls',
			sprintf(
				'mode: %1$s; loop: %2$s; volume: %3$s; refDistance: %4$s; maxDistance: %5$s; rolloffFactor: %6$s; distanceModel: %7$s',
				$audio_mode,
				$audio_loop,
				$audio_volume,
				$audio_ref_distance,
				$audio_max_distance,
				$audio_rolloff_factor,
				$distance_model
			)
		);
		$entity->setAttribute( 'data-audio-asset-id', $audio_asset_id );
		$entity->setAttribute( 'data-audio-title', $this->sanitize_text_attr( (string) ( $obj->asset_name ?? $obj->name ?? 'Audio' ) ) );
		$entity->setAttribute( 'data-audio-state', 'idle' );

		$this->apply_immerse_cefr_gating_attributes( $entity, $obj );

		$ascene->appendChild( $entity );
	}

	private function render_media_entity( $dom, $ascene, $assets, $obj ) {
		$uuid = $obj->uuid ?? '';
		$cat  = $obj->category_slug ?? '';

		if ( $cat === 'image' ) {
			// Image Asset
			$a_img = $dom->createElement( 'img' );
			$a_img->setAttribute( 'id', 'image_' . $uuid );
			$image_url = $this->normalize_url( $obj->image_path ?? '' );
			$a_img->setAttribute( 'src', $image_url );
			$a_img->setAttribute( 'crossorigin', 'anonymous' );
			$assets->appendChild( $a_img );
			$this->track_runtime_asset( 'image', $image_url, 'image:' . $uuid );

			// Parent entity keeps transform/collision metadata; the visible media is one double-sided plane.
			$parent = $dom->createElement( 'a-entity' );
			$parent->setAttribute( 'id', 'image-display_' . $uuid );
			$this->setAffineTransformations( $parent, $obj );
			$parent->setAttribute( 'class', 'override-materials hideable' );
			$this->apply_compiled_collision_attributes( $parent, $obj, 'image-plane' );
			$this->set_world_lighting_attributes( $parent, $this->flat_media_shadow_role() );
			$this->apply_immerse_cefr_gating_attributes( $parent, $obj );

			// Determine if transparent (usually yes for PNG POIs)
			$is_transparent = isset($obj->transparent) ? ($obj->transparent ? 'true' : 'false') : 'true';
			$is_transparent_bool = $is_transparent === 'true';

			$plane = $dom->createElement( 'a-plane' );
			$plane->setAttribute( 'height', '2' );
			$plane->setAttribute( 'width', '2' );
			$plane->setAttribute( 'position', '0 0 0' );
			$plane->setAttribute( 'material', $this->media_material( "#image_$uuid", 'double', $is_transparent_bool ) );
			$this->set_world_lighting_attributes( $plane, $this->flat_media_shadow_role() );
			if ( VRodos_Image_Dialog::has_content( $obj ) ) {
				$plane->setAttribute( 'id', 'image-trigger_' . $uuid );
				$plane->setAttribute( 'class', 'clickable raycastable' );
				$plane->setAttribute( 'highlight', 'image-trigger_' . $uuid );
				$this->apply_poi_interaction_attributes( $plane, $obj, false );
			}

			$parent->appendChild( $plane );
			$ascene->appendChild( $parent );

		} elseif ( $cat === 'video' ) {
			$poster_id  = '';
			$poster_url = $this->resolve_video_poster_url( $obj, (string) $uuid );

			if ( $poster_url ) {
				$poster_id = 'video_poster_' . $uuid;
				$poster = $dom->createElement( 'img' );
				$poster->setAttribute( 'id', $poster_id );
				$poster->setAttribute( 'src', $poster_url );
				$this->track_runtime_asset( 'video-poster', $poster_url, 'video:' . $uuid );

				// Only apply crossorigin if the URL is external
				if ( strpos( $poster_url, $this->plugin_path_url ) === false &&
				     strpos( $poster_url, 'wp-content/uploads' ) === false ) {
					$poster->setAttribute( 'crossorigin', 'anonymous' );
				}

				$assets->appendChild( $poster );
			}

			// Video Display
			$display = $dom->createElement( 'a-plane' );
			$display->setAttribute( 'id', 'video-display_' . $uuid );
			$display->setAttribute( 'width', '4' );
			$display->setAttribute( 'height', '3' );
			$display->setAttribute( 'geometry', 'primitive: vrodos-two-sided-plane; width: 4; height: 3' );
			if ( $poster_id ) {
				$display->setAttribute( 'data-vrodos-video-poster', '#' . $poster_id );
			}
			$material_attr = $this->media_material( '', 'front', true );
			if ( $poster_id ) {
				$material_attr = $this->media_material( "#$poster_id", 'front', true );
			}
			$display->setAttribute( 'material', $material_attr );
			$display->setAttribute( 'class', 'override-materials clickable raycastable hideable' );
			$display->setAttribute( 'highlight', 'video-display_' . $uuid );
			$this->apply_compiled_collision_attributes( $display, $obj, 'video-plane' );
			$display->setAttribute( 'original-scale', '1 1 1' );
			$video_url = $this->normalize_url( $obj->video_path ?? '' );
			$display->setAttribute( 'data-vrodos-video-src', $video_url );
			$display->setAttribute( 'data-vrodos-video-autoplay', filter_var( $obj->video_autoplay ?? false, FILTER_VALIDATE_BOOLEAN ) ? 'true' : 'false' );
			$display->setAttribute( 'data-vrodos-video-loop', filter_var( $obj->video_loop ?? false, FILTER_VALIDATE_BOOLEAN ) ? 'true' : 'false' );
			$display->setAttribute( 'data-vrodos-video-title', $this->sanitize_text_attr( $obj->video_title ?? 'Video' ) );
			$this->track_runtime_asset( 'video', $video_url, 'video:' . $uuid );
			$this->set_world_lighting_attributes( $display, $this->flat_media_shadow_role() );
			$display->setAttribute( 'video-controls', "id: $uuid" );
			$this->setAffineTransformations( $display, $obj );
			$this->apply_immerse_cefr_gating_attributes( $display, $obj );

			$play_hint = $dom->createElement( 'a-entity' );
			$play_hint->setAttribute( 'id', 'video-playhint_' . $uuid );
			$play_hint->setAttribute( 'vrodos-3d-play-icon', '' );
			$play_hint->setAttribute( 'class', 'raycastable' );
			$play_hint->setAttribute( 'highlight', 'video-playhint_' . $uuid );
			$play_hint->setAttribute( 'position', '0 0 0.1' );
			$play_hint->setAttribute( 'scale', '0.28 0.28 0.28' );
			$display->appendChild( $play_hint );
			$rear_play_hint = $play_hint->cloneNode( true );
			$rear_play_hint->setAttribute( 'id', 'video-playhint-back_' . $uuid );
			$rear_play_hint->setAttribute( 'highlight', 'video-playhint-back_' . $uuid );
			$rear_play_hint->setAttribute( 'position', '0 0 -0.1' );
			$rear_play_hint->setAttribute( 'rotation', '0 180 0' );
			$display->appendChild( $rear_play_hint );

			$ascene->appendChild( $display );
		}
	}

	private function apply_poi_interaction_attributes( DOMElement $entity, object $obj, bool $include_image = true ): void {
		$image_url = $include_image ? $this->normalize_url( $obj->poi_img_path ?? '' ) : '';
		$this->track_runtime_asset( 'poi-image', $image_url, 'poi-imagetext:' . $obj->uuid );
		$entity->setAttribute( 'info-panel', (string) $obj->uuid );
		// Image dialog text travels in DOM attributes and is rendered as textContent, not A-Frame syntax.
		$entity->setAttribute( 'data-vrodos-poi-title', $include_image ? $this->sanitize_text_attr( $obj->poi_img_title ?? '' ) : mb_substr( trim( (string) ( $obj->poi_img_title ?? '' ) ), 0, 100 ) );
		$entity->setAttribute( 'data-vrodos-poi-description', $include_image ? $this->sanitize_multiline_text_attr( $obj->poi_img_content ?? '' ) : mb_substr( trim( (string) ( $obj->poi_img_content ?? '' ) ), 0, 2000 ) );
		$entity->setAttribute( 'data-vrodos-poi-image-src', $image_url );
	}

	private function render_poi_imagetext_entity( $dom, $ascene, $assets, $obj ) {
		if ( 'poi-imagetext' === ( $obj->sceneAssetRole ?? '' ) ) {
			$this->render_gltf_entity( $dom, $ascene, $assets, $obj );
			return;
		}
		$uuid = $obj->uuid ?? '';

		$button_anchor = $dom->createElement( 'a-entity' );
		$button_anchor->setAttribute( 'id', 'button_poi_root_' . $uuid );
		$this->setAffineTransformations( $button_anchor, $obj );

		$button = $dom->createElement( 'a-entity' );
		$button->setAttribute( 'id', 'button_poi_' . $uuid );
		$button_glb_url = $this->normalize_url( $obj->glb_path ?? '' );
		$this->apply_compiled_gltf_source(
			$dom,
			$assets,
			$button,
			$obj,
			$button_glb_url,
			'poi_button_' . $uuid,
			'gltf-inline',
			'poi-imagetext-button:' . $uuid
		);
		$button->setAttribute( 'highlight', 'button_poi_' . $uuid );
		$button->setAttribute( 'class', 'override-materials raycastable menu-button hideable' );
		$this->apply_poi_interaction_attributes( $button, $obj );
		$this->apply_compiled_collision_attributes( $button, $obj, 'poi-button' );
		if ( $this->isHoverEnabled ) {
			$button->setAttribute( 'vrodos-door-indicator', '' );
		}
		$this->set_world_lighting_attributes( $button, $this->flat_media_shadow_role() );
		$button_anchor->appendChild( $button );
		$ascene->appendChild( $button_anchor );
	}

	private function map_light_type( $cat ) {
		$map = [
			'light-sun'     => 'directional',
			'light-spot'    => 'spot',
			'light-lamp'    => 'point',
			'light-ambient' => 'ambient'
		];
		return $map[ $cat ] ?? 'point';
	}
}
