"""Round-trip check of the worker assets (headless Blender, no rendering).

    blender -b --factory-startup -P world/blender/check_workers.py

1. Imports each near glb with Blender's own glTF importer, plays a few clips and compares the
   imported joints' world positions with the solver's poses (catches skin/animation export bugs).
2. Decodes a few VAT rows and compares them with numpy skinning of the far mesh.
3. Measures how far each hand's grip point is from its target (tool grip socket or work point)
   over every frame of every work clip.
Exits non-zero on failure.
"""

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
FAIL = []


def check_glb(bid, ctx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path = os.path.join(REPO, "assets", "char", "char.worker.%s.glb" % bid)
    bpy.context.scene.render.fps = 30  # keys land on whole frames; walk/carry durations are not, so only
    bpy.context.scene.render.fps_base = 1.0  # sample indices on the 30 fps grid are compared below
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    clips = {c.name: c for c in cc.make_clips(sk, ctx)}
    worst = 0.0
    names = ["fasten.brace.h27", "place.small_part.h35", "walk.loop", "place.heavy_part.load.h27"]
    sc = bpy.context.scene
    fps = sc.render.fps / sc.render.fps_base
    for name in names:
        act = bpy.data.actions.get(name) or next((a for a in bpy.data.actions if a.name.startswith(name)), None)
        if act is None:
            FAIL.append("%s: action %s not imported" % (bid, name))
            continue
        arm.animation_data_create()
        arm.animation_data.action = act
        try:
            if act.slots:
                arm.animation_data.action_slot = act.slots[0]
        except AttributeError:
            pass
        c = clips[name]
        ts, poses, _, _ = cb.sample(sk, sol, c, 30)
        for i in range(0, len(ts), max(1, len(ts) // 5)):
            if abs(ts[i] * fps - round(ts[i] * fps)) > 1e-3:
                continue
            sc.frame_set(int(round(ts[i] * fps)))
            bpy.context.view_layer.update()
            for bn in ("hand_L", "hand_R", "head", "foot_L", "prop"):
                pb = arm.pose.bones.get("char.worker.%s/%s" % (bid, bn))
                if pb is None:
                    FAIL.append("%s: bone %s missing" % (bid, bn))
                    continue
                got = arm.matrix_world @ pb.head
                want = poses[i][bn].translation
                d = (Vector(got) - Vector(want)).length
                worst = max(worst, d)
                if d > 0.01:
                    print("  dev", name, i, bn, round(d, 4), tuple(round(x, 3) for x in got), tuple(round(x, 3) for x in want))
    print("glb %s: worst joint deviation %.4f m" % (bid, worst))
    if worst > 0.01:
        FAIL.append("%s: glb joint deviation %.4f m" % (bid, worst))


def check_vat(bid):
    meta = json.load(open(os.path.join(REPO, "assets", "char", "char.worker.anim.json")))
    b = meta["bodies"][bid]
    vat = b["vat"]
    st = vat["sets"]["fasten.brace"]
    data = np.fromfile(os.path.join(REPO, st["file"]), dtype="<u2").reshape(st["height"], st["width"], 4)
    bmin, bmax = np.array(vat["bboxMin"]), np.array(vat["bboxMax"])
    pos = bmin + data[..., :3] / 65535.0 * (bmax - bmin)
    ctx = cc.build_context()
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    c = next(c for c in cc.make_clips(sk, ctx) if c.name == "fasten.brace.h35")
    info = st["clips"][c.name]
    ts, poses, _, _ = cb.sample(sk, sol, c, vat["fps"])
    far = cr.Body(sk, 2).arrays()
    fr = cb.vat_frames(sk, far, [poses[5]])
    d = np.abs(pos[info["row"] + 5] - fr[0][0]).max()
    print("vat %s: max decode error %.5f m" % (bid, d))
    if d > 0.002:
        FAIL.append("%s: VAT decode error %.4f m" % (bid, d))


def check_grips(ctx):
    sk = cr.Skeleton(cr.BODY_TYPES["b1"])
    sol = cr.Solver(sk)
    report = {}
    for c in cc.make_clips(sk, ctx):
        worst = 0.0
        ts, poses, _, _ = cb.sample(sk, sol, c, 15)
        for t, P in zip(ts, poses):
            spec = c.fn(t)
            for s, hs in (spec.get("hands") or {}).items():
                if hs is None:
                    continue
                g = (P["hand_" + s] @ sol.grip_off[s].to_4d()).xyz
                worst = max(worst, (g - Vector(hs["p"])).length)
        report[c.name] = round(worst, 4)
    print("grip error (m, worst frame, b1):", json.dumps(report, indent=0))
    return report


if __name__ == "__main__":
    ctx = cc.build_context()
    for bid in ("b1", "b4"):
        check_glb(bid, ctx)
        check_vat(bid)
    rep = check_grips(ctx)
    if FAIL:
        print("FAIL:\n  " + "\n  ".join(FAIL))
        sys.exit(1)
    print("OK")
