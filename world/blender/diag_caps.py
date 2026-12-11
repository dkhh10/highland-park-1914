"""Crowd pass 9 diagnostic: does scalp skin or the hair shell come through a cap or hat CROWN
(upper 60 % of the piece height; at the rim ears and nape stand outside legitimately)?

    blender -b --factory-startup -P world/blender/diag_caps.py -- [--bodies b1,b3] [--lod 0]
            [--clip wait.h27]

For every head piece (cap_flat, cap_knit, cap_flat_low, cap_flat_back, hat_bowler) and every
scalp vertex (body piece, region skin_head or hair) and hair-shell vertex (region hair) under the
piece's footprint (above its lowest rim point, inside its horizontal extent), a ray along the
vertex normal: a vertex whose outward ray meets no cap within 6 cm while an inward ray meets the
cap within 2 cm lies OUTSIDE the cap, i.e. shows through it. Counted in the rest pose and in the
deepest-lean frame of one clip; the clearance (scalp to cap along the normal) is summarised.
Also the cap's own triangles: share facing inward (normal towards the head centre). No files.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
LOD = int(opt("--lod", "0"))
CLIP = opt("--clip", "wait.h27")


def bvh(V, F):
    return BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in F])


def check(tag, X, N, arr, piece):
    P_, F, REG = arr["PIECE"], arr["F"], arr["REG"]
    cf = F[(P_[F] == cr.PC[piece]).all(axis=1)]
    cv = np.unique(cf)
    if not len(cf):
        return
    t = bvh(X, cf)
    lo = X[cv][:, 2].min()
    c = X[cv].mean(axis=0)
    top = X[cv][:, 2].max()
    rad = np.max(np.linalg.norm(X[cv][:, :2] - c[:2], axis=1))
    out = {}
    lay = arr["LAYER"]
    for name, sel in (("scalp", (P_ == cr.PC["body"]) & (lay == 0) & np.isin(REG, [cr.R["skin_head"], cr.R["hair"]])),
                      ("hair shell", (P_ == cr.PC["body"]) & (lay != 0) & (REG == cr.R["hair"]))):
        idx = np.where(sel & (X[:, 2] > lo + 0.40 * (top - lo)) & (np.linalg.norm(X[:, :2] - c[:2], axis=1) < rad))[0]
        bad, gaps, hb = 0, [], []
        for i in idx:
            o, n = Vector(X[i]), Vector(N[i]).normalized()
            h_out = t.ray_cast(o + n * 1e-4, n, 0.06)
            if h_out[0] is not None:
                gaps.append(h_out[3])
                continue
            h_in = t.ray_cast(o, -n, 0.02)
            if h_in[0] is not None:
                bad += 1
                hb.append(((X[i][2] - lo) / max(top - lo, 1e-6), h_in[3] * 1000, int(REG[i])))
        if hb:
            hb = np.array(hb)
            print("    %s %s through: height in cap (0 rim, 1 top) p10/med/p90 %.2f/%.2f/%.2f, depth out of the cap med/max %.1f/%.1f mm, regions %s" % (
                piece, name, *np.percentile(hb[:, 0], [10, 50, 90]), np.median(hb[:, 1]), hb[:, 1].max(),
                sorted(set(cr.REGIONS[int(r)] for r in hb[:, 2]))))
        out[name] = (len(idx), bad, np.percentile(gaps, 5) * 1000 if gaps else float("nan"),
                     np.median(gaps) * 1000 if gaps else float("nan"))
    print("  %-10s %-14s %s" % (tag, piece, "; ".join("%s: %d under, %d through, gap p5 %.1f med %.1f mm" % (k, *v)
                                                     for k, v in out.items() if v[0])))


for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = cr.body_arrays(sk, LOD)
    print("\n== %s lod%d" % (bid, LOD))
    present = [p for p in cr.HEAD_PIECES if (arr["PIECE"] == cr.PC[p]).any()]
    N0 = cr.vertex_normals(arr["V"], arr["F"]) if "N" not in arr else arr["N"]
    for p in present:
        check("rest", arr["V"], N0, arr, p)
    ctx = cc.build_context()
    sol = cr.Solver(sk)
    c = {k.name: k for k in cc.make_clips(sk, ctx)}[CLIP]
    ts, poses, _, lean = cb.sample(sk, sol, c, 15)
    fi = int(np.argmax(lean))
    S = cr.skin_matrices(sk, poses[fi])
    X, N = cr.lbs(arr, S, normals=N0)
    for p in present:
        check("t=%.2f" % ts[fi], X, N, arr, p)
