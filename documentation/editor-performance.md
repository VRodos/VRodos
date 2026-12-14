# Scene editor performance

Updated 14 December 2026. Phases 1 and 2, static mesh batching and archaeology optimizations are implemented locally. Remaining checks cover large scene loads, WordPress persistence, deployment and hardware. Published scenes, source assets and authored transforms are unchanged.

## Phase 1 — Rendering and interaction

- [x] Carry fractional frame time across callbacks at the existing 30 and 45 FPS targets. Drive auto-rotation by elapsed seconds.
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

## Next verification

- [x] In a separate signed-in Chrome tab, checked the archaeology scene in perspective, orthographic, first-person and 2D modes. Checked stage changes with the drawer closed, reopening at the selected stage, grid preview, New area / Draw, exiting via X and opening and closing the build dialog. No scene edits or builds were submitted.
- [ ] First, isolate GLB parsing, shader compilation, texture and geometry uploads in a cold vs warm load. Compare first draw per ready model against drawing all three together. Track input delay and peak browser and GPU memory.
- [ ] On a disposable WordPress scene, time grid saves through reload, check transform drags, undo, pending models, labels and save conflicts. Repeat cold and warm opens, 30 seconds idle, mouse look, orbit, tab switching and animation resume.
- [ ] Check the worker URL and cache version on deployment. Ship both files under `assets/vendor/three-mesh-bvh/` together. Regenerate with `npm run build:vendor`.
- [ ] Compare adaptive frame targets, frame pacing and GPU power on 90, 120 and 144 Hz hardware before changing the current targets.
