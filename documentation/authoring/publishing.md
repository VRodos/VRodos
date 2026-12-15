# Publishing and playback

## Build and share

Open **Build**. The **Save** button inside the dialog saves settings without publishing. To update the public experience, run **Build** after making changes.

| Runtime target | Hosted result |
| --- | --- |
| **Automatic** | One link serves desktop, standalone VR and PC VR. Quest Browser selects standalone VR. A desktop browser reporting immersive VR support selects PC VR. Other browsers normally get desktop. |
| **Desktop** | A desktop client with fixed or adaptive quality. |
| **VR Headset Full** | A standalone headset client using the selected **Object quality**. |
| **VR Headset - PC Rendered** | A PC VR client for a computer connected to a headset. |

**Desktop Quality** offers **Custom only** for a fixed configuration and **Adaptive Low/Medium/High** to load one tier based on the device. Custom and Adaptive High default to **Preserve uploaded textures** for GLB images up to 8192 px per dimension. For larger images or a lower texture budget, choose **Optimized**. This setting is separate from the HDRI sky resolution.

Standalone **Object quality** applies across the build. Low, Medium and High cap model textures at 1024, 2048 and 4096 px respectively. HDRI skies use 1K on Low and 2K on Medium or High. Enable **Use prepared baked models for VR headset** if you have [uploaded headset bakes](backgrounds-and-lighting.md#prepared-headset-lighting). Check that their textures fit the selected cap.

Choose **Single-player static** for independent playback or **Networked collaboration** for a shared session using the [network service](../../services/vrodos-network-runtime/README.md). After a successful build, use **Launch** and test the [published controls](#desktop-and-vr-headset-controls). Share the experience link for device selection.

**Export ZIP** packages a single-player scene. With Automatic it packages only the desktop client. For a headset or PC VR ZIP, select that target explicitly and rebuild before exporting. A ZIP is a snapshot, so export it again after changing the scene.

Extract the ZIP and serve the whole folder over HTTPS for WebXR. For local testing with Node.js, run `node server.mjs` from the extracted folder or use `start.cmd` on Windows, then open [localhost](http://localhost:8080/). Stop the server with `Ctrl+C`. Opening `index.html` directly from disk can block model loading. WordPress services and collaboration are unavailable in the export.

Spatial diaries require **Single-player static**. If the editor reports a missing HDRI in an older scene, [choose a new background](backgrounds-and-lighting.md) and save before rebuilding.

## Desktop and VR headset controls

Use these controls in a published VRodos scene. For headset controls, open the scene in a WebXR-capable browser and enter immersive VR.

| Action | Desktop | VR headset |
| --- | --- | --- |
| Move | `W` `A` `S` `D` or arrow keys | Left thumbstick |
| Look or turn | Hold the left mouse button and drag | Turn your head to look. Tilt the right thumbstick left or right to turn. |
| Select or interact | Left-click | Point with the right controller and press its trigger (`RT`) |
| Jump | `Space` | `A` on the right controller or `X` on the left |
| Crouch or stand | Press `C` to toggle | |
| Ascend or descend in Fly mode | `E` to rise, `Q` to descend | Look up or down and push the left thumbstick forward |
| Reset viewing height | | `B` on the right controller or `Y` on the left |
| Choose a teleport destination | Click a numbered button at the top of the scene | Click the right thumbstick to open **Destinations**, then select a destination with the right trigger |
| Open the spatial diary | Use the on-screen diary controls | Click the left thumbstick |

Jumping and desktop crouching require **Walkable Surface** navigation with collisions enabled and the player on the ground. When crouched, press `C` to stand or `Space` to stand and jump once you have enough headroom. Teleport destinations and diary controls appear in scenes that include those features.

## Check the result

- Confirm the correct quality tier loaded. Use Legacy for SSR or TAA, or PMNDRS with Horizon for Takram atmosphere.
- Check teleport landings and doors. Test a diary stage that changes the ground under a visitor.
- Check [HDRI exposure and reflections](backgrounds-and-lighting.md#troubleshooting) independently. Test on a headset before relying on stereo appearance or controller input.
- After changing the scene or runtime, rebuild and refresh any exported copies.
