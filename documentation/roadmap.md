# VRodos roadmap

[Open development work](#open-development-work) · [Release checks](#release-verification) · [Editor](#scene-editor) · [Desktop](#desktop) · [Standalone VR](#standalone-vr) · [PC VR](#pc-rendered-vr-validation) · [Research](#research)

Reviewed against plugin revision `1f9e1925` on 15 December 2026. Checkboxes mark open development and maintenance tasks. Repeat the relevant release checks when behavior changes. Keep measurements and device results in the [archive](archive/README.md).

## Open development work

- [ ] **Editor property changes.** Route the remaining door, role and general property edits in [property controls](../assets/js/editor/ui/vrodos_property_controls.js) through shared change handlers. Each committed edit should update the object and its metadata, refresh dependent visuals, record one undo action and queue one save. Preserve preview-only edits and upload rollback.
- [ ] **Spawn diagnostics.** Report missing ground, blocked starts and insufficient headroom at the authored starting position in Walkable Surface scenes. Check both rig layouts. [Camera spawn tests](../scripts/test-camera-spawn.mjs) cover pose handling.
- [ ] **Collision diagnostics.** Extend [navigation diagnostics](../assets/js/runtime/master/components/vrodos_scene_settings.component.js) beyond target counts. Report collision triangle counts and time spent building BVHs in the [navigation component](../assets/js/runtime/master/components/vrodos_navigation.component.js). Distinguish newly built trees from reused geometry.
- [ ] **Traversal presets.** Define and test Relaxed, Balanced and Strict settings separately from the existing per-surface Auto and Precise choices. Compare slopes, stair edges, scan holes and blocker rejection before changing defaults.
- [ ] **Test maintenance.** Review the [regression catalog](../scripts/regression-test-catalog.mjs) for duplicate fixtures and replace source-text assertions where behavior tests cover the same contract. Keep distinct generated-output checks.

## Release verification

Run the [automated checks](development/architecture.md#build-and-verification) and recompile representative clients. Record revision, scene, device, browser, runtime and observed result. Automated coverage and historical measurements do not establish acceptance on a new deployment.

| Area | Remaining live check |
| --- | --- |
| [Publishing](authoring/publishing.md) | Open Automatic and individual links, including hub, roles and doors. Test Custom and Adaptive, two networked clients and single-player ZIP playback. |
| [HDRI](authoring/backgrounds-and-lighting.md) | Upload, replace with an invalid file, reload and remove on a disposable scene. Check the seam, exposure, reflection rotation and memory after switching styles. Compare the deployed media and ZIP with the [tested target sizes](../scripts/test-scene-hdri.php). Check that originals stay private. |
| WordPress | Exercise imports, replacement, deletion, job status, dashboard, category interactions and assessment submission. Compare results detail and CSV/JSON with stored answers. Measure live database timings and query plans. |
| Immerse connector | For paired releases, verify thumbnail import and backfill timings. Reimport the [affected lesson](archive/refactor-log.md#image-transport-source-correction-2026-10-08) and compare images, transparency, thumbnails, image edits and door navigation across editor, desktop and VR. |

## Scene editor

- On integrated graphics and a browser without parallel shader compilation, measure input delay and peak GPU memory. The [GLB loader](../assets/js/editor/loaders/vrodos_loader_glb_assets.js) already skips advance uploads for distant placements. Measure first visibility during camera approach, a large jump and a diary stage change before deciding whether to upload earlier.
- On a disposable site, time grid saves through reload and exercise edit conflicts, undo, labels and pending models. Compare cold and warm opens, 30 seconds idle, mouse look, orbit, tab switching and animation resume against [editor measurements](archive/editor-performance.md).
- Verify both deployed BVH scripts and the worker cache version. Compare frame pacing and power on 90, 120 and 144 Hz displays before changing frame targets. Check the inspector and Build dialog at wide and narrow widths.

## Desktop

- **Adaptive quality.** Profile Corinth at Low, Medium and High on representative hardware. Confirm in network traces that only selected GLBs and chunks load. Compare preserved textures and KTX2, navigation and visual detail. Separate CPU traversal and diagnostics from GPU cost using empty and assessment/media scenes.
- **Movement.** Start with the [browser smoke matrix](../scripts/run-browser-feature-state-smoke-matrix.mjs). Reproduce any sticking at corners with axis sliding enabled. Test a rough scan, walkable ground and a high-poly decoration with a proxy. Record the approach angle and blocker before changing collision behavior.
- **Lighting.** Compare a PMNDRS Horizon scene with a non-Horizon control. Run a full day/night cycle with GTAO on and off. Check for seams, stale solar shafts after sunset and abrupt changes in shadows, reflections, flare or cloud attenuation. Compare coverage at 0.27, 0.5 and 0.7 across styles. On High and Ultra, toggle shafts and confirm the rest of the sky remains stable. Use the [cloud checks](../scripts/test-takram-cloud-profile-safety.mjs) and [render diagnostics](development/rendering.md#diagnostics) to isolate failures.
- **Interactions.** Test Greek text, media, modal input and cleanup after repeated opens and scene changes.

## Standalone VR

Record Quest 2 and Quest 3 results separately. Compare against [prior trials](archive/headset-validation.md) using the same viewpoint, geometry and movement.

- Check both eyes for sky alignment, stars, HDRI rotation, baked materials, terrain flicker and shadows. Confirm the [native headset policy](development/rendering.md#standalone-headset) and the sky size actually downloaded at each quality.
- Turn in place beside a stationary object. Verify its directional shadow stays aligned with the object as the authored world rotates. Compare walking with and without yaw. Check frame times and ground sampling if movement stutters.
- Test both controllers, tracking, jumps, blockers, teleport, video, [spatial dialogs](development/spatial-ui.md#debugging-checklist), Greek text, exit and re-entry. Include networked sessions when applicable.

### Device validation workflow

Use a headset-reachable HTTPS site or connect to a local service on port 5832 with ADB reverse. Replace the project ID and filename in both commands with the published client. The example uses Automatic’s headset suffix. Enter VR before capturing.

```powershell
$adb = 'C:\Program Files\Meta Quest Developer Hub\resources\bin\adb.exe'
$url = 'http://localhost:5832/vrodos-published/projects/PROJECT_ID/clients/Master_Client_SCENE_ID_headset.html?vrodos_debug_runtime_features=1&vrodos_debug_immersive_smoothness=1'
& $adb reverse tcp:5832 tcp:5832
& $adb shell "am start -a android.intent.action.VIEW -d '$url' -p com.oculus.browser"
```

Capture the selected page.

```powershell
node scripts\capture-quest-immersive-diagnostics.mjs --list-targets
node scripts\capture-quest-immersive-diagnostics.mjs --duration-ms 30000 --target-url Master_Client_SCENE_ID_headset.html --output C:\tmp\vrodos-quest-immersive-diagnostics.json
```

Use summary captures for timing. Serializing every frame with `--include-frames-each-sample` can cause stalls. Check `presentation.mode=immersive-xr`, profile, post-FX owner, render budget, shadow caps and dirty count, transformed roots, collisions, ray restoration, log noise and comfort.

## PC-rendered VR validation

Use a working PC headset connection and WebXR browser over HTTPS or localhost. Verify a known-good sample and `navigator.xr.isSessionSupported('immersive-vr')` first. In a fresh client, check head and controller poses for double transforms, ray alignment, select, squeeze, thumbsticks, movement, media and dialogs. Record GPU, headset runtime, frame pacing and streaming latency. Screen mirroring cannot validate tracking.

## Research

These options need evidence or a design decision before implementation.

- Consider opt-in runtime LOD only if profiling identifies a remaining asset bottleneck. Keep Acropolis and temple tuning separate.
- Investigate terrain-projected cloud shadows, mixed lighting, steep-face shadow proxies and generic god rays only for gaps in the existing lighting pipeline. Isolate WebGPU and A-Frame/Three upgrades.
- [Server baking](archive/headset-baking-plan.md) remains a proposal. Authors can already upload [prepared models](authoring/backgrounds-and-lighting.md#prepared-headset-lighting).
- Defer production use of immersive screen effects, clouds, probes, Takram sky capture, native layers and AR/MR until device validation. Test any stereo composer behind explicit opt-in, starting empty and adding one effect at a time. Verify recovery to direct stereo.
