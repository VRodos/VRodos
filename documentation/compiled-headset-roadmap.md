# VRodos Compiled Headset Roadmap

Build policy updated 15 December 2026. Device results retain their original test dates.

This is the single active policy, validation, and backlog document for both standalone headset rendering and PC-rendered VR. Current renderer mechanics belong in `../RENDERING_PIPELINE.md`; immersive dialog ownership belongs in `vrodos-compiled-scene-framework-integration.md`.

## Supported Profiles

- `desktop`: full desktop/browser rendering.
- `headset`: standalone Quest-class rendering, lean by default and expanded only through explicit device-validated work.
- `pc-rendered-vr`: desktop-rendered WebXR through a PCVR/OpenXR runtime. Automatic and individual builds publish this client. Hardware validation is pending.

Legacy names such as `baseline`, `safe`, `takram-lights`, `takram-sky`, `hdr-reflections`, `balanced`, and `max` are compatibility inputs only and normalize to `headset`. Do not add behavior behind those aliases.

## Standalone Headset Policy

AO assessment (2026-10-16): keep authored baked material AO and native MSAA as the standalone production path. Desktop GTAO does not enable immersive AO. Per-eye resource/camera tests are not device acceptance; no headset was attached during this work. See [AO modernization](ambient-occlusion-modernization.md) for techniques, timings, and remaining Quest 2/3 validation.

- “VR Headset Full” exposes project-build GLB object quality through `vrHeadsetAssetQuality`: Low (default, `web-low`, 1024px), Medium (`web-medium`, 2048px), or High (`web-high`, 4096px, fine geometry detail). The selected scene remembers the choice; the compile request applies it to every scene in the project. All levels apply guarded eligible decoration simplification and all collision/protected-geometry rules. High is optimized quality, not original-source quality, and requires headset GPU/memory and visual validation. This choice does not change headset renderer, lighting, or post-FX policy.
- **Object quality** also caps [HDRI skies](hdri-backgrounds.md#playback-sizes) at 1K on Low and 2K on Medium or High. The lighting map is capped at 512 px. Confirm horizon alignment in both eyes, reflection direction after rotation and memory recovery on exit on a real device.
- The [prepared baked model](headset-baked-lighting.md) switch affects only this target. Validate the selected texture cap before testing on device.
- A-Frame/WebXR owns the XR session, HMD and controller poses, controller raycasters, and stereo render loop.
- `#player` remains an unpositioned tracking rig. Authored camera placement remains on `#cameraA`.
- `custom-movement` owns only virtual navigation and moves/rotates `#vrodos-authored-world` in immersive XR.
- With a fixed authored sun, standalone headset locomotion keeps the static shadow map cached. Thumbstick release must not request a new shadow render; scene/model setup can still refresh the map when shadow casters change.
- With a fixed sun and no clouds or day/night cycle, the headset atmosphere tick reuses the configured Takram sky until scene settings, resources, presentation mode, or virtual yaw change. Camera-dependent sun occlusion and presented shadow-light transforms still update while walking. Static headset HDR reflection intensity likewise refreshes when the environment, materials, or scene settings change. These CPU changes require an on-device frame-time comparison after deployment; they do not reduce eye resolution or shadow quality.
- Freshly recompile representative scenes. Do not add per-root or old-layout fallbacks for generated clients.
- VR Headset Full uses the accepted native XR target baseline (2026-09-17): existing headset-layer MSAA, no immersive composer/SMAA passes, direct ACES Filmic/sRGB Takram output, and sky after opaque geometry. Takram stars follow the sky with the same output transform. Geometry, PBR materials and quality float atmosphere resources are preserved. Inline rendering and desktop/PCVR keep their composer behavior.
- The compiler locks render quality High, Takram quality, ACES Filmic, PMNDRS AA `none`, framebuffer scale 1.0 and foveation 0.5 across every scene. Saved metadata and legacy composite settings cannot override these values. The build UI has no headset Stereo Post-FX toggle or tone-mapping selector. Object quality, sky time and exposure remain authored choices.
- Standalone headset materials cap texture anisotropy at 8x, including textures that previously held a 16x value. This keeps the eye framebuffer and native MSAA unchanged. The user reported no visible blur or shimmer in the current Quest scene, but a fixed-view FPS benefit has not been established; validate other scenes before treating 8x as a universal visual acceptance.
- The retained `vrHeadsetStereoPostFxEnabled` scene-contract field enables the full PMNDRS/Takram integration; it no longer means that immersive frames necessarily execute a stereo composer. `postProcessing.nativeHeadset` diagnostics and owner `native-headset` identify the actual native presentation path. Force-stereo debug flags retain a reference path for developer A/B checks, not an author-facing build option.
- Takram clouds, scene probes, Takram sky PMREM capture, native WebXR layers, old movement HUDs, and old movement emitter scaffolding remain disabled by default. Do not substitute static headset palettes, A-Frame fallback environments, or fixed lower-hemisphere fills for dynamic Takram sky/time/light state.
- Keep `vrodos-postprocessing.bundle.js` available when headset Takram atmosphere needs the full PMNDRS/Takram vendor classes; disabling composer ownership does not make the vendor library itself invalid.
- Headset atmosphere capability must remain independent of `postFXEnabled`: with PMNDRS atmosphere enabled and post-FX off, compile the Takram atmosphere and PMNDRS vendor dependencies, but omit the post-FX adapter/composer and clouds. Otherwise the generated scene requests a sky whose implementation is missing.
- Do not restore the retired source-only headset bundle split. It passed static scans but produced a black sky/no-sun regression on device.
- Full headset builds preserve the quality atmosphere profile and do not select the older palette/calibrated low-cost direct-sky path. The native output hook is active only during native scene draws and is disabled for composer/probe draws.
- Keep native renderer antialiasing and hard shadow caps: directional `1024`, point/spot `512`.
- Headset walkable collision requires BVH and uses the reduced blocker-ray budget.
- Keep Takram procedural ground disabled for local Horizon scenes; authored terrain owns the ground surface.
- Compile primitive planes with standard PBR texture tiling on `headset`; omit stochastic texture variation while preserving maps, repeats, shadows, and navigation/collision. In the 2026-09-12 Quest 2 test of scene 1099, disabling only stochastic variation removed right-eye flicker and restored control. Remaining low frame rate is unresolved; this is not full scene performance acceptance. Desktop and PC-rendered VR retain authored variation.
- Add headset features back one at a time and validate them on Quest-class hardware before changing public defaults.

## Interaction Contract

- Immersive video trigger clicks toggle playback directly.
- CEFR, assessment, and image/text POI panels use `window.VRODOSSpatialUI`.
- Do not route immersive panels through A-Frame planes/text, DOM overlays, `.vrodos-overlay-hit-target`, or `VRODOSRuntimeOverlay.openVrPanel()`.
- Controller visuals remain tied to the active A-Frame raycasters because those raycasters own scene selection.
- Modal panels clamp the active controller ray to the panel surface and restore it on close.
- Normal `.raycastable` scene targets get endpoint-dot feedback only when no modal is open.
- If spatial UI or controller-ray readiness is unavailable, report diagnostics and fail closed.

## Accepted Device Baseline

Manual Quest pass on 2026-06-30:

- HMD/controller tracking, controller rays, thumbstick movement, yaw, walkable collision, capped shadows, and immersive exit recovery were accepted.
- CEFR session continuation/clearing, CEFR panels, image/text POI panels, assessment read/answer/submit/close, and controller-driven modal interaction were accepted.
- Video triggers directly toggled playback and normal `.raycastable` targets showed endpoint-dot feedback.
- Quest Browser: `146.3.0.52.52.997435173`, `versionCode=569800627`, `lastUpdateTime=2026-06-23 19:40:28`.

Diagnostic smoke pass on 2026-07-02:

- Fresh compiled client reported real immersive XR, the `headset` profile, direct post-FX ownership, inactive PMNDRS composer/clouds, active Takram visible sky, loaded spatial UI, walkable collision, installed BVH, and `#vrodos-authored-world` movement ownership.
- Pixel ratio `1`, foveation `0.5`, framebuffer scale `1`, effective shadow quality `medium`, and Takram sun/moon shadow maps at `1024x1024` matched policy.
- Navigation reported one navmesh and four blockers. Runtime locomotion p95 values remained small: collision refresh `0.1ms`, movement apply `0.3ms`, right-stick turn `0.3ms`, transform apply `0.3ms`.
- A visible half-second movement pause was traced to DevTools polling with `--include-frames-each-sample`, not the locomotion path. Use summary-only captures for smoothness acceptance.

## Active Standalone Validation

### Retired headset performance experiments (2026-10-23)

The gated adaptive-foveation, visual-LOD and benchmark prototype was removed at the user's request after device trials. Compiler, renderer, navigation, capture tooling, generated bundles and asset recipes retain the established implementation. No experiment gates, replacement geometry or experimental runtime owners remain. Native Layers/multiview was never activated: Takram's custom single-eye camera uniforms remain a source-audit compatibility blocker, not an observed device rendering failure.

Tested **Quest 2**, serial 1WMHHA68H91516, Quest Browser 154.1.0.26.54.1096616420. Quest 3 is unavailable and unvalidated. Trials used actual 72 Hz, visible non-emulated XR, native XRWebGLLayer, scale 1.0, antialiasing enabled and fixed foveation 0.5 unless stated. Actual MSAA sample count remains unvalidated. Missed-cadence indicators are intervals above 1.5 refresh periods, not compositor-dropped-frame counts. JavaScript render-submission duration is not GPU time.

Independent fixed-foveation 0.7 trials improved mean frame intervals by about 2.0% at the dense viewpoint and 1.3% at the sparse viewpoint relative to bracketing 0.5 references. Both remained near 100% missed-cadence indicators. A separate distant-view visual-LOD sequence reduced mean intervals from the bracketing-reference average of 26.45 ms to 21.50 ms (18.7%), with 30.9% fewer stereo triangle submissions, but still 70.27% missed-cadence indicators. References retained the same preloaded resources. The conservative LOD bound retained full detail near the temple. An earlier sequence was rejected for cross-trial headset movement. These are separate stationary viewpoints; do not combine their gains or treat them as sustained 72 Hz acceptance.

The prototype preloaded 37.16 MiB of geometry typed arrays, excluding BVHs and driver allocations. Teardown released all 78 replacement geometries and both temporary collision roots. Wearer visual acceptance, matched walking/turning and interaction checks, total process-memory impact and a ten-minute warmed acceptance session were not completed. No experiments were promoted or deployed to production.

The isolated local fixture remains project **10584**, Acropolis scene **10601** and linked White Tower **10585**, imported from production project 1098 / scene 1099 with new IDs. Existing local projects and production content were preserved. The local fixture is recompiled with the established runtime after prototype removal. The scoped backup, raw trials and archived prototype are outside the repository at C:/Users/tasos/.codex/visualizations/2026/10/22/01a16485-387e-7900-9e9e-6b5a01e991e8, in acropolis-backup-2026-10-23, acropolis-trials-2026-10-23, acropolis-lod-trials-2026-10-23 and retired-headset-experiments-2026-10-23. The archived roadmap retains full measurements and historical reproduction details; those experiment commands no longer apply to the current runtime.

- [Quest 2 Acropolis performance audit, 2026-09-16](quest-acropolis-performance-audit-2026-09-16.md) records the resolution/shimmer comparison, separate shadow artifact, live CPU/render counters, asset inventory, and prioritized optimization work. It is an initial audit, not performance acceptance; its baseline retained temporarily disabled shadow reception.

### Quest 2 sky cleanup optimization (2026-09-12)

- `vrodos-atmosphere` owns legacy-sky cleanup invalidation. Stable PMNDRS frames skip the legacy DOM search and full-scene traversal; scene/model additions, object replacement, environment initialization/changes, and scene-settings changes invalidate cleanup. Initial and deferred sky handoff suppression remain in place. Removal detaches invalidation listeners.
- Project `8979` / scene `8980` was recompiled with headset stereo PMNDRS, balanced sky, SMAA Medium, static shadows, fixed midday, and the existing resolution/reflection settings unchanged.
- The original Quest 2 build produced a 900-frame baseline with mean frame interval `38.046 ms`, p50 `37.5 ms`, p95 `45.7 ms`, and a requested refresh rate of `90 Hz`. These are application frame intervals, not isolated GPU timings.
- A separate live sky-order experiment changed only the sky mesh order from `-1000` to `1000`, gated during the trial by headset stereo eligibility and `VRODOS_DEBUG.headsetSkyAfterOpaque`. The XR session became hidden and stopped producing fresh frames, invalidating the comparison. Original ordering was restored; no sky-order flag or rendering change is retained in shipped code.
- Follow-up capture of the rebuilt scene stayed visible for all 80 samples over 40 seconds. Its final 900 frames averaged `36.923 ms`, p50 `34.5 ms`, p95 `54.8 ms`, maximum `96.1 ms`, at the same requested `90 Hz` and `2880x1584` drawing buffer. It included 240 movement/yaw frames and ended with 49 geometries versus the baseline's 37, so these runs do not establish a causal performance improvement.
- A separate five-second live check observed 127 cleanup eligibility checks, zero cleanup executions, and zero legacy-sky selector queries while XR remained visible and frame time advanced by `5005.6 ms`. Temporary instrumentation was restored immediately afterward.
- No Quest performance gain or both-eye visual acceptance is claimed yet. Repeat before/after captures with matched viewpoint, loaded geometry, and movement, then validate controllers, media, spatial panels, and XR exit/re-entry before accepting the device result.
- Verification: all 40 runtime tests and 27/28 compiler tests passed; the optimizer-progress compiler test requires the unavailable `toktx` executable. Lint had zero errors, runtime syntax/build configuration passed, and the rebuilt client rendered in the normal desktop browser without captured console errors. An isolated desktop-profile day/night smoke run could not initialize a renderer; day/night visual validation remains outstanding.

### Remaining device checks

- Retest HMD/controller tracking, locomotion, yaw, collision, video, POI, CEFR, assessment, modal ray clamp/restore, endpoint feedback, and immersive exit after relevant runtime changes.
- Keep yaw-only authored-world rotation from clearing authored-space ground caches.
- Investigate the remaining caveat where immersive right-stick yaw can make directional shadows appear player-relative. Treat it as shadow/light fitting, not a reason to change locomotion ownership.
- Validate the stereo PMNDRS opt-in on device: native Takram sky must follow time of day, reflections must come from Takram sky PMREM, and the default no-composer baseline must remain unchanged.
- Validate networked headset scenes separately when a release depends on them.
- Record device, browser/runtime version, compiled client, date, diagnostics, and manual acceptance for every headset pass.

## Device Validation Workflow

Use a freshly compiled representative Master scene from its project publication. Do not treat legacy `runtime/build/` HTML as a current fixture.

Preflight:

1. Run `npm run check:runtime`.
2. Recompile the scene so runtime script URLs receive current cache-busting versions.
3. Serve the client through a Quest-reachable LAN URL or `localhost:5832` via ADB reverse. Do not use `wp.local` for headset WebXR.
4. Load with `vrodos_debug_runtime_features=1&vrodos_debug_immersive_smoothness=1` and enter immersive VR.

ADB reverse example:

```powershell
$adb = 'C:\Program Files\Meta Quest Developer Hub\resources\bin\adb.exe'
$url = 'http://localhost:5832/vrodos-published/projects/PROJECT_ID/clients/Master_Client_RECOMPILED.html?vrodos_debug_runtime_features=1&vrodos_debug_immersive_smoothness=1'
& $adb reverse tcp:5832 tcp:5832
& $adb shell "am start -a android.intent.action.VIEW -d '$url' -p com.oculus.browser"
```

Capture:

```powershell
node scripts\capture-quest-immersive-diagnostics.mjs --list-targets
node scripts\capture-quest-immersive-diagnostics.mjs --duration-ms 30000 --target-url Master_Client_RECOMPILED.html --output C:\tmp\vrodos-quest-immersive-diagnostics.json
```

Start with summary-only captures. Use `--include-frames-each-sample` only for short forensic captures because repeatedly serializing the frame ring can create visible stalls.

Required checks:

- `presentation.mode=immersive-xr`, expected profile, post-FX owner, and render budget.
- Directional and point/spot shadow caps.
- `#vrodos-authored-world` as the only immersive navigation transform owner.
- Collision target and blocker counts.
- Spatial UI bundle/panel state and controller ray clamp/restore.
- Frame time, shadow dirty count, transformed root count, and repeated log noise.
- Manual interaction and comfort acceptance.

## PC-rendered VR validation

The compiler emits a separate PC VR client under **Automatic** or **VR Headset - PC Rendered**. It uses the desktop HDRI sky setting (4K or 8K) and a lighting map up to 1K. Standalone **Object quality** and baked-model selection do not apply.

The target is a desktop browser rendering stereo frames while a headset supplies display, tracking, and controller input through Meta Quest Link/Air Link, SteamVR/OpenXR, Steam Link, Virtual Desktop, or a native PCVR runtime.

The previous test PC could not run Meta Quest Link/Air Link. Validate profile-specific changes in a working PCVR/OpenXR session. Desktop mirroring, Remote Desktop, HDMI capture, and Quest HDMI Link do not validate WebXR tracking or input.

Required setup:

- VR-ready PC and compatible GPU/USB or Wi-Fi path.
- Quest or native PCVR headset with a working PCVR/OpenXR runtime.
- Desktop Chrome or Edge with immersive WebXR support.
- Localhost or HTTPS serving for a freshly compiled scene.

Validate before changing VRodos:

1. Confirm a known-good native VR or WebXR sample enters immersive mode.
2. Confirm `navigator.xr.isSessionSupported('immersive-vr')`.
3. Enter a freshly compiled VRodos scene from the desktop browser.
4. Verify HMD position/rotation and both controller poses without double-applied transforms.
5. Verify A-Frame ray alignment, select/squeeze, gamepad axes, and thumbstick locomotion.
6. Verify video, POI, CEFR, assessment, endpoint feedback, and authored-world movement ownership.
7. Measure frame pacing and streaming latency.

Only after a real failure is reproduced should VRodos add small diagnostics or controller-profile handling. Keep the standalone Quest path unchanged and never add a display-only ray that diverges from the active selection ray.

PC-rendered VR is validated only when headset/controller poses, selection, locomotion, modal interactions, media, and performance all work in a real PCVR runtime without regressing standalone Quest. Record headset, GPU, browser, PCVR runtime, and validation date.

## Deferred Headset Experiments

- PMNDRS composer ownership outside the explicit stereo opt-in.
- Legacy post-FX in immersive XR.
- Existing screen-space FXAA/TAA/AO/SSR/bloom/color/vignette/noise/chromatic/lens-flare paths in immersive XR.
- Takram volumetric clouds.
- Scene probes and Takram sky PMREM outside the explicit stereo path.
- Native WebXR layers, AR, and MR.

If PMNDRS XR work resumes, validate in order: explicit opt-in, no-effect composer, one cheap effect at a time, automatic direct-stereo fallback, and only then any public enablement.

## References

- `../RENDERING_PIPELINE.md`: renderer, post-FX, lighting, shadows, collision, reflections, and diagnostics.
- `vrodos-compiled-scene-framework-integration.md`: A-Frame/WebXR ownership and immersive spatial UI.
- `compiled-desktop-roadmap.md`: desktop-only acceptance and research.
- `archive/rendering-history/README.md`: historical evidence, not active policy.
