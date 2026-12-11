"""Crowd pass 10: does the headwear block the eyes from level views? Camera-independent.

Line of sight: for every body, every headwear piece and every sampled frame of every clip, each
eye's front (the cornea: 'eyes'-region vertices within 4 mm of the eye's foremost point, skinned,
their centroid moved 1 mm out) casts rays: horizontal azimuth within +-30 deg of the head's facing
direction (projected to the horizontal), elevation -20 to +20 deg of level (5 x 5 rays per eye).
A ray is blocked by the headwear when it meets the headwear piece within 30 cm and before any
head skin (a ray stopped by the brow first is not the cap's doing). A frame counts as blocked when
any ray of either eye is. Prints per body and piece: blocked frames / frames, the share of rays
blocked, the share among the level rays (elevation -5..+5 deg), and the worst clips.
Usage: blender -b --factory-startup -P world/blender/diag_eyes.py -- [--bodies b1,b3] [--fps 5]
"""
import math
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


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
FPS = float(opt("--fps", "5"))
PIECES = opt("--pieces", ",".join(cr.HEAD_PIECES)).split(",")
CLIPS = opt("--clips", "")
CLIPS = CLIPS.split(",") if CLIPS else None
# --headrel: elevation measured from the head's own level (the face's forward direction) instead of
# the world's horizontal; the world-level test is the one that matters for a viewer standing by him
HEADREL = "--headrel" in argv
HEAD = cr.BONE_ORDER.index("head")
ctx = cc.build_context()
EL = np.radians(np.linspace(-20, 20, 5))
AZ = np.radians(np.linspace(-30, 30, 5))
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = cr.body_arrays(sk, 0)
    V, F, P, REG = arr["V"], arr["F"], arr["PIECE"], arr["REG"]
    eyes_all = np.where((P == cr.PC["body"]) & (REG == cr.R["eyes"]))[0]
    sides = []
    for s_ in (eyes_all[V[eyes_all, 0] > 0], eyes_all[V[eyes_all, 0] <= 0]):
        sides.append(s_[V[s_, 1] < V[s_, 1].min() + 0.004])
    eyes = np.concatenate(sides)
    skin = np.where((P == cr.PC["body"]) & (REG == cr.R["skin_head"]))[0]
    sf = F[np.isin(F, skin).all(axis=1)]
    rm = -np.ones(len(V), dtype=np.int64)
    rm[skin] = np.arange(len(skin))
    skin_arr, skin_f = dict(V=V[skin], J=arr["J"][skin], W=arr["W"][skin]), rm[sf]
    sub = {}
    for pc in PIECES:
        sel = np.where(P == cr.PC[pc])[0]
        if not len(sel):
            continue
        fs = F[np.isin(F, sel).all(axis=1)]
        remap = -np.ones(len(V), dtype=np.int64)
        remap[sel] = np.arange(len(sel))
        sub[pc] = (dict(V=V[sel], J=arr["J"][sel], W=arr["W"][sel]), remap[fs])
    eye_arr = dict(V=V[eyes], J=arr["J"][eyes], W=arr["W"][eyes])
    # rest-pose geometry of the flat caps: band front and peak edge relative to the eyes and brow
    ez = V[eyes, 2].mean()
    ey = V[eyes, 1].min()
    for pc in PIECES:
        if not pc.startswith("cap_flat") or pc not in sub:
            continue
        sel = np.where(P == cr.PC[pc])[0]
        cy = V[sel, 1].mean()
        mid = sel[np.abs(V[sel, 0]) < 0.02]
        front = mid[V[mid, 1] < cy]
        back = mid[(V[mid, 1] > cy) & (REG[mid] == cr.R["cap_band"])]
        band = front[REG[front] == cr.R["cap_band"]]
        tip = front[np.argmin(V[front, 1])]
        lowf = front[np.argmin(V[front, 2])]
        print("REST %s %-14s band front lowest %.1f cm above the eyes; peak tip %.1f cm ahead of the cornea, %.1f cm "
              "above the eyes (%.0f deg up from the cornea); lowest front point %.1f cm above the eyes; band back lowest %.1f cm" % (
                  bid, pc, 100 * (V[band, 2].min() - ez) if len(band) else float("nan"), 100 * (ey - V[tip, 1]),
                  100 * (V[tip, 2] - ez), math.degrees(math.atan2(V[tip, 2] - ez, ey - V[tip, 1])),
                  100 * (V[lowf, 2] - ez), 100 * (V[back, 2].min() - ez) if len(back) else float("nan")))
    if "--rest-only" in argv:
        continue
    sol = cr.Solver(sk)
    tot = {pc: [0, 0, 0, 0, 0, 0] for pc in sub}
    worst = {pc: {} for pc in sub}
    pitches = []
    for c in cc.make_clips(sk, ctx):
        if CLIPS and c.name not in CLIPS:
            continue
        ts, poses, _, _ = cb.sample(sk, sol, c, FPS)
        for Pz in poses:
            S = cr.skin_matrices(sk, Pz)
            E, _ = cr.lbs(eye_arr, S)
            fwd = np.array(S[HEAD])[:3, :3] @ np.array([0.0, -1.0, 0.0])
            yaw = math.atan2(fwd[0], -fwd[1])
            fh = Vector((math.sin(yaw), -math.cos(yaw), 0.0))
            hp = math.atan2(fwd[2], math.hypot(fwd[0], fwd[1]))
            pitches.append(math.degrees(hp))
            pitch = hp if HEADREL else 0.0
            ec = []
            for s_ in sides:
                k = np.isin(eyes, s_)
                ec.append(Vector(E[k].mean(axis=0)) + 0.001 * fh)
            Xs, _ = cr.lbs(skin_arr, S)
            ts_ = BVHTree.FromPolygons([Vector(x) for x in Xs], skin_f.tolist())
            rays = []
            for e in ec:
                for az in AZ:
                    for el in EL:
                        a, e2 = yaw + az, el + pitch
                        d = Vector((math.sin(a) * math.cos(e2), -math.cos(a) * math.cos(e2), math.sin(e2)))
                        hs = ts_.ray_cast(e, d, 0.30)
                        rays.append((e, d, hs[3] if hs[0] is not None else 1e9, abs(el) < math.radians(6)))
            for pc, (sa, fs) in sub.items():
                X, _ = cr.lbs(sa, S)
                t = BVHTree.FromPolygons([Vector(x) for x in X], fs.tolist())
                nb = nl = nlv = 0
                for e, d, dskin, lev in rays:
                    h = t.ray_cast(e, d, 0.30)
                    b = h[0] is not None and h[3] < dskin
                    nb += b
                    nl += lev
                    nlv += b and lev
                tot[pc][0] += nb > 0
                tot[pc][1] += 1
                tot[pc][2] += nb
                tot[pc][3] += len(rays)
                tot[pc][4] += nlv
                tot[pc][5] += nl
                if nb:
                    worst[pc][c.name] = worst[pc].get(c.name, 0) + 1
    pa = np.array(pitches)
    print("PITCH %s head pitch (deg, - = face down): median %.0f, 10th pct %.0f, min %.0f; frames below -20: %d / %d" % (
        bid, np.median(pa), np.percentile(pa, 10), pa.min(), int((pa < -20).sum()), len(pa)))
    for pc, (b, n, rb, rn, lb, ln) in tot.items():
        top = sorted(worst[pc].items(), key=lambda kv: -kv[1])[:3]
        print("EYES %s %-14s blocked %4d / %4d frames (%.1f %%); rays %.1f %%, level rays %.1f %%; worst clips %s" % (
            bid, pc, b, n, 100.0 * b / max(n, 1), 100.0 * rb / max(rn, 1), 100.0 * lb / max(ln, 1), top))
