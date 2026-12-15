# Spatial UI and assessment runtime

A-Frame owns the scene, WebXR session, camera, controllers and frame loop. Immersive CEFR, assessment and image/text POI dialogs use `window.VRODOSSpatialUI`. It renders a `THREE.Group` under `a-scene.object3D` with `@pmndrs/uikit`, `@pmndrs/uikit-horizon` and `@pmndrs/pointer-events`. Keep this layer on A-Frame’s Three instance.

The panel owns its modal tree and pointer events. Its A-Frame component forwards `tick()`. Use DOM dialogs inline and direct trigger playback for immersive video.

Clamp the active ray to the modal and suppress underlying targets without changing controller selectors. Restore both on close. If the bundle or ray readiness is missing, log diagnostics and fail closed. Keep `vrodos-scene-ray-feedback` visual only. Avoid extra A-Frame hit geometry, overlay retargeting or separate display rays.

## Spatial UI Source Files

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

## Assessment Renderer Resolution

Desktop and VR assessment surfaces share renderer-key resolution through `window.VRodosImmerseAssessment.resolveAssessmentRendererKey()`. The desktop DOM runtime exports the resolver, and the VR runtime consumes it before falling back to its local alias table. Keep aliases for question/image quiz/pair/grid/text assessment families in this shared resolver so supported desktop assessment types do not regress into the VR unsupported state.

- Vocabulary bingo preserves `content.words[].isCorrect` from Immerse and uses one board requiring every correct word. Desktop and VR share bingo state, selection, completion, and result helpers. Each tile counts once; selected distractors lower accuracy (`correct selections / all selections * 100`), and untouched distractors earn no points. Results use `response.selections` with `expectedSelected` plus a numeric percentage `score`; connector reports must preserve those semantics. Bingo without any configured correct words cannot complete.
- Highlight uses blank-line-separated verses; single line breaks remain inside a verse. Author highlight annotations mark correct verses, while desktop and VR present every verse neutrally for toggled multi-selection and one Submit action. Shared helpers grade `max(0, correct selections - wrong selections) / total correct verses * 100`; missing correct verses reduce the score, untouched distractors earn no points, and results retain `expectedSelected` and a numeric percentage `score`. Preserve authored passage whitespace and UTF-16 annotation offsets through import/storage. Fill in the Gaps shows the full masked passage, with scrolling for long text, in desktop and spatial UI.
- Spatial dialog frames use a shared scrolling content host by default, with a right-hand scrollbar only when measured content overflows. Keep the thumb centered in its groove, support captured controller-ray and mouse dragging, clamp scrolling and stop inertia, and release subscriptions/capture on disposal. Header/footer actions remain fixed; do not restore Scroll up / Scroll down button rows. Highlight verses use multiline reading cards with neutral initial checkboxes and in-place selection feedback; selecting or scrolling must not rebuild targets or change grading. Fill in the Gaps uses one complete word bank and selectable blanks inside the full passage: choose a word, then tap a blank; tap an answer without a selected word to clear it. Do not add gap navigation, a numbered gap toolbar, a separate Clear button, word-bank paging, or a second scroller. Recompile publications after changes.

Finishing an assessment shows a dismissible result card with correct, incorrect, and ungraded item counts. Scene progress counts each playable assessment once for the selected CEFR level, persists for the browser session, and remains complete after a retake. Desktop/inline mode uses a small DOM viewport label; immersive VR uses a passive PMNDRS spatial label that hides while a modal is open. This local progress works without the optional Immerse results service.

The resolver maps raw `group` values first, then normalized `group` and `type` aliases. The VR runtime may call the resolver with `{ ignoreSupported: true }` because compiled immersive metadata can arrive from older generated clients while still containing playable normalized content. A VR unsupported panel should mean there is no renderer family or no playable normalized content, not merely that an alias differed from the exact desktop group key.

## Spatial UI API

`window.VRODOSSpatialUI` exposes `isAvailable()`, `openPanel()`, `closePanel(reason)`, `setAssessmentProgress(text)`, `refreshInteractionTargets()`, `dispose()`, `prewarm()`, `getActivePanel()`, `getDiagnostics()`, and `recordDiagnostic(level, message, details)`.

Panel render callbacks receive `frame()`, `text()`, `button()`, `image()`, `row()`, `column()`, `grid()`, `clear()`, and `close()`. Mutable controls can be updated through `updateText()` and `updateButton()` when the same panel remains open. Use Horizon buttons and variants for immersive VR UI. Selected states should use a positive or otherwise explicit variant. Disabled actions should use the Horizon disabled state, not hidden raycaster targets or custom A-Frame materials.

Multiline Highlight verses use `selectionCard()` / `updateSelectionCard()` rather than pill buttons. Each card retains its full verse text and line breaks, a numbered caption and checkbox. Selection updates the existing card, count and Submit state without recreating controller targets or disclosing the answer key.

`frame()` is the standard immersive dialog shell. It owns the black header, title layout, close button, scrollable content host, fixed footer, optional status text, and optional primary action. Assessment, CEFR, and image/text POI runtimes should reuse this shell instead of rebuilding their own header/footer structures. The frame return value includes stable references such as `content`, `contentOuter`, `footer`, `statusText`, and `primaryButton` so a renderer can update state without clearing the whole PMNDRS tree.

Dialog headers should reserve a fixed close-button column and keep the title inside the remaining flex space. Long assessment titles should use a two-line clamp with ellipsis, valid PMNDRS `wordBreak` values (`keep-all`, `break-all`, or `break-word`), and a line height large enough for Greek text. Do not use unsupported CSS-style values such as `wordBreak: "normal"` in PMNDRS text properties; they can throw inside the text wrapper.

Renderers that only change selection state, progress text, or button enabled/variant state should prefer in-place updates over full panel redraws. For example, Pair assessment source/target selection updates existing source buttons, target buttons, footer status, and the Complete button through `updateButton()` / `updateText()` so the content does not flash or lose pointer continuity on every controller click. Full redraw remains appropriate when the content structure changes, such as moving to the next question or replacing a dialog.

## Spatial UI Sizing, Placement, And Rays

`openPanel({ width, height })` uses meters for the physical panel size. The spatial UI root then calculates a design-pixel surface from that physical size: default `designWidthPx` is 1040 px, `designHeightPx` is derived from the aspect ratio, and `pixelSize = width / designWidthPx`. This is the sizing contract that keeps PMNDRS UIKit text, Horizon buttons, hit targets, and physical size aligned.

Do not fix small or clipped VR dialogs by scaling the `THREE.Group` globally. Keep the default XR panel scale at `1` and change the physical `width`/`height`, `designWidthPx`, or the panel's internal frame paddings/control sizes. Global scale changes break pointer intersections and make controller rays appear to pass through the dialog.

Camera-anchored prompts should use an explicit vertical policy. CEFR, immersive assessment, and image/text POI panels should use camera-relative `centerAtEyeLevel: true`, no `anchorElement`, and a short initial `anchorRefreshFrames` window so they open at readable/controller distance in front of the user, then stay fixed while the panel is open. CEFR can remain physically compact through panel width/height and a small vertical offset, not top-aligned below eye level. CEFR must wait for `vrodos-scene-loader-ready` / `vrodos-scene-loader.isReady` so blocking assets and sky/runtime reveal readiness finish first, but it should lock locomotion while waiting in immersive XR and open immediately once that readiness gate is satisfied.

Controller rays remain A-Frame-owned. `window.VRODOSControllerRayReadiness` is the shared startup gate used by navigation and spatial UI: per hand it waits for a physical tracked-pointer WebXR input source, A-Frame controller/model readiness, a non-empty raycaster, and several consecutive stable frames after XR/controller changes. Until that gate is ready, navigation hides stale controller line visuals and spatial UI keeps the panel visible but suppresses ray trimming, hit dots, and PMNDRS controller pointer clicks. Once ready, the runtime uses the active A-Frame controller raycaster as the PMNDRS pointer source, captures and restores controller line state only for stable controller-owned line visuals, trims line geometry to the dialog hit distance without changing its angle, clamps the active controller raycaster `far` distance to the same hit, shows a small hit dot anywhere the ray crosses the dialog surface, upgrades that dot to a larger actionable color over selectable controls, and restores the normal raycaster state on close. Diagnostics for the gate are exposed at `window.__vrodosLastControllerRayReadiness`. Do not create or rewrite controller `line` geometry manually, retarget A-Frame raycasters to `.vrodos-overlay-hit-target`, use detached PMNDRS/helper line geometry as controller truth, hide stable tracked/controller-present line meshes, strip controller component/visibility attributes during startup, or add invisible A-Frame hit planes for PMNDRS panels.

Navigation and spatial UI should not carry their own WebXR input-source or component-stack readiness fallbacks. If the shared readiness helper is unavailable, they should fail closed and report `missing-controller-ray-readiness-helper` instead of guessing controller readiness locally.

Controller discovery for runtime click/pointer bridges should target the generated controller entities (`#oculusLeft`, `#oculusRight`) and their authored `laser-controls` attribute. The shared readiness helper may inspect A-Frame's installed controller components for hand/model diagnostics, but runtime bridge selectors should not fan out across separate `meta-touch-controls` or `oculus-touch-controls` selectors beside `laser-controls`.

The Quest Browser controller startup regression fixed on 2026-06-22 was caused by showing/using controller ray state before A-Frame's controller pose and controller model were stable. The failed workarounds were manual `line` injection, helper target-ray visuals, raycaster retargeting, and switching pointer bridges during unstable frames. Future changes must preserve the shared readiness gate and the spatial UI stable-ray fallback: after a hand has produced a valid non-default A-Frame ray, a short readiness drop for that same hand must not detach the PMNDRS pointer while the raycaster ray is still valid. Otherwise the visible ray can look correct but pass through CEFR/assessment dialog controls, as happened with the left controller.

When a PMNDRS click closes or rerenders the active panel, the underlying pointer can clear `this.intersection` before `pointer.up()` finishes its internal bookkeeping. The spatial runtime treats that stale-intersection exception as a benign post-click cleanup path. Do not re-log it as a warning or use it as a reason to add A-Frame fallback hit geometry.

Short labels such as CEFR levels should use explicit `label`, `textColor`, `fontWeight`, and enough button height. If labels vanish in Quest Browser while buttons are still clickable, first check for clipped frame layout or missing explicit text color before changing the shared spatial UI scale.

## Interaction surfaces

The `vrodos-controls-hint` view selector starts collapsed and survives temporary hint expiry. Preserve the query and hash when switching variants. Mount it inside the fullscreen host and hide it in immersive XR. The separate Destinations HUD remains non-interactive. Use the shared button renderer for the number and label, a stationary 1.1 m panel at scale 1, 160 design-pixel destination tiles and a 104 design-pixel Close button.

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

## Text and font coverage

Include Greek, accented Latin and the Catalan middle dot in the spatial atlas. The two-sided 3D text asset has its own font files.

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

## Input Model

PMNDRS pointer events are the modal interaction path. The spatial runtime forwards mouse events from the scene canvas through `forwardHtmlEvents`, attaches native WebXR controller ray pointers through `renderer.xr.getController(index)` when available, and falls back to A-Frame controller elements for trigger/grip/mouse events when needed.

While a modal is open, canvas click/context events are blocked and scene `.raycastable` classes are temporarily suppressed so underlying objects do not receive modal clicks. Legacy video play hint entities are temporarily suppressed while the PMNDRS modal is active. A-Frame controller raycasters should not be retargeted to overlay classes.

When no modal is open, scene object clicks remain owned by A-Frame components. Video trigger clicks should go straight to the video component and toggle playback. Assessment and image/text POI trigger clicks should open a camera-relative spatial panel centered near eye height in immersive XR, or the DOM dialog in desktop/inline mode.

When no modal is open in immersive XR, the runtime shows a small ray endpoint dot on normal scene `.raycastable` targets such as video objects, image/text POIs, assessment launchers, and other clickable scene objects. This is scene feedback only: it follows the existing A-Frame raycaster intersection and does not retarget raycasters, clamp scene ray length, or replace the existing click path. While a PMNDRS modal is open, this scene marker hides and the modal-owned dialog marker takes over.

Controller rays should remain visible before, during, and after modal panels. If rays disappear after close or finish, inspect scene interaction locking, raycaster `far` restoration, and scene raycast-target restoration first.

## Quest WebXR Exit Handoff

Quest Browser can leave immersive WebXR through the Oculus/system UI without matching the clean timing of desktop `Esc`. The compiled runtime handles this through the `scene-settings` XR exit restore coordinator. It listens to A-Frame `exit-vr`, WebXR session `end`, `visibilitychange`, `pageshow`, and window `focus`, then polls briefly until `renderer.xr.isPresenting`, `xr.getSession()`, and A-Frame `vr-mode`/`ar-mode` are all inactive before doing final restoration.

The coordinator must keep the final immersive navigation position, then restore inline desktop state: `#cameraA` active camera, `fov: 60`, near/far/zoom, aspect/projection matrix, renderer/canvas sizing, modal locks, suppressed scene controls, raycaster target mode, and the captured pre-VR control enabled states. Do not move `#player`, change WebXR reference spaces, or apply the immersive navigation handoff while the XR session is still half-active. `custom-movement.finalizeImmersiveExitNavigationHandoff()` is the handoff point for applying the pending VR navigation position once inline mode is real.

Diagnostics for this path are stored in `window.__vrodosLastXrExitRestoreDiagnostics`. A healthy Quest exit should report `status: "restored"`, no active XR session/presentation flags, `presentationMode: "inline"`, camera aspect matching the canvas, interaction unlocked, raycasters refreshed, and navigation handoff `status: "applied"` or `status: "no-pending-position"` when no VR locomotion occurred.

## Orientation, Rendering, And Loading Rules

Panels are anchored in front of `cameraA` by world transform, not by an A-Frame plane orientation. The group uses world-up orientation and faces the camera from the front. Do not fix mirrored or back-facing panels by flipping A-Frame primitives; the PMNDRS root group transform is the source of truth.

Scenes that contain assessment, CEFR, or image/text POI surfaces should preload and prewarm the spatial UI runtime before the first controller click. `VRODOSRuntimeOverlay.prewarmSpatialUiRuntime()` loads the spatial bundle when needed and starts the Noto/MSDF font atlas work so the first dialog does not block on runtime/font startup.

CEFR is a blocking first-run immersive prompt, but it only uses Latin labels. It should opt into the spatial UI immediate font path and start `VRODOSSpatialUI.prewarm()` in the background before calling `openPanel()`, not wait for Noto/MSDF font generation. Waiting on the heavy Greek-capable atlas can delay the CEFR popup for several seconds in Quest Browser.

The Horizon panel uses explicit background, border, depth, render order, and sorting settings so it appears as a stable VR modal rather than as scene geometry. UI elements are flex/grid based. Avoid absolute A-Frame coordinate layouts for assessment content. Long assessment text remains in the middle scrolling region, with selection state retained while reading and Submit always available in the fixed footer.

Spatial dialog frames use the shared scrollable content host by default (`scrollContent: false` explicitly opts out). Header and footer controls stay fixed; only the middle content region scrolls. The right-hand scrollbar appears only for measured vertical overflow, returning its space when content fits. Its thumb stays centered across the groove and supports mouse and controller-ray click/drag with pointer capture, bounded positioning and zero drag inertia. Do not restore assessment Scroll up / Scroll down button rows. Scrolling does not rebuild content or change answers. Scroll signal subscriptions and any active capture are released when the content is disposed.

Generated script tags include a version query derived from the runtime bundle file's mtime and size. Recompile generated clients after runtime changes so production pages receive updated script URLs. Clearing Quest Browser cache helps, but old generated HTML without the new query string can still point to a stale URL.

The spatial bundle is built against A-Frame's shared Three runtime. Do not load a second Three.js copy for UI.

## Debugging Checklist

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

See [runtime ownership](architecture.md#runtime-lifecycle) and the [device validation checklist](../roadmap.md#standalone-vr).
