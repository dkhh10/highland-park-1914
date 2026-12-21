"""Heads and hands of the near workers (crowd r20, D104 rulings 1 and 2), called by char_mh_build.py.

crowd r21 (D117 ruling 1a, step (a)): only the HEAD part and the eyeballs, on all five bodies since step (b) (R21_BODIES in char_mh_build), spliced into
the finished b1 lod0 arrays by char_mh_build._r21_head after everything else is built, so the rest of the asset stays
as main builds it. The hands are built by reference() but not used. Brows stay on the r19 strips (char_mh_build._brows,
painted by the face texture as on main): the brow paint is left out of these albedo tiles. The lid occlusion of the
eye is applied once, on indirect light through the packed AO (runtime share 0.35, the r16 EYE_AO_SHARE rule), and no
longer baked into the eye albedo as well (chief architect's ruling on r21 item 1).

The method of the head prototype (branch head-proto, docs/research/head_proto.md), put into the pipeline:

  1. One topology for every body. The MakeHuman (CC0) base mesh has the same vertices and faces for every body type
     (the fit only moves them). On the reference body REF the head part (the MakeHuman head above a cut under the
     jaw), with the mouth's inside removed, the lips zipped shut and the eye sockets removed, and the left hand part
     (beyond a cut at the wrist) are decimated once; every low vertex is stored as a point on the dense MakeHuman
     surface (a dense vertex, or a dense triangle with barycentric weights and an offset along its normal). Every
     body evaluates those points on its own fitted dense mesh, so all five bodies (and both hands: the right hand is
     the left one mirrored) share one triangle list and one UV layout. The cut loops are kept undecimated, so the
     rest of the skin (the neck ring under the collar and the forearm, still built per body by char_mh_build._skin)
     meets the parts on the same vertices.
  2. One texture set for every body: the reference's dense part is subdivided twice and sculpted by landmark fields
     (lids, nose wing and nasolabial fold, philtrum, lips, mentolabial sulcus, forehead lines; knuckles, finger
     creases, nails, palm creases, tendons) and baked by rays onto the low part's UV layout: a tangent-space normal
     in the runtime's cotangent frame, ambient occlusion and cavity, roughness (one packed RGBA tile). The albedo is
     painted from 3D fields per face variant (four faces, each with and without a moustache: the eight tiles the
     runtime picks from the look row as before), RGB a multiplier on the man's own skin colour and A a mix toward
     his hair colour (brows, moustache, lash margin, stubble, scalp); the eye squares hold absolute eye colours.
  3. Separate eyeballs (rings round the eye axis with a cornea bulge) with UVs in the eye squares.

No new asset: only the CC0 MakeHuman base mesh and its fit, already used for the bodies. Every number below that is
not measured from the meshes is an estimate (stated where it is used). HP_CHAR_HEAD_R19=1 builds the r19 heads.
"""
import json
import math
import os
import struct
import subprocess
import time
import zlib

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import char_eyes as ce
import char_mh as mh
import char_rig as cr

ON = os.environ.get("HP_CHAR_HEAD_R21") != "0"
ON_BODIES = ("b1", "b2", "b3", "b4", "b5")     # crowd r21 step (b): the new head on all five bodies
REF = "b1"
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
TEX_P = 512            # packed tile (normal x, normal y, AO, roughness), px
TEX_A = 512            # albedo tile per variant, px (eight tiles stacked; 256 left the face 78 px wide, r20 dev log)
TEX_BAKE = 512         # bake and paint resolution
EYE_V = 0.125          # glTF v below this: the eye squares (u 0..EYE_V left eye, EYE_V..2 EYE_V right) and the neutral block
NEUTRAL_UV = (2.5 * EYE_V, 0.5 * EYE_V)       # the neutral texel block's centre: no change of colour, flat, AO 1
NEUTRAL_ROUGH = 0.62   # skin roughness where no map applies (the prototype's base skin roughness; estimate)
FACES = 4              # face variants (char_style "face"); tile = face + FACES when he wears the moustache
TILES = 2 * FACES
# low triangle counts of the shared parts (skin only; eyes come on top). lod0: the prototype's 1436 for the head;
# the hand from the r19 arm share (see the build log "hand part"). lod1 about a third (D104 ruling 1). Estimates.
HEAD_TRIS = {0: 1120, 1: 420}
HAND_TRIS = {0: 330, 1: 150}
HAND_U = 0.92          # the wrist cut along elbow -> wrist (char_garments.forearm_u): inside every long cuff (>= 0.94)
EYE_RINGS = {0: (0.0, 9.0, 18.0, 27.0, 33.0, 45.0, 60.0, 75.0, 88.0), 1: (0.0, 14.0, 27.0, 33.0, 55.0, 85.0)}
EYE_SEG = {0: 10, 1: 8}
# crowd r21 fix round: the iris and pupil in millimetres on the eyeball actually built (the MakeHuman eye helper's
# sphere, radius EYE_R_REF = 15.4 mm measured on b1 at H 1.7; the radius scales with stature like the head, so one
# angle serves every body): 11.5 mm iris (adult, 11.5..12 mm), 3.5 mm pupil in daylight (estimates). r20 had 28.6 deg,
# meant for a 12 mm eyeball: a 14.8 mm iris here.
IRIS_MM, PUPIL_MM, EYE_R_REF_MM = 11.5, 3.5, 15.4
IRIS_DEG = math.degrees(math.asin(0.5 * IRIS_MM / EYE_R_REF_MM))       # 21.9
PUPIL_DEG = math.degrees(math.asin(0.5 * PUPIL_MM / EYE_R_REF_MM))     # 6.5
CORNEA_MM = 0.55       # cornea bulge over the eyeball sphere at the pole (estimate)
FADE_CUT = 0.035       # m at H 1.7: the head texture's fade to neutral above the cut (r21 fix round)


def log(*a):
    print("[char_head]", *a, flush=True)


# ------------------------------------------------------------------ small helpers

def _g(d, w):
    return np.exp(-(d / w) ** 2)


def _ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _tri(faces):
    return np.array([(f[0], f[k], f[k + 1]) for f in faces for k in range(1, len(f) - 1)], dtype=np.int64)


def _vnormals(V, T):
    N = np.zeros_like(V)
    c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3):
        np.add.at(N, T[:, k], c)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def _components(T, n):
    par = np.arange(n)

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    for a, b, c in T:
        ra = find(a)
        par[find(b)] = ra
        par[find(c)] = ra
    return np.array([find(i) for i in range(n)])


def _boundary_loops(T):
    cnt = {}
    for a, b, c in T:
        for u, v in ((a, b), (b, c), (c, a)):
            k = (min(u, v), max(u, v))
            cnt[k] = cnt.get(k, 0) + 1
    nb = {}
    for (u, v), n in cnt.items():
        if n == 1:
            nb.setdefault(u, []).append(v)
            nb.setdefault(v, []).append(u)
    seen, loops = set(), []
    for s in nb:
        if s in seen:
            continue
        loop, prev, cur = [s], None, s
        seen.add(s)
        while True:
            nxt = [x for x in nb[cur] if x != prev and x not in seen]
            if not nxt:
                break
            prev, cur = cur, nxt[0]
            loop.append(cur)
            seen.add(cur)
        loops.append(loop)
    return loops


def _polyline_dist(P, Q):
    best = np.full(len(P), 1e9)
    par = np.zeros(len(P))
    seg = np.linalg.norm(np.diff(Q, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)])
    tot = max(cum[-1], 1e-12)
    for k in range(len(Q) - 1):
        a, b = Q[k], Q[k + 1]
        ab = b - a
        L2 = max(ab @ ab, 1e-12)
        t = np.clip((P - a) @ ab / L2, 0, 1)
        d = np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
        m = d < best
        best[m] = d[m]
        par[m] = (cum[k] + t[m] * math.sqrt(L2)) / tot
    return best, par


def _seg_dist(P, a, b):
    ab = b - a
    t = np.clip((P - a) @ ab / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1), t


def _bezier(p0, p1, p2, n=24):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2


def _noise3(P, scale, seed):
    """Smooth value noise (sum of random plane waves), zero mean, about unit amplitude."""
    rng = np.random.default_rng(seed)
    out = np.zeros(len(P))
    for _ in range(12):
        k = rng.normal(size=3)
        k = k / np.linalg.norm(k) * (2 * math.pi / scale) * rng.uniform(0.7, 1.4)
        out += np.sin(P @ k + rng.uniform(0, 2 * math.pi))
    return out / math.sqrt(6)


def _noise3b(P, scale, seed, waves=48, lo=0.55, hi=1.8):
    """crowd r22 (D119 2b, "a regular dot pattern in the cheek stubble at 0.5 m"): _noise3's 12 plane waves of nearly
    one wavelength (0.7 .. 1.4 x scale) interfere into a lattice of dots. Broadband: 48 waves, wavelengths spread
    log-uniform over lo .. hi x scale, amplitude falling with frequency (1/f): an irregular field, zero mean, unit
    standard deviation."""
    rng = np.random.default_rng(seed)
    out = np.zeros(len(P))
    amp2 = 0.0
    for _ in range(waves):
        k = rng.normal(size=3)
        lam = scale * math.exp(rng.uniform(math.log(lo), math.log(hi)))
        a = lam / scale
        k = k / np.linalg.norm(k) * (2 * math.pi / lam)
        out += a * np.sin(P @ k + rng.uniform(0, 2 * math.pi))
        amp2 += 0.5 * a * a
    return out / math.sqrt(amp2)


def _bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11 = v0 @ v0, v0 @ v1, v1 @ v1
    d20, d21 = v2 @ v0, v2 @ v1
    den = max(d00 * d11 - d01 * d01, 1e-30)
    v = (d11 * d20 - d01 * d21) / den
    w = (d00 * d21 - d01 * d20) / den
    bc = np.clip(np.array([1 - v - w, v, w]), 0, 1)
    return bc / max(bc.sum(), 1e-12)


def _link(name, V, T):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in t) for t in T])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _drop(ob):
    me = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(me)


# ------------------------------------------------------------------ the dense MakeHuman surface per body

def _local(sk):
    """The body's fitted MakeHuman vertices in char_mh_build._base's local order (body + eye helper vertices),
    WITHOUT the r18 lid turn and mouth seal (the parts make their own lids and lips), and that order's faces."""
    import char_mh_build as cmb
    b = cmb._base(sk)
    Vc, J = mh.fit(sk.bt["id"], sk.H)
    o = mh.load_obj()
    body_f = o["groups"]["body"]
    eye_f = o["groups"]["helper-l-eye"] + o["groups"]["helper-r-eye"]
    if cmb.LIDS_R18:
        # the r18 lid turn and eyeball inset (char_mh_build._lids), as r19: without it the eyeball stood through
        # the lids round the opening (r20 after-renders: dark glossy blobs beside the painted lid line)
        Vc = cmb._lids(Vc, eye_f, sk.H)
    if LIDS_R21:
        Vc = _r21_lids(Vc, body_f, eye_f, sk.H, sk.bt["id"])
    used = sorted({i for f in body_f + eye_f for i in f})
    V = np.asarray(Vc)[used].astype(np.float64)
    eyes = {}
    for sd, g in (("l", "helper-l-eye"), ("r", "helper-r-eye")):
        ids = sorted({i for f in o["groups"][g] for i in f})
        eyes[sd] = ce.fit_sphere(np.asarray(Vc)[ids])
    return dict(V=V, b=b, J=J, eyes=eyes, E=0.5 * (eyes["l"][0] + eyes["r"][0]), s=sk.H / 1.7, H=sk.H, bid=sk.bt["id"])


# crowd r21 fix round (chief architect: "staring eyes", white all round the iris).
# Measured cause (build/r21/lidmeasure.py, lidw.py): (1) the iris was painted at IRIS_DEG = 28.6 deg, meant for a
# 12 mm eyeball, on the MakeHuman eye helper's sphere of 15.4 mm radius (b1): a 14.8 mm iris; (2) the lids carried
# about 20 % neck weight while the eyeballs are head-only, so with the head bent over the work the lids slid up off the
# eyeball (in the rest pose the opening at the iris column was only -5.8 .. +1.0 mm about the eyeball centre).
# Fixes: the iris and pupil sized in millimetres (IRIS_MM, PUPIL_MM below), the skin round the eyes rigid on the head
# (char_mh_build._r21_head), and the lid margins set against that iris (here). A relaxed adult eye: the upper lid
# margin covers the top 1 to 2 mm of the iris (iris about 11.5 to 12 mm across), the lower lid margin lies at or just
# under the iris's lower edge (the chief architect's statement of the anatomy; clinically MRD1 about 4 to 4.5 mm, MRD2
# about 5 to 5.5 mm). The eyeball looks straight ahead (no eye rotation). Values at H 1.7, scaled with stature: upper
# margin over the iris centre at 5.75 - 1.5 = 4.25 mm above the eyeball centre, lower margin at -5.75 mm. Both lids
# turn about the eyeball centre (the margin slides over the ball), weighted as char_mh_build._lids (full within 1.5 mm
# of the ball, none beyond 8.5 mm) with the split at the opening's middle; the eyeball does not move. The margins are
# measured as the visible part of the ball seen from the front along the iris column (rays along +y), in up to four
# passes. HP_CHAR_LIDS_R21=0: off.
LIDS_R21 = os.environ.get("HP_CHAR_LIDS_R21") != "0"
# fix round measurement: main's rest opening showed the ball from -5.7 to +0.7 mm at the iris column (upper lid 5 mm
# over the iris), yet the posed renders stared: the lids carried ~20 % neck weight and slid off the ball when the head
# bent over the work (fixed by char_mh_build R21_RIGID_EYE_*). At a cover of 1.5 mm the upper margin moved 3.5 mm off
# main's lash line and lid-line registration failed (4.11 mm at the 4.0 mm tolerance); 2.5 mm is the brief's "men
# looking down at work show even less" (one more mm under the relaxed 1 to 2 mm)
LID_UPPER_COVER = 0.0025      # m of the iris under the upper lid
# step (b): b4's rest upper margin lay at the eyeball centre's height (-0.1 mm); lifted 3.4 mm to the cover target,
# its lid line fell 4.4 mm off main's lash line (registration tolerance 4.0 mm, landmarks unchanged). The upper margin
# is lifted at most LID_MAX_LIFT from the fitted rest position (b1 lifted 2.5 mm: lid line 3.45 mm; at 2.9 mm b4 still
# failed, 4.03 mm); a body that reaches it keeps a little more iris under the lid (b4: about 3.4 mm of 11.7, b3 about
# 3 mm, still "looking down at the work")
LID_MAX_LIFT = 0.0025         # m at H 1.7
# crowd r22 (D119 2c, "pale eye rings" at R108): with the margin AT the iris's lower edge the round iris left a white
# crescent under it on every body (11 to 19 mm2 in the iris band, build/r22/eyeopen.ts). The clinical MRD2 quoted
# above (about 5 to 5.5 mm from the pupil centre) puts the margin 0.25 to 0.75 mm over the iris's edge: 0.5 mm.
LID_LOWER_AT = -0.0005        # m: the lower margin this far under the iris's lower edge (negative: over it)


def _visible_ball(Vc, F, c, r, s):
    """z range (relative to c) of the eyeball seen from the front at x = c.x, and the skin faces in the way."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    sel = [f for f in F if np.linalg.norm(Vc[list(f)].mean(axis=0) - c) < r + 0.02]
    t = BVHTree.FromPolygons([tuple(v) for v in Vc], [tuple(int(i) for i in f) for f in sel])
    zs = np.arange(-0.95 * r, 0.95 * r, 0.0001 * s)
    vis = np.zeros(len(zs), dtype=bool)
    for k, z in enumerate(zs):
        ys = c[1] - math.sqrt(r * r - z * z)
        h = t.ray_cast(Vector((c[0], c[1] - 0.1, c[2] + z)), Vector((0, 1, 0)), 0.2)
        vis[k] = h[0] is None or h[0].y > ys - 0.0001
    if not vis.any():
        return None
    k0 = int(np.argmin(np.abs(zs)))
    if not vis[k0]:
        # step (b): on b4 the rest opening closes just under the centre (visible -6.7 .. -0.7 mm): seed the opening
        # at the visible z nearest the centre
        k0 = int(np.where(vis)[0][np.argmin(np.abs(np.where(vis)[0] - k0))])
    a = k0
    while a > 0 and vis[a - 1]:
        a -= 1
    b = k0
    while b < len(zs) - 1 and vis[b + 1]:
        b += 1
    return float(zs[a]), float(zs[b])


def _r21_lids(Vc, body_f, eye_f, H, bid=""):
    import char_mh_build as cmb
    Vc = np.array(Vc, dtype=np.float64, copy=True)
    s = H / 1.7
    eye_v = np.array(sorted({i for f in eye_f for i in f}), dtype=np.int64)
    is_eye = np.zeros(len(Vc), dtype=bool)
    is_eye[eye_v] = True
    E = Vc[eye_v]
    iris_half = 0.5 * IRIS_MM * 0.001 * s
    tu = iris_half - LID_UPPER_COVER * s
    tl = -(iris_half + LID_LOWER_AT * s)
    for side in (E[:, 0] > 0, E[:, 0] <= 0):
        c, r = ce.fit_sphere(E[side])
        first = None
        for it in range(4):
            m = _visible_ball(Vc, body_f, c, r, s)
            if m is None:
                break
            zl, zu = m
            if first is None:
                first = m
                tu_s = min(tu, first[1] + LID_MAX_LIFT * s)
            if abs(zu - tu_s) < 0.0002 * s and abs(zl - tl) < 0.0002 * s:
                break
            R = r + 0.0005 * s
            # positive angle turns a point in front of and above the centre down (char_mh_build._lids)
            du = math.asin(np.clip(zu / R, -1, 1)) - math.asin(np.clip(tu_s / R, -1, 1))
            dl = math.asin(np.clip(zl / R, -1, 1)) - math.asin(np.clip(tl / R, -1, 1))
            zmid = 0.5 * (zu + zl)
            D = Vc - c
            d = np.linalg.norm(D, axis=1)
            w = np.clip((cmb.LID_R1 * s - (d - r)) / ((cmb.LID_R1 - cmb.LID_R0) * s), 0.0, 1.0)
            w = w * w * (3 - 2 * w)
            w = np.where((D[:, 1] < -0.25 * d) & ~is_eye & (np.abs(D[:, 0]) < 1.6 * r), w, 0.0)
            el = (D[:, 2] - zmid) / np.maximum(d, 1e-9)
            up = np.clip(el / 0.15, -1.0, 1.0)
            ang = np.where(up > 0, du * up, -dl * up) * w
            ca, sa = np.cos(ang), np.sin(ang)
            y, z = D[:, 1], D[:, 2]
            Vc[:, 1] = np.where(w > 0, c[1] + y * ca - z * sa, Vc[:, 1])
            Vc[:, 2] = np.where(w > 0, c[2] + y * sa + z * ca, Vc[:, 2])
        m = _visible_ball(Vc, body_f, c, r, s)
        if first is None:
            log("r21 lids %s: no visible eyeball found at the iris column; lids left as fitted" % bid)
        if first is not None and m is not None:
            log("r21 lids %s %s: eyeball r %.1f mm, iris half-height %.2f mm; visible at the iris column %.1f .. %.1f mm -> "
                "%.1f .. %.1f mm (targets %.2f .. %.2f)" % (bid, "l" if c[0] > 0 else "r", 1000 * r, 1000 * iris_half,
                                                           1000 * first[0], 1000 * first[1], 1000 * m[0], 1000 * m[1], 1000 * tl, 1000 * tu_s))
    return Vc


def _cut_plane(D):
    """Under the jaw: through a point under the chin and one at the nape, across x (the prototype's cut, there
    with an overlap band; here the neck ring below it is the body's own skin and meets it on the cut loop)."""
    s, E = D["s"], D["E"]
    A = np.array([0.0, E[1] + 0.010 * s, E[2] - 0.118 * s])
    d = np.array([0.0, E[1] + 0.13 * s, D["J"]["head"].z - 0.010 * s]) - A
    n = np.array([0.0, -d[2], d[1]])
    n /= np.linalg.norm(n)
    return A, (n if n[2] > 0 else -n)


# ------------------------------------------------------------------ head topology (on the reference body)

def _head_topology(D):
    """Dense head triangles (local indices) above the cut, the mouth bag and the eye sockets removed, the lips
    zipped (zipper triangles between the two lip chains), and the landmark index sets the fields need."""
    s, P, E = D["s"], D["V"], D["E"]
    T = _tri(D["b"]["bf"])
    A, n = _cut_plane(D)
    above = (P - A) @ n > 0
    T = T[above[T].all(axis=1)]
    comp = _components(T, len(P))
    T = T[comp[T[:, 0]] == np.bincount(comp[T[:, 0]]).argmax()]
    T_all = T.copy()     # every triangle of the head's MakeHuman faces: char_mh_build._skin leaves them out of its clip
    Nn = _vnormals(P, T)
    mid = (np.abs(P[:, 0]) < 0.002 * s) & (P[:, 2] < E[2] - 0.010 * s) & (P[:, 2] > E[2] - 0.060 * s) & np.isin(np.arange(len(P)), T)
    tip = P[mid][np.argmin(P[mid][:, 1])]
    # the mouth's inside: behind the lips' front surface by more than 3 mm, in the mouth's box (prototype rule)
    zb0, zb1 = tip[2] - 0.050 * s, tip[2] - 0.012 * s
    inT = np.zeros(len(P), dtype=bool)
    inT[np.unique(T)] = True
    box = inT & (np.abs(P[:, 0]) < 0.032 * s) & (P[:, 2] > zb0) & (P[:, 2] < zb1)
    B = 0.0015
    bins = {}
    for i in np.where(box & (Nn[:, 1] < -0.3))[0]:
        k = (int(math.floor(P[i, 0] / B)), int(math.floor(P[i, 2] / B)))
        bins[k] = min(bins.get(k, 9.0), P[i, 1])
    inside = np.zeros(len(P), dtype=bool)
    for i in np.where(box)[0]:
        kx, kz = int(math.floor(P[i, 0] / B)), int(math.floor(P[i, 2] / B))
        c = [bins[(kx + a, kz + b_)] for a in (-1, 0, 1) for b_ in (-1, 0, 1) if (kx + a, kz + b_) in bins]
        if c and P[i, 1] > min(c) + 0.003 * s and Nn[i, 1] > -0.2:
            inside[i] = True
    cand = np.where(inside[T].all(axis=1))[0]
    # the mouth bag: the largest edge-connected set of all-inside triangles
    edge_f = {}
    for fi in cand:
        a, b_, c = T[fi]
        for u, v in ((a, b_), (b_, c), (c, a)):
            edge_f.setdefault((min(u, v), max(u, v)), []).append(fi)
    seen, best = set(), []
    for f0 in cand:
        if f0 in seen:
            continue
        grp, todo = [], [f0]
        seen.add(f0)
        while todo:
            fi = todo.pop()
            grp.append(fi)
            a, b_, c = T[fi]
            for u, v in ((a, b_), (b_, c), (c, a)):
                for g in edge_f[(min(u, v), max(u, v))]:
                    if g not in seen:
                        seen.add(g)
                        todo.append(g)
        if len(grp) > len(best):
            best = grp
    dead = np.zeros(len(T), dtype=bool)
    dead[best] = True
    ineye = np.zeros(len(P), dtype=bool)
    for ec, er in D["eyes"].values():
        ineye |= np.linalg.norm(P - ec, axis=1) < er + 0.0003 * s
    dead |= ineye[T].all(axis=1)
    log("head: mouth bag %d triangles, eye sockets %d" % (len(best), int(dead.sum()) - len(best)))
    T = T[~dead]
    comp = _components(T, len(P))
    T = T[comp[T[:, 0]] == np.bincount(comp[T[:, 0]]).argmax()]
    loops = _boundary_loops(T)
    eye_loops, eye_lock = {}, []
    for sd, (ec, er) in D["eyes"].items():
        pts = []
        for L in loops:
            c = P[L].mean(axis=0)
            if np.linalg.norm(c - ec) < 0.03 * s and abs(c[0] - ec[0]) < 0.015 * s:
                pts += [i for i in L if -(P[i, 1] - ec[1]) / max(np.linalg.norm(P[i] - ec), 1e-9) > 0.3]
                eye_lock += list(L)
        eye_loops[sd] = pts
    mouth = None
    for L in loops:
        c = P[L].mean(axis=0)
        if abs(c[0]) < 0.01 * s and zb0 < c[2] < zb1 and len(L) < 200 and c[1] < E[1] and \
                (mouth is None or c[1] < P[mouth].mean(axis=0)[1]):
            mouth = L
    cut = max((L for L in loops if L is not mouth and P[L].mean(axis=0)[2] < E[2] - 0.05 * s), key=len)
    if mouth is None or not eye_loops["l"] or not eye_loops["r"]:
        raise RuntimeError("head landmarks: mouth %s, eyes %s" % (mouth is not None, [len(v) for v in eye_loops.values()]))
    Pm = P[mouth]
    il, ir = int(np.argmax(Pm[:, 0])), int(np.argmin(Pm[:, 0]))
    m = len(mouth)
    ch1 = [mouth[(il + k) % m] for k in range(((ir - il) % m) + 1)]
    ch2 = [mouth[(il - k) % m] for k in range(((il - ir) % m) + 1)]
    up, lo = (ch1, ch2) if P[ch1][:, 2].mean() > P[ch2][:, 2].mean() else (ch2, ch1)
    zip_t = []
    a, b_ = 0, 0
    while a < len(up) - 1 or b_ < len(lo) - 1:
        if b_ >= len(lo) - 1 or (a < len(up) - 1 and P[up[a + 1], 0] >= P[lo[b_ + 1], 0]):
            t = (up[a], up[a + 1], lo[b_])
            a += 1
        else:
            t = (up[a], lo[b_ + 1], lo[b_])
            b_ += 1
        if len(set(t)) == 3:
            zip_t.append(t)
    zip_t = np.array(zip_t, dtype=np.int64)
    # wind the zipper like its neighbours (facing forward, -Y)
    Z = _zip_positions(P, up, lo, s)
    nz = np.cross(Z[zip_t[:, 1]] - Z[zip_t[:, 0]], Z[zip_t[:, 2]] - Z[zip_t[:, 0]])
    zip_t = np.where((nz[:, 1] > 0)[:, None], zip_t[:, [0, 2, 1]], zip_t)
    T = np.concatenate([T, zip_t])
    log("head: %d dense triangles, cut loop %d vertices, lips zipped with %d triangles, eye margins %d / %d"
        % (len(T), len(cut), len(zip_t), len(eye_loops["l"]), len(eye_loops["r"])))
    return dict(T=T, T_all=T_all, cut=np.array(cut, dtype=np.int64), up=up, lo=lo, eye_loops=eye_loops,
                eye_lock=np.array(sorted(set(eye_lock)), dtype=np.int64))


def _zip_positions(P, up, lo, s):
    """The lips meet on a seam 0.6 mm tall, recessed 0.6 mm, in the middle of the lips' gap (prototype estimates)."""
    P = P.copy()
    xs_u, xs_l = P[up][:, 0], P[lo][:, 0]
    zu = lambda x: np.interp(-x, -xs_u, P[up][:, 2])
    zl = lambda x: np.interp(-x, -xs_l, P[lo][:, 2])
    yu = lambda x: np.interp(-x, -xs_u, P[up][:, 1])
    yl = lambda x: np.interp(-x, -xs_l, P[lo][:, 1])
    Q = P.copy()
    for chain, dz in ((up, 0.0003 * s), (lo, -0.0003 * s)):
        for i in chain[1:-1]:
            x = P[i, 0]
            Q[i] = (x, 0.5 * (yu(x) + yl(x)) + 0.0006 * s, 0.5 * (zu(x) + zl(x)) + dz)
    return Q


def _head_landmarks(D, topo, V):
    """Landmarks of the zipped head of one body (positions V)."""
    s = D["s"]
    up, lo = topo["up"], topo["lo"]
    xs_u, xs_l = D["V"][up][:, 0], D["V"][lo][:, 0]
    st = np.array([0.0, 0.5 * (np.interp(0, -xs_u, D["V"][up][:, 1]) + np.interp(0, -xs_l, D["V"][lo][:, 1])),
                   0.5 * (np.interp(0, -xs_u, D["V"][up][:, 2]) + np.interp(0, -xs_l, D["V"][lo][:, 2]))])
    lm = dict(stomion=st, corner_l=V[up[0]], corner_r=V[up[-1]], seam_x=V[up][:, 0], seam_z=V[up][:, 2])
    E = D["E"]
    T = topo["T"]
    used = np.unique(T)
    P = V[used]
    mid = (np.abs(P[:, 0]) < 0.002 * s) & (P[:, 2] < E[2] - 0.010 * s) & (P[:, 2] > E[2] - 0.060 * s)
    lm["nose_tip"] = P[mid][np.argmin(P[mid][:, 1])]
    for sd in ("l", "r"):
        Pl = V[topo["eye_loops"][sd]]
        lm["eye_loop_" + sd] = Pl
        lm["canthus_in_" + sd] = Pl[int(np.argmin(np.abs(Pl[:, 0])))]
        lm["canthus_out_" + sd] = Pl[int(np.argmax(np.abs(Pl[:, 0])))]
    return lm


# ------------------------------------------------------------------ hand topology (on the reference body)

def _hand_topology(D, L):
    """Dense left-hand triangles beyond the wrist cut, and the mirror map to the right hand."""
    import char_garments as cg
    P, W = D["V"], D["b"]["W"]
    bf = D["b"]["bf"]
    u = cg.forearm_u(P, L, "l")
    af = cg.arm_weight(W, "L", fore_only=True)
    ok = (u >= HAND_U) & (af > 0.5)
    polys = [i for i, f in enumerate(bf) if ok[list(f)].all()]
    TL = _tri([bf[i] for i in polys])
    comp = _components(TL, len(P))
    big = np.bincount(comp[TL[:, 0]]).argmax()
    polys = [i for i in polys if comp[bf[i][0]] == big]
    TL = _tri([bf[i] for i in polys])
    loops = _boundary_loops(TL)
    cut = max(loops, key=len)
    # mirror map on the reference fit (MakeHuman is left-right symmetric; the macro targets are too)
    from mathutils.kdtree import KDTree
    kd = KDTree(len(P))
    for i, p in enumerate(P):
        kd.insert(Vector(p), i)
    kd.balance()
    vl = np.unique(TL)
    mir = {}
    worst = 0.0
    for i in vl:
        q = P[i] * np.array([-1.0, 1.0, 1.0])
        _, j, d = kd.find(Vector(q))
        mir[int(i)] = int(j)
        worst = max(worst, d)
    # the right hand's MakeHuman faces: the faces whose vertex set is a left hand face's, mirrored
    want = {frozenset(mir[int(i)] for i in bf[k]) for k in polys}
    polys_r = [i for i, f in enumerate(bf) if frozenset(int(v) for v in f) in want]
    log("hand: %d dense triangles (left, %d faces; right %d faces), wrist loop %d vertices, mirror map worst %.2f mm"
        % (len(TL), len(polys), len(polys_r), len(cut), 1000 * worst))
    if len(polys_r) != len(polys):
        raise RuntimeError("right hand faces do not mirror the left (%d vs %d)" % (len(polys_r), len(polys)))
    return dict(T=TL, cut=np.array(cut, dtype=np.int64), mirror=mir, TR=_tri([bf[i] for i in polys_r]))


# ------------------------------------------------------------------ decimation of the reference part and its map

def _decimate(V, T, target, protect, lock, factor=10.0, symmetric=False):
    """Collapse decimation to at most `target` triangles: protect 1 keeps longest, 0 collapses first; the `lock`
    vertices (the cut loop) are never moved (checked). Returns low V, T."""
    ob = _link("hp_dense", V, T)
    vg = ob.vertex_groups.new(name="free")
    free = 1.0 - np.clip(protect, 0, 1)
    free[lock] = 0.0
    for i, w in enumerate(free):
        vg.add([int(i)], float(w), "REPLACE")
    lo, hi, best = 0.02, 1.0, None
    for _ in range(20):
        r = 0.5 * (lo + hi)
        m = ob.modifiers.new("dec", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = r
        m.use_collapse_triangulate = True
        m.use_symmetry = symmetric
        m.symmetry_axis = "X"
        m.vertex_group = "free"
        m.vertex_group_factor = factor
        dg = bpy.context.evaluated_depsgraph_get()
        em = ob.evaluated_get(dg).to_mesh()
        em.calc_loop_triangles()
        n = len(em.loop_triangles)
        if n <= target and (best is None or n > best[2]):
            Vo = np.array([v.co[:] for v in em.vertices])
            To = np.array([t.vertices[:] for t in em.loop_triangles], dtype=np.int64)
            best = (Vo, To, n)
        ob.evaluated_get(dg).to_mesh_clear()
        ob.modifiers.remove(m)
        if n > target:
            hi = r
        else:
            lo = r
        if best is not None and target - best[2] <= 2:
            break
    _drop(ob)
    Vo, To, n = best
    # every locked vertex must still be there, unmoved
    from mathutils.kdtree import KDTree
    kd = KDTree(len(Vo))
    for i, p in enumerate(Vo):
        kd.insert(Vector(p), i)
    kd.balance()
    miss = sum(1 for i in lock if kd.find(Vector(V[i]))[2] > 1e-7)
    if miss:
        raise RuntimeError("decimation moved %d of %d locked cut vertices (raise the factor)" % (miss, len(lock)))
    return Vo, To


def _map_low(Vd, Td, Vlow):
    """Each low vertex as a point of the dense surface: (dense vertex) or (dense triangle, barycentrics, offset along
    the dense triangle's interpolated normal, in metres at the reference)."""
    Nd = _vnormals(Vd, Td)
    bvh = BVHTree.FromPolygons([tuple(v) for v in Vd], [tuple(int(i) for i in t) for t in Td])
    from mathutils.kdtree import KDTree
    used = np.unique(Td)
    kd = KDTree(len(used))
    for k, i in enumerate(used):
        kd.insert(Vector(Vd[i]), int(i))
    kd.balance()
    vid = np.full(len(Vlow), -1, dtype=np.int64)
    tri = np.zeros(len(Vlow), dtype=np.int64)
    bc = np.zeros((len(Vlow), 3))
    off = np.zeros(len(Vlow))
    for i, p in enumerate(Vlow):
        _, j, d = kd.find(Vector(p))
        if d < 1e-7:
            vid[i] = j
            continue
        loc, _, fi, _ = bvh.find_nearest(Vector(p))
        a, b, c = Td[fi]
        w = _bary(np.array(loc[:]), Vd[a], Vd[b], Vd[c])
        nn = w @ Nd[[a, b, c]]
        nn /= max(np.linalg.norm(nn), 1e-12)
        tri[i], bc[i], off[i] = fi, w, (p - np.array(loc[:])) @ nn
    return dict(vid=vid, tri=tri, bc=bc, off=off)


def _eval_map(mp, Vd, Td, s_ratio, W=None):
    """Positions (and dense weights) of the low vertices on a body's dense surface."""
    Nd = _vnormals(Vd, Td)
    n = len(mp["vid"])
    out = np.zeros((n, 3))
    Wo = None if W is None else np.zeros((n, W.shape[1]))
    on = mp["vid"] >= 0
    out[on] = Vd[mp["vid"][on]]
    if W is not None:
        Wo[on] = W[mp["vid"][on]]
    k = ~on
    tri = Td[mp["tri"][k]]
    bc = mp["bc"][k]
    out[k] = np.einsum("ij,ijk->ik", bc, Vd[tri])
    nn = np.einsum("ij,ijk->ik", bc, Nd[tri])
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)
    out[k] += nn * (mp["off"][k] * s_ratio)[:, None]
    if W is not None:
        Wo[k] = np.einsum("ij,ijk->ik", bc, W[tri])
    return out, Wo


# ------------------------------------------------------------------ UV unwrap of a reference low part (islands)

def _unwrap(Vl, Tl, cls_of_face, seam_extra=None):
    """Angle-based unwrap with seams between face classes (and seam_extra(fa, fb) -> bool). Returns per-corner UVs
    (m, 3, 2) in metres (texel density 1) and the island id per face."""
    ob = _link("hp_low", Vl, Tl)
    me = ob.data
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    for e in bm.edges:
        lf = e.link_faces
        if len(lf) != 2:
            continue
        a, b = lf[0].index, lf[1].index
        if cls_of_face[a] != cls_of_face[b] or (seam_extra is not None and seam_extra(a, b)):
            e.seam = True
    bm.to_mesh(me)
    bm.free()
    vl = bpy.context.view_layer
    for o in bpy.context.scene.objects:
        o.select_set(o == ob)
    vl.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")
    uvl = me.uv_layers.active.data
    UV = np.zeros((len(me.polygons), 3, 2))
    for p in me.polygons:
        for k, li in enumerate(p.loop_indices):
            UV[p.index, k] = uvl[li].uv[:]
    # polygon order = Tl order (from_pydata keeps it); corners in the given vertex order
    for p in me.polygons:
        assert tuple(p.vertices) == tuple(int(i) for i in Tl[p.index])
    # islands: faces sharing a vertex with the same UV
    nf = len(Tl)
    par = list(range(nf))

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    key = {}
    for f in range(nf):
        for k in range(3):
            kk = (int(Tl[f, k]), round(UV[f, k, 0], 6), round(UV[f, k, 1], 6))
            key.setdefault(kk, []).append(f)
    for fs in key.values():
        for f in fs[1:]:
            par[find(f)] = find(fs[0])
    isl = np.array([find(i) for i in range(nf)])
    # scale each island to metres
    for i in np.unique(isl):
        fs = np.where(isl == i)[0]
        a3 = 0.5 * np.linalg.norm(np.cross(Vl[Tl[fs, 1]] - Vl[Tl[fs, 0]], Vl[Tl[fs, 2]] - Vl[Tl[fs, 0]]), axis=1).sum()
        q = UV[fs]
        a2 = 0.5 * np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 2, 0] - q[:, 0, 0]) * (q[:, 1, 1] - q[:, 0, 1])).sum()
        UV[fs] *= math.sqrt(a3 / max(a2, 1e-12))
    _drop(ob)
    return UV, isl


def _pack(islands, v0=EYE_V, margin_px=4.0):
    """Shelf packing of islands (list of dict(UV (m,3,2) metres, w density)) into u 0..1, glTF v v0..1. Returns the
    per-island packed UVs (glTF convention, v down) and the scale (texture units per metre at density 1)."""
    boxes = []
    for k, isl in enumerate(islands):
        U = isl["UV"].reshape(-1, 2) * isl["w"]
        m = U.mean(axis=0)
        if len(U) > 2:
            _, evec = np.linalg.eigh(np.cov((U - m).T))
            R = evec[:, ::-1].T
        else:
            R = np.eye(2)
        U2 = (U - m) @ R.T
        boxes.append(dict(k=k, U=U2, lo=U2.min(axis=0), hi=U2.max(axis=0)))
    order = sorted(range(len(boxes)), key=lambda i: -(boxes[i]["hi"][1] - boxes[i]["lo"][1]))
    margin = margin_px / TEX_BAKE
    span = 1.0 - v0

    def place(sc):
        x = y = shelf = 0.0
        pos = {}
        for i in order:
            w, h = (boxes[i]["hi"] - boxes[i]["lo"]) * sc
            if x + w + margin > 1.0:
                x, y, shelf = 0.0, y + shelf + margin, 0.0
            pos[i] = (x + margin, y + margin)
            x += w + margin
            shelf = max(shelf, h)
        return pos, y + shelf + 2 * margin
    lo_k, hi_k = 0.0, 100.0
    for _ in range(50):
        k = 0.5 * (lo_k + hi_k)
        if place(k)[1] <= span:
            lo_k = k
        else:
            hi_k = k
    pos, _ = place(lo_k)
    out = []
    for i, b in enumerate(boxes):
        U = (b["U"] - b["lo"]) * lo_k + np.array(pos[i])
        U[:, 1] += v0
        out.append(U.reshape(islands[i]["UV"].shape))
    return out, lo_k


# ------------------------------------------------------------------ eyeballs

def _cornea_lift(theta_deg, s):
    t = np.clip(np.asarray(theta_deg, dtype=np.float64) / (IRIS_DEG + 2.0), 0, 1)
    return CORNEA_MM * 0.001 * s * np.cos(t * np.pi / 2) ** 2


# crowd r22 (D119 2c, QA round 12 "the R001 leading man stares sideways"). Measured (build/r22/eyeopen.ts, rest pose,
# seen from the front): on every body the lid opening is centred 1.7 to 2.5 mm LATERAL of the fitted eyeball centre
# (b1 left eye: x -6.5 .. +11.9 mm), so the iris, on the forward axis, sat in the medial part of the opening with three
# times as much white on the temple side as on the nose side (b1 59 against 18 mm2): turned to the nose, read as a
# sideways stare from three-quarter views. The eyeball is turned out about its centre by EYE_OUT_DEG (the iris centre
# 1.5 mm lateral, about 1 mm medial of the opening's centre, a relaxed eye in primary gaze; estimate).
EYE_OUT_DEG = 5.5


def _eye_frame(c):
    """Forward axis and the two UV axes of the eyeball at centre c, turned out by EYE_OUT_DEG (left eye at +X)."""
    a = math.radians(EYE_OUT_DEG) * (1.0 if c[0] > 0 else -1.0)
    Rz = np.array([[math.cos(a), -math.sin(a), 0.0], [math.sin(a), math.cos(a), 0.0], [0.0, 0.0, 1.0]])
    return Rz @ np.array([0.0, -1.0, 0.0]), Rz @ np.array([1.0, 0.0, 0.0]), np.array([0.0, 0.0, 1.0]), Rz


def eyeball(c, r, s, lod, u0):
    """One eyeball (rings round its forward axis, -Y turned out by EYE_OUT_DEG) with UVs in its eye square at u0."""
    axis, ex, ez, _ = _eye_frame(c)
    seg = EYE_SEG[lod]
    V, UV, F, rows = [], [], [], []
    for th in EYE_RINGS[lod]:
        rr = r + float(_cornea_lift(th, s))
        row = []
        for k in range(1 if th == 0.0 else seg):
            ph = 2 * math.pi * k / seg
            d = axis * math.cos(math.radians(th)) + (ex * math.cos(ph) + ez * math.sin(ph)) * math.sin(math.radians(th))
            p = c + rr * d
            row.append(len(V))
            V.append(p)
            X, Z = (p - c) @ ex, (p - c) @ ez
            UV.append((u0 + (0.5 + 0.5 * X / (r * 1.02)) * EYE_V, (0.5 - 0.5 * Z / (r * 1.02)) * EYE_V))
        rows.append(row)
    for k in range(seg):
        F.append((rows[0][0], rows[1][(k + 1) % seg], rows[1][k]))
    for j in range(1, len(rows) - 1):
        a, b = rows[j], rows[j + 1]
        for k in range(seg):
            k1 = (k + 1) % seg
            F += [(a[k], a[k1], b[k1]), (a[k], b[k1], b[k])]
    V = np.array(V)
    N = (V - c) / np.linalg.norm(V - c, axis=1, keepdims=True)
    F = np.array(F, dtype=np.int64)
    n0 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    flip = (n0 * (V[F[:, 0]] - c)).sum(axis=1) < 0
    F[flip] = F[flip][:, [0, 2, 1]]
    return V, N, np.array(UV), F


def n_eye_tris(lod):
    if lod not in EYE_RINGS:
        return 0
    seg, rings = EYE_SEG[lod], len(EYE_RINGS[lod])
    return 2 * (seg + 2 * seg * (rings - 2))


# ------------------------------------------------------------------ the reference: parts, layout (cached)

_REF = {}


def reference(lod):
    """The shared parts of one LOD (built on REF once per process): head and hand topology, low triangles, maps to
    the dense surface, UV layout. lod0 also carries what the bake needs."""
    if lod in _REF:
        return _REF[lod]
    import char_garments as cg
    t0 = time.time()
    skr = cr.Skeleton(cr.BODY_TYPES[REF])
    D = _local(skr)
    L = cg.landmarks(skr, D["b"])
    s = D["s"]
    ht = _ref_topo("head", D, L)
    hdt = _ref_topo("hand", D, L)
    Vh = _zip_positions(D["V"], ht["up"], ht["lo"], s)
    lm = _head_landmarks(D, ht, Vh)
    import char_face_landmarks as cfl
    lmc = cfl.of_base(skr, D["b"])
    lm["xcorner"] = 0.5 * (abs(float(lmc["lip_corner_l"][0])) + abs(float(lmc["lip_corner_r"][0])))
    # the zipped seam ends ~4 mm inside the mouth's corners (r20 mouth close-ups): carry the seam line on to the
    # landmark corners, at their height relative to the stomion, so the lip paint reaches them
    sx, sz = np.asarray(lm["seam_x"], dtype=np.float64), np.asarray(lm["seam_z"], dtype=np.float64)
    if lm["xcorner"] > np.abs(sx).max() + 1e-4:
        o = np.argsort(-sx)
        z0 = float(np.interp(0.0, -sx[o], sz[o]))
        dzc = 0.5 * (float(lmc["lip_corner_l"][2]) + float(lmc["lip_corner_r"][2])) - float(lmc["stomion"][2])
        sx = np.concatenate([sx, [lm["xcorner"], -lm["xcorner"]]])
        sz = np.concatenate([sz, [z0 + dzc, z0 + dzc]])
        o = np.argsort(-sx)
        lm["seam_x"], lm["seam_z"] = sx[o], sz[o]
    fl = HeadFields(D, lm)
    # ---- head: protect the features, lock the cut
    P = Vh
    pw = _head_protect(P, D, fl)
    # r20 after-renders: the eye openings' borders are locked as well (collapsed, they opened the eyes 3..5 mm
    # wider than the dense lid margin, where the lash and lid paint lie: large dark eyes)
    Vlow, Tlow = _decimate(P, ht["T"], HEAD_TRIS[lod], pw, np.concatenate([ht["cut"], ht["eye_lock"]]), factor=10.0, symmetric=True)
    hmap = _map_low(P, ht["T"], Vlow)
    # unwrap classes: face/front 0, scalp under the hair 1, ears 2 (prototype seams)
    import char_mh_build as cmb
    C = Vlow[Tlow].mean(axis=1)
    hf = cmb.hair_field(C, D["J"], REF, D["H"])
    E = D["E"]
    ear = (np.abs(C[:, 0]) > 0.062 * s) & (np.abs(C[:, 2] - E[2] + 0.014 * s) < 0.036 * s) & \
        (C[:, 1] > E[1] + 0.045 * s) & (C[:, 1] < E[1] + 0.110 * s)
    hcls = np.where(ear, 2, np.where(hf > 0.002 * s, 1, 0))
    back = C[:, 1] > E[1] + 0.07 * s
    side = np.where(C[:, 0] >= 0, 1, -1)
    hUV, hisl = _unwrap(Vlow, Tlow, hcls, lambda a, b: bool(back[a] and back[b] and side[a] != side[b] and hcls[a] != 2))
    # ---- left hand
    Pd = D["V"]
    hpw = _hand_protect(Pd, D, hdt)
    VlowH, TlowH = _decimate(Pd, hdt["T"], HAND_TRIS[lod], hpw, hdt["cut"], factor=6.0)
    kmap = _map_low(Pd, hdt["T"], VlowH)
    # classes: back of the hand 0, palm 1 (seam along the sides of the fingers and the hand)
    Cn = _vnormals(VlowH, TlowH)
    nd = _hand_frame(D, "l")["dorsal"]
    fn = np.cross(VlowH[TlowH[:, 1]] - VlowH[TlowH[:, 0]], VlowH[TlowH[:, 2]] - VlowH[TlowH[:, 0]])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    kcls = np.where(fn @ nd >= 0.0, 0, 1)
    kUV, kisl = _unwrap(VlowH, TlowH, kcls)
    # ---- one layout: head islands (face 1.0, scalp 0.3, ears 0.6) and hand islands (0.45); texel density per class
    # relative to the face (estimates: the scalp is under hair or a cap, the hand is seen smaller than the face)
    islands, owners = [], []
    for i in np.unique(hisl):
        fs = np.where(hisl == i)[0]
        c = int(np.bincount(hcls[fs]).argmax())
        islands.append(dict(UV=hUV[fs], w={0: 1.0, 1: 0.3, 2: 0.6}[c]))
        owners.append(("head", fs))
    for i in np.unique(kisl):
        fs = np.where(kisl == i)[0]
        islands.append(dict(UV=kUV[fs], w=0.45))
        owners.append(("hand", fs))
    packed, scale = _pack(islands)
    HUVc = np.zeros((len(Tlow), 3, 2))
    KUVc = np.zeros((len(TlowH), 3, 2))
    for (kind, fs), U in zip(owners, packed):
        (HUVc if kind == "head" else KUVc)[fs] = U
    log("layout lod%d: %d head islands, %d hand islands; face %.0f px/m at %d px" %
        (lod, len(np.unique(hisl)), len(np.unique(kisl)), scale * TEX_BAKE, TEX_BAKE))
    ref = dict(D=D, L=L, head=dict(topo=ht, T=Tlow, map=hmap, UV=HUVc, Vref=Vlow), hand=dict(topo=hdt, T=TlowH, map=kmap, UV=KUVc, Vref=VlowH),
               fields=fl, lm=lm, scale=scale)
    log("reference lod%d: head %d triangles, hand %d triangles, %.0f s" % (lod, len(Tlow), len(TlowH), time.time() - t0))
    _REF[lod] = ref
    return ref


_TOPO = {}


def _ref_topo(kind, D, L):
    if kind not in _TOPO:
        _TOPO[kind] = _head_topology(D) if kind == "head" else _hand_topology(D, L)
    return _TOPO[kind]


def _head_protect(P, D, fl):
    """1 keep .. 0 collapse first: the lids, nose, lips and ears keep their triangles (prototype weights)."""
    import char_mh_build as cmb
    s, E = D["s"], D["E"]
    w = np.full(len(P), 0.45)
    d_eye = np.minimum(np.linalg.norm(P - D["eyes"]["l"][0], axis=1), np.linalg.norm(P - D["eyes"]["r"][0], axis=1))
    w = np.where(d_eye < 0.030 * s, 0.95 - 0.5 * np.clip((d_eye / s - 0.016) / 0.014, 0, 1), w)
    ax = np.abs(P[:, 0])
    front = P[:, 1] < E[1] + 0.01 * s
    nose = front & (ax < fl.xa + 0.004 * s) & (P[:, 2] > fl.z_sn - 0.004 * s) & (P[:, 2] < E[2])
    w = np.where(nose, np.maximum(w, 0.8), w)
    mouth = front & (np.hypot(P[:, 0] / (fl.xc + 0.010 * s), (P[:, 2] - fl.st[2]) / (0.020 * s)) < 1.0)
    w = np.where(mouth, np.maximum(w, 0.9), w)
    ear = (ax > 0.060 * s) & (np.abs(P[:, 2] - E[2] + 0.016 * s) < 0.036 * s)
    w = np.where(ear, np.maximum(w, 0.75), w)
    hf = cmb.hair_field(P, D["J"], D["bid"], D["H"])
    return np.where(hf > 0.006 * s, 0.0, w)


def _hand_protect(P, D, topo):
    """Finger tips, knuckles and the thumb web keep their triangles; the back of the hand collapses first (estimates)."""
    fr = _hand_frame(D, "l")
    s = D["s"]
    w = np.full(len(P), 0.35)
    for k in range(1, 6):
        for j in range(1, 5):
            p = fr["joints"].get((k, j))
            if p is None:
                continue
            d = np.linalg.norm(P - p, axis=1)
            w = np.maximum(w, (0.55 if j < 4 else 0.85) * _g(d, 0.010 * s))
    return w


def H17(D):
    return D["H"] / 1.7


def _hand_frame(D, sd):
    """Joint positions (finger k 1..5, joint 1 MCP .. 4 tip) and the dorsal direction of one hand."""
    Vc, _ = mh.fit(D["bid"], D["H"])
    joints = {}
    for k in range(1, 6):
        for j in range(1, 5):
            try:
                joints[(k, j)] = np.array(mh.joint(Vc, "%s-finger-%d-%d" % (sd, k, j)))
            except Exception:
                pass
    hand = np.array(mh.joint(Vc, sd + "-hand"))
    a = joints[(2, 1)] - joints[(5, 1)]                 # across the knuckles, index to little
    f = joints[(3, 4)] - hand                           # along the hand
    n = np.cross(f, a)
    n /= np.linalg.norm(n)
    # dorsal or palmar: the palm pad stands further from the knuckle joints than the skin over the knuckles does
    P = np.asarray(Vc)
    m3 = joints[(3, 1)]
    near = P[np.linalg.norm(P - m3, axis=1) < 0.015 * H17(D)]
    h = (near - m3) @ n
    if h.max() > -h.min():
        n = -n
    return dict(joints=joints, hand=hand, dorsal=n, along=f / np.linalg.norm(f), across=a / np.linalg.norm(a))


# ------------------------------------------------------------------ per body: the parts as arrays for char_mh_build

def parts(sk, lod):
    """The head part (skin and eyeballs) and both hand parts of one body, as arrays in the body's local MakeHuman
    order: V, F (unsplit), N, W (dense weights), UV per corner (glTF, v down), REG, HUV-split arrays, plus the
    dense triangles the parts replace (so char_mh_build._skin leaves them out of its clip)."""
    ref = reference(lod)
    D = _local(sk)
    s_ratio = D["s"] / ref["D"]["s"]
    W = D["b"]["W"]
    ht = ref["head"]["topo"]
    Vh = _zip_positions(D["V"], ht["up"], ht["lo"], D["s"])
    hv, hw = _eval_map(ref["head"]["map"], Vh, ht["T"], s_ratio, W)
    out = []
    out.append(dict(kind="head", V=hv, T=ref["head"]["T"], W=hw, UV=ref["head"]["UV"], reg=cr.R["skin_head"]))
    for sd, eye_u0 in (("l", 0.0), ("r", EYE_V)):
        c, r = D["eyes"][sd]
        eV, eN, eUV, eF = eyeball(c, r, D["s"], lod, eye_u0)
        ew = np.zeros((len(eV), W.shape[1]))
        ew[:, cr.BONE_ORDER.index("head")] = 1.0
        out.append(dict(kind="eye", V=eV, T=eF, W=ew, UV=eUV[eF], reg=cr.R["eyes"], N=eN))
    kt = ref["hand"]["topo"]
    kv, kw = _eval_map(ref["hand"]["map"], D["V"], kt["T"], s_ratio, W)
    out.append(dict(kind="hand_l", V=kv, T=ref["hand"]["T"], W=kw, UV=ref["hand"]["UV"], reg=cr.R["skin_hands"]))
    # right hand: the left low hand's points through the mirror map. A left dense triangle (a, b, c) mirrored is
    # (a', c', b') in the right hand's winding (any vertex triple serves for the interpolation), so the barycentric
    # weights swap the same way and the offset along the outward normal keeps its sign; the low triangles reverse.
    mir = kt["mirror"]
    mp = ref["hand"]["map"]
    TRw = np.vectorize(lambda i: mir[int(i)])(kt["T"])[:, [0, 2, 1]]
    mpR = dict(vid=np.where(mp["vid"] >= 0, np.vectorize(lambda i: mir.get(int(i), -1))(np.maximum(mp["vid"], 0)), -1),
               tri=mp["tri"], bc=mp["bc"][:, [0, 2, 1]], off=mp["off"])
    rv, rw = _eval_map(mpR, D["V"], TRw, s_ratio, W)
    out.append(dict(kind="hand_r", V=rv, T=ref["hand"]["T"][:, [0, 2, 1]], W=rw, UV=ref["hand"]["UV"][:, [0, 2, 1]], reg=cr.R["skin_hands"]))
    replaced = np.concatenate([ht["T_all"], kt["T"], kt["TR"]])
    return dict(parts=out, replaced=replaced, cut_head=ht["cut"], cut_hands=np.concatenate([kt["cut"], np.array([mir[int(i)] for i in kt["cut"]])]))


# ------------------------------------------------------------------ face and hand fields (sculpt and paint)

class HeadFields:
    """Landmark curves of the face and the fields evaluated on them (prototype head_proto_build.Fields; the
    moustache and brow relief are left out of the shared normal map: they differ per face variant and are
    painted in the albedo tiles only)."""

    def __init__(self, D, lm):
        self.D, self.lm, s = D, lm, D["s"]
        self.s = s
        st = lm["stomion"]
        self.st = st
        self.xc = 0.5 * (abs(lm["corner_l"][0]) + abs(lm["corner_r"][0]))
        tip = lm["nose_tip"]
        self.tip = tip
        # subnasale 62 % of the way from the stomion to the nose tip's height; alar half-width = inner canthus
        # half-distance (classic proportion; prototype estimates)
        self.z_sn = st[2] + 0.62 * (tip[2] - st[2])
        self.xa = 0.5 * (abs(lm["canthus_in_l"][0]) + abs(lm["canthus_in_r"][0])) * 1.02
        # the mouth's corners (char_face_landmarks, the r15 lip corners; the zipped lips end short of them)
        self.xcorner = lm.get("xcorner", self.xc)
        self.lid = {}
        for sd in ("l", "r"):
            Pl = lm["eye_loop_" + sd]
            ci, co = lm["canthus_in_" + sd], lm["canthus_out_" + sd]
            t = np.clip((Pl[:, 0] - ci[0]) / (co[0] - ci[0]), 0, 1)
            zline = ci[2] + t * (co[2] - ci[2])

            def binned(Q):
                k = np.floor(np.abs(Q[:, 0]) / (0.0015 * s)).astype(np.int64)
                return np.array([Q[k == b].mean(axis=0) for b in np.unique(k)])
            # r20 registration: the upper margin from the points clearly above the canthus line only (the inner
            # corner's points within 1 mm of it zig-zagged between the lids and pulled the lash line medially)
            self.lid[sd] = (np.vstack([ci, binned(Pl[Pl[:, 2] >= zline + 0.001 * s]), co]), np.vstack([ci, binned(Pl[Pl[:, 2] < zline]), co]), ci, co)

    def sculpt(self, P, N):
        s = self.s
        mm = 0.001 * s
        d = np.zeros(len(P))
        front = np.clip((-N[:, 1] - 0.1) / 0.4, 0, 1)
        x, z = P[:, 0], P[:, 2]
        ax = np.abs(x)
        st = self.st
        for sd in ("l", "r"):
            upper, lower, ci, co = self.lid[sd]
            sel = (np.sign(x) == (1.0 if sd == "l" else -1.0)) & (np.linalg.norm(P - 0.5 * (ci + co), axis=1) < 0.035 * s)
            if not sel.any():
                continue
            Q = P[sel]
            du, tu = _polyline_dist(Q, upper)
            dl, tl = _polyline_dist(Q, lower)
            above = Q[:, 2] > np.interp(np.abs(Q[:, 0]), np.abs(upper[:, 0]), upper[:, 2]) - 0.0005 * s
            below = Q[:, 2] < np.interp(np.abs(Q[:, 0]), np.abs(lower[:, 0]), lower[:, 2]) + 0.0005 * s
            endsu = np.sin(np.pi * np.clip(tu, 0, 1)) ** 0.6
            endsl = np.sin(np.pi * np.clip(tl, 0, 1)) ** 0.6
            hood = 0.6 + 0.4 * np.clip(tu * 1.6 - 0.3, 0, 1)
            dd = above * endsu * (0.20 * mm * _ss(0.0, 2.0 * mm, du) * (1 - _ss(5.0 * mm, 7.0 * mm, du))
                                  - 0.75 * mm * _g(du - 7.0 * mm, 1.1 * mm) + 0.55 * mm * hood * _g(du - 9.8 * mm, 2.4 * mm))
            dd += above * 0.25 * mm * _g(du - 0.8 * mm, 0.7 * mm) * endsu
            dd += below * endsl * (0.35 * mm * _g(dl - 1.6 * mm, 1.2 * mm) - 0.30 * mm * _g(dl - 7.5 * mm, 2.2 * mm))
            v = Q - co
            r = np.linalg.norm(v[:, [0, 2]], axis=1)
            ang = np.arctan2(v[:, 2], np.abs(v[:, 0]))
            outside = np.abs(Q[:, 0]) > abs(co[0])
            for a0 in (-0.45, 0.0, 0.4):
                dd -= outside * 0.10 * mm * _g((ang - a0) * r, 0.5 * mm) * _ss(3 * mm, 6 * mm, r) * (1 - _ss(14 * mm, 20 * mm, r))
            d[sel] += dd
        for sg in (1.0, -1.0):
            p0 = np.array([sg * (self.xa + 0.0025 * s), 0, self.z_sn + 0.004 * s])
            p2 = np.array([sg * (self.xc + 0.010 * s), 0, st[2] - 0.012 * s])
            p1 = np.array([sg * (self.xc + 0.011 * s), 0, st[2] + 0.010 * s])
            Cb = _bezier(p0, p1, p2)
            sel = (np.sign(x) == sg) & (z > st[2] - 0.03 * s) & (z < self.z_sn + 0.02 * s) & (front > 0)
            Q = P[sel].copy()
            Q[:, 1] = 0
            dd, t = _polyline_dist(Q, Cb)
            lat = (np.abs(Q[:, 0]) - np.interp(Q[:, 2], Cb[::-1, 2], np.abs(Cb[::-1, 0]))) > 0
            fade = np.sin(np.pi * np.clip(t * 0.92 + 0.08, 0, 1)) ** 0.5
            d[sel] += (-0.85 * mm * _g(dd, 1.4 * mm) + 1.1 * mm * lat * _g(dd - 3.5 * mm, 3.2 * mm)) * fade * front[sel]
        y_up = st[2] + 0.0055 * s
        sel = (ax < 0.012 * s) & (z > y_up - 0.001 * s) & (z < self.z_sn) & (front > 0)
        u = np.clip((z[sel] - y_up) / (self.z_sn - y_up), 0, 1)
        xcol = 0.0048 * s - 0.0016 * s * u
        d[sel] += front[sel] * (0.45 * mm * _g(ax[sel] - xcol, 1.2 * mm) - 0.22 * mm * _g(ax[sel], 1.5 * mm))
        xn = np.clip(ax / max(self.xc, 1e-4), 0, 1.2)
        zseam = np.interp(-x, -self.lm["seam_x"], self.lm["seam_z"])
        bow = 0.0008 * s * _g(ax, 0.0025 * s)
        up_b = zseam + (0.0060 * s * np.clip(1 - xn ** 2, 0, 1) ** 0.6 - bow)
        lo_b = zseam - 0.0085 * s * np.clip(1 - xn ** 2, 0, 1) ** 0.55
        inU = (z > zseam) & (z < up_b) & (xn < 1)
        inL = (z < zseam) & (z > lo_b) & (xn < 1)
        lipU = np.where(inU, np.sin(np.pi * np.clip((z - zseam) / np.maximum(up_b - zseam, 1e-5), 0, 1)) ** 0.7, 0)
        lipL = np.where(inL, np.sin(np.pi * np.clip((zseam - z) / np.maximum(zseam - lo_b, 1e-5), 0, 1)) ** 0.8, 0)
        cx = np.clip(1 - xn ** 3, 0, 1)
        d += front * cx * (0.55 * mm * lipU + 0.80 * mm * lipL)
        d += front * cx * 0.22 * mm * (_g(z - up_b, 0.6 * mm) + 0.6 * _g(z - lo_b, 0.8 * mm)) * (ax < self.xc)
        d -= front * 0.35 * mm * _g(z - zseam, 0.55 * mm) * (xn < 1.05)
        for sg in (1.0, -1.0):
            c = self.lm["corner_l"] if sg > 0 else self.lm["corner_r"]
            r = np.hypot(x - c[0] - sg * 0.0015 * s, z - c[2])
            d -= front * 0.35 * mm * _g(r, 1.8 * mm)
        zs = st[2] - 0.0145 * s
        sel = ax < 0.018 * s
        d[sel] += front[sel] * (-0.60 * mm * _g(z[sel] - zs, 1.8 * mm) * _g(ax[sel], 0.011 * s)
                                + 0.45 * mm * _g(z[sel] - (zs - 0.012 * s), 4.5 * mm) * _g(ax[sel], 0.012 * s))
        E = self.D["E"]
        brow_z = E[2] + 0.020 * s
        sel = (ax < 0.050 * s) & (z > brow_z + 0.008 * s) & (z < brow_z + 0.050 * s) & (front > 0)
        brk = 0.5 + 0.5 * np.tanh(3 * _noise3(P[sel], 0.03 * s, 11))
        for k, zl_ in enumerate((0.016, 0.026, 0.037)):
            wav = 0.0015 * s * np.sin(x[sel] / (0.012 * s) + k)
            d[sel] -= front[sel] * brk * 0.12 * mm * _g(z[sel] - brow_z - zl_ * s - wav, 0.7 * mm) * _g(x[sel], 0.035 * s)
        sel = (ax < 0.012 * s) & (z > E[2] + 0.002 * s) & (z < E[2] + 0.024 * s)
        d[sel] -= front[sel] * 0.14 * mm * _g(ax[sel] - 0.0055 * s, 0.6 * mm)
        # crowd r22 (D119 2b): the skin relief broadband (_noise3b, 3 .. 9 mm), not 12 waves at 4 mm (a lattice of bumps)
        d += 0.06 * mm * _noise3b(P, 0.005 * s, 3, lo=0.6) * front
        return d

    def moustache(self, P, k):
        """0..1 mask of face k's moustache (shapes of gen_char_faces.MOUSTACHES: half-width, depth, droop, fractions
        of stature / 1.7, and MOUSTACHE_TOP, the top edge as a fraction of the upper lip; estimates after R001, R053)."""
        import gen_char_faces as gf
        s = self.s
        hw, depth, droop = (v * s for v in gf.MOUSTACHES[k])
        topf = gf.MOUSTACHE_TOP[k]
        x, z = P[:, 0], P[:, 2]
        ax = np.abs(x)
        zseam = np.interp(-x, -self.lm["seam_x"], self.lm["seam_z"])
        xr = np.clip(ax / hw, 0, 1.3)
        # 3.5 mm under the reference's subnasale share: the shared tile sits on b4's nose base 2 mm lower (r20
        # registration, 22 % of the moustache on b4's nose otherwise; estimate)
        top = zseam + topf * (self.z_sn - zseam) - 0.004 * s * xr ** 2 - 0.0035 * s
        bot = np.maximum(zseam + 0.0018 * s - droop * xr ** 1.5, top - depth)
        m = _ss(bot - 0.0012 * s, bot + 0.0012 * s, z) * (1 - _ss(top - 0.0015 * s, top + 0.0010 * s, z)) * (1 - _ss(0.85, 1.0, xr))
        m *= 1 - 0.25 * _g(ax, 0.0015 * s)
        return m * (P[:, 1] < self.tip[1] + 0.03 * s)

    def brows(self, P, bush=1.0, lift=0.0, furrow=0.0):
        """The r19 brow strip's line (char_mh_build._brows: x from the eye's x - 17 mm over 40 mm, its arch and
        width) at the mean of the bodies' brow offsets (one texture serves every body), with the face variant's lift
        and furrow (gen_char_faces.VARIANTS)."""
        import char_mh_build as cmb
        s = self.s
        dz = float(np.mean([v[1] for v in cmb.BROW.values()]))
        out = np.zeros(len(P))
        for sd in ("l", "r"):
            sg = 1.0 if sd == "l" else -1.0
            ex = abs(float(self.D["J"]["l-eye"].x))
            x = P[:, 0] * sg
            u = (x - (ex - 0.017 * s)) / (0.040 * s)
            zc = self.D["E"][2] + (0.018 + 0.008 * np.sin(np.pi * np.clip(u * 1.1, 0, 1)) - 0.004 * u) * s + dz * s + lift * s \
                - furrow * s * np.clip(1 - u * 3, 0, 1)
            w = (0.0095 - 0.0040 * np.clip(u, 0, 1)) * s * bush
            band = (1 - _ss(w * 0.35, w * 0.6, np.abs(P[:, 2] - zc))) * _ss(-0.05, 0.05, u) * (1 - _ss(0.92, 1.05, u))
            out = np.maximum(out, band * (P[:, 1] < self.D["E"][1]) * (x > 0))
        return out


class HandFields:
    """Knuckles, finger creases, nails, palm creases and tendons from the MakeHuman finger joints (estimates of
    size from adult hand anatomy; no scan or photograph)."""

    def __init__(self, D, sd="l"):
        self.fr = _hand_frame(D, sd)
        self.s = D["s"]

    def _finger(self, P, k):
        """Distance to finger k's bone line, its joint segment and the progress along it (m from the MCP)."""
        J = self.fr["joints"]
        pts = [J[(k, j)] for j in (1, 2, 3, 4) if (k, j) in J]
        Q = np.array(pts)
        d, t = _polyline_dist(P, Q)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
        return d, t * L[-1], L

    def fields(self, P, N):
        """Displacement (m), and masks: nail, knuckle, crease (for the paint)."""
        s = self.s
        mm = 0.001 * s
        nd = self.fr["dorsal"]
        dors = np.clip((N @ nd + 0.1) / 0.5, 0, 1)
        palm = np.clip((-(N @ nd) + 0.1) / 0.5, 0, 1)
        disp = np.zeros(len(P))
        nail = np.zeros(len(P))
        knuck = np.zeros(len(P))
        crease = np.zeros(len(P))
        best_d = np.full(len(P), 1e9)
        for k in range(1, 6):
            d, prog, L = self._finger(P, k)
            near = d < best_d
            best_d = np.minimum(best_d, d)
            on = (d < 0.016 * s) & near
            if len(L) < 4:
                continue
            l1, l2, l3, l4 = L[0], L[1], L[2], L[3]     # MCP, PIP (IP on the thumb), DIP, tip
            # knuckle heads on the back of the hand (MCP) and the PIP: bumps (0.7 and 0.35 mm, 5 and 3.5 mm wide)
            kn = _g(prog - l1, 0.005 * s) * 0.7 + _g(prog - l2, 0.0035 * s) * 0.35
            disp += on * dors * kn * mm
            knuck = np.maximum(knuck, on * dors * np.clip(kn / 0.7, 0, 1))
            # dorsal skin folds over PIP and DIP: three fine lines each (0.12 mm deep, 0.35 mm wide)
            for j in (l2, l3):
                for o in (-1.4, 0.0, 1.4):
                    disp -= on * dors * 0.12 * mm * _g(prog - j - o * mm, 0.35 * mm)
            # palmar creases at the finger base (2 mm before the MCP's projection, as on a real hand) and at PIP, DIP
            for j, dep in ((l1 + 0.020 * s, 0.40), (l2, 0.35), (l3, 0.30)):
                g = on * palm * _g(prog - j, 0.5 * mm)
                disp -= dep * mm * g
                crease = np.maximum(crease, g)
            # the nail: on the back of the last phalanx, from 1.5 mm short of the tip to 10 mm back, 70 % of the
            # finger's width; plate raised 0.12 mm, cuticle groove 0.3 mm at its root, side grooves 0.2 mm
            nl = (0.010 if k > 1 else 0.011) * s
            t0 = l4 - 0.0015 * s
            along = _ss(t0 - nl - 0.0006 * s, t0 - nl + 0.0006 * s, prog) * (1 - _ss(t0 - 0.0002 * s, t0 + 0.0008 * s, prog))
            wid = (0.0042 if k > 1 else 0.0055) * s
            across = 1 - _ss(wid * 0.80, wid, d)
            m = on * dors * along * across
            nail = np.maximum(nail, m)
            disp += 0.12 * mm * m
            disp -= on * dors * 0.30 * mm * _g(prog - (t0 - nl), 0.35 * mm) * across
            disp -= on * dors * 0.20 * mm * _g(d - wid, 0.35 * mm) * along
        # palm: the distal and proximal transverse creases and the thenar crease (curves through the MCP row)
        J = self.fr["joints"]
        if all((k, 1) in J for k in (2, 3, 4, 5)):
            hand = self.fr["hand"]
            m2, m3, m4, m5 = (J[(k, 1)] for k in (2, 3, 4, 5))
            back = -self.fr["along"]
            dist = _bezier(m5 + back * 0.012 * s, m4 + back * 0.014 * s, m3 + back * 0.010 * s + (m2 - m3) * 0.3)
            prox = _bezier(m2 + back * 0.016 * s, 0.5 * (m3 + m4) + back * 0.026 * s, m5 + back * 0.040 * s)
            then = _bezier(m2 + back * 0.018 * s, hand + (m2 - m5) * 0.35, hand + back * 0.010 * s)
            for C_, dep in ((dist, 0.45), (prox, 0.40), (then, 0.45)):
                dd, _ = _polyline_dist(P, C_)
                g = palm * _g(dd, 0.6 * mm) * (best_d > 0.010 * s)
                disp -= dep * mm * g
                crease = np.maximum(crease, g)
            # extensor tendons on the back of the hand, from each knuckle toward the wrist (0.25 mm, fading)
            for mk in (m2, m3, m4, m5):
                Q = np.array([mk, mk + back * 0.05 * s])
                dd, t = _polyline_dist(P, Q)
                disp += dors * 0.25 * mm * _g(dd, 1.5 * mm) * (1 - t) * (best_d > 0.008 * s)
        disp += 0.04 * mm * _noise3(P, 0.003 * s, 51)
        return disp, dict(nail=nail, knuckle=knuck, crease=crease, palm=palm, dorsal=dors)


# ------------------------------------------------------------------ bake (reference, lod0) and paint

def _ao_rays(bvh, P, N, dist, rays, seed=7, eps=0.0003):
    rng = np.random.default_rng(seed)
    u1, u2 = rng.random(rays), rng.random(rays)
    r = np.sqrt(u1)
    ph = 2 * np.pi * u2
    Dh = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u1)], axis=1)
    out = np.ones(len(P))
    for i in range(len(P)):
        n = N[i]
        t = np.cross(n, [0.0, 0.0, 1.0] if abs(n[2]) < 0.9 else [1.0, 0.0, 0.0])
        t /= np.linalg.norm(t)
        b = np.cross(n, t)
        o = Vector(P[i] + n * eps)
        hit = 0
        for dx, dy, dz in Dh:
            if bvh.ray_cast(o, Vector(t * dx + b * dy + n * dz), dist)[0] is not None:
                hit += 1
        out[i] = 1.0 - hit / rays
    return out


def _raster(UVpx, T, W, H):
    tri = -np.ones((H, W), dtype=np.int64)
    bary = np.zeros((H, W, 3))
    for k, (A, B, C) in enumerate(UVpx):
        x0, x1 = int(math.floor(min(A[0], B[0], C[0]))), int(math.ceil(max(A[0], B[0], C[0])))
        y0, y1 = int(math.floor(min(A[1], B[1], C[1]))), int(math.ceil(max(A[1], B[1], C[1])))
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W - 1), min(y1, H - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(den) < 1e-12:
            continue
        l1 = ((B[1] - C[1]) * (xs - C[0]) + (C[0] - B[0]) * (ys - C[1])) / den
        l2 = ((C[1] - A[1]) * (xs - C[0]) + (A[0] - C[0]) * (ys - C[1])) / den
        l3 = 1 - l1 - l2
        ins = (l1 >= -1e-4) & (l2 >= -1e-4) & (l3 >= -1e-4)
        yy, xx = np.where(ins)
        tri[yy + y0, xx + x0] = k
        bary[yy + y0, xx + x0] = np.stack([l1[ins], l2[ins], l3[ins]], axis=1)
    return tri, bary


def _dilate(img, mask, px):
    img = img.copy()
    m = mask.copy()
    for _ in range(px):
        acc = np.zeros_like(img)
        cnt = np.zeros(m.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                sm = np.roll(np.roll(m, dy, 0), dx, 1)
                acc += np.roll(np.roll(img, dy, 0), dx, 1) * sm[..., None]
                cnt += sm
        new = (~m) & (cnt > 0)
        img[new] = acc[new] / cnt[new][:, None]
        m = m | new
    return img


def _bake_part(low_V, low_T, UVc, high_V, high_T, occ, reach, W, H):
    """Rays from the low surface (UV rasterised) to the high mesh: per texel the high point, normal, AO, cavity, and
    the tangent-space normal in the runtime's cotangent frame (garmentDetail.ts perturb)."""
    Nl = _vnormals(low_V, low_T)
    Nh = _vnormals(high_V, high_T)
    tri, bary = _raster(UVc * np.array([W, H]), low_T, W, H)
    ys, xs = np.where(tri >= 0)
    k = tri[ys, xs]
    bc = bary[ys, xs]
    Vt = low_V[low_T[k]]
    Pt = (bc[:, :, None] * Vt).sum(axis=1)
    Nt = (bc[:, :, None] * Nl[low_T[k]]).sum(axis=1)
    Nt /= np.linalg.norm(Nt, axis=1, keepdims=True)
    bvh = BVHTree.FromPolygons([tuple(v) for v in high_V], [tuple(int(i) for i in f) for f in high_T])
    hp, hn = Pt.copy(), Nt.copy()
    miss = 0
    for i in range(len(k)):
        o = Vector(Pt[i] + Nt[i] * reach)
        loc, _, fi, _ = bvh.ray_cast(o, Vector(-Nt[i]), 2 * reach)
        if loc is None:
            loc, _, fi, _ = bvh.find_nearest(Vector(Pt[i]), reach)
        if loc is None:
            miss += 1
            continue
        a, b, c = high_T[fi]
        w3 = _bary(np.array(loc[:]), high_V[a], high_V[b], high_V[c])
        nn = w3 @ Nh[[a, b, c]]
        hn[i] = nn / np.linalg.norm(nn)
        hp[i] = loc[:]
    e1 = Vt[:, 1] - Vt[:, 0]
    e2 = Vt[:, 2] - Vt[:, 0]
    Ut = UVc[k]
    du1 = Ut[:, 1] - Ut[:, 0]
    du2 = Ut[:, 2] - Ut[:, 0]
    c2 = np.cross(e2, Nt)
    c1 = np.cross(Nt, e1)
    Tt = c2 * du1[:, 0:1] + c1 * du2[:, 0:1]
    Bt = c2 * du1[:, 1:2] + c1 * du2[:, 1:2]
    inv = 1.0 / np.sqrt(np.maximum(np.maximum((Tt * Tt).sum(1), (Bt * Bt).sum(1)), 1e-30))
    M = np.stack([Tt * inv[:, None], Bt * inv[:, None], Nt], axis=2)
    mvec = np.linalg.solve(M, hn[:, :, None])[:, :, 0]
    mvec /= np.linalg.norm(mvec, axis=1, keepdims=True)
    mvec[:, 2] = np.maximum(mvec[:, 2], 0.05)
    mvec /= np.linalg.norm(mvec, axis=1, keepdims=True)
    return dict(ys=ys, xs=xs, hp=hp, hn=hn, m=mvec, miss=miss, k=k, bc=bc)


def _subdiv_sculpt(V, T, field_fn, levels=2):
    ob = _link("hp_hi", V, T)
    for p in ob.data.polygons:
        p.use_smooth = True
    m = ob.modifiers.new("sub", "SUBSURF")
    m.levels = m.render_levels = levels
    dg = bpy.context.evaluated_depsgraph_get()
    em = ob.evaluated_get(dg).to_mesh()
    em.calc_loop_triangles()
    P = np.array([v.co[:] for v in em.vertices])
    Th = np.array([t.vertices[:] for t in em.loop_triangles], dtype=np.int64)
    ob.evaluated_get(dg).to_mesh_clear()
    _drop(ob)
    N0 = _vnormals(P, Th)
    out = field_fn(P, N0)
    disp, extra = (out if isinstance(out, tuple) else (out, None))
    return P + N0 * disp[:, None], Th, disp, extra


def bake_textures(out_dir=None, dev=None, write=True):
    """The shared skin textures from the reference (lod0 layout): the packed tile and the eight albedo tiles. Writes
    assets/char/tex/tex.char.skin.packed.webp, tex.char.skin.albedo.webp and files.skin in tex.char.atlas.json;
    returns the meta dict. write=False (crowd r30, for world/blender/check_face_registration.py): nothing is written;
    returns dict(feat=the painted feature layers, albedo=the albedo tiles, linear, before encoding)."""
    import char_mh_build as cmb
    import gen_char_faces as gf
    t0 = time.time()
    ref = reference(0)
    D, fl = ref["D"], ref["fields"]
    s = D["s"]
    W = H = TEX_BAKE
    # ---- head high mesh (the zipped dense head, subdivided twice, sculpted) and the eyeballs as occluders
    ht = ref["head"]["topo"]
    Vh = _zip_positions(D["V"], ht["up"], ht["lo"], s)
    used = np.unique(ht["T"])
    remap = -np.ones(len(Vh), dtype=np.int64)
    remap[used] = np.arange(len(used))
    Ph, Th, dh, _ = _subdiv_sculpt(Vh[used], remap[ht["T"]], fl.sculpt)
    hv = ref["head"]["Vref"]
    eyes = [eyeball(D["eyes"][sd][0], D["eyes"][sd][1], s, 0, u0) for sd, u0 in (("l", 0.0), ("r", EYE_V))]
    eV = np.vstack([e[0] for e in eyes])
    eF = np.vstack([eyes[0][3], eyes[1][3] + len(eyes[0][0])])
    occ = BVHTree.FromPolygons([tuple(v) for v in np.vstack([Ph, eV])], [tuple(int(i) for i in f) for f in np.vstack([Th, eF + len(Ph)])])
    Nh = _vnormals(Ph, Th)
    aoH = _ao_rays(occ, Ph, Nh, 0.10 * s, 24, seed=7)
    cavH = _ao_rays(occ, Ph, Nh, 0.008 * s, 16, seed=9)
    bh = _bake_part(hv, ref["head"]["T"], ref["head"]["UV"], Ph, Th, occ, 0.006 * s, W, H)
    bvh_hi = BVHTree.FromPolygons([tuple(v) for v in Ph], [tuple(int(i) for i in f) for f in Th])

    def at_high(bk, vals):
        out = np.zeros(len(bk["hp"]))
        for i, p in enumerate(bk["hp"]):
            loc, _, fi, _ = bvh_hi.find_nearest(Vector(p))
            a, b, c = Th[fi]
            out[i] = _bary(np.array(loc[:]), Ph[a], Ph[b], Ph[c]) @ vals[[a, b, c]]
        return out
    bh["ao"], bh["cav"] = at_high(bh, aoH), at_high(bh, cavH)
    log("head bake: %d texels, %d missed; displacement %.2f .. %.2f mm; %.0f s" % (len(bh["k"]), bh["miss"], 1000 * dh.min(), 1000 * dh.max(), time.time() - t0))
    hf_cap = _hair_field_min(ref, bh) if R22_HAIR_MIN else None
    # ---- left hand high mesh
    kt = ref["hand"]["topo"]
    usedk = np.unique(kt["T"])
    remk = -np.ones(len(D["V"]), dtype=np.int64)
    remk[usedk] = np.arange(len(usedk))
    hfld = HandFields(D, "l")
    Pk, Tk, dk, _ = _subdiv_sculpt(D["V"][usedk], remk[kt["T"]], lambda P, N: hfld.fields(P, N)[0])
    Nk = _vnormals(Pk, Tk)
    occk = BVHTree.FromPolygons([tuple(v) for v in Pk], [tuple(int(i) for i in f) for f in Tk])
    aoK = _ao_rays(occk, Pk, Nk, 0.05 * s, 24, seed=17)
    cavK = _ao_rays(occk, Pk, Nk, 0.006 * s, 16, seed=19)
    bk = _bake_part(ref["hand"]["Vref"], ref["hand"]["T"], ref["hand"]["UV"], Pk, Tk, occk, 0.005 * s, W, H)
    bvh_hi = BVHTree.FromPolygons([tuple(v) for v in Pk], [tuple(int(i) for i in f) for f in Tk])
    Ph_, Th_ = Ph, Th
    Ph, Th = Pk, Tk
    bk["ao"], bk["cav"] = at_high(bk, aoK), at_high(bk, cavK)
    Ph, Th = Ph_, Th_
    log("hand bake: %d texels, %d missed; displacement %.2f .. %.2f mm" % (len(bk["k"]), bk["miss"], 1000 * dk.min(), 1000 * dk.max()))
    # ---- packed tile
    pk = np.zeros((H, W, 4))
    pk[...] = (0.5, 0.5, 1.0, NEUTRAL_ROUGH)
    mask = np.zeros((H, W), dtype=bool)
    # head: the bake fades to neutral within 1.2 cm of the cut (the neck ring below has no map)
    A_, n_ = _cut_plane(D)
    # crowd r21 fix round (neck seam seen from the side): main's neck triangles that straddle the cut stay (main's
    # vertices may not move) and overlap the head part's lowest band; the head texture now fades to neutral over
    # FADE_CUT above the cut (r20: 12 mm) so the two surfaces carry the same tone where they meet
    fade_h = _ss(0.0, FADE_CUT * s, (bh["hp"] - A_) @ n_)
    rough_h = _head_rough(bh["hp"], bh["hn"], bh["cav"], fl)
    mh_ = bh["m"].copy()
    mh_[:, :2] *= fade_h[:, None]
    mh_ /= np.linalg.norm(mh_, axis=1, keepdims=True)
    ao_h = np.clip(bh["ao"] * (0.55 + 0.45 * bh["cav"]), 0.25, 1.0)
    pk[bh["ys"], bh["xs"]] = np.stack([0.5 + 0.5 * mh_[:, 0], 0.5 + 0.5 * mh_[:, 1], 1 - fade_h * (1 - ao_h),
                                       NEUTRAL_ROUGH + fade_h * (rough_h - NEUTRAL_ROUGH)], axis=1)
    mask[bh["ys"], bh["xs"]] = True
    # hand: fades to neutral within 1.5 cm of the wrist cut
    import char_garments as cg
    uK = cg.forearm_u(bk["hp"], ref["L"], "l")
    fade_k = _ss(HAND_U, HAND_U + 0.06, uK)
    _, kmask = hfld.fields(bk["hp"], bk["hn"])
    rough_k = np.clip(0.64 - 0.05 * kmask["palm"] + 0.10 * (1 - bk["cav"]) - 0.22 * kmask["nail"], 0.3, 0.9)
    mk_ = bk["m"].copy()
    mk_[:, :2] *= fade_k[:, None]
    mk_ /= np.linalg.norm(mk_, axis=1, keepdims=True)
    ao_k = np.clip(bk["ao"] * (0.55 + 0.45 * bk["cav"]), 0.25, 1.0)
    pk[bk["ys"], bk["xs"]] = np.stack([0.5 + 0.5 * mk_[:, 0], 0.5 + 0.5 * mk_[:, 1], 1 - fade_k * (1 - ao_k),
                                       NEUTRAL_ROUGH + fade_k * (rough_k - NEUTRAL_ROUGH)], axis=1)
    mask[bk["ys"], bk["xs"]] = True
    # ---- eye squares (absolute colours), the neutral block
    rows = int(round(EYE_V * H))
    eye_px = {}
    for j, sd in enumerate(("l", "r")):
        c, r = D["eyes"][sd]
        x0 = int(round(j * EYE_V * W))
        yy, xx = np.mgrid[0:rows, x0:x0 + rows]
        X = ((xx + 0.5 - x0) / rows - 0.5) * 2 * r * 1.02
        Z = -((yy + 0.5) / rows - 0.5) * 2 * r * 1.02
        ok = np.hypot(X, Z) < r * 0.999
        X, Z, yy, xx = X[ok], Z[ok], yy[ok], xx[ok]
        Yd = np.sqrt(np.maximum(r * r - X * X - Z * Z, 0))
        Pn = (np.outer(X, [1, 0, 0]) + np.outer(Z, [0, 0, 1]) + np.outer(Yd, [0, -1, 0])) / r
        theta = np.arccos(np.clip(-Pn[:, 1], -1, 1))
        phi = np.arctan2(Pn[:, 2], Pn[:, 0])
        # crowd r22: the texel's point on the eyeball as built (turned out by EYE_OUT_DEG), for the AO rays
        Pn = Pn @ _eye_frame(c)[3].T
        Pe = c + Pn * (r + _cornea_lift(np.degrees(theta), s))[:, None]
        aoE = _ao_rays(occ, Pe, Pn, 0.03 * s, 32, seed=13, eps=0.0002)
        eye_px[sd] = (yy, xx, theta, phi, aoE)
        cornea = np.degrees(theta) < IRIS_DEG + 2
        pk[yy, xx] = np.stack([np.full(len(X), 0.5), np.full(len(X), 0.5), np.clip(aoE, 0.2, 1), np.where(cornea, 0.05, 0.12)], axis=1)
        mask[yy, xx] = True
    nb = (slice(0, rows), slice(int(2 * EYE_V * W), int(3 * EYE_V * W)))
    pk[nb] = (0.5, 0.5, 1.0, NEUTRAL_ROUGH)
    mask[nb] = True
    pk = _dilate(pk, mask, 12)
    # ---- albedo tiles
    tiles = []
    feat = {}
    for t in range(TILES):
        face, mo = t % FACES, t >= FACES
        alb = np.zeros((H, W, 4))
        alb[...] = (0.5, 0.5, 0.5, 0.0)
        alb[bh["ys"], bh["xs"]] = _paint_head(bh["hp"], bh["hn"], bh["cav"], fl, gf.VARIANTS[face], face if mo else None, fade_h, D, hf_cap)
        if t == 0:
            for k_, v_ in _paint_head.features.items():
                feat[k_] = np.zeros((H, W))
                feat[k_][bh["ys"], bh["xs"]] = v_
        if mo:
            feat["moustache%d" % face] = np.zeros((H, W))
            feat["moustache%d" % face][bh["ys"], bh["xs"]] = fl.moustache(bh["hp"], face) * fade_h
        alb[bk["ys"], bk["xs"]] = _paint_hand(bk["hp"], bk["hn"], bk["cav"], kmask, gf.VARIANTS[face], fade_k, s)
        for sd in ("l", "r"):
            yy, xx, theta, phi, aoE = eye_px[sd]
            alb[yy, xx, :3] = _paint_eye(theta, phi, aoE)
            alb[yy, xx, 3] = 0.0
        alb[nb] = (0.5, 0.5, 0.5, 0.0)
        alb = _dilate(alb, mask, 12)
        tiles.append(alb)
    albedo = np.concatenate(tiles, axis=0)
    if not write:
        return dict(feat=feat, albedo=albedo)
    return _write(pk, albedo, ref, time.time() - t0, dev, feat)


# crowd r22 (D119 2a, b2 bare-headed: painted hair as mottled stubble at the temple beside the shell). The shared texture
# painted the scalp from REF's (b1's) hair field; every body's own shell follows its own field, and at the same texel the
# fields differ by -18 .. +8 mm (5th .. 95th percentile, build/r22/hf_bodies.py): b2 had 308, b4 984 of b1's 8606
# painted texels more than the paint's 2.5 mm lead outside its own shell. The paint now follows the smallest of the
# five fields at each texel (each body's field evaluated on its own head part: texel -> low triangle + barycentrics ->
# the body's low vertices), so it stops at or short of every body's shell; under the other bodies' shells the scalp is
# then skin tone, which their opaque shell covers (char_mh_build._r22_shell_lift keeps the head part under it).
R22_HAIR_MIN = os.environ.get("HP_CHAR_R22_HAIRMIN") != "0"


def _hair_field_min(ref, bk):
    import char_mh_build as cmb
    T = ref["head"]["T"]
    s_ref = ref["D"]["s"]
    ht = ref["head"]["topo"]
    out = None
    for bid in ON_BODIES:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        D = ref["D"] if bid == REF else _local(sk)
        Vh = _zip_positions(D["V"], ht["up"], ht["lo"], D["s"])
        hv, _ = _eval_map(ref["head"]["map"], Vh, ht["T"], D["s"] / s_ref)
        P = (bk["bc"][:, :, None] * hv[T[bk["k"]]]).sum(axis=1)
        hf = cmb._hair_cut_field(P, D["J"], bid, D["H"]) * (s_ref / D["s"])   # crowd r38: the shell's own cut
        out = hf if out is None else np.minimum(out, hf)
    log("hair paint: the smallest hair field of %d bodies at each texel" % len(ON_BODIES))
    return out


def _head_rough(P, N, cav, fl):
    s, E = fl.s, fl.D["E"]
    x, z = P[:, 0], P[:, 2]
    ax = np.abs(x)
    front = np.clip((-N[:, 1] - 0.1) / 0.4, 0, 1)
    r = np.full(len(P), NEUTRAL_ROUGH)
    tzone = (_ss(E[2] + 0.02 * s, E[2] + 0.04 * s, z) + (ax < fl.xa) * _ss(fl.z_sn - 0.002 * s, fl.z_sn + 0.006 * s, z) * (z < E[2] + 0.005 * s)) * front
    r -= 0.14 * np.clip(tzone, 0, 1)
    zseam = np.interp(-x, -fl.lm["seam_x"], fl.lm["seam_z"])
    r = np.where((np.abs(z - zseam) < 0.007 * s) & (ax < fl.xc), 0.52, r)
    r += 0.12 * (1 - cav)
    return np.clip(r, 0.3, 0.9)


def _paint_head(P, N, cav, fl, v, mo_face, fade, D, hf_cap=None):
    """RGB: albedo multiplier / 2 on the man's skin colour (0.5 = his colour); A: mix toward his hair colour.
    Prototype amounts (head_proto_build.paint_skin), with the variant's redness, stubble, creases, under-eye, grime,
    brows and hairline from gen_char_faces.VARIANTS (estimates: a visual rule, no source). Low contrast on purpose:
    lips and shadows must not print black in the 1914 orthochromatic mode."""
    import char_mh_build as cmb
    s = fl.s
    E = D["E"]
    x, z = P[:, 0], P[:, 2]
    ax = np.abs(x)
    st = fl.st
    mul = np.ones((len(P), 3))
    front = np.clip((-N[:, 1] - 0.1) / 0.4, 0, 1)

    def tint(w, r, g, b):
        mul[:] *= 1 + w[:, None] * (np.array([r, g, b]) - 1)
    red = v["red"] / 0.85        # the prototype's amounts belong to a mid redness
    cheek = sum(_g(np.hypot(x - sg * (fl.xc + 0.016 * s), z - (st[2] + 0.016 * s)), 0.014 * s) for sg in (1, -1))
    tint(np.clip(cheek, 0, 1) * front * red, 1.05, 0.95, 0.94)
    tint(_g(np.hypot(x, z - fl.tip[2]), 0.012 * s) * front * red, 1.05, 0.95, 0.95)
    ear = np.clip((ax - 0.060 * s) / (0.008 * s), 0, 1) * (np.abs(z - E[2] + 0.016 * s) < 0.04 * s)
    tint(ear * red, 1.06, 0.94, 0.93)
    tint(_ss(E[2] + 0.025 * s, E[2] + 0.05 * s, z) * front, 1.02, 1.01, 0.97)
    for sd in ("l", "r"):
        c = D["eyes"][sd][0]
        r = np.linalg.norm((P - c)[:, [0, 2]], axis=1)
        tint(_g(r, 0.016 * s) * front, 0.93, 0.91, 0.92)
        # under-eye: a soft darker crescent below the lower lid (bags)
        tint(v["bags"] * _g(np.hypot(x - c[0], z - (c[2] - 0.012 * s)), 0.008 * s) * front, 0.95, 0.93, 0.95)
    zseam = np.interp(-x, -fl.lm["seam_x"], fl.lm["seam_z"])
    xn = np.clip(ax / max(fl.xcorner, 1e-4), 0, 2)     # the lip colour tapers to the landmark corners
    up_b = zseam + 0.0060 * s * np.clip(1 - xn ** 2, 0, 1) ** 0.6 - 0.0008 * s * _g(ax, 0.0025 * s)
    lo_b = zseam - 0.0085 * s * np.clip(1 - xn ** 2, 0, 1) ** 0.55
    lip = _ss(-0.0006 * s, 0.0006 * s, up_b - z) * _ss(-0.0006 * s, 0.0006 * s, z - lo_b) * (1 - _ss(0.92, 1.05, xn)) * front
    tint(lip, 0.97, 0.86, 0.87)
    # the lips' line (the shadowed junction of the closed lips) to the mouth's corners: faint, the relief and AO carry
    # most of it (estimate; low contrast so it does not print black in the 1914 mode)
    xm = ax / max(fl.xcorner, 1e-4)
    lipline = _g(z - zseam, 0.0007 * s) * (1 - _ss(0.92, 1.04, xm)) * front
    tint(lipline, 0.90, 0.88, 0.88)
    # creases of age: forehead lines and crow's feet a little darker (the relief itself is in the shared normal map)
    brow_z = E[2] + 0.020 * s
    fh = sum(_g(z - brow_z - zl * s, 0.0008 * s) for zl in (0.016, 0.026, 0.037)) * _g(x, 0.035 * s) * front
    tint(v["crease"] * np.clip(fh, 0, 1), 0.95, 0.94, 0.95)
    mul *= (0.90 + 0.10 * cav)[:, None]
    # crowd r22: the fine term broadband (_noise3b) and no finer than 3 mm at its shortest (about 5 texels at the cheek)
    mul *= (1 + 0.035 * _noise3(P, 0.012 * s, 21) + 0.018 * (0.6 + 0.6 * v["age"]) * _noise3b(P, 0.0045 * s, 22, lo=0.7))[:, None]
    # grime: oil and dust in patches, more in the creases (the "grimy" variant); browner and darker
    if v["grime"] > 0:
        g = v["grime"] * np.clip(0.5 + 0.8 * _noise3(P, 0.02 * s, 61), 0, 1) * (0.6 + 0.4 * (1 - cav))
        tint(0.18 * g, 0.86, 0.84, 0.80)
    A = np.zeros(len(P))
    # crowd r21 fix round ("mouth reads as a row of stitches"): the r20 strands had a period of about 0.8 mm across x,
    # about 1.3 texels of the head tile (0.6 mm a texel at the mouth): aliased into dark dashes along the moustache.
    # Now an isotropic 5 mm variation (8 texels or more) of small contrast (texture-resolution basis)
    strands = 0.5 + 0.5 * np.tanh(1.0 * _noise3(P, 0.005 * s, 31))
    br = fl.brows(P, v["brow"], v["lift"], v["furrow"])
    # crowd r21: the brows stay on the r19 strips (painted by the main face texture); br only masks the stubble here
    if mo_face is not None:
        A = np.maximum(A, fl.moustache(P, mo_face) * (0.86 + 0.08 * strands))
    lidline = np.zeros(len(P))
    for sd in ("l", "r"):
        upper, lower, ci, co = fl.lid[sd]
        sel = np.linalg.norm(P - 0.5 * (ci + co), axis=1) < 0.03 * s
        if sel.any():
            du, tu = _polyline_dist(P[sel], upper)
            dl, tl = _polyline_dist(P[sel], lower)
            lash = 0.50 * _g(du, 0.0007 * s) * np.clip(0.4 + 0.8 * tu, 0, 1) * np.sin(np.pi * np.clip(tu, 0, 1)) ** 0.3
            lidline[sel] = np.maximum(lidline[sel], lash)
            lash += 0.18 * _g(dl, 0.0005 * s) * np.clip(tl * 1.5, 0, 1) * np.sin(np.pi * np.clip(tl, 0, 1)) ** 0.5
            A[sel] = np.maximum(A[sel], lash)
    beard = _ss(st[2] + 0.030 * s, st[2] + 0.012 * s, z - 0.25 * (ax - fl.xc)) * (z > st[2] - 0.060 * s) * (1 - br)
    beard *= np.clip((P[:, 1] - (E[1] + 0.085 * s)) / (-0.01 * s), 0, 1)
    beard *= 1 - _ss(-0.0005 * s, 0.0005 * s, up_b - z) * _ss(-0.0005 * s, 0.0005 * s, z - lo_b) * (xn < 1)
    # crowd r22 (D119 2b): the stubble's variation was 12 waves at 2 mm (about 3 texels: near Nyquist, a regular lattice of
    # dots at 0.5 m) at +-0.4; now broadband 2.5 .. 8 mm (_noise3b) at +-0.15 (one standard deviation)
    # crowd r23 (D124 ruling 3, "stubble blotchy at 0.6 m"): at +-0.15 over 2.5 .. 8 mm with 1/f amplitudes the long
    # waves carried most of the variance and read as blotches the size of a fingertip; now 1.5 .. 4 mm (scale 2.5 mm,
    # lo 0.6, hi 1.6) at +-0.07: a fine even shadow, no lattice (still 48 broadband waves). Estimates.
    A = np.maximum(A, beard * v["stubble"] * np.clip(0.95 + 0.07 * _noise3b(P, 0.0025 * s, 41, lo=0.6, hi=1.6), 0.75, 1.15))
    hf = cmb._hair_cut_field(P, D["J"], D["bid"], D["H"])   # crowd r38: the shell's own cut (r37: hair_field)
    if hf_cap is not None:
        hf = np.minimum(hf, hf_cap)
    # crowd r39 (D233 item 3, option (a)): the clipped back and sides, between the r38 line and the raised cut, are
    # stubble on the scalp: the hair mix at the stubble paint's own level v["stubble"] with its own fine variation (as
    # the beard stubble above), ramped in over 4 mm below the r38 line; never more than the stubble level, so no fade of
    # the hair tone is introduced. Under the shell (hf > 0) the hair paint below takes over.
    if getattr(cmb, "HAIR_R39", False):
        hc = cmb._hair_clip_field(P, D["J"], D["bid"], D["H"])
        clip = _ss(-0.004 * s, 0.0, hc) * (1 - _ss(-0.0025 * s, 0.002 * s, hf))
        A = np.maximum(A, clip * v["stubble"] * np.clip(0.95 + 0.07 * _noise3b(P, 0.0025 * s, 43, lo=0.6, hi=1.6), 0.75, 1.15))
    # the scalp under the hair shell: hair colour with strands (the shell samples these texels too)
    # crowd r21 fix round ("hairline seam", a light line under main's hair-shell edge): the hair colour now starts
    # 2.5 mm below the shell's zero line (it started 1.5 mm below), so the skin that shows under the shell's feathered
    # edge is already hair-toned
    hair = _ss(-0.0025 * s, 0.002 * s, hf) * v["hairline"] ** (1 - _ss(0.0, 0.006 * s, hf))
    hs = 0.5 + 0.5 * np.tanh(2.0 * _noise3(P * np.array([1.0, 0.6, 3.0]), 0.0018 * s, 33))
    A = np.maximum(A, np.clip(hair * (0.88 + 0.12 * hs), 0, 1))
    # strand tone under the shell: darkening only (r20's 0.90..1.10 lightened the skin at the hairline by up to 10 %)
    mul *= np.where(hf > -0.0025 * s, 0.88 + 0.12 * hs, 1.0)[:, None]
    out = np.concatenate([mul * 0.5, A[:, None]], axis=1)
    out = out * fade[:, None] + np.array([0.5, 0.5, 0.5, 0.0]) * (1 - fade[:, None])
    # crowd r21: the painted lid (upper lash) line and lip line as layers, for check_face_registration.py
    _paint_head.features = dict(lidline=lidline * fade, mouthline=lipline * fade)
    return np.clip(out, 0, 1)


def _paint_hand(P, N, cav, m, v, fade, s):
    """Hand albedo multiplier (RGB / 2) and hair mix (A = 0). Bases (estimates, no plate ratio): the nail plate over
    the nail bed reads lighter and pinker than the skin of the back of the hand; the palm has less pigment than the
    back (palmar skin, general anatomy) so it is a little lighter and yellower; knuckle skin a little redder and
    darker; creases darker (cavity); oil and dirt in the creases and under the nail edges, stronger on the grimy face
    variant (machine shop work)."""
    mul = np.ones((len(P), 3))

    def tint(w, r, g, b):
        mul[:] *= 1 + w[:, None] * (np.array([r, g, b]) - 1)
    tint(m["nail"], 1.10, 1.01, 1.00)
    tint(m["palm"], 1.06, 1.03, 0.98)
    tint(m["knuckle"], 1.03, 0.94, 0.93)
    mul *= (0.86 + 0.14 * cav)[:, None]
    mul *= (1 + 0.03 * _noise3(P, 0.010 * s, 71) + 0.02 * _noise3(P, 0.002 * s, 72))[:, None]
    grime = 0.25 + v["grime"]
    nail_edge = m["nail"] * (1 - _ss(0.2, 0.8, m["nail"]))
    g = np.clip(grime * (0.5 * (1 - cav) + 0.6 * nail_edge + 0.35 * m["crease"]), 0, 1)
    tint(0.5 * g, 0.80, 0.77, 0.72)
    out = np.concatenate([mul * 0.5, np.zeros((len(P), 1))], axis=1)
    out = out * fade[:, None] + np.array([0.5, 0.5, 0.5, 0.0]) * (1 - fade[:, None])
    return np.clip(out, 0, 1)


def _paint_eye(theta, phi, aoE):
    """Eye square albedo, linear (absolute, not a multiplier): dull sclera shaded by the lids, a dark iris with a
    limbal ring, pupil (prototype head_proto_build.paint_eye; estimates)."""
    th = np.degrees(theta)
    sclera = np.array([0.40, 0.37, 0.33])
    corner = np.array([0.42, 0.30, 0.28])
    cw = np.clip((np.abs(np.cos(phi)) - 0.6) / 0.4, 0, 1) * np.clip((th - 45) / 30, 0, 1)
    col = sclera * (1 - cw[:, None]) + corner * cw[:, None]
    # crowd r21 fix round ("speckles" on the iris at 0.5 m): the r20 striation had 37 and 91 cycles round an iris
    # about 75 texels in circumference in the 64-texel eye square, at and over the Nyquist limit: it aliased into a
    # ring of dots. Now 9 and 17 cycles (4 texels or more a cycle), smaller amplitude (texture-resolution basis)
    stri = 1 + 0.12 * np.sin(phi * 9 + 2 * np.sin(phi * 5)) + 0.06 * np.sin(phi * 17)
    irisc = np.array([0.075, 0.058, 0.042]) * stri[:, None] * (1 + 0.35 * _g(th - 0.45 * IRIS_DEG, 3.0))[:, None]
    ir = _ss(IRIS_DEG + 0.6, IRIS_DEG - 0.6, th)
    col = col * (1 - ir[:, None]) + irisc * ir[:, None]
    col *= (1 - 0.55 * _g(th - IRIS_DEG + 1.2, 1.6))[:, None]
    pupil = _ss(PUPIL_DEG + 0.5, PUPIL_DEG - 0.5, th)
    # the pupil is black (neutral: no hue for the compression to bleed into a red-brown)
    col = col * (1 - pupil[:, None]) + np.array([0.004, 0.004, 0.004]) * pupil[:, None]
    # crowd r21: the lids' occlusion is no longer baked in here; it is applied once, on indirect light, through the
    # packed AO (aoE) at the runtime's eye share (crowd.ts EYE_AO_SHARE)
    return col


# ------------------------------------------------------------------ output

def _png(path, img):
    img = np.clip(np.round(img * 255), 0, 255).astype(np.uint8)
    h, w, c = img.shape
    raw = b"".join(b"\x00" + img[r].tobytes() for r in range(h))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, {3: 2, 4: 6}[c], 0, 0, 0)) + \
        chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(data)


def _write(pk, albedo, ref, secs, dev, feat=None):
    import build_paths
    src = os.path.join(REPO, build_paths.CHAR_TEX_BUILD)
    os.makedirs(src, exist_ok=True)
    out = os.path.join(REPO, "assets", "char", "tex")
    p_png, a_png = os.path.join(src, "tex.char.skin.packed.png"), os.path.join(src, "tex.char.skin.albedo.png")
    _png(p_png, pk)
    # crowd r21 fix round: the albedo is stored sRGB-encoded (the runtime decodes it, crowd.ts skinTextures): linear
    # 8-bit with lossy compression left the dark iris and pupil (0.004..0.08) a few levels each, which the compression
    # turned into speckles and a red-brown pupil. RGB only; A (the hair mix) stays linear
    albedo = albedo.copy()
    rgb = np.clip(albedo[..., :3], 0, 1)
    albedo[..., :3] = np.where(rgb <= 0.0031308, 12.92 * rgb, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
    _png(a_png, albedo)
    p_web, a_web = os.path.join(out, "tex.char.skin.packed.webp"), os.path.join(out, "tex.char.skin.albedo.webp")
    # lossless: the packed tile holds a normal map and the albedo tiles hold the brows and lash lines; lossy webp
    # blocks showed on both in the prototype's comparison (estimate: sizes recorded below)
    subprocess.run(["cwebp", "-quiet", "-lossless", "-exact", "-metadata", "none", p_png, "-o", p_web], check=True)
    subprocess.run(["cwebp", "-quiet", "-q", "92", "-sharp_yuv", "-exact", "-alpha_q", "100", "-metadata", "none", a_png, "-o", a_web], check=True)
    meta_p = os.path.join(out, "tex.char.atlas.json")
    meta = json.load(open(meta_p))
    files = meta.setdefault("files", {})
    # crowd r21: the face texture stays (b2..b5 and the brow strips of b1 use it)
    files["skin"] = dict(
        albedo=os.path.relpath(a_web, REPO), packed=os.path.relpath(p_web, REPO),
        albedoPx=[TEX_A, TEX_A * TILES], packedPx=[TEX_P, TEX_P], tiles=TILES, faces=FACES, moustacheTiles=True,
        albedoEncoding="sRGB (RGB; A linear)", eyeV=EYE_V, neutralUV=list(NEUTRAL_UV), neutralRoughness=NEUTRAL_ROUGH,
        bytes=dict(albedo=os.path.getsize(a_web), packed=os.path.getsize(p_web)),
        gpuBytes=dict(albedo=TEX_A * TEX_A * TILES * 4, packed=TEX_P * TEX_P * 4),
        variantNames=[gf_name(t) for t in range(TILES)],
        layout="TEXCOORD_2 of the skin vertices (TEXCOORD_0.x = (region + 0.75) / 16; the others + 0.5): head, hands, "
               "eyes, neutral block; one layout for every body (world/blender/char_head.py)",
        apply="albedo tile = face + faces x moustache (look row: G of the body piece texel); colour = eyes ? A.rgb : "
              "mix(region colour x 2 A.rgb, hair colour, A.a); packed: tangent normal (x along +u, y along +v, z "
              "rebuilt), AO (min with the vertex AO), roughness (hair: mix to 0.78 by A.a)",
        rights="Procedural, painted and baked from the CC0 MakeHuman base mesh fit (world/blender/char_head.py); no "
               "photograph or scan")
    meta.setdefault("binding", {})
    with open(meta_p, "w") as f_:
        json.dump(meta, f_, indent=1)
        f_.write("\n")
    if feat is not None:
        # the painted feature layers in the albedo tile's texel grid (rows = glTF v down), with the hash of the albedo
        # they belong to, for world/blender/check_face_registration.py
        import hashlib
        np.savez_compressed(os.path.join(src, "skin_features.npz"), webp_sha=hashlib.sha256(open(a_web, "rb").read()).hexdigest(), **feat)
    log("textures: packed %s (%d B), albedo %s (%d B); %.0f s" % (p_web, os.path.getsize(p_web), a_web, os.path.getsize(a_web), secs))
    return files["skin"]


def gf_name(t):
    import gen_char_faces as gf
    return gf.VARIANTS[t % FACES]["name"] + (", moustache" if t >= FACES else "")
