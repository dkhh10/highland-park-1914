"""Crowd r09 diagnostic (QA round 09 W02: "forearms across their backs, no hand at the work").

For work clips (default: the 27-in brace clips) on every body and posture variant, per frame at --fps:
- behind: the largest distance (cm) by which a forearm point (elbow, mid-forearm, wrist) lies BEHIND the
  back surface of the trunk (character frame: he faces -y, the line is at -y; back surface = the
  spine/chest joint y plus half the chest depth, estimate 0.11 m at 1.70 m stature, scaled);
- inside: share of frames with a forearm point inside the trunk core (|dx| < half shoulder width - 2 cm,
  between hip and neck height, |dy| < a quarter of the depth), i.e. the arm passing through the torso;
- hands before trunk: mean over frames of the nearer wrist's distance (cm) in front of the trunk centre;
- face elevation: the head's face direction above (+) or below (-) the horizontal, deg (mean and max over
  frames); near 0 the man looks straight ahead across the line, i.e. into a matched camera opposite (R001);
- arm reach left / right: the farthest forearm or hand point to his left (+x) / right (-x) of the station
  anchor (cm, max over frames); two men side by side at the 27-in line's 21.2 in (53.8 cm) spacing touch
  when one's left reach plus the other's right reach exceeds it (QA round 09 R001: an arm through a neighbour);
- grips: worst distance (cm) of the left hand to the brace head and the right hand to the crank
  (check_workers.check_grips' way: sol.grip_point against the clip's contact point).
With --render it also writes a contact sheet (Workbench, no Cycles) of each clip at three phases from
behind-right (the W02 view: camera behind the men and above) and from the front-left:
renders/dev/crowd/r09/<--out>.png

    blender -b --factory-startup -P world/blender/diag_arms_r09.py -- [--bodies b1,b3] [--variants v0,v1,v2]
        [--clips fasten.brace.bolt.h27,fasten.brace.screw.h27] [--fps 10] [--render] [--out arms_before]
        [--json out.json] [--pairs] [--set h27.pitch=8,h27.dy=-0.04 (as diag_brace_r08)]
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
VARS = opt("--variants", "v0,v1,v2").split(",")
CLIPS = opt("--clips", "fasten.brace.bolt.h27,fasten.brace.screw.h27").split(",")
FPS = float(opt("--fps", "10"))
RENDER = "--render" in argv
OUT = os.path.join(cc.REPO, "renders", "dev", "crowd", "r09")
os.makedirs(OUT, exist_ok=True)

ctx = cc.build_context()
if opt("--set", ""):
    for kv in opt("--set", "").split(","):
        k, v = kv.split("=")
        parts = k.split(".")
        val = tuple(float(x) for x in v.split(":")) if ":" in v else float(v)
        if len(parts) == 3:
            grp = "var" if parts[1].startswith("v") else ("cell" if "v" in parts[1] else "body")
            cc.BRACE_R08[parts[0]].setdefault(grp, {}).setdefault(parts[1], {})[parts[2]] = val
        else:
            cc.BRACE_R08[parts[0]][parts[1]] = val


def joint(S, sk, bone, end):
    Sb = Matrix(np.array(S[cr.BONE_ORDER.index(bone)]).tolist())
    return Sb @ Vector(sk.bones[bone][end])


def measure_pose(sk, P):
    S = cr.skin_matrices(sk, P)
    k = sk.H / 1.70
    half_depth = 0.11 * k
    hip = joint(S, sk, "hips", 0)
    neck = joint(S, sk, "neck", 0)
    sh_l, sh_r = joint(S, sk, "upperarm_L", 0), joint(S, sk, "upperarm_R", 0)
    half_w = (sh_l - sh_r).length * 0.5 - 0.02
    # trunk frame: up = hip -> neck, right = shoulder R -> L projected, forward = right x up
    up = (neck - hip).normalized()
    lat = (sh_l - sh_r)
    lat = (lat - up * lat.dot(up)).normalized()
    back = lat.cross(up).normalized()          # +back = away from the work (he faces -y)
    if back.y < 0:
        back = -back
    mid = (hip + neck) * 0.5
    L = (neck - hip).length
    worst_behind, inside, reach = -9.0, False, 9.0
    for s in "LR":
        el = joint(S, sk, "forearm_" + s, 0)
        wr = joint(S, sk, "forearm_" + s, 1)
        reach = min(reach, -(wr - mid).dot(back))
        for p in (el, el.lerp(wr, 0.5), wr):
            d = p - mid
            b, x, u = d.dot(back), d.dot(lat), d.dot(up)
            worst_behind = max(worst_behind, b - half_depth)
            if abs(x) < half_w and abs(u) < L * 0.5 and abs(b) < 0.5 * half_depth:
                inside = True
    Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
    fwd = (Sh.to_3x3() @ Vector((0.0, -1.0, 0.0))).normalized()   # face direction (rest: -y)
    elev = math.degrees(math.asin(max(-1.0, min(1.0, fwd.z))))
    xs = []
    for s in "LR":
        for b in ("forearm_" + s, "hand_" + s):
            xs += [joint(S, sk, b, 0).x, joint(S, sk, b, 1).x]
    return worst_behind, inside, reach, elev, max(xs), -min(xs)


def stick_brace(M):
    """Stand-in brace drawn from the clip's sockets (D046 length and sweep), since the prop glb may still be
    the old 0.558 m one: shaft tip -> crank height, crank throw, crank -> head."""
    import bpy
    S = ctx["tools"]["prop.tool.brace"]
    tip, head, crank = S["tip"], S["grip_head"], S["grip_crank"]
    ax = tip + Vector((0, 0, crank.z - tip.z))
    pts = [tip, tip.lerp(ax, 0.35), Vector((crank.x, crank.y, tip.z + 0.35 * (crank.z - tip.z))), crank,
           Vector((crank.x, crank.y, crank.z + 0.06)), ax + Vector((0, 0, 0.09)), head]
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = (M @ a.to_4d()).xyz, (M @ b.to_4d()).xyz
        d = b - a
        if d.length < 1e-4:
            continue
        bpy.ops.mesh.primitive_cylinder_add(radius=0.008, depth=d.length, location=(a + b) * 0.5)
        o = bpy.context.active_object
        o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()


def run():
    rows = []
    sheet = []
    if RENDER:
        import char_render as rr
        import render_workers as rw  # noqa: F401  (its helpers: tile, scene_props)
    for bid in BODIES:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        arr = cr.body_arrays(sk, 0) if RENDER else None
        for v in VARS:
            sk.variant = v
            sol = cr.Solver(sk)
            clips = {c.name: c for c in cc.make_clips(sk, ctx)}
            for nm in CLIPS:
                c = clips.get(nm)
                if c is None:
                    continue
                ts, poses, vis, _ = cb.sample(sk, sol, c, FPS)
                wb, nin, grip, rch, els = -9.0, 0, {"L": 0.0, "R": 0.0, "tip": 0.0}, [], []
                lat_l, lat_r = -9.0, -9.0
                for t, P in zip(ts, poses):
                    b, i, rc, el, xl, xr = measure_pose(sk, P)
                    els.append(el)
                    lat_l, lat_r = max(lat_l, xl), max(lat_r, xr)
                    wb = max(wb, b)
                    nin += i
                    rch.append(rc)
                    spec = c.fn(t)
                    for who, (_lab, pnt) in (spec.get("contacts") or {}).items():
                        if who == "tip":
                            continue
                        grip[who] = max(grip[who], (sol.grip_point(P, who) - pnt).length)
                r = dict(body=bid, variant=v, clip=nm, behind_cm=round(100 * wb, 1),
                         inside_pct=round(100.0 * nin / max(1, len(poses)), 1),
                         reach_cm=round(100 * sum(rch) / max(1, len(rch)), 1),
                         gaze_elev_max=round(max(els), 1), gaze_elev_mean=round(sum(els) / len(els), 1),
                         arm_left_cm=round(100 * lat_l, 1), arm_right_cm=round(100 * lat_r, 1),
                         grip_cm={k: round(100 * x, 2) for k, x in grip.items() if k != "tip"})
                rows.append(r)
                print("R09ARMS %s %s %-26s forearm behind back %6.1f cm | inside trunk %5.1f %% | hands before trunk %5.1f cm | face elev mean %5.1f max %5.1f deg | arm reach left %4.1f right %4.1f cm | grip L %.2f R %.2f cm"
                      % (bid, v, nm, r["behind_cm"], r["inside_pct"], r["reach_cm"], r["gaze_elev_mean"], r["gaze_elev_max"], r["arm_left_cm"], r["arm_right_cm"], r["grip_cm"].get("L", 0), r["grip_cm"].get("R", 0)),
                      flush=True)
                if RENDER:
                    st = dict(cs.decode("magneto.A.w7", "A"))
                    st["body"] = bid
                    for frac in (0.15, 0.5, 0.8):
                        j = int(frac * (len(ts) - 1))
                        for cam, tgt in (((0.9, 2.1, 1.9), (0.0, -0.3, 0.95)), ((-1.2, -2.2, 1.5), (0.0, -0.2, 0.95))):
                            rr.reset()
                            rr.add_worker("w", arr, sk, poses[j], st)
                            brace = c.prop == "prop.tool.brace"
                            rw.scene_props(c, poses[j], vis[j] and not brace)
                            if brace and vis[j]:
                                stick_brace(poses[j]["prop"])
                            img = rw.tile((300, 380), cam, tgt, lens=35)
                            sheet.append(rr.label(img, "%s %s %s %.1f" % (bid, v, nm.split(".")[2], ts[j]), scale=1))
        sk.variant = None
    bad = [r for r in rows if r["behind_cm"] > 0 or r["inside_pct"] > 0]
    print("R09ARMS SUMMARY pairs %d, forearm behind the back %d (worst %.1f cm), through the trunk %d, worst grip %.2f cm" % (
        len(rows), sum(1 for r in rows if r["behind_cm"] > 0), max([r["behind_cm"] for r in rows] or [0]),
        sum(1 for r in rows if r["inside_pct"] > 0), max([max(r["grip_cm"].values() or [0]) for r in rows] or [0])), flush=True)
    if RENDER and sheet:
        import char_render as rr
        rr.save_rgb(rr.sheet(sheet, 6), os.path.join(OUT, opt("--out", "arms") + ".png"))
    if "--json" in argv:
        with open(opt("--json", ""), "w") as f:
            json.dump(rows, f, indent=1)



SPACING = 21.2 * 0.0254   # magneto.A.station.spacing (sim/params/magneto_A.json, S107)
ARM_R, TRUNK_R = 0.045, 0.14   # capsule radii, m (estimates: forearm, chest half-depth plus cloth)


def seg_dist(p1, q1, p2, q2):
    """Closest distance between segments p1q1 and p2q2."""
    d1, d2, r = q1 - p1, q2 - p2, p1 - p2
    a, e, f = d1.dot(d1), d2.dot(d2), d2.dot(r)
    if a < 1e-9 and e < 1e-9:
        return r.length
    if a < 1e-9:
        s_, t = 0.0, max(0.0, min(1.0, f / e))
    else:
        c = d1.dot(r)
        if e < 1e-9:
            t, s_ = 0.0, max(0.0, min(1.0, -c / a))
        else:
            b = d1.dot(d2)
            den = a * e - b * b
            s_ = max(0.0, min(1.0, (b * f - c * e) / den)) if den > 1e-12 else 0.0
            t = (b * s_ + f) / e
            if t < 0:
                t, s_ = 0.0, max(0.0, min(1.0, -c / a))
            elif t > 1:
                t, s_ = 1.0, max(0.0, min(1.0, (b - c) / a))
    return ((p1 + d1 * s_) - (p2 + d2 * t)).length


def capsules(sk, P, dx):
    S = cr.skin_matrices(sk, P)
    off = Vector((dx, 0, 0))
    arms = []
    for s in "LR":
        for b in ("upperarm_" + s, "forearm_" + s, "hand_" + s):
            arms.append((joint(S, sk, b, 0) + off, joint(S, sk, b, 1) + off))
    trunk = (joint(S, sk, "hips", 0) + off, joint(S, sk, "neck", 0) + off)
    return arms, trunk


def run_pairs():
    """Two men side by side at the 27-in line spacing (B at +SPACING, his left), each playing CLIPS[0] or
    CLIPS[1] in every variant, at four phase offsets: share of frames in which an arm capsule of one enters
    an arm or the trunk of the other (QA round 09 R001: a forearm through the neighbour's arm)."""
    rows = []
    men = {}
    for bid in BODIES:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        for v in VARS:
            sk.variant = v
            sol = cr.Solver(sk)
            clips = {c.name: c for c in cc.make_clips(sk, ctx)}
            for nm in CLIPS:
                c = clips.get(nm)
                if c is None:
                    continue
                ts, poses, _vis, _ = cb.sample(sk, sol, c, FPS)
                men[(bid, v, nm)] = (sk, poses)
            sk = cr.Skeleton(cr.BODY_TYPES[bid])
    keys = sorted(men)
    hit_pairs = 0
    for ka in keys:
        for kb in keys:
            ska, pa = men[ka]
            skb, pb = men[kb]
            for ph in range(4):
                n, hit, worst = 0, 0, 9.0
                for i in range(len(pa)):
                    j = (i + ph * len(pb) // 4) % len(pb)
                    sa, sb = ska, skb
                    sa.variant, sb.variant = ka[1], kb[1]
                    arms_a, tr_a = capsules(sa, pa[i], 0.0)
                    arms_b, tr_b = capsules(sb, pb[j], SPACING)
                    d = 9.0
                    for (p, q) in arms_a:
                        d = min(d, seg_dist(p, q, *tr_b) - (ARM_R + TRUNK_R))
                        for (p2, q2) in arms_b:
                            d = min(d, seg_dist(p, q, p2, q2) - 2 * ARM_R)
                    for (p, q) in arms_b:
                        d = min(d, seg_dist(p, q, *tr_a) - (ARM_R + TRUNK_R))
                    n += 1
                    hit += d < 0
                    worst = min(worst, d)
                rows.append(dict(a=list(ka), b=list(kb), phase=ph, hit_pct=round(100.0 * hit / max(1, n), 1),
                                 worst_cm=round(100 * worst, 1)))
                hit_pairs += hit > 0
    bad = [r for r in rows if r["hit_pct"] > 0]
    print("R09PAIRS SUMMARY men %d, pair-phases %d, with an arm in the neighbour %d (%.1f %%), worst %.1f cm" % (
        len(keys), len(rows), len(bad), 100.0 * len(bad) / max(1, len(rows)), min([r["worst_cm"] for r in rows] or [0])), flush=True)
    by = {}
    for r in rows:
        k = "%s %s | %s %s" % (r["a"][2].split(".")[2], r["a"][1], r["b"][2].split(".")[2], r["b"][1])
        by.setdefault(k, []).append(r["hit_pct"] > 0)
    for k, v in sorted(by.items()):
        print("R09PAIRS %-40s colliding %3d of %3d pair-phases" % (k, sum(v), len(v)), flush=True)
    if "--json" in argv:
        with open(opt("--json", ""), "w") as f:
            json.dump(rows, f, indent=1)


if "--pairs" in argv:
    run_pairs()
else:
    run()
