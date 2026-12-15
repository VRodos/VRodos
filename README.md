# VRodos: WordPress 3D Authoring with Compiled A-Frame Scenes

VRodos lets you build 3D scenes in WordPress and publish them as A-Frame experiences for desktop browsers, standalone VR headsets and PC VR. Authors work in a Three.js editor. Visitors open a published link and can enter immersive VR on supported devices.

## From project to published experience

1. **Create a project and a scene.** Choose **Archaeological Site** if you need excavation timelines, grid areas or find diaries.
2. **Place assets.** Drag a GLB from the Asset Library into the scene. One unit equals one metre. Use **Dimensions → Calibrate scale** on a selected model if you know a real distance in the scan.
3. **Set navigation and lighting.** In **Scene options**, choose how visitors move. Use **Horizon** for a procedural sky or **HDRI** for a panoramic background with optional lighting and reflections. Save the scene.
4. **Build.** Choose **Automatic** for one hosted link covering all three device types, or choose a specific target. Select **Single-player static** or **Networked collaboration**, then build and test with **Launch**. Diaries require single-player mode.
5. **Share the experience link** or use **Export ZIP** after a single-player build. An Automatic ZIP contains the desktop client. To export for a headset, build that target individually.

See the [scene editor guide](documentation/scene-editor.md) for placement, navigation, backgrounds and build choices. For installation, start with [local development](#local-development) or the [deployment guide](documentation/deployment.md).

## Documentation map

| Task | Guide |
| --- | --- |
| Author a scene and choose a build target | [Scene editor](documentation/scene-editor.md) |
| Upload a panorama, set exposure and choose playback resolution | [HDRI backgrounds](documentation/hdri-backgrounds.md) |
| Record excavations, measure areas and publish finds | [Spatial diaries](documentation/spatial-diaries.md) |
| Prepare models for different devices | [Geometry optimization](documentation/automatic-geometry-optimization.md) · [Headset baked lighting](documentation/headset-baked-lighting.md) |
| Install, operate and back up a site | [Deployment](documentation/deployment.md) · [Storage and publication](documentation/storage-architecture.md) · [Network service](services/vrodos-network-runtime/README.md) |
| Trace compilation and rendering | [Compiler](documentation/compiler-architecture.md) · [Rendering pipeline](RENDERING_PIPELINE.md) · [Framework integration](documentation/vrodos-compiled-scene-framework-integration.md) |
| Profile and validate changes | [Editor performance](documentation/editor-performance.md) · [Desktop roadmap](documentation/compiled-desktop-roadmap.md) · [Headset and PC VR roadmap](documentation/compiled-headset-roadmap.md) |
| Maintain dependencies and review past work | [Runtime library audit](documentation/runtime-library-audit.md) · [Networked-Aframe patches](patches/networked-aframe/README.md) · [Rendering history](documentation/archive/rendering-history/README.md) |

## Authoring features

- Search and filter the hierarchy, switch between a north-up 2D plan and 3D, and use **Focus** (`Shift+F`) to clear the workspace. Move, rotate and scale placements with contextual controls and undo or redo up to 50 actions.
- Upload GLBs directly. Optional Blender conversion supports Blend, FBX, OBJ, DAE and glTF. Background jobs prepare editor previews and device-specific models while keeping source assets intact.
- Create planes with physically scaled materials. Import a PBR ZIP or assign individual maps. Set the tile size independently of the plane dimensions.
- Combine models with images, audio, video, lights, points of interest and teleport destinations. TXT, RTF and DOCX attachments become 3D text panels with a 2,000-character limit.
- Set up walkable ground and invisible collision proxies. Choose **None**, **Horizon**, **Color**, **Presets** or **HDRI** for the background. Scenes with a former JPG or PNG background require a replacement choice before rebuilding.
- In archaeological projects, link models and finds to dated excavation stages. Visitors can explore the published timeline and inspect finds on desktop or in VR.

## Scene Editor Architecture

The scene editor is implemented as classic WordPress-enqueued scripts under [`assets/js/editor/`](assets/js/editor/). It is intentionally modular internally while preserving legacy script handles and globals used by templates, AJAX localization, and older inline integrations.

Current editor subsystems:

- `core/`: namespace bootstrap, shared helpers, diagnostics, and startup coordination
- `scene/`: registry, selection, transforms, undo, bounds, disposal, and scene persistence
- `render/`: Three.js scene/camera/renderer lifecycle, direct render loop, performance profile, and editor helpers
- `loaders/`: scene-load lifecycle plus GLB, generated asset, light, pawn, and director camera loading
- `ui/`: toolbar, panels, hierarchy, asset browser, scene list, screenshot, compile dialog, keyboard, and pointer-lock controls
- `ajax/`: editor persistence, compile, upload, delete, and project/asset AJAX entry points

Compatibility surfaces remain part of the contract during this staged architecture: `window.VRODOS`, `VRODOS.editor.envir`, editor registry/factory/selection/transform facades, `VRODOS.api.saveChanges`, scene loading/autosave APIs, `VRODOS.ui.*` template hooks, `vrodos_data.*`, and the current Three vendor globals.

Important ownership rules:

- `ajax/vrodos_save_scene_ajax.js` owns save queueing, save button state, export-before-save, and follow-up saves.
- `scene/vrodos_scene_persistence.js` owns scene import/export helpers and scene-data object records.
- `scene/vrodos_scene_registry.js` is the default source for selectable/editor roots; hot paths should avoid routine full-scene traversals.
- The editor render path is direct WebGL plus cel-outline selection helpers; the old editor `EffectComposer`, `RenderPass`, `FXAA`, and disabled `OutlinePass` paths have been removed.
- The render loop is request-driven and diagnostics expose RAF/timer state, renderer memory, object counts, and related profiling signals.
- UI modules own event binding with idempotent guards; new template inline handlers should be avoided.

## Compiled runtime

VRodos publishes device-specific HTML clients and shared media. The hosted entry point selects a client before downloading heavy assets. Desktop builds can use a fixed **Custom** configuration or choose an adaptive tier. Standalone VR has its own object quality and optional prepared baked models. PC VR renders on the computer.

- **Rendering** uses one shared Three.js instance. Legacy supports SSR and TAA. PMNDRS provides composer effects and Takram atmosphere for Horizon. Standalone immersive VR uses native stereo rendering and MSAA.
- **Lighting** supports authored lights, shadows, HDRI environments, built-in HDR presets and eligible scene probes. A panorama can supply the visible sky alone or also light reflective and rough materials.
- **Movement** uses `three-mesh-bvh` for static walkable surfaces and blockers. Teleport destinations, media, diaries and spatial panels appear when the scene includes them.
- **Learning activities** include CEFR prompts and Immerse assessments such as image quizzes and vocabulary bingo. Desktop and VR share assessment logic.
- **Networking** uses the [VRodos network service](services/vrodos-network-runtime/README.md) for collaboration. Static single-player builds can be exported independently.

The [rendering pipeline](RENDERING_PIPELINE.md) covers lighting, collision, post-processing, XR behavior and profiling. The [compiler guide](documentation/compiler-architecture.md) describes target selection and publication.

## Compiled Diagnostics

Use query flags for profiling and isolation. Common flags:

- `vrodos_debug_disable_fps_meter=1`
- `vrodos_debug_shadow_perf=1`
- `vrodos_debug_day_night_shadow_radius=VALUE`
- `vrodos_debug_disable_terrain_soft_shadow_lift=1`
- `vrodos_debug_pmndrs_horizon_verbose=1`
- `vrodos_spector=1`

The complete current flag list and profiler workflow live in [`RENDERING_PIPELINE.md`](RENDERING_PIPELINE.md).

## Core WordPress Model

VRodos uses custom post types and taxonomies for its content model:

- `vrodos_game`: projects
- `vrodos_scene`: scenes
- `vrodos_asset3d`: assets

The plugin follows a manager-class architecture, with dedicated managers for assets, scenes, AJAX, uploads, compilation, defaults, roles, menus, settings, and pages.

## Desktop and VR headset controls

Use these controls in a published VRodos scene. For headset controls, open the scene in a WebXR-capable browser and enter immersive VR.

| Action | Desktop | VR headset |
| --- | --- | --- |
| Move | `W` `A` `S` `D` or arrow keys | Left thumbstick |
| Look or turn | Hold the left mouse button and drag | Turn your head to look. Tilt the right thumbstick left or right to turn. |
| Select or interact | Left-click | Point with the right controller and press its trigger (`RT`) |
| Jump | `Space` | `A` on the right controller or `X` on the left |
| Crouch or stand | Press `C` to toggle | |
| Ascend or descend in Fly mode | `E` to rise, `Q` to descend | Look up or down and push the left thumbstick forward |
| Reset viewing height | | `B` on the right controller or `Y` on the left |
| Choose a teleport destination | Click a numbered button at the top of the scene | Click the right thumbstick to open **Destinations**, then select a destination with the right trigger |
| Open the spatial diary | Use the on-screen diary controls | Click the left thumbstick |

Jumping and desktop crouching require **Walkable Surface** navigation with collisions enabled and the player on the ground. When crouched, press `C` to stand or `Space` to stand and jump once you have enough headroom. Teleport destinations and diary controls appear in scenes that include those features.

## Technology Stack

- WordPress 6.8+
- PHP 8.3+
- Vanilla JavaScript
- Three.js vendor stack from root `three`
- Pinned A-Frame runtime metadata from root `package.json`
- `postprocessing` bundled into the compiled-scene postprocessing runtime bundle
- Takram atmosphere runtime bundle built from root `@takram/*` package versions
- Takram clouds runtime bundle and local cloud assets for opt-in desktop PMNDRS scenes
- `three-mesh-bvh` bundled into the compiled-scene static collision runtime
- `@pmndrs/uikit`, `@pmndrs/uikit-horizon`, and `@pmndrs/pointer-events` bundled into the compiled-scene spatial UI runtime for CEFR, assessment, and image/text POI immersive panels
- Noto Sans plus Zappar MSDF worker/WASM assets vendored for Greek spatial UI glyph coverage
- Node.js 26+ for asset processing, HDRI preparation, runtime builds and the optional network service

## Local Development

### WordPress and background jobs

1. Install the plugin in `wp-content/plugins/VRodos/` on WordPress 6.8+ with PHP 8.3+. Use non-plain permalinks.
2. Install Node.js 26+, KTX-Software and the [required PHP extensions and process functions](documentation/deployment.md#runtime-requirements). From the plugin directory, install the locked packages and check the optimizer.

   ```powershell
   npm ci --include=dev
   node scripts/check-optimizer-runtime.mjs
   ```

3. Configure writable private storage outside the public WordPress tree, activate VRodos and ensure WordPress runs scheduled events. The scheduler needs the same plugin files, Node packages and storage access as WordPress.
4. Open **VRodos → Settings → Deployment Health**. Check the scheduler and verify an upload. For production, follow the [deployment guide](documentation/deployment.md).

### Collaborative runtime server

For **Networked collaboration**, follow the [network service setup](services/vrodos-network-runtime/README.md) for signaling, published files and ICE/TURN. The default port is `5832`.

### Updating runtime packages

Use the root [package manifest](package.json) and lockfile for pinned runtime versions. After changing packages, update the lockfile with `npm install` and run `npm run build`. Review generated vendor assets, runtime chunks, version and build manifests, settings outputs and CSS together. For runtime source changes alone, run `npm run build:runtime`.

A-Frame, VRodos, PMNDRS, Takram and the HDRI decoder must use the same Three.js instance. See [framework integration](documentation/vrodos-compiled-scene-framework-integration.md) for ownership and loading order.

### Verification

Run the aggregate gate after compiler or runtime changes.

```powershell
npm run check:runtime
```

It runs test-catalog validation, lint, syntax checks, build-configuration checks, runtime tests, compiler tests, and `git diff --check`. It does not rebuild tracked bundles; run `npm run build:runtime` explicitly before verification when runtime sources change. Recompile representative clients after runtime changes. Browser/CDP smoke and real Quest validation remain required when a change affects generated-client behavior or immersive XR; the exact workflows live in the desktop and headset roadmaps.

### JavaScript lint policy

`npm run lint` checks authored editor and runtime JavaScript; generated bundles and vendored code are excluded. Correctness checks such as undefined names and duplicate declarations are errors. WordPress-injected globals are declared only where used; classic master-runtime namespace initialization is allowed while duplicate local declarations still fail.

Syntax preferences for templates, arrow callbacks/bodies, multiple assignment, and explicit coercion are disabled. `no-var` and `prefer-const` remain advisory. Keep intentional shared-variable callbacks narrowly documented, and review remaining warnings for behavior changes before applying fixes. Prettier remains a separate formatting command; do not use it for a repository-wide lint cleanup.

## Upload Limits

The smallest limit in the upload path applies. Check PHP `upload_max_filesize`, `post_max_size`, WordPress and the web server or reverse proxy. Allow extra POST space for multipart overhead.

| Upload | Plugin limit |
| --- | --- |
| PBR texture ZIP | 128 MiB |
| [Prepared headset GLB](documentation/headset-baked-lighting.md) | 100 MiB |
| [HDRI](documentation/hdri-backgrounds.md) | 16384 × 8192, 1 GiB for the upload and for the extracted panorama, up to 64 ZIP entries |

## Troubleshooting

### Scene editor does not load correctly

- Verify plugin scripts are enqueued.
- Check the browser console for JavaScript errors.
- Confirm the Three.js/editor assets are present in the plugin directory.

### Compiled scene looks flat or low quality

- Rebuild after changing compile-dialog quality settings.
- Check which device profile and desktop tier loaded. Standalone VR has different limits from desktop.
- For an HDRI sky, check **Global Reflections**, **Use for lighting & reflections** and **Lighting intensity**. **Sky exposure** only changes the visible panorama.
- Use Legacy for SSR/TAA or PMNDRS with Horizon for Takram atmosphere. Review the [rendering pipeline](RENDERING_PIPELINE.md) for feature requirements.

### Walkable surfaces do not behave as expected

- Ensure the helper asset belongs to the `Walkable Surfaces` category.
- Rebuild the scene after changing walkable geometry.
- Prefer simpler helper meshes when the visible GLB is noisy or irregular.

### Player walks through objects or walls

- Rebuild the compiled scene after changing object collision settings.
- Verify the object has `Collides with player` enabled in the scene editor.
- Use `Collision Proxy` assets for invisible walls, thin blockers, or cheaper colliders around complex visible art.
- If a navmesh includes wall geometry, confirm the wall faces are steep enough to be treated as blockers instead of walkable ground.
- Use `node scripts/profile-master-client.mjs URL --nav-profile` to inspect navmesh and blocker target counts while simulating movement.

### Large uploads fail

- Check both PHP and Apache or Local WP limits.
- Review server logs when a request fails before WordPress finishes handling the upload.

## Credits

- Anastasios Papazoglou Chalikias
- Elias Kouslis
- Dimitrios Ververidis

Website: [https://vrodos.iti.gr](https://vrodos.iti.gr)

## License

See the [license](LICENSE).
