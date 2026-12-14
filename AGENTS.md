# VRodos Plugin: Agent Guide

This is the canonical root instruction file for AI agents working on VRodos. Keep it current and prefer updating this file over adding tool-specific agent docs.

## Project Overview

VRodos is a WordPress plugin for authoring and compiling interactive 3D scenes inside WordPress.

It provides:

- a browser-based Three.js scene editor for projects, scenes, and assets
- a compiled A-Frame runtime for published desktop/VR experiences
- WordPress CPT and AJAX integration for persistence and asset management
- runtime support for post-processing, Takram atmosphere, navigation, and scene-probe reflections
- optional collaborative/runtime serving through `services/vrodos-network-runtime/`

## Current Architecture

```text
VRodos/
  VRodos.php
  includes/                        PHP managers, models, AJAX classes
  includes/admin/                  Admin page renderers such as the VRodos dashboard
  includes/asset-cpt/              Asset CPT metabox, taxonomy, submission, and shared admin helpers
  includes/asset-optimization/     GLB analysis, derivative, and admin optimization helpers
  templates/pages/                 WordPress page templates
  templates/runtime/aframe/        A-Frame compile prototypes
  assets/js/editor/                Scene editor scripts
  assets/js/runtime/master/        Compiled-scene runtime helpers
  assets/js/runtime/master/lib/    Generated runtime bundles
  assets/css/                      Source and generated CSS
  assets/vendor/                   Vendored browser bundles such as Three r185
  runtime/build/                   Legacy compiled HTML migration input only
  services/vrodos-network-runtime/ Node/WebRTC collaborative runtime server
  scripts/                         Build and maintenance scripts
```

Architectural rules:

- `assets/` is the single public/static asset root.
- `includes/` is PHP-only.
- `templates/runtime/aframe/` contains source HTML prototypes, not generated output.
- New compiled clients and media publish under `wp-content/uploads/vrodos/published/projects/{project_id}/`; `runtime/build/` is legacy migration input only.
- Mutable authoring files use the ID-owned private layout documented in `documentation/storage-architecture.md`.
- Prefer `VRodos_Path_Manager` over hardcoded plugin paths/URLs.
- Keep compatibility globals available during migration: `vrodos_data.pluginPath`, `window.vrodos_three_vendor_base`, `window.vrodos_three_decoder_path`, and `vrodos_data.paths.*`.

Important managers:

- `VRodos_Asset_Manager`: script/style registration and enqueueing
- `VRodos_Scene_CPT_Manager`: scene editor data preparation
- `VRodos_Compiler_Manager`: compatibility facade and compile orchestration entry point; new callers use `compile(VRodos_Compile_Request)`
- `VRodos_Compiler_Plan_Resolver`: the single project/scene compile-policy resolver; project runtime target fields are applied uniformly and artistic settings remain scene-specific
- `VRodos_Compiler_Asset_Policy`: shared VR GLB derivative and texture-cap selection. Standalone headset builds use project-wide `vrHeadsetAssetQuality` (Low/default 1024px, Medium 2048px, High 4096px/fine geometry detail), independently of renderer policy.
- `VRodos_Compiler_Artifact_Transaction` / `VRodos_Compiler_Link_Publisher`: locked atomic publication and stable legacy link construction
- `VRodos_Compiler_Runtime_Page_Builder`: shared compiled-client assembly path for Master/Simple template loading, DOM setup, scene settings, decoder config, object rendering, diagnostics, and output writing
- `VRodos_Compiler_Runtime_Manifest` / `VRodos_Compiler_Runtime_Script_Planner`: runtime chunk validation, dependency ordering, and lazy compiled-scene script selection
- `VRodos_Render_Runtime_Manager`: active runtime/version configuration
- `VRodos_Asset_CPT_Manager`: thin hook registrar and compatibility facade for asset admin/editor behavior; implementation lives in `includes/asset-cpt/`
- `VRodos_Asset_Optimization_Manager`: thin hook coordinator for read-only GLB benefit analysis, the deduplicated Web derivative queue, asset-edit actions, derivative metadata, cache cleanup, and automatic compile selection; implementation lives in `includes/asset-optimization/`
- `VRodos_Admin_Dashboard_Page`: top-level dashboard rendering, including stats and Active Projects
- `VRodos_Path_Manager`: path/url indirection
- `VRodos_Deployment_Health`: portable runtime, storage, optimizer, and WordPress cron diagnostics; the host remains responsible for scheduler ownership
- `VRodos_Background_Jobs`: read-only Settings tab and admin status endpoint for import, editor-preview, and Web derivative jobs plus optimizer lease visibility
- `VRodos_Background_Jobs`: read-only Settings tab and admin status endpoint for import, editor-preview, and Web derivative jobs plus optimizer lease visibility

Asset sharing is one-way: `_vrodos_asset_is_shared` owns existing-asset visibility, and `VRodos_Shared_Repository_Manager::make_shared()` promotes without moving files or changing identity/project associations. Frontend/admin saves and REST requests must never demote Shared assets. Project and Immerse-import cleanup excludes Shared assets before batch limits and counting. Immerse Users can promote editable local assets but Shared assets remain read-only for them.

The connector's `vrodos_immerse_environments` capability grants Immerse Users access to both VR Environments tabs and environment uploads, including thumbnail generation for their own uploads. Replacement, deletion, mappings, and scene sync remain administrator-only. Environment-library uploads and existing-library repair use the shared promotion/cache API.

Immerse layout-copy imports tag deliberate assessment instances with `immerse_layout_placement`. Preserve this marker through editor loading/saving and include it in assessment duplicate keys; different placements share assessment results but must remain distinct scene objects.

## Runtime And Rendering

Archaeological Site projects own the Excavation and Find diaries. Drafts live in private scene post meta and managed placements enter a build through its published diary. Timeline steps keep one A-Frame scene and XR session. Pending diary geometry stays outside navigation until the committed swap. Keep the viewer on valid ground and use the authored stable viewpoint when the incoming state removes support or clearance. See `documentation/spatial-diaries.md` for authoring and the field-to-trench fixture.

The 2D excavation grid belongs to the scene diary and spans all stages. `VRodos_Excavation_Grid` validates the polygons and resolves a find's discovery marker in authored X/Z coordinates for editor previews and compilation. Published clients receive find location labels, validated X/Z footprints for desktop hover previews, and interior landing candidates. Grid editing stays in the editor.

TXT, RTF and DOCX attachments render as generated `3d-text` slabs without a GLB. Detect text attachments by filename/URL or MIME type even when Immerse supplies no category; DOCX takes precedence over its ZIP container MIME type. `VRodos_Text_Asset_Helper` owns extraction and the shared 2,000-character limit. DOCX extraction reads only bounded `word/document.xml` content through PHP ZIP/DOM and rejects DTDs.

The active compiled runtime targets:

- A-Frame metadata declared in root `package.json`
- Three.js vendor stack `r185`, derived from the locked root `three` package alias `npm:super-three@0.185.0`
- PMNDRS `postprocessing` bundle exported as `window.POSTPROCESSING`
- Takram atmosphere/effects bundle exported as `window.VRODOS_TAKRAM_ATMOSPHERE`

Root `package.json` plus `package-lock.json` are the version source of truth. `npm run build:vendor` generates `assets/runtime-version-manifest.json`, and `VRodos_Render_Runtime_Manager` reads that manifest.

`assets/runtime-build-manifest.json` is the compiled runtime chunk source of truth. It must validate missing script files, undeclared dependencies, duplicate chunk ordering, and feature coverage. Keep PMNDRS, Takram, collision BVH, FPS meter, and networked bundles lazy: do not include PMNDRS unless PMNDRS post-FX is selected, do not include Takram unless PMNDRS atmosphere is enabled, and do not include networked components in single-player output.

Desktop compiled scenes use schema v2 of `assets/desktop-performance-profiles.json`. The Custom tab owns shared artistic intent and the exact fixed-build quality; Low/Medium/High store only bounded performance overrides and use `Default`/`Modified` state. Saved default values follow the current preset, while author modifications remain overrides. `buildMode=custom` publishes one `web-high` derivative and does not load hardware selection. `buildMode=adaptive` selects Low/Medium/High before A-Frame, optional chunks, or GLBs load: Low reuses Web Medium (2048px, budgeted visual geometry (up to 80%)), while Medium/High reuse Web High (4096px, conservatively simplified geometry). Low is the former Medium renderer preset (3.7 MP/DPR 1); Medium uses 5 MP/DPR 1.25; High maximizes quality up to DPR 2 with high dynamic shadows, Ultra SMAA and High clouds (Ultra selectable), and Cinematic atmosphere. Headset and PC-rendered-VR use the same derivative family without consuming the desktop performance-control contract. Low defaults to no clouds; Medium defaults to Low-quality clouds when Custom/High authored clouds on, and both disable cloud light shafts. Adaptive compositor eligibility must allow the selected profile's enabled effects below the legacy High render-quality level.

Compiler architecture and compatibility boundaries are documented in `documentation/compiler-architecture.md`. Compile requests are authenticated POST actions. Generated HTML must never contain MediaVerse node tokens; virtual-production recording upload goes through the authenticated WordPress proxy actions.

Hosted builds default to `buildTarget=automatic`, persisted as `aframeBuildTarget`. Automatic normalizes each source scene once, clones desktop/headset/PC-rendered-VR variants, and resolves extension runtime context once with desktop settings for reuse across all variants and adaptive tiers. Keep emitted `scene-settings.vrRuntimeProfile` concrete. Apply the fixed Full headset renderer baseline only to its clone; Automatic exposes desktop Custom/Adaptive plus headset object quality and keeps shared artistic controls editable.

Automatic publishes `Master_Client_{scene_id}.html`, `Master_Client_{scene_id}_headset.html`, `Master_Client_{scene_id}_pc-rendered-vr.html` and `index_{scene_id}.html` for every scene in one project transaction. Individual builds keep one unsuffixed Master plus an index selecting that sole client. Derivative preflight deduplicates the union by asset/recipe/cap/geometry policy; publish shared content-addressed media once. Inventory schema 2 records build target, scene entrypoints and concrete variants. Launch/hub/Open/Copy links use the index; Master response fields remain direct clients. ZIPs export only the unsuffixed PC client for Automatic.

The lightweight index redirects before A-Frame/runtime/assets load: valid `vrodos_target` override, then Quest Browser identity (including desktop browsing mode) to standalone VR, then desktop immersive-vr capability to PCVR, otherwise PC. WebXR rejection/unavailability/three-second timeout selects PC and ignores late results. Never classify standalone rendering from screen size or WebXR alone. Other headset browsers use manual overrides. Preserve query/hash through entry routing and query parameters through doors, which link to the same destination variant. Enter VR retains user activation. Networked non-VRExpo role selection lives at `roles_{scene_id}.html`: Director opens the index, Actor the Simple client. Existing publications must be recompiled; do not add legacy routing.

VR spatial UI current state:

- `documentation/vrodos-compiled-scene-framework-integration.md` section 4.1 is the current handoff reference for immersive CEFR, assessment, and video interaction UI.
- A-Frame remains the compiled scene host: scene, renderer, XR session, `cameraA`, controllers, navigation, collision, media objects, and render loop.
- Immersive CEFR, assessment, and image/text POI dialogs should use `window.VRODOSSpatialUI`, backed by `@pmndrs/uikit`, `@pmndrs/uikit-horizon`, and `@pmndrs/pointer-events`; VR video trigger clicks should toggle playback directly and must not open a play/pause dialog.
- The spatial UI chunk mounts a PMNDRS/Horizon `THREE.Group` under `a-scene.object3D`; the A-Frame host component only forwards `tick()` and must not create visible UI primitives.
- Do not route immersive CEFR, assessment, or image/text POI dialogs through `VRODOSRuntimeOverlay.openVrPanel()`, A-Frame `a-plane`, A-Frame `a-text`, A-Frame modal buttons, or `.vrodos-overlay-hit-target` raycaster retargeting.
- If `spatial-ui` is unavailable in immersive XR, log diagnostics and fail closed instead of showing a broken A-Frame fallback.
- Desktop and VR assessment runtimes share renderer-key resolution through `window.VRodosImmerseAssessment.resolveAssessmentRendererKey()`; keep question/image quiz/pair/grid/text aliases there so desktop-supported assessments do not regress to the VR unsupported state.
- Greek, Catalan, and Spanish assessment/CEFR text in spatial UI depends on Noto Sans assets under `assets/vendor/fonts/noto-sans/` and the Zappar MSDF worker/WASM under `assets/vendor/zappar-msdf-generator/`. Keep accented Latin letters and Catalan middle dot in the generated atlas charset alongside Greek; the separate 3D-text atlas does not supply spatial UI glyphs. Do not transliterate text or restore A-Frame text primitives to suppress glyph warnings.
- The spatial UI runtime passes the MSDF worker an `application/wasm` data URL for the vendored WASM asset so local servers that omit `.wasm` MIME types do not trigger streaming-compile warnings.
- Spatial UI panel sizing uses physical meters plus calculated `designWidthPx`/`pixelSize`; keep the default immersive panel scale at `1` and tune panel width/height, design pixels, and internal frame spacing instead of globally scaling the group.
- Immersive CEFR, assessment, and image/text POI panels should spawn camera-relative at readable/controller distance with `centerAtEyeLevel: true`, no object `anchorElement`, and only a short initial anchor refresh. Keep CEFR compact through its panel dimensions and small vertical offset, not `topAtEyeLevel`.
- Controller ray visuals use the active A-Frame controller line, but spatial UI trims that line and clamps the active controller raycaster `far` distance to the dialog surface while a panel is active, shows a small hit dot anywhere on the surface, switches to a larger/action color over selectable controls, suppresses scene raycast targets behind the modal, and restores everything on close; do not hide/retarget controller rays or add A-Frame hit planes for PMNDRS panels.
- When no modal is open in immersive XR, normal scene `.raycastable` targets get a ray endpoint dot through `vrodos-scene-ray-feedback`; this is feedback only and must not retarget scene raycasters or replace video/POI/assessment click paths.
- `vrodos-selection-bvh` accelerates precise selection on static selectable GLB meshes with at least 2,000 triangles, independently of their navigation colliders. Prepare trees on model load, preserve index order with `indirect: true`, and skip skinned, morphed, and instanced geometry. Keep the BVH vendor available for interactive scenes even when walking collision is off; preserve CEFR-gated selectable models. Do not replace visible-mesh selection with collision boxes.
- PMNDRS can clear its pointer intersection during a click that closes/rerenders a panel; treat that stale `pointer.up()` intersection error as benign cleanup, not as a failed click or a reason to add fallback hit geometry.
- Desktop and inline assessment, image/text POI, and video dialogs remain DOM-based.
- Vocabulary bingo preserves `content.words[].isCorrect` from Immerse and uses one board requiring every correct word. Desktop and VR share bingo state, selection, completion, and result helpers. Each tile counts once; selected distractors lower accuracy (`correct selections / all selections * 100`), and untouched distractors earn no points. Results use `response.selections` with `expectedSelected` plus a numeric percentage `score`; connector reports must preserve those semantics. Bingo without any configured correct words cannot complete.
- Highlight uses blank-line-separated verses; single line breaks remain inside a verse. Author highlight annotations mark correct verses, while desktop and VR present every verse neutrally for toggled multi-selection and one Submit action. Shared helpers grade `max(0, correct selections - wrong selections) / total correct verses * 100`; missing correct verses reduce the score, untouched distractors earn no points, and results retain `expectedSelected` and a numeric percentage `score`. Preserve authored passage whitespace and UTF-16 annotation offsets through import/storage. Fill in the Gaps shows the full masked passage, with scrolling for long text, in desktop and spatial UI.
- Spatial dialog frames use a shared scrolling content host by default, with a right-hand scrollbar only when measured content overflows. Keep the thumb centered in its groove, support captured controller-ray and mouse dragging, clamp scrolling and stop inertia, and release subscriptions/capture on disposal. Header/footer actions remain fixed; do not restore Scroll up / Scroll down button rows. Highlight verses use multiline reading cards with neutral initial checkboxes and in-place selection feedback; selecting or scrolling must not rebuild targets or change grading. Fill in the Gaps uses one complete word bank and selectable blanks inside the full passage: choose a word, then tap a blank; tap an answer without a selected word to clear it. Do not add gap navigation, a numbered gap toolbar, a separate Clear button, word-bank paging, or a second scroller. Recompile publications after changes.
- Recompile generated scenes after runtime changes so spatial UI scripts receive the planner's cache-busting `?ver=` query.

WebXR entry current state:

- Compiled clients hide `XRWebGLBinding` by default before A-Frame initializes so the classic A-Frame/WebGL runtime stays on the `XRWebGLLayer` path. This avoids desktop Immersive Web Emulator failures where a polyfilled layer binding is not a real `XRSession`.
- Only opt into WebXR Layers by setting `window.VRODOS_ENABLE_NATIVE_WEBXR_LAYERS === true` or `window.VRODOS_ENABLE_WEBXR_LAYERS === true` before the prototype shim runs.
- A-Frame Environment is a legacy background/preset provider only; it does not own WebXR session creation, layer selection, or controller input.
- Quest Browser immersive locomotion uses a single-owner tracking model: WebXR/A-Frame owns the HMD and controller tracking poses, while VRodos `custom-movement` owns a virtual navigation position and moves/rotates the generated `#vrodos-authored-world` container in immersive XR. Do not restore immersive locomotion by moving/rotating `#player`, baking the authored camera pose into `#player`, applying `renderer.xr.setPoseTarget(cameraA.object3D)`, offsetting the WebXR reference space, or falling back to per-root transforms for older compiled scenes; older scenes are expected to be recompiled into the newest pipeline.
- In generated `vrexpo_games`, keep `#player` as an unpositioned tracking rig with `custom-movement`, keep authored `cam_position` on `#cameraA`, and keep `#oculusLeft` / `#oculusRight` under `#player`.
- Immersive controller jumps preserve the current standing view height against the exact takeoff support before starting vertical motion; nearby walking/jump floor samples must not cause a first-jump height change. The movement-disabled setting blocks translation and jumping while retaining right-stick turning; modal/menu pauses and teleport travel still suppress turning.
- Teleport circles and their ground shadows fade to 8% of their normal opacity while the viewer stands over them and restore on departure. Occupancy uses rendered headset tracking in XR so room-scale movement is respected, accounts for marker scale, and suppresses the occupied marker's hover pillar.

- Desktop walking derives forward from the actual Three camera via `getNavigationCameraObject()`, not the A-Frame entity Group: Camera forward is -Z while Group forward is +Z. Compute right as forward cross up without a desktop-only sign flip.
- Compiled desktop Walkable Surface navigation with collision enabled uses a 1.8 m minimum eye height above ground and preserves higher authored viewpoints up to the existing 2.8 m maximum. Track the desktop-only lift separately from the prior VR eye-height reference; ground resampling, stairs, teleportation, and repeated XR handoffs must not accumulate that lift. XR exit reapplies the desktop minimum at the current floor and horizontal position. Editor cameras, free flight, and standalone headset viewing retain their existing height policy.
- Immersive controller ray visuals must match the active A-Frame controller raycasters because those raycasters own scene selection. Do not add separate display-only WebXR target-ray lines unless selection is also moved to that same ray path; the display-only target-ray experiment showed shifted hits.

Compiled scenes keep `scene-settings` as the compatibility data contract, but focused runtime behavior lives in A-Frame components/systems:

- `vrodos-render-profile`: renderer, shadows, quality, FPS
- `vrodos-postfx-router`: legacy vs PMNDRS composer ownership
- `vrodos-atmosphere`: Takram sky, sun/moon, day-night cycle
- `vrodos-reflections`: HDR env maps, scene probe, Takram sky PMREM

`vrodos-render-profile` owns FPS meter state, deferred stats-module enablement, meter disposal, the coalesced quality-refresh timer/model-settle flag, shadow-flush frame/timer scheduling, and navigation shadow-settle scheduling/cancellation. Scene-settings keeps the `queueQualityRefresh()` and `queueShadowFlush()` facades; owner removal cancels and invalidates pending refreshes using each handle's owning scheduler. Navigation settle replacement and explicit cancellation also invalidate queued callbacks. The owner's `shadowState` holds shadow dirty/refresh state, navigation-refresh diagnostics/throttling, adaptive-fit timestamps/center, and cached camera positions; scene-settings exposes read-only field views. Helpers write owner state, and delayed adaptive-fit callbacks must reject removed/replaced owners. Navigation eligibility/refresh policy remains in the shadow helpers. Scene-settings keeps request/debug policy and delegate methods; `fpsStats`, `fpsStatsRoot`, and `fpsStatsPending` are read-only owner views after binding. Keep the releasable stats-gl render wrapper: removal must stop profiling through retained composer references without overwriting a newer render owner. Scene-settings removes the component after composer shutdown.

`vrodos-reflections` owns HDR request identity/status, reflection render targets and generators, the cube camera, capture timing/vectors, and reflection-specific smoothing state. `vrodos_scene_probe.js` supplies owner methods and scene-settings delegates; compatibility fields are read-only views. Route refreshes through those methods instead of assigning settings scratch fields. Component removal invalidates HDR callbacks, releases reflection resources and its settings reference, and clears its installed scene environment; stale callbacks must not publish into a replacement owner. Material traversal, shared scene-query caches, and quality-refresh listeners remain on scene-settings.

Runtime defaults for PMNDRS/Takram settings come from `assets/runtime-settings-contract.json` through the generated browser contract script. GPU resources and event listeners created by runtime helpers should be tracked through `window.VRODOSMaster.RuntimeResources` and disposed from A-Frame lifecycle cleanup.

Compiled-runtime performance contracts:

- Texture quality refreshes compare effective sampler/color settings before marking an upload and deduplicate shared textures within a material-profile refresh. Material uniforms/value changes do not invalidate shader programs; shader patches, map attachments, side, and dithering changes retain their required invalidation.
- `vrodos-render-profile.atmosphereConfigCache` owns normalized atmosphere configuration and reusable celestial vectors/matrices. The existing `getPmndrsAtmosphereConfig()` facade invalidates settings/presentation inputs synchronously and shares one changing celestial state per scene frame. Lighting calibration and star rotation caches must be invalidated with that state. Do not retain a configuration as an immutable historical snapshot.
- `vrodos-atmosphere.normalPassExclusions` owns background-object membership. Visual creation/suppression registers objects, detachment unregisters them, and teardown clears references. The normal-pass wrapper iterates that collection and restores prior visibility in `finally`; never restore a full-scene traversal to this pass.
- A-Frame/WebXR owns camera tracking and projection updates. Visibility/screen-center helpers update only required camera/object ancestors. Diagnostic position text refreshes at most every 250 ms, while marker animation and billboarding remain per-frame.
- The networked chunk registers `vrodos-chat-occupancy`, the scene-level owner of player membership, chat capacity, and availability events. `player-info` registers/updates/removes membership; POIs and indicators read the shared counts instead of polling the DOM.
- `assessment-runtime` depends on the early `scene-components` resource/overlay chunk and owns assessment utilities, result sessions, CEFR, renderers, overlays, and launcher registration. Select it for recursive assessment/CEFR content or enabled result delivery from the resolved compile context. POI-only spatial UI stays independent. Resolve `vrodos_compiled_runtime_context` once per scene before capability selection and reuse that exact context for emitted HTML across all targets and adaptive profiles.

Compiled-runtime performance contracts:

- Texture quality refreshes compare effective sampler/color settings before marking an upload and deduplicate shared textures within a material-profile refresh. Material uniforms/value changes do not invalidate shader programs; shader patches, map attachments, side, and dithering changes retain their required invalidation.
- `vrodos-render-profile.atmosphereConfigCache` owns normalized atmosphere configuration and reusable celestial vectors/matrices. The existing `getPmndrsAtmosphereConfig()` facade invalidates settings/presentation inputs synchronously and shares one changing celestial state per scene frame. Lighting calibration and star rotation caches must be invalidated with that state. Do not retain a configuration as an immutable historical snapshot.
- `vrodos-atmosphere.normalPassExclusions` owns background-object membership. Visual creation/suppression registers objects, detachment unregisters them, and teardown clears references. The normal-pass wrapper iterates that collection and restores prior visibility in `finally`; never restore a full-scene traversal to this pass.
- A-Frame/WebXR owns camera tracking and projection updates. Visibility/screen-center helpers update only required camera/object ancestors. Diagnostic position text refreshes at most every 250 ms, while marker animation and billboarding remain per-frame.
- The networked chunk registers `vrodos-chat-occupancy`, the scene-level owner of player membership, chat capacity, and availability events. `player-info` registers/updates/removes membership; POIs and indicators read the shared counts instead of polling the DOM.
- `assessment-runtime` depends on the early `scene-components` resource/overlay chunk and owns assessment utilities, result sessions, CEFR, renderers, overlays, and launcher registration. Select it for recursive assessment/CEFR content or enabled result delivery from the resolved compile context. POI-only spatial UI stays independent. Resolve `vrodos_compiled_runtime_context` once per scene before capability selection and reuse that exact context for emitted HTML across all targets and adaptive profiles.

`RuntimeResources` loads once in the early `scene-components` chunk; core and networked chunks depend on it. Its registries are terminal after `disposeAll()`: use a new registry when an owner is recreated. Use registry `timeout`, `frame`, or `defer` for component-owned delayed work so cancellation also invalidates callbacks already queued by the browser. Dispose only owned GPU resources, restore borrowed material attachments without overwriting newer owners, and leave A-Frame/NAF-owned geometry, textures, sound and transport resources to their owners. CEFR placements unregister on removal; spatial/ray-feedback hosts release panels, controller bridges and markers. See the resource inventory in `documentation/refactor-roadmap.md` for intentional document-lifetime caches and listeners.

VR Headset Full compilation fixes High rendering, quality Takram resources, ACES Filmic, PMNDRS AA `none`, scale 1.0 and foveation 0.5. Its immersive path draws directly into the existing native MSAA layer, with explicit ACES/sRGB raw sky/star output and sky after opaque geometry; stars follow the sky. Keep these settings out of author-facing build overrides. Object quality, sky time and exposure remain authored. The retained `vrHeadsetStereoPostFxEnabled` contract field initializes full rendering integration; `postProcessing.nativeHeadset` identifies actual native presentation. Inline/desktop/PCVR and developer force-stereo reference paths retain composer behavior. See `documentation/compiled-headset-roadmap.md` for acceptance limits.

Standalone headset material profiles approximate transmissive glass with alpha-blended PBR, zero transmission/thickness, disabled depth writes, and one transparent pass per mesh. Preserve authored tint, texture maps and reflections, keep clear glass out of shadow/sun blockers, and retain the original transmission settings for desktop/PCVR. Web texture caps also apply to precompressed KTX2 inputs: reopen only oversized images for resizing/recompression, preserve in-budget KTX2 bytes, and reject outputs exceeding the selected cap. Walkable geometry protection does not exempt textures from the cap.

Prepared baked-lighting GLBs are optional asset-owned headset variants. `VRodos_Headset_Baked_Asset` owns attachment validation, source-hash provenance and selection. The build-menu `vrHeadsetBakedLightingEnabled` flag affects standalone headset publication only; desktop/PCVR keep their normal GLBs. Prepared variants publish directly, must contain no embedded lights and must respect the selected texture cap. A stale/invalid attached bake fails compilation; assets without a bake keep the normal derivative policy. Frontend and admin asset editors expose the prepared-file upload. Server-side Blender generation is planned, not installed; see `documentation/headset-baked-lighting.md`.

Lighting/shadow ownership:

- Desktop PMNDRS AO uses the locked Three.js GTAO addon through `vrodos_gtao_pass.js` in the PMNDRS vendor bundle. Reuse full-resolution shared normals plus target-owned geometry depth; keep composer MSAA enabled, use depth-aware AO upsampling and silhouette rejection, and run AO before atmosphere/tone mapping. Preserve authored baked AO strength/UVs. Immersive standalone AO stays baked-only with native MSAA. See `documentation/ambient-occlusion-modernization.md` for measurements and unvalidated headset limits.

- Walkable GLB placements use explicit `walkableSurfaceType` (`terrain` default or `building`), emitted as `data-vrodos-walkable-type`. Auto building shadows cast and receive; Auto terrain shadows remain receiver-only. Buildings keep authored PBR under Material Role Auto and skip terrain depth offsets. Preserve explicit shadow/material overrides. Managed fallback directional lights must cast when shadows are enabled, and constant clear transmission glass must not become an opaque shadow or sun-visibility blocker. See `RENDERING_PIPELINE.md` for ambient/IBL limits.

- Enabled GLB decorations use source-bounds box collision globally, across every profile and runtime target. Only their invisible box enters the collision world; visual collision does not protect decoration geometry from profile simplification. Walkable surfaces and explicit collision proxies retain mesh geometry protection. Source bounds and the bounds-centering offset are asset-owned and shared across derivatives; never recompute a decoration origin or collider from simplified geometry. Explicit collision-disabled settings remain disabled. Boxes conservatively block openings inside concave decorations.

- Walkable surface placements default to enabled player collision in the editor and compiler. Keep an explicit `compiledCollisionEnabled=false` override disabled. New managed Immerse VR environment objects use the same enabled default.

- `RENDERING_PIPELINE.md` is the canonical current reference for PMNDRS/Takram day-night lighting, adaptive directional shadows, terrain self-shadow stabilization, and emissive/readability handling.
- Renderer quality, material enhancement traversal, and reflection-intensity updates live in `assets/js/runtime/master/vrodos_render_quality.js`. Quality profiles assembles its existing component methods with explicit shadow, celestial-lighting, and sky/cloud interfaces; state and lifecycle ownership remain on the existing scene component. Low-level texture/material utilities remain in `vrodos_master_rendering.js`.
- Atmosphere visual assembly lives in `assets/js/runtime/master/vrodos_atmosphere_visuals.js`: sky/stars/Moon, cloud sun disk, sun/haze sprites, direct-sky calibration/reveal, and legacy environment handoff. `VRODOSMaster.AtmosphereVisuals.create` receives explicit lighting/cloud/shadow/host interfaces. Quality profiles retains configuration/profile selection and orchestration; visual callbacks from lighting/shadow resolve after assembly. `vrodos-atmosphere` in `vrodos_runtime_pipeline.component.js` owns resource state, precomputed generators, and deferred visual refreshes. Scene-settings `_pmndrsAtmosphereState` is a read-only owner view; do not assign it or add a second resource owner. Component removal cancels refreshes and invalidates late precompute results.
- Legacy-sky cleanup invalidation belongs to `vrodos-atmosphere`. Reuse its dirty flag and scene/model/environment event hooks; do not restore a legacy-sky DOM search or full-scene suppression traversal on every stable PMNDRS frame. Keep initial and deferred environment handoff cleanup.
- Lights-only gradient sky creation, preset updates, and removal live in `assets/js/runtime/master/vrodos_gradient_sky.js`, exposed through the required `VRODOSMaster.GradientSky` API. Quality profiles retains policy and the scene-owned cache field; atmosphere component removal also releases the gradient mesh.
- Sun sprite/haze texture generation and horizon sun presentation presets live in `assets/js/runtime/master/vrodos_sun_sprite.js`. Atmosphere visuals receives the required `VRODOSMaster.SunSprite` API through assembly; texture cache fields remain on scene-settings, while atmosphere component removal disposes/nulls them. Sun toggles dispose only SpriteMaterials and retain cached textures; never dispose Three's globally shared Sprite geometry. Auxiliary teardown also removes the gradient sky and cloud sun overlay, including sprite-only presentations without precomputed state.
- Scene-geometry sun occlusion lives in `assets/js/runtime/master/vrodos_sun_occlusion.js`: blocker selection, target caching, raycast sampling, and native-sun/sprite/haze/lens-flare visibility. Quality profiles supplies shadow classification and the native-sun setter; caches and lifecycle ownership remain on the existing scene component.
- Cloud sun/moon light attenuation, shadow factors, smoothing policy, shared diagnostics, and star recovery live in `assets/js/runtime/master/vrodos_cloud_occlusion.js`. Quality profiles supplies math/debug/logging and celestial visibility callbacks; diagnostics and smoothing state remain on the existing scene component. Cloud rendering and disk sampling remain in their existing sky/postprocessing paths.
- Celestial lighting profiles, exposure, sun/moon gates, indirect fill, and Takram light synchronization live in `assets/js/runtime/master/vrodos_celestial_lighting.js`. Quality profiles assembles its existing component methods with explicit shadow and sky/cloud host interfaces; state and cleanup remain on the existing scene component.
- Direct sun and moon scene lights are horizon-gated. Do not reintroduce below-horizon sun/moon key light to fix night readability; tune the indirect bridge instead.
- Large-terrain soft triangle/band artifacts are a shadow precision and terrain self-shadow issue, not an SSAO/refraction issue. Shadow-role, adaptive-fit, and terrain depth-material fixes belong in `assets/js/runtime/master/vrodos_shadow_runtime.js`; material shader fixes belong in `assets/js/runtime/master/vrodos_master_rendering.js`.
- `VRODOSMaster.ShadowRuntime.create` assembles shadow helpers with explicit host callbacks; `vrodos_quality_profiles.js` installs its component methods into `SceneSettingsHelpers`. Refresh/navigation/adaptive-fit scratch state belongs to render-profile. Render-profile also tracks deferred adaptive-fit frames and 80 ms timers separately, removes delivered handles, and cancels pending handles on removal; preserve repeated requests and the headset immediate-only path. Render-profile owns the shadow debug-overlay DOM node, text updates, and cleanup; scene-settings exposes a read-only `_vrodosShadowPerfOverlay` view. Debug gating and diagnostic calculation remain in the shadow helper. Render-profile also owns shadow compatibility counters, presented-light caches, terrain depth materials, Takram light resources/shadow targets, celestial-clock state, and lighting interpolation state. Scene-settings exposes read-only views. Removal restores only its own depth-material attachments, disposes light shadow targets, cancels presentation refresh frames and 80/240 ms timers, and invalidates pending light callbacks. The scene-settings registry unregisters its scene/chat/avatar and global listeners before owner teardown. PMNDRS composers dispose attached passes/effects; only unattached partial-build resources are disposed separately.
- Do not hardcode Takram shadow bias/normalBias values. Use the existing contact-shadow profile and keep day/night shadow radius changes shared across Takram and VRodos-managed directional lights.
- Emissive material output and flat-media readability boosts are not scene lights. Do not use emissive settings as substitutes for direct sun/moon lighting or the indirect PBR fill profile.

Rendering docs:

- `RENDERING_PIPELINE.md`: current technical render-stack reference
- `documentation/compiled-desktop-roadmap.md`: current desktop acceptance, performance, asset, collision, and rendering research backlog
- `documentation/compiled-headset-roadmap.md`: standalone headset policy and device validation plus the parked PC-rendered VR profile
- `documentation/vrodos-compiled-scene-framework-integration.md`: compiled-scene framework boundaries, runtime ownership, lazy chunks, and immersive PMNDRS/Horizon VR dialog ownership
- `documentation/compiler-architecture.md`: compiler request, plan, target, artifact-publication, and security boundaries
- `documentation/deployment.md`: portable server requirements, dedicated scheduler recipes, health checks, and rollout verification
- `documentation/runtime-library-audit.md`: test-enforced locked dependency and runtime provenance inventory
- `documentation/archive/rendering-history/README.md`: consolidated historical rendering, performance, Takram, collision, and VR-platform findings

External rendering library fixes:

- When PMNDRS/Takram/Three behavior looks like an implementation artifact, audit the upstream docs, README warnings, demo story source, generated package code, and our runtime wiring before tuning local profiles. The Takram cloud cube-artifact fix came from tracing the demo-safe path to Takram's documented cube-sphere local-weather UV limitation, not from further cloud-style tweaks.
- Prefer deterministic build-time vendor patches in `scripts/build/vendor-patches.mjs` over hand-editing generated bundles or `node_modules`. Regenerate the affected `assets/js/runtime/master/lib/` bundle and add a static test that proves the patch text exists in the generated output.
- Apply shader defines to every upstream material/pass that samples the affected code path. For Takram clouds, both `cloudsPass.currentMaterial` and `shadowPass.currentMaterial` must use the same weather UV mode so visible clouds, shadow buffers, sun occlusion, and light shafts agree.
- Gate external-library deviations by scene/runtime policy and preserve upstream behavior where it is correct. Horizon desktop clouds use VRodos local tangent weather UVs; geospatial/global scenes keep Takram's native cube-sphere UV path.
- Add diagnostics and an A/B debug flag for every nontrivial vendor integration patch. Future work should expose the active mode, patch-applied status, frame/source assumptions, and enough values to compare against the upstream demo without adding author-facing controls.

Do not load a newer Three.js beside the current classic A-Frame runtime. Future Three upgrades belong in a separate A-Frame module/import-map runtime spike where A-Frame, VRodos, loaders, PMNDRS, Takram, and addons resolve to one shared `THREE`.

## Styling And Templates

Tailwind and DaisyUI both use the `tw-` prefix.

- Use `tw-btn`, `tw-modal`, `tw-checkbox`, `tw-flex`, etc.
- Do not use the old `d-` prefix.
- Do not use `peer-checked:tw-*` variants for important state styling in WordPress templates; use explicit sibling CSS when needed.
- Put `data-theme="emerald"` on `<html>` only.
- Every rendered page body must include `vrodos-manager-wrapper`; Tailwind uses `important: '.vrodos-manager-wrapper'`.
- `assets/css/vrodos_modern.css` is the source stylesheet; `assets/css/vrodos_modern_compiled.css` is generated.
- When adding or moving PHP/JS template content that contains Tailwind classes, keep the `tailwind.config.js` content paths accurate.
- Do not manually run CSS builds unless the task is explicitly about building CSS. Development normally relies on `npm run watch:css`.
- When an explicit CSS build is required, use `npm run build:css`.

Template rules:

- Page templates output full HTML documents.
- Use `wp_head()` in `<head>` and `wp_footer()` before `</body>`.
- Do not call `wp_enqueue_style()` or `wp_enqueue_script()` inside templates.
- Add scripts/styles through `VRodos_Asset_Manager`.
- Do not add inline `<script src="...">` tags for libraries; register/enqueue them.

## Scene Editor Rules

- `teleport-point` is a scene-owned procedural teal floor circle, 1.5 m across, created from Create > Teleport point. Its origin is the user's foot-level destination. The editor's Destination name field edits the placement's `asset_name`, using the existing property undo/save workflows. The compiler numbers points in saved authored order, emits escaped label/order metadata, and attaches `vrodos-teleport-destinations` to the scene. Desktop numbered buttons persist at the top centre; in immersive XR only the right controller's thumbstick press opens a stationary, eye-level PMNDRS/Horizon Destinations panel two metres ahead, with a two-column grid of up to six large tiles visible together. An odd final tile spans its row. Keep the 1.1 m-wide panel at scale 1, 160 design-pixel (about 22 cm) destination targets, and a 104 design-pixel (about 14 cm) Close target; paging appears only for more than six destinations. Floor and menu activation share the marker's `activate()` method and `custom-movement.teleportToPoint()`. Close the panel and release its modal lock before activating the marker; the marker remains the travel source. Menu selection works independently of building occlusion. Rejected landings briefly colour both marker and entry red and restore the VR panel. Keep curved travel on desktop and VR, with viewing direction, eye height, live tracking, movement-disabled activation, landing collision validation, and cancellation preserved. Track selector/controller/marker resources through `RuntimeResources`. Recompile affected publications after deploying these runtime changes; actual headset checks remain necessary alongside browser acceptance.

- Scenes with teleport points expose one small, non-interactive PMNDRS/Horizon HUD icon at bottom-right in immersive XR: the right controller with a downward thumbstick-press arrow, without a text label. Only the right thumbstick opens/closes the menu; the left stick keeps its normal behavior. `vrodos-controls-hint` owns icon visibility independently of temporary help expiry; spatial UI owns and disposes the group. The icon never captures pointers, trims rays, or locks navigation; hide it during loading/travel/modal interaction and XR exit. Do not add a controller-attached ray-selectable launcher. The stationary Destinations menu uses a near-opaque charcoal backplate, opaque white labels, teal hover borders and red rejection feedback. Use the shared button content renderer for separate number/name typography and a plain MeshBasicMaterial for this panel so the Horizon gradient cannot replace its background. Bound long names to two lines without shrinking target sizes.

- `vrodos-controls-hint` owns the temporary controls hints and a separate persistent bottom-left View mode selector for multi-variant publications. The selector starts collapsed, preserves query/hash when switching PC/Standalone VR/PCVR, survives hint expiry, mounts inside the fullscreen host, and hides during immersive XR. Recompile published scenes after changing its runtime bundle.

- Text assets (`3d-text`) can be edited through the scene object's Text Asset section. Save Text Asset updates the original asset globally; placements reload its metadata and published scenes need recompilation. Manual text metadata takes precedence over any retained uploaded source file during compilation. Slab height grows with the rendered text at fixed width and text size, including after edits; keep both faces, backing and borders together. Editor canvas text must wrap long words and retain all lines within the shared character limit. Compiled `vrodos-text-panel` sizes from A-Frame's actual font layout when the font or text changes. Compiled text panels use the bundled Noto Sans MSDF JSON/PNG under `assets/vendor/fonts/noto-sans/`, with `shader=msdf` and `negate=false` for Spanish, Catalan, and Greek glyphs on both faces. Deploy both atlas files and recompile published scenes after font changes.

- GLB decorations and walkable placements can use `sceneAssetRole: poi-imagetext`. Keep `category_slug` asset-owned and preserve physical rendering/navigation/collision through `scenePoiPhysicalRole`; converted POIs use the normal GLB renderer plus `info-panel`, without POI-button lighting. When scene hover is enabled, converted decorations float only the visual GLB so their collision box stays fixed; converted walkable surfaces do not float. Primitive planes do not support this role.
- GLB decorations and walkable placements can use `sceneAssetRole: door`. The Scene Role selector exposes the existing Door Destination controls; keep the source `category_slug` asset-owned and persist the destination in `sceneID_target`. Converted doors compile through the normal GLB door path, including target-specific scene links. Primitive planes do not support this role.
- POI title/text are placement-owned. Optional `poiImageAttachmentId` selects a private scene-owned `poi-images` attachment; `0` explicitly removes the photo. Hydrate authoring/published URLs from the ID after asset metadata, and retain images referenced by undo history. Scene deletion removes owned photos; later saves collect unreferenced photos after a one-hour upload grace period.
- Image assets support optional text-only POI dialogs through `poi_img_title` / `poi_img_content`. Asset text supplies initial defaults; the 3D editor edits each placement independently, preserving explicit empty strings on reload and compilation. Either nonblank field makes the existing image plane clickable with `info-panel`; both blank keeps it noninteractive. Keep the category `image`, hide POI photo controls, and resolve defaults before spatial UI capability selection. Recompile affected publications after changes.

- Selection fires on `mouseup`, not `mousedown`.
- `_CLICK_THRESHOLD = 5px` distinguishes click vs drag.
- No object should be auto-selected on scene load.
- One scene unit is one metre across every project type and compiled target. Frame large GLBs with the camera. Preserve placement transforms on insertion, reload and pending-model replacement. Never auto-fit or auto-save existing placements on load.
- The editor's Dimensions panel uses GLB source bounds and absolute placement scale along model axes. Two-point calibration multiplies the selected placement's signed scale vector around its origin in one undoable transform. Keep the 2D metric reference grid and scale bar in the editor. Excavation measurements use X/Z metres and square metres derived from the vertices. Shared corners and closure take priority over optional metric snapping.
- Editor autosave calls the save queue directly. Do not route property/canvas commits through the disabled Save button, which drops edits during pending saves and the saved notice.
- Pending GLB placements use a movable editor-only box under a stable selectable Group. Replace its visual children when the model arrives; preserve root identity, transforms, selection, locks, and undo history.
- Asset cards and upload notices use the editor-load resolver's readiness contract. Save pending asset references and transforms normally; never publish placeholder geometry or preparation status.
- `envir.camera` is not used; use `envir.orbitControls.object` for the camera.
- Editor GLB instances use the shared BVH vendor for precise picking and Director/teleport ground probes on static meshes with at least 2,000 triangles. Build one indirect tree per shared geometry, retain all hits for selection cycling, and request nearest hits only for the Director ground guide. Skip skinned, morphed, instanced, and custom-raycast meshes; release owned trees when cached geometry is disposed.
- The editor GLB cache schedules BVH work per geometry. Keep a single worker on serial loading profiles. Parallel profiles may use one extra worker for bounded jobs so two large builds never overlap. Cache clearing must settle queued requests, discard stale results and let active jobs finish before terminating workers.
- Retire idle picking workers without releasing completed trees. The editor worker build uses `createEditorBvhMemoryPlugin` to grow packed storage and return only tree data for copied indirect builds. After library upgrades, verify the generated worker against upstream output. Keep shared GLB resources while any template, live placement or undo/redo command still needs them. Distant placements may defer GPU uploads while retaining precise CPU picking.
- Static editor decorations and walkable surfaces can batch repeated opaque meshes within a placement. Keep the original leaves for bounds and precise BVH hits, cull individual instances and their outlines, and keep draw batches out of saved scene data. See `documentation/editor-performance.md` for measurements and pending checks.
- Editor lighting uses the prefiltered `assets/images/hdr/spot1Lux-r185.pmrem.bin`. Regenerate it with `scripts/build-editor-lighting.mjs` when the source HDR or Three PMREM layout changes. Compile GLB shaders before insertion and recheck placement identity after compilation.
- The classic editor Three bundle uses `scripts/build/vendor-patches.mjs` for direct GLB buffer views and `renderer.vrodosInitAttribute`. Keep uploads in Three's own version and disposal caches. Recheck both hooks when upgrading Three, regenerate the bundle and deploy it alongside the editor loaders.
- Large GLB vertex and index uploads overlap BVH construction, which requires the worker to copy its inputs. Keep the original arrays attached. Rebind after each yield and register only completed buffers with Three. Release partial uploads when the scene, placement, source data or context changes.
- Use the cel-shaded back-face hull highlight helpers instead of `OutlinePass`.
- Use `lil-gui`, not `dat.gui`.
- Add null guards when accessing `transform_controls.object`.

Category icons:

- JS source of truth: `assets/js/editor/vrodos_icons.js`
- PHP mirror: `vrodos_get_asset_category_icon()`
- Do not create new category-icon maps elsewhere.

Lucide icons:

- Use `<i data-lucide="icon-name">`.
- Call `lucide.createIcons()` after dynamic DOM insertion.

## Build And Verification

Runtime package updates:

1. Update root `package.json` and `package-lock.json`.
2. Run `npm run build:vendor`.
3. Run `npm run build:runtime`.
4. Commit generated runtime outputs that changed intentionally.

Networked-Aframe runtime updates:

1. Update `patches/networked-aframe/config.json`.
2. Update the matching patch file under `patches/networked-aframe/`.
3. Run `npm run build:naf`.
4. Commit the regenerated `assets/vendor/networked-aframe/dist/` files when behavior changes intentionally.

Keep new VRodos multiplayer features outside patched NAF by default. Prefer first-party A-Frame components, `window.NAF` data-channel APIs, or a custom `NAF.adapters.register()` transport adapter; patch NAF only for compatibility fixes that cannot live at those boundaries.

For spatial UI runtime package changes, also commit `assets/js/runtime/master/lib/vrodos-runtime-spatial-ui.bundle.js`, keep `assets/runtime-build-manifest.json` declaring the `spatial-ui` chunk correctly, and deploy the spatial font/worker assets when text rendering changes.

Common checks:

- `npm run check:runtime` runs verification without regenerating tracked bundles. Generate runtime outputs explicitly before checking intentional runtime changes.
- `scripts/regression-test-catalog.mjs` owns every regression script's runtime/compiler group; `npm run check:tests` detects uncatalogued tests. PHP tests run in separate processes.

- `npm run lint`
- `node --check` for edited JS files
- `npm run check:build-config` for build catalog, manifest, package, and generated-artifact drift
- PHP syntax checks for edited PHP files
- `git diff --check`

If the local Windows `npm` shim is broken but runtime source changed, use `node .\scripts\build-runtime-master-bundles.mjs` as the direct runtime bundle build and mention that fallback in the handoff.

Performance tooling:

- Use `scripts/profile-master-client.mjs` for compiled-client CDP captures.
- Use `--disable-fps-meter` for timing comparisons unless testing the FPS meter itself.
- Use `--spector` only after rAF/trace sampling for one-frame WebGL anatomy.
- Use profiler `--resource-override URL_OR_PATH=FILE` for compiled-scene derivative trials without editing uploads or generated HTML. Treat it as a validation tool, not production substitution.
- Use `scripts/audit-master-client-assets.mjs` to correlate compile diagnostics with local GLB metadata.
- Use `scripts/prototype-optimize-master-client-assets.mjs` for derivative prototypes and admin/backend single-source optimization. In audit mode it writes reports/GLBs under the requested output directory. In admin single-source mode, `VRodos_Asset_Optimization_Manager` writes derivatives under the private asset profile directory. Settings > Asset Readiness lists GLB-referenced assets only, validates High/Medium/Low profiles against current compiler identities, and keeps source-only assets below automatic thresholds distinct from missing work. Viewing/filtering the table must never prepare sources or queue jobs.
- Activation of `vrodos_asset3d_glb` owns the versioned `web-high` -> `web-medium` -> `web-low` background family. Import, status, regeneration, and compilation join the immutable per-asset job through `ensure_derivative()`. Custom, Desktop Medium/High, and PC-rendered-VR use Web High (4096px). Desktop Low uses Web Medium (2048px). Standalone headset defaults to Web Low (1024px) and permits build-wide Medium/High through `vrHeadsetAssetQuality`.
- Desktop Custom and Adaptive High default to preserving uploaded GLB image bytes up to 8192px per dimension. The Build dialog's GLB textures setting can select KTX2 optimization with the 4096px Web High cap for those profiles. Preservation has its own derivative identity and requires verified image hashes before publication. Preparation and publication use the same recipe, cap, texture mode and geometry policy. All Web derivatives use safe Draco and the guarded meshoptimizer rules, with gentler reduction on High and geometry protection for walkable/collision assets and GLBs with skins or morph targets.
- Web derivatives and editor previews share `scripts/asset-geometry-policy.mjs`. Geometric flat normals may be removed before welding/decimation and rebuilt on reduced faces; retain UV seams, custom/smooth normals, tangents, and protected geometry. Editor previews target at most 250,000 triangles (or 35% of the source) within the error limit. Bump the shared pipeline version when these recipes change, and reject previews from older versions. Optimizer failures must expose the manifest's actual error rather than the final JSON lines.
- Optimizer progress records completed pipeline stages, so 12 minutes without an update does not establish worker death. Stale recovery must preserve a job with its matching active optimizer lease. Refresh WordPress's `cron` and `alloptions` caches before queue scheduling and after blocking optimizer execution so long WP-CLI batches do not overwrite events saved by other requests. After a container replacement, verify worker processes in both the WordPress and scheduler containers before recovering an abandoned lease or job; obsolete pipeline jobs must not be regenerated.
- `VRodos_Asset_Optimization_Manager` stores read-only GLB benefit analysis in `_vrodos_asset3d_glb_analysis` when `vrodos_asset3d_glb` changes. Analysis stays cheap and non-generative; qualifying derivatives are generated asynchronously only through the shared queue.
- The asset edit screen's `GLB Optimization` metabox owns manual GLB analysis refresh and Web High regeneration. Analysis refresh is a signed, asset-specific admin action requiring `edit_post`; it updates analysis without queueing derivatives. Settings > Asset Readiness provides signed POST row/bulk Prepare and Retry actions (up to 25 selected assets), requiring `manage_options` plus each asset's `edit_post`. Actions refresh analysis when needed, use the shared eligibility/family options and `ensure_derivative()`, skip ready/processing work, and retry only the failed family stage. Background Jobs owns preparation progress/errors. Keep detailed analysis on the asset edit screen rather than restoring candidate/LOD report tables. The dashboard shows Active Projects without scanning GLBs. Compiler substitution is automatic after validation.
- Cached derivative files and their attachment records are owned by the asset post. Permanent `vrodos_asset3d` deletion must remove its private derivative profiles and optimization metadata; project deletion should get this by deleting associated asset posts.
- `npm run build:vendor` copies Draco, Basis/KTX2, and Meshopt decoder assets into `assets/vendor/three-r185/` and records them in `assets/runtime-version-manifest.json`.
- Compiled scenes receive root `gltf-model` decoder paths from `VRodos_Compiler_Manager`; regenerate compiled HTML before testing compressed derivatives.
- Use `meshopt_decoder.js` for A-Frame `meshoptDecoderPath`. A-Frame loads this path as a classic script, so do not point compiled scenes at the ESM `meshopt_decoder.module.js`; the vendor build no longer publishes a `.module.js` compatibility copy for older generated clients.
- Keep `safe-draco`/`safe-meshopt` as inspection/prototype profiles. Production compilation automatically selects the validated `web-*` family and requires the generated client decoder paths plus profile/browser parity checks.
- Treat future LOD as an explicit derivative family (`lod0`, `lod1`, `lod2`) with opt-in compile/runtime selection, not as a silent downgrade of uploaded source assets.
- Asset preparation in `scripts/prepare-asset-materials.mjs` preserves anisotropy tangent/UV attributes through pruning. Only primitives without a usable normal/tangent-or-UV input lose the unsupported anisotropy extension, with repairs recorded in the optimizer manifest; shared valid materials retain it. Missing tangent frames can produce NaN/Infinity pixels that bloom and lens flare spread across the entire desktop frame. Bump derivative pipeline and prepared-baseline versions when changing this preparation contract.

Do not manually copy standalone PMNDRS bundles. `postprocessing` is exported from `assets/js/runtime/master/lib/vrodos-postprocessing.bundle.js`.

## Local Development

Local setup:

1. Install WordPress locally.
2. Place the plugin in `wp-content/plugins/VRodos/`.
3. Activate the plugin.
4. Use non-plain permalinks.

Collaborative/runtime server:

```bash
cd wp-content/plugins/VRodos/services/vrodos-network-runtime
npm install
npm start
```

The local runtime server is typically used on port `5832`.

## Security And WordPress Standards

- Use `absint()` for WordPress IDs.
- Use `sanitize_text_field()` for strings.
- Do not log or print secrets.
- Protect `.env` and `services/vrodos-network-runtime/server/keys.json`.

## Cleanup Rules

- Do not treat legacy `runtime/build/` HTML or published upload artifacts as source.
- Do not reintroduce `js_libs/` or the mirrored `includes/templates/` tree.
- Do not reintroduce top-level `css/` or `images/`; `assets/css/` and `assets/images/` are canonical.
- Keep cleanup/removal work separate from behavioral fixes when possible.
