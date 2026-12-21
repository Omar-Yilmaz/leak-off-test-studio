"""
High-Realism Parametric 3D CAD Asset Builder for Leak-Off Test Studio v4.0.
Builds 4 detailed industrial GLB assemblies into public/models/ and renders
4 EEVEE preview PNG stills for Stage B visual verification.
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
PREVIEW_DIR = os.path.join(REPO_ROOT, "assets", "cad_previews")

os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


# ============================================================================
# Core BMesh / Material / UV Utilities (Blender 5.x Principled BSDF v2 safe)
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

    scene.render.resolution_x = 1024
    scene.render.resolution_y = 768
    scene.render.image_settings.file_format = "PNG"
    if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    if world.node_tree:
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs["Color"].default_value = (0.76, 0.78, 0.80, 1.0)
            bg.inputs["Strength"].default_value = 0.95
    return scene


def set_bsdf(bsdf, name, value):
    for inp in bsdf.inputs:
        if inp.name == name:
            inp.default_value = value
            return True
    return False


def make_mat(name, rgba, metallic=0.0, roughness=0.45, coat=0.0, alpha=1.0, emission=None, sheen=0.0):
    """PBR material helper enforcing crisp metallic switch (0.0 dielectric / 1.0 metal)."""
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None and hasattr(mat, "use_nodes"):
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        set_bsdf(bsdf, "Base Color", (rgba[0], rgba[1], rgba[2], 1.0))
        set_bsdf(bsdf, "Metallic", 1.0 if metallic >= 0.55 else 0.0 if metallic <= 0.15 else metallic)
        set_bsdf(bsdf, "Roughness", roughness)
        if coat > 0:
            set_bsdf(bsdf, "Coat Weight", coat)
        if sheen > 0:
            set_bsdf(bsdf, "Sheen Weight", sheen)
        if alpha < 1.0:
            set_bsdf(bsdf, "Alpha", alpha)
        if emission:
            set_bsdf(bsdf, "Emission Color", (emission[0], emission[1], emission[2], 1.0))
            set_bsdf(bsdf, "Emission Strength", emission[3])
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


def smooth_and_bevel(obj, width=0.012, segments=2, bevel=True, subsurf_lvl=0, flat=False):
    for poly in obj.data.polygons:
        poly.use_smooth = not flat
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
    """Creates a quad facing -Y with standard upright UVs (0,0 bottom-left, 1,1 top-right)."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    hw, hh = width * 0.5, height * 0.5
    v0 = bm.verts.new((-hw, 0, -hh))
    v1 = bm.verts.new((hw, 0, -hh))
    v2 = bm.verts.new((hw, 0, hh))
    v3 = bm.verts.new((-hw, 0, hh))
    f = bm.faces.new((v0, v1, v2, v3))
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv
    mesh = finalize_bm(name, bm)
    return link_obj(name, mesh, mat, location, rotation, parent)


def build_box(name, sx, sy, sz, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel_w=0.012, flat=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, width=bevel_w, segments=2, bevel=bevel_w > 0, flat=flat)
    return obj


def build_cylinder(name, r_bot, r_top, height, segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, bevel_w=0.008, flat=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=height)
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, width=bevel_w, segments=2, bevel=bevel_w > 0, flat=flat)
    return obj


def build_sphere(name, radius, segs, mat, location=(0, 0, 0), scale=(1, 1, 1), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=radius)
    if scale != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, (0, 0, 0), parent)
    smooth_and_bevel(obj, width=0.0, bevel=False)
    return obj


def build_lofted_ellipse(name, slices, mat, segs=18, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, subsurf_lvl=1, cap=True):
    bm = bmesh.new()
    rings = []
    for z, rx, ry, cx, cy in slices:
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new((cx + math.cos(a) * rx, cy + math.sin(a) * ry, z)))
        rings.append(ring)
    for r_i in range(len(rings) - 1):
        a_r, b_r = rings[r_i], rings[r_i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((a_r[s], a_r[sn], b_r[sn], b_r[s]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, width=0.0, bevel=False, subsurf_lvl=subsurf_lvl)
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
    flat=False,
):
    bm = bmesh.new()
    full_circle = abs(sweep_deg - 360.0) < 0.01
    steps = segments if full_circle else segments + 1
    a0 = math.radians(start_deg)
    da = math.radians(sweep_deg) / segments

    rings = []
    for i in range(steps):
        ang = a0 + da * i
        ca, sa = math.cos(ang), math.sin(ang)
        ring = []
        for p_idx, (r, z) in enumerate(profile_rz):
            rr = r
            if rock_relief > 0.0 and r > 0.7:
                n = (
                    0.50 * math.sin(ang * 5.0 + z * 3.1 + rock_seed)
                    + 0.30 * math.sin(ang * 11.0 - z * 5.7 + rock_seed * 2.1)
                    + 0.20 * math.cos(ang * 17.0 + p_idx * 1.4)
                )
                rr = max(0.05, r + n * rock_relief)
            ring.append(bm.verts.new((rr * ca, rr * sa, z)))
        rings.append(ring)

    n_prof = len(profile_rz)
    last_i = segments if full_circle else segments
    for i in range(last_i):
        r_cur = rings[i]
        r_nxt = rings[(i + 1) % steps] if full_circle else rings[i + 1]
        for j in range(n_prof - 1):
            try:
                bm.faces.new((r_cur[j], r_nxt[j], r_nxt[j + 1], r_cur[j + 1]))
            except ValueError:
                pass

    if not full_circle and cap_ends:
        try:
            bm.faces.new(rings[0][:-1])
        except ValueError:
            pass
        try:
            bm.faces.new(list(reversed(rings[-1][:-1])))
        except ValueError:
            pass

    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, location, rotation, parent)
    smooth_and_bevel(obj, width=0.0, bevel=False, flat=flat)
    return obj


def build_tube(name, points, radius, mat, segs=12, parent=None, closed=False):
    bm = bmesh.new()
    rings = []
    n = len(points)
    for i, p in enumerate(points):
        pv = Vector(p)
        if i == 0:
            t = (Vector(points[1]) - pv).normalized()
        elif i == n - 1:
            t = (pv - Vector(points[i - 1])).normalized()
        else:
            t = (Vector(points[i + 1]) - Vector(points[i - 1])).normalized()
        if t.length < 1e-6:
            t = Vector((0, 0, 1))
        up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            offset = (u * math.cos(a) + v * math.sin(a)) * radius
            ring.append(bm.verts.new(pv + offset))
        rings.append(ring)

    limit = n if closed else n - 1
    for i in range(limit):
        ra, rb = rings[i], rings[(i + 1) % n]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((ra[s], ra[sn], rb[sn], rb[s]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    mesh = finalize_bm(name, bm)
    obj = link_obj(name, mesh, mat, (0, 0, 0), (0, 0, 0), parent)
    smooth_and_bevel(obj, width=0.0, bevel=False)
    return obj


def build_api_flange(name, outer_r, bore_r, thick, bolt_count, mat_flange, mat_bolt, mat_gasket=None, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    grp = make_empty(name, location, rotation, parent)
    prof = [(bore_r, -thick * 0.5), (outer_r, -thick * 0.5), (outer_r, thick * 0.5), (bore_r, thick * 0.5), (bore_r, -thick * 0.5)]
    build_revolved(f"{name}_Ring", prof, 32, mat_flange, parent=grp, flat=False)
    bolt_r = bore_r + (outer_r - bore_r) * 0.66
    for i in range(bolt_count):
        a = 2.0 * math.pi * i / bolt_count
        bx, by = math.cos(a) * bolt_r, math.sin(a) * bolt_r
        build_cylinder(f"{name}_Stud_{i}", 0.025, 0.025, thick + 0.14, 10, mat_bolt, (bx, by, 0), parent=grp, bevel_w=0.002)
        for hz in (thick * 0.5 + 0.032, -thick * 0.5 - 0.032):
            build_cylinder(f"{name}_Nut_{i}_{hz:.2f}", 0.044, 0.044, 0.046, 6, mat_bolt, (bx, by, hz), parent=grp, bevel_w=0.003, flat=True)
    if mat_gasket:
        gr = bore_r + (outer_r - bore_r) * 0.25
        gprof = [(gr - 0.028, thick * 0.5 - 0.015), (gr + 0.028, thick * 0.5 - 0.015), (gr + 0.028, thick * 0.5 + 0.028), (gr - 0.028, thick * 0.5 + 0.028), (gr - 0.028, thick * 0.5 - 0.015)]
        build_revolved(f"{name}_RingGasket", gprof, 28, mat_gasket, parent=grp)
    return grp


def build_handwheel(name, wheel_r, mat_wheel, mat_stem, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, vertical_front=False):
    grp = make_empty(name, location, (0, 0, 0) if vertical_front else rotation, parent)
    if vertical_front:
        pts = [(math.cos(2 * math.pi * i / 20) * wheel_r, 0.0, math.sin(2 * math.pi * i / 20) * wheel_r) for i in range(20)]
        build_tube(f"{name}_Rim", pts, 0.024, mat_wheel, 10, parent=grp, closed=True)
        for k in range(6):
            a = 2 * math.pi * k / 6
            build_tube(f"{name}_Spoke_{k}", [(0, 0, 0), (math.cos(a) * wheel_r, 0.0, math.sin(a) * wheel_r)], 0.016, mat_wheel, 8, parent=grp)
        build_cylinder(f"{name}_Hub", 0.048, 0.048, 0.075, 14, mat_stem, (0, 0, 0), (math.pi * 0.5, 0, 0), parent=grp)
    else:
        pts = [(math.cos(2 * math.pi * i / 20) * wheel_r, math.sin(2 * math.pi * i / 20) * wheel_r, 0.0) for i in range(20)]
        build_tube(f"{name}_Rim", pts, 0.024, mat_wheel, 10, parent=grp, closed=True)
        for k in range(6):
            a = 2 * math.pi * k / 6
            build_tube(f"{name}_Spoke_{k}", [(0, 0, 0), (math.cos(a) * wheel_r, math.sin(a) * wheel_r, 0)], 0.016, mat_wheel, 8, parent=grp)
        build_cylinder(f"{name}_Hub", 0.048, 0.048, 0.075, 14, mat_stem, (0, 0, 0), parent=grp)
    return grp


def setup_studio_render_and_export(scene, glb_name, preview_name, cam_pos, cam_target, hide_preview_names=()):
    # Bright 3-point studio lighting so steel, galvanized mast, and PBR forms pop crisply
    sun_d = bpy.data.lights.new("KeySun", "AREA")
    sun_d.energy = 680
    sun_d.size = 5.5
    sun_d.color = (1.0, 0.96, 0.90)
    sun = bpy.data.objects.new("KeySun", sun_d)
    scene.collection.objects.link(sun)
    sun.location = (cam_pos[0] + 5.5, cam_pos[1] - 2.0, cam_pos[2] + 6.5)
    sun.rotation_euler = (Vector(cam_target) - sun.location).to_track_quat("-Z", "Y").to_euler()

    fill_d = bpy.data.lights.new("CoolFill", "AREA")
    fill_d.energy = 280
    fill_d.size = 6.0
    fill_d.color = (0.76, 0.88, 1.0)
    fill = bpy.data.objects.new("CoolFill", fill_d)
    scene.collection.objects.link(fill)
    fill.location = (cam_pos[0] - 6.5, cam_pos[1] - 1.5, cam_pos[2] + 2.5)
    fill.rotation_euler = (Vector(cam_target) - fill.location).to_track_quat("-Z", "Y").to_euler()

    rim_d = bpy.data.lights.new("RimLight", "AREA")
    rim_d.energy = 320
    rim_d.size = 4.0
    rim_d.color = (1.0, 0.95, 0.88)
    rim = bpy.data.objects.new("RimLight", rim_d)
    scene.collection.objects.link(rim)
    rim.location = (-cam_pos[0] * 0.6, -cam_pos[1] * 0.8, cam_pos[2] + 3.0)
    rim.rotation_euler = (Vector(cam_target) - rim.location).to_track_quat("-Z", "Y").to_euler()

    # Export GLB first (all objects included, cutaway covers preserved)
    glb_path = os.path.join(MODELS_DIR, glb_name)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        use_selection=False,
    )
    print(f"EXPORTED {glb_path}")

    # Hide cutaway front shells only for clean internal preview render
    for hname in hide_preview_names:
        hobj = bpy.data.objects.get(hname)
        if hobj:
            hobj.hide_render = True

    cam_d = bpy.data.cameras.new("PreviewCam")
    cam_d.lens = 38
    cam = bpy.data.objects.new("PreviewCam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = cam_pos
    cam.rotation_euler = (Vector(cam_target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    preview_path = os.path.join(PREVIEW_DIR, preview_name)
    scene.render.filepath = preview_path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED {preview_path}")


# ============================================================================
# Model 1: High-Detail Oilfield Derrick, Top Drive, BOP Stack, Choke & Koomey
# ============================================================================
def build_wellhead_bop():
    scene = reset_scene()
    # True metallic switch (1.0 metals, 0.0 painted/elastomer dielectrics)
    mat_red = make_mat("BOP_CameronRed", (0.64, 0.11, 0.09), metallic=0.0, roughness=0.30, coat=0.45)
    mat_yellow = make_mat("BOP_HydrilOchre", (0.80, 0.56, 0.12), metallic=0.0, roughness=0.34, coat=0.35)
    mat_rail = make_mat("SafetyRailYellow", (0.90, 0.68, 0.10), metallic=0.0, roughness=0.38, coat=0.2)
    mat_galv = make_mat("GalvanizedDerrick", (0.62, 0.65, 0.68), metallic=1.0, roughness=0.34)
    mat_steel = make_mat("MachinedSteel", (0.72, 0.74, 0.77), metallic=1.0, roughness=0.22)
    mat_dark_steel = make_mat("ForgedGunmetal", (0.34, 0.37, 0.41), metallic=1.0, roughness=0.36)
    mat_brass = make_mat("BX_BrassGasket", (0.88, 0.68, 0.24), metallic=1.0, roughness=0.20)
    mat_rubber = make_mat("ElastomerPacker", (0.06, 0.065, 0.075), metallic=0.0, roughness=0.72)
    mat_chrome = make_mat("HardChrome", (0.90, 0.92, 0.95), metallic=1.0, roughness=0.08)
    mat_teal = make_mat("KoomeyPetrolTeal", (0.05, 0.29, 0.31), metallic=0.0, roughness=0.34, coat=0.35)
    mat_face = make_mat("KoomeyFaceMat", (0.94, 0.94, 0.92), metallic=0.0, roughness=0.35)
    mat_green_led = make_mat("LedGreen", (0.08, 0.85, 0.46), metallic=0.0, roughness=0.22, emission=(0.08, 0.90, 0.46, 1.4))
    mat_red_led = make_mat("LedRed", (0.94, 0.20, 0.16), metallic=0.0, roughness=0.22, emission=(0.94, 0.20, 0.16, 1.4))
    mat_lamp = make_mat("HalogenFloodLens", (1.0, 0.92, 0.76), metallic=0.0, roughness=0.18, emission=(1.0, 0.90, 0.72, 1.1))
    mat_pipe_teal = make_mat("ManifoldPetrol", (0.08, 0.38, 0.44), metallic=0.0, roughness=0.34, coat=0.20)
    mat_wheel_red = make_mat("ValveWheelCrimson", (0.76, 0.16, 0.10), metallic=0.0, roughness=0.36, coat=0.25)

    root = make_empty("WellheadBOPAssembly")

    # Heavy rig substructure collar flush with rig floor (top at z=0.0)
    build_box("WellheadBaseSkid", 3.1, 2.5, 0.10, mat_dark_steel, (0, 0, 0.05), parent=root, bevel_w=0.015)
    for sx in (-1.35, 1.35):
        for sy in (-1.05, 1.05):
            build_box(f"SubstructCol_{sx}_{sy}", 0.18, 0.18, 1.55, mat_dark_steel, (sx, sy, -0.78), parent=root, bevel_w=0.015)
    for gx in (-0.95, 0.95):
        build_box(f"SubstructBeam_{gx}", 0.14, 2.35, 0.16, mat_galv, (gx, 0, -0.08), parent=root, bevel_w=0.01)

    # Perimeter yellow safety handrails WITH toe-boards (extended right to x=4.65 to enclose relocated Koomey)
    build_box("ToeBoardBack", 7.9, 0.05, 0.14, mat_rail, (0.72, 2.45, 0.09), parent=root, bevel_w=0.005)
    build_box("ToeBoardRight", 0.05, 4.3, 0.14, mat_rail, (4.65, 0.32, 0.09), parent=root, bevel_w=0.005)
    for rail_z in (0.56, 1.08):
        build_tube(f"HandrailBack_{rail_z}", [(-3.2, 2.45, rail_z), (4.65, 2.45, rail_z)], 0.028, mat_rail, 8, parent=root)
        build_tube(f"HandrailRight_{rail_z}", [(4.65, 2.45, rail_z), (4.65, -1.80, rail_z)], 0.028, mat_rail, 8, parent=root)
    for px in (-3.2, -1.6, 0.0, 1.6, 3.2, 4.65):
        build_cylinder(f"RailPostB_{px}", 0.032, 0.032, 1.12, 8, mat_rail, (px, 2.45, 0.56), parent=root, bevel_w=0.0)
    for py in (1.2, 0.0, -1.80):
        build_cylinder(f"RailPostR_{py}", 0.032, 0.032, 1.12, 8, mat_rail, (4.65, py, 0.56), parent=root, bevel_w=0.0)

    # Casing Head Spool & 16-bolt API 6B Flanges
    build_api_flange("Flange_CasingHeadBot", 0.78, 0.27, 0.17, 16, mat_dark_steel, mat_steel, mat_brass, (0, 0, 0.22), parent=root)
    build_cylinder("CasingHeadSpool", 0.44, 0.44, 0.52, 28, mat_dark_steel, (0, 0, 0.54), parent=root)
    for side in (-1, 1):
        build_cylinder(f"SpoolOutlet_{side}", 0.16, 0.16, 0.26, 18, mat_dark_steel, (side * 0.46, 0, 0.54), (0, math.pi * 0.5, 0), parent=root)
    build_api_flange("Flange_CasingHeadTop", 0.78, 0.27, 0.17, 16, mat_dark_steel, mat_steel, mat_brass, (0, 0, 0.88), parent=root)

    # True HOLLOW C-Shaped Double Pipe Ram BOP (zero coplanar z-fighting!)
    # Interior cavity spans x=[-0.54..+0.54], y=[-0.26..+0.24], z=[1.15..2.09]
    build_box("RamBodyBack", 1.52, 0.26, 1.28, mat_red, (0, 0.37, 1.62), parent=root, bevel_w=0.03)
    build_box("RamBodyTop", 1.52, 0.72, 0.17, mat_red, (0, 0.14, 2.175), parent=root, bevel_w=0.025)
    build_box("RamBodyBottom", 1.52, 0.72, 0.17, mat_red, (0, 0.14, 1.065), parent=root, bevel_w=0.025)
    for side in (-1, 1):
        build_box(f"RamBodySide_{side}", 0.22, 0.72, 0.96, mat_red, (side * 0.65, 0.14, 1.62), parent=root, bevel_w=0.025)
    # Recessed internal divider web inside back wall only (NEVER sticking across front cutaway!)
    build_box("RamDividerWeb", 1.08, 0.10, 0.07, mat_dark_steel, (0, 0.21, 1.62), parent=root, bevel_w=0.01)
    # Removable front cutaway shell (hidden when Cutaway=ON)
    build_box("RamFrontCutaway", 1.50, 0.16, 1.24, mat_red, (0, -0.30, 1.62), parent=root, bevel_w=0.03)

    for side in (-1, 1):
        # Bolted bonnet door plate
        build_box(f"RamBonnetDoor_{side}", 0.14, 0.64, 0.96, mat_red, (side * 0.80, 0.14, 1.62), parent=root, bevel_w=0.02)
        for bz in (1.28, 1.62, 1.96):
            for by in (-0.08, 0.36):
                build_cylinder(f"BonnetBolt_{side}_{bz}_{by}", 0.028, 0.028, 0.09, 6, mat_steel, (side * 0.88, by, bz), (0, math.pi * 0.5, 0), parent=root, flat=True)
        for rz in (1.42, 1.82):
            build_cylinder(f"RamActuator_{side}_{rz}", 0.15, 0.14, 0.52, 18, mat_dark_steel, (side * 1.12, 0.14, rz), (0, math.pi * 0.5, 0), parent=root)
            build_cylinder(f"RamLockShaft_{side}_{rz}", 0.052, 0.052, 0.36, 12, mat_chrome, (side * 1.46, 0.14, rz), (0, math.pi * 0.5, 0), parent=root)
        build_handwheel(f"RamLockWheel_{side}", 0.19, mat_rail, mat_chrome, (side * 1.64, 0.14, 1.62), (0, math.pi * 0.5, 0), parent=root)

    # Internal Moving Pipe Rams sitting cleanly inside hollow cavity (y=0.0, front=-0.16, back=+0.16)
    for name, sx in (("UpperRamLeft", -0.32), ("UpperRamRight", 0.32)):
        rgrp = make_empty(name, (sx, 0.0, 1.62), parent=root)
        build_box(f"{name}_Steel", 0.32, 0.32, 0.30, mat_steel, parent=rgrp, bevel_w=0.015)
        build_box(f"{name}_Rubber", 0.08, 0.28, 0.26, mat_rubber, (-0.16 if sx > 0 else 0.16, 0, 0), parent=rgrp, bevel_w=0.008)

    # Intermediate Flange with BX Brass Ring Gasket
    build_api_flange("Flange_RamToAnnular", 0.80, 0.27, 0.18, 20, mat_steel, mat_chrome, mat_brass, (0, 0, 2.34), parent=root)

    # Annular BOP (Hydril-style ribbed forged steel body, crisp flat bevels, bonnet studs)
    ann_profile = [
        (0.30, 0.0), (0.68, 0.0), (0.80, 0.18), (0.82, 0.56),
        (0.70, 0.82), (0.48, 1.00), (0.30, 1.00), (0.30, 0.80),
        (0.50, 0.72), (0.61, 0.50), (0.61, 0.22), (0.30, 0.14), (0.30, 0.0),
    ]
    build_revolved("AnnularDomeMain", ann_profile, 36, mat_yellow, start_deg=-30, sweep_deg=240, location=(0, 0, 2.43), parent=root, cap_ends=True)
    build_revolved("BOPFrontCutaway", ann_profile, 20, mat_yellow, start_deg=210, sweep_deg=120, location=(0, 0, 2.43), parent=root, cap_ends=True)
    # 12 Vertical Forging Ribs around the rear/sides of Annular BOP
    for ri in range(12):
        ang = math.radians(-20 + ri * 20)
        if ang > math.radians(200):
            continue
        build_box(
            f"AnnularRib_{ri}",
            0.12,
            0.06,
            0.52,
            mat_yellow,
            (math.cos(ang) * 0.78, math.sin(ang) * 0.78, 2.86),
            (0, 0, ang),
            parent=root,
            bevel_w=0.01,
        )
    # Elastomer packing element (animated radially)
    packer_prof = [(0.24, 0.0), (0.49, 0.0), (0.55, 0.15), (0.47, 0.35), (0.25, 0.31), (0.24, 0.0)]
    build_revolved("AnnularPacker", packer_prof, 32, mat_rubber, location=(0, 0, 2.76), parent=root)

    build_api_flange("Flange_AnnularTop", 0.68, 0.26, 0.15, 16, mat_dark_steel, mat_steel, mat_brass, (0, 0, 3.50), parent=root)
    build_cylinder("BellNipple", 0.34, 0.43, 0.56, 28, mat_dark_steel, (0, 0, 3.84), parent=root)
    build_cylinder("RotaryTableCollar", 0.78, 0.78, 0.18, 32, mat_galv, (0, 0, 4.18), parent=root)
    build_cylinder("MasterBushing", 0.46, 0.48, 0.22, 24, mat_yellow, (0, 0, 4.24), parent=root)

    # COMPLETE Galvanized Steel Derrick Mast -> Crown Block -> Wirelines -> Monkey Board -> Drawworks!
    mast_h = 8.4
    mast_bot = 2.25
    mast_top = 1.05
    corners_b = [(-mast_bot, -mast_bot), (mast_bot, -mast_bot), (mast_bot, mast_bot), (-mast_bot, mast_bot)]
    corners_t = [(-mast_top, -mast_top), (mast_top, -mast_top), (mast_top, mast_top), (-mast_top, mast_top)]
    for i in range(4):
        bx, by = corners_b[i]
        tx, ty = corners_t[i]
        build_tube(f"DerrickLeg_{i}", [(bx, by, 0.04), (tx, ty, mast_h)], 0.092, mat_galv, 8, parent=root)
        build_box(f"DerrickFoot_{i}", 0.38, 0.38, 0.10, mat_dark_steel, (bx, by, 0.05), parent=root, bevel_w=0.015)
        nx_b, ny_b = corners_b[(i + 1) % 4]
        nx_t, ny_t = corners_t[(i + 1) % 4]
        if i != 0:
            for frac in (0.28, 0.56, 0.80, 1.0):
                p0 = (bx + (tx - bx) * frac, by + (ty - by) * frac, 0.04 + (mast_h - 0.04) * frac)
                p1 = (nx_b + (nx_t - nx_b) * frac, ny_b + (ny_t - ny_b) * frac, 0.04 + (mast_h - 0.04) * frac)
                build_tube(f"DerrickGirt_{i}_{frac}", [p0, p1], 0.050, mat_galv, 6, parent=root)
            for f0, f1 in ((0.28, 0.56), (0.56, 0.80), (0.80, 1.0)):
                q0 = (bx + (tx - bx) * f0, by + (ty - by) * f0, 0.04 + (mast_h - 0.04) * f0)
                q1 = (nx_b + (nx_t - nx_b) * f1, ny_b + (ny_t - ny_b) * f1, 0.04 + (mast_h - 0.04) * f1)
                q2 = (nx_b + (nx_t - nx_b) * f0, ny_b + (ny_t - ny_b) * f0, 0.04 + (mast_h - 0.04) * f0)
                q3 = (bx + (tx - bx) * f1, by + (ty - by) * f1, 0.04 + (mast_h - 0.04) * f1)
                build_tube(f"DerrickX1_{i}_{f0}", [q0, q1], 0.032, mat_galv, 6, parent=root)
                build_tube(f"DerrickX2_{i}_{f0}", [q2, q3], 0.032, mat_galv, 6, parent=root)

    # Top Crown Block Cap Frame + 4 Yellow Crown Sheaves + Railing
    build_tube("CrownFrontBeam", [(-mast_top, -mast_top, mast_h), (mast_top, -mast_top, mast_h)], 0.068, mat_galv, 8, parent=root)
    build_box("CrownBlockDeck", 2.38, 2.38, 0.16, mat_dark_steel, (0, 0, mast_h + 0.08), parent=root, bevel_w=0.02)
    for cx_b in (-0.52, 0.52):
        build_box(f"CrownBeam_{cx_b}", 0.16, 1.55, 0.42, mat_yellow, (cx_b, 0, mast_h + 0.34), parent=root, bevel_w=0.015)
    for sh_x in (-0.24, -0.08, 0.08, 0.24):
        build_cylinder(f"CrownSheave_{sh_x}", 0.30, 0.30, 0.055, 18, mat_yellow, (sh_x, 0, mast_h + 0.46), (0, math.pi * 0.5, 0), parent=root, bevel_w=0.004)
        # Drilling wirelines connecting Crown Sheaves straight down to Traveling Block!
        build_tube(f"DrillLine_{sh_x}", [(sh_x, -0.18, mast_h + 0.25), (sh_x, -0.18, 6.85)], 0.014, mat_dark_steel, 6, parent=root)
        build_tube(f"DrillLineBack_{sh_x}", [(sh_x, 0.18, mast_h + 0.25), (sh_x, 0.18, 6.85)], 0.014, mat_dark_steel, 6, parent=root)
    # Crown top safety railing
    for cz in (mast_h + 0.48, mast_h + 0.82):
        build_tube(f"CrownRail_{cz}", [(-1.16, -1.16, cz), (1.16, -1.16, cz), (1.16, 1.16, cz), (-1.16, 1.16, cz)], 0.022, mat_rail, 6, parent=root, closed=True)
    # Monkey Board working platform on rear side
    build_box("MonkeyBoardDeck", 2.25, 0.72, 0.10, mat_dark_steel, (0, 1.32, 5.45), parent=root, bevel_w=0.01)
    build_tube("MonkeyBoardRail", [(-1.10, 1.66, 6.08), (1.10, 1.66, 6.08)], 0.022, mat_rail, 6, parent=root)
    # Drawworks drum housing grounded on rear rig floor
    build_box("DrawworksHousing", 1.85, 0.96, 0.92, mat_teal, (0, 1.78, 0.48), parent=root, bevel_w=0.03)
    build_cylinder("DrawworksDrum", 0.34, 0.34, 1.15, 18, mat_dark_steel, (0, 1.68, 0.56), (0, math.pi * 0.5, 0), parent=root)
    # API-4F Exterior Caged Access Ladder mounted OUTSIDE the right mast face (y=0, +0.28 m outward standoff, ZERO leg/brace/clamp overlap!)
    lad_standoff = 0.28
    lad_half_w = 0.20
    lad_x_bot = mast_bot + lad_standoff
    lad_x_top = mast_top + lad_standoff
    for side_y in (-lad_half_w, lad_half_w):
        # Continuous inclined side rails from rig floor (z=0.02) up to Crown Deck + vertical step-over grab rails to z=9.22
        build_tube(
            f"LadderRail_{side_y}",
            [
                (lad_x_bot, side_y, 0.02),
                (lad_x_top, side_y, mast_h),
                (lad_x_top, side_y, mast_h + 0.82),
                (1.16, side_y, mast_h + 0.82),
            ],
            0.022,
            mat_rail,
            8,
            parent=root,
        )
    # Bolted horizontal steel standoff brackets tying both rails to every right-face horizontal girt
    for frac in (0.28, 0.56, 0.80, 1.0):
        gz = 0.04 + (mast_h - 0.04) * frac
        gx = mast_bot + (mast_top - mast_bot) * frac
        for side_y in (-lad_half_w, lad_half_w):
            build_tube(f"LadderStandoff_{frac}_{side_y}", [(gx, side_y, gz), (gx + lad_standoff, side_y, gz)], 0.018, mat_dark_steel, 6, parent=root)
    # 27 OSHA 0.30 m-spaced rungs spanning strictly between the two side rails
    for k in range(27):
        rz = 0.30 + k * 0.30
        f = (rz - 0.04) / (mast_h - 0.04)
        rx = mast_bot + (mast_top - mast_bot) * f + lad_standoff
        build_tube(f"LadderRung_{k}", [(rx, -lad_half_w, rz), (rx, lad_half_w, rz)], 0.014, mat_rail, 6, parent=root)
    # OSHA Safety Cage (7 curved outward hoops from z=2.4 m to z=8.4 m + 3 continuous vertical cage straps)
    cage_r = 0.36
    cage_z_list = [2.4 + i * 1.0 for i in range(7)]
    cage_angles = [-0.42 * math.pi, 0.0, 0.42 * math.pi]
    strap_pts = {ai: [] for ai in range(len(cage_angles))}
    for hi, hz in enumerate(cage_z_list):
        hf = (hz - 0.04) / (mast_h - 0.04)
        hx = mast_bot + (mast_top - mast_bot) * hf + lad_standoff
        hoop_pts = [(hx, -lad_half_w, hz)]
        for s in range(13):
            ang = -math.pi * 0.5 + math.pi * (s / 12.0)
            hoop_pts.append((hx + 0.06 + math.cos(ang) * cage_r, math.sin(ang) * (lad_half_w + 0.14), hz))
        hoop_pts.append((hx, lad_half_w, hz))
        build_tube(f"LadderCageHoop_{hi}", hoop_pts, 0.014, mat_rail, 6, parent=root)
        for ai, ang in enumerate(cage_angles):
            strap_pts[ai].append((hx + 0.06 + math.cos(ang) * cage_r, math.sin(ang) * (lad_half_w + 0.14), hz))
    for ai, pts in strap_pts.items():
        build_tube(f"LadderCageStrap_{ai}", pts, 0.012, mat_rail, 6, parent=root)

    # Explosion-Proof Derrick Floodlights on Bolted Leg-Clamp Cantilever Brackets (z=6.30 mid-bay, ZERO tube intersection!)
    flood_z = 6.30
    flood_frac = (flood_z - 0.04) / (mast_h - 0.04)
    leg_r = mast_bot + (mast_top - mast_bot) * flood_frac  # ~1.351 m
    for fi, sx in enumerate((-1.0, 1.0)):
        lx, ly = sx * leg_r, leg_r
        # Bolted steel clamp collar around rear derrick leg
        build_cylinder(f"RigFloodClamp_{fi}", 0.118, 0.118, 0.14, 14, mat_dark_steel, (lx, ly, flood_z), parent=root)
        # Inward steel cantilever arm projecting 0.31 m cleanly inside the mast bay (clear of leg & outer X-braces)
        hx, hy = sx * (leg_r - 0.22), leg_r - 0.22
        build_tube(f"RigFloodArm_{fi}", [(lx, ly, flood_z), (hx, hy, flood_z)], 0.026, mat_dark_steel, 8, parent=root)
        # Parented floodlight housing aimed inward & downward toward wellhead/rig floor
        yaw = math.radians(-45 if sx > 0 else 45)
        fgrp = make_empty(f"RigFloodUnit_{fi}", (hx, hy, flood_z - 0.06), (math.radians(34), 0, yaw), parent=root)
        build_box(f"RigFloodYoke_{fi}", 0.30, 0.08, 0.035, mat_dark_steel, (0, 0.09, 0.05), parent=fgrp, bevel_w=0.005)
        build_box(f"RigFloodHousing_{fi}", 0.36, 0.16, 0.20, mat_dark_steel, (0, 0, 0), parent=fgrp, bevel_w=0.015)
        build_box(f"RigFloodLamp_{fi}", 0.30, 0.025, 0.14, mat_lamp, (0, -0.076, 0), parent=fgrp, bevel_w=0.004)
        build_box(f"RigFloodVisor_{fi}", 0.36, 0.10, 0.016, mat_dark_steel, (0, -0.10, 0.095), parent=fgrp, bevel_w=0.004)

    # Detailed Top Drive, Traveling Block w/ Sheaves, Swivel & Bail Links
    td_grp = make_empty("TopDriveAssembly", (0, 0, 5.45), parent=root)
    # Main yellow AC motor housing + cooling fins
    build_box("TopDriveBody", 0.78, 0.62, 0.90, mat_yellow, (0, 0, 0.24), parent=td_grp, bevel_w=0.045)
    for fz in (-0.06, 0.10, 0.26, 0.42):
        build_box(f"TopDriveFin_{fz}", 0.86, 0.66, 0.032, mat_dark_steel, (0, 0, fz), parent=td_grp, bevel_w=0.005)
    # Hydraulic swivel & gooseneck hose elbow
    build_cylinder("TopDriveSwivel", 0.22, 0.26, 0.38, 22, mat_steel, (0, 0, 0.82), parent=td_grp)
    # Heavy Red Traveling Block with 4 visible steel cable sheaves
    build_box("TravelingBlock", 0.62, 0.46, 0.82, mat_red, (0, 0, 1.32), parent=td_grp, bevel_w=0.04)
    for sh_x in (-0.18, -0.06, 0.06, 0.18):
        build_cylinder(f"BlockSheave_{sh_x}", 0.22, 0.22, 0.045, 22, mat_chrome, (sh_x, 0, 1.48), (0, math.pi * 0.5, 0), parent=td_grp, bevel_w=0.005)
    # Curved Rotary Kelly Hose from Gooseneck to Standpipe Manifold
    build_tube("RotaryKellyHose", [(0.24, 0, 0.86), (0.85, -0.15, 0.75), (1.28, -0.45, -0.25), (1.35, -0.58, -1.85), (1.16, -0.55, -2.95)], 0.058, mat_rubber, 12, parent=td_grp)
    # Quill, Twin Bail Arms & Pipe Elevator
    build_cylinder("TopDriveQuill", 0.16, 0.16, 0.58, 22, mat_chrome, (0, 0, -0.36), parent=td_grp)
    for side in (-0.36, 0.36):
        build_cylinder(f"TopDriveBail_{side}", 0.040, 0.040, 0.84, 12, mat_steel, (side, 0, -0.42), parent=td_grp)
    build_cylinder("PipeElevator", 0.24, 0.24, 0.18, 20, mat_red, (0, 0, -0.82), parent=td_grp)

    # Drillpipe passing vertically through BOP up into Top Drive
    build_cylinder("DrillpipeThroughBOP", 0.115, 0.115, 5.75, 24, mat_steel, (0, 0, 2.58), parent=root, bevel_w=0.0)
    build_cylinder("DrillpipeToolJoint", 0.155, 0.155, 0.38, 24, mat_dark_steel, (0, 0, 4.55), parent=root, bevel_w=0.01)

    # Waist-Height Front Valve Manifold Rack (grounded at z=0.0, facing -Y directly toward Roughneck!)
    # Pedestal frame
    for mx in (-1.92, -0.70):
        build_box(f"ManifoldPost_{mx}", 0.08, 0.08, 0.96, mat_dark_steel, (mx, -1.45, 0.48), parent=root, bevel_w=0.01)
    build_box("ManifoldRackPlate", 1.36, 0.24, 0.08, mat_dark_steel, (-1.31, -1.45, 0.62), parent=root, bevel_w=0.01)
    # Horizontal header manifold running across rack
    build_tube("ManifoldHeaderPipe", [(-1.98, -1.45, 0.62), (-0.72, -1.45, 0.62)], 0.068, mat_pipe_teal, 12, parent=root)
    # Brass Fig. 1502 inlet union at (-1.98, -1.45, 0.62) connecting cleanly to Cement Unit treating iron!
    build_cylinder("ManifoldInletUnion", 0.12, 0.12, 0.12, 6, mat_brass, (-1.98, -1.45, 0.62), (0, math.pi * 0.5, 0), parent=root, flat=True)
    # Cement Line Valve (LEFT wheel at x=-1.62, y=-1.68, z=1.02 facing straight toward Roughneck!)
    build_tube("CementInletPipe", [(-1.62, -1.45, 0.62), (-1.62, -1.45, 1.02), (-1.62, -0.55, 1.02), (-1.62, -0.55, 0.54), (-0.46, 0.0, 0.54)], 0.064, mat_pipe_teal, 12, parent=root)
    build_box("CementValveBody", 0.26, 0.26, 0.30, mat_dark_steel, (-1.62, -1.45, 1.02), parent=root, bevel_w=0.02)
    build_cylinder("CementValveStem", 0.026, 0.026, 0.20, 10, mat_chrome, (-1.62, -1.60, 1.02), (math.pi * 0.5, 0, 0), parent=root, bevel_w=0.0)
    build_handwheel("ValveWheel_CementLine", 0.21, mat_wheel_red, mat_chrome, (-1.62, -1.70, 1.02), parent=root, vertical_front=True)
    # Choke Bleed Valve (RIGHT wheel at x=-0.98, y=-1.68, z=1.02 facing straight toward Roughneck!)
    build_tube("ChokeLinePipe", [(-0.98, -1.45, 0.62), (-0.98, -1.45, 1.02), (-0.98, -0.45, 1.02), (-0.46, -0.20, 0.54), (0.46, 0.0, 0.54)], 0.062, mat_pipe_teal, 12, parent=root)
    build_tube("BleedVentRiser", [(-0.74, -1.45, 0.62), (-0.74, -1.45, 1.38)], 0.048, mat_galv, 10, parent=root)
    build_box("ChokeValveBody", 0.26, 0.26, 0.30, mat_dark_steel, (-0.98, -1.45, 1.02), parent=root, bevel_w=0.02)
    build_cylinder("ChokeValveStem", 0.026, 0.026, 0.20, 10, mat_chrome, (-0.98, -1.60, 1.02), (math.pi * 0.5, 0, 0), parent=root, bevel_w=0.0)
    build_handwheel("ValveWheel_ChokeBleed", 0.21, mat_rail, mat_chrome, (-0.98, -1.70, 1.02), parent=root, vertical_front=True)
    # Clean Vertical Standpipe Riser connected to Rotary Kelly Hose
    build_tube("StandpipeRigLine", [(1.16, -0.55, 0.54), (1.16, -0.55, 2.55)], 0.072, mat_galv, 12, parent=root)
    build_tube("StandpipeFeed", [(0.46, 0.0, 0.54), (1.16, -0.55, 0.54)], 0.064, mat_galv, 10, parent=root)
    build_handwheel("ValveWheel_Standpipe", 0.20, mat_rail, mat_chrome, (1.16, -0.82, 1.22), (math.pi * 0.5, 0, 0), parent=root)

    # Koomey Accumulator Unit: RELOCATED COMPLETELY OUTSIDE ALL DERRICK LEGS (x=3.55, y=-1.35)!
    koomey = make_empty("KoomeyControlPanel", (3.55, -1.35, 0.0), (0, 0, math.radians(-18)), parent=root)
    build_box("KoomeySkidBase", 1.18, 1.04, 0.10, mat_dark_steel, (0, 0.12, 0.05), parent=koomey, bevel_w=0.015)
    build_box("KoomeyPedestal", 0.84, 0.44, 1.06, mat_dark_steel, (0, -0.02, 0.60), parent=koomey, bevel_w=0.02)
    build_box("KoomeyCabinet", 1.04, 0.54, 0.78, mat_teal, (0, -0.02, 1.44), parent=koomey, bevel_w=0.028)
    build_uv_quad("KoomeyFaceplate", 0.90, 0.64, mat_face, (0, -0.296, 1.44), parent=koomey)
    # Pilot-light LEDs cleanly aligned with canvas bezels at z=1.52 (py=144)
    build_sphere("KoomeyLed_Open", 0.022, 12, mat_green_led, (-0.22, -0.304, 1.52), parent=koomey)
    build_sphere("KoomeyLed_Closed", 0.022, 12, mat_red_led, (0.22, -0.304, 1.52), parent=koomey)
    # Dual symmetric socket-mounted 4-way selector joysticks centered in dedicated slot zone z=1.34 (py=252, ZERO text overlap!)
    # Left station: Annular BOP (Yellow ball knob)
    build_cylinder("KoomeyLeverBoot", 0.036, 0.028, 0.052, 16, mat_dark_steel, (-0.22, -0.296, 1.34), (math.pi * 0.5, 0, 0), parent=koomey)
    lever_piv = make_empty("KoomeyLever_Annular", (-0.22, -0.305, 1.34), parent=koomey)
    build_cylinder("KoomeyLeverShaft", 0.013, 0.013, 0.18, 12, mat_chrome, (0, -0.09, 0), (math.pi * 0.5, 0, 0), parent=lever_piv, bevel_w=0.0)
    build_sphere("KoomeyLeverKnob", 0.034, 14, mat_yellow, (0, -0.18, 0), parent=lever_piv)
    # Right station: Pipe Rams (Red ball knob — stays OPEN as backup during Annular LOT!)
    build_cylinder("KoomeyRamBoot", 0.036, 0.028, 0.052, 16, mat_dark_steel, (0.22, -0.296, 1.34), (math.pi * 0.5, 0, 0), parent=koomey)
    ram_piv = make_empty("KoomeyLever_PipeRams", (0.22, -0.305, 1.34), parent=koomey)
    build_cylinder("KoomeyRamShaft", 0.013, 0.013, 0.18, 12, mat_chrome, (0, -0.09, 0), (math.pi * 0.5, 0, 0), parent=ram_piv, bevel_w=0.0)
    build_sphere("KoomeyRamKnob", 0.034, 14, mat_red, (0, -0.18, 0), parent=ram_piv)

    # 8 Red Precharged Accumulator Bottles (2 rows of 4) + Brass Header Manifold
    for row_i, by in enumerate((0.28, 0.52)):
        for i in range(4):
            bx = -0.36 + i * 0.24
            build_cylinder(f"KoomeyBottle_{row_i}_{i}", 0.092, 0.092, 1.32, 14, mat_red, (bx, by, 0.76), parent=koomey)
            build_sphere(f"KoomeyBottleCap_{row_i}_{i}", 0.092, 12, mat_red, (bx, by, 1.42), parent=koomey)
            build_cylinder(f"KoomeyNeck_{row_i}_{i}", 0.025, 0.025, 0.14, 8, mat_brass, (bx, by, 1.54), parent=koomey, bevel_w=0.0)
        build_tube(f"KoomeyHeader_{row_i}", [(-0.42, by, 1.60), (0.42, by, 1.60)], 0.032, mat_steel, 8, parent=koomey)

    setup_studio_render_and_export(
        scene,
        "lot_wellhead_bop.glb",
        "preview_wellhead_bop.png",
        (8.2, -12.6, 5.4),
        (0.4, -0.2, 3.8),
        hide_preview_names={"BOPFrontCutaway", "RamFrontCutaway"},
    )


# ============================================================================
# Model 2: Oilfield Triplex Cementing Skid + Diesel Engine + Twin Tanks
# ============================================================================
def build_cement_unit():
    scene = reset_scene()
    mat_skid = make_mat("CementSkid", (0.20, 0.23, 0.26), metallic=1.0, roughness=0.42)
    mat_body = make_mat("CementPetrolTeal", (0.05, 0.34, 0.37), metallic=0.0, roughness=0.30, coat=0.40)
    mat_steel = make_mat("ForgedSteel", (0.72, 0.75, 0.78), metallic=1.0, roughness=0.20)
    mat_chrome = make_mat("PlungerChrome", (0.93, 0.94, 0.96), metallic=1.0, roughness=0.08)
    mat_iron = make_mat("TreatingIronRed", (0.70, 0.13, 0.10), metallic=0.0, roughness=0.30, coat=0.35)
    mat_glass = make_mat("TankSightGlass", (0.78, 0.92, 0.96), metallic=0.0, roughness=0.08, alpha=0.30)
    mat_mud = make_mat("DrillingMudTeal", (0.08, 0.44, 0.54), metallic=0.0, roughness=0.28)
    mat_brass = make_mat("HammerUnionBrass", (0.88, 0.64, 0.18), metallic=1.0, roughness=0.24)
    mat_face = make_mat("GaugeDialMat", (0.96, 0.96, 0.94), metallic=0.0, roughness=0.32)

    root = make_empty("CementUnitAssembly")
    # Structural I-beam oilfield skid rails + deck plate
    build_box("CementSkidBase", 3.35, 2.08, 0.14, mat_skid, (0, 0, 0.13), parent=root, bevel_w=0.015)
    for sy in (-0.96, 0.96):
        build_box(f"SkidIBeam_{sy}", 3.55, 0.14, 0.22, mat_skid, (0, sy, 0.08), parent=root, bevel_w=0.01)

    # Sloped Diesel Powerpack Housing + Radiator Grille + Twin Vertical Exhaust Mufflers
    build_box("PumpPowerEnd", 1.48, 1.28, 0.98, mat_body, (0.64, 0.14, 0.68), parent=root, bevel_w=0.04)
    build_box("PumpHoodCap", 1.40, 1.20, 0.16, mat_skid, (0.64, 0.14, 1.20), parent=root, bevel_w=0.03)
    for ex_y in (-0.18, 0.48):
        build_cylinder(f"DieselExhaustStack_{ex_y}", 0.055, 0.055, 1.38, 14, mat_skid, (1.18, ex_y, 1.54), parent=root)
        build_cylinder(f"DieselMuffler_{ex_y}", 0.105, 0.105, 0.48, 18, mat_steel, (1.18, ex_y, 1.56), parent=root)
    for rz in (0.44, 0.60, 0.76, 0.92, 1.06):
        build_box(f"Louver_{rz}", 0.04, 0.92, 0.052, mat_skid, (1.39, 0.14, rz), parent=root, bevel_w=0.005)

    # Exposed Forged Stainless Triplex Pump Fluid End + 3 Moving Plungers
    build_box("PumpFluidEnd", 1.22, 0.48, 0.58, mat_steel, (-0.54, 0.14, 0.58), parent=root, bevel_w=0.03)
    for i in range(3):
        py = -0.22 + i * 0.36
        build_cylinder(f"SuctionCap_{i}", 0.095, 0.095, 0.12, 6, mat_brass, (-0.86, py, 0.58), (0, math.pi * 0.5, 0), parent=root, flat=True)
        build_cylinder(f"DischargeCap_{i}", 0.088, 0.088, 0.12, 6, mat_skid, (-0.54, py, 0.92), parent=root, flat=True)
        build_cylinder(f"PumpCylinderCollar_{i}", 0.115, 0.115, 0.18, 18, mat_skid, (-0.28, py, 0.58), (0, math.pi * 0.5, 0), parent=root)
        build_cylinder(f"PumpPlunger_{i}", 0.070, 0.070, 0.54, 18, mat_chrome, (-0.02, py, 0.58), (0, math.pi * 0.5, 0), parent=root)

    # Spherical Pulsation Dampener + Bolted Discharge Flange
    build_sphere("PulsationDampener", 0.27, 26, mat_body, (-0.54, 0.14, 1.34), scale=(1.0, 1.0, 1.22), parent=root)
    build_api_flange("Flange_PumpDischarge", 0.30, 0.09, 0.09, 8, mat_steel, mat_chrome, None, (-0.54, 0.14, 0.98), parent=root)

    # Calibrated Sight-Glass Displacement Tank (animated fluid level)
    tank_grp = make_empty("DisplacementTank", (-1.08, -0.60, 0.20), parent=root)
    build_cylinder("TankBaseRim", 0.39, 0.39, 0.10, 28, mat_skid, (0, 0, 0.05), parent=tank_grp)
    build_cylinder("TankGlassBody", 0.34, 0.34, 1.62, 28, mat_glass, (0, 0, 0.90), parent=tank_grp, bevel_w=0.0)
    build_cylinder("TankTopRim", 0.39, 0.39, 0.10, 28, mat_skid, (0, 0, 1.74), parent=tank_grp)
    for k in range(6):
        build_revolved(f"TankGradRing_{k}", [(0.342, 0), (0.358, 0), (0.358, 0.020), (0.342, 0.020), (0.342, 0)], 28, mat_brass, location=(0, 0, 0.32 + k * 0.26), parent=tank_grp)
    build_cylinder("TankFluidLevel", 0.305, 0.305, 1.42, 24, mat_mud, (0, 0, 0.80), parent=tank_grp, bevel_w=0.0)

    # Secondary Reserve Mud Tank on rear-left
    build_cylinder("ReserveTank", 0.32, 0.32, 1.25, 24, mat_body, (-1.18, 0.62, 0.82), parent=root)
    build_cylinder("ReserveTankCap", 0.34, 0.34, 0.08, 24, mat_skid, (-1.18, 0.62, 1.46), parent=root)

    # Real Cement Operator Control Console facing front (-Y) right beside the pressure gauge!
    mat_run_led = make_mat("CementRunLedMat", (0.08, 0.85, 0.46), metallic=0.0, roughness=0.22, emission=(0.08, 0.90, 0.46, 1.2))
    mat_console_face = make_mat("ConsoleDarkFace", (0.08, 0.10, 0.12), metallic=0.0, roughness=0.55)
    cc = make_empty("CementControlConsole", (0.34, -0.82, 0.0), parent=root)
    build_box("ConsolePedestal", 0.42, 0.26, 0.90, mat_skid, (0, 0, 0.45), parent=cc, bevel_w=0.015)
    build_box("ConsoleBox", 0.78, 0.34, 0.36, mat_console_face, (0, -0.02, 1.06), parent=cc, bevel_w=0.02)
    build_box("ConsoleTrim", 0.82, 0.06, 0.40, mat_skid, (0, -0.17, 1.06), parent=cc, bevel_w=0.01)
    # Animated Pump Throttle Lever (gripped by Cementer!)
    build_cylinder("CementThrottleBoot", 0.044, 0.032, 0.055, 16, mat_skid, (0.0, -0.195, 1.06), (math.pi * 0.5, 0, 0), parent=cc)
    throt_piv = make_empty("CementThrottleLever", (0.0, -0.205, 1.06), parent=cc)
    build_cylinder("CementThrottleShaft", 0.014, 0.014, 0.18, 12, mat_chrome, (0, -0.09, 0), (math.pi * 0.5, 0, 0), parent=throt_piv, bevel_w=0.0)
    build_sphere("CementThrottleKnob", 0.036, 14, mat_iron, (0, -0.18, 0), parent=throt_piv)
    # E-Stop Mushroom Button + Green Run Status Light
    build_cylinder("CementEStop", 0.042, 0.042, 0.055, 14, mat_iron, (0.24, -0.21, 1.12), (math.pi * 0.5, 0, 0), parent=cc)
    build_sphere("CementRunLed", 0.026, 12, mat_run_led, (-0.24, -0.21, 1.12), parent=cc)

    # Fig. 1502 Treating Iron routed cleanly from fluid end around RIGHT-FRONT (+X) toward wellhead Manifold Rack!
    build_tube("TreatingIronLine", [(-0.54, 0.14, 0.42), (-0.54, -0.45, 0.32), (1.05, -0.45, 0.32), (1.42, -0.68, 0.62), (1.68, -0.72, 0.62)], 0.068, mat_iron, 14, parent=root)
    for ux, uy, uz in ((-0.54, -0.45, 0.32), (1.05, -0.45, 0.32), (1.68, -0.72, 0.62)):
        build_cylinder(f"HammerUnion_{ux}", 0.12, 0.12, 0.12, 6, mat_brass, (ux, uy, uz), (0, math.pi * 0.5, 0), parent=root, flat=True)

    # Analog Pressure Gauge Stand right beside operator console
    gstand = make_empty("PumpPressureGauge", (-0.42, -0.78, 1.16), parent=root)
    build_cylinder("GaugeStem", 0.030, 0.030, 0.42, 12, mat_steel, (0, 0, -0.21), parent=gstand)
    build_cylinder("GaugeBezel", 0.25, 0.25, 0.09, 32, mat_skid, (0, 0, 0.05), (math.pi * 0.5, 0, 0), parent=gstand)
    bm_d = bmesh.new()
    uv_l = bm_d.loops.layers.uv.new("UVMap")
    r_d = 0.215
    ring_v = [bm_d.verts.new((math.cos(2 * math.pi * s / 32) * r_d, 0, math.sin(2 * math.pi * s / 32) * r_d)) for s in range(32)]
    fd = bm_d.faces.new(ring_v)
    for lp in fd.loops:
        lp[uv_l].uv = (0.5 + lp.vert.co.x / (2 * r_d), 0.5 + lp.vert.co.z / (2 * r_d))
    link_obj("GaugeDialFace", finalize_bm("GaugeDialFace", bm_d), mat_face, (0, -0.052, 0.05), parent=gstand)
    needle_piv = make_empty("GaugeNeedle_Pump", (0, -0.070, 0.05), parent=gstand)
    build_box("GaugeNeedleBar", 0.016, 0.008, 0.155, mat_iron, (0, 0, 0.058), parent=needle_piv, bevel_w=0.002)

    setup_studio_render_and_export(scene, "lot_cement_unit.glb", "preview_cement_unit.png", (-2.9, -5.6, 2.7), (-0.2, 0.0, 0.90))


# ============================================================================
# Model 3: Stepped Geological Core Cutaway, Cement Sheath & Branching Fracture
# ============================================================================
def build_subsurface_shoe():
    scene = reset_scene()
    mat_shale = make_mat("StrataShale", (0.28, 0.29, 0.30), metallic=0.0, roughness=0.92)
    mat_marl = make_mat("StrataCaprockMarl", (0.42, 0.44, 0.40), metallic=0.0, roughness=0.88)
    mat_sand = make_mat("StrataSandstone", (0.64, 0.49, 0.32), metallic=0.0, roughness=0.88)
    mat_lime = make_mat("StrataLimestone", (0.52, 0.54, 0.51), metallic=0.0, roughness=0.84)
    mat_cement = make_mat("CementSheath", (0.68, 0.69, 0.66), metallic=0.0, roughness=0.82)
    mat_casing = make_mat("CasingSteel", (0.56, 0.60, 0.65), metallic=1.0, roughness=0.28)
    mat_shoe = make_mat("GuideShoeBrass", (0.86, 0.64, 0.18), metallic=1.0, roughness=0.22)
    mat_bit = make_mat("DrillBitSteel", (0.28, 0.31, 0.35), metallic=1.0, roughness=0.22)
    mat_cutter = make_mat("PDCCutter", (0.84, 0.26, 0.12), metallic=0.0, roughness=0.26, coat=0.4)
    mat_rathole = make_mat("RatHoleTealZone", (0.08, 0.58, 0.64), metallic=0.0, roughness=0.30, emission=(0.08, 0.66, 0.72, 0.75))
    mat_frac = make_mat("FractureWingGlow", (0.95, 0.40, 0.08), metallic=0.0, roughness=0.25, emission=(0.98, 0.45, 0.10, 2.8))

    root = make_empty("SubsurfaceShoeAssembly")

    def strata_ring(name, r_in, r_out, z0, z1, mat, start=-30, sweep=240, relief=0.055, seed=1.0):
        prof = [(r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1), (r_in, z0)]
        return build_revolved(name, prof, 40, mat, start_deg=start, sweep_deg=sweep, parent=root, cap_ends=True, rock_relief=relief, rock_seed=seed)

    # 4 Stepped Geological Formations with Organic Rock Relief
    strata_ring("Strata_TestFormationMain", 0.42, 2.38, -1.75, 0.05, mat_lime, relief=0.065, seed=1.2)
    strata_ring("Strata_SandstoneMid", 0.62, 2.26, 0.05, 1.05, mat_sand, relief=0.075, seed=3.7)
    strata_ring("Strata_CaprockMarl", 0.62, 2.18, 1.05, 1.85, mat_marl, relief=0.045, seed=5.3)
    strata_ring("Strata_ShaleUpper", 0.62, 2.32, 1.85, 2.75, mat_shale, relief=0.055, seed=7.1)

    cover = make_empty("ShoeCutawayCover", parent=root)
    strata_ring("Cover_Lime", 0.42, 2.38, -1.75, 0.05, mat_lime, start=210, sweep=120, relief=0.065, seed=1.2).parent = cover
    strata_ring("Cover_Sand", 0.62, 2.26, 0.05, 1.05, mat_sand, start=210, sweep=120, relief=0.075, seed=3.7).parent = cover
    strata_ring("Cover_Marl", 0.62, 2.18, 1.05, 1.85, mat_marl, start=210, sweep=120, relief=0.045, seed=5.3).parent = cover
    strata_ring("Cover_Shale", 0.62, 2.32, 1.85, 2.75, mat_shale, start=210, sweep=120, relief=0.055, seed=7.1).parent = cover

    # Cement Sheath, 9-5/8" Casing, BTC Coupling, Float Collar & Guide Shoe
    strata_ring("CementSheath", 0.45, 0.62, 0.05, 2.75, mat_cement, start=-30, sweep=240, relief=0.015, seed=9.0)
    build_revolved("CasingString", [(0.36, 0.25), (0.445, 0.25), (0.445, 2.75), (0.36, 2.75), (0.36, 0.25)], 32, mat_casing, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("CasingBTCCoupling", [(0.445, 1.48), (0.495, 1.48), (0.495, 1.76), (0.445, 1.76), (0.445, 1.48)], 32, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("FloatCollar", [(0.26, 0.92), (0.36, 0.92), (0.36, 1.12), (0.26, 1.12), (0.26, 0.92)], 28, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("CasingShoe", [(0.32, 0.0), (0.48, 0.06), (0.47, 0.30), (0.36, 0.30), (0.32, 0.0)], 32, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("OpenHoleRatHoleWall", [(0.38, -0.98), (0.42, -0.98), (0.42, 0.0), (0.38, 0.0), (0.38, -0.98)], 32, mat_rathole, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    # Crisp 3D collar rings framing the exact 3–5 m open-hole LOT test zone below the casing shoe
    build_revolved("TestZoneTopRing", [(0.42, -0.02), (0.50, -0.02), (0.50, 0.03), (0.42, 0.03), (0.42, -0.02)], 32, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)
    build_revolved("TestZoneBotRing", [(0.42, -1.00), (0.50, -1.00), (0.50, -0.95), (0.42, -0.95), (0.42, -1.00)], 32, mat_shoe, start_deg=-30, sweep_deg=240, parent=root, cap_ends=True)

    # 5-blade PDC Drill Bit with tungsten cutters
    bit_grp = make_empty("DrillBitAssembly", (0, 0, 0.58), parent=root)
    build_cylinder("DrillpipeLower", 0.11, 0.11, 2.45, 22, mat_casing, (0, 0, 1.30), parent=bit_grp, bevel_w=0.0)
    build_cylinder("BitShank", 0.14, 0.24, 0.22, 18, mat_bit, (0, 0, 0.08), parent=bit_grp)
    for b in range(5):
        ang = 2 * math.pi * b / 5
        build_box(f"BitBlade_{b}", 0.20, 0.055, 0.22, mat_shoe, (math.cos(ang) * 0.14, math.sin(ang) * 0.14, -0.05), (0, 0, ang), parent=bit_grp, bevel_w=0.008)
        for cz in (-0.11, -0.04, 0.03):
            build_cylinder(f"PDCCutter_{b}_{cz}", 0.022, 0.022, 0.04, 10, mat_cutter, (math.cos(ang) * 0.21, math.sin(ang) * 0.21, cz), (0, math.pi * 0.5, ang), parent=bit_grp, bevel_w=0.0)

    # 4 Jagged Multi-Segment Branching Hydraulic Fracture Wings
    for idx, deg in enumerate((25, 115, 205, 295)):
        fpiv = make_empty(f"FractureWing_{idx}", (0, 0, -0.46), (0, 0, math.radians(deg)), parent=root)
        bm = bmesh.new()
        stations = [
            (0.36, 0.0, 0.036, 0.24),
            (0.72, 0.04, 0.028, 0.19),
            (1.12, -0.05, 0.018, 0.14),
            (1.52, 0.03, 0.011, 0.09),
            (1.88, -0.01, 0.004, 0.035),
        ]
        rings = []
        for x, y_off, half_t, half_h in stations:
            rings.append([
                bm.verts.new((x, y_off - half_t, -half_h)),
                bm.verts.new((x, y_off + half_t, -half_h)),
                bm.verts.new((x, y_off + half_t, half_h)),
                bm.verts.new((x, y_off - half_t, half_h)),
            ])
        for si in range(len(rings) - 1):
            a, b = rings[si], rings[si + 1]
            for j in range(4):
                jn = (j + 1) % 4
                bm.faces.new((a[j], a[jn], b[jn], b[j]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        link_obj(f"FractureMesh_{idx}", finalize_bm(f"FractureMesh_{idx}", bm), mat_frac, parent=fpiv)

    setup_studio_render_and_export(
        scene,
        "lot_subsurface_shoe.glb",
        "preview_subsurface_shoe.png",
        (0.2, -6.6, 1.45),
        (0.0, 0.0, 0.25),
        hide_preview_names={"ShoeCutawayCover", "Cover_Lime", "Cover_Sand", "Cover_Marl", "Cover_Shale"},
    )


# ============================================================================
# Model 4: Natural-Proportioned Working Oilfield Engineers (Seamless Shoulders)
# ============================================================================
def build_realistic_engineer(root, name, offset_x, suit_rgba, helmet_rgba, mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair, add_clipboard=False):
    mat_suit = make_mat(f"Suit_{name}", suit_rgba, metallic=0.0, roughness=0.80, sheen=0.35)
    mat_hat = make_mat(f"Helmet_{name}", helmet_rgba, metallic=0.0, roughness=0.22, coat=0.60)
    mat_glove = make_mat(f"Glove_{name}", (0.34, 0.23, 0.14), metallic=0.0, roughness=0.72)

    char = make_empty(name, (offset_x, 0, 0), parent=root)

    # Legs overlapping deeply inside pelvis + knee pads + rugged boots
    for side, sx in (("L", -0.102), ("R", 0.102)):
        leg_slices = [
            (0.08, 0.056, 0.060, sx, 0.0),
            (0.26, 0.068, 0.072, sx, -0.004),
            (0.45, 0.075, 0.076, sx, 0.004),
            (0.65, 0.094, 0.096, sx, 0.0),
            (0.88, 0.108, 0.108, sx * 0.86, 0.0),
        ]
        build_lofted_ellipse(f"{name}_Leg_{side}", leg_slices, mat_suit, segs=18, parent=char, subsurf_lvl=1)
        build_cylinder(f"{name}_LegStripe_{side}", 0.079, 0.079, 0.040, 18, mat_vest, (sx, 0, 0.30), parent=char, bevel_w=0.0)
        # Reinforced Knee Pad patch
        build_box(f"{name}_KneePad_{side}", 0.09, 0.032, 0.11, mat_belt, (sx, -0.070, 0.45), parent=char, bevel_w=0.01)
        boot_slices = [
            (0.012, 0.064, 0.128, sx, -0.044),
            (0.064, 0.066, 0.130, sx, -0.038),
            (0.150, 0.062, 0.074, sx, 0.0),
        ]
        build_lofted_ellipse(f"{name}_Boot_{side}", boot_slices, mat_boot, segs=16, parent=char, subsurf_lvl=1)

    # Solid Pelvis Bridge
    build_lofted_ellipse(
        f"{name}_Pelvis",
        [(0.66, 0.155, 0.098, 0, 0), (0.76, 0.184, 0.118, 0, 0), (0.90, 0.182, 0.116, 0, 0)],
        mat_suit,
        segs=20,
        parent=char,
        subsurf_lvl=1,
    )

    # Athletic Torso with smooth sloping deltoid shoulders (NO ball-joint pegs!)
    torso = make_empty(f"{name}_Torso", (0, 0, 0.78), parent=char)
    torso_slices = [
        (0.00, 0.175, 0.112, 0, 0),
        (0.12, 0.166, 0.108, 0, 0),
        (0.28, 0.194, 0.124, 0, -0.006),
        (0.45, 0.232, 0.136, 0, -0.008),
        (0.54, 0.214, 0.120, 0, -0.004),
        (0.59, 0.135, 0.096, 0, 0),
        (0.62, 0.095, 0.088, 0, 0),
    ]
    build_lofted_ellipse(f"{name}_Chest", torso_slices, mat_suit, segs=22, parent=torso, subsurf_lvl=1)
    # Dual Coverall Chest Pockets + Zipper Placket
    build_box(f"{name}_Placket", 0.028, 0.018, 0.44, mat_belt, (0, -0.130, 0.36), parent=torso, bevel_w=0.004)
    for pkx in (-0.095, 0.095):
        build_box(f"{name}_Pocket_{pkx}", 0.082, 0.018, 0.092, mat_suit, (pkx, -0.126, 0.39), parent=torso, bevel_w=0.005)
    # Heavy leather tool belt, silver buckle & clip radio
    build_lofted_ellipse(f"{name}_Belt", [(0.08, 0.176, 0.116, 0, 0), (0.132, 0.174, 0.114, 0, 0)], mat_belt, segs=20, parent=torso, subsurf_lvl=0)
    build_box(f"{name}_Buckle", 0.072, 0.024, 0.052, mat_visor, (0, -0.118, 0.106), parent=torso, bevel_w=0.006)
    build_box(f"{name}_RadioClip", 0.054, 0.036, 0.115, mat_boot, (0.186, -0.038, 0.148), parent=torso, bevel_w=0.008)
    build_cylinder(f"{name}_RadioAnt", 0.006, 0.004, 0.14, 8, mat_belt, (0.20, -0.04, 0.26), parent=torso, bevel_w=0.0)
    # Stitched Hi-Vis double chest stripes
    for sz in (0.27, 0.41):
        build_lofted_ellipse(f"{name}_Stripe_{sz}", [(sz, 0.232 if sz > 0.35 else 0.202, 0.140 if sz > 0.35 else 0.128, 0, -0.007), (sz + 0.042, 0.234 if sz > 0.35 else 0.208, 0.141 if sz > 0.35 else 0.131, 0, -0.007)], mat_vest, segs=22, parent=torso, subsurf_lvl=0)
    build_cylinder(f"{name}_Collar", 0.098, 0.088, 0.06, 18, mat_suit, (0, 0, 0.61), parent=torso, bevel_w=0.006)

    # Neck, Sculpted Head, Hair, ANSI Glasses & Ribbed MSA Hard Hat
    head = make_empty(f"{name}_Head", (0, 0, 0.64), parent=torso)
    build_cylinder(f"{name}_Neck", 0.058, 0.054, 0.09, 14, mat_skin, (0, 0, 0.02), parent=head, bevel_w=0.0)
    head_slices = [
        (0.055, 0.064, 0.078, 0, -0.015),
        (0.115, 0.094, 0.106, 0, -0.010),
        (0.175, 0.104, 0.118, 0, -0.002),
        (0.245, 0.096, 0.108, 0, 0.008),
        (0.282, 0.056, 0.064, 0, 0.010),
    ]
    build_lofted_ellipse(f"{name}_Skull", head_slices, mat_skin, segs=18, parent=head, subsurf_lvl=1)
    build_sphere(f"{name}_Nose", 0.021, 10, mat_skin, (0, -0.112, 0.140), scale=(0.75, 1.15, 1.25), parent=head)
    for esx in (-0.102, 0.102):
        build_sphere(f"{name}_Ear_{esx}", 0.023, 10, mat_skin, (esx, 0.008, 0.148), scale=(0.45, 0.8, 1.15), parent=head)
    build_sphere(f"{name}_HairBack", 0.098, 14, mat_hair, (0, 0.032, 0.168), scale=(1.0, 0.92, 0.82), parent=head)
    build_lofted_ellipse(f"{name}_Goggles", [(0.156, 0.108, 0.118, 0, -0.014), (0.194, 0.108, 0.118, 0, -0.014)], mat_visor, segs=18, parent=head, subsurf_lvl=0)
    hat_prof = [(0.128, 0.198), (0.132, 0.222), (0.124, 0.278), (0.092, 0.318), (0.042, 0.338), (0.0, 0.344)]
    build_revolved(f"{name}_HardHat", hat_prof, 24, mat_hat, parent=head)
    build_box(f"{name}_HatRidge", 0.032, 0.21, 0.026, mat_hat, (0, 0.0, 0.334), parent=head, bevel_w=0.008)
    build_box(f"{name}_HatBrim", 0.17, 0.12, 0.020, mat_hat, (0, -0.142, 0.205), (math.radians(8), 0, 0), parent=head, bevel_w=0.008)

    # Seamless Natural Arms with overlapping elbow sleeve bridge (ZERO doll pinched joints when bent!)
    for side, sx in (("LeftArm", -0.240), ("RightArm", 0.240)):
        arm_rot = (math.radians(4), math.radians(5 if sx < 0 else -5), 0)
        arm = make_empty(f"{name}_{side}", (sx, 0.0, 0.50), arm_rot, parent=torso)
        # Upper sleeve overlaps smoothly inward into chest shoulder and down past elbow pivot
        upper_slices = [
            (-0.305, 0.052, 0.054, 0.0, 0.0),
            (-0.22, 0.055, 0.058, 0.0, 0.0),
            (-0.12, 0.060, 0.062, 0.0, 0.0),
            (-0.01, 0.066, 0.068, 0.012 if sx < 0 else -0.012, 0.0),
            (0.055, 0.054, 0.058, 0.052 if sx < 0 else -0.052, 0.0),
        ]
        build_lofted_ellipse(f"{name}_{side}_Upper", upper_slices, mat_suit, segs=16, parent=arm, subsurf_lvl=1)
        fore_rot = (math.radians(-48), 0, 0) if (add_clipboard and side == "LeftArm") else (math.radians(-16), 0, 0)
        fore = make_empty(f"{name}_{side}Fore", (0, 0, -0.27), fore_rot, parent=arm)
        # Smooth continuous elbow sleeve cap hides bend seam completely!
        build_sphere(f"{name}_{side}_ElbowCap", 0.056, 14, mat_suit, (0, 0, 0), scale=(1.0, 1.0, 1.05), parent=fore)
        lower_slices = [
            (-0.265, 0.042, 0.044, 0, 0),
            (-0.13, 0.049, 0.051, 0, 0),
            (0.055, 0.054, 0.056, 0, 0),
        ]
        build_lofted_ellipse(f"{name}_{side}_Lower", lower_slices, mat_suit, segs=16, parent=fore, subsurf_lvl=1)
        build_sphere(f"{name}_{side}_Hand", 0.047, 12, mat_glove, (0, -0.008, -0.295), scale=(0.82, 0.65, 1.18), parent=fore)
        build_sphere(f"{name}_{side}_Thumb", 0.019, 8, mat_glove, (0.032 if sx < 0 else -0.032, -0.020, -0.280), scale=(0.75, 0.75, 1.35), parent=fore)

        if add_clipboard and side == "LeftArm":
            build_box(f"{name}_Clipboard", 0.22, 0.016, 0.29, mat_visor, (0.04, -0.09, -0.31), (math.radians(-46), 0, math.radians(12)), parent=fore, bevel_w=0.004)
            build_box(f"{name}_ClipSheet", 0.19, 0.010, 0.25, make_mat("PaperSheet", (0.95, 0.95, 0.92), 0.0, 0.9), (0.04, -0.098, -0.31), (math.radians(-46), 0, math.radians(12)), parent=fore, bevel_w=0.002)

    return char


def build_crew_characters():
    scene = reset_scene()
    mat_skin = make_mat("CrewSkin", (0.76, 0.56, 0.42), metallic=0.0, roughness=0.60)
    mat_boot = make_mat("CrewLeatherBoot", (0.14, 0.10, 0.08), metallic=0.0, roughness=0.64)
    mat_belt = make_mat("CrewBelt", (0.09, 0.09, 0.10), metallic=0.0, roughness=0.52)
    mat_hair = make_mat("CrewHair", (0.12, 0.09, 0.07), metallic=0.0, roughness=0.84)
    mat_vest = make_mat("ReflectiveStripe", (0.90, 0.92, 0.36), metallic=0.0, roughness=0.30, emission=(0.90, 0.92, 0.36, 0.20))
    mat_visor = make_mat("SafetyGlasses", (0.18, 0.28, 0.36), metallic=1.0, roughness=0.14)

    root = make_empty("CrewCollection")
    # Authentic muted FRC oilfield uniforms (no neon plastic!)
    build_realistic_engineer(root, "Crew_Driller", -1.95, (0.11, 0.21, 0.36), (0.88, 0.62, 0.10), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair)
    build_realistic_engineer(root, "Crew_Roughneck", -0.65, (0.12, 0.30, 0.27), (0.12, 0.56, 0.34), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair)
    build_realistic_engineer(root, "Crew_Cementer", 0.65, (0.14, 0.31, 0.43), (0.14, 0.54, 0.72), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair)
    build_realistic_engineer(root, "Crew_CompanyMan", 1.95, (0.68, 0.28, 0.10), (0.94, 0.94, 0.95), mat_skin, mat_boot, mat_vest, mat_visor, mat_belt, mat_hair, add_clipboard=True)

    setup_studio_render_and_export(scene, "lot_crew_characters.glb", "preview_crew_characters.png", (0.0, -5.2, 1.85), (0.0, 0.0, 0.95))


if __name__ == "__main__":
    build_wellhead_bop()
    build_cement_unit()
    build_subsurface_shoe()
    build_crew_characters()
    print("ALL 4 V4.0 REALISTIC LOT 3D MODELS EXPORTED AND RENDERED.")
