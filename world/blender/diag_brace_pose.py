"""Crowd r27 (QA round 15 N5/N12: at W02 the near brace men read as one straight-legged stoop): what each brace stance
(char_rig VARIANTS v0..v4 on the 27 in brace clips) does with the legs, trunk, head and elbows, so a row order can be
chosen from stances that differ where a viewer looks (knees, lead foot, trunk, head height) and agree where the
neighbour is (the elbows).

Per body and stance, over the bolt and screw clips at 15 fps, means over frames:
  knee flexion L / R (deg, 0 = locked straight; 180 - the angle at the knee),
  pelvis and head height (m), trunk lean (hips -> neck from the vertical, deg),
  feet: lead foot ahead of the other (m, along his forward), stance width (m),
  elbows: lateral (his +X = left) and forward position of each elbow joint relative to the pelvis (m), and the widest
  lateral reach of either elbow over the clip (the arm envelope towards the neighbours).

    blender -b --factory-startup -P world/blender/diag_brace_pose.py -- <out.json> [--bodies b1,b2] [--vars v0,v2]

A diagnostic: never part of a score. Uses the build's clip code, not the shipped glbs.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402


def _t(P, b):
    return np.array(P[b].translation[:])


def knee(P, s):
    a, k, f = _t(P, "thigh_" + s), _t(P, "shin_" + s), _t(P, "foot_" + s)
    u, v = a - k, f - k
    c = float(np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v)))
    return 180.0 - math.degrees(math.acos(max(-1.0, min(1.0, c))))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    opt = lambda n, d: argv[argv.index(n) + 1] if n in argv else d
    bodies = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
    vars_ = opt("--vars", "v0,v1,v2,v3,v4").split(",")
    ctx = cc.build_context()
    rows = []
    for bid in bodies:
        for var in vars_:
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            sk.variant = var
            sol = cr.Solver(sk)
            for c in cc.make_clips(sk, ctx):
                if not (c.name.startswith("fasten.brace.") and c.name.endswith(".h27")):
                    continue
                ts, poses = cb.sample(sk, sol, c, 15)[:2]
                acc = {k: [] for k in ("kneeL", "kneeR", "pelvis", "head", "lean", "lead", "width", "elbLx", "elbLy",
                                       "elbRx", "elbRy", "elbWide")}
                for P in poses:
                    hp, nk, hd = _t(P, "hips"), _t(P, "neck"), _t(P, "head")
                    fl, fr = _t(P, "foot_L"), _t(P, "foot_R")
                    eL, eR = _t(P, "forearm_L") - hp, _t(P, "forearm_R") - hp
                    d = nk - hp
                    acc["kneeL"].append(knee(P, "L"))
                    acc["kneeR"].append(knee(P, "R"))
                    acc["pelvis"].append(hp[2])
                    acc["head"].append(hd[2])
                    acc["lean"].append(math.degrees(math.atan2(math.hypot(d[0], d[1]), d[2])))
                    acc["lead"].append(-(fl[1] - fr[1]))      # + = left foot ahead (forward is -Y)
                    acc["width"].append(abs(fl[0] - fr[0]))
                    acc["elbLx"].append(eL[0])
                    acc["elbLy"].append(-eL[1])
                    acc["elbRx"].append(eR[0])
                    acc["elbRy"].append(-eR[1])
                    acc["elbWide"].append(max(eL[0], -eR[0]))
                r = dict(body=bid, var=var, clip=c.name, **{k: round(float(np.mean(v)), 3) for k, v in acc.items()})
                r["elbLxMax"] = round(float(np.max(acc["elbLx"])), 3)
                r["elbRxMin"] = round(float(np.min(acc["elbRx"])), 3)
                rows.append(r)
                print("%s %s %-24s knee L %5.1f R %5.1f  pelvis %.3f head %.3f lean %5.1f  lead %+.3f width %.3f  "
                      "elbow L (%+.3f, %+.3f) max %+.3f  R (%+.3f, %+.3f) min %+.3f" % (
                          bid, var, c.name, r["kneeL"], r["kneeR"], r["pelvis"], r["head"], r["lean"], r["lead"], r["width"],
                          r["elbLx"], r["elbLy"], r["elbLxMax"], r["elbRx"], r["elbRy"], r["elbRxMin"]), flush=True)
    with open(out, "w") as f:
        json.dump(dict(tool="world/blender/diag_brace_pose.py", rows=rows), f, indent=1)


if __name__ == "__main__":
    main()
