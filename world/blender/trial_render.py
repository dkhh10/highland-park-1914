"""Crowd r07 Part B: the trial man (build/trial/b1_onepiece.npz, trial_onepiece.py) beside the shipped
b1 in the same light; never shipped.

Both men: body b1, State A's commonest outfit (jacket, trousers, flat cap), the same palette, the
same skinning (char_rig.lbs) and pose, the same Eevee light (an overcast sky and a high window
sun, no Cycles). Shipped man: char_mh_build.body_arrays(b1, lod 0) as built by build_workers.py
with the outfit's pieces shown (char_render.visible_faces).
Views: level camera at 1.55 m, 1.5 m / 4 m / 10 m from the man, front, three-quarter, profile;
hfov 54 deg (the runtime's tour lenses are 55 to 70 deg), so the man has the pixel size he has in
the runtime at that distance; each tile is a crop round the man. Colour (Standard view) and the
1914 photo mode (light_pass.photo1914, the numpy reference of world/src/photo1914.ts).
One working clip (fasten.wrench.h27, the State A wrench man) at ten frames, 4 m, three-quarter.
Penetration metric of the trial outfit at the extreme frames of every clip of b1
(check_workers._pose_frames): cloth vertices more than 2 mm inside the visible skin (head, neck,
hands; as check_workers) and inside the hidden bare body (none exists in the trial; reported for
the cloth collapsing into the body volume at the joints).

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P world/blender/trial_render.py -- [--no-pen]
Writes renders/dev/crowd/r07/trial/*.png and trial_metrics.json.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_render as rnd  # noqa: E402
import char_rig as cr  # noqa: E402
import char_style as cs  # noqa: E402

REPO = rnd.REPO
OUT = os.path.join(REPO, "renders", "dev", "crowd", "r07", "trial")
os.makedirs(OUT, exist_ok=True)
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
HFOV = 54.0
RES = (1600, 1000)


def shipped_style():
    o = next(x for x in cs.OUTFITS if x["id"] == "jacket")
    st = cs.default_style()
    c = dict(st["colours"])
    c.update(torso_upper=cs.JACKET[0][0], sleeve_upper=cs.JACKET[0][0], forearm_lower=cs.JACKET[0][0],
             trousers=cs.TROUSERS[0][0], cap=cs.CAP[0][0], cap_band=cs.CAP[0][0], skin_head=cs.SKIN[1][0],
             skin_hands=cs.SKIN[1][0], neck=cs.SKIN[1][0], hair=cs.HAIR[1][0])
    return dict(st, outfit="jacket", headwear="cap_flat", moustache=False,
                pieces=["body", "face_detail"] + o["pieces"] + ["cap_flat"], colours=c)


def material():
    m = bpy.data.materials.new("cloth")
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = "Col"
    nt.links.new(ca.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = 0.85
    return m


def setup_scene():
    rnd.reset()
    sc = bpy.context.scene
    try:
        sc.render.engine = "BLENDER_EEVEE"
    except TypeError:
        sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x, sc.render.resolution_y = RES
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "OPEN_EXR"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.32, 0.32, 0.30, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    sc.world = w
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 2.2
    sun.data.angle = math.radians(12)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
    sc.collection.objects.link(sun)
    fl = bpy.data.objects.new("floor", bpy.data.meshes.new("floor"))
    fl.data.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
    sc.collection.objects.link(fl)
    return sc


def add_mesh(name, V, F, col, mat):
    ob = rnd.mesh_object(name, V, F, col)
    ob.data.materials.append(mat)
    return ob


def posed_trial(tr, sk, P):
    S = cr.skin_matrices(sk, P)
    X, _ = cr.lbs(dict(V=tr["V"], J=tr["J"], W=tr["W"]), S)
    return X


def posed_shipped(arr, sk, P, style):
    S = cr.skin_matrices(sk, P)
    X, _ = cr.lbs(arr, S)
    return X, rnd.visible_faces(arr, style), rnd.style_colours(arr, style)


def render_view(sc, objs_on, dist, view_deg, tag):
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name != "floor":
            o.hide_render = o.name not in objs_on
    a = math.radians(view_deg)
    tgt = Vector((0, 0, 1.55 if dist < 2 else 1.0))
    loc = Vector((math.sin(a) * dist, -math.cos(a) * dist, 1.55))
    cam = rnd.camera(sc, loc, (tgt.x, tgt.y, 1.55), lens=36.0 / (2 * math.tan(math.radians(HFOV / 2))), sensor=36.0, name="cam_" + tag)
    path = os.path.join(OUT, "_tmp_%s.exr" % tag)
    rnd.render(sc, path)
    img = bpy.data.images.load(path)
    w, h = img.size
    lin = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]
    bpy.data.images.remove(img)
    os.remove(path)
    bpy.data.objects.remove(cam)
    return lin


def srgb(lin):
    x = np.clip(lin, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)


def crop(img, dist):
    h, w = img.shape[:2]
    # the man's height in pixels at this distance: 1.8 m over the frame's vertical extent
    vfov = 2 * math.atan(math.tan(math.radians(HFOV / 2)) * h / w)
    ppm = h / (2 * dist * math.tan(vfov / 2))
    half_w = int(max(60, 0.55 * ppm))
    cx = w // 2
    if dist < 2:
        y0, y1 = 0, h
    else:
        ctr = h // 2 + int(ppm * (1.55 - 0.95))
        y0, y1 = max(0, ctr - int(ppm * 1.0)), min(h, ctr + int(ppm * 1.0))
    return img[y0:y1, max(0, cx - half_w):cx + half_w]


class _LP:
    """light_pass.py runs its pass at import (module-level main()); only its definitions are taken."""

    def __init__(self):
        p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "light_pass.py")
        src = open(p).read()
        src = src[:src.rfind("\nmain()")]
        self.ns = {"__name__": "light_pass_defs", "__file__": p}
        exec(compile(src, p, "exec"), self.ns)

    def photo1914(self, lin):
        return self.ns["photo1914"](lin)


def main():
    lp = _LP()
    sk = cr.Skeleton(cr.BODY_TYPES["b1"])
    sol = cr.Solver(sk)
    ctx = cc.build_context()
    tr = dict(np.load(os.path.join(REPO, "build", "trial", "b1_onepiece.npz")))
    arr = mb.body_arrays(sk, 0)
    style = shipped_style()
    clips = {c.name: c for c in cc.make_clips(sk, ctx)}
    metrics = {"trial": {"vertices": int(len(tr["V"])), "triangles": int(len(tr["F"]))}}
    vis_f = rnd.visible_faces(arr, style)
    metrics["shipped"] = {"triangles_all_pieces": int(len(arr["F"])), "triangles_this_outfit": int(len(vis_f)),
                          "vertices": int(len(arr["V"]))}
    stand = clips["idle.stand"]
    ts, poses, _, _ = cb.sample(sk, sol, stand, 15)
    P0 = poses[len(poses) // 2]
    sc = setup_scene()
    mat = material()
    sheets = {}
    for dist in (1.5, 4.0, 10.0):
        tiles = {"colour": [], "photo": []}
        for view in (0, 45, 90):
            for who in ("shipped", "trial"):
                for o in [o for o in bpy.data.objects if o.type == "MESH" and o.name != "floor"]:
                    bpy.data.objects.remove(o)
                if who == "trial":
                    add_mesh("man", posed_trial(tr, sk, P0), tr["F"], tr["COL"], mat)
                else:
                    X, F, C = posed_shipped(arr, sk, P0, style)
                    add_mesh("man", X, F, C, mat)
                lin = render_view(sc, {"man"}, dist, view, "%s_%g_%d" % (who, dist, view))
                tiles["colour"].append(rnd.label(crop(srgb(lin), dist).copy(), "%s %gM %d" % (who, dist, view)))
                tiles["photo"].append(rnd.label(crop(lp.photo1914(lin), dist).copy(), "%s %gM %d" % (who, dist, view)))
        for mode in ("colour", "photo"):
            t = tiles[mode]
            hmax = max(x.shape[0] for x in t)
            wmax = max(x.shape[1] for x in t)
            t = [np.pad(x, ((0, hmax - x.shape[0]), (0, wmax - x.shape[1]), (0, 0)), constant_values=0.15) for x in t]
            p = os.path.join(OUT, "compare_%gm_%s.png" % (dist, mode))
            rnd.save_rgb(rnd.sheet(t, 6).astype(np.float32), p)
            sheets[p] = len(t)
    # one working clip, ten frames, 4 m three-quarter, both men
    wc = clips["fasten.wrench.h27"]
    ts, poses, _, _ = cb.sample(sk, sol, wc, 15)
    idx = [int(round(i * (len(poses) - 1) / 9)) for i in range(10)]
    for who in ("shipped", "trial"):
        tc, tp = [], []
        for k in idx:
            for o in [o for o in bpy.data.objects if o.type == "MESH" and o.name != "floor"]:
                bpy.data.objects.remove(o)
            if who == "trial":
                add_mesh("man", posed_trial(tr, sk, poses[k]), tr["F"], tr["COL"], mat)
            else:
                X, F, C = posed_shipped(arr, sk, poses[k], style)
                add_mesh("man", X, F, C, mat)
            lin = render_view(sc, {"man"}, 4.0, 45, "clip_%s_%d" % (who, k))
            tc.append(rnd.label(crop(srgb(lin), 4.0).copy(), "%s T%.2f" % (who, ts[k])))
            tp.append(crop(lp.photo1914(lin), 4.0).copy())
        rnd.save_rgb(rnd.sheet(tc, 5).astype(np.float32), os.path.join(OUT, "clip_wrench_%s_colour.png" % who))
        rnd.save_rgb(rnd.sheet(tp, 5).astype(np.float32), os.path.join(OUT, "clip_wrench_%s_photo.png" % who))
    if "--no-pen" not in argv:
        metrics["penetration"] = penetration(sk, sol, ctx, tr)
    metrics["bytes"] = {"trial_npz_raw_arrays": int(sum(np.asarray(v).nbytes for v in tr.values())),
                        "shipped_b1_glb_packed": os.path.getsize(os.path.join(REPO, "assets", "char", "char.worker.b1.glb"))}
    with open(os.path.join(OUT, "trial_metrics.json"), "w") as f:
        json.dump(metrics, f, indent=1)
    print("METRICS", json.dumps(metrics))


def penetration(sk, sol, ctx, tr):
    from mathutils.bvhtree import BVHTree
    import check_workers as cw
    treg = tr["TREG"]
    import trial_onepiece as tp
    cloth = np.isin(treg, [tp.JACKET, tp.TROUSERS, tp.COLLAR, tp.SHIRT_V])
    skin = np.isin(treg, [tp.SKIN, tp.HANDS, tp.NECK])
    F = tr["F"]
    skin_f = F[skin[F].all(axis=1)]
    b = mb._base(sk)
    rj, rw = mb._top4(b["W"])
    ref = dict(V=b["V"], J=rj, W=rw)
    refF = b["T"]
    ci = np.where(cloth)[0]
    tot_skin = tot_ref = frames = 0
    for c in cc.make_clips(sk, ctx):
        for t, P in cw._pose_frames(sk, sol, c):
            S = cr.skin_matrices(sk, P)
            X, _ = cr.lbs(dict(V=tr["V"], J=tr["J"], W=tr["W"]), S)
            Xr, _ = cr.lbs(ref, S)
            frames += 1
            for bvh_f, Xs, key in ((skin_f, X, "skin"), (refF, Xr, "ref")):
                bvh = BVHTree.FromPolygons([tuple(v) for v in Xs], [tuple(int(i) for i in f) for f in bvh_f])
                n = 0
                for i in ci:
                    p = Vector(X[i])
                    hit = bvh.find_nearest(p, 0.03 if key == "skin" else 0.06)
                    if hit[0] is None:
                        continue
                    if (p - hit[0]).dot(hit[1]) < -0.002:
                        n += 1
                if key == "skin":
                    tot_skin += n
                else:
                    tot_ref += n
    return {"frames": frames, "cloth_inside_visible_skin": tot_skin, "per_frame_skin": round(tot_skin / max(1, frames), 2),
            "cloth_inside_bare_body": tot_ref, "per_frame_bare_body": round(tot_ref / max(1, frames), 2),
            "note": "check_workers' budget is 32 per frame (visible skin and layer-under counts); the trial has no layers"}


if __name__ == "__main__":
    main()
