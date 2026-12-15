# Scene editor guide

## Place a model at real size

1. Use **Switch scenes** beside the title to select a numbered scene. Open **Assets** and drag a model from the Asset Library into the view. A model in the scene is a **placement**. You can use the same asset several times with different positions, rotations and scales.
2. Select the placement in the view or search **Hierarchy**. Filter by locked or unlocked objects, lights or 3D models. If a large site fills the view, use **Fit model in view** to move the camera and keep the site at its original size.
3. Check **Dimensions**. One scene unit is one metre. Width, height and depth follow the model’s local axes. **Move** uses metres, **Rotate** uses degrees and **Scale** uses multipliers. **Uniform** links the scale factors.
4. To correct a scan, choose **Calibrate scale**, pick both ends of a known length on the selected mesh, enter the real distance in m, cm or mm and choose **Apply scale**. This scales only that placement around its origin. Press `Esc` to cancel or use Undo after applying.
5. Choose **Save**. Reopen the scene to check placement and size before tracing areas or adding markers.

## Choose a view

| Control | Use it to |
| --- | --- |
| **3D / 2D** | Enter a north-up orthographic plan or return to 3D. |
| **Persp / Ortho** | Switch the projection in 3D to inspect depth or compare dimensions. |
| **First-person preview** | Move with `W A S D`, drag to look and adjust height with `Q` and `E`. Exit preview before changing views. |
| **Focus** (`Shift+F`) | Hide workspace panels to inspect the scene. Toggle again to restore them. |

## Set navigation and ground

In **Scene options → Navigation**, choose **Walk**, **Walkable Surface** or **Fly**. The **Player movement** switch controls whether visitors can move around.

For a simple floor, choose **Add → Plane**. The default footprint is 100 × 100 m with a 2 m texture tile. Resize the floor and the tile separately. Import a PBR ZIP or assign individual maps. **Break up repetition** helps disguise repeated patterns on large surfaces.

For uneven terrain, choose **Walkable Surface** and use a ground mesh from **Walkable Surfaces**. Keep **Collides with player** enabled on obstacles. Disable it for pass-through art or add a simpler **Collision Proxy** as an invisible blocker. Test the starting position, slopes and stairs in the published client.

Use **Add → Teleport point** to create a destination at foot level. Give it a recognizable name and check that the landing has enough clearance. Visitors use numbered buttons on desktop or press the right thumbstick in VR to open **Destinations**.

The toolbar’s **Undo** and **Redo** retain up to 50 actions. A temporary box marks a model still being prepared. You can move and save that placement while you wait. Check the finished model before building.

## Finish the scene

- [Configure assets](assets.md) to add a door, interactive image, text or a point of interest.
- [Set the background and lighting](backgrounds-and-lighting.md) in **Scene options** and **Build**.
- [Publish and test](publishing.md) movement, collision and interactions on each intended device.

## Record an excavation

In an **Archaeological Site** project, calibrate the site first. Draw named excavation areas in the 2D plan and use **Snap to** if you need fixed increments. Preview the grid in 3D to check the alignment of discovery markers.

Use **Add → Excavation diary** to record stages and **Add → Find diary** to record an object. Drag a find onto the stage where it first appears. Saving keeps the draft for editing. Building publishes it. Use **Single-player static** and choose **Walkable Surface** when entries change collision geometry. See [Spatial diaries](spatial-diaries.md) for timed placements, safe viewpoints, area measurements and CSV imports.

## Troubleshooting

If the editor stays blank, check the browser console and confirm that the plugin’s editor scripts and Three.js vendor files loaded. If a visitor walks through an object, check **Collides with player** and rebuild. For concave models, disable the decoration’s box collider and use separate **Collision Proxy** meshes around the opening.
