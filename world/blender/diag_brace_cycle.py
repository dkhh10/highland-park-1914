"""Crowd r25 (D137 ruling 1, item 3: men through men, the v0-beside-v3 step of crowd.ts BRACE_ROW): which ordered
pair of brace stances puts one man into his neighbour in the rendered scenes, and which cycle order of the five
stances does least of it.

For every who record given (tools/who.ts), every pair of neighbouring 27 in brace men (fasten.brace.*.h27*, roots
within 0.8 m, the man on the left and the man on his right by the runtime's leftOf) is posed again with each ordered
pair of different stances (v0..v4) at his own root, facing, mirror, clip time and runtime stance (check_workers.
check_scene's posing), and measured as check_scene measures (vertices inside the other's bare body, deepest, within
30 mm) and by the horizontal distance between the two heads (head bones; small = one head behind the other when
seen along the line, the stacked caps of QA round 14 R108). Prints the table per ordered pair (left|right) and the 12 cycle orders that start with v0 and keep v0 and v3
apart, plus the current one, scored by the mean of their five steps. Crowd r27: every cycle of 2 to 5 stances,
scored by the mean over its steps (and its worst step).

    blender -b --factory-startup -P world/blender/diag_brace_cycle.py -- <out.json> <who.json> [<who.json> ...]

A diagnostic: never part of a score. Uses the build's clip code, not the shipped glbs.
"""
import itertools
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import char_stance  # noqa: E402
import check_workers as cw  # noqa: E402

VARS = ("v0", "v1", "v2", "v3", "v4")
BRACE = re.compile(r"^fasten\.brace\.[a-z]+\.h27(\.v\d)?$")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out, paths = argv[0], argv[1:]
    ctx = cc.build_context()
    cache = {}

    def pose(m, var):
        bid = m["body"]
        base = re.sub(r"\.v\d$", "", m["clip"])
        key = (bid, var)
        if key not in cache:
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            sk.variant = var
            if (bid, "arrays") not in cache:   # the mesh does not depend on the stance
                cache[(bid, "arrays")] = cw._crowd_arrays(sk, 0)
            arr, keep = cache[(bid, "arrays")]
            cache[key] = (sk, cr.Solver(sk), arr, keep, {c.name: c for c in cc.make_clips(sk, ctx)}, {})
        sk, sol, arr, keep, clips, samp = cache[key]
        c = clips[base]
        if base not in samp:
            sk.variant = var
            samp[base] = cb.sample(sk, sol, c, 30)[:2]
        ts, poses = samp[base]
        tt = m["t"] % c.duration if c.duration > 0 else 0.0
        P_ = poses[min(range(len(ts)), key=lambda i: abs(ts[i] - tt))]
        P_ = char_stance.apply(P_, char_stance.params(m["id"]))
        S = cr.skin_matrices(sk, P_)
        X = np.asarray(cr.lbs(arr, S)[0], dtype=float)[keep]
        Xr = np.asarray(cr.lbs(arr["REF"], S)[0], dtype=float)
        root, yaw = cw._stance_root(m["pos"], m["yaw"], m["id"], m["clip"])
        sx = -1.0 if m["mirror"] else 1.0
        cy, sy = math.cos(yaw), math.sin(yaw)

        def to_world(A):
            g = np.stack([A[:, 0] * sx, A[:, 2], -A[:, 1]], axis=1)
            return np.stack([cy * g[:, 0] + sy * g[:, 2] + root[0], g[:, 1] + root[1],
                             -sy * g[:, 0] + cy * g[:, 2] + root[2]], axis=1)
        F = np.asarray(arr["REF"]["F"])
        if sx < 0:
            F = F[:, ::-1]
        hd = to_world(np.array([list(P_["head"].translation)]))[0]
        return to_world(X), to_world(Xr), F, hd

    table = {}
    npairs = 0
    for p in paths:
        who = json.load(open(p))
        men = [m for m in who["men"] if not m["bg"] and m["d"] <= 9.0 and BRACE.match(m["clip"])]
        left = lambda m: m["pos"][0] * math.cos(m["yaw"]) - m["pos"][2] * math.sin(m["yaw"])
        for a, b in itertools.combinations(men, 2):
            if math.hypot(a["pos"][0] - b["pos"][0], a["pos"][2] - b["pos"][2]) > 0.8:
                continue
            L, R = (a, b) if left(a) > left(b) else (b, a)
            npairs += 1
            for vl, vr in itertools.permutations(VARS, 2):
                XL, RL, FL, HL = pose(L, vl)
                XR, RR, FR, HR = pose(R, vr)
                gap = math.hypot(HL[0] - HR[0], HL[2] - HR[2])
                n1, d1 = cw._inside_count(RL, FL, XR)
                n2, d2 = cw._inside_count(RR, FR, XL)
                c1 = cw._near_count(RL, FL, XR, cw.SCENE_CLOTH_M)
                c2 = cw._near_count(RR, FR, XL, cw.SCENE_CLOTH_M)
                t = table.setdefault("%s|%s" % (vl, vr), dict(pairs=0, overlapping=0, vertices=0, deepest_m=0.0, within30=0,
                                                                     headGapMin_m=9.0, headGapSum_m=0.0))
                t["headGapMin_m"] = round(min(t["headGapMin_m"], gap), 3)
                t["headGapSum_m"] += gap
                t["pairs"] += 1
                t["vertices"] += n1 + n2
                t["overlapping"] += 1 if n1 + n2 else 0
                t["deepest_m"] = round(max(t["deepest_m"], d1, d2), 3)
                t["within30"] += c1 + c2
        print("%s: %d brace pairs so far" % (os.path.basename(p), npairs), flush=True)
    for k in sorted(table):
        t = table[k]
        t["headGapMean_m"] = round(t.pop("headGapSum_m") / max(1, t["pairs"]), 3)
        print("pair %s  %3d of %3d overlapping, %5d vertices, deepest %.3f m, %6d within 30 mm, head gap min %.3f mean %.3f m" % (
            k, t["overlapping"], t["pairs"], t["vertices"], t["deepest_m"], t["within30"], t["headGapMin_m"], t["headGapMean_m"]))

    def score(cyc):
        n = len(cyc)
        steps = ["%s|%s" % (cyc[i], cyc[(i + 1) % n]) for i in range(n)]
        return dict(order=list(cyc), steps=steps,
                    vertices=sum(table[s]["vertices"] for s in steps) / float(n),
                    overlapping=sum(table[s]["overlapping"] for s in steps) / float(n),
                    within30=sum(table[s]["within30"] for s in steps) / float(n),
                    deepest_m=max(table[s]["deepest_m"] for s in steps),
                    worstStep=max(table[s]["vertices"] for s in steps),
                    headGapMin_m=min(table[s]["headGapMin_m"] for s in steps))
    # crowd r27: cycles of 2 to 5 stances (each listed once, starting with its first stance in VARS order)
    cycles = []
    for k in range(2, len(VARS) + 1):
        for sub in itertools.combinations(VARS, k):
            cycles += [(sub[0],) + q for q in itertools.permutations(sub[1:])]
    scored = sorted((score(c) for c in cycles), key=lambda r: (r["vertices"], r["within30"]))
    for r in scored:
        apart = "v0|v3" not in r["steps"] and "v3|v0" not in r["steps"]
        print("cycle %-15s mean per step: %6.1f vertices (worst step %5d), %4.1f overlapping, %7.1f within 30 mm, deepest %.3f m, head gap min %.3f m%s%s" % (
            ",".join(r["order"]), r["vertices"], r["worstStep"], r["overlapping"], r["within30"], r["deepest_m"], r["headGapMin_m"],
            "" if apart else "  (v0 beside v3)", "  CURRENT" if r["order"] == ["v0", "v2"] else ""))
    with open(out, "w") as f:
        json.dump(dict(tool="world/blender/diag_brace_cycle.py", who=[os.path.basename(p) for p in paths], pairs=npairs,
                       table=table, cycles=scored), f, indent=1)


if __name__ == "__main__":
    main()
