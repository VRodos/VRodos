# Spatial Diaries

Create an **Archaeological Site** project. **Add → Excavation diary** adds **Before excavation** to the Hierarchy and opens it in the editing dock. Enter the title and date, then choose a **Walkable site model** from the scene or asset library when it is ready. **Add → Find diary** starts a standalone find. Select diary entries in the hierarchy and use **Diary** in the top bar to show or hide the dock.

Use **Upload walkable GLB** on a timeline point or **Upload find GLB** on a find entry. VRodos saves the scene and diary before opening the asset editor. Timeline point uploads are created as **Walkable Surface** assets. After saving the asset, use **Back to timeline point** or **Back to find diary** to return to the same record and select the new model. If the asset is still being prepared, use **Refresh model list** when it is ready.

## Excavation entries

- Use **+** beside the point tabs in the excavation drawer to add a timeline point. Select or upload a walkable GLB for each point. For a local replacement, keep the surroundings in the ordinary scene and choose the original ground patch or replacement for each entry.
- Drag a placed Asset Library item from **Always in scene** onto an excavation entry in the hierarchy or its tab in the drawer. The placement becomes visible starting at that entry. **Timed assets** on the right shows placements with thumbnails and visibility checkboxes. Uncheck a placement to hide it from that entry onward, or check it later to show it again. Unchanged entries inherit the previous state in both editor preview and compiled playback. Use **Remove from diary** to clear the timing and return the placement to **Always in scene**.
- Scrub the timeline, select an entry in the **Hierarchy**, or select its tab in the excavation drawer to preview it. Clicking an asset in the Hierarchy switches to an entry that uses it. A shared asset keeps the current entry if it is used there, and otherwise switches to the first entry that uses it. The timeline remains above the viewport when the drawer opens or closes. **Shared across entries** lists reused placements once and shows which entries use them.
- **Recorded date** supports an exact day, month and year, year only, or no date. Drag the numbered excavation tabs to change timeline order, or use Shift+Left and Shift+Right on the focused tab. Use the trash icon on a point’s tab to delete that entry. Move its linked finds to another entry or make them standalone first. **Remove from diary** on an asset's hierarchy row returns its placement to the ordinary scene.
- Set the geometry that visitors will stand on to **Walkable Surface** with collision enabled. Decorative finds and annotations can have collision disabled. When collision changes across entries, select **Safe viewpoint** in the Hierarchy. Use the normal Move gizmo to position the amber marker on ground with clearance in every entry. Use the lock icon on its hierarchy row to keep it in place, then save the scene.
- In desktop and mobile browser playback, use the left and right chevrons to step between entries, or open the date index to jump to a specific entry. The index closes after selection. In immersive VR, click the left thumbstick to open the diary and point at an entry. If the new geometry would leave the viewer without support or clearance, the client moves to the shared safe viewpoint along the same path used by teleport points, then reveals the new geometry. With reduced motion enabled, the scene swaps as soon as the models are ready.

## Real-world dimensions and excavation areas

One scene unit is one metre in every project type, including desktop and VR builds. Select a GLB to see **Dimensions** in Object controls. Width, height and depth follow the model's X, Y and Z axes at its current scale. Rotating a placement leaves these values unchanged. **Fit model in view** moves the editor camera without changing the model’s dimensions. New placements keep their original size even for large sites. Previously resized placements keep their saved scale.

Choose **Move**, **Rotate** or **Scale** to edit the three axes in metres, degrees or scale factors. **Uniform** links the scale factors. Open **Scene settings** to edit the selected placement’s role and available options. When **Dimensions** is collapsed, its summary shows width × height × depth.

Check scale before drawing the grid or placing finds. If a scan has a known reference length, choose **Calibrate scale**, click both ends of that reference on the same model, enter the true distance in m, cm or mm, then click **Apply scale**. The measurement is the straight 3D distance between the surface hits on the loaded mesh. A long reference is easier to pick accurately. For example, entering 100 cm for a measured 2 m reference halves all three scale values. Press **Esc** or close **Dimensions** to cancel. **Undo** reverses an applied calibration.

Calibration affects only that placement around its origin. Other stages, finds, grid vertices and the original asset stay unchanged. Check their alignment separately. Rebuild the project to publish the saved scale.

The **2D** plan opens north-up. The scale bar shows one square of the reference grid. It adjusts with zoom. Excavation measurements use the horizontal X/Z plan, so a sloping surface can have a longer 3D distance.

In the **2D** top view of an Archaeological Site, choose **Edit excavation grid**. With **New area** selected, **Draw area** is already active. Click to place corners and give the area a unique name. Click the first corner again to close and save the polygon. Nearby corners snap together so adjacent areas can share an exact edge. **Undo vertex** removes the last corner while drawing.

Use **Snap to** for 1 cm, 5 cm, 10 cm, 50 cm or 1 m increments from the scene origin. It starts off. Shared corners and closing the outline take priority. A dashed line previews the next edge. The panel includes the closing edge in its perimeter and previews the enclosed area from three corners onward. A 5 × 4 m rectangle measures 18 m around and 20 m² inside. Zoom in to read short edges. These measurement guides stay in the editor. Return to 3D and choose **Preview grid areas in 3D** to check alignment with the site.

In grid edit mode, scene objects stay visible as a reference. Only grid polygons are editable, and you can still pan and zoom the plan. Click inside an existing polygon or choose its name from **Grid area** to select it. Drag a corner to reshape the area or drag inside to move it. Click empty space to save and deselect. The next click can start a new area. Switching areas or closing the grid with **×** or the toolbar toggle also saves edits to an existing polygon. If saving fails, the polygon stays selected for correction. **Esc** exits and discards unfinished edits. **Delete** removes the selected area immediately.

## Find entries and CSV

The find diary shows the grid area at the discovery marker across all excavation stages and model versions. **Build** publishes the same label in the desktop and VR find lists and inspectors. A marker on a shared edge includes all touching area names; a marker outside the grid shows **Εκτός κανάβου**. Rebuild the scene after editing its grid or moving a marker.

Create a find diary, then drag it from **Find diaries** in the Hierarchy onto an excavation entry or its tab in the drawer. Drag a linked find again to move it to another entry. It appears in **Timed assets** at its discovery entry and on later entries. Set **Discovery entry** to **Standalone** to return it to **Find diaries** and make it available from the start of the experience.

Place each find's marker in the scene and assign a **Model version** to the first find entry. Use the find timeline to edit another entry and choose whether to switch models or carry the current model forward. Select **Place annotation pin** to show the model in the viewport, then click the area to annotate. The dock reopens on the same draft. Pins stay tied to that version of the model. In playback, open a find from its marker, the desktop find list, or the VR left-thumbstick panel. Choose a numbered pin to read it.

Use the **Import CSV** and **Export CSV** icons beside **Save diary**. They use the selected **Excavation diary** or **Find diaries** tab. Export includes the current draft's text, dates, sequence numbers, and discovery links. Export an empty tab for a blank template. Leave `discovery_stage_id` blank for a standalone find. For linked finds, import their excavation entries first. Save the spreadsheet as UTF-8 CSV with commas or semicolons. IDs identify records across imports. The optional context ID identifies the archaeological context of an observation. Sequence numbers set CSV playback order and are unique within a timeline. Dates in CSV accept `YYYY`, `YYYY-MM`, or `YYYY-MM-DD`. Preview and apply the CSV, then check the spatial bindings. Re-import updates CSV fields and preserves model bindings, markers, and pins. Omitted rows stay in the diary.

**Save diary** in the dock and **Save** in the toolbar both save the scene and diary for editing. **Build** saves pending diary changes and publishes the diary with the scene. Use **Single-player static**. Choose **Automatic** for a shared desktop and VR link. When entries change the walkable layout, select **Scene options → Navigation → Walkable Surface**. Use approved public content for compiled diaries.

## Synthetic field-to-trench fixture

Run `node scripts/build-spatial-diary-fixture.mjs <output-directory>` to generate four GLBs and two CSV files. Upload each GLB as a separate asset, drag it into the scene, and use unit scale and zero rotation. The positions below compensate for the editor centering newly uploaded GLBs on their bounds.

| Placement | Position in metres | Setup |
|---|---|---|
| `field-before-excavation.glb` | `0 -0.795 0` | Walkable Surface with collision. Choose it as **Site model** in **Field before excavation**. |
| `excavated-site.glb` | `0 -0.795 0` | Walkable Surface with collision. Choose it as **Site model** in **Open trench** and **Find exposed**. |
| `find-ceramic.glb` | `0 -1.314 -1.2` | Decoration with collision disabled. Drag one placement onto **Find exposed** to show the vessel in the trench. Use a separate placement as the model version for **Recovered** and drag the find diary onto **Find exposed**. |
| `find-conserved.glb` | `0 0.140 0` | Decoration with collision disabled. Choose it as the model version for **Conserved**. |

Set **Walking Behavior** to **Precise** on both site models and use **Walkable Surface** navigation. Place the safe viewpoint near `-3.5 0 3.6` on stable ground. Place the find marker near the vessel. Place an annotation on the rim and leave **Condition assessed** as a notes-only entry. Place the starting camera around `0 1.8 5`, facing the top of the stairs. Verify that the viewer can descend the stairs, open the find diary, and return to the field from below ground. The demo dates and records are synthetic.

The [Nea Paphos Agora scans](https://zenodo.org/records/10261731) offer a larger, real-world test. The three captures for contexts 760, 763, and 767 share a survey grid and form a documented capture sequence. Keep the same origin for all of them. The [ICS Cypriot vessel](https://sketchfab.com/3d-models/65-i-cypriot-early-bronze-age-vessel-ec0aad0358da4e3bb6a6da19bbceb46d) is available from Sketchfab under CC BY 4.0 with a signed-in account.
