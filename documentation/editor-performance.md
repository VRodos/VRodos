# Scene editor performance

Updated 14 December 2026. Phases 1 and 2 are implemented locally. The next step is to check the signed-in WordPress editor before starting the heavy-environment prototype. Keep published scenes, source assets and authored transforms unchanged.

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

- [x] Passed 70 runtime and 51 compiler tests. The compiler suite required normal Windows child-process access for the optimizer test.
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

## Next verification

- [ ] In WordPress, repeat cold and warm opens, 30 seconds idle, mouse look, orbit, transform drags, undo, save, reload, tab switching and build-dialog resume. Include stage changes, grid previews, labels and pending models.
- [ ] Check the worker URL and cache version on deployment. Ship both files under `assets/vendor/three-mesh-bvh/` together. Regenerate with `npm run build:vendor`.
- [ ] Measure peak memory, long tasks and time to first selection with multiple large models in flight. Compare visible animation and outline edges at close range. Check 90, 120 and 144 Hz on hardware in addition to the simulated scheduler tests.

## Phase 3 — Heavy environments

- [ ] Prototype editor-only instancing of compatible opaque geometry, grouped spatially within each placement.
- [ ] Compare the same camera route on asset 13751 before and after batching. The initial isolated experiment reduced 5,331 calls to 26 but still submitted 52.2 million triangles. Check full-site and close-up views separately.
- [ ] Verify outline, surface picking, transforms, undo and export parity before enabling instancing.
- [ ] Investigate sharing compatible cloned materials within one placement and rejecting missed picks with cached bounds.
- [ ] Measure adaptive frame targets against actual workload, including high-refresh displays and GPU power.

## Phase 4 — Archaeology

- [ ] Avoid rebuilding closed diary fields and cache inherited visibility while scrubbing.
- [ ] Reuse grid SVG elements and projected geometry for large grids.
- [ ] Profile grid saves in WordPress before changing validation or persistence.
