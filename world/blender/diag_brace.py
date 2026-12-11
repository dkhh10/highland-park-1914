"""Crowd pass 9 diagnostic: does a hand cover the face in the brace / geared-driver run-down clips?

For each body and clip, over all sampled frames: the face point (head bone + 9 cm forward, 2 cm down in
the head frame), each hand's position (hand bone tail), and the share of frames in which a hand lies
in front of the face (character -y) within 9 cm sideways and 9 cm vertically of it, i.e. between
the face and a camera in front of the man at about face height.
Usage: blender -b --factory-startup -P world/blender/diag_brace.py -- [--bodies b3] [--match brace]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b3,b5").split(",")
MATCH = opt("--match", "brace").split(",")
# crowd pass 11: --variants v0,v1,v2 also tests the named posture variants (<clip>.<v>, which
# build_workers.py bakes for every body and the runtime picks per worker); default: the body's own
VARIANTS = [v for v in opt("--variants", "").split(",") if v]
# half size (m) of the box before the face that counts as covering it (--box; 0.09 as in pass 9)
BOX = float(opt("--box", "0.09"))
ctx = cc.build_context()


def clips_of(sk):
    if not VARIANTS:
        yield from cc.make_clips(sk, ctx)
        return
    for v in VARIANTS:
        sk.variant = v
        for c in cc.make_clips(sk, ctx):
            c.name = "%s.%s" % (c.name, v)
            yield c
    sk.variant = None


for bid in BODIES:
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    for c in clips_of(sk):
        if not any(m in c.name for m in MATCH):
            continue
        ts, poses, _, lean = cb.sample(sk, sol, c, 15)
        cover, gaps = 0, []
        by_hand = {"hand_L": 0, "hand_R": 0}
        for P in poses:
            S = cr.skin_matrices(sk, P)
            Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
            h0 = Vector(sk.bones["head"][0])
            face = Sh @ (h0 + Vector((0, -0.09, 0.02)))
            hit = False
            best = 9.9
            for hb in ("hand_L", "hand_R"):
                Sb = Matrix(np.array(S[cr.BONE_ORDER.index(hb)]).tolist())
                hp = Sb @ Vector(sk.bones[hb][1])
                d = hp - face
                dist = d.length
                best = min(best, dist)
                if d.y < 0.02 and abs(d.x) < BOX and abs(d.z) < BOX:
                    hit = True
                    by_hand[hb] += 1
            cover += hit
            gaps.append(best)
        print("%s %-34s frames %3d: a hand in front of the face in %3d (%.0f%%); nearest hand to face min %.1f cm, median %.1f cm; face z %.2f m (L %d, R %d)" % (
            bid, c.name, len(poses), cover, 100.0 * cover / len(poses), 100 * min(gaps), 100 * float(np.median(gaps)), face.z,
            by_hand["hand_L"], by_hand["hand_R"]))
