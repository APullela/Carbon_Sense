"""The photo studio. Every object on the site is modeled here in code and photographed from straight above with Blender's renderer.

An object lies on a table at z = 0. The camera looks straight down. Each object gives two pictures: the thing itself, and only its shadow.
The page lays them on top of each other, so it can lift the thing off its shadow when you point at it.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

BRICK, GREEN, YELLOW, INK, PAPER = "#CF4C22", "#2E7F5E", "#F7C435", "#171B1D", "#FFFFFF"


def rgb(h):
    v = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v) + (1,)


def start(samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    # The graphics chip is faster, but the first time it needs many minutes to get ready. STUDIO=gpu uses it.
    if os.environ.get("STUDIO") == "gpu":
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "METAL"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "METAL"
        s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 10
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    # The room: an even, soft light from everywhere.
    n, l = w.node_tree.nodes, w.node_tree.links
    c, sep = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ")
    mix, ramp = n.new("ShaderNodeMath"), n.new("ShaderNodeValToRGB")
    mix.operation = "MULTIPLY_ADD"
    mix.inputs[1].default_value, mix.inputs[2].default_value = 0.5, 0.5
    l.new(c.outputs["Generated"], sep.inputs[0])
    l.new(sep.outputs["Y"], mix.inputs[0])
    l.new(mix.outputs[0], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = (0.7, 0.72, 0.75, 1)
    ramp.color_ramp.elements[1].color = (0.95, 0.97, 1, 1)
    l.new(ramp.outputs[0], n["Background"].inputs[0])
    n["Background"].inputs[1].default_value = 0.52
    # One small lamp, so every shadow has one clear edge.
    light("key", (-6, 8, 15), 0.7, 2500)
    return s


def light(name, at, size, power, shape=None):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = power
    d.size = size
    if shape:
        d.shape = "RECTANGLE"
        d.size, d.size_y = shape
    o = bpy.data.objects.new(name, d)
    o.location = at
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    return o


def mat(name, color, rough=0.28, metal=0.0, coat=0.0, glow=0.0, clear=0.0, bump=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.06
    b.inputs["Transmission Weight"].default_value = clear
    if glow:
        b.inputs["Emission Color"].default_value = rgb(color)
        b.inputs["Emission Strength"].default_value = glow
    if bump:
        n, l = m.node_tree.nodes, m.node_tree.links
        t, k = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
        t.inputs["Scale"].default_value = 90
        k.inputs["Strength"].default_value = bump
        l.new(t.outputs[0], k.inputs["Height"])
        l.new(k.outputs[0], b.inputs["Normal"])
    return m


def put(o, m, smooth=True, bevel=0.0, seg=4, sub=0):
    if m:
        o.data.materials.clear()
        o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, seg, "ANGLE"
        b.angle_limit = math.radians(38)
        b.harden_normals = True
    if sub:
        x = o.modifiers.new("s", "SUBSURF")
        x.levels = x.render_levels = sub
    if smooth and hasattr(o.data, "polygons"):
        for f in o.data.polygons:
            f.use_smooth = True
    return o


def box(size, at, m, bevel=0.05, seg=5, turn=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, turn))
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return put(o, m, True, bevel, seg)


def slab(w, h, d, r, at, m, bevel=0.04, turn=0.0, seg=5):
    """A plate with round corners, `d` thick, lying at `at` (its underside)."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(17):
            a = math.radians(a0 + i * 90 / 16)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return poly(pts, d, at, m, bevel, turn, seg)


def poly(pts, d, at, m, bevel=0.04, turn=0.0, seg=5):
    me = bpy.data.meshes.new("p")
    n = len(pts)
    v = [(x, y, 0) for x, y in pts] + [(x, y, d) for x, y in pts]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me.from_pydata(v, [], f)
    o = bpy.data.objects.new("p", me)
    o.location, o.rotation_euler = at, (0, 0, turn)
    bpy.context.collection.objects.link(o)
    return put(o, m, True, bevel, seg)


def disk(r, d, at, m, bevel=0.03, seg=5, sides=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=sides, location=(at[0], at[1], at[2] + d / 2))
    return put(bpy.context.object, m, True, bevel, seg)


def ring(R, r, at, m, squash=1.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=160, minor_segments=28, location=at)
    o = bpy.context.object
    o.scale.z = squash
    return put(o, m)


def ball(r, at, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=64, ring_count=32, location=at)
    o = bpy.context.object
    o.scale = scale
    return put(o, m)


def tube(pts, r, m, closed=False, smooth=True):
    c = bpy.data.curves.new("t", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = "3D", r, 8, True
    c.resolution_u = 24
    if smooth:
        s = c.splines.new("BEZIER")
        s.bezier_points.add(len(pts) - 1)
        for b, p in zip(s.bezier_points, pts):
            b.co = p
            b.handle_left_type = b.handle_right_type = "AUTO"
    else:
        s = c.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for b, p in zip(s.points, pts):
            b.co = (*p, 1)
    s.use_cyclic_u = closed
    o = bpy.data.objects.new("t", c)
    o.data.materials.append(m)
    bpy.context.collection.objects.link(o)
    return o


def cap(a, b, r, m, ends=True):
    """A rod with round ends from a to b."""
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, vertices=40, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    put(o, m)
    if ends:
        ball(r, a, m)
        ball(r, b, m)
    return o


def shoot(name, wide, px, out, high=None, shadow=True, table=PAPER, tilt=(0, 0), focus=(0, 0, 0)):
    """Photographs a square (or `wide` by `high`) of the table, `px` dots wide."""
    s = bpy.context.scene
    high = high or wide
    cam = bpy.data.objects.get("cam")
    if not cam:
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        bpy.context.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(wide, high)
    d = Vector((math.sin(tilt[0]) * math.cos(tilt[1]), -math.sin(tilt[1]), math.cos(tilt[0]) * math.cos(tilt[1])))
    cam.location = Vector(focus) + d * 30
    cam.rotation_euler = (tilt[1], tilt[0], 0)
    s.camera = cam
    s.render.resolution_x, s.render.resolution_y = px, round(px * high / wide)
    things = [o for o in bpy.context.scene.objects if o.type in ("MESH", "CURVE", "FONT") and o.name != "table"]
    t = bpy.data.objects.get("table")
    if not t:
        bpy.ops.mesh.primitive_plane_add(size=60)
        t = bpy.context.object
        t.name = "table"
        t.data.materials.append(mat("table", table, 0.9))
    # The thing: the table is there to throw light back up, but not in the picture.
    t.visible_camera, t.is_shadow_catcher = False, False
    for o in things:
        o.visible_camera = True
    s.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)
    if shadow:
        t.visible_camera, t.is_shadow_catcher = True, True
        for o in things:
            o.visible_camera = False
        keep = s.cycles.samples
        s.cycles.samples = max(48, keep // 2)
        s.render.filepath = os.path.join(out, name + "-shadow.png")
        bpy.ops.render.render(write_still=True)
        s.cycles.samples = keep
        for o in things:
            o.visible_camera = True


def clear():
    for o in list(bpy.context.scene.objects):
        if o.type in ("MESH", "CURVE", "FONT") and o.name != "table":
            bpy.data.objects.remove(o, do_unlink=True)
