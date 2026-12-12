"""Crowd r10 item 3 (QA round 09 R001: an arm through the neighbour; one man looking into the lens).

Two men side by side at the 27-in line's station spacing (21.2 in, magneto.A.station.spacing), the right
man A at the anchor and the left man B one spacing to A's left (+x), each playing any at-line clip of the
27-in line in any posture variant, at four phase offsets: share of frames in which an arm capsule of one
enters an arm or the trunk of the other. Same capsules and radii as world/blender/diag_arms_r09.py
--pairs (which pooled only equal clips into the runtime table), here for every clip pair, vectorised.
Also the face elevation per (body, variant, clip): the head's face direction above the horizontal, deg
(max over frames), as diag_arms_r09.measure_pose.

    HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/r10/neighbours_mixed.py -- <out.json> [--fps 10]

Output: {"pairs": [{a: [body, v, clip], b: [...], phase, hit}], "gaze": [{body, variant, clip, elev_max, elev_mean}]}
(hit = 1 if any frame of the pair-phase has an arm in the neighbour).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))

import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUTF = argv[0] if argv else os.path.join(HERE, "neighbours_mixed.json")
FPS = float(argv[argv.index("--fps") + 1]) if "--fps" in argv else 10.0
BODIES = ("b1", "b2", "b3", "b4", "b5")
VARS = ("v0", "v1", "v2")
CLIPS = ("wait.h27", "place.small_part.magnet.h27", "place.small_part.h27", "fasten.wrench.h27", "work.generic.h27",
         "push.slide.h27", "fasten.brace.bolt.h27", "fasten.brace.screw.h27", "fasten.geared_driver.bolt.h27",
         "fasten.geared_driver.screw.h27")
SPACING = 21.2 * 0.0254
ARM_R, TRUNK_R = 0.045, 0.14


def joint(S, sk, bone, end):
    Sb = Matrix(np.array(S[cr.BONE_ORDER.index(bone)]).tolist())
    return Sb @ Vector(sk.bones[bone][end])


def man(sk, poses):
    segs, el = [], []
    for P in poses:
        S = cr.skin_matrices(sk, P)
        row = []
        for s in "LR":
            for b in ("upperarm_" + s, "forearm_" + s, "hand_" + s):
                row.append([tuple(joint(S, sk, b, 0)), tuple(joint(S, sk, b, 1))])
        row.append([tuple(joint(S, sk, "hips", 0)), tuple(joint(S, sk, "neck", 0))])
        segs.append(row)
        Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
        fwd = (Sh.to_3x3() @ Vector((0.0, -1.0, 0.0))).normalized()
        el.append(math.degrees(math.asin(max(-1.0, min(1.0, fwd.z)))))
    return np.array(segs), np.array(el)      # (frames, 7, 2, 3)


def segdist(p1, q1, p2, q2):
    """Vectorised closest distance between segments (arrays (..., 3))."""
    d1, d2, r = q1 - p1, q2 - p2, p1 - p2
    a = (d1 * d1).sum(-1)
    e = (d2 * d2).sum(-1)
    f = (d2 * r).sum(-1)
    c = (d1 * r).sum(-1)
    b = (d1 * d2).sum(-1)
    den = a * e - b * b
    s = np.where(den > 1e-12, np.clip((b * f - c * e) / np.where(den > 1e-12, den, 1.0), 0, 1), 0.0)
    t = (b * s + f) / np.maximum(e, 1e-12)
    s = np.where(t < 0, np.clip(-c / np.maximum(a, 1e-12), 0, 1), np.where(t > 1, np.clip((b - c) / np.maximum(a, 1e-12), 0, 1), s))
    t = np.clip(t, 0, 1)
    return np.linalg.norm((p1 + d1 * s[..., None]) - (p2 + d2 * t[..., None]), axis=-1)


def pair_hit(A, B):
    """A, B: (frames, 7, 2, 3) aligned frame by frame (B already offset). 1 if any frame collides."""
    aA, tA = A[:, :6], A[:, 6]
    aB, tB = B[:, :6], B[:, 6]
    # arm of A against trunk of B and the reverse
    d1 = segdist(aA[:, :, 0], aA[:, :, 1], tB[:, None, 0], tB[:, None, 1]) - (ARM_R + TRUNK_R)
    d2 = segdist(aB[:, :, 0], aB[:, :, 1], tA[:, None, 0], tA[:, None, 1]) - (ARM_R + TRUNK_R)
    # arm against arm
    d3 = segdist(aA[:, :, None, 0], aA[:, :, None, 1], aB[:, None, :, 0], aB[:, None, :, 1]) - 2 * ARM_R
    dmin = np.minimum(np.minimum(d1.min(axis=1), d2.min(axis=1)), d3.reshape(len(A), -1).min(axis=1))
    return int((dmin < 0).any()), float(dmin.min())


def main():
    ctx = cc.build_context()
    men, gaze = {}, []
    for bid in BODIES:
        for v in VARS:
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            sk.variant = v
            sol = cr.Solver(sk)
            clips = {c.name: c for c in cc.make_clips(sk, ctx)}
            for nm in CLIPS:
                c = clips.get(nm)
                if c is None:
                    continue
                ts, poses, _, _ = cb.sample(sk, sol, c, FPS)
                segs, el = man(sk, poses)
                men[(bid, v, nm)] = segs
                gaze.append(dict(body=bid, variant=v, clip=nm, elev_max=round(float(el.max()), 1),
                                 elev_mean=round(float(el.mean()), 1)))
            print("men %s %s done" % (bid, v), flush=True)
    keys = sorted(men)
    off = np.array([SPACING, 0.0, 0.0])
    rows = []
    for ka in keys:
        A = men[ka]
        for kb in keys:
            B = men[kb] + off
            n = len(A)
            for ph in range(4):
                j = (np.arange(n) + ph * len(B) // 4) % len(B)    # same time base, as diag_arms_r09
                hit, worst = pair_hit(A, B[j])
                rows.append(dict(a=list(ka), b=list(kb), phase=ph, hit=hit, worst_cm=round(100 * worst, 1)))
    out = dict(note=__doc__.strip(), fps=FPS, spacing_m=SPACING, pairs=rows, gaze=gaze)
    with open(OUTF, "w") as f:
        json.dump(out, f)
    hits = sum(r["hit"] for r in rows)
    print("MIXED pairs %d pair-phases, with an arm in the neighbour %d (%.1f %%)" % (len(rows), hits, 100.0 * hits / len(rows)), flush=True)


main()
