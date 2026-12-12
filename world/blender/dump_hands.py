"""Hand samples for the floating-hands measure (crowd r14, D072 item 1 / D074 item 7: "floating or
outward hands in seven clips; needs a measure first").

    blender -b --factory-startup -P world/blender/dump_hands.py -- [--bodies b1,b2,b3,b4,b5] [--fps 10]
        [--match <text>] [--out renders/dev/char/hands_frames.json]

For every clip of every body (the unsuffixed clips: each body's own posture variant), sampled at
--fps over the clip as the build samples it (char_bake.sample: stance search, lean filter), per hand
and frame: the grip point in the character frame (metres; x = his left, -y = forward, z = up), its
distance to his own body without that arm (the bare reference body REF, lod2, posed; faces whose
dominant bone is that side's upper arm, forearm, hand or fingers left out), and flags:
  1 = a contact is declared for the hand at that frame (spec['contacts']: on the work, a fixture, a
      held part), 2 = the hand holds the clip's prop (prop_attach on that side, or a contact 'tip'
      for that side's tool), 4 = the clip's spec marks the hand 'free' (hanging, on the hips, wiping).
Per clip: the line height key, the rail height and the stand-off (char_clips build_context) so the
classifier (world/tools/hands_measure.ts) can tell a hand on the rail or the work surface.
No classification here: the rules and their thresholds live in the TS tool and its test.
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
ARM = ("upperarm_", "forearm_", "hand_", "fingers_", "fingers2_", "thumb_")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    bodies = argv[argv.index("--bodies") + 1].split(",") if "--bodies" in argv else ["b1", "b2", "b3", "b4", "b5"]
    fps = float(argv[argv.index("--fps") + 1]) if "--fps" in argv else 10.0
    match = argv[argv.index("--match") + 1] if "--match" in argv else None
    out_path = os.path.join(REPO, argv[argv.index("--out") + 1]) if "--out" in argv else \
        os.path.join(REPO, "renders", "dev", "char", "hands_frames.json")
    ctx = cc.build_context()
    heights = {k: {"rail_m": round(v["h"], 4), "standOff_m": round(v["so"], 4)} for k, v in ctx["heights"].items()}
    out = {"note": __doc__.strip().split("\n\n")[1].replace("\n", " "), "fps": fps, "bodies": bodies,
           "lineHeights": heights, "clips": {}}
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        ref = cr.body_arrays(sk, 2)["REF"]
        dom = ref["J"][np.arange(len(ref["V"])), np.argmax(ref["W"], axis=1)]
        faces = {}
        for s in "LR":
            own = np.isin(dom, [cr.BONE_ORDER.index(n + s) for n in ARM])
            faces[s] = ref["F"][~own[ref["F"]].any(axis=1)]
        for c in cc.make_clips(sk, ctx):
            if match and match not in c.name:
                continue
            ts, poses, _, _ = cb.sample(sk, sol, c, fps)
            frames = []
            for t, P in zip(ts, poses):
                spec = cr.apply_variant(c.fn(t), sk, c, t)
                X, _ = cr.lbs(ref, cr.skin_matrices(sk, P))
                X = np.asarray(X, dtype=float)
                con = spec.get("contacts") or {}
                hands = spec.get("hands") or {}
                row = []
                for s in "LR":
                    g = sol.grip_point(P, s)
                    tree = BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in faces[s]])
                    q, _, _, d = tree.find_nearest(Vector(g), 1.0)
                    flags = 0
                    if s in con:
                        flags |= 1
                    held = spec.get("prop_attach") == s and spec.get("prop_visible", c.prop is not None)
                    if held or ("tip" in con and spec.get("prop_attach", "R") == s):
                        flags |= 2
                    hs = hands.get(s)
                    if hs is None or (isinstance(hs, dict) and hs.get("free")):
                        flags |= 4
                    row += [round(g.x, 3), round(g.y, 3), round(g.z, 3), round(d if q is not None else 1.0, 3), flags]
                frames.append(row)
            out["clips"].setdefault(c.name, {"line": c.line, "duration": round(c.duration, 3), "loop": bool(c.loop),
                                             "set": c.set, "bodies": {}})["bodies"][bid] = frames
        print("hands %s: %d clips" % (bid, len(out["clips"])), flush=True)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print("wrote %s (%d bytes)" % (out_path, os.path.getsize(out_path)))


main()
