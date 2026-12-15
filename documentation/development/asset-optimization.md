# Asset optimization

## GLB recipes

The active GLB stays private. The compiler joins the background queue for required derivatives and validates the same source hash, pipeline version, recipe, geometry policy, cap and encoding before publication. These limits apply to GLB images. [Panoramas](../authoring/backgrounds-and-lighting.md#playback-sizes) have independent limits.

| Target | Family | Texture policy |
| --- | --- | --- |
| Desktop Custom and Adaptive High | Web High | Preserve and verify embedded bytes up to 8192 px per axis by default. **Optimized** selects 4096 px KTX2. |
| Desktop Medium and PC VR | Web High | 4096 px KTX2 |
| Desktop Low | Web Medium | 2048 px KTX2 |
| Standalone Low, Medium or High | Web Low, Medium or High | 1024, 2048 or 4096 px KTX2 |

Use safe Draco for web derivatives. Preserve in-budget KTX2 bytes and reprocess oversized inputs. Geometry protection does not exempt textures from their cap. `safe-draco` and `safe-meshopt` are inspection recipes. Test visual and browser parity before changing production selection. Future runtime LOD needs an explicit opt-in family.

## Geometry

`scripts/asset-geometry-policy.mjs` applies the glTF Transform and meshoptimizer rules. This stage runs without Blender. Source uploads remain unchanged.

The shared policy is `assets/asset-geometry-policy.json`. Each Web derivative starts from the source or the unsimplified prepared baseline, never from a lower-quality derivative.

| Asset recipe | Desired triangle count | Meshoptimizer relative error limit |
| --- | --- | --- |
| Web High | Up to 250,000; smaller models keep their triangles | 0.001 |
| Web Medium | Lower of 100,000 or 80% of source triangles | 0.005 |
| Web Low | Lower of 50,000 or 50% of source triangles | 0.01 |
| Editor preview | Lower of 250,000 or 35% of source triangles | 0.01 |

These are soft triangle targets. The simplifier may stop early to respect topology and its error limit. Error is the library's geometric estimate relative to primitive extent, not a guarantee of perceptual equivalence or a bound on subsequent compression quantization.

Safeguards:

- Assets below 10,000 triangles bypass simplification.
- Triangle primitives with 1,000 or fewer triangles are untouched by simplification; larger primitives retain a minimum target of 1,000.
- Meshoptimizer locks open borders and uses its normal topology-preserving mode. No sloppy or permissive simplification is enabled.
- Faceted primitives whose normals match their geometric faces temporarily omit normals during welding and simplification, then rebuild flat normals on the reduced faces. This removes artificial normal seams from flat-shaded scan exports while retaining UV seams, small parts, and the flat shading style. Smooth/custom normals and primitives with tangents retain their authored inputs.
- Explicit geometry protection, walkable/collision mesh policy, skins, and morph targets bypass simplification at every quality level.
- Materials, node hierarchy, placement transforms, source-owned origins, and decoration collision boxes retain their existing ownership. Decoration boxes continue to use source bounds.
- Non-triangle primitives bypass this policy.

Upload activation queues the existing High → editor preview → Medium → Low family when a source reaches 50,000 triangles, the existing 20 MiB source threshold, or the existing 8 MiB uncompressed-image threshold. Build joins the required immutable job. Protected and unprotected variants have distinct identities. Bump `DESKTOP_PROFILE_PIPELINE_VERSION` when changing recipes and invalidate older previews. Existing assets are reconsidered when their build requests preparation; this change does not bulk regenerate all historical uploads immediately.

The optimizer manifest and stored derivative metadata record original/result triangle counts, requested target, error limit, skip reason, rebuilt flat-normal primitive count, and whether the target was reached. Failed workers report the manifest's actual error to WordPress; crashes without a completed manifest retain the process output.

Asset preparation in `scripts/prepare-asset-materials.mjs` preserves anisotropy tangent/UV attributes through pruning. Only primitives without a usable normal/tangent-or-UV input lose the unsupported anisotropy extension, with repairs recorded in the optimizer manifest; shared valid materials retain it. Missing tangent frames can produce NaN/Infinity pixels that bloom and lens flare spread across the entire desktop frame. Bump derivative pipeline and prepared-baseline versions when changing this preparation contract.

## Job ownership and recovery

- Optimizer progress records completed pipeline stages, so 12 minutes without an update does not establish worker death. Stale recovery must preserve a job with its matching active optimizer lease. Refresh WordPress's `cron` and `alloptions` caches before queue scheduling and after blocking optimizer execution so long WP-CLI batches do not overwrite events saved by other requests. After a container replacement, verify worker processes in both the WordPress and scheduler containers before recovering an abandoned lease or job; obsolete pipeline jobs must not be regenerated.
- `VRodos_Asset_Optimization_Manager` stores read-only GLB benefit analysis in `_vrodos_asset3d_glb_analysis` when `vrodos_asset3d_glb` changes. Analysis stays cheap and non-generative; qualifying derivatives are generated asynchronously only through the shared queue.
- The asset edit screen's `GLB Optimization` metabox owns manual GLB analysis refresh and Web High regeneration. Analysis refresh is a signed, asset-specific admin action requiring `edit_post`; it updates analysis without queueing derivatives. Settings > Asset Readiness provides signed POST row/bulk Prepare and Retry actions (up to 25 selected assets), requiring `manage_options` plus each asset's `edit_post`. Actions refresh analysis when needed, use the shared eligibility/family options and `ensure_derivative()`, skip ready/processing work, and retry only the failed family stage. Background Jobs owns preparation progress/errors. Keep detailed analysis on the asset edit screen rather than restoring candidate/LOD report tables. The dashboard shows Active Projects without scanning GLBs. Compiler substitution is automatic after validation.

`VRodos_Compiler_Asset_Policy` chooses the recipe. `scripts/prototype-optimize-master-client-assets.mjs` handles single-source optimization and isolated audit output. Asset-owned profiles live in `assets/{asset_id}/derivatives/{profile}/` with metadata in `_vrodos_asset3d_glb_derivatives`.

The readiness table is read-only until an explicit action. Keep source-only assets distinct from missing derivatives. The [compile response](compiler.md#settings-and-capabilities) reports progress. See [deployment](../deployment.md#deployment-health) for worker and scheduler diagnostics.

## Decoders and bakes

- `npm run build:vendor` copies Draco, Basis/KTX2, and Meshopt decoder assets into `assets/vendor/three-r185/` and records them in `assets/runtime-version-manifest.json`.
- Compiled scenes receive root `gltf-model` decoder paths from `VRodos_Compiler_Manager`; regenerate compiled HTML before testing compressed derivatives.
- Use `meshopt_decoder.js` for A-Frame `meshoptDecoderPath`. A-Frame loads this path as a classic script, so do not point compiled scenes at the ESM `meshopt_decoder.module.js`; the vendor build no longer publishes a `.module.js` compatibility copy for older generated clients.

`VRodos_Headset_Baked_Asset` validates the source hash for [prepared headset models](../authoring/backgrounds-and-lighting.md#prepared-headset-lighting). `vrHeadsetBakedLightingEnabled` selects available bakes at compilation for the standalone variant only.

Attachments are copied to asset-owned private `assets/{asset_id}/headset-baked/` storage and participate in asset-owned cleanup. Source SHA-256 provenance is recorded when a new bake is attached. Replacing the original invalidates the bake: affected builds stop with a rebake/reattach message. Saving unrelated asset fields does not certify the old bake again. Removing/replacing a bake releases its owned attachment when no longer referenced.

Bake attachment failures retain the previous prepared version. Other asset edits may already have saved; a failed bake attachment is not a transaction rollback of the entire asset form. For frontend uploads, save/import the original before attaching a bake.

## Verification

- Preservation tests cover small parts, planar geometry, attributes/materials, transforms, explicit protection, skins, morph targets, and GLB reloading.
- Queue tests cover dense small files, repeated requests, ordered family preparation, profile selection, and protected variant separation.

See [optimizer measurements](../archive/optimizer-measurements.md) for controlled CPU, geometry, size and memory comparisons. Recompile clients after changing decoders.
