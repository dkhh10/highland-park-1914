"""Eevee dev renders of the magneto line machinery at the matched cameras, beside the photographs.

    blender -b --factory-startup -P world/blender/render_mach_views.py -- [--samples 16]

Builds the line from world/layout/magneto_{A,B}.json with render_line.py's placement (lod0 of the
raw exports, one unit per station, racks and skids filled), sets the camera from
world/cameras/<id>.json (plant feet) and writes, per view, the render and a side-by-side with
the photograph into renders/dev/mach/:

    eevee_<id>.png, pair_<id>.jpg      (R001, R108 State A; R003, R004 State B)
    eevee_flywheel_stages.png          (close-up of the build-up stages)

Light is NOT judged here (a plain sky and one sun; no building, no workers): the views are for
machinery form, proportion and placement only. The materials are the factor-only placeholders
of lib_mach.MATERIALS as exported. Reference photographs are read for the comparison image only
and are not written into any asset.
"""

import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import render_line as RL  # noqa: E402

REPO = RL.REPO
FT = RL.FT
OUT = os.path.join(REPO, "renders", "dev", "mach")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(ARGS[ARGS.index("--samples") + 1]) if "--samples" in ARGS else 16
VIEWS = {"A": ["R001", "R108"], "B": ["R003", "R004"]}
# photograph plate crops (x0, y0, x1, y1 in pixels of the file) for the side-by-side
CROPS = {"R108": (68, 610, 852, 1232), "R003": (140, 210, 830, 580), "R004": (140, 840, 830, 1205)}
W = 1600


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    RL._cache.clear()


def setup_eevee():
    sc = bpy.context.scene
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            continue
    try:
        sc.eevee.taa_render_samples = SAMPLES
    except AttributeError:
        pass
    sc.view_settings.view_transform = "AgX" if "AgX" in [t.identifier for t in
                                                         sc.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    sc.render.image_settings.file_format = "PNG"
    w = bpy.data.worlds.new("dev_sky")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.55, 0.56, 0.58, 1)
    bg.inputs["Strength"].default_value = 0.9
    sc.world = w
    sd = bpy.data.lights.new("sun", "SUN")
    sd.energy = 2.5
    sd.angle = math.radians(8)
    sun = bpy.data.objects.new("sun", sd)
    sun.rotation_euler = (math.radians(50), 0, math.radians(150))
    sc.collection.objects.link(sun)


def camera_from_json(cid, w=W):
    with open(os.path.join(REPO, "world", "cameras", cid + ".json")) as f:
        c = json.load(f)
    p, t = c["position"], c["target"]
    aspect = c.get("sensorAspect", 1.386)
    RL.camera(cid, (p["X"], p["Y"], p["Z"]), (t["X"], t["Y"], t["Z"]), c["hfov_deg"], w, int(round(w / aspect)))
    return c


def load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]  # top row first
    bpy.data.images.remove(img)
    return a


def resize_nn(a, h):
    sh, sw = a.shape[:2]
    w = max(1, int(round(sw * h / sh)))
    ys = (np.arange(h) * sh / h).astype(int)
    xs = (np.arange(w) * sw / w).astype(int)
    return a[ys][:, xs]


def pair(render_png, photo_path, crop, out_jpg):
    r = load_rgba(render_png)
    ph = load_rgba(photo_path)
    if crop:
        x0, y0, x1, y1 = crop
        ph = ph[y0:y1, x0:x1]
    h = r.shape[0]
    ph = resize_nn(ph, h)
    gap = np.ones((h, 12, 4), dtype=np.float32)
    out = np.concatenate([ph, gap, r], axis=1)
    H, Wd = out.shape[:2]
    img = bpy.data.images.new("pair", Wd, H, alpha=False)
    img.pixels[:] = out[::-1].ravel()
    img.filepath_raw = out_jpg
    img.file_format = "JPEG"
    img.save()
    bpy.data.images.remove(img)


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def stages_closeup():
    reset()
    setup_eevee()
    with open(os.path.join(REPO, "world", "layout", "magneto_stages.json")) as f:
        names = ["part.flywheel.bare", "part.flywheel.magnets08", "part.flywheel.magnets16", "part.flywheel.boltsdown16",
                 "part.flywheel.supports16", "part.flywheel.clamps16", "part.flywheel.screwsdown16"]
        json.load(f)
    for k, aid in enumerate(names):
        RL.place(aid, Vector((k * 0.45, 0, 0)))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(1.35, 0, -0.001))
    bpy.context.active_object.scale = (6, 3, 1)
    RL.camera("close", (1.35 / FT, -1.2 / FT, 1.6 / FT), (1.35 / FT, 0.05 / FT, 0.0), 50, 1800, 700)
    shoot(os.path.join(OUT, "eevee_flywheel_stages.png"))


def main():
    os.makedirs(OUT, exist_ok=True)
    photos = {}
    for st, ids in VIEWS.items():
        reset()
        setup_eevee()
        with open(os.path.join(REPO, "world", "layout", "magneto_%s.json" % st)) as f:
            layout = json.load(f)
        p0, p1, H = RL.build(layout)
        RL.floor(p0, p1)
        for cid in ids:
            c = camera_from_json(cid)
            png = os.path.join(OUT, "eevee_%s.png" % cid)
            shoot(png)
            photos[cid] = (png, os.path.join(REPO, c["photoFile"]))
    for cid, (png, ph) in photos.items():
        if os.path.exists(ph):
            pair(png, ph, CROPS.get(cid), os.path.join(OUT, "pair_%s.jpg" % cid))
    stages_closeup()


if __name__ == "__main__":
    main()
