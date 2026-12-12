"""Stage 1 check: the four CC0 items fitted to body b1 through their .mhclo data, rest pose,
workbench front and side views. Writes build/pilot_cc0/out/fitcheck_*.png and prints statistics.

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/pilot_cc0/pilot_fitcheck.py
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_mh as mh  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_render as rnd  # noqa: E402
import char_rig as cr  # noqa: E402
import pilot_lib as pl  # noqa: E402

OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)


def main():
    assert mh.available(), "MakeHuman data missing"
    sk = cr.Skeleton(cr.BODY_TYPES["b1"])
    b = mb._base(sk)
    fr = pl.Frame("b1", sk.H)
    o = mh.load_obj()
    used = sorted({i for f in o["groups"]["body"] + o["groups"]["helper-l-eye"] + o["groups"]["helper-r-eye"] for i in f})
    Vb = fr.Vc[used]
    print("fit check: body verts", len(Vb), "max diff to char_mh.fit", np.abs(Vb - mh.fit("b1", sk.H)[0][used]).max())
    Wfull = pl.full_weights(fr, b["W"], np.array(used))
    bvh = BVHTree.FromPolygons([tuple(v) for v in Vb], [tuple(int(i) for i in f) for f in b["T"]])
    rnd.reset()
    cols = {"trousers": (0.15, 0.15, 0.2), "boots": (0.1, 0.07, 0.05), "shirt": (0.8, 0.8, 0.8), "suit": (0.3, 0.25, 0.2)}
    rnd.mesh_object("body", Vb, b["T"], np.tile([0.8, 0.6, 0.5], (len(Vb), 1)))
    for key in pl.ITEMS:
        it = pl.load_item(key, fr, Wfull)
        P = it["P"]
        d = []
        for p in P:
            q, n, _, dist = bvh.find_nearest(p)
            d.append(np.dot(p - np.array(q), np.array(n)))
        d = np.array(d)
        print("%s: %d verts, bbox %s..%s, signed offset over body: min %.4f p5 %.4f median %.4f max %.4f, inside>2mm %d"
              % (key, len(P), P.min(0).round(3), P.max(0).round(3), d.min(), np.percentile(d, 5), np.median(d), d.max(), (d < -0.002).sum()))
        F = [tuple(f) for f in it["obj"]["F"]]
        tris = np.array([(f[0], f[k], f[k + 1]) for f in F for k in range(1, len(f) - 1)])
        rnd.mesh_object(key, P, tris, np.tile(cols[key], (len(P), 1)))
        if key == "suit":
            bpy.data.objects["suit"].hide_render = False
    sc = bpy.context.scene
    rnd.workbench(sc, (700, 1100))
    for name, loc in (("front", (0, -4.0, 1.0)), ("side", (4.0, 0, 1.0)), ("back", (0, 4.0, 1.0))):
        rnd.camera(sc, loc, (0, 0, 0.95), lens=50)
        rnd.render(sc, os.path.join(OUT, "fitcheck_%s.png" % name))
    bpy.data.objects["suit"].hide_render = True
    rnd.camera(sc, (1.2, -2.2, 1.3), (0, 0, 1.1), lens=50)
    rnd.render(sc, os.path.join(OUT, "fitcheck_nosuit_34.png"))


main()
