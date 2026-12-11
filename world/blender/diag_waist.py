"""Crowd pass 11 diagnostic: do the trousers come out through the shirt at the waist?

Camera-independent. For every body, both shirts (shirt_long, shirt_rolled) and the trousers, on the
shipped lod0 arrays (char_rig.body_arrays, after char_resolve): the trouser vertices that the shirt
covers in the rest pose (a shirt point within 1 cm across the surface lies at least 1 mm higher
along the hidden body's normal) are followed through the extreme frames of every clip (as
check_workers._pose_frames). A trouser vertex is OUT in a frame when it stands more than 2 mm
higher than the shirt over it. Prints per body and shirt: covered vertices, vertex-frames out per
posed frame, the share of frames with any out, and the worst clips.
Not part of the penetration budget (check_workers LAYERS has no shirt-over-trousers pair).
Usage: blender -b --factory-startup -P world/blender/diag_waist.py -- [--bodies b1,b2]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
BODIES = (argv[argv.index("--bodies") + 1] if "--bodies" in argv else "b1,b2,b3,b4,b5").split(",")
OUT = 0.002


def bvh(X, F):
    return BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in F])


def frames(sk, sol, c, fps=15, n_even=6):
    ts, poses, _, lean = cb.sample(sk, sol, c, fps)
    idx = set(int(round(i * (len(ts) - 1) / max(1, n_even - 1))) for i in range(n_even))
    idx.add(int(np.argmax(lean)))
    for k in c.key_times:
        idx.add(min(range(len(ts)), key=lambda i: abs(ts[i] - k)))
    return [poses[i] for i in sorted(idx)]


def heights(X, Xr, ref_t, shirt_t, idx):
    """(trouser height, shirt height) along the hidden body's normal, or None where no shirt is over."""
    out = {}
    for i in idx:
        v = Vector(X[i])
        qb, n, _, _ = ref_t.find_nearest(v)
        qw, _, _, _ = shirt_t.find_nearest(v, 0.06)
        if qb is None or qw is None:
            continue
        dv = qw - v
        if (dv - n * dv.dot(n)).length > 0.01:
            continue
        out[i] = ((v - qb).dot(n), (qw - qb).dot(n))
    return out


ctx = cc.build_context()
tot_all, fr_all = 0, 0
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    arr = cr.body_arrays(sk, 0)
    ref = arr["REF"]
    P_, F = arr["PIECE"], arr["F"]
    tr = np.where(P_ == cr.PC["trousers"])[0]
    top = arr["V"][tr, 2].max()
    band = tr[arr["V"][tr, 2] > top - 0.10]
    clips = list(cc.make_clips(sk, ctx))
    for shirt in ("shirt_long", "shirt_rolled"):
        sf = F[(P_[F] == cr.PC[shirt]).all(axis=1)]
        h0 = heights(arr["V"], ref["V"], bvh(ref["V"], ref["F"]), bvh(arr["V"], sf), band)
        cov = np.array([i for i, (ht, hs) in h0.items() if hs > ht + 0.001])
        n_out, n_fr, any_fr, worst = 0, 0, 0, {}
        for c in clips:
            for P in frames(sk, sol, c):
                S = cr.skin_matrices(sk, P)
                X, _ = cr.lbs(arr, S)
                Xr, _ = cr.lbs(ref, S)
                h = heights(X, Xr, bvh(Xr, ref["F"]), bvh(X, sf), cov)
                k = sum(1 for ht, hs in h.values() if ht > hs + OUT)
                n_out += k
                n_fr += 1
                any_fr += k > 0
                worst[c.name] = worst.get(c.name, 0) + k
        tot_all += n_out
        fr_all += n_fr
        w = sorted(worst.items(), key=lambda kv: -kv[1])[:4]
        print("waist %s %-12s covered %4d: out %6d vertex-frames over %4d frames (%.1f per frame), frames with any %.0f%%; worst %s"
              % (bid, shirt, len(cov), n_out, n_fr, n_out / max(1, n_fr), 100.0 * any_fr / max(1, n_fr),
                 ", ".join("%s %d" % kv for kv in w)), flush=True)
print("waist total: %d vertex-frames over %d frames (%.1f per frame)" % (tot_all, fr_all, tot_all / max(1, fr_all)))
