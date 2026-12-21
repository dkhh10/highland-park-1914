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
import zlib
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

import char_eyes as ce
import char_garment_lod as gl
import char_garments as cg
import char_resolve as cres
import char_boots as cbt
import char_uv as cu
import char_mh as mh
import char_rig as cr
import char_style as cs

# triangle budgets (world_scene.md sec.6: near <= 12k, far <= 1.5k) on the whole mesh, every piece included
# 2026-12-10: lod0 and lod1 rose with the garments as separate meshes: every alternative garment
# of the nine outfits is in the mesh and drawn masked (the runtime cannot skip a hidden piece),
# while one worker shows about half of it (build log "visible")
BUDGET = {0: 13500, 1: 4600, 2: 1490}
# crowd r38: build the belt, apron_long_coat and spectacles pieces (HP_CHAR_R38=0: off, the pre-r38 meshes)
R38_PIECES = os.environ.get("HP_CHAR_R38", "1") != "0"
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


def _finger_weights(sk, Vc, used, W):
    """Hand / finger-root / finger-tip weights per finger: bone heat sees one finger bone along the
    middle finger and smears the index and little fingers across bones. Each finger vertex is split
    by its own finger's knuckle (MCP) and middle joint (PIP), blended over a few millimetres."""
    s = sk.H / 1.7
    W = W.copy()
    B = cr.BONE_ORDER.index
    for side, S in (("l", "L"), ("r", "R")):
        ih, i1, i2, it = B("hand_" + S), B("fingers_" + S), B("fingers2_" + S), B("thumb_" + S)
        tot = W[:, ih] + W[:, i1] + W[:, i2]
        cand = np.where((tot > 0.25) & (W[:, it] < 0.5))[0]
        if len(cand) == 0:
            continue
        k, d, s1, s2 = mh.finger_of(Vc, side, used[cand])
        on = d < 0.016 * s
        a = mh._ramp(s1, -0.008 * s, 0.005 * s)
        b = mh._ramp(s2, -0.004 * s, 0.004 * s)
        t = tot[cand]
        f2 = np.where(on, t * b, 0.0)
        f1 = np.where(on, t * np.maximum(0.0, a - b), 0.0)
        hd = t - f1 - f2
        W[cand, i2], W[cand, i1], W[cand, ih] = f2, f1, hd
    return W / W.sum(axis=1, keepdims=True)


# Hairline (QA round 05: "hair is jagged cut-out cards"). The hair is no longer a region of the
# decimated head (its border followed the triangles); it is a thin shell clipped at the smooth
# zero line of this field and tapered into the scalp (_hair_shell). Field: height above the eye
# line minus the hairline height at the azimuth round the skull (0 = front, pi/2 = side, pi =
# back), metres at H 1.7 (estimate: short back and sides of the period, a sideburn to mid-ear,
# the hair kept above the ear and down to the nape; R001, R003, R108 bareheaded men).
HAIRLINE = [(0.0, 0.072), (0.5, 0.068), (1.0, 0.046), (1.25, 0.004), (1.42, -0.028), (1.58, 0.020),
            (1.95, 0.020), (2.25, -0.050), (2.6, -0.066), (math.pi, -0.070)]
# the ear kept clear of hair (crowd pass 11, diag_ear.py): ellipse centre (y - yc, z - eye) and radii,
# metres at H 1.7, in the side plane, for vertices more than about 6 cm out from the head's mid-plane
EAR_C = (0.013, -0.016)
EAR_R = (0.025, 0.032)
RECEDE = {"b4": 0.020, "b3": 0.007}   # receding front hairline (older and heavier men), m at H 1.7
HAIR_DEEP = 0.022                     # scalp coloured as hair only this far inside the line (hidden)


def hair_field(P, J, bid, H):
    """Signed distance-like hair field (m): > 0 on the scalp under the hair."""
    s = H / 1.7
    E = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    yc = J["l-eye"].y + 0.068 * s
    P = np.asarray(P)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    th = np.arctan2(np.abs(x), -(y - yc))
    hl = np.interp(th, [a for a, _ in HAIRLINE], [b for _, b in HAIRLINE]) * s
    hl = hl + RECEDE.get(bid, 0.0) * s * np.clip(np.cos(th), 0.0, 1.0) ** 2
    c = (z - E) - hl
    zr = (z - E) / s
    # crowd pass 11 (coordinator: "a dark wedge at the temple under the cap"): the ear was kept
    # clear of hair by a box (|x| > 0.064, zr -0.05..0.034, y-yc -0.014..0.054) that reached 2 cm above
    # the ear and in front of it, and its hard edge made the hair's cut line follow the triangles:
    # under a cap the sideburn remained as a jagged black wedge in front of a bare skin patch.
    # Measured (diag_ear.py, all five bodies): the ear stands out at zr -0.045..0.010, y-yc
    # -0.006..0.035. Now a smooth ellipse round the ear (a signed field, so the cut is a clean curve)
    # and the hairline over the ear lowered to just above it (HAIRLINE, 0.030 -> 0.020).
    ey, ez = (y - yc) / s - EAR_C[0], zr - EAR_C[1]
    e = np.sqrt((ey / EAR_R[0]) ** 2 + (ez / EAR_R[1]) ** 2)
    lat = np.clip((np.abs(x) / s - 0.058) / 0.010, 0.0, 1.0)
    c = np.minimum(c, (e - 1.0) * 0.015 * s + (1.0 - lat) * 0.05 * s)
    c = np.where(z < J["neck"].z + 0.02 * s, -1.0, c)
    return c


def _regions(sk, J, V, W, eye_mask):
    H = sk.H
    R = cr.R
    dom = np.array(cr.BONE_ORDER)[W.argmax(axis=1)]
    hf = hair_field(V, J, sk.bt["id"], H)
    # crowd r39: the hair region also stays HAIR_DEEP_CUT inside the raised cut (the clipped band is scalp)
    hcut = _hair_cut_field(V, J, sk.bt["id"], H) if HAIR_R39 else None
    eye_c = {sd: J["%s-eye" % sd] for sd in "lr"}
    eye_z = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    eye_y = J["l-eye"].y
    head_c_y = J["head"].y
    waist_z = cr.WAIST_Z_H * H
    boot_z = J["l-ankle"].z + 0.045 * H
    reg = np.zeros(len(V), dtype=np.int64)
    # crowd pass 9: under the chin the collar opening (char_garments.neck_field), not a height,
    # decides shirt or skin: the throat inside the opening is skin since the cloth island there is gone
    nf = cg.neck_field(np.asarray(V), dict(neck=np.array(J["neck"]), s=H / 1.7))
    for i, (p, b) in enumerate(zip(V, dom)):
        x, y, z = p
        if eye_mask[i]:
            # sclera ("eyes") and a dark iris disc facing forward (hair colour: brown to black)
            ec = eye_c["l" if x > 0 else "r"]
            d = Vector(p) - ec
            # 2026-12-10: a pupil (boots: near black) in the iris, and a catchlight (apron: light
            # canvas) up and to the side, the window's reflection (QA: "pale empty eyes")
            cosv = (-d.y / d.length) if d.length > 1e-6 else 0.0
            dn = d / max(d.length, 1e-9)
            spot = Vector((0.28, -0.90, 0.33)).normalized()     # the same window in both eyes
            # pass 7 (QA round 06, "black bandit eye bands"): iris cone 24 -> 19 deg and pupil 9 -> 7
            # deg; the vertex colours spread the dark iris over the whole eye opening at 3-5 m
            if cosv > math.cos(math.radians(7)):
                r = R["boots"]
            elif dn.dot(spot) > math.cos(math.radians(7)):
                r = R["apron"]
            elif cosv > math.cos(math.radians(19)):
                r = R["hair"]
            else:
                r = R["eyes"]
        elif b in ("head", "neck") and hf[i] > HAIR_DEEP * H / 1.7 and (hcut is None or hcut[i] > HAIR_DEEP_CUT * H / 1.7):
            r = R["hair"]
        elif b in ("head", "neck") and z < J["neck"].z + 0.018 * H / 1.7:
            # below the collar line: shirt (was jagged skin); inside the opening: skin
            r = R["torso_upper"] if nf[i] > 0 else R["neck"]
        elif b == "head":
            r = R["skin_head"]
        elif b == "neck":
            r = R["neck"] if (z > J["neck"].z + 0.018 * H / 1.7 or nf[i] <= 0) else R["torso_upper"]
        elif b.startswith(("hand_", "fingers_", "fingers2_", "thumb_")):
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
            elif nf[i] <= 0 and z > J["neck"].z - 0.10 * H / 1.7:
                r = R["neck"]
        reg[i] = r
    return reg


def _clothe(sk, J, V, faces, reg, nb, cloth=False):
    """Boots from smoothed feet; with cloth=True also the old painted-on clothing volume and folds
    (before 2026-12-10; kept for comparison renders only)."""
    H = sk.H
    R = cr.R
    V = V.copy()
    # boots (QA round 05: "men in socks"): smoothing alone leaves the toes, which MakeHuman models
    # as separate tubes. Each foot below the ankle is wrapped onto its own envelope instead: per
    # 5 mm slice along the foot, the centre, half-width and top of all its vertices, and every
    # vertex moved onto the superellipse (exponent 3, a square-toed boot) of its slice, so the
    # clefts between the toes close into one toe cap. Then a few plain passes.
    boot = reg == R["boots"]
    s0 = H / 1.7
    za = J["l-ankle"].z
    for side in (1.0, -1.0):
        sel = np.where(boot & (np.sign(V[:, 0]) == side) & (V[:, 2] < za + 0.01 * s0))[0]
        if len(sel) < 20:
            continue
        P = V[sel]
        y0, y1 = P[:, 1].min(), P[:, 1].max()
        nb_ = max(4, int((y1 - y0) / 0.005))
        edges = np.linspace(y0, y1 + 1e-6, nb_ + 1)
        cy = 0.5 * (edges[1:] + edges[:-1])
        cx, hw, top = np.zeros(nb_), np.zeros(nb_), np.zeros(nb_)
        k = np.clip(np.searchsorted(edges, P[:, 1], side="right") - 1, 0, nb_ - 1)
        for i in range(nb_):
            m = k == i
            if m.any():
                lo, hi = P[m, 0].min(), P[m, 0].max()
                cx[i], hw[i], top[i] = 0.5 * (lo + hi), max(0.5 * (hi - lo), 0.012 * s0), P[m, 2].max()
            elif i:
                cx[i], hw[i], top[i] = cx[i - 1], hw[i - 1], top[i - 1]
        ker = np.ones(3) / 3
        cx, hw, top = (np.convolve(np.pad(a_, 1, mode="edge"), ker, "valid") for a_ in (cx, hw, top))
        px, pw, pt = (np.interp(P[:, 1], cy, a_) for a_ in (cx, hw, top))
        top_ = np.maximum(pt, 0.03 * s0)
        zc, hz = 0.5 * top_, 0.5 * top_
        dx, dz = (P[:, 0] - px) / pw, (P[:, 2] - zc) / hz
        r = (np.abs(dx) ** 3 + np.abs(dz) ** 3) ** (1 / 3)
        ok = r > 1e-3
        nx, nz_ = np.where(ok, dx / np.maximum(r, 1e-3), dx), np.where(ok, dz / np.maximum(r, 1e-3), dz)
        tgt = np.stack([px + pw * nx, P[:, 1], np.maximum(zc + hz * nz_, 0.0)], axis=1)
        wgt = np.clip((za + 0.01 * s0 - P[:, 2]) / (0.03 * s0), 0.0, 1.0)[:, None]
        V[sel] = P + (tgt - P) * wgt
    for _ in range(10):
        avg = np.array([V[n].mean(axis=0) if len(n) else V[i] for i, n in enumerate(nb)])
        V[boot] = 0.5 * V[boot] + 0.5 * avg[boot]
    if not cloth:
        # garments are their own meshes now (char_garments.py): the body keeps its bare shape,
        # boots and flat soles only
        low = boot & (V[:, 2] < 0.012 * s0)
        V[low, 2] = np.maximum(0.0, V[low, 2] - 0.004 * s0)
        V[:, 2] = np.maximum(V[:, 2], 0.0)
        return V
    # cloth bridges anatomy (nipples, navel, collar bones, kneecaps): relax the cloth regions
    cloth = np.isin(reg, [R["torso_upper"], R["sleeve_upper"], R["trousers"]])
    for _ in range(6):
        avg = np.array([V[n].mean(axis=0) if len(n) else V[i] for i, n in enumerate(nb)])
        V[cloth] = 0.6 * V[cloth] + 0.4 * avg[cloth]
    N = _normals(V, faces)
    base = np.zeros(len(V))
    s = H / 1.7
    off = {R["torso_upper"]: 0.011, R["sleeve_upper"]: 0.015, R["trousers"]: 0.021,
           R["boots"]: 0.011}
    for r, o in off.items():
        base[reg == r] = o * s
    base = _smooth_scalar(base, nb, 4)
    waist_z = cr.WAIST_Z_H * H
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
            extra[i] += 0.006 * s * math.sin(z / (0.011 * s)) * _bump(dk, 0.0, 0.08 * s)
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


# crowd r18 (D094 ruling 2, "faces by geometry: eye, lid, lip"). Measured first (build/r18/diag_lids.py, b1, rays from
# the fitted eyeball forward past the skin): the opening seen from the front spans -22 to +4 deg of elevation on the
# fitted ball (radius 15.5 mm on b1), so the upper lid already covers the top of the iris (iris edge at 21 deg); the
# base eye is not wide open, and a 9 deg lid drop tried first would have nearly shut it. The outline came from
# occlusion and the lid margins (char_cavity._eye_even, _lid_margin below). Kept: a small lid turn, the way lids move:
# every skin vertex near the front of the eyeball (lid, margin, lash strip) turns about the eyeball's horizontal axis
# through its centre, so it slides over the ball; the upper lid down LID_UPPER_DEG, the lower up LID_LOWER_DEG, fading
# out from LID_R0 to LID_R1 beyond the ball (crease and brow stay). The eyeball sits EYE_INSET deeper, so the margin
# has a thickness over it. Estimates (a visual rule, no ledger number). HP_CHAR_EYES_R17=1 builds the r17 eye.
LIDS_R18 = os.environ.get("HP_CHAR_EYES_R17") != "1"
LID_UPPER_DEG = 3.0
LID_LOWER_DEG = 1.0
LID_R0, LID_R1 = 0.0015, 0.0085     # m at H 1.7: full turn up to R0 off the eyeball, none from R1
EYE_INSET = 0.0004


def _lids(Vc, eye_f, H):
    import char_eyes as ce_
    Vc = np.array(Vc, dtype=np.float64, copy=True)
    s = H / 1.7
    eye_v = np.array(sorted({i for f in eye_f for i in f}), dtype=np.int64)
    is_eye = np.zeros(len(Vc), dtype=bool)
    is_eye[eye_v] = True
    E = Vc[eye_v]
    for side in (E[:, 0] > 0, E[:, 0] <= 0):
        c, r = ce_.fit_sphere(E[side])
        D = Vc - c
        d = np.linalg.norm(D, axis=1)
        w = np.clip((LID_R1 * s - (d - r)) / ((LID_R1 - LID_R0) * s), 0.0, 1.0)
        w = w * w * (3 - 2 * w)
        # front of the eye only (the lids), never the eyeball, the socket's back or the other eye
        w = np.where((D[:, 1] < -0.25 * d) & ~is_eye & (np.abs(D[:, 0]) < 1.6 * r), w, 0.0)
        el = D[:, 2] / np.maximum(d, 1e-9)
        up = np.clip(el / 0.25, -1.0, 1.0)             # +1 upper lid .. -1 lower lid, 0 at the corners' height
        ang = np.radians(np.where(up > 0, LID_UPPER_DEG * up, LID_LOWER_DEG * up)) * w
        ca, sa = np.cos(ang), np.sin(ang)
        y, z = D[:, 1], D[:, 2]
        # turn about the X axis through c: positive angle brings a point in front and above the centre down
        Vc[:, 1] = np.where(w > 0, c[1] + y * ca - z * sa, Vc[:, 1])
        Vc[:, 2] = np.where(w > 0, c[2] + y * sa + z * ca, Vc[:, 2])
        idx = eye_v[side]
        Vc[idx, 1] += EYE_INSET * s
    return Vc


def _base(sk):
    bid = sk.bt["id"]
    if bid in _BASE:
        return _BASE[bid]
    Vc, J = mh.fit(bid, sk.H)
    o = mh.load_obj()
    body_f = o["groups"]["body"]
    eye_f = o["groups"]["helper-l-eye"] + o["groups"]["helper-r-eye"]
    if LIDS_R18:
        Vc = _lids(Vc, eye_f, sk.H)
    used = sorted({i for f in body_f + eye_f for i in f})
    remap = {g: k for k, g in enumerate(used)}
    V = Vc[used]
    bf = [tuple(remap[i] for i in f) for f in body_f]
    ef = [tuple(remap[i] for i in f) for f in eye_f]
    eye_mask = np.zeros(len(V), dtype=bool)
    eye_mask[sorted({i for f in ef for i in f})] = True
    nb_all = _adjacency(len(V), bf + ef)
    W = _heat_weights(sk, V, bf)
    W = _finger_weights(sk, Vc, np.array(used), W)
    hi = cr.BONE_ORDER.index("head")
    W[eye_mask] = 0.0
    W[eye_mask, hi] = 1.0
    reg = _regions(sk, J, V, W, eye_mask)
    Vd = _clothe(sk, J, V, bf + ef, reg, nb_all)
    # upper lash line (MakeHuman eyelash helper strips, CC0): a dark line along each upper lid gives
    # the eye its shape at a distance (QA round 05: "black eye sockets")
    lash_f = o["groups"]["helper-l-eyelashes-2"] + o["groups"]["helper-r-eyelashes-2"]
    lu = sorted({i for f in lash_f for i in f})
    lr = {g: k for k, g in enumerate(lu)}
    lash = dict(V=Vc[lu], F=[tuple(lr[i] for i in f) for f in lash_f])
    T = np.array([(f[0], f[k], f[k + 1]) for f in bf for k in range(1, len(f) - 1)], dtype=np.int64)
    _BASE[bid] = dict(V=Vd, W=W, reg=reg, bf=bf, ef=ef, J=J, lash=lash, T=T)
    if MOUTH_SEAL:
        _seal_mouth(sk, _BASE[bid])
    return _BASE[bid]



# crowd r16 (D083: "dark notches at the mouth corners"): the MakeHuman base mesh carries the mouth's inside (the lips
# roll in to a cavity). Decimated, the cavity's walls showed between the lips at the corners as dark notches (deep in
# the baked cavity term). The inside is pulled forward to MOUTH_SEAL_DEPTH behind the outer lip surface at the same
# (x, z): a shallow seal, so the lip line is a crease and not a hole. Landmarks are measured first, on the open mouth
# (char_face_landmarks needs the lips' inner faces for the corners). HP_CHAR_MOUTH_R15=1 builds the r15 mouth.
MOUTH_SEAL = os.environ.get("HP_CHAR_MOUTH_R15") != "1"
MOUTH_SEAL_DEPTH = 0.0025      # m at H 1.7 (estimate)
MOUTH_SEAL_BIN = 0.0015
MOUTH_SEAL_HALF_H = 0.005     # m: the lip gap only (9 mm reached the crease under the lower lip and raised a spike there)
MOUTH_CLOSE_R18 = os.environ.get("HP_CHAR_MOUTH_R17") != "1"
MOUTH_CLOSE_GAP = 0.0018      # m at H 1.7: half the lips' gap at the middle, taken off each lip
MOUTH_CLOSE_Z0, MOUTH_CLOSE_Z1, MOUTH_CLOSE_X = 0.004, 0.010, 0.004     # m at H 1.7


def _seal_mouth(sk, b):
    import char_face_landmarks as cfl
    lm = cfl.of_base(sk, b)
    V = b["V"].copy()
    s = sk.H / 1.7
    st = np.asarray(lm["stomion"])
    xc = max(abs(lm["lip_corner_l"][0]), abs(lm["lip_corner_r"][0]))
    N = cfl._normals(V, b["T"])
    eye_y = 0.5 * (b["J"]["l-eye"].y + b["J"]["r-eye"].y)
    mid = (np.abs(V[:, 0]) < 0.01) & (V[:, 1] < eye_y - 0.02 * s) & (np.abs(V[:, 2] - st[2]) < 0.03 * s)
    if np.median(N[mid][:, 1]) > 0:
        N = -N
    reg = np.asarray(b["reg"])
    win = (np.abs(V[:, 0]) < xc + 0.002 * s) & (np.abs(V[:, 2] - st[2]) < MOUTH_SEAL_HALF_H * s) & \
        (V[:, 1] > st[1] - 0.02 * s) & (V[:, 1] < st[1] + 0.05 * s) & (reg != cr.R["eyes"])
    outer = win & (N[:, 1] < -0.3)
    bx = np.floor(V[:, 0] / MOUTH_SEAL_BIN).astype(np.int64)
    bz = np.floor(V[:, 2] / MOUTH_SEAL_BIN).astype(np.int64)
    ymin = {}
    for i in np.where(outer)[0]:
        k = (bx[i], bz[i])
        if V[i, 1] < ymin.get(k, 9.0):
            ymin[k] = V[i, 1]
    moved = 0
    # only the mouth's inside: skin facing forward at all (the crease under the lower lip, N.y < -0.1) is outer skin,
    # and pulling it forward raised a spike under the lip's middle (r16 diagnosis strip, b1)
    for i in np.where(win & (N[:, 1] >= -0.1))[0]:
        y0 = ymin.get((bx[i], bz[i]))
        if y0 is None:
            near = [ymin[(bx[i] + dx, bz[i] + dz)] for dx in (-1, 0, 1) for dz in (-1, 0, 1)
                    if (bx[i] + dx, bz[i] + dz) in ymin]
            if not near:
                continue
            y0 = max(near)                       # the receding side: never pull a vertex forward of its own surface
        if V[i, 1] > y0 + (MOUTH_SEAL_DEPTH + 0.001) * s:
            V[i, 1] = y0 + MOUTH_SEAL_DEPTH * s
            moved += 1
    print("mouth seal %s: %d vertices of the mouth's inside brought to %.1f mm behind the lips (corners at +-%.1f mm)"
          % (sk.bt["id"], moved, 1000 * MOUTH_SEAL_DEPTH * s, 1000 * xc), flush=True)
    if MOUTH_CLOSE_R18:
        # crowd r18: the lips meet. The base mesh's lips stand apart (a 2-4 mm gap, wider at the corners); sealed
        # 2.5 mm behind, the gap still read as a black slit with notches at the corners at 0.6-3 m (r17 tiles). Each
        # lip moves towards the other by MOUTH_CLOSE_GAP (never past the stomion's height), fully within MOUTH_CLOSE_Z0
        # of the lip line and not at all from MOUTH_CLOSE_Z1, across the mouth's width and fading out MOUTH_CLOSE_X
        # beyond the corners: the lips keep their shape and meet. Front of the face only. Estimates.
        dz = V[:, 2] - st[2]
        wz = np.clip((MOUTH_CLOSE_Z1 * s - np.abs(dz)) / ((MOUTH_CLOSE_Z1 - MOUTH_CLOSE_Z0) * s), 0.0, 1.0)
        wx = np.clip((xc + MOUTH_CLOSE_X * s - np.abs(V[:, 0])) / (MOUTH_CLOSE_X * s), 0.0, 1.0)
        wy = (V[:, 1] > st[1] - 0.02 * s) & (V[:, 1] < st[1] + 0.03 * s) & (reg != cr.R["eyes"])
        w = wz * wz * (3 - 2 * wz) * wx * wx * (3 - 2 * wx) * wy
        V[:, 2] -= np.sign(dz) * np.minimum(np.abs(dz), MOUTH_CLOSE_GAP * s) * w
        print("mouth close %s: %d vertices drawn to the lip line" % (sk.bt["id"], int((w > 0.01).sum())), flush=True)
    b["V"] = V


def _face_region(f, reg):
    rs = [reg[i] for i in f]
    vals, counts = np.unique(rs, return_counts=True)
    return int(vals[counts.argmax()])


def _decimated(sk, lod, target_tris):
    b = _base(sk)
    # crowd r12: the eyeballs are no longer decimated with the skin; char_eyes rebuilds them (lod0, lod1)
    faces = b["bf"] + (b["ef"] if (lod < 2 and not EYES_REBUILT) else [])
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
    # group froze the face and hands outright and starved the clothes (tested, rejected); a face
    # group at a low factor (2-4) left the face full of holes and missed the budget by 2x
    # (2026-12-09, tested, rejected)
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


CLEAR = {cr.PC["apron_long"]: 0.022, cr.PC["apron_half"]: 0.030, cr.PC["waistcoat"]: 0.017,
         cr.PC["overall_bib"]: 0.015, cr.PC["jacket_hem"]: 0.014, cr.PC["cuff_roll"]: 0.012,
         cr.PC["braces"]: 0.009}
# crowd r17: the knit cap's front edge over the eye joints (m at stature 1.70; _pieces). Estimate.
KNIT_FRONT_OVER_EYES = 0.030


def _pieces(sk, lod, Vbody, Fbody, head, Wbody=None):
    """Procedural pieces moved onto this body by a cage transfer."""
    proc = cr.Body(sk, lod).arrays()
    P = proc["PIECE"]
    body_v = np.where(P == cr.PC["body"])[0]
    # headwear and moustache only: the clothing is char_garments.py's since 2026-12-10
    keep = {cr.PC[k] for k in cr.HEAD_PIECES + ["moustache"]}
    keepf = np.array([all(P[i] in keep for i in f) for f in proc["F"]])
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
    head_pcs = [cr.PC[k] for k in cr.HEAD_PIECES]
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
    # crowd r17 (QA round 11, W05 back row: "the cap sits inside his forehead"): the knit cap's front edge came
    # down to the eye joints (-0.2..+0.1 cm on every body and LOD; build/r17/diag_cap17.py), over the brows, so the
    # face texture's brows and lids ran under its edge. The flat caps' bands sit 4.6-6.0 cm over the eyes. The knit
    # cap is drawn up (heights scaled towards its crown) until its front edge is KNIT_FRONT_OVER_EYES over the eye
    # joints (about 1.2 cm over the brow ridge's top); the clearance pass below keeps it off the head. Estimate.
    ki = pv[P[pv] == cr.PC["cap_knit"]] if "cap_knit" in cr.PC else []
    if len(ki):
        ymid = 0.5 * (lo_m[1] + hi_m[1])
        kv = newV[ki]
        front = kv[(np.abs(kv[:, 0]) < 0.02) & (kv[:, 1] < ymid)]
        if len(front):
            top = kv[:, 2].max()
            low, want = front[:, 2].min(), head["eye_z"] + KNIT_FRONT_OVER_EYES * sk.H / 1.7
            if low < want < top:
                k = (top - want) / (top - low)
                newV[ki, 2] = top - (top - kv[:, 2]) * k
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
            # headwear stands clear of the hair shell (about 4.6 mm over the scalp, _hair_shell)
            clear = 0.002 if P[i] == cr.PC["moustache"] else 0.0085
            if h < clear:
                newV[i] = np.array(Vector(newV[i]) + n * (clear - h))
            elif (proc["REG"][i] == cr.R["cap_band"] and P[i] in (cr.PC["cap_flat"], cr.PC["cap_flat_low"],
                                                                   cr.PC["cap_flat_back"], cr.PC["cap_knit"])
                  and h < 0.06):
                # the band sits on the head all round (2026-12-10: the pushed-back cap stood off the
                # forehead and showed a black wedge into the crown)
                newV[i] = np.array(q + n * clear)
            continue
        near = kd.find_n(Vector(proc["V"][i]), 8)
        w = np.array([1.0 / (d + 0.004) ** 2 for _, _, d in near])
        d = sum(wk * disp[k] for wk, (_, k, _) in zip(w, near)) / w.sum()
        newV[i] = proc["V"][i] + d
        # minimum clearance outside the body (cloth over the chest, straps over the shoulder)
        q, n, _, _ = bvh.find_nearest(Vector(newV[i]))
        if q is not None:
            pv_ = Vector(newV[i])
            # clearances measured against posed penetration (check_workers.py --measure): an apron
            # lies over the waistcoat's lower edge and both over the bending trunk; cuffs sit at
            # the bent elbow; braces over the shirt
            clear = CLEAR.get(int(P[i]), 0.010)
            h = (pv_ - q).dot(n)
            if h < clear:
                newV[i] = np.array(pv_ + n * (clear - h))
    # the same clearance at face centres and edge midpoints: a coarse piece face spans the shirt's
    # curve as a chord and the shirt showed through it in jagged patches (QA round 05: "white
    # decal patches on backs", the waistcoat back and the apron straps)
    cloth_f = [f for f in np.asarray(Fp) if not np.isin(P[f], head_pcs + [cr.PC["moustache"]]).any()]
    for _ in range(3):
        push = {}
        for f in cloth_f:
            clear = CLEAR.get(int(P[f[0]]), 0.010) * 0.8
            pts = [newV[f].mean(axis=0)] + [0.5 * (newV[f[k]] + newV[f[(k + 1) % len(f)]]) for k in range(len(f))]
            for p_ in pts:
                q, n, _, _ = bvh.find_nearest(Vector(p_))
                if q is None:
                    continue
                h = (Vector(p_) - q).dot(n)
                # a point far inside is a strap crossing the body (the vertex pass placed its ends);
                # chords are a few millimetres, so the push is capped
                if -0.03 < h < clear:
                    dv = np.array(n) * min(clear - h, 0.012)
                    for i in f:
                        if i not in push or np.linalg.norm(dv) > np.linalg.norm(push[i]):
                            push[i] = dv
        if not push:
            break
        for i, dv in push.items():
            newV[i] = newV[i] + dv
    # layering: where an apron and the waistcoat overlap (waistcoat_apron outfit), the apron lies
    # over the waistcoat's lower edge, 6 mm outside it, measured along the body normal
    wf = [f for f in np.asarray(Fp) if (P[f] == cr.PC["waistcoat"]).all()]
    if wf:
        wtree = BVHTree.FromPolygons([tuple(v) for v in newV], [tuple(int(k) for k in f) for f in wf])
        for i in pv:
            if P[i] not in (cr.PC["apron_half"], cr.PC["apron_long"]):
                continue
            v = Vector(newV[i])
            qw, _, _, dw = wtree.find_nearest(v, 0.06)
            if qw is None or abs(qw.z - v.z) > 0.02:
                continue
            qb, n, _, _ = bvh.find_nearest(v)
            if qb is None:
                continue
            hw, ha = (qw - qb).dot(n), (v - qb).dot(n)
            if ha < hw + 0.006:
                newV[i] = np.array(v + n * (hw + 0.006 - ha))
    # skin weights: a clothing vertex takes the weights of the body surface under it (barycentric on
    # the nearest body triangle), so cloth and body deform alike and keep their clearance in every
    # pose; the procedural weights of char_rig.Body disagreed with the MakeHuman bone-heat weights
    # and let the trousers and shirt show through aprons and waistcoats (2026-12-09 runtime review).
    # Headwear and moustache stay rigid on the head.
    Jn, Wn = proc["J"].copy(), proc["W"].copy()
    if Wbody is not None:
        tris = np.asarray(Fbody)
        for i in pv:
            if P[i] in head_pcs or P[i] == cr.PC["moustache"]:
                continue
            q, _, fi, _ = bvh.find_nearest(Vector(newV[i]))
            if q is None:
                continue
            a, b, c = (Vector(Vbody[j]) for j in tris[fi])
            bc = _bary(q, a, b, c)
            w = bc[0] * Wbody[tris[fi][0]] + bc[1] * Wbody[tris[fi][1]] + bc[2] * Wbody[tris[fi][2]]
            jj = np.argsort(-w)[:4]
            ww = w[jj] / max(w[jj].sum(), 1e-9)
            Jn[i], Wn[i] = jj, ww
    remap = -np.ones(len(newV), dtype=np.int64)
    remap[pv] = np.arange(len(pv))
    F = remap[Fp]
    V = newV[pv]
    return dict(V=V, F=F, N=cr.vertex_normals(V, F), J=Jn[pv], W=Wn[pv],
                REG=proc["REG"][pv], PIECE=P[pv])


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
    out.append(_band(bvh, kd, Wb, Jb, (0.0, J["neck"].y), zc - 0.010 * s, zc + 0.008 * s, 0.14, 0.006, 0.005,
                     R["torso_upper"], n))
    wz = cr.WAIST_Z_H * sk.H
    ring = V[np.abs(V[:, 2] - wz) < 0.01]
    cy = 0.5 * (ring[:, 1].min() + ring[:, 1].max()) if len(ring) else 0.0
    out.append(_band(bvh, kd, Wb, Jb, (0.0, cy), wz - 0.018 * s, wz + 0.004 * s, 0.35, 0.008, 0.007,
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



def _dense_w(bone):
    w = np.zeros(len(cr.BONE_ORDER))
    w[cr.BONE_ORDER.index(bone)] = 1.0
    return w


def _part(V, F, Wd, region, layer=1):
    """Arrays of an extra body part (piece 'body') from dense weights (n, nbones)."""
    V = np.asarray(V, dtype=np.float64)
    F = np.asarray(F, dtype=np.int64).reshape(-1, 3)
    J4, W4 = _top4(np.asarray(Wd))
    return dict(V=V, F=F, N=cr.vertex_normals(V, F), J=J4, W=W4, REG=np.full(len(V), region, dtype=np.int64),
                PIECE=np.full(len(V), cr.PC["body"], dtype=np.int64), LAYER=np.full(len(V), layer, dtype=np.int64))


CAP_OVER_SCALP = 0.0065   # m: hair shell (up to 4.6 mm) + 2 mm
CAP_OVER_HAIR = 0.0020    # m
CROWN = 0.40              # share of a headwear piece's height above its lowest point where the crown starts


def _headwear_clear(sk, pcs, V, N, F, REG, PCE, hs, rounds=4):
    """Crowd pass 9 ('skin-coloured spots on the soft cap crowns'): the headwear clearance in
    _pieces is held at the piece's VERTICES over the dense body; between them a coarse crown face
    is a chord, and the shipped (decimated) scalp is not the dense one. b3 rest pose: 12 scalp
    vertices of cap_flat_low came out through the crown (height 0.8 of the cap, up to 19 mm out),
    31 of cap_flat_back, 18 of cap_knit (diag_caps.py). Here every scalp vertex (skin_head, hair)
    and hair-shell vertex under a headwear piece is cast along its normal; where it meets the
    piece's inside closer than the clearance, or lies outside it (inward ray meets the piece within
    2 cm), the three vertices of that face move out along the scalp normal. Rigid on the head
    (head-only weights), so the rest pose decides."""
    s = sk.H / 1.7
    P = pcs["PIECE"]
    Vp = pcs["V"].copy()
    tests = []
    sc = np.where((PCE == cr.PC["body"]) & np.isin(REG, [cr.R["skin_head"], cr.R["hair"]]))[0]
    tests.append((V[sc], N[sc], CAP_OVER_SCALP * s))
    if hs is not None:
        tests.append((hs["V"], hs["N"], CAP_OVER_HAIR * s))
    moved_total = 0
    for pc in cr.HEAD_PIECES:
        fsel = np.where((P[pcs["F"]] == cr.PC[pc]).all(axis=1))[0]
        if not len(fsel):
            continue
        Fh = pcs["F"][fsel]
        for _ in range(rounds):
            t = BVHTree.FromPolygons([tuple(v) for v in Vp], [tuple(int(i) for i in f) for f in Fh])
            cv = np.unique(Fh)
            lo, hi, c = Vp[cv][:, 2].min(), Vp[cv][:, 2].max(), Vp[cv].mean(axis=0)
            rad = np.max(np.linalg.norm(Vp[cv][:, :2] - c[:2], axis=1))
            push = {}
            for X, Nx, clear in tests:
                # the crown only (upper 60 % of the piece's height): at the rim the ears and the nape
                # stand outside a cap legitimately, and the band is set on the head in _pieces
                sel = np.where((X[:, 2] > lo + CROWN * (hi - lo)) & (np.linalg.norm(X[:, :2] - c[:2], axis=1) < rad))[0]
                for i in sel:
                    o, n = Vector(X[i]), Vector(Nx[i]).normalized()
                    hit = t.ray_cast(o + n * 1e-4, n, clear)
                    if hit[0] is not None:
                        need = clear - hit[3]
                    else:
                        hit = t.ray_cast(o, -n, 0.02 * s)
                        if hit[0] is None:
                            continue
                        need = clear + hit[3]
                    dv = np.array(n) * need
                    for vi in Fh[hit[2]]:
                        vi = int(vi)
                        if vi not in push or need > np.linalg.norm(push[vi]):
                            push[vi] = dv
            if not push:
                break
            for vi, dv in push.items():
                Vp[vi] = Vp[vi] + dv
            moved_total += len(push)
    if moved_total:
        print("headwear clear %s: %d vertex moves" % (sk.bt["id"], moved_total))
        pcs = dict(pcs, V=Vp, N=cr.vertex_normals(Vp, pcs["F"]))
    return pcs


# crowd r38 (D226 fault 5, coordinator after the first blind round: "the bareheaded hair shell reads as a round dark
# skull cap"; census bareheaded share 0.37). Cause, from the branch's own renders (not the photos): the shell was one
# even 4.6 mm layer from crown to rim, feathered to the scalp over 14 mm, and cut on one smooth curve round the head at
# ear height: a helmet with a clean rim. Fix of the SHAPE only (hair colour and its mix unchanged):
#   - short back and sides: the shell's thickness by height on the head, full on the top, about a third on the clipped
#     back and sides (never more than main's 4.6 mm, so the cap clearance CAP_OVER_SCALP and the caps do not change);
#   - a short-crop silhouette: tufts, the top's thickness broken by up to a third in patches of about 2.5 cm;
#   - a broken edge: the cut line moved in and out by a smooth noise (about 2 cm and 8 mm waves, up to 5 mm), less on
#     the forehead; the face texture's painted hairline (gen_char_faces.py, -11 to +2 mm round the field's zero line)
#     shows as stubble where the edge falls back;
#   - a real hairline at the temples: the line set back up to 9 mm at the temple corner above the sideburn;
#   - the ears clear: the ear's ellipse scaled 1.25 for the cut (the field keeps 1.0), about 6 to 8 mm of skin round
#     the top of the ear;
#   - the clipped nape: the line raised up to 8 mm at the back.
# Every move of the cut inwards stays under 15 mm, inside HAIR_DEEP (22 mm), so no hair-coloured scalp is exposed
# (measured on an ellipsoid head, b1 and b3: -12.6 to +4.9 mm; hair over the ear top 4.0 -> 6.9 mm). The cut field
# also drives the r21 scalp pull's edge keep (_r21_head), _head_free and char_head's hair paint (_hair_field_min and
# the scalp paint), so the painted scalp and the pulled scalp follow the shell; the r19 face texture
# (gen_char_faces.py) and the regions keep hair_field.
# Evidence (unmatched photos only): S001 leaf 136 ("First Operations in Motor Assembling", docs/reference/photos/
# S001_leaf136_motor-assembly-first-operations.jpg), the bareheaded men at the left and in the middle: hair fuller on
# the top, short at back and sides, ears clear, an irregular outline; S001 leaf 052 crowd and leaf 149 for the cap
# majority. All sizes are estimates at H 1.7 (m). HP_CHAR_HAIR_R38=0 restores the r37 shell.
HAIR_R38 = os.environ.get("HP_CHAR_HAIR_R38") != "0"
HAIR_SIDE_FRAC = 0.33             # thickness on the clipped back and sides, as a fraction of the top's
HAIR_TOP_ZR = (0.045, 0.090)      # height above the eye line (m at H 1.7) from side thickness to full top thickness
HAIR_TUFT = (0.025, 0.33)         # tuft wavelength (m) and the most it takes off the top's thickness
HAIR_EDGE = ((0.020, 0.0035), (0.008, 0.0015))   # edge noise octaves: (wavelength, amplitude), m
HAIR_EDGE_FRONT = 0.5             # edge noise on the forehead, as a fraction
HAIR_TEMPLE = (0.90, 0.20, 0.009)  # temple corner: azimuth (rad from the front), half-width (rad), set-back (m)
HAIR_EAR_SCALE = 1.25             # the ear's ellipse for the cut
HAIR_NAPE = (2.2, 2.7, 0.008)     # nape raised: azimuth ramp (rad) and the most (m)
# crowd r39 (D233 item 3, option (a) of the r38 report; critics: "hair reads as a smooth dark rubbery helmet with a hard
# hairline"). The period's short back and sides were clipped close (hand clippers) from the ear and the nape up to about
# the widest part of the skull, the scalp showing through the stubble there; only the top kept length (S001 leaf 136, the
# bareheaded men; unmatched). So the shell's cut moves up on the sides and back by HAIR_CLIP_RAISE (azimuth ramp from the
# temple to above the ear, full round the back) and the band between the r38 line and the new one is painted as clipped
# stubble on the scalp (char_head.py _paint_head, on the stubble paint's own basis v["stubble"]; no tone fade), not as
# hair and not as bare skin. HAIR_DEEP (the scalp coloured as hair under the shell) is measured from the raised cut as
# well (HAIR_DEEP_CUT), so no hair-coloured scalp shows in the clipped band. Estimates at H 1.7 (m).
HAIR_CLIP_RAISE = (1.05, 1.45, 0.016)   # azimuth ramp (rad from the front) and the raise of the cut (m)
HAIR_CLIP_TOP = 0.075                   # no raise above this height over the eye line (m): the top keeps its length
HAIR_DEEP_CUT = 0.008                   # region "hair" only this far inside the raised cut (m)
# crowd r39b (D239 bisect): OFF by default. Renders of our own model (R110, R111, R112, R003 at t 1800) show the raised
# cut leaving a jagged light band of skin-region scalp at the nape, behind the ears and under the caps; with it off
# (build a) the band is gone, the nape/side first-hit hair counts equal main's (world/tools/nape_holes.ts) and
# check_cap_shape passes (3 far pairs failed with it on). HP_CHAR_HAIR_R39=1 turns the r39 clipped back and sides on.
HAIR_R39 = os.environ.get("HP_CHAR_HAIR_R39") == "1"


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _hair_coords(P, J, s):
    """Height above the eye line (m at H 1.7) and azimuth round the skull (0 front, pi back), as in hair_field."""
    E = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    yc = J["l-eye"].y + 0.068 * s
    P = np.asarray(P)
    return (P[:, 2] - E) / s, np.arctan2(np.abs(P[:, 0]), -(P[:, 1] - yc)), yc


def _hair_noise(P, J, bid, s, lam, salt):
    """A smooth noise in about -1..1 on the head (sum of five plane waves, the body's own phases; deterministic)."""
    rng = np.random.default_rng(zlib.crc32(("%s/%s" % (bid, salt)).encode()))
    d = rng.normal(size=(5, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    ph = rng.uniform(0.0, 2 * math.pi, 5)
    Q = (np.asarray(P) - np.array(J["head"])) / s
    return np.clip(np.sin(Q @ d.T * (2 * math.pi / lam) + ph).sum(axis=1) / 1.6, -1.0, 1.0)


def _hair_cut_field(P, J, bid, H, clip=True):
    """crowd r38: the field the shell is cut at: hair_field with the temple corner, the clear ears, the clipped nape
    and the broken edge (see HAIR_R38). crowd r39: with clip, the clipped back and sides raise the cut
    (HAIR_CLIP_RAISE); clip=False gives the r38 line, the lower edge of the painted stubble band (_hair_clip_field)."""
    s = H / 1.7
    c = hair_field(P, J, bid, H)
    if not HAIR_R38:
        return c
    zr, th, yc = _hair_coords(P, J, s)
    P = np.asarray(P)
    # temple corner, above the sideburn only
    tc, tw, tb = HAIR_TEMPLE
    c = c - tb * s * np.exp(-((th - tc) / tw) ** 2) * _smooth(0.020, 0.045, zr)
    # nape
    a0, a1, nb = HAIR_NAPE
    c = c - nb * s * _smooth(a0, a1, th)
    if clip and HAIR_R39:
        r0, r1, rr = HAIR_CLIP_RAISE
        c = c - rr * s * _smooth(r0, r1, th) * (1.0 - _smooth(HAIR_CLIP_TOP - 0.015, HAIR_CLIP_TOP, zr))
    # broken edge (only where the field is near its zero line; less on the forehead)
    n = sum(a * _hair_noise(P, J, bid, s, lam, "edge%d" % k) for k, (lam, a) in enumerate(HAIR_EDGE))
    front = 1.0 - (1.0 - HAIR_EDGE_FRONT) * np.clip(np.cos(th), 0.0, 1.0) ** 2
    near = np.clip(1.0 - np.abs(c) / (0.012 * s), 0.0, 1.0)
    c = c + n * s * front * near
    # ears last, so the noise never brings the hair back onto them: the ellipse of hair_field, scaled
    ey, ez = (P[:, 1] - yc) / s - EAR_C[0], zr - EAR_C[1]
    e = np.sqrt((ey / (EAR_R[0] * HAIR_EAR_SCALE)) ** 2 + (ez / (EAR_R[1] * HAIR_EAR_SCALE)) ** 2)
    lat = np.clip((np.abs(P[:, 0]) / s - 0.058) / 0.010, 0.0, 1.0)
    return np.minimum(c, (e - 1.0) * 0.015 * s + (1.0 - lat) * 0.05 * s)


def _hair_clip_field(P, J, bid, H):
    """crowd r39: the r38 cut line (no clip raise): > 0 above it. The band between it and _hair_cut_field's zero line is
    the clipped stubble."""
    return _hair_cut_field(P, J, bid, H, clip=False)


def _hair_thickness(P, C, J, bid, s):
    """Offset of the shell over the scalp (m): feathered to the scalp at the cut, by zone and tuft (crowd r38)."""
    u = np.clip(C / (0.014 * s), 0.0, 1.0)
    feather = u * u * (3 - 2 * u)
    if not HAIR_R38:
        return 0.0006 + 0.0040 * s * feather     # r37: cropped hair, about 4 mm, feathered to the scalp
    zr, th, _ = _hair_coords(P, J, s)
    zone = HAIR_SIDE_FRAC + (1.0 - HAIR_SIDE_FRAC) * _smooth(HAIR_TOP_ZR[0], HAIR_TOP_ZR[1], zr)
    lam, depth = HAIR_TUFT
    tuft = 1.0 - depth * np.clip(_hair_noise(P, J, bid, s, lam, "tuft"), 0.0, 1.0) * _smooth(HAIR_TOP_ZR[0], HAIR_TOP_ZR[1], zr)
    return 0.0006 + 0.0040 * s * feather * zone * tuft


def _hair_shell(sk, J, V, N, F, Wf, REG, dense=None):
    """Hair as a thin shell over the scalp, clipped at the zero line of hair_field (a smooth
    curve across the triangles, not a staircase of them) and tapered to the scalp at its edge.
    dense (crowd r30, lod0): the base mesh (V, T); the shell is refined onto it (_r30_shell_refine).
    crowd r38: cut at _hair_cut_field and shaped by _hair_thickness (short back and sides, broken edge)."""
    s = sk.H / 1.7
    R = cr.R
    c = _hair_cut_field(V, J, sk.bt["id"], sk.H)
    head = np.isin(REG, [R["skin_head"], R["hair"], R["neck"]])
    sel = np.where(head[F].all(axis=1) & (c[F] > 0).any(axis=1))[0]
    P, Nn, Wd, C, out = [], [], [], [], []
    vmap, emap = {}, {}

    def vo(i):
        if i not in vmap:
            vmap[i] = len(P)
            P.append(V[i])
            Nn.append(N[i])
            Wd.append(Wf[i])
            C.append(c[i])
        return vmap[i]

    def ve(i, j):
        k = (min(i, j), max(i, j))
        if k not in emap:
            t = c[i] / (c[i] - c[j])
            emap[k] = len(P)
            P.append(V[i] + (V[j] - V[i]) * t)
            nn = N[i] + (N[j] - N[i]) * t
            Nn.append(nn / max(np.linalg.norm(nn), 1e-9))
            Wd.append(Wf[i] + (Wf[j] - Wf[i]) * t)
            C.append(0.0)
        return emap[k]

    for t in sel:
        tri = [int(v) for v in F[t]]
        poly = []
        for k in range(3):
            a, b = tri[k], tri[(k + 1) % 3]
            if c[a] >= 0:
                poly.append(vo(a))
            if (c[a] >= 0) != (c[b] >= 0):
                poly.append(ve(a, b))
        for k in range(1, len(poly) - 1):
            out.append((poly[0], poly[k], poly[k + 1]))
    if not out:
        return None
    P, Nn, C = np.array(P), np.array(Nn), np.array(C)
    Wd = np.array(Wd)
    Ns = None
    if dense is not None and R30_SHELL:
        P, Nn, Ns, C, Wd, out = _r30_shell_refine(sk, P, Nn, C, Wd, out, dense)
    thick = _hair_thickness(P, C, J, sk.bt["id"], s)
    hs = _part(P + Nn * thick[:, None], out, Wd, R["hair"])
    if Ns is not None:
        # crowd r30: shading normals of the shell from the head's own round surface (the dense MakeHuman skin), not
        # from the shell's few large faces, blended back to the face normals at the feathered edge
        w = np.clip(C / (0.006 * s), 0.0, 1.0)[:, None]
        n = Ns * w + hs["N"] * (1 - w)
        hs["N"] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return hs


# crowd r30 (QA round 16 W02 "blocky head"; the coordinator's brief: the hair shell under the cap reads as a wedge of
# three or four flat facets). Cause: the shell is cut from main's decimated skin, whose scalp _head_free lets collapse
# first (freedom 1.0 under the hair), so on lod0 a few shell triangles reach 8 to 14 cm (b5: median edge 10.7 mm, p90
# 84 mm, max 144 mm) and lie on chords up to about 3 cm inside the round skull; their vertex normals are near their face
# normals, so each reads as a flat plate. On lod0 only, the shell's longest edges are bisected (conforming: both
# triangles of an inner edge) while the longest is over R30_SHELL_EDGE_M or until R30_SHELL_ADD triangles are added;
# each new vertex goes from the chord's midpoint outwards along the chord's normal onto the dense MakeHuman skin (full
# at a hair field of 6 mm and more, none on the feathered edge, which stays on main's scalp; never inwards); the shell's
# offset directions stay main's, its SHADING normals come from the dense surface. lod1 and lod2 are unchanged. HP_CHAR_SHELL_R30=0 restores main's shell. Estimates:
# the 22 mm edge (about a third of a 3 m view's 6 cm facet; the shell's small triangles at the hair line are 5 to 15 mm)
# and the 300 triangles (the coordinator's limit per body).
R30_SHELL = os.environ.get("HP_CHAR_SHELL_R30") != "0"
R30_SHELL_EDGE_M = 0.022      # m at H 1.7
R30_SHELL_ADD = 300           # triangles per body, lod0
R30_SHELL_REACH_M = 0.035     # m at H 1.7: farthest outward move of a new vertex (the chords lie up to about 3 cm in)


_R30_DENSE = {}


def _r30_dense(dense):
    """BVH and vertex normals of the dense skin (the base's V and triangles T), built once per base."""
    k = id(dense)
    if k not in _R30_DENSE:
        Vd = np.asarray(dense["V"], dtype=np.float64)
        Td = np.asarray(dense["T"], dtype=np.int64).reshape(-1, 3)
        _R30_DENSE[k] = (BVHTree.FromPolygons([tuple(v) for v in Vd], [tuple(int(i) for i in t) for t in Td]),
                         cr.vertex_normals(Vd, Td), Vd, Td)
    return _R30_DENSE[k]


def _r30_onto_dense(dense, p):
    """Nearest point of the dense skin to p and its interpolated vertex normal (barycentric in the hit triangle)."""
    bvh, Nd, Vd, Td = _r30_dense(dense)
    q, fn, fi, _ = bvh.find_nearest(Vector(p))
    if q is None:
        return np.asarray(p, dtype=np.float64), None
    a, b_, c = (Vd[i] for i in Td[fi])
    v0, v1, v2 = b_ - a, c - a, np.asarray(q) - a
    d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-18:
        n = np.asarray(fn)
    else:
        bv = (d11 * d20 - d01 * d21) / den
        bw = (d00 * d21 - d01 * d20) / den
        bu = 1.0 - bv - bw
        n = bu * Nd[Td[fi][0]] + bv * Nd[Td[fi][1]] + bw * Nd[Td[fi][2]]
    return np.asarray(q, dtype=np.float64), n / max(np.linalg.norm(n), 1e-12)


def _r30_shell_refine(sk, P, Nn, C, Wd, tris, dense):
    """Longest-edge bisection of the hair shell (lod0) with the new vertices on the dense skin; see R30_SHELL."""
    s = sk.H / 1.7
    P, Nn, C, Wd = [np.asarray(x, dtype=np.float64) for x in (P, Nn, C, Wd)]
    P, Nn, C, Wd = list(P), list(Nn), list(C), list(Wd)
    T = [tuple(int(i) for i in t) for t in tris]
    emax = R30_SHELL_EDGE_M * s
    n0 = len(T)

    def elen(a, b_):
        return float(np.linalg.norm(P[a] - P[b_]))

    def longest(t):
        es = [(elen(t[k], t[(k + 1) % 3]), k) for k in range(3)]
        return max(es)

    while len(T) - n0 < R30_SHELL_ADD:
        best, bi, bk = 0.0, -1, -1
        for i, t in enumerate(T):
            L, k = longest(t)
            if L > best:
                best, bi, bk = L, i, k
        if best <= emax:
            break
        a, b_ = T[bi][bk], T[bi][(bk + 1) % 3]
        # the other triangle on edge (a, b): bisected too (conforming); it may need its own longest edge first, which
        # the loop reaches by length order (a longer edge is split before)
        mates = [j for j, t in enumerate(T) if j != bi and a in t and b_ in t]
        if len(T) - n0 + 1 + len(mates) > R30_SHELL_ADD:
            break
        m = 0.5 * (P[a] + P[b_])
        cm = 0.5 * (C[a] + C[b_])
        w = float(np.clip(cm / (0.006 * s), 0.0, 1.0))
        nm = 0.5 * (Nn[a] + Nn[b_])
        nm = nm / max(np.linalg.norm(nm), 1e-12)
        # outward only, along the chord's normal: where the dense skin lies under the chord (a hollow, the nape) or no
        # dense skin is met within R30_SHELL_REACH_M, the new vertex stays on the chord, so the refined shell never
        # passes under main's shell. (First build, nearest point instead: b2 lod0 two scalp vertices 2.3 to 2.9 mm out
        # at rest; the nearest dense point can lie sideways, on the ear or the neck.)
        hit = _r30_dense(dense)[0].ray_cast(Vector(m), Vector(nm), R30_SHELL_REACH_M * s) if w > 0 else (None,)
        if hit[0] is not None:
            m = m + (np.asarray(hit[0], dtype=np.float64) - m) * w
        # the offset direction stays the chord's (its shading normal comes from the dense skin below)
        k = len(P)
        P.append(m)
        Nn.append(nm)
        C.append(cm)
        Wd.append(0.5 * (Wd[a] + Wd[b_]))
        new = []
        for j in [bi] + mates:
            t = T[j]
            # keep the winding: replace b by k in one half, a by k in the other
            new.append((j, tuple(k if v == b_ else v for v in t), tuple(k if v == a else v for v in t)))
        for j, t1, t2 in new:
            T[j] = t1
            T.append(t2)
    # every vertex inside the hair takes the dense surface's normal as its SHADING normal (Ns). The offset direction
    # (Nn) of main's vertices is kept: offsetting them along the dense normal moved the shell under main's shell on
    # b2 (second build: two scalp vertices 2.3 to 2.8 mm out at rest, D157 scan)
    Ns = [n.copy() for n in Nn]
    for i in range(len(P)):
        w = float(np.clip(C[i] / (0.006 * s), 0.0, 1.0))
        if w <= 0:
            continue
        _, nq = _r30_onto_dense(dense, P[i])
        if nq is not None:
            n = Nn[i] * (1 - w) + nq * w
            Ns[i] = n / max(np.linalg.norm(n), 1e-12)
    print("r30 shell %s: %d -> %d triangles (edge limit %.1f mm), longest edge left %.1f mm"
          % (sk.bt["id"], n0, len(T), 1000 * emax, 1000 * max(longest(t)[0] for t in T)), flush=True)
    return np.array(P), np.array(Nn), np.array(Ns), np.array(C), np.array(Wd), T


BROW = {"b1": (1.0, 0.0), "b2": (0.8, 0.002), "b3": (1.15, -0.002), "b4": (1.35, -0.003), "b5": (0.9, 0.001)}


def _brows(sk, J, bvh):
    """Eyebrows: a low ridge on the brow line, three rows ray-cast onto the face (hair colour)."""
    s = sk.H / 1.7
    bushy, dz = BROW.get(sk.bt["id"], (1.0, 0.0))
    E = 0.5 * (J["l-eye"].z + J["r-eye"].z)
    V, F = [], []
    for sd in (1.0, -1.0):
        ex = abs(J["l-eye"].x) * sd
        cols = []
        for k in range(7):
            u = k / 6.0
            x = ex - sd * 0.017 * s + sd * 0.040 * s * u
            zc = E + (0.018 + 0.008 * math.sin(math.pi * min(1.0, u * 1.1)) - 0.004 * u) * s + dz * s
            w = (0.0095 - 0.0040 * u) * s * bushy
            col = []
            for dzr, off in ((-0.5, 0.0005), (0.0, (0.0010 * bushy + 0.0004) if HEAD_R15 else (0.0018 * bushy + 0.0006)), (0.5, 0.0005)):
                o = Vector((x, -1.0, zc + dzr * w))
                hit, nrm, _, _ = bvh.ray_cast(o, Vector((0, 1, 0)), 2.0)
                q = (hit + nrm * off) if hit is not None else Vector((x, J["l-eye"].y - 0.02, zc))
                col.append(len(V))
                V.append(tuple(q))
            cols.append(col)
        for k in range(6):
            for r in range(2):
                a, b, c_, d = cols[k][r], cols[k + 1][r], cols[k + 1][r + 1], cols[k][r + 1]
                tri1, tri2 = (a, b, c_), (a, c_, d)
                n = np.cross(np.subtract(V[b], V[a]), np.subtract(V[c_], V[a]))
                if n[1] > 0:     # face forward (-Y)
                    tri1, tri2 = (a, c_, b), (a, d, c_)
                F += [tri1, tri2]
    # crowd r15: the brow ridge in skin; the face texture paints the brow as soft, hair-toned strands
    return _part(V, F, [_dense_w("head")] * len(V), cr.R["skin_head"] if HEAD_R15 else cr.R["hair"])


def _lashes(sk, b):
    L = b["lash"]
    F = []
    for f in L["F"]:
        F.append((f[0], f[1], f[2]))
        if len(f) == 4:
            F.append((f[0], f[2], f[3]))
    F2 = F + [(a, c_, b_) for a, b_, c_ in F]   # both faces (the strips are open sheets)
    # 2026-12-10 (QA round 06: "black bandit-mask eye bands"): the lashes in skin colour, darkened by
    # the socket cavity of the wear field (_wear), a dark lid line rather than hair-black eyeliner
    # crowd r12 (item 2: "the lid line dark"): the upper lash strip in the hair colour (brown to black), a thin dark
    # lid line over the rebuilt eyeball; was skin_head darkened by the cavity term (the QA round 06 "bandit bands"
    # came from the iris colour spread over the whole opening, which char_eyes no longer does)
    # crowd r15 (diagnosis: the hair-coloured strip printed as a hard black ring round the eye at 2-4 m, the
    # "cut-out mask"): the strip is lid skin now (its thickness over the eyeball); the face texture
    # (gen_char_faces.py) paints a soft lash line on it
    reg = cr.R["skin_head"] if HEAD_R15 else (cr.R["hair"] if EYES_REBUILT else cr.R["skin_head"])
    return _part(L["V"], F2, [_dense_w("head")] * len(L["V"]), reg)


def _hull2d(pts):
    pts = sorted(set(map(tuple, np.round(pts, 5))))
    if len(pts) < 3:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def _resample_loop(poly, n):
    poly = np.asarray(poly, dtype=np.float64)
    seg = np.linalg.norm(np.roll(poly, -1, axis=0) - poly, axis=1)
    L = np.concatenate([[0.0], np.cumsum(seg)])
    out = []
    for t in np.linspace(0, L[-1], n, endpoint=False):
        k = min(int(np.searchsorted(L, t, side="right") - 1), len(poly) - 1)
        u = (t - L[k]) / max(seg[k], 1e-9)
        out.append(poly[k] + (poly[(k + 1) % len(poly)] - poly[k]) * u)
    return np.array(out)


def _soles(sk, J, V, Wf, REG, lod):
    """Boot soles and heels (QA round 05: "men in socks"): a welt round each foot at the ground
    and a heel block at the back, so the foot reads as a laced work boot, not a stockinged foot."""
    s = sk.H / 1.7
    parts = []
    for sd in "lr":
        a = J["%s-ankle" % sd]
        side = np.sign(a.x)
        sel = (REG == cr.R["boots"]) & (np.sign(V[:, 0]) == side) & (V[:, 2] < 0.04 * s)
        if sel.sum() < 6:
            continue
        idx = np.where(sel)[0]
        n = 18 if lod == 0 else 10
        ring = _resample_loop(_hull2d(V[idx, :2]), n)
        cen = ring.mean(axis=0)
        rad = ring - cen
        rad /= np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-9)
        heel_y = a.y + 0.012 * s          # behind this (towards +y, his back) the heel block
        kd = KDTree(len(idx))
        for k, i in enumerate(idx):
            kd.insert(Vector(V[i]), k)
        kd.balance()
        Vp, Wd = [], []
        for zfix, out in ((0.0005, 0.0065), (None, 0.0065), (None, -0.004)):
            for p2, rd in zip(ring, rad):
                heel = 1.0 / (1.0 + math.exp(-(p2[1] - heel_y) / (0.006 * s)))
                z = zfix if zfix is not None else (0.011 + 0.015 * heel) * s
                q = Vector((p2[0] + rd[0] * out, p2[1] + rd[1] * out, z))
                _, k, _ = kd.find(q)
                Vp.append(tuple(q))
                Wd.append(Wf[idx[k]])
        F = []
        for r in range(2):
            for k in range(n):
                k2 = (k + 1) % n
                F += [(r * n + k, r * n + k2, (r + 1) * n + k2), (r * n + k, (r + 1) * n + k2, (r + 1) * n + k)]
        Vp = np.array(Vp)
        f0 = F[0]
        nrm = np.cross(Vp[f0[1]] - Vp[f0[0]], Vp[f0[2]] - Vp[f0[0]])
        if np.dot(nrm[:2], Vp[f0[0], :2] - cen) < 0:     # side wall faces outward
            F = [(a_, c_, b_) for a_, b_, c_ in F]
        parts.append(_part(Vp, F, Wd, cr.R["boots"]))
    return parts


# per-body soiling strengths (oil s0, sweat s1, beard s2) for the per-vertex wear the runtime draws
# today; with the atlas textures the frontend takes them per worker from the id (tex.char.atlas.json
# rule). Estimates: the young man (b2) clean-shaven, the heavy older man (b4) and the stocky one (b3)
# with a day's beard, every man's cuffs and knees soiled to a different degree.
SOIL = {"b1": (0.80, 0.7, 0.35), "b2": (0.55, 0.5, 0.0), "b3": (1.00, 0.9, 0.95), "b4": (0.90, 1.0, 0.75),
        "b5": (0.65, 0.6, 0.55)}


def _wear(sk, J, arr):
    """Wear and grime per vertex (1 = clean, down to 0.60 on cloth, 0.70 on the face), stored in COLOR_0.a: the soil field of
    the character atlas (gen_char_textures.py: oil and grease at cuffs, forearms, knees, thigh
    fronts, hems and apron fronts; sweat at collar, underarms and back; wool mottle; fold cavity;
    on the head the beard and stubble zone, the brows and the eye sockets) sampled at each
    vertex's TEXCOORD_2, with this body's strengths (SOIL). The rule is the one proposed to the
    frontend for the textures, here at vertex resolution."""
    import gen_char_textures as gt
    R = cr.R
    soil = gt.soil_small()
    s0, s1, s2 = SOIL.get(sk.bt["id"], SOIL["b1"])
    # crowd r13: the pre-r13 atlas layout (char_uv.RECTS_LEGACY), so the wear is unchanged by the jacket chart
    smp = gt.sample(soil, arr["UV2_LEGACY"] if "UV2_LEGACY" in arr else arr["UV2"])
    oil, sweat, mott, cav = smp[:, 0], smp[:, 1], smp[:, 2], smp[:, 3]
    REG = arr["REG"]
    k = gt.RULE["garment"]
    w = (1 - k["kOil"] * oil * s0) * (1 - k["kSweat"] * sweat * s1) * (1 + k["kMottle"] * (mott - 0.5) * 2) \
        * (1 - 0.5 * k["kCav"] * cav)
    head = np.isin(REG, [R["skin_head"], R["neck"]])
    kh = gt.RULE["head"]
    wh = (1 - kh["kBeard"] * oil * s2) * (1 - kh["kBrow"] * sweat) * (1 - kh["kCav"] * cav)
    # floors (pass 7 runtime renders): at vertex resolution the full rule darkened brows, sockets and
    # stubble into one band across the face and left apron and shirt blotches that read as holes;
    # the vertex wear keeps the face above 0.70 and cloth above 0.60, the atlas carries the detail
    w = np.clip(w, 0.60, 1.0)
    w = np.where(head, np.clip(wh, 0.70, 1.0), w)
    hands = np.isin(REG, [R["skin_hands"], R["forearm_lower"]])
    w = np.where(hands, 1 - 0.30 * oil * s0, w)
    w = np.where(np.isin(REG, [R["eyes"], R["hair"], R["moustache"]]), 1.0, w)
    if LID_MARGIN_WEAR is not None:
        w = _lid_margin(arr, w)
    return np.clip(w, 0.45, 1.0)


# crowd r18 (runtime close view, renders/dev/crowd/r18): the lid margins (the skin that turns in over the eyeball, the
# lower one facing up into the key light) printed as a pale sliver along the eye, an outline. A wet margin under the
# lashes is dark, not lit skin: the skin within LID_MARGIN_R of the eyeball's surface takes LID_MARGIN_WEAR of its
# albedo (the same per-vertex channel as the socket grime). Estimate. HP_CHAR_EYES_R17=1: off.
LID_MARGIN_WEAR = None if os.environ.get("HP_CHAR_EYES_R17") == "1" else 0.55
LID_MARGIN_R = 0.0015


def _lid_margin(arr, w):
    R = cr.R
    V, REG, P = np.asarray(arr["V"]), np.asarray(arr["REG"]), np.asarray(arr["PIECE"])
    body = P == cr.PC["body"]
    scl = body & (REG == R["eyes"])
    skin = body & (REG == R["skin_head"])
    w = w.copy()
    for side in (V[:, 0] > 0, V[:, 0] <= 0):
        if (scl & side).sum() < 4:
            continue
        c, r = ce.fit_sphere(V[scl & side])
        D = V - c
        d = np.linalg.norm(D, axis=1)
        m = skin & side & (d < r + LID_MARGIN_R) & (D[:, 1] < 0)
        w[m] = np.minimum(w[m], LID_MARGIN_WEAR)
    return w


# crowd r13: lod1 640 -> 860 (lod1 was 4,785-4,798 against 4,600 since r09; the near men draw lod0 only,
# crowd.ts nearMan, so the skin of lod1 is decimated harder where it shows least: nowhere at runtime)
EXTRA_RESERVE = {0: 1100, 1: 860, 2: 90}
# crowd r12 (item 2, char_eyes.py): the eyeballs rebuilt as ringed spheres with sharp pupil, iris and limbal edges;
# their triangles come off the skin's decimation target. EYE_RESERVE_FIX: lod0 had b1 13,511 and b5 13,514 against
# the 13,500 budget (the decimation lands a few triangles over its target), 30 more triangles held back.
EYES_REBUILT = True
EYE_RESERVE_FIX = {0: 30, 1: 0, 2: 0}   # hair shell, brows, lashes, soles (see the build log)


# crowd r15 (Part A, heads): HP_CHAR_HEAD_R14=1 builds the r14 head (for before/after renders)
HEAD_R15 = os.environ.get("HP_CHAR_HEAD_R14") != "1"
HEAD_SHARE = {"head": 0.58, "arm": 0.16, "foot": 0.05}
HEAD_FREE_FACTOR = 6.0


def _head_free(sk, J, P, lm):
    """Per-vertex decimation freedom of the head (1 = collapse first, 0 = keep longest): the triangles go to the
    eyes and lids, nose, mouth and ears, little to the scalp under the hair shell or the cap and the nape
    (crowd r15 diagnosis: a uniform collapse spent them evenly over the skull and left the lids and ears flat)."""
    s = sk.H / 1.7
    P = np.asarray(P)
    out = np.full(len(P), 0.45)
    le, re = np.array(J["l-eye"]), np.array(J["r-eye"])
    E = 0.5 * (le + re)
    d_eye = np.minimum(np.linalg.norm(P - le, axis=1), np.linalg.norm(P - re, axis=1))
    front = P[:, 1] < E[1] + 0.02 * s
    # nose and mouth from the landmarks on the skin (r15 follow-up: the mouth joint sits at the nose, so the
    # r15 protection covered the nose twice and left the lips free)
    st = np.asarray(lm["stomion"])
    xc = abs(float(lm["lip_corner_l"][0]))
    out = np.where(front & (np.abs(P[:, 0]) < 0.022 * s) & (P[:, 2] > st[2] + 0.004 * s) & (P[:, 2] < E[2] + 0.01 * s), 0.15, out)
    mo = st + np.array([0.0, 0.0, 0.002 * s])
    out = np.where(front & (np.hypot(P[:, 0] / (xc + 0.008 * s), (P[:, 2] - mo[2]) / (0.016 * s)) < 1.0), 0.12, out)
    out = np.where(d_eye < 0.030 * s, 0.05 + 0.25 * np.clip((d_eye / s - 0.018) / 0.012, 0, 1), out)
    hf = _hair_cut_field(P, J, sk.bt["id"], sk.H)    # crowd r38: the shell's own cut (r37: hair_field)
    ear = (np.abs(P[:, 0]) > 0.060 * s) & (np.abs(P[:, 2] - E[2] + 0.016 * s) < 0.036 * s)
    out = np.where(ear, 0.08, out)
    out = np.where(hf > 0.006 * s, 1.0, out)
    out = np.where(P[:, 2] < J["neck"].z + 0.01 * s, np.maximum(out, 0.8), out)
    return out


def _skin(sk, b, L, lod, target):
    """The bare body that stays visible, clipped along smooth fields and decimated as one mesh;
    the forearm skin below a rolled sleeve is a part of the shirt_rolled piece (shown with it),
    split from the hand along one decimated edge, so there is no crack and no overlap."""
    T = b["T"]
    if lod < 2:
        T = np.concatenate([T, np.array([(f[0], f[k], f[k + 1]) for f in b["ef"] for k in range(1, len(f) - 1)])])
    f = gl.skin_field(b["V"], b["W"], L)
    P, Fp, A = cg.clip(b["V"], T, f, {"W": b["W"], "reg": np.asarray(b["reg"], dtype=np.int64)})
    Wd = A["W"] / np.maximum(A["W"].sum(axis=1, keepdims=True), 1e-12)
    freg = gl.face_label(Fp, A["reg"])
    # the clipped skin is separate pieces (head and neck, two forearms with hands, two feet):
    # each is decimated to its own share, the head half of it (a uniform collapse left the dense
    # MakeHuman hands most of the triangles and the face a few big ones; the hair shell's clip
    # line then ran down the forehead to the nose, 2026-12-10 dev sheet)
    comp = cg.components(Fp, len(P))
    fc = comp[Fp[:, 0]]
    H = sk.H
    share = {"head": 0.52, "arm": 0.17, "foot": 0.07}
    if HEAD_R15:
        # crowd r15: a little more of the skin's share to the head (boots are simple shapes; the hands keep most)
        share = dict(HEAD_SHARE)
    Vs, Ts, Rs, Ws, off = [], [], [], [], 0
    for c in np.unique(fc):
        sel = fc == c
        if sel.sum() < 8:
            continue
        zc = P[np.unique(Fp[sel])][:, 2].mean()
        kind = "head" if zc > 0.80 * H else ("foot" if zc < 0.25 * H else "arm")
        if kind != "head" and sel.sum() < 200:
            continue
        if kind == "foot" and cbt.ON:
            continue          # crowd r33: the foot is not drawn; char_boots builds the boot over it
        Fc = Fp[sel]
        used = np.unique(Fc)
        remap = -np.ones(len(P), dtype=np.int64)
        remap[used] = np.arange(len(used))
        fw = _head_free(sk, b["J"], P[used], L["face"]) if (HEAD_R15 and kind == "head") else None
        v, t, r, w = gl.decimate(P[used], remap[Fc], Wd[used], freg[sel], int(target * share[kind]),
                                 free_w=fw, free_factor=HEAD_FREE_FACTOR)
        Vs.append(v)
        Ts.append(t + off)
        Rs.append(r)
        Ws.append(w)
        off += len(v)
    V, tris, treg, Wf = np.concatenate(Vs), np.concatenate(Ts), np.concatenate(Rs), np.concatenate(Ws)
    N0 = cr.vertex_normals(V, tris)
    # forearm (to FOREARM_SPLIT of elbow->wrist) -> shirt_rolled, region forearm_lower; beyond: hand
    tpc = np.full(len(tris), cr.PC["body"], dtype=np.int64)
    C = V[tris].mean(axis=1)
    Wc = Wf[tris].mean(axis=1)
    for sd, S in (("l", "L"), ("r", "R")):
        af = cg.arm_weight(Wc, S, fore_only=True)
        u = cg.forearm_u(C, L, sd)
        fore = af > 0.5
        tpc[fore & (u < gl.FOREARM_SPLIT)] = cr.PC["shirt_rolled"]
        treg[fore & (u < gl.FOREARM_SPLIT)] = cr.R["forearm_lower"]
        treg[fore & (u >= gl.FOREARM_SPLIT) & (treg == cr.R["forearm_lower"])] = cr.R["skin_hands"]
    # a skin triangle with a cloth region (under the collar, the trouser shin) keeps its colour:
    # it is hidden by the garment over it
    Vs, Fs, Ws, lab = gl.split_labels(V, tris, treg * 64 + tpc, Wf)
    Ns = N0[gl.split_labels.src]
    # the skin that runs on under a collar or a rolled cuff (the overlap that closes the opening)
    # sinks 5 mm, so the low-ease cloth at the opening stays outside it in every pose
    s = sk.H / 1.7
    under = np.clip(cg.neck_field(Vs, L) / (0.008 * s), 0.0, 1.0) * (Vs[:, 2] > L["neck"][2] - 0.10 * s) \
        * (Vs[:, 2] < L["neck"][2] + 0.040 * s)
    for sd, S_ in (("l", "L"), ("r", "R")):
        af = np.clip(cg.arm_weight(Ws, S_, fore_only=True), 0.0, 1.0)
        u = cg.forearm_u(Vs, L, sd)
        under = np.maximum(under, af * np.clip((0.34 - u) / 0.04, 0.0, 1.0))
    Vs = Vs - Ns * (np.where(Vs[:, 2] > L["neck"][2] - 0.10 * s, 0.009, 0.005) * s * under)[:, None]
    return Vs, Ns, Fs, Ws, lab // 64, lab % 64


def _ao_pieces(arr, rays):
    """AO per piece against the bare body and that piece only: the alternative garments of a
    worker are never worn together, so they must not shade each other."""
    V, N, F, P = arr["V"], arr["N"], arr["F"], arr["PIECE"]
    ao = np.ones(len(V))
    fp = P[F[:, 0]]
    body_f = F[fp == cr.PC["body"]]
    for p in np.unique(P):
        sel = F[fp == p]
        Fu = sel if p == cr.PC["body"] else np.concatenate([body_f, sel])
        vids = np.unique(sel)
        a = _ao_at(V, N, Fu, vids, rays)
        ao[vids] = a
    return _face_ao(arr, ao)


# crowd r16 (faces at 0.6 m: "eyes read as outlined", "dark notches below the mouth"): the render_heads diagnosis
# strip shows both in the 22 cm vertex AO, not in the short cavity term (char_cavity; zeroing its eye share left the
# AO view unchanged). Every eyeball vertex next to a lid is half closed, which draws a ring round the visible
# sclera; single face vertices at the lips' crease see into the sealed mouth and go black. The eyeball keeps
# EYE_AO_SHARE of the occlusion; a face vertex darker than the median of its ring neighbours by more than
# FACE_AO_SPECK is raised to that median less the allowance. Estimates.
EYE_AO_SHARE = 0.35
FACE_AO_SPECK = 0.12


def _face_ao(arr, ao):
    body = arr["PIECE"] == cr.PC["body"]
    eye = body & (arr["REG"] == cr.R["eyes"])
    ao = ao.copy()
    ao[eye] = 1.0 - EYE_AO_SHARE * (1.0 - ao[eye])
    face = body & np.isin(arr["REG"], [cr.R["skin_head"]])
    F = arr["F"]
    nb = [set() for _ in range(len(ao))]
    for a, b, c in F[face[F].all(axis=1)]:
        nb[a].update((b, c)); nb[b].update((a, c)); nb[c].update((a, b))
    src = ao.copy()
    raised = 0
    for i in np.where(face)[0]:
        if len(nb[i]) < 3:
            continue
        m = float(np.median(src[list(nb[i])]))
        if src[i] < m - FACE_AO_SPECK:
            ao[i] = m - FACE_AO_SPECK
            raised += 1
    if raised:
        print("face AO: %d specks raised, eyeball occlusion at %.2f" % (raised, EYE_AO_SHARE))
    return ao


def _ao_at(V, N, F, vids, rays, dist=0.22):
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in F])
    rng = np.random.default_rng(7)
    dirs = rng.normal(size=(rays, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    out = np.ones(len(vids))
    for k, i in enumerate(vids):
        nv = Vector(N[i])
        o = Vector(V[i]) + nv * 0.003
        hit = 0
        for d in dirs:
            dv = Vector(d)
            if dv.dot(nv) < 0:
                dv = -dv
            if bvh.ray_cast(o, dv, dist)[0] is not None:
                hit += 1
        out[k] = 1.0 - hit / rays
    return out


# crowd r21 (D117 ruling 1a, step (a)): the shared head part of char_head.py (MakeHuman CC0 head above the cut under
# the jaw, lids that meet separate eyeballs, the skin textures of tex.char.skin.*) on body b1, lod0 only. It is spliced
# into the FINISHED arrays (after the clearance resolve, the atlas texture coordinates and the wear), so every vertex
# outside the head part keeps main's position, normal, weights, AO, wear and atlas coordinates. HP_CHAR_HEAD_R21=0
# builds main's head.
R21_HEAD = os.environ.get("HP_CHAR_HEAD_R21") != "0"
R21_BODIES = ("b1", "b2", "b3", "b4", "b5")    # crowd r21 step (b)
R21_SCALP_UNDER_CAP = CAP_OVER_SCALP      # m: the scalp-to-crown clearance of main's own rule (_headwear_clear)
R21_RIGID_EYE_R0, R21_RIGID_EYE_R1 = 0.030, 0.050    # m at H 1.7 from an eyeball centre
# crowd r23 (QA round 12 W05, "a pale streak across one face", w20 b2; D124 ruling 3). Traced (build/r23/facedump.ts,
# headstretch.ts): no strip of main's old head lies on the face (the only kept pieces in front of the eyes are the
# brow strips above them and the moustache card, which the runtime does not draw with the face tiles); the shards are
# the head part's own nose and upper lip. The rigid-eye rule above made the skin round the eyes head-only while the
# nose and upper lip kept the dense heat weights (head 0.5 to 0.9, neck up to 0.4, chest up to 0.1): bent over the
# work, the face folded along that weight step (b2 at w20's pose: 46 head-part edges stretched over 1.6 x; on main
# 2.4 to 3.3 such edges per posed frame over all clips of the five bodies). The face skin lies on the skull: head
# part vertices in front of the ears (R23_FACE_Y0..Y1 behind the eyeball centres) and above the mouth line
# (R23_FACE_Z0..Z1 about the mouth joint) take the head bone alone, blending back to their own weights over those
# bands (estimates: the jaw and chin below keep a share of the neck, as the cut's seam rule needs). HP_CHAR_R23_FACE=0: off.
R23_FACE_RIGID = os.environ.get("HP_CHAR_R23_FACE") != "0"
R23_FACE_Z0, R23_FACE_Z1 = 0.005, -0.035     # m at H 1.7 about the mouth joint: full above Z0, none below Z1
R23_FACE_Y0, R23_FACE_Y1 = 0.025, 0.055      # m at H 1.7 behind the eyeball centres: full in front of Y0, none behind Y1
R21_SINK_BAND, R21_SINK = 0.040, 0.0008               # m at H 1.7 (estimates)
R21_SKIRT = 0.012                                      # m at H 1.7 (estimate: twice the largest loop gap that is closed)
R21_SNAP_MAX = 0.005                                   # m at H 1.7: the cut loop goes onto main's skin only within this
R21_HAIR_EDGE_KEEP = 0.006                             # m at H 1.7: no scalp pull within this of the hair line
R21_SCALP_UNDER_HAIR = 0.0006             # m: under main's hair shell (its feathered edge is 0.6 mm thick)


# crowd r22 (QA round 12 W02 "dark diamond on the neck", traced: build/r22/posed.ts): the head part's lowest band lies
# under main's kept neck skin in the rest pose, but its weights come from the dense MakeHuman fit while main's neck
# vertices carry main's own weights. Bent over the work the two surfaces drift apart (b5 fasten.brace.bolt.h27.v2:
# up to 10.2 mm at the nape, 27 of 93 band vertices over 2 mm) and a hole opens behind the ear, through which the
# dark inside of the collar shows. Fix: head vertices within R22_SEAM_BAND of the cut take main's skin weights at
# their nearest point on main's kept skin (barycentric), fully within R22_SEAM_NEAR of that surface, blending back
# to their own weights by R22_SEAM_FAR. Estimates (the band of the r21 sink rule; the 4 mm overlap of the r21 seam).
R22_SEAM_WEIGHTS = os.environ.get("HP_CHAR_R22_SEAM") != "0"
R22_SEAM_BAND, R22_SEAM_NEAR, R22_SEAM_FAR = 0.040, 0.004, 0.012     # m at H 1.7


def _r22_seam_weights(sk, out, HV, HW, HR, ks_f, tks, A, n):
    import char_head as chd
    s = sk.H / 1.7
    V = out["V"]
    Wm = np.zeros((len(V), HW.shape[1]))
    np.put_along_axis(Wm, out["J"].astype(np.int64), out["W"], axis=1)
    HW = HW.copy()
    sel = np.where((HR == cr.R["skin_head"]) & ((HV - A) @ n < R22_SEAM_BAND * s))[0]
    done, full = 0, 0
    for i in sel:
        hit = tks.find_nearest(Vector(HV[i]), R22_SEAM_FAR * s)
        if hit[0] is None:
            continue
        a, b_, c = ks_f[hit[2]]
        w3 = chd._bary(np.array(hit[0][:]), V[a], V[b_], V[c])
        wm = w3 @ Wm[[a, b_, c]]
        f = float(np.clip((R22_SEAM_FAR * s - hit[3]) / ((R22_SEAM_FAR - R22_SEAM_NEAR) * s), 0.0, 1.0))
        f = f * f * (3 - 2 * f)
        HW[i] = HW[i] * (1 - f) + wm * f
        done += 1
        full += f >= 0.999
    print("r22 seam weights %s: %d head vertices near the cut take main's neck weights (%d fully)" % (sk.bt["id"], done, full))
    return HW


# crowd r22 (D119 2d, W05: "a pale streak across one face", w20, body b2, fasten.brace.screw.h27.v2 at 5.26 s, seen
# from below at 0.35 to 0.6 m). Traced (build/r22/posed.ts EMERGE=1): main's kept throat skin under the chin lies up to
# 12.5 mm UNDER the head part at rest but carries neck and chest weights; with the head bent forward it comes out
# 11.7 mm through the underside of the jaw, and its pale facets show across the lower face from below. Main's kept
# skin and neck vertices that lie under the head part (deeper than R22_HIDE_NEAR, within R22_HIDE_FAR) take the head
# part's weights at their nearest point on it, so they stay under it in every pose (blend from NEAR to 2 NEAR deep).
R22_HIDE_FOLLOW = os.environ.get("HP_CHAR_R22_HIDE") != "0"
R22_HIDE_NEAR, R22_HIDE_FAR = 0.001, 0.020   # m


def _r22_hidden_follow(sk, out, idx, HV, HF, HW):
    t = BVHTree.FromPolygons([tuple(v) for v in HV], [tuple(int(i) for i in f) for f in HF])
    import char_head as chd
    V = out["V"]
    Wm = np.zeros((len(V), HW.shape[1]))
    np.put_along_axis(Wm, out["J"].astype(np.int64), out["W"], axis=1)
    s = sk.H / 1.7
    hit_n, full, deep = 0, 0, 0.0
    rows = []
    for i in idx:
        loc, nrm, fi, d = t.find_nearest(Vector(V[i]), R22_HIDE_FAR * s)
        if loc is None:
            continue
        f = HF[fi]
        fn = np.cross(HV[f[1]] - HV[f[0]], HV[f[2]] - HV[f[0]])
        fn = fn / max(np.linalg.norm(fn), 1e-12)
        sd = float(np.dot(V[i] - np.array(loc[:]), fn))
        if sd > -R22_HIDE_NEAR * s:
            continue
        w3 = chd._bary(np.array(loc[:]), HV[f[0]], HV[f[1]], HV[f[2]])
        wh = w3 @ HW[list(f)]
        g = float(np.clip((-sd - R22_HIDE_NEAR * s) / (R22_HIDE_NEAR * s), 0.0, 1.0))
        g = g * g * (3 - 2 * g)
        rows.append((i, Wm[i] * (1 - g) + wh * g))
        hit_n += 1
        full += g >= 0.999
        deep = max(deep, -sd)
    if rows:
        J, W = out["J"].copy(), out["W"].copy()
        ii = np.array([r[0] for r in rows])
        Jn, Wn = _top4(np.array([r[1] for r in rows]))
        J[ii] = Jn.astype(J.dtype)
        W[ii] = Wn.astype(W.dtype)
        out = dict(out, J=J, W=W)
    print("r22 hidden follow %s: %d of main's kept skin vertices under the head part take its weights (%d fully; deepest %.1f mm)"
          % (sk.bt["id"], hit_n, full, 1000 * deep))
    return out


# crowd r22 (D119 2a, b2 bare-headed: "mottled stubble at the temple beside the hair shell"). Traced (build/r22/
# shell_diag.ts, surface samples of the shell within 10 mm of the head part): the decimated head part stands above
# main's hair shell in its feathered edge band (the r21 scalp pull stops 6 mm short of the hair line), on b2 4.1 % of
# the samples, b3 6.7 %, b4 3.3 %, b5 2.4 %, b1 0.4 %: there the painted scalp of the shared texture shows through the
# shell. The shell vertices go out along their normal until every sample of their triangles (15 per triangle) lies
# R22_SHELL_CLEAR over the head part (at most R22_SHELL_MAX; estimates: the shell's own edge thickness is 0.6 mm).
R22_SHELL_LIFT = os.environ.get("HP_CHAR_R22_SHELL") != "0"
R22_SHELL_CLEAR, R22_SHELL_MAX = 0.0004, 0.004     # m
# crowd r24 (QA round 13 R111/R112: "pale specks and a crack in the back hair under the cap"; D130 ruling 4). Traced by
# rendering R111 with the character assets of before and after crowd r22: the defect came with r22's assets. The lift
# moved each shell vertex by its own need along its own normal, so the shell's coincident vertices (split at seams)
# moved apart and opened cracks onto the scalp, which r22 paints skin-toned under other bodies' shells. Welded here.
R24_SHELL_WELD = os.environ.get("HP_CHAR_R24_SHELLWELD") != "0"


def _r22_shell_lift(sk, V, N, hs_f, HV, HF):
    V = np.array(V, dtype=np.float64, copy=True)
    t = BVHTree.FromPolygons([tuple(v) for v in HV], [tuple(int(i) for i in f) for f in HF])
    HNf = []
    for f in HF:
        nn = np.cross(HV[f[1]] - HV[f[0]], HV[f[2]] - HV[f[0]])
        HNf.append(nn / max(np.linalg.norm(nn), 1e-12))
    HNf = np.array(HNf)
    Nn = np.asarray(N, dtype=np.float64)
    Nn = Nn / np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-12)
    bw = np.array([(u / 4, v / 4, (4 - u - v) / 4) for u in range(5) for v in range(5 - u)])
    lift = np.zeros(len(V))
    first = None
    # crowd r24: groups of coincident shell vertices (0.01 mm) and their mean normal
    _, grp = np.unique(np.round(V / 1e-5).astype(np.int64), axis=0, return_inverse=True)
    grp = grp.reshape(-1)
    gN = np.zeros((grp.max() + 1, 3))
    np.add.at(gN, grp, Nn)
    gN /= np.maximum(np.linalg.norm(gN, axis=1, keepdims=True), 1e-12)
    for it in range(4):
        need = np.zeros(len(V))
        bad = 0
        for f in hs_f:
            P = bw @ V[f]
            for p in P:
                loc, _, fi, d = t.find_nearest(Vector(p), 0.01)
                if loc is None:
                    continue
                # signed: + the sample is outside the head part (along the head triangle's outward normal)
                sd = float(np.dot(p - np.array(loc[:]), HNf[fi]))
                if sd < R22_SHELL_CLEAR:
                    bad += 1
                    for v_ in f:
                        need[v_] = max(need[v_], R22_SHELL_CLEAR - sd)
        if first is None:
            first = bad
        if not need.any():
            break
        step = np.minimum(need, np.maximum(R22_SHELL_MAX - lift, 0.0))
        if R24_SHELL_WELD:
            # crowd r24: coincident shell vertices (split at UV or normal seams) move together, by the largest need
            # of the group along the group's mean normal; lifted apart they opened the crack of QA round 13
            gmax = np.zeros(len(gN))
            np.maximum.at(gmax, grp, step)
            V += gN[grp] * gmax[grp][:, None]
            step = gmax[grp]
        else:
            V += Nn * step[:, None]
        lift += step
    print("r22 shell lift %s: %d shell samples under %.1f mm of the head part before; %d vertices lifted, most %.2f mm; %d samples left after"
          % (sk.bt["id"], first, 1000 * R22_SHELL_CLEAR, int((lift > 0).sum()), 1000 * lift.max(), bad if need.any() else 0))
    return V


# crowd r27 (D147 item 3; QA round 15 R111/R112, two pale specks under the cap, fourth round open). Traced
# (world/blender/diag_hair_r26.py, diag_hair_r27.py): head-part scalp vertices at the sides of the skull (b4 lod0
# v8524/v8527, head-local x +/-0.067) lie 0.3 mm under main's hair shell at rest and come 3.3 mm out through it when
# posed. They sit inside the shell's edge band (hair field at or below R21_HAIR_EDGE_KEEP), so the r21 pull leaves them,
# and they skin with the head part's own weights while the shell above them skins with main's: bent over the work the
# two surfaces drift apart by more than the clearance. Fix at the cause, for every body (only lod0 carries the head
# part; lod1/lod2 scalp and shell share main's weights): every head-part scalp vertex the shell covers (a ray from it
# outwards along its normal meets the shell's inner side within R27_COVER, or it lies within R27_NEAR of the shell) takes the shell's weights at its nearest point
# on the shell (barycentric), so scalp and hair move as one; one ring of neighbours blends half-way, so the weight step
# does not crease the skin at the hair line. Estimates: R27_COVER covers the shell's 4.6 mm over the scalp plus the r21
# pull; R27_NEAR the shell's feathered edge. Weights alone left a few vertices out (b2 lod0 two already 4.4 mm through
# the shell at rest, others up to 2 mm posed): the covered vertices also sink to R27_SINK under the shell (capped at
# R27_SINK_MAX; skin under hair, not seen), and _r27_final repeats weights and sink on the finished arrays of every LOD
# for all body skin_head vertices (main's kept nape skin as well). 3 mm / 9 mm left b2 lod0 5 vertices out (1.5 mm),
# 5 mm / 6 mm one (2.6 mm) (world/blender/diag_hair_r27.py --cand-main). HP_CHAR_R27_SCALP=0: off.
R27_SCALP_FOLLOW = os.environ.get("HP_CHAR_R27_SCALP") != "0"
R27_COVER, R27_NEAR = 0.012, 0.002     # m at H 1.7
R27_SINK, R27_SINK_MAX = float(os.environ.get("HP_R27_SINK", "0.005")), float(os.environ.get("HP_R27_SINK_MAX", "0.006"))  # m at H 1.7, estimates (env: scans only)
# crowd r28: _r27_final selects covered scalp by geometry, not by which side of a shell triangle the ray meets
# (HP_CHAR_R28_ANY_SIDE=0: the r27 side tests)
R28_ANY_SIDE = os.environ.get("HP_CHAR_R28_ANY_SIDE") != "0"
R28_OUTER_MAX = float(os.environ.get("HP_CHAR_R28_OUTER_MAX", "0.005"))  # m at H 1.7: outer-side hits beyond this are not cover (env: scans only)
R28_OUTER_GAP = float(os.environ.get("HP_CHAR_R28_OUTER_GAP", "0"))  # m at H 1.7 taken as the gap for outer-side hits (<0: the hit distance; env: scans only)


def _r27_scalp_follow(sk, out, hs_f, HV, HF, HW, HR):
    s = sk.H / 1.7
    V = out["V"]
    nb = HW.shape[1]
    Wd = np.zeros((len(V), nb))
    for k in range(out["J"].shape[1]):
        np.add.at(Wd, (np.arange(len(V)), out["J"][:, k]), out["W"][:, k])
    t = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in hs_f])
    HN_ = cr.vertex_normals(HV, HF)
    scalp = np.where(HR == cr.R["skin_head"])[0]
    full, sink = {}, {}
    for i in scalp:
        o = Vector(HV[i])
        nn = Vector(HN_[i]).normalized()
        hit = t.ray_cast(o + nn * 1e-5, nn, R27_COVER * s)
        near = t.find_nearest(o, R27_NEAR * s)
        # covered: the outward ray meets the shell's inner side (its normal against the ray), or the shell is near, or
        # the vertex is already through it (the inward ray meets the shell's outer side within R27_COVER)
        back0 = t.ray_cast(o - nn * 1e-5, -nn, R27_COVER * s)
        # (inside the shell's slab: the outward ray meets its outer side and the inward ray its inner side)
        through = back0[0] is not None and (back0[1].dot(nn) > 0 or (hit[0] is not None and hit[1].dot(nn) > 0))
        if (hit[0] is None or hit[1].dot(nn) >= 0) and near[0] is None and not through:
            continue
        loc, _, fi, _ = t.find_nearest(o, R27_COVER * s)
        if loc is None:
            continue
        f = hs_f[fi]
        a, b_, c = (V[j] for j in f)
        p = np.array(loc[:])
        # barycentric weights of the nearest point
        v0, v1, v2 = b_ - a, c - a, p - a
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01
        if abs(den) < 1e-18:
            bc = np.array([1.0, 0.0, 0.0])
        else:
            y = (d11 * d20 - d01 * d21) / den
            z = (d00 * d21 - d01 * d20) / den
            bc = np.clip(np.array([1.0 - y - z, y, z]), 0.0, 1.0)
            bc /= max(bc.sum(), 1e-12)
        full[int(i)] = bc @ Wd[f]
        # sink: the vertex goes in along its normal until it lies R27_SINK under the shell (a vertex already through
        # the shell at rest, as b2 lod0 v8254 4.4 mm, goes in by that much more); capped at R27_SINK_MAX
        if through:
            gap = -back0[3]
        elif hit[0] is not None and hit[1].dot(nn) < 0:
            gap = hit[3]
        else:
            gap = near[3] if near[0] is not None else None
        if gap is not None:
            d = min(max(0.0, R27_SINK * s - gap), R27_SINK_MAX * s)
            if d > 0:
                sink[int(i)] = d
    W = HW.copy()
    for i, w in full.items():
        W[i] = w
    # one ring of neighbours half-way
    ring = {}
    for t_ in HF:
        for j in range(3):
            a_, b2 = int(t_[j]), int(t_[(j + 1) % 3])
            for x, y_ in ((a_, b2), (b2, a_)):
                if x in full and y_ not in full and HR[y_] == cr.R["skin_head"]:
                    ring.setdefault(y_, []).append(full[x])
    for i, ws in ring.items():
        W[i] = 0.5 * HW[i] + 0.5 * np.mean(ws, axis=0)
    W = W / np.maximum(W.sum(axis=1, keepdims=True), 1e-12)
    dmax = float(np.abs(W - HW).sum(axis=1).max()) if len(full) else 0.0
    # the sink, in place on HV (its neighbours outside the covered set go in half the mean of their covered neighbours)
    rs = {}
    for t_ in HF:
        for j in range(3):
            a_, b2 = int(t_[j]), int(t_[(j + 1) % 3])
            for x, y_ in ((a_, b2), (b2, a_)):
                if x in sink and y_ not in full and HR[y_] == cr.R["skin_head"]:
                    rs.setdefault(y_, []).append(sink[x])
    moves = dict(sink)
    moves.update({i: 0.5 * float(np.mean(v)) for i, v in rs.items()})
    for i, d in moves.items():
        HV[i] = HV[i] - d * HN_[i] / max(np.linalg.norm(HN_[i]), 1e-12)
    print("r27 scalp follow %s: %d head-part scalp vertices under the hair shell take its weights, %d neighbours half-way; "
          "largest weight change %.2f; %d sunk (largest %.1f mm), %d neighbours half" % (
              sk.bt["id"], len(full), len(ring), dmax, len(sink), 1000 * max(sink.values(), default=0.0), len(rs)))
    return W


def _r27_sink(sk, V, N, F, REG, hs):
    """lod1/lod2: main's skin_head vertices the hair shell covers go in along their normal to R27_SINK under it (as the
    sink in _r27_scalp_follow); one ring of neighbours half."""
    s = sk.H / 1.7
    t = BVHTree.FromPolygons([tuple(v) for v in hs["V"]], [tuple(int(i) for i in f) for f in hs["F"]])
    V = V.copy()
    sink = {}
    for i in np.where(REG == cr.R["skin_head"])[0]:
        o = Vector(V[i])
        nn = Vector(N[i]).normalized()
        hit = t.ray_cast(o + nn * 1e-5, nn, R27_COVER * s)
        near = t.find_nearest(o, R27_NEAR * s)
        back = t.ray_cast(o - nn * 1e-5, -nn, R27_COVER * s)
        if back[0] is not None and (back[1].dot(nn) > 0 or (hit[0] is not None and hit[1].dot(nn) > 0)):
            gap = -back[3]          # through the shell, or inside its slab
        elif hit[0] is not None and hit[1].dot(nn) < 0:
            gap = hit[3]
        elif near[0] is not None:
            gap = near[3]
        else:
            continue
        d = min(max(0.0, R27_SINK * s - gap), R27_SINK_MAX * s)
        if d > 0:
            sink[int(i)] = d
    rs = {}
    for t_ in F:
        for j in range(3):
            a_, b_ = int(t_[j]), int(t_[(j + 1) % 3])
            for x, y_ in ((a_, b_), (b_, a_)):
                if x in sink and y_ not in sink and REG[y_] == cr.R["skin_head"]:
                    rs.setdefault(y_, []).append(sink[x])
    moves = dict(sink)
    moves.update({i: 0.5 * float(np.mean(v)) for i, v in rs.items()})
    for i, d in moves.items():
        V[i] = V[i] - d * N[i] / max(np.linalg.norm(N[i]), 1e-12)
    print("r27 sink %s: %d scalp vertices under the hair shell sunk (largest %.1f mm), %d neighbours half"
          % (sk.bt["id"], len(sink), 1000 * max(sink.values(), default=0.0), len(rs)))
    return V


def _r27_final(sk, out, lod):
    """crowd r27, on the finished arrays of every LOD: every body skin_head vertex (main's kept skin and the head part
    alike; b2 lod0 v8262/v8627/v9037, main's skin at the nape, came 3.7 mm through with the head-part pass alone) that
    the hair shell covers (outward ray meets its inner side within R27_COVER, within R27_NEAR of it, or through it /
    inside its slab) takes the shell's weights at its nearest point and sinks to R27_SINK under it (capped)."""
    s = sk.H / 1.7
    V, F, REG, P = out["V"], out["F"], out["REG"], out["PIECE"]
    body = P == cr.PC["body"]
    hf = F[(body & (REG == cr.R["hair"]))[F].all(axis=1)]
    if not len(hf):
        return out
    skinf = F[(body & (REG != cr.R["hair"]))[F].all(axis=1)]
    N = cr.vertex_normals(V, skinf)
    t = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in hf])
    nj = int(out["J"].max()) + 1
    Wd = np.zeros((len(V), nj))
    for k in range(out["J"].shape[1]):
        np.add.at(Wd, (np.arange(len(V)), out["J"][:, k]), out["W"][:, k])
    Wn = Wd.copy()
    V2 = np.array(V, dtype=float)
    nsel, dmax = 0, 0.0
    for i in np.where(body & (REG == cr.R["skin_head"]))[0]:
        o = Vector(V[i])
        nn = Vector(N[i]).normalized()
        if nn.length == 0:
            continue
        hit = t.ray_cast(o + nn * 1e-5, nn, R27_COVER * s)
        back = t.ray_cast(o - nn * 1e-5, -nn, R27_COVER * s)
        near = t.find_nearest(o, R27_NEAR * s)
        if R28_ANY_SIDE:
            # crowd r28: under the shell's rim the outward ray meets the slab's OUTER side (b4 lod0 v8381, v8210,
            # v8987 at the back of the skull, the R111/R112 speck: shell 3.8 to 4.5 mm out, ray to triangle normal
            # cos 0.96 to 1.0), so the side tests below skipped them; they kept their own weights and v8381 came
            # 0.67 mm through at R111's frame. Covered or through by geometry alone: the shell along the skin normal
            # within R27_COVER (inwards: through; else outwards: covered), whichever side its triangle faces.
            if back[0] is not None:
                gap = -back[3]
            elif hit[0] is not None and hit[1].dot(nn) < 0:
                gap = hit[3]
            elif hit[0] is not None and hit[3] <= R28_OUTER_MAX * s:
                # under the rim / inside the slab: the shell's inner side is not above it, so the gap to the outer
                # side does not protect it; full sink
                gap = R28_OUTER_GAP * s if R28_OUTER_GAP >= 0 else hit[3]
            elif near[0] is not None:
                gap = near[3]
            else:
                continue
        elif back[0] is not None and (back[1].dot(nn) > 0 or (hit[0] is not None and hit[1].dot(nn) > 0)):
            gap = -back[3]
        elif hit[0] is not None and hit[1].dot(nn) < 0:
            gap = hit[3]
        elif near[0] is not None:
            gap = near[3]
        else:
            continue
        loc, _, fi, _ = t.find_nearest(o, R27_COVER * s)
        if loc is None:
            continue
        f = hf[fi]
        a, b_, c = (np.asarray(V[j], dtype=float) for j in f)
        p = np.array(loc[:])
        v0, v1, v2 = b_ - a, c - a, p - a
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01
        if abs(den) < 1e-18:
            bc = np.array([1.0, 0.0, 0.0])
        else:
            y = (d11 * d20 - d01 * d21) / den
            z = (d00 * d21 - d01 * d20) / den
            bc = np.clip(np.array([1.0 - y - z, y, z]), 0.0, 1.0)
            bc /= max(bc.sum(), 1e-12)
        Wn[i] = bc @ Wd[f]
        d = min(max(0.0, R27_SINK * s - gap), R27_SINK_MAX * s)
        V2[i] = V2[i] - d * np.asarray(N[i]) / max(np.linalg.norm(N[i]), 1e-12)
        nsel += 1
        dmax = max(dmax, d)
    J4, W4 = _top4(Wn)
    print("r27 final %s lod%d: %d covered skin_head vertices take the shell's weights and sink (largest %.1f mm)"
          % (sk.bt["id"], lod, nsel, 1000 * dmax))
    return dict(out, V=V2.astype(np.asarray(V).dtype), J=J4.astype(out["J"].dtype), W=W4.astype(out["W"].dtype))


def _r21_head(sk, b, out):
    """Replace main's head skin above the char_head cut (skin_head triangles of the skin layer, the eyeballs and the
    lash strips; the brow strips, hair shell, headwear, moustache card, garments and the neck ring below the cut stay)
    with the shared head part and eyeballs. Main's vertices that only the removed triangles used are dropped; the
    others keep their order and every attribute. The new scalp is pulled in under main's caps and hair shell (the
    caps and the shell do not move). The per-vertex cavity of the export (char_cavity) is computed here on main's
    arrays and frozen (CAV), so the new head cannot change it on main's vertices."""
    import char_cavity
    import char_head as chd
    from mathutils.kdtree import KDTree as KD
    R, PC = cr.R, cr.PC
    s = sk.H / 1.7
    cav_main = char_cavity.head_cavity(out)
    V, F = out["V"], out["F"]
    nv = len(V)
    D = chd._local(sk)
    A, n = chd._cut_plane(D)
    above = (V - A) @ n > 0
    body = out["PIECE"] == PC["body"]
    lv = np.asarray(_lashes(sk, b)["V"])
    kd = KD(len(lv))
    for i, p in enumerate(lv):
        kd.insert(Vector(p), i)
    kd.balance()
    lash = np.array([body[i] and kd.find(Vector(V[i]))[2] < 1e-7 for i in range(nv)])
    # main's head skin: face (skin_head), scalp (hair: the skin under the hair shell) and any neck skin above the cut
    skin = body & (out["LAYER"] == 0) & np.isin(out["REG"], [R["skin_head"], R["hair"], R["neck"]])
    eyes = body & (out["REG"] == R["eyes"])
    # crowd r21 fix round ("speckles" at 0.5 m, traced by region read-back in the near material): main's rebuilt
    # eyeballs (char_eyes.eyeballs) carry the pupil and limbal ring as "boots", the iris as "hair" and the catchlight
    # as "apron", not only "eyes"; those discs stayed and showed through the new eyeballs round the iris. All of
    # main's eyeball vertices go: any of those regions within the fitted sphere (+2 mm) of main's sclera
    from char_eyes import fit_sphere
    for sg in (1, -1):
        sc = eyes & (V[:, 0] * sg > 0)
        if sc.sum() < 8:
            continue
        c_, r_ = fit_sphere(V[sc])
        eyes |= body & np.isin(out["REG"], [R["eyes"], R["boots"], R["hair"], R["apron"]]) & \
            (np.linalg.norm(V - c_, axis=1) < r_ + 0.002 * s)
    gone_v = above & (skin | eyes | lash)
    gone_f = gone_v[F].all(axis=1)
    used_before = np.zeros(nv, dtype=bool)
    used_before[F.ravel()] = True
    used_after = np.zeros(nv, dtype=bool)
    used_after[F[~gone_f].ravel()] = True
    drop = used_before & ~used_after
    keep = ~drop
    print("r21 head %s: main triangles removed %d (skin %d, eyes %d, lashes %d), vertices dropped %d; straddling the cut kept %d"
          % (sk.bt["id"], int(gone_f.sum()), int((gone_f & skin[F].all(axis=1)).sum()), int((gone_f & eyes[F].all(axis=1)).sum()),
             int((gone_f & lash[F].all(axis=1)).sum()), int(drop.sum()),
             int(((above & skin)[F].any(axis=1) & ~gone_f & skin[F].all(axis=1)).sum())))
    # the new parts, split where their corner texture coordinates differ
    hp = chd.parts(sk, 0)
    nV, nN, nF, nW, nR, nU = [], [], [], [], [], []
    off = 0
    for p in hp["parts"]:
        if p["kind"] not in ("head", "eye"):
            continue
        Vp, Tp, UVc = p["V"], p["T"], p["UV"]
        Np = p["N"] if "N" in p else cr.vertex_normals(Vp, Tp)
        key, src, uv, Fn = {}, [], [], np.zeros_like(Tp)
        for k, t in enumerate(Tp):
            for j in range(3):
                kk = (int(t[j]), round(float(UVc[k, j, 0]), 6), round(float(UVc[k, j, 1]), 6))
                if kk not in key:
                    key[kk] = len(src)
                    src.append(int(t[j]))
                    uv.append(UVc[k, j])
                Fn[k, j] = key[kk]
        src = np.array(src, dtype=np.int64)
        nV.append(Vp[src])
        nN.append(Np[src])
        nF.append(Fn + off)
        Wq = p["W"][src]
        nW.append(Wq / np.maximum(Wq.sum(axis=1, keepdims=True), 1e-12))
        nR.append(np.full(len(src), p["reg"], dtype=np.int64))
        nU.append(np.array(uv))
        off += len(src)
    HV, HN, HF, HW, HR, HU = (np.concatenate(nV), np.concatenate(nN), np.concatenate(nF), np.concatenate(nW),
                              np.concatenate(nR), np.concatenate(nU))
    # the scalp under main's caps (crown, as _headwear_clear tests it) and under main's hair shell: the head vertex moves
    # in along its normal; the caps and the shell stay
    scalp = HR == R["skin_head"]
    pcs = out["PIECE"]
    tests = []
    for pc in cr.HEAD_PIECES:
        Fh = F[(pcs[F] == PC[pc]).all(axis=1)]
        if len(Fh):
            tests.append((pc, Fh, R21_SCALP_UNDER_CAP * s, True))
    hs_f = F[(body[F] & (out["REG"][F] == R["hair"]) & (out["LAYER"][F] == 1)).all(axis=1)]
    hfield = _hair_cut_field(HV, b["J"], sk.bt["id"], sk.H)    # crowd r38: the shell's own cut (r37: hair_field)
    if len(hs_f):
        tests.append(("hair shell", hs_f, R21_SCALP_UNDER_HAIR, False))
    moved = {}
    stats = {}
    for _ in range(4):
        HN_ = cr.vertex_normals(HV, HF)
        HN_ = np.where(np.linalg.norm(HN_, axis=1, keepdims=True) > 0, HN_, HN)
        push = np.zeros(len(HV))
        for name, Fh, clear, crown in tests:
            cv = np.unique(Fh)
            t = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in Fh])
            lo, hi, c = V[cv][:, 2].min(), V[cv][:, 2].max(), V[cv].mean(axis=0)
            rad = np.max(np.linalg.norm(V[cv][:, :2] - c[:2], axis=1))
            sel = np.where(scalp)[0]
            if not crown:
                # crowd r21 fix round (hairline seam): only well under the hair shell, not at its edge: pulled in at
                # the edge, the forehead left a gap under the shell's feathered edge (a light line, the shell's inside)
                sel = sel[hfield[sel] > R21_HAIR_EDGE_KEEP * s]
            if crown:
                sel = sel[(HV[sel, 2] > lo + CROWN * (hi - lo)) & (np.linalg.norm(HV[sel, :2] - c[:2], axis=1) < rad)]
            for i in sel:
                o, nn = Vector(HV[i]), Vector(HN_[i]).normalized()
                hit = t.ray_cast(o + nn * 1e-4, nn, clear)
                if hit[0] is not None and (crown or hit[1].dot(nn) > 0):
                    need = clear - hit[3]
                else:
                    hit = t.ray_cast(o, -nn, 0.02 * s)
                    # the hair shell is one sheet facing out: only its outer side counts (an inward ray from the temple
                    # otherwise met the shell's far side inside the head)
                    if hit[0] is None or (not crown and hit[1].dot(nn) <= 0):
                        continue
                    need = clear + hit[3]
                stats.setdefault(name, []).append(need)
                if need > 0.004 and os.environ.get("HP_R21_DEBUG") == "1":
                    print("  r21 scalp %s v%d at %s n %s need %.1f mm hit %.1f mm normal.n %.2f" % (name, i, np.round(HV[i], 3), np.round(HN_[i], 2), 1000 * need, 1000 * hit[3], hit[1].dot(nn)))
                if need > push[i]:
                    push[i] = need
        if not (push > 1e-6).any():
            break
        # spread each pull over the neighbouring scalp (a few smoothing passes that never go below the pull itself),
        # so the decimated scalp sinks as a smooth patch instead of single-vertex dents
        dpush = push.copy()
        nbr = [[] for _ in range(len(HV))]
        for t_ in HF:
            for j in range(3):
                nbr[t_[j]].append(t_[(j + 1) % 3])
                nbr[t_[j]].append(t_[(j + 2) % 3])
        for _ in range(6):
            sm = np.array([np.mean(dpush[nb_]) if nb_ else 0.0 for nb_ in nbr])
            dpush = np.where(scalp, np.maximum(push, 0.5 * dpush + 0.5 * sm), 0.0)
        # and the spread never reaches the shell's edge band
        dpush *= np.clip((hfield - R21_HAIR_EDGE_KEEP * s) / (0.003 * s), 0.0, 1.0) if len(hs_f) else 1.0
        HV = HV - HN_ * dpush[:, None]
        for i in np.where(dpush > 1e-6)[0]:
            moved[int(i)] = moved.get(int(i), 0.0) + float(dpush[i])
    for k_, v_ in stats.items():
        print("r21 head %s: scalp under %s: %d tests moved, most %.1f mm" % (sk.bt["id"], k_, len(v_), 1000 * max(v_)))
    if moved:
        print("r21 head %s: %d scalp vertices pulled in under the caps and hair shell, most %.1f mm"
              % (sk.bt["id"], len(moved), 1000 * max(moved.values())))
    # crowd r21 fix round: the skin round the eyes rigid on the head, like the eyeballs (the lids carried ~20 % neck
    # weight: bent over the work, they slid up off the eyeballs, "staring eyes"); full within R21_RIGID_EYE_R0 of an
    # eyeball centre, blending back to the dense weights by R21_RIGID_EYE_R1 (estimates: the brows and cheekbones move
    # with the skull)
    hi = cr.BONE_ORDER.index("head")
    ec = [HV[HR == R["eyes"]][HV[HR == R["eyes"]][:, 0] * sg > 0].mean(axis=0) for sg in (1, -1)]
    de = np.min([np.linalg.norm(HV - e_, axis=1) for e_ in ec], axis=0) / s
    rig = np.clip((R21_RIGID_EYE_R1 - de) / (R21_RIGID_EYE_R1 - R21_RIGID_EYE_R0), 0, 1)
    rig = rig * rig * (3 - 2 * rig)
    ho = np.zeros_like(HW)
    ho[:, hi] = 1.0
    HW = HW * (1 - rig[:, None]) + ho * rig[:, None]
    print("r21 head %s: %d head vertices made rigid on the head round the eyes (%d fully)" % (sk.bt["id"], int((rig > 0).sum()), int((rig >= 0.999).sum())))
    if R23_FACE_RIGID:
        ss = lambda x: np.clip(x, 0.0, 1.0) ** 2 * (3 - 2 * np.clip(x, 0.0, 1.0))
        mz = b["J"]["mouth"].z
        ey = 0.5 * (ec[0][1] + ec[1][1])     # front is -y
        up = ss((HV[:, 2] - (mz + R23_FACE_Z1 * s)) / ((R23_FACE_Z0 - R23_FACE_Z1) * s))
        fr = ss(((ey + R23_FACE_Y1 * s) - HV[:, 1]) / ((R23_FACE_Y1 - R23_FACE_Y0) * s))
        rf = np.where(HR == R["skin_head"], up * fr, 0.0)
        HW = HW * (1 - rf[:, None]) + ho * rf[:, None]
        print("r23 face %s: %d head vertices made rigid on the head above the mouth (%d fully)" % (sk.bt["id"], int((rf > 0).sum()), int((rf >= 0.999).sum())))
    # crowd r21 fix round (neck seam from the side: z-fighting jags where main's straddling neck triangles overlap
    # the head part's lowest band): head vertices within R21_SINK_BAND above the cut that lie within 4 mm of main's
    # kept head and neck skin go R21_SINK under it along their normal, so main's surface is the one seen there
    kept_f0 = F[~gone_f]
    ks_f = kept_f0[(body & (out["LAYER"] == 0) & keep & np.isin(out["REG"], [R["skin_head"], R["hair"], R["neck"]]))[kept_f0].all(axis=1)]
    tks = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in ks_f])
    if R22_SEAM_WEIGHTS:
        HW = _r22_seam_weights(sk, out, HV, HW, HR, ks_f, tks, A, n)
    HNs = cr.vertex_normals(HV, HF)
    sunk = 0
    for i in np.where((HR == R["skin_head"]) & ((HV - A) @ n < R21_SINK_BAND * s))[0]:
        hit = tks.find_nearest(Vector(HV[i]), 0.004 * s)
        if hit[0] is None:
            continue
        off = float(np.dot(HV[i] - np.array(hit[0]), HNs[i]))
        if off > -R21_SINK * s:
            HV[i] = HV[i] - HNs[i] * (off + R21_SINK * s)
            sunk += 1
    print("r21 head %s: %d head vertices near the cut sunk %.1f mm under main's straddling neck skin" % (sk.bt["id"], sunk, 1000 * R21_SINK * s))
    # crowd r21 fix round (neck seam at 0.5 m, side view: a dark crack where the cut loop lay up to 8.9 mm off main's
    # kept skin): the head part's open boundary near the cut goes onto main's kept skin surface, R21_SINK under it
    from collections import Counter as _C
    ecn = _C(tuple(sorted((int(t_[j]), int(t_[(j + 1) % 3])))) for t_ in HF for j in range(3))
    hb = sorted({v_ for e_, c_ in ecn.items() if c_ == 1 for v_ in e_})
    hb = [v_ for v_ in hb if HR[v_] == R["skin_head"] and (HV[v_] - A) @ n < 0.015 * s]
    g0, g1 = [], []
    for i in hb:
        hit = tks.find_nearest(Vector(HV[i]), 0.015 * s)
        if hit[0] is None:
            continue
        if os.environ.get("HP_R21_DEBUG") == "1" and hit[3] > 0.005 * s:
            print("  r21 cut-loop v%d at %s: %.1f mm to main's skin at %s" % (i, np.round(HV[i], 3), 1000 * hit[3], np.round(np.array(hit[0]), 3)))
        if hit[3] > R21_SNAP_MAX * s:
            # at the nape the loop lies up to 12.5 mm inside main's kept neck, which covers it; lifted out there, the
            # strip poked through the hair shell's lower edge (back view at 0.5 m)
            continue
        g0.append(hit[3])
        HV[i] = np.array(hit[0]) - HNs[i] * R21_SINK * s
        g1.append(tks.find_nearest(Vector(HV[i]))[3])
    if g0:
        print("r21 head %s: %d cut-loop vertices put on main's kept skin (within %.0f mm): distance before median %.1f / largest %.1f mm, after largest %.1f mm"
              % (sk.bt["id"], len(g0), 1000 * R21_SNAP_MAX * s, 1000 * np.median(g0), 1000 * max(g0), 1000 * max(g1)))
    # step (b) (b2 at 0.5 m: a dark hole under the ear where the cut loop and main's kept skin did not overlap): a
    # skirt on the cut loop, R21_SKIRT down across the cut plane and R21_SINK under the surface, so the head part
    # always reaches under main's kept neck skin (2 triangles a loop edge; the skirt copies the loop's attributes)
    hbs = set(hb)
    ecd = {}
    for t_ in HF:
        for j in range(3):
            ecd[(int(t_[j]), int(t_[(j + 1) % 3]))] = True
    bedges = [(a_, b_) for (a_, b_) in ecd if (b_, a_) not in ecd and a_ in hbs and b_ in hbs]
    if bedges:
        lv = sorted({v_ for e_ in bedges for v_ in e_})
        nid = {v_: len(HV) + k for k, v_ in enumerate(lv)}
        HNk = cr.vertex_normals(HV, HF)
        # down along the surface (world -z in the vertex's tangent plane; the cut plane's normal tilts back at the
        # nape and took the skirt out through the hair shell there), and under it
        sv = []
        for v_ in lv:
            nk = HNk[v_] / max(np.linalg.norm(HNk[v_]), 1e-9)
            dn = np.array([0.0, 0.0, -1.0]) - nk * (-nk[2])
            dn = dn / max(np.linalg.norm(dn), 1e-9)
            sv.append(HV[v_] + dn * R21_SKIRT * s - nk * 2 * R21_SINK * s)
        sv = np.array(sv)
        HV = np.concatenate([HV, sv])
        HN = np.concatenate([HN, HN[lv]])
        HW = np.concatenate([HW, HW[lv]])
        HR = np.concatenate([HR, HR[lv]])
        HU = np.concatenate([HU, HU[lv]])
        sf = []
        for a_, b_ in bedges:
            sf += [(b_, a_, nid[a_]), (b_, nid[a_], nid[b_])]
        HF = np.concatenate([HF, np.array(sf, dtype=HF.dtype)])
        print("r21 head %s: skirt on the cut loop, %d edges, %d triangles, %.0f mm down" % (sk.bt["id"], len(bedges), len(sf), 1000 * R21_SKIRT * s))
    if R22_HIDE_FOLLOW:
        hid = np.where(body & (out["LAYER"] == 0) & keep & np.isin(out["REG"], [R["skin_head"], R["neck"]]))[0]
        out = _r22_hidden_follow(sk, out, hid, HV, HF, HW)
    if R27_SCALP_FOLLOW and len(hs_f):
        HW = _r27_scalp_follow(sk, out, hs_f, HV, HF, HW, HR)
    Jn, Wn = _top4(HW)
    m = len(HV)
    # the seam: how far the head's cut-loop vertices lie from main's kept skin (no weld: main's vertices do not move)
    kept_skin = body & (out["LAYER"] == 0) & keep & np.isin(out["REG"], [R["skin_head"], R["hair"], R["neck"]])
    ks = np.where(kept_skin)[0]
    gv = V[gone_v & skin]
    print("r21 head %s: removed main head skin bbox %s .. %s; new head bbox %s .. %s" % (sk.bt["id"], np.round(gv.min(0), 3), np.round(gv.max(0), 3), np.round(HV.min(0), 3), np.round(HV.max(0), 3)))
    # the cut loop: boundary vertices of the unsplit head part within 15 mm of the cut plane (the others are the eye
    # openings); their distance to the SURFACE of main's kept head and neck skin
    hpart = [p for p in hp["parts"] if p["kind"] == "head"][0]
    from collections import Counter
    ec = Counter(tuple(sorted((int(t_[j]), int(t_[(j + 1) % 3])))) for t_ in hpart["T"] for j in range(3))
    bvs = sorted({v_ for e_, c_ in ec.items() if c_ == 1 for v_ in e_})
    cut = [v_ for v_ in bvs if (hpart["V"][v_] - A) @ n < 0.015 * s]
    kf = F[~gone_f][kept_skin[F[~gone_f]].all(axis=1)]
    tk = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in kf])
    gaps = np.array([tk.find_nearest(Vector(hpart["V"][v_]))[3] for v_ in cut])
    gap = float(gaps.max())
    print("r21 head %s: cut loop gap to main's kept skin surface: median %.1f mm, 90th %.1f mm" % (sk.bt["id"], 1000 * np.median(gaps), 1000 * np.percentile(gaps, 90)))
    print("r21 head %s: %d triangles, %d vertices (eyes %d triangles); cut loop %d vertices, largest distance to main's kept skin %.1f mm"
          % (sk.bt["id"], len(HF), m, int((HR[HF[:, 0]] == R["eyes"]).sum()), len(cut), 1000 * gap))
    if R22_SHELL_LIFT and len(hs_f):
        out = dict(out, V=_r22_shell_lift(sk, V, out["N"], hs_f, HV, HF))
    # assemble: main's kept vertices in their order, then the head
    remap = -np.ones(nv, dtype=np.int64)
    remap[keep] = np.arange(int(keep.sum()))
    res = {}
    fw_ = gone_v & skin & (out["REG"] == R["skin_head"])
    wear_head = float(np.median(out["WEAR"][fw_])) if fw_.any() else 1.0   # r20 rule: one value, the median of main's face
    new_vals = dict(V=HV, N=cr.vertex_normals(HV, HF), J=Jn, W=Wn, REG=HR, PIECE=np.full(m, PC["body"], dtype=np.int64),
                    LAYER=np.zeros(m, dtype=np.int64), AO=np.ones(m),
                    WEAR=np.where(HR == R["eyes"], 1.0, wear_head))
    for k, v in out.items():
        if k == "F":
            res[k] = np.concatenate([remap[F[~gone_f]], HF + int(keep.sum())])
        elif isinstance(v, np.ndarray) and len(v) == nv and k not in ("REF",):
            if k in new_vals:
                add_ = new_vals[k].astype(v.dtype) if v.dtype != object else new_vals[k]
            elif k in ("UV2", "UV2_LEGACY"):
                add_ = np.zeros((m,) + v.shape[1:], dtype=v.dtype)
            elif k == "UV2_CHART":
                add_ = np.full(m, "skin", dtype=v.dtype if v.dtype.kind == "U" and v.dtype.itemsize >= 16 else object)
            else:
                raise RuntimeError("r21 head: no value for per-vertex array %s" % k)
            res[k] = np.concatenate([v[keep], add_])
        else:
            res[k] = v
    res["HFL"] = np.concatenate([np.zeros(int(keep.sum()), dtype=bool), np.ones(m, dtype=bool)])
    res["HUV"] = np.concatenate([np.zeros((int(keep.sum()), 2)), HU])
    res["CAV"] = np.concatenate([cav_main[keep], np.ones(m)])
    res["R21_KEPT"] = np.where(keep)[0]
    print("r21 head %s lod0: %d triangles (main %d), %d vertices (main %d)" % (sk.bt["id"], len(res["F"]), len(F), len(res["V"]), nv))
    return res


# crowd pass 11: triangles added to a garment's LOD budget (char_garments.BUDGET; kept here so the
# drape cache, keyed by char_garments.py, stays valid). The waistcoat's back at lod0 had a 0.307 m rest
# edge on b3 after the clearance pass of the waistcoat's new weights (mesh check limit 0.30).
LOD_EXTRA = {("waistcoat", 0): 60}


# ------------------------------------------------------------------------------------------------ crowd r38 pieces
# D217 ruling 4 (census S379, world/crowd/costume_mix.json): a leather belt (instead of braces, items 4), the long bib
# apron worn over the jacket (item 3) and steel-rimmed spectacles (item 7). Each its own piece (char_style.PIECES),
# built here from this body's finished garments and joints, skinned like the cloth beneath (belt, apron) or rigid on
# the head (spectacles). Dimensions are estimates.
BELT_W = 0.032       # m: belt height (a strap of about 1 1/4 in)
BELT_DROP = 0.020    # m: belt centre below the trousers' top edge (through the loops)
BELT_OFF = 0.0040    # m: outer face over the trousers
BELT_T = 0.0030      # m: strap thickness (top and bottom rims)
BELT_N = {0: 28, 1: 16, 2: 10}
APRON_COAT_CLEAR = 0.009   # m: the canvas over the jacket (char_resolve then holds it there in the working poses)
APRON_COAT_SMOOTH = 8      # smoothing passes of the push field (no step at the jacket's hem)
SPEC_R = 0.0165      # m: lens rim radius (round steel frames of about 33 mm)
SPEC_WIRE = 0.0009   # m: wire half-thickness
SPEC_GAP = 0.011     # m: lens plane in front of the lids
SPEC_SEG = {0: 12, 1: 8}


def _bary_weights(pts, bvh, V, T, Wd):
    """Dense skin weights at points: barycentric on the nearest triangle of (V, T) with per-vertex dense weights Wd."""
    out = np.zeros((len(pts), Wd.shape[1]))
    for k, p in enumerate(pts):
        q, _, fi, _ = bvh.find_nearest(Vector(p))
        if q is None:
            out[k, cr.BONE_ORDER.index("spine")] = 1.0
            continue
        a, b_, c = (Vector(V[j]) for j in T[fi])
        bc = _bary(q, a, b_, c)
        out[k] = bc[0] * Wd[T[fi][0]] + bc[1] * Wd[T[fi][1]] + bc[2] * Wd[T[fi][2]]
    return out


def _piece_part(V, F, Wd, region, piece, layer=1):
    d = _part(V, F, Wd, region, layer)
    d["PIECE"] = np.full(len(d["V"]), cr.PC[piece], dtype=np.int64)
    return d


def _belt(sk, b, L, tr, lod):
    """A closed strap round the trousers' waist: outer face BELT_OFF over the trousers (rays from outside onto the
    trousers mesh at each angle), top and bottom rims BELT_T deep. Region boots (leather; the boot colour)."""
    s = L["s"]
    V, F = tr["V"], np.asarray(tr["F"])
    tb = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in F])
    zt = float(V[:, 2].max())
    zc = zt - BELT_DROP * s
    band = V[np.abs(V[:, 2] - zc) < 0.03 * s]
    cx, cy = float(band[:, 0].mean()), float(band[:, 1].mean())
    n = BELT_N[lod]
    rows = []
    for z in (zc - 0.5 * BELT_W * s, zc + 0.5 * BELT_W * s):
        outer, inner = [], []
        for k in range(n):
            a = 2 * math.pi * k / n
            d = Vector((math.cos(a), math.sin(a), 0.0))
            hit = tb.ray_cast(Vector((cx, cy, z)) + d * 0.6, -d, 0.6)[0]
            r = (Vector(hit) - Vector((cx, cy, z))).length if hit is not None else 0.16 * s
            outer.append((cx + d.x * (r + BELT_OFF), cy + d.y * (r + BELT_OFF), z))
            inner.append((cx + d.x * (r + BELT_OFF - BELT_T), cy + d.y * (r + BELT_OFF - BELT_T), z))
        rows.append((outer, inner))
    (ob, ib), (ot, it) = rows
    P = np.array(ob + ot + ib + it)
    OB, OT, IB, IT = 0, n, 2 * n, 3 * n
    tris = []
    for k in range(n):
        k1 = (k + 1) % n
        tris += [(OB + k, OB + k1, OT + k1), (OB + k, OT + k1, OT + k)]       # outer face
        tris += [(OT + k, OT + k1, IT + k1), (OT + k, IT + k1, IT + k)]       # top rim
        tris += [(IB + k, IB + k1, OB + k1), (IB + k, OB + k1, OB + k)]       # bottom rim
    bt = np.asarray(b["T"])
    bvh = BVHTree.FromPolygons([tuple(v) for v in b["V"]], [tuple(int(i) for i in f) for f in bt])
    Wd = _bary_weights(P, bvh, b["V"], bt, np.asarray(b["W"]))
    return _piece_part(P, tris, Wd, cr.R["boots"], "belt")


def _apron_over_jacket(sk, b, apron, jacket):
    """The long bib apron (with its straps) worn over the jacket: every vertex pushed along the body normal until it
    lies APRON_COAT_CLEAR outside the jacket there (a ray from the body surface onto the jacket), the push field smoothed
    over the apron so the canvas has no step at the jacket's hem, never below the needed push. Same triangles, weights
    and regions as apron_long; piece apron_long_coat."""
    V = apron["V"].astype(np.float64).copy()
    F = np.asarray(apron["F"])
    bt = np.asarray(b["T"])
    bvh = BVHTree.FromPolygons([tuple(v) for v in b["V"]], [tuple(int(i) for i in f) for f in bt])
    jb = BVHTree.FromPolygons([tuple(v) for v in jacket["V"]], [tuple(int(i) for i in f) for f in np.asarray(jacket["F"])])
    need = np.zeros(len(V))
    nrm = np.zeros((len(V), 3))
    for i, v in enumerate(V):
        q, n, _, _ = bvh.find_nearest(Vector(v))
        if q is None:
            continue
        nrm[i] = n
        ha = (Vector(v) - q).dot(n)
        hit = jb.ray_cast(q + n * 0.001, n, 0.09)
        if hit[0] is not None:
            hj = (hit[0] - q).dot(n)
            need[i] = max(0.0, hj + APRON_COAT_CLEAR - ha)
    nb = _adjacency(len(V), F)
    push = need.copy()
    for _ in range(APRON_COAT_SMOOTH):
        push = np.maximum(need, _smooth_scalar(push, nb, 1))
    V = V + nrm * push[:, None]
    out = dict(apron)
    out["V"] = V
    out["N"] = cr.vertex_normals(V, F)
    out["PIECE"] = np.full(len(V), cr.PC["apron_long_coat"], dtype=np.int64)
    print("apron_long_coat %s: %d vertices pushed (max %.1f mm)" % (sk.bt["id"], int((need > 0).sum()), 1000 * float(push.max())))
    return out


def _tube(P, rr, sides, closed):
    """A thin tube along the polyline P (n, 3): `sides`-gon cross-section of radius rr. Returns V, F."""
    P = np.asarray(P, dtype=np.float64)
    n = len(P)
    V, F = [], []
    for k in range(n):
        a, c = P[(k - 1) % n if closed or k > 0 else k], P[(k + 1) % n if closed or k < n - 1 else k]
        t = c - a
        t /= max(np.linalg.norm(t), 1e-9)
        up = np.array([0.0, 0.0, 1.0]) if abs(t[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
        u = np.cross(t, up)
        u /= max(np.linalg.norm(u), 1e-9)
        w = np.cross(t, u)
        for j in range(sides):
            ang = 2 * math.pi * j / sides
            V.append(P[k] + rr * (math.cos(ang) * u + math.sin(ang) * w))
    segs = n if closed else n - 1
    for k in range(segs):
        k1 = (k + 1) % n
        for j in range(sides):
            j1 = (j + 1) % sides
            a, b_, c, d = k * sides + j, k * sides + j1, k1 * sides + j1, k1 * sides + j
            F += [(a, b_, c), (a, c, d)]
    return np.array(V), np.array(F, dtype=np.int64)


def _spectacles(sk, b, lod):
    """Round steel spectacles: two rims SPEC_GAP in front of the lids at the eye joints, a bridge over the nose and the
    temples back along the side of the head to above the ear. Rigid on the head; region boots (dark steel). None at
    lod 2 (under a pixel)."""
    if lod not in SPEC_SEG:
        return None
    J = b["J"]
    el, er = Vector(J["l-eye"]), Vector(J["r-eye"])
    bvh = BVHTree.FromPolygons([tuple(v) for v in b["V"]], [tuple(int(i) for i in f) for f in np.asarray(b["T"])])
    n = SPEC_SEG[lod]
    sides = 4 if lod == 0 else 3
    parts_V, parts_F = [], []

    def add(Vt, Ft):
        off = sum(len(x) for x in parts_V)
        parts_V.append(Vt)
        parts_F.append(Ft + off)
    fronts = []
    for e in (el, er):
        hit = bvh.ray_cast(e + Vector((0, -0.25, 0)), Vector((0, 1, 0)), 0.5)[0]
        fronts.append((hit.y if hit is not None else e.y - 0.012) - SPEC_GAP)
    yl = min(fronts)
    ring_pts = {}
    for side, e in (("l", el), ("r", er)):
        pts = [(e.x + SPEC_R * math.cos(2 * math.pi * k / n), yl, e.z + 0.0015 + SPEC_R * 0.86 * math.sin(2 * math.pi * k / n))
               for k in range(n)]
        ring_pts[side] = pts
        add(*_tube(pts, SPEC_WIRE, sides, True))
    # bridge: inner rim points, arched over the nose
    xi = sorted([el.x, er.x])
    zb = 0.5 * (el.z + er.z) + 0.004
    nose = bvh.ray_cast(Vector((0.0, -0.25, zb)), Vector((0, 1, 0)), 0.5)[0]
    yb = min(yl, (nose.y if nose is not None else yl) - 0.003)
    bridge = [(xi[0] + SPEC_R, yl, zb), (0.5 * (xi[0] + xi[1]), yb, zb + 0.003), (xi[1] - SPEC_R, yl, zb)]
    add(*_tube(bridge, SPEC_WIRE, sides, False))
    # temples: from each rim's outer edge back along the head side (rays from outside), to above the ear
    for e in (el, er):
        sg = 1.0 if e.x > 0 else -1.0
        x0 = e.x + sg * SPEC_R
        pts = [(x0, yl, e.z + 0.0015)]
        for t in np.linspace(0.15, 1.0, 5):
            y = yl + t * 0.095 * sk.H / 1.7
            hit = bvh.ray_cast(Vector((sg * 0.3, y, e.z + 0.002)), Vector((-sg, 0, 0)), 0.6)[0]
            x = (hit.x + sg * 0.004) if hit is not None else x0
            pts.append((sg * max(sg * x, sg * x0), y, e.z + 0.002 - 0.004 * t * t))
        add(*_tube(pts, SPEC_WIRE, sides, False))
    V = np.concatenate(parts_V)
    F = np.concatenate(parts_F)
    return _piece_part(V, F, [_dense_w("head")] * len(V), cr.R["boots"], "spectacles", layer=2)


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
    pcs = _pieces(sk, lod, tmp_V, np.array(tris), head, Wbody=b["W"])
    # garments: each its own mesh (char_garments.py, char_garment_lod.py)
    G = cg.build(sk, b, cg.working_poses(sk))
    L = cg.landmarks(sk, b)
    garments = []
    facing_extra = 0   # crowd r39: triangles the waistcoat's matched facings add (char_garment_lod FACING_MATCH)
    for gid in cg.GARMENTS:
        if gid == "braces":
            g = gl.braces(G, b, L, lod)
        else:
            g = gl.garment_lod(gid, G[gid], lod, L, cg.BUDGET[gid][lod] + LOD_EXTRA.get((gid, lod), 0))
            g.pop("surface_tris", None)
            facing_extra += int(g.pop("facing_extra", 0))
            if gid.startswith("apron"):
                g = gl.merge([g, gl.apron_straps(gid, G, G[gid], b, L, lod)])
        garments.append(g)
        print("garment %s lod%d %s: %d triangles" % (sk.bt["id"], lod, gid, len(g["F"])))
    # crowd r38 (D217 ruling 4): belt, long apron over the jacket, spectacles
    gby = {gid: g for gid, g in zip(cg.GARMENTS, garments)}
    if R38_PIECES:
        # the 4 cm belt band is not read at far range (lod2 is the far crowd mesh): left out there, as the
        # spectacles are, to keep the far mesh near its 1.5k budget (world_scene.md sec.6; b1 smoke 1,607)
        if lod < 2:
            garments.append(_belt(sk, b, L, gby["trousers"], lod))
        garments.append(_apron_over_jacket(sk, b, gby["apron_long"], gby["jacket"]))
        sp = _spectacles(sk, b, lod)
        if sp is not None:
            garments.append(sp)
        for g in garments[len(cg.GARMENTS):]:
            print("r38 piece %s lod%d %s: %d triangles" % (sk.bt["id"], lod, cr.PIECES[int(g["PIECE"][0])], len(g["F"])))
    gtris = sum(len(g["F"]) for g in garments)
    # crowd r38 fix (D226 ruling 2: the hands keep their r37 geometry): the r38 pieces (the true bowler mesh, belt, long
    # apron over the jacket, spectacles) are added on top of the budget instead of coming off the skin's decimation
    # target. Taken from it they cut b2's skin from 2,002 to 334 triangles at lod0 and 232 to 156 at lod2, and the near
    # men's hands became flat shards (dev_crowd_r38.md). The lod0 and lod1 budgets are not gated; the far mesh (lod2)
    # grows by the same pieces (measured in the build log "body ... lod2").
    r38_tris = sum(len(g["F"]) for g in garments[len(cg.GARMENTS):])
    _hp = np.asarray(pcs["PIECE"])
    r38_tris += int((_hp[np.asarray(pcs["F"])] == cr.PC["hat_bowler"]).all(axis=1).sum())
    # crowd r39: the matched waistcoat facings likewise, on top of the budget (first build without this: lod0 hand
    # triangles 344-364 against r38's 548-586)
    r38_tris += facing_extra
    # every piece counts: hidden ones are still drawn (masked)
    target = BUDGET[lod] + r38_tris - len(pcs["F"]) - gtris - EXTRA_RESERVE[lod] - EYE_RESERVE_FIX[lod] \
        - (ce.n_tris(lod) if EYES_REBUILT else 0)
    V, N, F, Wf, REG, PCE = _skin(sk, b, L, lod, target)
    print("skin %s lod%d: %d triangles (target %d; headwear %d, garments %d)"
          % (sk.bt["id"], lod, len(F), target, len(pcs["F"]), gtris))
    Jb, Wb = _top4(Wf)
    parts = [dict(V=V, F=F, N=N, J=Jb, W=Wb, REG=REG, PIECE=PCE, LAYER=np.zeros(len(V), dtype=np.int64))]
    hs = _hair_shell(sk, b["J"], V, N, F, Wf, REG, dense=b if lod == 0 else None)
    if hs is not None:
        parts.append(hs)
        if lod > 0 and R27_SCALP_FOLLOW:
            # crowd r27: lod1/lod2 scalp and shell share main's weights; the covered scalp only sinks (lod0's head part
            # does both in _r27_scalp_follow)
            parts[0]["V"] = V = _r27_sink(sk, V, N, F, REG, hs)
    pcs = _headwear_clear(sk, pcs, V, N, F, REG, PCE, hs)
    if lod < 2:
        dense = BVHTree.FromPolygons([tuple(v) for v in b["V"]], [tuple(int(i) for i in f) for f in b["bf"]])
        parts.append(_brows(sk, b["J"], dense))
        parts.append(_lashes(sk, b))
        if EYES_REBUILT:
            eV, eF, eN, eR = ce.eyeballs(b["V"], b["ef"], lod)
            ep = _part(eV, eF, [_dense_w("head")] * len(eV), cr.R["eyes"], layer=0)
            ep["N"], ep["REG"] = eN, eR
            parts.append(ep)
        if not cbt.ON:
            parts += _soles(sk, b["J"], V, Wf, REG, lod)
    if cbt.ON:
        parts += cbt.boots(sk, b, lod, _part)
    parts.append(dict(pcs, LAYER=np.full(len(pcs["V"]), 2, dtype=np.int64)))
    parts += garments
    out = gl.merge(parts)
    if lod == 2:
        out = cr.far_skin(out)   # the far crowd skins with the first FAR_JOINTS joints only
    out["AO"] = _ao_pieces(out, rays=12 if lod < 2 else 6)
    # the whole bare body, never exported: the reference surface of the cloth penetration,
    # footprint and neighbour checks (check_workers.py), now that the shipped skin has no torso
    rv, rt, _, rw = gl.decimate(b["V"], b["T"], b["W"], np.zeros(len(b["T"]), dtype=np.int64),
                                {0: 4000, 1: 2500, 2: 1200}[lod])
    rj, rww = _top4(rw)
    ref = dict(V=rv, F=rt, J=rj, W=rww, N=cr.vertex_normals(rv, rt),
               REG=np.zeros(len(rv), dtype=np.int64), PIECE=np.zeros(len(rv), dtype=np.int64),
               LAYER=np.zeros(len(rv), dtype=np.int64))
    out["REF"] = cr.far_skin(ref) if lod == 2 else ref
    if lod < 2:
        # cloth clearance over the visible skin and the garment beneath, rest and working poses
        # (char_resolve.py); the far crowd (lod2) is not resolved: at its distances 2 mm do not show
        out = cres.resolve_cached(out, sk, lod)
    # texture coordinates of the shared atlas (TEXCOORD_2; char_uv.py): splits seam vertices
    out = cu.apply(out, L, b["J"])
    out["WEAR"] = _wear(sk, b["J"], out)
    if lod == 0 and R21_HEAD and sk.bt["id"] in R21_BODIES:
        # crowd r21 (D117 ruling 1a): the shared head part spliced into the finished arrays; everything else as main
        out = _r21_head(sk, b, out)
    if lod == 0 and os.environ.get("HP_CHAR_COVER") == "1":
        # crowd r15 (Part B): per-vertex mask of the pieces that hide each vertex (char_cover.py); NOT in the
        # shipped build (r15 follow-up: it removed 649 vertex-frames of penetration and left hole pixels), only
        # when HP_CHAR_COVER=1 (world/blender/check_cover_holes.py sets it for its own build); the near men
        # draw lod0 only (world/src/crowd.ts nearMan), so lod1 and the far lod2 carry none
        import char_cover as ccv
        rep = []
        out["COVER"] = ccv.cover_masks(out, sk, cg.working_poses(sk), rep)
        out["COVER"] = ccv.apply_uncover(out, out["COVER"], sk.bt["id"],
                                         os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")))
        for r in rep:
            print("cover %s: %s under %s: %d of %d vertices" % (sk.bt["id"], r["inner"], r["outer"], r["covered"], r["vertices"]))
    if R27_SCALP_FOLLOW:
        out = _r27_final(sk, out, lod)
    print("body %s lod%d: %d triangles (budget %d)" % (sk.bt["id"], lod, len(out["F"]), BUDGET[lod]))
    _LOD[key] = out
    return out
