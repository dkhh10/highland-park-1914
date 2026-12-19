"""Crowd r35: Workbench contact sheets of the piston-bench inspector clips and the upright bench variant (v5).

    blender -b --factory-startup -P world/blender/render_inspector.py -- [--only inspect,upright] [--out dir]

inspect: each inspector (inspect.piston.h35 on the North Bench man, inspect.piston.right.h35 on the South Bench man,
  their own bodies from world/layout/background_se.json) at the clip's key times, with the props of his group (bench,
  block, slide, shelves, jig, rod) placed from the layer in his frame, from two sides.
upright: the four bench clips on b1 and b4, base variant against v5, at one time, beside a bench edge 1.25 ft ahead.
Poses come from the same solver and skinning as the shipped assets. Diagnostic only; writes PNGs under
renders/dev/crowd/r35/ (default).
"""

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_render as rr  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = argv[argv.index("--only") + 1].split(",") if "--only" in argv else ["inspect", "upright"]
OUT = argv[argv.index("--out") + 1] if "--out" in argv else os.path.join(REPO, "renders", "dev", "crowd", "r35")
TMP = os.path.join(OUT, "_tile.png")
FT = 0.3048
ctx = cc.build_context()


def tile(res, cam, target, lens=35):
    sc = bpy.context.scene
    rr.material_colours_workbench()
    rr.workbench(sc, res)
    rr.camera(sc, cam, target, lens=lens)
    rr.render(sc, TMP)
    return rr.load_rgb(TMP)


def man_matrix(man, p):
    """Placement p (plant ft, rotZ deg) -> Blender matrix in the man's char frame (glTF asset root)."""
    r = math.radians(man.get("rotZ", 0.0))
    dx, dy = (p["at"]["X"] - man["at"]["X"]) * FT, (p["at"]["Y"] - man["at"]["Y"]) * FT
    fwd = dx * math.sin(r) - dy * math.cos(r)
    left = dx * math.cos(r) + dy * math.sin(r)
    # plant frame -> char frame: the man's forward (plant heading r) maps to char -Y; a placement's rotZ turns with it
    yaw = p.get("rotZ", 0.0) - man.get("rotZ", 0.0)
    return Matrix.Translation((left, -fwd, p["at"].get("Z", 0.0) * FT)) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ \
        Matrix.Rotation(math.radians(90), 4, "X")


def group_props(lay, man):
    grp = man["group"]
    near = []
    for p in lay["placements"]:
        if p.get("state") not in ("B", "AB"):
            continue
        dx, dy = p["at"]["X"] - man["at"]["X"], p["at"]["Y"] - man["at"]["Y"]
        if p["group"] == grp or math.hypot(dx, dy) < 9.0 and p["asset"].startswith(("prop.bg.bench_piston", "prop.bg.vise_piston", "prop.bg.wip", "prop.bg.tote")):
            near.append(p)
    return near


def sheet_inspect():
    lay = json.load(open(os.path.join(REPO, "world", "layout", "background_se.json")))
    for clip_name, grp in (("inspect.piston.h35", "north_piston_bench"), ("inspect.piston.right.h35", "south_piston_bench")):
        man = next(m for m in lay["men"] if m["group"] == grp)
        bid = man["body"]
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        arr = cr.body_arrays(sk, 0)
        st = dict(cs.decode(man["id"]), body=bid)
        c = next(x for x in cc.make_clips(sk, ctx) if x.name == clip_name)
        ts, poses, vis, lean = cb.sample(sk, sol, c, 10)
        props = group_props(lay, man)
        tiles = []
        for tk in (0.5, 1.2, 2.0, 4.0, 5.5, 8.0, 9.0, 9.6, 11.0):
            i = min(range(len(ts)), key=lambda k: abs(ts[k] - tk))
            for cam in ((1.9, 1.2, 1.55), (-1.3, -2.2, 1.65)):
                rr.reset()
                rr.add_worker("w", arr, sk, poses[i], st)
                for p in props:
                    rr.import_asset(p["asset"], man_matrix(man, p))
                if vis[i]:
                    rr.import_asset(c.prop, poses[i]["prop"])
                img = tile((420, 460), cam, (0.0, -0.35, 1.0))
                tiles.append(rr.label(img, "%s %s T%.1f L%.0f" % (bid, clip_name.split(".")[-2].upper(), ts[i], lean[i]), scale=1))
        rr.save_rgb(rr.sheet(tiles, 6), os.path.join(OUT, "inspector_%s.png" % grp))


def sheet_upright():
    tiles = []
    for bid in ("b1", "b4"):
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        arr = cr.body_arrays(sk, 0)
        st = dict(cs.decode("bg.man.piston_bench.07"), body=bid)
        for var in (None, "v5"):
            sk.variant = var
            for c in cc.make_clips(sk, ctx):
                if c.name not in cr.UPRIGHT_CLIPS:
                    continue
                ts, poses, vis, lean = cb.sample(sk, sol, c, 10)
                i = len(ts) // 3
                rr.reset()
                rr.add_worker("w", arr, sk, poses[i], st)
                # a bench edge 1.25 ft ahead of the ankles (make_background STAND), top at 35 in
                rr.import_asset("prop.bg.bench_piston", Matrix.Translation((0.0, -(1.25 + 2.0) * FT, 0.0)) @
                                Matrix.Rotation(math.radians(90), 4, "X"))
                if vis[i] and c.prop and c.prop.startswith("prop.tool"):
                    rr.import_asset(c.prop, poses[i]["prop"], hide_children=("bit_screwdriver",))
                img = tile((360, 460), (2.2, -0.35, 1.25), (0.0, -0.35, 1.0), lens=40)
                tiles.append(rr.label(img, "%s %s %s L%.0f" % (bid, var or "BASE", c.name.split(".")[0].upper() + "." + c.name.split(".")[1].upper(), lean[i]), scale=1))
        sk.variant = None
    rr.save_rgb(rr.sheet(tiles, 4), os.path.join(OUT, "upright_v5_side.png"))


os.makedirs(OUT, exist_ok=True)
if "inspect" in ONLY:
    sheet_inspect()
if "upright" in ONLY:
    sheet_upright()
if os.path.exists(TMP):
    os.remove(TMP)
