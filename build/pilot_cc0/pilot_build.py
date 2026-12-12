"""CC0 garment pilot (D055 item 3): ONE dressed man, body b1, never shipped.

Garments come from the MakeHuman community packs (CC0 by every licence line of the item, checked
by pilot_lib.licence_check) fitted to the shipped body shape through their .mhclo bindings
(pilot_lib.fit_positions), skinned by the same binding over the body's bone weights, then
re-cut in this script into 1913 work clothes:
  shirt     toigo_basic_tucked_t-shirt: loosened, sleeves lengthened to above the elbow and rolled
            (a crumpled roll band), one subdivision with sleeve folds, a band collar from the neck
            loop, an open placket at the top with a closed button strip below it (CC0 suit
            buttons, scaled)
  waistcoat toigo_male_suit_3 jacket: sleeves, lapels (the layer over the jacket front) and collar
            cut away, V neck, hem at the waistband with front points, pulled snug over the shirt,
            five of the suit's own buttons (CC0) down the front
  trousers  toigo_wool_pants (as fitted, one subdivision, a break over the boots)
  boots     toigo_ankle_boots_male (as fitted)
  cap       the shipped flat cap (char_rig piece cap_flat) scaled to the head (QA round 09: caps
            oversized); no CC0 cap is usable (D055: the newsboy cap's files say AGPL3)
  apron     a bib apron made by Blender cloth simulation over the posed, dressed body in a working
            pose (place.small_part.magnet.h27), then un-posed to the rest pose by inverse linear
            blend skinning; a neck strap and waist ties as ribbons
  skin      the shipped b1 lod0 skin of head, neck and hands (the same face as the present man,
            so the comparison is about the clothes), forearms and the throat in the shirt opening
            from the dense MakeHuman body where no garment covers it (ray test)
Writes build/pilot_cc0/out/pilot_b1.npz (lod0, lod1, lod2 arrays in the worker array format plus
UV2 = garment texture coordinates and MAT = material id per vertex) and pilot_build.json.

  HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/pilot_cc0/pilot_build.py
"""
import json
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_mh as mh  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402
import pilot_lib as pl  # noqa: E402
import pilot_mesh as pm  # noqa: E402

OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
BID = "b1"
BI = {n: i for i, n in enumerate(cr.BONE_ORDER)}
R = cr.R
# material ids (render and texture side); MAT per vertex in the npz
MATS = ["skin", "shirt", "waistcoat", "trousers", "boots", "apron", "cap", "button", "strap", "body_shipped"]
MI = {n: i for i, n in enumerate(MATS)}
LOG = {}


def smooth(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


class Ctx:
    pass


def context():
    c = Ctx()
    c.sk = cr.Skeleton(cr.BODY_TYPES[BID])
    c.b = mb._base(c.sk)
    c.fr = pl.Frame(BID, c.sk.H)
    o = mh.load_obj()
    c.used = np.array(sorted({i for f in o["groups"]["body"] + o["groups"]["helper-l-eye"] + o["groups"]["helper-r-eye"]
                              for i in f}))
    c.Vb = c.fr.Vc[c.used]                 # undisplaced body (the shipped body's shape before clothing offsets)
    c.Tb = c.b["T"]
    c.Wb = c.b["W"]
    c.Nb = cr.vertex_normals(c.Vb, c.Tb)
    c.bvh = pm.bvh_of(c.Vb, c.Tb)
    c.J = c.b["J"]
    c.Wfull = pl.full_weights(c.fr, c.Wb, c.used)
    return c


def body_weights_at(c, P):
    """Dense weights at points from the nearest body triangle (barycentric)."""
    out = np.zeros((len(P), pm.NB))
    for i, p in enumerate(P):
        q, n, fi, d = c.bvh.find_nearest(Vector(p))
        t = c.Tb[fi]
        a, b_, cc_ = c.Vb[t[0]], c.Vb[t[1]], c.Vb[t[2]]
        bc = mb._bary(np.array(q), a, b_, cc_)
        bc = np.clip(bc, 0, None)
        bc /= max(bc.sum(), 1e-9)
        out[i] = bc[0] * c.Wb[t[0]] + bc[1] * c.Wb[t[1]] + bc[2] * c.Wb[t[2]]
    return out / np.maximum(out.sum(axis=1, keepdims=True), 1e-12)


def nearest_body(c, P):
    Q, N, D = [], [], []
    for p in P:
        q, n, fi, d = c.bvh.find_nearest(Vector(p))
        Q.append(q[:])
        N.append(n[:])
        D.append(np.dot(np.array(p) - np.array(q[:]), np.array(n[:])))
    return np.array(Q), np.array(N), np.array(D)


def orient_from_body(c, G):
    def ref(C):
        Q, N, D = nearest_body(c, C)
        return Q - N * 0.05
    return pm.orient_out(G, ref)


# ----------------------------------------------------------------------------- shirt

def arm_param(c, P, side):
    h, t, _ = c.sk.bones["upperarm_" + side]
    h, t = np.array(h), np.array(t)
    L = np.linalg.norm(t - h)
    a = (t - h) / L
    return (P - h) @ a / L, a, L, h


def make_shirt(c, it):
    G = pm.G_new(it["P"], it["obj"]["F"], it["obj"]["FT"], it["obj"]["VT"], it["Wd"])
    G = orient_from_body(c, G)
    P = G["P"].copy()
    _, _, D0 = nearest_body(c, P)
    moved = np.zeros(len(P), dtype=bool)
    info = {}
    for side, sg in (("L", 1.0), ("R", -1.0)):
        arm_w = G["Wd"][:, BI["upperarm_" + side]] + G["Wd"][:, BI["forearm_" + side]]
        u, a, L, h = arm_param(c, P, side)
        sel = (sg * P[:, 0] > 0.05) & (arm_w > 0.30) & (u > 0.0)
        u_end = float(np.percentile(u[sel], 99.0))
        u_s, u_t = 0.15, 0.80
        k = (u_t - u_s) / max(u_end - u_s, 1e-6)
        nu = np.where(u > u_s, u_s + (u - u_s) * k, u)
        Pn = P.copy()
        Pn[sel] = P[sel] + np.outer(nu[sel] - u[sel], a) * L
        Q, N, _ = nearest_body(c, Pn[sel])
        loose = 0.007 * smooth(u_s, 0.5, nu[sel])
        Pn[sel] = Q + N * (np.maximum(D0[sel], 0.003) + loose)[:, None]
        P[sel] = Pn[sel]
        moved |= sel
        info[side] = dict(u_end_before=round(u_end, 3), u_end_after=u_t, verts=int(sel.sum()))
    # torso: a loose work shirt, not a knit tee (6 mm more ease; 1 cm blousing above the tuck)
    torso = ~moved
    Q, N, D = nearest_body(c, P[torso])
    z = P[torso, 2]
    ztuck = float(it["P"][:, 2].min())
    ease = 0.006 + 0.010 * smooth(ztuck + 0.02, ztuck + 0.06, z) * (1 - smooth(ztuck + 0.08, ztuck + 0.16, z))
    P[torso] = Q + N * (np.maximum(D, 0.002) + ease)[:, None]
    G["P"] = P
    G["Wd"][moved] = body_weights_at(c, P[moved])
    LOG["shirt_sleeves"] = info
    # one subdivision: the CC0 tee has 1350 quads; folds and the bands need finer rings
    G = pm.subdivide(G, 1, "shirt_sub")
    G = orient_from_body(c, G)
    P = G["P"]
    Nv = pm.vnormals(P, G["F"])
    # sleeve folds: rings of compression above the roll, wandering round the arm (sculpted, estimate)
    for side, sg in (("L", 1.0), ("R", -1.0)):
        u, a, L, h = arm_param(c, P, side)
        arm_w = G["Wd"][:, BI["upperarm_" + side]] + G["Wd"][:, BI["forearm_" + side]]
        sel = (sg * P[:, 0] > 0.05) & (arm_w > 0.3) & (u > 0.25)
        rad = P - h - np.outer((P - h) @ a, a)
        ref = np.cross(a, [0, 0, 1.0])
        ref /= np.linalg.norm(ref)
        th = np.arctan2(rad @ np.cross(a, ref), rad @ ref)
        s = u * L
        disp = 0.0028 * np.sin(2 * np.pi * s / 0.034 + 1.8 * np.sin(th + 0.7 * sg) + 0.9 * np.sin(2 * th)) \
            * smooth(0.25, 0.45, u) * (1 - smooth(0.74, 0.79, u))
        P[sel] += Nv[sel] * disp[sel, None]
    G["P"] = P
    # rolled cuffs from the sleeve-end loops
    loops = pm.boundary_loops(G["F"])
    parts = [G]
    bands = []
    for side, sg in (("L", 1.0), ("R", -1.0)):
        u, a, L, h = arm_param(c, P, side)
        cand = [lp for lp in loops if np.mean(sg * P[lp, 0]) > 0.1]
        lp = max(cand, key=lambda l: np.mean(u[l]))
        Pl = P[lp]
        ctr = Pl.mean(axis=0)
        A = np.tile(a, (len(lp), 1))
        Nr = Pl - ctr - np.outer((Pl - ctr) @ a, a)
        Nr /= np.linalg.norm(Nr, axis=1, keepdims=True)
        m = len(lp)
        th = np.linspace(0, 2 * np.pi, m, endpoint=False)
        jit = [0.25 * np.sin(3 * th + k) + 0.15 * np.sin(5 * th + 2 * k) for k in range(8)]
        prof = [(-0.034, 0.000), (-0.036, 0.007), (-0.028, 0.013), (-0.010, 0.016), (0.008, 0.015),
                (0.020, 0.010), (0.022, 0.004), (0.016, -0.001)]
        bd = pm.band(Pl, Nr, A, G["Wd"][lp], prof, closed=True, jitter=jit)
        bd["VT"] = np.array([[i / m * 2.0, k * 0.02] for k in range(len(prof)) for i in range(m)])
        bd["FT"] = [tuple(f) for f in bd["F"]]
        bands.append(bd)
    # band collar on the neck loop
    # the neck opening: the longest boundary loop near the neck (the tee also has small open loops)
    zneck_j = float(c.J["neck"].z)
    per = [float(np.linalg.norm(np.diff(P[lp + lp[:1]], axis=0), axis=1).sum()) for lp in loops]
    LOG["shirt_loops"] = [dict(n=len(lp), z=round(float(np.mean(P[lp, 2])), 3), perimeter=round(p_, 3))
                          for lp, p_ in zip(loops, per)]
    cand = [k for k, lp in enumerate(loops) if np.mean(P[lp, 2]) > zneck_j - 0.10]
    nl = loops[max(cand, key=lambda k: per[k])]
    Pl = P[nl]
    U = np.array(c.sk.bones["neck"][1]) - np.array(c.sk.bones["neck"][0])
    U /= np.linalg.norm(U)
    # rings by rays from the neck axis outwards (keeps the loop order): the band starts 1.5 cm
    # below the tee's neck edge (over its knit rib) and stands 5.5 mm off the shipped neck skin
    nh = np.array(c.sk.bones["neck"][0])
    sh_any = pm.bvh_of(np.concatenate([c.Vb, P]), [tuple(t) for t in c.Tb] + [tuple(int(i) + len(c.Vb) for i in f) for f in G["F"]])
    rad = Pl - nh - np.outer((Pl - nh) @ U, U)
    rad /= np.linalg.norm(rad, axis=1, keepdims=True)
    hl = (Pl - nh) @ U

    def ring_at(dh, off, bvh):
        out = []
        for k in range(len(Pl)):
            o = Pl[k] + U * dh + rad[k] * 0.03
            h = bvh.ray_cast(Vector(o), Vector(-rad[k]), 0.08)
            out.append((np.array(h[0][:]) if h[0] is not None else Pl[k] + U * dh) + rad[k] * off)
        return np.array(out)
    rings = [ring_at(-0.026, 0.0025, sh_any), ring_at(-0.012, 0.0035, sh_any), ring_at(-0.002, 0.0045, sh_any)]
    neck_bvh = c.sh_bvh
    for hgt in (0.006, 0.018, 0.030):
        rings.append(ring_at(hgt, 0.0055, neck_bvh))
    top = rings[-1]
    ctr = top.mean(axis=0)
    inward = ctr - top
    inward /= np.linalg.norm(inward, axis=1, keepdims=True)
    rings.append(top + inward * 0.0025 + U * 0.001)
    rings.append(top + inward * 0.0030 - U * 0.008)
    m = len(nl)
    Vc_ = np.concatenate(rings)
    Fc = []
    for k in range(len(rings) - 1):
        for i in range(m):
            j = (i + 1) % m
            Fc.append((k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i))
    col = pm.G_new(Vc_, Fc, Wd=np.tile(G["Wd"][nl], (len(rings), 1)))
    col["VT"] = np.array([[i / m * 1.5, k * 0.01] for k in range(len(rings)) for i in range(m)])
    col["FT"] = [tuple(f) for f in Fc]
    # the open neck: a slit down the front, the collar open over it
    front_y = float(np.percentile(P[:, 1], 2))
    nfront = Pl[np.argmin(np.abs(Pl[:, 0]) + 10 * (Pl[:, 1] > ctr[1]))]
    z_open = float(nfront[2])
    z_slit = z_open - 0.105
    C = pm.fcentres(G)
    cut = (np.abs(C[:, 0]) < 0.0105) & (C[:, 1] < ctr[1]) & (C[:, 2] > z_slit)
    G = pm.keep_faces(G, ~cut)
    Cc = pm.fcentres(col)
    col = pm.keep_faces(col, ~((np.abs(Cc[:, 0]) < 0.013) & (Cc[:, 1] < ctr[1])))
    for g in (G, col):
        Pg = g["P"]
        fr_ = (Pg[:, 1] < ctr[1]) & (np.abs(Pg[:, 0]) < 0.07)
        dx = np.sign(Pg[:, 0]) * 0.011 * smooth(z_slit, z_open + 0.01, Pg[:, 2]) * (1 - np.abs(Pg[:, 0]) / 0.07)
        Pg[fr_, 0] += dx[fr_]
    LOG["shirt_open"] = dict(z_neck_front=round(z_open, 3), slit_bottom=round(z_slit, 3))
    G["TAGZ"] = np.array([z_slit, z_open])
    return G, bands + [col], dict(z_slit=z_slit, z_open=z_open, ztuck=ztuck, front_y=front_y, neck_h=nh, neck_u=U,
                                  collar_top=float(np.min((rings[-3] - nh) @ U)))


def surface_strip(c, bvh_s, path_pts, lateral, width, lift, Wfn):
    """A strip lying on a surface along path points (each projected onto the surface)."""
    rows = []
    for p in path_pts:
        q, n, _, _ = bvh_s.find_nearest(Vector(p))
        rows.append((np.array(q[:]), np.array(n[:])))
    V, F = [], []
    for k, (q, n) in enumerate(rows):
        t = lateral - n * np.dot(lateral, n)
        t /= np.linalg.norm(t)
        V += [q - t * width / 2, q - t * width / 2 + n * lift, q + t * width / 2 + n * lift, q + t * width / 2]
        if k:
            o = 4 * (k - 1)
            for a in range(3):
                F.append((o + a, o + a + 1, o + 4 + a + 1, o + 4 + a))
    V = np.array(V)
    return pm.G_new(V, F, Wd=Wfn(V))


def disc(centre, normal, radius, height, nseg, Wrow):
    n = normal / np.linalg.norm(normal)
    t = np.cross(n, [0, 0, 1.0])
    if np.linalg.norm(t) < 1e-6:
        t = np.cross(n, [1.0, 0, 0])
    t /= np.linalg.norm(t)
    b = np.cross(n, t)
    V = [centre, centre + n * height]
    for k in range(nseg):
        a = 2 * np.pi * k / nseg
        d = np.cos(a) * t + np.sin(a) * b
        V += [centre + d * radius, centre + d * radius * 0.92 + n * height]
    V = np.array(V)
    F = []
    for k in range(nseg):
        j = (k + 1) % nseg
        F.append((2 + 2 * k, 2 + 2 * j, 3 + 2 * j, 3 + 2 * k))
        F.append((1, 3 + 2 * k, 3 + 2 * j))
    return pm.G_new(V, F, Wd=np.tile(Wrow, (len(V), 1)))


def shirt_placket(c, G, marks):
    bvh_s = pm.bvh_of(G["P"], G["F"])
    Wfn = lambda V: body_weights_at(c, V)  # noqa: E731
    parts = []
    # closed strip from the slit bottom down to the trouser top
    zs = np.arange(marks["ztuck"] + 0.03, marks["z_slit"] + 0.012, 0.012)
    path = []
    for z in zs:
        hit = bvh_s.ray_cast(Vector((0.0, -1.0, z)), Vector((0, 1, 0)))
        if hit[0] is not None:
            path.append(np.array(hit[0][:]))
    if len(path) > 2:
        parts.append(surface_strip(c, bvh_s, path, np.array([1.0, 0, 0]), 0.028, 0.0022, Wfn))
        for zb in (marks["z_slit"] - 0.015, marks["z_slit"] - 0.10, marks["z_slit"] - 0.185):
            hit = bvh_s.ray_cast(Vector((0.0, -1.0, zb)), Vector((0, 1, 0)))
            if hit[0] is not None:
                p, n = np.array(hit[0][:]), np.array(hit[1][:])
                parts.append(disc(p + n * 0.0022, n, 0.0052, 0.0018, 8, body_weights_at(c, p[None])[0]))
    return parts


# ----------------------------------------------------------------------------- waistcoat

def make_waistcoat(c, it, shirt_G, trousers_G, marks):
    clo = it["obj"]
    P, Wd = it["P"], it["Wd"]
    G = pm.G_new(P, clo["F"], clo["FT"], clo["VT"], Wd)
    # components: the jacket is the largest; front buttons are the 65-vertex discs near x = 0
    par = list(range(len(P)))

    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    for f in G["F"]:
        for k in f[1:]:
            ra, rb = find(f[0]), find(k)
            if ra != rb:
                par[ra] = rb
    roots = np.array([find(i) for i in range(len(P))])
    vals, cnt = np.unique(roots, return_counts=True)
    jacket_root = vals[np.argmax(cnt)]
    froot = np.array([roots[f[0]] for f in G["F"]])
    button_roots = [r for r, n in zip(vals, cnt) if n == 65 and abs(P[roots == r, 0].mean()) < 0.03]
    btn = pm.keep_faces(G, froot == button_roots[0]) if button_roots else None
    G = pm.keep_faces(G, froot == jacket_root)
    G = orient_from_body(c, G)
    P = G["P"]
    arm = sum(G["Wd"][:, BI[n + s]] for n in ("upperarm_", "forearm_", "hand_") for s in "LR")
    Cf = pm.fcentres(G)
    Nf = pm.fnormals(G)
    farm = np.array([arm[list(f)].max() for f in G["F"]])
    # lapel and collar fall: faces with another jacket face just beneath them (inward)
    bvh_j = pm.bvh_of(P, G["F"])
    over = np.zeros(len(G["F"]), dtype=bool)
    for k, (cf, nf) in enumerate(zip(Cf, Nf)):
        o = Vector(cf - nf * 0.0015)
        h = bvh_j.ray_cast(o, Vector(-nf), 0.03)
        if h[0] is not None:
            over[k] = True
    J = c.J
    zneck = float(J["neck"].z)
    zwb = float(trousers_G["P"][:, 2].max())          # trouser top (waistband)
    front = Cf[:, 1] < -0.02
    ax = np.abs(Cf[:, 0])
    z_v = (zneck - 0.20) + np.clip(ax / 0.085, 0, 1) * 0.20
    hem = np.where(front, zwb - 0.035 - 0.055 * np.clip(1 - ax / 0.11, 0, 1), zwb - 0.03)
    keep = (farm < 0.22) & ~over & (Cf[:, 2] > hem) & ~(front & (Cf[:, 2] > z_v)) & (Cf[:, 2] < zneck - 0.005)
    G = pm.keep_faces(G, keep)
    # keep the main piece only (the cuts can leave islands)
    par = list(range(len(G["P"])))
    for f in G["F"]:
        for k in f[1:]:
            ra, rb = find(f[0]), find(k)
            if ra != rb:
                par[ra] = rb
    roots = np.array([find(i) for i in range(len(G["P"]))])
    vals, cnt = np.unique(roots, return_counts=True)
    froot = np.array([roots[f[0]] for f in G["F"]])
    G = pm.keep_faces(G, froot == vals[np.argmax(cnt)])
    # snug over the shirt and trousers: the outer layer beneath + 6 mm
    bvh_sh = pm.bvh_of(shirt_G["P"], shirt_G["F"])
    bvh_tr = pm.bvh_of(trousers_G["P"], trousers_G["F"])
    P = G["P"]
    Q, N, D = nearest_body(c, P)
    newP = P.copy()
    for i in range(len(P)):
        o, n = Vector(Q[i] - N[i] * 0.004), Vector(N[i])
        d = 0.010
        for bv in (bvh_sh, bvh_tr):
            h = bv.ray_cast(o, n, 0.10)
            if h[0] is not None:
                d = max(d, h[3] - 0.004)
        newP[i] = Q[i] + N[i] * (d + 0.0065)
    G["P"] = newP
    G["Wd"] = body_weights_at(c, newP)
    # straighten the cut edges (the jacket topology leaves steps)
    for lp in pm.boundary_loops(G["F"]):
        Pl = G["P"][lp]
        for _ in range(3):
            Pl = 0.5 * Pl + 0.25 * (np.roll(Pl, 1, axis=0) + np.roll(Pl, -1, axis=0))
        G["P"][lp] = Pl
    parts = []
    if btn is not None:
        bvh_w = pm.bvh_of(G["P"], G["F"])
        b0 = btn["P"]
        bc = b0.mean(axis=0)
        zs = np.linspace(zneck - 0.185, zwb - 0.055, 5)
        for z in zs:
            h = bvh_w.ray_cast(Vector((0.0, -1.0, z)), Vector((0, 1, 0)))
            if h[0] is None:
                continue
            p, n = np.array(h[0][:]), np.array(h[1][:])
            # the suit button's own axis: its thinnest direction
            U, S, Vt = np.linalg.svd(b0 - bc)
            ax_b = Vt[2] if np.dot(Vt[2], [0, -1, 0]) > 0 else -Vt[2]
            Rm = np.array(_rot_between(-ax_b, -n))
            Pb = (b0 - bc) @ Rm.T * 0.62 + p + n * 0.002
            g = pm.G_new(Pb, btn["F"], btn["FT"], btn["VT"], np.tile(body_weights_at(c, p[None])[0], (len(Pb), 1)))
            parts.append(g)
    LOG["waistcoat"] = dict(faces=len(G["F"]), lapel_faces_removed=int(over.sum()), buttons=len(parts),
                            hem_side=round(zwb - 0.03, 3), v_bottom=round(zneck - 0.20, 3))
    return G, parts


def _rot_between(a, b):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    s = np.linalg.norm(v)
    cth = np.dot(a, b)
    if s < 1e-8:
        return np.eye(3) if cth > 0 else -np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx * ((1 - cth) / s ** 2)


# ----------------------------------------------------------------------------- trousers

def make_trousers(c, it, boots_top):
    G = pm.G_new(it["P"], it["obj"]["F"], it["obj"]["FT"], it["obj"]["VT"], it["Wd"])
    G = orient_from_body(c, G)
    G = pm.subdivide(G, 1, "trousers_sub")
    G = orient_from_body(c, G)
    P = G["P"]
    Nv = pm.vnormals(P, G["F"])
    # break over the boots and soft folds behind the knee (sculpted, estimate)
    z = P[:, 2]
    th = np.arctan2(P[:, 1], P[:, 0] - np.sign(P[:, 0]) * 0.09)
    brk = 0.0045 * np.sin(2 * np.pi * z / 0.045 + 1.5 * np.sin(2 * th)) * smooth(boots_top + 0.10, boots_top - 0.02, z)
    kz = float(c.J["l-knee"].z)
    knee = 0.003 * np.sin(2 * np.pi * (z - kz) / 0.03 + np.sin(3 * th)) * np.exp(-((z - kz) / 0.05) ** 2) * (P[:, 1] > 0)
    P += Nv * (brk + knee)[:, None]
    G["P"] = P
    return G


# ----------------------------------------------------------------------------- apron (cloth)

def apron_rest_sheet(c, surf_bvh, zwb, zneck, z_hem):
    """Rest-pose apron sheet: bib on the chest, skirt hanging from the waist contour (front arc)."""
    sp = 0.015
    # waist contour at the tie height, front arc by arc length
    zt = zwb - 0.01
    ang = np.radians(np.linspace(-110, 110, 221))
    ring = []
    for a in ang:
        d = Vector((math.sin(a), -math.cos(a), 0.0))
        o = Vector((0, 0, zt)) + d * 0.6
        h = surf_bvh.ray_cast(o, -d, 1.0)
        ring.append(np.array(h[0][:]) + np.array(d[:]) * 0.006 if h[0] is not None else None)
    ring = np.array([r for r in ring if r is not None])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))])
    s -= s[np.argmin(np.abs(ring[:, 0]) + 10.0 * (ring[:, 1] > 0))]
    half = 0.31
    cols = np.arange(-half, half + 1e-9, sp)
    top = np.stack([np.interp(cols, s, ring[:, k]) for k in range(3)], axis=1)
    nrow = int(round((zt - z_hem) / sp)) + 1
    V, idx = [], {}
    for r in range(nrow):
        for k, x in enumerate(cols):
            p = top[k].copy()
            p[2] = zt - r * sp
            # start clear of the thighs: push the lower rows forward
            p[1] -= 0.050 * smooth(0, 12, r)
            idx[("s", r, k)] = len(V)
            V.append(p)
    # bib: columns of the skirt's middle, rows up the chest on the shirt/waistcoat surface
    mid = [k for k, x in enumerate(cols) if abs(x) <= 0.135 + 1e-9]
    ztop = zneck - 0.115
    nb = int(round((ztop - zt) / sp))
    for r in range(1, nb + 1):
        z = zt + r * sp
        for k in mid:
            x = cols[k] * (1 - 0.10 * r / nb)
            h = surf_bvh.ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))
            p = np.array(h[0][:]) - np.array([0, 0.007, 0]) if h[0] is not None else np.array([x, -0.15, z])
            idx[("b", r, k)] = len(V)
            V.append(p)
    F = []
    for r in range(nrow - 1):
        for k in range(len(cols) - 1):
            F.append((idx[("s", r, k)], idx[("s", r, k + 1)], idx[("s", r + 1, k + 1)], idx[("s", r + 1, k)]))
    for r in range(0, nb):
        for a, b_ in zip(mid[:-1], mid[1:]):
            lo = (lambda kk: idx[("s", 0, kk)]) if r == 0 else (lambda kk, rr=r: idx[("b", rr, kk)])
            F.append((idx[("b", r + 1, a)], idx[("b", r + 1, b_)], lo(b_), lo(a)))
    V = np.array(V)
    VT = np.array([[p[0] / 0.6 + 0.5, p[2] / 0.6] for p in V])
    # the bib lies on the chest: its rows bridge the hollows (smoothed, never under the surface)
    # and its upper two thirds are pinned (held by the neck strap and tucked against the chest)
    bib_ids = np.array([idx[("b", r, k)] for r in range(1, nb + 1) for k in mid])
    V = np.array(V)
    y0 = V[bib_ids, 1].copy()
    grid = {(r, k): idx[("b", r, k)] for r in range(1, nb + 1) for k in mid}
    for _ in range(25):
        ny = V[:, 1].copy()
        for (r, k), i in grid.items():
            nbr = [grid.get((r + dr, k + dk)) for dr, dk in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            nbr = [j for j in nbr if j is not None]
            ny[i] = np.mean(V[nbr, 1])
        V[bib_ids, 1] = np.minimum(ny[bib_ids], y0)
    V = list(V)
    pin = [idx[("s", 0, k)] for k in range(len(cols))] + [idx[("b", r, k)] for r in range(max(1, nb // 3), nb + 1) for k in mid]
    G = pm.G_new(V, F, [tuple(f) for f in F], VT)
    return G, pin, dict(cols=len(cols), skirt_rows=nrow, bib_rows=nb, z_tie=zt, z_bib_top=ztop, ring=ring)


def apron_weights(c, P, zt):
    Wd = body_weights_at(c, P)
    # below the waist the skirt follows the thigh it lies on (his left is +X), a little of the hips
    hang = np.zeros_like(Wd)
    wl = smooth(-0.05, 0.05, P[:, 0])
    hang[:, BI["hips"]] = 0.20
    hang[:, BI["thigh_L"]] = 0.80 * wl
    hang[:, BI["thigh_R"]] = 0.80 * (1 - wl)
    t = smooth(zt - 0.02, zt - 0.22, P[:, 2])[:, None]
    W = (1 - t) * Wd + t * hang
    return W / W.sum(axis=1, keepdims=True)


def lbs_dense(c, P, Wd, S):
    J, W = pl.top4(Wd)
    X, _ = cr.lbs(dict(V=P, J=J, W=W), S)
    return X


CLOTH = dict(mass=0.3, tension=15.0, compression=15.0, shear=5.0, bending=2.5, self_dist=0.004, damping=5.0, air=1.0,
             quality=10, frames=75, ramp=(12, 42), col_dist=0.003, col_thick=0.003, friction=5.0)   # Blender's cotton preset (estimate for canvas)


def _yaw_frame(S):
    """Yaw about +Z and horizontal translation of the hips' skinning matrix (4x4)."""
    M = np.array(S[BI["hips"]])
    f = M[:3, :3] @ np.array([0.0, -1.0, 0.0])
    yaw = math.atan2(f[0], -f[1])
    cy, sy = math.cos(yaw), math.sin(yaw)
    T = np.eye(4)
    T[:3, :3] = [[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]
    # translation: where the hips joint went, horizontally
    T[0, 3], T[1, 3] = M[0, 3], M[1, 3]
    return T


def _xf(T, P):
    return P @ T[:3, :3].T + T[:3, 3]


def _pose_key(ob, X, ramp):
    ob.shape_key_add(name="Basis")
    k = ob.shape_key_add(name="pose")
    k.data.foreach_set("co", np.asarray(X, dtype=np.float32).ravel())
    k.value = 0.0
    k.keyframe_insert("value", frame=ramp[0])
    k.value = 1.0
    k.keyframe_insert("value", frame=ramp[1])


def make_apron(c, garments_rest, work_pose, params=None):
    """Cloth simulation of the bib apron over the posed, dressed body."""
    prm = dict(CLOTH, **(params or {}))
    surf = pm.merge(garments_rest)
    surf_bvh = pm.bvh_of(surf["P"], surf["F"])
    zwb = c.zwb
    zneck = float(c.J["neck"].z)
    z_hem = 0.40 * c.sk.H / 1.7
    G, pin, info = apron_rest_sheet(c, surf_bvh, zwb, zneck, z_hem)
    G["Wd"] = apron_weights(c, G["P"], info["z_tie"])
    S = cr.skin_matrices(c.sk, work_pose)
    # collider: body + garments in the working pose
    col_parts = [pm.G_new(c.Vb, [tuple(t) for t in c.Tb], Wd=c.Wb)] + garments_rest
    colG = pm.merge(col_parts)
    # the clip places and turns the whole man (root and hips yaw, step): taken out for the
    # simulation so the rest -> pose ramp is lean and limbs only, put back afterwards
    Tf = _yaw_frame(S)
    Ti = np.linalg.inv(Tf)
    colX = _xf(Ti, lbs_dense(c, colG["P"], colG["Wd"], S))
    GX = _xf(Ti, lbs_dense(c, G["P"], G["Wd"], S))
    sc = bpy.context.scene
    nfr = int(prm["frames"])
    sc.frame_start, sc.frame_end = 1, nfr
    # the cloth settles on the standing (rest) body, then body and pins move into the working pose
    # (shape keys rest -> pose over the ramp frames) and it settles again; its rest lengths are the
    # flat sheet's
    col_ob = pm.to_object(colG, "collider", groups=False)
    _pose_key(col_ob, colX, prm["ramp"])
    col_ob.modifiers.new("col", "COLLISION")
    col_ob.collision.thickness_outer = prm["col_thick"]
    col_ob.collision.cloth_friction = prm["friction"]
    ob = pm.to_object(G, "apron", groups=False)
    _pose_key(ob, GX, prm["ramp"])
    vg = ob.vertex_groups.new(name="pin")
    vg.add([int(i) for i in pin], 1.0, "REPLACE")
    cl = ob.modifiers.new("cloth", "CLOTH")
    st = cl.settings
    st.quality = int(prm["quality"])
    st.mass = prm["mass"]
    st.tension_stiffness = prm["tension"]
    st.compression_stiffness = prm["compression"]
    st.shear_stiffness = prm["shear"]
    st.bending_stiffness = prm["bending"]
    st.tension_damping = prm["damping"]
    st.compression_damping = prm["damping"]
    st.shear_damping = prm["damping"]
    st.air_damping = prm["air"]
    st.vertex_group_mass = "pin"
    cl.collision_settings.distance_min = prm["col_dist"]
    cl.collision_settings.use_self_collision = True
    cl.collision_settings.self_distance_min = prm["self_dist"]
    cl.collision_settings.collision_quality = 4
    cl.point_cache.frame_start = 1
    cl.point_cache.frame_end = nfr
    t0 = time.time()
    for f in range(1, nfr + 1):
        sc.frame_set(f)
    out = pm.from_evaluated(ob, groups=False)
    LOG["apron_sim"] = dict(params=prm, frames=nfr, seconds=round(time.time() - t0, 1), verts=len(out["P"]), **{k: v for k, v in info.items() if k != "ring"})
    pm.remove_object(ob)
    pm.remove_object(col_ob)
    Xw = _xf(Tf, out["P"])
    # un-pose: inverse of each vertex's blended skinning matrix
    Jt, Wt = pl.top4(G["Wd"])
    M = np.einsum("vk,vkij->vij", Wt, S[Jt])
    Xh = np.concatenate([Xw, np.ones((len(Xw), 1))], axis=1)
    Xr = np.einsum("vij,vj->vi", np.linalg.inv(M), Xh)[:, :3]
    G["P"] = Xr
    G = orient_from_body(c, G)
    G["XW"] = Xw
    return G, info


def ribbon_path(points, n=40):
    P = np.array(points)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, P[:, k]) for k in range(3)], axis=1)


def apron_straps(c, apron, surf_bvh, info):
    Wfn = lambda V: body_weights_at(c, V)  # noqa: E731
    P = apron["P"]
    zt = info["z_tie"]
    ztop = info["z_bib_top"]
    parts = []
    # neck strap: from the bib's top corners over the shoulders round the back of the neck
    top = P[np.abs(P[:, 2] - P[:, 2].max()) < 0.02]
    cl, cr_ = top[np.argmax(top[:, 0])], top[np.argmin(top[:, 0])]
    zn = float(c.J["neck"].z)
    pts = [cl, np.array([0.065, -0.02, zn + 0.005]), np.array([0.055, 0.045, zn + 0.02]), np.array([0.0, 0.07, zn + 0.025]),
           np.array([-0.055, 0.045, zn + 0.02]), np.array([-0.065, -0.02, zn + 0.005]), cr_]
    path = ribbon_path(pts, 50)
    proj = []
    for p in path:
        q, n, _, _ = surf_bvh.find_nearest(Vector(p))
        proj.append(np.array(q[:]) + np.array(n[:]) * 0.004)
    parts.append(_ribbon(np.array(proj), surf_bvh, 0.016, Wfn))
    # waist ties: continue the waist line round the back
    ring = info["ring"]
    back = []
    for a in np.radians(np.linspace(100, 260, 60)):
        d = Vector((math.sin(a), -math.cos(a), 0.0))
        h = surf_bvh.ray_cast(Vector((0, 0, zt)) + d * 0.6, -d, 1.0)
        if h[0] is not None:
            back.append(np.array(h[0][:]) + np.array(d[:]) * 0.007)
    if len(back) > 3:
        parts.append(_ribbon(np.array(back), surf_bvh, 0.014, Wfn))
    return parts


def _ribbon(path, bvh, width, Wfn):
    V, F = [], []
    for k, p in enumerate(path):
        q, n, _, _ = bvh.find_nearest(Vector(p))
        n = np.array(n[:])
        tng = path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]
        tng /= max(np.linalg.norm(tng), 1e-9)
        side = np.cross(n, tng)
        side /= max(np.linalg.norm(side), 1e-9)
        V += [p - side * width / 2, p + side * width / 2]
        if k:
            o = 2 * (k - 1)
            F.append((o, o + 1, o + 3, o + 2))
    V = np.array(V)
    G = pm.G_new(V, F, Wd=Wfn(V))
    G["VT"] = np.array([[k / len(path) * 4, j * 0.05] for k in range(len(path)) for j in range(2)])
    G["FT"] = [tuple(f) for f in F]
    return G


# ----------------------------------------------------------------------------- skin and cap

def visible_body(c, covers, shipped_head):
    """Dense body faces not covered by any garment (ray along the normal), minus head and hands."""
    bv = pm.bvh_of(covers["P"], covers["F"])
    vis = np.zeros(len(c.Vb), dtype=bool)
    for i, (p, n) in enumerate(zip(c.Vb, c.Nb)):
        h = bv.ray_cast(Vector(p + n * 0.0005), Vector(n), 0.08)
        vis[i] = h[0] is None
    reg = c.b["reg"]
    skip = np.isin(reg, [R["skin_head"], R["hair"], R["eyes"], R["skin_hands"], R["moustache"], R["boots"], R["neck"]])
    T = c.Tb
    tv = vis[T].any(axis=1) & ~skip[T].any(axis=1)
    # the dense neck below the band's top fills in under the trimmed shipped neck skin (it is slimmer,
    # so it lies inside the shipped skin where both exist)
    hh = (c.Vb - shipped_head["neck_h"]) @ shipped_head["neck_u"]
    neck_fill = (reg == R["neck"]) & (hh < shipped_head["collar_top"] + 0.035)
    tv |= neck_fill[T].all(axis=1)
    # the neck belongs to the shipped skin above the collar; keep only what lies below the collar top
    used = np.unique(T[tv])
    G = pm.G_new(c.Vb, [tuple(t) for t in T[tv]], Wd=c.Wb)
    G = pm.keep_faces(G, np.ones(len(G["F"]), dtype=bool))
    return G


def shipped_skin(c, arr0):
    """The shipped lod0 skin of head, neck and hands (body piece minus feet/boots), its brows,
    lashes and hair shell; as arrays."""
    P_, REG = arr0["PIECE"], arr0["REG"]
    keep_v = (P_ == cr.PC["body"]) & np.isin(REG, [R["skin_head"], R["skin_hands"], R["hair"], R["eyes"],
                                                     R["neck"], R["moustache"]])
    F = arr0["F"]
    tk = keep_v[F].all(axis=1)
    used = np.unique(F[tk])
    remap = -np.ones(len(arr0["V"]), dtype=np.int64)
    remap[used] = np.arange(len(used))
    out = {k: arr0[k][used] for k in ("V", "N", "J", "W", "REG", "PIECE", "LAYER")}
    out["F"] = remap[F[tk]]
    out["UV2"] = np.zeros((len(used), 2))
    out["WEAR"] = arr0["WEAR"][used] if "WEAR" in arr0 else np.ones(len(used))
    return out


def scaled_cap(c, arr0, piece="cap_flat"):
    P_ = arr0["PIECE"]
    keep_v = P_ == cr.PC[piece]
    F = arr0["F"]
    tk = keep_v[F].all(axis=1)
    used = np.unique(F[tk])
    remap = -np.ones(len(arr0["V"]), dtype=np.int64)
    remap[used] = np.arange(len(used))
    cap = {k: arr0[k][used].copy() for k in ("V", "N", "J", "W", "REG", "PIECE", "LAYER")}
    cap["F"] = remap[F[tk]]
    # head width at the band (scalp of the dense body above the eyes)
    eye_z = 0.5 * (c.J["l-eye"].z + c.J["r-eye"].z)
    hv = c.Vb[(c.Vb[:, 2] > eye_z + 0.02) & (np.abs(c.Vb[:, 1] - c.J["head"].y) < 0.2)]
    head_w = float(hv[:, 0].max() - hv[:, 0].min())
    head_d = float(hv[:, 1].max() - hv[:, 1].min())
    cv = cap["V"]
    cap_w = float(cv[:, 0].max() - cv[:, 0].min())
    # crown width (without the peak): the back 60 % of the cap's depth
    crown = cv[cv[:, 1] > cv[:, 1].min() + 0.4 * (cv[:, 1].max() - cv[:, 1].min())]
    crown_w = float(crown[:, 0].max() - crown[:, 0].min())
    target = head_w + 2 * 0.025            # an eight-piece crown standing 2.5 cm out at the sides (estimate)
    k = min(1.0, target / crown_w)
    band = cv[cv[:, 2] < cv[:, 2].min() + 0.03]
    pivot = np.array([band[:, 0].mean(), band[:, 1].mean(), float(cv[:, 2].min())])
    # width scales to the head; depth only so far that the crown's back still covers the back of the
    # head and hair (head is long, not round): back edge 1.5 cm behind the hair's back
    hair_back = float(arr0["V"][(P_ == cr.PC["body"]) & (arr0["REG"] == R["hair"]), 1].max())
    kd = max(k, (hair_back + 0.015 - pivot[1]) / max(float(cv[:, 1].max()) - pivot[1], 1e-6))
    kd = min(kd, 1.0)
    LOG["cap_y"] = dict(cap_y=[round(float(cv[:, 1].min()), 4), round(float(cv[:, 1].max()), 4)],
                        hair_back=round(hair_back, 4), pivot_y=round(float(pivot[1]), 4), kd=round(kd, 3))
    cap["V"] = (cv - pivot) * np.array([k, kd, 0.85 + 0.15 * k]) + pivot
    # clear of the scalp and hair shell: at least 7 mm over the bare head (char_mh_build CAP_OVER_SCALP 6.5 mm)
    pushed = 0
    for _ in range(4):
        V = cap["V"]
        for i, p in enumerate(V):
            q, n, _, d = c.bvh.find_nearest(Vector(p))
            h = float(np.dot(p - np.array(q[:]), np.array(n[:])))
            if h < 0.007:
                V[i] = p + np.array(n[:]) * (0.007 - h)
                pushed += 1
    # and clear of the shipped hair shell (it stands off the scalp; the smaller cap otherwise lets the
    # hair through at the back): 3 mm over it
    hair_v = (P_ == cr.PC["body"]) & (arr0["REG"] == R["hair"])
    hf = F[hair_v[F].all(axis=1)]
    if len(hf):
        hb = pm.bvh_of(arr0["V"], [tuple(int(i) for i in f) for f in hf])
        for _ in range(4):
            V = cap["V"]
            for i, p in enumerate(V):
                q, n, _, d = hb.find_nearest(Vector(p), 0.03)
                if q is None:
                    continue
                h = float(np.dot(p - np.array(q[:]), np.array(n[:])))
                if h < 0.003:
                    V[i] = p + np.array(n[:]) * (0.003 - h)
                    pushed += 1
    LOG["cap_pushed_vertex_steps"] = pushed
    LOG["cap"] = dict(head_width=round(head_w, 4), head_depth=round(head_d, 4), cap_width=round(cap_w, 4),
                      crown_width=round(crown_w, 4), scale=round(k, 3), target_crown=round(target, 4))
    cap["UV2"] = np.zeros((len(used), 2))
    return cap


# ----------------------------------------------------------------------------- main

def main():
    t0 = time.time()
    c = context()
    sk = c.sk
    arr0 = cr.body_arrays(sk, 0)
    items = {k: pl.load_item(k, c.fr, c.Wfull) for k in pl.ITEMS}
    prov = {k: dict(item=it["item"], pack=it["pack"], used=it["used_files"],
                    rows=[r for r in it["rows"] if r["file"].split("/")[-1] in it["used_files"]],
                    all_rows=it["rows"]) for k, it in items.items()}
    refused = {}
    for k, (pack, item) in pl.REFUSED.items():
        ok, rows = pl.licence_check(pack, item, refuse=False)
        refused[k] = dict(item=item, usable=ok, rows=[dict(file=r["file"], licence=r["licence"]) for r in rows])
    sh_skin = shipped_skin(c, arr0)
    c.sh_bvh = pm.bvh_of(sh_skin["V"], sh_skin["F"])
    boots = pm.G_new(items["boots"]["P"], items["boots"]["obj"]["F"], items["boots"]["obj"]["FT"],
                     items["boots"]["obj"]["VT"], items["boots"]["Wd"])
    boots = orient_from_body(c, boots)
    trousers = make_trousers(c, items["trousers"], float(boots["P"][:, 2].max()))
    c.zwb = float(trousers["P"][:, 2].max())
    shirt, shirt_bands, marks = make_shirt(c, items["shirt"])
    plk = shirt_placket(c, shirt, marks)
    # the shipped neck skin reaches down into the shipped collar: trim it to 1.2 cm under the band's
    # top so it ends inside the new band collar
    hh = (sh_skin["V"] - marks["neck_h"]) @ marks["neck_u"]
    low = (hh < marks["collar_top"] - 0.004) & (sh_skin["REG"] == R["neck"])
    tk = ~low[sh_skin["F"]].any(axis=1)
    used = np.unique(sh_skin["F"][tk])
    remap = -np.ones(len(sh_skin["V"]), dtype=np.int64)
    remap[used] = np.arange(len(used))
    LOG["shipped_neck_trim"] = dict(triangles_removed=int((~tk).sum()), collar_top=round(marks["collar_top"], 4), hh={cr.REGIONS[r]: [round(float(x), 4) for x in np.percentile(hh[sh_skin["REG"] == r], [0, 5, 50])] for r in np.unique(sh_skin["REG"])})
    sh_skin = dict({k: v[used] for k, v in sh_skin.items() if k != "F"}, F=remap[sh_skin["F"][tk]])
    wc, wc_buttons = make_waistcoat(c, items["suit"], shirt, trousers, marks)
    # working pose for the apron: the magnet placing clip at its median trunk lean
    ctx = cc.build_context()
    clips = {cl.name: cl for cl in cc.make_clips(sk, ctx)}
    sol = cr.Solver(sk)
    ts, poses, _, lean = cb.sample(sk, sol, clips["place.small_part.magnet.h27"], 15)
    kmed = int(np.argsort(lean)[len(lean) // 2])
    # PILOT_APRON_POSE=work simulates in the magnet clip's median-lean frame and un-poses the drape;
    # default: the standing rest pose (see the report: a drape un-posed from the lean put the skirt
    # inside the thighs in the other poses)
    if os.environ.get("PILOT_APRON_POSE") == "work":
        apose = poses[kmed]
        LOG["apron_pose"] = dict(clip="place.small_part.magnet.h27", t=round(float(ts[kmed]), 3), lean_deg=round(float(lean[kmed]), 1))
    else:
        apose = {n: sk.rest[n] for n in cr.BONE_ORDER}
        LOG["apron_pose"] = dict(clip="rest (standing)", t=round(float(ts[kmed]), 3), lean_deg=0.0,
                                 note="magnet clip frame t kept for the renders")
    apron, ainfo = make_apron(c, [shirt] + shirt_bands + [trousers, wc], apose)
    surf = pm.merge([shirt, trousers, wc, apron])
    straps = apron_straps(c, apron, pm.bvh_of(surf["P"], surf["F"]), ainfo)
    covers = pm.merge([shirt] + shirt_bands + [trousers, wc, boots])
    skin = visible_body(c, covers, marks)
    cap = scaled_cap(c, arr0)
    # ---- worker arrays (lod0); pieces reuse the shipped names
    PC = cr.PC
    parts = [
        (pm.to_arrays(shirt, R["torso_upper"], PC["shirt_rolled"]), MI["shirt"]),
        (pm.to_arrays(pm.merge(shirt_bands), R["sleeve_upper"], PC["shirt_rolled"]), MI["shirt"]),
        (pm.to_arrays(pm.merge(plk), R["torso_upper"], PC["shirt_rolled"]), MI["shirt"]) if plk else None,
        (pm.to_arrays(trousers, R["trousers"], PC["trousers"]), MI["trousers"]),
        (pm.to_arrays(wc, R["waistcoat"], PC["waistcoat"]), MI["waistcoat"]),
        (pm.to_arrays(pm.merge(wc_buttons), R["waistcoat"], PC["waistcoat"]), MI["button"]) if wc_buttons else None,
        (pm.to_arrays(boots, R["boots"], PC["body"]), MI["boots"]),
        (pm.to_arrays(apron, R["apron"], PC["apron_long"]), MI["apron"]),
        (pm.to_arrays(pm.merge(straps), R["apron"], PC["apron_long"]), MI["strap"]),
        (pm.to_arrays(skin, R["skin_hands"], PC["body"], layer=0), MI["skin"]),
    ]
    parts = [p for p in parts if p is not None]
    for arr, mid in parts:
        arr["MAT"] = np.full(len(arr["V"]), mid, dtype=np.int64)
    sh_skin["MAT"] = np.full(len(sh_skin["V"]), MI["body_shipped"], dtype=np.int64)
    cap["MAT"] = np.full(len(cap["V"]), MI["cap"], dtype=np.int64)
    allp = [p for p, _ in parts] + [sh_skin, cap]
    lod0 = pm.merge_arrays(allp)
    lod0["MAT"] = np.concatenate([p["MAT"] for p in allp])
    lod0["WEAR"] = np.concatenate([p.get("WEAR", np.ones(len(p["V"]))) for p in allp])
    counts = {}
    names = ["shirt", "shirt_bands", "placket", "trousers", "waistcoat", "buttons", "boots", "apron", "straps", "skin_dense"]
    names = [n for n, p in zip(names, [1, 1, plk, 1, 1, wc_buttons, 1, 1, 1, 1]) if p]
    for n, (p, _) in zip(names, parts):
        counts[n] = int(len(p["F"]))
    counts["skin_shipped"] = int(len(sh_skin["F"]))
    counts["cap"] = int(len(cap["F"]))
    counts["total"] = int(len(lod0["F"]))
    LOG["lod0_triangles"] = counts
    # ---- LODs: collapse decimation per part (Blender), weights carried by the vertex groups
    lods = [lod0]
    for lod, ratio in ((1, 0.32), (2, 0.075)):
        dec = []
        for p in allp:
            Gp = dict(P=p["V"], F=[tuple(f) for f in p["F"]], FT=[tuple(f) for f in p["F"]], VT=p["UV2"],
                      Wd=_dense(p["J"], p["W"]))
            r = ratio if len(p["F"]) > 400 else min(1.0, ratio * 3)
            g = pm.decimate_G(Gp, r, "lod%d" % lod) if r < 1 else pm.G_new(Gp["P"], Gp["F"], Gp["FT"], Gp["VT"], Gp["Wd"])
            a = pm.to_arrays(g, 0, 0)
            src = _nearest_src(p["V"], a["V"])
            for k in ("REG", "PIECE", "LAYER", "MAT"):
                a[k] = p[k][src]
            a["WEAR"] = p.get("WEAR", np.ones(len(p["V"])))[src]
            dec.append(a)
        L = pm.merge_arrays(dec)
        L["MAT"] = np.concatenate([d["MAT"] for d in dec])
        L["WEAR"] = np.concatenate([d["WEAR"] for d in dec])
        if lod == 2:
            L = cr.far_skin(L) | {"MAT": L["MAT"], "WEAR": L["WEAR"], "UV2": L["UV2"]}
        lods.append(L)
        LOG["lod%d_triangles" % lod] = int(len(L["F"]))
    np.savez_compressed(os.path.join(OUT, "pilot_b1.npz"),
                        **{"lod%d_%s" % (l, k): v for l, L in enumerate(lods) for k, v in L.items()})
    LOG["seconds"] = round(time.time() - t0, 1)
    LOG["provenance"] = prov
    LOG["refused_items_checked"] = refused
    LOG["mats"] = MATS
    with open(os.path.join(OUT, "pilot_build.json"), "w") as f:
        json.dump(LOG, f, indent=1, default=float)
    print("PILOT", json.dumps({k: v for k, v in LOG.items() if k not in ("provenance", "refused_items_checked")}, default=float))


def _dense(J, W):
    Wd = np.zeros((len(J), pm.NB))
    for k in range(J.shape[1]):
        np.add.at(Wd, (np.arange(len(J)), J[:, k]), W[:, k])
    return Wd


def _nearest_src(P0, P1):
    kd = pm.kd_of(P0)
    return np.array([kd.find(tuple(map(float, p)))[1] for p in P1])


if __name__ == "__main__":
    main()
