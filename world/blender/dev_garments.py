"""Dev sheet of the garments on one body (Workbench, one Blender process).

    blender -b --factory-startup -t 6 -P world/blender/dev_garments.py -- [--body b1] [--lod 0] [--clip name] [--out dir]

Writes renders/dev/char/garments_<body>_lod<n>.png: each outfit front and back in the stand pose
and front in a working pose, with the per-LOD meshes as shipped (masked by the outfit's pieces).
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402

import char_clips as cc  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_render as rr  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "renders", "dev", "char")
TMP = os.path.join(OUT, "_tile.png")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    bid = argv[argv.index("--body") + 1] if "--body" in argv else "b1"
    lod = int(argv[argv.index("--lod") + 1]) if "--lod" in argv else 0
    work = argv[argv.index("--clip") + 1] if "--clip" in argv else "fasten.brace.bolt.h27"
    out = os.path.join(REPO, argv[argv.index("--out") + 1]) if "--out" in argv else OUT     # crowd r14
    os.makedirs(out, exist_ok=True)
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    arr = mb.body_arrays(sk, lod)
    clips = {c.name: c for c in cc.make_clips(sk, cc.build_context())}
    stand = sol.solve(clips["idle.stand"].fn(1.0), 0.0)
    wk = sol.solve(clips[work].fn(2.0), 0.0)
    found = {}
    i = 0
    while len(found) < len(cs.OUTFITS) and i < 20000:
        d = cs.decode("magneto.w%d" % i)
        if d["headwear"] != "none":
            found.setdefault(d["outfit"], d)
        i += 1
    tiles = []
    for o in cs.OUTFITS:
        d = found[o["id"]]
        for pose, cam, lab in ((stand, (1.1, -3.0, 1.15), "F"), (stand, (-1.0, 3.0, 1.2), "B"),
                               (wk, (2.2, -2.2, 1.3), "W")):
            rr.reset()
            rr.add_worker("w", arr, sk, pose, d)
            sc = bpy.context.scene
            rr.workbench(sc, (300, 470))
            rr.camera(sc, cam, (0, -0.1, 0.95), lens=50)
            rr.render(sc, TMP)
            tiles.append(rr.label(rr.load_rgb(TMP), "%s %s" % (o["id"], lab), scale=1))
    rr.save_rgb(rr.sheet(tiles, 6), os.path.join(out, "garments_%s_lod%d.png" % (bid, lod)))
    print("wrote garments_%s_lod%d.png" % (bid, lod))


main()
