# Rendering and navigation

The [compiler](compiler.md) selects the concrete runtime profile and lazy chunks. The editor uses direct WebGL. This guide covers published A-Frame clients. Paths below are relative to `assets/js/runtime/master/` unless they start at the plugin root.

[Profiles](#profiles) · [Effects](#effects) · [Lighting](#lighting-and-shadows) · [Reflections](#environments-and-reflections) · [Navigation](#navigation-and-collision) · [Diagnostics](#diagnostics)

## Profiles

| Desktop slot | Pixel budget | Effect defaults |
| --- | --- | --- |
| Custom | DPR up to 1.5 | Exact authored settings |
| Low | 3.7 MP, DPR up to 1 | Static Medium shadows, Medium SMAA, Soft AO, Balanced atmosphere, clouds off |
| Medium | 5 MP, DPR up to 1.25 | Static Medium shadows, High SMAA, Soft AO, Quality atmosphere, Low clouds if enabled |
| High | DPR up to 2 | Dynamic High shadows, Ultra SMAA, High clouds, Cinematic atmosphere and enhanced reflections when enabled |

`vrodos_hardware_capabilities.js` selects the Adaptive tier before expensive loads, applying query and saved overrides before hardware ranking. The settled FPS sample may recommend a reload. Wait for player acceptance. Custom bypasses the probe and recommendations. Keep Low ≤ Medium ≤ High. Shared artistic changes leave tier badges alone. Only deviations from the saved baseline move a tier from `Default` to `Modified`.

The [desktop presets](../../assets/desktop-performance-profiles.json) limit performance-sensitive fields. Low and Medium cannot turn on effects disabled in Custom or High. They omit shafts and heavy effects. Test the enabled effects for compositor eligibility even below High quality. The [asset recipes](asset-optimization.md) determine GLB selection separately.

Inline desktop and fullscreen use the same path. Test `renderer.xr.isPresenting` to distinguish immersive WebXR from A-Frame fullscreen. PC VR keeps the desktop-like rendering path and shares the desktop HDRI resolution. Standalone policy applies in the browser tab and in VR, with different output paths.

### Standalone headset

- Fix High rendering, quality Takram atmosphere when selected, ACES Filmic, PMNDRS AA `none`, scale 1.0 and foveation 0.5. Object quality, sky time and exposure remain author choices.
- Inline mode retains eligible composer effects. Immersive mode draws directly to the native MSAA layer with baked material AO. Draw Takram sky after opaque geometry, then stars. Apply ACES/sRGB only during direct draws. Restore unlit material overrides on exit.
- `postProcessing.nativeHeadset` and owner `native-headset` identify presentation. `vrHeadsetStereoPostFxEnabled` enables the integration. A forced stereo composer is for debugging only.
- Keep PMNDRS vendor classes available to Takram even with post-FX off. Skip the composer adapter, clouds, scene probes, Takram sky capture and native WebXR layers. Keep authored ground. A smaller source-only bundle previously broke the sky on device.
- Cap directional shadows at 1024, point and spot at 512, and anisotropy at 8×. Use ordinary PBR tiling on planes to avoid right-eye flicker. Retain the same maps, repeats and collisions.
- Approximate transmissive glass with one alpha-blended PBR pass, zero transmission and thickness, and depth writes off. Preserve authored tint, maps and reflections. Keep clear glass out of shadow and sun blockers. Desktop and PC VR retain transmission.

## Runtime ownership

The compiled `scene-settings` attribute remains the compatibility data contract. Runtime behavior is split into focused A-Frame components registered before `<a-scene>`:

- `vrodos-render-profile`: renderer quality, static/dynamic shadows, adaptive shadow fit, and FPS updates.
- `vrodos-postfx-router`: legacy vs PMNDRS ownership and composer enable/disable routing.
- `vrodos-atmosphere`: owns atmosphere resource state, precomputed generator lifecycle, deferred visual refreshes, and auxiliary sun/haze/gradient/overlay teardown; coordinates Takram sky/sun/moon and day-night ticks through scene-settings.
- `vrodos-reflections`: HDR environment maps, scene-probe capture, and one-time Takram-sky PMREM capture.

`scene-settings` still owns schema parsing, compatibility helpers, and existing public methods used by those components.

The [lifecycle rules](architecture.md#runtime-lifecycle) apply to every component. `vrodos_quality_profiles.js` assembles these helpers. Keep caches with their owners and expose read-only views through scene settings.

| Helper | Responsibility |
| --- | --- |
| `vrodos_render_quality.js` and `vrodos_master_rendering.js` | Quality traversal, reflection intensity, texture utilities and shader hooks |
| `vrodos_shadow_runtime.js` | Roles, adaptive fit, depth materials, dirty events and diagnostics |
| `vrodos_atmosphere_visuals.js` | Sky, stars, moon, overlays, reveal and environment handoff |
| `vrodos_gradient_sky.js` and `vrodos_sun_sprite.js` | Lights-only gradient, sprite and haze textures |
| `vrodos_sun_occlusion.js` and `vrodos_cloud_occlusion.js` | Geometry visibility, cloud attenuation, smoothing and star recovery |
| `vrodos_celestial_lighting.js` | Exposure, horizon gates, indirect fill and Takram light synchronization |
| `vrodos_scene_probe.js` | Environment capture and probe refresh methods |

- Texture quality refreshes compare effective sampler/color settings before marking an upload and deduplicate shared textures within a material-profile refresh. Material uniforms/value changes do not invalidate shader programs; shader patches, map attachments, side, and dithering changes retain their required invalidation.
- `vrodos-render-profile.atmosphereConfigCache` owns normalized atmosphere configuration and reusable celestial vectors/matrices. The existing `getPmndrsAtmosphereConfig()` facade invalidates settings/presentation inputs synchronously and shares one changing celestial state per scene frame. Lighting calibration and star rotation caches must be invalidated with that state. Do not retain a configuration as an immutable historical snapshot.
- `vrodos-atmosphere.normalPassExclusions` owns background-object membership. Visual creation/suppression registers objects, detachment unregisters them, and teardown clears references. The normal-pass wrapper iterates that collection and restores prior visibility in `finally`; never restore a full-scene traversal to this pass.

<details>
<summary>Scheduling, invalidation and teardown</summary>

`vrodos-render-profile` owns FPS meter state, deferred stats-module enablement, meter disposal, the coalesced quality-refresh timer/model-settle flag, shadow-flush frame/timer scheduling, and navigation shadow-settle scheduling/cancellation. Scene-settings keeps the `queueQualityRefresh()` and `queueShadowFlush()` facades; owner removal cancels and invalidates pending refreshes using each handle's owning scheduler. Navigation settle replacement and explicit cancellation also invalidate queued callbacks. The owner's `shadowState` holds shadow dirty/refresh state, navigation-refresh diagnostics/throttling, adaptive-fit timestamps/center, and cached camera positions; scene-settings exposes read-only field views. Helpers write owner state, and delayed adaptive-fit callbacks must reject removed/replaced owners. Navigation eligibility/refresh policy remains in the shadow helpers. Scene-settings keeps request/debug policy and delegate methods; `fpsStats`, `fpsStatsRoot`, and `fpsStatsPending` are read-only owner views after binding. Keep the releasable stats-gl render wrapper: removal must stop profiling through retained composer references without overwriting a newer render owner. Scene-settings removes the component after composer shutdown.

`vrodos-reflections` owns HDR request identity/status, reflection render targets and generators, the cube camera, capture timing/vectors, and reflection-specific smoothing state. `vrodos_scene_probe.js` supplies owner methods and scene-settings delegates; compatibility fields are read-only views. Route refreshes through those methods instead of assigning settings scratch fields. Component removal invalidates HDR callbacks, releases reflection resources and its settings reference, and clears its installed scene environment; stale callbacks must not publish into a replacement owner. Material traversal, shared scene-query caches, and quality-refresh listeners remain on scene-settings.

- Atmosphere visual assembly lives in `assets/js/runtime/master/vrodos_atmosphere_visuals.js`: sky/stars/Moon, cloud sun disk, sun/haze sprites, direct-sky calibration/reveal, and legacy environment handoff. `VRODOSMaster.AtmosphereVisuals.create` receives explicit lighting/cloud/shadow/host interfaces. Quality profiles retains configuration/profile selection and orchestration; visual callbacks from lighting/shadow resolve after assembly. `vrodos-atmosphere` in `vrodos_runtime_pipeline.component.js` owns resource state, precomputed generators, and deferred visual refreshes. Scene-settings `_pmndrsAtmosphereState` is a read-only owner view; do not assign it or add a second resource owner. Component removal cancels refreshes and invalidates late precompute results.
- Legacy-sky cleanup invalidation belongs to `vrodos-atmosphere`. Reuse its dirty flag and scene/model/environment event hooks; do not restore a legacy-sky DOM search or full-scene suppression traversal on every stable PMNDRS frame. Keep initial and deferred environment handoff cleanup.
- Sun sprite/haze texture generation and horizon sun presentation presets live in `assets/js/runtime/master/vrodos_sun_sprite.js`. Atmosphere visuals receives the required `VRODOSMaster.SunSprite` API through assembly; texture cache fields remain on scene-settings, while atmosphere component removal disposes/nulls them. Sun toggles dispose only SpriteMaterials and retain cached textures; never dispose Three's globally shared Sprite geometry. Auxiliary teardown also removes the gradient sky and cloud sun overlay, including sprite-only presentations without precomputed state.
- `VRODOSMaster.ShadowRuntime.create` assembles shadow helpers with explicit host callbacks; `vrodos_quality_profiles.js` installs its component methods into `SceneSettingsHelpers`. Refresh/navigation/adaptive-fit scratch state belongs to render-profile. Render-profile also tracks deferred adaptive-fit frames and 80 ms timers separately, removes delivered handles, and cancels pending handles on removal; preserve repeated requests and the headset immediate-only path. Render-profile owns the shadow debug-overlay DOM node, text updates, and cleanup; scene-settings exposes a read-only `_vrodosShadowPerfOverlay` view. Debug gating and diagnostic calculation remain in the shadow helper. Render-profile also owns shadow compatibility counters, presented-light caches, terrain depth materials, Takram light resources/shadow targets, celestial-clock state, and lighting interpolation state. Scene-settings exposes read-only views. Removal restores only its own depth-material attachments, disposes light shadow targets, cancels presentation refresh frames and 80/240 ms timers, and invalidates pending light callbacks. The scene-settings registry unregisters its scene/chat/avatar and global listeners before owner teardown. PMNDRS composers dispose attached passes/effects; only unattached partial-build resources are disposed separately.

</details>

## Effects

`scene-settings.postFXEngine` selects one owner. Legacy supports SSR and TAA. PMNDRS owns the modern composer, GTAO, LUTs and Takram composition. Both use A-Frame’s renderer. Skip allocations for inactive features.

### Legacy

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

#### TAA

Legacy TAA uses a 16-sample Halton jitter sequence, same-UV history sampling, Catmull-Rom history reconstruction, and neighborhood clipping. FXAA is skipped when TAA is active.

#### SSR

Legacy SSR is half-resolution screen-space ray marching using the shared depth texture from the main render target. PMNDRS does not currently support SSR; scenes that require SSR should stay on `legacy`.

#### SAO

Legacy SAO is half-resolution, depth-only ambient occlusion with bilateral blur and optional adaptive half-rate updates under low FPS.

### PMNDRS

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

See [AO comparisons](../archive/ambient-occlusion-modernization.md) and [composer calibration notes](../archive/rendering-history/technical-notes.md#composer-and-color) for depth sharing, flare ordering, LUTs and output color.

## Lighting and shadows

Desktop defaults to cached static shadows. `markShadowDirty(reason)` and debounced `flushShadowUpdate()` handle model changes, reveal, resize, material and light changes and adaptive refits. Desktop movement can request a throttled fit and settle update. A fixed standalone sun keeps its cached shadow map on thumbstick release. Reserve dynamic updates for moving casters.

- GLB world/solid geometry: `data-vrodos-shadow-role="caster-receiver"` by default.
- Walkable GLBs expose a placement-owned **Surface Type: Terrain / Building** setting (`walkableSurfaceType`). Terrain remains the default: `receiver` plus `data-vrodos-shadow-receiver-only`, so large ground surfaces receive shadows without self-shadow banding. Building emits `data-vrodos-walkable-type="building"` and defaults to `caster-receiver`, allowing opaque ceilings and walls to block direct sun/moon light. Explicit Shadow Role overrides still win. Buildings retain authored PBR materials under Material Role Auto and do not receive terrain depth offsets. Walking collision is unchanged. Save and recompile after changing the type.
- Image planes, video planes, audio markers, 3D text/POI panels, and POI trigger buttons: `caster-receiver` by default.
- Collision proxies and hidden blockers: `none`.

Use the contact-shadow profile for directional bias and normal bias. Apply day/night radius changes to both Takram and managed lights. Managed fallback directional lights cast when shadows are enabled. Treat shallow terrain bands as precision and self-shadow issues. Check adaptive fit and custom depth offsets before changing material shaders. See [terrain experiments](../archive/rendering-history/technical-notes.md#shadow-precision).

### Horizon

The [quality profiles](../../assets/js/runtime/master/vrodos_quality_profiles.js) support manual angles, time presets and UTC date/time. The day/night cycle uses date/time mode. When enabled, the geospatial frame supplies latitude, longitude and altitude for the observer. Takram calculates sun and moon directions in Earth-centered coordinates and VRodos converts them to the local scene frame. The [coordinate tests](../../scripts/test-celestial-coordinates.mjs) cover this conversion.

Gate direct sun and moon lights at the horizon. Use indirect fill for night readability. Keep the sky dynamic and reuse celestial state when the fixed sun and presentation are unchanged. Recompute viewer-dependent occlusion and light transforms during movement. Emissive and flat-media readability changes do not replace lights.

Cloud style controls shape, coverage controls amount, and quality controls sampling cost. High and Ultra alone permit requested celestial shafts. Keep the visible disk, haze, lens flare, direct and indirect light, reflections, star recovery and shadows consistent with sampled solar or lunar occlusion. Apply the same weather UV define to `cloudsPass.currentMaterial` and `shadowPass.currentMaterial`. Use local tangent weather for Horizon and native cube-sphere mapping for geospatial scenes.

| VRodos setting | Takram preset | Resolution scale | Temporal upscale | Shape detail | Turbulence | Haze | Accurate phase | Cloud shadow far | Notes |
| --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- |
| `low` | `low` | `0.62` | on | off | off | Horizon off | off | `farScale=0.25` | Conservative desktop baseline; Takram default layers |
| `medium` | `medium` | `0.82` | on | on | off | Horizon off | off | `farScale=0.25` | Balanced preview profile; Takram default layers |
| `high` | `high` | `1.0` | on | on | on | Horizon off | on | `maxFar=100000` | Basic-demo-aligned phase profile with default layers |
| `ultra` | `ultra` | `1.0` | on | on | on | Horizon off | on | `maxFar=100000` | Reference phase profile using Takram ultra shadow/raymarch settings and default layers |

- GLBs with an embedded punctual-light intensity of at least 1,000 are normalized as a rig when loaded in the asset preview, scene editor, and compiled client. The shared policy limits total embedded-light intensity to 1,200, each local light to 200, and each directional light to 2.5. Ordinary rigs, including the ASTRA Music Store, keep their authored intensities; the source GLB and derivative files remain unchanged.

See [sky and lighting notes](../archive/rendering-history/technical-notes.md#sky-calibration) for cloud sampling, artistic parameters, shadow/glint policy and debug fields.

Route `CloudsEffect` buffers through `AerialPerspectiveEffect` with `CloudsEffect.skipRendering=true`. Keep direct `SkyMaterial.shadowLength` disabled for Horizon. Use the shared normal pass and `LightingMaskPass` on layer 30 for high-quality shafts. Cloud styles may adjust altitude, height, density scale, shape amount/detail and shadow flags. Leave sampling internals to the quality profile.

The [cloud profile tests](../../scripts/test-takram-cloud-profile-safety.mjs) check the shader patch and diagnostic fields. In a desktop Horizon scene, look for `cloudWeatherUvMode=local-tangent` and `cloudWeatherUvPatchApplied=true`. Solar shafts can report `author-disabled` when unchecked, `profile-disabled` on Low or Medium and `sun-below-horizon` after sunset. Check lunar shafts separately. The [vendor patches](../../scripts/build/vendor-patches.mjs) also handle the textured moon and star occlusion in Takram’s sky shader.

### Physical surfaces

For primitive planes, divide width and depth by the physical tile size for repeat U and V. Desktop and PC VR can use stochastic three-sample tiling across all maps in one draw. Keep the collision plane flat. [PBR imports](../authoring/assets.md#surface-materials) store scene-owned maps. For a DirectX normal, save `surfaceNormalYSign = -1` and invert the material’s normal Y scale. Roll back new attachments on failure.

## Environments and reflections

For **HDRI**, the editor and compiled client share [the sky shader and EXR loader](../../scripts/build/entries/hdri.mjs). The sphere uses the rotation portion of each eye’s model-view matrix and projects at the far plane. It samples the equirectangular panorama directly, avoiding a full-size cubemap. Sky exposure multiplies linear radiance by `2^EV` before tone mapping. The sky is excluded from picking and the normal pass.

When **Use for lighting & reflections** and **Global Reflections** are enabled, the existing reflection path filters the smaller EXR through Three.js PMREM. The sky and environment share horizontal rotation. Lighting intensity affects the environment independently of visible exposure. With panorama lighting disabled, the configured reflection policy applies. The panorama supplies no directional light or shadow map.

See [HDRI playback sizes](../authoring/backgrounds-and-lighting.md#playback-sizes) and [compiler selection](compiler.md#hdri-backgrounds). HDRI scenes skip the procedural atmosphere and clouds.

The `hdri` capability loads `vrodos-runtime-hdri.bundle.js` and exposes `VRODOS_HDRI`. Scene settings dispose of the sky on teardown. The reflection owner releases PMREM targets and ignores stale loads.

- Built-in HDR presets are `studio`, `quarry` and `venice`.
- `takram-sky` captures once after the procedural sky is ready. Recreate only after clearing the environment. Time changes do not trigger another capture.
- Scene probes require eligible High quality outside mobile and immersive VR. Capture once on settle or use `slow-dynamic` for infrequent movement or yaw updates with cooldown. Resolution is 64, 128 (default) or 256.
- Global `reflectionsEnabled=false` clears environment maps, zeros material environment intensity and suppresses direct specular glints. `reflectionProfile` shapes intensity and `reflectionOcclusionMode` controls shadow-based glints.

## Navigation and collision

- Compiled clients hide `XRWebGLBinding` by default before A-Frame initializes so the classic A-Frame/WebGL runtime stays on the `XRWebGLLayer` path. This avoids desktop Immersive Web Emulator failures where a polyfilled layer binding is not a real `XRSession`.
- Only opt into WebXR Layers by setting `window.VRODOS_ENABLE_NATIVE_WEBXR_LAYERS === true` or `window.VRODOS_ENABLE_WEBXR_LAYERS === true` before the prototype shim runs.
- A-Frame Environment is a legacy background/preset provider only; it does not own WebXR session creation, layer selection, or controller input.
- Quest Browser immersive locomotion uses a single-owner tracking model: WebXR/A-Frame owns the HMD and controller tracking poses, while VRodos `custom-movement` owns a virtual navigation position and moves/rotates the generated `#vrodos-authored-world` container in immersive XR. Do not restore immersive locomotion by moving/rotating `#player`, baking the authored camera pose into `#player`, applying `renderer.xr.setPoseTarget(cameraA.object3D)`, offsetting the WebXR reference space, or falling back to per-root transforms for older compiled scenes; older scenes are expected to be recompiled into the newest pipeline.
- In generated `vrexpo_games`, keep `#player` as an unpositioned tracking rig with `custom-movement`, keep authored `cam_position` on `#cameraA`, and keep `#oculusLeft` / `#oculusRight` under `#player`.
- Immersive controller jumps preserve the current standing view height against the exact takeoff support before starting vertical motion; nearby walking/jump floor samples must not cause a first-jump height change. The movement-disabled setting blocks translation and jumping while retaining right-stick turning; modal/menu pauses and teleport travel still suppress turning.
- Desktop walking derives forward from the actual Three camera via `getNavigationCameraObject()`, not the A-Frame entity Group: Camera forward is -Z while Group forward is +Z. Compute right as forward cross up without a desktop-only sign flip.
- Compiled desktop Walkable Surface navigation with collision enabled uses a 1.8 m minimum eye height above ground and preserves higher authored viewpoints up to the existing 2.8 m maximum. Track the desktop-only lift separately from the prior VR eye-height reference; ground resampling, stairs, teleportation, and repeated XR handoffs must not accumulate that lift. XR exit reapplies the desktop minimum at the current floor and horizontal position. Editor cameras, free flight, and standalone headset viewing retain their existing height policy.
- Immersive controller ray visuals must match the active A-Frame controller raycasters because those raycasters own scene selection. Do not add separate display-only WebXR target-ray lines unless selection is also moved to that same ray path; the display-only target-ray experiment showed shifted hits.

- Enabled GLB decorations use source-bounds box collision globally, across every profile and runtime target. Only their invisible box enters the collision world; visual collision does not protect decoration geometry from profile simplification. Walkable surfaces and explicit collision proxies retain mesh geometry protection. Source bounds and the bounds-centering offset are asset-owned and shared across derivatives; never recompute a decoration origin or collider from simplified geometry. Explicit collision-disabled settings remain disabled. Boxes conservatively block openings inside concave decorations.

- Walkable surface placements default to enabled player collision in the editor and compiler. Keep an explicit `compiledCollisionEnabled=false` override disabled. New managed Immerse VR environment objects use the same enabled default.

`custom-movement` uses the same authored ground and blockers on desktop and in XR. Collect enabled `.vrodos-collider` meshes and `.vrodos-navmesh` surfaces, including hidden `collision-proxy` blockers. Rebuild dirty targets on model changes. Require `three-mesh-bvh` for standalone collision. Use precise visual meshes for selection.

- `vrodos-selection-bvh` accelerates precise selection on static selectable GLB meshes with at least 2,000 triangles, independently of their navigation colliders. Prepare trees on model load, preserve index order with `indirect: true`, and skip skinned, morphed, and instanced geometry. Keep the BVH vendor available for interactive scenes even when walking collision is off; preserve CEFR-gated selectable models. Do not replace visible-mesh selection with collision boxes.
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

`vrodos-teleport-destinations` uses saved `teleport-point` order and escaped names. Teleport markers are 1.5 m teal floor circles with names stored in `asset_name` and numbers from authored order. Use the same marker `activate()` and `custom-movement.teleportToPoint()` for floor and menu activation. Release the modal lock first. Preserve curved travel, view direction, eye height, tracking, cancellation and teleport access when movement is disabled. A rejected landing flashes the marker and entry red and restores the VR panel. See [destinations and landing validation](spatial-ui.md#interaction-surfaces).

Collision is CPU-side. Idle grounded scenes need no jump or gravity polling. Query support when airborne, starting a drop or revalidating changed geometry. Fly remains non-colliding.

## Diagnostics

Use a fresh published client. Profile with `node scripts/profile-master-client.mjs URL --disable-fps-meter`. Add `--nav-profile` for traversal or `--resource-override URL_OR_PATH=FILE` for a temporary asset test. Use `--spector` only after measuring baseline frame times. Inspect `window.VRODOS_COMPILE_DIAGNOSTICS` and `window.VRODOS_RUNTIME_FEATURE_STATE` to identify variants and active features.

See [capture examples](../archive/rendering-history/technical-notes.md#profiling), [headset capture](../roadmap.md#device-validation-workflow) and the [spatial UI checklist](spatial-ui.md#debugging-checklist).

<details>
<summary>Feature state fields</summary>

- The active profile and policy are exposed through `window.VRODOS_RUNTIME_FEATURE_STATE.vrProfile`, and applied WebXR budget details are exposed through `window.VRODOS_RUNTIME_FEATURE_STATE.renderer.vrRenderBudget`, alongside loader reveal readiness, post-FX owner, reflection source, Takram lighting/cloud skip state, shadow diagnostics, navigation/collision state, camera-rig diagnostics, and spatial UI state. The loading gate reports `reveal.ready` and `reveal.pending`; the lighting-only stage reports `takram.lightsOnlyRequested`, `takram.lightsOnlyActive`, `takram.lightOwner`, and `takram.lightsOnlyUnavailableReason`; the visible-sky stage also reports `takram.visibleSkyActive`, `takram.visibleSkyDirectCalibrated`, `takram.visibleSkyDirectExposure`, `takram.visibleSkyDirectShaderPatched`, `takram.visibleSkyDirectPatchFailed`, `takram.visibleSkyDirectCompileError`, `takram.visibleSkyDirectWarmed`, `takram.visibleSkyDirectWarmupRemainingMs`, and `takram.atmosphereProfile`; the HDR reflection stage reports `reflections.hdrEnvMapOnly`, `reflections.effectiveEnvMapPreset`, `reflections.hdrReady`, `reflections.hdrLoading`, `reflections.hdrFailed`, and `reflections.hdrError`.

</details>

<details>
<summary>Query flags for isolating rendering changes</summary>

- `vrodos_debug_disable_terrain_normal_map=1`
- `vrodos_debug_terrain_normal_scale=VALUE`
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

</details>
