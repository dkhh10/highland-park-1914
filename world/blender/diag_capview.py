"""Crowd pass 10: the flat caps on the head, rest pose, workbench renders (side and front, level).

Builds the arrays (cr.body_arrays) and renders head + hair + one headwear piece, orthographic, from
the side (the character's left) and from the front at eye level, plus a front view 25 deg from above.
Usage: blender -b --factory-startup -P world/blender/diag_capview.py -- --bodies b2 --pieces cap_flat --out DIR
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


BODIES = opt("--bodies", "b2").split(",")
PIECES = opt("--pieces", "cap_flat,cap_flat_low,cap_flat_back").split(",")
OUT = opt("--out", "renders/dev/crowd/pass10/capview")
os.makedirs(OUT, exist_ok=True)
COL = {cr.R["skin_head"]: (0.80, 0.62, 0.50), cr.R["eyes"]: (0.95, 0.95, 0.95), cr.R["hair"]: (0.25, 0.18, 0.12),
       cr.R["cap"]: (0.35, 0.33, 0.45), cr.R["cap_band"]: (0.75, 0.25, 0.20), cr.R["moustache"]: (0.25, 0.18, 0.12),
       cr.R["neck"]: (0.80, 0.62, 0.50)}


def mesh(name, V, F, reg):
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], F.tolist())
    me.update()
    ca = me.color_attributes.new("c", "FLOAT_COLOR", "CORNER")
    for poly in me.polygons:
        for li in poly.loop_indices:
            r = reg[me.loops[li].vertex_index]
            ca.data[li].color = (*COL.get(int(r), (0.5, 0.5, 0.5)), 1.0)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


ARR = {}
for bid in BODIES:
    ARR[bid] = cr.body_arrays(cr.Skeleton(cr.BODY_TYPES[bid]), 0)
sc = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"
sc.display.shading.color_type = "VERTEX"
sc.render.resolution_x = sc.render.resolution_y = 480
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type = "ORTHO"
cam.data.ortho_scale = 0.36
for bid in BODIES:
    arr = ARR[bid]
    V, F, P, REG = arr["V"], arr["F"], arr["PIECE"], arr["REG"]
    eyes = (P == cr.PC["body"]) & (REG == cr.R["eyes"])
    ez = V[eyes, 2].mean()
    headv = (P == cr.PC["body"]) & np.isin(REG, [cr.R["skin_head"], cr.R["eyes"], cr.R["hair"], cr.R["neck"],
                                                  cr.R["moustache"]]) & (V[:, 2] > ez - 0.16)
    for pc in PIECES:
        for ob in list(bpy.data.objects):
            if ob.type == "MESH":
                bpy.data.objects.remove(ob)
        keep = headv | (P == cr.PC[pc])
        fs = F[keep[F].all(axis=1)]
        mesh("h", V, fs, REG)
        c = np.array([0.0, V[eyes, 1].mean(), ez + 0.03])
        for view, loc, rot in (("side", (1.0, 0, 0), (math.pi / 2, 0, math.pi / 2)),
                               ("front", (0, -1.0, 0), (math.pi / 2, 0, 0)),
                               ("front_up25", (0, -math.cos(math.radians(25)), math.sin(math.radians(25))),
                                (math.radians(65), 0, 0))):
            cam.location = tuple(c + np.array(loc))
            cam.rotation_euler = rot
            sc.render.filepath = os.path.join(OUT, "%s_%s_%s.png" % (bid, pc, view))
            bpy.ops.render.render(write_still=True)
        print("CAPVIEW", bid, pc, "written")
