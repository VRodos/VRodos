# Headset validation history

These records describe specific builds and hardware. See [current policy](../development/rendering.md#standalone-headset) and [outstanding device checks](../roadmap.md#standalone-vr).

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

## Experiments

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
