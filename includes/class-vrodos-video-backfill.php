<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Administrator preview and opt-in processing of existing video assets. */
final class VRodos_Video_Backfill {
	private const TAB = 'vrodos_videos';
	private const ACTION = 'vrodos_queue_existing_videos';

	public static function register_hooks(): void {
		add_filter( 'vrodos_settings_tabs', static function ( array $tabs ): array {
			$tabs[ self::TAB ] = __( 'Videos', 'vrodos' );
			return $tabs;
		} );
		add_action( 'vrodos_render_settings_tab_' . self::TAB, [ self::class, 'render' ] );
		add_action( 'admin_post_' . self::ACTION, [ self::class, 'submit' ] );
	}

	private static function projects(): array {
		$projects = [];
		foreach ( get_posts( [ 'post_type' => 'vrodos_game', 'post_status' => 'any', 'posts_per_page' => -1, 'orderby' => 'title', 'order' => 'ASC' ] ) as $post ) {
			$projects[ $post->ID ] = $post;
		}
		return $projects;
	}

	/** One row per asset, including shared assets assigned to several projects. */
	public static function scan( int $project = 0 ): array {
		$projects = self::projects();
		if ( $project && ! isset( $projects[ $project ] ) ) {
			return [];
		}
		$slugs = wp_list_pluck( $projects, 'ID', 'post_name' );
		$assets = get_posts( [
			'post_type' => 'vrodos_asset3d', 'post_status' => 'any', 'posts_per_page' => -1,
			'orderby' => 'ID', 'order' => 'ASC',
			'tax_query' => [ [ 'taxonomy' => 'vrodos_asset3d_cat', 'field' => 'slug', 'terms' => [ 'video' ], 'include_children' => false ] ],
		] );
		$rows = [];
		foreach ( $assets as $asset ) {
			$terms = get_the_terms( $asset->ID, 'vrodos_asset3d_pgame' );
			$owners = is_array( $terms ) ? array_intersect_key( $slugs, wp_list_pluck( $terms, 'slug', 'slug' ) ) : [];
			if ( $project && ! in_array( $project, $owners, true ) ) {
				continue;
			}
			$plan = $owners ? VRodos_Video_Manager::existing_plan( $asset->ID ) : [ 'status' => 'No current project' ];
			$rows[ $asset->ID ] = $plan + [
				'title' => $asset->post_title,
				'projects' => implode( ', ', array_map( static fn( $id ) => $projects[ $id ]->post_title, $owners ) ),
			];
		}
		return $rows;
	}

	public static function submit(): void {
		if ( ! current_user_can( 'manage_options' ) || 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			wp_die( 'Administrator access required.', '', [ 'response' => 403 ] );
		}
		$raw = $_POST['project'] ?? null;
		if ( ! is_string( $raw ) || ! ctype_digit( $raw ) || (string) absint( $raw ) !== $raw ) {
			wp_die( 'Choose a valid project.', '', [ 'response' => 400 ] );
		}
		$project = absint( $raw );
		check_admin_referer( self::ACTION . '_' . $project );
		$queued = $failed = 0;
		foreach ( self::scan( $project ) as $id => $row ) {
			if ( isset( $row['source'] ) ) {
				$result = VRodos_Video_Manager::queue( $id, $row['source'], $row['key'], true );
				if ( is_wp_error( $result ) ) {
					++$failed;
				} else {
					++$queued;
				}
			}
		}
		wp_safe_redirect( add_query_arg( [
			'page' => 'vrodos_options', 'tab' => self::TAB, 'project' => $project,
			'queued' => $queued, 'failed' => $failed,
		], admin_url( 'admin.php' ) ) );
		exit;
	}

	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$project = absint( $_GET['project'] ?? 0 );
		$rows = self::scan( $project );
		$count = count( array_column( $rows, 'source' ) );
		$states = array_count_values( array_column( $rows, 'status' ) );
		$pending = ( $states['Queued'] ?? 0 ) + ( $states['Running'] ?? 0 );
		?>
		<h2>Optimize existing videos</h2>
		<p>Prepare private uploads and linked Immerse videos in the background. Shared assets change for all their projects. Existing posters and published files stay in place.</p>
		<form method="get" action="<?php echo esc_url( admin_url( 'admin.php' ) ); ?>">
			<input type="hidden" name="page" value="vrodos_options">
			<input type="hidden" name="tab" value="<?php echo esc_attr( self::TAB ); ?>">
			<label for="vrodos-video-project">Project</label>
			<select name="project" id="vrodos-video-project" onchange="this.form.submit()">
				<option value="0">All projects</option>
				<?php foreach ( self::projects() as $id => $post ) : ?>
					<option value="<?php echo (int) $id; ?>" <?php selected( $id, $project ); ?>><?php echo esc_html( $post->post_title . ' (#' . $id . ')' ); ?></option>
				<?php endforeach; ?>
			</select>
			<button class="button">Preview / refresh</button>
		</form>
		<?php if ( isset( $_GET['queued'] ) ) : ?>
			<p role="status"><?php echo esc_html( sprintf( '%d queued, %d scheduling errors.', absint( $_GET['queued'] ), absint( $_GET['failed'] ?? 0 ) ) ); ?></p>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="<?php echo esc_attr( self::ACTION ); ?>">
			<input type="hidden" name="project" value="<?php echo $project; ?>">
			<?php wp_nonce_field( self::ACTION . '_' . $project ); ?>
			<p><strong><?php echo esc_html( $project ? get_the_title( $project ) : 'All projects' ); ?></strong>
			&mdash; <?php echo esc_html( sprintf( '%d videos, %d optimized, %d in progress.', count( $rows ), $states['Optimized'] ?? 0, $pending ) ); ?>
			<button type="submit" class="button button-primary" <?php disabled( 0, $count ); ?>>Queue <?php echo $count; ?> eligible videos</button></p>
		</form>
		<p>Refresh to check progress. Retry failed items after correcting the source or worker. Recompile affected scenes when ready to update published playback.</p>
		<table class="widefat striped">
			<thead><tr><th>Video</th><th>Project</th><th>Status</th></tr></thead>
			<tbody>
			<?php foreach ( $rows as $id => $row ) : ?>
				<tr><td><?php echo esc_html( '#' . $id . ' ' . $row['title'] ); ?></td><td><?php echo esc_html( $row['projects'] ); ?></td><td><?php echo esc_html( $row['status'] ); ?></td></tr>
			<?php endforeach; ?>
			</tbody>
		</table>
		<?php
	}
}