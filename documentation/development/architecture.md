# Plugin architecture

VRodos stores projects (`vrodos_game`), scenes (`vrodos_scene`) and assets (`vrodos_asset3d`) in WordPress. Authors edit scene JSON in Three.js. The [compiler](compiler.md) resolves asset IDs and settings into published A-Frame clients. Paths below are relative to the plugin root.

## WordPress entry points

| Responsibility | Owner |
| --- | --- |
| Bootstrap, paths and asset registration | `VRodos.php`, `VRodos_Path_Manager`, `VRodos_Asset_Manager` |
| Page markup and editor data | `templates/pages/`, `VRodos_Scene_CPT_Manager` |
| Asset hooks, taxonomy and forms | `VRodos_Asset_CPT_Manager` and `includes/asset-cpt/` |
| Analysis, previews and Web models | `VRodos_Asset_Optimization_Manager` and [optimizer services](asset-optimization.md) in `includes/asset-optimization/` |
| Permissions, private attachments, publication and cleanup | [Storage](storage.md) and `includes/ajax/` |
| Dashboard and operations | `VRodos_Admin_Dashboard_Page`, `VRodos_Deployment_Health`, `VRodos_Background_Jobs` |
| Multiplayer | [Network service](../../services/vrodos-network-runtime/README.md) and [Networked-Aframe patches](../../patches/networked-aframe/README.md) |

## Editor state

Scripts in `assets/js/editor/` are classic WordPress enqueues. `core/` initializes the namespace, `loaders/` builds objects, `render/` owns cameras and request-driven WebGL, and `ui/` binds controls idempotently.

- Preserve `window.VRODOS`, `VRODOS.editor.envir`, registry, factory, selection and transform facades, loading and autosave APIs, `VRODOS.api.saveChanges`, `VRODOS.ui.*` and `vrodos_data.*`. Keep the existing path globals available including `vrodos_data.pluginPath`, `window.vrodos_three_vendor_base`, `window.vrodos_three_decoder_path`, and `vrodos_data.paths.*`.
- `ajax/vrodos_save_scene_ajax.js` owns save queueing, save button state, export-before-save, and follow-up saves.
- `scene/vrodos_scene_persistence.js` owns scene import/export helpers and scene-data object records.
- `scene/vrodos_scene_registry.js` is the default source for selectable/editor roots; hot paths should avoid routine full-scene traversals.
- Commit directly to the save queue even while the button is disabled. Save pending asset IDs and transforms. Replace only the visual children of a pending GLB’s selectable group when the resolver reports readiness. Preserve selection, locks, identity and undo. Never publish a placeholder.
- Bind viewport interactions to `envir.renderer.domElement`. The HDRI preview has its own canvas inside the editor. Select on `mouseup` with a 5 px drag threshold. Use `envir.orbitControls.object` for the active camera and guard `transform_controls.object`. Use `lil-gui` and the cel-shaded back-face selection hull.
- One scene unit is one metre across every project type and compiled target. Frame large GLBs with the camera. Preserve placement transforms on insertion, reload and pending-model replacement. Never auto-fit or auto-save existing placements on load.
- The editor's Dimensions panel uses GLB source bounds and absolute placement scale along model axes. Two-point calibration multiplies the selected placement's signed scale vector around its origin in one undoable transform. Keep the 2D metric reference grid and scale bar in the editor. Excavation measurements use X/Z metres and square metres derived from the vertices. Shared corners and closure take priority over optional metric snapping.

## Placement and asset ownership

Immerse layout-copy imports tag deliberate assessment instances with `immerse_layout_placement`. Preserve this marker through editor loading/saving and include it in assessment duplicate keys; different placements share assessment results but must remain distinct scene objects.

Archaeological Site projects own the Excavation and Find diaries. Drafts live in private scene post meta and managed placements enter a build through its published diary. Timeline steps keep one A-Frame scene and XR session. Pending diary geometry stays outside navigation until the committed swap. Keep the viewer on valid ground and use the authored stable viewpoint when the incoming state removes support or clearance. See [spatial diaries](../authoring/spatial-diaries.md) for authoring and the field-to-trench fixture.

The 2D excavation grid belongs to the scene diary and spans all stages. `VRodos_Excavation_Grid` validates the polygons and resolves a find's discovery marker in authored X/Z coordinates for editor previews and compilation. Published clients receive find location labels, validated X/Z footprints for desktop hover previews, and interior landing candidates. Grid editing stays in the editor.

### Text and media

TXT, RTF and DOCX attachments render as generated `3d-text` slabs without a GLB. Detect text attachments by filename/URL or MIME type even when Immerse supplies no category; DOCX takes precedence over its ZIP container MIME type. `VRodos_Text_Asset_Helper` owns extraction and the shared 2,000-character limit. DOCX extraction reads only bounded `word/document.xml` content through PHP ZIP/DOM and rejects DTDs.

Text assets (`3d-text`) can be edited through the scene object's Text Asset section. Save Text Asset updates the original asset globally; placements reload its metadata and published scenes need recompilation. Manual text metadata takes precedence over any retained uploaded source file during compilation. Slab height grows with the rendered text at fixed width and text size, including after edits; keep both faces, backing and borders together. Editor canvas text must wrap long words and retain all lines within the shared character limit. Compiled `vrodos-text-panel` sizes from A-Frame's actual font layout when the font or text changes. Compiled text panels use the bundled Noto Sans MSDF JSON/PNG under `assets/vendor/fonts/noto-sans/`, with `shader=msdf` and `negate=false` for Spanish, Catalan, and Greek glyphs on both faces. Deploy both atlas files and recompile published scenes after font changes.

- GLB decorations and walkable placements can use `sceneAssetRole: poi-imagetext`. Keep `category_slug` asset-owned and preserve physical rendering/navigation/collision through `scenePoiPhysicalRole`; converted POIs use the normal GLB renderer plus `info-panel`, without POI-button lighting. When scene hover is enabled, converted decorations float only the visual GLB so their collision box stays fixed; converted walkable surfaces do not float. Primitive planes do not support this role.
- GLB decorations and walkable placements can use `sceneAssetRole: door`. The Scene Role selector exposes the existing Door Destination controls; keep the source `category_slug` asset-owned and persist the destination in `sceneID_target`. Converted doors compile through the normal GLB door path, including target-specific scene links. Primitive planes do not support this role.
- Image assets support optional text-only POI dialogs through `poi_img_title` / `poi_img_content`. Asset text supplies initial defaults; the 3D editor edits each placement independently, preserving explicit empty strings on reload and compilation. Either nonblank field makes the existing image plane clickable with `info-panel`; both blank keeps it noninteractive. Keep the category `image`, hide POI photo controls, and resolve defaults before spatial UI capability selection. Recompile affected publications after changes.

See [storage](storage.md#asset-sharing-and-cleanup) for POI photo lifetime and shared asset permissions.

## Editor performance

- Editor GLB instances use the shared BVH vendor for precise picking and Director/teleport ground probes on static meshes with at least 2,000 triangles. Build one indirect tree per shared geometry, retain all hits for selection cycling, and request nearest hits only for the Director ground guide. Skip skinned, morphed, instanced, and custom-raycast meshes; release owned trees when cached geometry is disposed.
- The editor GLB cache schedules BVH work per geometry. Keep a single worker on serial loading profiles. Parallel profiles may use one extra worker for bounded jobs so two large builds never overlap. Cache clearing must settle queued requests, discard stale results and let active jobs finish before terminating workers.
- Retire idle picking workers without releasing completed trees. The editor worker build uses `createEditorBvhMemoryPlugin` to grow packed storage and return only tree data for copied indirect builds. After library upgrades, verify the generated worker against upstream output. Keep shared GLB resources while any template, live placement or undo/redo command still needs them. Distant placements may defer GPU uploads while retaining precise CPU picking.
- Static editor decorations and walkable surfaces can batch repeated opaque meshes within a placement. Keep the original leaves for bounds and precise BVH hits, cull individual instances and their outlines, and keep draw batches out of saved scene data.
- Editor lighting uses the prefiltered `assets/images/hdr/spot1Lux-r185.pmrem.bin`. Regenerate it with `scripts/build-editor-lighting.mjs` when the source HDR or Three PMREM layout changes. Compile GLB shaders before insertion and recheck placement identity after compilation.
- The classic editor Three bundle uses `scripts/build/vendor-patches.mjs` for direct GLB buffer views and `renderer.vrodosInitAttribute`. Keep uploads in Three's own version and disposal caches. Recheck both hooks when upgrading Three, regenerate the bundle and deploy it alongside the editor loaders.
- Large GLB vertex and index uploads overlap BVH construction, which requires the worker to copy its inputs. Keep the original arrays attached. Rebind after each yield and register only completed buffers with Three. Release partial uploads when the scene, placement, source data or context changes.

[Measured editor results](../archive/editor-performance.md) cover loading, picking, draw calls and memory. Track pending validation in the [roadmap](../roadmap.md).

## Runtime lifecycle

A-Frame owns the scene, camera, renderer and frame loop. Keep work in component `tick()` or the existing render path. Share its `window.THREE` across VRodos, PMNDRS, Takram and loaders. [Rendering](rendering.md) describes the four rendering components. [Spatial UI](spatial-ui.md) covers modal interaction.

`window.VRODOSMaster.RuntimeResources` loads once in the early `scene-components` chunk; core and networked chunks depend on it. Its registries are terminal after `disposeAll()`: use a new registry when an owner is recreated. Use registry `timeout`, `frame`, or `defer` for component-owned delayed work so cancellation also invalidates callbacks already queued by the browser. Dispose only owned GPU resources, restore borrowed material attachments without overwriting newer owners, and leave A-Frame/NAF-owned geometry, textures, sound and transport resources to their owners. CEFR placements unregister on removal; spatial/ray-feedback hosts release panels, controller bridges and markers. See the resource inventory in [the refactor log](../archive/refactor-log.md) for intentional document-lifetime caches and listeners.

The scene-settings resource registry owns its window/document/scene, chat-button and avatar-dialog listeners, including the scene-loaded callback. Teardown detaches them before removing the rendering owners. PMNDRS composers own attached passes and effects; VRodos explicitly disposes only unattached partial-build resources, removing cloud listeners before composer disposal. Do not dispose the same effect both directly and through its EffectPass.

- A-Frame/WebXR owns camera tracking and projection updates. Visibility/screen-center helpers update only required camera/object ancestors. Diagnostic position text refreshes at most every 250 ms, while marker animation and billboarding remain per-frame.
- The networked chunk registers `vrodos-chat-occupancy`, the scene-level owner of player membership, chat capacity, and availability events. `player-info` registers/updates/removes membership; POIs and indicators read the shared counts instead of polling the DOM.
- `assessment-runtime` depends on the early `scene-components` resource/overlay chunk and owns assessment utilities, result sessions, CEFR, renderers, overlays, and launcher registration. Select it for recursive assessment/CEFR content or enabled result delivery from the resolved compile context. POI-only spatial UI stays independent. Resolve `vrodos_compiled_runtime_context` once per scene before capability selection and reuse that exact context for emitted HTML across all targets and adaptive profiles.

Keep new VRodos multiplayer features outside patched NAF by default. Prefer first-party A-Frame components, `window.NAF` data-channel APIs, or a custom `NAF.adapters.register()` transport adapter; patch NAF only for compatibility fixes that cannot live at those boundaries.

## Build and verification

Run commands from the plugin root with the [deployment dependencies](../deployment.md#runtime-requirements). `package.json` and `package-lock.json` pin versions. The [runtime audit](runtime-library-audit.md) records package provenance.

| Changed inputs | Action |
| --- | --- |
| Runtime or settings | `npm run build:runtime`. Review generated chunks, browser contract and `assets/runtime-build-manifest.json`. |
| Runtime packages or vendor patches | Update the lockfile as needed. Run `npm run build:vendor` then `npm run build:runtime`. `VRodos_Render_Runtime_Manager` reads `assets/runtime-version-manifest.json`. |
| Networked-Aframe | Update `patches/networked-aframe/config.json` and its patch, run `npm run build:naf` and review `assets/vendor/networked-aframe/dist/`. |
| Spatial UI libraries or fonts | Include `vrodos-runtime-spatial-ui.bundle.js`, verify the chunk entry and deploy font atlases, worker and WASM together. |
| Editor PMREM | Regenerate with `node scripts/build-editor-lighting.mjs` when the source or Three layout changes. |

If the Windows npm shim is broken, run `node scripts/build-runtime-master-bundles.mjs` for the runtime step and report the substitution. Use the generated `vrodos-postprocessing.bundle.js` for `window.POSTPROCESSING`.

Use `npm run check:tests` to validate registration and `npm run check:build-config` to check package, catalog, manifest and generated-artifact drift. `npm run check:runtime` checks the test catalog, lint, syntax, build configuration, runtime and compiler suites and Git whitespace. Run `npm run test:runtime` or `npm run test:compiler` separately to isolate failures. Rebuild affected outputs first. Recompile the published client before [profiling](rendering.md#diagnostics) or [hardware verification](../roadmap.md).

### JavaScript lint policy

`npm run lint` checks authored editor and runtime JavaScript; generated bundles and vendored code are excluded. Correctness checks such as undefined names and duplicate declarations are errors. WordPress-injected globals are declared only where used; classic master-runtime namespace initialization is allowed while duplicate local declarations still fail.

Syntax preferences for templates, arrow callbacks/bodies, multiple assignment, and explicit coercion are disabled. `no-var` and `prefer-const` remain advisory. Keep intentional shared-variable callbacks narrowly documented, and review remaining warnings for behavior changes before applying fixes. Prettier remains a separate formatting command; do not use it for a repository-wide lint cleanup.
