# VRodos Compiled Scene Framework Integration

## Executive Summary

VRodos compiled scenes integrate A-Frame, Three.js, PMNDRS, Takram, three-mesh-bvh, and Networked-Aframe around one runtime contract:

- one compiled `<a-scene>` is the runtime container;
- one shared Three.js runtime is the rendering substrate;
- `scene-settings` is the compatibility contract between compiler output and runtime behavior;
- `assets/runtime-build-manifest.json` controls script order, dependencies, and lazy feature loading;
- focused A-Frame components own lifecycle hooks and delegate to VRodos helpers;
- immersive dialog UI is a PMNDRS/Horizon island mounted in the same A-Frame/Three scene, not a second renderer and not A-Frame UI primitives;
- optional systems such as PMNDRS, Takram atmosphere, BVH collision, FPS tooling, spatial UI, and networking load only when scene metadata requests them.

Compiler request, plan, capability, artifact-transaction, and compatibility boundaries are defined in `documentation/compiler-architecture.md`.

The runtime is a single A-Frame scene with helpers attached to the same renderer, scene graph, material system, loader configuration, and lifecycle.

## Runtime Architecture

Performance ownership (2026-09-22): render-profile retains normalized atmosphere configuration and calculation scratch objects; the facade shares changing celestial calculations within a scene frame and invalidates derived lighting/star caches when inputs change. Atmosphere retains the normal-pass exclusion collection, including legacy/gradient sky membership, and releases it on removal. The pass restores exact visibility after errors without traversing authored geometry. Material-profile refreshes deduplicate textures and only invalidate uploads/programs when their effective properties change.

The networked `vrodos-chat-occupancy` system receives `player-info` lifecycle changes and reconciles connection events once per scene. Chat launchers and indicators share capacity/count policy and availability events. Marker vectors are retained, diagnostic text updates at most four times per second, and camera helpers update ancestors without changing A-Frame/WebXR tracking or projection ownership.

`assessment-runtime` is an optional chunk between `scene-components` and consuming components. It owns CEFR, assessment rendering/launching, and result delivery. Recursive content inspection or enabled delivery in the resolved compile context selects it across all targets; POI-only spatial UI remains independent. Early resources and the shared DOM overlay remain in `scene-components`.

Core ownership:

- A-Frame owns the runtime host, entity/component lifecycle, WebXR session, camera, controllers, and render loop.
- Three.js is the shared substrate underneath A-Frame and all optional VRodos runtime systems.
- PMNDRS owns eligible desktop screen-space post-processing when the scene selects the PMNDRS engine.
- Takram owns optional atmosphere, sky, sun/moon state, and cloud inputs where the active profile allows them.
- `three-mesh-bvh` accelerates static compiled-scene collision for walkable navigation.
- Networked-Aframe loads only when scene metadata selects the networked runtime.
- Blender conversion remains a server-side upload pipeline that normalizes supported 3D inputs into compiled-scene GLB assets.

### Runtime Architecture Diagram

```mermaid
graph TD
    subgraph WordPress["WordPress Backend"]
        Upload["Asset Upload"] --> Blender["Blender CLI Conversion"]
        Blender --> GLB["Optimized GLB"]
        GLB --> AssetManager["VRodos Asset Manager"]
        SceneData["Scene + Assessment Metadata"] --> Compiler["VRodos Compiler"]
        AssetManager --> Compiler
    end

    subgraph Compile["Compiler Pipeline"]
        Compiler --> Builder["Runtime Page Builder"]
        Builder --> Planner["Runtime Script Planner"]
        Planner --> Manifest["runtime-build-manifest.json"]
        Builder --> HTML["Compiled HTML Client"]
        Manifest --> HTML
    end

    subgraph Runtime["Compiled Runtime Client"]
        HTML --> AFrame["A-Frame Host<br/>scene, XR session, camera, controllers"]
        AFrame --> Three["Shared Three.js r185 Substrate"]
        AFrame --> Media["Scene Objects + Media Components"]
        AFrame --> AssessmentHost["Assessment/CEFR Components"]

        Three --> PMNDRSPost["PMNDRS Post-FX"]
        Three --> Takram["Takram Atmosphere + Lighting"]
        Three --> BVH["three-mesh-bvh Collision"]
        AFrame --> NAF["Networked-Aframe Multiplayer"]

        AssessmentHost --> Resolver["Shared Assessment Renderer-Key Resolver"]
        Resolver --> DesktopDOM["Desktop/Inline DOM Assessment UI"]
        Resolver --> VRPanels["VR PMNDRS/Horizon Assessment Panels"]

        Three --> SpatialUI["VRODOSSpatialUI<br/>PMNDRS UIKit/Horizon Group"]
        SpatialUI --> VRPanels
        SpatialUI --> CEFR["VR CEFR Prompt"]
        Media --> VideoToggle["VR Video Trigger<br/>direct play/pause toggle"]

        Controllers["Quest/WebXR Controllers"] --> AFramePointers["A-Frame Cursor/Ray Events"]
        AFramePointers --> Media
        AFramePointers --> SpatialBridge["Spatial UI Pointer Bridge"]
        SpatialBridge --> SpatialUI
    end
```

## 1. One Scene, One Runtime Contract

The compiler emits a real A-Frame scene, not a parallel Three app beside A-Frame. `VRodos_Compiler_Runtime_Page_Builder::apply_scene_core()` applies the scene settings, writes the root `gltf-model` decoder configuration, attaches runtime pipeline components, renders authored objects, and appends compile diagnostics.

The root scene contract has three critical parts:

- `scene-settings`: the compatibility data contract for render quality, navigation, collision mode, post-FX engine, Takram atmosphere controls, reflections, shadows, and diagnostics.
- `gltf-model`: root decoder paths for Draco, Basis/KTX2, and Meshopt so compressed GLB derivatives can load through A-Frame's GLTF loader.
- focused runtime components: `vrodos-render-profile`, `vrodos-postfx-router`, `vrodos-atmosphere`, and `vrodos-reflections`.

## 2. Version And Bundle Source Of Truth

The current compiled runtime stack is declared in the root package files and generated manifests:

- `package.json` and `package-lock.json`: package intent and locked dependency versions.
- `assets/runtime-version-manifest.json`: generated A-Frame, Three, PMNDRS, Takram, decoder, and BVH runtime metadata.
- `assets/runtime-build-manifest.json`: generated compiled-client chunk graph, dependency order, and lazy-feature coverage.
- `VRodos_Render_Runtime_Manager`: PHP reader for generated runtime metadata.

The generated bundles export the browser globals consumed by compiled clients, including `window.POSTPROCESSING`, `window.VRODOSSpatialUI`, `window.VRODOS_TAKRAM_ATMOSPHERE`, `window.VRODOS_TAKRAM_CLOUDS`, and `window.VRODOS_COLLISION_BVH`.

The important architectural rule is that these generated bundles must use A-Frame's `window.THREE`. Compiled scenes must not load a second Three instance beside A-Frame.

## 3. Compile-Time Selection

Runtime scripts are selected by scene metadata, not by hardcoded script tags in the template.

`VRodos_Compiler_Runtime_Script_Planner` starts with required scene components, always adds the core runtime, and then conditionally adds feature-specific chunks. For example, multiplayer is treated as an explicit runtime mode (`networked` vs `single-player`). When networking is enabled in the scene metadata, the planner injects `networked-components` into the compiled client. This ensures that single-player scenes don't pay the overhead of multiplayer components. Other conditionally loaded features include:

- FPS meter when enabled;
- `collision-bvh-vendor` when navigation mode resolves to `walkable`;
- `pmndrs-postfx` when post-FX is enabled and the engine is `pmndrs`;
- `spatial-ui` when scene metadata contains assessment surfaces or CEFR-gated Immerse assets; image/text POI panels can also preload or load the spatial runtime on demand through `VRODOSRuntimeOverlay.prewarmSpatialUiRuntime()` / `ensureSpatialUiRuntime()`; plain video-only scenes do not request this chunk solely for video controls;
- `hdri` for a [panoramic background](compiler-architecture.md#hdri-backgrounds). The shared `vrodos-runtime-hdri.bundle.js` exposes `VRODOS_HDRI` for the editor and compiled client. The scene settings component owns the sky sphere and its disposal. The reflection system owns the lighting map and PMREM resources.
- `takram-atmosphere` only when PMNDRS atmosphere is enabled;
- `takram-clouds` only when PMNDRS atmosphere and clouds are enabled;
- `legacy-postfx` when post-FX uses the legacy engine;
- final A-Frame runtime components at the end.

## 4. A-Frame Lifecycle And XR Ownership

A-Frame owns the scene, renderer, camera rig, WebXR presentation mode, entity/component lifecycle, and frame tick.

VRodos uses A-Frame as the orchestration layer:

- `vrodos-render-profile` updates FPS stats and adaptive shadow fitting during `tick()`;
- `vrodos-postfx-router` decides whether legacy post-FX or PMNDRS owns composer behavior;
- `vrodos-atmosphere` updates PMNDRS/Takram sun state and day-night animation;
- `vrodos-reflections` owns HDR and scene-probe environment behavior plus the one-time global Takram-sky PMREM capture. It does not periodically rebuild the Takram environment during day/night changes.

## 4.1 Immersive Dialog UI Ownership

Current ownership contract:

CEFR prompts, assessment dialogs, and image/text POI dialogs in immersive XR are not rendered with A-Frame `a-plane`, `a-text`, or A-Frame button entities. They use `window.VRODOSSpatialUI`, a PMNDRS UIKit/Horizon layer that creates a `THREE.Group` under `a-scene.object3D` and renders Horizon components through the same A-Frame-owned Three runtime. VR video playback is different by design: trigger clicks on the authored video object should toggle play/pause directly and should not open a play/pause dialog.

A-Frame still owns the scene, WebXR session, camera, controllers, movement, media objects, and render loop. The spatial UI layer owns the modal panel tree and pointer-event handling for that modal. Its A-Frame component exists only to forward `tick()` into the PMNDRS component tree.

Do not use `VRODOSRuntimeOverlay.openVrPanel()` or `.vrodos-overlay-hit-target` raycaster retargeting for immersive CEFR, assessment, or image/text POI dialogs. The old `VRODOSRuntimeOverlay.setOverlayRaycastMode()` retarget/restore API is intentionally removed; spatial UI suppresses underlying scene targets without changing controller raycaster selectors. If the spatial bundle is unavailable in immersive XR, the correct behavior is to log diagnostics and fail closed instead of opening the old A-Frame fallback. Desktop and inline mode still use the existing DOM dialogs. Video objects should keep their normal scene click path and direct play/pause behavior when no modal is open.

### Spatial UI Source Files

- Spatial UI source: `assets/js/runtime/spatial-ui/vrodos_spatial_ui.js`
- Generated spatial bundle: `assets/js/runtime/master/lib/vrodos-runtime-spatial-ui.bundle.js`
- Runtime chunk manifest: `assets/runtime-build-manifest.json`
- Runtime bundle builder: `scripts/build-runtime-master-bundles.mjs`
- Spatial UI font assets: `assets/vendor/fonts/noto-sans/`
- Spatial UI MSDF worker assets: `assets/vendor/zappar-msdf-generator/`
- Feature detection: `includes/class-vrodos-compiler-runtime-feature-flags.php`
- Script planning/cache busting: `includes/class-vrodos-compiler-runtime-manifest.php` and `includes/class-vrodos-compiler-runtime-script-planner.php`
- CEFR runtime: `assets/js/runtime/assessment/assessment-cefr-runtime.js`
- Assessment runtime: `assets/js/runtime/assessment/assessment-overlay-runtime.js` and `assets/js/runtime/assessment/assessment-vr-overlay-runtime.js`
- Assessment progress: `assets/js/runtime/assessment/assessment-session-runtime.js` and `assessment-progress-runtime.js`
- Image/text POI runtime: `assets/js/runtime/components/poi-image_component.js`
- Video component: `assets/js/runtime/components/video_component.js`
- Legacy overlay diagnostics and spatial loader helper: `assets/js/runtime/vrodos_runtime_overlay.js`

### Assessment Renderer Resolution

Desktop and VR assessment surfaces share renderer-key resolution through `window.VRodosImmerseAssessment.resolveAssessmentRendererKey()`. The desktop DOM runtime exports the resolver, and the VR runtime consumes it before falling back to its local alias table. Keep aliases for question/image quiz/pair/grid/text assessment families in this shared resolver so supported desktop assessment types do not regress into the VR unsupported state.

Vocabulary bingo uses the same [selection and scoring logic](../assets/js/runtime/assessment/assessment-utils.js) on desktop and in VR. Mark at least one word correct in Immerse. The board completes once the learner selects every correct word. Each tile counts once. Accuracy is the percentage of selections that were correct, so selecting three correct words and one distractor scores 75%. Results include `response.selections` with `expectedSelected` for each reported tile.

Finishing an assessment shows a dismissible result card with correct, incorrect, and ungraded item counts. Scene progress counts each playable assessment once for the selected CEFR level, persists for the browser session, and remains complete after a retake. Desktop/inline mode uses a small DOM viewport label; immersive VR uses a passive PMNDRS spatial label that hides while a modal is open. This local progress works without the optional Immerse results service.

The resolver maps raw `group` values first, then normalized `group` and `type` aliases. The VR runtime may call the resolver with `{ ignoreSupported: true }` because compiled immersive metadata can arrive from older generated clients while still containing playable normalized content. A VR unsupported panel should mean there is no renderer family or no playable normalized content, not merely that an alias differed from the exact desktop group key.

### Spatial UI API

`window.VRODOSSpatialUI` exposes `isAvailable()`, `openPanel()`, `closePanel(reason)`, `setAssessmentProgress(text)`, `refreshInteractionTargets()`, `dispose()`, `prewarm()`, `getActivePanel()`, `getDiagnostics()`, and `recordDiagnostic(level, message, details)`.

Panel render callbacks receive `frame()`, `text()`, `button()`, `image()`, `row()`, `column()`, `grid()`, `clear()`, and `close()`. Mutable controls can be updated through `updateText()` and `updateButton()` when the same panel remains open. Use Horizon buttons and variants for immersive VR UI. Selected states should use a positive or otherwise explicit variant. Disabled actions should use the Horizon disabled state, not hidden raycaster targets or custom A-Frame materials.

Multiline Highlight verses use `selectionCard()` / `updateSelectionCard()` rather than pill buttons. Each card retains its full verse text and line breaks, a numbered caption and checkbox. Selection updates the existing card, count and Submit state without recreating controller targets or disclosing the answer key.

`frame()` is the standard immersive dialog shell. It owns the black header, title layout, close button, scrollable content host, fixed footer, optional status text, and optional primary action. Assessment, CEFR, and image/text POI runtimes should reuse this shell instead of rebuilding their own header/footer structures. The frame return value includes stable references such as `content`, `contentOuter`, `footer`, `statusText`, and `primaryButton` so a renderer can update state without clearing the whole PMNDRS tree.

Dialog headers should reserve a fixed close-button column and keep the title inside the remaining flex space. Long assessment titles should use a two-line clamp with ellipsis, valid PMNDRS `wordBreak` values (`keep-all`, `break-all`, or `break-word`), and a line height large enough for Greek text. Do not use unsupported CSS-style values such as `wordBreak: "normal"` in PMNDRS text properties; they can throw inside the text wrapper.

Renderers that only change selection state, progress text, or button enabled/variant state should prefer in-place updates over full panel redraws. For example, Pair assessment source/target selection updates existing source buttons, target buttons, footer status, and the Complete button through `updateButton()` / `updateText()` so the content does not flash or lose pointer continuity on every controller click. Full redraw remains appropriate when the content structure changes, such as moving to the next question or replacing a dialog.

### Spatial UI Sizing, Placement, And Rays

`openPanel({ width, height })` uses meters for the physical panel size. The spatial UI root then calculates a design-pixel surface from that physical size: default `designWidthPx` is 1040 px, `designHeightPx` is derived from the aspect ratio, and `pixelSize = width / designWidthPx`. This is the sizing contract that keeps PMNDRS UIKit text, Horizon buttons, hit targets, and physical size aligned.

Do not fix small or clipped VR dialogs by scaling the `THREE.Group` globally. Keep the default XR panel scale at `1` and change the physical `width`/`height`, `designWidthPx`, or the panel's internal frame paddings/control sizes. Global scale changes break pointer intersections and make controller rays appear to pass through the dialog.

Camera-anchored prompts should use an explicit vertical policy. CEFR, immersive assessment, and image/text POI panels should use camera-relative `centerAtEyeLevel: true`, no `anchorElement`, and a short initial `anchorRefreshFrames` window so they open at readable/controller distance in front of the user, then stay fixed while the panel is open. CEFR can remain physically compact through panel width/height and a small vertical offset, not top-aligned below eye level. CEFR must wait for `vrodos-scene-loader-ready` / `vrodos-scene-loader.isReady` so blocking assets and sky/runtime reveal readiness finish first, but it should lock locomotion while waiting in immersive XR and open immediately once that readiness gate is satisfied.

Controller rays remain A-Frame-owned. `window.VRODOSControllerRayReadiness` is the shared startup gate used by navigation and spatial UI: per hand it waits for a physical tracked-pointer WebXR input source, A-Frame controller/model readiness, a non-empty raycaster, and several consecutive stable frames after XR/controller changes. Until that gate is ready, navigation hides stale controller line visuals and spatial UI keeps the panel visible but suppresses ray trimming, hit dots, and PMNDRS controller pointer clicks. Once ready, the runtime uses the active A-Frame controller raycaster as the PMNDRS pointer source, captures and restores controller line state only for stable controller-owned line visuals, trims line geometry to the dialog hit distance without changing its angle, clamps the active controller raycaster `far` distance to the same hit, shows a small hit dot anywhere the ray crosses the dialog surface, upgrades that dot to a larger actionable color over selectable controls, and restores the normal raycaster state on close. Diagnostics for the gate are exposed at `window.__vrodosLastControllerRayReadiness`. Do not create or rewrite controller `line` geometry manually, retarget A-Frame raycasters to `.vrodos-overlay-hit-target`, use detached PMNDRS/helper line geometry as controller truth, hide stable tracked/controller-present line meshes, strip controller component/visibility attributes during startup, or add invisible A-Frame hit planes for PMNDRS panels.

Navigation and spatial UI should not carry their own WebXR input-source or component-stack readiness fallbacks. If the shared readiness helper is unavailable, they should fail closed and report `missing-controller-ray-readiness-helper` instead of guessing controller readiness locally.

Controller discovery for runtime click/pointer bridges should target the generated controller entities (`#oculusLeft`, `#oculusRight`) and their authored `laser-controls` attribute. The shared readiness helper may inspect A-Frame's installed controller components for hand/model diagnostics, but runtime bridge selectors should not fan out across separate `meta-touch-controls` or `oculus-touch-controls` selectors beside `laser-controls`.

The Quest Browser controller startup regression fixed on 2026-06-22 was caused by showing/using controller ray state before A-Frame's controller pose and controller model were stable. The failed workarounds were manual `line` injection, helper target-ray visuals, raycaster retargeting, and switching pointer bridges during unstable frames. Future changes must preserve the shared readiness gate and the spatial UI stable-ray fallback: after a hand has produced a valid non-default A-Frame ray, a short readiness drop for that same hand must not detach the PMNDRS pointer while the raycaster ray is still valid. Otherwise the visible ray can look correct but pass through CEFR/assessment dialog controls, as happened with the left controller.

When a PMNDRS click closes or rerenders the active panel, the underlying pointer can clear `this.intersection` before `pointer.up()` finishes its internal bookkeeping. The spatial runtime treats that stale-intersection exception as a benign post-click cleanup path. Do not re-log it as a warning or use it as a reason to add A-Frame fallback hit geometry.

Short labels such as CEFR levels should use explicit `label`, `textColor`, `fontWeight`, and enough button height. If labels vanish in Quest Browser while buttons are still clickable, first check for clipped frame layout or missing explicit text color before changing the shared spatial UI scale.

### Migrated Surfaces

The immersive VR surfaces expected to use `window.VRODOSSpatialUI` are:

- CEFR start/level prompt
- assessment question and answer layouts
- image quiz layouts
- pair matching layouts
- fill-gap and highlight layouts
- grid wordsearch/bingo layouts
- image/text POI panels

Desktop and inline browser modes keep the existing DOM dialogs. The DOM assessment and image/text POI dialogs remain the source of truth outside immersive XR.

Published navigation overlays use borderless numbered teleport buttons, with only destination names shown below on hover or keyboard focus. In immersive XR, one small bottom-right HUD icon shows the right controller with a downward thumbstick-press arrow, without a text label, whenever the scene has teleport points. Only the right physical thumbstick toggles the stationary Destinations panel; opening it requires no controller-ray targeting. The icon remains after temporary help expires, never captures pointers or locks navigation, and hides during loading, travel, another modal, and XR exit. The Destinations panel uses a near-opaque charcoal backplate with opaque white labels, teal hover borders and red rejection feedback. Its two-column grid shows up to six large destination tiles together, with an odd final tile spanning the last row. At two metres, tiles are about 22 cm tall and Close is about 14 cm tall. Long names are bounded to two lines; paging appears only when there are more than six destinations. A plain MeshBasicMaterial preserves the authored panel background instead of the Horizon gradient. Hovering or focusing a destination previews a stationary, translucent 60-metre teal light pillar ending at its circle; the preview remains visible through buildings, follows Walk/Fly landing height, and cannot intercept scene rays. Floor-circle hover and immersive destination-button hover share this preview. Travel, hover exit, panel closure, and component teardown clear it. The bottom-left View mode toggle uses a monitor icon with an accessible name; its variant menu retains the device labels. Assessment progress uses a shared clipboard/check icon beside the completed/total count in desktop and spatial UI, with a descriptive desktop accessibility label. Recompile published scenes after deploying the rebuilt runtime bundles to refresh their cache-busting script URLs. Browser fixtures cover desktop/narrow layouts and simulated immersive rendering; physical-headset visual acceptance remains unverified.

Teleport destinations follow the scene navigation mode. Walking modes project onto the nearest walkable mesh or authored plane below the marker, with up to 35 cm of tolerance for a slightly embedded marker; Fly retains its authored height for air destinations. Editor and runtime floor circles and their translucent ground shadows share this projection, while the saved object transform remains available when switching to Fly. Collision-enabled Walkable mode still requires an acceptable slope, supported player footprint, and clear landing space. Arrival revalidation retains the 35 cm tolerance and cancels travel if the chosen floor moves or disappears instead of searching for a different floor far below. Collision-disabled scenes without an authored ground surface retain their authored destination position. Published clients must be recompiled after deploying this navigation change; physical-headset acceptance remains outstanding.

VR video objects are intentionally not in the modal surface list. Controller trigger clicks should directly toggle playback on the video asset. If a video click opens a spatial UI dialog, that is a regression in the video component click path.

### Text And Font Coverage

PMNDRS' packaged MSDF fonts only cover a small Latin/German character set. Assessment and CEFR content can contain Greek text, so the spatial UI runtime explicitly uses Noto Sans assets under `assets/vendor/fonts/noto-sans/` and generates a same-origin MSDF atlas through the vendored Zappar worker/WASM files under `assets/vendor/zappar-msdf-generator/`.

The runtime loads the vendored WASM bytes and passes the worker an `application/wasm` data URL. This avoids noisy `wasm streaming compile failed: Incorrect response MIME type` warnings on local hosts that serve `.wasm` without a MIME type, while still allowing the direct same-origin WASM URL as a fallback when the data URL preparation fails.

The spatial UI source normalizes non-breaking spaces to regular spaces before layout. Do not strip or transliterate Greek content to work around font warnings. Repeated console warnings like `Missing glyph info for character ...` while opening assessment panels usually mean one of these is stale or missing:

- `assets/js/runtime/master/lib/vrodos-runtime-spatial-ui.bundle.js`
- `assets/vendor/fonts/noto-sans/NotoSans-Regular.ttf`
- `assets/vendor/fonts/noto-sans/NotoSans-Bold.ttf`
- `assets/vendor/zappar-msdf-generator/worker.js`
- `assets/vendor/zappar-msdf-generator/msdfgen_wasm.wasm`
- regenerated compiled HTML with a fresh spatial bundle `?ver=` query

If font atlas generation fails, the runtime falls back to PMNDRS Inter so the panel lifecycle still works, but Greek glyphs will not render correctly. Fix the asset/bundle deployment instead of restoring A-Frame text primitives.

### Input Model

PMNDRS pointer events are the modal interaction path. The spatial runtime forwards mouse events from the scene canvas through `forwardHtmlEvents`, attaches native WebXR controller ray pointers through `renderer.xr.getController(index)` when available, and falls back to A-Frame controller elements for trigger/grip/mouse events when needed.

While a modal is open, canvas click/context events are blocked and scene `.raycastable` classes are temporarily suppressed so underlying objects do not receive modal clicks. Legacy video play hint entities are temporarily suppressed while the PMNDRS modal is active. A-Frame controller raycasters should not be retargeted to overlay classes.

When no modal is open, scene object clicks remain owned by A-Frame components. Video trigger clicks should go straight to the video component and toggle playback. Assessment and image/text POI trigger clicks should open a camera-relative spatial panel centered near eye height in immersive XR, or the DOM dialog in desktop/inline mode.

When no modal is open in immersive XR, the runtime shows a small ray endpoint dot on normal scene `.raycastable` targets such as video objects, image/text POIs, assessment launchers, and other clickable scene objects. This is scene feedback only: it follows the existing A-Frame raycaster intersection and does not retarget raycasters, clamp scene ray length, or replace the existing click path. While a PMNDRS modal is open, this scene marker hides and the modal-owned dialog marker takes over.

Controller rays should remain visible before, during, and after modal panels. If rays disappear after close or finish, inspect scene interaction locking, raycaster `far` restoration, and scene raycast-target restoration first.

### Quest WebXR Exit Handoff

Quest Browser can leave immersive WebXR through the Oculus/system UI without matching the clean timing of desktop `Esc`. The compiled runtime handles this through the `scene-settings` XR exit restore coordinator. It listens to A-Frame `exit-vr`, WebXR session `end`, `visibilitychange`, `pageshow`, and window `focus`, then polls briefly until `renderer.xr.isPresenting`, `xr.getSession()`, and A-Frame `vr-mode`/`ar-mode` are all inactive before doing final restoration.

The coordinator must keep the final immersive navigation position, then restore inline desktop state: `#cameraA` active camera, `fov: 60`, near/far/zoom, aspect/projection matrix, renderer/canvas sizing, modal locks, suppressed scene controls, raycaster target mode, and the captured pre-VR control enabled states. Do not move `#player`, change WebXR reference spaces, or apply the immersive navigation handoff while the XR session is still half-active. `custom-movement.finalizeImmersiveExitNavigationHandoff()` is the handoff point for applying the pending VR navigation position once inline mode is real.

Diagnostics for this path are stored in `window.__vrodosLastXrExitRestoreDiagnostics`. A healthy Quest exit should report `status: "restored"`, no active XR session/presentation flags, `presentationMode: "inline"`, camera aspect matching the canvas, interaction unlocked, raycasters refreshed, and navigation handoff `status: "applied"` or `status: "no-pending-position"` when no VR locomotion occurred.

### Orientation, Rendering, And Loading Rules

Panels are anchored in front of `cameraA` by world transform, not by an A-Frame plane orientation. The group uses world-up orientation and faces the camera from the front. Do not fix mirrored or back-facing panels by flipping A-Frame primitives; the PMNDRS root group transform is the source of truth.

Scenes that contain assessment, CEFR, or image/text POI surfaces should preload and prewarm the spatial UI runtime before the first controller click. `VRODOSRuntimeOverlay.prewarmSpatialUiRuntime()` loads the spatial bundle when needed and starts the Noto/MSDF font atlas work so the first dialog does not block on runtime/font startup.

CEFR is a blocking first-run immersive prompt, but it only uses Latin labels. It should opt into the spatial UI immediate font path and start `VRODOSSpatialUI.prewarm()` in the background before calling `openPanel()`, not wait for Noto/MSDF font generation. Waiting on the heavy Greek-capable atlas can delay the CEFR popup for several seconds in Quest Browser.

The Horizon panel uses explicit background, border, depth, render order, and sorting settings so it appears as a stable VR modal rather than as scene geometry. UI elements are flex/grid based. Avoid absolute A-Frame coordinate layouts for assessment content. Long assessment text remains in the middle scrolling region, with selection state retained while reading and Submit always available in the fixed footer.

Spatial dialog frames use the shared scrollable content host by default (`scrollContent: false` explicitly opts out). Header and footer controls stay fixed; only the middle content region scrolls. The right-hand scrollbar appears only for measured vertical overflow, returning its space when content fits. Its thumb stays centered across the groove and supports mouse and controller-ray click/drag with pointer capture, bounded positioning and zero drag inertia. Do not restore assessment Scroll up / Scroll down button rows. Scrolling does not rebuild content or change answers. Scroll signal subscriptions and any active capture are released when the content is disposed.

Generated script tags include a version query derived from the runtime bundle file's mtime and size. Recompile generated clients after runtime changes so production pages receive updated script URLs. Clearing Quest Browser cache helps, but old generated HTML without the new query string can still point to a stale URL.

The spatial bundle is built against A-Frame's shared Three runtime. Do not load a second Three.js copy for UI.

### Debugging Checklist

Useful console checks in a compiled client:

```js
window.VRODOSRuntimeOverlay && window.VRODOSRuntimeOverlay.getDiagnostics()
window.VRODOSRuntimeOverlay && window.VRODOSRuntimeOverlay.getSceneDiagnostics()
window.VRODOSRuntimeOverlay && window.VRODOSRuntimeOverlay.ensureSpatialUiRuntime().then(console.log)
window.VRODOSSpatialUI && window.VRODOSSpatialUI.getDiagnostics()
window.__vrodosSpatialUIDiagnostics
window.__vrodosLastXrExitRestoreDiagnostics
window.__VRODOS_WEBXR_LAYERS_DISABLED
```

Production acceptance checklist:

1. Upload source/runtime files, package changes, generated bundle files, and compiler/planner changes.
2. Recompile the scene after upload.
3. For assessment/CEFR scenes, confirm the generated HTML includes `vrodos-runtime-spatial-ui.bundle.js`; for image/text POI-only scenes, confirm `VRODOSRuntimeOverlay.ensureSpatialUiRuntime()` can load the same bundle on demand.
4. Confirm the generated script URL has a cache-busting `?ver=...` query after recompilation.
5. Confirm Noto Sans font files and Zappar MSDF worker/WASM files return HTTP 200 from the same plugin origin.
6. Clear Quest Browser cache before testing.
7. Enter immersive VR and confirm the CEFR prompt appears after WebXR presentation starts.
8. Open an assessment with Greek text and confirm there are no repeated `Missing glyph info` warnings.
9. Confirm video trigger clicks directly toggle play/pause in immersive XR and do not open a play/pause dialog.
10. Confirm assessment and image/text POI objects open spatial panels in front of the user, centered near eye height, in immersive XR and remain DOM-based in desktop/inline mode.
11. Confirm video, assessment, and image/text POI objects still receive native controller clicks when no modal is open.
12. Confirm normal scene `.raycastable` targets show the ray endpoint dot in immersive XR when no modal is open.
13. Confirm controller rays stop at the PMNDRS dialog surface while a modal is active, show a small surface dot or larger actionable dot as appropriate, and return to normal length after modal close/finish.
14. Test CEFR and at least one assessment dialog with both left and right controllers. Each hand's visible A-Frame ray must produce the modal surface dot and hit actionable controls; one hand passing through the dialog while the other works is a regression.
15. Enter immersive VR while holding controllers normally, and again with controllers down/asleep before picking them up. Incorrect steep startup rays should not be shown; rays should appear only after the readiness gate and should not change angle unexpectedly.
16. Open a Pair assessment and confirm selecting a source/target updates button state in place without flashing the whole dialog.
17. Confirm long assessment titles wrap to at most two header lines, ellipsize beyond that, and never overlap the close button.
18. Exit immersive VR through the Quest Browser/Oculus system UI, not only desktop `Esc`, and confirm desktop returns without fisheye projection, clicks work for video/assessment/CEFR/POI objects, and `window.__vrodosLastXrExitRestoreDiagnostics` reports inline mode with interaction unlocked.

Quest Browser manual acceptance is required before considering a spatial UI change stable. Desktop WebXR emulators are useful for smoke checks but do not prove controller behavior or native WebXR timing.

## 5. Three.js As The Shared Substrate

Three r185 is the shared low-level substrate under A-Frame and the optional VRodos runtime systems. The pinned A-Frame 1.8.0 master artifact provides that substrate through the `super-three` package alias; VRodos treats this as A-Frame's runtime implementation detail and binds every optional runtime system to the single live `window.THREE` object.

Three provides:
- the WebGL renderer used by A-Frame;
- GLTF loading and decoder integration through A-Frame's root `gltf-model` config;
- PMREM processing for HDR environment maps, scene probes, and Takram sky captures;
- material hooks for reflection and direct specular/glint control;
- raycasting used by navigation and collision;
- GPU resource objects that must be disposed through lifecycle cleanup.

PMNDRS, Takram, spatial UI, and BVH work because they attach to this same Three universe. They do not operate on a separate renderer or a separate copy of Three classes. Build-time helper bundles may be generated from the locked root `three` package, but their compiled-scene imports must resolve to A-Frame's already-loaded `window.THREE`.

## 6. PMNDRS Composer And Post-FX Routing

PMNDRS is the modern post-processing path. It is selected per scene through `scene-settings.postFXEngine = pmndrs`.

When active, `window.POSTPROCESSING` provides the PMNDRS composer and effect classes. VRodos builds a scene-specific `EffectComposer` lazily on the first valid render frame. The current PMNDRS order is:

1. `RenderPass`
2. optional shared full-resolution `NormalPass` and desktop GTAO (matching geometry depth, denoise, depth-aware MSAA-safe composite)
3. optional standalone Takram sun `LensFlareEffect`
4. optional atmosphere `EffectPass` for clouds and aerial perspective
5. primary `EffectPass` for bloom, tone mapping, color, LUT, vignette, and noise
6. optional standalone chromatic aberration, then independently selected SMAA
7. screen

MSAA remains enabled with desktop GTAO. Baked AO strength remains authored; immersive standalone rendering continues to use native MSAA with screen-space AO disabled.

## 7. Takram Atmosphere And Lighting Integration

Takram is optional and only loads when PMNDRS atmosphere is enabled. It provides physical sky, sun, moon, celestial, and geospatial atmosphere capabilities through `window.VRODOS_TAKRAM_ATMOSPHERE`.

In compiled Horizon scenes, Takram owns the sky and the default native sun disk. VRodos then bridges that atmosphere into scene lighting:

- Takram `SunDirectionalLight` owns sun key light when available;
- VRodos moon directional light owns night shape when visible;
- `SkyLightProbe`, hemisphere fill, ambient floor, and ground bounce keep GLB surfaces readable;
- day-night changes smooth indirect lighting separately from direct sun/moon movement;
- Takram sky can be captured into PMREM for scene environment reflections.
- direct sun and moon scene lights are horizon-gated, so a celestial body below the local horizon does not continue to illuminate peaks or cast shadows;
- large terrain shadows are kept stable through camera-focused directional shadow fitting, terrain depth offset, and a terrain-specific soft self-shadow shader patch.

### Takram Volumetric Clouds

Takram clouds are optional. They load through the `takram-clouds` chunk when a desktop-like profile uses PMNDRS/Takram atmosphere and authored clouds. The authored cloud-quality setting selects the Low, Medium, High, or Ultra runtime profile; it does not decide whether the chunk is present.

Runtime contract:

- `window.VRODOS_TAKRAM_CLOUDS` exposes `CloudsEffect`, `CloudLayer`, `CloudLayers`, and local binary texture helpers.
- Cloud assets are served from `assets/vendor/takram-clouds/`.
- `CloudsEffect` is created before `AerialPerspectiveEffect`.
- `CloudsEffect.skipRendering` stays `true` when AerialPerspectiveEffect is present, matching Takram's documented route: CloudsEffect renders its internal cloud buffers, skips direct color-buffer composition, and routes its atmosphere overlay into `AerialPerspectiveEffect`. Horizon keeps direct `SkyMaterial.shadowLength` routing disabled by default because those screen-space shadow buffers can reveal large geometric footprints on the sky during day/night motion; high/ultra desktop light shafts route through masked AerialPerspective instead.
- Horizon normally constrains `AerialPerspectiveEffect` to cloud overlay and atmosphere transmittance. When high/ultra desktop cloud light shafts are eligible, VRodos enables Aerial `sky`, `sunLight`, and `skyLight` only with a shared `NormalPass` plus Takram `LightingMaskPass` on reserved layer `30`, so authored PBR/media meshes remain lit by Takram/VRodos light sources while sky pixels receive the demo-style post-process shafting.
- Each frame syncs camera, active Takram atmosphere textures, sun direction, world-to-ECEF matrix, correct-altitude mode, authored coverage, effective coverage diagnostics, quality profile, normalized style layer profile/signature, wind velocity, Horizon cloud haze ownership, local cloud textures, weather-UV projection state, masked Aerial lighting state, normal-buffer ownership/readiness, real shadow-length buffer and shader-define readiness, lighting-mask readiness, and profile validation diagnostics.
- `pmndrsCloudsCoverage` remains authored cloudiness `0..1`. Horizon maps authored values through one shared `scale + bias + max` response before assigning Takram `CloudsEffect.coverage`; diagnostics expose authored coverage, effective coverage, shared coverage-mapper status, coverage-mapper signature, requested layer signature, applied layer signature, and profile fallback status.
- The default style applies Takram's documented cloud-layer set. Non-default styles intentionally change only audited safe `CloudLayer` fields: `altitude`, `height`, `densityScale`, `shapeAmount`, `shapeDetailAmount`, and optionally `shadow`. Style presets must not alter `densityProfile`, `coverageFilterWidth`, `weatherExponent`, weather repeat/offset, shape repeat, turbulence, scattering, or raymarch internals until demo-like parity is stable.
- Non-geospatial desktop Horizon clouds enable a VRodos shader define, `VRODOS_LOCAL_HORIZON_WEATHER_UV`, on both Takram cloud and shadow materials. The generated `vrodos-takram-clouds.bundle.js` patches Takram's `getGlobeUv()` so local weather samples use a tangent-plane projection instead of the documented cube-sphere local-weather UV path that can expose seams in local scenes. Geospatial/global scenes keep Takram's native `cube-sphere` mode. Diagnostics report `cloudWeatherUvMode`, `cloudWeatherUvPatchApplied`, and `cloudWorldToEcefFrame`.
- Takram cloud temporal upscaling stays enabled by default for desktop performance. Use `?vrodos_debug_disable_pmndrs_cloud_temporal_upscale=1` only for visual comparison because full-resolution cloud raymarching is expensive.
- `pmndrsAerialPerspectiveEnabled` remains the authored Aerial Haze toggle, but active clouds require the AerialPerspective composition pass for cloud overlay/shadow routing. The compile dialog shows that as a checked/locked effective state while preserving the authored toggle value for when clouds are later disabled.
- Active daytime desktop clouds also drive a CPU-only sun-occlusion bridge on Takram light-source scene lighting and the visible desktop sun disk. It combines authored cloud coverage with a Horizon sun-disk cloud-opacity sample, then dims `SunDirectionalLight`, `SkyLightProbe`, hemisphere fill, ambient bounce, reflection intensity, Takram lens flare, and direct shadow opacity/softness while keeping direct sun shadows active under heavy sun-disk occlusion. High/ultra profiles apply Takram Basic-demo-aligned phase settings (`accuratePhaseFunction`, `accurateSunSkyLight`, `multiScatteringOctaves=8`, `shadow.maxFar=100000`) so the native disk is veiled by cloud composition (`cloudSkySunDiskMode=takram-phase`). Lower/debug fallback can still use the public `SkyMaterial.sun` flag plus a VRodos sprite when the projected disk is covered. Moon/night readability remains unchanged because the bridge is gated by direct sun visibility.
- High and Ultra desktop cloud profiles generate Takram `CloudsEffect.lightShafts` only when `pmndrsCloudsLightShaftsEnabled` is authored on, clouds are active, the sun is above the horizon, and the renderer is non-XR desktop. Generation is independent of coverage and downstream Aerial readiness; the resulting buffer routes only after masked AerialPerspective is ready. The cloud-owned shared `NormalPass` must be retained through GTAO setup and reused when AO is active. Low and Medium keep light shafts disabled for lower GPU cost. Diagnostics distinguish `lightShaftsRequested` from effective `lightShafts` and report `author-disabled`, `profile-disabled`, `not-desktop`, `sun-below-horizon`, or resource-readiness reasons as applicable. `?vrodos_debug_disable_pmndrs_cloud_light_shafts=1` remains available for troubleshooting.
- Supported quality values are Takram's four performance profiles: `low`, `medium`, `high`, and `ultra`.
- The cloud authoring surface stays intentionally narrow: enable, quality, coverage, style, wind animation, wind speed, wind direction, and Light Shafts. Tone mapping, location, and local date/time remain the UI controls for atmosphere/celestial context; deeper Takram cloud fields are runtime profile choices surfaced through diagnostics.
- Real immersive WebXR skips clouds because the PMNDRS composer is bypassed while `renderer.xr.isPresenting`.

The cloud path must fail closed. Missing WebGL2/Data3DTexture support, mobile, missing local assets, missing or crashed cloud bundle, disabled PMNDRS composer, and immersive XR all produce cloud diagnostics instead of breaking first render. The v1 lighting bridge is global overcast dimming plus Takram light shafts, not local projected moving cloud shadows on terrain.

## 8. Lighting, Shadows, And Emissive Materials

Lighting in the compiled client is split into separate responsibilities:

- Takram sky and the default native sun disk are visual atmosphere.
- Takram/VRodos directional sun and moon lights provide direct scene lighting and shadows only while above the local horizon threshold.
- `SkyLightProbe`, hemisphere fill, ambient floor, and ground bounce provide indirect readability and move more slowly than direct celestial lights.
- Shadow maps are fitted near the camera for large terrain instead of to the whole scene bounds.
- Terrain that must self-cast uses `terrain-matte` material handling plus custom depth offset and a near-depth soft-shadow lift. This keeps real mountain shadows while avoiding shallow terrain triangle/band artifacts.
- Authored emissive values and media readability emissive boosts are material output only. They do not light neighboring objects, do not cast shadows, and should not be used to replace the sun/moon/indirect-light pipeline.

## 9. BVH Collision And Navigation

Compiled walkable mode uses a native static player/world collision layer inside `custom-movement`. It is not a general rigid-body physics engine.

At runtime, `three-mesh-bvh` patches Three mesh raycasts when available. BVH construction accelerates static collision queries; if BVH creation fails for a mesh, collision falls back to standard Three raycasts.

Movement remains CPU-side geometry work:
- downward sampling finds walkable ground;
- slope, max-step, and short ground-snap rules keep walking and ordinary stairs stable;
- multi-height capsule sweep raycasts block horizontal movement;
- axis sliding is attempted when movement hits a blocker;
- Space and controller A/X start a fixed grounded-only kinematic jump;
- larger supported drops use continuous gravity and swept walkable-surface landing tests;
- airborne head and horizontal capsule sweeps preserve blocker collision, while jump/drop entry requires physical support under the capsule footprint, tolerates small rough-mesh holes, and fails closed to the last grounded position if that support disappears.

Desktop and immersive XR share the same navmesh/collider targets, grounded/airborne state, and collision resolver. Desktop moves the camera rig; immersive XR keeps WebXR/A-Frame as the HMD/controller owner, stores a virtual authored navigation position including jump height, and transforms `#vrodos-authored-world`. Collision query rays and hit points convert between authored and rendered spaces in immersive XR, so yaw-only authored-world rotation must not clear authored-space ground caches. XR entry/exit cancels airborne motion at the last grounded position before changing transform ownership.

## 10. XR Compatibility Strategy

Desktop and desktop fullscreen can use the eligible post-FX path. Immersive WebXR is different because stereo rendering and screen-space composer passes are not always safe.

VRodos detects real immersive XR through `renderer.xr.isPresenting`. In immersive XR, unsafe screen-space composer passes can fall back to direct stereo rendering. Scene-owned visuals remain active (Takram sky, scene-owned lights, fog, A-Frame movement). The strategy is to skip unsafe screen-space ownership while preserving scene-owned visual systems.

Compiled clients disable the native WebXR Layers path by default by hiding `XRWebGLBinding` unless `window.VRODOS_ENABLE_NATIVE_WEBXR_LAYERS === true` or `window.VRODOS_ENABLE_WEBXR_LAYERS === true` is set before the prototype shim runs. This keeps A-Frame on the `XRWebGLLayer` path and avoids desktop Immersive Web Emulator failures where polyfilled layer bindings throw `Failed to construct 'XRWebGLBinding': parameter 1 is not of type 'XRSession'`. Real Quest Browser validation is still required for immersive UI and controller behavior.

Super-three's WebXR layer, multiview, and postprocessing helpers are opt-in validation targets, not production defaults. Do not enable native layers, multiview stereo, or PMNDRS composer rendering inside immersive XR without a Quest Browser pass that covers controller rays, spatial UI panels, video trigger clicks, navigation, shadows, and enter/exit session cleanup.

The A-Frame Environment component is still a legacy preset-background provider for non-Takram compiled scenes. It is not the owner of WebXR session creation, WebXR layers, or controller input. Moving more backgrounds to PMNDRS/Takram is desirable, but it is a separate rendering-pipeline migration from the `XRWebGLBinding` VR-entry fix.

## 11. Roadmap Ownership

This document defines current framework boundaries, not feature priority:

- Desktop rendering acceptance and research, including God Rays, geospatial expansion, mixed lighting, and WebGPU, live in `compiled-desktop-roadmap.md`.
- Standalone headset policy, Quest validation, deferred immersive features, and PC VR hardware validation live in `compiled-headset-roadmap.md`.
- Rendering implementation details and diagnostic fields live in `../RENDERING_PIPELINE.md`.
