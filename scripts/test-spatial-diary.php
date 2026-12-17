<?php

define( 'ABSPATH', __DIR__ );

function sanitize_text_field( $value ): string { return trim( strip_tags( $value ) ); }
function sanitize_textarea_field( $value ): string { return trim( strip_tags( $value ) ); }
function sanitize_key( $value ): string { return preg_replace( '/[^a-z0-9_-]/', '', strtolower( $value ) ); }
function sanitize_title( $value ): string { return sanitize_key( $value ); }
function wp_strip_all_tags( $value ): string { return strip_tags( $value ); }
function wp_parse_url( $url, $component ) { return parse_url( $url, $component ); }
function trailingslashit( $path ): string { return rtrim( $path, '/\\' ) . '/'; }
function home_url(): string { return 'https://example.test/'; }
function apply_filters( $hook, $value ) { return $value; }
class VRodos_Path_Manager {
	public static function vendor_url( string $path ): string { return '/assets/vendor/' . $path; }
}
class VRodos_Shared_Repository_Manager {
	public static function is_shared_asset( int $id ): bool { return 299 === $id; }
}
function absint( $value ): int { return abs( (int) $value ); }
function get_post_meta( $id, $key, $single ) { return $GLOBALS['diary_meta'][ $id ][ $key ] ?? ''; }
function get_post_type( $id ): string { return 100 === $id ? 'vrodos_game' : ( 200 === $id ? 'vrodos_scene' : 'vrodos_asset3d' ); }
function get_post_field(): string { return 'test-project'; }
function current_user_can(): bool { return $GLOBALS['diary_permitted'] ?? true; }
function has_term( $term, $taxonomy, $id ): bool {
	return match ( $taxonomy ) {
		'vrodos_game_type' => $term === ( $GLOBALS['diary_project_type'] ?? 'archaeological_site_games' ),
		'vrodos_scene_pgame' => 200 === $id && 'test-project' === $term,
		'vrodos_asset3d_pgame' => $id >= 300 && 'test-project' === $term,
		default => false,
	};
}

require_once __DIR__ . '/../includes/class-vrodos-runtime-settings-contract.php';
require_once __DIR__ . '/../includes/class-vrodos-spatial-diary.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-assets.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-scene-repository.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-aframe-entity-renderer.php';
require_once __DIR__ . '/../includes/class-vrodos-compiler-runtime-feature-flags.php';

function verify( bool $condition, string $description ): void {
	if ( ! $condition ) throw new RuntimeException( $description );
}

function expect_invalid( callable $action, string $message ): void {
	try {
		$action();
	} catch ( InvalidArgumentException $error ) {
		verify( str_contains( $error->getMessage(), $message ), 'Unexpected validation error: ' . $error->getMessage() );
		return;
	}
	throw new RuntimeException( 'Expected the diary to reject: ' . $message );
}

$draft = VRodos_Spatial_Diary::read( 200 );
$stages = implode( ',', VRodos_Spatial_Diary::STAGE_COLUMNS ) . "\r\n"
	. "field,1,2025-04,Field,001,Αρχικό έδαφος,Example\r\ntrench,2,2025-05-01,Open trench,002,Stairs visible,Example\r\n";
$import = VRodos_Spatial_Diary::import_csv( $draft, 'stages', "\xEF\xBB\xBF" . $stages );
verify( ! $import['errors'] && 2 === $import['counts']['added'], 'Valid staged excavation records with UTF-8 BOM must import.' );
$draft = $import['diary'];
$draft['models'] = [ 'cover', 'trench', 'find' ];
$draft['stages'][0]['site_model'] = 'cover';
$draft['stages'][0]['layers'] = [ 'cover' ];
$draft['stages'][1]['site_model'] = 'trench';
$draft['stages'][1]['layers'] = [ 'trench', 'find' ];
$draft['safePoint'] = [ -3.5, 0.0, 3.6 ];
$draft['safePointLocked'] = true;

$reimport = VRodos_Spatial_Diary::import_csv( $draft, 'stages', str_replace( 'Stairs visible', 'Stairs excavated', $stages ) );
$entry = $reimport['diary']['stages'][1];
verify( 1 === $reimport['counts']['updated'] && 'trench' === $entry['site_model'] && [ 'trench', 'find' ] === $entry['layers'], 'Re-import must preserve the site model and additional layers.' );
verify( true === $reimport['diary']['safePointLocked'] && $draft['safePoint'] === $reimport['diary']['safePoint'], 'CSV re-import must preserve the safe viewpoint and its lock.' );

$finds = implode( ',', VRodos_Spatial_Diary::FIND_COLUMNS ) . "\n"
	. "vessel,Ceramic, trench,recovered,1,2025-05,Recovered,Found beside stairs,Example\nvessel,Ceramic,trench,assessment,2,,Assessment,Condition unchanged,Example\n";
$import = VRodos_Spatial_Diary::import_csv( $draft, 'finds', $finds );
verify( ! $import['errors'] && 2 === $import['counts']['added'], 'A find history must support multiple records with one discovery ID.' );
$draft = $import['diary'];
$draft['finds'][0]['point'] = [ 0, -1.44, -1 ];
$draft['finds'][0]['entries'][0]['model'] = 'find';
$draft['finds'][0]['entries'][0]['pins'] = [ [ 'point' => [ 0, 0.25, 0 ], 'text' => 'Rim', 'model' => 'find' ] ];

$reimport = VRodos_Spatial_Diary::import_csv( $draft, 'finds', str_replace( 'Found beside stairs', 'Revised observation', $finds ) );
$result = $reimport['diary']['finds'][0];
verify( 1 === $reimport['counts']['updated'] && $result['point'] === [ 0.0, -1.44, -1.0 ] && 'find' === $result['entries'][0]['model'] && 'Rim' === $result['entries'][0]['pins'][0]['text'], 'Re-import must preserve placed marks, model assignments, and annotation pins.' );
$standalone_csv = str_replace( [ ', trench,', ',trench,' ], ',,', $finds );
$unlink = VRodos_Spatial_Diary::import_csv( $draft, 'finds', $standalone_csv );
verify( ! $unlink['errors'] && 2 === $unlink['counts']['updated'] && '' === $unlink['changes'][0]['discovery_stage_id'], 'Making a find standalone must be reported in CSV preview.' );
$standalone_find = $unlink['diary']['finds'][0];
verify( '' === $standalone_find['discovery_stage_id'] && $standalone_find['point'] === [ 0.0, -1.44, -1.0 ] && 'find' === $standalone_find['entries'][0]['model'] && 'Rim' === $standalone_find['entries'][0]['pins'][0]['text'], 'Removing a discovery link must preserve model versions, the marker, and annotation pins.' );
$relink = VRodos_Spatial_Diary::import_csv( $unlink['diary'], 'finds', $finds );
verify( ! $relink['errors'] && 'trench' === $relink['changes'][0]['discovery_stage_id'] && 'trench' === $relink['diary']['finds'][0]['discovery_stage_id'], 'A standalone find can be relinked by CSV.' );
$import_without_stages = VRodos_Spatial_Diary::import_csv( VRodos_Spatial_Diary::read( 200 ), 'finds', $standalone_csv );
verify( ! $import_without_stages['errors'] && 2 === $import_without_stages['counts']['added'] && [] === $import_without_stages['diary']['stages'], 'Standalone finds can be imported into an empty scene.' );
$bad = VRodos_Spatial_Diary::import_csv( $draft, 'finds', str_replace( 'trench,assessment', 'missing,assessment', $finds ) );
verify( null === $bad['diary'] && str_contains( $bad['errors'][0], 'Row 3' ), 'An unknown discovery entry must prevent partial changes.' );
$bad = VRodos_Spatial_Diary::import_csv( $draft, 'stages', str_replace( '2025-05-01', '2025-02-30', $stages ) );
verify( null === $bad['diary'] && str_contains( $bad['errors'][0], 'Row 3' ), 'An impossible date must be rejected by row.' );

verify( VRodos_Spatial_Diary::can_edit( 100, 200 ), 'An editable Archaeological Site scene must permit diary edits.' );
$GLOBALS['diary_project_type'] = 'vrexpo_games';
verify( ! VRodos_Spatial_Diary::can_edit( 100, 200 ), 'Exhibition scenes must reject diary edits.' );
$GLOBALS['diary_project_type'] = 'archaeological_site_games';
$GLOBALS['diary_permitted'] = false;
verify( ! VRodos_Spatial_Diary::can_edit( 100, 200 ), 'The archaeological type does not grant scene edit permission.' );

$source = (object) [ 'objects' => (object) [ 'common' => (object) [ 'uuid' => 'common' ] ] ];
foreach ( [ 'cover', 'trench', 'find' ] as $index => $id ) {
	$asset = 300 + $index;
	$GLOBALS['diary_meta'][ $asset ]['vrodos_asset3d_glb'] = 700 + $index;
	$source->objects->{$id} = (object) [ 'uuid' => $id, 'asset_id' => $asset, 'category_slug' => 'find' === $id ? 'decoration' : 'walkable-surface', 'compiledCollisionEnabled' => 'find' !== $id ];
}
$clone = static fn() => json_decode( json_encode( $source ) );
$ordinary = $clone();
VRodos_Spatial_Diary::prepare_scene( $ordinary, 100, 200, 'single-player' );
verify( ! isset( $ordinary->spatial_diary ) && isset( $ordinary->objects->cover ), 'A scene without a saved diary must build its ordinary placements.' );
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $draft;
$published = $clone();
VRodos_Spatial_Diary::prepare_scene( $published, 100, 200, 'single-player' );
verify( 3 === count( get_object_vars( $published->spatial_diary->models ) ) && [ 'common' ] === array_keys( get_object_vars( $published->objects ) ), 'A build must include the saved diary and make its placements available only to the diary runtime.' );
verify( [ 'trench', 'find' ] === $published->spatial_diary->stages[1]['layers'], 'Playback must receive the site model and additional layers together.' );
verify( ! property_exists( $published->spatial_diary, 'safePointLocked' ), 'The safe viewpoint lock belongs to the editor.' );

$standalone_draft = $import_without_stages['diary'];
$standalone_draft['models'] = [ 'find' ];
$standalone_draft['finds'] = [ $standalone_find ];
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = VRodos_Spatial_Diary::normalize( $standalone_draft );
$find_only_build = $clone();
VRodos_Spatial_Diary::prepare_scene( $find_only_build, 100, 200, 'single-player' );
verify( [] === $find_only_build->spatial_diary->stages
	&& '' === $find_only_build->spatial_diary->finds[0]['discovery_stage_id']
	&& ! $find_only_build->spatial_diary->changesWalkableLayout, 'Find-only builds must include the diary with zero excavation entries and no changing walkable layout.' );
verify( isset( $find_only_build->spatial_diary->models->find ) && ! isset( $find_only_build->objects->find ) && isset( $find_only_build->objects->cover ), 'Find inspection models must be emitted as diary templates and ordinary scene models must remain in the scene.' );
$incomplete_find = $standalone_draft;
$incomplete_find['finds'][0]['point'] = null;
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $incomplete_find;
$failure = '';
try { VRodos_Spatial_Diary::prepare_scene( $clone(), 100, 200, 'single-player' ); } catch ( InvalidArgumentException $error ) { $failure = $error->getMessage(); }
verify( str_contains( $failure, 'assign its first model' ), 'Find-only publication must still require a marker and first model.' );

$mixed_draft = $draft;
$standalone_find['find_id'] = 'surface-find';
$mixed_draft['finds'][] = $standalone_find;
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = VRodos_Spatial_Diary::normalize( $mixed_draft );
$mixed_build = $clone();
VRodos_Spatial_Diary::prepare_scene( $mixed_build, 100, 200, 'single-player' );
verify( [ 'trench', '' ] === array_column( $mixed_build->spatial_diary->finds, 'discovery_stage_id' )
	&& 3 === count( get_object_vars( $mixed_build->spatial_diary->models ) ), 'Mixed publication must retain each discovery link and emit shared models once.' );

$area = static fn( $id, $name, $vertices ) => compact( 'id', 'name', 'vertices' );
$west = $area( 'west', 'Α2', [ [ -2, -2 ], [ 0, -2 ], [ 0, 0 ], [ -2, 0 ] ] );
$east = $area( 'east', 'Β3', [ [ 0, 0 ], [ 2, 0 ], [ 2, -1 ], [ 1, -1 ], [ 1, -2 ], [ 0, -2 ] ] );
$grid = VRodos_Excavation_Grid::normalize( [ $west, $east ] );
$locate = static fn( $x, $z, $height = 0 ) => VRodos_Excavation_Grid::location( $grid, [ $x, $height, $z ] );
verify( 'Β3' === $locate( 0.5, -1.5, -60 ) && 'Εκτός κανάβου' === $locate( 1.5, -1.5 ), 'Depth and the bounds of a concave outline cannot substitute for point-in-polygon.' );
verify( 'Στο όριο Α2 / Β3' === $locate( 0, -1 ) && 'Στο όριο Α2 / Β3' === $locate( 0, 0 ) && 'Α2' === $locate( -2, -1 ), 'Shared edges, shared corners, and outer boundaries must be distinguished.' );
verify( ! isset( $mixed_build->spatial_diary->finds[0]['gridLocation'] ), 'Scenes without a grid retain the ordinary find title.' );
expect_invalid( static fn() => VRodos_Excavation_Grid::normalize( [ $west, array_merge( $east, [ 'name' => 'Α2' ] ) ] ), 'unique name' );
expect_invalid( static fn() => VRodos_Excavation_Grid::normalize( [ $area( 'a', 'A', [ [ 0, 0 ], [ 2, 2 ], [ 0, 2 ], [ 2, 0 ] ] ) ] ), 'intersects itself' );
expect_invalid( static fn() => VRodos_Excavation_Grid::normalize( [ $area( 'a', 'A', [ [ 1, 0 ], [ 2, 0 ], [ 0, 0 ] ] ) ] ), 'doubled-back' );
foreach ( [
	$west['vertices'], array_reverse( $west['vertices'] ),
	[ [ -1, -2 ], [ 1, -2 ], [ 1, 0 ], [ -1, 0 ] ],
	[ [ -1.5, -1.5 ], [ -0.5, -1.5 ], [ -0.5, -0.5 ] ],
	[ [ -3, -1 ], [ -1, -3 ], [ 1, -1 ], [ -1, 1 ] ],
] as $overlap ) {
	expect_invalid( static fn() => VRodos_Excavation_Grid::normalize( [ $west, $area( 'another', 'X', $overlap ) ] ), 'overlaps' );
}
$grid_only = VRodos_Spatial_Diary::normalize( [ 'gridAreas' => $grid ] );
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $grid_only;
$empty_build = $clone();
VRodos_Spatial_Diary::prepare_scene( $empty_build, 100, 200, 'single-player' );
$destinations = $empty_build->spatial_diary->gridDestinations;
verify( $grid === VRodos_Spatial_Diary::read( 200 )['gridAreas'] && ! $empty_build->spatial_diary->stages && ! $empty_build->spatial_diary->finds,
	'Grid-only scenes must retain their authoring data and publish destinations without creating diary entries.' );
verify( [ 'Α2', 'Β3' ] === array_column( $destinations, 'name' ), 'Grid destinations must retain the authored names and order.' );
verify( array_column( $grid, 'vertices' ) === array_column( $destinations, 'vertices' ), 'Grid previews must retain the exact authored footprints.' );
foreach ( $destinations as $destination ) {
	verify( (bool) $destination['points'], 'Each area must publish at least one landing candidate.' );
	foreach ( $destination['points'] as [ $x, $z ] ) {
		verify( $destination['name'] === $locate( $x, $z ), 'Landing candidates must stay inside their area, including concave outlines and shared edges.' );
	}
}
$mixed_draft['gridAreas'] = $grid;
$mixed_draft['finds'][1]['point'] = [ 0.5, 6, -1.5 ];
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $mixed_draft;
$grid_build = $clone();
VRodos_Spatial_Diary::prepare_scene( $grid_build, 100, 200, 'single-player' );
verify( [ 'Στο όριο Α2 / Β3', 'Β3' ] === array_column( $grid_build->spatial_diary->finds, 'gridLocation' )
	&& $destinations === $grid_build->spatial_diary->gridDestinations && ! isset( $grid_build->spatial_diary->gridAreas ),
	'Publication resolves find markers and publishes footprints and landing candidates without grid editing state.' );
verify( $grid === VRodos_Spatial_Diary::import_csv( $mixed_draft, 'stages', $stages )['diary']['gridAreas'], 'CSV edits must retain grid geometry.' );

$renderer = new VRodos_Compiler_AFrame_Entity_Renderer( new VRodos_Compiler_Runtime_Assets(), new VRodos_Compiler_Scene_Repository(), static fn( string $url ): string => $url );
$renderer->configure( '/assets/', false, true );
$dom = new DOMDocument();
$dom->loadHTML( '<!doctype html><html><body><a-scene></a-scene></body></html>', LIBXML_NOERROR );
$cover = $published->spatial_diary->models->cover;
$cover->glb_path = '/published/cover.glb';
$cover->position = [ 0, 0, 0 ];
$cover->rotation = [ 0, 0, 0 ];
$cover->scale = [ 1, 1, 1 ];
$cover->desktop_profile_glb_urls = (object) [ 'low' => '/published/cover-low.glb', 'high' => '/published/cover-high.glb' ];
$scene_element = $dom->getElementsByTagName( 'a-scene' )->item( 0 );
$assets = $renderer->get_or_create_assets_container( $dom, $scene_element );
$renderer->render_diary_templates( $dom, $scene_element, $assets, (object) [ 'cover' => $cover ], [], [] );
$template = $dom->getElementsByTagName( 'template' )->item( 0 );
$placement = $template->firstChild;
verify( 'cover' === $template->getAttribute( 'data-vrodos-diary-model' ) && ! $placement->hasAttribute( 'gltf-model' )
	&& '/published/cover-low.glb' === $placement->getAttribute( 'data-vrodos-diary-src-low' ) && 'navmesh' === $placement->getAttribute( 'data-vrodos-collision-role' ),
	'Diary templates must remain inert at startup while preserving derivative and collision metadata.' );

$draft['safePoint'] = null;
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $draft;
$failure = '';
try { VRodos_Spatial_Diary::prepare_scene( $clone(), 100, 200, 'single-player' ); } catch ( InvalidArgumentException $error ) { $failure = $error->getMessage(); }
verify( str_contains( $failure, 'safe viewpoint' ), 'Changing walkable layouts require a safe viewpoint.' );

$legacy = $draft;
unset( $legacy['timedAssets'] );
$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $legacy;
verify( [] === VRodos_Spatial_Diary::read( 200 )['timedAssets'], 'Saved diaries from before timed placements must open with an empty list.' );

$timeline = VRodos_Spatial_Diary::normalize( [ 'stages' => array_map(
	static fn( $id, $sequence ) => [ 'stage_id' => $id, 'title' => $id, 'sequence' => $sequence ],
	[ 'before', 'expose', 'clean', 'remove', 'revisit' ], [ 1, 2, 3, 4, 5 ]
) ] );
$change = static fn( $stage, $enabled ) => [ 'stageId' => $stage, 'enabled' => $enabled ];
$schedule = static fn( $id, $changes ) => [ 'placementId' => $id, 'changes' => $changes ];
$timeline['timedAssets'] = [
	$schedule( 'photo', [ $change( 'remove', false ), $change( 'expose', true ), $change( 'revisit', true ) ] ),
	$schedule( 'photo-copy', [ $change( 'clean', true ) ] ), $schedule( 'silent', [] ),
];
$timeline = VRodos_Spatial_Diary::normalize( $timeline );
verify( [ 'expose', 'remove', 'revisit' ] === array_column( $timeline['timedAssets'][0]['changes'], 'stageId' ), 'Serialize changes in excavation sequence order.' );
$reordered_csv = implode( ',', VRodos_Spatial_Diary::STAGE_COLUMNS ) . "\nexpose,4,,Expose,,,\nremove,2,,Remove,,,";
$reordered = VRodos_Spatial_Diary::import_csv( $timeline, 'stages', $reordered_csv );
verify( [] === $reordered['errors'] && [ 'remove', 'expose', 'revisit' ] === array_column( $reordered['diary']['timedAssets'][0]['changes'], 'stageId' ), 'CSV reordering must preserve each override on its authored entry.' );
foreach ( [
	[ [ $schedule( 'photo', [ $change( 'absent', true ) ] ) ], 'selected excavation entry' ],
	[ [ $schedule( 'photo', [ $change( 'before', true ), $change( 'before', false ) ] ) ], 'selected excavation entry' ],
	[ [ $schedule( 'photo', [ $change( 'before', 'false' ) ] ) ], 'selected excavation entry' ],
	[ [ $schedule( 'photo', [] ), $schedule( 'photo', [] ) ], 'only one diary assignment' ],
] as [ $schedules, $message ] ) {
	expect_invalid( static fn() => VRodos_Spatial_Diary::normalize( array_replace( $timeline, [ 'timedAssets' => $schedules ] ) ), $message );
}
expect_invalid( static fn() => VRodos_Spatial_Diary::normalize( array_replace( $timeline, [ 'models' => [ 'photo' ] ] ) ), 'only one diary assignment' );
expect_invalid( static fn() => VRodos_Spatial_Diary::normalize( array_replace( $timeline, [ 'stages' => [] ] ) ), 'excavation timeline' );

$timed_scene = (object) [ 'objects' => (object) [] ];
$make_placement = static fn( $uuid, $asset, $category ) => (object) [
	'uuid' => $uuid, 'asset_id' => $asset, 'name' => $uuid, 'category_slug' => $category,
	'position' => [ 1, 2, 3 ], 'rotation' => [ 0, 0, 0 ], 'scale' => [ 1, 1, 1 ],
];
$timed_scene->objects->photo = $make_placement( 'photo', 299, 'image' );
$timed_scene->objects->photo->image_path = '/media/field.jpg';
$timed_scene->objects->photo->poi_img_title = 'Excavated wall';
$timed_scene->objects->copy = clone $timed_scene->objects->photo;
$timed_scene->objects->copy->uuid = 'photo-copy';
$timed_scene->objects->silent = $make_placement( 'silent', 303, 'audio' );
$timed_scene->objects->common = $make_placement( 'common', 304, 'video' );
$compile = static function ( $timeline, $source ) {
	$GLOBALS['diary_meta'][200]['_vrodos_spatial_diary'] = $timeline;
	$scene = json_decode( json_encode( $source ) );
	VRodos_Spatial_Diary::prepare_scene( $scene, 100, 200, 'single-player' );
	return $scene;
};
$timed_build = $compile( $timeline, $timed_scene );
verify( [ [], [ 'photo' ], [ 'photo', 'photo-copy' ], [ 'photo-copy' ], [ 'photo', 'photo-copy' ] ] === array_column( $timed_build->spatial_diary->stages, 'layers' ), 'State starts off, changes at the selected entry, carries forward, and can be re-enabled independently for placements of the same library asset.' );
verify( [ 'common' ] === array_keys( (array) $timed_build->objects ) && [ 'photo', 'photo-copy' ] === array_keys( (array) $timed_build->spatial_diary->models ), 'An enrolled but never-enabled asset stays out of the ordinary world and the publication.' );
verify( ! $timed_build->spatial_diary->changesWalkableLayout && ( new VRodos_Compiler_Runtime_Feature_Flags() )->has_spatial_ui_content( $timed_build ), 'A timed shared image dialog must activate the appropriate runtime chunk without requiring a safe viewpoint.' );
$timed_scene->objects->photo->compiledCollisionEnabled = true;
expect_invalid( static fn() => $compile( $timeline, $timed_scene ), 'safe viewpoint' );
$timed_scene->objects->photo->compiledCollisionEnabled = false;
$timed_scene->objects->photo->asset_id = 298;
expect_invalid( static fn() => $compile( $timeline, $timed_scene ), 'this project or the shared library' );
$timed_scene->objects->photo->asset_id = 299;
foreach ( [ 'assessment', 'primitive-plane', 'teleport-point', 'light-sun', 'pawn', 'unknown' ] as $unsupported ) {
	$timed_scene->objects->photo->category_slug = $unsupported;
	expect_invalid( static fn() => $compile( $timeline, $timed_scene ), 'category supported' );
}
unset( $timed_scene->objects->photo );
expect_invalid( static fn() => $compile( $timeline, $timed_scene ), 'saved asset' );

$placements = (array) $timed_build->spatial_diary->models;
$placements['audio'] = $make_placement( 'audio', 305, 'audio' );
$placements['audio']->audio_path = '/media/audio.mp3';
$placements['audio']->glb_path = '/media/speaker.glb';
$placements['video'] = $make_placement( 'video', 306, 'video' );
$placements['video']->video_path = '/media/video.mp4';
$placements['text'] = $make_placement( 'text', 307, '3d-text' );
$placements['text']->text_content = 'Field notes';
$placements['poi'] = $make_placement( 'poi', 308, 'poi-imagetext' );
$placements['poi']->glb_path = '/media/poi.glb';
$placements['poi']->desktop_profile_glb_urls = (object) [ 'high' => '/media/poi-high.glb' ];
$placements['door'] = $make_placement( 'door', 309, 'door' );
$placements['door']->glb_path = '/media/door.glb';
$placements['door']->sceneID_target = 201;
$autoplay = clone $placements['audio'];
$autoplay->uuid = 'music';
$autoplay->audio_playback_mode = 'autoplay';
$renderer->render_scene_objects( $dom, $scene_element, $assets, [ $autoplay ], 100, 200, [ 'buildTarget' => 'automatic', 'scene_settings' => [ 'vrRuntimeProfile' => 'headset' ] ] );
$renderer->render_diary_templates( $dom, $scene_element, $assets, (object) $placements, array_keys( $placements ), [] );
$xpath = new DOMXPath( $dom );
verify( 7 === $xpath->query( '//template[@data-vrodos-diary-timed]' )->length && 0 === $xpath->query( '//template/a-assets | //template//*[@gltf-model]' )->length, 'Timed markup must remain inert and its image and audio assets must live in the real scene.' );
foreach ( [
	'//a-scene/a-assets/img[@id="image_photo" and @src="/media/field.jpg"]',
	'//template[@data-vrodos-diary-model="photo"]/*[@id="image-display_photo" and @position="1 2 3"]/a-plane[@info-panel="photo"]',
	'//a-scene/a-assets/audio[@id="audio_src_music" and @preload="metadata" and not(@autoplay)]',
	'//a-scene/a-entity[@id="audio_entity_music" and contains(@audio-source-controls, "mode: autoplay") and contains(@sound, "src: #audio_src_music")]',
	'//a-scene/a-assets/audio[@id="audio_src_audio" and @src="/media/audio.mp3" and @preload="metadata" and not(@autoplay)]',
	'//template/*[@id="audio_entity_audio" and @data-vrodos-diary-src="/media/speaker.glb" and @audio-source-controls]',
	'//template/*[@id="video-display_video" and @data-vrodos-video-src="/media/video.mp4" and @video-controls]',
	'//template/*[@id="text-panel_text" and @vrodos-text-panel]//a-text[@value="Field notes"]',
	'//template/*[@id="button_poi_root_poi"]/*[@id="button_poi_poi" and @data-vrodos-diary-src-high="/media/poi-high.glb" and @info-panel="poi"]',
	'//template/*[@id="entity_door" and @door-listener="Master_Client_201_headset.html"]',
] as $query ) {
	verify( $xpath->query( $query )->length > 0, 'Missing ordinary-renderer output: ' . $query );
}
$diagnostic_urls = array_column( $renderer->build_compile_diagnostics( $dom )['assets'], 'url' );
verify( ! array_diff( [ '/media/field.jpg', '/media/speaker.glb', '/media/audio.mp3', '/media/video.mp4', '/media/poi.glb', '/media/poi-high.glb', '/media/door.glb' ], $diagnostic_urls ), 'Diagnostics must inventory timed media and all deferred GLB sources.' );

echo "Spatial diary import, project gate, and publication tests passed.\n";
