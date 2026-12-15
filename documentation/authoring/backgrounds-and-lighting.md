# Backgrounds and lighting

Open **Scene options → Background → Style**.

| Style | What to set |
| --- | --- |
| **Horizon** | Review the current sky and weather summary. Choose **Configure sky & weather** to edit the settings in Build. |
| **Color** | Choose a solid background color. |
| **Presets** | Choose a built-in environment and set **Preset ground**. |
| **HDRI** | [Upload a panorama](#add-a-panorama), rotate it and adjust visible exposure independently of lighting. |
| **None** | Leave the scene without an authored background. |

For a scene saved with a JPG or PNG background, upload an HDRI or select another style before rebuilding. You can still use images as scene assets.

## Set the sun by date and location

With **Horizon** selected, open **Configure sky & weather**. Select PMNDRS and enable **Atmosphere**. Under **Sky & Time**, choose **Advanced Time Source → Date/Time** and enter the UTC date and time. Under **World positioning**, enable **Geospatial Frame** and enter latitude, longitude and altitude. Leave **Day / Night Cycle** off for a fixed time or set **Cycle Minutes** to animate it.

## Add a panorama

1. Open **Scene options → Background → Style → HDRI** and choose **Upload HDRI**. Use a 2:1 equirectangular panorama up to 16384 × 8192.
2. Select a flat, single-part scanline OpenEXR (`.exr`), Radiance RGBE (`.hdr`, `-Y +X` orientation) or ambientCG ZIP. An archive can contain up to 64 entries and must have exactly one unencrypted EXR or HDR panorama. VRodos skips unrelated files such as JPG previews. For example, `MorningSkyHDRI011B_4K.zip` supplies `MorningSkyHDRI011B_4K_HDR.exr`.
3. Wait for the preview and original dimensions. Check the horizon in the 3D view, adjust the controls below and save. **Replace HDRI** keeps the previous panorama active until processing succeeds. **Remove** deletes the scene’s source and prepared maps after confirmation.
4. Build to update the published scene. If an older scene used **Image**, upload an HDRI or select a different background style before rebuilding.

## Controls

| Control | Default | Effect |
| --- | --- | --- |
| Rotation | 0° | Rotate the sky and its environment lighting together from 0° to 360°. |
| Sky exposure | 0 EV | Adjust only the visible panorama from −5 to +5 EV. Each additional stop doubles its brightness before tone mapping. |
| Use for lighting & reflections | On | Use this panorama as the reflection source when **Build → Reflections & Environment → Global Reflections** is on. Switch off to use the scene’s configured reflection source. |
| Lighting intensity | 1.0 | Scale the panorama’s contribution to materials from 0 to 5 independently of sky exposure. |
| Desktop / PC VR | 4K | Choose 4K or 8K for the published sky. The editor and standalone headset have separate caps. |

When HDRI lighting is selected, Build disables competing reflection-source controls. Turning off **Global Reflections** leaves the sky visible. Authored lights remain active. Add a directional light if the scene needs sun shadows. Choosing HDRI replaces the procedural Horizon atmosphere and clouds.

## Playback sizes

| Target | Maximum sky width | Maximum lighting width |
| --- | ---: | ---: |
| Scene editor | 2048 | 1024 |
| Desktop and PC VR | 4096 by default, optionally 8192 | 1024 |
| Standalone headset, Low | 1024 | 512 |
| Standalone headset, Medium or High | 2048 | 512 |

The standalone headset uses the build’s **Object quality** setting, which defaults to Low. Smaller originals keep their native size. The compiler publishes only the required maps. The visible sky samples the panorama directly. The GPU prefilters the smaller lighting map for rough and reflective materials.

At 2:1 with four half-float channels, decoded skies use about 4 MiB at 1K, 16 MiB at 2K, 64 MiB at 4K and 256 MiB at 8K. Budget separately for GPU copies, decoding and reflection processing. The 8K option benefits sources wider than 4096 pixels.

## Troubleshooting

- **Archive rejected** — Extract the desired panorama yourself and upload that EXR or HDR directly. Check that its width is twice its height.
- **Waiting for processing** — Check [Deployment Health and the scheduler](../deployment.md#deployment-health). After 15 minutes the editor reports a timeout. Correct the worker or storage issue and retry the upload.
- **Sky appears but materials look unchanged** — Check **Global Reflections**, **Use for lighting & reflections** and a nonzero intensity. Compare a smooth metallic object with a rough one. Rotate the sky to check reflection direction.

For upload limits, scheduler setup and worker memory, see [HDRI processing](../deployment.md#hdri-processing).

## Prepared headset lighting

Use a separate baked GLB when a model needs precomputed lighting on standalone VR. Prepare it externally. The editor, desktop and PC VR continue using the ordinary model.

1. Save the original first. Keep its origin, dimensions and walking and collision geometry in the baked model. Check alignment yourself.
2. Export a self-contained GLB 2 file up to 100 MiB without embedded lights. Use embedded PNG, JPEG or KTX2 textures within the [headset quality limit](publishing.md#build-and-share). VRodos publishes a prepared file directly.
3. Open **Headset baked lighting** in the asset editor. Add or replace the file, then save. You can undo a pending change before saving. Check that the status is **Ready**.
4. In **Build**, enable **Use prepared baked models for VR headset**. The switch defaults to off and applies to the whole project. Models without a bake use their normal optimized version.

Replacing the source invalidates the old bake. Attach a fresh one or remove it before building with bakes enabled. A failed attachment keeps the previous bake, though other changes to the asset may already have saved.
