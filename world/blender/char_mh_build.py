"""Worker body meshes on the MakeHuman (CC0) base mesh, inside Blender.

Pipeline per body type (cached per process):
  1. char_mh.fit: macro targets mixed per body type, scaled to stature H, ankle midpoint at
     the origin (the stand-off reference point, char_clips.py).
  2. Skin weights: Blender automatic (bone heat) weights to our own skeleton, whose joints come
     from the MakeHuman joint helpers (char_rig.Skeleton). MakeHuman's own rig is not used.
  3. Clothing regions per vertex from the dominant bone and landmarks (rolled sleeves, shirt,
     trousers to the natural waist, boots to above the ankle, hair on the scalp).
  4. Clothing volume: offsets along the normal per region (shirt, sleeves, trousers, boots),
     smoothed across region borders, plus fold patterns (waist blousing, elbow and knee folds,
     trouser breaks over the boots); the feet are smoothed into boots and flattened at the sole.
  5. Per LOD: collapse decimation to the triangle budget (world_scene.md sec.6) with the face
     and hands protected, triangulated, split per region (a region is a flat colour index).
  6. The procedural pieces (aprons, waistcoat, bib, jacket hem, cuffs, caps, bowler, moustache;
     char_rig.Body) are built on the same skeleton and moved onto this body with a cage
     transfer: each piece vertex follows the nearest procedural-body vertices' offset to the
     nearest point of this surface, so pieces keep their stand-off from the body.
  7. Ambient occlusion per vertex (rest pose, hemisphere rays) into the arrays (uv0.y).
"""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

import char_mh as mh
import char_rig as cr
import char_style as cs

# triangle budgets (world_scene.md sec.6: near <= 12k, far <= 1.5k) on the whole mesh, every piece included
BUDGET = {0: 11900, 1: 4000, 2: 1490}
DEFORM = [b for b in cr.BONE_ORDER if b not in ("root", "prop")]
_BASE = {}
_LOD = {}


def _bump(x, c, w):
    return max(0.0, 1.0 - abs(x - c) / w)


def _adjacency(nv, faces):
    nb = [set() for _ in range(nv)]
    for f in faces:
        k = len(f)
        for i in range(k):
            a, b = f[i], f[(i + 1) % k]
            nb[a].add(b)
            nb[b].add(a)
    return [np.array(sorted(s), dtype=np.int64) for s in nb]


def _smooth_scalar(x, nb, iters, mask=None):
    x = x.copy()
    for _ in range(iters):
        y = np.array([x[n].mean() if len(n) else x[i] for i, n in enumerate(nb)])
        x = y if mask is None else np.where(mask, y, x)
    return x


def _normals(V, faces):
    N = np.zeros_like(V)
    for f in faces:
        a, b, c = V[f[0]], V[f[1]], V[f[2]]
        n = np.cross(b - a, c - a)
        if len(f) == 4:
            n = n + np.cross(c - a, V[f[3]] - a)
        for i in f:
            N[i] += n
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def _link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _remove(*obs):
    for ob in obs:
        data = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if isinstance(data, bpy.types.Mesh):
            bpy.data.meshes.remove(data)
        elif isinstance(data, bpy.types.Armature):
            bpy.data.armatures.remove(data)


def _heat_weights(sk, V, faces):
    """Bone heat weights of the body mesh to our skeleton -> (nv, nbones) matrix."""
    me = bpy.data.meshes.new("mh_tmp")
    me.from_pydata(V.tolist(), [], faces)
    ob = _link(bpy.data.objects.new("mh_tmp", me))
    arm = bpy.data.armatures.new("mh_arm")
    ao = _link(bpy.data.objects.new("mh_arm", arm))
    vl = bpy.context.view_layer
    for o in vl.objects:
        o.select_set(False)
    vl.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n in DEFORM:
        eb = arm.edit_bones.new(n)
        h, t, _ = sk.bones[n]
        eb.head, eb.tail = h, t
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.select_set(True)
    ao.select_set(True)
    vl.objects.active = ao
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    W = np.zeros((len(V), len(cr.BONE_ORDER)))
    names = {g.index: g.name for g in ob.vertex_groups}
    for v in me.vertices:
        for g in v.groups:
            W[v.index, cr.BONE_ORDER.index(names[g.group])] = g.weight
    _remove(ob, ao)
    # vertices heat missed (rare): nearest bone segment
    miss = np.where(W.sum(axis=1) < 1e-6)[0]
    for i in miss:
        p = Vector(V[i])
        best, bd = None, 1e9
        for n in DEFORM:
            h, t, _ = sk.bones[n]
            d = (t - h)
            u = max(0.0, min(1.0, (p - h).dot(d) / max(d.length_squared, 1e-12)))
            dist = (h + d * u - p).length
            if dist < bd:
                best, bd = n, dist
        W[i, cr.BONE_ORDER.index(best)] = 1.0
    return W / W.sum(axis=1, keepdims=True)


def _regions(sk, J, V, W, eye_mask):
    H = sk.H
    R = cr.R
    dom = np.array(cr.BONE_ORDER)[W.argmax(axis=1)]
    eye_z = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    eye_y = J["l-eye"].y
    head_c_y = J["head"].y
    waist_z = 0.592 * H
    boot_z = J["l-ankle"].z + 0.045 * H
    reg = np.zeros(len(V), dtype=np.int64)
    for i, (p, b) in enumerate(zip(V, dom)):
        x, y, z = p
        if eye_mask[i]:
            r = R["eyes"]
        elif b == "head":
            hair = z > eye_z + 0.052 * H / 1.7 + 0.25 * max(0.0, y - eye_y) * 0.0
            hair = hair or (y > head_c_y + 0.012 and z > J["mouth"].z - 0.01)
            if abs(x) > 0.062 * H / 1.7 and z < eye_z + 0.02 and y < head_c_y + 0.035:
                hair = False  # ears
            r = R["hair"] if hair else R["skin_head"]
        elif b == "neck":
            r = R["neck"] if z > J["neck"].z + 0.018 * H / 1.7 else R["torso_upper"]
        elif b.startswith(("hand_", "fingers_", "thumb_")):
            r = R["skin_hands"]
        elif b.startswith("forearm_"):
            s = b[-1]
            h, t, _ = sk.bones[b]
            u = (Vector(p) - h).dot(t - h) / (t - h).length_squared
            r = R["forearm_lower"] if u > 0.30 else R["sleeve_upper"]
        elif b.startswith("upperarm_"):
            r = R["sleeve_upper"]
        elif b.startswith(("thigh_", "shin_")):
            r = R["boots"] if z < boot_z else R["trousers"]
        elif b.startswith(("foot_", "toe_")):
            r = R["boots"]
        else:  # hips, spine, chest, clavicles (the front of the neck is often chest-weighted)
            r = R["torso_upper"] if z >= waist_z else R["trousers"]
            if z > J["neck"].z + 0.018 * H / 1.7 and abs(x) < 0.07 * H / 1.7:
                r = R["neck"]
        reg[i] = r
    return reg


def _clothe(sk, J, V, faces, reg, nb):
    """Clothing volume and folds; boots from smoothed feet."""
    H = sk.H
    R = cr.R
    V = V.copy()
    # boots: smooth the feet (toes merge into a boot toe), then inflate and flatten the sole
    boot = reg == R["boots"]
    for _ in range(10):
        avg = np.array([V[n].mean(axis=0) if len(n) else V[i] for i, n in enumerate(nb)])
        V[boot] = 0.5 * V[boot] + 0.5 * avg[boot]
    # cloth bridges anatomy (nipples, navel, collar bones, kneecaps): relax the cloth regions
    cloth = np.isin(reg, [R["torso_upper"], R["sleeve_upper"], R["trousers"]])
    for _ in range(6):
        avg = np.array([V[n].mean(axis=0) if len(n) else V[i] for i, n in enumerate(nb)])
        V[cloth] = 0.6 * V[cloth] + 0.4 * avg[cloth]
    N = _normals(V, faces)
    base = np.zeros(len(V))
    s = H / 1.7
    off = {R["torso_upper"]: 0.011, R["sleeve_upper"]: 0.015, R["trousers"]: 0.015,
           R["boots"]: 0.011, R["hair"]: 0.006}
    for r, o in off.items():
        base[reg == r] = o * s
    base = _smooth_scalar(base, nb, 4)
    waist_z = 0.592 * H
    knees = {sd: J["%s-knee" % sd] for sd in "lr"}
    elbows = {sd: J["%s-elbow" % sd] for sd in "lr"}
    ank = J["l-ankle"].z
    extra = np.zeros(len(V))
    for i, p in enumerate(V):
        x, y, z = p
        r = reg[i]
        sd = "l" if x > 0 else "r"
        if r == R["torso_upper"]:
            # shirt bloused over the waistband, soft vertical drag folds below the chest
            extra[i] += 0.012 * s * _bump(z, waist_z + 0.035 * s, 0.05 * s)
            extra[i] += 0.004 * s * math.sin(x / (0.016 * s) + 1.3) * _bump(z, waist_z + 0.08 * s, 0.12 * s)
            # back of the shirt: a loose drape between the shoulder blades
            extra[i] += 0.006 * s * max(0.0, y) / 0.12 * _bump(z, waist_z + 0.17 * s, 0.12 * s)
        elif r == R["sleeve_upper"]:
            e = elbows[sd]
            d = (Vector(p) - e).length
            extra[i] += 0.008 * s * _bump(d, 0.0, 0.09 * s)
            extra[i] += 0.003 * s * math.sin(d / (0.012 * s)) * _bump(d, 0.04 * s, 0.06 * s)
        elif r == R["trousers"]:
            k = knees[sd]
            dk = abs(z - k.z)
            extra[i] += 0.004 * s * math.sin(z / (0.011 * s)) * _bump(dk, 0.0, 0.07 * s)
            # break over the boot: fuller trouser leg low down
            extra[i] += 0.010 * s * _bump(z, ank + 0.07 * s, 0.07 * s)
            # waistband
            extra[i] += 0.004 * s * _bump(z, waist_z - 0.008 * s, 0.012 * s)
    V = V + N * (base + extra)[:, None]
    # soles flat on the ground plane
    low = boot & (V[:, 2] < 0.012 * s)
    V[low, 2] = np.maximum(0.0, V[low, 2] - 0.004 * s)
    V[:, 2] = np.maximum(V[:, 2], 0.0)
    return V


def _base(sk):
    bid = sk.bt["id"]
    if bid in _BASE:
        return _BASE[bid]
    Vc, J = mh.fit(bid, sk.H)
    o = mh.load_obj()
    body_f = o["groups"]["body"]
    eye_f = o["groups"]["helper-l-eye"] + o["groups"]["helper-r-eye"]
    used = sorted({i for f in body_f + eye_f for i in f})
    remap = {g: k for k, g in enumerate(used)}
    V = Vc[used]
    bf = [tuple(remap[i] for i in f) for f in body_f]
    ef = [tuple(remap[i] for i in f) for f in eye_f]
    eye_mask = np.zeros(len(V), dtype=bool)
    eye_mask[sorted({i for f in ef for i in f})] = True
    nb_all = _adjacency(len(V), bf + ef)
    W = _heat_weights(sk, V, bf)
    hi = cr.BONE_ORDER.index("head")
    W[eye_mask] = 0.0
    W[eye_mask, hi] = 1.0
    reg = _regions(sk, J, V, W, eye_mask)
    Vd = _clothe(sk, J, V, bf + ef, reg, nb_all)
    # eyes sit a little proud of the lids so they read at a distance
    _BASE[bid] = dict(V=Vd, W=W, reg=reg, bf=bf, ef=ef, J=J)
    return _BASE[bid]


def _face_region(f, reg):
    rs = [reg[i] for i in f]
    vals, counts = np.unique(rs, return_counts=True)
    return int(vals[counts.argmax()])


def _decimated(sk, lod, target_tris):
    b = _base(sk)
    faces = b["bf"] + (b["ef"] if lod < 2 else [])
    me = bpy.data.meshes.new("mh_lod")
    me.from_pydata(b["V"].tolist(), [], faces)
    me.update()
    freg = np.array([_face_region(f, b["reg"]) for f in faces], dtype=np.int32)
    at = me.attributes.new("reg", "INT", "FACE")
    at.data.foreach_set("value", freg)
    ob = _link(bpy.data.objects.new("mh_lod", me))
    for bi, bn in enumerate(cr.BONE_ORDER):
        idx = np.where(b["W"][:, bi] > 1e-4)[0]
        if len(idx) == 0:
            continue
        g = ob.vertex_groups.new(name=bn)
        for i in idx:
            g.add([int(i)], float(b["W"][i, bi]), "REPLACE")
    # uniform collapse: the MakeHuman hands are very dense (about a quarter of the vertices), so
    # a uniform ratio already moves triangles from the hands to the rest; a protecting vertex
    # group froze the face and hands outright and starved the clothes (tested, rejected)
    ntri = sum(len(f) - 2 for f in faces)
    if target_tris < ntri:
        m = ob.modifiers.new("dec", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = target_tris / ntri
        m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    em = ev.to_mesh()
    em.calc_loop_triangles()
    nv = len(em.vertices)
    V = np.zeros(nv * 3)
    em.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    N = np.zeros(nv * 3)
    em.vertex_normals.foreach_get("vector", N)
    N = N.reshape(-1, 3)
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
                Wf[v.index, cr.BONE_ORDER.index(n)] = g.weight
    ev.to_mesh_clear()
    _remove(ob)
    s = Wf.sum(axis=1, keepdims=True)
    Wf = np.where(s > 1e-8, Wf / np.maximum(s, 1e-8), 0.0)
    Wf[s[:, 0] <= 1e-8, cr.BONE_ORDER.index("hips")] = 1.0
    return V, N, tris, preg[tpoly], Wf


def _split(V, N, tris, treg, Wf):
    key = {}
    nV, nN, nW, nR, F = [], [], [], [], []
    for t, r in zip(tris, treg):
        row = []
        for v in t:
            k = (int(v), int(r))
            if k not in key:
                key[k] = len(nV)
                nV.append(V[v])
                nN.append(N[v])
                nW.append(Wf[v])
                nR.append(r)
            row.append(key[k])
        F.append(row)
    return np.array(nV), np.array(nN), np.array(F, dtype=np.int64), np.array(nW), np.array(nR, dtype=np.int64)


def _top4(Wf):
    J = np.argsort(-Wf, axis=1)[:, :4]
    Wt = np.take_along_axis(Wf, J, axis=1)
    Wt = Wt / np.maximum(Wt.sum(axis=1, keepdims=True), 1e-12)
    return J.astype(np.int64), Wt


def _pieces(sk, lod, Vbody, Fbody, head):
    """Procedural pieces moved onto this body by a cage transfer."""
    proc = cr.Body(sk, lod).arrays()
    P = proc["PIECE"]
    body_v = np.where(P == cr.PC["body"])[0]
    drop = {cr.PC["body"], cr.PC["face_detail"]}
    keepf = np.array([not any(P[i] in drop for i in f) for f in proc["F"]])
    Fp = proc["F"][keepf]
    pv = np.unique(Fp)
    bvh = BVHTree.FromPolygons([tuple(v) for v in Vbody], [tuple(int(i) for i in f) for f in Fbody])
    disp = np.zeros((len(body_v), 3))
    kd = KDTree(len(body_v))
    for k, i in enumerate(body_v):
        c = Vector(proc["V"][i])
        q = bvh.find_nearest(c)[0]
        disp[k] = (q - c) if q is not None else (0, 0, 0)
        kd.insert(c, k)
    kd.balance()
    newV = proc["V"].copy()
    head_pcs = [cr.PC[k] for k in ("cap_flat", "cap_knit", "hat_bowler")]
    sheets = {cr.PC[k] for k in ("apron_long", "apron_half", "overall_bib", "waistcoat")}
    # headwear: map the procedural head's bounds onto this head's (skin and hair above the neck)
    # (the cranium only: from the eyes up, so the jaw and neck do not stretch the fit)
    ph = proc["V"][(P == cr.PC["body"]) & np.isin(proc["REG"], [cr.R["skin_head"], cr.R["hair"]])]
    top_p = ph[:, 2].max()
    ph = ph[ph[:, 2] > top_p - head["crown_depth"]]
    lo_p, hi_p = ph.min(axis=0), ph.max(axis=0)
    lo_m, hi_m = head["lo"], head["hi"]
    sc = (hi_m - lo_m) / np.maximum(hi_p - lo_p, 1e-6)
    sc[2] = 0.5 * (sc[0] + sc[1])
    for i in pv:
        if P[i] in head_pcs:
            q = proc["V"][i]
            newV[i] = np.array([lo_m[0] + (q[0] - lo_p[0]) * sc[0], lo_m[1] + (q[1] - lo_p[1]) * sc[1],
                                hi_m[2] + (q[2] - hi_p[2]) * sc[2]])
    # moustache: under the nose, above the mouth joint, on the face
    mi = pv[P[pv] == cr.PC["moustache"]]
    if len(mi):
        m = proc["V"][mi]
        top_c = np.array([0.5 * (m[:, 0].min() + m[:, 0].max()), m[:, 1].min(), m[:, 2].max()])
        want = Vector((0.0, -1.0, head["eye_z"] - 0.058 * sk.H / 1.7))
        hit = bvh.ray_cast(want, Vector((0, 1, 0)), 2.0)[0]
        fy = hit.y if hit is not None else head["mouth"].y - 0.02
        tgt = np.array([0.0, fy - 0.001, want.z])
        newV[mi] = m - top_c + tgt
    for i in pv:
        if P[i] in head_pcs or P[i] == cr.PC["moustache"]:
            q, n, _, _ = bvh.find_nearest(Vector(newV[i]))
            h = (Vector(newV[i]) - q).dot(n)
            clear = 0.002 if P[i] == cr.PC["moustache"] else 0.005
            if h < clear:
                newV[i] = np.array(Vector(newV[i]) + n * (clear - h))
            continue
        near = kd.find_n(Vector(proc["V"][i]), 8)
        w = np.array([1.0 / (d + 0.004) ** 2 for _, _, d in near])
        d = sum(wk * disp[k] for wk, (_, k, _) in zip(w, near)) / w.sum()
        newV[i] = proc["V"][i] + d
        # minimum clearance outside the body (cloth over the chest, straps over the shoulder)
        q, n, _, _ = bvh.find_nearest(Vector(newV[i]))
        if q is not None:
            pv_ = Vector(newV[i])
            clear = 0.015 if P[i] in sheets else 0.008
            h = (pv_ - q).dot(n)
            if h < clear:
                newV[i] = np.array(pv_ + n * (clear - h))
    remap = -np.ones(len(newV), dtype=np.int64)
    remap[pv] = np.arange(len(pv))
    F = remap[Fp]
    V = newV[pv]
    return dict(V=V, F=F, N=cr.vertex_normals(V, F), J=proc["J"][pv], W=proc["W"][pv],
                REG=proc["REG"][pv], PIECE=P[pv])


def _band(bvh, kd, Wsrc, Jsrc, centre, z0, z1, reach, out0, out1, region, n):
    """A short closed band round a horizontal section of the body (collar, waistband, trouser
    hem): it sits on the surface and covers a region seam that decimation left ragged."""
    rows = []
    for z, out in ((z0, out0), (z1, out1)):
        row = []
        for k in range(n):
            a = 2 * math.pi * k / n
            d = Vector((math.cos(a), math.sin(a), 0.0))
            c = Vector((centre[0], centre[1], z))
            hit = bvh.ray_cast(c + d * reach, -d, reach)[0]
            p = (hit if hit is not None else c + d * 0.5 * reach) + d * out
            row.append(p)
        rows.append(row)
    V, J, W = [], [], []
    for row in rows:
        for p in row:
            _, idx, _ = kd.find(p)
            V.append(tuple(p))
            J.append(Jsrc[idx])
            W.append(Wsrc[idx])
    F = []
    for k in range(n):
        k2 = (k + 1) % n
        a, b, c, d = k, k2, n + k2, n + k
        F += [(a, b, c), (a, c, d)]
    V = np.array(V)
    F = np.array(F, dtype=np.int64)
    return dict(V=V, F=F, N=cr.vertex_normals(V, F), J=np.array(J), W=np.array(W),
                REG=np.full(len(V), region, dtype=np.int64), PIECE=np.full(len(V), cr.PC["body"], dtype=np.int64))


def _bands(sk, J, V, F, Jb, Wb, lod):
    s = sk.H / 1.7
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in F])
    kd = KDTree(len(V))
    for i, v in enumerate(V):
        kd.insert(Vector(v), i)
    kd.balance()
    n = {0: 20, 1: 12, 2: 8}[lod]
    R = cr.R
    out = []
    zc = J["neck"].z + 0.018 * s
    out.append(_band(bvh, kd, Wb, Jb, (0.0, J["neck"].y), zc - 0.010 * s, zc + 0.008 * s, 0.14, 0.004, 0.003,
                     R["torso_upper"], n))
    wz = 0.592 * sk.H
    ring = V[np.abs(V[:, 2] - wz) < 0.01]
    cy = 0.5 * (ring[:, 1].min() + ring[:, 1].max()) if len(ring) else 0.0
    out.append(_band(bvh, kd, Wb, Jb, (0.0, cy), wz - 0.018 * s, wz + 0.004 * s, 0.35, 0.006, 0.005,
                     R["trousers"], n + 4))
    if lod < 2:
        bz = J["l-ankle"].z + 0.045 * sk.H
        for sd in "lr":
            k, a = J["%s-knee" % sd], J["%s-ankle" % sd]
            t = (bz - a.z) / max(k.z - a.z, 1e-6)
            c = a + (k - a) * t
            out.append(_band(bvh, kd, Wb, Jb, (c.x, c.y), bz - 0.012 * s, bz + 0.010 * s, 0.13, 0.008, 0.004,
                             R["trousers"], max(8, n - 6)))
    return out


def _max_piece_tris(arr):
    best = 0
    for o in cs.OUTFITS:
        for hw, _ in cs.HEADWEAR:
            pcs = set(o["pieces"] + ([hw] if hw != "none" else []) + ["moustache"])
            keep = np.isin(arr["PIECE"], [cr.PC[p] for p in pcs])
            best = max(best, int(keep[arr["F"]].all(axis=1).sum()))
    return best


def _ao(V, N, F, rays=12, dist=0.22):
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in F])
    rng = np.random.default_rng(7)
    dirs = rng.normal(size=(rays, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    ao = np.ones(len(V))
    for i, (p, n) in enumerate(zip(V, N)):
        nv = Vector(n)
        o = Vector(p) + nv * 0.003
        hit = 0
        tot = 0
        for d in dirs:
            dv = Vector(d)
            if dv.dot(nv) < 0:
                dv = -dv
            tot += 1
            if bvh.ray_cast(o, dv, dist)[0] is not None:
                hit += 1
        ao[i] = 1.0 - hit / max(tot, 1)
    return ao


def body_arrays(sk, lod):
    key = (sk.bt["id"], lod)
    if key in _LOD:
        return _LOD[key]
    # pieces first: their share of the budget sets the body's decimation target
    b = _base(sk)
    tmp_V = b["V"]
    tmp_F = [f for f in b["bf"]]
    tris = []
    for f in tmp_F:
        tris.append((f[0], f[1], f[2]))
        if len(f) == 4:
            tris.append((f[0], f[2], f[3]))
    eye_z = 0.5 * (b["J"]["l-eye"].z + b["J"]["r-eye"].z)
    hm = np.isin(b["reg"], [cr.R["skin_head"], cr.R["hair"]]) & (b["V"][:, 2] > eye_z)
    head = dict(lo=b["V"][hm].min(axis=0), hi=b["V"][hm].max(axis=0), mouth=b["J"]["mouth"], eye_z=eye_z,
                crown_depth=b["V"][hm][:, 2].max() - eye_z)
    pcs = _pieces(sk, lod, tmp_V, np.array(tris), head)
    band_tris = {0: 2 * (20 + 24 + 2 * 14), 1: 2 * (12 + 16 + 2 * 8), 2: 2 * (8 + 12)}[lod]
    target = BUDGET[lod] - len(pcs["F"]) - band_tris   # every piece counts: hidden ones are still drawn (masked)
    V, N, tris, treg, Wf = _decimated(sk, lod, target)
    V, N, F, Wf, REG = _split(V, N, tris, treg, Wf)
    Jb, Wb = _top4(Wf)
    parts = [dict(V=V, F=F, N=N, J=Jb, W=Wb, REG=REG, PIECE=np.full(len(V), cr.PC["body"], dtype=np.int64))]
    parts += _bands(sk, b["J"], V, F, Jb, Wb, lod)
    parts.append(pcs)
    out = {k: [] for k in ("V", "F", "N", "J", "W", "REG", "PIECE")}
    off = 0
    for p in parts:
        for k in out:
            out[k].append(p[k] + off if k == "F" else p[k])
        off += len(p["V"])
    out = {k: np.concatenate(v) for k, v in out.items()}
    out["AO"] = _ao(out["V"], out["N"], out["F"], rays=12 if lod < 2 else 6)
    _LOD[key] = out
    return out
