<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Owns every mutable VRodos filesystem path.
 *
 * Callers provide immutable WordPress entity IDs and a storage role. Slugs,
 * request globals, and user supplied path fragments are never accepted.
 */
final class VRodos_Storage_Manager {
	public const STORAGE_SCHEMA_OPTION = 'vrodos_storage_schema_version';
	public const MIGRATION_STATE_OPTION = 'vrodos_storage_migration_v1';
	public const PUBLISHED_CACHE_POLICY_ERROR_OPTION = 'vrodos_published_cache_policy_error';
	private const PRIVATE_MARKER_META = '_vrodos_private_storage';
	private const OWNER_TYPE_META     = '_vrodos_storage_owner_type';
	private const OWNER_ID_META       = '_vrodos_storage_owner_id';
	private const ROLE_META           = '_vrodos_storage_role';

	private static ?WP_Error $private_root_error = null;

	public static function register_hooks(): void {
		add_action( 'wp_ajax_vrodos_private_media', [ self::class, 'serve_private_media' ] );
		add_action( 'delete_attachment', [ self::class, 'delete_private_attachment_file' ], 5 );
		add_action( 'admin_notices', [ self::class, 'render_storage_diagnostic' ] );
		add_filter( 'wp_get_attachment_url', [ self::class, 'filter_private_attachment_url' ], 10, 2 );
		add_filter( 'image_downsize', [ self::class, 'filter_private_image_downsize' ], 10, 3 );
	}

	public static function storage_schema_ready(): bool {
		return 1 === (int) get_option( self::STORAGE_SCHEMA_OPTION, 0 );
	}

	/** Validate GLB v2 content independently of a legacy filename or MIME type. */
	public static function is_glb_file( string $path ): bool {
		if ( ! is_file( $path ) || ! is_readable( $path ) ) {
			return false;
		}

		$handle = fopen( $path, 'rb' );
		if ( false === $handle ) {
			return false;
		}
		$header = fread( $handle, 12 );
		fclose( $handle );
		if ( false === $header || 12 !== strlen( $header ) || 'glTF' !== substr( $header, 0, 4 ) ) {
			return false;
		}

		$version = unpack( 'Vvalue', substr( $header, 4, 4 ) );
		$length  = unpack( 'Vvalue', substr( $header, 8, 4 ) );
		$size    = filesize( $path );
		return 2 === (int) ( $version['value'] ?? 0 )
			&& false !== $size
			&& $size >= 20
			&& (int) $size === (int) ( $length['value'] ?? 0 );
	}

	/** Canonicalize a valid legacy GLB attachment without changing its attachment ID. */
	public static function normalize_glb_attachment( int $attachment_id, int $asset_id ) {
		if ( ! self::attachment_is_owned_by( $attachment_id, 'asset', $asset_id ) ) {
			return new WP_Error( 'vrodos_glb_normalize_unowned', 'The GLB attachment is not owned by this asset.' );
		}

		$path = get_attached_file( $attachment_id, true );
		$root = self::private_site_root( false );
		if (
			! is_string( $path )
			|| ! is_string( $root )
			|| is_link( $path )
			|| ! self::path_is_within( $path, $root )
			|| ! self::is_glb_file( $path )
		) {
			return new WP_Error( 'vrodos_glb_normalize_invalid', 'The attachment is not a valid private GLB file.' );
		}

		$original_path = wp_normalize_path( $path );
		$target_path   = $original_path;
		if ( 'glb' === strtolower( pathinfo( $original_path, PATHINFO_EXTENSION ) ) && 'model/gltf-binary' === get_post_mime_type( $attachment_id ) ) {
			return $original_path;
		}
		if ( 'glb' !== strtolower( pathinfo( $original_path, PATHINFO_EXTENSION ) ) ) {
			$directory   = trailingslashit( dirname( $original_path ) );
			$filename    = sanitize_file_name( pathinfo( $original_path, PATHINFO_FILENAME ) . '.glb' );
			$target_path = wp_normalize_path( $directory . wp_unique_filename( $directory, $filename ) );
			if ( ! @rename( $original_path, $target_path ) ) {
				return new WP_Error( 'vrodos_glb_normalize_rename_failed', 'The legacy GLB file could not be renamed.' );
			}
			if ( ! self::ensure_attached_file( $attachment_id, $target_path ) ) {
				@rename( $target_path, $original_path );
				self::ensure_attached_file( $attachment_id, $original_path );
				return new WP_Error( 'vrodos_glb_normalize_database_failed', 'WordPress rejected the normalized GLB path.' );
			}
		}

		$mime_updated = wp_update_post(
			[
				'ID'             => $attachment_id,
				'post_mime_type' => 'model/gltf-binary',
			],
			true
		);
		if ( is_wp_error( $mime_updated ) ) {
			if ( $target_path !== $original_path ) {
				self::ensure_attached_file( $attachment_id, $original_path );
				@rename( $target_path, $original_path );
			}
			return new WP_Error( 'vrodos_glb_normalize_database_failed', 'WordPress rejected the normalized GLB MIME type.' );
		}

		if ( $target_path !== $original_path ) {
			self::replace_glb_source_path_records( $asset_id, $original_path, $target_path );
		}
		return $target_path;
	}

	/** Resolve a legacy upload path or URL without allowing access outside uploads. */
	public static function resolve_migration_upload_source( string $source ) {
		$uploads = wp_upload_dir( null, false );
		if ( ! empty( $uploads['error'] ) ) {
			return new WP_Error( 'vrodos_uploads_unavailable', (string) $uploads['error'] );
		}

		$uploads_root = self::resolved_path( (string) $uploads['basedir'] );
		$source       = html_entity_decode( trim( $source ) );
		$normalized   = wp_normalize_path( $source );
		$candidates   = [];
		$is_url       = 1 === preg_match( '#^https?://#i', $source );
		$url_path     = $is_url ? rawurldecode( (string) wp_parse_url( $source, PHP_URL_PATH ) ) : '';

		if ( ! $is_url && self::is_absolute_path( $normalized ) ) {
			$candidates[] = $normalized;
		}

		$reference_path = '' !== $url_path ? $url_path : $normalized;
		$base_path      = untrailingslashit( rawurldecode( (string) wp_parse_url( (string) $uploads['baseurl'], PHP_URL_PATH ) ) );
		$relative       = '';
		if ( '' !== $base_path && str_starts_with( $reference_path, $base_path . '/' ) ) {
			$relative = substr( $reference_path, strlen( $base_path ) + 1 );
		} elseif ( preg_match( '#/wp-content/uploads/(.+)$#i', $reference_path, $matches ) ) {
			$relative = (string) $matches[1];
		} elseif ( ! $is_url && ! self::is_absolute_path( $normalized ) ) {
			$relative = ltrim( $source, '/\\' );
		}
		if ( '' !== $relative ) {
			$candidates[] = trailingslashit( $uploads_root ) . ltrim( $relative, '/\\' );
		}

		foreach ( array_unique( array_map( 'wp_normalize_path', $candidates ) ) as $candidate ) {
			if ( is_file( $candidate ) ) {
				$resolved_candidate = self::resolved_path( $candidate );
				if ( self::path_is_within( $resolved_candidate, $uploads_root ) ) {
					return $resolved_candidate;
				}
			}
		}

		return new WP_Error( 'vrodos_migration_source_missing', 'The migration source file is missing or outside WordPress uploads.' );
	}

	/** Resolve canonical and legacy attachment metadata to an existing local upload. */
	public static function resolve_migration_attachment_source( int $attachment_id ) {
		$candidates = [];
		$current    = get_attached_file( $attachment_id, true );
		if ( is_string( $current ) && '' !== $current ) {
			$candidates[] = $current;
		}

		$stored = html_entity_decode( trim( (string) get_post_meta( $attachment_id, '_wp_attached_file', true ) ) );
		if ( '' !== $stored ) {
			$candidates[] = $stored;
		}

		foreach ( array_unique( $candidates ) as $candidate ) {
			$resolved = self::resolve_migration_upload_source( $candidate );
			if ( is_string( $resolved ) ) {
				return $resolved;
			}
		}

		return new WP_Error(
			'vrodos_migration_source_missing',
			sprintf( 'Attachment #%d source file is missing or outside WordPress uploads.', $attachment_id )
		);
	}

	public static function private_site_root( bool $create = true ) {
		$base = defined( 'VRODOS_PRIVATE_STORAGE_DIR' )
			? (string) VRODOS_PRIVATE_STORAGE_DIR
			: dirname( untrailingslashit( ABSPATH ) ) . DIRECTORY_SEPARATOR . 'vrodos-private';
		$base = self::normalize_absolute_path( $base );

		if ( ! self::is_absolute_path( $base ) ) {
			return self::private_root_error( 'The VRodos private storage path must be absolute.' );
		}

		$public_roots = [ self::resolved_path( ABSPATH ) ];
		$uploads      = wp_upload_dir( null, false );
		if ( empty( $uploads['error'] ) ) {
			$public_roots[] = self::resolved_path( (string) $uploads['basedir'] );
		}
		foreach ( $public_roots as $public_root ) {
			if ( self::path_is_within( $base, $public_root ) ) {
				return self::private_root_error( 'The VRodos private storage directory is inside a public web root.' );
			}
		}

		$site_root = self::join( $base, 'site-' . get_current_blog_id() );
		if ( $create && ! is_dir( $site_root ) && ! wp_mkdir_p( $site_root ) ) {
			return self::private_root_error( 'VRodos could not create its private storage directory.' );
		}
		if ( $create && ! is_writable( $site_root ) ) {
			return self::private_root_error( 'The VRodos private storage directory is not writable.' );
		}
		if ( is_dir( $site_root ) ) {
			$site_root = self::resolved_path( $site_root );
			foreach ( $public_roots as $public_root ) {
				if ( self::path_is_within( $site_root, $public_root ) ) {
					return self::private_root_error( 'The VRodos private storage directory resolves inside a public web root.' );
				}
			}
		}

		self::$private_root_error = null;
		return trailingslashit( $site_root );
	}

	public static function private_entity_directory( string $entity_type, int $entity_id, string $role, string $profile = '' ) {
		$root = self::private_site_root();
		if ( is_wp_error( $root ) ) {
			return $root;
		}
		if ( $entity_id < 1 ) {
			return new WP_Error( 'vrodos_invalid_storage_owner', 'A positive entity ID is required.' );
		}

		$parts = [];
		if ( 'asset' === $entity_type && in_array( $role, [ 'source', 'previews', 'derivatives', 'headset-baked' ], true ) ) {
			$parts = [ 'assets', (string) $entity_id, $role ];
			if ( 'derivatives' === $role ) {
				$profile = sanitize_key( $profile );
				if ( '' === $profile ) {
					return new WP_Error( 'vrodos_invalid_storage_profile', 'A derivative profile is required.' );
				}
				$parts[] = $profile;
			}
		} elseif ( 'scene' === $entity_type && in_array( $role, [ 'previews', 'backgrounds', 'surface-textures', 'poi-images', 'diaries' ], true ) ) {
			$parts = [ 'scenes', (string) $entity_id, $role ];
		} else {
			return new WP_Error( 'vrodos_invalid_storage_role', 'The requested VRodos storage role is invalid.' );
		}

		$directory = self::join( $root, ...$parts );
		if ( ! wp_mkdir_p( $directory ) || self::path_contains_link( $directory, $root ) ) {
			return new WP_Error( 'vrodos_storage_unavailable', 'VRodos could not prepare the private storage directory.' );
		}
		$directory = self::resolved_path( $directory );
		return self::path_is_within( $directory, $root )
			? trailingslashit( $directory )
			: new WP_Error( 'vrodos_storage_unavailable', 'The private storage role resolves outside its site root.' );
	}

	public static function temporary_directory( string $operation, string $token = '' ) {
		$root = self::private_site_root();
		if ( is_wp_error( $root ) ) {
			return $root;
		}
		$operation = sanitize_key( $operation );
		$token     = '' !== $token ? sanitize_key( $token ) : strtolower( wp_generate_password( 32, false, false ) );
		if ( '' === $operation || '' === $token ) {
			return new WP_Error( 'vrodos_invalid_temporary_path', 'A valid operation and random token are required.' );
		}
		$directory = self::join( $root, 'tmp', $operation, $token );
		if ( ! wp_mkdir_p( $directory ) || self::path_contains_link( $directory, $root ) ) {
			return new WP_Error( 'vrodos_storage_unavailable', 'VRodos could not prepare temporary storage.' );
		}
		$directory = self::resolved_path( $directory );
		return self::path_is_within( $directory, $root )
			? trailingslashit( $directory )
			: new WP_Error( 'vrodos_storage_unavailable', 'The temporary directory resolves outside the private site root.' );
	}

	public static function published_project_directory( int $project_id, string $role = '' ) {
		if ( $project_id < 1 || ( '' !== $role && ! in_array( $role, [ 'clients', 'media' ], true ) ) ) {
			return new WP_Error( 'vrodos_invalid_publication_path', 'The requested publication path is invalid.' );
		}
		$uploads = wp_upload_dir( null, true );
		if ( ! empty( $uploads['error'] ) ) {
			return new WP_Error( 'vrodos_uploads_unavailable', (string) $uploads['error'] );
		}
		$parts = [ (string) $uploads['basedir'], 'vrodos', 'published', 'projects', (string) $project_id ];
		if ( '' !== $role ) {
			$parts[] = $role;
		}
		$directory = self::join( ...$parts );
		$uploads_root = self::resolved_path( (string) $uploads['basedir'] );
		if ( ! wp_mkdir_p( $directory ) || self::path_contains_link( $directory, $uploads_root ) ) {
			return new WP_Error( 'vrodos_publication_unavailable', 'VRodos could not prepare the project publication directory.' );
		}
		$directory = self::resolved_path( $directory );
		return self::path_is_within( $directory, $uploads_root )
			? trailingslashit( $directory )
			: new WP_Error( 'vrodos_publication_unavailable', 'The publication directory resolves outside WordPress uploads.' );
	}

	/**
	 * Install cache headers for immutable published media and mutable client HTML.
	 *
	 * The marked block is safe to refresh on every build and preserves unrelated
	 * directives in the publication root's .htaccess file.
	 */
	public static function ensure_published_cache_policy() {
		$uploads = wp_upload_dir( null, false );
		if ( ! empty( $uploads['error'] ) ) {
			return self::published_cache_policy_error( (string) $uploads['error'] );
		}

		$uploads_root = self::resolved_path( (string) ( $uploads['basedir'] ?? '' ) );
		$published_root = self::join( $uploads_root, 'vrodos', 'published' );
		if (
			'' === $uploads_root
			|| ! wp_mkdir_p( $published_root )
			|| self::path_contains_link( $published_root, $uploads_root )
			|| ! self::path_is_within( $published_root, $uploads_root )
		) {
			return self::published_cache_policy_error( 'VRodos could not prepare a safe publication root for its HTTP cache policy.' );
		}

		if ( ! function_exists( 'insert_with_markers' ) ) {
			require_once ABSPATH . 'wp-admin/includes/misc.php';
		}
		$rules = self::published_cache_policy_rules();
		$htaccess = trailingslashit( self::resolved_path( $published_root ) ) . '.htaccess';
		if ( ! function_exists( 'insert_with_markers' ) || ! insert_with_markers( $htaccess, 'VRodos Published Cache', $rules ) ) {
			return self::published_cache_policy_error( 'VRodos could not update the published-assets .htaccess cache policy. Configure the equivalent server rules manually.' );
		}

		delete_option( self::PUBLISHED_CACHE_POLICY_ERROR_OPTION );
		return true;
	}

	private static function published_cache_policy_rules(): array {
		return [
			'<IfModule mod_setenvif.c>',
			'SetEnvIf Request_URI "/vrodos/published/projects/[0-9]+/media/[a-f0-9]{64}\\.[A-Za-z0-9]+$" VRODOS_IMMUTABLE_MEDIA',
			'SetEnvIf Request_URI "/vrodos/published/projects/[0-9]+/clients/[^/]+\\.html$" VRODOS_UNCACHED_CLIENT',
			'</IfModule>',
			'<IfModule mod_headers.c>',
			'Header always set Cache-Control "public, max-age=31536000, immutable" env=VRODOS_IMMUTABLE_MEDIA',
			'Header always set Cache-Control "no-store, no-cache, must-revalidate" env=VRODOS_UNCACHED_CLIENT',
			'Header always set Pragma "no-cache" env=VRODOS_UNCACHED_CLIENT',
			'Header always set Expires "0" env=VRODOS_UNCACHED_CLIENT',
			'</IfModule>',
		];
	}

	private static function published_cache_policy_error( string $message ): WP_Error {
		$error = new WP_Error( 'vrodos_published_cache_policy_unavailable', $message );
		update_option(
			self::PUBLISHED_CACHE_POLICY_ERROR_OPTION,
			[
				'message'   => $message,
				'updatedAt' => current_time( 'mysql', true ),
			],
			false
		);
		return $error;
	}

	public static function published_project_url( int $project_id, string $role = '', string $relative = '' ) {
		if ( $project_id < 1 || ( '' !== $role && ! in_array( $role, [ 'clients', 'media' ], true ) ) ) {
			return new WP_Error( 'vrodos_invalid_publication_url', 'The requested publication URL is invalid.' );
		}
		$uploads = wp_upload_dir( null, false );
		if ( ! empty( $uploads['error'] ) ) {
			return new WP_Error( 'vrodos_uploads_unavailable', (string) $uploads['error'] );
		}
		$url = trailingslashit( (string) $uploads['baseurl'] ) . 'vrodos/published/projects/' . $project_id . '/';
		if ( '' !== $role ) {
			$url .= $role . '/';
		}
		return $url . ltrim( str_replace( '\\', '/', $relative ), '/' );
	}

	public static function store_uploaded_attachment( array $file, int $owner_id, string $owner_type, string $role, string $profile = '' ) {
		$error = (int) ( $file['error'] ?? UPLOAD_ERR_NO_FILE );
		if ( UPLOAD_ERR_OK !== $error || empty( $file['tmp_name'] ) || ! is_file( (string) $file['tmp_name'] ) ) {
			return new WP_Error( 'vrodos_upload_invalid', 'The uploaded file is incomplete or invalid.' );
		}
		$name = sanitize_file_name( (string) ( $file['name'] ?? 'upload.bin' ) );
		if ( '' === $name ) {
			return new WP_Error( 'vrodos_upload_invalid_name', 'The uploaded filename is invalid.' );
		}
		$checked = wp_check_filetype_and_ext( (string) $file['tmp_name'], $name );
		$mime    = (string) ( $checked['type'] ?? '' );
		if ( '' === $mime || strtolower( (string) ( $checked['ext'] ?? '' ) ) !== strtolower( pathinfo( $name, PATHINFO_EXTENSION ) ) ) {
			return new WP_Error( 'vrodos_upload_invalid_type', 'WordPress rejected the uploaded file type.' );
		}
		return self::store_attachment_file( (string) $file['tmp_name'], $name, $mime, $owner_id, $owner_type, $role, $profile, true );
	}

	public static function store_attachment_bytes( string $bytes, string $filename, string $mime, int $owner_id, string $owner_type, string $role ) {
		$directory = self::private_entity_directory( $owner_type, $owner_id, $role );
		if ( is_wp_error( $directory ) ) {
			return $directory;
		}
		$filename    = wp_unique_filename( $directory, sanitize_file_name( $filename ) );
		$temporary   = $directory . '.' . wp_generate_password( 20, false, false ) . '.partial';
		$destination = $directory . $filename;
		if ( false === file_put_contents( $temporary, $bytes, LOCK_EX ) || ! @rename( $temporary, $destination ) ) {
			wp_delete_file( $temporary );
			return new WP_Error( 'vrodos_storage_write_failed', 'VRodos could not store the uploaded content.' );
		}
		return self::insert_private_attachment( $destination, $filename, $mime, $owner_id, $owner_type, $role );
	}

	public static function import_existing_file( string $source, string $filename, string $mime, int $owner_id, string $owner_type, string $role, string $profile = '' ) {
		return self::store_attachment_file( $source, $filename, $mime, $owner_id, $owner_type, $role, $profile, false );
	}

	/** Atomically promote a validated staged GLB without copying its bytes again. */
	public static function promote_private_temporary_glb( string $source, string $filename, int $asset_id ) {
		$root = self::private_site_root();
		if ( is_wp_error( $root ) ) {
			return $root;
		}

		$source          = self::normalize_absolute_path( $source );
		$resolved_source = self::resolved_path( $source );
		$temporary_root  = self::join( $root, 'tmp' );
		if (
			! is_file( $source )
			|| is_link( $source )
			|| ! self::path_is_within( $resolved_source, $temporary_root )
			|| self::path_contains_link( $source, $root )
		) {
			return new WP_Error( 'vrodos_invalid_temporary_source', 'The promoted file must be an unlinked file inside VRodos private temporary storage.' );
		}

		$directory = self::private_entity_directory( 'asset', $asset_id, 'source' );
		if ( is_wp_error( $directory ) ) {
			return $directory;
		}
		$filename = wp_unique_filename( $directory, sanitize_file_name( $filename ) );
		if ( '' === $filename ) {
			return new WP_Error( 'vrodos_upload_invalid_name', 'The promoted filename is invalid.' );
		}

		$destination = $directory . $filename;
		if ( ! @rename( $source, $destination ) ) {
			return new WP_Error( 'vrodos_storage_promotion_failed', 'VRodos could not promote the validated temporary file.' );
		}
		$attachment_id = self::insert_private_attachment( $destination, $filename, 'model/gltf-binary', $asset_id, 'asset', 'source', $source );
		if ( is_wp_error( $attachment_id ) ) {
			return $attachment_id;
		}

		return (int) $attachment_id;
	}

	public static function register_existing_private_attachment( string $path, string $mime, int $owner_id, string $owner_type, string $role, string $profile = '' ) {
		$directory = self::private_entity_directory( $owner_type, $owner_id, $role, $profile );
		if ( is_wp_error( $directory ) ) {
			return $directory;
		}
		if ( ! is_file( $path ) || ! self::path_is_within( $path, $directory ) ) {
			return new WP_Error( 'vrodos_unowned_private_file', 'The file is outside the requested private storage role.' );
		}
		return self::insert_private_attachment( $path, basename( $path ), $mime, $owner_id, $owner_type, $role );
	}

	public static function authoring_url_for_attachment( int $attachment_id, string $image_size = '' ): string {
		if ( '1' !== (string) get_post_meta( $attachment_id, self::PRIVATE_MARKER_META, true ) ) {
			$url = '' !== $image_size
				? wp_get_attachment_image_url( $attachment_id, $image_size )
				: wp_get_attachment_url( $attachment_id );
			return is_string( $url ) ? $url : '';
		}
		$args = [
			'action' => 'vrodos_private_media',
			'id'     => $attachment_id,
		];
		if ( '' !== $image_size ) {
			$args['size'] = sanitize_key( $image_size );
		}
		return add_query_arg( $args, admin_url( 'admin-ajax.php' ) );
	}

	public static function filter_private_attachment_url( string $url, int $attachment_id ): string {
		return self::is_private_attachment( $attachment_id )
			? add_query_arg( [ 'action' => 'vrodos_private_media', 'id' => $attachment_id ], admin_url( 'admin-ajax.php' ) )
			: $url;
	}

	/** Keep WordPress from replacing an authenticated endpoint with a thumbnail filename. */
	public static function filter_private_image_downsize( $downsize, int $attachment_id, $size ) {
		if ( ! self::is_private_attachment( $attachment_id ) || ! wp_attachment_is_image( $attachment_id ) ) {
			return $downsize;
		}
		$metadata = wp_get_attachment_metadata( $attachment_id );
		$width = absint( $metadata['width'] ?? 0 );
		$height = absint( $metadata['height'] ?? 0 );
		$image_size = '';
		$intermediate = image_get_intermediate_size( $attachment_id, $size );
		if ( $intermediate ) {
			// Array dimensions also resolve to an existing named size in attachment metadata.
			foreach ( (array) ( $metadata['sizes'] ?? [] ) as $name => $candidate ) {
				if ( ( $candidate['file'] ?? '' ) === ( $intermediate['file'] ?? '' ) && ! empty( $candidate['file'] ) ) {
					$image_size = (string) $name;
					$width = absint( $intermediate['width'] );
					$height = absint( $intermediate['height'] );
					break;
				}
			}
		}
		[ $width, $height ] = image_constrain_size_for_editor( $width, $height, $size );
		return [ self::authoring_url_for_attachment( $attachment_id, $image_size ), $width, $height, '' !== $image_size ];
	}

	public static function is_private_attachment( int $attachment_id ): bool {
		return '1' === (string) get_post_meta( $attachment_id, self::PRIVATE_MARKER_META, true );
	}

	public static function attachment_is_owned_by( int $attachment_id, string $owner_type, int $owner_id ): bool {
		return
			$attachment_id > 0
			&& self::is_private_attachment( $attachment_id )
			&& (string) get_post_meta( $attachment_id, self::OWNER_TYPE_META, true ) === $owner_type
			&& absint( get_post_meta( $attachment_id, self::OWNER_ID_META, true ) ) === $owner_id;
	}

	public static function attachment_has_role( int $attachment_id, string $role ): bool {
		return $attachment_id > 0
			&& self::is_private_attachment( $attachment_id )
			&& sanitize_key( (string) get_post_meta( $attachment_id, self::ROLE_META, true ) ) === sanitize_key( $role );
	}

	/** @return int[] */
	public static function owned_attachment_ids( string $owner_type, int $owner_id, string $role = '' ): array {
		if ( ! in_array( $owner_type, [ 'asset', 'scene' ], true ) || $owner_id < 1 ) {
			return [];
		}
		$meta_query = [
			'relation' => 'AND',
			[ 'key' => self::PRIVATE_MARKER_META, 'value' => '1' ],
			[ 'key' => self::OWNER_TYPE_META, 'value' => $owner_type ],
			[ 'key' => self::OWNER_ID_META, 'value' => $owner_id, 'type' => 'NUMERIC' ],
		];
		if ( '' !== $role ) {
			$meta_query[] = [ 'key' => self::ROLE_META, 'value' => sanitize_key( $role ) ];
		}

		return array_map(
			'absint',
			get_posts(
				[
					'post_type'      => 'attachment',
					'post_status'    => 'any',
					'fields'         => 'ids',
					'posts_per_page' => -1,
					'meta_query'     => $meta_query,
				]
			)
		);
	}

	public static function mark_attachment_private( int $attachment_id, int $owner_id, string $owner_type, string $role ): bool {
		$values = [
			self::PRIVATE_MARKER_META => '1',
			self::OWNER_ID_META       => $owner_id,
			self::OWNER_TYPE_META     => $owner_type,
			self::ROLE_META           => $role,
		];
		foreach ( $values as $key => $value ) {
			$updated = update_post_meta( $attachment_id, $key, $value );
			if ( false === $updated && (string) get_post_meta( $attachment_id, $key, true ) !== (string) $value ) {
				return false;
			}
		}
		return true;
	}

	/** Copy, verify, and switch one existing attachment without changing its ID or GUID. */
	public static function migrate_attachment( int $attachment_id, int $owner_id, string $owner_type, string $role, string $profile = '' ) {
		$source = self::resolve_migration_attachment_source( $attachment_id );
		if ( is_wp_error( $source ) ) {
			return $source;
		}
		$old_metadata = wp_get_attachment_metadata( $attachment_id );
		$legacy_files = self::attachment_file_inventory( $source, is_array( $old_metadata ) ? $old_metadata : [] );
		$directory = self::private_entity_directory( $owner_type, $owner_id, $role, $profile );
		if ( is_wp_error( $directory ) ) {
			return $directory;
		}
		$destination = $directory . wp_unique_filename( $directory, basename( $source ) );
		$temporary   = $destination . '.' . wp_generate_password( 20, false, false ) . '.partial';
		$hash        = hash_file( 'sha256', $source );
		if ( ! @copy( $source, $temporary ) || filesize( $source ) !== filesize( $temporary ) || hash_file( 'sha256', $temporary ) !== $hash || ! @rename( $temporary, $destination ) ) {
			wp_delete_file( $temporary );
			return new WP_Error( 'vrodos_migration_copy_failed', 'The attachment copy could not be verified and finalized.' );
		}
		if ( ! self::ensure_attached_file( $attachment_id, $destination ) ) {
			wp_delete_file( $destination );
			return new WP_Error( 'vrodos_migration_database_failed', 'WordPress rejected the migrated attachment path.' );
		}
		if ( ! self::mark_attachment_private( $attachment_id, $owner_id, $owner_type, $role ) ) {
			self::ensure_attached_file( $attachment_id, $source );
			self::clear_private_marker( $attachment_id );
			wp_delete_file( $destination );
			return new WP_Error( 'vrodos_migration_database_failed', 'WordPress rejected the migrated attachment ownership.' );
		}
		if ( wp_attachment_is_image( $attachment_id ) ) {
			if ( ! function_exists( 'wp_generate_attachment_metadata' ) ) {
				require_once ABSPATH . 'wp-admin/includes/image.php';
			}
			$metadata = wp_generate_attachment_metadata( $attachment_id, $destination );
			$metadata_file = is_array( $metadata ) ? (string) ( $metadata['file'] ?? '' ) : '';
			$primary_path  = self::is_absolute_path( $metadata_file )
				? wp_normalize_path( $metadata_file )
				: dirname( $destination ) . DIRECTORY_SEPARATOR . basename( $metadata_file );
			if (
				! is_array( $metadata )
				|| ! is_file( $primary_path )
				|| ! self::path_is_within( self::resolved_path( $primary_path ), $directory )
				|| ! self::ensure_attachment_metadata( $attachment_id, $metadata )
				|| ! self::ensure_attached_file( $attachment_id, $primary_path )
			) {
				self::delete_generated_image_files( $destination, is_array( $metadata ) ? $metadata : [] );
				self::ensure_attached_file( $attachment_id, $source );
				if ( is_array( $old_metadata ) ) {
					wp_update_attachment_metadata( $attachment_id, $old_metadata );
				}
				self::clear_private_marker( $attachment_id );
				wp_delete_file( $destination );
				return new WP_Error( 'vrodos_migration_metadata_failed', 'WordPress rejected the migrated image metadata.' );
			}
			$destination = $primary_path;
		}
		return [ 'attachmentId' => $attachment_id, 'source' => wp_normalize_path( $source ), 'legacyFiles' => $legacy_files, 'destination' => wp_normalize_path( $destination ), 'sha256' => $hash, 'sizeBytes' => (int) filesize( $destination ) ];
	}

	/** Repair an interrupted migration's attachment path after validating private ownership and containment. */
	public static function repair_private_attachment_path( int $attachment_id, string $path ): bool {
		$root = self::private_site_root( false );
		return
			self::is_private_attachment( $attachment_id )
			&& is_string( $root )
			&& is_file( $path )
			&& self::path_is_within( $path, $root )
			&& self::ensure_attached_file( $attachment_id, $path );
	}

	private static function attachment_file_inventory( string $source, array $metadata ): array {
		$paths = [ wp_normalize_path( $source ) ];
		$directory = dirname( $source );
		foreach ( (array) ( $metadata['sizes'] ?? [] ) as $size ) {
			$file = is_array( $size ) ? basename( (string) ( $size['file'] ?? '' ) ) : '';
			if ( '' !== $file ) {
				$paths[] = wp_normalize_path( $directory . DIRECTORY_SEPARATOR . $file );
			}
		}
		$inventory = [];
		foreach ( array_unique( $paths ) as $path ) {
			if ( is_file( $path ) && ! is_link( $path ) ) {
				$inventory[] = [ 'path' => $path, 'sha256' => hash_file( 'sha256', $path ), 'sizeBytes' => (int) filesize( $path ) ];
			}
		}
		return $inventory;
	}

	public static function serve_private_media(): void {
		$method = strtoupper( (string) ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) );
		if ( ! in_array( $method, [ 'GET', 'HEAD' ], true ) ) {
			status_header( 405 );
			header( 'Allow: GET, HEAD' );
			exit;
		}
		if ( isset( $_GET['staging_token'] ) ) {
			self::serve_private_staging_file();
		}
		$attachment_id = absint( $_GET['id'] ?? 0 );
		if ( ! $attachment_id || ! self::is_private_attachment( $attachment_id ) || ! is_user_logged_in() ) {
			status_header( 404 );
			exit;
		}
		$owner_id   = absint( get_post_meta( $attachment_id, self::OWNER_ID_META, true ) );
		$owner_type = (string) get_post_meta( $attachment_id, self::OWNER_TYPE_META, true );
		if ( ! self::current_user_can_access_owner( $owner_type, $owner_id ) ) {
			status_header( 403 );
			exit;
		}
		$path = get_attached_file( $attachment_id, true );
		$root = self::private_site_root( false );
		$mime               = get_post_mime_type( $attachment_id ) ?: 'application/octet-stream';
		$requested_size_raw = (string) wp_unslash( $_GET['size'] ?? '' );
		$requested_size     = sanitize_key( $requested_size_raw );
		if ( $requested_size_raw !== $requested_size ) {
			status_header( 404 );
			exit;
		}
		if ( '' !== $requested_size && is_string( $path ) ) {
			$metadata = wp_get_attachment_metadata( $attachment_id );
			$filename = basename( (string) ( is_array( $metadata ) ? ( $metadata['sizes'][ $requested_size ]['file'] ?? '' ) : '' ) );
			$path     = '' !== $filename ? dirname( $path ) . DIRECTORY_SEPARATOR . $filename : '';
			$checked  = wp_check_filetype( $filename );
			if ( ! empty( $checked['type'] ) ) {
				$mime = (string) $checked['type'];
			}
		}
		if ( ! is_string( $path ) || ! is_string( $root ) || ! is_file( $path ) || ! self::path_is_within( $path, $root ) ) {
			status_header( 404 );
			exit;
		}

		self::stream_private_path( $path, $mime );
	}

	private static function private_file_etag( int $size, int $modified_at ): string {
		return sprintf( 'W/"%x-%x"', max( 0, $size ), max( 0, $modified_at ) );
	}

	private static function request_cache_validator_matches( string $etag, int $modified_at ): bool {
		$if_none_match = trim( (string) ( $_SERVER['HTTP_IF_NONE_MATCH'] ?? '' ) );
		if ( '' !== $if_none_match ) {
			$requested_etags = array_map( 'trim', explode( ',', $if_none_match ) );
			return in_array( '*', $requested_etags, true ) || in_array( $etag, $requested_etags, true );
		}

		$if_modified_since = trim( (string) ( $_SERVER['HTTP_IF_MODIFIED_SINCE'] ?? '' ) );
		if ( '' === $if_modified_since ) {
			return false;
		}

		$requested_modified_at = strtotime( $if_modified_since );
		return false !== $requested_modified_at && $requested_modified_at >= $modified_at;
	}

	private static function stream_private_path( string $path, string $mime, bool $allow_revalidation = true ): void {
		$size            = (int) filesize( $path );
		$modified_at     = max( 0, (int) filemtime( $path ) );
		$start           = 0;
		$end             = max( 0, $size - 1 );
		$range_header    = trim( (string) ( $_SERVER['HTTP_RANGE'] ?? '' ) );
		$has_range       = '' !== $range_header;

		while ( ob_get_level() > 0 ) {
			ob_end_clean();
		}

		if ( $allow_revalidation ) {
			$etag = self::private_file_etag( $size, $modified_at );
			header_remove( 'Expires' );
			header_remove( 'Pragma' );
			header( 'Cache-Control: private, max-age=0, must-revalidate' );
			header( 'ETag: ' . $etag );
			header( 'Last-Modified: ' . gmdate( 'D, d M Y H:i:s', $modified_at ) . ' GMT' );

			if ( ! $has_range && self::request_cache_validator_matches( $etag, $modified_at ) ) {
				status_header( 304 );
				exit;
			}
		} else {
			nocache_headers();
			header( 'Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0' );
		}

		if ( $has_range && preg_match( '/^bytes=(\d*)-(\d*)$/', $range_header, $matches ) ) {
			if ( '' === $matches[1] && '' !== $matches[2] ) {
				$length = min( $size, (int) $matches[2] );
				$start  = $size - $length;
			} else {
				$start = (int) $matches[1];
				$end   = '' !== $matches[2] ? min( $end, (int) $matches[2] ) : $end;
			}
			if ( $start > $end || $start >= $size ) {
				status_header( 416 );
				header( 'Content-Range: bytes */' . $size );
				exit;
			}
			status_header( 206 );
			header( sprintf( 'Content-Range: bytes %d-%d/%d', $start, $end, $size ) );
		}

		header( 'Accept-Ranges: bytes' );
		header( 'Content-Type: ' . sanitize_mime_type( $mime ) );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'Content-Length: ' . ( $end - $start + 1 ) );
		header( 'Content-Disposition: inline; filename="' . sanitize_file_name( basename( $path ) ) . '"' );
		if ( 'HEAD' === strtoupper( (string) ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) ) ) {
			exit;
		}

		$handle = fopen( $path, 'rb' );
		if ( false === $handle ) {
			status_header( 500 );
			exit;
		}
		fseek( $handle, $start );
		$remaining = $end - $start + 1;
		while ( $remaining > 0 && ! feof( $handle ) ) {
			$chunk = fread( $handle, min( 1024 * 1024, $remaining ) );
			if ( false === $chunk ) {
				break;
			}
			echo $chunk;
			$remaining -= strlen( $chunk );
			flush();
		}
		fclose( $handle );
		exit;
	}

	private static function serve_private_staging_file(): void {
		if ( ! is_user_logged_in() ) {
			status_header( 404 );
			exit;
		}
		$token = sanitize_key( (string) wp_unslash( $_GET['staging_token'] ?? '' ) );
		$file  = sanitize_file_name( (string) wp_unslash( $_GET['file'] ?? '' ) );
		$root  = self::private_site_root( false );
		if ( '' === $token || '' === $file || ! is_string( $root ) ) {
			status_header( 404 );
			exit;
		}
		$session  = self::join( $root, 'tmp', 'import', $token );
		$manifest = json_decode( (string) @file_get_contents( self::join( $session, 'manifest.json' ) ), true );
		$path     = self::join( $session, $file );
		if (
			! is_array( $manifest ) ||
			get_current_user_id() !== absint( $manifest['user_id'] ?? 0 ) ||
			! current_user_can( 'edit_post', absint( $manifest['project_id'] ?? 0 ) ) ||
			! is_file( $path ) ||
			! self::path_is_within( $path, $session )
		) {
			status_header( 403 );
			exit;
		}
		$checked = wp_check_filetype( $file );
		self::stream_private_path( $path, (string) ( $checked['type'] ?? 'application/octet-stream' ), false );
	}

	public static function delete_private_attachment_file( int $attachment_id ): void {
		if ( ! self::is_private_attachment( $attachment_id ) ) {
			return;
		}
		$path = get_attached_file( $attachment_id, true );
		$root = self::private_site_root( false );
		if ( is_string( $path ) && is_string( $root ) && is_file( $path ) && self::path_is_within( $path, $root ) ) {
			wp_delete_file( $path );
		}
	}

	/** Delete only attachments explicitly marked as owned by this entity. */
	public static function delete_owned_attachments( string $owner_type, int $owner_id ): void {
		if ( ! in_array( $owner_type, [ 'asset', 'scene' ], true ) || $owner_id < 1 ) {
			return;
		}
		$ids = get_posts(
			[
				'post_type'      => 'attachment',
				'post_status'    => 'any',
				'fields'         => 'ids',
				'posts_per_page' => -1,
				'meta_query'     => [
					'relation' => 'AND',
					[ 'key' => self::PRIVATE_MARKER_META, 'value' => '1' ],
					[ 'key' => self::OWNER_TYPE_META, 'value' => $owner_type ],
					[ 'key' => self::OWNER_ID_META, 'value' => $owner_id, 'type' => 'NUMERIC' ],
				],
			]
		);
		foreach ( $ids as $attachment_id ) {
			wp_delete_attachment( (int) $attachment_id, true );
		}
	}

	public static function delete_attachment_if_owned_by( int $attachment_id, string $owner_type, int $owner_id ): bool {
		if ( ! self::attachment_is_owned_by( $attachment_id, $owner_type, $owner_id ) ) {
			return false;
		}
		return (bool) wp_delete_attachment( $attachment_id, true );
	}

	/** Atomically switch one or more owner metadata references, then retire only marked old files. */
	public static function replace_attachment_references( int $owner_id, string $owner_type, array $meta_keys, int $new_attachment_id ) {
		$meta_keys = array_values( array_unique( array_filter( array_map( 'sanitize_key', $meta_keys ) ) ) );
		return self::replace_attachment_reference_map( $owner_id, $owner_type, array_fill_keys( $meta_keys, $new_attachment_id ) );
	}

	/** Switch a set of owned files together, restoring all prior references on failure. */
	public static function replace_attachment_reference_map( int $owner_id, string $owner_type, array $references ) {
		if ( $owner_id < 1 || ! in_array( $owner_type, [ 'asset', 'scene' ], true ) || empty( $references ) ) {
			return new WP_Error( 'vrodos_invalid_attachment_replacement', 'The replacement attachment is not owned by this entity.' );
		}
		foreach ( $references as $key => $id ) {
			if ( ! is_string( $key ) || '' === $key || sanitize_key( $key ) !== $key || ! self::attachment_is_owned_by( (int) $id, $owner_type, $owner_id ) ) {
				return new WP_Error( 'vrodos_invalid_attachment_replacement', 'The replacement attachment is not owned by this entity.' );
			}
		}
		$previous = [];
		$changed = [];
		foreach ( $references as $meta_key => $new_attachment_id ) {
			$new_attachment_id = (int) $new_attachment_id;
			$previous[ $meta_key ] = get_post_meta( $owner_id, $meta_key, true );
			$updated = update_post_meta( $owner_id, $meta_key, $new_attachment_id );
			if ( false === $updated && absint( get_post_meta( $owner_id, $meta_key, true ) ) !== $new_attachment_id ) {
				foreach ( $changed as $changed_key ) {
					if ( '' === $previous[ $changed_key ] ) {
						delete_post_meta( $owner_id, $changed_key );
					} else {
						update_post_meta( $owner_id, $changed_key, $previous[ $changed_key ] );
					}
				}
				foreach ( array_unique( array_values( $references ) ) as $id ) {
					self::delete_unreferenced_attachment_if_owned_by( (int) $id, $owner_type, $owner_id );
				}
				return new WP_Error( 'vrodos_attachment_switch_failed', 'WordPress rejected the replacement attachment reference.' );
			}
			$changed[] = $meta_key;
		}
		foreach ( array_unique( array_map( 'absint', $previous ) ) as $old_attachment_id ) {
			if ( $old_attachment_id > 0 ) {
				self::delete_unreferenced_attachment_if_owned_by( $old_attachment_id, $owner_type, $owner_id );
			}
		}
		return true;
	}

	/** Retire a released source without deleting media still used by its owner. */
	public static function delete_unreferenced_attachment_if_owned_by( int $attachment_id, string $owner_type, int $owner_id ): bool {
		return ! self::owner_references_attachment( $owner_id, $owner_type, $attachment_id )
			&& self::delete_attachment_if_owned_by( $attachment_id, $owner_type, $owner_id );
	}

	private static function owner_references_attachment( int $owner_id, string $owner_type, int $attachment_id ): bool {
		$keys = 'scene' === $owner_type
			? [ '_thumbnail_id', 'vrodos_scene_bg_image' ]
			: [
				'_thumbnail_id',
				'vrodos_asset3d_glb',
				'vrodos_asset3d_headset_baked_glb',
				'vrodos_asset3d_audio',
				'vrodos_asset3d_video',
				'_vrodos_video_source',
				'vrodos_asset3d_image',
				'vrodos_asset3d_door_image',
				'vrodos_asset3d_poi_imgtxt_image',
				'vrodos_asset3d_text_file',
				'vrodos_asset3d_screenimage',
			];
		foreach ( $keys as $key ) {
			if ( absint( get_post_meta( $owner_id, $key, true ) ) === $attachment_id ) {
				return true;
			}
		}
		return false;
	}

	public static function delete_project_publication( int $project_id ): void {
		$directory = self::published_project_directory( $project_id );
		$uploads   = wp_upload_dir( null, false );
		$root      = self::join( (string) ( $uploads['basedir'] ?? '' ), 'vrodos', 'published', 'projects' );
		if ( is_wp_error( $directory ) || $project_id < 1 || is_link( untrailingslashit( $directory ) ) || ! self::path_is_within( $directory, $root ) ) {
			return;
		}
		self::delete_owned_directory_tree( untrailingslashit( $directory ), $root );
	}

	public static function purge_site_storage(): void {
		$private_root = self::private_site_root( false );
		if ( is_string( $private_root ) && ! is_link( untrailingslashit( $private_root ) ) && basename( untrailingslashit( $private_root ) ) === 'site-' . get_current_blog_id() ) {
			self::delete_owned_directory_tree( untrailingslashit( $private_root ), dirname( untrailingslashit( $private_root ) ) );
		}
		$uploads = wp_upload_dir( null, false );
		$projects_root = self::join( (string) ( $uploads['basedir'] ?? '' ), 'vrodos', 'published', 'projects' );
		$published_root = self::join( (string) ( $uploads['basedir'] ?? '' ), 'vrodos', 'published' );
		if ( is_dir( $projects_root ) && ! is_link( $projects_root ) && self::path_is_within( $projects_root, $published_root ) ) {
			self::delete_owned_directory_tree( $projects_root, $published_root );
		}
	}

	public static function render_storage_diagnostic(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$root = self::private_site_root();
		if ( is_wp_error( $root ) ) {
			printf( '<div class="notice notice-error"><p><strong>VRodos storage is disabled:</strong> %s</p></div>', esc_html( $root->get_error_message() ) );
			return;
		}
		if ( ! self::storage_schema_ready() ) {
			echo '<div class="notice notice-warning"><p><strong>VRodos storage migration required:</strong> run <code>wp vrodos storage audit --format=json</code>, then the migrate and verify rollout before resuming authoring.</p></div>';
		}
		$cache_policy_error = get_option( self::PUBLISHED_CACHE_POLICY_ERROR_OPTION, [] );
		if ( is_array( $cache_policy_error ) && ! empty( $cache_policy_error['message'] ) ) {
			printf(
				'<div class="notice notice-warning"><p><strong>VRodos published-asset caching needs server configuration:</strong> %s See <code>documentation/development/storage.md</code>.</p></div>',
				esc_html( (string) $cache_policy_error['message'] )
			);
		}
	}

	public static function path_is_within( string $path, string $root ): bool {
		$path = rtrim( self::normalize_absolute_path( $path ), '/' );
		$root = rtrim( self::normalize_absolute_path( $root ), '/' );
		if ( DIRECTORY_SEPARATOR === '\\' ) {
			$path = strtolower( $path );
			$root = strtolower( $root );
		}
		return $path === $root || str_starts_with( $path . '/', $root . '/' );
	}

	private static function store_attachment_file( string $source, string $filename, string $mime, int $owner_id, string $owner_type, string $role, string $profile, bool $move ) {
		$directory = self::private_entity_directory( $owner_type, $owner_id, $role, $profile );
		if ( is_wp_error( $directory ) ) {
			return $directory;
		}
		$filename    = wp_unique_filename( $directory, sanitize_file_name( $filename ) );
		$destination = $directory . $filename;
		$temporary   = $destination . '.' . wp_generate_password( 20, false, false ) . '.partial';
		if ( ! @copy( $source, $temporary ) || filesize( $source ) !== filesize( $temporary ) || hash_file( 'sha256', $source ) !== hash_file( 'sha256', $temporary ) ) {
			wp_delete_file( $temporary );
			return new WP_Error( 'vrodos_storage_copy_failed', 'VRodos could not verify the stored upload.' );
		}
		if ( ! @rename( $temporary, $destination ) ) {
			wp_delete_file( $temporary );
			return new WP_Error( 'vrodos_storage_finalize_failed', 'VRodos could not finalize the stored upload.' );
		}
		$attachment_id = self::insert_private_attachment( $destination, $filename, $mime, $owner_id, $owner_type, $role );
		if ( is_wp_error( $attachment_id ) ) {
			wp_delete_file( $destination );
			return $attachment_id;
		}
		if ( $move ) {
			wp_delete_file( $source );
		}
		return $attachment_id;
	}

	private static function insert_private_attachment( string $path, string $filename, string $mime, int $owner_id, string $owner_type, string $role, string $restore_path_on_failure = '' ) {
		$guid = add_query_arg( 'vrodos-private-guid', wp_generate_uuid4(), home_url( '/' ) );
		$id   = wp_insert_attachment(
			[
				'post_mime_type' => sanitize_mime_type( $mime ),
				'post_title'     => preg_replace( '/\.[^.]+$/', '', $filename ),
				'post_content'   => '',
				'post_status'    => 'inherit',
				'post_parent'    => $owner_id,
				'guid'           => $guid,
			],
			$path,
			$owner_id,
			true
		);
		if ( is_wp_error( $id ) ) {
			if ( '' !== $restore_path_on_failure && is_file( $path ) && ! @rename( $path, $restore_path_on_failure ) ) {
				return new WP_Error( 'vrodos_storage_promotion_rollback_failed', 'VRodos could not register or restore the validated temporary file.' );
			}
			return $id;
		}
		if ( ! self::mark_attachment_private( (int) $id, $owner_id, $owner_type, $role ) || ! self::ensure_attached_file( (int) $id, $path ) ) {
			$restored = '' === $restore_path_on_failure || ! is_file( $path ) || @rename( $path, $restore_path_on_failure );
			wp_delete_attachment( (int) $id, true );
			if ( ! $restored ) {
				return new WP_Error( 'vrodos_storage_promotion_rollback_failed', 'VRodos could not register or restore the validated temporary file.' );
			}
			return new WP_Error( 'vrodos_attachment_database_failed', 'WordPress rejected the private attachment metadata.' );
		}

		if ( wp_attachment_is_image( (int) $id ) ) {
			if ( ! function_exists( 'wp_generate_attachment_metadata' ) ) {
				require_once ABSPATH . 'wp-admin/includes/image.php';
			}
			$metadata = wp_generate_attachment_metadata( (int) $id, $path );
			if ( ! is_array( $metadata ) || ! self::ensure_attachment_metadata( (int) $id, $metadata ) ) {
				self::delete_generated_image_files( $path, is_array( $metadata ) ? $metadata : [] );
				wp_delete_attachment( (int) $id, true );
				return new WP_Error( 'vrodos_attachment_metadata_failed', 'WordPress could not create image attachment metadata.' );
			}
		}
		return (int) $id;
	}

	private static function ensure_attached_file( int $attachment_id, string $path ): bool {
		$stored_path = DIRECTORY_SEPARATOR === '\\'
			? wp_slash( str_replace( '/', '\\', wp_normalize_path( $path ) ) )
			: $path;
		$updated = update_attached_file( $attachment_id, $stored_path );
		$current = get_attached_file( $attachment_id, true );
		return false !== $updated || ( is_string( $current ) && wp_normalize_path( $current ) === wp_normalize_path( $path ) );
	}

	private static function ensure_attachment_metadata( int $attachment_id, array $metadata ): bool {
		$updated = wp_update_attachment_metadata( $attachment_id, $metadata );
		return false !== $updated || wp_get_attachment_metadata( $attachment_id ) === $metadata;
	}

	private static function replace_glb_source_path_records( int $asset_id, string $old_path, string $new_path ): void {
		$derivative_meta = get_post_meta( $asset_id, '_vrodos_asset3d_glb_derivatives', true );
		if ( is_array( $derivative_meta ) && is_array( $derivative_meta['derivatives'] ?? null ) ) {
			$changed = false;
			foreach ( $derivative_meta['derivatives'] as &$record ) {
				if ( is_array( $record ) && wp_normalize_path( (string) ( $record['sourcePath'] ?? '' ) ) === $old_path ) {
					$record['sourcePath'] = $new_path;
					$changed = true;
				}
			}
			unset( $record );
			if ( $changed ) {
				update_post_meta( $asset_id, '_vrodos_asset3d_glb_derivatives', $derivative_meta );
			}
		}

		delete_post_meta( $asset_id, '_vrodos_asset3d_glb_analysis' );
		$state = get_option( self::MIGRATION_STATE_OPTION, [] );
		$key   = 'asset:' . $asset_id . ':vrodos_asset3d_glb';
		if ( is_array( $state ) && is_array( $state['items'][ $key ] ?? null ) ) {
			$state['items'][ $key ]['destination'] = $new_path;
			update_option( self::MIGRATION_STATE_OPTION, $state, false );
		}
	}

	private static function clear_private_marker( int $attachment_id ): void {
		delete_post_meta( $attachment_id, self::PRIVATE_MARKER_META );
		delete_post_meta( $attachment_id, self::OWNER_ID_META );
		delete_post_meta( $attachment_id, self::OWNER_TYPE_META );
		delete_post_meta( $attachment_id, self::ROLE_META );
	}

	private static function delete_generated_image_files( string $source, array $metadata ): void {
		$directory = dirname( $source );
		foreach ( (array) ( $metadata['sizes'] ?? [] ) as $size ) {
			$filename = is_array( $size ) ? basename( (string) ( $size['file'] ?? '' ) ) : '';
			if ( '' !== $filename ) {
				wp_delete_file( $directory . DIRECTORY_SEPARATOR . $filename );
			}
		}
	}

	private static function current_user_can_access_owner( string $owner_type, int $owner_id ): bool {
		if ( $owner_id < 1 || ! in_array( $owner_type, [ 'asset', 'scene' ], true ) ) {
			return false;
		}
		if ( 'asset' === $owner_type && VRodos_Immerse_Access_Manager::can_read_asset( $owner_id ) ) {
			return true;
		}
		if ( current_user_can( 'edit_post', $owner_id ) ) {
			return true;
		}
		return false;
	}

	private static function delete_owned_directory_tree( string $directory, string $root ): void {
		if ( ! is_dir( $directory ) || is_link( $directory ) || ! self::path_is_within( $directory, $root ) ) {
			return;
		}
		foreach ( scandir( $directory ) ?: [] as $entry ) {
			if ( '.' === $entry || '..' === $entry ) {
				continue;
			}
			$path = $directory . DIRECTORY_SEPARATOR . $entry;
			if ( is_link( $path ) ) {
				continue;
			}
			is_dir( $path ) ? self::delete_owned_directory_tree( $path, $root ) : wp_delete_file( $path );
		}
		@rmdir( $directory );
	}

	private static function private_root_error( string $message ): WP_Error {
		self::$private_root_error = new WP_Error( 'vrodos_private_storage_invalid', $message );
		return self::$private_root_error;
	}

	private static function normalize_absolute_path( string $path ): string {
		$path   = wp_normalize_path( $path );
		$prefix = '';
		if ( str_starts_with( $path, '//' ) ) {
			$prefix = '//';
			$path   = ltrim( $path, '/' );
		} elseif ( preg_match( '#^[A-Za-z]:/#', $path ) ) {
			$prefix = substr( $path, 0, 3 );
			$path   = substr( $path, 3 );
		} elseif ( str_starts_with( $path, '/' ) ) {
			$prefix = '/';
			$path   = ltrim( $path, '/' );
		}
		$segments = [];
		foreach ( explode( '/', $path ) as $segment ) {
			if ( '' === $segment || '.' === $segment ) {
				continue;
			}
			if ( '..' === $segment ) {
				array_pop( $segments );
				continue;
			}
			$segments[] = $segment;
		}
		return rtrim( $prefix . implode( '/', $segments ), '/' );
	}

	private static function resolved_path( string $path ): string {
		$resolved = realpath( $path );
		return self::normalize_absolute_path( false !== $resolved ? $resolved : $path );
	}

	private static function path_contains_link( string $path, string $stop_root ): bool {
		$path      = untrailingslashit( $path );
		$stop_root = untrailingslashit( $stop_root );
		while ( self::path_is_within( $path, $stop_root ) && wp_normalize_path( $path ) !== wp_normalize_path( $stop_root ) ) {
			if ( is_link( $path ) ) {
				return true;
			}
			$parent = dirname( $path );
			if ( $parent === $path ) {
				break;
			}
			$path = $parent;
		}
		return false;
	}

	private static function is_absolute_path( string $path ): bool {
		return 1 === preg_match( '#^(?:[A-Za-z]:/|/)#', wp_normalize_path( $path ) );
	}

	private static function join( string ...$parts ): string {
		$first = array_shift( $parts );
		$path  = rtrim( wp_normalize_path( (string) $first ), '/' );
		foreach ( $parts as $part ) {
			$path .= '/' . trim( wp_normalize_path( $part ), '/' );
		}
		return $path;
	}
}
