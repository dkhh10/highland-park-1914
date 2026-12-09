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
    # the raw build output (Blender's importer does not decode EXT_meshopt_compression); the packed
    # file differs only by lossless-in-position Meshopt and 8-12 bit normals/uv0/weights (pack_char.ts)
    path = os.path.join(REPO, "assets", "char", "src", "char.worker.%s.glb" % bid)
    bpy.context.scene.render.fps = 30  # keys land on whole frames; walk/carry durations are not, so only
    bpy.context.scene.render.fps_base = 1.0  # sample indices on the 30 fps grid are compared below
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    sol = cr.Solver(sk)
    clips = {c.name: c for c in cc.make_clips(sk, ctx)}
    worst = 0.0
    names = ["fasten.brace.bolt.h27", "place.small_part.h35", "walk.loop", "place.heavy_part.load.h27"]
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
    c = next(c for c in cc.make_clips(sk, ctx) if c.name == "fasten.brace.bolt.h35")
    info = st["clips"][c.name]
    ts, poses, _, _ = cb.sample(sk, sol, c, vat["fps"])
    far = cr.body_arrays(sk, 2)
    fr = cb.vat_frames(sk, far, [poses[5]])
    d = np.abs(pos[info["row"] + 5] - fr[0][0]).max()
    print("vat %s: max decode error %.5f m" % (bid, d))
    if d > 0.002:
        FAIL.append("%s: VAT decode error %.4f m" % (bid, d))


def check_grips(ctx, bodies=("b1", "b2", "b3", "b4", "b5"), fps=30):
    """Hand-to-target table: for every contact a clip declares (spec['contacts']), the distance
    between the solved grip point and the target, over every frame of the contact and at the
    clip's key poses. 'tip' contacts compare the tool's tip socket with the fastener head."""
    rows = {}
    worst_all = 0.0
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        for c in cc.make_clips(sk, ctx):
            ts, poses, _, lean = cb.sample(sk, sol, c, fps)
            keyt = set(round(k, 3) for k in c.key_times)
            for t, P, ln in zip(ts, poses, lean):
                spec = c.fn(t)
                for who, (label, pnt) in (spec.get("contacts") or {}).items():
                    if who == "tip":
                        tip = ctx["tools"][c.prop]["tip"]
                        got = (P["prop"] @ tip.to_4d()).xyz
                    else:
                        got = sol.grip_point(P, who)
                    d = (got - pnt).length
                    r = rows.setdefault((c.name, who, label), {"clip": c.name, "hand": who, "target": label,
                                                               "worst_m": 0.0, "frames": 0, "bodies": set(),
                                                               "key": [], "maxLean_deg": 0.0})
                    r["worst_m"] = max(r["worst_m"], d)
                    r["frames"] += 1
                    r["bodies"].add(bid)
                    r["maxLean_deg"] = max(r["maxLean_deg"], float(ln))
                    if any(abs(t - k) < 0.5 / fps for k in keyt):
                        r["key"].append([bid, round(t, 3), round(d, 4), [round(x, 3) for x in pnt]])
                    worst_all = max(worst_all, d)
    out = []
    for r in rows.values():
        r["bodies"] = sorted(r["bodies"])
        r["worst_m"] = round(r["worst_m"], 4)
        r["maxLean_deg"] = round(r["maxLean_deg"], 1)
        out.append(r)
    out.sort(key=lambda r: (r["clip"], r["hand"]))
    meta = {"note": "grip point (solver hand frame + grip offset) to declared target, metres; all frames of each contact, "
                    "all body types; key = [body, t, distance, target xyz (character frame)]",
            "lineHeights": {k: {"rail_m": round(v["h"], 4), "standOff_m": round(v["so"], 4),
                                "sources": v.get("source_info")} for k, v in ctx["heights"].items()},
            "worst_m": round(worst_all, 4), "rows": out}
    os.makedirs(os.path.join(REPO, "renders", "dev", "char"), exist_ok=True)
    with open(os.path.join(REPO, "renders", "dev", "char", "hand_targets.json"), "w") as f:
        json.dump(meta, f, indent=1)
    for r in out:
        print("%-38s %-4s %-44s worst %.4f m  frames %4d  lean<=%5.1f" % (r["clip"], r["hand"], r["target"][:44], r["worst_m"], r["frames"], r["maxLean_deg"]))
    print("hand-to-target worst over all contacts: %.4f m" % worst_all)
    if worst_all > 0.02:
        FAIL.append("hand-to-target distance %.4f m > 0.02 m" % worst_all)
    return out


if __name__ == "__main__":
    ctx = cc.build_context()
    if "--reach-only" not in sys.argv:
        for bid in ("b1", "b4"):
            check_glb(bid, ctx)
            check_vat(bid)
    else:
        for c in cc.make_clips(cr.Skeleton(cr.BODY_TYPES["b1"]), ctx):
            pass
    rep = check_grips(ctx)
    if FAIL:
        print("FAIL:\n  " + "\n  ".join(FAIL))
        sys.exit(1)
    print("OK")
