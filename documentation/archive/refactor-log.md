# Refactor and integration log

This is a historical record. The original task statuses and implementation notes below refer to their respective releases. Use the [roadmap](../roadmap.md) for current priorities.

Status: **runtime resource ownership audited; automated integration and browser teardown verified; live workflow acceptance remains open** (2026-09-22). Preserve current compiler, storage, and connector contracts. Checked items are complete; unchecked items remain in the approved roadmap.

Current scope (2026-09-22): prioritize runtime ownership and integration acceptance. Acropolis derivative/FPS trials, temple visual optimization, and desktop profile/cloud acceptance are deferred by user direction; they are not prerequisites for this cleanup.

Initialization follow-up (2026-09-22): `scene-settings` explicitly depends on `vrodos-render-profile`, so the lighting/clock owner exists before the initial day/night sky configuration. The schema also accepts the compiled `vrHeadsetAssetQuality` field. Local compiled scene 8980 passed first-load and resize checks with day/night enabled after bypassing cached bundles; atmosphere and clock initialized without runtime errors. The remaining duplicate Three warning was traced to the Immersive Web Emulator extension's older Three import before A-Frame; VRodos and A-Frame share their r185 instance. Recompile published scenes to refresh bundle cache keys when deploying this fix.

## Connector results counting and export follow-up (2026-10-08)

- [x] Share requirement identity/CEFR filtering and the list/detail/export/count-refresh calculation path.
- [x] Resolve live requirements once per project/scene/CEFR combination per operation; calculate counts once per session, including repeated export rows.
- [x] Batch completion lookups in groups of at most 500 unique sessions, selecting only session and assessment identities. Join through the canonical attempt UUID to retain database collation and current-scene restrictions; export assessment filters do not narrow completion input.
- [x] Add one repository behavior/query-budget regression and include all ten connector regressions in the standard PowerShell syntax/check command.
- [ ] Live authenticated WordPress results list/detail and CSV/JSON acceptance, including production MySQL timing/query-plan validation.

Both selected working trees were clean before this package. Inspection found duplicated CEFR/identity filtering, two scene requirement resolutions per list row, a completion query per session, and repetition of both operations for every exported retry. Operation-local caches now share that work without persisting stale data across submissions, scene edits, or deletions. Public signatures, database schema, REST payloads, filters, ordering, pagination, permissions, grading, and export fields are unchanged. Runtime-snapshot totals intentionally retain eligible-entry counting (including duplicate/keyless entries); live-scene totals retain distinct-identity counting. Existing empty-scene and unavailable-context precedence is preserved without adding compatibility paths.

The new repository fixture executes SQL through a controlled database adapter backed by isolated in-memory PDO SQLite; it never connects to WordPress. The same behavioral assertions passed against original Git source and updated source, including retries, repeated placements, ungraded submissions, canonical session IDs, different projects/scenes/CEFR levels, filtered exports, missing identifiers, empty results, failures, and subsequent reads after changes. Original source fails the new query-budget assertion as expected. Partial batch failure and the 500-session bound also pass with the new implementation.

| Fixture | Completion queries before / after | Scene requirement resolutions before / after |
| --- | ---: | ---: |
| Five-session list, four project/scene/CEFR combinations | 5 / 1 | 10 / 4 |
| Filtered export, three submissions from two sessions | 3 / 1 | 6 / 2 |
| Export, 501 sessions and 1,002 submissions sharing requirements | 1,002 / 2 | 2,004 / 1 |

These are measured fixture query counts, not a production latency or FPS claim. All ten connector regression scripts, connector PHP/JS syntax checks, the VRodos assessment-runtime harness (28 cases), compiler plan foundations, compiler runtime-script planner, and diff checks passed using installed PHP 8.3.30. The standard connector command now discovers all PHP and Node regression scripts rather than maintaining an incomplete list; the new SQL fixture requires PDO SQLite.

Rendering, navigation, browser assessment UI, runtime bundles, and published scenes were not changed or rebuilt. Browser session discovery failed twice because its trusted Node process exited, so authenticated WordPress list/detail/CSV/JSON acceptance remains open; neither browser rendering nor physical Quest acceptance is claimed. No development server was started, no persistent database was modified by tests, and no commit or push was performed.

## Thumbnail candidate selection follow-up (2026-10-08)

- [x] Apply normalized attempted-asset exclusions in the WordPress query before fetching IDs.
- [x] Prime metadata in batches of 200 assets and deduplicated attachment post/metadata caches in batches of at most 400 references.
- [x] Share GLB/video status selection through the existing generator APIs; skip screenshot validation when force, pending, or failed status already determines eligibility.
- [x] Add candidate-response parity and cache-work regression coverage; all eleven connector regressions and PHP/JS syntax checks pass.
- [ ] Live authenticated import/backfill acceptance and production database query/timing measurements.

This bounded package changes only candidate discovery in the connector importer. Existing source resolvers retain GLB precedence, numeric video attachment URL resolution, status normalization and screenshot MIME/URL validation. Thumbnail rendering, file storage, generation/failure handling, direct-asset validation, browser queue callers, response fields, title ordering and exact progress counts are unchanged. No persistent candidate snapshot or queue schema was introduced: every claim still evaluates the remaining project assets so edits, invalidated screenshots and newly added assets remain visible. This reduces discovery cost rather than eliminating every repeated scan.

The same fixture passed all behavioral assertions against original Git source and updated source. It executes the actual importer and thumbnail resolver classes with isolated WordPress query/cache doubles. Coverage includes GLB/video status and screenshot combinations, retries, force mode, normalized exclusions, project/source/post-status filtering, direct-asset requests, empty queues, read-only discovery, changed sources and new assets. Original source fails the added performance-budget assertions as expected.

| Cold-cache fixture work | Before | After |
| --- | ---: | ---: |
| Forced backfill: IDs returned with 900 of 1,000 assets excluded | 1,000 | 100 |
| Same forced claim: modeled metadata/post queries | 100 / 100 | 1 / 0 |
| Same forced claim: screenshot MIME checks | 100 | 0 |
| 1,000 ready GLB assets: modeled metadata/post queries | 1,000 / 1,000 | 10 / 5 |
| Same ready library: screenshot MIME checks | 1,000 | 1,000 |

Query figures are controlled cache-model counts, excluding the project selection query; they are not live WordPress measurements or timing claims. Screenshot validity here is metadata/MIME/URL-based, not file-content inspection. The installed WordPress cache helper was inspected to confirm its post and metadata priming contract. Persistent object caching and database query plans affect actual gains.

No live thumbnail generation, persistent database changes, rendering/runtime bundle changes, development servers, commits or pushes were performed. Thumbnail visual acceptance and live backfill remain open; the existing thumbnail framing regression passes.

## Image transport source correction (2026-10-08)

- [x] Convert raster image transports to self-contained GLB planes before storage and model activation.
- [x] Retry invalid/missing model sources during reimport, including unchanged source URLs.
- [x] Reject non-GLB thumbnail sources before browser/Blender execution.
- [x] Add one isolated connector regression for conversion, source validation, scene placement preservation and failure cleanup; all twelve connector regressions and PHP/JS syntax checks pass.
- [ ] Deploy and reimport the affected lesson; compare the image, transparency, thumbnail and door navigation in the editor and compiled desktop/VR clients.

The reported PNG asset was classified as a door because of Immerse transport behavior, then downloaded unchanged into vrodos_asset3d_glb. The editor correctly rejected its PNG bytes. Thumbnail generation checked ownership and file existence but could capture the preview background after loader failure and report success. This is separate from the missing barcelona environment mapping; the initial not-yet-imported door destination warning was followed by a successful final connection sync.

Image transports now use a centred, vertical 2×2 metre, double-sided plane matching native image geometry, with upright UVs and an unlit image material. PNG/JPEG texture bytes are embedded without recompression; other GD-decodable raster formats become PNG. Conversion uses no browser/Blender process, adds just two triangles and one embedded texture, and reuses the current normalizer, private storage, model activation, derivative and door paths. Ordinary images, direct FBX conversion, transport category and destination handling remain unchanged. No runtime code, bundle, shader, navigation component or database schema changed. Reimport validates actual model headers instead of considering a positive attachment ID sufficient; Sync Content does not update image/model sources.

The fixture runs the real converter, downloader, VRodos GLB header validator and normalizer, media predicate, scene injector and thumbnail source guard with isolated WordPress/storage doubles. It covers PNG/JPEG byte preservation, transparency, geometry/UV orientation, GIF-to-PNG conversion, ordinary image imports, retry eligibility for unchanged URLs, missing models, invalid images, storage failures and temporary cleanup. Scene refresh retains the existing name, Greek title, transforms, visibility, creation time, destination identifiers and unrelated objects. The glTF validator reports zero errors and zero warnings for the generated transparent PNG model (one informational non-power-of-two texture notice). VRodos editor-load resolver, model-origin contract, compiler foundations/runtime-context checks and all 28 assessment-runtime cases pass.

A read-only local WordPress lookup found none of the reported project/scene IDs (6139/6140/6143), so the affected import was not modified or accepted live. Deploy the connector and reimport the lesson to repair its invalid source; map a usable GLB to barcelona under Immerse VR Environments and run Sync Environments independently. Integrated browser and physical Quest acceptance remain open. No development server was started and no commit or push was performed.

## Editable image-based doors (2026-10-08)

- [x] Retain the original transport image as an asset-owned private attachment alongside its generated GLB.
- [x] Add a Door image replacement field to the VRodos asset editor and WordPress Asset Data metabox for image-based doors.
- [x] Share conversion, normalization, staging and activation between connector import and both edit forms.
- [x] Replace the image/model reference pair together; restore previous references on failure and retire only unreferenced owned attachments.
- [x] Reject competing image/model replacements in one save. Explicit GLB replacement switches to model mode and remains authoritative on unchanged-URL reimport.
- [x] Validate upload authorization, replacement failures, storage ownership, existing model-door behavior, conversion geometry and rendered field behavior.
- [ ] Deploy both plugins together, reimport the affected lesson, then accept image editing and door navigation in authenticated WordPress and compiled clients.

The original correction embedded the picture in a GLB but discarded its editable raster source. The existing door form consequently exposed only the generated model and screenshot. The connector converter now lives in VRodos as VRodos_Image_Door, so imported and edited doors use the same implementation without a compatibility converter. The connector requires that current core helper. Existing imports without a retained source are refreshed on the next reimport; Sync Content does not replace media.

Replacing Door image changes only the asset-owned source/model pair and normalizer metadata. The asset ID, scene placements, transforms and destination references are retained. Ordinary saves do not regenerate the model. Explicit model replacements release image mode; released source files remain intact if still referenced as screenshots. Screenshot capture/regeneration remains a separate existing action. Published scenes require recompilation after source changes.

One core edit regression exercises the real converter, normalizer and frontend/admin controllers with controlled storage and WordPress doubles. The existing storage fixture separately exercises real paired reference changes, rollback, foreign ownership rejection and screenshot retention. The connector conversion fixture uses real private storage and validates original PNG/JPEG bytes, generated geometry, source retention, ordinary media imports, failures and temporary cleanup.

All 108 VRodos regressions (43 compiler and 65 runtime, including the 28 assessment-runtime cases) pass; all twelve connector regressions and syntax checks pass. Final changes were rechecked through the compiler group and focused storage/conversion fixtures. PHP syntax, catalog, build configuration, runtime syntax and diff checks pass. JavaScript lint has zero errors and 249 existing warnings. The unchanged admin screenshot selector and its inline script parse correctly.

Headless Edge field fixtures rendered the actual frontend PHP field and category-switching script with existing compiled CSS at 1100x800 and 390x844. They verify multipart file data, category visibility, read-only disabling, absence on model-based doors and no horizontal overflow or console errors. Screenshots were visually inspected. These isolated field checks do not validate a full authenticated WordPress save, compiled rendering or physical Quest navigation; those acceptance checks remain open. The reported live IDs are unavailable locally. No runtime/CSS bundles were rebuilt, no persistent WordPress data was changed by tests, no development server was started, and no commit or push was performed.

## A. Verification baseline

- [x] Central test catalog and runtime/compiler runner; every test must be catalogued.
- [x] Separate verification from generated builds; scope formatting to authored source.
- [x] Replace affected brittle assertions when refactoring their logic; retain vendor/provenance checks.
- [ ] Audit regression value and overlap: consolidate duplicate fixtures and replace implementation-text checks where they do not protect a distinct contract; prioritize behavior and meaningful failure detection over script count.

### Compiled-runtime performance follow-up (2026-09-22)

- [x] Idempotent texture/material refreshes, per-refresh shared texture deduplication, and value-versus-program invalidation.
- [x] Render-profile-owned atmosphere configuration and reusable celestial objects; frame/settings invalidation of calibrated lighting and star rotation.
- [x] Atmosphere-owned normal-pass exclusions with detach/removal cleanup and exception-safe visibility restoration.
- [x] Targeted camera ancestor updates; retained marker vectors and throttled diagnostic text; allocation-free navigation diagnostic dispatch when disabled.
- [x] Scene-level multiplayer occupancy with player lifecycle membership and shared capacity/availability policy.
- [x] Optional assessment chunk with recursive assessment/CEFR and resolved result-delivery capability selection, independent POI spatial UI, and standalone-export coverage.
- [x] Behavioral acceptance coverage for repeated texture/material versions, changed celestial inputs/frames, normal-pass restoration, transformed cameras, occupancy, and build-target/profile chunk selection.
- [ ] Live WordPress recompilation and published-client rollout: local WordPress was unreachable after the laptop restart. Temporary browser assembly validates rebuilt resources without changing published artifacts.
- [ ] Physical Quest and live multi-client/network interaction validation. Automated lifecycle/XR-exit/assessment regressions do not substitute for device testing.

Browser comparison uses `scripts/profile-master-client.mjs --disable-fps-meter --runtime-counters --screenshot <path>` with identical warmup, scene, viewport, and frame count. Counters sample scene traversal/matrix calls, WebGL texture upload calls, CPU tick/render submission duration, and sampled heap allocations after warmup. Allocation sampling and counters add overhead to both runs; these measurements are diagnostic, not a hardware-independent speed guarantee. The helper closes its browser; the comparison harness must also close its temporary server.

Verification result: `npm run build:runtime` and `npm run check:runtime` passed (53 runtime and 36 compiler scripts; ESLint: zero errors, 247 warnings). The local PHP CLI needed its already-installed ZIP extension enabled through a temporary `PHPRC` configuration; no machine-wide PHP settings changed. Additional target fixtures cover Custom/Adaptive tiers, headset, PC-rendered VR, networking, recursive assessment/CEFR content, result delivery, and standalone export.

Scene 8980 was compared using original Git bundles versus rebuilt bundles through a temporary loopback server. The updated assembly included the result-delivery assessment chunk and fresh bundle query keys. The CEFR prompt rendered in both runs; the isolated visual fixture exercised its controls with result submission disabled. With celestial time fixed, a 20-second warmup and 240 sampled frames at 1280×720/DPR 1 (renderer DPR 1.25) on RTX 3050 Ti produced:

| Measurement | Before | After |
| --- | ---: | ---: |
| Frame interval p50 / p95 | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| CPU scene tick mean / p95 | 0.564 / 0.900 ms | 0.488 / 0.700 ms |
| Full-scene traversal calls during capture | 248 | 6 |
| Texture upload calls during settled capture | 0 | 0 |
| Sampled heap allocation bytes | 132,700 | 490,196 |
| Encoded startup bytes, delivery-enabled scene | 31,787,815 | 31,794,965 |

The static screenshots preserve architecture, lighting, shadows, media, and scene geometry; animated markers/video differ with capture time. Both runs had no runtime exceptions, one existing compile-diagnostics warning, and the existing canceled cloud `shape.bin` request. Dynamic day/night samples also ran without exceptions, but timing and allocation samples varied and do not establish a general allocation/FPS improvement. Result-enabled scenes retain assessment code and gain one request; scenes without assessment/CEFR/results omit its 223,460-byte bundle. The early scene-components bundle fell from 351,532 to 128,002 bytes (gzip: 68,159 to 25,698 bytes). Browser navigation, late model loading, and automated removal/reattachment, assessment, fullscreen and XR-exit regressions passed within their fixture limits. Published WordPress recompilation, live result delivery/multiplayer, and physical Quest/fullscreen/XR interaction remain unverified. All temporary verification servers were stopped.

## B. Built-in media
- [x] Reproducibly resize speaker and assessment textures to 1024px without changing formats, geometry, materials, or public paths.
- [x] Record sizes and validate appearance.
- [x] Audit dynamic/stored references before deleting unused TV/HDR assets.

## C. Shared helpers
- [x] Consolidate debug/query parsing and required atmosphere contract defaults.
- [x] Consolidate PHP/editor CEFR normalization with parity fixtures.
- [x] Share import temporary-file creation.
- [x] Remove unused editor button compatibility shim and dependencies.

## D. Assessment
- [x] Share question, pair, grid, and text response/grading builders between DOM and spatial renderers.
- [x] Preserve aliases, payloads, ordering, ungraded semantics, and distinct layouts in regression tests.
- [x] Share equivalent DOM overlay mounting.
- [x] Use the required shared overlay for assessment control locking; test repeated open/close and VR look preservation.
- [ ] Validate Greek spatial interaction in browser/headset.

## E. Optimizer
- [x] Extract source metadata and GLB analysis classes; route manager domain APIs through a service. Dashboard aggregation/sorting was extracted and subsequently retired with Actionable Assets.
- [x] Move worker/source-change hooks from admin controller to the domain service; orchestration still composes existing traits.
- [x] Separate read-only lookup from explicit normalization/snapshot updates.
- [x] Bulk-load dashboard metadata, preserve global sorting, avoid page-render writes/hashing.
- [x] Preserve immutable jobs, leases, source generations, retries, and profile chaining in regression coverage.
- [x] Evaluate repeated scans; remove the full collection scan from single-row dashboard refreshes.
- [ ] Validate live replacement/deletion/status flows against WordPress.

## F. Import and editor
- [x] Extract staged-session access from import HTTP controller.
- [x] Extract import execution from the HTTP/settings manager.
- [x] Share session validation with ownership checks.
- [x] Separate property panel presentation, category controls, and change application.
- [x] Share primitive-plane material definitions and refresh behavior with undo.
- [x] Consolidate nine numeric transform handlers; capture undo for keyboard-only focus as well as pointer interaction.
- [x] Route cross-object transform undo/redo through the selection service to keep hierarchy, gizmo, and property panel aligned.
- [x] Share light property application between controls and undo; unify preview/commit input handling.
- [x] Route numeric transform synchronization through the transform service, including bounds invalidation without an attached proxy.
- [ ] Finish coordinating all property-change side effects through transform/persistence services.

## G. Runtime ownership
- [x] Extract desktop pixel-budget calculation into a focused module without changing formulas or constants.
- [x] Extract accelerated celestial clock calculations, preserving solar-day wrapping and lunar date progression.
- [x] Extract MoonPhase normalization, illumination, direction, and orientation calculations with behavioral coverage.
- [x] Extract celestial coordinate frames and local/ECEF transforms, preserving WGS84 constants and config-owned caches.
- [x] Extract shared light value/color interpolation, preserving clock selection, pause limits, and component-owned state.
- [x] Extract shadow-map type mapping, sampler compatibility, and render-target disposal without changing refresh policy.
- [x] Extract the shadow subsystem: roles, terrain depth materials, adaptive fitting, refresh scheduling, diagnostics, and presented-light transforms.
- [x] Extract celestial lighting profiles, exposure, indirect fill, sun/moon gates, helper lights, and Takram light synchronization.
- [x] Extract renderer quality, material enhancement traversal, and reflection-intensity updates without behavior changes.
- [x] Extract cloud sun/moon attenuation, shadow factors, smoothing, diagnostics, and star recovery without behavior changes.
- [x] Extract scene-geometry sun occlusion, target caching, raycast sampling, and sun/haze/lens-flare visibility application.
- [x] Extract sun sprite texture generation and presentation presets, preserving per-scene caches and haze dithering.
- [x] Extract lights-only gradient sky creation, preset updates, and removal with mesh reuse/disposal coverage.
- [x] Extract remaining atmosphere visual assembly from quality profiles: sky, stars, Moon, cloud sun disk, and legacy sky handoff.
- [x] Move atmosphere resource state, generator lifecycle, and deferred visual refresh ownership into `vrodos-atmosphere`.
- [x] Move HDR, scene-probe, and Takram sky PMREM resource lifecycle and reflection scratch/smoothing state into `vrodos-reflections`.
- [x] Move FPS meter state, deferred enablement, renderer instrumentation, and disposal into `vrodos-render-profile`.
- [x] Move coalesced quality-refresh scheduling and cancellation into `vrodos-render-profile`.
- [x] Move coalesced shadow-flush frame/timer scheduling and cancellation into `vrodos-render-profile`.
- [x] Move navigation shadow-settle timer scheduling, cancellation, and callback invalidation into `vrodos-render-profile`.
- [x] Move shadow dirty/refresh, navigation-refresh, and adaptive-fit scratch state into `vrodos-render-profile`, preserving read-only diagnostic views.
- [x] Track and cancel deferred adaptive shadow-fit frames/timers in `vrodos-render-profile`.
- [x] Move shadow debug-overlay DOM creation, text updates, and cleanup into `vrodos-render-profile`.
- [x] Move remaining shadow compatibility counters, presented-light caches, terrain depth materials, Takram light resources, celestial clock and lighting interpolation state into render-profile.
- [x] Own delayed presentation refreshes and invalidate them on component removal.
- [x] Keep scene-settings as configuration/coordination; remove duplicate tick path with explicit component registration checks.
- [x] Deduplicate shared resources within registry teardown.
- [x] Audit and fix sun/haze material and cached-texture disposal, lights-only gradient cleanup, and cloud sun overlay teardown.
- [x] Audit GPU resources, listeners, timers, media and asynchronous cleanup across the first-party compiled runtime; record owners and intentional page/library lifetimes in the resource inventory below.
- [x] Audit rendering-pipeline teardown: restore terrain attachments, dispose light shadow targets, avoid duplicate composer-effect disposal, release atmosphere bindings, and unregister scene/chat/avatar listeners.
- [x] Verify actual browser scene-settings removal/reattachment with pending presentation refreshes, released light/shadow resources, and restored atmosphere rendering (scene 8747, 2026-09-22).

## H. Measured performance
- [x] Capture one heavy scene before/after initial runtime changes with FPS meter disabled.
- [ ] Capture empty and assessment/media scenes before loading changes.
- [ ] Evaluate capability-based assessment/atmosphere loading.
- [ ] Profile traversal/diagnostics independently of GPU work; retain only measured improvements.

## Validation
- [x] Complete test suite, JS/PHP syntax, lint, build-config, generated outputs, diff checks.
- [x] Automated assessment parity, import retry/failure, optimizer lifecycle, and read-only dashboard contracts (2026-09-22).
- [ ] Live WordPress assessment/import/optimizer/dashboard acceptance; automated fixtures alone do not close this gate.
- [x] Authenticated editor selection, numeric properties, undo/redo, save/reload, and Custom desktop build polling.
- [x] Validate scene-gizmo translation and undo in the authenticated editor.
- [ ] Complete remaining category-specific interaction checks.
- [x] Recompile and visually smoke-test Custom single-player desktop scene 13775.
- [ ] Recompile Custom/Adaptive, single-player/networked, desktop/headset scenes.
- [x] User-reported Quest visual smoke test after atmosphere ownership migration (2026-09-12).
- [ ] Browser and real Quest checks: XR entry/exit, Greek text, controllers, lighting/shadows/reflections, disposal.

## Baseline (2026-09-11)
Build-config passed; lint 0 errors/245 warnings; 19 runtime tests passed. PHP planner/DOM passed; transaction fixture creation was blocked by read-only temporary directory access. No browser or headset timings measured.

## Boundaries
VRodos changes only. No framework or dependency upgrade. Preserve published/AJAX contracts, migration safeguards, settings globals, rendering constants, navigation math, and vendor patches. Do not remove media based only on literal-reference searches. No commits or pushes by the agent.

## Implementation log

### Broader runtime resource audit (2026-09-22)

The audit covers authored runtime sources under `assets/js/runtime/`, their generated chunks, and the locked library ownership boundaries they use. Editor resources and vendor internals are separate scopes; borrowed A-Frame GLB geometry, material-system textures, sound nodes, renderer/XR objects and NAF streams must not be independently disposed by consumers. This closes the broader resource-audit item left open by the earlier shadow/lighting package, without claiming real-device or live WordPress workflow acceptance.

| Runtime area | Owner and release boundary | Audit result |
| --- | --- | --- |
| Shared resource registry | Component or scene registry; terminal `disposeAll()` | Tracks timers, animation/video-frame callbacks, listeners and custom cleanup; cancels pending handles, rejects delivered stale callbacks and disposes late resources. Cleanup failures do not prevent other registered cleanup. Loaded once in the earliest scene-components chunk, with explicit core/network dependencies. |
| Render profile, atmosphere, reflections and shader factories | Focused runtime components; factories transfer ownership to callers | Rechecked existing terrain/light/shadow, sky/star/Moon, HDR/PMREM/probe and FPS teardown. Pure math/profile/smoothing helpers allocate no independent GPU or listener lifetimes. |
| PMNDRS postprocessing | Composer owns attached passes/effects; adapter owns uninstalled resources and cloud textures | Partial EffectPass construction now releases attached and unattached resources once. Late cloud texture success/failure cannot change replacement state. Existing native-headset material restoration and cloud listener cleanup remain in place. |
| Legacy postprocessing | Scene-settings postprocessing adapter | Releases partial builds even before activation or after renderer loss. Retained render wrappers delegate safely after removal and cannot overwrite a newer render owner. |
| Navigation and collision | Navigation component and box/selection owners | Hidden navmesh/collider materials are reused, released and original attachments restored; newer material owners are preserved. XR entry retries are canceled. Navigation-owned BVHs and scene collections are released; geometry borrowed from A-Frame is preserved. |
| Scene loading | Loader component; A-Frame owns model downloads | Coalesces delayed reveal, cancels reveal/fade, idle/lazy and runtime-ready work; removes asset-container and per-asset listeners and progress subscriptions. Removed loaders cannot reveal or schedule lazy work. |
| Avatars and small components | Individual components | Avatar retries/instantiation, sound-loaded, keyboard movement, link/door events and indicator callbacks release on removal. Generated indicator entities and static-mask material attachments are cleaned up. Removed an unused highlight animation listener. |
| Video and audio | Placement component; active placement owns shared video-dialog callbacks | Cancels frame/readiness work, removes media listeners, pauses playback and releases dynamically created video elements. Shared dialog callbacks transfer to the active placement. Play-icon geometry/materials dispose on removal. Audio removes scene-load and delayed retry work and unregisters pending/active sources. A-Frame retains sound/material-system ownership. |
| Assessment and CEFR | Active panel plus registered placements; result delivery is page-owned | Removed placements unregister from CEFR and close their own active assessment. Last CEFR removal cancels presentation listeners/retries and releases scene/XR references; re-registration creates a fresh registry. Existing word-search pointer cleanup and panel state reset remain intact. Pending assessment payloads cannot retain a removed launcher. |
| Controller overlays | Scene ray-feedback host | Releases click bridges, readiness listeners and hit-marker geometry/materials. Ended XR sessions unregister readiness handlers. Host reattachment reinstalls the bridge; controller ray selection policy is unchanged. |
| Spatial UI | Spatial host owns panels/hints; UIKit owns component-tree internals | Host removal closes panels/hints, restores input/raycast state and cancels deferred reveal/host attachment. Pointer bridge/marker cleanup remains panel-owned. Greek font metadata/atlases are intentional page caches; the MSDF worker is disposed in `finally`. |
| Chat and session delivery | Chat component cleanup lists; NAF and assessment session singletons | Existing chat teardown unregisters DOM/data-channel handlers. NAF owns transferred network streams. Assessment result requests/visibility delivery intentionally survive individual panel removal. |
| Page UI, capture and diagnostics | Document bootstrap or scene diagnostics | Dialog shell/director/bootstrap handlers are installed once for the compiled document. Recording streams stop on completion, startup failure and page exit; replaced recording blob URLs are revoked. Hardware diagnostic listeners/advisories are released by settings; the temporary hardware probe releases its WebGL context. Spector is a page-owned opt-in debug tool. |

Verification: 53 runtime and 36 compiler scripts passed. The added lifecycle regression covers stale/canceled callbacks (including handle zero), material restoration without disposing borrowed resources, loader reveal cancellation, late cloud results, controller markers, retained legacy render wrappers and recording failure/stop cleanup. Existing media, CEFR and PMNDRS fixtures cover video-frame cancellation, registration removal/recreation and partially installed effect passes.

Browser verification: local compiled scene 8980 loaded with day/night atmosphere ready and no runtime errors. Actual play-icon removal disposed its geometry and two materials; reattachment created a new mesh. Video controls removed/recreated with old playback stopped and their generated video released. Removing the spatial host closed/detached its panel; spatial and ray-feedback hosts reinitialized. Removing all 20 CEFR registrations released their registry and reattachment restored all 20. The scene retained its WebGL context. All temporary changes were confined to a test tab; no authoring or published HTML was changed. Real Quest, live recording permissions/capture and the broader WordPress acceptance matrix remain separate validation gates. Recompile scenes on deployment because the shared resource helper moved to the scene-components bundle.

### Shadow/lighting ownership and integration checks (2026-09-22)

Render-profile now owns the remaining shadow compatibility diagnostics, per-light presented-transform caches, terrain depth materials, Takram lights/shadow targets, celestial-clock state and interpolation maps. Helpers retain authored policy and mathematical behavior; settings fields are read-only views. Removed owners cannot publish deferred lighting failures or run presentation refresh callbacks. Terrain teardown restores authored material attachments without overwriting newer attachments. Light removal releases primary and orphaned secondary shadow targets.

The rendering-pipeline resource audit also fixed duplicate PMNDRS effect disposal: the composer owns attached passes/effects, while partial-build resources remain explicitly released. Scene-settings registers scene-loaded, chat, avatar and global handlers with its resource registry. Atmosphere teardown releases its settings binding and rejects subsequent ticks. The broader audit of every runtime component, editor property-side-effect coordination, and live workflow checks remain open; this package does not claim those are complete.

Verification: 52 runtime and 36 compiler scripts passed, with existing fixtures extended for real EffectPass disposal, removal/replacement, late promises, terrain restoration, celestial shadow state, and actual scene init/listener cleanup. PHP ZIP was enabled for test processes only; the optimizer test used the installed KTX executable outside the sandbox after sandbox PATH discovery failed. Lint: 0 errors and 253 existing warnings. Runtime syntax (246 files), catalog (88 scripts), build configuration and diff checks passed. Three generated runtime bundles changed intentionally.

Browser validation used local Chrome at `http://wp.local/wp-content/uploads/vrodos/published/projects/8605/clients/Master_Client_8747.html` (1536 x 791). The rendered scene was inspected before and after actual scene-settings removal/reattachment. Removal released owner settings, light/shadow resources, terrain/presented caches and queued presentation refreshes; reattachment restored atmosphere readiness and Takram lights with no lost WebGL context or captured errors. Temporary in-page changes were confined to the test tab; no publication or authoring settings were saved.

The strict automated browser matrix is not accepted: the PMNDRS scene 8747 canceled `takram-clouds/shape.bin` during loading, also reproduced with all three original HEAD bundles supplied through profiler overrides; scene 8980 canceled the same cloud request and a GLB request; scene 2309 has zero navigation targets despite matching the walkable fixture selector. No matching headset/spatial publication was available. These are existing-publication smoke results, not fresh recompilation or Quest acceptance. Local WordPress is reachable but logged out, so live import/optimizer/editor operations and the fresh Custom/Adaptive/networked/headset compile matrix need an authenticated test session. Physical Quest/Greek-controller acceptance remains open. Temporary smoke servers were stopped; no commit or push was performed.

### Verification and implementation

`scripts/regression-test-catalog.mjs` explicitly owns 53 scripts: 25 runtime and 28 compiler. `scripts/run-tests.mjs` verifies coverage and launches separate processes. Existing npm entrypoints remain; ordinary checks do not rebuild tracked bundles. Formatting excludes vendor/generated files. No framework or dependency was added.

All **53 tests pass** in the writable fixture environment. Browser-source ESLint at the initial cleanup pass: **0 errors, 243 warnings**; subsequent changed editor files pass lint without warnings. Edited/new PHP/JS syntax, runtime syntax, generated manifest/build configuration, and diff whitespace checks pass. Runtime bundles were regenerated explicitly for runtime changes.

Shared helpers cover live debug/query flags, required atmosphere contracts, PHP/editor CEFR normalization, and ZIP/Blender temporary files. Removed the unused editor button shim and its dependencies. Seven assessment builders and grading are shared across DOM/spatial renderers; existing 15-case assessment harness passes. Added fixtures cover CEFR, Greek question responses, debug flag changes, and duplicate resource disposal.

Optimizer domain callers now use `VRodos_Asset_Optimization_Service`. Independent classes own source snapshots and GLB analysis. `inspect_source_glb` is read-only; `prepare_source_glb` explicitly normalizes and refreshes identity at processing boundaries. Asset Readiness and metabox inspection use the read-only path. Metadata is primed in batches of 200. Tests verify no scan writes and missing/stale source identity. Existing stat/hash cache and immutable queue behavior remain. Asset Readiness replaces the obsolete candidate reports with current High/Medium/Low validation, project/status/search filters, pagination, and signed POST row/bulk preparation and retry actions through the existing queue. Ready/processing assets are skipped and retries preserve ready profiles. Background Jobs owns execution monitoring; detailed analysis refresh and Web High regeneration remain in the asset-edit metabox.

Staged-session reads are centralized, including ownership checks shared by inspect/prepare/status/consume. Tests cover missing/invalid manifests, owner mismatch, invalid project, and revoked edit permission. Property presentation/category scripts have ordered enqueue dependencies; common changes stay in the original controller. Primitive-plane refresh behavior is shared with undo. Import execution now has its own service; broader change-side-effect consolidation remains unfinished.

### Media results

| Asset | Before bytes | After bytes |
|---|---:|---:|
| `assets/models/runtime/speaker.glb` | 36,186,752 | 11,787,684 |
| `assets/models/runtime/assessment.glb` | 16,723,120 | 4,806,512 |
| `assets/models/editor/tv.glb` | 200,672 | Removed |
| `assets/models/editor/tv_rotated.glb` | 219,064 | Removed |
| `assets/models/editor/tv_flat_scaled_rotated.glb` | 30,943,596 | Removed |
| `assets/images/hdr/Stonewall_Ref.hdr` | 27,150,890 | Removed |

Total media reduction: **94,829,898 bytes / 90.44 MiB**.

Run `node scripts/optimize-builtin-media.mjs` for a dry run; `--write` explicitly applies resizing using the existing Sharp dependency. Formats/alpha are preserved and no decoder requirement is added. Independent comparison with Git originals verified all four non-image buffer views in each model are byte-identical. Scene/material/accessor JSON is unchanged except buffer layout and JSON normalization of signed zero. Browser comparison with identical cameras/lighting showed consistent appearance at normal viewing size; no close-up pixel-equality claim is made.

The read-only database audit found no references to the small TVs or HDR in posts, postmeta, or options. The flat TV had 52 references, all historical `revision:video:glb_path` fields. Current video loading creates procedural geometry and ignores that field. Plugin/connector and dynamic-path inspection found no live consumer. No database content/revision was deleted.

### Performance evidence

The existing profiler captured published scene 13775 before/after rebuilding the runtime, with FPS meter disabled: RTX 2060, 1280×720 viewport, DPR 1, renderer pixel ratio 1.25, 120 frames, 1.5-second requested trace.

| Measure | Before | After |
|---|---:|---:|
| rAF median | 18.0 ms | 18.0 ms |
| rAF p95 | 197.4 ms | 210.1 ms |
| rAF mean | 71.34 ms | 78.10 ms |
| Meshes / geometries / materials / textures | 332 / 312 / 4 / 7 | Same |
| Resources / transfer | 36 / 51.4 MB | Same |
| Exceptions / failed requests | 0 / 0 | 0 / 0 |
| Console warnings/errors | 7 | 7 |

These short, variable captures do **not** establish a performance gain or a stable regression estimate. No speculative capability-loading change was retained. The sun-occluder list already refreshes on a 2.5-second cache.

### Authenticated editor follow-up (2026-09-11)

Login succeeded on `http://160.40.52.199/wp_vrodos/`. A fresh editor instance loaded the extracted panel/category scripts. Checked model selection, numeric translation, cross-object undo, plane width undo/redo, autosave, and reload. Temporary model-position and plane-width changes were restored exactly. Custom single-player desktop compilation completed all three steps and the published scene rendered its model, textured plane, and atmosphere.

Cross-object undo exposed inconsistent ownership: numeric controls could switch to the command target while the property panel still described the previously selected object. Transform undo/redo now calls the existing selection service, preserving transform mode and synchronizing panel, hierarchy, and gizmo. The browser reproduction and a regression test pass. Keyboard-only focus now captures the initial transform for undo; nine repeated axis handlers share one implementation. Tests cover live-versus-committed changes, rotation conversion, uniform scaling, absent targets, and keyboard-only undo capture.

Optimizer source activation/deletion and worker callbacks now bind the domain service. The lifecycle fixture exercises the extracted domain hook trait. All 26 compiler tests pass. No credentials changed and no server was started.

Remaining work: broader property-side-effect coordination, remaining editor categories, and the staged runtime ownership/performance work below. The login blocker is resolved.

Focused runtime components still delegate into scene-settings state: **the ownership migration is not complete**. No rendering constants, shadow policy, navigation math, library versions, or vendor patches changed. No Custom/Adaptive/networked/headset recompilation matrix or real Quest acceptance is claimed. Validate XR entry/exit, controllers, Greek text, lighting, shadows/reflections, and repeated mount/removal before completing those checkboxes.

No development server was started. No commit or push was performed. Keep media changes distinguishable from behavior refactors during review.

### Import execution extraction (2026-09-11)

`VRodos_Asset_Import_Execution` now owns staged inspection/preparation, conversion, activation, job scheduling, retry, status, and cleanup. The manager retains WordPress hooks, settings, HTTP authentication and responses, with its existing public methods forwarding to the service. All 29 moved method bodies and all manager public signatures were mechanically compared with the previous revision and preserved.

The new HTTP retry fixture verifies success/error envelopes, queue deduplication, expired-source failure, cleanup metadata, and rejection without mutation for unauthorized users. All 49 regression scripts pass (27 compiler, 22 runtime), plus PHP syntax, catalog coverage, build configuration, and diff checks. This package did not run a live Blender conversion or change generated runtime bundles.

### Editor property application follow-up (2026-09-11)

Light property controls and property undo/redo now use `applyEditorLightProperty` for assignment, color, target linking, and helper/shadow synchronization. Numeric, color, and shadow-radius controls share one preview/commit lifecycle. Shared simple property inputs use one undo/save path, including POI/chat fields. Live previews do not save; unchanged commits do not create duplicate undo entries. Focused edits retain their object identity so a stale event cannot modify another selection. The controls declare their required undo-engine enqueue dependency.

The behavioral fixture executes authored input code, the actual undo engine, and light helpers with Three objects. It covers numeric preview/commit, repeated commits, radius and color undo, target replacement undo/redo, stale selection, absent targets, and non-light inputs. All 50 regression scripts pass (23 runtime, 27 compiler); changed browser files pass ESLint and syntax checks, PHP registration passes syntax, and build configuration and diff checks pass. No generated runtime build was needed. Live browser/category acceptance remains outstanding for this package. No server was started and no commit or push was performed.

### Transform coordination and browser checks (2026-09-11)

`transforms.finishObjectChange` coordinates matrix updates, bounds invalidation, light-helper synchronization, proxy synchronization, render requests, and commit-only autosaving. Both the transform service GUI entrypoint and numeric panel edits use it. Edits without a selected object no longer schedule unnecessary saves. The transform input test now executes the actual service with Three objects and verifies bounds/light updates for every preview/commit, including objects without an attached proxy. All 50 regressions, changed JS lint, build configuration, and diff checks pass.

Authenticated Chrome at `http://160.40.52.199/wp_vrodos/`, 1536 x 799 viewport: scene 13775 loaded and rendered; numeric X translation 0 to 2, undo/redo, saving and reload were verified. A canvas gizmo drag changed X to approximately 9.03; undo restored zero. The original plane position [0,0,0] was restored and saved. Console capture after reconnecting contained no errors/warnings; screenshot showed the restored zero position and rendered scene. Browser automation temporarily lost its connection; checks resumed in a fresh tab. Used the available CUA/Playwright browser API with the existing Chrome login. No server was started and no commit/push was performed. Remaining category-specific, broader property coordination, and headset checks are still open.

### Numeric drag regression and popup behavior (2026-09-11)

A browser reproduction exposed mixed cached editor scripts: new property controls called finishObjectChange while the cached transform service lacked it. Added filemtime versions for controls, transforms, undo, and light helpers. Focused inputs now finish keyboard editing before a new scrub begins. Regression tests cover focused translation/rotation/scale scrubs and one undo/save per gesture. Transform undo/redo selects without opening the properties panel.

Browser verification: translation increased by 0.40, rotation by 0.40 degrees, and scale by 0.20 for 40-pixel drags. Undo and redo both kept a closed panel hidden. Relevant runtime suite (23 scripts), changed-file lint, PHP syntax, build configuration, and diff checks passed. Earlier full-suite count remains 50.

Undo/redo popup preference: keep a closed panel closed; explicitly synchronize GUI and property content when restoring selection so an open panel displays the restored values. Regression assertions cover both flags.

### Targeted optimizer row refresh (2026-09-11)

Before the Actionable Assets dashboard was retired, single-row refresh was changed to read the requested asset directly instead of scanning every GLB. Dashboard refresh, aggregation, sorting, and pagination have since been removed. Manual analysis refresh now lives in the asset-edit metabox and uses the shared analysis service without queueing derivatives.

The former row assembly fixture was retired with the dashboard. Real temporary-file source fixtures retain coverage for repeated read-only inspection, content-generation advancement, same-content attachment replacement, and deleted files. Existing lifecycle tests cover cancellation and derivative cleanup, and asset-edit analysis tests cover authorization, nonce validation, saved errors, and refresh without derivative scheduling. These are isolated regressions, not live WordPress replacement/deletion acceptance.

### Shared assessment interaction lifecycle (2026-09-11)

Removed the assessment-specific control pause/play and cursor-reset fallback. Assessment now delegates to the shared overlay that loads earlier in the same scene-components bundle. A regression asserts this required source order and exercises authored lifecycle code: repeated lock/unlock is idempotent, custom movement uses pause/play, desktop movement/look is locked, cursor cleanup runs on release, and the VR preserve-look option leaves HMD look controls untouched. Existing shared behavior was preserved; this package does not add nested-modal ownership or change control restoration policy.

All 52 regression scripts pass (24 runtime, 28 compiler), with build configuration and diff checks passing. Changed-source ESLint has zero errors and one existing chained-assignment warning. Runtime bundles were explicitly rebuilt using the direct Node build entrypoint; only the scene-components bundle changed. Greek spatial/browser/headset acceptance and published-scene recompilation remain outstanding. No server was started and no commit/push was performed.

### First rendering module extraction (2026-09-11)

Moved desktop render pixel-budget parsing, CSS-size resolution, and budget calculation into `vrodos_render_pixel_budget.js`. Quality profiles call `VRODOSMaster.RenderPixelBudget.apply`; the core build catalog loads the module first. The three moved function bodies were compared against the prior Git revision and are identical. No rendering constants, shadow policy, navigation, or library versions changed.

New behavioral fixtures cover uncapped Custom rendering, active-profile and query precedence, invalid overrides, performance defaults, ratio limits, immersive XR exclusion, renderer-size fallback, backing-canvas scaling, and viewport fallback. All 53 regression scripts pass (25 runtime, 28 compiler), plus build configuration and diff checks. Runtime artifacts were rebuilt explicitly. Lint has zero errors; the quality helper retains its existing nine warnings. This is an initial boundary extraction; quality/shadows, celestial lighting, sky/cloud ownership, and browser/headset acceptance remain open. No server was started or commit/push performed.

### Celestial clock extraction (2026-09-11)

Moved accelerated day/night clock selection and date progression into `vrodos_celestial_clock.js`, loaded before quality profiles in the core bundle. Date parsing remains at the caller, and state remains on the existing component. Timing formulas and constants are unchanged, including the 15-second minimum, solar-day wrapping, and continuous lunar date progression. This does not complete celestial lighting or lifecycle ownership migration.

Behavior tests execute the extracted module and cover multiple cycles, duration/date resets, backwards clocks, tick/performance source changes, invalid ticks, minimum duration, and independent component state. Replaced the corresponding formula-text assertions in the Moon regression with these tests; retained Moon integration and vendor safeguards. The shadow fixture now loads the required clock module.

All 54 regression scripts pass (26 runtime, 28 compiler). JS syntax, build configuration, and diff checks pass; changed browser source lint has zero errors and the quality helper's nine existing warnings. Explicitly regenerated the core bundle and manifest. Published-scene recompilation and browser/headset acceptance remain outstanding. No server was started and no commit/push was performed.

### Moon phase module extraction (2026-09-11)

Moved phase normalization, illumination, anti-sun direction, and lunar orientation into `vrodos_moon_phase.js`. The existing `VRODOSMaster.MoonPhase` API retains its properties and now exposes direction and configuration application. Quality profiles use the module, loaded after settings helpers and before quality profiles. All seven moved function bodies were mechanically compared with the prior Git revision and are unchanged. No lighting constants, astronomical position policy, shaders, resource ownership, or vendor patches changed.

New tests execute the module with the settings contract and real Three vectors/matrices. They cover all eight named phases, manual auto/full behavior, preservation of astronomical positions for authored phases, automatic illumination, stable polar orientation, and lunar date/matrix precedence. Replaced the corresponding source-marker assertions with behavioral coverage while retaining Moon integration and vendor-patch checks.

All 55 regression scripts pass (27 runtime, 28 compiler), along with JS syntax, build configuration, and diff checks. Changed browser source lint has zero errors and nine existing quality-helper warnings. The core bundle and runtime manifest were explicitly rebuilt. Celestial lighting, sky/cloud extraction, component state ownership, published-scene recompilation, and browser/Quest acceptance remain open. No server was started and no commit/push was performed.

### Celestial coordinate frame extraction (2026-09-11)

Moved local sun direction, WGS84 frame construction, local/ECEF conversion, direction angles, and world-to-ECEF matrix application into `vrodos_celestial_coordinates.js`. The core build catalog loads the required module before quality profiles. The numeric clamp now lives in the existing runtime settings helpers so both callers share its exact parsing and boundary behavior. All nine moved coordinate function bodies and the clamp were mechanically compared against the prior Git revision and are unchanged. Config-owned frame caching, the authored-world axis mapping, rendering constants, and navigation math are preserved.

Behavioral tests use real Three vectors/matrices and cover equatorial and polar anchors, orthonormal bases, round-trip direction conversion, coordinate bounds, independent config caches, authored azimuth/elevation, missing-input behavior, and matrix application. The shadow fixture loads the required module. All 56 regression scripts pass (28 runtime, 28 compiler), with runtime syntax, catalog coverage, build configuration, and diff checks passing. Full browser-source lint has zero errors and 242 warnings; the new module and shared helper have no warnings, while quality profiles retain nine existing warnings. Runtime artifacts were explicitly rebuilt with the direct Node entrypoint; only the core bundle and runtime manifest changed.

This is a coordinate-math boundary extraction, not completion of celestial lighting, sky/cloud modules, or component lifecycle ownership. Published-scene recompilation and browser/Quest rendering acceptance remain outstanding. No server was started and no commit or push was performed.

### Light smoothing extraction (2026-09-11)

Moved clock selection, smoothing alpha, numeric interpolation, and color interpolation into `vrodos_light_smoothing.js`, loaded before quality profiles in the core chunk. Quality profiles call the required `VRODOSMaster.LightSmoothing` API. All four moved function bodies match the previous Git revision exactly. Direct/indirect and cloud smoothing durations remain at their existing policy call sites. State and reset ownership stay on the existing scene component; no lighting constants, navigation math, or resource ownership changed.

The new regression executes authored code with real Three colors. It covers first samples, live-value initialization, repeated ticks, target changes, independent channels/components, long pauses, backwards clocks, disabled/re-enabled smoothing, invalid numeric targets, clock fallback/source changes, color cloning/interpolation, and the existing component reset contract. The shadow fixture loads the required module. All 57 regression scripts pass (29 runtime, 28 compiler), along with catalog coverage, runtime/generated-core syntax, build configuration, and diff checks. Changed-source lint has zero errors; quality profiles retain nine existing warnings and the new module has none. Runtime artifacts were rebuilt explicitly with the direct Node entrypoint; only the core bundle and manifest changed.

Broader celestial lighting/sky/cloud extraction, lifecycle ownership, published-scene recompilation, and browser/Quest acceptance remain outstanding. No server was started and no commit or push was performed.

### Shadow map compatibility and disposal extraction (2026-09-11)

Moved shadow-map type normalization, Three/A-Frame mapping, diagnostic names, sampler compatibility, and target disposal into `vrodos_shadow_maps.js`. Quality profiles bind the required `VRODOSMaster.ShadowMaps` API, loaded earlier in the core bundle. All six moved function bodies were mechanically compared against the previous Git revision and are unchanged. Scene traversal, forced refresh, material invalidation, diagnostic counters, and shadow tuning stay at their existing call sites.

New behavioral coverage uses real Three render targets/depth textures to verify disposal events, ordering, reference clearing, and repeated cleanup. It also covers Basic/PCF sampler compatibility, type normalization, missing inputs/constants, optional disposal methods, and the existing early return when only a secondary map pass remains. This extraction deliberately preserves that behavior; it does not claim a completed resource-ownership audit. The existing integration fixture loads the required module and continues checking scene-level shadow refresh.

All 58 regression scripts pass (30 runtime, 28 compiler), plus catalog coverage, runtime/generated-core syntax, build configuration, and diff checks. Changed-source lint has zero errors, with nine existing quality-helper warnings and none in the new module. Explicit rebuilding through the direct Node entrypoint changed only the generated core bundle and runtime manifest. Broader shadow/lifecycle ownership, published-scene recompilation, and browser/Quest validation remain outstanding. No server was started and no commit or push was performed.

### Shadow subsystem extraction (2026-09-11)

Moved 67 functions and component methods (roughly 1,500 lines) out of quality profiles into `vrodos_shadow_runtime.js`. The module now owns shadow-role classification, terrain self-shadow depth material application, contact-shadow stabilization, adaptive bounds/frustum fitting, static/dynamic refresh policy, dirty-update coalescing, navigation throttle/settle timers, shader/resource compatibility refresh, diagnostics, and presented-light transforms. The existing component methods remain on `VRODOSMaster.SceneSettingsHelpers`; quality profiles assembles them from the required shadow module. Five explicit host callbacks provide debug settings, day/night state, time, and immersive navigation. Existing component state, resource tracking, and teardown ownership are unchanged.

AST comparison against the previous Git revision verified all 67 moved function/method bodies, all retained function bodies, and the moved constants/bindings are identical apart from source positions. No rendering constants, navigation math, public component method signatures, dependency versions, or vendor patches changed. The core catalog loads the shadow module before quality profiles; the runtime core bundle and manifest were regenerated explicitly through the direct Node build entrypoint.

The new subsystem regression uses real Three geometry, lights, cameras, and depth materials. It covers hidden/ancestor/navmesh/media role precedence, material participation, terrain depth-material reuse/tracking/restoration, strong-contact bias stabilization, frustum containment, desktop/headset map-size policy, coalesced dirty flushes, program-refresh deduplication, static/dynamic policy, navigation throttle/distance/settle/cancellation, and immersive presented-transform revisions/container ownership. Existing integration fixtures still exercise the assembled quality helper. All 59 regression scripts pass (31 runtime, 28 compiler); runtime syntax, generated-core syntax, catalog coverage, build configuration, and diff checks pass. Changed-source lint has zero errors and the same nine quality-helper warnings; the shadow module has none.

The roadmap now separates the completed shadow extraction from remaining render/material quality, celestial lighting, sky, and cloud work. Component lifecycle/state migration and the full resource audit are still unfinished. Published-scene recompilation and live browser/Quest visual acceptance were not performed in this package. No server was started and no commit or push was performed.

### Celestial lighting subsystem extraction (2026-09-11)

Moved 52 functions/component methods and 14 constant declarations (roughly 1,600 lines of lighting logic) into `vrodos_celestial_lighting.js`. The module owns calibrated celestial anchors/interpolation, direct sun/moon visibility, night reflections/stars, indirect sky/PBR/ambient fill policy, exposure selection, A-Frame helper/default-light handling, Takram light creation/reuse/removal, readiness refresh, and presented light synchronization. Quality profiles creates the required module with the existing shadow interface and explicit host callbacks for sky/cloud integration and settings. Public component methods remain installed on `VRODOSMaster.SceneSettingsHelpers`; existing scene-component state and lifecycle ownership are preserved.

AST comparison against the previous Git revision verified every moved function/method, the 14 moved constant declarations, and all retained function bodies are identical apart from source positions. The core build catalog loads celestial lighting before quality profiles; runtime artifacts were explicitly rebuilt with the direct Node entrypoint. Only the core bundle and runtime manifest changed among generated artifacts.

The new regression loads the actual assembled quality, shadow, coordinate, settings, and smoothing modules with real Three scene objects. It tests horizon thresholds, static exposure anchors, authored exposure/cycle precedence, cached profile identity, moon-dependent reflections/stars, smoothing durations, sun/moon shadow ownership, light reuse/reattachment, cloud attenuation and first-sample timing, neutral direct lighting below the horizon, retained indirect fill, removal, missing-texture failure, and the existing DOM helper path. Takram-specific light classes are test doubles; this is not a GPU shader or visual test. Moved Moon formula markers were replaced with behavioral assertions; vendor/shader provenance safeguards follow both source modules.

All 60 regression scripts pass (32 runtime, 28 compiler), together with runtime/generated-core syntax, build configuration, and diff checks. Changed-source lint has zero errors and the same nine quality-helper warnings; the new module has none. No rendering constants, navigation math, dependency versions, or vendor patches changed. Remaining work includes sky/cloud and render/material extraction, component lifecycle migration, and resource ownership auditing. Published-scene recompilation and browser/Quest visual acceptance were not performed. No server was started and no commit or push was performed.

### Collision-safe derivative queue fix (2026-09-11)

Production diagnosis reproduced the standalone headset build waiting at 4/10 assets and 99% while the category-based Web derivative family was already complete. A decoration asset with scene collision enabled requires a different immutable geometry-protected variant. Compiler preflight previously kept waiting on the completed family instead of scheduling that variant.

Preflight now preserves initial family ordering, then joins or queues the exact scene-requested variant through `ensure_derivative()`. Existing matching jobs use their own progress and queue recovery on subsequent polls. Geometry protection, texture caps, runtime rendering, and source assets are unchanged. This is a behavioral fix separate from the rendering extractions.

Regression coverage checks both geometry-policy mismatch directions, real pending-job progress, build priority, repeated-poll deduplication, and readiness after the required variant completes. The new regression fails against the previous implementation. All 28 compiler regression scripts, PHP syntax, build configuration, and diff checks pass. No runtime bundles need regeneration. Production deployment and a successful rebuild of project 1098 remain outstanding; deploy the PHP fix, retry the headset build, and let the existing scheduler generate the missing variants. No commit or push performed.

### Private admin image thumbnail fix (2026-09-11)

WordPress image downsizing was replacing the private-media endpoint basename with an image thumbnail filename, producing `/wp-admin/...-300x300.png` requests and 404s in the asset edit page. Storage now handles `image_downsize` for private image attachments: named and dimension-array requests select the existing metadata size and return its authenticated delivery URL, constrained dimensions, and intermediate-size flag. Full-size and unavailable-size requests retain WordPress's original-image behavior. Public attachments and private non-image files keep their existing handling. Authorization and private-media serving remain unchanged.

Added storage regression coverage for named sizes, dimension arrays, full/missing sizes, missing metadata, public attachments, and private GLBs. All 28 compiler regression scripts, PHP syntax, build configuration, and diff checks pass. No generated runtime outputs are affected. Production asset-page reload validation remains outstanding after deployment. This addresses the image 404, not the separate browser Permissions-Policy/TinyMCE warnings. No commit or push performed.

### Production build verification and compressed texture mipmaps (2026-09-11)

Reproduced the production headset build for project 1098 after the queue fix deployment: the dialog reached Build Successful, Step 3 of 3. No further queue change was needed. The older published desktop page had `selChoice=1` (Color, #eeeeee) despite atmosphere/clouds being enabled; switching only the browser runtime to Horizon restored the blue sky. The user chose to change the saved background themselves, and the subsequently opened published page reported headset/Horizon.

Separately, material quality enhancement was setting `generateMipmaps=true` on KTX2 compressed textures. Three.js requires embedded mip chains for compressed data. The helper now disables generation for compressed textures, uses embedded mip filtering when multiple levels exist, and selects linear filtering for a single level. Ordinary image generation and video handling are preserved. Regenerated the core bundle explicitly with the direct Node build entrypoint; no other generated artifacts changed.

The new regression uses real Three textures and covers embedded mip preservation, single-level filtering, repeated refresh, color-space/anisotropy behavior, ordinary images, and videos. All 33 runtime scripts, runtime syntax and build configuration pass; changed-source lint has zero errors and nine existing warnings. Diff checks pass. A browser-only correction of 15 compressed textures in the published headset/Horizon page yielded zero invalid-generation flags and a subsequent WebGL NO_ERROR sample with no context loss. This is not a deployed-code or physical Quest acceptance test; deploy the updated core bundle and recompile for the planner cache-busting URL. The production page was not modified on disk by this browser test. No commit or push performed.

### Render and material quality extraction (2026-09-11)

Moved the three renderer-quality, material-profile, and reflection-intensity component methods (roughly 275 lines) into `vrodos_render_quality.js`. Quality profiles assembles the required `VRODOSMaster.RenderQuality` module with explicit shadow, celestial-lighting, and sky/cloud host interfaces. The public methods remain on `SceneSettingsHelpers`; component state, material tracking, shadow invalidation, and lifecycle ownership remain unchanged. The low-level texture/material utilities and compressed-texture mipmap fix remain in `vrodos_master_rendering.js`.

AST comparison against HEAD verified all three moved methods and all 175 retained functions/methods are identical apart from source positions. Behavioral coverage uses real Three scenes/materials with renderer and host test doubles to exercise desktop quality and oversampling, XR pixel-ratio preservation, composer/direct tone mapping, shared-material deduplication, hidden navmesh exclusion, explicit media overrides, shadow-aware reflection policy, retained smoothing state, and both sun- and moon-dominant reflection attenuation. The corresponding moved formula-text assertion was replaced with behavioral coverage; existing lighting/shadow integration fixtures load the required module.

All 62 regression scripts pass (34 runtime, 28 compiler). Runtime and generated-core syntax, build configuration, catalog coverage, and diff checks pass. Full browser-source lint has zero errors and 242 existing warnings; the new module has no warnings. Runtime artifacts were explicitly rebuilt using the direct Node entrypoint; only the core bundle and runtime manifest changed among generated outputs.

No rendering constants, navigation math, library versions, vendor patches, or texture filtering policies changed. Sky/cloud extraction, component lifecycle migration, and resource-ownership auditing remain open. Published scenes were not recompiled, and browser/physical Quest visual acceptance was not performed. No server was started and no commit or push was performed.

### Cloud light occlusion extraction (2026-09-11)

Moved 11 functions and 24 constants (roughly 400 lines) into `vrodos_cloud_occlusion.js`. The required `VRODOSMaster.CloudOcclusion` module owns sun/moon coverage and disk attenuation, shadow factors, smoothing policy, shared diagnostics, and Moon-related star recovery. Quality profiles supplies explicit math, debug, logging, and celestial visibility callbacks; visibility callbacks resolve after celestial-lighting assembly. Existing public helpers, diagnostic object identity, component smoothing state, and reset ownership are preserved. Cloud rendering, disk sampling, sky composition, and lifecycle ownership remain at their existing boundaries.

AST comparison against HEAD verified all 11 moved functions and all 164 retained functions/methods are unchanged apart from source positions. All 24 moved constant declarations match. The cloud/Moon regression now executes the authored module with the real light-smoothing module instead of copied Moon attenuation/star-recovery formulas. Coverage includes clear/partial/opaque samples, authored/effective coverage precedence, neutral and disabled states, horizon/illumination gates, diagnostic identity and logging, first samples, static/day-night smoothing durations, independent component state, shadow factors, and star recovery. Existing assembled lighting/shadow fixtures load the required module and pass; shader/vendor provenance checks remain intact.

All 62 regression scripts pass (34 runtime, 28 compiler), together with runtime/generated-core syntax, catalog coverage, build configuration, and diff checks. Full browser-source lint has zero errors and 242 existing warnings; the new module has no warnings and quality profiles retains nine. Runtime artifacts were explicitly rebuilt through the direct Node entrypoint; only the core bundle and runtime manifest changed among generated outputs.

This completes the cloud-light occlusion boundary, not the remaining sky/cloud rendering extraction or resource/lifecycle migration. Rendering constants, navigation math, dependencies, and vendor patches are unchanged. Published scenes were not recompiled; browser and physical Quest visual acceptance remain outstanding. No server was started and no commit or push was performed.

### Scene sun occlusion extraction (2026-09-11)

Moved five functions (roughly 175 lines) into `vrodos_sun_occlusion.js`. The required `VRODOSMaster.SunOcclusion` module owns scene blocker selection, target caching, triangle-count eligibility, raycast sampling, and application to native sun, sprite/haze visibility, and lens flare. Quality profiles supplies the existing shadow classification interface and native-sun setter. All call sites, component-owned caches, and cleanup ownership remain unchanged.

AST comparison against HEAD verified all five moved functions and all 159 retained functions/methods are unchanged apart from source positions. The 2500ms target cache, 300ms result cache, 60000-triangle eligibility limit, ray origin/near/far rules, and cloud ownership gates are preserved. Behavioral tests execute real Three scenes, geometry, cameras, raycasts, and the actual shadow helpers. They cover blockers and exclusions, hidden ancestors, alpha-tested materials, indexed/non-indexed geometry, cache refresh and object movement, camera position, distance limits, independent state, cloud disk ownership, and restoration of base flare intensity. A raycast double tests dense-geometry/BVH eligibility; it does not claim validation of the BVH implementation. Existing lighting/shadow integration fixtures load the required module.

All 63 regression scripts pass (35 runtime, 28 compiler), plus runtime/generated-core syntax, build configuration, catalog coverage, and diff checks. Full browser-source lint has zero errors and 242 existing warnings; the new module has none and quality profiles retains nine. Runtime artifacts were rebuilt explicitly using the direct Node entrypoint; only the core bundle and runtime manifest changed among generated artifacts.

Rendering constants, navigation math, dependencies, and vendor patches are unchanged. Remaining sky/cloud rendering extraction, component lifecycle migration, and resource auditing are still open. Published scenes were not recompiled, and browser/physical Quest visual acceptance was not performed. No server was started and no commit or push was performed.

### Desktop walking direction fix (2026-09-11)

The published virtual-production project 9406 / scene 9407 was running walkable navigation. Its runtime used the A-Frame camera entity Group's +Z direction for desktop walking while the actual Three camera looked along -Z. W therefore moved backward and S forward. Desktop walking now uses the actual camera through the existing camera resolver, renamed `getNavigationCameraObject` for its shared walking/flying use. Removed the desktop-only right-vector negation so A/D remain correct with the camera basis. Immersive movement transforms, collision handling, and flight calculations are unchanged.

The new regression fails against the previous implementation and passes with the fix. It uses real nested Three Groups and a PerspectiveCamera, exercising keyboard/arrow input across four yaw angles and three pitch angles, forward/backward/strafe direction, and pitch-independent walking speed. All 63 runtime/compiler scripts pass, along with runtime/generated-bundle syntax, build configuration, and diff checks. Changed-source lint has zero errors and five existing warnings. Explicit runtime rebuilding changed only the A-Frame components bundle.

Deploy the updated source/bundle and recompile the published scene for a fresh cache-busting URL; the live server has not been patched by this task. Browser/physical Quest acceptance of the deployed fix remains outstanding. No development server was started and no commit or push was performed.

### Sun sprite texture and preset extraction (2026-09-11)

Moved three functions (roughly 110 lines) from quality profiles into the required `VRODOSMaster.SunSprite` module in `vrodos_sun_sprite.js`. The module owns sun/haze canvas texture generation and horizon sun presentation presets. Existing call sites, per-scene texture caches, sprite creation, and disposal ownership are unchanged. The core catalog loads the module before quality profiles, and assembled lighting/shadow fixtures load the same dependency.

Mechanical comparison against HEAD verified all three moved functions and all retained quality-profile source are identical after line-ending normalization, apart from the new required-module binding. Texture sizes, radial gradients, alpha dithering, filtering, and presentation constants are preserved. Behavioral coverage uses real Three CanvasTextures with a recording canvas context to verify drawing inputs, alpha-only dithering/clamping, transparent pixel preservation, cache reuse without repeated uploads, independent scene caches, unavailable document/context handling, retries, and atmosphere/non-atmosphere presets. This does not exercise browser canvas rasterization or GPU rendering.

All 64 regression scripts pass (36 runtime, 28 compiler), with catalog coverage, runtime/generated-core syntax, build configuration, and diff checks passing. Full browser-source lint has zero errors and 242 existing warnings. Runtime artifacts were rebuilt explicitly through the direct Node entrypoint; only the core bundle and runtime manifest changed among generated outputs.

Remaining sky/cloud rendering extraction, component lifecycle migration, and resource auditing remain open. Published scenes were not recompiled; browser and physical Quest visual acceptance were not performed. No development server was started and no commit or push was performed.

### Lights-only gradient sky extraction (2026-09-11)

Moved three functions (roughly 100 lines) into the required `VRODOSMaster.GradientSky` module in `vrodos_gradient_sky.js`: lights-only gradient color presets, mesh creation/update, and removal. Quality profiles retains policy, call sites, and scene-owned state. Lower-haze colors and direct Takram sky calibration remain in quality profiles. Core build ordering and assembled lighting/shadow fixtures load the new dependency before quality profiles.

Mechanical comparison against HEAD verified all moved functions, including GLSL shader text, and all retained quality-profile source are identical after line-ending normalization apart from the module binding. Behavioral tests use real Three geometry, materials, scene groups, and disposal events to cover presets/defaults, rendering flags, raycast exclusion, mesh/material/uniform reuse, visibility restoration, parent reattachment, independent scene resources, detach-before-dispose ordering, repeated removal, recreation, and missing inputs. This is not a GPU shader or browser visual test.

All 65 regression scripts pass (37 runtime, 28 compiler), plus runtime/generated-core syntax, build configuration, catalog coverage, and diff checks. Full browser-source lint has zero errors and 242 existing warnings. Runtime outputs were rebuilt explicitly through the direct Node entrypoint; only the core bundle and runtime manifest changed among generated artifacts.

Remaining sky/cloud extraction, component lifecycle migration, and the full resource-ownership audit remain open. Published scenes were not recompiled; browser/physical Quest acceptance was not performed. No development server was started and no commit or push was performed.

### Complete atmosphere-visual subsystem extraction (2026-09-11)

Moved 70 functions and 22 constants (roughly 2,000 lines) from quality profiles into `vrodos_atmosphere_visuals.js`. The required `VRODOSMaster.AtmosphereVisuals.create` factory assembles sky materials, native/fallback stars, Moon textures and shader state, cloud sun-disk presentation, sun/haze sprites, cloud shadow-length routing, direct-sky calibration/reveal gates, and legacy environment suppression/handoff. Explicit lighting, cloud, shadow, and host interfaces replace the previous closure dependencies. Lighting and sun-occlusion callbacks resolve visuals lazily after assembly; all public scene helper signatures and call sites are preserved.

Quality profiles retains configuration and policy, precomputed atmosphere resource creation, scene component state, lifecycle entry points, and background/day-night orchestration. Cloud raymarching and postprocessing passes remain in their existing postprocessing module. This completes the remaining visual-assembly extraction from quality profiles; it does not complete the component ownership migration or resource audit. The next cohesive package is lifecycle/state ownership in `vrodos-atmosphere`, with repeated initialization/removal and resource cleanup validation.

AST comparison against HEAD verified all 70 moved functions, 22 constants, and 81 retained functions/methods are identical apart from source positions, including shader text. The subsystem regression executes real Three objects with loader, DOM, and Takram-material test doubles. It covers sky/material reuse, star catalogue deduplication and binary geometry, fallback/native stars, Moon uniforms/defines and texture settings, load failures/stale callbacks, cloud disk hysteresis and native SUN invalidation, visibility/probe behavior, direct-sky shader patch success/failure and warmup gates, repeated visual disposal, and deferred legacy suppression. Moved Moon formula/implementation-marker assertions were replaced with executed behavior coverage; vendor/provenance checks follow the extracted module. Existing assembled lighting/shadow regressions continue to load and exercise all required modules.

All 66 regression scripts pass (38 runtime, 28 compiler); runtime/generated-core syntax, build configuration, catalog coverage, and diff checks pass. Full browser-source lint has zero errors and the same 242 warnings; one existing unused visual helper warning moved with its function. Runtime artifacts were explicitly regenerated through the direct Node entrypoint; only the core bundle and runtime manifest changed among generated outputs.

Rendering formulas, constants, navigation math, dependencies, and vendor patches are unchanged. Published scenes were not recompiled, and browser/GPU/physical Quest visual acceptance was not performed. No development server was started and no commit or push was performed.

### Atmosphere component resource ownership (2026-09-11)

`vrodos-atmosphere` now owns the atmosphere resource state, precomputed generator creation/disposal, and scheduled visual refresh handles. The existing `ensurePmndrsAtmosphereResources()` and `disposePmndrsAtmosphere()` scene-settings methods delegate to that owner. `_pmndrsAtmosphereState` is a read-only view of the component-owned state after binding, preserving existing visual, lighting, reflection, and diagnostic readers without duplicating ownership. Configuration and resource-profile selection remain in quality profiles.

Profile replacement disposes the previous visual resources/generator before allocation. Late precompute completions or failures cannot publish into a removed/replaced generation. A generator allocated before a synchronous update failure is disposed before the existing half-float retry. Duplicate generation code is shared; precision selection, fallback signature, scattering flags, rendering formulas, and shaders are preserved. Active visual refreshes retain their immediate/frame/50ms/200ms sequence; component disposal cancels handles and invalidates callbacks already queued for delivery. Frame/timer handles are tracked separately even when their numeric IDs overlap. Inactive profiles have no deferred atmosphere owner.

Scene-settings teardown removes the atmosphere component after disabling both composer paths, releasing its retained settings reference. Component removal works even if A-Frame has already removed its component-map entry. Repeated disposal/removal is safe; component reattachment binds the existing scene-settings facade to a fresh owner. This package does not migrate all lighting/reflection/sprite scratch state or finish the global GPU/listener audit.

The new lifecycle regression exercises the actual registered component and assembled quality-profile facade with Three textures and controlled generator/timer doubles. It covers reuse, profile replacement, stale resolve/reject, synchronous/asynchronous failure, half-float policy, disposal exceptions, overlapping handle IDs, canceled callbacks, repeated removal, reattachment, tick ordering, and the authored scene-settings teardown order. The atmosphere-visual fixture now uses the real component scheduler. All 67 regression scripts pass (39 runtime, 28 compiler); syntax, generated build configuration, catalog, and diff checks pass. Full browser-source lint reports zero errors and 242 existing warnings. Runtime rebuilding changed only the core and A-Frame components bundles.

Published clients were not recompiled; browser/GPU/physical Quest checks remain outstanding, especially active precompute removal/re-entry and profile switching. No development server was started and no commit or push was performed.

### Quest report and atmosphere auxiliary resource audit (2026-09-12)

The user reported testing on Quest and that everything looked fine after the atmosphere ownership migration. This records user-reported visual acceptance of that build; it does not claim a measured memory test, the complete device/profile matrix, or validation of the cleanup changes below.

The follow-up source audit found that removing the generated sun/haze entities left their manually created SpriteMaterials undisposed, while component teardown omitted cached sun/haze textures and the lights-only gradient sky. The vendored A-Frame `removeObject3D` detaches objects without disposing their resources. Three Sprite geometry is shared globally, so disposing the entire sprite through the general resource helper would incorrectly release shared geometry.

Sun clearing now detaches each generated sprite and disposes only its owned material through RuntimeResources. Active presentation toggles retain the canvas textures for reuse. A separate auxiliary teardown callback runs on atmosphere component removal, even without precomputed atmosphere state: it clears sprites, disposes/nulls cached sun/haze textures, removes/disposes the gradient mesh, and removes the cloud sun overlay. Sprite creation binds the component owner before allocation. Scene-settings no longer duplicates generated sun/haze cleanup. Rendering formulas, shaders, texture generation, profile replacement policy, and navigation are unchanged.

| Resource | Release boundary | Preservation rule |
| --- | --- | --- |
| Sun/haze SpriteMaterials | Generated sprite removal | Detach first; never dispose shared Sprite geometry |
| Sun/haze cached CanvasTextures | Atmosphere component removal | Keep across active sun/cloud presentation toggles |
| Lights-only gradient geometry/material | Existing gradient removal and component removal | Clear cached mesh reference; repeated removal is safe |
| Cloud sun DOM overlay | Atmosphere component removal | Active presentation still hides/reuses it |
| Sky/stars/Moon and precompute generator | Existing resource-generation disposal | Retains previously tested async guards and replacement semantics |

The regression uses real Three sprites, materials, textures, gradient geometry, disposal events, and the registered atmosphere component with a small DOM/canvas double. It verifies sprite-only ownership, material release, active texture reuse, removal without precomputed state, repeated teardown, reattachment with fresh textures, overlay removal, and preservation of another sprite's material and globally shared geometry. All 68 scripts pass (40 runtime, 28 compiler), plus runtime/generated-bundle syntax, build configuration, catalog, and diff checks. Full browser-source lint has zero errors and 242 existing warnings. Explicit rebuilding through the direct Node entrypoint changed only the core and A-Frame components bundles.

The broader listener/GPU audit and integrated browser/profile-switching matrix remain open. Reflection lifecycle ownership is the next cohesive refactor package. No published clients were recompiled in this task; the new cleanup has not been retested on Quest. No server was started and no commit or push was performed.

### Reflection component lifecycle ownership (2026-09-13)

`vrodos-reflections` now owns HDR request identity/status, HDR and probe render targets, the shared cube camera/PMREM generator, Takram sky PMREM, capture timing/vectors, and reflection-specific interpolation state. The existing scene-settings helper signatures delegate to the component; diagnostic and composer readers use read-only state views. Reflection policy and material traversal remain in their existing modules. Shared scene queries, quality-refresh scheduling/listeners, and atmosphere resources retain their existing owners. Inactive profiles do not allocate a reflection owner through helper calls.

Scene-settings teardown removes the reflection component after composer shutdown. Removal invalidates pending HDR loads, disposes resources, detaches the camera, clears its installed environment, and releases the settings reference, including when A-Frame has already removed the component-map entry. Late successes dispose their input textures; late failures cannot affect a replacement owner. HDR conversion and shader preparation failures release temporary textures/generators. Repeated removal and reattachment are covered. The now-unused scene-settings disposal wrapper was removed.

AST comparison against HEAD verified that 20 of the 21 existing scene-probe/shared helper bodies are identical after normalizing owner-to-settings routing. The remaining helper contains the intended HDR request/cleanup changes. Capture thresholds, resolution/filtering, exclusion rules, retry timing, Takram single-PMREM policy, intensity formulas, shaders, dependencies, and navigation are unchanged. The old Takram implementation-text assertion was replaced by executed lifecycle coverage.

All 71 regression scripts pass (42 runtime, 29 compiler). Tests exercise the actual component/helpers with real Three resources and controlled HDR/PMREM/capture doubles, including source and resolution changes, independent scenes, stale loads, conversion failures, repeated teardown, capture guards/restoration, static and slow-dynamic timing, Takram readiness retries/single capture, smoothing, and authored scene-settings teardown. Runtime/generated-bundle syntax, build configuration, catalog coverage, and diff checks pass. Full browser-source lint has zero errors and 247 existing warnings; the changed sources introduce no new warnings. `npm run build:runtime` succeeded; only the core and A-Frame components bundles changed among generated outputs.

The authenticated development editor recompiled project 13774 / scene 13775 as its existing Custom single-player desktop build. A fresh editor session recovered from a stale-tab save failure. Chrome rendered the model, textured plane, and Takram atmosphere. Live diagnostics verified the bound reflection owner, read-only settings view, and installed Takram PMREM. Temporary in-memory switches through the existing settings/profile API successfully loaded HDR and captured scene-probe PMREM. Removing the actual A-Frame reflection component released cube/PMREM targets exactly once, detached the camera, cleared its environment/settings reference, and reattachment captured a fresh environment. No JavaScript errors were observed; the compile-performance warning remained. The validation tab was reloaded to restore authored settings, then closed. These checks do not establish performance or full visual parity across devices; physical Quest and the wider build/profile matrix were not tested.

Remaining lighting/render ownership, the complete GPU/listener audit, and the full Custom/Adaptive/networked/headset and physical Quest matrix remain open. No development server was started and no commit or push was performed.

### FPS meter render-profile ownership (2026-09-14)

The working tree was clean before this package. After inspecting the remaining render ownership work, FPS lifecycle was selected as a bounded subsystem: scene-settings still owned its instance and DOM node, and pending stats-module callbacks could recreate a meter after removal. The render-profile component now owns the meter, pending request epoch, and cleanup. Scene-settings retains the existing enable/disable/sync methods and request/debug policy; profiler readers use read-only state views. Teardown removes the render-profile component after composer shutdown. Repeated removal and reattachment release the settings reference and start with fresh meter state.

Inspection of the locked stats-gl 4.2.3 WebGL implementation found that initialization wraps renderer.render, while disposal does not undo that wrapper. The owner installs a releasable forwarding function: active profiling still uses the upstream wrapper, removal restores the original render when it is still the active function, and references retained by a composer become pass-through calls. Removal never overwrites a newer composer render function. Meter disposal uses RuntimeResources and releases the upstream resources/listeners; failed initialization also cleans partial state. Rejected or invalidated lazy-load callbacks cannot revive a removed owner. No vendor patch, dependency, rendering formula, navigation behavior, panel setting, placement, or lazy-chunk policy changed.

One focused lifecycle regression executes the actual registered component and authored scene-settings delegates with the locked stats-gl StatsCore renderer patch/profiling/disposal code. A small DOM/panel double covers mounting, policy toggles, repeated enablement/removal, independent owners, reattachment, deferred-load cancellation/rejection, partial and asynchronous initialization failures, cleanup exceptions, retained composer render references, tick order, and authored teardown. Existing atmosphere/reflection teardown fixtures were updated for the additional component removal. This does not validate browser canvas drawing, WebGL driver resources, or headset display.

All 77 regression scripts pass (45 runtime, 32 compiler), including catalog coverage. Runtime/generated-bundle syntax, build configuration, and diff checks pass. Full browser-source lint reports zero errors and 248 warnings; the render-profile source has no warnings and scene-settings retains its ten pre-existing warnings. npm run build:runtime succeeded; only the A-Frame components bundle changed among generated artifacts.

The user questioned the growing test count. Count alone is not evidence of value; a focused audit of duplicate fixtures and implementation-text assertions is recorded above. Keep the FPS regression because it covers observed lifecycle defects and the real upstream render wrapper, rather than adding more assertion-only scripts.

Remaining lighting/render ownership, the complete GPU/listener audit, and integrated browser/Quest/profile coverage remain open. Published scenes were not recompiled and no browser/GPU/physical Quest acceptance is claimed for this package. No development server was started and no commit or push was performed.

### Quality-refresh scheduling ownership (2026-09-14)

The working tree was clean before this package. The render-profile component now owns the quality-refresh timer and pending model-settle flag. Scene-settings retains its queueQualityRefresh() entrypoint and shares getRenderProfileOwner() with the FPS delegates. The scheduler was removed from the reflection helper module; scene-settings no longer initializes or disposes its timer. Scene mutation/model listeners, shared query caches, and quality application policy remain on scene-settings.

The existing 50 ms delay, coalescing semantics, settle-request precedence, and quality-before-probe order are preserved. Component removal cancels queued work and invalidates callbacks already delivered to the event loop; callbacks cannot affect a replacement owner. A valid zero timer handle coalesces correctly. Removal during quality application does not call the probe through a released settings reference. No rendering formulas, settings, shaders, dependencies, navigation, or vendor patches changed.

Extended the existing FPS/render-profile lifecycle fixture rather than adding a regression script. Coverage includes independent scenes, repeated requests, default/explicit settle flags, reentrant batches, removal, stale callback delivery, reattachment, and actual scene-settings teardown. All 78 existing scripts pass (46 runtime, 32 compiler), plus runtime syntax, build configuration, catalog coverage, and diff checks. Full browser-source lint reports zero errors and 249 warnings; comparing edited files with HEAD shows unchanged warning counts (ten in scene-settings, zero in the other two sources). npm run build:runtime succeeded; only the core and A-Frame components bundles changed among generated outputs.

Remaining lighting/shadow lifecycle ownership and the full GPU/listener audit stay open. Published clients were not recompiled; browser/GPU/physical Quest visual acceptance was not performed. No development server was started and no commit or push was performed.

### Shadow-flush scheduling ownership (2026-09-15)

The working tree was clean before this package. The render-profile component now owns the coalesced shadow-flush handle and its scheduler type. Scene-settings exposes `queueShadowFlush()` through the existing render-profile owner lookup; `markShadowDirty()` retains shadow eligibility, dirty state/reason counters, and debug overlay updates. Scene-settings no longer initializes or cancels the handle. Shadow fitting, navigation settle scheduling, dirty/diagnostic scratch state, resource policy, and lighting ownership remain in their existing locations.

Active requests still coalesce until the next animation frame, or a 16 ms timer when animation frames are unavailable. A zero-valued handle now coalesces correctly. Owner removal cancels only the scheduler that allocated the handle, so an unrelated timer/frame with the same numeric ID is preserved. Callbacks already queued for delivery cannot flush through a removed owner or affect its replacement. Reentrant requests form a new batch and independent scenes retain separate schedules. No shadow/rendering formulas, shaders, settings, navigation math, dependencies, or vendor patches changed.

Extended the existing shadow subsystem and FPS/render-profile fixtures; no regression script was added. Coverage executes the actual shadow helpers, registered render-profile component, and scene-settings delegates with real Three scene resources. It checks disabled shadows, latest-reason coalescing, zero handles, both scheduler paths, reentrant batches, independent scenes, repeated removal, stale callbacks, reattachment, and actual scene-settings teardown with simultaneous quality/shadow work.

All 81 existing regression scripts pass. Runtime/generated-bundle syntax, build configuration, catalog coverage, and diff checks pass. Full browser-source lint reports zero errors and 249 warnings, matching the previous package. `npm run build:runtime` succeeded; only the core and A-Frame components bundles changed among generated outputs.

Navigation shadow-settle scheduling, remaining lighting/shadow state ownership, and the complete GPU/listener audit remain open. Published clients were not recompiled; browser/GPU/physical Quest visual acceptance was not performed. No development server was started and no commit or push was performed.

### Navigation shadow-settle scheduling ownership (2026-09-15)

The working tree was clean before this package. `vrodos-render-profile` now owns the navigation shadow-settle timer and its cancellation generation. The shadow helper retains eligibility checks, delay validation, options, reason suffixes, and the forced settle refresh. Its existing clear entrypoint delegates to the owner. Component removal cancels the timer; scene-settings no longer duplicates that cleanup.

Replacement, explicit cancellation, loss of eligibility, and removal invalidate callbacks already queued for delivery. Zero-valued timer IDs are canceled correctly. Invalid/nonpositive delays retain the existing behavior of leaving pending settle work alone. Navigation thresholds, throttling, shadow fitting, refresh formulas, rendering policy, shaders, and dependencies are unchanged. Navigation diagnostics and scratch state remain on scene-settings.

Extended the existing shadow and render-profile lifecycle fixtures without adding scripts. Tests execute actual helpers and owner methods for timer replacement, explicit cancellation, zero IDs, delay validation, eligibility changes, independent scenes, removal, stale callbacks, reattachment, and scene teardown with simultaneous quality, shadow-flush, and navigation-settle work. All 81 regression scripts pass; lint has zero errors and 249 existing warnings. Runtime syntax, build configuration, catalog, and diff checks pass. `npm run build:runtime` succeeded; only the core and A-Frame components bundles changed among generated outputs.

Remaining lighting/shadow scratch-state ownership and the full GPU/listener audit stay open. Published clients were not recompiled; browser/GPU/physical Quest acceptance was not performed. No development server was started and no commit or push was performed.

### Shadow refresh and adaptive-fit state ownership (2026-09-15)

The working tree was clean before this package. Render-profile now owns 19 fields covering shadow dirty state, refresh counters/reasons, navigation refresh diagnostics/throttling, adaptive-fit timestamps/center, and cached camera positions. Shadow helpers write the owner's state; scene-settings retains read-only field views for existing diagnostics and helper readers. Component removal releases the state and reattachment starts with fresh counters and vectors. Calls without an active owner do not recreate state.

Delayed adaptive-fit frame/80 ms callbacks now check their captured owner before running, preventing removed-generation work from fitting shadows or marking a replacement owner's state dirty. Active scheduling, navigation thresholds, fitting math, shadow policy, shaders, dependencies, and vendor patches remain unchanged. Those deferred handles are still not centrally canceled; their full resource audit remains open. Shadow material/program compatibility counters, presented-light caches, celestial state, and the debug overlay remain at their existing ownership boundaries.

Extended the existing shadow fixture to cover all 19 read-only views, independent scene vectors, diagnostic parity, removal, fresh state on reattachment, no-owner calls, and stale adaptive-fit callbacks. Updated celestial-lighting and shadow-compatibility fixtures to use the actual registered owner. No regression script was added. All 81 tests pass; runtime syntax, build configuration, catalog, and diff checks pass. Lint reports zero errors and 249 existing warnings. Runtime rebuilding changed only the core and A-Frame components bundles.

Remaining lighting/shadow resources and state, the complete GPU/listener audit, and integrated browser/Quest acceptance remain open. Published scenes were not recompiled. No development server was started and no commit or push was performed.

### Adaptive shadow-fit callback cleanup (2026-09-15)

The working tree was clean before this package. Render-profile now tracks deferred adaptive shadow-fit animation frames and 80 ms timers in separate sets. Delivered callbacks remove their handles; component removal cancels all remaining handles and clears both sets. Removed/replaced-owner guards remain active for callbacks already queued for delivery.

The shadow helper retains immediate fitting and headset policy, then delegates deferred scheduling to the owner. Repeated requests retain their separate callbacks; desktop keeps the immediate/frame/80 ms sequence, environments without animation frames keep immediate/80 ms, and headset profiles remain immediate-only. Fitting math, rendering settings, shadow thresholds, dependencies, and vendor patches are unchanged.

Extended the existing shadow regression for active callback order/reasons, repeated requests, completed-handle removal, headset/no-frame paths, zero IDs in both scheduler namespaces, independent scenes, cancellation, and stale callbacks after reattachment. No test script was added. All 81 tests pass; lint reports zero errors and 249 existing warnings. Runtime syntax, build configuration, catalog, and diff checks pass. Runtime rebuilding changed only the core and A-Frame components bundles.

Remaining shadow resources, lighting state, and the broader GPU/listener audit stay open. Published scenes were not recompiled; browser/GPU/physical Quest acceptance was not performed. No development server was started and no commit or push was performed.

### Shadow debug-overlay ownership (2026-09-15)

The working tree was clean before this package. Render-profile now owns the shadow debug-overlay DOM node, creation/reuse, text formatting, and removal. The shadow helper retains the debug flag and diagnostic calculation, forwarding active updates to the owner. Scene-settings exposes a read-only `_vrodosShadowPerfOverlay` view and no longer duplicates cleanup. Owner removal clears its node reference even if the node was already detached; removed owners cannot recreate the overlay.

The overlay's styling and diagnostic text assembly were mechanically compared with HEAD and are identical. Existing debug-toggle behavior is preserved: disabling diagnostics stops updates while leaving the last display visible. No rendering settings, algorithms, thresholds, dependencies, or vendor patches changed. No polling or event listeners were added.

Extended the existing shadow and render-profile lifecycle fixtures for debug gating, live text updates, node reuse, independent scenes, external detachment, read-only access, repeated removal, reattachment with fresh diagnostics, detached-node cleanup, and actual scene-settings teardown. No regression script was added. All 81 tests pass; lint reports zero errors and 249 existing warnings. Runtime syntax, build configuration, catalog, and diff checks pass. Runtime rebuilding changed only the core and A-Frame components bundles.

Remaining shadow compatibility state, presented-light caches, lighting resources, and the broader GPU/listener audit stay open. Published scenes were not recompiled; browser/GPU/physical Quest acceptance was not performed. No development server was started and no commit or push was performed.
