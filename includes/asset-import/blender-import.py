import argparse
import json
import os
import re
import shutil
import sys
import traceback

import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument("--input", required=True)
parser.add_argument("--output", required=True)
parser.add_argument("--type", required=True)
parser.add_argument("--thumbnail")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

source = os.path.abspath(args.input)
target = os.path.abspath(args.output)
kind = args.type.lower().lstrip(".")

def progress(percent, message):
    print("VRODOS_PROGRESS", int(percent), message, flush=True)

def patch_fbx_light_shadow_property():
    try:
        cycles_light_settings = getattr(bpy.types, "CyclesLightSettings", None)
        if cycles_light_settings is not None and not hasattr(cycles_light_settings, "cast_shadow"):
            cycles_light_settings.cast_shadow = bpy.props.BoolProperty(
                name="FBX Cast Shadow Compatibility",
                default=True,
            )
            print("Applied FBX compatibility patch for CyclesLightSettings.cast_shadow")
    except Exception as exc:
        print("Could not apply FBX light compatibility patch:", exc)

def patch_fbx_light_reader():
    try:
        import math
        from io_scene_fbx import import_fbx

        def safe_blen_read_light(fbx_tmpl, fbx_obj, settings):
            elem_name_utf8 = import_fbx.elem_name_ensure_class(fbx_obj, b"NodeAttribute")
            fbx_props = (
                import_fbx.elem_find_first(fbx_obj, b"Properties70"),
                import_fbx.elem_find_first(fbx_tmpl, b"Properties70", import_fbx.fbx_elem_nil),
            )

            light_type = {
                0: "POINT",
                1: "SUN",
                2: "SPOT",
            }.get(import_fbx.elem_props_get_enum(fbx_props, b"LightType", 0), "POINT")

            lamp = bpy.data.lights.new(name=elem_name_utf8, type=light_type)

            if light_type == "SPOT":
                spot_size = import_fbx.elem_props_get_number(fbx_props, b"OuterAngle", None)
                if spot_size is None:
                    spot_size = import_fbx.elem_props_get_number(fbx_props, b"Cone angle", 45.0)
                lamp.spot_size = math.radians(spot_size)

                spot_blend = import_fbx.elem_props_get_number(fbx_props, b"InnerAngle", None)
                if spot_blend is None:
                    spot_blend = import_fbx.elem_props_get_number(fbx_props, b"HotSpot", 45.0)
                lamp.spot_blend = 1.0 - (spot_blend / spot_size)

            lamp.color = import_fbx.elem_props_get_color_rgb(fbx_props, b"Color", (1.0, 1.0, 1.0))
            lamp.energy = import_fbx.elem_props_get_number(fbx_props, b"Intensity", 100.0) / 100.0
            lamp.exposure = import_fbx.elem_props_get_number(fbx_props, b"Exposure", 0.0)
            lamp.use_shadow = import_fbx.elem_props_get_bool(fbx_props, b"CastShadow", True)

            if settings.use_custom_props:
                import_fbx.blen_read_custom_properties(fbx_obj, lamp, settings)

            return lamp

        import_fbx.blen_read_light = safe_blen_read_light
        print("Patched Blender FBX light reader for Cycles cast_shadow compatibility")
    except Exception as exc:
        print("Could not patch Blender FBX light reader:", exc)

def convert_supported_objects_to_mesh():
    convertible_types = {"CURVE", "SURFACE", "FONT", "META"}
    for obj in list(bpy.context.scene.objects):
        if obj.type not in convertible_types:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        try:
            bpy.ops.object.convert(target="MESH")
        except Exception as exc:
            print("Could not convert object to mesh:", obj.name, exc)

def build_texture_index():
    texture_extensions = {
        ".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tga", ".tif", ".tiff", ".exr", ".hdr"
    }
    roots = [
        os.path.dirname(source),
        os.getcwd(),
    ]
    index = {}
    for root in roots:
        if not root or not os.path.isdir(root):
            continue
        for current_root, dirs, files in os.walk(root):
            dirs[:] = [
                item for item in dirs
                if item not in {"__MACOSX"} and not item.startswith(".")
            ]
            for filename in files:
                extension = os.path.splitext(filename)[1].lower()
                if extension not in texture_extensions:
                    continue
                key = filename.lower()
                path = os.path.join(current_root, filename)
                index.setdefault(key, path)
    return index

def texture_kind_score(path, kind, material_name):
    filename = os.path.basename(path).lower()
    stem = os.path.splitext(filename)[0]
    tokens = [item for item in material_name.lower().replace("-", "_").split("_") if len(item) > 2]
    score = 0

    kind_keywords = {
        "base": ["basecolor", "base_color", "albedo", "diffuse", "color_light", "colour", "color", "col"],
        "normal": ["normal", "_nrm", "nrm", "bump"],
        "roughness": ["roughness", "rough"],
        "metallic": ["metalness", "metallic", "metal"],
        "alpha": ["opacity", "alpha", "transparency"],
    }
    exclusions = {
        "base": ["normal", "nrm", "bump", "rough", "metal", "opacity", "alpha", "ao", "ambient", "height", "displace", "spec"],
        "normal": ["rough", "metal", "opacity", "alpha", "color", "albedo", "diffuse"],
        "roughness": ["normal", "metal", "opacity", "alpha", "color", "albedo", "diffuse"],
        "metallic": ["normal", "rough", "opacity", "alpha", "color", "albedo", "diffuse"],
        "alpha": ["normal", "rough", "metal", "color", "albedo", "diffuse"],
    }

    for bad in exclusions.get(kind, []):
        if bad in stem:
            score -= 20
    for keyword in kind_keywords.get(kind, []):
        if keyword in stem:
            score += 30
    if kind == "base" and "color_dark" in stem:
        score -= 4

    for token in tokens:
        if token in stem:
            score += 3

    source_stem = os.path.splitext(os.path.basename(source))[0].lower()
    source_version = re.search(r"(?:^|[_\-\s])v(\d+)(?:$|[_\-\s])", source_stem)
    if source_version and ("v" + source_version.group(1)) in stem:
        score += 8

    return score

def choose_texture(texture_paths, kind, material_name):
    scored = [
        (texture_kind_score(path, kind, material_name), path)
        for path in texture_paths
    ]
    scored = [item for item in scored if item[0] > 0]
    if not scored:
        return ""
    scored.sort(key=lambda item: (item[0], -len(os.path.basename(item[1]))), reverse=True)
    return scored[0][1]

def get_principled_node(material):
    if not material.use_nodes:
        material.use_nodes = True
    if material.node_tree is None:
        return None
    for node in material.node_tree.nodes:
        if node.bl_idname == "ShaderNodeBsdfPrincipled":
            return node
    return None

def has_linked_input(node, input_name):
    socket = node.inputs.get(input_name) if node else None
    return bool(socket and socket.is_linked)

def collect_linked_image_paths(socket, seen=None):
    if socket is None or not socket.is_linked:
        return []

    if seen is None:
        seen = set()

    paths = []
    for link in list(socket.links):
        node = link.from_node
        if node is None or node.name in seen:
            continue
        seen.add(node.name)

        if node.bl_idname == "ShaderNodeTexImage" and getattr(node, "image", None) is not None:
            image = node.image
            image_path = bpy.path.abspath(image.filepath) if image.filepath else ""
            if image_path:
                paths.append(image_path)

        for input_socket in getattr(node, "inputs", []):
            paths.extend(collect_linked_image_paths(input_socket, seen))

    return paths

def linked_texture_score(socket, kind, material_name):
    paths = collect_linked_image_paths(socket)
    if not paths:
        return 0

    return max(texture_kind_score(path, kind, material_name) for path in paths)

def should_attach_texture(socket, kind, material_name, image_path):
    if socket is None or not image_path or not os.path.exists(image_path):
        return False
    if not socket.is_linked:
        return True

    desired_score = texture_kind_score(image_path, kind, material_name)
    current_score = linked_texture_score(socket, kind, material_name)
    return desired_score > 0 and current_score <= 0

def unlink_socket_inputs(material, socket):
    if material.node_tree is None or socket is None:
        return
    for link in list(socket.links):
        material.node_tree.links.remove(link)

def attach_image_to_input(material, principled, input_name, image_path, color_space="sRGB", replace_existing=False):
    if not image_path or not os.path.exists(image_path):
        return False
    socket = principled.inputs.get(input_name)
    if socket is None:
        return False
    if socket.is_linked and not replace_existing:
        return False

    try:
        if replace_existing:
            unlink_socket_inputs(material, socket)
        image = bpy.data.images.load(image_path, check_existing=True)
        if hasattr(image, "colorspace_settings"):
            image.colorspace_settings.name = color_space
        image_node = material.node_tree.nodes.new("ShaderNodeTexImage")
        image_node.image = image
        image_node.label = os.path.basename(image_path)
        material.node_tree.links.new(image_node.outputs["Color"], socket)
        return True
    except Exception as exc:
        print("Could not attach texture:", image_path, "to", material.name, input_name, exc)
        return False

def attach_normal_map(material, principled, image_path, replace_existing=False):
    normal_socket = principled.inputs.get("Normal") if principled else None
    if not image_path or not os.path.exists(image_path) or normal_socket is None:
        return False
    if normal_socket.is_linked and not replace_existing:
        return False

    try:
        if replace_existing:
            unlink_socket_inputs(material, normal_socket)
        image = bpy.data.images.load(image_path, check_existing=True)
        if hasattr(image, "colorspace_settings"):
            image.colorspace_settings.name = "Non-Color"
        image_node = material.node_tree.nodes.new("ShaderNodeTexImage")
        image_node.image = image
        image_node.label = os.path.basename(image_path)
        normal_node = material.node_tree.nodes.new("ShaderNodeNormalMap")
        material.node_tree.links.new(image_node.outputs["Color"], normal_node.inputs["Color"])
        material.node_tree.links.new(normal_node.outputs["Normal"], normal_socket)
        return True
    except Exception as exc:
        print("Could not attach normal texture:", image_path, "to", material.name, exc)
        return False

def ensure_materials_for_texture_inference(texture_paths):
    if bpy.data.materials or not texture_paths:
        return

    material = bpy.data.materials.new("VRodos inferred material")
    material.use_nodes = True
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH" and obj.data is not None:
            obj.data.materials.append(material)

def infer_material_textures(texture_index):
    texture_paths = sorted(set(texture_index.values()))
    ensure_materials_for_texture_inference(texture_paths)
    if not texture_paths:
        print("Texture inference: no texture files available")
        return 0

    attached = 0
    for material in bpy.data.materials:
        principled = get_principled_node(material)
        if principled is None:
            continue

        base_path = choose_texture(texture_paths, "base", material.name)
        normal_path = choose_texture(texture_paths, "normal", material.name)
        roughness_path = choose_texture(texture_paths, "roughness", material.name)
        metallic_path = choose_texture(texture_paths, "metallic", material.name)

        base_socket = principled.inputs.get("Base Color")
        normal_socket = principled.inputs.get("Normal")
        roughness_socket = principled.inputs.get("Roughness")
        metallic_socket = principled.inputs.get("Metallic")

        if should_attach_texture(base_socket, "base", material.name, base_path) and attach_image_to_input(material, principled, "Base Color", base_path, "sRGB", bool(base_socket and base_socket.is_linked)):
            attached += 1
        if should_attach_texture(normal_socket, "normal", material.name, normal_path) and attach_normal_map(material, principled, normal_path, bool(normal_socket and normal_socket.is_linked)):
            attached += 1
        if should_attach_texture(roughness_socket, "roughness", material.name, roughness_path) and attach_image_to_input(material, principled, "Roughness", roughness_path, "Non-Color", bool(roughness_socket and roughness_socket.is_linked)):
            attached += 1
        if should_attach_texture(metallic_socket, "metallic", material.name, metallic_path) and attach_image_to_input(material, principled, "Metallic", metallic_path, "Non-Color", bool(metallic_socket and metallic_socket.is_linked)):
            attached += 1

    print("Texture inference:", attached, "texture link(s) attached from", len(texture_paths), "texture file(s)")
    return attached

def resolve_image_paths(texture_index):
    resolved = 0
    missing = 0
    for image in bpy.data.images:
        if image.packed_file is not None:
            continue

        current_path = bpy.path.abspath(image.filepath) if image.filepath else ""
        if current_path and os.path.exists(current_path):
            try:
                image.reload()
            except Exception as exc:
                print("Could not reload image:", image.name, exc)
            continue

        candidates = []
        if image.filepath:
            candidates.append(os.path.basename(image.filepath))
        if image.name:
            candidates.append(os.path.basename(image.name))

        replacement = ""
        for candidate in candidates:
            if not candidate:
                continue
            replacement = texture_index.get(candidate.lower(), "")
            if replacement:
                break

        if replacement:
            image.filepath = replacement
            try:
                image.reload()
                resolved += 1
            except Exception as exc:
                print("Could not load resolved image:", image.name, replacement, exc)
        else:
            missing += 1

    print("Texture search:", len(texture_index), "texture file(s) available,", resolved, "missing image path(s) resolved,", missing, "image(s) still missing")

def material_has_alpha_texture(material):
    if not material.use_nodes or material.node_tree is None:
        return False
    for node in material.node_tree.nodes:
        if node.bl_idname != "ShaderNodeBsdfPrincipled":
            continue
        alpha_input = node.inputs.get("Alpha")
        if alpha_input is not None and alpha_input.is_linked:
            return True
    return False

def normalize_materials():
    texture_index = build_texture_index()
    resolve_image_paths(texture_index)
    infer_material_textures(texture_index)

    opaque_count = 0
    alpha_count = 0
    for material in bpy.data.materials:
        has_alpha_texture = material_has_alpha_texture(material)
        if has_alpha_texture:
            alpha_count += 1
            continue

        material.blend_method = "OPAQUE"
        material.use_screen_refraction = False
        if hasattr(material, "show_transparent_back"):
            material.show_transparent_back = False

        if material.use_nodes and material.node_tree is not None:
            for node in material.node_tree.nodes:
                if node.bl_idname != "ShaderNodeBsdfPrincipled":
                    continue
                alpha_input = node.inputs.get("Alpha")
                if alpha_input is not None and not alpha_input.is_linked:
                    alpha_input.default_value = 1.0
        else:
            color = list(material.diffuse_color)
            if len(color) >= 4:
                color[3] = 1.0
                material.diffuse_color = color
        opaque_count += 1

    print("Material cleanup:", opaque_count, "material(s) forced opaque,", alpha_count, "material(s) kept with linked alpha")

def relink_missing_files():
    search_root = os.getcwd()
    if not search_root or not os.path.isdir(search_root):
        return

    try:
        bpy.ops.file.find_missing_files(directory=search_root)
        print("Blender missing-file relink searched:", search_root)
    except Exception as exc:
        print("Blender missing-file relink skipped:", exc)

def require_scene_geometry():
    convert_supported_objects_to_mesh()
    mesh_objects = [
        obj for obj in bpy.context.scene.objects
        if obj.type == "MESH" and obj.data is not None
    ]
    vertex_count = sum(len(obj.data.vertices) for obj in mesh_objects)
    face_count = sum(len(obj.data.polygons) for obj in mesh_objects)
    mesh_names = ", ".join(obj.name for obj in mesh_objects[:8])
    print("Imported geometry:", len(mesh_objects), "mesh object(s),", vertex_count, "vertices,", face_count, "faces")
    if len(mesh_objects) == 0 or vertex_count == 0 or face_count == 0:
        object_summary = ", ".join(obj.name + ":" + obj.type for obj in list(bpy.context.scene.objects)[:12])
        raise RuntimeError(
            "Blender imported no usable mesh geometry from "
            + os.path.basename(source)
            + ". Meshes: "
            + (mesh_names if mesh_names else "none")
            + ". Objects: "
            + (object_summary if object_summary else "none")
        )

def repair_gltf_sidecar_paths():
    try:
        with open(source, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except Exception as exc:
        print("Could not inspect glTF sidecar references:", exc)
        return

    uris = []
    for key in ("buffers", "images"):
        for item in data.get(key, []):
            if isinstance(item, dict) and item.get("uri"):
                uris.append(str(item["uri"]))

    if not uris:
        return

    search_roots = []
    for root in (os.path.dirname(source), os.getcwd()):
        if root and os.path.isdir(root) and root not in search_roots:
            search_roots.append(root)

    basename_index = {}
    extension_index = {}
    for root in search_roots:
        for current_root, dirs, files in os.walk(root):
            dirs[:] = [
                item for item in dirs
                if item not in {"__MACOSX"} and not item.startswith(".")
            ]
            for filename in files:
                file_path = os.path.join(current_root, filename)
                basename_index.setdefault(filename.lower(), file_path)
                extension = os.path.splitext(filename)[1].lower().lstrip(".")
                if extension:
                    extension_index.setdefault(extension, []).append(file_path)

    repaired = 0
    missing = []
    source_dir = os.path.dirname(source)
    for uri in sorted(set(item.strip() for item in uris if item and not item.lower().startswith("data:"))):
        uri_path = uri.split("?", 1)[0].split("#", 1)[0].replace("\\", "/")
        if not uri_path or uri_path.startswith("/") or "://" in uri_path or ".." in uri_path.split("/"):
            continue

        expected_path = os.path.normpath(os.path.join(source_dir, uri_path))
        if os.path.exists(expected_path):
            continue

        fallback = basename_index.get(os.path.basename(uri_path).lower(), "")
        expected_extension = os.path.splitext(uri_path)[1].lower().lstrip(".")
        if not fallback and expected_extension and len(extension_index.get(expected_extension, [])) == 1:
            fallback = extension_index[expected_extension][0]
        if fallback and os.path.exists(fallback):
            os.makedirs(os.path.dirname(expected_path), exist_ok=True)
            shutil.copy2(fallback, expected_path)
            repaired += 1
        else:
            missing.append(uri)

    print("glTF sidecar repair:", repaired, "file(s) copied,", len(missing), "reference(s) still missing")
    if missing:
        print("Missing glTF sidecars:", ", ".join(missing[:8]))

def convert():
    progress(8, "Preparing Blender scene")
    if kind == "blend":
        progress(12, "Opening BLEND file")
        bpy.ops.wm.open_mainfile(filepath=source, load_ui=False, use_scripts=False)
    else:
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.object.delete()

        if kind == "fbx":
            progress(12, "Importing FBX source")
            patch_fbx_light_shadow_property()
            patch_fbx_light_reader()
            bpy.ops.import_scene.fbx(filepath=source, use_image_search=True)
        elif kind == "obj":
            progress(12, "Importing OBJ source")
            if hasattr(bpy.ops.wm, "obj_import"):
                bpy.ops.wm.obj_import(filepath=source)
            else:
                bpy.ops.import_scene.obj(filepath=source)
        elif kind in {"gltf", "glb"}:
            progress(12, "Importing glTF/GLB source")
            if kind == "gltf":
                repair_gltf_sidecar_paths()
            bpy.ops.import_scene.gltf(filepath=source)
        else:
            raise RuntimeError("Unsupported source type: " + kind)

    progress(38, "Relinking package textures")
    relink_missing_files()
    progress(45, "Validating geometry")
    require_scene_geometry()
    progress(58, "Resolving textures and materials")
    normalize_materials()
    os.makedirs(os.path.dirname(target), exist_ok=True)
    progress(72, "Exporting GLB")
    bpy.ops.export_scene.gltf(
        filepath=target,
        export_format="GLB",
        export_image_format="AUTO",
        export_materials="EXPORT",
        export_animations=True,
    )
    if not os.path.isfile(target) or os.path.getsize(target) == 0:
        raise RuntimeError("Blender did not export a GLB")


def scene_bounds():
    bpy.context.view_layer.update()
    mins = Vector((float("inf"), float("inf"), float("inf")))
    maxs = Vector((float("-inf"), float("-inf"), float("-inf")))
    found = False
    for obj in bpy.context.scene.objects:
        if obj.type not in {"MESH", "CURVE", "SURFACE", "FONT", "META"}:
            continue
        for corner in obj.bound_box:
            point = obj.matrix_world @ Vector(corner)
            mins.x = min(mins.x, point.x)
            mins.y = min(mins.y, point.y)
            mins.z = min(mins.z, point.z)
            maxs.x = max(maxs.x, point.x)
            maxs.y = max(maxs.y, point.y)
            maxs.z = max(maxs.z, point.z)
            found = True
    if not found:
        raise RuntimeError("No renderable geometry found in GLB")
    return mins, maxs

def render_thumbnail(path):
    # Frame the evaluated geometry without editing roots, constraints or animations.
    mins, maxs = scene_bounds()
    center = (mins + maxs) * 0.5
    radius = max(maxs - mins) * 0.5
    distance = max(radius * 4.0, 0.001)
    scene = bpy.context.scene
    camera_data = bpy.data.cameras.new("VRodos thumbnail")
    camera_data.lens = 55
    camera_data.clip_start = max(distance / 1000, 0.000001)
    camera_data.clip_end = distance * 10
    camera = bpy.data.objects.new("VRodos thumbnail", camera_data)
    camera.location = center + Vector((0.75, -0.85, 0.55)) * distance
    camera.rotation_euler = (center - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera

    # BLEND sources can carry custom output settings, compositors and video strips.
    render = scene.render
    render.engine = "BLENDER_WORKBENCH"
    render.use_compositing = False
    render.use_sequencer = False
    render.use_border = False
    render.use_multiview = False
    render.pixel_aspect_x = render.pixel_aspect_y = 1
    render.resolution_x = render.resolution_y = 512
    render.resolution_percentage = 100
    render.film_transparent = False
    render.image_settings.file_format = "PNG"
    render.filepath = path
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    bpy.ops.render.render(write_still=True)


try:
    if kind == "thumbnail":
        # A self-contained GLB selected from a ZIP needs no conversion.
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=source)
        render_thumbnail(target)
    else:
        convert()
        if args.thumbnail:
            print("VRODOS_GLB_EXPORTED", flush=True)
            progress(90, "Rendering thumbnail")
            try:
                render_thumbnail(os.path.abspath(args.thumbnail))
            except Exception:
                traceback.print_exc()
        progress(100, "GLB export complete")
except Exception:
    traceback.print_exc()
    sys.exit(10)
