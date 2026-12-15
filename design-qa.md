# Object inspector design QA

final result: passed

## Evidence

Local review files live under `%USERPROFILE%/.codex`. The reference directory is `generated_images/01a275bc-4d08-75e1-9ef4-30ace7578265/`. Browser captures are in `visualizations/2026/12/14/01a275bc-4d08-75e1-9ef4-30ace7578265/`.

| State | Approved reference | Chromium capture | Capture pixels |
| --- | --- | --- | --- |
| Move and dimensions | `exec-fd7e95bd-fc06-451d-bf63-3f203e95bbfc.png` | `move.png` | 768 × 792 |
| Decoration settings | `exec-4549bcf7-2f33-489b-9e6b-8b8ecbaa1be1.png` | `settings.png` | 768 × 954 |
| Rotate and walkable surface | `exec-a71da184-c840-4328-a8e8-6c89b0cb3be4.png` | `rotate.png` | 768 × 1126 |
| Scale and calibration | `exec-ce8c0655-e3f6-4fca-98d7-b22a5d17ae5d.png` | `calibration.png` | 768 × 1040 |

All source images are 1495 × 1052 pixels. The full inspector comparison in `comparison.png` places the source panel crops on the left and browser captures on the right at half pixel size. This gives a reference width of roughly 372–380 CSS pixels and an implemented width of 384 CSS pixels. The desktop viewport was 1280 × 800 at 2× density. The narrow viewport was 320 × 470 at 2× density, with a 304 × 422 CSS pixel panel.

## Findings

- The hierarchy, slate background, green selected tool, aligned fields, dividers, secondary text and mint actions follow option 2. The header uses Segoe UI and existing Lucide icons. The 3D viewport remains authored content and was excluded from this panel comparison.
- Inspection at full resolution covered transform labels and units, collision and uniform switches, measurement text, action rows and the collapsed summaries. The implementation retains the gizmo size buttons and uses consistent 32-pixel settings fields, making the walkable panel taller than its reference.
- The first capture had obscured axis letters and switches without visible thumbs. Updated stacking and DaisyUI switch colors restored the three colored axes in `move.png` and the selected switches in `settings.png` and `calibration.png`.
- Long coordinates initially clipped against the metre suffix. `large.png` shows −12345.987 m in full after allowing long fields to wrap. `narrow.png` shows the title truncating while the close button and all three scale values remain visible.

## Checks and remaining scope

Chromium ran the editor template, styles, Three.js objects, selection, toolbar and property scripts in an isolated fixture. Checks covered keyboard commits, rotation steps, retained mode on reselection, role changes, collision preview, two-point calibration, collapse cancellation, dragging, resizing and closing. The fixture also displayed doors, POIs, images, lights, video, audio and planes. No browser errors remained. WordPress persistence, a live model pick and camera movement were outside this fixture.

No open design questions or blocking visual findings remain. The existing editor uses the box icon for all object types. A dedicated walkable icon would be optional polish.
