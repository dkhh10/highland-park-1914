"""Garment ease as geometry (crowd r14, D074 item 2: "trousers and shirts are skin-tight; legs read as
tights, backs as body shapes with lines drawn on").

The r13 garments were the body surface pushed out along its normal by 2-5 cm and smoothed, so every
hollow and bulge of the anatomy (gluteal cleft and crease, calf, spine groove, shoulder blades,
biceps) stayed in the cloth. Here a garment's rest shape is built as cloth hangs instead, in polar
coordinates about an axis (the torso's, each leg's, each arm's):

1. Section hull: each horizontal section of the body (arms left out of torso sections) is replaced
   by its convex hull, so the cloth bridges the hollows (no cleft, no spine groove).
2. Hang: below the level the cloth hangs from (the seat for the trousers, the shoulder blades and the
   chest for shirts, waistcoats and jackets), the radius at each angle is the largest radius above
   it: the cloth falls straight down from the widest point instead of following the body in.
3. Ease: a radial offset per level chosen so the garment's girth is the body's plus the ease of
   EASE_CM (circumference, cm; estimates below), never less than a minimum clearance.
4. Trouser legs are a loft between two sections (top: the leg's hull including the lower seat on
   its side, so the seat falls straight into the leg; bottom: the hem section), a straight tube from
   seat to hem; the front of the hem drops onto the boot (the break).
5. Sleeves are tubes about the arm's axis: anatomy blended out towards the section mean, a taper only
   down the arm, gathered into the cuff (long sleeve) or narrowing into the roll (rolled sleeve).
After the target shape: Taubin smoothing of the inner vertices and a minimum clearance over the body
and over the garments worn under (waistcoat, jacket, overalls). The cloth solver's drape and the
working-pose folds of char_garments follow unchanged.

Skinning (char_garments.build): a loosened garment keeps the weights of the body point it was cut
from (not the nearest body point of the moved vertex, which for a loose tube may be the other leg or
the wrong side of a fold), smoothed over the garment's own surface (WEIGHT_SMOOTH passes), so a
loose sleeve or leg bends as one tube at the elbow, knee and hip instead of pinching to the joint.

EASE_CM: estimates (period garment proportions, no single source). Men's work trousers and shirts of
1910-1915 were cut full: trousers about 64-66 cm at the thigh, 51-53 cm at the knee and 46-48 cm at
the bottom on a man of about 96 cm hip, the seat 10-12 cm over the hip (trade cutting systems of the
period draft the seat at hip + 3 to 4 in); work shirts cut straight with about 8 in (20 cm) over the
chest and bloused at the waist, sleeves 15-17 in round the upper arm; sack coats 4-5 in over the
chest and hung straight from the shoulder. Looked at in the reference set (photo_index.md R001,
R003, R053; reference only): straight wide trouser legs breaking on the boot, full seat, shirts
bloused over the waistband, full sleeves. Figures are on body b1 (H 1.70 m) and scale with s = H/1.7.
"""

import math

import numpy as np
from mathutils import Vector

# circumference ease in cm (garment girth minus body girth at the level); estimates, see the doc
EASE_CM = {
    "trousers": dict(waist=10.0, seat=12.0, thigh=13.0, hem=24.0),
    "overalls": dict(waist=14.0, seat=16.0, thigh=16.0, hem=26.0),
    "shirt_long": dict(chest=20.0, waist=28.0, upper_arm=13.0),
    "shirt_rolled": dict(chest=20.0, waist=28.0, upper_arm=13.0),
    "waistcoat": dict(chest=18.0, waist=26.0),
    # crowd r16: seat 24 -> 30 tried (the skirt's back lies 1 cm off the trouser seat; most jacket/trousers hits are
    # there in the forward bends) and dropped: with the full share it took jacket/trousers down by 0.5k but put the
    # waist apron through the fuller skirt (apron_half/jacket +1.5k)
    "jacket": dict(chest=26.0, waist=36.0, seat=24.0, upper_arm=15.0),
}
MIN_CLEAR = 0.010           # m at H 1.7: least radial clearance of a loosened garment over the body section
LAYER_CLEAR = 0.006         # m at H 1.7: over the garments worn under (waistcoat, jacket, overalls)
SLEEVE_TAPER = 0.12         # m of radius per m of arm (r14 iteration 2: 0.05 ballooned the forearm of the jacket)
WEIGHT_SMOOTH = 4           # passes of weight smoothing over the garment surface
SLEEVE_CUFF_EASE = 0.007    # m at H 1.7: radial ease the long sleeve keeps at the cuff (crowd r16, estimate; was 0.004)
NTH = 72                    # angular samples of a section
TH = np.linspace(-math.pi, math.pi, NTH, endpoint=False)
UNDER = {"waistcoat": ("shirt_long", "shirt_rolled"), "jacket": ("trousers",), "overalls": ("shirt_rolled",)}


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ 2D sections

def hull2(P):
    """Convex hull, counter-clockwise (monotone chain)."""
    P = np.unique(np.round(np.asarray(P, dtype=np.float64), 6), axis=0)
    if len(P) < 3:
        return P
    P = P[np.lexsort((P[:, 1], P[:, 0]))]

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for q in P:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in P[::-1]:
        while len(up) >= 2 and cross(up[-2], up[-1], q) <= 0:
            up.pop()
        up.append(q)
    return np.array(lo[:-1] + up[:-1])


def ray_hull(H, th=TH):
    """Radius of the hull H (about the origin) along each angle th (largest crossing)."""
    if len(H) < 3:
        return np.full(len(th), np.nan)
    u = np.stack([np.cos(th), np.sin(th)], axis=1)
    A = H
    E = np.roll(H, -1, axis=0) - H
    ue = u[:, None, 0] * E[None, :, 1] - u[:, None, 1] * E[None, :, 0]
    ae = A[:, 0] * E[:, 1] - A[:, 1] * E[:, 0]
    au = A[None, :, 0] * u[:, None, 1] - A[None, :, 1] * u[:, None, 0]
    with np.errstate(divide="ignore", invalid="ignore"):
        t = ae[None, :] / ue
        s = au / ue
    ok = np.isfinite(t) & (s >= -1e-9) & (s <= 1 + 1e-9) & (t > 0)
    t = np.where(ok, t, 0.0)
    r = t.max(axis=1)
    return np.where(r > 0, r, np.nan)


def ring_perimeter(r, th=TH):
    x, y = r * np.cos(th), r * np.sin(th)
    return float(np.hypot(np.roll(x, -1) - x, np.roll(y, -1) - y).sum())


def fill_rows(G):
    """Rows of NaN (too few section points) take the nearest valid row; NaN angles the row's mean."""
    ok = np.isfinite(G).any(axis=1)
    if not ok.any():
        return G
    idx = np.where(ok)[0]
    for j in range(len(G)):
        if not ok[j]:
            G[j] = G[idx[np.argmin(np.abs(idx - j))]]
    for j in range(len(G)):
        bad = ~np.isfinite(G[j])
        if bad.any():
            G[j][bad] = np.nanmean(G[j])
    return G


def blur_rows(G, it_th=2, it_z=2):
    for _ in range(it_th):
        G = 0.5 * G + 0.25 * (np.roll(G, 1, axis=1) + np.roll(G, -1, axis=1))
    for _ in range(it_z):
        G2 = G.copy()
        G2[1:-1] = 0.5 * G[1:-1] + 0.25 * (G[:-2] + G[2:])
        G = G2
    return G


class Cut:
    """Horizontal sections of a face subset of the body (the MakeHuman base mesh is coarse: a leg has
    no vertex at all in some 2 cm bands, so sections are taken where the edges cross the plane)."""

    def __init__(self, V, F):
        E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        E = np.unique(np.sort(E, axis=1), axis=0)
        self.V, self.E = V, E

    def at(self, z):
        d = self.V[:, 2] - z
        a, b = self.E[:, 0], self.E[:, 1]
        m = (d[a] * d[b]) < 0
        a, b = a[m], b[m]
        t = d[a] / (d[a] - d[b])
        return self.V[a] + (self.V[b] - self.V[a]) * t[:, None]

    def band(self, z0, z1, step=0.005):
        out = [self.at(z) for z in np.arange(z0, z1 + 1e-9, step)]
        return np.concatenate(out) if out else np.zeros((0, 3))


def faces_where(F, mask):
    return F[mask[F].all(axis=1)]


def sections(cut, zs, centre):
    """Hull radius G[j, k] of the section of `cut` at zs[j], about centre(zs[j])."""
    G = np.full((len(zs), NTH), np.nan)
    for j, z in enumerate(zs):
        P = cut.at(z)
        if len(P) < 6:
            continue
        G[j] = ray_hull(hull2(P[:, :2] - centre(z)))
    return fill_rows(G)


def lookup(G, zs, z, th):
    """Bilinear lookup of G (rows zs, columns TH) at heights z and angles th."""
    dz = zs[1] - zs[0]
    fj = np.clip((z - zs[0]) / dz, 0, len(zs) - 1.000001)
    j0 = np.floor(fj).astype(int)
    tj = fj - j0
    dth = TH[1] - TH[0]
    fk = ((th - TH[0]) / dth) % NTH
    k0 = np.floor(fk).astype(int) % NTH
    k1 = (k0 + 1) % NTH
    tk = fk - np.floor(fk)
    j1 = np.minimum(j0 + 1, len(zs) - 1)
    a = G[j0, k0] * (1 - tk) + G[j0, k1] * tk
    b = G[j1, k0] * (1 - tk) + G[j1, k1] * tk
    return a * (1 - tj) + b * tj


def hang_down(G, j_from):
    """Rows below j_from (lower z) take at each angle the largest radius of the rows from j_from up to
    them: cloth falls straight from the widest section above it (rows run from low z to high z)."""
    G = G.copy()
    for j in range(j_from - 1, -1, -1):
        G[j] = np.maximum(G[j], G[j + 1])
    return G


def offset_to_girth(G_shape, G_body, E):
    """Per row: the radial offset that brings the shape's perimeter to the body's plus E (m)."""
    out = np.zeros(len(G_shape))
    for j in range(len(G_shape)):
        out[j] = (ring_perimeter(G_body[j]) + E[j] - ring_perimeter(G_shape[j])) / (2 * math.pi)
    return out


# ------------------------------------------------------------------ body helpers

def _arm(W, B, S, fore_only=False):
    names = ("forearm_", "hand_", "fingers_", "fingers2_", "thumb_") if fore_only else \
        ("upperarm_", "forearm_", "hand_", "fingers_", "fingers2_", "thumb_")
    return sum(W[:, B(n + S)] for n in names)


def crotch_z(V, s, H):
    mid = V[(np.abs(V[:, 0]) < 0.012 * s) & (V[:, 2] < 0.60 * H) & (V[:, 2] > 0.35 * H)]
    return float(mid[:, 2].min()) if len(mid) else 0.47 * H


def torso_centre(cut, z0, z1):
    """Smoothed torso axis: (0, mid of the section's depth) as a function of z."""
    zs = np.arange(z0, z1 + 0.01, 0.01)
    yc = np.full(len(zs), np.nan)
    for j, z in enumerate(zs):
        P = cut.at(z)
        if len(P) >= 6:
            yc[j] = 0.5 * (P[:, 1].min() + P[:, 1].max())
    ok = np.isfinite(yc)
    yc = np.interp(zs, zs[ok], yc[ok])
    for _ in range(6):
        yc[1:-1] = 0.5 * yc[1:-1] + 0.25 * (yc[:-2] + yc[2:])

    def c(z):
        return np.array([0.0, float(np.interp(z, zs, yc))])
    return c


def _polar(X, centre_fn):
    C = np.array([centre_fn(z) for z in X[:, 2]])
    d = X[:, :2] - C
    return C, np.hypot(d[:, 0], d[:, 1]), np.arctan2(d[:, 1], d[:, 0])


# ------------------------------------------------------------------ garments

def trousers(gid, P0, W0, base, L, B, F):
    """Target positions of trouser/overall vertices from their body points P0. Returns (X, w): the
    target and its weight per vertex (0: keep the r13 shape)."""
    s, H, waist = L["s"], L["H"], L["waist"]
    E = {k: v * 0.01 * s for k, v in EASE_CM[gid].items()}
    V, W, Fb = base["V"], base["W"], base["T"]
    a_arm = np.maximum(_arm(W, B, "L"), _arm(W, B, "R"))
    zc = crotch_z(V, s, H)
    # ---- seat: torso sections from the crotch to above the waist; hung from the widest (the seat)
    ct = Cut(V, faces_where(Fb, a_arm < 0.2))
    cen = torso_centre(ct, zc, waist + 0.06 * s)
    zs = np.arange(zc + 0.003, waist + 0.05 * s, 0.01)
    G = blur_rows(sections(ct, zs, cen))
    per = np.array([ring_perimeter(g) for g in G])
    js = int(np.argmax(np.where(zs < waist - 0.02 * s, per, 0)))
    Gh = hang_down(G, js)
    e = np.interp(zs, [zs[js], waist], [E["seat"], E["waist"]])
    e[:js] = E["seat"]
    d = offset_to_girth(Gh, G, e)
    d = np.maximum(d, np.where(zs > waist - 0.01 * s, 0.016 * s, MIN_CLEAR * s))
    T_seat = Gh + d[:, None]
    C, r, th = _polar(P0, cen)
    zq = np.clip(P0[:, 2], zs[0], zs[-1])
    rt = lookup(T_seat, zs, zq, th)
    rh = lookup(G, zs, zq, th)
    # the underside of the crotch (surface facing down) keeps its place; the rest, the cleft between
    # the buttocks included, goes out to the hull
    import char_garments as cg
    nz = cg.vnormals(P0, F)[:, 2]
    w_seat = smoothstep(-0.80, -0.50, nz) * smoothstep(0.14 * s, 0.10 * s, rh - r) * (P0[:, 2] >= zc - 0.03 * s)
    X_seat = np.column_stack([C + np.stack([np.cos(th), np.sin(th)], 1) * np.maximum(rt, r)[:, None], P0[:, 2]])
    print("loose %s seat at %.3f m: girth %.1f cm, crotch %.3f m" % (gid, zs[js], 100 * per[js], zc), flush=True)
    # ---- legs: a straight loft from the top section (thigh plus the lower seat on its side) to the hem
    zt, zh = zc - 0.03 * s, L["hem"] + 0.02 * s
    X_leg = P0.copy()
    w_leg = np.zeros(len(P0))
    leg_w = sum(W[:, B(n + S)] for n in ("thigh_", "shin_", "foot_") for S in "LR")
    for sg in (1.0, -1.0):
        side = (np.sign(V[:, 0]) == sg) & (np.abs(V[:, 0]) > 0.015 * s) & (a_arm < 0.2)
        cside = Cut(V, faces_where(Fb, side))
        cleg = Cut(V, faces_where(Fb, side & (leg_w > 0.5) & (V[:, 2] < zc + 0.02)))
        # leg axis: a straight line through the section centres between the hem and the thigh
        zz, cx, cy = [], [], []
        for z in np.arange(zh, zt, 0.02):
            q = cleg.at(z)
            if len(q) < 6:
                continue
            zz.append(z)
            cx.append(0.5 * (q[:, 0].min() + q[:, 0].max()))
            cy.append(0.5 * (q[:, 1].min() + q[:, 1].max()))
        ax_x, ax_y = np.polyfit(zz, cx, 1), np.polyfit(zz, cy, 1)

        def lc(z, ax_x=ax_x, ax_y=ax_y):
            return np.array([np.polyval(ax_x, z), np.polyval(ax_y, z)])
        top = cside.band(zt, zc + 0.05 * s)
        r_top0 = ray_hull(hull2(top[:, :2] - lc(zt)))
        r_thigh = ray_hull(hull2(cleg.at(zt)[:, :2] - lc(zt)))
        r_bot0 = ray_hull(hull2(cleg.at(zh)[:, :2] - lc(zh)))
        for rr in (r_top0, r_thigh, r_bot0):
            rr[~np.isfinite(rr)] = np.nanmean(rr)
        dt = max(MIN_CLEAR * s, (ring_perimeter(r_thigh) + E["thigh"] - ring_perimeter(r_top0)) / (2 * math.pi))
        r_bot = 0.5 * (r_bot0 + np.mean(r_bot0))       # the hem hangs nearly round, not in the ankle's shape
        db = max(MIN_CLEAR * s, (ring_perimeter(r_bot0) + E["hem"] - ring_perimeter(r_bot)) / (2 * math.pi))
        r_top, r_bot = r_top0 + dt, r_bot + db
        print("loose %s leg %+d: axis from %d sections; thigh %.1f -> %.1f cm, hem %.1f -> %.1f cm"
              % (gid, sg, len(zz), 100 * ring_perimeter(r_thigh), 100 * ring_perimeter(r_top),
                 100 * ring_perimeter(r_bot0), 100 * ring_perimeter(r_bot)), flush=True)
        zsl = np.arange(L["hem"] - 0.05 * s, zc + 0.01, 0.01)
        Gl = sections(cleg, zsl, lc)
        sel = (np.sign(P0[:, 0]) == sg) & (P0[:, 2] < zc + 0.04 * s)
        Cl = np.array([lc(z) for z in P0[sel, 2]])
        dl = P0[sel, :2] - Cl
        rl, tl = np.hypot(dl[:, 0], dl[:, 1]), np.arctan2(dl[:, 1], dl[:, 0])
        u = np.clip((zt - P0[sel, 2]) / (zt - zh), 0, 1)
        k = ((tl - TH[0]) / (TH[1] - TH[0])) % NTH
        k0 = np.floor(k).astype(int) % NTH
        k1 = (k0 + 1) % NTH
        tk = k - np.floor(k)

        def at(r_, k0=k0, k1=k1, tk=tk):
            return r_[k0] * (1 - tk) + r_[k1] * tk
        rt = (1 - u) * at(r_top) + u * at(r_bot)
        floor = lookup(Gl, zsl, np.clip(P0[sel, 2], zsl[0], zsl[-1]), tl) + MIN_CLEAR * s
        rt = np.maximum(np.maximum(rt, floor), rl + 0.004 * s)
        X_leg[sel] = np.column_stack([Cl + np.stack([np.cos(tl), np.sin(tl)], 1) * rt[:, None], P0[sel, 2]])
        w_leg[sel] = 1.0
    # ---- blend seat and legs across the crotch level
    m = smoothstep(zc - 0.02 * s, zc + 0.03 * s, P0[:, 2])
    m = np.where(w_leg > 0, m, 1.0)
    w = m * w_seat + (1 - m) * w_leg
    X = (m * w_seat)[:, None] * X_seat + ((1 - m) * w_leg)[:, None] * X_leg
    X = np.where(w[:, None] > 1e-9, X / np.maximum(w, 1e-9)[:, None], P0)
    return X, w


def torso(gid, P0, W0, base, L, B, sk_chest_z):
    """Shirt, waistcoat and jacket bodies: section hull, hang from the shoulder blades and chest,
    ease to the target girth; the shirt bloused above the waistband and tucked below it."""
    s, H, waist = L["s"], L["H"], L["waist"]
    E = {k: v * 0.01 * s for k, v in EASE_CM[gid].items()}
    V, W, Fb = base["V"], base["W"], base["T"]
    a_arm = np.maximum(_arm(W, B, "L"), _arm(W, B, "R"))
    z_sh = 0.5 * (L["sh_l"][2] + L["sh_r"][2])
    z_ax = z_sh - 0.07 * s                         # under the arms: the cloth hangs from here down
    z_lo = min(waist - 0.06 * s, float(P0[:, 2].min()) - 0.01)
    ct = Cut(V, faces_where(Fb, a_arm < 0.15))
    cen = torso_centre(ct, z_lo - 0.02, z_sh + 0.02)
    zs = np.arange(z_lo, z_ax + 0.02, 0.01)
    G = blur_rows(sections(ct, zs, cen))
    Gh = hang_down(G, len(zs) - 1)
    zw = waist + 0.03 * s
    e = np.interp(zs, [zw, sk_chest_z], [E["waist"], E["chest"]])
    if "seat" in E:
        e = np.where(zs < waist, np.interp(zs, [0.50 * H, waist], [E["seat"], E["waist"]]), e)
    d = np.maximum(offset_to_girth(Gh, G, e), MIN_CLEAR * s)
    T = Gh + d[:, None]
    C, r, th = _polar(P0, cen)
    rt = lookup(T, zs, np.clip(P0[:, 2], zs[0], zs[-1]), th)
    if gid in ("shirt_long", "shirt_rolled"):
        # tucked in: under the trouser top the shirt lies 6 mm over the body section; it comes out of
        # the waistband over 2.5 cm (the blouse hangs over the band)
        rb = lookup(G, zs, np.clip(P0[:, 2], zs[0], zs[-1]), th)
        mt = smoothstep(waist + 0.010 * s, waist + 0.035 * s, P0[:, 2])
        rt = mt * rt + (1 - mt) * (rb + 0.006 * s)
    rt = np.maximum(rt, r + 0.002 * s)
    X = np.column_stack([C + np.stack([np.cos(th), np.sin(th)], 1) * rt[:, None], P0[:, 2]])
    # only the torso below the arms; the shoulders and yoke keep their shape; sleeves are sleeve()
    w = smoothstep(z_ax + 0.05 * s, z_ax - 0.01 * s, P0[:, 2]) * smoothstep(0.6, 0.2, np.maximum(
        _arm(W0, B, "L"), _arm(W0, B, "R")))
    return X, w


def sleeve(gid, P0, W0, L, B, S, sd):
    """A sleeve as a tube about the arm's axis (shoulder -> elbow -> wrist)."""
    s = L["s"]
    E = EASE_CM[gid]["upper_arm"] * 0.01 * s
    sh, el, wr = L["sh_" + sd], L["el_" + sd], L["wr_" + sd]
    segs = [(sh, el), (el, wr)]
    lens = [np.linalg.norm(b - a) for a, b in segs]
    n = len(P0)
    best = np.full(n, np.inf)
    u = np.zeros(n)
    C = np.zeros((n, 3))
    for k, (a, b) in enumerate(segs):
        dv = b - a
        t = np.clip((P0 - a) @ dv / (dv @ dv), 0.0, 1.0)
        q = a + t[:, None] * dv
        dist = np.linalg.norm(P0 - q, axis=1)
        better = dist < best
        best = np.where(better, dist, best)
        u = np.where(better, k + t, u)
        C[better] = q[better]
    r = best
    arm = _arm(W0, B, S)
    sel = arm > 0.4
    # mean section radius along the arm, then a taper allowed only downwards (the sleeve hangs)
    ub = np.linspace(0, 2, 41)
    rm = np.full(len(ub), np.nan)
    for i, x in enumerate(ub):
        q = sel & (np.abs(u - x) < 0.06)
        if q.sum() >= 6:
            rm[i] = np.mean(r[q])
    ok = np.isfinite(rm)
    if ok.sum() < 3:
        return P0.copy(), np.zeros(n)
    rm = np.interp(ub, ub[ok], rm[ok])
    seg_len = np.where(ub <= 1, lens[0], lens[1])
    for i in range(1, len(ub)):
        # the radius falls at most SLEEVE_TAPER per metre of arm (one step of u is 0.05 of a segment):
        # the sleeve hangs past the biceps and the elbow but narrows to the forearm
        rm[i] = max(rm[i], rm[i - 1] - SLEEVE_TAPER * 0.05 * seg_len[i])
    rmu = np.interp(u, ub, rm)
    d = E / (2 * math.pi)
    kappa = 0.7 * smoothstep(0.10, 0.35, u)
    if gid == "shirt_long":
        import char_garments as cg
        dist_end = (1.0 + cg.SLEEVE_LONG_END - u) * lens[1]
        g = smoothstep(0.0, 0.06 * s, dist_end)          # gathered into the cuff over its last 6 cm
        # crowd r16: the cuff keeps 7 mm of radial ease (was 4: the buttoned cuff went into the wrist and the back
        # of the hand when the hand bent, shirt_long at forearm 5.5k vertex-frames)
        d_eff = SLEEVE_CUFF_EASE * s + (d - SLEEVE_CUFF_EASE * s) * g
        kappa = kappa * g
    elif gid == "shirt_rolled":
        dist_end = (1.30 - u) * lens[1]
        g = smoothstep(0.0, 0.08 * s, dist_end)          # narrower into the roll
        d_eff = 0.010 * s + (d - 0.010 * s) * g
    else:
        d_eff = np.full(n, d)
    d_eff = d_eff * smoothstep(-0.05, 0.20, u)          # the shoulder cap keeps its shape
    rt = (1 - kappa) * r + kappa * rmu + d_eff
    rt = np.maximum(rt, r + 0.002 * s)
    dirn = (P0 - C) / np.maximum(r, 1e-9)[:, None]
    X = C + dirn * rt[:, None]
    return X, np.where(sel, smoothstep(0.4, 0.7, arm), 0.0)


def loosen(gid, P0, X0, F, W0, base, L, B, sk_chest_z, bvh_body, under=()):
    """Loosened rest shape of one shell garment: P0 the body points the vertices were cut from, X0 the
    r13 shape (body + normal ease, smoothed), F faces, W0 the body weights at P0. Returns X."""
    import char_garments as cg
    s = L["s"]
    X = X0.copy()
    if gid in ("trousers", "overalls"):
        Xt, w = trousers(gid, P0, W0, base, L, B, F)
        X = X + (Xt - X) * w[:, None]
    if gid in ("shirt_long", "shirt_rolled", "waistcoat", "jacket"):
        Xt, w = torso(gid, P0, W0, base, L, B, sk_chest_z)
        X = X + (Xt - X) * w[:, None]
        if gid != "waistcoat":
            for sd, S in (("l", "L"), ("r", "R")):
                Xs, ws = sleeve(gid, P0, W0, L, B, S, sd)
                X = X + (Xs - X) * ws[:, None]
    nb = cg.adjacency(len(X), F)
    bnd = np.zeros(len(X), dtype=bool)
    for lp in cg.boundary_loops(F):
        bnd[lp] = True
    X = cg.taubin(X, nb, 6, ~bnd)
    X = cg.smooth_loops(X, F, 4)
    X = cg._hold_out(X, bvh_body, np.full(len(X), 0.008 * s))
    for (UV, UF) in under:
        X = hold_out_layer(X, UV, UF, LAYER_CLEAR * s)
    return X


def hold_out_layer(X, UV, UF, clear):
    """Keep X at least `clear` outside the garment surface (UV, UF) where it lies over it (nearest
    point within 6 cm; the garment's face normal decides the side)."""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([tuple(map(float, v)) for v in UV], [tuple(int(i) for i in f) for f in UF])
    X = X.copy()
    for i in range(len(X)):
        q, n, _, dist = bvh.find_nearest(Vector(X[i]), 0.06)
        if q is None:
            continue
        h = (Vector(X[i]) - q).dot(n)
        if h < clear:
            X[i] = np.array(Vector(X[i]) + n * (clear - h))
    return X


def smooth_weights(Wd, F, iters=WEIGHT_SMOOTH):
    import char_garments as cg
    nb = cg.adjacency(len(Wd), F)
    Ws = cg.smooth_vec(Wd, nb, iters, 0.5)
    return Ws / np.maximum(Ws.sum(axis=1, keepdims=True), 1e-12)
