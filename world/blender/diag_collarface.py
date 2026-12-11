"""Crowd pass 10: the collar faces of a shirt at rest - which way they face and how far off the body.

For the shirt piece's faces above the neck base (body 'neck' region lowest point - 2 cm): per height
band (cm above the neck base), how many face away from the neck axis (horizontally) and how many
toward it, and the median distance of their centroids outside the whole body (REF).
Usage: blender -b --factory-startup -P world/blender/diag_collarface.py -- --bodies b2 --piece shirt_long
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


for bid in opt("--bodies", "b2").split(","):
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = cr.body_arrays(sk, int(opt("--lod", "0")))
    V, F, P, REG = arr["V"], arr["F"], arr["PIECE"], arr["REG"]
    ref = arr["REF"]
    bvh = BVHTree.FromPolygons([tuple(v) for v in ref["V"]], [tuple(int(i) for i in f) for f in ref["F"]])
    neck = (P == cr.PC["body"]) & (REG == cr.R["neck"])
    z0 = V[neck, 2].min()
    cx, cy = V[neck, 0].mean(), V[neck, 1].mean()
    pc = cr.PC[opt("--piece", "shirt_long")]
    fs = F[(P[F] == pc).all(axis=1)]
    C = V[fs].mean(axis=1)
    sel = (C[:, 2] > z0 - 0.02) & (np.hypot(C[:, 0] - cx, C[:, 1] - cy) < 0.12)
    fs, C = fs[sel], C[sel]
    n = np.cross(V[fs[:, 1]] - V[fs[:, 0]], V[fs[:, 2]] - V[fs[:, 0]])
    radial = np.c_[C[:, 0] - cx, C[:, 1] - cy]
    out = (n[:, 0] * radial[:, 0] + n[:, 1] * radial[:, 1]) > 0
    back = C[:, 1] > cy
    dist = []
    for c in C:
        q, nn, _, _ = bvh.find_nearest(Vector(c))
        dist.append((Vector(c) - q).dot(nn) if q is not None else 0.0)
    dist = np.array(dist)
    for lo in np.arange(-2, 8, 1.0):
        m = (C[:, 2] - z0 >= lo / 100) & (C[:, 2] - z0 < (lo + 1) / 100)
        for side, sm in (("back", back), ("front", ~back)):
            k = m & sm
            if k.sum():
                print("COLLAR %s %s %+.0f..%+.0f cm: %3d faces, %3d facing out, %3d in; median %.1f mm off the body" % (
                    bid, side, lo, lo + 1, k.sum(), (out & k).sum(), (~out & k).sum(), 1000 * np.median(dist[k])))
