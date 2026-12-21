"""Crowd r37: where does a long sleeve's cuff go into the hand?

    blender -b --factory-startup -P world/blender/diag_cuff.py -- [--body b3] [--lod 0] [--pieces shirt_long,jacket]
            [--clips work.generic.h27,work.generic.h35]

For the cuff vertices of each piece (check_workers.opening_regions "cuff") that check_workers' measure counts in a
frame (more than 2 mm inside the visible body skin, within 3 cm, along its normal), prints per clip and frame: the
count, and for the counted vertices their position along the arm from the wrist joint (mm, + = towards the hand),
their own hand weight, the hand weight of the skin point they are inside, the depth (mm) and the wrist's flexion
(the angle between forearm and hand, deg). Also, at rest: the cuff's extent along the arm from the wrist joint and
the hand weight of its vertices against the skin beneath. A diagnostic: never part of a score.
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


BID = opt("--body", "b3")
LOD = int(opt("--lod", "0"))
PIECES = opt("--pieces", "shirt_long,jacket").split(",")
CLIPS = opt("--clips", "work.generic.h27,work.generic.h35").split(",")

sys.argv = [sys.argv[0]]          # check_workers reads sys.argv at import only inside its main block
import check_workers as cw  # noqa: E402

sk = cr.Skeleton(cr.BODY_TYPES[BID])
sol = cr.Solver(sk)
arr = cr.body_arrays(sk, LOD)
oreg = cw.opening_regions(sk, arr)
P_, F = arr["PIECE"], arr["F"]
body_only_f = F[(P_[F] == cr.PC["body"]).all(axis=1)]


def wsum(ix, names):
    ids = [cr.BONE_ORDER.index(n) for n in names]
    return np.where(np.isin(arr["J"][ix], ids), arr["W"][ix], 0.0).sum(axis=-1)


HAND = ["hand_L", "hand_R", "fingers_L", "fingers_R", "thumb_L", "thumb_R", "fingers2_L", "fingers2_R"]
wr = {s: np.array(sk.bones["forearm_" + s][1]) for s in "LR"}
ax = {s: (wr[s] - np.array(sk.bones["forearm_" + s][0])) / np.linalg.norm(wr[s] - np.array(sk.bones["forearm_" + s][0]))
      for s in "LR"}


def along(i):
    v = arr["V"][i]
    s = "L" if v[0] > 0 else "R"
    return 1000 * float((v - wr[s]) @ ax[s])


for p in PIECES:
    cuff = np.where((P_ == cr.PC[p]) & (oreg == "cuff"))[0]
    if not len(cuff):
        continue
    u = np.array([along(i) for i in cuff])
    hw = wsum(cuff, HAND)
    print("REST %s %s: %d cuff vertices, along the arm from the wrist joint %.1f .. %.1f mm; own hand weight "
          "max %.2f, mean %.2f; beyond the wrist joint %d" % (BID, p, len(cuff), u.min(), u.max(), hw.max(), hw.mean(), (u > 0).sum()))
skin_v = np.unique(body_only_f.ravel())
for c in cc.make_clips(sk, cc.build_context()):
    if c.name not in CLIPS:
        continue
    for t, P in cw._pose_frames(sk, sol, c):
        X, _ = cr.lbs(arr, cr.skin_matrices(sk, P))
        bvh = BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in body_only_f])
        # wrist flexion: forearm against hand direction, both sides
        flex = []
        for s in "LR":
            fa = np.array(cr.lbs({"V": np.array([sk.bones["forearm_" + s][0], sk.bones["forearm_" + s][1], sk.bones["hand_" + s][1]]),
                                  "J": np.array([[cr.BONE_ORDER.index("forearm_" + s)] * 4, [cr.BONE_ORDER.index("hand_" + s)] * 4,
                                                 [cr.BONE_ORDER.index("hand_" + s)] * 4]),
                                  "W": np.array([[1.0, 0, 0, 0]] * 3)}, cr.skin_matrices(sk, P))[0])
            a, b_ = fa[1] - fa[0], fa[2] - fa[1]
            flex.append(np.degrees(np.arccos(np.clip(a @ b_ / np.linalg.norm(a) / np.linalg.norm(b_), -1, 1))))
        for p in PIECES:
            cuff = np.where((P_ == cr.PC[p]) & (oreg == "cuff"))[0]
            rows = []
            for i in cuff:
                v = Vector(X[i])
                q, n, fi, _ = bvh.find_nearest(v, 0.03)
                if q is None or (v - q).dot(n) >= -0.002:
                    continue
                sv = body_only_f[fi]
                rows.append((along(i), float(wsum(np.array([i]), HAND)[0]), float(wsum(sv, HAND).mean()), 1000 * (v - q).dot(n)))
            if rows:
                r = np.array(rows)
                print("POSED %s %s %s t=%.2f flex L %.0f R %.0f: %d cuff vertices inside; along %.0f..%.0f mm, own hand w "
                      "%.2f, skin hand w %.2f, depth %.1f mm (deepest %.1f)" % (
                          BID, p, c.name, t, flex[0], flex[1], len(r), r[:, 0].min(), r[:, 0].max(), r[:, 1].mean(),
                          r[:, 2].mean(), r[:, 3].mean(), r[:, 3].min()), flush=True)
