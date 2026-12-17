"""Assemble a magneto line from its layout file and render comparison views.

    blender -b --factory-startup -P world/blender/render_line.py -- magneto_A
    blender -b --factory-startup -P world/blender/render_line.py -- magneto_B

Dev renders for comparing the line against the period photographs (R001, R003,
R004). Not QA renders: no building, no workers, Workbench engine. Units are
placed for illustration only (one per station with the stage after that
station's operation; on the chain one per pitch); the live world takes them
from the simulation.
"""

import json
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
FT = 0.3048
OUT = os.path.join(REPO, "renders", "dev", "mach")

_cache = {}

# Light pass 36: the units (one per station), the skid stock and the finished-rack fill stand for the
# simulation's parts, which the live world draws under its `flow` root. A caller that needs the
# runtime's scene without that root (the path-trace reference against the runtime's bare captures,
# flow off) sets this False before build(); every other caller keeps them.
FLOW_PARTS = True


def load_asset(aid):
    """Import an asset once; return its lod0 mesh objects (kept hidden as templates)."""
    if aid in _cache:
        return _cache[aid]
    cls = aid.split(".")[0]
    before = set(bpy.data.objects)
    # raw Blender export if present (git-ignored, written by build_magneto.py under build/,
    # world/blender/build_paths.py); the shipped file is Meshopt-compressed (world/tools/pack_mach.ts)
    sys.path.insert(0, HERE)
    import build_paths as BP
    src = BP.raw_glb(REPO, aid)
    path = src if os.path.exists(src) else os.path.join(REPO, "assets", cls, aid + ".glb")
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    keep = []
    for o in new:
        base = o.name.split(".00")[0]
        if o.type == "MESH" and base.endswith("_lod0"):
            keep.append((o, o.matrix_world.copy()))
    sockets = {}
    for o in new:
        if "_socket_" in o.name:
            sockets[o.name.split("_socket_")[1].split(".")[0]] = o.matrix_world.translation.copy()
    for o in new:
        if o not in [k[0] for k in keep]:
            bpy.data.objects.remove(o, do_unlink=True)
    for o, mw in keep:
        o.parent = None
        o.matrix_world = mw
        o.hide_render = True
        o.hide_viewport = True
    _cache[aid] = ([k for k in keep], sockets)
    return _cache[aid]


def place(aid, loc_m, rotz_deg=0.0, scale=(1, 1, 1), extra_rot=None):
    templates, _ = load_asset(aid)
    for o, mw in templates:
        c = o.copy()
        c.data = o.data
        c.hide_render = False
        c.hide_viewport = False
        bpy.context.scene.collection.objects.link(c)
        from mathutils import Matrix
        m = Matrix.Translation(loc_m) @ Matrix.Rotation(math.radians(rotz_deg), 4, "Z")
        if extra_rot is not None:
            m = m @ extra_rot
        m = m @ Matrix.Diagonal((*scale, 1.0))
        c.matrix_world = m @ mw


def plant(p):
    return Vector((p["X"] * FT, p["Y"] * FT, p["Z"] * FT))


def param_ft(pid):
    for f in ("magneto_A.json", "magneto_B.json"):
        with open(os.path.join(REPO, "sim", "params", f)) as fh:
            for p in json.load(fh)["params"]:
                if p["id"] == pid:
                    u = p["unit"].split(" ")[0]
                    return float(p["value"]) * {"in": 1 / 12, "ft": 1.0}[u]
    raise KeyError(pid)


def along_ft(a):
    base = a["base"]["ft"] if "ft" in a["base"] else param_ft(a["base"]["param"])
    return base + param_ft(a["step"]["param"]) * a["index"]


def build(layout):
    tp = layout["transports"][0]
    p0, p1 = plant(tp["path"][0]), plant(tp["path"][-1])
    H = param_ft(tp["height"]["param"]) * FT
    d = (p1 - p0).normalized()
    for pr in layout["props"]:
        sx = pr.get("scaleX", 1.0)
        place(pr["asset"], plant(pr["at"]), pr.get("rotZ", 0.0), (sx, 1, 1))
    stages = layout["stages"]["afterOp"]
    st_list = layout["stations"]
    ops = list(stages.keys())
    if not FLOW_PARTS:
        st_list = []
    # one unit per station, showing the stage after the previous station
    for i, st in enumerate(st_list):
        s = along_ft(st["along"]) * FT
        stage = layout["stages"]["initial"] if i == 0 else stages[ops[i - 1]]
        place(stage, p0 + d * s + Vector((0, 0, H)))
    # stock on the skids (bare), finished units on the racks
    for pr in layout["props"] if FLOW_PARTS else []:
        if pr["asset"] == "prop.skid.flywheel":
            _, socks = load_asset("prop.skid.flywheel")
            for k in range(10):
                loc = socks.get("slot_%02d" % k)
                if loc is None:
                    continue
                v = Euler((0, 0, math.radians(pr["rotZ"]))).to_matrix() @ loc
                place("part.flywheel.bare", plant(pr["at"]) + v)
        if pr["asset"] == "prop.rack.magneto_finished":
            _, socks = load_asset("prop.rack.magneto_finished")
            for name in sorted(k for k in socks if k.startswith("slot_")):
                loc = socks[name]
                v = Euler((0, 0, math.radians(pr["rotZ"]))).to_matrix() @ loc
                place(stages[ops[-1]], plant(pr["at"]) + v)
    chain = tp.get("chain")
    if chain:
        pitch = param_ft(chain["pitch"]["param"]) * FT
        L = (p1 - p0).length
        z_chain = H - 0.75 * 0.0254
        from mathutils import Matrix
        n = int(L / pitch)
        _, csock = load_asset("mach.magneto.chain.segment")
        for k in range(1, n + 1):
            place("mach.magneto.chain.segment", p0 + d * (k * pitch) + Vector((0, 0, z_chain)))
            # return strand: same segment upside down
            rz = z_chain - 2 * (2.0 / (2 * math.sin(math.pi / 12))) * 0.0254
            place("mach.magneto.chain.segment", p0 + d * (k * pitch) + Vector((0, 0, rz)), 0.0,
                  extra_rot=Matrix.Rotation(math.pi, 4, "X"))
    return p0, p1, H


def floor(p0, p1):
    bpy.ops.mesh.primitive_plane_add(size=1, location=((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, 0))
    pl = bpy.context.active_object
    pl.scale = ((p1 - p0).length + 20, 14, 1)
    m = bpy.data.materials.new("floor_dev")
    m.diffuse_color = (0.30, 0.25, 0.19, 1)
    pl.data.materials.append(m)


def camera(name, loc_ft, target_ft, hfov_deg, w=1600, h=1100):
    cd = bpy.data.cameras.new(name)
    cd.lens_unit = "FOV"
    cd.angle = math.radians(hfov_deg)
    cd.clip_start = 0.05
    cam = bpy.data.objects.new(name, cd)
    bpy.context.scene.collection.objects.link(cam)
    loc = Vector(loc_ft) * FT
    tgt = Vector(target_ft) * FT
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = w, h
    return cam


def setup():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_cavity = True
    sh.show_shadows = True
    sh.background_type = "VIEWPORT"
    sh.background_color = (0.55, 0.55, 0.53)
    sc.display.render_aa = "8"
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 82


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    which = sys.argv[sys.argv.index("--") + 1]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    setup()
    with open(os.path.join(REPO, "world", "layout", which + ".json")) as f:
        layout = json.load(f)
    p0, p1, H = build(layout)
    floor(p0, p1)
    X0, X1, Y = p0.x / FT, p1.x / FT, p0.y / FT
    eye = 4.9  # ft, 1.5 m
    os.makedirs(OUT, exist_ok=True)
    # sides as decided in the layout ("sides"): men north in both states; parts south (A),
    # north on the worker-side ledge (B). Matched cameras proper: world/cameras/*.json via
    # world/blender/build_env.py; these are quick dev views without the building.
    if layout["state"] == "A":
        # about the R001 camera: receiving (west) end, on the parts side (south), looking east
        camera("R001ish", (X0 - 3.0, Y - 3.5, eye), (X0 + 33, Y + 13.4, -4.3), 57)
        shoot(os.path.join(OUT, "line_" + which + "_R001view.jpg"))
    else:
        # about R003: non-working side (south), about 2 m off, looking west at the working row
        camera("R003ish", (X0 + 42, Y - 7.5, eye), (X0 + 3, Y + 1.8, 2.5), 55, 1600, 800)
        shoot(os.path.join(OUT, "line_" + which + "_R003view.jpg"))
        # about R004: beyond the east end, looking back west along the line
        camera("R004ish", (X1 + 18, Y - 1.0, 5.2), (X1 - 22, Y + 1.1, 3.1), 55, 1600, 800)
        shoot(os.path.join(OUT, "line_" + which + "_R004view.jpg"))
    camera("overview", (X0 - 6, Y - 22, 16), ((X0 + X1) / 2, Y, 1.5), 60, 1800, 900)
    shoot(os.path.join(OUT, "line_" + which + "_overview.jpg"))


if __name__ == "__main__":
    main()
