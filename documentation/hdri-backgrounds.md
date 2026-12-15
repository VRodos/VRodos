# HDRI backgrounds

1. Choose **Background → Style → HDRI** and upload a 2:1 panorama. Use a single scanline OpenEXR, a Radiance RGBE file with standard -Y +X orientation, or an ambientCG ZIP with one such file. ZIPs can contain up to 64 entries. The importer ignores JPG previews and unrelated files.
2. Wait for the preview. The previous working panorama stays active until its replacement is ready. Rotate the panorama and adjust sky exposure in stops. Lighting intensity is a separate multiplier.
3. Leave **Use for lighting & reflections** on to light PBR materials with the panorama. Build settings must also allow reflections. Turn the switch off to retain the selected reflection source. Add authored lights for directional shadows.
4. Save and build. Scenes that used the old Image background require an HDRI or another style before rebuilding.

| Target | Maximum sky width | Maximum lighting width |
| --- | ---: | ---: |
| Scene editor | 2048 | 1024 |
| Desktop and PC VR | 4096 by default, optionally 8192 | 1024 |
| Standalone headset, Low | 1024 | 512 |
| Standalone headset, Medium or High | 2048 | 512 |

The headset uses the project's **Object quality** setting. Smaller originals keep their native size. The compiler publishes only the selected maps. Lighting uses a prefiltered environment map generated on the GPU. The visible sky samples a separate panorama directly.

## Deployment

- Deploy the same plugin revision and locked Node dependencies to WordPress and the WP-Cron worker. The worker needs PHP process execution, the configured optimizer Node executable and the plugin's Three.js package. Use the existing installation with development dependencies included. PHP ZIP support is required for archive imports.
- Run the existing WordPress scheduler. The `vrodos_prepare_scene_hdri` event uses CPU and RAM to generate half-float EXRs in private storage. No server GPU is required. A synthetic 16K Radiance input used about 1.8 GiB peak process memory locally. Allow additional headroom for compressed files, other jobs and concurrent uploads.
- Maximum panorama dimensions are 16384 × 8192. The importer caps the upload and extracted file at 1 GiB each. The web server and PHP upload and POST limits may be lower. Set the POST limit above the largest accepted upload to allow multipart overhead.
- Rebuild tracked runtime assets with `npm run build:runtime` and run `npm run check:runtime` after changing the shared decoder, settings or player.
