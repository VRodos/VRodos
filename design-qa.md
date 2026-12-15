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

## Right sidebar

The approved reference is `exec-fbbbf304-4079-4324-baba-44c3d500bfa5.png` in the reference directory above. It shows two states of one sidebar. In `sidebar-comparison.png`, the left pair is the complete reference scaled to 730 px wide. The right pair shows the browser captures normalized to CSS pixels. The desktop viewport was 1280 × 772 at 1.75× density. Each panel was 360 × 728 CSS pixels.

| Capture | Review |
| --- | --- |
| `hierarchy.png` | Selection, nesting guides, search and lock states. The fixture retains the editor's category icons, safe viewpoint, shared placements and linked finds. Only eligible rows have lock, drag and action controls. |
| `scene-options.png` | The four section boundaries, sky tiles, aligned fields, fog handles and switches follow the reference. The sky thumbnails are illustrative. |
| `sidebar-actions.png` | The first menu opened at the viewport's left edge. Clearing the browser's default popover inset anchored it beside the action button. |
| `sidebar-narrow.png` and `sidebar-narrow-options.png` | At 320 × 540, a long name truncates before the actions, tabs retain their labels and scene options scroll independently. |

Chromium used the PHP partial with WordPress escaping and checked-state helpers stubbed, the editor styles and scripts, Three.js and sample placements. Filtering restored collapsed branches. Dragging a placement and a find to a stage emitted the expected IDs. Tests covered keyboard tabs, sidebar collapse, lock state, diary release, background modes, fog mode and distance edits, movement, navigation and multiplayer. Exporting and reloading settings preserved the edited values without an extra save.

Checked the diary workspace and timeline bounds from 320 to 1440 px wide. The initial short-screen layout left only 22 px of hierarchy at 375 × 540. The revised layout reserved 94 px at that size. Below 600 px wide, collapsing the sidebar reveals the timeline. Live WordPress saves, uploads and compiled rendering were outside this fixture.

final result: passed

## Navigation and Horizon settings

The approved `sky-navigation.png` preview supersedes the earlier background thumbnails. Both the reference and the new `sky-final.png` pair are in the visualization directory above. Chromium used a 1280 × 832 viewport at 1.5× density. Each panel was normalized to 360 × 788 CSS pixels for comparison.

- `sky-implemented.png` and `sky-implemented-cycle.png` match the approved section order, alignment and coverage bars. The same build controls supplied Midday at 35% and a UTC start time with a day–night cycle at 52%. `sky-implemented-narrow.png` shows the date, coverage and shortcut at 320 × 540 without horizontal overflow.
- The initial shortcut centered the Atmosphere toggle, leaving cloud settings below the fold. `sky-open.png` shows the corrected position with both Sky & Time and Clouds & Weather visible. Standalone headset builds focus Headset sky time. When an engine prerequisite is off, the shortcut focuses that control without changing the engine.
- Chromium ran both PHP partials and the editor's build dialog scripts. The checks exercised Save, close, Escape, disabled build controls, adaptive profile navigation, fixed UTC dates, hidden settings and the 0% and 100% endpoints. Save captured exported metadata locally. WordPress writes and publication were outside this check.

final result: passed

## Scene editor workspace and Director lock

The approved reference is `exec-321131df-1ab0-42f8-90f2-89f5440c64ee.png` (1568 × 1003) in the reference directory above. Chromium captures are in the same visualization directory as the earlier reviews. The agreed toolbar refinement keeps editing available continuously and gives Add, Assets and Diary their own controls.

- `workspace-desktop.png` and `workspace-inspector.png` (1440 × 900) show the single toolbar, right dock, bottom tray and floating transform controls. The inspector shares the sidebar with the hierarchy. Opening Scene settings keeps the metric summary visible. The first pass had Diary positioned over Assets and excess space beside the XYZ inputs. The updated layout uses inline toolbar controls and a compact transform bar.
- `workspace-rotate.png` and `workspace-focus.png` (1024 × 720) show the transform controls with the dock open and hidden. `workspace-measure.png` (1366 × 768) and `workspace-grid.png` (1400 × 850) show calibration and excavation tools in Focus. The scale bar stays clear of the controls. `workspace-diary.png` and `workspace-general.png` (1400 × 850) cover an empty archaeology diary and a project without diary controls.
- `workspace-narrow.png` (390 × 820) shows the two-row toolbar with a long title. The original narrow layout let the title push the tools below the header. The revised header reserves space for the actions and the dock starts collapsed on narrow screens. Long-title checks covered widths from 320 to 1568 pixels.
- Pointer and keyboard checks covered dock and tray resizing, pin persistence after reload, search and combined filters, placement, scene switching controls, the 2D switch, movement snapping, pause, Focus and restoring the layout. `workspace-director.png` (1400 × 850) shows the locked Director. Clicks, undo and redo updated its lock and reset button. The Director regression test checked reset protection and both scene loading paths.
- `workspace-desktop.png`, `workspace-view.png` and `workspace-grid.png` show the persistent view buttons in 3D, first person and 2D grid editing. Focus replaces Hide Interface. The editor no longer offers auto-rotate. Gizmo sizing sits alongside the selection tools.
- Dragging scene 2 to first place changed its toolbar badge to 1 without altering the editable title. Long titles initially squeezed the Back arrow out of view. The revised toolbar reserves its width. Chromium verified the arrow and toolbar bounds at 25 widths from 320 to 1568 pixels, including `top-811.png` and `top-1200.png`.
- The browser fixture used the editor markup, styles and scripts with sample objects, an empty canvas, placeholder thumbnails and local substitutes for network calls and scene operations. The comparison covers controls and layout. Live WordPress writes, loaded project artwork and headset rendering were outside this check.

final result: passed

## Floating glass workspace

The selected third reference is `exec-bfe4553c-046f-45ef-8bdf-2e5c5f307b81.png`. The 1717 × 916 editor capture is `glass-archaeology.png` in the same visualization directory. `glass-comparison.png` pairs the reference on the left with the Chromium capture on the right.

- The first comparison showed a denser tray header, a shorter toolbar and less room between the timeline and compass on smaller screens. The revised tray starts with visibility filters, uses a labelled plus button and gives the search field the remaining width. The wide desktop toolbar is 56 px tall. The timeline reserves compass space. The second comparison shows three separate rounded panels with matching insets.
- The fixture used the supplied scene screenshot, sample hierarchy rows and reference thumbnails behind the editor controls. The grid outside the original viewport and thumbnail framing are approximate. Real asset icons and user-adjustable dock and tray sizes remain in the editor.
- `glass-mid.png` and `glass-timeline-mobile.png` cover the dark canvas at 1024 and 390 px. The timeline cleared the compass and toolbar at 14 widths from 320 to 1717 px. The toolbar also passed the 25-width long-title check. Interaction checks covered panel resize and collapse, pinning, filters, scene switching, transforms, calibration, grid editing, diary and Focus.
- Live WordPress content and GPU frame times while navigating a 3D scene were outside this check.

final result: passed
