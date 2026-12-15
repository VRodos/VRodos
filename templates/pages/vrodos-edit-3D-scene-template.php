<?php
// Prepare data for the template
// Scripts & styles are enqueued by VRodos_Asset_Manager::enqueue_scene_editor_scripts()
$data = VRodos_Scene_CPT_Manager::prepare_scene_editor_data();
extract( $data );
?>
<!DOCTYPE html>
<html lang="en" data-theme="emerald">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Scene Editor | VRodos</title>
	<?php wp_head(); ?>
</head>
<body id="vrodos-scene-editor" <?php body_class( 'vrodos-manager-wrapper tw-overflow-hidden' ); ?>>
<?php if ( ! is_user_logged_in() || ! VRodos_Immerse_Access_Manager::can_use_management_pages() ) { ?>

	<!-- if user not logged in, then prompt to log in -->
	<div class="tw-flex tw-flex-col tw-items-center tw-justify-center tw-min-h-screen tw-bg-slate-50">
		<i data-lucide="user-circle" class="tw-w-16 tw-h-16 tw-text-slate-400 tw-mb-4"></i>
		<p class="tw-text-lg tw-text-slate-700"> Please <a class="tw-text-primary tw-font-bold hover:tw-underline"
													href="<?php echo wp_login_url( get_permalink() ); ?>">login</a> to use platform</p>
		<p class="tw-text-lg tw-text-slate-700"> Or
			<a class="tw-text-primary tw-font-bold hover:tw-underline" href="<?php echo wp_registration_url(); ?>">register</a>
			if you don't have an account</p>
	</div>

<?php } else {
	$can_edit_diary = VRodos_Spatial_Diary::can_edit( (int) $project_id, (int) $current_scene_id );
	?>

	<!-- PANELS -->
	<div class="panels">

		<!-- Panel 1 is the vr environment -->
		<div class="panel active" id="panel-1" role="tabpanel" aria-hidden="false">

			<!-- 3D editor  -->
			<div id="vr_editor_main_div">
				<div id="metric-overlay" aria-hidden="true" hidden>
					<span id="metric-bar"></span>
					<svg id="metric-guide"><line/><circle r="5"/><circle r="5"/></svg>
					<span id="metric-reading" hidden></span>
				</div>

				<header class="scene_editor_upper_toolbar">
					<!-- Project and editable scene title -->
					<?php
					VRodos_Core_Manager::vrEditorBreadcrumpDisplay(
						$scene_post,
						$goBackTo_AllProjects_link,
						$project_type,
						$project_type_icon,
						$project_post
					);
					?>
					<button type="button" id="scenesList-toggle-btn" aria-controls="scenesDrawerWrapper" aria-expanded="false" aria-label="Switch scenes" title="Switch scenes"><i data-lucide="chevron-down"></i></button>
					<div id="save-scene-elements">
						<button type="button" id="undo-scene-button" title="Undo last change" aria-label="Undo"><i data-lucide="undo-2"></i></button>
						<button type="button" id="redo-scene-button" title="Redo last change" aria-label="Redo"><i data-lucide="redo-2"></i></button>
					</div>
					<div class="environmentBar">
						<details id="create-object-menu" class="tw-relative">
							<summary title="Add object" aria-label="Add object">
								<i data-lucide="plus" class="tw-w-4 tw-h-4"></i>
								<span>Add</span>
							</summary>
							<div class="workspace-menu">
								<button id="create-plane-button" type="button"
										title="Create a procedural walkable plane">
									<i data-lucide="grid-3x3" class="tw-w-4 tw-h-4 tw-shrink-0" aria-hidden="true"></i>
									<span>Plane</span>
								</button>
								<button id="create-teleport-point-button" type="button"
										title="Create a teleport destination at foot level">
									<i data-lucide="circle-dot" class="tw-w-4 tw-h-4 tw-shrink-0" aria-hidden="true"></i>
									<span>Teleport point</span>
								</button>
								<?php if ( $can_edit_diary ) : ?>
									<button id="vrodos-diary-toggle" type="button"
										aria-expanded="false" aria-controls="vrodos-diary-workspace">
										<i data-lucide="shovel" class="diary-icon" aria-hidden="true"></i>
										<span>Excavation diary</span>
									</button>
									<button id="vrodos-diary-add-find" type="button"
										aria-controls="vrodos-diary-workspace">
										<i data-lucide="amphora" class="diary-icon" aria-hidden="true"></i>
										<span>Find diary</span>
									</button>
								<?php endif; ?>
								<small>Drag into scene</small>
								<?php if ( ! VRodos_Project_Type::uses_exhibition_runtime( (string) ( $project_type_slug ?? '' ) ) ) : ?>
									<div title="An entry point for Actors, they can choose one of multiple points when logging in" class="lightpawnbutton" data-lightPawn="Pawn" draggable="true">
										<i data-lucide="user-round"></i>Actor
									</div>
								<?php endif; ?>
								<div class="lightpawnbutton" data-lightPawn="Sun" draggable="true" title="When adding a Sun, an automatic horizon is added to the scene, negating any Background color you have selected.">
									<i data-lucide="sun"></i>Sun
								</div>
								<div class="lightpawnbutton" data-lightPawn="Lamp" draggable="true" title="The lamp emits lighting close to objects.">
									<i data-lucide="lightbulb"></i>Lamp
								</div>
								<div class="lightpawnbutton" data-lightPawn="Spot" draggable="true" title="The Spot light is a directional light to a specific target.">
									<i data-lucide="lamp-ceiling"></i>Spot
								</div>
								<div class="lightpawnbutton" data-lightPawn="Ambient" draggable="true" title="Ambient light emits a strong light to illuminate areas.">
									<i data-lucide="sun-medium"></i>Ambient
								</div>
							</div>
						</details>
						<button type="button" id="bt_close_file_toolbar" title="Assets" aria-label="Assets" aria-controls="assetBrowserToolbar" aria-expanded="false"><i data-lucide="box"></i><span>Assets</span></button>
						<?php if ( $can_edit_diary ) : ?>
							<button id="vrodos-diary-edit" type="button" hidden
								title="Diary" aria-label="Diary"
								aria-controls="vrodos-diary-workspace" aria-expanded="false">
								<i data-lucide="shovel" class="diary-icon" aria-hidden="true"></i>
								<span>Diary</span>
							</button>
						<?php endif; ?>
						<div id="view-controls" role="group" aria-label="View controls">
							<button type="button" id="dim-change-btn" title="Switch to 2D plan" aria-label="2D plan" aria-pressed="false">3D</button>
							<button type="button" id="projection-change-btn" title="Switch to orthographic projection" aria-label="Orthographic projection" aria-pressed="false">Persp</button>
							<button type="button" id="firstPersonBlockerBtn" aria-pressed="false" aria-label="First-person preview" title="First-person preview · W/A/S/D move, drag to look, Q/E adjust height"><i data-lucide="footprints"></i></button>
							<?php if ( $can_edit_diary ) : ?>
								<button type="button" id="excavation-grid-toggle" aria-label="Edit excavation grid" title="Edit excavation grid in 2D" aria-controls="excavation-grid-panel" aria-pressed="false" aria-expanded="false" disabled><i data-lucide="grid-2x2"></i></button>
								<button type="button" id="excavation-grid-preview-toggle" aria-label="Preview grid areas in 3D" title="Preview grid areas in 3D" aria-pressed="false" disabled><i data-lucide="square-dashed"></i></button>
							<?php endif; ?>
						</div>
						<button type="button" id="workspace-focus" aria-label="Focus" title="Focus (Shift+F)" aria-pressed="false" aria-keyshortcuts="Shift+F"><i data-lucide="maximize"></i><span>Focus</span></button>
					</div>
					<details id="workspace-more">
						<summary title="More actions" aria-label="More actions"><i data-lucide="ellipsis"></i></summary>
						<div class="workspace-menu">
							<?php if ( ! empty( $immerse_scene_info['content'] ) ) : ?>
								<button id="toggleImmerseSceneInfoBtn" type="button" title="View imported Immerse scene information">
									<i data-lucide="file-text"></i>Scene info
								</button>
							<?php endif; ?>
							<button type="button" id="takeScreenshotBtn"><i data-lucide="camera"></i>Take screenshot</button>
							<button type="button" id="toggleViewSceneContentBtn"><i data-lucide="braces"></i>Scene JSON</button>
							<button type="button" id="pauseRendering"><i data-lucide="pause"></i><span>Pause rendering</span></button>
						</div>
					</details>
					<button type="button" id="save-scene-button" aria-label="Save changes" title="Save changes" aria-live="polite"><i data-lucide="save"></i><span>Save</span></button>
					<button type="button" id="compileGameBtn" title="Build project" aria-label="Build project"><i data-lucide="hammer"></i><span>Build</span></button>
				</header>
				<?php if ( $can_edit_diary ) : ?>
					<div id="vrodos-diary-timeline" role="group" aria-label="Excavation timeline preview" hidden></div>
					<section id="vrodos-diary-workspace" class="tw-overflow-hidden tw-rounded-xl tw-border tw-border-white/10 tw-bg-slate-900 tw-text-slate-100 tw-shadow-2xl" aria-label="Diary editor" hidden>
							<header class="tw-flex tw-shrink-0 tw-flex-wrap tw-items-center tw-gap-3 tw-border-b tw-border-white/10 tw-bg-slate-800 tw-px-4 tw-py-2">
								<div id="vrodos-diary-tabs" class="tw-flex tw-flex-1 tw-flex-wrap tw-gap-2"></div>
								<div class="tw-flex tw-items-center tw-gap-1">
									<input type="file" id="vrodos-diary-csv-file" accept=".csv,text/csv" hidden>
									<button type="button" id="vrodos-diary-csv-import" class="tw-btn tw-btn-ghost tw-btn-sm tw-btn-square" aria-label="Import CSV" title="Import CSV" disabled>
										<i data-lucide="file-up" class="tw-w-4 tw-h-4" aria-hidden="true"></i>
									</button>
									<button type="button" id="vrodos-diary-csv-export" class="tw-btn tw-btn-ghost tw-btn-sm tw-btn-square" aria-label="Export CSV" title="Export CSV" disabled>
										<i data-lucide="file-down" class="tw-w-4 tw-h-4" aria-hidden="true"></i>
									</button>
									<button type="button" id="vrodos-diary-save" class="tw-btn tw-btn-primary tw-btn-sm tw-whitespace-nowrap" hidden disabled>Save diary</button>
								</div>
								<button type="button" id="vrodos-diary-close" aria-label="Collapse spatial diary"
									class="tw-rounded tw-p-1.5 tw-text-slate-400 tw-transition-colors hover:tw-bg-slate-700 hover:tw-text-white">
									<i data-lucide="chevron-down" class="tw-w-4 tw-h-4" aria-hidden="true"></i>
								</button>
							</header>
							<div id="vrodos-diary-point-strip" hidden>
								<div id="vrodos-diary-point-tabs" role="tablist" aria-label="Excavation points"></div>
								<button type="button" id="vrodos-diary-add-point" class="tw-btn tw-btn-sm tw-btn-square" aria-label="Add timeline point" title="Add timeline point" disabled>
									<i data-lucide="plus" class="tw-w-4 tw-h-4" aria-hidden="true"></i>
								</button>
							</div>
							<div id="vrodos-diary-editor" class="tw-min-h-0 tw-flex-1 tw-overflow-y-auto tw-bg-slate-950"
								data-nonce="<?php echo esc_attr( wp_create_nonce( 'vrodos_spatial_diary' ) ); ?>"
								data-stage-columns="<?php echo esc_attr( implode( ',', VRodos_Spatial_Diary::STAGE_COLUMNS ) ); ?>"
								data-find-columns="<?php echo esc_attr( implode( ',', VRodos_Spatial_Diary::FIND_COLUMNS ) ); ?>"></div>
							<p id="vrodos-diary-status" class="tw-shrink-0 tw-border-t tw-border-white/10 tw-bg-slate-800 tw-px-4 tw-py-2 tw-text-sm tw-text-slate-300" role="status"></p>
					</section>
					<div id="vrodos-diary-viewport" class="tw-rounded-lg tw-border tw-border-white/15 tw-bg-slate-800 tw-p-3 tw-text-white tw-shadow-xl" hidden>
						<p id="vrodos-diary-viewport-message" class="tw-text-sm tw-text-white" role="status"></p>
						<button type="button" id="vrodos-diary-viewport-return" class="tw-btn tw-btn-sm tw-btn-primary"></button>
					</div>
					<svg id="excavation-grid-overlay" aria-hidden="true"></svg>
					<section id="excavation-grid-panel" aria-label="Excavation Grid" hidden>
						<header>
							<strong id="excavation-grid-mode" aria-live="polite"><i data-lucide="pen-tool" class="diary-icon" aria-hidden="true"></i> <span>Draw area</span></strong>
							<p role="status"></p>
							<button type="button" id="excavation-grid-cancel" aria-label="Close grid editor" title="Close grid editor">
								<i data-lucide="x" class="diary-icon" aria-hidden="true"></i>
							</button>
						</header>
						<label>Grid area <select id="excavation-grid-area"><option value="">New area</option></select></label>
						<label>Name <input id="excavation-grid-name" type="text" autocomplete="off"></label>
						<label>Snap to <select id="excavation-grid-snap">
							<option value="0">Off</option>
							<option value="0.01">1 cm</option>
							<option value="0.05">5 cm</option>
							<option value="0.1">10 cm</option>
							<option value="0.5">50 cm</option>
							<option value="1">1 m</option>
						</select></label>
						<div id="excavation-grid-totals"></div>
						<button type="button" id="excavation-grid-undo">Undo vertex</button>
						<button type="button" id="excavation-grid-delete" hidden>Delete</button>
					</section>
				<?php endif; ?>
				<!--Compile Dialogue html-->
				<?php require __DIR__ . '/vrodos-edit-3D-scene-CompileDialogue.php'; ?>

				<!-- Scene JSON content viewer (dialog) -->
				<dialog id="sceneJsonContent" class="tw-modal">
					<style>
						#sceneJsonContent {
							overflow: hidden !important;
						}
						#sceneJsonContent .tw-modal-box {
							width: min(98vw, 1320px) !important;
							max-height: 90vh !important;
							padding: 0 !important;
							border-radius: 0.75rem !important;
							overflow: hidden !important;
						}
						#sceneJsonContent textarea {
							scrollbar-width: thin;
							scrollbar-color: #475569 transparent;
						}
						#sceneJsonContent textarea::-webkit-scrollbar { width: 8px; }
						#sceneJsonContent textarea::-webkit-scrollbar-track { background: transparent; }
						#sceneJsonContent textarea::-webkit-scrollbar-thumb { background: #475569; border-radius: 4px; }
						#sceneJsonContent textarea::-webkit-scrollbar-thumb:hover { background: #64748b; }
						#sceneJsonContent .scene-json-code-shell {
							min-height: 75vh;
						}
						#vrodos_scene_json_input {
							overflow-x: hidden;
							white-space: pre-wrap;
						}

						/* Ensure no scrollbars on the main window */
						html, body {
							overflow: hidden !important;
							scrollbar-width: none !important;
							-ms-overflow-style: none !important;
						}
						html::-webkit-scrollbar, body::-webkit-scrollbar {
							display: none !important;
						}
					</style>
					<div class="tw-modal-box tw-bg-slate-900 tw-shadow-2xl tw-border tw-border-white/10 tw-flex tw-flex-col">
						<!-- Header -->
						<div class="tw-flex tw-items-center tw-justify-between tw-px-4 tw-py-1.5 tw-bg-slate-800 tw-border-b tw-border-white/10 tw-rounded-t-lg tw-flex-shrink-0">
							<div class="tw-flex tw-items-center tw-gap-2">
								<i data-lucide="braces" class="tw-w-3.5 tw-h-3.5 tw-text-emerald-400"></i>
								<span class="tw-text-xs tw-font-bold tw-text-white tw-tracking-wide">Scene JSON</span>
							</div>
							<div class="tw-flex tw-items-center tw-gap-2">
								<button id="copyJsonBtn" type="button" class="tw-px-2.5 tw-py-0.5 tw-text-[10px] tw-font-semibold tw-text-slate-400 hover:tw-text-white tw-bg-slate-700 hover:tw-bg-slate-600 tw-rounded tw-transition-colors tw-flex tw-items-center tw-gap-1" title="Copy to clipboard">
									<i data-lucide="clipboard-copy" class="tw-w-3 tw-h-3"></i> Copy
								</button>
								<button id="closeJsonBtn" type="button" class="tw-p-0.5 tw-text-slate-500 hover:tw-text-white tw-transition-colors tw-rounded" title="Close">
									<i data-lucide="x" class="tw-w-3.5 tw-h-3.5"></i>
								</button>
							</div>
						</div>
						<!-- JSON content -->
						<div class="scene-json-code-shell tw-flex tw-flex-1 tw-min-h-0 tw-bg-slate-950">
							<textarea id="vrodos_scene_json_input"
									  name="vrodos_scene_json_input"
									  title="Scene JSON data"
									  class="tw-flex-1 tw-w-full tw-bg-slate-950 tw-text-emerald-300 tw-font-mono tw-text-[11px] tw-leading-relaxed tw-p-4 tw-border-0 tw-resize-none focus:tw-outline-none"
									  style="min-height: 75vh;"
									  spellcheck="false"
							></textarea>
						</div>
					</div>
					<form method="dialog" class="tw-modal-backdrop"><button>close</button></form>
				</dialog>

				<?php if ( ! empty( $immerse_scene_info['content'] ) ) : ?>
				<!-- Imported Immerse scene information (floating panel) -->
				<div id="immerseSceneInfoDialog"
					 class="tw-fixed tw-hidden tw-flex tw-flex-col tw-bg-slate-900 tw-shadow-2xl tw-border tw-border-white/10 tw-p-0 tw-overflow-hidden tw-text-white vrodos-immerse-scene-info-panel"
					 role="dialog"
					 aria-label="Imported Scene Information"
					 style="top: 110px; left: 420px; width: min(42vw, 720px); height: min(72vh, 680px); min-width: 360px; min-height: 260px; max-width: calc(100vw - 24px); max-height: calc(100vh - 70px); border-radius: 0.75rem; z-index: 2147483647;">
					<div id="immerseSceneInfoHeader" class="tw-flex tw-items-center tw-justify-between tw-px-4 tw-py-1.5 tw-bg-slate-800 tw-border-b tw-border-white/10 tw-flex-shrink-0 tw-cursor-move tw-select-none">
						<div class="tw-flex tw-items-center tw-gap-2 tw-min-w-0">
							<i data-lucide="file-text" class="tw-w-3.5 tw-h-3.5 tw-text-emerald-400"></i>
							<span class="tw-text-xs tw-font-bold tw-text-white tw-tracking-wide">Imported Scene Information</span>
							<?php if ( ! empty( $immerse_scene_info['source_id'] ) ) : ?>
								<span class="tw-text-[10px] tw-text-slate-500 tw-font-mono tw-truncate">#<?php echo esc_html( $immerse_scene_info['source_id'] ); ?></span>
							<?php endif; ?>
						</div>
						<div class="tw-flex tw-items-center tw-gap-2">
							<button id="copyImmerseSceneInfoBtn" type="button" class="tw-px-2.5 tw-py-0.5 tw-text-[10px] tw-font-semibold tw-text-slate-400 hover:tw-text-white tw-bg-slate-700 hover:tw-bg-slate-600 tw-rounded tw-transition-colors tw-flex tw-items-center tw-gap-1" title="Copy to clipboard">
								<i data-lucide="clipboard-copy" class="tw-w-3 tw-h-3"></i> Copy
							</button>
							<button id="closeImmerseSceneInfoBtn" type="button" class="tw-p-0.5 tw-text-slate-500 hover:tw-text-white tw-transition-colors tw-rounded" title="Close">
								<i data-lucide="x" class="tw-w-3.5 tw-h-3.5"></i>
							</button>
						</div>
					</div>
					<div id="immerse_scene_info_rendered"
						 class="tw-flex-1 tw-w-full tw-bg-slate-950 tw-text-slate-100 tw-text-sm tw-leading-relaxed tw-p-5 tw-overflow-y-auto focus:tw-outline-none vrodos-immerse-scene-info-rendered">
						<?php echo wp_kses_post( $immerse_scene_info['content'] ); ?>
					</div>
					<script type="application/json" id="immerse_scene_info_source"><?php echo wp_json_encode( (string) $immerse_scene_info['content'], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?></script>
					<div id="immerseSceneInfoResizeHandle" class="vrodos-immerse-scene-info-resize-handle" title="Resize"></div>
					<style>
						.vrodos-immerse-scene-info-panel {
							touch-action: none;
						}
						.vrodos-immerse-scene-info-panel.is-resizing,
						.vrodos-immerse-scene-info-panel.is-resizing * {
							user-select: none;
							cursor: nwse-resize !important;
						}
						.vrodos-immerse-scene-info-resize-handle {
							position: absolute;
							right: 0;
							bottom: 0;
							width: 18px;
							height: 18px;
							cursor: nwse-resize;
							z-index: 2;
						}
						.vrodos-immerse-scene-info-resize-handle::after {
							content: "";
							position: absolute;
							right: 4px;
							bottom: 4px;
							width: 8px;
							height: 8px;
							border-right: 2px solid rgba(148, 163, 184, 0.85);
							border-bottom: 2px solid rgba(148, 163, 184, 0.85);
						}
						.vrodos-immerse-scene-info-rendered {
							scrollbar-width: thin;
							scrollbar-color: #475569 transparent;
						}
						.vrodos-immerse-scene-info-rendered::-webkit-scrollbar { width: 8px; }
						.vrodos-immerse-scene-info-rendered::-webkit-scrollbar-track { background: transparent; }
						.vrodos-immerse-scene-info-rendered::-webkit-scrollbar-thumb { background: #475569; border-radius: 4px; }
						.vrodos-immerse-scene-info-rendered::-webkit-scrollbar-thumb:hover { background: #64748b; }
						.vrodos-immerse-scene-info-rendered p { margin: 0 0 0.85rem; }
						.vrodos-immerse-scene-info-rendered p:last-child { margin-bottom: 0; }
						.vrodos-immerse-scene-info-rendered strong { color: #ffffff; font-weight: 800; }
						.vrodos-immerse-scene-info-rendered em { color: #cbd5e1; }
						.vrodos-immerse-scene-info-rendered ul,
						.vrodos-immerse-scene-info-rendered ol { margin: 0.65rem 0 0.85rem 1.25rem; padding-left: 1rem; }
						.vrodos-immerse-scene-info-rendered li { margin: 0.35rem 0; }
						.vrodos-immerse-scene-info-rendered a { color: #34d399; text-decoration: underline; text-underline-offset: 2px; }
						.vrodos-immerse-scene-info-rendered span[class*="underline"] { text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 3px; }
					</style>
				</div>
				<?php endif; ?>

				<!-- Editor Compass -->
				<div id="scene-editor-compass" class="scene-editor-compass" aria-hidden="true">
					<div class="scene-editor-compass__card">
						<div class="scene-editor-compass__rose">
							<div class="scene-editor-compass__ring"></div>
							<span class="scene-editor-compass__label scene-editor-compass__label--north">N</span>
							<span class="scene-editor-compass__label scene-editor-compass__label--east">E</span>
							<span class="scene-editor-compass__label scene-editor-compass__label--south">S</span>
							<span class="scene-editor-compass__label scene-editor-compass__label--west">W</span>
							<div id="scene-editor-compass-needle" class="scene-editor-compass__needle">
								<span class="scene-editor-compass__needle-dot"></span>
							</div>
						</div>
					</div>
				</div>

				<!-- Hierachy Viewer -->
				<?php
				require __DIR__ . '/vrodos-edit-3D-scene-HierarchyViewer.php';
				?>

				<div id="transform-bar" hidden role="group" aria-label="Object transform">
					<div id="object-manipulation-toggle" role="radiogroup" aria-label="Transform tool">
						<input type="radio" id="translate-switch" name="object-manipulation-switch" value="translate" checked>
						<label for="translate-switch" title="Move"><i data-lucide="move"></i><span>Move</span></label>
						<input type="radio" id="rotate-switch" name="object-manipulation-switch" value="rotate">
						<label for="rotate-switch" title="Rotate"><i data-lucide="rotate-cw"></i><span>Rotate</span></label>
						<input type="radio" id="scale-switch" name="object-manipulation-switch" value="scale">
						<label for="scale-switch" title="Scale"><i data-lucide="move-diagonal"></i><span>Scale</span></label>
					</div>
					<div id="numerical_gui-container"></div>
					<button type="button" id="translation-snap" data-tool="translate" title="Snap movement to 10 cm" aria-label="Snap movement to 10 cm" aria-pressed="false"><i data-lucide="magnet"></i></button>
					<div class="transform-heading" data-tool="scale">
						<label for="scaleLockCheckbox"><i data-lucide="link-2"></i>Uniform
							<input type="checkbox" id="scaleLockCheckbox" name="scaleLockCheckbox" form="3dAssetForm" class="tw-toggle tw-toggle-sm" checked>
						</label>
					</div>
					<div id="axis-manipulation-buttons" role="group" aria-label="Gizmo size" title="Gizmo size">
						<button type="button" id="axis-size-decrease-btn" title="Decrease gizmo size" aria-label="Decrease gizmo size"><i data-lucide="minus"></i></button>
						<i data-lucide="axis-3d" aria-hidden="true"></i>
						<button type="button" id="axis-size-increase-btn" title="Increase gizmo size" aria-label="Increase gizmo size"><i data-lucide="plus"></i></button>
					</div>
				</div>

				<div id="metric-calibration" hidden>
					<div class="calibration-heading">
						<i data-lucide="ruler"></i>Calibrate scale
						<span id="metric-status" role="status"></span>
					</div>
					<div id="metric-entry" hidden>
						<label for="metric-distance">Real distance</label>
						<input id="metric-distance" type="number" step="any" min="0" required>
						<select id="metric-unit" aria-label="Distance unit">
							<option value="1">m</option><option value="0.01">cm</option><option value="0.001">mm</option>
						</select>
					</div>
					<div class="calibration-actions">
						<button type="button" id="metric-cancel">Cancel</button>
						<button type="button" id="metric-apply">Apply scale</button>
					</div>
				</div>

				<!-- Loading status -->
				<div id="progressWrapper" class="VrInfoPhpStyle" style="visibility: visible">
					<div id="progress" class="ProgressContainerStyle tw-text-slate-300 tw-text-base">
					</div>

					<div id="result_download" class="result"></div>
				</div>
				<div id="editorPreviewLoadActions" class="tw-hidden tw-space-y-2" aria-live="polite"></div>

				<!-- Asset tray -->
				<section class="filemanager closed" id="assetBrowserToolbar" aria-label="Assets">
					<div class="workspace-resize" data-resize="tray" role="separator" aria-label="Resize assets" aria-orientation="horizontal" tabindex="0"></div>
					<div class="AssetBrowserFilterRow">
						<strong><i data-lucide="folder"></i>Assets</strong>
						<!-- Asset visibility -->
						<div class="AssetVisibilityFilterStyle" role="group" aria-label="Filter assets by visibility">
							<button type="button" class="asset-visibility-filter active" data-asset-visibility-filter="all" aria-pressed="true" title="Show private and shared assets">All</button>
							<button type="button" class="asset-visibility-filter" data-asset-visibility-filter="private" aria-pressed="false" title="Show private assets">Private</button>
							<button type="button" class="asset-visibility-filter" data-asset-visibility-filter="shared" aria-pressed="false" title="Show assets shared across projects">Shared</button>
						</div>
						<details id="asset-categories">
							<summary title="Filter by category" aria-label="Filter by category"><i data-lucide="funnel"></i></summary>
							<div id="assetCategTab" class="workspace-menu">
								<button id="allAssetsViewBt" class="tablinks active" type="button">All categories</button>
							</div>
						</details>
						<label class="search AssetSearchStyle"><i data-lucide="search"></i><input id="assetBrowserSearchInput" type="search" placeholder="Find assets" aria-label="Search assets"></label>
						<a id="addNewAssetBtnAssetsList" title="Add new private asset"
							href="<?php echo esc_url( get_permalink( $newAssetPage[0]->ID ) . $parameter_pass . $project_id . '&vrodos_scene=' . $current_scene_id . '&scene_type=scene&preview=0&singleproject=true' ); ?>">
							<i data-lucide="plus" class="tw-w-5 tw-h-5"></i><span>New asset</span></a>
						<button type="button" id="asset-pin" title="Keep assets open after placement" aria-label="Pin assets" aria-pressed="false"><i data-lucide="pin"></i></button>
						<button type="button" id="asset-close" title="Close assets" aria-label="Close assets"><i data-lucide="chevron-down"></i></button>
					</div>
					<ul id="filesList" class="data">
						<?php /* Skeleton placeholders — removed by JS when real assets arrive */ ?>
						<?php for ( $i = 0; $i < 6; $i++ ) : ?>
						<li class="asset-skeleton tw-relative tw-bg-slate-800 tw-rounded-lg tw-overflow-hidden tw-animate-pulse">
							<div class="tw-w-full tw-aspect-square tw-bg-slate-700"></div>
							<div class="tw-absolute tw-top-1.5 tw-left-1.5 tw-bg-slate-700 tw-rounded-md tw-h-3 tw-w-16"></div>
							<div class="tw-absolute tw-top-1.5 tw-right-1.5 tw-bg-slate-700 tw-rounded-md tw-h-5 tw-w-5"></div>
						</li>
						<?php endfor; ?>
					</ul>
				</section>
				<div id="scenesDrawerWrapper" class="closed-drawer">
					<!-- Scenes Credits and Main menu List -->
					<?php require __DIR__ . '/vrodos-edit-3D-scene-OtherScenes.php'; ?>
				</div>

			</div>   <!--   VR DIV   -->
		</div>

	</div>

	<dialog id="confirm-deletion-dialog" class="tw-modal" style="z-index: 1000;">
		<div class="tw-modal-box tw-p-0 tw-overflow-hidden">
			<!-- Header -->
			<div class="tw-relative tw-p-8 tw-pb-4 tw-flex tw-flex-col tw-items-center tw-text-center">
				<button type="button"
						id="confirmAssetDeletionCloseBtn"
						class="tw-absolute tw-top-4 tw-right-4 tw-p-1.5 tw-text-slate-400 hover:tw-text-slate-700 tw-rounded-lg hover:tw-bg-slate-100 tw-transition-colors"
						title="Close">
					<i data-lucide="x" class="tw-w-4 tw-h-4"></i>
				</button>
				<div class="tw-w-16 tw-h-16 tw-bg-rose-50 tw-text-rose-500 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-mb-4">
					<i data-lucide="alert-circle" class="tw-w-8 tw-h-8"></i>
				</div>
				<h3 id="confirm-asset-deletion-title" class="tw-text-xl tw-font-bold tw-text-slate-800 tw-mb-1">Delete Asset</h3>
				<p class="tw-text-[10px] tw-font-black tw-text-slate-400 tw-uppercase tw-tracking-widest">Permanent Action</p>
			</div>
			<!-- Body -->
			<div class="tw-px-8 tw-pb-8 tw-text-center">
				<p id="confirm-asset-deletion-description" class="tw-text-slate-500 tw-text-sm tw-leading-relaxed">
					Do you really want to delete the selected asset?
				</p>
			</div>
			<!-- Actions -->
			<div class="tw-modal-action tw-bg-white tw-p-6 tw-pt-2 tw-flex tw-justify-center tw-gap-3">
				<button id="confirmAssetDeletionCancelBtn" type="button"
						class="tw-btn tw-btn-ghost tw-text-slate-400 hover:tw-text-slate-600 tw-px-8">CANCEL</button>
				<button id="delete-asset-btn-confirmation" class="tw-btn vrodos-btn-premium-error tw-px-10">DELETE</button>
			</div>
		</div>
		<form method="dialog" class="tw-modal-backdrop">
			<button class="tw-cursor-default tw-outline-none tw-bg-slate-900/40 tw-backdrop-blur-sm tw-appearance-none tw-border-none tw-text-transparent">close</button>
		</form>
	</dialog>
	<?php
}

?>
<?php wp_footer(); ?>
</body>
</html>
