"""Crowd r33 (QA round 18, R003: "a pale man with his forearm raised across his face"): the forearm measure that
diag_face_cover.py does not take. That script tests the hand bone tails and the tool's points in a 15 cm box before
the face; a forearm laid across the face with the hand out beside the head (w6 at R003, b5,
fasten.geared_driver.bolt.h35.v2) passes it. Here, per sampled frame (10 fps), points every eighth of each forearm
(elbow to wrist: upperarm tail to hand head, 9 points) are tested against a FACE box before the face point of
diag_face_cover.py: in front of it (character -y, less than 2 cm behind) and, seen from in front (x-z), within the
forearm's sleeved radius FORE_R of the face rectangle (FACE_HALF_W sideways, FACE_Z0 below to FACE_Z1 above the
face point: chin to brow; estimates, a visual rule). A frame counts when any point of either forearm counts.
Needs HP_MAKEHUMAN_DIR (the shipped bodies' joints). HP_FOREARM_DEBUG=1 prints every counted point. Same clips and named posture variants as diag_face_cover.py (its clips_all).

Writes {"box": {...}, "fps": .., "rows": {body: {clip: {"forearm": pct}}}} to --out (default
renders/dev/crowd/r33/forearm_face.json); world/tools/make_clip_exclusions.mts reads it as its 7th argument.

Usage: blender -b --factory-startup -P world/blender/diag_forearm_face.py -- [--bodies b1,b2] [--match geared] [--fps 10]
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
OUT = opt("--out", os.path.join(cc.REPO, "renders", "dev", "crowd", "r33", "forearm_face.json"))
# crowd r33 follow-up: the first box (z -0.04..+0.10 about the face point) sat a hand too high. The face point is
# head bone + 2 cm (b5: 1.528 m at rest, mouth level; head top 1.653 m), so chin to brow is about -0.09..+0.07; a
# forearm counts by its sleeved thickness (radius FORE_R about its axis), seen from in front (the x-z projection).
FACE_HALF_W, FACE_Z0, FACE_Z1 = (float(x) for x in opt("--facebox", "0.07,-0.09,0.07").split(","))   # m (estimates)
FORE_R = float(opt("--radius", "0.035"))   # m, forearm with sleeve (estimate)
if not cr.mh_available():
    raise SystemExit("diag_forearm_face: set HP_MAKEHUMAN_DIR (the shipped bodies use the MakeHuman joints; without "
                     "them the skeleton is the procedural one and the table is wrong)")
# diagnostic sweeps only: HP_CC_EXPT='{"BRACE_SIDE": {"prop.tool.geared_driver": -30}}' updates char_clips tables
if os.environ.get("HP_CC_EXPT"):
    for _n, _v in json.loads(os.environ["HP_CC_EXPT"]).items():
        getattr(cc, _n).update({k: (tuple(v) if isinstance(v, list) else v) for k, v in _v.items()})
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


def _in_rect(x, z):
    """The point's distance (x-z) to the face rectangle is under the forearm radius."""
    dx = max(abs(x) - FACE_HALF_W, 0.0)
    dz = max(FACE_Z0 - z, z - FACE_Z1, 0.0)
    return dx * dx + dz * dz < FORE_R * FORE_R


rows = {}
for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    rows[bid] = {}
    for c in clips_all(sk):
        if MATCH and not any(m in c.name for m in MATCH):
            continue
        ts, poses, vis, _ = cb.sample(sk, sol, c, FPS)
        hit, first = 0, None
        for k, P in enumerate(poses):
            S = cr.skin_matrices(sk, P)
            Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
            face = Sh @ (Vector(sk.bones["head"][0]) + Vector((0, -0.09, 0.02)))
            pts = []
            for sd in "LR":
                Su = Matrix(np.array(S[cr.BONE_ORDER.index("upperarm_" + sd)]).tolist())
                Shd = Matrix(np.array(S[cr.BONE_ORDER.index("hand_" + sd)]).tolist())
                el, wr = Su @ Vector(sk.bones["upperarm_" + sd][1]), Shd @ Vector(sk.bones["hand_" + sd][0])
                pts += [el.lerp(wr, i / 8) for i in range(9)]
                if os.environ.get("HP_FOREARM_DEBUG"):
                    for i in range(9):
                        d = el.lerp(wr, i / 8) - face
                        if d.y < 0.02 and _in_rect(d.x, d.z):
                            print("HIT %s %s t %.1f u %d d %+.3f %+.3f %+.3f" % (c.name, sd, ts[k], i, d.x, d.y, d.z))
            if any(d.y < 0.02 and abs(d.x) < FACE_HALF_W + FORE_R and FACE_Z0 - FORE_R < d.z < FACE_Z1 + FORE_R
                   and _in_rect(d.x, d.z) for d in (p - face for p in pts)):
                hit += 1
                first = ts[k] if first is None else first
        n = max(1, len(poses))
        rows[bid][c.name] = {"forearm": round(100.0 * hit / n, 1)}
        if hit:
            print("FOREARM %s %-40s %5.1f %% (first at %.2f s)" % (bid, c.name, 100.0 * hit / n, first), flush=True)
    print("body %s done: %d clips, %d with a forearm before the face" % (bid, len(rows[bid]), sum(1 for v in rows[bid].values() if v["forearm"])), flush=True)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w") as f:
    json.dump(dict(box=dict(halfWidth=FACE_HALF_W, z0=FACE_Z0, z1=FACE_Z1, front=0.02, forearmRadius=FORE_R, makehuman=True), fps=FPS,
                   face="head + (0, -0.09, 0.02) head frame (as diag_face_cover.py)", rows=rows), f, indent=1)
    f.write("\n")
print("wrote", OUT)
