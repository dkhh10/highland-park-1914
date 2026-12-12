"""Mesh helpers of the CC0 garment pilot: polygon garments with per-corner UVs and dense bone
weights, face removal, boundary loops, ring bands, Blender subdivision, conversion to the worker
array format (char_garment_lod.merge keys + UV2)."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

import char_rig as cr

NB = len(cr.BONE_ORDER)


def G_new(P, F, FT=None, VT=None, Wd=None):
    F = [tuple(int(i) for i in f) for f in F]
    if FT is None:
        FT = [tuple(-1 for _ in f) for f in F]
    return dict(P=np.asarray(P, dtype=np.float64), F=F, FT=[tuple(int(i) for i in t) for t in FT],
                VT=np.zeros((0, 2)) if VT is None else np.asarray(VT, dtype=np.float64),
                Wd=np.zeros((len(P), NB)) if Wd is None else np.asarray(Wd, dtype=np.float64))


def tris_of(F):
    return np.array([(f[0], f[k], f[k + 1]) for f in F for k in range(1, len(f) - 1)], dtype=np.int64)


def vnormals(P, F):
    T = tris_of(F)
    return cr.vertex_normals(P, T)


def fcentres(G):
    return np.array([G["P"][list(f)].mean(axis=0) for f in G["F"]])


def fnormals(G):
    out = []
    P = G["P"]
    for f in G["F"]:
        n = np.zeros(3)
        for k in range(1, len(f) - 1):
            n += np.cross(P[f[k]] - P[f[0]], P[f[k + 1]] - P[f[0]])
        out.append(n / max(np.linalg.norm(n), 1e-12))
    return np.array(out)


def keep_faces(G, keep):
    F = [f for f, k in zip(G["F"], keep) if k]
    FT = [t for t, k in zip(G["FT"], keep) if k]
    used = sorted({i for f in F for i in f})
    remap = -np.ones(len(G["P"]), dtype=np.int64)
    remap[used] = np.arange(len(used))
    return dict(P=G["P"][used], F=[tuple(int(remap[i]) for i in f) for f in F], FT=FT, VT=G["VT"],
                Wd=G["Wd"][used], **{k: v[used] for k, v in G.items() if k in ("TAG",)})


def merge(Gs):
    P, F, FT, VT, Wd = [], [], [], [], []
    vo = to = 0
    for g in Gs:
        P.append(g["P"])
        Wd.append(g["Wd"])
        F += [tuple(i + vo for i in f) for f in g["F"]]
        FT += [tuple((i + to) if i >= 0 else -1 for i in t) for t in g["FT"]]
        VT.append(g["VT"])
        vo += len(g["P"])
        to += len(g["VT"])
    return dict(P=np.concatenate(P), F=F, FT=FT, VT=np.concatenate(VT) if VT else np.zeros((0, 2)),
                Wd=np.concatenate(Wd))


def edges_count(F):
    cnt = {}
    for f in F:
        for k in range(len(f)):
            a, b = f[k], f[(k + 1) % len(f)]
            key = (min(a, b), max(a, b))
            cnt[key] = cnt.get(key, 0) + 1
    return cnt


def boundary_loops(F):
    """Closed boundary loops, walked over undirected boundary edges (face winding may be mixed)."""
    cnt = edges_count(F)
    nb = {}
    for (a, b), n in cnt.items():
        if n == 1:
            nb.setdefault(a, []).append(b)
            nb.setdefault(b, []).append(a)
    loops, seen = [], set()
    for s in list(nb):
        if s in seen:
            continue
        loop, prev, v = [s], None, s
        seen.add(s)
        while True:
            nxt = [w for w in nb[v] if w != prev and w not in seen]
            if not nxt:
                break
            prev, v = v, nxt[0]
            seen.add(v)
            loop.append(v)
        if len(loop) > 2:
            loops.append(loop)
    return loops


def bvh_of(P, F):
    return BVHTree.FromPolygons([tuple(map(float, v)) for v in P], [tuple(int(i) for i in f) for f in F])


def kd_of(P):
    kd = KDTree(len(P))
    for i, p in enumerate(P):
        kd.insert(tuple(map(float, p)), i)
    kd.balance()
    return kd


def band(P, N, A, Wd, profile, closed=True, jitter=None):
    """Quad strips between rings P + A*d + N*r for (d, r) in profile (a loop of m points)."""
    m = len(P)
    rings = []
    for k, (d, r) in enumerate(profile):
        rr = r if jitter is None else r * (1.0 + jitter[k])
        rings.append(P + A * d + N * (rr[:, None] if np.ndim(rr) else rr))
    V = np.concatenate(rings)
    F = []
    for k in range(len(profile) - 1):
        for i in range(m if closed else m - 1):
            j = (i + 1) % m
            F.append((k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i))
    W = np.tile(Wd, (len(profile), 1))
    return G_new(V, F, Wd=W)


def orient_out(G, centre_fn):
    """Flip faces whose normal points towards the inside (centre_fn(points) -> reference points)."""
    C = fcentres(G)
    N = fnormals(G)
    ref = centre_fn(C)
    out_F, out_T = [], []
    for f, t, c, n, r in zip(G["F"], G["FT"], C, N, ref):
        if np.dot(n, c - r) < 0:
            out_F.append(tuple(reversed(f)))
            out_T.append(tuple(reversed(t)))
        else:
            out_F.append(f)
            out_T.append(t)
    G["F"], G["FT"] = out_F, out_T
    return G


# ------------------------------------------------------------------ Blender round trips

def to_object(G, name="tmp", groups=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(G["P"].tolist(), [], [list(f) for f in G["F"]])
    me.update()
    if len(G["VT"]):
        uv = me.uv_layers.new(name="UVMap")
        lt = []
        for t in G["FT"]:
            lt += [G["VT"][i] if i >= 0 else (0.0, 0.0) for i in t]
        uv.data.foreach_set("uv", np.asarray(lt, dtype=np.float32).ravel())
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if groups:
        for bi, bn in enumerate(cr.BONE_ORDER):
            idx = np.where(G["Wd"][:, bi] > 1e-4)[0]
            if len(idx) == 0:
                continue
            g = ob.vertex_groups.new(name=bn)
            for i in idx:
                g.add([int(i)], float(G["Wd"][i, bi]), "REPLACE")
    return ob


def from_evaluated(ob, groups=True):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    P = np.array([v.co[:] for v in me.vertices])
    F = [tuple(p.vertices) for p in me.polygons]
    VT, FT = np.zeros((0, 2)), [tuple(-1 for _ in f) for f in F]
    if me.uv_layers:
        uv = np.zeros(len(me.loops) * 2, dtype=np.float32)
        me.uv_layers[0].data.foreach_get("uv", uv)
        VT = uv.reshape(-1, 2).astype(np.float64)
        FT = [tuple(range(p.loop_start, p.loop_start + p.loop_total)) for p in me.polygons]
    Wd = np.zeros((len(P), NB))
    if groups:
        names = {g.index: g.name for g in ob.vertex_groups}
        for v in me.vertices:
            for g in v.groups:
                Wd[v.index, cr.BONE_ORDER.index(names[g.group])] = g.weight
        s = Wd.sum(axis=1, keepdims=True)
        Wd = np.where(s > 1e-9, Wd / np.maximum(s, 1e-12), Wd)
    ev.to_mesh_clear()
    return G_new(P, F, FT, VT, Wd)


def remove_object(ob):
    me = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    if me is not None and isinstance(me, bpy.types.Mesh):
        bpy.data.meshes.remove(me)


def subdivide(G, levels=1, name="subd"):
    ob = to_object(G, name)
    m = ob.modifiers.new("sub", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    m.uv_smooth = "PRESERVE_CORNERS"
    m.boundary_smooth = "PRESERVE_CORNERS"
    out = from_evaluated(ob)
    remove_object(ob)
    for k in ("TAG",):
        if k in G:
            pass
    return out


def decimate_G(G, ratio, name="dec"):
    ob = to_object(G, name)
    m = ob.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = ratio
    m.use_collapse_triangulate = True
    out = from_evaluated(ob)
    remove_object(ob)
    return out


# ------------------------------------------------------------------ worker arrays

def to_arrays(G, reg, piece, layer=1):
    """Triangulated worker arrays; vertices split where a vertex carries more than one UV."""
    keymap, V, UV, src = {}, [], [], []
    T = []
    hasuv = len(G["VT"]) > 0
    for f, t in zip(G["F"], G["FT"]):
        idx = []
        for vi, ti in zip(f, t):
            uvk = tuple(np.round(G["VT"][ti], 6)) if (hasuv and ti >= 0) else (0.0, 0.0)
            key = (vi, uvk)
            if key not in keymap:
                keymap[key] = len(V)
                V.append(G["P"][vi])
                UV.append(uvk)
                src.append(vi)
            idx.append(keymap[key])
        for k in range(1, len(idx) - 1):
            T.append((idx[0], idx[k], idx[k + 1]))
    V = np.array(V)
    T = np.array(T, dtype=np.int64)
    src = np.array(src)
    Wd = G["Wd"][src]
    J = np.argsort(-Wd, axis=1)[:, :4]
    W = np.take_along_axis(Wd, J, axis=1)
    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-12)
    # normals over the welded mesh (seams split for UVs must not show)
    Nw = vnormals(G["P"], G["F"]) if len(G["F"]) else np.zeros((0, 3))
    n = len(V)
    reg_a = np.full(n, reg, dtype=np.int64) if np.isscalar(reg) else np.asarray(reg)[src]
    return dict(V=V, F=T, N=Nw[src], J=J.astype(np.int64), W=W, REG=reg_a,
                PIECE=np.full(n, piece, dtype=np.int64), LAYER=np.full(n, layer, dtype=np.int64),
                UV2=np.array(UV, dtype=np.float64), SRC=src)


def merge_arrays(parts):
    keys = ("V", "F", "N", "J", "W", "REG", "PIECE", "LAYER", "UV2")
    out = {k: [] for k in keys}
    off = 0
    for p in parts:
        for k in keys:
            if k == "UV2" and k not in p:
                out[k].append(np.zeros((len(p["V"]), 2)))
                continue
            out[k].append(p[k] + off if k == "F" else p[k])
        off += len(p["V"])
    return {k: np.concatenate(v) for k, v in out.items()}
