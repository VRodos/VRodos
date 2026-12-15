# Optimizer measurements

These local results describe specific toolchains and inputs. See [asset optimization](../development/asset-optimization.md) for the active recipes.

## CPU compression

The version-4 CPU recipe uses UASTC level 2 with Zstd 9 for normal/data textures and ETC1S quality 128 (96 for Low) for color/emissive textures. On the local 413.7 MiB, three-8K-texture regression asset, Zstd 9 was the fastest candidate satisfying the 64 MiB and 80% reduction gates: 31.23 seconds and 38.34 MiB, compared with 32.65 seconds/37.95 MiB for level 12 and 40.36 seconds/36.40 MiB for level 18. With the final pinned glTF-Transform 4.5.0, Sharp 0.35.4, and libvips 8.18.6 toolchain, the protected-geometry pipeline generated High in 28.24 seconds versus 42.11 seconds for the previous CLI pipeline (32.9% faster), and generated High, Medium, and Low serially in 48.22 seconds versus 84.95 seconds (43.2% faster). High was 38.34 MiB (90.7% smaller), peak RSS was about 1.81 GiB, and every output retained the source's 2,300,007 triangles and 1,150,181 vertices. These figures are same-machine recipe comparisons, not production latency guarantees.

## Geometry

- The complete High optimizer on the Acropolis columns produced 309,109 triangles from 1,241,316 (75.1% fewer), stopping above its 250,000 target. The compressed GLB shrank from 2,279,136 to 1,033,444 bytes and passed the optimizer's runtime-substitution checks.
- The uploaded Artec Blue Coffin scan reproduced the previous 8,491,017 → 8,490,971 triangle result, followed by a Draco encoder abort locally. Rebuilding geometric flat normals reduced its 25,457,506 split render vertices to weldable input and produced a complete Web High derivative with 249,989 triangles. The GLB shrank from 1,032,565,852 to 4,105,852 bytes, with 4096px KTX2 textures and Draco. Runtime-substitution checks passed; the measured transform stages took 50.4 seconds with 3.33 GiB peak RSS on the local Windows host. The production UI confirmed the failed Web High job, but its truncated message does not establish the production encoder's exact failure.
- The same source completed the uncompressed editor-preview recipe at 249,989 triangles and 27,246,608 bytes with 1024px textures. A real Draco decode of the High result retained position/normal/UV attributes and its 4096px KTX2 texture.
- This result is offline validation. Published scenes need regeneration/recompilation and headset visual/FPS measurement before claiming a live performance gain.

## Early decoder smoke tests

A short smoke profile on `Master_Client_766.html` confirmed the generated root scene attribute points at `meshopt_decoder.js` and no longer throws the previous Meshopt `Unexpected token 'export'` / `MeshoptDecoder.ready` errors. For future captures, inspect `scene.gltfModel` in `scripts/profile-master-client.mjs` output to confirm the root scene attribute and decoder globals.

The first compiled-scene safe Draco trial substituted only `asphalt_injection8_-_monacoazure_coast.glb` through `--resource-override`. It reduced transfer/encoded/decoded resource bytes by about `11.2MB`, kept object/material/texture counts unchanged, and produced no loader exceptions. This validates the compressed-geometry loader path, but it does not reduce draw calls or material switches by itself.
