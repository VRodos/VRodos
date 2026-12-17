# VRodos Storage and Publication

VRodos separates private authoring files from public compiled experiences. Mutable paths are owned by `VRodos_Storage_Manager`; callers provide an entity ID and a fixed storage role. Project slugs and request globals never participate in path construction.

## Video uploads and imports

MP4, WebM and OGV sources enter the same background job, `vrodos_prepare_video`. The worker accepts one SDR video track and at most one audio track. It keeps the original private as `_vrodos_video_source`, creates a JPEG preview and activates an H.264 fast-start MP4 in `derivatives/video/` as `vrodos_asset3d_video`. Existing AAC passes through. Other audio is converted to 128 kb/s AAC. Silent clips stay silent.

Compatible 4:2:0 H.264 at up to 2 Mb/s is repackaged without video re-encoding. Above that rate the worker tries x264 CRF 20 and keeps the encode only if it saves at least 10% and mean full-video SSIM reaches 0.99. Required format conversion and resizing to fit 1920 × 1080 (1080 × 1920 for portrait) use CRF 20 without that comparison. These can change detail or increase file size. The original remains available privately.

The editor shows pending and failed jobs. The compiler blocks a pending asset and requires a playable reference. A failed replacement retains the previous video and preview. Retry by uploading again or repeating the import. Recompile after activation to publish the optimized file. The editor can capture another poster on a later save. Playback savings apply to delivery. Budget separately for private originals, derivatives and published media.

### Optimize existing videos

1. Deploy the matching connector and VRodos together. Check the scheduler and FFmpeg first. Open **VRodos → Settings → Videos** as an administrator. Choose one project or all projects. Previewing reads asset metadata without downloading or scheduling work.
2. Review the project list and eligible count. A shared asset is processed once and changes in every project using it. Private source attachments must belong to their asset. The connector can fetch a recorded Immerse video still active at its original URL. Other external links, missing sources and unassigned assets need review.
3. Select **Queue eligible videos**. Keep the scheduler running, then refresh for progress. The worker preserves existing posters, keeps the original private, and switches playback only after verification. Compatible H.264 with out-of-order timestamps that prevent re-encoding is remuxed with its original video packets. Queue again to retry failed items after correcting the problem. Already optimized and in-progress videos are skipped.
4. Verify playback and recompile affected scenes after processing finishes. Existing published HTML stays unchanged until recompilation. No project reimport is needed.

## Layout

The default private base is `vrodos-private` beside the WordPress public directory. `VRODOS_PRIVATE_STORAGE_DIR` may override that absolute base. Every site is isolated below `site-{blog_id}`:

Server prerequisites, scheduler ownership, backup requirements, and deployment checks are documented in [Deployment](../deployment.md).

```text
site-{blog_id}/
  assets/{asset_id}/source/
  assets/{asset_id}/previews/
  assets/{asset_id}/derivatives/{profile}/
  scenes/{scene_id}/previews/
  scenes/{scene_id}/backgrounds/
  scenes/{scene_id}/poi-images/
  tmp/{operation}/{random-token}/
```

VRodos refuses to operate when the private base is relative, inside `ABSPATH` or uploads, unavailable, or unwritable. Administrators receive a fail-closed diagnostic.

Published experiences are intentionally public:

```text
wp-content/uploads/vrodos/published/projects/{project_id}/
  clients/
  media/
```

Compilation resolves current attachment IDs, automatically selects the validated derivative required by the runtime profile, hashes each required media file with SHA-256, and publishes that immutable copy before atomically replacing the client set. The project post stores `_vrodos_published_inventory`; stale media is removed only after successful client publication. The network runtime serves the publication root at `/vrodos-published/` and accepts `VRODOS_PUBLISHED_ROOT` as an override.

## Scene backgrounds

The authenticated `vrodos_scene_hdri` AJAX action checks the scene mutation nonce and project/scene edit permission for upload, status and removal. Uploads send the binary `panorama` field.

[HDRI uploads](../authoring/backgrounds-and-lighting.md) belong to the scene’s private `backgrounds/` directory. For ZIP uploads the stored source is the selected panorama. The archive and unrelated files are discarded. The scene’s `vrodos_scene_bg_image` metadata references the active source attachment. Its `_vrodos_hdri_files` manifest identifies the prepared EXR attachments by width.

`_vrodos_hdri_job` tracks a pending replacement. The worker switches the reference only after preparing all sizes successfully. Failure cleans up the candidate and leaves the previous source active. Removing the HDRI also removes its owned maps. The compiler publishes selected derivatives through the project media inventory. Rebuild to update previously published clients.

## Published HTTP cache policy

Every build refreshes a marked `VRodos Published Cache` block in `uploads/vrodos/published/.htaccess`. It gives SHA-256-named files under `projects/{id}/media/` the header `Cache-Control: public, max-age=31536000, immutable`, while generated HTML under `projects/{id}/clients/` receives `Cache-Control: no-store, no-cache, must-revalidate`. A cache-policy write failure does not invalidate an otherwise atomic build: it is returned as a compile warning and remains visible to administrators until the policy can be installed.

Hosts that disable Apache per-directory overrides must configure the same rules at virtual-host level. An equivalent Apache 2.4 configuration is:

```apache
<LocationMatch "/vrodos/published/projects/[0-9]+/media/[a-f0-9]{64}\.[A-Za-z0-9]+$">
    Header always set Cache-Control "public, max-age=31536000, immutable"
</LocationMatch>
<LocationMatch "/vrodos/published/projects/[0-9]+/clients/[^/]+\.html$">
    Header always set Cache-Control "no-store, no-cache, must-revalidate"
</LocationMatch>
```

Equivalent Nginx locations are:

```nginx
location ~ ^/wp-content/uploads/vrodos/published/projects/[0-9]+/media/[a-f0-9]{64}\.[A-Za-z0-9]+$ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
}
location ~ ^/wp-content/uploads/vrodos/published/projects/[0-9]+/clients/[^/]+\.html$ {
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
}
```

The Node network runtime applies the same headers to both of its publication mounts. Private authoring attachments deliberately remain `private, max-age=0, must-revalidate`: browsers may reuse the body after authenticated validation, but a reopened editor must reconstruct parsed Three.js objects and GPU resources. Clearing site data, private browsing, eviction, or another device causes an expected redownload.

## Public showcase integration

WordPress themes and other same-installation consumers must use the URL returned by the compiler (`MasterClient` or `CurrentSceneMasterClient`). When a URL must be resolved later, first resolve the scene's project through its `vrodos_scene_pgame` taxonomy term, then call `VRodos_Storage_Manager::published_project_url( $project_id, 'clients', $filename )`. Filesystem existence checks use the matching `published_project_directory()` method. Do not build links beneath `wp-content/plugins/VRodos/runtime/build/`; that tree is legacy migration input and is not the publication destination for new builds.

A compiled client copied into another theme or application is a vendored snapshot, not a live view of the installed plugin. Deploying a newer VRodos plugin does not rewrite that copy. Snapshot owners must deliberately regenerate or replace the client, its selected media, and every required runtime/vendor artifact, preserve the generated cache-version query strings, and repeat browser smoke tests. If a host marks theme assets as immutable, any mutable direct script, stylesheet, font, model, or decoder URL in the snapshot must also be content-addressed or receive a changed versioned URL.

## Authoring access

Private attachments retain normal WordPress attachment records, but their paths are absolute private paths and their authoring URLs use:

```text
admin-ajax.php?action=vrodos_private_media&id={attachment_id}
```

GET and HEAD are supported, including single byte ranges. Access requires permission to edit the owning asset or scene. Shared assets additionally allow logged-in editors. Scene documents store stable `asset_id` references and artistic state; the editor and compiler hydrate mutable media from attachment metadata.

## Asset sharing and cleanup

Asset sharing is one-way: `_vrodos_asset_is_shared` owns existing-asset visibility, and `VRodos_Shared_Repository_Manager::make_shared()` promotes without moving files or changing identity/project associations. Frontend/admin saves and REST requests must never demote Shared assets. Project and Immerse-import cleanup excludes Shared assets before batch limits and counting. Immerse Users can promote editable local assets but Shared assets remain read-only for them.

The connector's `vrodos_immerse_environments` capability grants Immerse Users access to both VR Environments tabs and environment uploads, including thumbnail generation for their own uploads. Replacement, deletion, mappings, and scene sync remain administrator-only. Environment-library uploads and existing-library repair use the shared promotion/cache API.

POI title/text are placement-owned. Optional `poiImageAttachmentId` selects a private scene-owned `poi-images` attachment; `0` explicitly removes the photo. Hydrate authoring/published URLs from the ID after asset metadata, and retain images referenced by undo history. Scene deletion removes owned photos; later saves collect unreferenced photos after a one-hour upload grace period.

Cached derivative files and their attachment records are owned by the asset post. Permanent `vrodos_asset3d` deletion must remove its private derivative profiles and optimization metadata; project deletion should get this by deleting associated asset posts.

## Rollout

Run migration during a maintenance window after filesystem and database backups:

```text
wp vrodos storage audit --format=json
wp vrodos storage migrate --resume
wp vrodos storage verify
wp vrodos storage cleanup --yes
```

Migration is locked, resumable, and records every copied file, source hash, and cleanup target. Cleanup is unavailable until verification passes; it rejects symlinks, changed hashes, and out-of-root targets. Unknown directories are reported and preserved. External URLs remain external.

Canonical shared repositories are enabled only after storage schema verification. Fresh installs set the schema immediately; upgraded installations keep repository creation disabled until `verify` succeeds, preventing new and legacy repository slugs from colliding during rollout.

Uninstall preserves authored and published data. Intentional destructive cleanup requires `wp vrodos storage purge --yes`, which deletes only attachments carrying VRodos ownership metadata and project publication trees.

## Immerse connector contract

`vrodos-immerse-connector` requires this storage schema to be verified before it initializes. Remote imports are staged below private `tmp/immerse-*` roles, then copied into the owning asset's `source/` directory through `VRodos_Storage_Manager`. Re-import switches all attachment references before the prior owned attachment is deleted. Connector scene injection persists IDs only; editor hydration and compilation resolve current media metadata.

GLB thumbnail capture reads the private attachment from a temporary local browser document and selects Three.js and decoder artifacts from `VRodos_Render_Runtime_Manager`. It does not add a logged-out source-file route. Connector cleanup delegates asset, scene, and publication deletion to the same ownership-checked storage service.
