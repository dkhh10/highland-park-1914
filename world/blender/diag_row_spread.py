"""Crowd r29 (QA round 16, W02: "the row still reads as copies: same trunk, arms and coat"): how much neighbouring
men of a rendered row differ in trunk lean, shoulder height, elbow angle and head yaw, posed as the runtime draws
the near men (build solver, the record's clip and posture variant at its clip time, char_stance per-man variation,
the stance turn of crowd.ts). Per man (character frame: X his left, Z up, -Y forward; metres, degrees):
  lean      trunk lean forward: angle of hips -> neck joint from vertical, toward his front
  side      trunk lean sideways (toward his left > 0)
  shoulder  height of the shoulder joints above his feet (mean of the two upperarm joints)
  shTilt    shoulder line tilt (left up > 0)
  elbowL/R  inner elbow angle (upperarm joint - elbow - wrist), 180 = straight
  spreadL/R elbow out from the shoulder, sideways (m, outward > 0)
  headYaw   head forward (horizontal) against the line's facing (record yaw), stance turn included (left > 0)
  headNod   head forward below the horizontal (down > 0)
Spread of each over the men given: SD, range. The men are the ones named (ids=...) in each record, or every
simulated man within MAX_D. Also writes each man's body (stature) and clip.

    blender -b --factory-startup -P world/blender/diag_row_spread.py -- <out.json> [ids=a,b,...] <who.json> ...

A diagnostic: never part of a score. Uses the build's clip code, not the shipped glbs.
"""
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import char_stance  # noqa: E402
import check_workers as cw  # noqa: E402

MAX_D = 9.0
_C = {}


def posed(m, ctx):
    name, var = m["clip"], None
    if re.search(r"\.v\d$", name):
        name, var = name[:-3], name[-2:]
    key = (m["body"], var)
    if key not in _C:
        sk = cr.Skeleton(cr.BODY_TYPES[m["body"]])
        sk.variant = var
        _C[key] = (sk, cr.Solver(sk), {c.name: c for c in cc.make_clips(sk, ctx)}, {})
    sk, sol, clips, samp = _C[key]
    c = clips[name]
    if name not in samp:
        sk.variant = var
        samp[name] = cb.sample(sk, sol, c, 30)[:2]
    ts, poses = samp[name]
    tt = m["t"] % c.duration if c.duration > 0 else 0.0
    P = poses[min(range(len(ts)), key=lambda i: abs(ts[i] - tt))]
    if os.environ.get("HP_R22_STANCE", "1") != "0" and not re.match(r"(walk|carry)\.", m["clip"]):
        P = char_stance.apply(P, char_stance.params(m["id"]))
    return P


def metrics(m, P):
    at = lambda b: P[b].translation.copy()
    hips, neck = at("hips"), at("neck")
    tr = neck - hips
    lean = math.degrees(math.atan2(-tr.y, tr.z))
    side = math.degrees(math.atan2(tr.x, tr.z))
    sL, sR = at("upperarm_L"), at("upperarm_R")
    out = dict(id=m["id"], body=m["body"], clip=m["clip"], t=m["t"], lean=lean, side=side,
               shoulder=(sL.z + sR.z) / 2, shTilt=math.degrees(math.atan2(sL.z - sR.z, abs(sL.x - sR.x))))
    for s, sg in (("L", 1), ("R", -1)):
        S, E, W = at("upperarm_" + s), at("forearm_" + s), at("hand_" + s)
        a, b = S - E, W - E
        out["elbow" + s] = math.degrees(a.angle(b)) if a.length > 1e-6 and b.length > 1e-6 else 180.0
        out["spread" + s] = (E.x - S.x) * sg
    hf = (P["head"].to_3x3() @ char_stance.HEAD_F)
    h = Vector((hf.x, hf.y, 0))
    yaw = math.degrees(math.atan2(h.x, -h.y)) if h.length > 1e-6 else 0.0   # 0 = his front (-Y); toward his left (+X) > 0
    if not re.match(r"(walk|carry)\.", m["clip"]):
        _, y2 = cw._stance_root(m["pos"], m["yaw"], m["id"], m["clip"])
        yaw += math.degrees(y2 - m["yaw"])
    out["headYaw"] = yaw
    out["headNod"] = math.degrees(math.atan2(-hf.z, math.hypot(hf.x, hf.y)))
    # crown: the head bone's tail (bone Y, char_rig.frame; length 0.13 H x head scale, char_rig.Skeleton) plus a flat
    # cap's crown of 0.02 m (estimate); the plates give cap tops
    bt = cr.BODY_TYPES[m["body"]]
    top = P["head"] @ Vector((0, 0.13 * bt["H"] * bt["head"], 0))
    out["capTop"] = top.z + 0.02
    return {k: (round(v, 4) if isinstance(v, float) else v) for k, v in out.items()}


def spread(rows):
    keys = ("capTop", "lean", "side", "shoulder", "shTilt", "elbowL", "elbowR", "spreadL", "spreadR", "headYaw", "headNod")
    res = {}
    for k in keys:
        v = [r[k] for r in rows]
        if len(v) < 2:
            continue
        mu = sum(v) / len(v)
        sd = math.sqrt(sum((x - mu) ** 2 for x in v) / (len(v) - 1))
        nb = [abs(v[i + 1] - v[i]) for i in range(len(v) - 1)]
        res[k] = dict(mean=round(mu, 4), sd=round(sd, 4), min=round(min(v), 4), max=round(max(v), 4),
                      meanNeighbourDiff=round(sum(nb) / len(nb), 4))
    return res


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    ids = next((a[4:].split(",") for a in argv if a.startswith("ids=")), None)
    paths = [p for p in argv[1:] if p.endswith(".json")]
    ctx = cc.build_context()
    res = []
    for p in paths:
        who = json.load(open(p))
        men = [m for m in who["men"] if not m["bg"] and m["d"] <= MAX_D and (ids is None or m["id"] in ids)]
        if ids:
            men.sort(key=lambda m: ids.index(m["id"]))
        rows = [metrics(m, posed(m, ctx)) for m in men]
        for r in rows:
            print(p.split("/")[-1], r, flush=True)
        sp = spread(rows)
        for k, v in sp.items():
            print("  %-9s %s" % (k, v), flush=True)
        res.append(dict(who=os.path.basename(p), men=rows, spread=sp))
    with open(out, "w") as f:
        json.dump(dict(tool="world/blender/diag_row_spread.py", stance=os.environ.get("HP_R22_STANCE", "1"), results=res), f, indent=1)


if __name__ == "__main__":
    main()
