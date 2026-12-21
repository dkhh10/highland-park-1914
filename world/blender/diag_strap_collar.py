"""Crowd r37 (D205 "the R112 near man's collar notch"): does the long apron's neck strap pass under a shirt collar?

    blender -b --factory-startup -P world/blender/diag_strap_collar.py -- [--bodies b1,b2,b3,b4,b5] [--lod 0]
            [--posed] [--clips inspect.piston.h35,work.generic.h35] [--out file.json]

The neck strap (char_garment_lod.apron_straps) is laid on the dense draped shirts (char_garments.build), which have
no collar: the collar's stand and turned-down fall are built later, per LOD, from the shirt's neck opening
(char_garment_lod.garment_lod, rings). Where the strap's path crosses the fall's footprint it runs under the fall, and
from behind the fall bridges over it: a dark slot under the collar and the strap rising out of it (R112, the North
inspector, b4, shirt_long with the long apron).

Rest pose (default), per body: the shirt_long soft collar and the shirt_rolled band collar of that LOD (captured from
garment_lod's rings) and the apron_long neck strap (apron_straps, first strap). Prints
  under: strap vertices whose outward normal ray meets the collar within 4 cm (the strap is under the collar);
  clear: the smallest distance from the strap's vertices to the collar's vertices, mm.
Also the braces (char_garment_lod.braces) above the chest joint against the same collars.
--posed: also the shipped arrays (body_arrays, resolved), skinned in the frames of check_workers._pose_frames of
the given clips: strap vertices of apron_long and of the braces above the chest whose outward ray meets a shirt_long
or shirt_rolled triangle near the neck within 4 cm, per frame (max and mean over the frames). A diagnostic: never part of a score.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_garment_lod as gl  # noqa: E402
import char_garments as cg  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
LOD = int(opt("--lod", "0"))
CLIPS = opt("--clips", "inspect.piston.h35,work.generic.h35,fasten.wrench.h35,place.small_part.h35,idle.stand").split(",")
OUT = opt("--out", "")
REACH = 0.04
# --strap X,BACK: char_garment_lod.NECK_STRAP_X and NECK_STRAP_BACK for a sweep (rest only)
if "--strap" in argv:
    gl.NECK_STRAP_X, gl.NECK_STRAP_BACK = (float(v) for v in opt("--strap", "").split(","))
    print("neck strap X %.3f BACK %.3f" % (gl.NECK_STRAP_X, gl.NECK_STRAP_BACK))
# --braces X: char_garment_lod.BRACE_SHOULDER_X for a sweep (rest only)
if "--braces" in argv:
    gl.BRACE_SHOULDER_X = float(opt("--braces", "0.0864"))
    print("braces shoulder X %.4f" % gl.BRACE_SHOULDER_X)

CAP = {"collars": [], "cur": None}
_rings, _glod = gl.rings, gl.garment_lod


def rings(P, Nn, A, Wl, spec, closed=True, stand=None):
    V, F, W = _rings(P, Nn, A, Wl, spec, closed, stand=stand)
    if stand is not None:
        CAP["collars"].append((CAP["cur"], V.copy(), np.asarray(F).copy()))
    return V, F, W


def garment_lod(gid, g, lod, L, target):
    CAP["cur"] = gid
    return _glod(gid, g, lod, L, target)


gl.rings = rings


def tree(V, F):
    return BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [tuple(int(i) for i in f) for f in F])


def under_count(SV, SN, bvh):
    n = 0
    for p, d in zip(SV, SN):
        d = Vector(tuple(d))
        if d.length < 1e-9:
            continue
        d.normalize()
        hit = bvh.ray_cast(Vector(tuple(p)) + d * 1e-4, d, REACH)[0]
        if hit is not None:
            n += 1
    return n


res = {"bodies": {}, "lod": LOD}
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    b = mb._base(sk)
    G = cg.build(sk, b, cg.working_poses(sk))
    L = cg.landmarks(sk, b)
    CAP["collars"] = []
    for gid in ("shirt_long", "shirt_rolled"):
        garment_lod(gid, G[gid], LOD, L, cg.BUDGET[gid][LOD] + mb.LOD_EXTRA.get((gid, LOD), 0))
    st = gl.apron_straps("apron_long", G, G["apron_long"], b, L, LOD)
    # the neck strap is the first part of apron_straps: its vertices come first in the merge
    n_neck = 2 * (18 if LOD == 0 else 10)
    br = gl.braces(G, b, L, LOD)
    # braces: the vertices over the shoulders and the upper back (above the chest joint)
    bsel = np.asarray(br["V"])[:, 2] > sk.bones["chest"][0].z
    row = {}
    for strap_id, SV, SN in (("apron_long neck strap", np.asarray(st["V"])[:n_neck], np.asarray(st["N"])[:n_neck]),
                             ("braces", np.asarray(br["V"])[bsel], np.asarray(br["N"])[bsel])):
        for gid, CV, CF in CAP["collars"]:
            bvh = tree(CV, CF)
            dmin = min(float(np.min(np.linalg.norm(CV - p, axis=1))) for p in SV)
            row["%s / %s" % (strap_id, gid)] = {"under": under_count(SV, SN, bvh), "of": len(SV), "clear_mm": round(1000 * dmin, 1)}
    print("STRAP-COLLAR rest %s lod%d: %s" % (bid, LOD, json.dumps(row)), flush=True)
    res["bodies"][bid] = {"rest": row}
    if "--posed" in argv:
        import char_bake as cb
        import char_clips as cc

        def pose_frames(sk, sol, c, fps=15, n_even=6):
            """check_workers._pose_frames: key times, the frame of deepest lean, n_even spread frames."""
            ts, poses, _, lean = cb.sample(sk, sol, c, fps)
            idx = set(int(round(i * (len(ts) - 1) / max(1, n_even - 1))) for i in range(n_even))
            idx.add(int(np.argmax(lean)))
            for k in c.key_times:
                idx.add(min(range(len(ts)), key=lambda i: abs(ts[i] - k)))
            return [(ts[i], poses[i]) for i in sorted(idx)]
        arr = cr.body_arrays(sk, LOD)
        P_, F, REG = arr["PIECE"], arr["F"], arr["REG"]
        top = sk.bones["chest"][1].z - 0.02 * sk.H
        straps = {}
        for sp in ("apron_long", "braces"):
            v_ = np.where((P_ == cr.PC[sp]) & (arr["V"][:, 2] > top))[0]
            straps[sp] = (v_, F[np.isin(F, v_).all(axis=1)])
        neck = np.array(sk.bones["neck"][0])
        coll = {}
        for gid in ("shirt_long", "shirt_rolled"):
            fs = F[(P_[F] == cr.PC[gid]).all(axis=1)]
            c = arr["V"][fs].mean(axis=1)
            near = (np.abs(c[:, 2] - neck[2]) < 0.06 * sk.H / 1.7) & (np.linalg.norm(c[:, :2] - neck[:2], axis=1) < 0.12 * sk.H / 1.7)
            coll[gid] = fs[near]
        ctx = cc.build_context()
        sol = cr.Solver(sk)
        posed = {}
        for c in cc.make_clips(sk, ctx):
            if c.name not in CLIPS:
                continue
            cnt = {"%s / %s" % (sp, g): [] for sp in straps for g in coll}
            for t, P in pose_frames(sk, sol, c):
                X, _ = cr.lbs(arr, cr.skin_matrices(sk, P))
                for sp, (sv, sf) in straps.items():
                    N = cr.vertex_normals(X, sf)
                    for g, fs in coll.items():
                        cnt["%s / %s" % (sp, g)].append(under_count(X[sv], N[sv], tree(X, fs)) if len(fs) else 0)
            posed[c.name] = {g: {"max": int(max(v)), "mean": round(float(np.mean(v)), 1)} for g, v in cnt.items()}
            print("STRAP-COLLAR posed %s %s: %s (strap vertices above the chest: %s)" % (
                bid, c.name, json.dumps(posed[c.name]), {sp: len(v[0]) for sp, v in straps.items()}), flush=True)
        res["bodies"][bid]["posed"] = posed
if OUT:
    with open(OUT, "w") as f:
        json.dump(res, f, indent=1)
