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

## Set the background

Open **Scene options → Background → Style**.

| Style | What to set |
| --- | --- |
| **Horizon** | Review the current sky and weather summary. Choose **Configure sky & weather** to edit the settings in Build. |
| **Color** | Choose a solid background color. |
| **Presets** | Choose a built-in environment and set **Preset ground**. |
| **HDRI** | [Upload a panorama](hdri-backgrounds.md), rotate it and adjust visible exposure independently of lighting. |
| **None** | Leave the scene without an authored background. |

For a scene saved with a JPG or PNG background, upload an HDRI or select another style before rebuilding. You can still use images as scene assets.

## Record an excavation

In an **Archaeological Site** project, calibrate the site first. Draw named excavation areas in the 2D plan and use **Snap to** if you need fixed increments. Preview the grid in 3D to check the alignment of discovery markers.

Use **Add → Excavation diary** to record stages and **Add → Find diary** to record an object. Drag a find onto the stage where it first appears. Saving keeps the draft for editing. Building publishes it. Use **Single-player static** and choose **Walkable Surface** when entries change collision geometry. See [Spatial diaries](spatial-diaries.md) for timed placements, safe viewpoints, area measurements and CSV imports.

## Build and share

Open **Build**. The **Save** button inside the dialog saves settings without publishing. To update the public experience, run **Build** after making changes.

| Runtime target | Hosted result |
| --- | --- |
| **Automatic** | One link serves desktop, standalone VR and PC VR. Quest Browser selects standalone VR. A desktop browser reporting immersive VR support selects PC VR. Other browsers normally get desktop. |
| **Desktop** | A desktop client with fixed or adaptive quality. |
| **VR Headset Full** | A standalone headset client using the selected **Object quality**. |
| **VR Headset - PC Rendered** | A PC VR client for a computer connected to a headset. |

**Desktop Quality** offers **Custom only** for a fixed configuration and **Adaptive Low/Medium/High** to load one tier based on the device. Custom and Adaptive High default to **Preserve uploaded textures** for GLB images up to 8192 px per dimension. For larger images or a lower texture budget, choose **Optimized**. This setting is separate from the HDRI sky resolution.

Standalone **Object quality** applies across the build. Low, Medium and High cap model textures at 1024, 2048 and 4096 px respectively. HDRI skies use 1K on Low and 2K on Medium or High. Enable **Use prepared baked models for VR headset** if you have [uploaded headset bakes](headset-baked-lighting.md). Check that their textures fit the selected cap.

Choose **Single-player static** for independent playback or **Networked collaboration** for a shared session using the [network service](../services/vrodos-network-runtime/README.md). After a successful build, use **Launch** and test the [published controls](../README.md#desktop-and-vr-headset-controls). Share the experience link for device selection.

**Export ZIP** packages a single-player scene. With Automatic it packages only the desktop client. For a headset or PC VR ZIP, select that target explicitly and rebuild before exporting. A ZIP is a snapshot, so export it again after changing the scene.

Extract the ZIP and serve the whole folder over HTTPS for WebXR. For local testing with Node.js, run `node server.mjs` from the extracted folder or use `start.cmd` on Windows, then open [localhost](http://localhost:8080/). Stop the server with `Ctrl+C`. Opening `index.html` directly from disk can block model loading. WordPress services and collaboration are unavailable in the export.
