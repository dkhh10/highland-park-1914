"""Covered geometry of the near workers (crowd r15, Part B; D078 ruling 2: "remove what is covered
instead of pushing it away").

A worker glb carries every alternative garment in one mesh; the runtime draws the pieces a man wears
(world/src/crowd.ts wornGeometry). Under an outer garment the inner one (the shirt under a waistcoat,
the trousers under a long apron, the braces under its bib, the hair under a cap) was drawn too, and
in bent poses loose layers cross each other: the penetration the measure counts. Here each vertex gets
a 16-bit mask COVER: bit p set = piece p, when worn, hides this vertex in every tested pose with a
margin. At runtime a triangle is left out of a man's index when the AND of its three vertices' masks
shares a bit with the pieces he wears (world/src/coverMask.ts), so the choice is made per outfit
combination at index-build time, with no shader change and no extra draw call.

Covered (per vertex v of an inner piece, per candidate outer piece O), in the rest pose and in the
three drape poses (char_garments.working_poses) and the extra poses given:
  1. every ray of a cone (the normal and RING directions CONE_DEG off it) leaving v hits O within
     REACH: no line of sight from outside reaches v past O's edge;
  2. v is at least MARGIN from O's open boundary (hem, cuff, collar, armhole, apron edge; welded by
     position, so texture seams are not boundaries), measured in the rest pose;
  3. v is not on a head piece's front (eyes, face): the face is never covered.
Only vertices are marked; the AND over a triangle's vertices keeps every triangle that touches an
uncovered vertex, one more ring of margin. world/blender/check_cover_holes.py proves no holes: every
outfit on every body through every clip frame of the penetration measure, four directions.
Values are estimates (a visual rule, no source), chosen with that check.
"""
import math

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import char_rig as cr

CONE_DEG = 50.0
RING = 8
REACH = 0.14
MARGIN = {"default": 0.035, "headwear": 0.030, "braces": 0.030}
EPS = 0.0015
# inner piece -> outer pieces that may cover it (worn together in some outfit, or cap over hair)
CANDIDATES = {
    "body": ["shirt_long", "shirt_rolled", "jacket", "overalls", "waistcoat", "trousers",
             "cap_flat", "cap_flat_low", "cap_flat_back", "cap_knit", "hat_felt", "hat_bowler"],
    "shirt_long": ["waistcoat", "jacket", "apron_long", "braces", "overalls", "belt"],
    "shirt_rolled": ["waistcoat", "apron_long", "braces", "overalls", "belt"],
    "trousers": ["apron_long", "jacket", "overalls", "belt", "apron_long_coat"],
    "braces": ["apron_long", "waistcoat", "jacket"],
    "waistcoat": ["apron_half", "jacket"],
    "jacket": ["apron_half", "apron_long_coat"],
    "belt": ["apron_long"],     # crowd r38: belt, hat_felt (slot 10 renamed), hat_bowler (new), apron_long_coat
}


def _dirs(n):
    """Unit directions: n and RING around it at CONE_DEG."""
    n = n / max(np.linalg.norm(n), 1e-12)
    a = np.array([1.0, 0.0, 0.0]) if abs(n[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    u = np.cross(n, a)
    u /= np.linalg.norm(u)
    w = np.cross(n, u)
    c, s = math.cos(math.radians(CONE_DEG)), math.sin(math.radians(CONE_DEG))
    out = [n]
    for k in range(RING):
        ph = 2 * math.pi * k / RING
        out.append(n * c + (u * math.cos(ph) + w * math.sin(ph)) * s)
    return out


def _boundary_points(V, F):
    """Positions of the open-boundary vertices of a piece, welded by position (1 mm) so the texture
    seams of char_uv.apply are not taken for openings."""
    key = np.round(V / 0.001).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    cnt = {}
    for f in F:
        a, b, c = inv[f[0]], inv[f[1]], inv[f[2]]
        for u, v in ((a, b), (b, c), (c, a)):
            if u == v:
                continue
            k = (min(u, v), max(u, v))
            cnt[k] = cnt.get(k, 0) + 1
    bnd = {i for k, n in cnt.items() if n == 1 for i in k}
    if not bnd:
        return np.zeros((0, 3))
    rep = {}
    for i, g in enumerate(inv):
        if g in bnd and g not in rep:
            rep[g] = i
    return V[sorted(rep.values())]


def _min_dist(P, Q, chunk=2048):
    if len(Q) == 0:
        return np.full(len(P), np.inf)
    out = np.empty(len(P))
    for s in range(0, len(P), chunk):
        d = ((P[s:s + chunk, None, :] - Q[None, :, :]) ** 2).sum(axis=2)
        out[s:s + chunk] = np.sqrt(d.min(axis=1))
    return out


def cover_masks(arr, sk, poses, report=None):
    """(n,) uint32 (crowd r38; uint16 before): bit p set where piece p covers the vertex (see the module text)."""
    V, F, P = arr["V"], arr["F"], arr["PIECE"]
    n = len(V)
    cover = np.zeros(n, dtype=np.int64)
    fpc = P[F[:, 0]]
    skins = [None] + [cr.skin_matrices(sk, q) for q in poses]
    posed = []
    for S in skins:
        if S is None:
            X, N = V, (arr["N"] if "N" in arr else cr.vertex_normals(V, F))
        else:
            X, N = cr.lbs(arr, S, arr["N"] if "N" in arr else cr.vertex_normals(V, F))
        posed.append((X, N))
    head_reg = {cr.R[r] for r in ("skin_head", "eyes", "moustache")}
    for inner, outers in CANDIDATES.items():
        ip = cr.PC[inner]
        iv = np.where(P == ip)[0]
        if not len(iv):
            continue
        for outer in outers:
            op = cr.PC[outer]
            of = F[fpc == op]
            if not len(of):
                continue
            hw = outer in cr.HEAD_PIECES
            margin = MARGIN["headwear"] if hw else MARGIN.get(outer, MARGIN["default"])
            # 2. margin from the outer piece's openings (rest pose)
            bpts = _boundary_points(V[np.unique(of)], np.searchsorted(np.unique(of), of))
            cand = iv[_min_dist(V[iv], bpts) >= margin]
            if inner == "body":
                # 3. the face, eyes and ears are never covered; under a cap only the hair shell is
                if hw:
                    cand = cand[arr["REG"][cand] == cr.R["hair"]]
                else:
                    cand = cand[~np.isin(arr["REG"][cand], list(head_reg | {cr.R["hair"]}))]
            if not len(cand):
                continue
            ok = np.ones(len(cand), dtype=bool)
            # 1. cone of rays in every pose
            for X, N in posed:
                tree = BVHTree.FromPolygons([tuple(v) for v in X], [tuple(int(i) for i in f) for f in of])
                for k, i in enumerate(cand):
                    if not ok[k]:
                        continue
                    o = X[i] + N[i] * EPS
                    ov = Vector(o)
                    for d in _dirs(N[i]):
                        if tree.ray_cast(ov, Vector(d), REACH)[0] is None:
                            ok[k] = False
                            break
            cover[cand[ok]] |= 1 << op
            if report is not None:
                report.append(dict(inner=inner, outer=outer, vertices=int(len(iv)), covered=int(ok.sum())))
    return cover.astype(np.uint32)   # crowd r38: 20 pieces (was uint16)


UNCOVER = "build/char_cover/char.worker.uncover.json"   # tool output, not shipped (cover masking is off in the shipped build)


def mesh_key(arr):
    """Hash of the lod0 mesh topology and pieces the uncover list is written for (a changed mesh voids it)."""
    import hashlib
    h = hashlib.sha256()
    for a in (arr["F"].astype(np.int64), arr["PIECE"].astype(np.int64), np.round(arr["V"], 4)):
        h.update(np.ascontiguousarray(a).tobytes())
    return h.hexdigest()[:16]


def apply_uncover(arr, cover, bid, repo, log=print):
    """Clear the cover bits world/blender/check_cover_holes.py --fix found to open holes in a clip frame
    (the geometric test uses the rest pose and the drape poses; reaching and bending clips open the outer
    garments further). Entries for another mesh (stale key) are not applied; the hole check then fails."""
    import json
    import os
    p = os.path.join(repo, UNCOVER)
    if not os.path.exists(p):
        return cover
    e = json.load(open(p)).get("bodies", {}).get(bid)
    if not e:
        return cover
    if e["meshKey"] != mesh_key(arr):
        log("cover %s: uncover list is for another mesh (%s), not applied" % (bid, e["meshKey"]))
        return cover
    out = cover.astype(np.int64).copy()
    for v, bits in e["clear"]:
        out[v] &= ~int(bits)
    log("cover %s: %d vertices uncovered after the clip-frame hole check" % (bid, len(e["clear"])))
    return out.astype(np.uint32)   # crowd r38: 20 pieces (was uint16)


def hidden_faces(F, cover, piece_mask):
    """Boolean (nF,): triangles a man wearing piece_mask does not draw (AND of the vertex masks)."""
    c = cover[F[:, 0]] & cover[F[:, 1]] & cover[F[:, 2]]
    return (c.astype(np.int64) & int(piece_mask)) != 0
