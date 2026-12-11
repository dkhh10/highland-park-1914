"""Crowd pass 10: the neck of an outfit from behind and the side (rest pose or a clip frame), workbench,
coloured by piece (body skin, each garment its own colour, region 'eyes' (buttons) white).

Usage: blender -b --factory-startup -P world/blender/diag_neckview.py -- --bodies b1 \
           --show shirt_rolled,trousers,apron_long --out DIR [--lod 0] [--clip wait.h27 --t 2.0]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1").split(",")
SHOW = opt("--show", "shirt_rolled,trousers,apron_long").split(",")
OUT = opt("--out", "build/neckview")
LOD = int(opt("--lod", "0"))
CLIP = opt("--clip", "")
T = float(opt("--t", "0"))
os.makedirs(OUT, exist_ok=True)
PCOL = {"body": (0.80, 0.62, 0.50), "shirt_rolled": (0.55, 0.65, 0.85), "shirt_long": (0.55, 0.80, 0.55),
        "apron_long": (0.85, 0.75, 0.45), "apron_half": (0.85, 0.55, 0.30), "waistcoat": (0.30, 0.30, 0.35),
        "jacket": (0.45, 0.35, 0.25), "trousers": (0.25, 0.25, 0.30), "braces": (0.70, 0.20, 0.20),
        "overalls": (0.20, 0.30, 0.55)}
ARR = {}
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = cr.body_arrays(sk, LOD)
    if CLIP:
        import char_bake as cb
        import char_clips as cc
        clip = [c for c in cc.make_clips(sk, cc.build_context()) if c.name == CLIP][0]
        ts, poses, _, _ = cb.sample(sk, cr.Solver(sk), clip, 15)
        fi = int(np.argmin(np.abs(np.array(ts) - T)))
        X, _ = cr.lbs(arr, cr.skin_matrices(sk, poses[fi]))
        arr = dict(arr)
        arr["V"] = X
    ARR[bid] = arr
sc = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"
sc.display.shading.color_type = "VERTEX"
sc.display.shading.show_backface_culling = "--nocull" not in argv   # as the runtime (single-sided)
sc.render.resolution_x = sc.render.resolution_y = 520
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type = "ORTHO"
cam.data.ortho_scale = 0.40
names = {v: k for k, v in cr.PC.items()}
for bid in BODIES:
    arr = ARR[bid]
    V, F, P, REG = arr["V"], arr["F"], arr["PIECE"], arr["REG"]
    for ob in list(bpy.data.objects):
        if ob.type == "MESH":
            bpy.data.objects.remove(ob)
    keep = np.isin(P, [cr.PC["body"]] + [cr.PC[s] for s in SHOW])
    fs = F[keep[F].all(axis=1)]
    me = bpy.data.meshes.new("m")
    me.from_pydata(V.tolist(), [], fs.tolist())
    me.update()
    ca = me.color_attributes.new("c", "FLOAT_COLOR", "CORNER")
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            col = (1.0, 1.0, 1.0) if REG[vi] == cr.R["eyes"] and P[vi] != cr.PC["body"] else \
                PCOL.get(names.get(int(P[vi]), ""), (0.5, 0.5, 0.5))
            ca.data[li].color = (*col, 1.0)
    ob = bpy.data.objects.new("m", me)
    sc.collection.objects.link(ob)
    neck = (P == cr.PC["body"]) & (REG == cr.R["neck"])
    c = V[neck].mean(axis=0)
    for view, d, rot in (("back", (0, 1, 0.25), (math.radians(76), 0, math.pi)),
                         ("side", (1, 0, 0.0), (math.pi / 2, 0, math.pi / 2)),
                         ("back_level", (0, 1, 0.0), (math.pi / 2, 0, math.pi))):
        dv = np.array(d, dtype=float)
        dv /= np.linalg.norm(dv)
        cam.location = tuple(c + dv * 1.5)
        cam.rotation_euler = rot
        tag = "%s_%s%s" % (bid, "+".join(SHOW), ("_" + CLIP) if CLIP else "")
        sc.render.filepath = os.path.join(OUT, "%s_%s.png" % (tag, view))
        bpy.ops.render.render(write_still=True)
    print("NECKVIEW", bid, "written")
