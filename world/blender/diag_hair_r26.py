"""Crowd r26 (D143 item 3: two pale specks under the cap at R111/R112, near man b4 on work.generic.h35): is scalp
skin (region skin_head, piece body) coming out through the hair shell (region hair) when the man is posed?

For one body, LOD and clip time: every skin_head vertex of the body piece that lies under the hair shell at rest
(nearest hair triangle within 1.5 cm) is tested, at rest and posed, for its signed distance to the nearest hair
triangle along that triangle's normal (+ = outside the hair). Prints counts, the worst vertices (position, height,
side of the head, bone weights) and writes their indices as JSON (--out) for a test render that colours them.
Also tests the same vertices against the worn cap piece (--cap, default cap_flat) the same way.

    blender -b --factory-startup -P world/blender/diag_hair_r26.py -- [--body b4] [--lod 0]
        [--clip work.generic.h35] [--t 1.794] [--cap cap_flat] [--out build/r26/hair_b4.json]

A diagnostic: never part of a score.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


def signed(bvh, X, idx, lim=0.015):
    out = {}
    for i in idx:
        q, n, _, d = bvh.find_nearest(Vector(X[i]), lim)
        if q is None:
            continue
        out[int(i)] = float((Vector(X[i]) - q).dot(n))
    return out


def tri_bvh(X, F):
    return BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in F])


def main():
    bid = opt("--body", "b4")
    lod = int(opt("--lod", "0"))
    clip = opt("--clip", "work.generic.h35")
    t = float(opt("--t", "1.794"))
    cap = opt("--cap", "cap_flat")
    sk = cr.Skeleton(cr.BODY_TYPES[bid])
    arr = cr.body_arrays(sk, lod)
    V, F, P, REG = np.asarray(arr["V"]), np.asarray(arr["F"]), np.asarray(arr["PIECE"]), np.asarray(arr["REG"])
    body = P == cr.PC["body"]
    hairv = body & (REG == cr.R["hair"])
    hairf = F[hairv[F].all(axis=1)]
    scalp = np.where(body & (REG == cr.R["skin_head"]))[0]
    capv = P == cr.PC[cap]
    capf = F[capv[F].all(axis=1)]
    rest_h = signed(tri_bvh(V, hairf), V, scalp)
    under = sorted(rest_h)
    ctx = cc.build_context()
    c = next(x for x in cc.make_clips(sk, ctx) if x.name == clip)
    sol = cr.Solver(sk)
    ts, poses, _, _ = cb.sample(sk, sol, c, 30)
    k = int(np.argmin([abs(x - t) for x in ts]))
    S = cr.skin_matrices(sk, poses[k])
    X, _ = cr.lbs(arr, S)
    pose_h = signed(tri_bvh(X, hairf), X, under)
    rest_c = signed(tri_bvh(V, capf), V, under, 0.03) if len(capf) else {}
    pose_c = signed(tri_bvh(X, capf), X, under, 0.03) if len(capf) else {}
    out_rest = [i for i in under if rest_h[i] > 0]
    out_pose = [i for i in under if pose_h.get(i, -1) > 0]
    hd = poses[k]["head"]
    print("hair %s lod%d %s t=%.3f (frame t=%.3f): %d scalp vertices under the hair at rest; outside the hair: rest %d, posed %d"
          % (bid, lod, clip, t, ts[k], len(under), len(out_rest), len(out_pose)))
    print("  outside the cap (%s, within 3 cm): rest %d, posed %d" % (cap, sum(1 for v in rest_c.values() if v > 0),
                                                                      sum(1 for v in pose_c.values() if v > 0)))
    names = cr.BONE_ORDER
    rows = []
    for i in sorted(out_pose, key=lambda i: -pose_h[i])[:40]:
        loc = hd.inverted() @ Vector(X[i])
        w = sorted(((float(arr["W"][i][j]), names[int(arr["J"][i][j])]) for j in range(len(arr["J"][i])) if arr["W"][i][j] > 0.01),
                   reverse=True)
        rows.append(dict(v=int(i), out_mm=round(1000 * pose_h[i], 2), rest_mm=round(1000 * rest_h[i], 2), z=round(float(X[i][2]), 3),
                         head_local=[round(x, 3) for x in loc], weights=[(n, round(x, 2)) for x, n in w]))
        print("  v%-6d out %5.2f mm (rest %5.2f)  z %.3f  head-local (%.3f, %.3f, %.3f)  %s"
              % (i, 1000 * pose_h[i], 1000 * rest_h[i], X[i][2], *loc, w))
    print("  arrays: %s" % sorted(arr.keys()))
    hb = tri_bvh(V, hairf)
    for i in [x["v"] for x in rows[:6]] + [int(x) for x in opt("--verts", "").split(",") if x]:
        q, _, fi, _ = hb.find_nearest(Vector(V[i]), 0.02)
        lay = int(arr["LAYER"][i]) if "LAYER" in arr else -1
        hw = [[(names[int(arr["J"][j][k])], round(float(arr["W"][j][k]), 2)) for k in range(len(arr["J"][j])) if arr["W"][j][k] > 0.01]
              for j in hairf[fi]] if q is not None else None
        own = [(names[int(arr["J"][i][k])], round(float(arr["W"][i][k]), 2)) for k in range(len(arr["J"][i])) if arr["W"][i][k] > 0.01]
        kept = int(arr["R21_KEPT"][i]) if "R21_KEPT" in arr and len(arr["R21_KEPT"]) == len(V) else -1
        print("  v%d layer %d kept %d own %s; nearest hair triangle's vertex weights %s; posed %s mm, rest %s mm"
              % (i, lay, kept, own, hw, round(1000 * pose_h.get(i, 0), 2), round(1000 * rest_h.get(i, 0), 2)))
    r = opt("--render", None)
    if r:
        render(X, F, P, REG, cap, set(out_pose), hd, r)
    o = opt("--out", None)
    if o:
        os.makedirs(os.path.dirname(os.path.abspath(o)), exist_ok=True)
        json.dump(dict(body=bid, lod=lod, clip=clip, t=ts[k], under=len(under), outside_rest=out_rest, outside_posed=out_pose,
                       rows=rows), open(o, "w"), indent=1)


def render(X, F, P, REG, cap, hot, hd, path):
    """Workbench test render of the posed head: skin pale, hair dark, cap mid grey, the scalp vertices found
    outside the hair red (vertex colour), from behind-left and behind-right of the head."""
    import bpy
    keep = (P == cr.PC["body"]) | (P == cr.PC[cap])
    fk = F[keep[F].all(axis=1)]
    head_z = float(hd.col[3][2])
    fk = fk[(X[fk][:, :, 2].min(axis=1) > head_z - 0.12)]
    me = bpy.data.meshes.new("head")
    me.from_pydata([tuple(v) for v in X], [], [tuple(int(i) for i in f) for f in fk])
    me.update()
    col = me.color_attributes.new("c", "FLOAT_COLOR", "POINT")
    for i in range(len(X)):
        if i in hot:
            c = (1.0, 0.0, 0.0, 1.0)
        elif P[i] == cr.PC[cap]:
            c = (0.35, 0.35, 0.35, 1.0)
        elif REG[i] == cr.R["hair"]:
            c = (0.05, 0.04, 0.03, 1.0)
        else:
            c = (0.85, 0.72, 0.62, 1.0)
        col.data[i].color = c
    ob = bpy.data.objects.new("head", me)
    sc = bpy.context.scene
    sc.collection.objects.link(ob)
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "VERTEX"
    sc.display.shading.light = "STUDIO"
    sc.render.resolution_x = sc.render.resolution_y = 700
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    R3 = hd.to_3x3()
    c0 = Vector(hd.col[3][:3]) + R3 @ Vector((0, 0.08, 0))
    # head frame: +y up the head bone, +z the face's forward, x his side; views behind-left, behind-right, sides
    for k, off in enumerate(((0.30, 0.10, -0.35), (-0.30, 0.10, -0.35), (0.45, 0.05, 0.0), (-0.45, 0.05, 0.0))):
        cam.location = c0 + R3 @ Vector(off)
        cam.rotation_euler = (c0 - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = 85
        sc.render.filepath = path.replace(".png", "_%d.png" % k)
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
