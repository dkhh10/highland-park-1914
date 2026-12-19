"""Garments as separate meshes with cloth form (chief architect, 2026-12-10, after QA round 05:
"clothing is coloured regions of the body mesh, skin-tight, no folds, no silhouette").

Every garment is its own mesh (its own piece, TEXCOORD_1.y), cut from the MakeHuman (CC0) body
surface along smooth scalar fields (no staircase of triangles), inflated by a sourced-by-eye ease
(2-6 cm), draped in Blender's cloth solver over the rest pose and over two working poses, and then
decimated per LOD. Thickness at the openings (cuffs, collars, hems, apron edges) is built per LOD
from the decimated boundary loops: a lip turned in by the cloth thickness and a facing, or a
rolled band, a neckband, a turned-down collar. The body skin is kept only where nothing opaque
covers it (head and neck above the collar, hands, boots, forearms below a rolled sleeve), so
there are no hidden skin triangles and no skin-cloth z-fighting.

Silhouettes (photo_index.md R001, R003, R108; reference only): high-waisted trousers held by
braces, the shirt bloused over the waistband, sleeves rolled to below the elbow or worn down with
a cuff, waistcoats closed high, the long shop apron from the chest to below the knee on a neck
strap with a waist tie, sack jackets to the hip. Ease and lengths are estimates (marked in the
manifest), chosen for cotton shirting, wool trousers and cloth, canvas and denim of the period.

Cloth folds are kept in the rest shape (no corrective shape keys: the runtime has no driver for
them and the far crowd draws from a bone texture; see the crowd report for the change request),
from the rest drape plus half of the mean fold offset of the working poses, carried back to the
rest pose by inverse skinning.

Deterministic: the drape is cached per body under build/assets/char/garments/ (build_paths.CHAR_GARMENT_CACHE) keyed by the hash of
this file and of char_mh_build.py's inputs; Blender's cloth solver is run single-object, fixed
frame count.
"""

import hashlib
import json
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

import build_paths
import char_loose as cl
import char_rig as cr

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
CACHE = os.path.join(REPO, build_paths.CHAR_GARMENT_CACHE)
B = cr.BONE_ORDER.index
R = cr.R

# garment pieces built here (order = build order: a garment is draped over the ones before it)
GARMENTS = ["shirt_long", "shirt_rolled", "trousers", "overalls", "waistcoat", "jacket", "apron_long",
            "apron_half", "braces"]

# triangle budget per LOD of each garment surface (the openings' lips, cuffs and collars come on
# top, built from the decimated boundary; see build log "garment <id> lod<n>")
BUDGET = {
    "shirt_long":   (800, 280, 100),
    "shirt_rolled": (720, 250, 90),
    "trousers":     (640, 220, 80),
    "overalls":     (700, 240, 86),
    "waistcoat":    (380, 130, 44),
    "jacket":       (900, 300, 110),
    "apron_long":   (220, 90, 30),
    "apron_half":   (130, 56, 20),
    "braces":       (0, 0, 0),
}
# crowd pass 11 estimate (see _apron): the long apron's lean towards the thigh on its side below the
# crotch (weight share at the side edges). Measured with the waistcoat share (check_workers
# --measure): apron_long/trousers 16.5k -> 10.4k vertex-frames. Tried and dropped: the waist apron
# narrowed from 0.118 to 0.104 H (apron_half over jacket and waistcoat 23.3k -> 26.9k, part forearm).
APRON_SIDE = 0.20
# long sleeve's end along the forearm (fraction; pass 10: 0.97): the buttoned cuff ended in the
# wrist skin when the hand bent (shirt_long, part forearm, 6.2k vertex-frames)
SLEEVE_LONG_END = 0.94
# crowd r16 (shirt_long at forearm 5.5k, jacket at forearm 4.2k: the cuff inside the bent hand; estimates):
# the long shirt's and the jacket's sleeve ends along the forearm
SLEEVE_LONG_END = 0.91
JACKET_SLEEVE_END = 0.90       # was 0.93
# crowd r19 (shirt_long at forearm 4.2k, jacket at forearm 3.1k vertex-frames, measure_r19_base; moving the hand
# piece's start from 0.80 to 0.86 changed neither: the cloth is inside the wrist and hand where the hand bends, past
# the cuff): the long shirt's and the jacket's sleeves widen towards the cuff by up to CUFF_FLARE (m at H 1.7) over
# the last tenth of the forearm, a cuff standing off the wrist. Measured (check_workers --measure, place.small_part
# clips, 5 bodies, 193 frames; shirt_long / jacket at forearm): 0 -> 390 / 288, 0.008 -> 364 / 228, 0.016 -> 419 /
# 255. Within the re-drape scatter of the other cells (several hundred), so not shipped: CUFF_FLARE stays 0 and
# HP_CUFF_FLARE is for diagnostic scans only.
CUFF_FLARE = float(os.environ.get("HP_CUFF_FLARE", "0.0"))
# crowd r16 (waistcoat over the shirts at the upper arm, 5.9k): the armhole cut where the arm weight passes this
# (was 0.30: the armhole edge lay on the sleeve's top and the shirt sleeve came through it as the arm rose)
WAISTCOAT_ARMHOLE = 0.24
APRON_THIGH_OFF = 0.008        # m at H 1.7: the long apron's canvas in front of the thighs (crowd r16: 0.014 tried, worse)


# ------------------------------------------------------------------ small helpers

def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def tris_of(faces):
    out = []
    for f in faces:
        for k in range(1, len(f) - 1):
            out.append((f[0], f[k], f[k + 1]))
    return np.array(out, dtype=np.int64)


def adjacency(nv, F):
    nb = [set() for _ in range(nv)]
    for a, b, c in F:
        nb[a].update((b, c))
        nb[b].update((a, c))
        nb[c].update((a, b))
    return [np.array(sorted(s), dtype=np.int64) for s in nb]


def boundary_edges(F):
    cnt = {}
    for a, b, c in F:
        for u, v in ((a, b), (b, c), (c, a)):
            k = (min(u, v), max(u, v))
            cnt[k] = cnt.get(k, 0) + 1
    # directed boundary edges in face winding order (so loops run consistently)
    out = []
    for a, b, c in F:
        for u, v in ((a, b), (b, c), (c, a)):
            if cnt[(min(u, v), max(u, v))] == 1:
                out.append((u, v))
    return out


def boundary_loops(F):
    nxt = {}
    for u, v in boundary_edges(F):
        nxt.setdefault(u, v)
    seen = set()
    loops = []
    for s in list(nxt):
        if s in seen:
            continue
        loop, u = [], s
        while u not in seen and u in nxt:
            seen.add(u)
            loop.append(u)
            u = nxt[u]
        if len(loop) >= 3 and u == s:
            loops.append(loop)
    return loops


def vnormals(V, F):
    return cr.vertex_normals(np.asarray(V, dtype=np.float64), np.asarray(F, dtype=np.int64))


def smooth_vec(X, nb, iters, lam=0.5, mask=None):
    X = X.copy()
    for _ in range(iters):
        avg = np.array([X[n].mean(axis=0) if len(n) else X[i] for i, n in enumerate(nb)])
        upd = X + lam * (avg - X)
        X = upd if mask is None else np.where(mask[:, None], upd, X)
    return X


def taubin(X, nb, iters, mask=None):
    for _ in range(iters):
        X = smooth_vec(X, nb, 1, 0.5, mask)
        X = smooth_vec(X, nb, 1, -0.53, mask)
    return X


def bvh_of(V, F):
    return BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [tuple(int(i) for i in f) for f in F])


def clip(V, F, f, attrs):
    """Keep the part of a triangle mesh where the scalar field f >= 0; the cut runs along the
    field's zero line (linear on each edge). attrs: per-vertex arrays interpolated alike."""
    V = np.asarray(V, dtype=np.float64)
    f = np.asarray(f, dtype=np.float64)
    # nudge exact zeros so every edge crossing is well defined
    f = np.where(np.abs(f) < 1e-9, 1e-9, f)
    P, A, out = [], {k: [] for k in attrs}, []
    vmap, emap = {}, {}

    def vo(i):
        if i not in vmap:
            vmap[i] = len(P)
            P.append(V[i])
            for k in attrs:
                A[k].append(attrs[k][i])
        return vmap[i]

    def ve(i, j):
        k = (min(i, j), max(i, j))
        if k not in emap:
            t = f[i] / (f[i] - f[j])
            emap[k] = len(P)
            P.append(V[i] + (V[j] - V[i]) * t)
            for a in attrs:
                if np.asarray(attrs[a]).dtype.kind in "iub":      # labels: the kept end's
                    A[a].append(attrs[a][i] if keep[i] else attrs[a][j])
                else:
                    A[a].append(attrs[a][i] + (attrs[a][j] - attrs[a][i]) * t)
        return emap[k]

    keep = f >= 0
    for tri in F:
        tri = [int(v) for v in tri]
        ins = [keep[v] for v in tri]
        if all(ins):
            out.append((vo(tri[0]), vo(tri[1]), vo(tri[2])))
            continue
        if not any(ins):
            continue
        poly = []
        for k in range(3):
            a, b = tri[k], tri[(k + 1) % 3]
            if keep[a]:
                poly.append(vo(a))
            if keep[a] != keep[b]:
                poly.append(ve(a, b))
        for k in range(1, len(poly) - 1):
            out.append((poly[0], poly[k], poly[k + 1]))
    P = np.array(P)
    A = {k: np.array(v) for k, v in A.items()}
    F2 = np.array(out, dtype=np.int64)
    return P, F2, A


def weld(V, F, attrs, dist):
    """Merge vertices closer than dist (slivers along a cut) and drop degenerate faces."""
    me = bpy.data.meshes.new("weld")
    me.from_pydata(V.tolist(), [], F.tolist())
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    lay = bm.verts.layers.int.new("orig")
    for v in bm.verts:
        v[lay] = v.index
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=dist * 0.25)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    # drop loose bits: keep the largest connected parts only when they are tiny slivers
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    nV = np.array([tuple(v.co) for v in bm.verts])
    orig = np.array([v[lay] for v in bm.verts])
    nF = np.array([[v.index for v in f.verts] for f in bm.faces], dtype=np.int64)
    bm.free()
    bpy.data.meshes.remove(me)
    used = np.unique(nF)
    remap = -np.ones(len(nV), dtype=np.int64)
    remap[used] = np.arange(len(used))
    return nV[used], remap[nF], {k: np.asarray(a)[orig[used]] for k, a in attrs.items()}


def components(F, nv):
    parent = np.arange(nv)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b, c in F:
        ra, rb, rc = find(a), find(b), find(c)
        parent[rb] = ra
        parent[find(rc)] = ra
    return np.array([find(i) for i in range(nv)])


def keep_big(V, F, attrs, min_faces=40):
    comp = components(F, len(V))
    fc = comp[F[:, 0]]
    ids, cnt = np.unique(fc, return_counts=True)
    good = set(ids[cnt >= min_faces].tolist())
    F = F[np.array([c in good for c in fc])]
    used = np.unique(F)
    remap = -np.ones(len(V), dtype=np.int64)
    remap[used] = np.arange(len(used))
    return V[used], remap[F], {k: np.asarray(a)[used] for k, a in attrs.items()}


# ------------------------------------------------------------------ body landmarks and fields

# crowd r34: trouser and overall hem over the ankle joint, share of stature (estimate: work trousers of 1910-1915 were
# worn long enough to break on the boot, R001, R003, R053 show the hem over the top of the laced boot, reference only;
# b1: back of the hem 8.1 cm over the floor, at the top of the heel counter, the front 1.4 cm lower, on the instep;
# r33 had 0.045 H, 13.7 cm; 0.022 H was tried first and left 1.5 to 2.5 cm of shaft showing)
HEM_OVER_ANKLE_H = 0.012
HEM_R33 = os.environ.get("HP_CHAR_HEM_R33") == "1"


def landmarks(sk, base):
    H = sk.H
    s = H / 1.7
    J = base["J"]
    V = base["V"]
    L = dict(H=H, s=s, waist=cr.WAIST_Z_H * H, J=J)
    L["neck"] = np.array(J["neck"])
    # trouser hem: over the boot top. Crowd r34 (QA round 19, W07: "the leg narrows to a bare shaft between the
    # trouser hem and the boot"): 0.045 H -> HEM_OVER_ANKLE_H, so the back of the hem reaches the top of the boot's
    # heel counter and the front (hem_break) rests on the instep; HP_CHAR_HEM_R33=1 builds the r33 hem
    L["hem"] = J["l-ankle"].z + (0.045 if HEM_R33 else HEM_OVER_ANKLE_H) * H - 0.010 * s
    zc = sk.bones["chest"][0].z
    L["chest_z"] = float(zc)
    band = V[(np.abs(V[:, 2] - zc) < 0.02) & (np.abs(V[:, 0]) < 0.06)]
    L["yc"] = float(0.5 * (band[:, 1].min() + band[:, 1].max())) if len(band) else 0.0
    for sd, S in (("l", "L"), ("r", "R")):
        L["sh_" + sd] = np.array(sk.bones["upperarm_" + S][0])
        L["el_" + sd] = np.array(sk.bones["forearm_" + S][0])
        L["wr_" + sd] = np.array(sk.bones["forearm_" + S][1])
    # face and jaw surface (skin_head triangles above the neck joint): collars keep clear of it
    # (crowd pass 8, "ragged collar at the jaw", char_garment_lod.jaw_clear)
    if "reg" in base:
        reg = np.asarray(base["reg"])
        T = np.asarray(base["T"])
        hf = T[(reg[T] == R["skin_head"]).all(axis=1) & (V[T][:, :, 2] > L["neck"][2]).all(axis=1)]
        L["jaw_bvh"] = bvh_of(V, hf) if len(hf) else None
        # the whole body: a collar moved down off the jaw must not sink into the neck base
        # (crowd pass 8 check: 56 collar vertices per frame 6-20 mm inside the visible neck skin)
        L["body_bvh"] = bvh_of(V, T)
        # facial landmarks read off the skin (char_face_landmarks.py; crowd r15 follow-up): the head chart's
        # registration (char_uv.params) and the face texture use them, not the MakeHuman mouth joint
        if "lash" in base:
            import char_face_landmarks as cfl
            L["face"] = cfl.of_base(sk, base)
    return L


def arm_weight(W, S, fore_only=False):
    names = ("forearm_", "hand_", "fingers_", "fingers2_", "thumb_") if fore_only else \
        ("upperarm_", "forearm_", "hand_", "fingers_", "fingers2_", "thumb_")
    return sum(W[:, B(n + S)] for n in names)


def leg_weight(W):
    return sum(W[:, B(n + S)] for n in ("thigh_", "shin_", "foot_", "toe_") for S in "LR")


def forearm_u(V, L, sd):
    a, b = L["el_" + sd], L["wr_" + sd]
    d = b - a
    return (V - a) @ d / (d @ d)


def sleeve_field(V, W, L, u_end):
    f = np.full(len(V), 1.0)
    for sd, S in (("l", "L"), ("r", "R")):
        af = np.clip(arm_weight(W, S, fore_only=True), 0.0, 1.0)
        u = forearm_u(V, L, sd)
        f = np.minimum(f, (1.0 - af) * 0.5 + af * (u_end - u) * 0.25)
    return f


def cuff_flare(V, W, L, u_end, length=0.10):
    """0 along the sleeve, rising to 1 at its end (forearm fraction u_end) over the last `length` of the forearm."""
    f = np.zeros(len(V))
    for sd, S in (("l", "L"), ("r", "R")):
        af = np.clip(arm_weight(W, S, fore_only=True), 0.0, 1.0)
        f = np.maximum(f, af * smoothstep(u_end - length, u_end, forearm_u(V, L, sd)))
    return f


def neck_field(V, L, drop=0.0, radius=0.085, tilt=22.0):
    """> 0 below the collar plane (tilted down at the front) or outside the neck cylinder."""
    s = L["s"]
    n = np.array([0.0, -math.sin(math.radians(tilt)), math.cos(math.radians(tilt))])
    c = L["neck"] + np.array([0.0, 0.0, 0.004 * s - drop])
    below = -((V - c) @ n)
    r = np.hypot(V[:, 0] - c[0], V[:, 1] - c[1])
    # crowd pass 9: outside the cylinder counts as cloth only behind and beside the neck (the
    # trapezius may rise over the collar plane). In front, above the neck joint, the throat and the
    # underside of the chin lie outside the cylinder (the joint sits at the back of the neck) and
    # were kept as a cloth island (b3: 145 vertices, neck +1 to +33 mm), on whose edge
    # char_garment_lod built a second, head-weighted collar: the collar over the jaw in the renders.
    fwd = np.maximum(0.0, (c[1] - V[:, 1]) - 0.03 * s) * np.clip((V[:, 2] - c[2] + 0.010 * s) / (0.008 * s), 0.0, 1.0)
    return np.maximum(below, r - radius * s - 4.0 * fwd)


def hem_break(V, L):
    """Crowd r14: the loose trouser leg is longer at the front, where it rests on the boot (the break):
    up to 1.4 cm lower in front of the ankle, nothing at the back (estimate)."""
    s = L["s"]
    J = L["J"]
    ya = np.where(V[:, 0] * np.sign(J["l-ankle"].x) > 0, J["l-ankle"].y, J["r-ankle"].y)
    return 0.014 * s * smoothstep(0.0, 0.06 * s, ya - V[:, 1])


def field(gid, V, W, L):
    s, H, waist = L["s"], L["H"], L["waist"]
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    a_arm = np.maximum(arm_weight(W, "L"), arm_weight(W, "R"))
    head = (L["neck"][2] + 0.035 * s) - z
    if gid in ("shirt_long", "shirt_rolled"):
        u_end = SLEEVE_LONG_END if gid == "shirt_long" else 0.30
        return np.minimum.reduce([z - (waist - 0.040 * s), neck_field(V, L), sleeve_field(V, W, L, u_end), head])
    if gid == "jacket":
        # sack coat to the hip, sleeves to the wrist; the open V is a colour region (_regions)
        return np.minimum.reduce([z - 0.492 * H, neck_field(V, L, drop=-0.006 * s), sleeve_field(V, W, L, JACKET_SLEEVE_END), head])
    if gid == "trousers":
        return np.minimum.reduce([(waist + 0.012 * s) - z, z - (L["hem"] - hem_break(V, L)), 0.5 - a_arm])
    if gid == "overalls":
        bib_top, bib_hw = 0.735 * H, 0.042 * H
        sx = smoothstep(bib_hw + 0.012 * s, bib_hw, np.abs(x))
        sy = smoothstep(L["yc"] - 0.030, L["yc"] - 0.065, y)     # the bib is on the front only
        top = waist + 0.030 * s + (bib_top - waist - 0.030 * s) * sx * sy
        return np.minimum.reduce([top - z, z - (L["hem"] - hem_break(V, L)), 0.5 - a_arm])
    if gid == "waistcoat":
        zb = 0.690 * H
        vw = np.where(z > zb, 0.006 + 0.052 * np.clip((z - zb) / (L["neck"][2] - zb), 0, 1.2), -0.02) * s
        vee = np.maximum(np.abs(x) - vw, (y - L["yc"]) * 2.0)
        arm = WAISTCOAT_ARMHOLE - a_arm
        return np.minimum.reduce([z - (waist - 0.050 * s), neck_field(V, L, drop=-0.004 * s, radius=0.095), arm, vee, head])
    raise KeyError(gid)


# ease (metres at H 1.7) per garment as a function of the body point: estimates, see the module doc
def ease(gid, V, W, L):
    s, H, waist = L["s"], L["H"], L["waist"]
    z = V[:, 2]
    a_arm = np.clip(np.maximum(arm_weight(W, "L"), arm_weight(W, "R")), 0, 1)
    neckness = smoothstep(L["neck"][2] - 0.10 * s, L["neck"][2], z)
    if gid in ("shirt_long", "shirt_rolled"):
        torso = 0.020 + 0.016 * smoothstep(0.80 * H, waist + 0.04 * s, z)       # fuller to the waist
        # tucked in the trousers. Crowd pass 11 (coordinator: trousers show through the shirt at the
        # waist, a jagged dark band across the back, R001 and close views): the tuck ran from the
        # trouser top (waist + 0.012) down to waist - 0.030 while the trousers keep about 0.016 of
        # ease, so the two surfaces crossed at a grazing angle some 2-3 cm below the waistband and
        # the crossing followed the triangles. Now the shirt goes in over 2 cm ending just above the
        # trouser top, so it passes inside the waistband at its edge, at a steep angle.
        torso = torso - 0.030 * smoothstep(waist + 0.032 * s, waist + 0.010 * s, z)
        sleeve = 0.024 if gid == "shirt_long" else 0.020
        if gid == "shirt_long":
            sleeve = sleeve + CUFF_FLARE * cuff_flare(V, W, L, SLEEVE_LONG_END)
        e = (1 - a_arm) * torso + a_arm * sleeve
        return (e * (1 - 0.65 * neckness)) * s
    if gid == "jacket":
        torso = 0.040 + 0.012 * smoothstep(0.72 * H, 0.55 * H, z)
        e = (1 - a_arm) * torso + a_arm * (0.032 + CUFF_FLARE * cuff_flare(V, W, L, JACKET_SLEEVE_END))
        return (e * (1 - 0.55 * neckness)) * s
    if gid == "trousers":
        legs = 0.030 + 0.018 * smoothstep(0.50 * H, 0.30 * H, z)                # straight, wide below the knee
        return (0.016 + (legs - 0.016) * smoothstep(waist - 0.02 * s, 0.50 * H, z)) * s
    if gid == "overalls":
        legs = 0.036 + 0.020 * smoothstep(0.50 * H, 0.30 * H, z)
        # the bib stands over the shirt's blousing (the shirt is under the overalls)
        top = 0.022 + 0.030 * smoothstep(waist - 0.01 * s, waist + 0.04 * s, z)
        return (top + (legs - 0.022) * smoothstep(waist - 0.02 * s, 0.50 * H, z)) * s
    if gid == "waistcoat":
        return (0.044 - 0.008 * neckness) * s
    raise KeyError(gid)


# ------------------------------------------------------------------ cloth solver (Blender)

def _obj(name, V, F):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _drop(*obs):
    for ob in obs:
        me = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(me)


CLOTH = {   # Blender cloth presets, adjusted: cotton shirting, wool cloth, canvas, denim
    "cotton": dict(mass=0.15, tension=12.0, shear=5.0, bending=0.35, air=1.0),
    "wool": dict(mass=0.30, tension=18.0, shear=8.0, bending=1.2, air=1.0),
    "canvas": dict(mass=0.40, tension=30.0, shear=12.0, bending=3.0, air=4.0),
    "denim": dict(mass=0.40, tension=30.0, shear=12.0, bending=2.0, air=1.0),
}
FABRIC = {"shirt_long": "cotton", "shirt_rolled": "cotton", "trousers": "wool", "overalls": "denim",
          "waistcoat": "wool", "jacket": "wool", "apron_long": "canvas", "apron_half": "canvas"}


def drape(V, F, pin, colliders, fabric, frames=30, gravity=1.0):
    """Blender cloth over static colliders; returns the vertex positions at the last frame."""
    sc = bpy.context.scene
    sc.render.fps = 24
    sc.gravity = (0.0, 0.0, -9.81 * gravity)
    cols = []
    for k, (CV, CF, th) in enumerate(colliders):
        co = _obj("collider%d" % k, CV, CF)
        co.modifiers.new("col", "COLLISION")
        co.collision.thickness_outer = th
        co.collision.thickness_inner = 0.02
        co.collision.cloth_friction = 6.0
        co.collision.damping = 0.4
        cols.append(co)
    ob = _obj("cloth", V, F)
    g = ob.vertex_groups.new(name="pin")
    for i in np.where(pin > 0)[0]:
        g.add([int(i)], float(min(1.0, pin[i])), "REPLACE")
    m = ob.modifiers.new("cloth", "CLOTH")
    st = m.settings
    p = CLOTH[fabric]
    st.quality = 6
    st.mass = p["mass"]
    st.air_damping = p["air"]
    st.tension_stiffness = p["tension"]
    st.compression_stiffness = p["tension"]
    st.shear_stiffness = p["shear"]
    st.bending_stiffness = p["bending"]
    st.tension_damping = 8.0
    st.compression_damping = 8.0
    st.shear_damping = 8.0
    st.vertex_group_mass = "pin"
    st.pin_stiffness = 1.0
    cs_ = m.collision_settings
    cs_.use_collision = True
    cs_.distance_min = 0.003
    cs_.collision_quality = 3
    cs_.use_self_collision = False
    m.point_cache.frame_start = 1
    m.point_cache.frame_end = frames
    sc.frame_start, sc.frame_end = 1, frames
    for fr in range(1, frames + 1):
        sc.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    n = len(ev.data.vertices)
    X = np.zeros(n * 3)
    ev.data.vertices.foreach_get("co", X)
    X = X.reshape(-1, 3)
    sc.frame_set(1)
    _drop(ob, *cols)
    if n != len(V) or not np.isfinite(X).all():
        raise RuntimeError("cloth solver lost the mesh (%d vs %d vertices)" % (n, len(V)))
    return X


# ------------------------------------------------------------------ skinning helpers

def bary_weights(P, bodyV, bodyF, bodyW, bvh=None):
    """Dense weights of points P from the nearest body triangle (barycentric)."""
    bvh = bvh or bvh_of(bodyV, bodyF)
    out = np.zeros((len(P), bodyW.shape[1]))
    dist = np.zeros(len(P))
    for i, p in enumerate(P):
        q, _, fi, d = bvh.find_nearest(Vector(p))
        if q is None:
            continue
        a, b, c = (Vector(bodyV[j]) for j in bodyF[fi])
        bc = _bary(q, a, b, c)
        out[i] = bc[0] * bodyW[bodyF[fi][0]] + bc[1] * bodyW[bodyF[fi][1]] + bc[2] * bodyW[bodyF[fi][2]]
        dist[i] = d
    return out / np.maximum(out.sum(axis=1, keepdims=True), 1e-12), dist


def _bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11 = v0.dot(v0), v0.dot(v1), v1.dot(v1)
    d20, d21 = v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-18:
        return (1.0, 0.0, 0.0)
    v = (d11 * d20 - d01 * d21) / den
    w = (d00 * d21 - d01 * d20) / den
    u = 1.0 - v - w
    bc = np.clip(np.array([u, v, w]), 0.0, 1.0)
    return bc / max(bc.sum(), 1e-12)


def top4(Wd):
    J = np.argsort(-Wd, axis=1)[:, :4]
    Wt = np.take_along_axis(Wd, J, axis=1)
    Wt = Wt / np.maximum(Wt.sum(axis=1, keepdims=True), 1e-12)
    return J.astype(np.int64), Wt


def skin_dense(V, Wd, S):
    """LBS with dense weights (n, nbones); S: list of 4x4 skin matrices (numpy) per bone."""
    J4, W4 = top4(Wd)
    out = np.zeros_like(V)
    Vh = np.concatenate([V, np.ones((len(V), 1))], axis=1)
    for k in range(4):
        M = S[J4[:, k]]
        out += W4[:, k:k + 1] * np.einsum("nij,nj->ni", M[:, :3, :], Vh)
    return out


def skin_rot(Wd, S):
    J4, W4 = top4(Wd)
    R = np.zeros((len(Wd), 3, 3))
    for k in range(4):
        R += W4[:, k, None, None] * S[J4[:, k]][:, :3, :3]
    return R


def skin_stack(sk, pose):
    return cr.skin_matrices(sk, pose)


# ------------------------------------------------------------------ garment construction

def _pins(gid, V, L, bnd):
    """Pin weights: the edges a garment hangs from (collar, tucked hem, waistband, straps)."""
    s, H, waist = L["s"], L["H"], L["waist"]
    z = V[:, 2]
    pin = np.zeros(len(V))
    near_neck = np.hypot(V[:, 0] - L["neck"][0], V[:, 1] - L["neck"][1]) < 0.11 * s
    if gid in ("shirt_long", "shirt_rolled"):
        pin[bnd & near_neck & (z > L["neck"][2] - 0.08 * s)] = 1.0
        pin[(z < waist - 0.025 * s)] = 1.0
        if gid == "shirt_rolled":
            for sd in "lr":
                u = forearm_u(V, L, sd)
                pin[bnd & (u > 0.15) & (u < 0.5) & (np.sign(V[:, 0]) == (1 if sd == "l" else -1))] = 1.0
    elif gid in ("trousers", "overalls"):
        pin[z > waist - 0.012 * s] = 1.0
        if gid == "overalls":
            pin[z > waist + 0.03 * s] = 1.0
    elif gid == "waistcoat":
        pin[near_neck & (z > L["neck"][2] - 0.06 * s)] = 1.0
    elif gid == "jacket":
        pin[near_neck & (z > L["neck"][2] - 0.07 * s)] = 1.0
    return pin


def _shell(gid, base, L, colliders, poses=None):
    """Cut, inflate and drape one body-derived garment. Returns dense arrays."""
    V, F, W = base["V"], base["T"], base["W"]
    f = field(gid, V, W, L)
    P, Fp, A = clip(V, F, f, {"W": W})
    P, Fp, A = weld(P, Fp, A, 0.004 * L["s"])
    P, Fp, A = keep_big(P, Fp, A)
    Wd = A["W"] / np.maximum(A["W"].sum(axis=1, keepdims=True), 1e-12)
    nb = adjacency(len(P), Fp)
    N = vnormals(P, Fp)
    N = smooth_vec(N, nb, 6)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    e = ease(gid, P, Wd, L)
    X = P + N * e[:, None]
    # cloth bridges anatomy: smooth the inflated surface, then hold the minimum ease
    bnd = np.zeros(len(P), dtype=bool)
    for lp in boundary_loops(Fp):
        bnd[lp] = True
    # the cloth solver keeps the start mesh as its rest shape: smooth the anatomy (chest, navel,
    # shoulder blades, kneecaps) out of it first, holding a minimum ease, so the fabric bridges
    bvh = bvh_of(V, F)
    inner = ~bnd
    for _ in range(8):
        X = smooth_vec(X, nb, 10, 0.5, inner)
        X = _hold_out(X, bvh, 0.30 * e + 0.004 * L["s"])
    X = taubin(X, nb, 4, inner)
    X = _hold_out(X, bvh, 0.30 * e + 0.004 * L["s"])
    X = smooth_loops(X, Fp, 6)
    if gid in cl.EASE_CM:
        # crowd r14: the garment hangs as cloth, not as the body pushed out (char_loose.py)
        X = cl.loosen(gid, P, X, Fp, Wd, base, L, B, L["chest_z"], bvh, under=[(c[0], c[1]) for c in colliders])
    pin = _pins(gid, X, L, bnd)
    D = drape(X, Fp, pin, colliders + [(V, F, 0.006)], FABRIC[gid])
    D = smooth_loops(D, Fp, 8)
    D = _hold_out(D, bvh, np.full(len(D), 0.005 * L["s"]))
    return dict(V=D, F=Fp, W=Wd, pin=pin, rest_inflated=X)


def smooth_loops(X, F, iters, lam=0.5):
    """Relax each opening (hem, cuff, collar) along itself: a straight sewn edge, not a ragged cut."""
    X = X.copy()
    for lp in boundary_loops(F):
        lp = np.array(lp)
        for _ in range(iters):
            avg = 0.5 * (X[np.roll(lp, 1)] + X[np.roll(lp, -1)])
            X[lp] += lam * (avg - X[lp])
    return X


def _hold_out(X, bvh, clear):
    X = X.copy()
    for i in range(len(X)):
        q, n, _, _ = bvh.find_nearest(Vector(X[i]))
        if q is None:
            continue
        h = (Vector(X[i]) - q).dot(n)
        if h < clear[i]:
            X[i] = np.array(Vector(X[i]) + n * (clear[i] - h))
    return X


def _apron(gid, base, L, colliders):
    """Shop apron: a canvas sheet in front of the body, hung from the neck strap corners (long)
    or the waist (half), tied at the waist sides; draped over body and garments beneath."""
    s, H, waist = L["s"], L["H"], L["waist"]
    V, F = base["V"], base["T"]
    # the canvas lies over the outermost layer beneath it (shirts and trousers for the bib apron;
    # the waistcoat or the jacket for the waist apron)
    UV = [V] + [c[0] for c in colliders]
    UF, off = [F], len(V)
    for c in colliders:
        UF.append(np.asarray(c[1]) + off)
        off += len(c[0])
    bvh = bvh_of(np.concatenate(UV), np.concatenate(UF))
    if gid == "apron_long":
        top, bot = 0.742 * H, 0.255 * H        # chest to below the knee (R001, R003)
        nu, nv = 15, 34
    else:
        top, bot = waist - 0.005 * s, 0.355 * H   # waist to above the knee
        nu, nv = 15, 18
    girth = (np.ptp(V[np.abs(V[:, 2] - 0.52 * H) < 0.02][:, 0]) / (0.20 * H)) ** 0.5
    rows = []
    front_row = None
    for i in range(nv + 1):
        z = top + (bot - top) * i / nv
        zH = z / H
        if gid == "apron_long":
            hw = 0.060 + (0.118 - 0.060) * smoothstep(0.700, 0.612, zH)
        else:
            hw = 0.118
        hw += 0.020 * smoothstep(0.47, 0.30, zH)
        hw *= H * girth
        row = []
        for j in range(nu + 1):
            u = -1 + 2 * j / nu
            x = u * hw
            hit = bvh.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)), 2.0)[0]
            yb = hit.y if hit is not None else -0.12 * s
            row.append([x, yb, z])
        row = np.array(row)
        if zH < 0.50:
            # below the hips the canvas hangs as a plane in front of the thighs, curving back at the sides
            yf = row[:, 1].min()
            front_row = yf if front_row is None else min(front_row, yf)
            row[:, 1] = np.minimum(row[:, 1], front_row + 0.05 * s * np.abs(np.linspace(-1, 1, nu + 1)) ** 2)
            # crowd pass 10: 8 mm more ease in front of the thighs (canvas stands off the legs;
            # estimate, with the thigh weights above)
            # crowd r16 (apron_long/trousers at thigh 4.6k): 14 mm (was 8; estimate)
            row[:, 1] -= APRON_THIGH_OFF * s * smoothstep(0.50, 0.42, zH)
        row[:, 1] -= 0.010 * s
        rows.append(row)
    G = np.array(rows)
    X = G.reshape(-1, 3)
    Fq = []
    for i in range(nv):
        for j in range(nu):
            a, b, c, d = i * (nu + 1) + j, i * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j + 1, (i + 1) * (nu + 1) + j
            Fq += [(a, d, c), (a, c, b)]
    Fq = np.array(Fq, dtype=np.int64)
    pin = np.zeros(len(X))
    pin[:nu + 1] = 1.0                       # top edge (bib top on the strap, or the waistband)
    if gid == "apron_half":
        for r in (0, 1, 2):
            pin[r * (nu + 1)] = pin[r * (nu + 1) + nu] = 1.0
            pin[r * (nu + 1) + 1] = pin[r * (nu + 1) + nu - 1] = 0.8
    if gid == "apron_long":
        # the waist tie holds the sides at the waist
        iw = int(round((top - waist) / (top - bot) * nv))
        for di in (-1, 0, 1):
            r = min(nv, max(0, iw + di))
            pin[r * (nu + 1)] = pin[r * (nu + 1) + nu] = 1.0
            pin[r * (nu + 1) + 1] = pin[r * (nu + 1) + nu - 1] = 0.7
    X = _hold_out(X, bvh, np.full(len(X), 0.008 * s))
    D = drape(X, Fq, pin, colliders + [(V, F, 0.006)], FABRIC[gid], frames=34)
    D = _hold_out(D, bvh, np.full(len(D), 0.006 * s))
    Wd, _ = bary_weights(D, V, F, base["W"])
    # canvas hangs from the hips: below the crotch the weights are the pelvis and both thighs
    # evenly, not the nearer leg (the sheet would split as the legs part)
    # crowd pass 10: hips 0.5 / thighs 0.25 each -> 0.2 / 0.4 each. With a quarter of each thigh the
    # bent hip of every lean and crouch pushed the trouser thigh and knee through the canvas:
    # apron_long/trousers was the largest penetration share, 54.9k of 177.2k vertex-frames (thigh 34.9k,
    # shin 18.4k; check_workers parts). Still both thighs evenly, so the sheet does not split.
    low = smoothstep(0.50 * H, 0.40 * H, D[:, 2])
    hang = np.zeros_like(Wd)
    hang[:, B("hips")] = 0.2
    # crowd pass 11: a smooth lean across the sheet towards the thigh on its side, APRON_SIDE at the
    # side edges, none at the middle (apron_long/trousers was the largest share left, 16.5k, thigh
    # 11.7k: a leg stepping forward came through the canvas in front of it). Continuous across the
    # middle, so the sheet shears with the legs but does not split between them.
    sL = np.sign(np.average(V[:, 0], weights=base["W"][:, B("thigh_L")] + 1e-12))
    u = np.clip(D[:, 0] / (0.10 * H), -1.0, 1.0) * sL
    hang[:, B("thigh_L")] = 0.4 + APRON_SIDE * u
    hang[:, B("thigh_R")] = 0.4 - APRON_SIDE * u
    Wd = Wd * (1 - low[:, None]) + hang * low[:, None]
    return dict(V=D, F=Fq, W=Wd, pin=pin, grid=(nv + 1, nu + 1))


def _skirt_weights(D, Wd, L):
    """Jacket skirt below the hips: pelvis and both thighs evenly (no split between the legs)."""
    H = L["H"]
    low = smoothstep(0.53 * H, 0.49 * H, D[:, 2])
    hang = np.zeros_like(Wd)
    hang[:, B("hips")] = 0.6
    hang[:, B("thigh_L")] = 0.2
    hang[:, B("thigh_R")] = 0.2
    return Wd * (1 - low[:, None]) + hang * low[:, None]


# Fold offsets carried back from the working poses (crowd pass 8, 2026-12-10). Pass 7 took the mean
# of (drape - skinned) over the poses through inv(blended rotation), uncapped: one cloth-solver
# failure (a vertex caught or thrown in one pose) or a near-singular blend of opposed bone
# rotations went straight into the rest mesh. b3's shirt_rolled had a 1.11 m fold at one armpit
# vertex (rest (0.409, 0.188, 1.673) m, the "sheet" from the shoulder to the cap in R001); b3's
# jacket 0.87 m, b3's shirt_long 0.49 m, b2's shirt_long 0.36 m, aprons 8 to 22 cm on every body.
# Now: the nearest rotation (polar) instead of the inverse of the blend; a per-pose offset over
# FOLD_REJECT is a solver failure at that vertex and is dropped for that pose; the per-vertex median
# over the poses (robust to one bad pose); a light blur over the garment surface; the magnitude
# capped at FOLD_MAX. Values are estimates: a working-pose fold is centimetres of cloth.
FOLD_REJECT = 0.10                     # m, raw offset in one pose beyond which the solver failed there
FOLD_MAX = {"apron_long": 0.03, "apron_half": 0.03}
FOLD_MAX_DEFAULT = 0.04                # m (half of it is applied in build: at most 2 cm in the rest pose)


def _polar(Rm):
    """Nearest proper rotation of each 3x3 matrix (SVD), for blended skinning rotations."""
    U, _, Vt = np.linalg.svd(Rm)
    R = U @ Vt
    neg = np.linalg.det(R) < 0
    if neg.any():
        U[neg, :, 2] *= -1
        R[neg] = U[neg] @ Vt[neg]
    return R


def _pose_folds(gid, g, base, L, sk, poses, colliders_fn):
    """Robust fold offset over working poses, carried back to the rest pose (inverse skinning)."""
    if not poses:
        return np.zeros_like(g["V"])
    per = []
    for k, pose in enumerate(poses):
        S = skin_stack(sk, pose)
        Xs = skin_dense(g["V"], g["W"], S)
        Vb = skin_dense(base["V"], base["W"], S)
        cols = [(Vb, base["T"], 0.006)] + colliders_fn(S)
        D = drape(Xs, g["F"], g["pin"], cols, FABRIC[gid], frames=18)
        Rm = skin_rot(g["W"], S)
        raw = D - Xs
        d = np.einsum("nji,nj->ni", _polar(Rm), raw)         # R^T (D - Xs)
        sv = np.linalg.svd(Rm, compute_uv=False)
        cond = sv[:, 0] / np.maximum(sv[:, 2], 1e-9)
        m = np.linalg.norm(raw, axis=1)
        bad = m > FOLD_REJECT
        print("fold %s %s pose %d: raw max %.3f m (p99 %.3f), %d over %.2f m dropped; blend cond max %.1f "
              "(old inverse would scale by up to %.1fx)" % (sk.bt["id"], gid, k, m.max(), np.percentile(m, 99),
                                                             int(bad.sum()), FOLD_REJECT, cond.max(),
                                                             1.0 / max(sv[:, 2].min(), 1e-9)), flush=True)
        d[bad] = np.nan
        per.append(d)
    A = np.stack(per)
    ok = np.isfinite(A[..., 0]).any(axis=0)
    fold = np.zeros_like(g["V"])
    fold[ok] = np.nanmedian(A[:, ok], axis=0)
    nb = adjacency(len(fold), g["F"])
    fold = smooth_vec(fold, nb, 2, 0.5)
    cap = FOLD_MAX.get(gid, FOLD_MAX_DEFAULT)
    m = np.linalg.norm(fold, axis=1)
    fold *= np.minimum(1.0, cap / np.maximum(m, 1e-12))[:, None]
    print("fold %s %s: median over %d poses, max %.3f m after cap %.3f (%d capped)"
          % (sk.bt["id"], gid, len(poses), np.linalg.norm(fold, axis=1).max(), cap, int((m > cap).sum())), flush=True)
    return fold


WORK_POSES = (("fasten.brace.bolt.h27", 2.0), ("place.small_part.h27", 1.6), ("push.slide.h35", 1.0))


def working_poses(sk):
    """Three working poses the cloth is also draped over (a reach at the rail, a bend to place a
    part, a push), sampled from the clips themselves."""
    import char_bake as cb
    import char_clips as cc
    sol = cr.Solver(sk)
    # the brace pose is the pre-crowd-r08 one (char_clips BRACE_LEGACY: the drape, and so the
    # garment penetration of every clip, stays as measured before the brace was re-authored)
    was = cc.BRACE_LEGACY["on"]
    cc.BRACE_LEGACY["on"] = True
    try:
        clips = {c.name: c for c in cc.make_clips(sk, cc.build_context())}
    finally:
        cc.BRACE_LEGACY["on"] = was
    # the drape poses are the clip poses without the small living motion (char_rig.LIVE): the
    # cloth rest shape should not depend on where in his sway the sample falls
    cr.LIVE["on"] = False
    out = []
    for name, t in WORK_POSES:
        if name not in clips:
            continue
        ts, poses = cb.sample(sk, sol, clips[name], 10)[:2]
        i = min(range(len(ts)), key=lambda k: abs(ts[k] - t))
        out.append(poses[i])
    cr.LIVE["on"] = True
    return out


def build(sk, base, poses=()):
    """Dense garments for one body: {gid: dict(V, F, W (dense), REG)}; cached on disk."""
    key = _key(sk, base, poses)
    path = os.path.join(CACHE, "%s_%s.npz" % (sk.bt["id"], key))
    if os.path.exists(path):
        return _load(path)
    L = landmarks(sk, base)
    out = {}
    done_cols = {}

    def cols_for(gid):
        under = {"shirt_long": [], "shirt_rolled": [], "trousers": [], "overalls": ["shirt_rolled"],
                 "waistcoat": ["shirt_long", "shirt_rolled", "trousers"], "jacket": ["trousers"],
                 "apron_long": ["shirt_long", "shirt_rolled", "trousers"],
                 "apron_half": ["shirt_long", "shirt_rolled", "trousers", "waistcoat", "jacket"]}[gid]
        return [(out[u]["V"], out[u]["F"], 0.004) for u in under if u in out]

    def cols_posed(gid):
        def fn(S):
            return [(skin_dense(out[u]["V"], out[u]["W"], S), out[u]["F"], 0.004)
                    for u in {"waistcoat": ["shirt_long", "trousers"], "jacket": ["trousers"],
                              "apron_long": ["trousers"], "apron_half": ["trousers"]}.get(gid, []) if u in out]
        return fn
    for gid in GARMENTS:
        if gid == "braces":
            continue
        print("garment %s %s ..." % (sk.bt["id"], gid), flush=True)
        if gid.startswith("apron"):
            g = _apron(gid, base, L, cols_for(gid))
        else:
            g = _shell(gid, base, L, cols_for(gid))
            if gid in cl.EASE_CM:
                # crowd r14: a loose garment keeps the weights of the body point it was cut from,
                # smoothed over its own surface (char_loose doc); the nearest body point of a loose
                # tube can be the other leg or the far side of a fold
                g["W"] = cl.smooth_weights(g["W"], g["F"])
            else:
                g["W"], _ = bary_weights(g["V"], base["V"], base["T"], base["W"])
            if gid == "jacket":
                g["W"] = _skirt_weights(g["V"], g["W"], L)
        if poses:
            fold = _pose_folds(gid, g, base, L, sk, poses, cols_posed(gid))
            g["fold"] = fold
            V0 = g["V"]
            V1 = _hold_out(V0 + 0.5 * fold, bvh_of(base["V"], base["T"]), np.full(len(V0), 0.005 * L["s"]))
            g["V"] = _edge_guard(sk.bt["id"], gid, V0, V1, g["F"])
        g["REG"] = _regions(gid, g["V"], g["W"], L)
        out[gid] = g
        done_cols[gid] = True
    os.makedirs(CACHE, exist_ok=True)
    _save(path, out)
    return out


def _edge_guard(bid, gid, V0, V1, F, ratio=1.5, slack=0.02):
    """No edge of the draped garment may stretch by the fold beyond ratio x its length and slack:
    the vertices of such an edge keep their rest drape (a last guard behind the fold caps)."""
    V1 = V1.copy()
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    l0 = np.linalg.norm(V0[E[:, 0]] - V0[E[:, 1]], axis=1)
    reverted = 0
    for _ in range(3):
        l1 = np.linalg.norm(V1[E[:, 0]] - V1[E[:, 1]], axis=1)
        bad = l1 > np.maximum(ratio * l0, l0 + slack)
        if not bad.any():
            break
        vs = np.unique(E[bad])
        V1[vs] = V0[vs]
        reverted += len(vs)
    print("fold %s %s: edge guard reverted %d vertices" % (bid, gid, reverted), flush=True)
    return V1


def _regions(gid, V, Wd, L):
    a_arm = np.maximum(arm_weight(Wd, "L"), arm_weight(Wd, "R"))
    if gid == "jacket":
        # the jacket is one closed shell; the front in its open V is coloured (region waistcoat since crowd
        # r17, see below), there is no shirt or waistcoat mesh under a jacket
        reg = np.where(a_arm > 0.5, R["sleeve_upper"], R["torso_upper"])
        H, s = L["H"], L["s"]
        z, x, y = V[:, 2], V[:, 0], V[:, 1]
        zb = 0.715 * H
        vw = (0.004 + 0.046 * np.clip((z - zb) / (L["neck"][2] - zb), 0, 1.2)) * s
        vee = (z > zb) & (np.abs(x) < vw) & (y < L["yc"]) & (a_arm < 0.3)
        # crowd r17 (QA round 11, W03/W05/W08: "a pale four-pointed star or X at the chest of every jacket"): the
        # V was region apron (light, #bab4a6..). Region colours are per vertex and interpolate across triangles;
        # on the draped, decimated shell the V's border vertices are few and far apart, so the light V spread
        # along the long triangles into a jagged four-pointed star (one shape per body, so the same on every man).
        # Now region waistcoat: the dark waistcoat in the jacket's opening (worn under a jacket in the plates,
        # R001, R003; a shade darker than the jacket), whose border against the jacket has no contrast to draw
        # a star with. Estimate (colour choice).
        return np.where(vee, R["waistcoat"], reg)
    if gid in ("shirt_long", "shirt_rolled"):
        return np.where(a_arm > 0.5, R["sleeve_upper"], R["torso_upper"])
    if gid == "trousers":
        return np.full(len(V), R["trousers"])
    if gid == "overalls":
        return np.where(V[:, 2] > L["waist"] + 0.02 * L["s"], R["overall_bib"], R["trousers"])
    if gid == "waistcoat":
        return np.full(len(V), R["waistcoat"])
    return np.full(len(V), R["apron"])


def _key(sk, base, poses):
    h = hashlib.sha1()
    with open(os.path.abspath(__file__), "rb") as f:
        h.update(f.read())
    # the working poses come from the clips (pass 8: a clip change re-drapes; it did not before)
    with open(os.path.join(HERE, "char_clips.py"), "rb") as f:
        h.update(f.read())
    with open(os.path.join(HERE, "char_loose.py"), "rb") as f:
        h.update(f.read())
    # crowd r16: the working poses are solved by char_rig (a solver change re-solves them; the key did not see it)
    with open(os.path.join(HERE, "char_rig.py"), "rb") as f:
        h.update(f.read())
    h.update(np.ascontiguousarray(np.round(base["V"], 5)).tobytes())
    h.update(str(len(poses)).encode())
    if CUFF_FLARE:
        h.update(repr(CUFF_FLARE).encode())     # crowd r19: the env override must not share a cache entry
    return h.hexdigest()[:12]


def _save(path, out):
    flat = {}
    for gid, g in out.items():
        for k, v in g.items():
            if isinstance(v, np.ndarray):
                flat["%s|%s" % (gid, k)] = v
            elif k == "grid":
                flat["%s|grid" % gid] = np.array(v)
    np.savez_compressed(path, **flat)


def _load(path):
    d = np.load(path)
    out = {}
    for k in d.files:
        gid, a = k.split("|")
        out.setdefault(gid, {})[a] = d[k]
    for g in out.values():
        if "grid" in g:
            g["grid"] = tuple(int(x) for x in g["grid"])
    return out
