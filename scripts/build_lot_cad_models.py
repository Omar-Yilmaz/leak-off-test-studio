"""
High-Realism Parametric 3D Asset Builder for Leak-Off Test Studio.
Builds 4 detailed GLB assemblies into public/models/ and renders 4 EEVEE preview PNG stills.
Zero bpy.ops.mesh primitives: all geometry is built deterministically via bmesh.

Usage:
  blender -b --python scripts/build_lot_cad_models.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")
PREVIEW_DIR = r"C:\Users\User\.gemini\antigravity\brain\5311f28f-f5e7-44b5-a717-b023d4f1f7c8\scratch"

os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


# ============================================================================
# Core BMesh / Material / UV Utilities
# ============================================================================
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    avail = [e.identifier for e in scene.render.bl_rna.properties["engine"].enum_items]
    if "BLENDER_EEVEE_NEXT" in avail:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    elif "BLENDER_EEVEE" in avail:
        scene.render.engine = "BLENDER_EEVEE"
    else:
        scene.render.engine = "CYCLES"

    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass

    scene.render.resolution_x = 960
    scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "PNG"
    if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    if world.node_tree:
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs["Color"].default_value = (0.78, 0.77, 0.74, 1.0)
            bg.inputs["Strength"].default_value = 0.9
    return scene


def make_mat(name, rgba, metallic=0.5, roughness=0.35, coat=0.0, alpha=1.0, emission=None):
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None and hasattr(mat, "use_nodes"):
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission[3]
    if alpha < 1.0 and hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    return mat


def make_empty(name, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if parent:
        obj.parent = parent
    return obj


def link_obj(name, mesh_data, mat=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, mesh_data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def smooth_and_bevel(obj, width=0.012, segments=2, bevel=True, subsurf_lvl=0):
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if bevel and width > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = width
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(32)
        mod.use_clamp_overlap = True
    if subsurf_lvl > 0:
        sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        sub.levels = subsurf_lvl
        sub.render_levels = subsurf_lvl


def finalize_bm(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return mesh


def build_uv_quad(name, width, height, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw, hh = width * 0.5, height * 0.5
    v0 = bm.verts.new((-hw, 0, -hh))
    v1 = bm.verts.new((hw, 0, -hh))
    v2 = bm.verts.new((hw, 0, hh))
    v3 = bm.verts.new((-hw, 0, hh))
    f = bm.faces.new((v0, v1, v2, v3))
    uvs = [(0, 0), (1, 0), (1, 1), (0, 1)]
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    mesh = finalize_bm(name, bm)
    return link_obj(name, mesh, mat, location, rotation, parent)


def build_box(name, sx, sy, sz, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel_w=0.012):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, width=bevel_w, segments=2, bevel=bevel_w > 0)
    return obj


def build_cylinder(name, r_bot, r_top, height, segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel_w=0.008):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=height)
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, width=bevel_w, segments=2, bevel=bevel_w > 0)
    return obj


def build_sphere(name, radius, segs, mat, location=(0, 0, 0), scale=(1, 1, 1), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=radius)
    if scale != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, parent=parent)
    smooth_and_bevel(obj, bevel=False)
    return obj


def build_lofted_ellipse(name, slices, mat, segs=16, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, subsurf_lvl=1):
    """Builds a smooth contoured organic mesh from a list of (z, rx, ry, ox, oy) ellipses."""
    bm = bmesh.new()
    rings = []
    for (z, rx, ry, ox, oy) in slices:
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            ring.append(bm.verts.new((ox + rx * math.cos(a), oy + ry * math.sin(a), z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, bevel=False, subsurf_lvl=subsurf_lvl)
    return obj


def build_revolved(
    name,
    profile_rz,
    segments=32,
    mat=None,
    start_deg=0.0,
    sweep_deg=360.0,
    location=(0, 0, 0),
    rotation=(0, 0, 0),
    parent=None,
    cap_ends=False,
    rock_relief=0.0,
    rock_seed=1.0,
):
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0.0, z)) for (r, z) in profile_rz]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    full_circle = abs(sweep_deg - 360.0) < 0.01
    if start_deg != 0.0:
        bmesh.ops.rotate(
            bm,
            verts=bm.verts,
            cent=(0, 0, 0),
            matrix=Matrix.Rotation(math.radians(start_deg), 3, "Z"),
        )
    bmesh.ops.spin(
        bm,
        geom=verts + edges,
        cent=(0, 0, 0),
        axis=(0, 0, 1),
        angle=math.radians(sweep_deg),
        steps=segments,
        use_merge=full_circle,
    )
    if full_circle:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    elif cap_ends and len(profile_rz) >= 3:
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)

    if rock_relief > 0:
        for v in bm.verts:
            r = math.hypot(v.co.x, v.co.y)
            if r > 0.65:
                ang = math.atan2(v.co.y, v.co.x)
                n = (
                    math.sin(ang * 7.0 + v.co.z * 5.2 + rock_seed) * 0.5
                    + math.cos(ang * 13.0 - v.co.z * 9.1 + rock_seed * 1.7) * 0.35
                    + math.sin(v.co.z * 16.0 + ang * 3.0) * 0.15
                )
                scale = (r + n * rock_relief) / r
                v.co.x *= scale
                v.co.y *= scale

    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, bevel=False)
    return obj


def build_tube(name, points, radius, mat, segs=12, parent=None):
    bm = bmesh.new()
    rings = []
    for i, pt in enumerate(points):
        p = Vector(pt)
        if i == 0:
            tangent = (Vector(points[1]) - p).normalized()
        elif i == len(points) - 1:
            tangent = (p - Vector(points[i - 1])).normalized()
        else:
            tangent = ((Vector(points[i + 1]) - p).normalized() + (p - Vector(points[i - 1])).normalized()).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        normal = tangent.cross(up).normalized()
        binormal = tangent.cross(normal).normalized()
        ring = [
            bm.verts.new(p + (normal * math.cos(2 * math.pi * s / segs) + binormal * math.sin(2 * math.pi * s / segs)) * radius)
            for s in range(segs)
        ]
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, parent=parent)
    smooth_and_bevel(obj, bevel=False)
    return obj


def build_api_flange(name, outer_r, bore_r, thick, bolt_count, mat_flange, mat_bolt, mat_gasket=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    root = make_empty(name, location, rotation, parent)
    ht = thick * 0.5
    rf = outer_r * 0.72
    profile = [
        (bore_r, -ht),
        (rf, -ht),
        (rf + 0.015, -ht + 0.012),
        (outer_r, -ht + 0.012),
        (outer_r, ht - 0.012),
        (rf + 0.015, ht - 0.012),
        (rf, ht),
        (bore_r, ht),
        (bore_r, -ht),
    ]
    build_revolved(f"{name}_Body", profile, 36, mat_flange, parent=root)

    if mat_gasket:
        gr = bore_r + (rf - bore_r) * 0.42
        gprof = [(gr - 0.018, ht), (gr + 0.018, ht), (gr + 0.012, ht + 0.022), (gr - 0.012, ht + 0.022), (gr - 0.018, ht)]
        build_revolved(f"{name}_RXGasket", gprof, 32, mat_gasket, parent=root)

    bolt_r = bore_r + (outer_r - bore_r) * 0.74
    stud_rad = max(0.017, min(0.032, (outer_r - bore_r) * 0.13))
    bm_bolts = bmesh.new()
    for i in range(bolt_count):
        ang = 2 * math.pi * i / bolt_count
        bx, by = math.cos(ang) * bolt_r, math.sin(ang) * bolt_r
        bmesh.ops.create_cone(bm_bolts, cap_ends=True, segments=8, radius1=stud_rad, radius2=stud_rad, depth=thick + 0.12, matrix=Matrix.Translation((bx, by, 0)))
        for z_nut in (ht + 0.03, -ht - 0.03):
            bmesh.ops.create_cone(bm_bolts, cap_ends=True, segments=6, radius1=stud_rad * 1.62, radius2=stud_rad * 1.62, depth=0.052, matrix=Matrix.Translation((bx, by, z_nut)))
    link_obj(f"{name}_StudBolts", finalize_bm(f"{name}_StudBolts", bm_bolts), mat_bolt, parent=root)
    return root


def build_handwheel(name, wheel_r, mat_wheel, mat_stem, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    root = make_empty(name, location, rotation, parent)
    build_cylinder(f"{name}_Stem", wheel_r * 0.15, wheel_r * 0.15, wheel_r * 0.72, 12, mat_stem, (0, 0, -wheel_r * 0.36), parent=root, bevel_w=0.004)
    rim_pts = [(wheel_r * math.cos(2 * math.pi * i / 22), wheel_r * math.sin(2 * math.pi * i / 22), 0.0) for i in range(23)]
    build_tube(f"{name}_Rim", rim_pts, wheel_r * 0.11, mat_wheel, segs=8, parent=root)
    build_cylinder(f"{name}_Hub", wheel_r * 0.24, wheel_r * 0.22, wheel_r * 0.22, 14, mat_stem, parent=root, bevel_w=0.006)
    for i in range(4):
        build_cylinder(f"{name}_Spoke_{i}", wheel_r * 0.06, wheel_r * 0.06, wheel_r * 1.88, 8, mat_wheel, rotation=(0, math.pi * 0.5, i * math.pi * 0.5), parent=root, bevel_w=0.0)
    return root


def setup_studio_render_and_export(scene, glb_name, preview_name, cam_pos, cam_target, hide_preview_names=()):
    bpy.ops.object.select_all(action="SELECT")
    glb_path = os.path.join(MODELS_DIR, glb_name)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    print(f"EXPORTED {glb_path} ({os.path.getsize(glb_path) // 1024} KB)")

    light_col = bpy.data.collections.new("Lighting")
    scene.collection.children.link(light_col)

    def add_light(ltype, name, pos, target, energy, color=(1, 1, 1), size=6.0):
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == "AREA":
            ldata.size = size
        lobj = bpy.data.objects.new(name, ldata)
        light_col.objects.link(lobj)
        lobj.location = pos
        lobj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        return lobj

    add_light("AREA", "KeySoftbox", (cam_pos[0] + 5, cam_pos[1] - 4, cam_pos[2] + 6), cam_target, 900, (1.0, 0.98, 0.94), 9.0)
    add_light("AREA", "RimSky", (-cam_pos[0] - 4, -cam_pos[1] + 6, cam_pos[2] + 3), cam_target, 520, (0.72, 0.86, 1.0), 7.0)
    add_light("AREA", "FillWarm", (0, cam_pos[1] - 7, 2.5), cam_target, 320, (1.0, 0.92, 0.80), 8.0)

    for obj in scene.objects:
        if obj.name in hide_preview_names:
            obj.hide_render = True

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 38
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = cam_pos
    cam_obj.rotation_euler = (Vector(cam_target) - Vector(cam_pos)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    preview_path = os.path.join(PREVIEW_DIR, preview_name)
    scene.render.filepath = preview_path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED {preview_path}")


# ============================================================================
# Model 1: Grounded Wellhead, API 6B Flanges, Cutaway BOP, Handrails & Koomey
# ============================================================================
def build_wellhead_bop():
    scene = reset_scene()
    mat_red = make_mat("BOP_SafetyRed", (0.72, 0.12, 0.10), metallic=0.35, roughness=0.32, coat=0.35)
    mat_yellow = make_mat("BOP_AmberYellow", (0.86, 0.56, 0.08), metallic=0.30, roughness=0.34, coat=0.25)
    mat_rail = make_mat("SafetyHandrailYellow", (0.94, 0.72, 0.09), metallic=0.28, roughness=0.38)
    mat_steel = make_mat("MachinedSteel", (0.64, 0.67, 0.72), metallic=0.92, roughness=0.22)
    mat_dark_steel = make_mat("DarkForgedSteel", (0.20, 0.23, 0.27), metallic=0.84, roughness=0.36)
    mat_brass = make_mat("RX_BrassGasket", (0.86, 0.66, 0.22), metallic=0.94, roughness=0.22)
    mat_rubber = make_mat("ElastomerPacker", (0.06, 0.065, 0.075), metallic=0.05, roughness=0.72)
    mat_chrome = make_mat("ChromeRod", (0.90, 0.92, 0.96), metallic=0.98, roughness=0.09)
    mat_navy = make_mat("KoomeyNavy", (0.06, 0.15, 0.25), metallic=0.45, roughness=0.36)
    mat_face = make_mat("KoomeyFaceMat", (0.95, 0.95, 0.93), metallic=0.08, roughness=0.38)
    mat_green_led = make_mat("LedGreen", (0.10, 0.85, 0.42), metallic=0.1, roughness=0.2, emission=(0.1, 0.9, 0.4, 3.0))
    mat_red_led = make_mat("LedRed", (0.92, 0.18, 0.15), metallic=0.1, roughness=0.2, emission=(0.92, 0.18, 0.15, 3.0))
    mat_pipe_teal = make_mat("ManifoldCobalt", (0.09, 0.36, 0.58), metallic=0.58, roughness=0.32)
    mat_wheel_orange = make_mat("ValveVermilion", (0.86, 0.26, 0.10), metallic=0.30, roughness=0.36)

    root = make_empty("WellheadBOPAssembly")

    # Steel substructure collar & rotary frame grounding the BOP cleanly
    build_box("WellheadBaseSkid", 2.6, 2.2, 0.14, mat_dark_steel, (0, 0, 0.07), parent=root, bevel_w=0.02)
    for sx in (-1.15, 1.15):
        for sy in (-0.95, 0.95):
            build_box(f"SubstructCol_{sx}_{sy}", 0.16, 0.16, 1.55, mat_dark_steel, (sx, sy, -0.78), parent=root, bevel_w=0.015)

    # Perimeter yellow safety handrails around back & sides (open front for clear viewer camera)
    for rail_z in (0.55, 1.05):
        build_tube(f"HandrailBack_{rail_z}", [(-3.2, 2.35, rail_z), (3.2, 2.35, rail_z)], 0.028, mat_rail, 10, parent=root)
        build_tube(f"HandrailRight_{rail_z}", [(3.2, 2.35, rail_z), (3.2, -1.65, rail_z)], 0.028, mat_rail, 10, parent=root)
    for px in (-3.2, -1.6, 0.0, 1.6, 3.2):
        build_cylinder(f"RailPostB_{px}", 0.032, 0.032, 1.08, 10, mat_rail, (px, 2.35, 0.54), parent=root, bevel_w=0.0)
    for py in (1.2, 0.0, -1.65):
        build_cylinder(f"RailPostR_{py}", 0.032, 0.032, 1.08, 10, mat_rail, (3.2, py, 0.54), parent=root, bevel_w=0.0)

    # Casing head spool & 16-bolt API 6B flanges
    build_api_flange("Flange_CasingHeadBot", 0.74, 0.26, 0.16, 16, mat_dark_steel, mat_steel, mat_brass, (0, 0, 0.22), parent=root)
    build_cylinder("CasingHeadSpool", 0.43, 0.43, 0.52, 32, mat_dark_steel, (0, 0, 0.54), parent=root)
    build_api_flange("Flange_CasingHeadTop", 0.74, 0.26, 0.16, 16, mat_dark_steel, mat_steel, mat_brass, (0, 0, 0.88), parent=root)

    # Double Pipe Ram BOP with side cylinders & locking handwheels
    build_box("RamBodyBack", 1.42, 0.78, 1.24, mat_red, (0, 0.18, 1.58), parent=root, bevel_w=0.04)
    build_box("RamFrontCutaway", 1.36, 0.38, 1.16, mat_red, (0, -0.36, 1.58), parent=root, bevel_w=0.03)
    for side in (-1, 1):
        build_cylinder(f"RamBonnet_{side}", 0.29, 0.26, 0.58, 22, mat_dark_steel, (side * 0.96, 0.06, 1.58), (0, math.pi * 0.5, 0), parent=root)
        build_cylinder(f"RamLockShaft_{side}", 0.065, 0.065, 0.48, 14, mat_chrome, (side * 1.34, 0.06, 1.58), (0, math.pi * 0.5, 0), parent=root)
        build_api_flange(f"Flange_RamBonnet_{side}", 0.35, 0.12, 0.09, 10, mat_dark_steel, mat_steel, None, (side * 0.70, 0.06, 1.58), (0, math.pi * 0.5, 0), parent=root)
        build_handwheel(f"RamLockWheel_{side}", 0.19, mat_rail, mat_chrome, (side * 1.56, 0.06, 1.58), (0, math.pi * 0.5, 0), parent=root)

    for name, sx in (("UpperRamLeft", -0.30), ("UpperRamRight", 0.30)):
        rgrp = make_empty(name, (sx, 0.0, 1.58), parent=root)
        build_box(f"{name}_Steel", 0.34, 0.42, 0.32, mat_steel, parent=rgrp, bevel_w=0.015)
        build_box(f"{name}_Rubber", 0.08, 0.38, 0.28, mat_rubber, (-0.17 if sx > 0 else 0.17, 0, 0), parent=rgrp, bevel_w=0.008)

    # Intermediate Flange
    build_api_flange("Flange_RamToAnnular", 0.76, 0.26, 0.17, 16, mat_steel, mat_chrome, mat_brass, (0, 0, 2.28), parent=root)

    # Annular BOP (Hydril Spherical Dome) + internal elastomer packer
    ann_profile = [
        (0.30, 0.0), (0.66, 0.0), (0.78, 0.24), (0.78, 0.58),
        (0.64, 0.86), (0.43, 1.00), (0.30, 1.00), (0.30, 0.82),
        (0.50, 0.72), (0.59, 0.50), (0.59, 0.24), (0.30, 0.14), (0.30, 0.0),
    ]
    build_revolved("AnnularDomeMain", ann_profile, 36, mat_yellow, start_deg=-30, sweep_deg=240, location=(0, 0, 2.37), parent=root, cap_ends=True)
    build_revolved("BOPFrontCutaway", ann_profile, 20, mat_yellow, start_deg=210, sweep_deg=120, location=(0, 0, 2.37), parent=root, cap_ends=True)

    packer_prof = [(0.24, 0.0), (0.47, 0.0), (0.53, 0.14), (0.46, 0.34), (0.25, 0.30), (0.24, 0.0)]
    build_revolved("AnnularPacker", packer_prof, 32, mat_rubber, location=(0, 0, 2.72), parent=root)

    build_api_flange("Flange_AnnularTop", 0.65, 0.25, 0.14, 12, mat_dark_steel, mat_steel, mat_brass, (0, 0, 3.44), parent=root)
    build_cylinder("BellNipple", 0.33, 0.40, 0.54, 28, mat_dark_steel, (0, 0, 3.76), parent=root)
    # Rotary table housing collar above bell nipple
    build_cylinder("RotaryTableCollar", 0.72, 0.72, 0.16, 28, mat_dark_steel, (0, 0, 4.10), parent=root)

    # Lower Steel Derrick Mast Section (4 angled corner legs + horizontal girts + X-bracing)
    mast_h = 6.9
    mast_bot = 2.05
    mast_top = 1.18
    corners_b = [(-mast_bot, -mast_bot), (mast_bot, -mast_bot), (mast_bot, mast_bot), (-mast_bot, mast_bot)]
    corners_t = [(-mast_top, -mast_top), (mast_top, -mast_top), (mast_top, mast_top), (-mast_top, mast_top)]
    for i in range(4):
        bx, by = corners_b[i]
        tx, ty = corners_t[i]
        # Skip front-left leg visual thickness slightly? Keep all 4 slender realistic H-girders
        build_tube(f"DerrickLeg_{i}", [(bx, by, 0.08), (tx, ty, mast_h)], 0.075, mat_dark_steel, 8, parent=root)
        nx_b, ny_b = corners_b[(i + 1) % 4]
        nx_t, ny_t = corners_t[(i + 1) % 4]
        # Horizontal girts & cross-braces on back and sides (leave front bay open for clean camera sightlines)
        if i != 0:
            for frac in (0.36, 0.68, 0.96):
                p0 = (bx + (tx - bx) * frac, by + (ty - by) * frac, 0.08 + (mast_h - 0.08) * frac)
                p1 = (nx_b + (nx_t - nx_b) * frac, ny_b + (ny_t - ny_b) * frac, 0.08 + (mast_h - 0.08) * frac)
                build_tube(f"DerrickGirt_{i}_{frac}", [p0, p1], 0.042, mat_dark_steel, 6, parent=root)
            f0, f1 = 0.36, 0.68
            q0 = (bx + (tx - bx) * f0, by + (ty - by) * f0, 0.08 + (mast_h - 0.08) * f0)
            q1 = (nx_b + (nx_t - nx_b) * f1, ny_b + (ny_t - ny_b) * f1, 0.08 + (mast_h - 0.08) * f1)
            q2 = (nx_b + (nx_t - nx_b) * f0, ny_b + (ny_t - ny_b) * f0, 0.08 + (mast_h - 0.08) * f0)
            q3 = (bx + (tx - bx) * f1, by + (ty - by) * f1, 0.08 + (mast_h - 0.08) * f1)
            build_tube(f"DerrickX1_{i}", [q0, q1], 0.030, mat_dark_steel, 6, parent=root)
            build_tube(f"DerrickX2_{i}", [q2, q3], 0.030, mat_dark_steel, 6, parent=root)

    # Top Drive & Traveling Block hanging on drillstring
    td_grp = make_empty("TopDriveAssembly", (0, 0, 5.25), parent=root)
    build_box("TopDriveBody", 0.72, 0.56, 0.88, mat_yellow, (0, 0, 0.25), parent=td_grp, bevel_w=0.04)
    build_box("TravelingBlock", 0.54, 0.42, 0.74, mat_red, (0, 0, 1.05), parent=td_grp, bevel_w=0.03)
    build_cylinder("TopDriveQuill", 0.16, 0.16, 0.56, 20, mat_chrome, (0, 0, -0.35), parent=td_grp)
    for side in (-0.34, 0.34):
        build_cylinder(f"TopDriveBail_{side}", 0.038, 0.038, 0.72, 10, mat_steel, (side, 0, -0.36), parent=td_grp)

    # Drillpipe passing vertically through BOP up into Top Drive
    build_cylinder("DrillpipeThroughBOP", 0.115, 0.115, 5.55, 22, mat_steel, (0, 0, 2.50), parent=root, bevel_w=0.0)
    build_cylinder("DrillpipeToolJoint", 0.15, 0.15, 0.36, 22, mat_dark_steel, (0, 0, 4.48), parent=root, bevel_w=0.01)

    # Left Choke & Kill Bleed Manifold
    build_tube("ChokeLinePipe", [(-0.42, 0.0, 0.54), (-1.15, 0.0, 0.54), (-1.15, -0.55, 0.54), (-1.85, -0.55, 0.54), (-1.85, -0.55, 1.05)], 0.075, mat_pipe_teal, 14, parent=root)
    build_box("ChokeValveBody", 0.30, 0.30, 0.34, mat_dark_steel, (-1.45, -0.55, 0.54), parent=root, bevel_w=0.02)
    build_handwheel("ValveWheel_ChokeBleed", 0.22, mat_wheel_orange, mat_chrome, (-1.45, -0.55, 0.90), parent=root)

    # Right Cement Inlet Manifold + Standpipe Isolation Valve
    build_tube("CementInletPipe", [(0.42, 0.0, 0.54), (1.35, 0.0, 0.54), (1.35, -0.55, 0.54), (2.05, -0.55, 0.54)], 0.075, mat_pipe_teal, 14, parent=root)
    build_box("CementValveBody", 0.30, 0.30, 0.34, mat_dark_steel, (1.58, -0.55, 0.54), parent=root, bevel_w=0.02)
    build_handwheel("ValveWheel_CementLine", 0.22, mat_wheel_orange, mat_chrome, (1.58, -0.55, 0.90), parent=root)
    build_tube("StandpipeRigLine", [(1.12, -0.55, 0.54), (1.12, -0.55, 1.55)], 0.07, mat_dark_steel, 12, parent=root)
    build_handwheel("ValveWheel_Standpipe", 0.20, mat_red, mat_chrome, (1.12, -0.82, 1.15), (math.pi * 0.5, 0, 0), parent=root)

    # Koomey Accumulator Unit & Control Panel with labeled faceplate quad
    koomey = make_empty("KoomeyControlPanel", (2.20, -1.60, 0.0), (0, 0, math.radians(-22)), parent=root)
    build_box("KoomeyPedestal", 0.78, 0.44, 1.08, mat_dark_steel, (0, 0, 0.54), parent=koomey, bevel_w=0.02)
    build_box("KoomeyCabinet", 0.98, 0.52, 0.76, mat_navy, (0, 0, 1.40), parent=koomey, bevel_w=0.025)
    build_uv_quad("KoomeyFaceplate", 0.86, 0.62, mat_face, (0, -0.264, 1.40), parent=koomey)
    build_sphere("KoomeyLed_Open", 0.044, 14, mat_green_led, (-0.22, -0.275, 1.58), parent=koomey)
    build_sphere("KoomeyLed_Closed", 0.044, 14, mat_red_led, (0.22, -0.275, 1.58), parent=koomey)
    lever_piv = make_empty("KoomeyLever_Annular", (-0.18, -0.28, 1.32), parent=koomey)
    build_cylinder("KoomeyLeverShaft", 0.018, 0.018, 0.28, 12, mat_chrome, (0, -0.06, 0.12), (math.radians(-30), 0, 0), parent=lever_piv, bevel_w=0.0)
    build_sphere("KoomeyLeverKnob", 0.044, 14, mat_yellow, (0, -0.14, 0.24), parent=lever_piv)

    # 4 Nitrogen Accumulator Bottles
    for i in range(4):
        bx = -0.34 + i * 0.226
        build_cylinder(f"KoomeyBottle_{i}", 0.095, 0.095, 1.28, 16, mat_red, (bx, 0.36, 0.72), parent=koomey)
        build_sphere(f"KoomeyBottleCap_{i}", 0.095, 14, mat_red, (bx, 0.36, 1.36), parent=koomey)

    setup_studio_render_and_export(
        scene,
        "lot_wellhead_bop.glb",
        "preview_wellhead_bop.png",
        (6.8, -9.8, 4.4),
        (0.2, -0.2, 2.85),
        hide_preview_names={"BOPFrontCutaway", "RamFrontCutaway"},
    )


# ============================================================================
# Model 2: Triplex Cementing Skid + Diesel Engine + Calibrated Tanks + Gauge
# ============================================================================
def build_cement_unit():
    scene = reset_scene()
    mat_skid = make_mat("CementSkid", (0.14, 0.17, 0.21), metallic=0.80, roughness=0.40)
    mat_body = make_mat("CementCobalt", (0.07, 0.32, 0.56), metallic=0.42, roughness=0.32, coat=0.35)
    mat_steel = make_mat("ForgedSteel", (0.65, 0.69, 0.74), metallic=0.92, roughness=0.20)
    mat_chrome = make_mat("PlungerChrome", (0.92, 0.94, 0.97), metallic=0.98, roughness=0.08)
    mat_iron = make_mat("TreatingIronRed", (0.76, 0.18, 0.10), metallic=0.52, roughness=0.30)
    mat_glass = make_mat("TankSightGlass", (0.72, 0.90, 0.96), metallic=0.04, roughness=0.07, alpha=0.32)
    mat_mud = make_mat("DrillingMudCobalt", (0.10, 0.44, 0.68), metallic=0.08, roughness=0.28)
    mat_amber = make_mat("HammerUnionAmber", (0.90, 0.60, 0.10), metallic=0.55, roughness=0.26)
    mat_face = make_mat("GaugeDialMat", (0.96, 0.96, 0.95), metallic=0.02, roughness=0.35)

    root = make_empty("CementUnitAssembly")
    build_box("CementSkidBase", 3.1, 1.95, 0.18, mat_skid, (0, 0, 0.09), parent=root, bevel_w=0.02)

    # Diesel powerpack housing with vertical exhaust stack & radiator louver slats
    build_box("PumpPowerEnd", 1.38, 1.24, 0.94, mat_body, (0.58, 0.12, 0.65), parent=root, bevel_w=0.04)
    build_cylinder("DieselExhaustStack", 0.055, 0.055, 1.25, 14, mat_skid, (1.12, 0.48, 1.48), parent=root)
    build_cylinder("DieselMuffler", 0.10, 0.10, 0.46, 16, mat_steel, (1.12, 0.48, 1.52), parent=root)
    for rz in (0.45, 0.62, 0.79, 0.96):
        build_box(f"Louver_{rz}", 0.04, 0.86, 0.055, mat_skid, (1.28, 0.12, rz), parent=root, bevel_w=0.005)

    # Forged steel fluid end with 6 hex valve cover caps
    build_box("PumpFluidEnd", 1.18, 0.46, 0.56, mat_steel, (-0.52, 0.12, 0.56), parent=root, bevel_w=0.03)
    for i in range(3):
        py = -0.22 + i * 0.34
        build_cylinder(f"SuctionCap_{i}", 0.09, 0.09, 0.10, 6, mat_amber, (-0.82, py, 0.56), (0, math.pi * 0.5, 0), parent=root)
        build_cylinder(f"DischargeCap_{i}", 0.085, 0.085, 0.10, 6, mat_dark_steel_ref := mat_skid, (-0.52, py, 0.88), parent=root)
        build_cylinder(f"PumpCylinderCollar_{i}", 0.11, 0.11, 0.16, 16, mat_dark_steel_ref, (-0.28, py, 0.56), (0, math.pi * 0.5, 0), parent=root)
        build_cylinder(f"PumpPlunger_{i}", 0.068, 0.068, 0.52, 18, mat_chrome, (-0.02, py, 0.56), (0, math.pi * 0.5, 0), parent=root)

    # Bolted pulsation dampener
    build_sphere("PulsationDampener", 0.25, 24, mat_body, (-0.52, 0.12, 1.28), scale=(1.0, 1.0, 1.2), parent=root)
    build_api_flange("Flange_PumpDischarge", 0.28, 0.08, 0.08, 8, mat_steel, mat_chrome, None, (-0.52, 0.12, 0.94), parent=root)

    # Calibrated Displacement Tank with graduated sight glass & animated fluid level
    tank_grp = make_empty("DisplacementTank", (-1.02, -0.60, 0.18), parent=root)
    build_cylinder("TankBaseRim", 0.37, 0.37, 0.10, 28, mat_skid, (0, 0, 0.05), parent=tank_grp)
    build_cylinder("TankGlassBody", 0.33, 0.33, 1.56, 28, mat_glass, (0, 0, 0.88), parent=tank_grp, bevel_w=0.0)
    build_cylinder("TankTopRim", 0.37, 0.37, 0.09, 28, mat_skid, (0, 0, 1.68), parent=tank_grp)
    for k in range(5):
        build_revolved(f"TankGradRing_{k}", [(0.332, 0), (0.348, 0), (0.348, 0.022), (0.332, 0.022), (0.332, 0)], 28, mat_amber, location=(0, 0, 0.35 + k * 0.28), parent=tank_grp)
    build_cylinder("TankFluidLevel", 0.295, 0.295, 1.38, 24, mat_mud, (0, 0, 0.78), parent=tank_grp, bevel_w=0.0)

    # Treating Iron Gooseneck + Hammer Unions
    build_tube("TreatingIronLine", [(-0.74, 0.12, 0.56), (-1.45, 0.12, 0.56), (-1.45, 0.12, 1.25), (-1.95, 0.12, 1.25), (-2.25, 0.12, 0.65)], 0.068, mat_iron, 14, parent=root)
    for ux, uy, uz in ((-1.10, 0.12, 0.56), (-1.45, 0.12, 0.90), (-1.85, 0.12, 1.25)):
        build_cylinder("HammerUnion", 0.12, 0.12, 0.12, 6, mat_amber, (ux, uy, uz), (0, math.pi * 0.5, 0), parent=root)

    # Analog Pressure Gauge Stand with crisp UV dial face
    gstand = make_empty("PumpPressureGauge", (-0.42, -0.62, 1.08), parent=root)
    build_cylinder("GaugeStem", 0.028, 0.028, 0.38, 12, mat_steel, (0, 0, -0.19), parent=gstand)
    build_cylinder("GaugeBezel", 0.24, 0.24, 0.09, 28, mat_skid, (0, 0, 0.05), (math.pi * 0.5, 0, 0), parent=gstand)
    # Circular UV disk sitting flush inside the cylindrical gauge bezel
    bm_d = bmesh.new()
    uv_l = bm_d.loops.layers.uv.new("UVMap")
    ring_v = []
    segs_d = 28
    r_d = 0.205
    for s in range(segs_d):
        a = 2 * math.pi * s / segs_d
        ring_v.append(bm_d.verts.new((math.cos(a) * r_d, 0, math.sin(a) * r_d)))
    fd = bm_d.faces.new(ring_v)
    for lp in fd.loops:
        vx, vz = lp.vert.co.x, lp.vert.co.z
        lp[uv_l].uv = (0.5 + vx / (2 * r_d), 0.5 + vz / (2 * r_d))
    link_obj("GaugeDialFace", finalize_bm("GaugeDialFace", bm_d), mat_face, (0, -0.050, 0.05), parent=gstand)
    needle_piv = make_empty("GaugeNeedle_Pump", (0, -0.068, 0.05), parent=gstand)
    build_box("GaugeNeedleBar", 0.016, 0.008, 0.145, mat_iron, (0, 0, 0.055), parent=needle_piv, bevel_w=0.002)

    setup_studio_render_and_export(scene, "lot_cement_unit.glb", "preview_cement_unit.png", (-2.6, -5.2, 2.5), (-0.2, 0.0, 0.85))


# ============================================================================
# Model 3: Organic Rock-Relief Subsurface Cutaway, PDC Bit & Fracture Wings
# ============================================================================
def build_subsurface_shoe():
    scene = reset_scene()
    mat_shale = make_mat("StrataShale", (0.28, 0.27, 0.25), metallic=0.03, roughness=0.90)
    mat_sand = make_mat("StrataSandstone", (0.66, 0.50, 0.31), metallic=0.03, roughness=0.88)
    mat_lime = make_mat("StrataLimestone", (0.54, 0.57, 0.56), metallic=0.04, roughness=0.84)
    mat_cement = make_mat("CementSheath", (0.68, 0.69, 0.67), metallic=0.06, roughness=0.78)
    mat_casing = make_mat("CasingSteel", (0.50, 0.54, 0.60), metallic=0.92, roughness=0.26)
    mat_shoe = make_mat("GuideShoeGold", (0.86, 0.64, 0.16), metallic=0.80, roughness=0.24)
    mat_bit = make_mat("DrillBitSteel", (0.24, 0.26, 0.30), metallic=0.92, roughness=0.22)
    mat_cutter = make_mat("PDCCutter", (0.88, 0.28, 0.10), metallic=0.72, roughness=0.24)
    mat_rathole = make_mat("RatHoleGlowZone", (0.10, 0.44, 0.68), metallic=0.1, roughness=0.35, emission=(0.12, 0.56, 0.82, 0.55))
    mat_frac = make_mat("FractureWingGlow", (0.88, 0.26, 0.08), metallic=0.06, roughness=0.30, emission=(0.95, 0.32, 0.08, 2.2))

    root = make_empty("SubsurfaceShoeAssembly")

    def strata_ring(name, r_in, r_out, z0, z1, mat, start=-30, sweep=240, relief=0.045, seed=1.0):
        prof = [(r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1), (r_in, z0)]
        return build_revolved(name, prof, 36, mat, start_deg=start, sweep_deg=sweep, parent=root, cap_ends=True, rock_relief=relief, rock_seed=seed)

    strata_ring("Strata_TestFormationMain", 0.42, 2.08, -1.65, 0.05, mat_lime, relief=0.05, seed=1.2)
    strata_ring("Strata_SandstoneMid", 0.60, 2.08, 0.05, 1.35, mat_sand, relief=0.06, seed=3.7)
    strata_ring("Strata_ShaleUpper", 0.60, 2.08, 1.35, 2.65, mat_shale, relief=0.045, seed=7.1)

    cover = make_empty("ShoeCutawayCover", parent=root)
    strata_ring("Cover_Lime", 0.42, 2.08, -1.65, 0.05, mat_lime, start=210, sweep=120, relief=0.05, seed=1.2).parent = cover
    strata_ring("Cover_Sand", 0.60, 2.08, 0.05, 1.35, mat_sand, start=210, sweep=120, relief=0.06, seed=3.7).parent = cover
    strata_ring("Cover_Shale", 0.60, 2.08, 1.35, 2.65, mat_shale, start=210, sweep=120, relief=0.045, seed=7.1).parent = cover

    strata_ring("CementSheath", 0.45, 0.60, 0.05, 2.65, mat_cement, start=-30, sweep=240, relief=0.0)
    build_revolved("CasingString", [(0.36, 0.25), (0.445, 0.25), (0.445, 2.65), (0.36, 2.65), (0.36, 0.25)], 32, mat_casing, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("CasingBTCCoupling", [(0.445, 1.45), (0.485, 1.45), (0.485, 1.72), (0.445, 1.72), (0.445, 1.45)], 32, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("FloatCollar", [(0.26, 0.92), (0.36, 0.92), (0.36, 1.12), (0.26, 1.12), (0.26, 0.92)], 28, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("CasingShoe", [(0.32, 0.0), (0.47, 0.06), (0.46, 0.28), (0.36, 0.28), (0.32, 0.0)], 32, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("OpenHoleRatHoleWall", [(0.38, -0.95), (0.415, -0.95), (0.415, 0.0), (0.38, 0.0), (0.38, -0.95)], 32, mat_rathole, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)

    # 5-blade PDC Drill Bit with tungsten cutter studs parked inside shoe
    bit_grp = make_empty("DrillBitAssembly", (0, 0, 0.58), parent=root)
    build_cylinder("DrillpipeLower", 0.11, 0.11, 2.35, 20, mat_casing, (0, 0, 1.25), parent=bit_grp, bevel_w=0.0)
    build_cylinder("BitShank", 0.14, 0.24, 0.22, 18, mat_bit, (0, 0, 0.08), parent=bit_grp)
    for b in range(5):
        ang = 2 * math.pi * b / 5
        build_box(f"BitBlade_{b}", 0.19, 0.055, 0.22, mat_shoe, (math.cos(ang) * 0.14, math.sin(ang) * 0.14, -0.05), (0, 0, ang), parent=bit_grp, bevel_w=0.008)
        for cz in (-0.11, -0.04, 0.03):
            build_cylinder(f"PDCCutter_{b}_{cz}", 0.022, 0.022, 0.04, 10, mat_cutter, (math.cos(ang) * 0.21, math.sin(ang) * 0.21, cz), (0, math.pi * 0.5, ang), parent=bit_grp, bevel_w=0.0)

    # 4 jagged branching 3D fracture wings
    for idx, deg in enumerate((25, 115, 205, 295)):
        fpiv = make_empty(f"FractureWing_{idx}", (0, 0, -0.46), (0, 0, math.radians(deg)), parent=root)
        bm = bmesh.new()
        v = [
            bm.verts.new((0.36, -0.032, -0.22)),
            bm.verts.new((0.36, 0.032, -0.22)),
            bm.verts.new((0.36, 0.032, 0.22)),
            bm.verts.new((0.36, -0.032, 0.22)),
            bm.verts.new((1.55, -0.01, -0.08)),
            bm.verts.new((1.55, 0.01, -0.08)),
            bm.verts.new((1.55, 0.01, 0.08)),
            bm.verts.new((1.55, -0.01, 0.08)),
        ]
        bm.faces.new((v[0], v[3], v[2], v[1]))
        bm.faces.new((v[4], v[5], v[6], v[7]))
        bm.faces.new((v[0], v[1], v[5], v[4]))
        bm.faces.new((v[2], v[3], v[7], v[6]))
        bm.faces.new((v[1], v[2], v[6], v[5]))
        bm.faces.new((v[3], v[0], v[4], v[7]))
        link_obj(f"FractureMesh_{idx}", finalize_bm(f"FractureMesh_{idx}", bm), mat_frac, parent=fpiv)

    setup_studio_render_and_export(
        scene,
        "lot_subsurface_shoe.glb",
        "preview_subsurface_shoe.png",
        (0.2, -6.2, 1.35),
        (0.0, 0.0, 0.25),
        hide_preview_names={"ShoeCutawayCover", "Cover_Lime", "Cover_Sand", "Cover_Shale"},
    )


# ============================================================================
# Model 4: Anatomically Contoured Realistic Oilfield Crew Engineers
# ============================================================================
def build_realistic_engineer(root, name, offset_x, suit_rgba, helmet_rgba, mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair, add_clipboard=False):
    mat_suit = make_mat(f"Suit_{name}", suit_rgba, metallic=0.04, roughness=0.78)
    mat_hat = make_mat(f"Helmet_{name}", helmet_rgba, metallic=0.14, roughness=0.22, coat=0.55)
    mat_glove = make_mat(f"Glove_{name}", (0.36, 0.24, 0.14), metallic=0.05, roughness=0.72)

    char = make_empty(name, (offset_x, 0, 0), parent=root)

    # Contoured legs (thigh -> knee -> calf -> rugged lace-up boot with lug sole)
    for side, sx in (("L", -0.105), ("R", 0.105)):
        leg_slices = [
            (0.10, 0.058, 0.062, sx, 0.0),
            (0.26, 0.068, 0.072, sx, -0.004),
            (0.44, 0.074, 0.074, sx, 0.004),
            (0.64, 0.092, 0.095, sx, 0.0),
            (0.84, 0.105, 0.106, sx * 0.90, 0.0),
        ]
        build_lofted_ellipse(f"{name}_Leg_{side}", leg_slices, mat_suit, segs=16, parent=char, subsurf_lvl=1)
        # Reflective knee safety stripe
        build_cylinder(f"{name}_LegStripe_{side}", 0.078, 0.078, 0.045, 16, mat_vest, (sx, 0, 0.30), parent=char, bevel_w=0.0)
        # Sculpted steel-toe boot
        boot_slices = [
            (0.015, 0.064, 0.125, sx, -0.042),
            (0.065, 0.066, 0.128, sx, -0.038),
            (0.145, 0.062, 0.074, sx, 0.0),
        ]
        build_lofted_ellipse(f"{name}_Boot_{side}", boot_slices, mat_boot, segs=14, parent=char, subsurf_lvl=1)

    # Solid pelvis bridge so hips & legs connect seamlessly with zero gap
    build_lofted_ellipse(
        f"{name}_Pelvis",
        [(0.66, 0.155, 0.096, 0, 0), (0.76, 0.184, 0.118, 0, 0), (0.88, 0.182, 0.116, 0, 0)],
        mat_suit,
        segs=18,
        parent=char,
        subsurf_lvl=1,
    )

    # Pelvis & contoured athletic FRC coverall torso
    torso = make_empty(f"{name}_Torso", (0, 0, 0.78), parent=char)
    torso_slices = [
        (0.00, 0.175, 0.112, 0, 0),
        (0.12, 0.168, 0.108, 0, 0),
        (0.26, 0.188, 0.122, 0, -0.006),
        (0.44, 0.222, 0.136, 0, -0.008),
        (0.55, 0.215, 0.118, 0, 0),
        (0.60, 0.115, 0.095, 0, 0),
    ]
    build_lofted_ellipse(f"{name}_Chest", torso_slices, mat_suit, segs=20, parent=torso, subsurf_lvl=1)
    # Waist belt + silver buckle + clipped radio
    build_lofted_ellipse(f"{name}_Belt", [(0.08, 0.176, 0.116, 0, 0), (0.13, 0.174, 0.114, 0, 0)], mat_belt, segs=20, parent=torso, subsurf_lvl=0)
    build_box(f"{name}_Buckle", 0.075, 0.025, 0.055, mat_visor, (0, -0.118, 0.105), parent=torso, bevel_w=0.008)
    build_box(f"{name}_RadioClip", 0.055, 0.038, 0.115, mat_boot, (0.185, -0.04, 0.145), parent=torso, bevel_w=0.008)
    # High-visibility double chest stripes + vertical shoulder stripes
    for sz in (0.28, 0.42):
        build_lofted_ellipse(f"{name}_Stripe_{sz}", [(sz, 0.224 if sz > 0.35 else 0.198, 0.141 if sz > 0.35 else 0.128, 0, -0.008), (sz + 0.046, 0.226 if sz > 0.35 else 0.204, 0.142 if sz > 0.35 else 0.131, 0, -0.008)], mat_vest, segs=20, parent=torso, subsurf_lvl=0)
    # Standing collar
    build_cylinder(f"{name}_Collar", 0.096, 0.088, 0.06, 16, mat_suit, (0, 0, 0.61), parent=torso, bevel_w=0.006)

    # Neck & Anatomically Sculpted Head
    head = make_empty(f"{name}_Head", (0, 0, 0.64), parent=torso)
    build_cylinder(f"{name}_Neck", 0.058, 0.054, 0.09, 14, mat_skin, (0, 0, 0.02), parent=head, bevel_w=0.0)
    head_slices = [
        (0.055, 0.064, 0.078, 0, -0.015),  # Chin/jaw taper
        (0.115, 0.095, 0.106, 0, -0.010),  # Cheeks
        (0.175, 0.105, 0.118, 0, -0.002),  # Forehead/brow
        (0.245, 0.096, 0.108, 0, 0.008),   # Cranium
        (0.282, 0.056, 0.064, 0, 0.010),   # Crown
    ]
    build_lofted_ellipse(f"{name}_Skull", head_slices, mat_skin, segs=18, parent=head, subsurf_lvl=1)
    # Subtle nose bridge & ears
    build_sphere(f"{name}_Nose", 0.022, 10, mat_skin, (0, -0.112, 0.140), scale=(0.75, 1.15, 1.25), parent=head)
    for esx in (-0.104, 0.104):
        build_sphere(f"{name}_Ear_{esx}", 0.024, 10, mat_skin, (esx, 0.008, 0.148), scale=(0.45, 0.8, 1.15), parent=head)
    # Hair back hairline
    build_sphere(f"{name}_HairBack", 0.098, 14, mat_hair, (0, 0.032, 0.168), scale=(1.0, 0.92, 0.82), parent=head)
    # Wrap-around ANSI safety glasses
    build_lofted_ellipse(f"{name}_Goggles", [(0.156, 0.108, 0.118, 0, -0.014), (0.194, 0.108, 0.118, 0, -0.014)], mat_visor, segs=18, parent=head, subsurf_lvl=0)
    # Ribbed MSA V-Gard Hard Hat (curved dome + center ridge + curved brim)
    hat_prof = [(0.128, 0.198), (0.132, 0.222), (0.124, 0.278), (0.092, 0.318), (0.042, 0.338), (0.0, 0.344)]
    build_revolved(f"{name}_HardHat", hat_prof, 24, mat_hat, parent=head)
    build_box(f"{name}_HatRidge", 0.032, 0.21, 0.026, mat_hat, (0, 0.0, 0.334), parent=head, bevel_w=0.008)
    build_box(f"{name}_HatBrim", 0.17, 0.12, 0.020, mat_hat, (0, -0.142, 0.205), (math.radians(8), 0, 0), parent=head, bevel_w=0.008)

    # Articulated Contoured Arms + Sculpted Gloved Hands (tight natural shoulder contour)
    for side, sx in (("LeftArm", -0.222), ("RightArm", 0.222)):
        arm = make_empty(f"{name}_{side}", (sx, 0, 0.50), parent=torso)
        build_sphere(f"{name}_{side}_Shoulder", 0.056, 14, mat_suit, (0, 0, -0.005), scale=(0.95, 0.92, 1.0), parent=arm)
        upper_slices = [(-0.27, 0.049, 0.051, 0, 0), (-0.14, 0.056, 0.058, 0, 0), (0.0, 0.062, 0.064, 0, 0)]
        build_lofted_ellipse(f"{name}_{side}_Upper", upper_slices, mat_suit, segs=14, parent=arm, subsurf_lvl=1)
        fore = make_empty(f"{name}_{side}Fore", (0, 0, -0.27), parent=arm)
        build_sphere(f"{name}_{side}_Elbow", 0.048, 12, mat_suit, (0, 0, 0), parent=fore)
        lower_slices = [(-0.26, 0.039, 0.041, 0, 0), (-0.12, 0.046, 0.048, 0, 0), (0.0, 0.049, 0.051, 0, 0)]
        build_lofted_ellipse(f"{name}_{side}_Lower", lower_slices, mat_suit, segs=14, parent=fore, subsurf_lvl=1)
        # Sculpted leather work glove palm + thumb
        build_sphere(f"{name}_{side}_Hand", 0.048, 12, mat_glove, (0, -0.008, -0.30), scale=(0.82, 0.65, 1.18), parent=fore)
        build_sphere(f"{name}_{side}_Thumb", 0.020, 8, mat_glove, (0.032 if sx < 0 else -0.032, -0.022, -0.285), scale=(0.75, 0.75, 1.4), parent=fore)

        if add_clipboard and side == "LeftArm":
            build_box(f"{name}_Clipboard", 0.22, 0.016, 0.29, mat_visor, (0.02, -0.10, -0.30), (math.radians(-68), 0, math.radians(10)), parent=fore, bevel_w=0.004)
            build_box(f"{name}_ClipSheet", 0.19, 0.010, 0.25, make_mat("PaperSheet", (0.96, 0.96, 0.93), 0.0, 0.9), (0.02, -0.108, -0.30), (math.radians(-68), 0, math.radians(10)), parent=fore, bevel_w=0.002)

    return char


def build_crew_characters():
    scene = reset_scene()
    mat_skin = make_mat("CrewSkin", (0.78, 0.58, 0.44), metallic=0.01, roughness=0.62)
    mat_boot = make_mat("CrewLeatherBoot", (0.14, 0.10, 0.08), metallic=0.10, roughness=0.66)
    mat_belt = make_mat("CrewBelt", (0.08, 0.08, 0.09), metallic=0.15, roughness=0.55)
    mat_hair = make_mat("CrewHair", (0.12, 0.09, 0.07), metallic=0.02, roughness=0.85)
    mat_vest = make_mat("ReflectiveStripe", (0.94, 0.96, 0.34), metallic=0.18, roughness=0.30, emission=(0.94, 0.96, 0.34, 0.25))
    mat_visor = make_mat("SafetyGlasses", (0.16, 0.26, 0.36), metallic=0.88, roughness=0.12)

    root = make_empty("CrewCollection")
    build_realistic_engineer(root, "Crew_Driller", -1.95, (0.10, 0.22, 0.42), (0.94, 0.62, 0.08), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair)
    build_realistic_engineer(root, "Crew_Roughneck", -0.65, (0.10, 0.38, 0.22), (0.10, 0.68, 0.32), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair)
    build_realistic_engineer(root, "Crew_Cementer", 0.65, (0.08, 0.32, 0.56), (0.14, 0.64, 0.92), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair)
    build_realistic_engineer(root, "Crew_CompanyMan", 1.95, (0.80, 0.26, 0.09), (0.96, 0.96, 0.97), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair, add_clipboard=True)

    setup_studio_render_and_export(scene, "lot_crew_characters.glb", "preview_crew_characters.png", (0.0, -5.0, 1.85), (0.0, 0.0, 0.95))


if __name__ == "__main__":
    build_wellhead_bop()
    build_cement_unit()
    build_subsurface_shoe()
    build_crew_characters()
    print("ALL 4 REALISTIC LOT 3D MODELS EXPORTED AND RENDERED.")
