# VRodos Rendering Pipeline - Technical Reference

Canonical reference for the compiled A-Frame scene rendering stack on the current package-synchronized pinned A-Frame 1.8.0 master artifact + Three r185 runtime. Active desktop work lives in `documentation/compiled-desktop-roadmap.md`; standalone headset policy, device validation, and PC VR hardware validation live in `documentation/compiled-headset-roadmap.md`. Historical rendering plans and debug notes live under `documentation/archive/rendering-history/`.

## 1. Runtime Overview

Compiled scenes support two mutually exclusive post-processing engines selected per scene by `scene-settings.postFXEngine`:

- `legacy`: VRodos custom render-target pipeline with SAO, SSR, bloom, color grading, FXAA, and TAA.
- `pmndrs`: PMNDRS `EffectComposer` path using bundled `postprocessing` and optional Takram atmosphere integration.

The compiled `scene-settings` attribute remains the compatibility data contract. Runtime behavior is split into focused A-Frame components registered before `<a-scene>`:

- `vrodos-render-profile`: renderer quality, static/dynamic shadows, adaptive shadow fit, and FPS updates.
- `vrodos-postfx-router`: legacy vs PMNDRS ownership and composer enable/disable routing.
- `vrodos-atmosphere`: owns atmosphere resource state, precomputed generator lifecycle, deferred visual refreshes, and auxiliary sun/haze/gradient/overlay teardown; coordinates Takram sky/sun/moon and day-night ticks through scene-settings.
- `vrodos-reflections`: HDR environment maps, scene-probe capture, and one-time Takram-sky PMREM capture.

`scene-settings` still owns schema parsing, compatibility helpers, and existing public methods used by those components.

### Desktop Custom and adaptive performance slots

The Custom tab owns canonical shared artistic intent and the exact fixed-build quality. Adaptive desktop Master clients have three reusable runtime slots: Low, Medium, and High. High applies maximum-quality defaults over the authored look. Low and Medium are caps, so they never enable an effect that Custom/High disables. Low defaults to no clouds; Medium defaults to Low-quality clouds without shafts when authored on. Both stay off when authored clouds are off. Cloud and compositor requests share adaptive quality eligibility; the compositor must not reject an enabled adaptive effect because its render quality is below High.

| Slot | Render/assets | Expensive rendering |
| --- | --- | --- |
| Custom | Authored render settings, DPR ≤1.5, Web High geometry with preserved GLB images up to 8192px by default | Exact authored fixed-build quality; no hardware selection |
| Low | `standard`, 3.7 MP / DPR ≤1, Web Medium 2048px KTX2, 192 MiB target, budgeted visual geometry (up to 80%) | Previous Medium preset: static Medium shadows, Medium SMAA, Soft AO/contact, Balanced atmosphere and no clouds by default; no shafts or heavy post-effects |
| Medium | `high`, 5 MP / DPR ≤1.25, Web High 4096px KTX2, 256 MiB target, conservatively simplified geometry | Static Medium shadows, High SMAA, Soft AO/contact, Quality atmosphere and Low-quality clouds; no bloom/SSR/TAA/flare/noise/chromatic aberration or shafts |
| High | `high`, DPR ≤2, Web High geometry with preserved GLB images up to 8192px by default, no texture-memory target | High dynamic shadows, Ultra SMAA and High clouds (Ultra selectable), Cinematic atmosphere, enhanced reflections and 256px slow-dynamic probes when authored; shared effect toggles remain authoritative |

Custom and Adaptive High share the **GLB textures** setting. **Optimized** selects 4096px KTX2 instead of preserving embedded images. Adaptive Low and Medium, PC VR and standalone VR always use the device texture policy for ordinary GLBs. [Prepared headset bakes](documentation/headset-baked-lighting.md) and [HDRI panoramas](documentation/hdri-backgrounds.md) follow separate rules.

Editing a tier-controlled field changes only that slot from `Default` to `Modified`; artistic/shared fields do not. Saved values matching their preset baseline follow updated defaults at compile time; actual modifications are retained. Publication validates Low ≤ Medium ≤ High for performance-sensitive settings. Collision/navigation assets and skinned or morph-target GLBs are never simplified. Standalone headset derivative quality is unchanged: Web Low/Medium/High remain 1024/2048/4096px recipes.

With `Adaptive Low/Medium/High` selected at build time, the publication contains all three tier manifests, sharing the Web Medium and Web High derivative families. `vrodos_hardware_capabilities.js` runs before A-Frame, performs a sub-500 ms WebGL2 probe, applies query/saved override precedence, and chooses one tier before heavy scripts or GLBs load. `Custom only` publishes one `desktop-custom` derivative and directly loads its chunks without the hardware selector, adaptive query overrides, or recommendations. The settled 3-second + 8-second FPS sample may recommend another adaptive tier; the client reloads only after the player accepts the recommendation. Runtime diagnostics expose the active slot, Default/Modified state, selection source/reason, benchmark, estimated texture memory, loaded chunk IDs, and recommendation.

Presentation mode is part of the rendering contract:

- Inline desktop and desktop fullscreen use the same eligible post-FX path.
- Real immersive WebXR is detected through `renderer.xr.isPresenting`.
- A-Frame `vr-mode` without `renderer.xr.isPresenting` is desktop fullscreen shell state, not immersive XR; desktop movement, fly-pose preservation across Escape/fullscreen exit, shadow fitting, reflections, and post-FX remain on the desktop pipeline.
- In immersive XR, XR-unsafe screen-space composer passes can fall back to direct stereo rendering while scene-owned visuals remain active: Horizon/Takram sky, scene-owned lights, fog, exposure/tone mapping, environment maps, and material profiles.
- **Runtime target** selects Automatic or one of Desktop, VR Headset Full and VR Headset - PC Rendered. Automatic publishes three clients. The [device entry](documentation/compiler-architecture.md#device-entries-and-publication-links) chooses a concrete `vrRuntimeProfile` (`desktop`, `headset` or `pc-rendered-vr`) before loading A-Frame.
- `headset` applies in browser-tab mode and immersive VR. Full headset compilation fixes High rendering, quality Takram atmosphere, ACES Filmic, PMNDRS AA `none`, scale 1.0 and foveation 0.5. Immersive frames render directly into the existing native MSAA layer, skipping intermediate HDR scene targets, depth copies and SMAA/tone-mapping fullscreen passes. Inline frames retain composer ownership. Clouds, scene probes, Takram sky PMREM capture and WebXR layers remain disabled by headset policy; shadow caps remain unchanged.
- The retained `vrHeadsetStereoPostFxEnabled` contract field enables the full rendering integration, not an author-facing composer toggle. Native presentation preserves dynamic Takram `SkyMaterial`, celestial vectors, lights and quality LUTs. Its raw sky/star shaders apply ACES/sRGB only during direct scene draws, and opaque stars follow the late sky. Unlit mesh tone-mapping opt-ins are restored on exit/removal. Desktop/PCVR and debug-forced stereo rendering retain their previous paths. Do not replace dynamic sky with static palettes, A-Frame fallback skies or lower-haze calibration.
- `pc-rendered-vr` uses desktop-like rendering on the connected computer. [PC VR device validation](documentation/compiled-headset-roadmap.md#pc-rendered-vr-validation) remains outstanding.
- Full headset builds override saved `aframeVrFramebufferScale` / `aframeVrFoveationStrength`; developer query overrides remain available for controlled tests. Other runtime targets retain their authored budget policy.
- Native-path diagnostics are exposed as `postProcessing.nativeHeadset` with owner `native-headset`. Debug-forced stereo composer/SMAA requests bypass native presentation for controlled reference checks; these are not build UI options.
- The active profile and policy are exposed through `window.VRODOS_RUNTIME_FEATURE_STATE.vrProfile`, and applied WebXR budget details are exposed through `window.VRODOS_RUNTIME_FEATURE_STATE.renderer.vrRenderBudget`, alongside loader reveal readiness, post-FX owner, reflection source, Takram lighting/cloud skip state, shadow diagnostics, navigation/collision state, camera-rig diagnostics, and spatial UI state. The loading gate reports `reveal.ready` and `reveal.pending`; the lighting-only stage reports `takram.lightsOnlyRequested`, `takram.lightsOnlyActive`, `takram.lightOwner`, and `takram.lightsOnlyUnavailableReason`; the visible-sky stage also reports `takram.visibleSkyActive`, `takram.visibleSkyDirectCalibrated`, `takram.visibleSkyDirectExposure`, `takram.visibleSkyDirectShaderPatched`, `takram.visibleSkyDirectPatchFailed`, `takram.visibleSkyDirectCompileError`, `takram.visibleSkyDirectWarmed`, `takram.visibleSkyDirectWarmupRemainingMs`, and `takram.atmosphereProfile`; the HDR reflection stage reports `reflections.hdrEnvMapOnly`, `reflections.effectiveEnvMapPreset`, `reflections.hdrReady`, `reflections.hdrLoading`, `reflections.hdrFailed`, and `reflections.hdrError`.

## 2. File Organization

### Shared runtime files

| File | Role |
| --- | --- |
| `assets/js/runtime/master/components/vrodos_scene_settings.component.js` | A-Frame schema, lifecycle, settings getters, engine dispatcher |
| `assets/js/runtime/master/vrodos_runtime_profile_policy.js` | Pure runtime profile, headset post-FX, capability, HDR fallback, and render-budget default policy |
| `assets/js/runtime/master/vrodos_runtime_render_policy.js` | Pure render-quality, headset shadow-cap, AA, contact-shadow, and VR budget override policy |
| `assets/js/runtime/master/vrodos_hardware_capabilities.js` | Pre-A-Frame desktop hardware probe, override precedence, and profile selection |
| `assets/js/runtime/master/components/vrodos_runtime_pipeline.component.js` | Focused A-Frame components/systems for render profile, post-FX routing, atmosphere, and reflections |
| `assets/js/runtime/master/components/vrodos_navigation.component.js` | Compiled-scene walk/fly navigation, walkable-surface ground sampling, static player collision, wall sliding, and nav diagnostics |
| `assets/js/runtime/master/vrodos_master_rendering.js` | HDR loader and shared material/runtime helpers |
| `assets/js/runtime/master/vrodos_runtime_resources.js` | Runtime resource registry for disposing Three resources, postprocessing objects, and event listeners |
| `assets/js/runtime/master/vrodos_spector_debug.js` | Debug-only Spector.js loader for `?vrodos_spector=1` |
| `assets/js/runtime/master/vrodos_scene_probe.js` | HDR, scene-probe, and one-time Takram-sky PMREM environment support |
| `assets/js/runtime/master/vrodos_surface_material.js` | Shared deterministic stochastic-tiling patch for editor and compiled standard PBR plane materials |
| `assets/js/runtime/master/vrodos_quality_profiles.js` | Configuration/policy, background/post-FX and day-night orchestration; delegates atmosphere resource lifecycle to its component and assembles focused helpers |
| `assets/js/runtime/master/vrodos_atmosphere_visuals.js` | Sky/stars/Moon visual assembly, cloud sun-disk presentation, sun/haze sprites, shadow-length routing, direct-sky calibration/reveal, and legacy environment handoff; resource state/lifecycle belongs to `vrodos-atmosphere`, exposed through the scene-settings owner view |
| `assets/js/runtime/master/vrodos_celestial_lighting.js` | Celestial lighting profiles, exposure, indirect fill, sun/moon gates, helper lights, and Takram light synchronization; state remains on the scene component |
| `assets/js/runtime/master/vrodos_shadow_runtime.js` | Shadow roles, terrain stabilization, adaptive fitting, refresh scheduling, diagnostics, and presented-light transforms; state remains on the scene component |
| `assets/js/runtime/master/vrodos_shadow_maps.js` | Shadow-map type mapping, sampler compatibility, and render-target disposal |
| `assets/js/runtime/master/lib/vrodos-runtime-core.bundle.js` | Generated compiled-scene core runtime bundle |
| `assets/js/runtime/master/lib/vrodos-runtime-scene-components.bundle.js` | Generated compiled-scene POI/media/assessment component bundle |
| `assets/js/runtime/master/lib/vrodos-runtime-aframe-components.bundle.js` | Generated compiled-scene master A-Frame component bundle |
| `assets/js/runtime/master/lib/vrodos-collision-bvh.bundle.js` | Bundled `three-mesh-bvh` helpers exposed as `window.VRODOS_COLLISION_BVH` for static player/world collision acceleration |
| `assets/runtime-build-manifest.json` | Generated runtime chunk manifest consumed by the compiler script planner |
| `assets/desktop-performance-profiles.json` | Schema v2 Custom/adaptive build contract, bounded Low/Medium/High controls, asset budgets, and selection thresholds |

### Compiler and build files

| File | Role |
| --- | --- |
| `includes/class-vrodos-compiler-runtime-page-builder.php` | Shared Master/Simple page assembly: template load, DOM setup, scene settings, decoder config, object rendering, diagnostics, and output writing |
| `includes/class-vrodos-compiler-runtime-manifest.php` | Runtime chunk manifest validation and dependency resolution |
| `includes/class-vrodos-compiler-runtime-script-planner.php` | Scene metadata to lazy runtime script selection |
| `scripts/build-runtime-master-bundles.mjs` | Builds runtime bundles, generated settings-contract script, and `assets/runtime-build-manifest.json` |
| `assets/runtime-settings-contract.json` | Source of truth for compiled `scene-settings` defaults and related runtime presets |

### Legacy custom pipeline files

| File | Role |
| --- | --- |
| `assets/js/runtime/master/vrodos_postprocessing.js` | Legacy render-loop hijack, render targets, resource lifecycle, pass execution |
| `assets/js/runtime/master/lib/vrodos-runtime-legacy-postfx.bundle.js` | Generated compiled-scene legacy post-FX bundle |
| `assets/js/runtime/master/vrodos_shaders_bloom.js` | Bright-pass and Gaussian blur shader factories |
| `assets/js/runtime/master/vrodos_shaders_sao.js` | SAO and bilateral blur shader factories |
| `assets/js/runtime/master/vrodos_shaders_fxaa.js` | FXAA shader factory |
| `assets/js/runtime/master/vrodos_shaders_taa.js` | TAA resolve shader factory |
| `assets/js/runtime/master/vrodos_shaders_ssr.js` | SSR shader factory |
| `assets/js/runtime/master/vrodos_shaders_composite.js` | Legacy composite shader factory |

### PMNDRS pipeline files

| File | Role |
| --- | --- |
| `assets/js/runtime/master/vrodos_postprocessing_pmndrs.js` | PMNDRS composer construction, effect ordering, AA, GTAO, LUT, Takram lens flare, runtime debug overlay |
| `assets/js/runtime/master/lib/vrodos-postprocessing.bundle.js` | Bundled `window.POSTPROCESSING` |
| `assets/js/runtime/master/lib/vrodos-takram-atmosphere.bundle.js` | Bundled `window.VRODOS_TAKRAM_ATMOSPHERE`, including Takram atmosphere and geospatial effects |
| `assets/js/runtime/master/lib/vrodos-takram-clouds.bundle.js` | Bundled `window.VRODOS_TAKRAM_CLOUDS`, including Takram CloudsEffect and local binary texture helpers |
| `assets/js/runtime/master/lib/vrodos-runtime-pmndrs-postfx.bundle.js` | Generated compiled-scene PMNDRS post-FX adapter bundle |
| `assets/vendor/takram-clouds/` | Local cloud assets: `local_weather.png`, `shape.bin`, `shape_detail.bin`, `turbulence.png`, and `stbn.bin` |

## 3. Load Order

`templates/runtime/aframe/Master_Client_prototype.html` contains one `VRODOS_RUNTIME_SCRIPTS_PLACEHOLDER`. The compiler fills it from `assets/runtime-build-manifest.json` according to scene metadata. Rendering-relevant runtime chunks resolve in this order, omitting external networking/UI libraries:

```text
AFRAME_RUNTIME_URL_PLACEHOLDER
lib/vrodos-runtime-scene-components.bundle.js
lib/vrodos-runtime-core.bundle.js
optional FPS meter inline module
optional lib/vrodos-collision-bvh.bundle.js
optional lib/vrodos-runtime-legacy-postfx.bundle.js
optional lib/vrodos-postprocessing.bundle.js
optional lib/vrodos-takram-atmosphere.bundle.js
optional lib/vrodos-takram-clouds.bundle.js
optional lib/vrodos-runtime-pmndrs-postfx.bundle.js
lib/vrodos-runtime-aframe-components.bundle.js
```

The optional runtime bundle set is selected by `VRodos_Compiler_Runtime_Script_Planner`, not by hardcoded template script tags. PMNDRS, Takram, and collision BVH bundles are generated from root `package.json` and `package-lock.json`. They must use A-Frame's `window.THREE`; compiled scenes must not load a second Three instance.

Current A-Frame master builds expose Three through the `super-three` package alias. Treat that as A-Frame's implementation detail, not as permission to load a separate fork or stock Three copy beside A-Frame. VRodos build-time bundles may be produced from the locked root `three` package, but compiled runtime imports for PMNDRS, Takram, spatial UI, and BVH must resolve to the already-loaded A-Frame `window.THREE` object.

`assets/runtime-build-manifest.json` is the compiled-client chunk source of truth. The build and PHP manifest loader validate:

- missing script files
- script chunks without `src`
- undeclared dependency ids
- duplicate order conflicts
- missing feature coverage declarations

Lazy-loading expectations:

- PMNDRS vendor and PMNDRS runtime load only when PMNDRS post-FX is selected.
- Takram loads only when PMNDRS atmosphere is enabled.
- Takram clouds load only for desktop-like profiles when PMNDRS/Takram atmosphere and authored clouds are enabled. Cloud quality (`low`, `medium`, `high`, or `ultra`) controls the runtime profile, not bundle eligibility.
- Standalone headset stereo PMNDRS keeps Takram clouds disabled even when authored; headset v1 uses the light-source sky/environment path, not Takram CloudsEffect or AerialPerspective relighting.
- Networked components are pruned from single-player output.
- The FPS meter remains an optional inline module.

`VRodos_Compiler_Runtime_Page_Builder` owns the common generated-page path for Master and Simple clients. Master/Simple differences should stay as small strategies around player/network UI, not as duplicated template/DOM/rendering code.

### Runtime lifecycle and disposal

The compiled runtime does not add a second `requestAnimationFrame` render loop. Continuous work stays inside A-Frame component `tick()` handlers or the existing A-Frame render path. The post-FX router controls which engine owns post-processing, while the PMNDRS and legacy helpers continue to integrate with A-Frame's renderer instead of running an independent loop.

Runtime helpers should use `window.VRODOSMaster.RuntimeResources` for resources that need explicit cleanup:

- geometries, materials, textures, and render targets
- PMNDRS composers, passes, and effects
- PMREM targets and scene-probe/HDR environment targets
- event listeners registered by runtime helpers

Removing an object from the scene is not cleanup; obsolete GPU resources still need `dispose()` through the owning lifecycle path.

`vrodos-render-profile` owns shadow compatibility counters, per-light presented-transform caches, terrain depth materials, Takram light objects/shadow targets, celestial-clock state, and light interpolation state. Scene-settings exposes read-only state views. Removal restores only depth-material attachments still owned by the component, preserves authored/replacement materials, cancels presentation refresh frames and 80/240 ms timers, and rejects late lighting promises. Atmosphere removal releases its settings binding and ignores later ticks.

The scene-settings resource registry owns its window/document/scene, chat-button and avatar-dialog listeners, including the scene-loaded callback. Teardown detaches them before removing the rendering owners. PMNDRS composers own attached passes and effects; VRodos explicitly disposes only unattached partial-build resources, removing cloud listeners before composer disposal. Do not dispose the same effect both directly and through its EffectPass.

## 3a. Debug And Profiling Hooks

Use the CDP profiler for repeatable timing and resource captures:

```bash
node scripts/profile-master-client.mjs http://wp.local:5832/Master_Client_766.html --output C:\tmp\vrodos-master-client-after.json
```

Use Spector.js only as debug instrumentation for a single WebGL frame:

```bash
node scripts/profile-master-client.mjs http://wp.local:5832/Master_Client_766.html --disable-fps-meter --spector --spector-output C:\tmp\vrodos-master-client-spector.json
```

For manual captures, append `?vrodos_spector=1` to a compiled client URL. This dynamically loads `https://cdn.jsdelivr.net/npm/spectorjs@0.9.30/dist/spector.bundle.js`, exposes `window.VRODOS_SPECTOR`, and opens Spector's UI. Normal URLs do not load Spector.

Compiled clients also expose `window.VRODOS_COMPILE_DIAGNOSTICS` when generated by the current compiler. Use it to correlate profiler/Spector findings with large assets, duplicate asset URLs, and expensive scene composition.

When comparing frame times, turn the runtime FPS meter off unless the meter itself is under test. The StatsGL path uses GPU queries that show up in Spector captures as query commands and can pollute frame anatomy.

The profiler records renderer CSS size, drawing-buffer size, effective pixel ratio, estimated render pixels, and any runtime pixel-budget decision. To compare fullscreen/high-DPR cost, use an explicit viewport and device scale factor:

```bash
node scripts/profile-master-client.mjs http://wp.local:5832/Master_Client_766.html --disable-fps-meter --viewport 3840x2160 --dpr 2 --output C:\tmp\vrodos-master-client-4k-dpr2.json
```

Compiled desktop runtime applies a render-pixel budget automatically only to the `performance` render-quality profile. `high` keeps the current visual DPR behavior by default, while `?vrodos_dpr_pixel_budget=1650000` can force a desktop profiling override. Immersive WebXR is excluded from this budget path.

### Desktop GPU Diagnostics

A-Frame requests WebGL with `powerPreference: "high-performance"`, but that value is a browser/OS hint rather than an adapter-selection API. VRodos must not create a probe canvas, replace A-Frame's renderer, or claim it can force a discrete GPU. The vendor build verifies that the pinned local A-Frame artifact still contains this request and records the artifact commit and SHA-256 in `assets/runtime-version-manifest.json`.

Compiled desktop clients inspect only A-Frame's live context and expose local diagnostics at `window.VRODOS_RUNTIME_FEATURE_STATE.renderer.gpu` and `.renderer.performance`. The state includes the requested and returned power preference, available masked/unmasked adapter strings, conservative adapter classification, WebGL limits, drawing-buffer/CSS dimensions, and an eight-second frame sample gathered by `vrodos-render-profile`. Adapter strings remain in the page and profiler capture; VRodos does not transmit them or add telemetry.

Sampling starts three seconds after `vrodos-scene-loader-ready`, excludes hidden/loading/immersive-XR periods and invalid deltas, and requires at least 120 valid frames. It does not change DPR, post-processing, clouds, shadows, or the authored quality profile. The desktop routing advisory appears only for confirmed software rendering, integrated-likely rendering with sustained average FPS below 45, or unknown adapter information with the same sustained pressure. Recognized discrete/unified adapters do not receive a routing claim solely because frame rate is low.

For support captures, append `?vrodos_debug_gpu=1` or set `window.VRODOS_DEBUG.gpu = true` before runtime initialization. This logs the GPU/context state and forces the dismissible advisory without enabling the FPS meter. The advisory reports the selected adapter, average FPS, and drawing-buffer resolution, then gives Windows Graphics Settings steps. Dismissal uses `sessionStorage`, so it does not suppress later browser sessions.

Use the read-only GLB audit after a profiler capture to map compile diagnostics back to local asset metadata:

```bash
node scripts/audit-master-client-assets.mjs --profile C:\tmp\vrodos-master-client-no-fps-spector-run.json --output C:\tmp\vrodos-master-client-asset-audit.json --markdown C:\tmp\vrodos-master-client-asset-audit.md
```

The audit parses GLB headers/JSON without rewriting uploads. It estimates unique source triangles, primitive count, material count, compression extensions, and first-action recommendations. Compression automation should generate cached derivatives at upload or compile time; compiled A-Frame pages should load validated Meshopt/Draco/KTX2 derivatives rather than compressing raw GLBs in the browser during page load.

Use profiler resource overrides for compiled-scene derivative trials before changing compiler substitution rules:

```bash
node scripts/profile-master-client.mjs http://wp.local:5832/vrodos-published/projects/766/clients/Master_Client_766.html --disable-fps-meter --resource-override "/vrodos-published/projects/766/media/{content-hash}.glb=C:\tmp\vrodos-master-client-optimized-assets\01-asphalt-injection8-monacoazure-coast.safe-draco.glb" --output C:\tmp\vrodos-master-client-draco-asphalt-override.json
```

`--resource-override` is repeatable. It uses CDP request interception and is intended for one-off derivative validation; production clients should reference validated cached derivative URLs directly.

Prototype optimized derivatives with glTF Transform:

```bash
npm run assets:optimize:prototype -- --audit C:\tmp\vrodos-master-client-asset-audit.json --output-dir C:\tmp\vrodos-master-client-optimized-assets --profile safe-draco --limit 3
```

Derivative prototype profiles:

- `safe-draco`: prune, dedupe, and Draco geometry compression. It preserves source uploads and does not resize textures or simplify geometry.
- `safe-meshopt`: prune, dedupe, and Meshopt geometry compression. It is for comparison until a regenerated compiled client is visually checked with Meshopt decoder wiring.

Current loader caveat: compressed derivatives must not be substituted into compiled pages until the generated client's root `gltf-model` config is present and visual parity is checked with the relevant decoder.

Future admin-panel optimization should be derivative-based: keep the original uploaded asset, generate one or more cached optimized variants, store metadata about size/profile/validation, and let scene compilation choose a validated derivative by render profile.

### Admin Derivative Storage

Asset optimization uses one shared service and immutable Web derivative queue:

- The asset edit screen's `GLB Optimization` metabox provides `Refresh GLB analysis` and `Regenerate Web High derivative`. Both use signed asset-specific admin actions. Analysis refresh updates saved diagnostics without scheduling derivative generation.
- Settings > Assets provides library-level GLB analysis and Web High derivative diagnostics for GLB-referenced assets. Background Jobs shows import/preview/Web preparation progress and failures. The dashboard shows Active Projects without scanning GLBs.
- New or updated `vrodos_asset3d_glb` metadata triggers GLB benefit analysis and stores `_vrodos_asset3d_glb_analysis`. Qualifying sources begin the ordered Web High -> Medium -> Low background family.
- Manual regeneration and compiler preparation use the same `ensure_derivative()` queue. Web recipes apply the selected texture policy, safe Draco and guarded geometry optimization. Uploaded sources stay unchanged.
- Derivatives live in the asset-owned private `assets/{asset_id}/derivatives/{profile}/` directories documented in `documentation/storage-architecture.md`. Metadata lives in `_vrodos_asset3d_glb_derivatives`.
- Permanent asset deletion removes its derivative cache and optimization metadata. Project deletion inherits this cleanup by deleting associated asset posts.
- Compilation prepares and selects validated Web derivatives automatically for the target/profile through the shared asset policy and resource publisher. No manual compile-use switch is required. Required assets are copied into the project's public publication directory.
- Compiler validation owns source/job identity, pipeline version, recipe, texture cap, geometry protection, and file readiness. Existing failure/publication policy remains on the compiler path; the metabox is an inspection and recovery surface.

LOD should follow the same derivative contract: generated alternatives are stored beside the source asset, compile-time scene output chooses them only after explicit opt-in, and runtime switching should be validated with Spector/CDP because LOD targets submitted geometry and repeated pass cost rather than transfer size alone.

### Compressed Asset Decoder Paths

The compiler now writes A-Frame decoder paths onto the root scene:

```html
<a-scene gltf-model="dracoDecoderPath: /wp-content/plugins/VRodos/assets/vendor/three-r185/draco/gltf/; basisTranscoderPath: /wp-content/plugins/VRodos/assets/vendor/three-r185/basis/; meshoptDecoderPath: /wp-content/plugins/VRodos/assets/vendor/three-r185/meshopt/meshopt_decoder.js;">
```

Decoder files are copied by `npm run build:vendor` and recorded in `assets/runtime-version-manifest.json` under `three.decoders`.
Use the browser-global Meshopt decoder file, `meshopt_decoder.js`, in generated clients. A-Frame loads `meshoptDecoderPath` as a classic script, so the ESM `meshopt_decoder.module.js` form is not valid there. The vendor build no longer publishes a `.module.js` compatibility copy; regenerate compiled scenes into the current pipeline instead of relying on older generated-client shims.

A short smoke profile on `Master_Client_766.html` confirmed the generated root scene attribute points at `meshopt_decoder.js` and no longer throws the previous Meshopt `Unexpected token 'export'` / `MeshoptDecoder.ready` errors. For future captures, inspect `scene.gltfModel` in `scripts/profile-master-client.mjs` output to confirm the root scene attribute and decoder globals.

The first compiled-scene safe Draco trial substituted only `asphalt_injection8_-_monacoazure_coast.glb` through `--resource-override`. It reduced transfer/encoded/decoded resource bytes by about `11.2MB`, kept object/material/texture counts unchanged, and produced no loader exceptions. This validates the compressed-geometry loader path, but it does not reduce draw calls or material switches by itself.

### Static Navigation And Collision Runtime

Compiled walkable mode uses a native static player/world collision layer owned by `custom-movement`, not a general rigid-body physics engine.

Authoring and compile contract:

- Geometry-bearing compiled objects are player-collidable by default.
- The editor stores a per-object `compiledCollisionEnabled` flag through the `Collides with player` checkbox.
- Objects with missing collision metadata are treated as non-colliding during compile; the editor checkbox is the source of truth.
- The compiler emits `.vrodos-collider` plus `data-vrodos-collision-*` metadata for enabled geometry sources.
- `Walkable Surfaces` compile as both `.vrodos-navmesh` and `.vrodos-collider`: upward faces feed ground sampling, while steep/vertical faces can block horizontal movement.
- `Collision Proxy` assets compile as hidden collision-only geometry through `vrodos-collider-helper`. New scenes should use the current `collision-proxy` category slug; the old `blocking-obstacles` alias is no longer normalized by the editor/compiler.

Runtime behavior:

- `custom-movement` rebuilds static collision targets when relevant models load, attach, detach, or become dirty.
- `three-mesh-bvh` is bundled into `vrodos-collision-bvh.bundle.js` and exposed as `window.VRODOS_COLLISION_BVH`.
- The runtime patches Three mesh raycasts with BVH acceleration when available. Standalone headset collision requires BVH and fails closed with diagnostics if BVH support is unavailable; desktop can continue with standard Three.js raycasts.
- Desktop and immersive XR use the same navmesh/collider target sets and ground/blocker resolver. Desktop applies navigation by moving the camera rig; immersive XR stores a virtual authored navigation position and transforms the generated `#vrodos-authored-world` container, converting collision query rays and hit points between authored and rendered spaces.
- Grounded movement uses downward navmesh sampling, slope filtering, max-step handling, and a `0.35m` ground-snap distance so ordinary descending stairs remain smooth.
- Space on desktop and A/X on immersive controllers trigger a grounded-only kinematic jump. The fixed runtime profile targets a `0.8m` apex with `12m/s²` gravity, `18m/s` terminal fall speed, and `65%` air control; there is no double jump or general rigid-body physics dependency.
- Drops beyond the ground-snap distance transition to continuous gravity-driven falling, even without movement input. Landing uses swept downward tests so lower walkable steps and platforms cannot be skipped between frames.
- Airborne capsule sweeps use the current foot height, upward sweeps stop the player below ceilings, and only upward slope-valid `Walkable Surface` geometry can become landing ground. Ordinary colliders remain blocking geometry but are not landable.
- Jump/drop entry and every airborne horizontal candidate must retain physical walkable support beneath the capsule footprint inside the collision bounds. The footprint sweep tolerates small center-ray holes in rough meshes, while unsupported exits cannot start an unlandable fall; if previously validated support disappears, vertical motion fails closed to the last grounded position.
- Walkable surfaces with `data-vrodos-walk-behavior="auto"` add rough-terrain support probes around the player footprint only after the direct ground sample fails or detects a small pit. These probes can bridge photogrammetry holes and prefer nearby stable upper support over scan pits, but only when surrounding hits are valid walkable ground.
- Horizontal movement performs multi-height capsule sweep raycasts against blocker meshes before committing a candidate position.
- When a blocker is hit, movement tries axis sliding and rejects the movement if sliding would leave valid walkable ground or hit another blocker.
- For validated `auto` terrain steps/recovery, low riser-height steep hits from the walkable mesh itself can be treated as scan detail so stair risers and pit lips do not snag the capsule. Body/head-height walkable-mesh wall hits and explicit solid/collision-proxy blockers still block.
- Immersive right-stick yaw smooths input by default, using real A-Frame frame delta. Yaw-only authored-world rotation must not clear authored-space ground caches; doing so makes move+yaw pay unnecessary ground sampling and can feel like collision friction.
- Rough-terrain support probing and hole bridging remain internal stability tools. The old nearest-ground recovery teleport is removed; Space/A/X now belong exclusively to jump.
- Fly mode remains non-colliding in v1.

Collision is CPU-side Three.js geometry work. It is independent of the post-processing engine, Takram atmosphere, scene probes, shadow profiles, and material overrides. PMNDRS/Takram settings can change the rendered scene, but they do not change which mesh geometry participates in player blocking.

Performance notes:

- BVH construction has an upfront load-time and memory cost.
- Per-frame collision cost is paid only while movement is being resolved.
- Grounded idle scenes add no jump/gravity raycast loop. Vertical support and clearance queries run only while airborne, beginning a supported drop, or revalidating changed collision geometry.
- Default-collidable high-poly art is the main risk; use `Collision Proxy` assets for cheaper blocker geometry around complex models.
- `scripts/profile-master-client.mjs --nav-profile` reports navmesh and blocker target counts while simulating movement without adding runtime debug UI.
- Historical collision roadmap findings are summarized in `documentation/archive/rendering-history/README.md`.

## 4. Authored Primitive Planes And PBR Surfaces

The editor can create ground directly instead of requiring every walkable surface to come from a GLB. A new primitive plane starts at `100 x 100 m`, is a precise walkable surface with compiled collision enabled, receives shadows, and uses the `authored-pbr` material role. Width and depth are independent authoring properties and may be changed up to the existing bounded scene limits.

### Physical texture scale

`surfaceTileSizeMeters` describes the real-world width and depth represented by one square texture repeat. It defaults to `2 m`. The editor and compiler calculate repeat as:

```text
repeatU = planeWidth / tileSizeMeters
repeatV = planeDepth / tileSizeMeters
```

Changing plane dimensions therefore adds or removes repeats instead of stretching the material. PBR ZIP files normally do not encode a trustworthy physical dimension, so import preserves the plane's current tile size and reports that scale was not detected. The AmbientCG Ground108 package is recognized well enough to show the specific recommendation `Tile size = 1.5 m`, but the importer still leaves that authoring decision to the user.

### PBR ZIP import

`Import PBR ZIP` classifies conventional texture filenames and replaces the plane's complete previous surface in one undoable editor transaction and one scene save. Albedo/base-color is required. The recognized slots are albedo/color/diffuse, normal, roughness, ambient occlusion, metalness, and displacement/height. OpenGL normals win over DirectX normals; when only a DirectX normal exists, VRodos stores `surfaceNormalYSign = -1` and flips the material's normal Y scale without rewriting the image. Manual Upload/Replace/Clear controls remain available for each slot.

The package boundary is deliberately stricter than the server's general upload configuration:

- ZIP size is at most 128 MiB with at most 64 entries.
- Selected maps may total at most 60 MiB; each detected image is at most 10 MiB and 2048 pixels on either axis.
- Accepted image formats are JPEG, PNG, and WebP.
- Unsafe paths, symbolic links, nested ZIP files, corrupt archives, and ambiguous same-priority map candidates are rejected.
- Preview images, package metadata, and unrelated asset files are ignored.
- Accepted maps are stored as scene-owned `surface-textures` attachments. Import failure rolls back newly created attachments and leaves the current plane surface unchanged.

Albedo, normal, roughness, AO, and metalness are active rendering maps. Displacement is imported and retained as authoring metadata with an `Imported - not rendered` status, but it is neither applied to geometry nor published into the compiled material. Keeping the collision and walkable plane flat avoids a visual/collision mismatch until tessellation, displacement bounds, and collision policy are designed together.

### Stochastic anti-tiling

`Break up repetition` is enabled by default when a plane has albedo. Regular Three.js/A-Frame repeat wrapping still establishes physical scale; VRodos then patches the standard material through `onBeforeCompile` with deterministic triangular three-sample stochastic tiling derived from Fabrice Neyret's hexagonal tiling method.

For each fragment, the shader locates a cell in a triangular lattice, derives three UUID-seeded pseudo-random UV offsets, and blends the three texture samples with barycentric weights. `surfaceAntiTilingPatchTiles` controls patch size in texture tiles (`1.25` by default), while `surfaceAntiTilingBlendSharpness` controls transition concentration (`4` by default). Albedo includes mean/variance-style color correction to reduce blend blur and color drift.

The same offsets and blend weights are used coherently for albedo, normal, roughness, AO, and metalness. This preserves PBR-map registration and avoids the directional corridor artifacts produced by the removed low-frequency stripe/macro-variation approach. The seed is derived from the plane UUID, so editor reloads and compiled output are stable. `customProgramCacheKey` keeps Three's shader cache deterministic, and the A-Frame `vrodos-stochastic-tiling` component calls the same shared helper as the editor.

This remains a `MeshStandardMaterial`/A-Frame standard material. Direct and ambient lights, Takram sun/moon lighting, cached shadows, AO, HDR or global Takram PMREM environments, tone mapping, and either compiled post-processing route continue to work normally. The technique keeps one plane mesh and one draw call, but active PBR maps require three texture samples per fragment instead of one. It reduces obvious repetition; it does not make a finite texture mathematically non-repeating.

## 5. Legacy Pipeline

The legacy engine uses a custom `renderer.render` override to render into VRodos-owned targets before the final screen output.

Full legacy path when all effects are active:

```text
Scene render
  -> postProcessingTarget
  -> SAO, optional half-res
  -> SSR, optional half-res
  -> Bloom, optional half-res
  -> Composite shader
  -> TAA, optional full-res ping-pong
  -> Final blit, FXAA if enabled and TAA is off
```

Disabled legacy effects do not allocate their render targets or compile their shader materials.

Quest 2 headset testing on 2026-06-15 showed that this legacy `renderer.render` override is not compatible with real immersive XR presentation: an FXAA-only trial corrupted the stereo framebuffer, causing black-screen/tiled artifacts during head movement. Keep the legacy pipeline as a desktop/inline path. VR Headset should use direct stereo rendering unless a future XR-native post-processing path is built and validated.

The legacy path still uses the `isXRRenderTarget` color-encoding workaround on its main post target so Three applies tone mapping and output color-space conversion when rendering to the target:

```javascript
this.postProcessingTarget = new THREE.WebGLRenderTarget(width, height, targetOptions);
this.postProcessingTarget.isXRRenderTarget = true;
this.postProcessingTarget.texture.colorSpace = THREE.SRGBColorSpace;
```

This behavior is retained for the pinned r185 stack.

## 6. Static Shadows And Shadow Roles

Compiled desktop scenes default to cached static shadow updates through the `scene-settings.shadowUpdateMode` field:

- `static`: render shadow maps on load/reveal and explicit dirty events, then keep `renderer.shadowMap.autoUpdate = false` for steady frames.
- `dynamic`: keep per-frame shadow-map updates for authored scenes that genuinely need moving shadow casters.

Runtime dirty events call `markShadowDirty(reason)` and are flushed through a debounced `flushShadowUpdate()` path. Current dirty sources include model load, delayed scene reveal, resize, material profile changes, photoreal/Takram helper light changes, forced adaptive shadow refits, and desktop fullscreen navigation refits. In static shadow mode, desktop fullscreen movement requests a throttled camera-focused adaptive shadow fit plus a short settle refresh after movement; this keeps `renderer.shadowMap.autoUpdate = false` for steady frames instead of switching the whole scene to dynamic shadows. `?vrodos_debug_shadow_perf=1` shows shadow mode, update count, dirty reason, navigation refresh counts/skips, caster/receiver counts, and shadow-light counts.

The compiler emits semantic shadow roles so runtime profiles can exclude non-visual helpers while keeping visible authored content realistic:

- GLB world/solid geometry: `data-vrodos-shadow-role="caster-receiver"` by default.
- Walkable GLBs expose a placement-owned **Surface Type: Terrain / Building** setting (`walkableSurfaceType`). Terrain remains the default: `receiver` plus `data-vrodos-shadow-receiver-only`, so large ground surfaces receive shadows without self-shadow banding. Building emits `data-vrodos-walkable-type="building"` and defaults to `caster-receiver`, allowing opaque ceilings and walls to block direct sun/moon light. Explicit Shadow Role overrides still win. Buildings retain authored PBR materials under Material Role Auto and do not receive terrain depth offsets. Walking collision is unchanged. Save and recompile after changing the type.
- Image planes, video planes, audio markers, 3D text/POI panels, and POI trigger buttons: `caster-receiver` by default.
- Collision proxies and hidden blockers: `none`.

Receiver-only shadows are an explicit optimization path for surfaces that should not self-cast. Legacy compiled non-navmesh entities that still carry `data-vrodos-shadow-role="receiver"` are upgraded to caster/receivers at runtime unless they also carry `data-vrodos-shadow-receiver-only`.

Point and spot lights only cast shadows when authored to do so. Editor/authored lights keep their PCF shadow intent. Takram sun/moon lights are VRodos-managed PCF shadow sources, but only the dominant celestial source owns the active directional shadow map: sun by day and moon by night. Runtime-injected directional lights tagged with `data-vrodos-photoreal-light`, including `vrodos-pmndrs-horizon-key-light` and `vrodos-photoreal-key-light`, also cast shadows when scene shadows are enabled; their ambient fill does not allocate a shadow map. Constant clear transmission materials (`transmission >= 0.95`, without a transmission map) do not cast opaque shadows or block sun visibility rays. Alpha-cutout and mixed opaque materials retain casting. This approximates clear glass transmission without colored or refractive caustics. Shadow maps block direct light; ambient/IBL fill still requires baked occlusion or lighting for physically accurate interiors.

### Directional shadow precision

Directional celestial/helper lights use an adaptive orthographic shadow-camera fit rather than one scene-wide shadow frustum. The fit is camera-focused for large terrain:

- High shadow quality builds focused terrain bounds about `180` world units around the camera.
- Medium shadow quality builds focused terrain bounds about `120` world units around the camera.
- Large walkable/terrain meshes that contain the camera are intersected with that local box before being unioned into the light fit.
- Whole-scene bounds are a fallback only when a camera-focused fit cannot be built.

This keeps shadow-map texels concentrated near the player and avoids low-angle day/night terrain banding caused by fitting the directional light to an entire large GLB.

Day/night cycle shadows keep runtime-forced `pcf` filtering. The current PMNDRS/Takram shadow softness defaults are:

- High shadow quality: directional `shadow.radius = 2.4`.
- Medium shadow quality: directional `shadow.radius = 1.8`.
- Debug override: `?vrodos_debug_day_night_shadow_radius=VALUE`, clamped to `0..6`.

Root A-Frame `shadow.type` is kept compatible with newer A-Frame master schemas by emitting only `basic` or `pcf`. VRodos still preserves the authored/internal `pcfsoft` shadow intent in `scene-settings.rootShadowType`, but Three r185 renders that intent through `THREE.PCFShadowMap`. Do not reintroduce `pcfsoft` into the A-Frame `shadow` attribute as a way to get soft shadows; it creates schema warnings and can be overwritten by A-Frame's shadow system.

Three r185 PCF shadow receivers use `sampler2DShadow` / `samplerCubeShadow` uniforms and bind `light.shadow.map.depthTexture` with a depth compare function. Any VRodos custom shader that samples scene shadow uniforms must either call Three's `getShadow(...)` helper under PCF or guard raw depth `sampler2D` reads out of the `SHADOWMAP_TYPE_PCF` path.

Takram sun shadows and authored directional shadows use the same contact-shadow profile. Bias remains negative, `normalBias` remains small, and the old hardcoded positive Takram bias values must not be reintroduced.

### Terrain self-shadow stabilization

Large authored terrain can legitimately need to cast shadows from steep peaks while broad walkable slopes must avoid low-angle self-shadow acne. VRodos handles that with a terrain material role plus terrain-specific shadow-map writes:

- `data-vrodos-material-role="terrain-matte"` or walkable/navmesh terrain candidates resolve to the `terrain-matte` role unless the material has strong authored glossy/PBR intent.
- `terrain-matte` materials are forced to `FrontSide`, `metalness = 0`, roughness at least `0.94`, env-map intensity capped at `0.08`, and normal-map scale reduced to `0.22` by default.
- Terrain shadow casting side is `FrontSide`; using backside/null shadow casting caused incorrect peak lighting in high-altitude terrain.
- Self-shadowing terrain receives a custom `MeshDepthMaterial` with polygon offset. Defaults are factor `4`, units `8`.
- The terrain material shader lifts only near-depth directional self-shadow samples. Real mountain-cast hard shadows remain intact, while soft triangle/band patterns from shallow terrain self-shadow are suppressed.

Terrain shadow debug flags:

- `vrodos_debug_disable_terrain_normal_map=1`
- `vrodos_debug_terrain_normal_scale=VALUE`
- `vrodos_debug_disable_terrain_shadow_depth_offset=1`
- `vrodos_debug_terrain_shadow_depth_offset_factor=VALUE`
- `vrodos_debug_terrain_shadow_depth_offset_units=VALUE`
- `vrodos_debug_disable_terrain_soft_shadow_lift=1`
- `vrodos_debug_terrain_soft_shadow_lift_strength=VALUE`
- `vrodos_debug_terrain_soft_shadow_target=VALUE`
- `vrodos_debug_terrain_soft_shadow_gap_start=VALUE`
- `vrodos_debug_terrain_soft_shadow_gap_end=VALUE`

## 7. PMNDRS Pipeline

The PMNDRS engine uses `POSTPROCESSING.EffectComposer` and builds a scene-specific composer lazily on the first valid render frame.

PMNDRS composer ownership is a desktop/inline rendering feature by default. In immersive WebXR, VRodos intentionally bypasses screen-space composer ownership and keeps direct A-Frame stereo rendering unless an explicit Quest-validated experiment proves safe. Super-three includes WebXR/postprocessing helper patches, but they do not by themselves make the full VRodos PMNDRS stack production-safe in stereo XR.

Current PMNDRS ordering:

```text
RenderPass
  -> optional shared full-resolution NormalPass (matching geometry depth/normals)
  -> optional VRodosGTAO pass (AO, denoise, depth-aware composite)
  -> optional standalone Takram sun LensFlareEffect pass
  -> optional atmosphere EffectPass:
       optional Takram CloudsEffect before AerialPerspectiveEffect
       optional Takram AerialPerspectiveEffect for non-Horizon or Horizon aerial-haze path
  -> primary EffectPass:
       optional moon cloud light shafts
       BloomEffect
       selectable ToneMappingEffect
       BrightnessContrastEffect
       HueSaturationEffect
       LUT3DEffect
       VignetteEffect
       NoiseEffect
  -> optional standalone ChromaticAberrationEffect pass
  -> optional standalone SMAAEffect pass
  -> screen
```

Composer multisampling stays enabled with AO when PMNDRS AA mode is `msaa`, WebGL2 supports it, and debug flags have not disabled it. Report applied samples from the composer, rather than assuming the requested Ultra sample count is supported. SMAA remains a separately selected final pass.

Desktop AO uses the locked Three.js `GTAOPass` through `vrodos_gtao_pass.js`, exported as `window.VRODOSAmbientOcclusion` by the existing PMNDRS vendor bundle. It replaces the former native SSAO backend; there is no author-facing algorithm selector or additional package dependency.

- Reuse the cloud-owned `NormalPass` at full resolution and attach one owned float depth texture to that target. GTAO consumes matching depth and normals, independently of resolved MSAA beauty depth, without another scene prepass.
- Unlit glTF may legally omit vertex normals. When the shared normal pass is created, prepare missing geometry normals once; prepare subsequently attached models through owned `model-loaded`/`object3dset` listeners. Keep authored normals, materials, positions, and index order intact. Do not traverse the scene for geometry preparation every frame; normal-pass teardown releases listeners and leaves geometry disposal to its owner.
- The shared pass excludes registered Takram sky/background helper meshes. AO composition leaves the sky untouched, uses depth/normal-aware upsampling, and suppresses AO across silhouette depth breaks to preserve mixed MSAA coverage.
- Keep beauty output full resolution and HDR. GTAO runs before atmosphere, tone mapping, color grading, and the independently selected final SMAA pass.
- `soft`: half-resolution AO, 8 AO/8 denoise samples, intensity 0.65.
- `balanced`: half-resolution AO, 12 AO/12 denoise samples, intensity 1.
- `strong`: 0.75-resolution AO, 20 AO/16 denoise samples, intensity 1.35.
- All presets use a 0.75 m radius. The geometry buffer remains full resolution. AO-off allocates no GTAO resources; clouds may still require their normal pass.
- Composer teardown owns the AO pass. It releases its own targets, noise, and materials, retaining borrowed normal/depth textures and Three's shared fullscreen geometry for their owners. Camera changes update both geometry and AO cameras.
- Runtime diagnostics expose `postProcessing.antialiasing` and `postProcessing.ambientOcclusion`; the debug overlay reports `ao: gtao` or `off`.
- Baked material AO strength and UV selection remain authored across quality tiers, independently of screen-space AO. Standalone immersive rendering keeps native MSAA and no screen-space AO.

See [AO modernization measurements and standalone assessment](documentation/ambient-occlusion-modernization.md) for comparison methodology, limitations, and device-validation status.

The Horizon alpha-cutout overlay copies the composer's resolved scene depth into its own depth attachment before rendering selected meshes. Clear only its color buffer so opaque scene geometry continues to occlude media and foliage. The pass owns its copied depth texture; the composer owns the source depth texture.

Takram LensFlareEffect is intentionally not merged into the primary `EffectPass`. It is a convolution effect, so it runs as its own pass when `pmndrsLensFlareEnabled` is true and the Horizon Takram sun is active. Chromatic aberration also runs as a late standalone convolution pass after Takram/tone/color processing, and SMAA runs as the final standalone pass when enabled.

Takram CloudsEffect is created before AerialPerspectiveEffect when cloud settings are active. When AerialPerspectiveEffect is present, VRodos keeps `cloudsEffect.skipRendering = true`, matching Takram's documented R3F route: CloudsEffect renders its internal cloud buffers, skips direct color-buffer composition, and routes `cloudsEffect.atmosphereOverlay` into AerialPerspectiveEffect for the final cloud overlay. Horizon keeps direct `SkyMaterial.shadowLength` routing disabled because those screen-space shadow buffers can reveal large geometric footprints on the already-rendered Horizon sky. High/ultra desktop cloud light shafts instead use Takram cloud `shadowLength` through a masked AerialPerspective path: a shared NormalPass plus Takram LightingMaskPass reserves layer `30` for authored scene meshes so Aerial `sky`, `sunLight`, and `skyLight` can produce demo-style shafts without double-lighting PBR/media surfaces. Clouds are therefore a PMNDRS/Takram atmospheric composition feature, not separate scene geometry.

Composer lifecycle:

- `RenderPass` stays first.
- Compatible fullscreen effects are merged into the fewest practical `EffectPass` instances; convolution effects stay isolated when PMNDRS cannot merge them safely.
- Clouds and aerial perspective share a separate atmosphere pass before moon shafts, bloom, tone mapping, and color grading. Aerial lookup textures plus cloud shadow, lighting-mask, and light-shaft buffers can otherwise push the fused shader beyond the WebGL2 fragment limit of 16 texture units as those buffers become ready. Keep CloudsEffect and AerialPerspectiveEffect together so cloud buffers update before aerial composition.
- Lighting-mask and Horizon foliage selections wait for the critical scene-loader batch to finish, then refresh once. Later scene mutations are coalesced for 120 ms before refreshing. Production builds keep selection-count messages silent unless Horizon diagnostics are enabled.
- Resize flows through the PMNDRS composer/update helpers instead of direct target mutation.
- Composer, passes, effects, lookup textures, and render targets are disposed through their own lifecycle and the shared runtime resource helper.

## 8. PMNDRS Built-In LUT Looks

PMNDRS LUT v1 uses generated built-in 3D lookup textures. It does not load uploaded `.cube` or `.3dl` assets.

Scene settings:

- `pmndrsLutEnabled`
- `pmndrsLutLook`
- `pmndrsLutStrength`

Supported looks:

- `neutral`
- `warm-film`
- `cool-clarity`
- `cinematic-contrast`
- `soft-fade`

Runtime behavior:

- `LookupTexture.createNeutral(16)` creates the base 16x16x16 LUT.
- VRodos applies deterministic RGB transforms for each look.
- `LUT3DEffect` is inserted after tone mapping and basic color/contrast grading, before vignette, noise, and chromatic aberration.
- Strength is applied through the effect blend opacity.
- LUT failure logs once and falls back to the rest of the PMNDRS pipeline.

## 9. PMNDRS/Takram Atmosphere and Horizon Lighting

Takram controls are author-facing artistic presets today, not full geospatial solar simulation. Horizon scenes use Takram `SkyMaterial` for the sky and the default native sun disk; high/ultra desktop clouds let Takram's accurate phase-function path veil that native disk behind cloud composition, while lower/debug fallback paths can temporarily replace only that disk with the VRodos cloud-driven sun sprite when the projected sun-disk sample is actually covered. A-Frame default lights are disabled for Takram Horizon scenes.

Scene settings:

- `pmndrsToneMappingMode`: `agx`, `reinhard`, `cineon`, `aces-filmic`, or `linear`
- `pmndrsToneMappingExposure`: `0.1` to `5.0`, in `0.1` increments
- `pmndrsLensFlareEnabled`
- `pmndrsCorrectAltitudeEnabled`
- `pmndrsCelestialMode`: `manual` or `preset-time`
- `pmndrsCelestialTimePreset`: `sunrise`, `midday`, `golden-hour`, `sunset`, or `night`
- Existing manual controls remain valid: `pmndrsSunElevationDeg`, `pmndrsSunAzimuthDeg`, and `pmndrsMoonEnabled`
- `pmndrsCloudsEnabled`: opt-in desktop volumetric clouds
- `pmndrsCloudsLightShaftsEnabled`: author request for active celestial cloud shafts: Takram solar shafts by day and restrained VRodos lunar shafts by night; defaults on and does not change cloud quality
- `pmndrsCloudsQuality`: `low`, `medium`, `high`, or `ultra`
- `pmndrsCloudsCoverage`: authored cloudiness `0..1`. Horizon maps it through one shared scale/bias/cap response for every style before assigning Takram `CloudsEffect.coverage`, keeping coverage monotonic while avoiding local-sky saturation.
- `pmndrsCloudsStyle`: `default`, `scattered`, `broken`, `overcast`, or `storm`. Quality still owns raymarch/rendering cost; style selects conservative Takram cloud-layer shape presets.
- `pmndrsCloudsWindEnabled`, `pmndrsCloudsWindSpeed`, `pmndrsCloudsWindDirectionDeg`: author-facing local weather drift controls for desktop clouds.
- `pmndrsAerialPerspectiveEnabled`: authored Aerial Haze toggle. Active clouds require the AerialPerspective composition pass for overlay/shadow routing, so the compile dialog shows it checked/locked while clouds are enabled without treating that as authored cloud shader haze.

Tone mapping, location, local date/time, cloud style, coverage, quality, wind, and the Light Shafts checkbox are the user-facing controls for the atmosphere/cloud setup. Cloud internals such as phase function, multi-scattering octaves, cloud shadow far distance, weather repeat, haze, scattering coefficients, raymarch iteration counts, and cloud shadow routing remain profile-owned runtime choices with diagnostics.

Runtime behavior:

- `manual` preserves the existing sun elevation/azimuth slider behavior.
- `preset-time` resolves the selected time preset through the existing Takram atmosphere look defaults before building local and ECEF sun/moon directions.
- The night preset turns the moon path on through `pmndrsMoonEnabled` unless the author explicitly overrides it in the compile dialog.
- Horizon PMNDRS night uses Takram physical light sources when available, with dim cool moonlight instead of daytime Horizon key-light intensity.
- Direct sun and moon scene lights are gated by local celestial elevation. The sun fades in only above the horizon, and the moon fades in only after it is visibly above the horizon; when either body is below that threshold, its scene light intensity and shadow casting are zero. Sun and moon intensity can crossfade, but only the dominant source casts directional shadows. The sky, stars, indirect fill, and environment behavior can still contribute separately.
- HDR, scene-probe, and Takram-sky env-map intensity is scaled down at night without changing authored material roughness or metalness.
- Horizon uses one PMNDRS/Takram light-source path for local PBR scenes. Because Takram's documented light-source mode approximates sky irradiance at one point and the VRodos local-Horizon path disables Takram ground rendering, VRodos applies a separate sun-elevation-based PBR indirect profile: `SkyLightProbe` plus a low-cost hemisphere sky/ground fill and a small ambient floor. This preserves directional sun/shadow contrast while keeping shadow-side GLB surfaces readable.
- Direct celestial lighting stays separate from the indirect bridge: Takram `SunDirectionalLight` owns sun key light, and the VRodos moon directional light owns night shape when visible. Dynamic day-night underside readability is tuned only through indirect diffuse lighting: `SkyLightProbe`, `HemisphereLight`, tiny `AmbientLight`, and ground bounce color follow a continuous sun-elevation curve with slower smoothing than direct celestial lights so the fill does not step during the cycle.
- The old helper-light debug mode is not exposed as a runtime option. If Takram light-source classes are unavailable, the runtime can use an internal safety fallback only to avoid a black scene.
- Horizon `AerialPerspectiveEffect` is constrained to cloud overlay/haze/transmittance in the baseline PBR path. High/ultra cloud light shafts temporarily enable Aerial `sky`, `sunLight`, and `skyLight` only when the masked Aerial path is ready and the profile/sun/desktop gates pass; authored meshes stay on the Takram/VRodos light-source path through the lighting mask. The Takram `SkyMaterial` remains available for baseline sky ownership and reflections.
- Optional Takram clouds synchronize every frame with the active Takram atmosphere, camera, sun direction, world-to-ECEF matrix, correct-altitude mode, precomputed atmosphere textures, local cloud textures, quality profile, authored coverage, effective coverage diagnostics, Horizon cloud haze ownership, masked Aerial lighting state, and weather-UV projection state.
- The future Takram-vanilla target remains an explicit `post-process-albedo` lighting mode. Historical Takram findings are summarized in `documentation/archive/rendering-history/README.md`.

Takram cloud v1 behavior:

- Desktop inline and desktop fullscreen can render clouds.
- Real immersive WebXR and the standalone `headset` profile skip clouds because clouds depend on the PMNDRS composer path.
- Mobile inline mode skips clouds in v1; immersive headset sessions use the explicit VR policy instead of the generic mobile guard.
- WebGL2 and `Data3DTexture` support are required.
- Runtime uses only local assets under `assets/vendor/takram-clouds/`; generated cloud bundles must not depend on GitHub or `media.githubusercontent.com` at runtime.
- Takram demo/default property audit:

| Property group | Takram demo/default | VRodos v1 policy |
| --- | --- | --- |
| Rendering | `qualityPreset='high'`, `temporalUpscale=true`, high/ultra `shapeDetail=true`, high/ultra `turbulence=true` | Cloud Quality owns these switches; low/medium disable costly detail as documented in runtime diagnostics. |
| Light shafts | Demo uses `Clouds` before `AerialPerspective sky sunLight skyLight` with a normal pass | High/ultra desktop only, through masked Aerial sky lighting and `LightingMaskPass`; low/medium off. |
| Coverage | Takram `coverage=0.3` default, demo examples around `0.4` | Authored `0..1` maps through one shared Horizon `scale + bias + max`; it remains monotonic and visibly affects every style. |
| Weather/shape | `localWeatherRepeat=100`, `localWeatherOffset=0`, `shapeRepeat=0.0003`, `shapeDetailRepeat=0.006`, `turbulenceRepeat=20`, `turbulenceDisplacement=350` | Style presets do not override these fields; wind only changes `localWeatherVelocity`. Non-geospatial Horizon desktop scenes use a VRodos local tangent weather UV projection, while geospatial/global scenes keep Takram's native cube-sphere UV. |
| Layer defaults | r `750/650/0.2`, g `1000/1200/0.2`, b `7500/500/0.003`; `coverageFilterWidth` stays `0.6/0.6/0.5`, `weatherExponent=1`, `shapeAlteringBias=0.35`, density profile `0,0,0.75,0.25` | Default style is exact Takram defaults. Other styles only adjust audited safe layer fields: `altitude`, `height`, `densityScale`, `shapeAmount`, `shapeDetailAmount`, and `shadow`. |
| Validation | Takram `CloudLayer.set()` copies nested density profile values directly | VRodos normalizes every layer before `CloudLayers.set()`, deep-merges density profile defaults, and falls back on non-finite values with diagnostics. |

- Authored coverage remains compatible as `0..1`, and diagnostics report authored/effective coverage plus mapper signature. The shared Horizon mapper is intentionally simple so `0.27`, `0.5`, and high coverage remain visibly distinct for `scattered`, `broken`, `overcast`, and `storm`.
- VRodos Horizon keeps the default style at Takram's documented layer set. Non-default styles are demo-safe layer presets only; they do not alter `densityProfile`, `coverageFilterWidth`, `weatherExponent`, weather repeat/offset, shape repeat, turbulence, scattering, or raymarch internals. Diagnostics report requested/applied layer signatures and profile validation/fallback status.
- VRodos Horizon desktop clouds enable `VRODOS_LOCAL_HORIZON_WEATHER_UV` on Takram cloud and shadow materials. The generated cloud bundle patches Takram's `getGlobeUv()` so local Horizon weather samples a tangent-plane projection derived from the synced world-to-ECEF frame, avoiding the cube-sphere local-weather seams that Takram documents for globe-scale UVs. Geospatial scenes retain the native `cube-sphere` mode.
- Wind animation maps to `CloudsEffect.localWeatherVelocity`. The default enabled state preserves the previous subtle drift; authors can disable it or set speed/direction without touching cloud lighting, shadow routing, or coverage mapping.
- The Aerial Haze UI toggle controls the authored `AerialPerspectiveEffect` composition path. Clouds still force that composition pass at runtime because their overlay/shadow outputs are routed through it; the Takram cloud shader haze toggle is an internal runtime option and is disabled separately for Horizon.
- High/ultra desktop profiles generate Takram cloud shadow-length only when `pmndrsCloudsLightShaftsEnabled` is requested, independently of Aerial consumer readiness and authored coverage, matching the upstream demo lifecycle. The resulting output routes through `AerialPerspectiveEffect` when the masked Aerial path is ready, the sun is above the horizon, and the renderer is non-XR desktop. The shared cloud-owned `NormalPass` must survive later GTAO setup and be reused by GTAO when enabled. The paired AerialPerspective cloud `shadow` buffer is cleared whenever `shadowLength` is cleared, so author-disabled and below-horizon/day-night frames cannot carry a stale screen-space cloud-shadow buffer. Horizon keeps direct `SkyMaterial.shadowLength` routing disabled because Takram's screen-space shadow-length texture can reveal a delayed rectangular footprint on the already-rendered Horizon sky during day/night motion. Do not draw the sun or lens flare above clouds as a separate ordering hack.
- Because VRodos uses Takram's documented light-source path for PBR materials, active daytime clouds also drive a CPU-only sun-occlusion bridge on `SunDirectionalLight`, `SkyLightProbe`, hemisphere fill, ambient bounce, reflection intensity, direct sun shadow opacity/softness, Takram lens flare, and the visible desktop sun disk. The bridge combines authored cloud coverage with a desktop Horizon sample of Takram cloud opacity around the projected visible sun disk, so a cloud crossing the sun can dim the next rendered frames without adding a projected cloud-shadow pass. High and ultra profiles mirror Takram's Basic demo more closely by enabling accurate cloud phase, multi-scattering, long cloud shadow distance, and masked Aerial post-process shafting; diagnostics report `cloudLightShaftsMode=masked-aerial-sky` when that path is active. For very dense sampled disk cover, VRodos hides only the native `SkyMaterial.sun` disk while leaving Takram cloud phase scattering active; diagnostics report `cloudSkySunDiskMode=takram-phase-muted` and `cloudSkySunDiskNativeHidden=true`. The older public-`sun`-flag plus VRodos sprite bridge remains a fallback for lower/debug paths. It does not patch Takram's sky shader. It keeps mesh shadows casting, reduces their contrast by dimming direct sun and moderately lowering `shadow.intensity`, and increases shadow radius under heavy occlusion without making shadows weightless. It is horizon-gated and reports `sun-below-horizon` when the sun direct light is off.
- At night the same projected-disk sampler targets the visible moon. Its smoothed occlusion state attenuates the moon disc and halo before cloud composition, moon directional light, indirect fill, reflection intensity, and moon-shadow opacity while increasing shadow softness under dense cover. When clouds hide a bright moon, part of the global moon-driven star suppression is restored; the existing per-pixel cloud overlay continues to obscure stars spatially. The moon bridge is gated by moon enablement, phase illumination, elevation, and nighttime state, and stale disk samples expire rather than indefinitely dimming the moon.
- High/ultra desktop Horizon scenes prepare a first-party PMNDRS lunar shaft effect whenever eligible clouds and Light Shafts are configured, allowing day/night cycling to activate it without rebuilding the composer. It reuses the existing Takram cloud alpha buffer for subtle cool silver linings and radial moonbeams under partial cover; it performs no second volumetric cloud raymarch. Clear sky, overcast, new/below-horizon moon, daytime, disabled shafts, low/medium quality, and XR all fade or skip the effect with diagnostics.
- Takram cloud temporal upscaling stays enabled by default. It renders clouds through Takram's lower-cost temporal path; use `?vrodos_debug_disable_pmndrs_cloud_temporal_upscale=1` only for visual comparison because full-resolution cloud raymarching is expensive.
- High and ultra cloud profiles enable Takram `CloudsEffect.lightShafts` only when `pmndrsCloudsLightShaftsEnabled` is authored on, clouds are active, the sun is above the horizon, and the renderer is non-XR desktop. Buffer generation does not wait for Aerial/mask readiness and does not use a coverage threshold; routing still waits for the masked Aerial sky path. At night the same authored checkbox controls the first-party lunar alpha-buffer effect described above. Unchecking the build-dialog control skips both celestial shaft paths without disabling clouds or their lighting bridges. Low and medium report `profile-disabled`; night/below-horizon scenes clear solar cloud `shadowLength` routing while the lunar path reports its own active/skipped reason. `?vrodos_debug_disable_pmndrs_cloud_light_shafts=1` remains available for solar comparison.
- Takram `LensFlareEffect` keeps its standalone pass, but its intensity is multiplied by both the cloud bridge factor and the existing scene/sun occlusion behavior.
- PMNDRS `GodRaysEffect` is not part of this cloud bridge. In the current path it would not automatically see Takram volumetric clouds because they are rendered through Takram cloud buffers rather than normal scene geometry/depth; cloud-aware rays remain a separate Takram `CloudsEffect.lightShafts` or custom-bridge implementation.
- Cloud effect construction is fail-closed. Missing assets, missing bundle globals, missing WebGL2/3D texture support, disabled PMNDRS composer, and immersive XR each emit a diagnostic skip reason.

Takram cloud integration lessons:

- Treat repeated visual failures against an external demo as an integration audit, not a tuning exercise. The cube/rectangle clouds were caused by exposing Takram's documented cube-sphere local-weather UV seams in local Horizon scenes; changing densities, layer heights, or coverage could hide symptoms but could not fix the projection.
- Compare four sources before changing behavior: upstream README caveats, upstream story/demo source, the packaged build code actually bundled in VRodos, and our runtime data flow. For this fix, the decisive path was `getGlobeUv(position) -> getCubeSphereUv(position) -> sampleWeather(...)` in Takram's shared cloud shader.
- Keep upstream behavior for contexts where it is correct. VRodos only switches to local tangent UVs for non-geospatial desktop Horizon clouds; geospatial/global scenes continue using Takram's cube-sphere projection.
- Patch external library shader code only through deterministic build tooling. `scripts/build/vendor-patches.mjs` injects the local tangent helper, `npm run build:vendor` regenerates `vrodos-takram-clouds.bundle.js`, and `scripts/test-takram-cloud-profile-safety.mjs` asserts the generated bundle still contains the patch.
- Every material/pass that samples the patched shader path must get the same define. Takram cloud color, cloud shadow, sun-occlusion, and light-shaft routing depend on cloud and shadow materials sharing the same weather UV mode.
- Diagnostics are part of the fix, not cleanup. `cloudWeatherUvMode`, `cloudWeatherUvPatchApplied`, `cloudWorldToEcefFrame`, `cloudCoverageMapperShared`, and the cloud UV debug flags make the runtime state testable without adding public author controls.

Cloud performance profiles follow Takram's documented presets, with VRodos profile overlays:

| VRodos setting | Takram preset | Resolution scale | Temporal upscale | Shape detail | Turbulence | Haze | Accurate phase | Cloud shadow far | Notes |
| --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- |
| `low` | `low` | `0.62` | on | off | off | Horizon off | off | `farScale=0.25` | Conservative desktop baseline; Takram default layers |
| `medium` | `medium` | `0.82` | on | on | off | Horizon off | off | `farScale=0.25` | Balanced preview profile; Takram default layers |
| `high` | `high` | `1.0` | on | on | on | Horizon off | on | `maxFar=100000` | Basic-demo-aligned phase profile with default layers |
| `ultra` | `ultra` | `1.0` | on | on | on | Horizon off | on | `maxFar=100000` | Reference phase profile using Takram ultra shadow/raymarch settings and default layers |

Light shafts are reserved for high/ultra desktop profiles because they are a documented cloud visual feature with extra GPU cost. Horizon uses the masked Aerial sky path instead of the older debug-only shadow-length route. The `Haze` column means Takram cloud haze is still a profile feature, but Horizon mode disables it at runtime because SkyMaterial/AerialPerspective already own sky haze there. Accurate phase is enabled only on high/ultra because it is the cloud/sun visual quality path we want authors to use when evaluating final desktop output.

Cloud style presets are intentionally separate from quality. Quality controls Takram preset, resolution scale, temporal upscaling, turbulence, accurate phase, and shadow far limits. Style controls the layer profile reported through diagnostics as `layerProfile`: `takram-default`, `style-scattered`, `style-broken`, `style-overcast`, or `style-storm`.

## 10. Shadow-Aware Lighting And Reflections

Compiled scenes share lighting-participation rules from `vrodos_shadow_runtime.js` across shadow and material profiles, assembled by `vrodos_quality_profiles.js`, with material shader hooks from `vrodos_master_rendering.js`.

Scene settings:

- `reflectionsEnabled`: global reflections switch. When off, runtime environment reflections and direct material specular/glint contribution are suppressed.
- `reflectionProfile`: intensity shaping for enabled reflections: `soft`, `balanced`, or `enhanced`.
- `reflectionSource`: `hdr`, `takram-sky`, or `scene-probe`; the effective source becomes `none` when its required source is unavailable or global reflections are disabled.
- `sceneProbeUpdateMode`: scene-probe capture cadence. `static` captures after load/settle and does not refresh from player movement; `slow-dynamic` allows rare refreshes after substantial movement or yaw changes.
- `sceneProbeResolution`: scene-probe cubemap size: `64`, `128`, or `256`. Default is `128`.
- `reflectionOcclusionMode`: `auto`, `off`, or `strong`; controls shadow-based direct-sun glint/specular attenuation.

Lighting participation:

- Visible compiled world meshes cast and receive shadows by default when `shadowQuality` is not `off`.
- Image assets, video display planes, POI link objects, POI image/text trigger objects, and visible POI image/text panel surfaces participate like decoration meshes for shadow casting. Only actual flat image/video display surfaces get the media readability material treatment; POI trigger GLBs stay on normal scene lighting.
- Hidden navmesh helper materials, camera-attached UI, skies, avatars, helper lights, and debug objects are excluded.
- Walkable/navmesh world surfaces receive shadows but do not cast by default, preventing large shallow terrain self-shadow banding. Visible architecture, media, POIs, and props still cast by default.
- Directional Takram/helper sun lights receive an adaptive orthographic shadow-camera fit around nearby world bounds and the current camera region.

Research TODO: `steep-face shadow proxy`. The current runtime can stabilize authored terrain that is allowed to self-cast, but compiler-generated terrain splitting may still be useful later. The likely approach is to generate a shadow-only proxy from steep navmesh faces while keeping shallow walkable ground receiver-only. This should be profiled separately before becoming default behavior.

Reflection/glint handling:

- Standard, Physical, and Phong materials get a runtime shader hook when shadow-aware reflections or global reflection suppression is active.
- Direct specular, indirect specular, clearcoat, sheen, and bright glint output are multiplied by a shadow-aware specular factor.
- This is separate from SSR. In PMNDRS scenes, a bright road glint with `reflection=none` is direct sun/specular energy, so the shader hook is what suppresses it under a blocker.
- `terrain-matte` skips the reflection-shadow shader patch because its own matte material caps and terrain soft-shadow patch are the safer stabilization path for large ground meshes.
- In immersive XR the custom shadow-aware reflection attenuation is disabled and the runtime keeps the safer scene-owned fallback behavior.

Emissive/readability handling:

- GLBs with an embedded punctual-light intensity of at least 1,000 are normalized as a rig when loaded in the asset preview, scene editor, and compiled client. The shared policy limits total embedded-light intensity to 1,200, each local light to 200, and each directional light to 2.5. Ordinary rigs, including the ASTRA Music Store, keep their authored intensities; the source GLB and derivative files remain unchanged.

- Authored `material.emissive` and `material.emissiveIntensity` values are serialized by the compiler and reapplied by runtime material enhancement.
- Emissive maps are texture-quality managed like base color maps.
- High-quality PBR materials with an emissive map get a small readability floor of `emissiveIntensity >= 1.05` unless an authored override is present.
- Flat readable media surfaces map the visible texture into `emissiveMap`, set white emissive color, and keep `emissiveIntensity >= 0.8` so image/video content remains legible under changing day/night light.
- Shadow-receiver terrain/material overrides cap emissive intensity to `0.08` so terrain does not glow and fake away real shadow contrast.
- Emissive material output is not a scene light. It does not illuminate neighboring GLBs, does not cast shadows, and should not be used as a substitute for the Takram sun/moon/direct/indirect lighting pipeline.

Diagnostics:

- Compiled PMNDRS Horizon scenes emit one default startup state line with the active engine, owner, reflection source, reflection occlusion mode, shadow quality, celestial preset, sun direction, exposure, tone mapping, lens flare, light source, cloud state, and cloud sun-occlusion state. When active clouds initialize, a separate `PMNDRS cloud lighting` line reports coverage, haze state, light shafts, and the cloud sun-occlusion reason/factors.
- Use `?vrodos_debug_pmndrs_horizon=1` for repeated debug-level diagnostic lines when the diagnostic signature changes.
- Use `?vrodos_debug_pmndrs_horizon_verbose=1` for info-level diagnostic lines.
- Expanded diagnostic fields include `shadowCasters`, `shadowReceivers`, `shadowReceiverOnly`, `dirShadowLights`, `fittedDirLights`, and `shadowFit`.
- PMNDRS cloud diagnostics include `cloudsActive`, `cloudsSkippedReason`, quality/profile/weather/coverage fields, the existing solar sampling and light-shaft fields, and lunar fields including `cloudMoonDiskOcclusion`, `cloudMoonDiskSampleReason`, `cloudMoonDiskSampleAgeMs`, `cloudMoonOcclusionStrength`, `cloudMoonDirectFactor`, `cloudMoonIndirectFactor`, `cloudMoonReflectionFactor`, `cloudMoonShadowIntensityFactor`, `cloudMoonShadowRadiusScale`, `cloudMoonDiscVisibility`, `cloudMoonStarRecoveryFactor`, `cloudMoonShaftsPrepared`, `cloudMoonShaftsActive`, `cloudMoonShaftsStrength`, `cloudMoonShaftsSkippedReason`, and `cloudCelestialShadowOwner`. Texture readiness/counts and XR skip state remain exposed.

Debug query flags:

- `vrodos_debug_disable_fps_meter=1`: prevents StatsGL/FPS meter initialization before it can wrap `renderer.render`; use for timing captures.
- `vrodos_debug_disable_pmndrs_cloud_moon_interaction=1`: disables moon sampling, lunar attenuation/star recovery, and lunar shafts for A/B comparison while leaving daytime cloud/sun behavior unchanged.
- `vrodos_debug_shadow_perf=1`: shows static-shadow mode, `autoUpdate`, dirty reason, shadow update count, caster/receiver counts, and shadow-light counts.
- `vrodos_debug_dynamic_shadows=1`: forces dynamic shadow-map updates for comparison against cached static shadows.
- `vrodos_debug_disable_shadows=1`: disables shadows to isolate total shadow cost.
- `vrodos_debug_day_night_shadow_radius=VALUE`: overrides directional day/night PCF shadow softness for sun/helper lights.
- `vrodos_debug_disable_terrain_shadow_depth_offset=1`: disables terrain custom depth-material polygon offset.
- `vrodos_debug_terrain_shadow_depth_offset_factor=VALUE`: overrides terrain depth polygon offset factor.
- `vrodos_debug_terrain_shadow_depth_offset_units=VALUE`: overrides terrain depth polygon offset units.
- `vrodos_debug_disable_terrain_soft_shadow_lift=1`: disables the terrain shader lift that suppresses shallow self-shadow bands.
- `vrodos_debug_terrain_soft_shadow_lift_strength=VALUE`: scales terrain soft-shadow lift strength.
- `vrodos_debug_terrain_soft_shadow_target=VALUE`: adjusts the target visibility for lifted terrain self-shadow samples.
- `vrodos_debug_terrain_soft_shadow_gap_start=VALUE`: adjusts the near-depth terrain self-shadow mask start.
- `vrodos_debug_terrain_soft_shadow_gap_end=VALUE`: adjusts the near-depth terrain self-shadow mask end.
- `vrodos_debug_pmndrs_horizon=1`: logs PMNDRS/Takram horizon diagnostics when the diagnostic signature changes.
- `vrodos_debug_pmndrs_horizon_verbose=1`: logs verbose PMNDRS/Takram horizon diagnostics.
- `vrodos_debug_enable_pmndrs_horizon_aerial=1`: enables the experimental Horizon aerial perspective path for visual checks.
- `vrodos_debug_disable_pmndrs_sun=1`: hides the PMNDRS/Takram visible sun helper path for sun/flare isolation, including the desktop cloud sun-disk sprite.
- `vrodos_debug_show_pmndrs_cloud_uv=1`: shows Takram cloud weather UVs for projection diagnostics.
- `vrodos_debug_disable_pmndrs_cloud_local_weather_uv=1`: forces native Takram cube-sphere weather UVs in Horizon desktop scenes for A/B comparison.
- `vrodos_debug_force_pmndrs_cloud_local_weather_uv=1`: forces the VRodos local tangent weather UV define for shader validation.
- `vrodos_debug_disable_pmndrs_composer=1`: bypasses the PMNDRS composer.
- `vrodos_debug_disable_pmndrs_ao=1`: disables PMNDRS AO.
- `vrodos_debug_disable_pmndrs_aa=1`: disables PMNDRS AA selection.
- `vrodos_debug_disable_pmndrs_smaa=1`: disables SMAA specifically.
- `vrodos_debug_disable_pmndrs_msaa=1`: disables MSAA specifically.
- `vrodos_debug_pmndrs_aa=1`: shows the PMNDRS AA debug overlay.
- `vrodos_debug_disable_pmndrs_lens_flare=1`: disables Takram/PMNDRS lens flare.
- `vrodos_debug_cast_flat_media_shadows=1`: forces flat media shadow casting for older scenes or scene settings where it was disabled. New compiled scenes cast flat media shadows by default.
- `vrodos_spector=1`: enables the runtime Spector capture hook when the Spector debug helper is present. Prefer `scripts/profile-master-client.mjs --spector` for repeatable captures.

## 11. Legacy Effect Notes

### TAA

Legacy TAA uses a 16-sample Halton jitter sequence, same-UV history sampling, Catmull-Rom history reconstruction, and neighborhood clipping. FXAA is skipped when TAA is active.

### SSR

Legacy SSR is half-resolution screen-space ray marching using the shared depth texture from the main render target. PMNDRS does not currently support SSR; scenes that require SSR should stay on `legacy`.

### SAO

Legacy SAO is half-resolution, depth-only ambient occlusion with bilateral blur and optional adaptive half-rate updates under low FPS.

## 12. HDR, Takram Sky, And Scene-Probe Environment Maps

### Uploaded HDRI backgrounds

For **HDRI**, the editor and compiled client share [the sky shader and EXR loader](scripts/build/entries/hdri.mjs). The sphere uses the rotation portion of each eye’s model-view matrix and projects at the far plane. It samples the equirectangular panorama directly, avoiding a full-size cubemap. Sky exposure multiplies linear radiance by `2^EV` before tone mapping. The sky is excluded from picking and the normal pass.

When **Use for lighting & reflections** and **Global Reflections** are enabled, the existing reflection path filters the smaller EXR through Three.js PMREM. The sky and environment share horizontal rotation. Lighting intensity affects the environment independently of visible exposure. With panorama lighting disabled, the configured reflection policy applies. The panorama supplies no directional light or shadow map.

See [HDRI playback sizes](documentation/hdri-backgrounds.md#playback-sizes) and [compiler selection](documentation/compiler-architecture.md#hdri-backgrounds). HDRI scenes skip the procedural atmosphere and clouds described in section 9.

### Built-in environments and probes

HDR environment presets are loaded through the runtime HDR loader and processed through `PMREMGenerator` for `scene.environment` and PBR material `envMap`.

Current presets:

- `studio`
- `quarry`
- `venice`

`takram-sky` is the dynamic-sky-compatible global environment option. After the Takram sky textures are ready, VRodos captures the active sky once, filters it through PMREM, and reuses that one environment for scene PBR materials. The capture is once per environment-target lifetime: it may run again after the target is explicitly cleared or recreated, but there is no timer, movement threshold, day/night polling, or periodic cube-camera refresh. Takram's visible sky, clouds, celestial lights, shadows, and exposure may continue changing without rebuilding this environment. This global rule avoids recurring six-face cube captures and PMREM filtering spikes during play.

Scene probe capture is an alternate environment source when render quality and presentation mode allow it. It is disabled on mobile and immersive VR, and it still requires high render quality.

Scene-probe capture is intentionally smooth-first by default:

- `sceneProbeUpdateMode=static` captures once after scene/model settle and then keeps that PMREM environment stable during camera/player movement.
- `sceneProbeUpdateMode=slow-dynamic` refreshes only after a larger anchor movement threshold, a larger yaw threshold, and a multi-second cooldown.
- `sceneProbeResolution=128` is the default cubemap size. `64` is available for heavier scenes, and `256` is available for sharper reflections on stronger machines.

If `reflectionsEnabled` is off, `getEffectiveReflectionSource()` returns `none`, scene environment maps are cleared, material `envMapIntensity` becomes zero, and direct specular/glint output is suppressed by the material shader hook.

## 13. Version Source of Truth

- Root `package.json` and `package-lock.json` define runtime package intent.
- `npm run build:vendor` generates `assets/runtime-version-manifest.json`.
- `npm run build:runtime` generates the compiled-scene runtime bundles, the browser settings-contract script from `assets/runtime-settings-contract.json`, and validates/writes `assets/runtime-build-manifest.json`.
- `assets/runtime-build-manifest.json` defines compiled runtime chunks, dependency order, lazy feature coverage, and generated script URLs consumed by `VRodos_Compiler_Runtime_Script_Planner`.
- `VRodos_Render_Runtime_Manager` reads the generated manifest for A-Frame, Three, PMNDRS, Takram, and collision BVH metadata.
- The current live vendor bundle is Three.js r185.
- The classic compiled A-Frame runtime must not load a second Three instance. VRodos follows A-Frame's `super-three@0.185.0` substrate rather than a VRodos-only Three fork.
- WebGPU remains an experimental renderer mode after r185, with separate validation for PMNDRS post-processing, GLSL/onBeforeCompile material hooks, Takram integration, and XR behavior.

## 14. Roadmap Ownership

This file records current rendering behavior. Desktop acceptance and rendering research live only in `documentation/compiled-desktop-roadmap.md`; standalone headset, immersive experiments, and PC VR hardware validation live only in `documentation/compiled-headset-roadmap.md`.

## References

- `documentation/compiled-desktop-roadmap.md` - active desktop acceptance, performance, asset, collision, and rendering research backlog.
- `documentation/compiled-headset-roadmap.md` - standalone headset policy and device validation plus PC VR hardware validation.
- `documentation/vrodos-compiled-scene-framework-integration.md` - A-Frame/Three ownership, lazy feature chunks, WebXR lifecycle, and immersive spatial UI.
- `documentation/archive/rendering-history/README.md` - consolidated historical rendering, performance, Takram, collision, and VR-platform findings.
