"""Flat-lit (Workbench) dev views of the slice 2 chassis-line assets.

    blender -b --factory-startup -P world/blender/render_chassis_views.py -- [--only <id-prefix>] [--no-sheets] [--no-line]

Reads the raw exports of world/blender/build_chassis.py (build/assets/<class>/<id>.glb), shows lod0
only, and writes into renders/dev/mach/slice2/:

    <id>.png              four views per asset: three-quarter, front (+X towards the camera), side
                          (left, +Y in Blender), top; a 1 ft grid on the ground plane
    line_segment_*.png    one assembled line-2 segment (idler, rail bays, chain, the seven chassis
                          stages on the rails, roller frames and starter, tank platform, hoist
                          rails, radiator platform, wheel rack, motor truck), placed by the assets'
                          own sockets

Form and proportion only: Workbench studio light and the factor-only placeholder colours; no
lighting is judged. No reference photograph is read. The committed copies are JPEG (quality 82,
converted after the run with macOS sips) to keep the repository small.
"""

import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_paths as BP  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "renders", "dev", "mach", "slice2")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
FT = 0.3048
IN = 0.0254


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)


def setup(w, h):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_cavity = True
    sh.cavity_type = "WORLD"
    sh.show_object_outline = True
    sh.show_shadows = False
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"
    if sc.world is None:
        sc.world = bpy.data.worlds.new("w")
    sc.world.color = (0.78, 0.78, 0.76)


_cache = {}


def load(aid):
    """Import the raw glb once; return the imported root (other objects hidden: lod1/2, pick)."""
    cls = aid.split(".")[0]
    path = BP.raw_glb(REPO, aid)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    root = [o for o in new if o.parent is None][0]
    for o in new:
        if o.type == "MESH" and (not o.name.split(".")[0].endswith("_lod0") and "_lod0" not in o.name):
            o.hide_render = True
            o.hide_viewport = True
        if o.type == "MESH" and o.name.endswith("_pick"):
            o.hide_render = True
    return root, new


def sockets(root):
    out = {}
    for o in root.children_recursive:
        if "_socket_" in o.name and o.type == "EMPTY":
            out[o.name.split("_socket_")[1].split(".")[0]] = o.matrix_world.copy()
    return out


def place(aid, mtx):
    root, new = load(aid)
    root.matrix_world = mtx @ root.matrix_world
    bpy.context.view_layer.update()
    return root


def ground(cx, cy, sx, sy, grid=True):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(cx, cy, -0.002))
    p = bpy.context.active_object
    p.scale = (sx, sy, 1)
    m = bpy.data.materials.new("ground")
    m.diffuse_color = (0.55, 0.55, 0.53, 1)
    p.data.materials.append(m)
    if grid:
        bm = bpy.data.materials.new("grid")
        bm.diffuse_color = (0.35, 0.35, 0.34, 1)
        n = int(sx / FT) + 1
        for k in range(n):
            x = cx - sx / 2 + k * FT
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, cy, 0))
            o = bpy.context.active_object
            o.scale = (0.004, sy, 0.001)
            o.data.materials.append(bm)
        n = int(sy / FT) + 1
        for k in range(n):
            y = cy - sy / 2 + k * FT
            bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, y, 0))
            o = bpy.context.active_object
            o.scale = (sx, 0.004, 0.001)
            o.data.materials.append(bm)


def camera(loc, target, ortho=None, lens=35.0):
    cd = bpy.data.cameras.new("cam")
    if ortho:
        cd.type = "ORTHO"
        cd.ortho_scale = ortho
    else:
        cd.lens = lens
    cd.clip_end = 500
    co = bpy.data.objects.new("cam", cd)
    bpy.context.scene.collection.objects.link(co)
    co.location = loc
    d = Vector(target) - Vector(loc)
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = co
    return co


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def read_png(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(img)
    return a


def write_png(a, path):
    h, w = a.shape[:2]
    img = bpy.data.images.new("out", w, h, alpha=True)
    img.pixels[:] = a.ravel()
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def bbox_world(objs):
    pts = []
    for o in objs:
        if o.type != "MESH" or o.hide_render:
            continue
        for c in o.bound_box:
            pts.append(o.matrix_world @ Vector(c))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def sheet(aid):
    reset()
    W, H = 640, 480
    setup(W, H)
    root, new = load(aid)
    bpy.context.view_layer.update()
    lo, hi = bbox_world(new)
    c = (lo + hi) / 2
    size = hi - lo
    span = max(size.x, size.y, size.z, 0.3)
    ground(c.x, c.y, max(size.x, 0.6) + 0.6, max(size.y, 0.6) + 0.6, grid=span < 15)
    tiles = []
    tmp = os.path.join(REPO, "build", "mach_s2", "tile.png")
    views = [
        ("persp", c + Vector((1.1, -1.5, 0.9)) * span * 1.15, None),
        ("front", c + Vector((span * 3, 0, 0)), max(size.y, size.z) * 1.25),
        ("side", c + Vector((0, span * 3, 0)), max(size.x, size.z) * 1.25),
        ("top", c + Vector((0, 0, span * 3)), max(size.x, size.y) * 1.25),
    ]
    for name, loc, ortho in views:
        for o in list(bpy.data.objects):
            if o.type == "CAMERA":
                bpy.data.objects.remove(o, do_unlink=True)
        cam = camera(tuple(loc), tuple(c), ortho=ortho, lens=40.0)
        if name == "top":
            cam.rotation_euler = (0, 0, 0)
        shoot(tmp)
        tiles.append(read_png(tmp))
    top = np.concatenate([tiles[0], tiles[1]], axis=1)
    bot = np.concatenate([tiles[2], tiles[3]], axis=1)
    write_png(np.concatenate([bot, top], axis=0), os.path.join(OUT, aid + ".png"))
    os.remove(tmp)


def line_segment():
    """Line 2, 96 ft of the line with each chassis stage on it, then the starter section."""
    reset()
    setup(1920, 1080)
    H = 26.75 * IN
    bay = 96 * IN
    # rails: idler at x = 0 (south end), bays from 48 in onwards
    place("mach.chassis.idler.l2", Matrix.Identity(4))
    n_bays = 19
    for k in range(n_bays):
        x = 48 * IN + bay / 2 + k * bay
        place("mach.chassis.rail_bay.l2", Matrix.Translation((x, 0, 0)))
        r = place("mach.chassis.chain.segment", Matrix.Translation((x, 0, H - 0.75 * IN)))
    x_end = 48 * IN + n_bays * bay + 48 * IN
    place("mach.chassis.drive.l2", Matrix.Translation((x_end, 0, 0)))
    # chassis stages on the rails, 13 ft apart (a display spacing, not a sourced one)
    stages = ["frame", "brackets", "springs", "axles", "front_guards", "tank", "motor", "dash", "muffler", "pans", "wheels", "radiator"]
    for k, st in enumerate(stages):
        x = 10 * FT + k * 12 * FT
        place("part.chassis." + st, Matrix.Translation((x, 0, H)))
    # roller frames past the drive and the starter
    x0 = x_end + 30 * IN
    for k in range(3):
        place("mach.chassis.roller_frame.l2", Matrix.Translation((x0 + bay / 2 + k * bay, 0, 0)))
    xs = x0 + 3 * bay + 96 * IN + 0.2
    place("mach.chassis.starter.l2", Matrix.Translation((xs, 0, 0)) @ Matrix.Rotation(math.pi, 4, "Z"))
    # one finished chassis on the roller frames, one on the starter
    place("part.chassis.radiator", Matrix.Translation((x0 + 1.5 * bay, 0, (26.75 - 13.5) * IN + 13.5 * IN)))
    place("part.chassis.radiator", Matrix.Translation((xs + 50 * IN, 0, 13.5 * IN + 0.5 * IN)))
    # tank platform across the line at 54 ft (two deck sections, bents either side)
    xt = 54 * FT
    for k, dy in enumerate((-60 * IN, 60 * IN)):
        deck = place("mach.chassis.platform.deck", Matrix.Translation((xt, dy, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z"))
        sk = sockets(deck)
        for i in range(10):
            for tier in ("lo", "hi"):
                m = sk.get("slot_%s_%02d" % (tier, i))
                if m is None:
                    continue
                # tank on end: axis vertical, the 'end' socket on the deck
                t = m @ Matrix.Translation((0, 0, 13 * IN)) @ Matrix.Rotation(math.pi / 2, 4, "X")
                place("part.model_t.tank", t)
    for dy in (-110 * IN, 110 * IN):
        place("mach.chassis.platform.bent", Matrix.Translation((xt, dy, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z"))
    # engine hoist rails across the line at about 120 ft and a trolley with an engine
    xh = 85 * FT
    for dy in (-60 * IN, 60 * IN):
        place("mach.chassis.hoist.rail", Matrix.Translation((xh, dy, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z"))
    # motor truck beside the line with five engines
    tr_ = place("prop.truck.motor", Matrix.Translation((xh, -9 * FT, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z"))
    for i in range(5):
        m = sockets(tr_)["motor_%d" % i]
        place("part.model_t.motor", m @ Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Translation((0, 0, 6.6 * IN)))
    # radiator platform and wheel rack near the wheel station
    rp = place("mach.chassis.radiator_platform", Matrix.Translation((130 * FT, 9.5 * FT, 0)) @ Matrix.Rotation(math.pi, 4, "Z"))
    for i, (k, m) in enumerate(sorted((k, m) for k, m in sockets(rp).items() if k.startswith("slot_"))):
        place("part.model_t.radiator", m)
    wr = place("prop.chassis.wheel_rack", Matrix.Translation((124 * FT, -6 * FT, 0)))
    for k, m in sorted(sockets(wr).items()):
        place("part.model_t.wheel_rear" if k[-1] in "02468" else "part.model_t.wheel_front", m)
    lo = Vector((-2.0, -6.0, 0))
    hi = Vector((xs + 4.0, 6.0, 0))
    ground((lo.x + hi.x) / 2, 0, hi.x - lo.x, 14.0, grid=False)
    views = [
        ("line_segment_overview", (-6.0, -14.0, 7.0), (18.0, 0, 0.6), 28.0),
        ("line_segment_stages", (12.0, -7.5, 2.6), (14.0, 0, 0.6), 30.0),
        ("line_segment_starter", (x_end + 2.0, -6.0, 2.2), (xs - 1.0, 0, 0.6), 28.0),
        ("line_segment_side", ((lo.x + hi.x) / 2 - 8, -40.0, 1.0), ((lo.x + hi.x) / 2 - 8, 0, 1.0), None),
    ]
    for name, loc, tgt, lens in views:
        for o in list(bpy.data.objects):
            if o.type == "CAMERA":
                bpy.data.objects.remove(o, do_unlink=True)
        if lens is None:
            camera(loc, tgt, ortho=40.0)
        else:
            camera(loc, tgt, lens=lens)
        shoot(os.path.join(OUT, name + ".png"))


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.join(REPO, "build", "mach_s2"), exist_ok=True)
    with open(os.path.join(REPO, "assets", "manifest.json")) as f:
        ids = [a["id"] for a in json.load(f)["assets"] if "build_chassis.py" in a.get("generator", "")]
    if "--no-sheets" not in ARGS:
        for aid in ids:
            if ONLY and not aid.startswith(ONLY):
                continue
            sheet(aid)
            print("sheet", aid)
    if "--no-line" not in ARGS:
        line_segment()


if __name__ == "__main__":
    main()
