"""Crowd r07 (Part A item 3, QA round 07 W04): the carried flywheel against the man who carries it.

For the clips that hold the unit (place.heavy_part.load/unload, carry.loop), every body, 15 fps:
  - body: vertices of the whole bare body (REF, lod 0) more than 1 cm inside the wheel's volume
    (a cylinder of the flywheel's radius and height in the prop frame, origin at its bottom face,
    axis = prop Z), while the unit is held; reported as the worst frame and the share of held frames
    with any such vertex, split into arm (upper arm, forearm) and trunk/head vertices;
  - posture: torso lean, face-down, neck flexion (char_rig limits 42 deg) and the head's roll and
    yaw against the chest (deg), worst over the clip;
  - grip: distance of each hand's grip point to its contact while held (cm, worst).
Usage: blender -b --factory-startup -P world/blender/diag_carry.py -- [--bodies b1] [--match unload]
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from mathutils import Matrix  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import check_workers as cw  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
MATCH = opt("--match", "heavy_part,carry.loop").split(",")
ctx = cc.build_context()
FR, FT = ctx["fw_r"], ctx["fw_top"]
INSIDE = 0.01
ARM = [cr.BONE_ORDER.index(n + s) for n in ("upperarm_", "forearm_") for s in "LR"]
HAND = [cr.BONE_ORDER.index(n + s) for n in ("hand_", "fingers_", "fingers2_", "thumb_") for s in "LR"]

ROWS = {}
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    # the whole bare MakeHuman body at full density (the REF of char_mh_build without building the
    # garments, which take minutes per body)
    import char_mh_build as mb
    bb = mb._base(sk)
    rj, rw = mb._top4(bb["W"])
    ref = dict(V=bb["V"], J=rj, W=rw)
    dom = ref["J"][np.arange(len(ref["J"])), np.argmax(ref["W"], axis=1)]
    is_arm = np.isin(dom, ARM)
    is_hand = np.isin(dom, HAND)
    for c in cc.make_clips(sk, ctx):
        if not any(m in c.name for m in MATCH):
            continue
        ts, poses, vis, _ = cb.sample(sk, sol, c, 15)
        held = 0
        worst = {"arm": 0, "trunk": 0}
        frames_hit = 0
        post = [0.0, 0.0, 0.0, 0.0, 0.0]
        grip = 0.0
        for t, P, shown in zip(ts, poses, vis):
            lean, fd, nf, _ = cw.posture_metrics(sk, sol, P)
            ch = P["chest"].to_3x3()
            hd = ch.inverted() @ P["head"].to_3x3()
            up = hd.col[1]
            roll = math.degrees(math.atan2(up.x, up.y))
            fw = hd.col[2]
            yaw = math.degrees(math.atan2(fw.x, fw.z))
            post = [max(post[0], lean), max(post[1], fd), max(post[2], nf), max(post[3], abs(roll)), max(post[4], abs(yaw))]
            sp = c.fn(t)
            for who, (label, pnt) in (sp.get("contacts") or {}).items():
                if who in "LR":
                    grip = max(grip, (sol.grip_point(P, who) - pnt).length)
            if not shown or c.prop != "unit":
                continue
            held += 1
            S = cr.skin_matrices(sk, P)
            X, _ = cr.lbs(ref, S)
            Mi = np.array(P["prop"].inverted())
            L = X @ Mi[:3, :3].T + Mi[:3, 3]
            r = np.hypot(L[:, 0], L[:, 1])
            ins = (r < FR - INSIDE) & (L[:, 2] > INSIDE) & (L[:, 2] < FT - INSIDE) & ~is_hand
            a = int((ins & is_arm).sum())
            tr = int((ins & ~is_arm).sum())
            worst["arm"] = max(worst["arm"], a)
            if tr > worst["trunk"]:
                bn, cn = np.unique(dom[ins & ~is_arm], return_counts=True)
                worst["by"] = {cr.BONE_ORDER[int(k)]: int(v) for k, v in zip(bn, cn)}
            worst["trunk"] = max(worst["trunk"], tr)
            frames_hit += (a + tr) > 0
            if "--frames" in argv and (a + tr) > 0:
                print("  FRAME t %.2f arm %d trunk %d head yaw %.0f roll %.0f lean %.0f hips z %.2f" % (t, a, tr, yaw, roll, lean, P["hips"].translation.z))
        print("CARRY %s %-30s held %3d hit %3d (%.0f%%) worst arm %4d trunk %4d | lean %.0f facedown %.0f neckflex %.0f roll %.0f yaw %.0f | grip %.1f cm" % (
            bid, c.name, held, frames_hit, 100.0 * frames_hit / max(1, held), worst["arm"], worst["trunk"],
            post[0], post[1], post[2], post[3], post[4], 100 * grip), worst.get("by", {}), flush=True)
        ROWS.setdefault(bid, {})[c.name] = dict(hit=round(100.0 * frames_hit / max(1, held), 1), arm=worst["arm"],
                                                trunk=worst["trunk"], headYaw=round(post[4]), neckFlex=round(post[2]),
                                                grip_cm=round(100 * grip, 2))

OUTJ = opt("--out", os.path.join(cc.REPO, "renders", "dev", "crowd", "r07", "carry.json"))
os.makedirs(os.path.dirname(OUTJ), exist_ok=True)
with open(OUTJ, "w") as f:
    json.dump(dict(inside_m=INSIDE, rows=ROWS), f, indent=1)
    f.write("\n")
print("wrote", OUTJ)
