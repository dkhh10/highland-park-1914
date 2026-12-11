"""Eevee close-ups of background-layer assets (machinery pass five): workpieces, the motor-testing
block and the far level of the machines, from the raw exports of build_background.py.

    blender -b --factory-startup -P world/blender/render_bg_parts.py -- <out_dir> [--samples 16]

Writes <out_dir>/parts_workpieces.png (each workpiece at lod1, the level the background layer draws
nearest, beside its lod0), parts_test_block.png (lod0 and lod1) and parts_far_level.png (each far-hall
machine at lod1 and lod2 side by side). Light is a plain sky and one sun with the exported factor
materials: form, proportion and material separation only, not the runtime look.
"""
import math
import os
import re
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_paths as BP  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(ARGS[0]) if ARGS else os.path.join(ROOT, "renders", "dev", "mach", "pass5")
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 16
FT = 0.3048


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    sc = bpy.context.scene
    # Workbench, material colours, studio light, cavity and shadow: form and material separation
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_cavity = True
    sh.show_shadows = True
    sh.show_specular_highlight = True
    sc.render.film_transparent = False
    sc.display.render_aa = "16"
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.57, 0.6, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    sc.world = w
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35))
    sc.collection.objects.link(sun)
    # a mid-grey floor (the bench top colour does not matter here)
    bpy.ops.mesh.primitive_plane_add(size=60)
    fl = bpy.context.object
    m = bpy.data.materials.new("floor")
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.18, 0.17, 0.16, 1)
    fl.data.materials.append(m)


def load(aid, lod, at):
    """Imports the raw export and keeps one LOD level, moved to `at` (metres)."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=raw(aid))
    new = [o for o in bpy.data.objects if o not in before]
    keep = [o for o in new if re.sub(r"\.\d{3}$", "", o.name).endswith(f"_lod{lod}")]
    roots = [o for o in new if o.parent is None]
    for r in roots:
        r.location = Vector(at)
    for o in new:
        if o not in keep and o.type == "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    for o in keep:
        print(f"[parts]   {o.name} at {tuple(round(v, 3) for v in o.matrix_world.translation)} dims {tuple(round(v, 3) for v in o.dimensions)} hidden {o.hide_get()} {o.hide_render}")
    return keep


def camera(loc, target, lens=50):
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = lens
    cam.data.clip_start = 0.02
    cam.location = Vector(loc)
    d = Vector(target) - Vector(loc)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam


def shot(name):
    os.makedirs(OUT, exist_ok=True)
    sc = bpy.context.scene
    print(f"[parts] {name}: {len(sc.objects)} objects, camera {sc.camera.location[:]} {sc.camera.rotation_euler[:]}")
    bpy.context.scene.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)
    print(f"[parts] wrote {os.path.join(OUT, name)}")


def raw(aid):
    return os.path.join(BP.raw_dir(ROOT, aid.split(".")[0]), f"{aid}.glb")


# 1. workpieces: lod1 (front row) and lod0 (back row), 0.45 m apart
reset()
W = ["prop.bg.wip.piston_rod", "prop.bg.wip.rod_parts", "prop.bg.wip.main_caps", "prop.bg.wip.drill_jig", "prop.bg.wip.mill_work"]
for i, aid in enumerate(W):
    load(aid, 1, (i * 0.45, 0.0, 0.0))
    load(aid, 0, (i * 0.45, 0.45, 0.0))
camera((0.9, -0.95, 0.75), (0.9, 0.2, 0.0), lens=45)
shot("parts_workpieces.png")

# 1b. the cylinder casting with its crankshaft (lod1) and a bench row piece of the piston bench
reset()
load("prop.bg.wip.cylinder_block", 1, (0, 0, 0))
load("prop.bg.wip.cylinder_block", 0, (0.9, 0, 0))
camera((0.45, -1.6, 1.3), (0.45, 0, 0.2), lens=45)
shot("parts_cylinder_block.png")

# 2. the motor-testing block, lod0 and lod1
reset()
load("mach.bg.motor_test_block", 0, (0, 0, 0))
load("mach.bg.motor_test_block", 1, (0, 3.0, 0))
camera((3.2, -4.2, 2.2), (0.0, 1.0, 0.8), lens=35)
shot("parts_test_block.png")

# 3. far level: lod1 (front) against lod2 (back) of the far-hall machines and props
reset()
F = ["mach.bg.lathe", "mach.bg.drill_press", "mach.bg.miller", "prop.bg.bench_motor", "prop.bg.rack_stock", "mach.bg.motor_test_block"]
for i, aid in enumerate(F):
    load(aid, 1, (i * 3.4, 0.0, 0.0))
    load(aid, 2, (i * 3.4, 3.4, 0.0))
camera((8.5, -14.0, 6.0), (8.5, 1.7, 0.6), lens=35)
shot("parts_far_level.png")
