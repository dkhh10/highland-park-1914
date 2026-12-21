"""Per-LOD garment meshes from the dense drape (char_garments.py): decimation, then thickness at
every opening built from the decimated boundary loops, apron thickness, braces and apron straps,
and the bare skin that stays visible (head and neck above the collar, forearms below a rolled
sleeve, hands, boots).

Openings (estimates by eye from R001, R003, R108; reference only):
- hem: a lip turned in by the cloth thickness and a facing 1.5-2 cm inside, so an opening seen
  from below shows cloth, not a one-sided edge and the void behind it;
- rolled cuff: a band about 4.5 cm wide and 1 cm proud, rolled to just below the elbow;
- buttoned cuff: a 5 cm band 3 mm proud at the wrist;
- band collar (collarless shirt): a 2 cm stand;
- soft collar (long-sleeved shirt) and jacket collar: a stand with a turned-down fall, deeper at
  the front points;
- trouser waistband: a 3.5 cm band over the shirt, held up by braces.
"""

import math
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import char_garments as cg
import char_rig as cr

R = cr.R
B = cr.BONE_ORDER.index

FABRIC_T = {"shirt_long": 0.0025, "shirt_rolled": 0.0025, "trousers": 0.004, "overalls": 0.0045,
            "waistcoat": 0.004, "jacket": 0.0045, "apron_long": 0.003, "apron_half": 0.003}


# ------------------------------------------------------------------ decimation

def decimate(V, F, Wd, freg, target, keep_border=False, free_w=None, free_factor=8.0):
    """Blender collapse decimation keeping per-face labels and dense bone weights.
    keep_border: the open edges (hems, cuffs, collar openings) are not collapsed (crowd pass 9:
    collapsing them left a zigzag edge, 'jagged shirt hems and nape collar edges'; the interior
    takes the whole reduction). Through the modifier's vertex group: a vertex outside the group
    weighs 0 and its edges cost 2 x length x factor more to collapse."""
    me = bpy.data.meshes.new("gdec")
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F])
    me.update()
    at = me.attributes.new("reg", "INT", "FACE")
    at.data.foreach_set("value", np.asarray(freg, dtype=np.int32))
    ob = bpy.data.objects.new("gdec", me)
    bpy.context.scene.collection.objects.link(ob)
    for bi, bn in enumerate(cr.BONE_ORDER):
        idx = np.where(Wd[:, bi] > 1e-4)[0]
        if len(idx) == 0:
            continue
        g = ob.vertex_groups.new(name=bn)
        for i in idx:
            g.add([int(i)], float(Wd[i, bi]), "REPLACE")
    if target < len(F):
        m = ob.modifiers.new("dec", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = max(0.01, target / len(F))
        m.use_collapse_triangulate = True
        if keep_border:
            bnd = set(int(i) for e in cg.boundary_edges(np.asarray(F)) for i in e)
            free = ob.vertex_groups.new(name="dec_free")
            free.add([i for i in range(len(V)) if i not in bnd], 1.0, "REPLACE")
            m.vertex_group = "dec_free"
            m.vertex_group_factor = 1000.0
        elif free_w is not None:
            # crowd r15: graded protection (1 = free to collapse, 0 = kept longest), e.g. the face features
            g = ob.vertex_groups.new(name="dec_free")
            for i, w in enumerate(np.asarray(free_w, dtype=np.float64)):
                g.add([i], float(np.clip(w, 0.0, 1.0)), "REPLACE")
            m.vertex_group = "dec_free"
            m.vertex_group_factor = float(free_factor)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    em = ev.to_mesh()
    em.calc_loop_triangles()
    nv = len(em.vertices)
    Vo = np.zeros(nv * 3)
    em.vertices.foreach_get("co", Vo)
    Vo = Vo.reshape(-1, 3)
    tris = np.zeros(len(em.loop_triangles) * 3, dtype=np.int64)
    em.loop_triangles.foreach_get("vertices", tris)
    tris = tris.reshape(-1, 3)
    tpoly = np.zeros(len(em.loop_triangles), dtype=np.int64)
    em.loop_triangles.foreach_get("polygon_index", tpoly)
    preg = np.zeros(len(em.polygons), dtype=np.int32)
    em.attributes["reg"].data.foreach_get("value", preg)
    gname = {g.index: g.name for g in ob.vertex_groups}
    Wf = np.zeros((nv, len(cr.BONE_ORDER)))
    for v in em.vertices:
        for g in v.groups:
            n = gname.get(g.group)
            if n in cr.BONE_ORDER:
                Wf[v.index, B(n)] = g.weight
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(me)
    s = Wf.sum(axis=1, keepdims=True)
    Wf = np.where(s > 1e-8, Wf / np.maximum(s, 1e-8), 0.0)
    Wf[s[:, 0] <= 1e-8, B("hips")] = 1.0
    return Vo, tris, preg[tpoly].astype(np.int64), Wf


def split_labels(V, tris, tlab, Wf):
    """Duplicate vertices along label borders (hard colour edges); returns per-vertex labels."""
    key = {}
    src, nL, F = [], [], []
    for t, r in zip(tris, tlab):
        row = []
        for v in t:
            k = (int(v), int(r))
            if k not in key:
                key[k] = len(src)
                src.append(int(v))
                nL.append(r)
            row.append(key[k])
        F.append(row)
    src = np.array(src, dtype=np.int64)
    split_labels.src = src
    return V[src], np.array(F, dtype=np.int64), Wf[src], np.array(nL, dtype=np.int64)


def face_label(F, vlab):
    out = np.zeros(len(F), dtype=np.int64)
    for k, f in enumerate(F):
        vals, cnt = np.unique(vlab[f], return_counts=True)
        out[k] = vals[cnt.argmax()]
    return out


# ------------------------------------------------------------------ parts

def part(V, F, Wd, reg, piece, layer, N=None):
    V = np.asarray(V, dtype=np.float64)
    F = np.asarray(F, dtype=np.int64).reshape(-1, 3)
    reg = np.broadcast_to(np.asarray(reg, dtype=np.int64), (len(V),)).copy()
    J4, W4 = cg.top4(np.asarray(Wd))
    return dict(V=V, F=F, N=cr.vertex_normals(V, F) if N is None else N, J=J4, W=W4, REG=reg,
                PIECE=np.full(len(V), cr.PC[piece], dtype=np.int64), LAYER=np.full(len(V), layer, dtype=np.int64))


def merge(parts):
    out = {k: [] for k in ("V", "F", "N", "J", "W", "REG", "PIECE", "LAYER")}
    off = 0
    for p in parts:
        for k in out:
            out[k].append(p[k] + off if k == "F" else p[k])
        off += len(p["V"])
    return {k: np.concatenate(v) for k, v in out.items()}


def _orient(Vr, F, want):
    """Flip triangles whose normal points against the wanted direction (per-vertex vectors)."""
    out = []
    for f in F:
        a, b, c = Vr[f[0]], Vr[f[1]], Vr[f[2]]
        n = np.cross(b - a, c - a)
        w = want[f[0]] + want[f[1]] + want[f[2]]
        out.append((f[0], f[2], f[1]) if np.dot(n, w) < 0 else tuple(f))
    return out


def rings(P, Nn, A, Wl, spec, closed=True, stand=None):
    """Strips between rings P + A*d + N*r; spec: list of (d, r) and per strip a facing
    ('out' +N, 'in' -N, 'up' -A, 'down' +A). Returns V, F, W.
    stand=(U, Nb): a collar's stand. Rings with d < 0 rise up the neck along U (the neck surface,
    upward) with r along the neck's normal Nb, instead of continuing the garment surface past the
    opening along -A (crowd pass 9: at the neck base -A runs into the neck, so the stand and the
    top of the fold sat 8-18 mm inside the neck in the rest pose, b3 soft collar rings 1-2)."""
    pts, specs, faces = [], spec["rings"], []
    n = len(P)
    frames = []
    for d, r in specs:
        dd = np.broadcast_to(d, (n,))
        rr = np.broadcast_to(r, (n,))
        if stand is not None and float(np.mean(dd)) < 0:
            U, Nb = stand
            pts.append(P - U * dd[:, None] + Nb * rr[:, None])
            frames.append((Nb, U))
        else:
            pts.append(P + A * dd[:, None] + Nn * rr[:, None])
            frames.append((Nn, -A))
    V = np.concatenate(pts)
    W = np.concatenate([Wl] * len(specs))
    want = np.zeros_like(V)
    F = []
    m = n if closed else n - 1
    for k, face in enumerate(spec["faces"]):
        if face is None:
            continue
        strip = []
        for i in range(m):
            j = (i + 1) % n
            a, b, c, e = k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i
            strip += [(a, b, c), (a, c, e)]
            for q in (a, b, c, e):
                No, Up = frames[q // n]
                want[q] = {"out": No, "in": -No, "up": Up, "down": -Up}[face][q % n]
        F += _orient(V, strip, want)
    return V, np.array(F, dtype=np.int64), W


def neck_frames(P, L):
    """Per collar point: U, the neck surface's upward tangent, and Nb, the neck's outward normal
    (nearest point of the whole bare body, L['body_bvh']); None without the body."""
    b = L.get("body_bvh")
    if b is None:
        return None
    U = np.zeros_like(P)
    Nb = np.zeros_like(P)
    for i, p in enumerate(P):
        q, nrm, _, _ = b.find_nearest(Vector(p))
        nb = np.array(nrm) if q is not None else np.array([p[0] - L["neck"][0], p[1] - L["neck"][1], 0.0])
        nb /= max(np.linalg.norm(nb), 1e-9)
        u = np.array([0.0, 0.0, 1.0]) - nb * nb[2]
        U[i] = u / max(np.linalg.norm(u), 1e-9)
        Nb[i] = nb
    # smooth along the loop like loop_frames (a decimated body zigzags)
    for _ in range(3):
        U = 0.5 * U + 0.25 * (np.roll(U, 1, axis=0) + np.roll(U, -1, axis=0))
        Nb = 0.5 * Nb + 0.25 * (np.roll(Nb, 1, axis=0) + np.roll(Nb, -1, axis=0))
    Nb /= np.maximum(np.linalg.norm(Nb, axis=1, keepdims=True), 1e-9)
    U -= Nb * np.sum(U * Nb, axis=1, keepdims=True)
    U /= np.maximum(np.linalg.norm(U, axis=1, keepdims=True), 1e-9)
    return U, Nb


def loop_frames(V, F, N, loop):
    """For a boundary loop: points, outward normals and the direction into the garment."""
    nb = cg.adjacency(len(V), F)
    bset = set(loop)
    P = V[loop]
    Nn = N[loop].copy()
    A = np.zeros_like(P)
    for k, i in enumerate(loop):
        inner = [j for j in nb[i] if j not in bset]
        if not inner:
            inner = list(nb[i])
        d = (V[inner] - V[i]).mean(axis=0)
        d -= Nn[k] * d.dot(Nn[k])
        A[k] = d / max(np.linalg.norm(d), 1e-9)
    # smooth the frames along the loop (decimated loops zigzag)
    for _ in range(3):
        A = 0.5 * A + 0.25 * (np.roll(A, 1, axis=0) + np.roll(A, -1, axis=0))
        Nn = 0.5 * Nn + 0.25 * (np.roll(Nn, 1, axis=0) + np.roll(Nn, -1, axis=0))
    A /= np.maximum(np.linalg.norm(A, axis=1, keepdims=True), 1e-9)
    Nn -= A * np.sum(Nn * A, axis=1, keepdims=True)
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    return P, Nn, A


SLEEVE_FACING = (0.050, 0.040)     # m at H 1.7, lod0 and lod1 (crowd r18)
# crowd r39 (D235 ruling 5): garments whose lod0 openings keep every border vertex in their lip and facing
# (HP_CHAR_FACING_R39=0: the r38 resampled loops). The jacket's loops have the same pattern; not ruled, not changed.
FACING_MATCH = ("waistcoat",) if os.environ.get("HP_CHAR_FACING_R39") != "0" else ()


def opening_spec(kind, t, s, lod):
    """Ring profiles (d along into the garment, r along the outward normal), metres."""
    if kind == "hem":
        if lod == 0:
            return dict(rings=[(0.0, 0.0), (0.0, -t), (0.018 * s, -t)], faces=["up", "in"])
        return dict(rings=[(0.0, 0.0), (0.0, -t), (0.012 * s, -t)], faces=["up", "in"])
    if kind == "sleeve_hem":
        # crowd r18 (jagged cuffs): the jacket sleeve's turned-in facing runs SLEEVE_FACING into the sleeve (was the
        # hem's 1.8 cm), so a look up a loose cuff meets its lining, not the floor through an open tube (back faces are
        # culled). Same rings, same triangles. Estimate (a sleeve facing is commonly 4-6 cm).
        return dict(rings=[(0.0, 0.0), (0.0, -t), (SLEEVE_FACING[0 if lod == 0 else 1] * s, -t)], faces=["up", "in"])
    if kind == "rolled_cuff":
        if lod == 0:
            pr = [(0.012 * s, -t), (0.0, -t), (-0.004 * s, 0.003 * s), (0.008 * s, 0.009 * s),
                  (0.024 * s, 0.0105 * s), (0.040 * s, 0.008 * s), (0.048 * s, 0.0015 * s)]
            return dict(rings=pr, faces=["in", "up", "out", "out", "out", "out"])
        pr = [(0.0, -t), (-0.004 * s, 0.003 * s), (0.022 * s, 0.010 * s), (0.046 * s, 0.002 * s)]
        return dict(rings=pr, faces=["up", "out", "out"])
    if kind == "cuff":
        if lod == 0:
            pr = [(0.015 * s, -t), (0.0, -t), (0.0, 0.003 * s), (0.050 * s, 0.003 * s), (0.054 * s, 0.0)]
            return dict(rings=pr, faces=["in", "up", "out", "out"])
        return dict(rings=[(0.0, 0.0), (0.0, -t), (0.010 * s, -t)], faces=["up", "in"])
    if kind == "waistband":
        if lod == 0:
            pr = [(0.020 * s, -t), (0.0, -t), (0.0, 0.003 * s), (0.034 * s, 0.003 * s), (0.037 * s, 0.0)]
            return dict(rings=pr, faces=["in", "up", "out", "out"])
        return dict(rings=[(0.012 * s, -t), (0.0, -t), (0.0, 0.003 * s), (0.034 * s, 0.0)],
                    faces=["in", "up", "out"])
    if kind == "band_collar":
        pr = [(0.0, 0.0015 * s), (-0.021 * s, -0.001 * s), (-0.021 * s, -0.001 * s - t), (0.0, -t)]
        return dict(rings=pr, faces=["out", "up", "in"])
    if kind in ("soft_collar", "jacket_collar"):
        k = 1.0 if kind == "soft_collar" else 1.35
        if lod == 0:
            pr = [(0.0, -t), (-0.016 * s * k, -t), (-0.020 * s * k, 0.006 * s), (-0.006 * s * k, 0.014 * s * k),
                  (0.014 * s * k, 0.019 * s * k), (0.013 * s * k, 0.015 * s * k)]
            return dict(rings=pr, faces=["in", "up", "out", "out", "down"])
        pr = [(0.0, -t), (-0.018 * s * k, 0.004 * s), (0.012 * s * k, 0.018 * s * k)]
        return dict(rings=pr, faces=["in", "out"])
    raise KeyError(kind)


def classify(gid, P, L):
    """Which opening a boundary loop is, from its centroid."""
    c = P.mean(axis=0)
    s, H = L["s"], L["H"]
    if gid in ("trousers", "overalls"):
        return "top" if c[2] > 0.45 * H else "leg"
    if abs(c[0]) > 0.17 * s:
        return "sleeve"
    if c[2] > L["neck"][2] - 0.16 * s and abs(c[0]) < 0.08 * s:
        return "neck"
    if gid == "waistcoat" and abs(c[0]) > 0.08 * s:
        return "armhole"
    return "hem"


KIND = {
    ("shirt_rolled", "sleeve"): "rolled_cuff", ("shirt_long", "sleeve"): "cuff",
    ("shirt_rolled", "neck"): "band_collar", ("shirt_long", "neck"): "soft_collar",
    ("shirt_rolled", "hem"): None, ("shirt_long", "hem"): None,
    ("jacket", "neck"): "jacket_collar", ("jacket", "sleeve"): ("hem" if os.environ.get("HP_CHAR_CUFF_R17") == "1" else "sleeve_hem"), ("jacket", "hem"): "hem",
    ("trousers", "top"): "waistband", ("trousers", "leg"): "hem",
    ("overalls", "top"): "hem", ("overalls", "leg"): "hem",
    ("waistcoat", "neck"): "hem", ("waistcoat", "armhole"): "hem", ("waistcoat", "hem"): "hem",
    ("waistcoat", "sleeve"): "hem",
}

LAYER = {"shirt_long": 1, "shirt_rolled": 1, "trousers": 1, "overalls": 2, "waistcoat": 2, "jacket": 2,
         "apron_long": 3, "apron_half": 3, "braces": 3}


def front_points(P, L, s):
    """Extra fall at the collar's front points (the collar opens at the throat)."""
    d = P[:, :2] - L["neck"][:2]
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    front = np.clip(-d[:, 1], 0.0, 1.0) ** 4
    return front * 0.016 * s


# lod0 floor for the canvas aprons (crowd pass 8): at the char_garments budget of 220 triangles
# the long apron's decimation left a 0.307 m sliver on b1 (workerMesh.test holds lod0 to 0.30 m)
LOD0_MIN = {"apron_long": 320, "apron_half": 180}


def split_long(V, tris, treg, Wf, lmax):
    """Split every edge longer than lmax at its midpoint, longest first, until none is left."""
    V, Wf = [np.asarray(V, dtype=np.float64)], [np.asarray(Wf, dtype=np.float64)]
    V, Wf = V[0].copy(), Wf[0].copy()
    tris, treg = [tuple(int(i) for i in t) for t in tris], list(treg)
    n = 0
    while n < 400:
        best, be = lmax, None
        for t in tris:
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]
                d = np.linalg.norm(V[a] - V[b])
                if d > best:
                    best, be = d, (a, b)
        if be is None:
            break
        a, b = be
        m = len(V)
        V = np.vstack([V, 0.5 * (V[a] + V[b])])
        Wf = np.vstack([Wf, 0.5 * (Wf[a] + Wf[b])])
        out, oreg = [], []
        for t, r in zip(tris, treg):
            hit = False
            for k in range(3):
                u, v, w = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
                if {u, v} == {a, b}:
                    out += [(u, m, w), (m, v, w)]
                    oreg += [r, r]
                    hit = True
                    break
            if not hit:
                out.append(t)
                oreg.append(r)
        tris, treg = out, oreg
        n += 1
    return V, np.array(tris, dtype=np.int64), np.array(treg), Wf, n


# m at H 1.7: longest garment edge per LOD after decimation (char_meshcheck EDGE_MAX 0.30 / 0.50 / 0.70;
# the margin covers the stretch of the later clearance push: b2 jacket 0.278 -> 0.315 m)
# crowd r19: the jacket's push may now go to 0.040 m (char_resolve APRON_MAX_PUSH): with 0.24 the b2 jacket reached
# 0.313 m at lod0 after the push, so lod0 splits from 0.22 m
EDGE_GUARD = {0: 0.22, 1: 0.44, 2: 0.62}


def garment_lod(gid, g, lod, L, target):
    s = L["s"]
    if lod == 0:
        target = max(target, LOD0_MIN.get(gid, 0))
    t = FABRIC_T[gid] * s
    freg = face_label(g["F"], g["REG"])
    # borders kept at lod0 only: at the lod1/lod2 budgets the interior then took 0.52 m and 0.86 m
    # edges (mesh check limits 0.50 / 0.70; b1 apron_long, overalls, trousers), and at their
    # distances the zigzag does not show
    V, tris, treg, Wf = decimate(g["V"], g["F"], g["W"], freg, target, keep_border=(lod == 0))
    # crowd r14: a loose trouser leg is a nearly straight tube, and the collapse decimation runs its
    # triangles the whole length of it (b2 lod0 trousers 0.317 m, overalls 0.311 m against the mesh
    # check's 0.30 m; raising the target by up to 77 % did not shorten them). Edges longer than
    # EDGE_GUARD are split at their midpoint (both faces), a few triangles per garment
    if lod in EDGE_GUARD:
        V, tris, treg, Wf, nsplit = split_long(V, tris, treg, Wf, EDGE_GUARD[lod] * s)
        if nsplit:
            print("garment %s lod%d: %d long edges split" % (gid, lod, nsplit), flush=True)
    V = cg.smooth_loops(V, tris, 3)
    surf_tris = len(tris)
    N = cr.vertex_normals(V, tris)
    parts = []
    Vs, Fs, Ws, Rs = split_labels(V, tris, treg, Wf)
    parts.append(part(Vs, Fs, Ws, Rs, gid, LAYER[gid], N=N[split_labels.src]))
    if gid.startswith("apron"):
        if lod < 2:
            parts += apron_thickness(gid, V, tris, N, Wf, t, lod)
    elif lod < 2:
        vreg = _vertex_region(tris, treg, len(V))
        facing_extra = 0
        for loop in cg.boundary_loops(tris):
            P, Nn, A = loop_frames(V, tris, N, loop)
            where = classify(gid, P, L)
            kind = KIND.get((gid, where), "hem")
            if kind is None:
                continue
            # a fixed number of points per opening (a decimated loop zigzags and costs more)
            nwant = {"sleeve": 14, "neck": 18, "leg": 14, "armhole": 14}.get(where, 22)
            if lod == 1:
                nwant = max(8, nwant // 2)
            n_r38 = min(len(loop), nwant)
            if lod == 0 and gid in FACING_MATCH:
                # crowd r39 (D235 ruling 5): the lip and facing take every border vertex of the surface (kept at
                # lod0, decimate keep_border), so their first ring lies on the surface's own edge. Resampled to
                # 14-22 points, the lip's polygon cut across the 41-101-vertex edge and the shirt showed between
                # them in teeth ("jagged vest armhole and chest bands"; world/tools/cloth_edges_report.ts)
                nwant = len(loop)
            P, Nn, A, Wl = resample_loop(P, Nn, A, Wf[loop], nwant)
            spec = opening_spec(kind, t, s, lod)
            # crowd r39: the triangles the matched facing adds over the r38 resampled loop (2 per point per strip),
            # reported so the skin's decimation target does not pay for them (char_mh_build.body_arrays; D226 ruling 2)
            facing_extra += 2 * sum(1 for f_ in spec["faces"] if f_ is not None) * max(0, len(P) - n_r38)
            if kind in ("soft_collar", "jacket_collar"):
                fp = front_points(P, L, s)
                last = spec["rings"][-2:]
                spec = dict(spec, rings=spec["rings"][:-2] + [(d + fp, r) for d, r in last])
            collar = kind in ("band_collar", "soft_collar", "jacket_collar")
            Vr, Fr, Wr = rings(P, Nn, A, Wl, spec, stand=neck_frames(P, L) if collar else None)
            if collar:
                Vr = jaw_clear(Vr, L)
                if kind != "band_collar":
                    # crowd pass 10 (coordinator, build-7 R003: "a pale ring with beads at the neck"
                    # of the light-blue-shirt man from behind; elimination render: it goes with piece
                    # shirt_long): with back faces culled only the fold at the top of the soft collar
                    # showed, a thin ring off the neck with skin under it, at rest and posed
                    # (diag_neckview, b2); without culling the collar is whole. The turned-down collar
                    # is two-sided: a second copy of its strips, reversed, on its own vertices (shared
                    # vertices would cancel the normals, the 2026-12-10 black line under the cap)
                    Fr = np.concatenate([Fr, Fr[:, ::-1] + len(Vr)])
                    Vr = np.concatenate([Vr, Vr])
                    Wr = np.concatenate([Wr, Wr])
            # an opening takes the region of the faces at its edge (sleeve, torso, bib, ...)
            reg = int(np.bincount(vreg[loop]).argmax())
            parts.append(part(Vr, Fr, Wr, reg, gid, LAYER[gid]))
    if gid in ("shirt_long", "shirt_rolled") and lod < 2:
        parts += placket(V, tris, Wf, L, lod, gid)
    out = merge(parts)
    out["surface_tris"] = surf_tris
    out["facing_extra"] = locals().get("facing_extra", 0)
    return out


JAW_CLEAR = 0.012     # m at H 1.7: collar points keep this far from the face and jaw skin (estimate)
JAW_HOLD = 0.004      # m at H 1.7: a moved collar point keeps this far out of the body (char_resolve.CLEAR_LAYER)


def jaw_clear(Vr, L):
    """Crowd pass 8 (pass-7 heads sheet: shirt and jacket collars rose over the jaw as grey shards):
    collar points nearer than JAW_CLEAR to the face/jaw surface are moved down (and out along the
    neck radius) until clear; the collar stays a collar, it no longer climbs the chin."""
    t = L.get("jaw_bvh")
    if t is None:
        return Vr
    clear = JAW_CLEAR * L["s"]
    Vr = Vr.copy()
    nk = L["neck"]
    b = L.get("body_bvh")
    hold = JAW_HOLD * L["s"]
    for i in range(len(Vr)):
        moved = False
        for _ in range(6):
            q, _, _, d = t.find_nearest(Vector(Vr[i]), clear)
            if q is None:
                break
            out = np.array([Vr[i][0] - nk[0], Vr[i][1] - nk[1], 0.0])
            out /= max(np.linalg.norm(out), 1e-9)
            Vr[i] = Vr[i] + (np.array([0.0, 0.0, -1.0]) * 0.8 + out * 0.2) * (clear - d + 0.001)
            moved = True
        # a point moved down off the jaw stays outside the neck base (crowd pass 8 check: moved
        # collar points sat 6-20 mm inside the visible neck skin), along the body normal
        if b is not None and moved:
            q, n, _, _ = b.find_nearest(Vector(Vr[i]))
            if q is not None:
                h = (Vector(Vr[i]) - q).dot(n)
                if h < hold:
                    Vr[i] = np.array(Vector(Vr[i]) + n * (hold - h))
    return Vr


def placket(V, tris, Wf, L, lod, gid):
    """Shirt front placket (a 2.8 cm band 1.5 mm proud from the collar to the waist) and, at
    lod0, four bone buttons (region eyes: the sclera's light grey-brown)."""
    s, waist = L["s"], L["waist"]
    bvh = BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [tuple(int(i) for i in f) for f in tris])
    from mathutils.kdtree import KDTree
    kd = KDTree(len(V))
    for i, v in enumerate(V):
        kd.insert(Vector(v), i)
    kd.balance()

    def wfn(P):
        return np.array([Wf[kd.find(Vector(p))[1]] for p in P])
    z0, z1 = L["neck"][2] - 0.030 * s, waist + 0.015 * s
    path = [_ray(bvh, (0.0, -1, z), (0, 1, 0)) for z in np.linspace(z0, z1, 5)]
    out = [strap(path, bvh, 0.028 * s, 0.0015 * s, 0.0, 8 if lod == 0 else 4, wfn, R["torso_upper"], gid,
                 LAYER[gid], lod)]
    if lod == 0:
        for z in np.linspace(z0 - 0.02 * s, z1 + 0.08 * s, 4):
            c = _ray(bvh, (0.0, -1, z), (0, 1, 0))
            bp = [c + np.array([0, 0, 0.0045 * s]), c - np.array([0, 0, 0.0045 * s])]
            out.append(strap(bp, bvh, 0.009 * s, 0.0035 * s, 0.0, 2, wfn, R["eyes"], gid, LAYER[gid], lod))
    return out


def resample_loop(P, Nn, A, W, n):
    """n points evenly along a closed loop; frames and weights interpolated."""
    if len(P) <= n:
        return P, Nn, A, W
    seg = np.linalg.norm(np.roll(P, -1, axis=0) - P, axis=1)
    Lc = np.concatenate([[0.0], np.cumsum(seg)])
    out = [[], [], [], []]
    for u in np.linspace(0, Lc[-1], n, endpoint=False):
        k = min(int(np.searchsorted(Lc, u, side="right") - 1), len(P) - 1)
        t = (u - Lc[k]) / max(seg[k], 1e-9)
        k2 = (k + 1) % len(P)
        for o, X in zip(out, (P, Nn, A, W)):
            o.append(X[k] + (X[k2] - X[k]) * t)
    P2, N2, A2, W2 = (np.array(o) for o in out)
    N2 /= np.maximum(np.linalg.norm(N2, axis=1, keepdims=True), 1e-9)
    A2 /= np.maximum(np.linalg.norm(A2, axis=1, keepdims=True), 1e-9)
    return P2, N2, A2, W2


def _vertex_region(tris, treg, nv):
    vr = np.zeros(nv, dtype=np.int64)
    for f, r in zip(tris, treg):
        vr[f] = r
    return vr


def apron_thickness(gid, V, tris, N, Wf, t, lod):
    """Canvas thickness: a back face 3 mm behind the front and a rim round the edge."""
    Vb = V - N * t
    Fb = tris[:, [0, 2, 1]]
    parts = [part(Vb, Fb, Wf, R["apron"], gid, LAYER[gid])]
    for loop in cg.boundary_loops(tris):
        P, Nn, A = loop_frames(V, tris, N, loop)
        Vr, Fr, Wr = rings(P, Nn, A, Wf[loop], dict(rings=[(0.0, 0.0), (0.0, -t)], faces=["up"]))
        parts.append(part(Vr, Fr, Wr, R["apron"], gid, LAYER[gid]))
    return parts


# ------------------------------------------------------------------ straps

def _catmull(P, n):
    P = np.asarray(P, dtype=np.float64)
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
    L = np.concatenate([[0.0], np.cumsum(seg)])
    out = []
    for u in np.linspace(0, L[-1], n):
        k = min(int(np.searchsorted(L, u, side="right") - 1), len(P) - 2)
        tt = (u - L[k]) / max(seg[k], 1e-9)
        p0, p1, p2, p3 = P[max(k - 1, 0)], P[k], P[k + 1], P[min(k + 2, len(P) - 1)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * tt + (2 * p0 - 5 * p1 + 4 * p2 - p3) * tt * tt
                          + (-p0 + 3 * p1 - 3 * p2 + p3) * tt ** 3))
    return np.array(out)


def strap(path, surf_bvh, width, off, thick, n, Wfn, region, piece, layer, lod):
    """A flat strap along a path, laid onto a surface (nearest point + normal offset)."""
    C = _catmull(path, n)
    Pn, Nn = [], []
    for p in C:
        q, nrm, _, _ = surf_bvh.find_nearest(Vector(p))
        if q is None:
            q, nrm = Vector(p), Vector((0, -1, 0))
        Pn.append(np.array(q + nrm * off))
        Nn.append(np.array(nrm))
    Pn, Nn = np.array(Pn), np.array(Nn)
    T = np.gradient(Pn, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    S = np.cross(T, Nn)
    S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
    h = 0.5 * width
    # one ribbon (the strap's edges are 2 mm: not worth their triangles at the crowd's distances)
    rr = [(-h, thick), (h, thick)]
    faces = [("top", 0)]
    V = np.concatenate([Pn + S * a + Nn * b for a, b in rr])
    m = len(Pn)
    F, want = [], np.zeros_like(V)
    for k, (kind, sg) in enumerate(faces):
        strip = []
        for i in range(m - 1):
            a, b, c, e = k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i
            strip += [(a, b, c), (a, c, e)]
            for q in (a, b, c, e):
                want[q] = Nn[q % m] if kind == "top" else S[q % m] * sg
        F += _orient(V, strip, want)
    W = Wfn(V)
    return part(V, F, W, region, piece, layer)


def _bvh_union(meshes):
    Vs, Fs, off = [], [], 0
    for V, F in meshes:
        Vs.append(V)
        Fs.append(np.asarray(F) + off)
        off += len(V)
    V, F = np.concatenate(Vs), np.concatenate(Fs)
    return BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [tuple(int(i) for i in f) for f in F])


def _ray(bvh, o, d):
    hit = bvh.ray_cast(Vector(o), Vector(d), 3.0)[0]
    return np.array(hit) if hit is not None else np.array(o)


def braces(G, base, L, lod):
    """Braces over the shirt (shirt_braces, and since crowd r13 every shirt-sleeved outfit without
    waistcoat, jacket or overalls): two straps from the front waistband over the shoulders, crossed
    on the back (X-back, estimate). Laid on both shirts (the rays meet the outer one first).
    Crowd r14 (D074 item 2, "angular, faceted ribbons at close range"): the strap was laid along the
    nearest shirt FACE's normal at 22 points, so it turned with every facet of the shirt beneath and
    kinked between the points. Now: a centre line of BRACE_N points, laid on the shirt along its
    interpolated (smooth) vertex normal, relaxed along itself and laid again, normals smoothed along
    the strap; even width BRACE_W; the X crosses high, between the shoulder blades, and the second
    strap passes over the first there (2.5 mm higher over 12 cm), so the two never share a surface."""
    s, H, waist = L["s"], L["H"], L["waist"]
    shirts = [(G[k]["V"], G[k]["F"]) for k in ("shirt_rolled", "shirt_long") if k in G]
    bvh = _bvh_union(shirts)
    UV = np.concatenate([v for v, _ in shirts])
    UF, off_ = [], 0
    for v, f in shirts:
        UF.append(np.asarray(f) + off_)
        off_ += len(v)
    UF = np.concatenate(UF)
    UN = cr.vertex_normals(UV, UF)
    parts = []
    n = BRACE_N[lod]
    bw = _weights_fn(base)
    tz = _trouser_top(G, s) if BRACE_TUCK_R39 else None
    for sg in (1.0, -1.0):
        x = 0.072 * s * sg
        # crowd r39 (S382; D235 ruling 5): the ends run BRACE_TUCK under the trousers' top edge, behind the waistband
        # (button-on braces fasten on buttons inside the band, so the tabs and buttons do not show; S382 p.336). r38:
        # the ends stopped on the shirt 2.5 cm over the waist line, at or above the band, and floated in bent poses (w2)
        z_front = tz(x, -1) - BRACE_TUCK * s if tz else waist + 0.025 * s
        z_back = tz(-x * 0.80, 1) - BRACE_TUCK * s if tz else waist + 0.025 * s
        path = [_ray(bvh, (x, -1, z_front), (0, 1, 0)),
                _ray(bvh, (x * 1.05, -1, 0.70 * H), (0, 1, 0)),
                _ray(bvh, (x * 1.15, -1, 0.77 * H), (0, 1, 0)),
                _ray(bvh, (sg * BRACE_SHOULDER_X * s, L["yc"] - 0.01, 2.5), (0, 0, -1)),
                _ray(bvh, (x * 1.00, 1, 0.77 * H), (0, -1, 0)),
                _ray(bvh, (x * 0.45, 1, 0.725 * H), (0, -1, 0)),
                _ray(bvh, (0.0, 1, 0.695 * H), (0, -1, 0)),
                _ray(bvh, (-x * 0.55, 1, 0.64 * H), (0, -1, 0)),
                _ray(bvh, (-x * 0.80, 1, z_back), (0, -1, 0))]
        C = _catmull(path, n)
        lift = np.zeros(n)
        if sg < 0:
            # over the other strap where they cross (back centre)
            lift = 0.0025 * s * np.exp(-((C[:, 0] / (0.06 * s)) ** 2)) * (C[:, 1] > L["yc"])
        # crowd r14 (apron_long/braces, 5,399 vertex-frames in r13): under the bib of the long apron
        # the front straps are pressed flat on the shirt (BRACE_OFF_BIB), so a bib lying on the shirt
        # is never more than the measure's 2 mm under a strap; full offset again above the bib top
        front = smoothstep_np(L["yc"] - 0.02, L["yc"] - 0.06, C[:, 1]) * smoothstep_np(0.80 * H, 0.76 * H, C[:, 2])
        off = (BRACE_OFF + (BRACE_OFF_BIB - BRACE_OFF) * front) * s + lift
        if tz:
            # crowd r39: the tucked end lies close on the shirt (BRACE_TUCK_OFF), inside the trousers' cloth
            zt = np.where(C[:, 1] < L["yc"], z_front + BRACE_TUCK * s, z_back + BRACE_TUCK * s)
            # r39b (D239 2d): the close offset is reached BRACE_TUCK_LEAD above the trousers' top, so the strap already
            # lies inside the waistband's rim where it meets it (r39 reached it only 5 mm above the top: the strap
            # crossed over the rim, 16-18 trousers vertices per body 2 mm or more under the braces at rest)
            tuck = smoothstep_np(zt + (BRACE_TUCK_LEAD + 0.010) * s, zt + BRACE_TUCK_LEAD * s, C[:, 2])
            off = off + (BRACE_TUCK_OFF * s - off) * tuck
        Pn, Nn = _lay(C, bvh, UV, UF, UN, off)
        for _ in range(3):
            Pn[1:-1] = 0.5 * Pn[1:-1] + 0.25 * (Pn[:-2] + Pn[2:])
            Pn, Nn = _lay(Pn, bvh, UV, UF, UN, off)
        for _ in range(4):
            Nn[1:-1] = 0.5 * Nn[1:-1] + 0.25 * (Nn[:-2] + Nn[2:])
            Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
        parts.append(ribbon(Pn, Nn, BRACE_W * s, bw, R["overall_bib"], "braces", LAYER["braces"]))
        if tz and "trousers" in G:
            _tuck_report(Pn, G["trousers"], s, sg, lod)
    return merge(parts)


def _trouser_top(G, s):
    """crowd r39: the trousers' top edge height (z, m) near a point (x, front -1 / back +1), from the draped trousers."""
    if "trousers" not in G:
        return None
    V = np.asarray(G["trousers"]["V"])
    yc = float(np.median(V[:, 1]))

    def fn(x, side):
        m = (np.abs(V[:, 0] - x) < 0.025 * s) & ((V[:, 1] - yc) * side > 0)
        return float(V[m, 2].max()) if m.any() else float(V[:, 2].max())
    return fn


def _tuck_report(Pn, trousers, s, sg, lod):
    """crowd r39: the brace's centre points under the trousers' top edge: how many lie outside the trousers' cloth
    (signed distance to the trousers surface along its normal > -fabric thickness). Logged for the build record."""
    tb = BVHTree.FromPolygons([tuple(map(float, v)) for v in trousers["V"]], [tuple(int(i) for i in f) for f in trousers["F"]])
    top = float(np.asarray(trousers["V"])[:, 2].max())
    out, n = 0, 0
    for p in Pn:
        q, nrm, _, _ = tb.find_nearest(Vector(p), 0.05)
        if q is None or p[2] > top:
            continue
        n += 1
        if (Vector(p) - q).dot(nrm) > -FABRIC_T["trousers"] * s:
            out += 1
    print("braces lod%d side %+d: %d of %d tucked centre points outside the trousers' cloth" % (lod, int(sg), out, n), flush=True)


BRACE_N = {0: 44, 1: 18, 2: 10}    # centre-line points per strap per LOD
# |x| where a strap crosses the top of the shoulder, m at H 1.7. Crowd r14: 1.20 x 0.072 = 0.0864, which ran under the
# soft collar's fall on b1, b3, b4, b5 (1-8 of 90 brace vertices at rest, 4-7 in the main clips posed; the R112 near
# man's notch beside the brace; diag_strap_collar.py). Crowd r37: 0.100, clear of the fall (estimate, as NECK_STRAP_X).
BRACE_SHOULDER_X = 0.100
BRACE_W = 0.034                     # m at H 1.7: strap width (3.4 cm; period braces 1 1/4 to 1 1/2 in, estimate)
BRACE_OFF = 0.003                   # m at H 1.7: centre line over the shirt
BRACE_OFF_BIB = 0.0012              # m at H 1.7: front straps under the long apron's bib
# crowd r39 (S382; D235 ruling 5): how far the brace ends run under the trousers' top edge, m at H 1.7 (estimate: a
# leather tab buttoned inside a 3.5 cm band reaches about half way down it). HP_CHAR_BRACE_TUCK_R39=0: the r38 ends.
BRACE_TUCK = 0.015
BRACE_TUCK_LEAD = 0.02              # m at H 1.7 (r39b): the strap is close on the shirt from this far above the trousers' top
BRACE_TUCK_OFF = 0.0015             # m at H 1.7: the tucked end over the shirt (char_resolve BRACE_TUCK_CLEAR)
BRACE_TUCK_R39 = os.environ.get("HP_CHAR_BRACE_TUCK_R39") != "0"


def smoothstep_np(e0, e1, x):
    t = np.clip((np.asarray(x) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _lay(C, bvh, UV, UF, UN, off):
    """Points onto the surface: nearest point plus the interpolated vertex normal times off."""
    off = np.broadcast_to(off, (len(C),))
    P, N = [], []
    for i, p in enumerate(C):
        q, fn, fi, _ = bvh.find_nearest(Vector(p))
        if q is None:
            P.append(np.array(p))
            N.append(np.array((0.0, -1.0, 0.0)))
            continue
        a, b, c = (UV[j] for j in UF[fi])
        w = cg._bary(q, Vector(a), Vector(b), Vector(c))
        nv = w[0] * UN[UF[fi][0]] + w[1] * UN[UF[fi][1]] + w[2] * UN[UF[fi][2]]
        if np.dot(nv, np.array(fn)) < 0:
            nv = -nv
        nv /= max(np.linalg.norm(nv), 1e-9)
        P.append(np.array(q) + nv * off[i])
        N.append(nv)
    return np.array(P), np.array(N)


def ribbon(Pn, Nn, width, Wfn, region, piece, layer):
    """A flat strap of even width along a centre line with its surface normals."""
    T = np.gradient(Pn, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    S = np.cross(T, Nn)
    S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
    for _ in range(3):
        S[1:-1] = 0.5 * S[1:-1] + 0.25 * (S[:-2] + S[2:])
        S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9)
    h = 0.5 * width
    m = len(Pn)
    V = np.concatenate([Pn - S * h, Pn + S * h])
    strip, want = [], np.zeros_like(V)
    for i in range(m - 1):
        a, b, c, e = i, i + 1, m + i + 1, m + i
        strip += [(a, b, c), (a, c, e)]
    want[:m] = Nn
    want[m:] = Nn
    F = _orient(V, strip, want)
    N = np.concatenate([Nn, Nn])
    return part(V, F, Wfn(V), region, piece, layer, N=N)


# the long apron's neck strap: where it crosses the shoulders (|x| at the neck joint's depth) and how far under the
# neck joint it runs at the back, m at H 1.7.
# Crowd r37 (D205, the R112 near man's "collar notch"): the strap is laid on the dense shirts, which have no collar (the
# soft collar's stand and fall are built later from the neck opening, garment_lod/rings). At |x| 0.075 its path crossed
# the fall's footprint on the shoulders: 4-6 of its 36 lod0 vertices lay under the shirt_long fall at rest on every
# body (strap to collar 5.3-7.4 mm), so from behind the fall bridged over the strap, a dark slot under the collar with
# the strap rising out of it (world/blender/diag_strap_collar.py). At 0.105 it crosses the shoulders outside the fall:
# 0 under at rest on every body, 15-19 mm to the soft collar, 23-29 mm to the band collar. Estimate (a bib apron's
# neck strap lies on the shoulders at the base of the neck; no source gives the distance); the back is unchanged.
NECK_STRAP_X = 0.105
NECK_STRAP_BACK = 0.035
# crowd r38 fix (D226 item 3): the U-shaped back of the neck strap (HP_CHAR_STRAP_V=1: the r37 V)
NECK_STRAP_U = __import__("os").environ.get("HP_CHAR_STRAP_V") != "1"
NECK_STRAP_U_X = 0.060     # m at H 1.7, the loop's sides at the back of the neck
NECK_STRAP_U_DROP = 0.022  # m under the neck joint there; the centre stays NECK_STRAP_BACK down (rounded, not pointed)
NECK_STRAP_W = 0.016       # m strap width (was 0.022): a tape, not a band


def apron_straps(gid, G, A, base, L, lod):
    """Neck strap (bib apron) and waist tie with a knot at the back."""
    s, H, waist = L["s"], L["H"], L["waist"]
    bw = _weights_fn(base)
    under = [k for k in (("shirt_long", "shirt_rolled", "trousers") if gid == "apron_long"
                         else ("waistcoat", "jacket", "trousers")) if k in G]
    bvh = _bvh_union([(G[k]["V"], G[k]["F"]) for k in under])
    parts = []
    n = 18 if lod == 0 else 10
    Vd = A["V"]
    nr, nc = A["grid"]
    grid = Vd.reshape(nr, nc, 3)
    if gid == "apron_long":
        # the neck strap from both top corners round the back of the neck
        l, r = grid[0, -1], grid[0, 0]
        if l[0] < r[0]:
            l, r = r, l
        nk = L["neck"]
        path = [l, _ray(bvh, (NECK_STRAP_X * s, nk[1], 2.5), (0, 0, -1))]
        if NECK_STRAP_U:
            # crowd r38 fix (D226 item 3, dev_crowd_r38.md: "a pointed V band like a hood" on near men from behind, seen
            # once the braces gave way to a belt): the back of the loop follows the collar's curve (two points at
            # NECK_STRAP_U_X, NECK_STRAP_U_DROP under the neck joint) round a centre NECK_STRAP_BACK down, a U at the
            # base of the neck instead of a V down the back; the strap is narrower (NECK_STRAP_W). Estimates.
            path += [_ray(bvh, (NECK_STRAP_U_X * s, 1, nk[2] - NECK_STRAP_U_DROP * s), (0, -1, 0)),
                     _ray(bvh, (0.0, 1, nk[2] - NECK_STRAP_BACK * s), (0, -1, 0)),
                     _ray(bvh, (-NECK_STRAP_U_X * s, 1, nk[2] - NECK_STRAP_U_DROP * s), (0, -1, 0))]
        else:
            path += [_ray(bvh, (0.0, 1, nk[2] - NECK_STRAP_BACK * s), (0, -1, 0))]
        path += [_ray(bvh, (-NECK_STRAP_X * s, nk[1], 2.5), (0, 0, -1)), r]
        # crowd r13: 6.5 mm off the shirt (was 3), over the braces now worn under the long apron (5 mm)
        parts.append(strap(path, bvh, (NECK_STRAP_W if NECK_STRAP_U else 0.022) * s, 0.0065 * s, 0.002 * s, n, bw,
                           R["apron"], gid, LAYER[gid], lod))
        iw = int(np.argmin(np.abs(grid[:, 0, 2] - (waist + 0.01 * s))))
    else:
        iw = 0
    zt = grid[iw, 0, 2]
    for side in (0, -1):
        p0 = grid[iw, side]
        sg = np.sign(p0[0])
        path = [p0, _ray(bvh, (sg * 1.0, 0.0, zt), (-sg, 0, 0)),
                _ray(bvh, (sg * 0.10 * s, 1, zt), (0, -1, 0)), _ray(bvh, (sg * 0.01 * s, 1, zt), (0, -1, 0))]
        parts.append(strap(path, bvh, 0.020 * s, 0.0065 * s, 0.002 * s, n // 2 + 2, bw, R["apron"], gid,
                           LAYER[gid], lod))
    if lod == 0:
        # the knot and two short hanging ends
        kc = _ray(bvh, (0.0, 1, zt), (0, -1, 0))
        for dx, ln in ((0.012, 0.11), (-0.010, 0.09)):
            path = [kc + np.array([dx * s, 0, 0]), kc + np.array([dx * 1.5 * s, 0.004, -ln * 0.5 * s]),
                    kc + np.array([dx * 1.8 * s, 0.006, -ln * s])]
            parts.append(strap(path, bvh, 0.018 * s, 0.006 * s, 0.002 * s, 6, bw, R["apron"], gid, LAYER[gid], lod))
    return merge(parts)


def _weights_fn(base):
    bvh = cg.bvh_of(base["V"], base["T"])

    def fn(P):
        W, _ = cg.bary_weights(P, base["V"], base["T"], base["W"], bvh)
        return W
    return fn


# ------------------------------------------------------------------ skin

def skin_field(V, W, L):
    """> 0 where the bare body stays: head and neck to 1.6 cm under the collar line, the forearm
    from a quarter of its length (under the rolled cuff) to the fingertips, the boots and the shin
    to 2 cm above the trouser hem."""
    s = L["s"]
    # the neck cylinder only bounds the collar region: the face lies outside it, in front
    head = np.maximum(0.016 * s - cg.neck_field(V, L), V[:, 2] - (L["neck"][2] + 0.040 * s))
    arm = np.full(len(V), -1.0)
    for sd, S in (("l", "L"), ("r", "R")):
        af = np.clip(cg.arm_weight(W, S, fore_only=True), 0.0, 1.0)
        u = cg.forearm_u(V, L, sd)
        arm = np.maximum(arm, -(1.0 - af) * 0.5 + af * (u - 0.25) * 0.25)
    feet = (L["hem"] + 0.020 * s) - V[:, 2]
    return np.maximum.reduce([head, arm, feet])


FOREARM_SPLIT = 0.90     # forearm skin below this (along elbow->wrist) belongs to shirt_rolled
# crowd r18 (D094 ruling 2, "jagged cuffs at the wrist"): the hand piece began at 0.90, the jacket sleeve ends at 0.90
# and the long shirt's at 0.91, so a man in a long sleeve had no skin inside his cuff: seen into the opening, the
# sleeve was an empty tube (the floor showed through it) and the hand ended in the decimated cut's spikes
# (renders/dev/crowd/r18, close view). The hand piece (drawn for every outfit) now begins at 0.80, about 2.5 cm of
# wrist inside the cuff, so the cut lies hidden in the sleeve. For rolled sleeves nothing changes (both pieces are
# drawn, same skin colour). Estimate. HP_CHAR_CUFF_R17=1 builds the r17 split.
if os.environ.get("HP_CHAR_CUFF_R17") != "1":
    FOREARM_SPLIT = 0.80
# crowd r19: 0.86 measured against 0.80 (place.small_part clips, 5 bodies): shirt_long 781 -> 772, jacket 660 -> 676
# vertex-frames, no change; the cloth in the skin lies past the cuff, not on the wrist inside it. 0.80 kept.
if os.environ.get("HP_CHAR_FOREARM_SPLIT"):   # diagnostic scans only
    FOREARM_SPLIT = float(os.environ["HP_CHAR_FOREARM_SPLIT"])
