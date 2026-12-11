"""Crowd pass 9 diagnostic: the cap peak of the flat caps, in the built arrays (cr.body_arrays).

Peak vertices = cap-piece vertices in front of the forehead (y below the forehead's front by more
than 5 mm, character frame: -y forward) and below the crown's widest ring. For each body and flat
cap: count, rest extent (forward reach past the forehead, lowest z relative to the eyes), the
bones that carry them (weight > 0.05) and, in the deepest-lean frame of CLIP, how far the lowest
peak vertex hangs below where a rigid head transform would put it (stretch, mm), and whether its
faces point away from the head.

Usage: blender -b --factory-startup -P world/blender/diag_peak.py -- [--bodies b1,b3] [--clip wait.h27]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
CLIPS = opt("--clip", "wait.h27,fasten.brace.bolt.h27,place.small_part.magnet.h27").split(",")
FLAT = ["cap_flat", "cap_flat_low", "cap_flat_back"]
HEAD = cr.BONE_ORDER.index("head")

ctx = cc.build_context()
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = cr.body_arrays(sk, 0)
    V, F, J, W, P, REG = arr["V"], arr["F"], arr["J"], arr["W"], arr["PIECE"], arr["REG"]
    sh = (P == cr.PC["body"]) & np.isin(REG, [cr.R["skin_head"]])
    eye_z = float(np.mean([sk.b["l-eye"][0].z, sk.b["r-eye"][0].z])) if hasattr(sk, "b") and "l-eye" in getattr(sk, "b", {}) else None
    head_v = V[sh]
    if eye_z is None:
        eye_z = float(np.percentile(head_v[:, 2], 60))
    upper = head_v[head_v[:, 2] > eye_z]
    brow_y = float(upper[:, 1].min()) if len(upper) else float(head_v[:, 1].min())
    chin_z = float(head_v[:, 2].min())
    present = [p for p in FLAT if (P == cr.PC[p]).any()]
    sol = cr.Solver(sk)
    clips = {k.name: k for k in cc.make_clips(sk, ctx)}
    for pc in present:
        sel = np.where(P == cr.PC[pc])[0]
        pk = sel[V[sel, 1] < brow_y - 0.005]
        if not len(pk):
            print("%s %s: no vertices in front of the brow" % (bid, pc))
            continue
        bones = {}
        for i in pk:
            for j, w in zip(J[i], W[i]):
                if w > 0.05:
                    bones[cr.BONE_ORDER[int(j)]] = bones.get(cr.BONE_ORDER[int(j)], 0) + 1
        nonhead = int(sum(1 for i in pk if W[i][J[i] == HEAD].sum() < 0.95))
        print("%s %-13s peak verts %3d: reach %.1f cm past the brow, lowest %.1f cm %s the eyes (chin %.1f cm below); "
              "bones (w>0.05) %s; head weight < 0.95 on %d" % (
                  bid, pc, len(pk), 100 * (brow_y - V[pk, 1].min()), 100 * abs(V[pk, 2].min() - eye_z),
                  "below" if V[pk, 2].min() < eye_z else "above", 100 * (eye_z - chin_z), bones, nonhead))
        for cn in CLIPS:
            if cn not in clips:
                continue
            ts, poses, _, lean = cb.sample(sk, sol, clips[cn], 15)
            fi = int(np.argmax(lean))
            S = cr.skin_matrices(sk, poses[fi])
            X, _ = cr.lbs(arr, S, normals=arr.get("N"))
            Mh = np.array(S[HEAD])
            R = (np.c_[V[pk], np.ones(len(pk))] @ Mh.T)[:, :3]
            d = np.linalg.norm(X[pk] - R, axis=1) * 1000
            print("    %-30s t=%.2f lean %.0f: posed minus rigid-head position, max %.1f mm, med %.1f mm" % (
                cn, ts[fi], lean[fi], d.max(), np.median(d)))
