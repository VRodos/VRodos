# VRodos roadmap

Use this list to plan work and record acceptance. Current behavior belongs in the [guides](../README.md#guides) and [technical references](../README.md#development). Keep completed measurements in the [archive](archive/README.md). Historical checklists record the state at the time of each experiment.

## Release verification

Run the [automated checks](development/architecture.md#build-and-verification), then compile fresh clients. Record the revision, project and scene, device, browser, runtime, date, diagnostics and manual result. A simulated headset can catch regressions but cannot establish physical tracking, stereo quality or comfort.

- [ ] Exercise Custom and Adaptive builds, Automatic and individual targets, single-player and networked sessions. Check the hub, role and door links, multi-client interaction, ZIP contents and playback.
- [ ] Check HDRI upload, preview, replacement failure, removal, reload and publication. Confirm panorama orientation and seam, separate exposure and lighting, reflection rotation and disposal. Inspect published media for the selected sizes and absence of private originals.
- [ ] Test live WordPress imports, replacements, deletions, status, dashboard, assessment delivery and category-specific interactions. Compare live results detail and CSV/JSON with the stored selections. Check production MySQL timing and query plans.
- [ ] For connector releases, test thumbnail import and backfill performance. Reimport the affected lesson with both plugins updated. Check transparency, image editing, thumbnails and door navigation in the editor, desktop and VR. See the [original cases](archive/refactor-log.md).
- [ ] Verify Greek spatial text, modal input, media, controllers, lighting and resource cleanup in browser and immersive sessions.

## Scene editor

- [ ] Measure peak GPU memory and input delay on integrated graphics and a browser without native parallel shader compilation. Include placements outside the camera view, since early uploads can make those buffers resident sooner.
- [ ] Measure a camera approach to distant models and test incremental uploads before they enter view. Check large scene jumps and diary stage changes separately.
- [ ] On a disposable WordPress scene, time grid saves through reload, check transform drags, undo, pending models, labels and save conflicts. Repeat cold and warm opens, 30 seconds idle, mouse look, orbit, tab switching and animation resume.
- [ ] Check the worker URL and cache version on deployment. Ship both files under `assets/vendor/three-mesh-bvh/` together, and deploy the classic Three bundle with the editor loaders and asset manager. Regenerate with `npm run build:vendor`.
- [ ] Compare adaptive frame targets, frame pacing and GPU power on 90, 120 and 144 Hz hardware before changing the current targets.
- [ ] Finish coordinating all property-change side effects through transform/persistence services.

Compare against [editor measurements](archive/editor-performance.md) under matched conditions. Preserve reference screenshots for [inspector layout](archive/design-qa.md).

## Desktop

### Adaptive quality and assets

- [ ] Profile Corinth Low/Medium/High publications on representative low-, mid-, and high-end desktop hardware.
- [ ] Confirm forced profile loads never request unselected GLBs or optional chunks in production browser traces.
- [ ] Confirm collision/navigation parity and visual hierarchy for every derivative family before deployment.
- [ ] Compare KTX2/Basis and preserved-texture output on representative assets. Capture empty and assessment/media scenes before changing loading. Trace optional assessment and atmosphere requests, CPU traversal and diagnostics independently of GPU work.

### Lighting

Use a fresh PMNDRS Horizon client and a non-Horizon control scene. The cloud settings and automated gates exist. Visual acceptance remains open.

- [ ] High and Ultra daytime clouds show shafts when Light Shafts is checked.
- [ ] Unchecking Light Shafts removes only shafts. Clouds, haze, cloud/sun occlusion, reflections, and lens-flare attenuation remain visually unchanged.
- [ ] Low and Medium report `profile-disabled` without changing the selected cloud quality.
- [ ] Below-horizon/night scenes report `sun-below-horizon` and retain no stale shaft buffer.
- [ ] The unchecked control reports `lightShaftsRequested=false`, `lightShafts=false`, and `lightShaftsSkippedReason=author-disabled`.
- [ ] AO off and on both retain correct shared `NormalPass` ownership.
- [ ] Horizon local-weather UV diagnostics report `cloudWeatherUvMode=local-tangent` and `cloudWeatherUvPatchApplied=true`, without cube-sphere seam blocks.
- [ ] Coverage remains visibly monotonic across styles, including representative values `0.27`, `0.5`, and `0.7+`.
- [ ] The regrouped build dialog remains usable at wide and narrow widths.
- [ ] Test desktop GTAO across varied scenes. Follow a full day/night cycle and compare direct and indirect light, reflections, shadow softness, sun visibility and flare with sampled cloud coverage. Expect `cloudSkySunDiskMode=takram-phase` for High and Ultra.

### Collision

- Add spawn-clearance diagnostics for compiled walkable scenes.
- Add collision triangle-count and BVH build-time diagnostics.
- Add traversal presets: `Relaxed`, `Balanced`, and `Strict`.
- Tighten sticky corner behavior without regressing blocker rejection or rough-terrain recovery.
- Keep representative browser smoke scenes for walkable surfaces, collision proxies, rough terrain, and high-poly art with explicit proxy blockers.

## Standalone VR

Use the [standalone rendering policy](development/rendering.md#standalone-headset) and [spatial UI checks](development/spatial-ui.md#debugging-checklist). Keep the [previous device results](archive/headset-validation.md) separate from new acceptance.

- [ ] Test real HMD and controller tracking, ray alignment, both hands, movement plus yaw, jumps, blockers, teleport, video, dialogs and XR exit and re-entry. Include networked headset sessions when relevant.
- [ ] Check that yaw alone keeps authored-space ground caches. Investigate player-relative directional shadows after right-stick turns in shadow fitting.
- [ ] Verify native MSAA, sky time changes, stars, both eyes, HDRI rotation and lighting, baked materials, terrain and shadows. Confirm Low and Medium/High sky caps and compare matched movement and viewpoint captures.
- [ ] Record Quest 2 and Quest 3 results independently. Check the previous Acropolis and sky cleanup cases before claiming a performance gain.

### Device validation workflow

Use a freshly compiled representative Master scene from its project publication. Do not treat legacy `runtime/build/` HTML as a current fixture.

Run the preflight on the target device.

1. Run `npm run check:runtime`.
2. Recompile the scene so runtime script URLs receive current cache-busting versions.
3. Serve the client through a Quest-reachable HTTPS URL or `localhost:5832` via ADB reverse. Do not use `wp.local` for headset WebXR.
4. Load with `vrodos_debug_runtime_features=1&vrodos_debug_immersive_smoothness=1` and enter immersive VR.

For ADB reverse, substitute the actual project ID and published client filename. Automatic builds use the headset suffix below.

```powershell
$adb = 'C:\Program Files\Meta Quest Developer Hub\resources\bin\adb.exe'
$url = 'http://localhost:5832/vrodos-published/projects/PROJECT_ID/clients/Master_Client_SCENE_ID_headset.html?vrodos_debug_runtime_features=1&vrodos_debug_immersive_smoothness=1'
& $adb reverse tcp:5832 tcp:5832
& $adb shell "am start -a android.intent.action.VIEW -d '$url' -p com.oculus.browser"
```

Capture the selected page.

```powershell
node scripts\capture-quest-immersive-diagnostics.mjs --list-targets
node scripts\capture-quest-immersive-diagnostics.mjs --duration-ms 30000 --target-url Master_Client_RECOMPILED.html --output C:\tmp\vrodos-quest-immersive-diagnostics.json
```

Start with summary-only captures. Use `--include-frames-each-sample` only for short forensic captures because repeatedly serializing the frame ring can create visible stalls.

Check the following values and interactions.

- `presentation.mode=immersive-xr`, expected profile, post-FX owner, and render budget.
- Directional and point/spot shadow caps.
- `#vrodos-authored-world` as the only immersive navigation transform owner.
- Collision target and blocker counts.
- Spatial UI bundle/panel state and controller ray clamp/restore.
- Frame time, shadow dirty count, transformed root count, and repeated log noise.
- Manual interaction and comfort acceptance.

## PC-rendered VR validation

Use a VR-ready PC, compatible GPU and headset, a working Link, SteamVR or OpenXR connection and a desktop WebXR browser over HTTPS or localhost. The previous PC could not run Quest Link. Screen mirroring cannot validate tracking.

1. Confirm a known-good native VR or WebXR sample enters immersive mode.
2. Confirm `navigator.xr.isSessionSupported('immersive-vr')`.
3. Enter a freshly compiled VRodos scene from the desktop browser.
4. Verify HMD position/rotation and both controller poses without double-applied transforms.
5. Verify A-Frame ray alignment, select/squeeze, gamepad axes, and thumbstick locomotion.
6. Verify video, POI, CEFR, assessment, endpoint feedback, and authored-world movement ownership.
7. Measure frame pacing and streaming latency.

Record the GPU and runtime alongside the normal device report. Reproduce failures on hardware before adding controller-specific handling. Verify standalone Quest separately.

## Maintenance and research

- Consolidate duplicate test fixtures. Prefer behavior checks where implementation-text matches protect no distinct contract.
- Consider opt-in runtime LOD only after asset and frame profiles show a remaining bottleneck. Acropolis and temple tuning remain separate from general cleanup.
- Desktop research includes projected cloud shadows, cloud-aware versus generic god rays, mixed lighting, steep-face shadow proxies, native SkyMaterial changes, geospatial solar simulation, WebGPU and isolated A-Frame/Three upgrades.
- The [server baking proposal](archive/headset-baking-plan.md) remains a proposal. Authors currently prepare their own GLBs.
- Defer immersive screen effects, clouds, probes, Takram sky capture, native layers, AR and MR until device validation. For a stereo composer experiment, use explicit opt-in, test an empty composer first, add one effect at a time and verify direct stereo recovery.
