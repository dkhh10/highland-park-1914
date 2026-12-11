"""Crowd r07 (D037 item 1, Part A item 2): one measure of "a hand or tool before the face", for every
body, every clip and every named posture variant the runtime can play.

Per sampled frame (10 fps): the face point is the head bone head + 9 cm forward, 2 cm down in the
head frame (as diag_brace.py). Test points: both hand bone tails, and while the clip's prop is shown
the tool's sockets (tip, grip_head, grip_crank, grip, centre) and points every 2 cm along tip-head
and head-crank. A frame counts when any test point lies in front of the face (character -y less
than 2 cm behind the face point) within BOX (15 cm, D035) sideways and vertically. The posture
variant comes from char_rig (named variant <clip>.<v> = sk.variant v; the base clip is the body's
own variant), exactly as build_workers.py bakes them.

Writes renders/dev/crowd/r07/face_cover.json: {"box": .., "fps": .., "rows": {body: {clip: {hand,
head, tool}}}}: the share of frames (%) with a hand, the tool's head (grip_head socket: brace pad,
driver knob) or any tool point in the box. A clip-body pair is clean when hand and head are 0 %(world/tools/make_clip_exclusions.mts turns the
table into world/layout/clip_exclusions.json, which the runtime reads at assignment time).

Usage: blender -b --factory-startup -P world/blender/diag_face_cover.py -- [--bodies b1,b2] [--match brace] [--fps 10]
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import build_workers as bw  # noqa: E402
import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
MATCH = [m for m in opt("--match", "").split(",") if m]
FPS = int(opt("--fps", "10"))
BOX = float(opt("--box", "0.15"))
OUT = opt("--out", os.path.join(cc.REPO, "renders", "dev", "crowd", "r07", "face_cover.json"))
ctx = cc.build_context()


def tool_points(tool):
    s = ctx["tools"].get(tool)
    if not s:
        return []
    pts = [v for k, v in s.items() if not k.startswith("lod")]
    for a, b in (("tip", "grip_head"), ("grip_head", "grip_crank")):
        if a in s and b in s:
            n = max(2, int((s[b] - s[a]).length / 0.02))
            pts += [s[a].lerp(s[b], i / n) for i in range(n + 1)]
    return pts


def clips_all(sk):
    """Base clips (body's own variant) and the named variants build_workers bakes."""
    for c in cc.make_clips(sk, ctx):
        yield c
    base_var = cr.variant_name(sk)
    for v in sorted(cr.VARIANTS):
        if v == base_var:
            continue
        sk.variant = v
        for c in cc.make_clips(sk, ctx):
            if not c.name.startswith(bw.VARIANT_CLIPS) or c.posture is None:
                continue
            c.name = "%s.%s" % (c.name, v)
            yield c
    sk.variant = None


rows = {}
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    rows[bid] = {}
    for c in clips_all(sk):
        if MATCH and not any(m in c.name for m in MATCH):
            continue
        ts, poses, vis, _ = cb.sample(sk, sol, c, FPS)
        tp = tool_points(c.prop) if c.prop and c.prop not in ("unit", "part") else []
        hit = {"hand": 0, "head": 0, "tool": 0}
        th = [ctx["tools"][c.prop]["grip_head"]] if tp and "grip_head" in ctx["tools"][c.prop] else []
        for P, shown in zip(poses, vis):
            S = cr.skin_matrices(sk, P)
            Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
            face = Sh @ (Vector(sk.bones["head"][0]) + Vector((0, -0.09, 0.02)))

            def inbox(pts):
                return any((d.y < 0.02 and abs(d.x) < BOX and abs(d.z) < BOX) for d in (p - face for p in pts))
            hands = []
            for hb in ("hand_L", "hand_R"):
                Sb = Matrix(np.array(S[cr.BONE_ORDER.index(hb)]).tolist())
                hands.append(Sb @ Vector(sk.bones[hb][1]))
            on = bool(shown and "prop" in P)
            hit["hand"] += inbox(hands)
            hit["head"] += bool(on and th and inbox([P["prop"] @ p for p in th]))
            hit["tool"] += bool(on and tp and inbox([P["prop"] @ p for p in tp]))
        n = max(1, len(poses))
        pct = {k: round(100.0 * v / n, 1) for k, v in hit.items()}
        rows[bid][c.name] = pct
        if any(pct.values()):
            print("COVER %s %-40s hand %5.1f head %5.1f tool %5.1f" % (bid, c.name, pct["hand"], pct["head"], pct["tool"]), flush=True)
    print("body %s done: %d clips, %d with cover" % (bid, len(rows[bid]), sum(1 for v in rows[bid].values() if any(v.values()))), flush=True)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w") as f:
    json.dump(dict(box=BOX, fps=FPS, face="head + (0, -0.09, 0.02) head frame", rows=rows), f, indent=1)
    f.write("\n")
print("wrote", OUT)
