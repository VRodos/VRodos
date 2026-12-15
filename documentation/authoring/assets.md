# Assets

An **asset** is a library entry. A **placement** is one use of it in a scene. Editing the original can affect every scene that uses it. Position, rotation, scale and scene roles belong to the placement.

## Import a model

1. Upload a self-contained GLB. If the site has [Blender imports enabled](../deployment.md#optional-blender-imports), you can also import Blend, FBX, OBJ, DAE or glTF.
2. Open **Assets** in the [scene editor](scene-editor.md). Search by name or filter by category and visibility. Drag the asset into the view.
3. Check its size and physical role. Use a decoration for visible objects, a walkable surface for ground or a collision proxy for invisible blockers.
4. Save and [build](publishing.md). Background jobs prepare optimized models for each device. If preparation stalls, an administrator can check **VRodos → Settings → Background Jobs**.

**Sharing is permanent.** Promoting a local asset to Shared keeps its identity and existing placements. Project cleanup leaves Shared assets in the library. Immerse users can promote editable local assets and have read-only access to Shared assets.

## Surface materials

For a plane, use **Import PBR ZIP** or assign maps individually. Include an albedo map. Use JPEG, PNG or WebP up to 2048 px per axis and 10 MiB per image. Keep selected maps within 60 MiB and the ZIP within 128 MiB and 64 entries. Avoid nested archives or duplicate map candidates. A successful import replaces the complete surface in one undoable edit. Failed imports leave the previous surface intact.

OpenGL normals take priority. VRodos flips the Y scale for DirectX normals automatically. Check albedo, normal orientation, roughness, ambient occlusion and metalness after import. Displacement can be stored but does not displace the rendered plane. Use the tile size to control physical scale and **Break up repetition** to soften visible patterns.

For standalone VR, you can attach a [prepared baked model](backgrounds-and-lighting.md#prepared-headset-lighting) to the original asset.

## Text, images and interactions

| Goal | What to edit |
| --- | --- |
| Display a document | Use a TXT, RTF or DOCX attachment. VRodos draws a two-sided text panel with up to 2,000 characters. **Save Text Asset** updates the original for all placements. Rebuild affected scenes. |
| Make a picture clickable | Set a title or text on the image placement. Clear both to remove the interaction. |
| Show information on a model | Select a decoration or walkable GLB and set its scene role to an image/text point of interest. Set placement-specific text and an optional photo. The model keeps its physical role. |
| Connect two scenes | Assign the door role to a GLB and choose the destination scene. Test the link in the published client. |
| Move within one scene | Use **Add → Teleport point** and place it at foot level. |

Procedural planes cannot take the door or point-of-interest roles. Visitors interact with media and learning activities using the [desktop and VR controls](publishing.md#desktop-and-vr-headset-controls).
