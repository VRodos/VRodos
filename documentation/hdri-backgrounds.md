# HDRI backgrounds

## Add a panorama

1. Open **Scene options → Background → Style → HDRI** and choose **Upload HDRI**. Use a 2:1 equirectangular panorama up to 16384 × 8192.
2. Select a flat, single-part scanline OpenEXR (`.exr`), Radiance RGBE (`.hdr`, `-Y +X` orientation) or ambientCG ZIP. An archive can contain up to 64 entries and must have exactly one unencrypted EXR or HDR panorama. VRodos skips unrelated files such as JPG previews. For example, `MorningSkyHDRI011B_4K.zip` supplies `MorningSkyHDRI011B_4K_HDR.exr`.
3. Wait for the preview and original dimensions. Check the horizon in the 3D view, adjust the controls below and save. **Replace HDRI** keeps the previous panorama active until processing succeeds. **Remove** deletes the scene’s source and prepared maps after confirmation.
4. Build to update the published scene. If an older scene used **Image**, upload an HDRI or select a different background style before rebuilding. A JPG or PNG cannot supply HDR data.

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
- **Waiting for processing** — Check [Deployment Health and the scheduler](deployment.md#deployment-health). After 15 minutes the editor reports a timeout. Correct the worker or storage issue and retry the upload.
- **Sky appears but materials look unchanged** — Check **Global Reflections**, **Use for lighting & reflections** and a nonzero intensity. Compare a smooth metallic object with a rough one. Rotate the sky to check reflection direction.

## Deployment

- Deploy the same plugin revision and locked Node dependencies to WordPress and the WP-Cron worker. The worker needs PHP process execution, the configured optimizer Node executable and the plugin's Three.js package. Install the [locked Node dependencies](deployment.md#runtime-requirements) with development packages included. PHP ZIP support is required for archive imports.
- Run the existing WordPress scheduler. The `vrodos_prepare_scene_hdri` event uses CPU and RAM to generate half-float EXRs in private storage. No server GPU is required. A synthetic 16K Radiance input used about 1.8 GiB peak process memory locally. Allow additional headroom for compressed files, other jobs and concurrent uploads.
- Maximum panorama dimensions are 16384 × 8192. The importer caps the upload and extracted file at 1 GiB each. The web server and PHP upload and POST limits may be lower. Set the POST limit above the largest accepted upload to allow multipart overhead.
- Rebuild tracked runtime assets with `npm run build:runtime` and run `npm run check:runtime` after changing the shared decoder, settings or player.
