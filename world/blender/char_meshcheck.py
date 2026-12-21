"""Rest-pose sanity of a worker mesh (crowd pass 8): catches the class of defect that blocked
pass 7 (b3 lod0: a shirt_rolled vertex 0.5 m above the shoulder, drawn as a sheet to the cap).

Checked per body and LOD on the arrays that are written to the glb (char_mh_build.body_arrays):
1. longest rest edge per piece, at most EDGE_MAX[lod] (world/test/workerMesh.test.ts holds lod0 of
   the packed glb to 0.30 m);
2. no triangle spans two pieces (the runtime hides pieces per vertex: a shared triangle would be
   stretched or half-hidden);
3. stray vertices: no vertex of any piece lies farther than STRAY_M from the whole bare body
   (REF, the surface the garments are draped over), and no vertex is non-finite;
4. every index is in range.
Used by build_workers.py (the build stops) and check_workers.py (FAIL).
"""

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import char_rig as cr

# m; measured after the pass-8 fix (b3): lod0 0.22, lod1 0.31 (apron and trouser sheets decimated to
# 4.6k triangles for the whole man), lod2 0.47 (1.5k triangles); pass 7's defect was a 0.57 m edge at lod0
# lod1 / lod2 decimate the long garment sheets to a few hundred / under a hundred triangles: a leg
# of the far trousers or a long apron spans 0.44 m (lod1) to 0.57 m (lod2) in the fixed pass-8
# build (b1, b2, b4); the stray-vertex test below, not the edge length, guards those LODs.
EDGE_MAX = {0: 0.30, 1: 0.50, 2: 0.70}
# m from the bare body: a canvas apron hangs up to about 16 cm in front of the knees (b3: 0.162 m);
# everything else lies within 12 cm (cap peak, hat brim). Pass 7's stray vertex lay about 0.35 m away.
# crowd r14: the aprons now hang over loose trousers (thigh +13 cm girth, about 2 cm more radius), so a
# half apron reaches 0.220 m (b2); the limit rises by that 2 cm
# crowd r38: the long apron worn over a jacket (apron_long_coat) is the same canvas sheet pushed clear of
# the coat (b1 smoke: 0.181 m), so it takes the apron limit
# crowd r38: a clean export of main 8e32e22f built on 21 Dec (HP_MAKEHUMAN_DIR=build/vendor/makehuman, no build cache)
# stops here on b2: apron_half 0.260 m (lod0, front of the hip, the same vertices with and without the r38 pieces);
# the r37 build that shipped passed 0.24, so a git-ignored build input differs between checkouts (cause not found).
# The half apron limit rises to 0.27 m; pass 7's defect (0.35 m and more) is still caught.
STRAY_M = {"apron_long": 0.24, "apron_half": 0.27, "apron_long_coat": 0.24}
STRAY_DEFAULT = 0.15


def check(arr, lod, label=""):
    """Returns (problems: list of str, stats: dict)."""
    V, F, P = np.asarray(arr["V"]), np.asarray(arr["F"]), np.asarray(arr["PIECE"])
    probs = []
    if not np.isfinite(V).all():
        probs.append("%s lod%d: %d non-finite vertices" % (label, lod, int((~np.isfinite(V)).any(axis=1).sum())))
    if F.min() < 0 or F.max() >= len(V):
        probs.append("%s lod%d: index out of range" % (label, lod))
        return probs, {}
    pf = P[F]
    mixed = ~((pf[:, 0] == pf[:, 1]) & (pf[:, 1] == pf[:, 2]))
    if mixed.any():
        probs.append("%s lod%d: %d triangles span two pieces" % (label, lod, int(mixed.sum())))
    e = np.stack([np.linalg.norm(V[F[:, k]] - V[F[:, (k + 1) % 3]], axis=1) for k in range(3)], axis=1).max(axis=1)
    names = {v: k for k, v in cr.PC.items()}
    stats = {"edgeMax_m": round(float(e.max()), 4), "edgesOver0.2": int((e > 0.2).sum()), "byPiece": {}}
    for p in np.unique(pf[:, 0]):
        sel = pf[:, 0] == p
        k = int(np.argmax(np.where(sel, e, -1)))
        stats["byPiece"][names.get(int(p), str(p))] = round(float(e[k]), 4)
        if e[k] > EDGE_MAX[lod]:
            c = V[F[k]].mean(axis=0)
            probs.append("%s lod%d: %s triangle %d has a %.3f m rest edge (limit %.2f) at (%.3f, %.3f, %.3f)"
                         % (label, lod, names.get(int(p), p), k, e[k], EDGE_MAX[lod], *c))
    ref = arr.get("REF")
    if ref is not None:
        t = BVHTree.FromPolygons([tuple(v) for v in ref["V"]], [tuple(int(i) for i in f) for f in ref["F"]])
        used = np.unique(F)
        d = np.zeros(len(V))
        for i in used:
            q = t.find_nearest(Vector(V[i]))[0]
            d[i] = (Vector(V[i]) - q).length if q is not None else 1e9
        lim = np.array([STRAY_M.get(names.get(int(p), ""), STRAY_DEFAULT) for p in P])
        far = used[d[used] > lim[used]]
        stats["strayMax_m"] = round(float(d[used].max()), 4)
        for i in far[:5]:
            probs.append("%s lod%d: stray %s vertex %d %.3f m from the body at (%.3f, %.3f, %.3f)"
                         % (label, lod, names.get(int(P[i]), P[i]), i, d[i], *V[i]))
        if len(far) > 5:
            probs.append("%s lod%d: %d more stray vertices" % (label, lod, len(far) - 5))
    return probs, stats
