# Scene editor performance measurements

The following measurements and checklists are historical. See [editor architecture](../development/architecture.md#editor-performance) and [remaining checks](../roadmap.md#scene-editor).

Updated 14 December 2026. Phases 1–10 are implemented locally. Remaining checks cover WordPress persistence, deployment and hardware. Published scenes, source assets and authored transforms are unchanged.

## Phase 1 — Rendering and interaction

- [x] Carry fractional frame time across callbacks at the existing 30 and 45 FPS targets. Check frame pacing with an animated model and damped orbit controls.
- [x] Stop rendering when the avatar or held orbit is still. Pause mixers under hidden parents and resume them without restarting the clip.
- [x] Let selection outlines inherit mesh culling. Exclude hidden placements and hidden child hits while preserving selection cycling.
- [x] Cache ground-guide candidates and avoid forcing a whole-scene matrix update for teleport markers.
- [x] Skip empty CSS2D passes. Refresh transform fields once per rendered drag frame and flush outstanding edits on release.

## Phase 2 — Loading and responsiveness

- [x] Build precise picking trees in one reusable worker when a template has at least 20,000 eligible triangles across distinct geometries. Keep the 2,000-triangle mesh threshold, indirect indexing and shared geometry. Wait for the worker before instantiation and discard late results after cache clearing.
- [x] Share missing metadata requests by asset ID within a scene load. Refresh metadata on subsequent loads. Skip unchanged texture anisotropy.
- [x] Yield between repeated placements after 8 ms of work and recheck each pending request before insertion. A single expensive clone can still exceed this budget.

## Local checks

- [x] Passed 71 runtime and 51 compiler tests with `npm run check:runtime`. The compiler suite required normal Windows child-process access for the optimizer test.
- [x] Passed syntax, test catalog, build configuration, PHP lint and whitespace checks. ESLint reported three existing `no-var` warnings in published runtime scripts.
- [x] Ran the browser measurements below and checked that a CSS2D label appears on insertion and detaches on removal.

Short, isolated headless Edge runs at 1600 × 900, DPR 1, about 60 Hz, ANGLE D3D11 on an RTX 2060. The browser loaded local editor scripts and preview GLBs. Camera activity, extra placements and animation tracks were simulated. These measurements exclude the signed-in WordPress page, network latency, GPU execution time and power.

| Workload | Before | After |
| --- | ---: | ---: |
| Perspective, orthographic and 2D with asset 14404 | ~30 FPS | 44.6–45.5 FPS |
| 30 FPS target with asset 14404 | 22.4 FPS | 30.0 FPS |
| Stationary avatar or hidden animation only | ~30 FPS | 0 frames after settling |
| Teleport check, 201 roots without marker | 0.51 ms/frame | <0.01 ms/frame |
| Teleport check, 202 roots including marker | 0.61 ms/frame | 0.06–0.07 ms/frame |
| Selected asset 13751 at 6× zoom, culling off and on in one run | 7,834 draw calls | 5,008 draw calls |

Asset 12647 has about 2.3 million triangles. Its previous main-thread tree build took 920 ms. With the worker, parsing and preparation together took about 1,006 ms. A 16 ms timer fired 59 times during tree construction with a maximum gap of 23 ms. The center ray hit the same face with and without acceleration. The benefit is input responsiveness during preparation. The model still takes about a second to become selectable.

At 60 Hz, 45 FPS still alternates between short and long frame intervals. A higher achieved rate can increase GPU work during motion. The renderer now sleeps when idle in the tested scenarios.

### Three concurrent previews

- [x] Load assets 13751, 12647 and 12638 together in an isolated browser. Each returned a center ray hit by 1.93, 2.81 and 3.14 seconds respectively, including local file delivery through the test harness. The fixture waited for all three before drawing them together.

One run with 129 MiB of GLBs recorded four main-thread tasks of 471, 458, 75 and 57 ms during loading and a 1,453 ms task at the first combined render. Across 51 main-page samples, used JS heap peaked at 57 MiB and backing storage at 502 MiB. These are separate sampled maxima. Worker memory, GPU allocations and total process memory remain unmeasured.

## Phase 3 — Heavy environments

- [x] Batch repeated static, opaque meshes within each decoration or walkable surface. At least eight compatible copies qualify. Groups split spatially at 64 copies and cull individual instances, including their outlines.
- [x] Share a cloned material within each batch. Reject rays outside the batch sphere and use the original meshes for precise hits and bounds.
- [x] Cover selection, hull scaling, transformed bounds, undo, redo, scene JSON, buffer disposal and shared picking trees in `scripts/test-editor-instancing.mjs`.
- [x] Compare asset 13751 with batching off and on. All 16 perspective and orthographic camera positions matched submitted triangles. All 268 hits across 256 downward rays matched mesh name, face and distance.

The initial 26-call prototype drew too much geometry up close. The current implementation groups 5,328 meshes into 98 batches and keeps the original triangle count at both zoom levels. CPU times below include WebGL submission, measured over 20 frames after six warm-up frames per view in the isolated Edge setup above.

| Orthographic view | Draw calls before → after | Median CPU ms before → after | Triangles in both runs |
| --- | ---: | ---: | ---: |
| Full site | 5,331 → 101 | 30.1 → 4.8 | 52,236,322 |
| Full site selected | 10,660 → 200 | 54.2 → 5.5 | 104,472,644 |
| 6× zoom | 2,500 → 90 | 16.5 → 5.3 | 24,716,902 |
| 6× zoom selected | 5,003 → 178 | 28.3 → 5.6 | 49,437,348 |

Across these four frame comparisons, at most 0.072% of RGBA channel samples differed by more than 8 levels out of 255. Mean absolute error stayed below 0.05 levels. Dense views can still be GPU limited.

## Phase 4 — Archaeology

- [x] Skip closed drawer fields and reuse inherited visibility while scrubbing. Reopening rebuilt all 500 timed rows. A checkbox change propagated to the next stage and left the preceding stage unchanged.
- [x] Reuse saved polygon nodes and projected vertices during edits. Reject distant hit and snap candidates by screen bounds. In an isolated browser with a simulated diary endpoint, a corner drag kept neighbouring nodes intact, deselection saved once, a rejected save kept the draft editable and closing a new area selected it.
- [x] Cache rounded polygon bounds once per grid validation. The same shared-edge fixtures produced identical normalized data. Validation rules and storage are unchanged.

| Isolated workload | Before | After |
| --- | ---: | ---: |
| Closed drawer, 100 stages and 500 timed tracks, per slider step | ~8.6 ms | ~0.3 ms |
| 500 saved areas, per hover event | ~1.67 ms | ~0.011 ms |
| PHP normalization, 50 areas | 1.01 ms | 0.60 ms |
| PHP normalization, 200 areas | 10.69 ms | 3.93 ms |
| PHP normalization, 500 areas | 61.00 ms | 16.60 ms |

Browser timings use synthetic records and stubbed hierarchy integration. PHP 8.3 CLI medians cover nine runs per size with simple name trimming. WordPress request handling, network and database time are excluded.

## Phase 5 — First draw and memory during loading

- [x] Profile the three preview GLBs from Phase 2. In a 1,422 ms combined first draw, WebGL program status and log queries accounted for about 1,251 ms. Precompiling models alone still left a synchronous lighting preparation step of about 475 ms.
- [x] Precompute the editor's studio lighting with the existing Three.js r185 vendor. All 3,145,728 half-float channels matched the live conversion on the test GPU. Perspective and orthographic readbacks of asset 14404 with five material samples matched pixel for pixel.
- [x] Prepare GLB shaders asynchronously against the current camera and scene lights before insertion. Share preparation across repeated placements with the same instancing layout. Retain placeholders during compilation and discard deleted or superseded placements.
- [x] Cap loading at two concurrent groups when at least three distinct GLB URLs each have a resolved download size of 20 MiB or more. Preserve lower existing limits. Small derivatives and duplicate placements do not count toward three large downloads.
- [x] Verified the new lighting file's size and checksum over HTTP. Opened and reloaded the signed-in archaeology scene, switched diary stages and entered 2D without browser errors or warnings.

In a separate matched stress test, all three GLBs parsed concurrently from resident buffers and the first draw waited for all models. The combined draw fell from 1,502 to 186 ms. WebGL program log queries fell from 1,295 to 44 ms, buffer uploads took 73 and 66 ms, and texture uploads took about 29 ms in both runs. Preparation before drawing increased from 1.76 to 1.99 seconds including shader warm-up. The third frame took 8.3 and 8.4 ms respectively. The long pauses observed during initial file delivery in Phase 2 included browser automation overhead. With resident inputs the three concurrent parses settled within about 230 ms in the baseline isolation run.

The following medians cover three fresh Edge sessions per configuration on the same RTX 2060. The test read the same 129 MiB of local previews from browser blobs through GLTFLoader, prepared picking trees, checked a center ray and drew each model as it became ready. Timings exclude WordPress and network latency. All final views submitted 55,630,980 triangles in 432 calls.

| Metric | Previous, 3 concurrent | Prepared, 3 concurrent | Prepared, 2 concurrent |
| --- | ---: | ---: | ---: |
| Time through all three first draws | 3.24 s | 2.19 s | 2.24 s |
| Slowest first draw per run | 643 ms | 73 ms | 63 ms |
| Longest main-thread task | 643 ms | 161 ms | 133 ms |
| Longest interval between 16 ms timer ticks | 659 ms | 187 ms | 147 ms |
| Sampled peak renderer and GPU process private memory | 1,492 MiB | 1,539 MiB | 1,408 MiB |

Two concurrent loads traded 45 ms for 131 MiB less peak private memory compared with three prepared loads. The timer checks responsiveness indirectly. Private memory is the sum of the isolated browser's renderer and GPU processes sampled about every 80 ms. Device-wide GPU memory sampled every 100 ms also included other applications. Per-scene VRAM and power savings remain unverified.

### Regenerating the studio lighting

Ship `assets/images/hdr/spot1Lux-r185.pmrem.bin` with the editor scripts. The 38,197-byte binary is a gzip stream containing the 768 × 1024 RGBA16F CubeUV texture. Serve it as binary data. The editor decompresses it once. The original `spot1Lux.hdr` remains in use by published scenes.

When the HDR or Three PMREM layout changes, run `node scripts/build-editor-lighting.mjs` with Playwright available to Node and a WebGL2-capable Chromium browser. For an external Playwright installation, set `NODE_PATH` to its parent `node_modules` directory. Set `PLAYWRIGHT_CHANNEL=msedge` to use installed Edge. Review the vendor path, dimensions and asset version when upgrading Three. Recheck lighting parity after regeneration.

## Phase 6 — Input during model preparation

- [x] Traced the 125–168 ms pause on asset 13751. Its ground mesh has 4,215 direct children. Passing the parent to Three.js for shader compilation brought the entire subtree along, including meshes retained for picking.
- [x] Pass a flat list of visible drawables and lights to the compiler. A parent uses a shallow copy sharing the same geometry and material. Nested standalone meshes and instanced batches are each prepared once. Authored parents and precise picking remain intact.
- [x] Give the browser a chance to process input before starting shader work if cloning has spent the 8 ms budget. Check for deletion or replacement again after yielding. Skip texture scans on picking-only leaves and repeated scans of cached shared materials.
- [x] Added regression checks for mixed nested meshes, shared texture registration and disposal, and removal during the yield.

The comparison uses the same three local GLB blobs, two concurrent loader groups and a fresh headless Edge session on the RTX 2060 for each run. It exercises the editor's group loader with a test scene insertion hook. Browser-generated keydown events were requested every 17 ms while loading. Delay measures the time from the supplied event timestamp to the in-page listener. It excludes device and display latency. Chrome's Long Tasks API records tasks of at least 50 ms.

| Median across three runs with parallel shader compilation | Phase 5 | Phase 6 |
| --- | ---: | ---: |
| Meshes visited to prepare asset 13751 | 5,404 | 99 |
| Synchronous part of shader preparation | 103.8 ms | 18.6 ms |
| Worst keydown delay during that asset's cloning and preparation | 125.0 ms | 31.8 ms |
| 95th percentile keydown delay across the full load | 65.8 ms | 36.6 ms |
| Longest main-thread task across the full load | 142 ms | 86 ms |
| Time through all three first draws | 2.15 s | 2.16 s |

The original cloning and shader task took 134–151 ms. No task overlapping this stage reached 50 ms in the three updated runs. All final views retained 432 draw calls and 55,630,980 triangles. Overall loading time was effectively unchanged.

One additional run per version hid `KHR_parallel_shader_compile` in the test browser. Shader setup still fell from 90 to 16 ms, but the first draw of asset 13751 took 137 ms before and 142 ms after. The full-load input delay remained high. This simulation does not establish performance on hardware lacking the extension.

## Phase 7 — GLB parsing and GPU uploads

- [x] Read ordinary GLB buffer views directly from the bounded binary chunk. Materialize a separate full buffer only when a consumer such as Meshopt asks for one. Individual views retain their own storage.
- [x] For static models with at least 1,000 nodes, let the browser process input between groups of 384 mesh creations. Three.js retains node naming, hierarchy, transforms and mesh sharing. Skinned and animated models keep their existing scheduling.
- [x] Set anisotropy before uploading. Prepare unique vertex buffers, indices and common material textures while shaders compile. Check the 8 ms budget between resources and stop after a yield if the placement was replaced or deleted. Three.js owns buffer versions, vertex array bindings and disposal.
- [x] Test the generated bundle with 1,000 nodes sharing one triangle, a nonzero binary offset and a whole-buffer request. Check shared buffers and textures, interrupted uploads, instancing, placement identity and picking.

Each column below is the median of three alternating runs in fresh headless Edge sessions on the RTX 2060. The Phase 6 comparison was rerun with the same instrumentation. Two loader groups consumed local blobs, with the second starting 45 ms later to keep insertion order stable. The timer excludes network transfer and WordPress. Parse duration includes async decoding, scheduling and any overlapping work. Draw duration measures the editor's CPU time submitting the frame. The final pixel readback was outside the timed interval.

| Metric | Phase 6 | Phase 7 |
| --- | ---: | ---: |
| Parse 12647 (64 MiB) | 137.1 ms | 84.3 ms |
| Parse 12638 (43 MiB) | 65.0 ms | 62.6 ms |
| Parse 13751 (4,233 nodes) | 136.3 ms | 125.7 ms |
| First draw with 12647 | 52.8 ms | 6.9 ms |
| First draw with 12638 | 58.1 ms | 18.7 ms |
| First draw with 13751 | 54.6 ms | 23.0 ms |
| Buffer bytes submitted during those draws | 136,159,026 | 340,992 |
| Main-thread tasks of at least 50 ms during loading | 4 | 0 |
| 95th percentile keydown delay | 41.1 ms | 27.2 ms |
| Worst keydown delay | 73.0 ms | 39.6 ms |
| Time through all three first draws | 2.119 s | 1.983 s |

All six runs produced the same final pixel checksum, 432 draw calls, 55,630,980 triangles, and ray hit counts of 1, 50 and 1. No WebGL errors were reported. The same 743 buffer submissions and 20 texture subimage calls occurred overall. Most moved out of the visible draws. Median cumulative CPU time inside buffer submissions increased from 57.5 to 77.5 ms, and inside texture subimage calls from 33.4 to 48.3 ms. A single upload can still block for 29 ms. The benefit comes from scheduling and overlap. The measurements do not establish lower GPU memory use or faster hardware transfers.

One additional run per version hid `KHR_parallel_shader_compile`. The 95th percentile keydown delay fell from 81.9 ms to 37.8 ms, but total time rose from 2.235 s to 2.281 s. The last two first draws still took 70 and 68 ms. This simulates the missing extension on the same GPU. A final smoke test with the extension available confirmed the same pixel checksum and picking results after moving the shared texture slot list into the loader namespace.

## Phase 8 — BVH construction and worker scheduling

- [x] Queue individual geometries. Concurrent templates sharing a geometry await one build. Keep the 2,000-triangle mesh threshold, the 20,000-triangle threshold for worker use and indirect indexing.
- [x] Keep one worker on serial profiles. When the editor allows concurrent loads, a second worker takes jobs of up to 250,000 triangles and 8 MiB of packed positions and indices. Only the primary worker handles larger jobs. These limits bound additional input, not total worker memory.
- [x] On cache clear, settle queued jobs immediately. Discard active results from the old scene and release those workers after completion. Test same-URL reload, shared jobs, worker failure and recovery, and switching to a serial profile.

The Phase 7 baseline and Phase 8 each ran three times, alternating in fresh headless Edge sessions on the RTX 2060 with 16 logical cores. The same two loader groups consumed the three local blobs with a 45 ms stagger. Times are medians, excluding WordPress and downloads. The interval between parsing and worker submission includes template preparation. Worker time includes startup, input copies and result delivery.

| Metric | Phase 7 | Phase 8 |
| --- | ---: | ---: |
| 12638 from parse completion to first worker submission | 908 ms | 2.5 ms |
| 13751 from parse completion to first worker submission | 259 ms | 14 ms |
| 12647 single 2.3-million-triangle build | 928 ms | 978 ms |
| First successful pick on any model | 1.240 s | 0.733 s |
| First successful pick on 12647 | 1.240 s | 1.272 s |
| Time through all three first draws | 2.043 s | 1.318 s |
| 95th percentile keydown delay | 26.7 ms | 28.0 ms |

Overlapping smaller builds cut total time by 35%. The largest build took 50 ms longer and input delay showed no clear improvement. Its input copy and submission took about 17 ms in both versions. All runs built 110 trees and retained 432 draw calls and 55,630,980 triangles. On 12647, a 65 × 65 ray grid gave matching face-index checksums for both nearest and all hits. A separate trial increasing the target leaf size from 10 to 16 changed those checksums, so the original settings remain.

12638 now appears before 12647. The benchmark centers all models at the origin, and their overlapping surfaces produced a different combined pixel checksum in completion order. Individual model checksums and the combined checksum with the same draw order matched across all six runs. No WebGL errors were reported.

## Phase 9 — Large GPU buffer uploads

- [x] Start uploads for visible vertex and index buffers larger than 8 MiB while the BVH worker builds picking trees. Transfer at most 8 MiB per call directly from the source array, with a browser yield before each chunk. Interleaved attributes share one upload. Small buffers and textures keep the existing shader preparation path.
- [x] Keep unfinished buffers private. Rebind after each yield and check cache ownership, placement identity, source version and context. Only completed buffers enter Three's attribute cache. Cancelled or superseded uploads release the temporary buffer.
- [x] Rebuild the editor Three bundle. Verify cancellation, cache reuse, byte offsets, a short final chunk, partial updates and disposal. A separate Edge test read back both ends of a vertex and an index buffer, then verified an index update. It released all three buffers, including one cancelled transfer. The renderer's geometry count returned to its starting value.

The Phase 8 baseline and Phase 9 each ran three times in alternating fresh headless Edge sessions on the RTX 2060 with the same three local models, two loader groups and 45 ms stagger. The measurements below are medians. Buffer timings measure main-thread time in WebGL calls, excluding yields. They do not measure GPU execution time.

| Metric | Phase 8 | Phase 9 |
| --- | ---: | ---: |
| Longest vertex buffer call on 12647 | 39.6 ms | 13.2 ms |
| Longest index buffer call on 12647 | 20.3 ms | 1.4 ms |
| Longest call across both buffers per run | 40.1 ms | 13.2 ms |
| Total CPU time in allocation and upload calls for both buffers | 62.8 ms | 23.9 ms |
| 95th percentile keydown delay | 32.7 ms | 24.0 ms |
| Worst keydown delay | 36.9 ms | 38.1 ms |
| Time through all three first draws | 1.404 s | 1.371 s |

Asset 12647 transferred the same 64,405,876 bytes in nine data submissions across two allocations. All six runs retained the same combined and individual image checksums, ray-grid face checksums, 432 draw calls and 55,630,980 triangles. No WebGL errors occurred. The 8 MiB size limits bytes per chunk, not its duration. The small change in overall loading time falls within run-to-run variation. Peak memory remains unmeasured, and buffers can become resident earlier during the BVH build.

## Phase 10 — Editor memory

- [x] Start the BVH worker's packed node storage at an estimate based on leaf size and grow it as needed. Return only tree data for indirect builds using copied inputs. Terminate idle workers after two seconds. A forced-growth test compares every packed node and triangle index with the unmodified library.
- [x] Keep advance GPU uploads when any placement is within twice the camera's view width and height, when placement data is uncertain or during placeholder replacement. Distant models keep CPU geometry, picking trees and shader preparation. Three uploads their buffers and maps on first use.
- [x] Track shared geometry, material and texture owners once per template. After the last placement is disposed, allow two seconds for reuse and defer cleanup while loading. Check live scene objects and undo/redo history before eviction. A model retained for undo keeps its resources until that ownership ends.
- [x] Check shared templates, repeated placements, undo retention, cache clearing, worker retirement and both camera projections. Ship the updated worker with the editor scripts. WordPress versions the worker URL from both BVH files.

The Phase 9 and Phase 10 comparisons below used one matched pair per scenario in isolated headless Edge sessions on the RTX 2060. Two loader groups used the same three local GLB blobs. Browser DevTools sampled V8 backing storage about every 25 ms on the page and in the two workers. The GPU figures are tracked WebGL buffer sizes plus estimated texture storage including mipmaps. They exclude driver overhead and do not measure physical VRAM. Memory categories have different scopes and sampling times, so their peaks should not be added.

| Metric | Phase 9 | Phase 10 |
| --- | ---: | ---: |
| Combined worker backing storage, sampled peak with visible models | 280.8 MiB | 165.2 MiB |
| Worker backing storage after 3.5 s idle | 207.2 MiB | 0 MiB |
| Main page backing storage, sampled peak with visible models | 318.7 MiB | 339.5 MiB |
| Main page backing storage after collection with visible models | 167.8 MiB | 167.8 MiB |
| WebGL allocations when all three start far outside the view | 212.2 MiB | 0 MiB |
| WebGL allocations after revealing all three | 218.5 MiB | 218.5 MiB |
| WebGL allocations after adding another copy of 12647 | 218.5 MiB | 218.5 MiB |
| WebGL allocations after removing all placements without undo retention | 218.2 MiB | 6.0 MiB |
| Main page backing storage after removal and collection | 167.5 MiB | 9.1 MiB |
| Main page JS heap after removal and collection | 16.2 MiB | 5.5 MiB |

After removal the harness waited 2.4 seconds, then requested garbage collection. The remaining 6 MiB of tracked WebGL allocations also remained after an explicit cache clear. Main-page peak storage varied and rose in the visible pair. The CPU benefit measured here is reclaiming unused assets. Full-view rendering retained the same pixel checksum, 432 draw calls and 55,630,980 triangles with no WebGL errors.

In a sudden reveal of all three distant models, the first frame's CPU submission took 177 ms versus 55 ms with eager uploads. This is a tradeoff for delaying about 212 MiB of GPU allocations. The test moved all three into view in one step. Ordinary camera movement and physical VRAM need separate measurements.

## Next verification

- [x] In a separate signed-in Chrome tab, checked the archaeology scene in perspective, orthographic, first-person and 2D modes. Checked stage changes with the drawer closed, reopening at the selected stage, grid preview, New area / Draw, exiting via X and opening and closing the build dialog. No scene edits or builds were submitted.
- [x] Profile GLB parsing and first-frame uploads on the RTX 2060.
- [ ] Measure peak GPU memory and input delay on integrated graphics and a browser without native parallel shader compilation. Include placements outside the camera view, since early uploads can make those buffers resident sooner.
- [x] Profile and optimize the picking-tree queue while preserving face IDs and shared geometry.
- [x] Profile and split large individual GPU buffer submissions.
- [x] Measure page, worker and WebGL memory during overlapping builds and uploads, including off-camera and repeated placements and unretained removal.
- [ ] Measure a camera approach to distant models and test incremental uploads before they enter view. Check large scene jumps and diary stage changes separately.
- [ ] On a disposable WordPress scene, time grid saves through reload, check transform drags, undo, pending models, labels and save conflicts. Repeat cold and warm opens, 30 seconds idle, mouse look, orbit, tab switching and animation resume.
- [ ] Check the worker URL and cache version on deployment. Ship both files under `assets/vendor/three-mesh-bvh/` together, and deploy the classic Three bundle with the editor loaders and asset manager. Regenerate with `npm run build:vendor`.
- [ ] Compare adaptive frame targets, frame pacing and GPU power on 90, 120 and 144 Hz hardware before changing the current targets.
