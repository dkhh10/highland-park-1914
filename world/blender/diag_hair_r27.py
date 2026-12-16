"""Crowd r27 (D147 item 3, QA round 15 R111/R112: two pale specks under the cap, fourth round open): scalp skin through
the hair shell on every body and LOD, at the extreme frames of every clip the body bakes (check_workers._pose_frames:
key times, the deepest lean, six even frames; 15 fps grid).

For each body and LOD: the skin_head vertices of the body piece that the hair shell covers at rest (a ray from the
vertex outwards along its skin normal meets the shell's inner side within 12 mm, or the vertex lies within 1 mm of the
shell) are tested at rest and at every posed frame: a vertex is through the hair (a "red" vertex of
diag_hair_r26's render) when a ray from it inwards along its skin normal meets the OUTER side of a hair triangle within
1 cm, i.e. the shell lies under it. (diag_hair_r26's signed distance to the nearest hair triangle also counts the bare
skin just past the shell's feathered edge, by the ear and the nape, as "outside": 60 such vertices at rest on b4; and
the inward ray alone, without the cover test, also counts the ears, whose skin stands outside the shell on the skull.) Prints per
body and LOD the vertices out at rest, the frames with any vertex out, the worst frame (clip, time, vertices out, most
mm) and the worst vertices; writes everything as JSON.

    blender -b --factory-startup -P world/blender/diag_hair_r27.py -- <out.json> [--bodies b1,b4] [--lods 0,1,2]
        [--render <dir>]   workbench renders of the worst frame per body at lod0 (diag_hair_r26.render)
        [--cand-main]      candidates from the build without the r27 scalp fix
        [--any-side]       crowd r28: cover and through tests take either side of a shell triangle (the R111/R112
                           cap speck, b4 lod0 v8381, lies under the shell's rim where the outward ray meets its outer
                           side; the one-sided tests never listed it)
        [--shell-only]     crowd r30: test against the hair shell's triangles only (layer 1), not every hair-region
                           triangle of the body piece

A diagnostic: never part of a score. Uses the build's arrays and clip code, not the shipped glbs.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402

import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402
import check_workers as cw  # noqa: E402
from diag_hair_r26 import render, tri_bvh  # noqa: E402


def through(X, N, hairf, idx, lim=0.01, any_side=False):
    """{vertex: depth (m)} of the vertices whose inward ray meets the outer side of a hair triangle within lim
    (any_side: either side; the shell's winding is not one way at its rim, crowd r28)."""
    from mathutils import Vector
    bvh = tri_bvh(X, hairf)
    out = {}
    for i in idx:
        n = Vector(N[i]).normalized()
        hit = bvh.ray_cast(Vector(X[i]) - n * 1e-5, -n, lim)
        if hit[0] is not None and (any_side or hit[1].dot(n) > 0):
            out[int(i)] = float(hit[3])
    return out


def covered(X, N, hairf, idx, lim=0.012, near=0.001, any_side=False):
    from mathutils import Vector
    bvh = tri_bvh(X, hairf)
    out = []
    for i in idx:
        n = Vector(N[i]).normalized()
        hit = bvh.ray_cast(Vector(X[i]) + n * 1e-5, n, lim)
        if (hit[0] is not None and (any_side or hit[1].dot(n) < 0)) or bvh.find_nearest(Vector(X[i]), near)[0] is not None:
            out.append(int(i))
    return out


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    opt = lambda n, d: argv[argv.index(n) + 1] if n in argv else d
    bodies = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
    lods = [int(x) for x in opt("--lods", "0,1,2").split(",")]
    rdir = opt("--render", None)
    anys = "--any-side" in argv
    ctx = cc.build_context()
    res = []
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        frames = []
        for c in cc.make_clips(sk, ctx):
            for t, P_ in cw._pose_frames(sk, sol, c):
                frames.append((c.name, float(t), P_))
        for lod in lods:
            arr = cr.body_arrays(sk, lod)
            V, F, P, REG = np.asarray(arr["V"]), np.asarray(arr["F"]), np.asarray(arr["PIECE"]), np.asarray(arr["REG"])
            body = P == cr.PC["body"]
            hairf = F[(body & (REG == cr.R["hair"]))[F].all(axis=1)]
            if "--shell-only" in argv:
                # crowd r30: the hair shell's own triangles (layer 1) only; b2 lod0 also carries one isolated hair-region
                # triangle of main's kept skin (layer 0, 94 to 128 mm edges, inside the back of the skull, on main as
                # well), which the default test counts as hair
                hairf = F[(body & (REG == cr.R["hair"]) & (np.asarray(arr["LAYER"]) == 1))[F].all(axis=1)]
            scalp = np.where(body & (REG == cr.R["skin_head"]))[0]
            if not len(hairf):
                print("hair %s lod%d: no hair shell" % (bid, lod))
                continue
            skinf = F[(body & (REG != cr.R["hair"]))[F].all(axis=1)]
            N0 = cr.vertex_normals(V, skinf)
            under = covered(V, N0, hairf, scalp, any_side=anys)
            if "--cand-main" in argv:
                # the candidates of the build without the r27 scalp fix (same vertex order: the fix only moves
                # vertices and changes weights), so the sunk scalp is still tested
                import char_mh_build as cmb
                cmb.R27_SCALP_FOLLOW = False
                keep = cmb._LOD.pop((bid, lod))
                a0 = cr.body_arrays(sk, lod)
                cmb._LOD[(bid, lod)] = keep
                cmb.R27_SCALP_FOLLOW = True
                V0 = np.asarray(a0["V"])
                if len(V0) == len(V):
                    under = covered(V0, cr.vertex_normals(V0, skinf), hairf, scalp, any_side=anys)
                else:
                    # crowd r28: b4 lod2 decimates to a different vertex order without the fix; candidates from
                    # the shipped arrays instead (the sunk scalp, so possibly fewer)
                    print("hair %s lod%d: --cand-main not possible (%d against %d vertices); candidates from the shipped arrays"
                          % (bid, lod, len(V0), len(V)), flush=True)
            rest = through(V, N0, hairf, under, any_side=anys)
            out_rest = sorted(rest)
            worst = None
            nbad = 0
            per_v = {}
            for name, t, P_ in frames:
                S = cr.skin_matrices(sk, P_)
                X = np.asarray(cr.lbs(arr, S)[0], dtype=float)
                o = through(X, cr.vertex_normals(X, skinf), hairf, under, any_side=anys)
                if o:
                    nbad += 1
                    for i, v in o.items():
                        per_v[i] = max(per_v.get(i, 0.0), v)
                    m = max(o.values())
                    if worst is None or (len(o), m) > (worst["out"], worst["most_mm"] / 1000):
                        worst = dict(clip=name, t=round(t, 3), out=len(o), most_mm=round(1000 * m, 2), verts=sorted(o)[:20])
                        if rdir and lod == 0:
                            worst["_X"], worst["_hot"], worst["_hd"] = X, set(o), P_["head"]
            row = dict(body=bid, lod=lod, under=len(under), outRest=len(out_rest), frames=len(frames), framesOut=nbad,
                       verticesOut=len(per_v), worstFrame={k: v for k, v in (worst or {}).items() if not k.startswith("_")},
                       worstVertices=[dict(v=int(i), most_mm=round(1000 * m, 2), rest_mm=round(1000 * rest.get(i, 0.0), 2))
                                      for i, m in sorted(per_v.items(), key=lambda kv: -kv[1])[:10]])
            res.append(row)
            print("hair %s lod%d: %d scalp vertices covered by the hair at rest; out at rest %d; frames with any out %d of %d; vertices ever out %d; worst %s"
                  % (bid, lod, len(under), len(out_rest), nbad, len(frames), len(per_v), row["worstFrame"]), flush=True)
            for w in row["worstVertices"][:6]:
                print("   v%d most %.2f mm (rest %.2f)" % (w["v"], w["most_mm"], w["rest_mm"]))
            if rdir and lod == 0 and worst is not None:
                os.makedirs(rdir, exist_ok=True)
                import bpy
                for ob in list(bpy.data.objects):
                    bpy.data.objects.remove(ob)
                render(worst["_X"], F, P, REG, "cap_flat", worst["_hot"], worst["_hd"], os.path.join(rdir, "hair_%s.png" % bid))
    with open(out, "w") as f:
        json.dump(dict(tool="world/blender/diag_hair_r27.py", rows=res), f, indent=1)


if __name__ == "__main__":
    main()
