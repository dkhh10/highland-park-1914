"""Crowd r24 (D130 ruling 4): how different the brace stances of the posture variants are, and whether the hands
still hold the brace. For every body and posture variant (v0..v4) of the 27 in brace clips: per clip, over its
frames at 15 fps, the mean pelvis height, trunk bend (pelvis to neck against the vertical), knee bend (hip-knee-ankle,
the mean of both legs), weight side (pelvis over the feet: - his right, + his left, as a share of the stance width),
foot stagger and width (ankles, m), head pitch (head forward axis below level, deg), and the worst hand-to-target
distance of the clip's contacts (m). Prints a table; writes the rows as JSON with --out.

    blender -b --factory-startup -P world/blender/diag_brace_stances.py -- [--out build/r24/brace_stances.json]
        [--clips fasten.brace.bolt.h27,fasten.brace.screw.h27] [--bodies b1,b2]

A diagnostic: never part of a score. Uses the build's clip code (char_clips.make_clips), not the shipped glbs.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402


def opt(name, default=None):
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default


def at(P, b):
    return P[b].translation.copy()


def angle(a, b, c):
    u, v = (a - b).normalized(), (c - b).normalized()
    return math.degrees(math.acos(max(-1.0, min(1.0, u.dot(v)))))


def main():
    ctx = cc.build_context()
    clips = (opt("--clips") or "fasten.brace.bolt.h27,fasten.brace.screw.h27").split(",")
    bodies = (opt("--bodies") or "b1,b2,b3,b4,b5").split(",")
    rows = []
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        for v in sorted(cr.VARIANTS):
            sk.variant = v
            made = {c.name: c for c in cc.make_clips(sk, ctx)}
            for name in clips:
                c = made.get(name)
                if c is None:
                    continue
                ts, poses, _, _ = cb.sample(sk, sol, c, 15)
                acc = dict(pelvis=0.0, trunk=0.0, knee=0.0, weight=0.0, stagger=0.0, width=0.0, head=0.0)
                worst = 0.0
                for t, P in zip(ts, poses):
                    hips, neck = at(P, "hips"), at(P, "neck")
                    aL, aR = at(P, "foot_L"), at(P, "foot_R")
                    acc["pelvis"] += hips.z
                    up = (neck - hips).normalized()
                    acc["trunk"] += math.degrees(math.acos(max(-1.0, min(1.0, up.z))))
                    acc["knee"] += 0.5 * (180.0 - angle(at(P, "thigh_L"), at(P, "shin_L"), aL)
                                          + 180.0 - angle(at(P, "thigh_R"), at(P, "shin_R"), aR))
                    w = max(abs(aL.x - aR.x), 1e-6)
                    acc["weight"] += (hips.x - 0.5 * (aL.x + aR.x)) / w
                    acc["stagger"] += aL.y - aR.y
                    acc["width"] += abs(aL.x - aR.x)
                    hf = P["head"].to_3x3() @ cr.HEAD_FWD if hasattr(cr, "HEAD_FWD") else P["head"].to_3x3().col[2]
                    acc["head"] += math.degrees(math.asin(max(-1.0, min(1.0, -hf.normalized().z))))
                    spec = c.fn(t)
                    for who, (label, pnt) in (spec.get("contacts") or {}).items():
                        if who == "tip":
                            got = (P["prop"] @ ctx["tools"][c.prop]["tip"].to_4d()).xyz
                        else:
                            got = sol.grip_point(P, who)
                        worst = max(worst, (got - pnt).length)
                n = max(len(ts), 1)
                r = dict(body=bid, variant=v, clip=name, frames=len(ts), worstGrip_m=round(worst, 4),
                         **{k: round(x / n, 3 if k in ("pelvis", "weight", "stagger", "width") else 1) for k, x in acc.items()})
                rows.append(r)
                print("%s %s %-24s pelvis %.3f trunk %5.1f knee %5.1f weight %+.2f stagger %+.3f width %.3f head %5.1f grip %.4f"
                      % (bid, v, name, r["pelvis"], r["trunk"], r["knee"], r["weight"], r["stagger"], r["width"], r["head"],
                         r["worstGrip_m"]))
        sk.variant = None
    out = opt("--out")
    if out:
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, "w") as f:
            json.dump(dict(tool="world/blender/diag_brace_stances.py", rows=rows), f, indent=1)
    print("brace stances: %d rows" % len(rows))


if __name__ == "__main__":
    main()
