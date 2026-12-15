"""Crowd r25 (D137 ruling 1, QA round 14 R108: the nearest man in brace stance v3 "stares sideways at the lens"):
where the face points in the 27 in brace clips. For every body and posture variant (v0..v4), per clip, over its
frames at 15 fps: the angle between the face's forward axis and the line from the eyes to the brace tip (the part
under his hands; mean and max, deg), the face's forward axis below level (mean and min, deg; + = down) and its yaw
to his right of straight ahead (mean, deg; + = his right, which is down the line). Writes JSON with --out.

    blender -b --factory-startup -P world/blender/diag_gaze.py -- [--out build/r25/gaze.json] [--bodies b1,b2]
        [--variants v0,v3] [--clips fasten.brace.bolt.h27,fasten.brace.screw.h27] [--looks "file|0,0|-0.1,0.05"]

--looks: a scan; each set replaces char_clips.BRACE_R08["h27"]["look"] (gaze offset from the fastener, m, his x and
up) for every variant ("file" = the file's values). Also per row: face cover as diag_brace_r08.py (share of frames
with a hand bone tail or the brace head in the 15 cm box before the face; make_clip_exclusions.mts excludes a pair
above 0 %) and chin clearance (cm; chin above the hand on the brace head; < 0 is excluded by the chin rule).

A diagnostic: never part of a score. Uses the build's clip code (char_clips.make_clips), not the shipped glbs.
The eye point is the solver's own (char_rig.Solver.head: the head bone plus 0.09 H along its axis).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import copy  # noqa: E402

import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402


def opt(name, default=None):
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default


def face(P, sk):
    H = P["head"]
    eye = H.translation + H.col[1].xyz.normalized() * 0.09 * sk.H
    fwd = (H.to_3x3() @ Vector((0, 0, 1))).normalized()
    return eye, fwd


BOX = 0.15


def cover(sk, P, S_, shown):
    """diag_brace_r08.measure's face box and chin, for one pose."""
    S = cr.skin_matrices(sk, P)
    Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
    h0 = Vector(sk.bones["head"][0])
    fc = Sh @ (h0 + Vector((0, -0.09, 0.02)))
    k = sk.H / 1.70
    chin = Sh @ (h0 + Vector((0.0, -0.075 * k, -0.025 * k)))

    def inbox(pts):
        return any((d.y < 0.02 and abs(d.x) < BOX and abs(d.z) < BOX) for d in (p - fc for p in pts))
    hands, top = [], {}
    for hb in ("hand_L", "hand_R"):
        Sb = Matrix(np.array(S[cr.BONE_ORDER.index(hb)]).tolist())
        a, b = Sb @ Vector(sk.bones[hb][0]), Sb @ Vector(sk.bones[hb][1])
        hands.append(b)
        top[hb] = max(a.z, b.z)
    ph = P["prop"] @ S_["grip_head"]
    hh = "hand_" + getattr(cc, "BRACE_HEAD_HAND", "L")
    return inbox(hands), bool(shown and inbox([ph])), chin.z - top[hh]


def main():
    ctx = cc.build_context()
    base_look = copy.deepcopy(cc.BRACE_R08["h27"]["look"])
    base_extra = {k: cc.BRACE_R08["h27"].get(k) for k in ("neck_max", "face_down_max")}
    if opt("--body-over"):
        # crowd r26: JSON body id -> values replacing BRACE_R08["h27"] for that body (brace_params "body"); a scan only
        cc.BRACE_R08["h27"].setdefault("body", {}).update(json.loads(opt("--body-over")))
    looks = (opt("--looks") or "file").split("|")
    clips = (opt("--clips") or "fasten.brace.bolt.h27,fasten.brace.screw.h27").split(",")
    bodies = (opt("--bodies") or "b1,b2,b3,b4,b5").split(",")
    variants = (opt("--variants") or ",".join(sorted(cr.VARIANTS))).split(",")
    rows = []
    for ls in looks:
        # crowd r26: "lx,lz[,neck_max[,face_down_max]]" (deg; 0 = the rig's limit) for a scan of the head limits
        f = [] if ls == "file" else [float(x) for x in ls.split(",")]
        cc.BRACE_R08["h27"]["look"] = base_look if ls == "file" else tuple(f[:2])
        for k, i in (("neck_max", 2), ("face_down_max", 3)):
            cc.BRACE_R08["h27"][k] = (f[i] or None) if len(f) > i else base_extra[k]
        for bid in bodies:
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
            sol = cr.Solver(sk)
            for v in variants:
                sk.variant = v
                made = {c.name: c for c in cc.make_clips(sk, ctx)}
                for name in clips:
                    c = made.get(name)
                    if c is None:
                        continue
                    rows.append(measure(ls, bid, v, name, sk, sol, c, ctx))
            sk.variant = None
        sel = [r for r in rows if r["look"] == ls]
        print("GAZE SUMMARY [%s] rows %d, off mean %.1f, off max %.1f, down min %.1f, face-covered %d, chin<0 %d" % (
            ls, len(sel), sum(r["offMean"] for r in sel) / max(1, len(sel)), max([r["offMax"] for r in sel] or [0]),
            min([r["pitchMin"] for r in sel] or [0]), sum(1 for r in sel if r["hand"] > 0 or r["head"] > 0),
            sum(1 for r in sel if r["chin_cm"] < 0)), flush=True)
    out = opt("--out")
    if out:
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        with open(out, "w") as f:
            json.dump(dict(tool="world/blender/diag_gaze.py", rows=rows), f, indent=1)
    print("gaze: %d rows" % len(rows))


def measure(ls, bid, v, name, sk, sol, c, ctx):
    ts, poses, vis, _ = cb.sample(sk, sol, c, 15)
    S_ = ctx["tools"][c.prop]
    offs, pitches, yaws = [], [], []
    hit_hand = hit_head = 0
    chin = 9.0
    for t, P, shown in zip(ts, poses, vis):
        eye, fwd = face(P, sk)
        work = (P["prop"] @ S_["tip"].to_4d()).xyz
        d = (work - eye).normalized()
        offs.append(math.degrees(math.acos(max(-1.0, min(1.0, fwd.dot(d))))))
        pitches.append(math.degrees(math.asin(max(-1.0, min(1.0, -fwd.z)))))
        yaws.append(math.degrees(math.atan2(-fwd.x, -fwd.y)))
        a, b, ch = cover(sk, P, S_, shown)
        hit_hand += a
        hit_head += b
        chin = min(chin, ch)
    n = max(1, len(ts))
    r = dict(look=ls, body=bid, variant=v, clip=name, frames=len(ts), offMean=round(sum(offs) / n, 1),
             offMax=round(max(offs), 1), pitchMean=round(sum(pitches) / n, 1), pitchMin=round(min(pitches), 1),
             yawRightMean=round(sum(yaws) / n, 1), hand=round(100.0 * hit_hand / n, 1),
             head=round(100.0 * hit_head / n, 1), chin_cm=round(100 * chin, 1))
    print("gaze [%s] %s %s %-24s off %5.1f (max %5.1f)  down %5.1f (min %5.1f)  yaw right %5.1f | face hand %5.1f head %5.1f %% | chin %5.1f cm"
          % (ls, bid, v, name, r["offMean"], r["offMax"], r["pitchMean"], r["pitchMin"], r["yawRightMean"],
             r["hand"], r["head"], r["chin_cm"]), flush=True)
    return r


if __name__ == "__main__":
    main()
