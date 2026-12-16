"""Crowd r29 (QA round 16, W02: "one man's blocky head is buried in his neighbour's back"): a man's head (head and
neck skin, cap) inside his neighbour's worn clothing, which check_workers.check_scene does not count (it counts
vertices inside the neighbour's BARE body, REF; a coat stands 1 to 8 cm off the back, so a head in the coat's back is
at most "within 30 mm" there, or nothing).

For every pair of simulated men in the who records given (tools/who.ts; roots within PAIR_M), both posed as
check_scene poses them (build solver, posture variant of the record, runtime stance of char_stance, stance turn of
crowd.ts, mirror), at the record's clip times and, with sweep, at the record's times plus dt for dt in 0..CYCLE_S
(both men advance together, as they do on screen), the measure is:
  headIn   vertices of A's head (body vertices whose dominant joint is head or neck, plus his cap) behind the outer
           surface of B's worn pieces (nearest point on B's worn mesh, sign of its normal), up to 0.15 m deep, and
           not inside B's bare body (those check_scene already counts); both directions
  depth    the deepest of those (m, distance to B's worn surface)
  bare     A's head vertices inside B's bare body (check_scene's own test, head only)
Worn pieces: check_workers.CROWD_PIECES (the jacket outfit), as check_scene.

    blender -b --factory-startup -P world/blender/diag_head_in_back.py -- <out.json> [sweep] [ids=a,b] [cam=x,y,z] <who.json> ...

With cam= (the view's camera, world): hidAbyB = share of A's head vertices (every 4th) that B's worn clothes hide from it.

A diagnostic: never part of a score. Uses the build's clip code, not the shipped glbs.
"""
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import char_stance  # noqa: E402
import check_workers as cw  # noqa: E402

PAIR_M = 1.5
MAX_D = 9.0
DEPTH_M = 0.10
GAP_M = 0.30          # the least head-to-clothes distance is searched this far (9.0 = none within it)
CYCLE_S, CYCLE_STEP = 10.0, 0.25
HEAD_J = (cr.BONE_ORDER.index("head"), cr.BONE_ORDER.index("neck"))
_CACHE = {}
CAM = None   # crowd r29: the view camera (world, three.js frame) for the hidden-head share; cam=x,y,z


def _body(bid, var, ctx):
    key = (bid, var)
    if key not in _CACHE:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sk.variant = var
        if (bid, "arrays") not in _CACHE:
            arr, keep = cw._crowd_arrays(sk, 0)
            dom = arr["J"][np.arange(len(arr["J"])), np.argmax(arr["W"], axis=1)]
            caps = [cr.PC[p] for p in ("cap_flat",) if p in cr.PC]
            head = np.where((np.isin(dom, HEAD_J) & (arr["PIECE"] == cr.PC["body"])) | np.isin(arr["PIECE"], caps))[0]
            # faces of the worn pieces, re-indexed into keep
            F = np.asarray(arr["F"])
            inkeep = np.zeros(len(arr["V"]), bool)
            inkeep[keep] = True
            fk = F[inkeep[F].all(axis=1)]
            remap = -np.ones(len(arr["V"]), int)
            remap[keep] = np.arange(len(keep))
            _CACHE[(bid, "arrays")] = (arr, keep, head, remap[fk])
        _CACHE[key] = (sk, cr.Solver(sk), {c.name: c for c in cc.make_clips(sk, ctx)}, {})
    return _CACHE[key], _CACHE[(bid, "arrays")]


def pose(m, ctx, dt=0.0):
    name, var = m["clip"], None
    if re.search(r"\.v\d$", name):
        name, var = name[:-3], name[-2:]
    (sk, sol, clips, samp), (arr, keep, head, FW) = _body(m["body"], var, ctx)
    c = clips[name]
    if name not in samp:
        sk.variant = var
        samp[name] = cb.sample(sk, sol, c, 30)[:2]
    ts, poses = samp[name]
    tt = (m["t"] + dt) % c.duration if c.duration > 0 else 0.0
    P_ = poses[min(range(len(ts)), key=lambda i: abs(ts[i] - tt))]
    if not re.match(r"(walk|carry)\.", m["clip"]):
        P_ = char_stance.apply(P_, char_stance.params(m["id"]))
    S = cr.skin_matrices(sk, P_)
    XA = np.asarray(cr.lbs(arr, S)[0], dtype=float)
    Xr = np.asarray(cr.lbs(arr["REF"], S)[0], dtype=float)
    root, yaw = cw._stance_root(m["pos"], m["yaw"], m["id"], m["clip"])
    sx = -1.0 if m["mirror"] else 1.0
    cy, sy = math.cos(yaw), math.sin(yaw)

    def to_world(A):
        g = np.stack([A[:, 0] * sx, A[:, 2], -A[:, 1]], axis=1)
        return np.stack([cy * g[:, 0] + sy * g[:, 2] + root[0], g[:, 1] + root[1],
                         -sy * g[:, 0] + cy * g[:, 2] + root[2]], axis=1)
    FR = np.asarray(arr["REF"]["F"])
    if sx < 0:
        FR, FW = FR[:, ::-1], FW[:, ::-1]
    W = to_world(XA[keep])
    J = to_world(np.array([list(P_[b].translation) for b in ("head", "hand_L", "hand_R")]))
    return dict(m=m, J=J, H=to_world(XA[head]), W=W, FW=FW, R=to_world(Xr), FR=FR, root=root,
                headTop=float(to_world(XA[head])[:, 1].max()))


def head_in(a, b):
    """A's head vertices behind B's worn outer surface (and not inside his bare body), deepest; A's head in B's bare."""
    lo, hi = b["W"].min(0) - GAP_M, b["W"].max(0) + GAP_M
    sel = np.where(((a["H"] >= lo) & (a["H"] <= hi)).all(axis=1))[0]
    head_in.gap = 9.0
    head_in.hid = None
    if not len(sel):
        return 0, 0.0, 0
    tw = BVHTree.FromPolygons([tuple(v) for v in b["W"]], [tuple(int(i) for i in f) for f in b["FW"]])
    bare_idx = []
    nb, _ = cw._inside_count(b["R"], b["FR"], a["H"][sel], idx_out=bare_idx)
    bare = set(bare_idx)
    n, d, gap = 0, 0.0, 9.0
    for k, i in enumerate(sel):
        v = Vector(a["H"][i])
        q, nrm, _, dist = tw.find_nearest(v, GAP_M)
        if q is None:
            continue
        if (v - q).dot(nrm) >= 0 or dist > DEPTH_M:
            gap = min(gap, dist)
        elif k not in bare:
            n += 1
            d = max(d, dist)
    head_in.gap = gap
    # crowd r29: share of A's head vertices that B's clothes hide from the camera (CAM), when one is given
    head_in.hid = None
    if CAM is not None:
        c = Vector(CAM)
        hid = tot = 0
        for i in range(0, len(a["H"]), 4):
            v = Vector(a["H"][i])
            dv = v - c
            L = dv.length
            hit = tw.ray_cast(c, dv / L, L - 0.005)[0]
            tot += 1
            hid += 1 if hit is not None else 0
        head_in.hid = hid / max(1, tot)
    return n, d, nb


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    cycle = "sweep" in argv
    ids = next((a[4:].split(",") for a in argv if a.startswith("ids=")), None)
    # cam=x,y,z applies to the who records after it (one camera per view)
    paths, cam = [], None
    for a in argv[1:]:
        if a.startswith("cam="):
            cam = tuple(float(x) for x in a[4:].split(","))
        elif a.endswith(".json"):
            paths.append((a, cam))
    global CAM
    ctx = cc.build_context()
    res = []
    for p, CAM in paths:
        who = json.load(open(p))
        men = [m for m in who["men"] if not m["bg"] and m["d"] <= MAX_D and (ids is None or m["id"] in ids)]
        rows = []
        for i in range(len(men)):
            for j in range(i + 1, len(men)):
                A, B = men[i], men[j]
                if math.hypot(A["pos"][0] - B["pos"][0], A["pos"][2] - B["pos"][2]) > PAIR_M:
                    continue
                dts = [k * CYCLE_STEP for k in range(int(CYCLE_S / CYCLE_STEP) + 1)] if cycle else [0.0]
                per = []
                for dt in dts:
                    a, b = pose(A, ctx, dt), pose(B, ctx, dt)
                    n1, d1, x1 = head_in(a, b)
                    g1, h1 = head_in.gap, head_in.hid
                    n2, d2, x2 = head_in(b, a)
                    g2, h2 = head_in.gap, head_in.hid
                    per.append(dict(dt=dt, gapAB_m=round(g1, 4), gapBA_m=round(g2, 4), hidAbyB=h1, hidBbyA=h2, aInB=n1, aInBdeep_m=round(d1, 4), aInBbare=x1, bInA=n2, bInAdeep_m=round(d2, 4), bInAbare=x2))
                worst = max(per, key=lambda r: r["aInB"] + r["bInA"])
                row = dict(a=A["id"], b=B["id"], bodyA=A["body"], bodyB=B["body"], clipA=A["clip"], clipB=B["clip"],
                           tA=A["t"], tB=B["t"], rootGap_m=round(math.hypot(A["pos"][0] - B["pos"][0], A["pos"][2] - B["pos"][2]), 3),
                           framesWith=sum(1 for r in per if r["aInB"] + r["bInA"]), frames=len(per),
                           minGap_m=min(min(r["gapAB_m"], r["gapBA_m"]) for r in per),
                           jointsA=[[round(x, 3) for x in v] for v in pose(A, ctx)["J"]],
                           jointsB=[[round(x, 3) for x in v] for v in pose(B, ctx)["J"]],
                           maxVerts=worst["aInB"] + worst["bInA"],
                           deepest_m=max(max(r["aInBdeep_m"], r["bInAdeep_m"]) for r in per), atZero=per[0], per=per if cycle else None)
                rows.append(row)
                print("%s %s|%s gap at the record %.3f / %.3f m, least over the sweep %.3f m, head in clothes %d frames; head hidden by the other %s / %s" % (
                    who["name"], A["id"], B["id"], per[0]["gapAB_m"], per[0]["gapBA_m"], row["minGap_m"], row["framesWith"],
                    per[0]["hidAbyB"], per[0]["hidBbyA"]), flush=True)
                if row["maxVerts"]:
                    print("%s %s(%s %s) | %s(%s %s): head in the other's clothes in %d of %d frames, max %d vertices, deepest %.3f m; at the record: %s" % (
                        who["name"], A["id"], A["body"], A["clip"], B["id"], B["body"], B["clip"], row["framesWith"], row["frames"],
                        row["maxVerts"], row["deepest_m"], per[0]), flush=True)
        bad = [r for r in rows if r["atZero"]["aInB"] + r["atZero"]["bInA"]]
        print("%s: %d pairs, %d with a head in the other's clothes at the record time, %d over the sweep" % (
            who["name"], len(rows), len(bad), sum(1 for r in rows if r["maxVerts"])), flush=True)
        res.append(dict(who=os.path.basename(p), cam=CAM, pairs=len(rows), headInAtRecord=len(bad),
                        headInOverSweep=sum(1 for r in rows if r["maxVerts"]), rows=rows))
    with open(out, "w") as f:
        json.dump(dict(tool="world/blender/diag_head_in_back.py", cycle=cycle, depth_m=DEPTH_M, pairM=PAIR_M, results=res), f, indent=1)


if __name__ == "__main__":
    main()
