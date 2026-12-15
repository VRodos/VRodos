# Evidence archive

Use these records to reproduce a result, investigate a regression or understand a rejected approach. Their versions, local paths, checklists and recommendations describe the original work. Consult the [roadmap](../roadmap.md) for pending work and the [current guides](../../README.md) for supported behavior.

## Performance audits

| Record | What it helps diagnose | Limits |
| --- | --- | --- |
| [Quest 2 Acropolis, September 2026](quest-acropolis-performance-audit-2026-09-16.md) | Shimmer, resolution, shadows, geometry and CPU/render counters | Read the deployed-code baseline at the end before comparing experiments. |
| [Quest 2 selection, September 2026](quest2-selection-performance.md) | Position-dependent picking stalls and the selection BVH | Selection and navigation use different geometry. |
| [Quest 2 Music Store and Barcelona, October 2026](quest-scene-performance-investigation-2026-10-23.md) | Light cost versus scene submission cost | Each scene has a different bottleneck. |
| [Headset trials](headset-validation.md) | Device baselines, sky cleanup and retired performance experiments | Old frame intervals cannot establish current GPU cost or Quest 3 results. |
| [Editor phases 1–10](editor-performance.md) | Loading, BVH scheduling, GPU uploads, memory and interaction | Compare the same hardware, scene, camera and loading state. |
| [Optimizer measurements](optimizer-measurements.md) | KTX2, Draco, flat normals, triangle counts and memory | Offline processing results do not predict headset FPS. |
| [Ambient occlusion](ambient-occlusion-modernization.md) | GTAO comparisons, photogrammetry artifacts and baked AO | Desktop and headset results have different scopes. |

Keep a report when it preserves a reproducible baseline, a distinct failure or a decision that would otherwise be hard to reconstruct. Link the original evidence from newer comparisons. Avoid copying old task lists into new reports.

## Design and engineering history

- [Rendering history](rendering-history/README.md) and [technical notes](rendering-history/technical-notes.md) retain experiments, capture commands, shader calibration and detailed settings.
- [Headset baking](headset-baking-plan.md) records the Music Store preparation and proposed server workflow.
- [Editor design QA](design-qa.md) records the inspector review and local evidence paths.
- [Refactor log](refactor-log.md) includes integration cases, resource lifetimes, validation and implementation history.

## Finding earlier material

The pre-consolidation documentation is in plugin revision `cd516b5b`. For an exact prior passage, run `git show cd516b5b:AGENTS.md` or substitute the original path.

| Former topic | Current owner |
| --- | --- |
| Editor, diaries, HDRI and prepared lighting | [Author guides](../../README.md#guides) |
| Agent implementation notes and framework integration | [Architecture](../development/architecture.md), [spatial UI](../development/spatial-ui.md) and [rendering](../development/rendering.md) |
| Compiler, storage, geometry and dependencies | [Compiler](../development/compiler.md), [storage](../development/storage.md), [optimizer](../development/asset-optimization.md) and [library audit](../development/runtime-library-audit.md) |
| Desktop, headset and refactoring backlogs | [Roadmap](../roadmap.md) |
