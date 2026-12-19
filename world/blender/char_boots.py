"""Work boots as their own closed shapes (crowd r33; QA round 18: "shoes shaped like bare feet with toes in close
views", W02 and W07, present since round 17).

Cause (measured on the shipped b1 glb, renders/dev/crowd/r33/feet_*): the boot was the MakeHuman foot itself, its
region painted dark. char_mh_build._clothe wraps each foot slice onto a superellipse, but only in the slice's own
(x, z) plane: the toes keep their own lengths along the foot, so the clefts between the toe tips, the toe pads and
the bare instep and ankle relief survive the wrap and the decimation, and the thin welt ring of _soles round the
foot reads as a sandal sole under a bare foot.

Fix: the foot skin below the trouser hem is not drawn any more (char_mh_build._skin drops the two foot components);
each foot gets a boot built here instead, from two closed or open shells that overlap:
  last   a loft along the foot's own axis (principal axis of the sole in plan) from behind the heel to in front of
         the longest toe. Each section is a superellipse round the foot's measured centre line: flat at the sole
         (exponent 6), rounded over the top (2.6). Width and height are the bare foot's own envelope, smoothed along
         the foot (so no toe relief can survive) plus the leather and the toe allowance; never lower than a toe cap.
         The heel end rounds in plan; the toe end is a round toe cap with a little toe spring. Fans close both ends.
  shaft  an ankle-boot leg: elliptic rings round the leg from the ankle joint to above the trouser hem
         (char_garments L["hem"]), so the trouser leg always falls over leather, never over a gap.
Shape facts (estimates, no ledger value; period photos R001 to R004 and R053/R054 show dark laced ankle boots with
round or capped toes under the trouser break, reference only): leather and lining 6 mm over the foot, toe allowance
12 mm, heel ease 6 mm, toe cap at least 40 mm high, toe spring 6 mm, shaft top 80 mm above the ankle joint (a 5 to
6 in boot leg), all at stature 1.70 m and scaled with it. The atlas boot chart (gen_char_cloth.boot: toe cap seam,
lace row, welt, heel seam) maps onto this shape by region as before (char_uv boot_L/R).

Skinning: each boot vertex takes the inverse-distance mean of the dense weights of its 6 nearest bare-body vertices
on its own leg, restricted to that leg's thigh, shin, foot and toe joints.

Triangles: about the decimated foot skin plus the old soles it replaces (counts in docs/research/crowd_r33.md).
HP_CHAR_BOOTS_R32=1 builds the old foot and soles (comparison only).
bpy-free apart from mathutils (KDTree).

Crowd r34 (QA round 19: "at W07 the boots read as soft, soleless slippers with no heel, and the leg narrows to a bare
shaft between the trouser hem and the boot"). Each section of the last is now an upper arc standing on a sole:
  sole   the outline steps out by a welt (WELT) at the welt line and runs down to the tread, so a ledge and an edge
         show round the boot. Forefoot: welt line SOLE_T over the tread. Heel (the rear HEEL_Q of the length): a
         heel block, welt line HEEL_T, tread on the floor, a narrower ledge (HEEL_WELT). Waist (between the heel
         breast and the ball, BALL_Q): the tread is lifted (SHANK_LIFT at the breast, falling to 0 at the ball), so
         a shadowed arch shows under the waist and the heel breast stands as a step. Two rows sit 0.02 of the length
         apart at the breast (no extra rows: the rows are placed, not added).
  lacing at lod0: the facing gap (LACE_HW each side of the centre line, LACE_DEPTH deep) runs up the instep from the
         throat (LACE_Q1) to the ankle front (LACE_Q0); its edges are two extra points of the arc, which lie on the
         arc (no groove) outside the lace zone.
  shaft  lowered to SHAFT_TOP_R34 over the ankle joint: the trouser hem moved down to the top of the last
         (char_garments.landmarks, crowd r34), so the shaft only needs to reach a little above it.
All values are estimates at stature 1.70 m, scaled with it (reference only: R001 to R004, R053/R054 show dark laced
ankle boots with a sole edge under the trouser break; welted work boots of the period, a 1 in heel). HP_CHAR_BOOTS_R33=1
builds the r33 boot (comparison only).
"""

import math
import os

import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

import char_rig as cr

ON = os.environ.get("HP_CHAR_BOOTS_R32") != "1"
R34 = os.environ.get("HP_CHAR_BOOTS_R33") != "1"

# m at H 1.7 (estimates, see the module note)
EASE = 0.006
TOE_ALLOW = 0.012
HEEL_EASE = 0.006
TOE_CAP_MIN = 0.040
TOE_SPRING = 0.006
SHAFT_TOP = 0.080          # above the ankle joint
SHAFT_EASE = 0.007
HEEL_ROUND = 0.12          # share of the boot length over which the heel rounds in plan
NOSE = 0.24                # share over which the toe cap rounds
P_TOP, P_SOLE = 2.6, 6.0   # superellipse exponents of a section, upper and lower half

# rows along the foot (incl. the two end points), points per section, shaft rings and their points
RES = {0: dict(nt=11, nth=10, ns=3, nths=8),
       1: dict(nt=7, nth=7, ns=2, nths=6),
       2: dict(nt=4, nth=5, ns=2, nths=4)}

# crowd r34 (estimates, m at H 1.7; see the module note)
SOLE_T = 0.011             # welt line over the tread, forefoot (sole and welt)
HEEL_T = 0.030             # welt line over the floor at the heel (a 1 in heel and the sole)
WELT = 0.005               # ledge of the sole round the forefoot and waist
HEEL_WELT = 0.003          # ledge round the heel block
HEEL_Q = 0.26              # heel breast, share of the boot length from the back
BALL_Q = 0.62              # the tread meets the floor again (ball of the foot)
SHANK_LIFT = 0.016         # tread lift of the waist at the heel breast
LACE_Q0, LACE_Q1 = 0.30, 0.66   # lacing: from the ankle front to the throat (the row at BALL_Q, in front of the hem) (share of the length from the back)
LACE_HW = 0.007            # half width of the facing gap
LACE_DEPTH = 0.004         # depth of the gap under the facings
SHAFT_TOP_R34 = 0.055      # shaft top over the ankle joint (was SHAFT_TOP 0.080)
# rows (share of the boot length from the back, inner rows only; the two end points close the loft), upper-arc
# points (odd: the centre point is the top), lacing gap points, shaft rings and their points
RES34 = {0: dict(qs=(0.035, 0.12, HEEL_Q - 0.01, HEEL_Q + 0.01, 0.42, BALL_Q, 0.78, 0.90, 0.965), nu=5, lace=True,
                 ns=2, nths=8),
         1: dict(qs=(0.06, HEEL_Q - 0.01, HEEL_Q + 0.01, BALL_Q, 0.88), nu=4, lace=False, ns=2, nths=6)}


def _smooth(a, k):
    ker = np.ones(k) / k
    return np.convolve(np.pad(a, k // 2, mode="edge"), ker, "valid")[:len(a)]


def _measure(P, a2, s):
    """Foot frame and envelope from the dense foot vertices P (below the ankle joint + 1 cm)."""
    low = P[P[:, 2] < 0.035 * s]
    m = low[:, :2].mean(axis=0)
    _, _, vt = np.linalg.svd(low[:, :2] - m, full_matrices=False)
    u = vt[0]
    if np.dot(u, m - a2) < 0:          # towards the toes: the sole's centre lies in front of the ankle
        u = -u
    v = np.array([-u[1], u[0]])
    tp = (P[:, :2] - a2) @ u
    lp = (P[:, :2] - a2) @ v
    t0, t1 = float(tp.min()), float(tp.max())
    nb = 28
    edges = np.linspace(t0, t1 + 1e-9, nb + 1)
    k = np.clip(np.searchsorted(edges, tp, side="right") - 1, 0, nb - 1)
    c, hw, top = np.zeros(nb), np.zeros(nb), np.zeros(nb)
    for i in range(nb):
        sel = k == i
        if sel.any():
            lo, hi = lp[sel].min(), lp[sel].max()
            c[i], hw[i], top[i] = 0.5 * (lo + hi), 0.5 * (hi - lo), P[sel, 2].max()
        elif i:
            c[i], hw[i], top[i] = c[i - 1], hw[i - 1], top[i - 1]
    # an envelope, not the foot: running maximum of width and height over neighbouring slices (the toe clefts and
    # the gap between the toe tips are filled), then smoothed; the centre line only smoothed
    hw = np.maximum.reduce([np.roll(hw, d) for d in (-2, -1, 0, 1, 2)])
    top = np.maximum.reduce([np.roll(top, d) for d in (-2, -1, 0, 1, 2)])
    hw[:2], hw[-2:] = hw[2], hw[-3]
    top[:2] = top[2]
    c, hw, top = _smooth(c, 7), _smooth(hw, 5), _smooth(top, 7)
    cy = 0.5 * (edges[1:] + edges[:-1])
    return u, v, t0, t1, cy, c, hw, top


def _section(cx, w, zb, zt, nth):
    """Section points (lateral offset, z) of a superellipse box: flat sole, rounded top."""
    out = []
    zm, hz = 0.5 * (zb + zt), 0.5 * (zt - zb)
    for j in range(nth):
        ph = 2.0 * math.pi * j / nth + 0.5 * math.pi       # start at the top centre
        cs, sn = math.cos(ph), math.sin(ph)
        p = P_TOP if sn >= 0 else P_SOLE
        dx = math.copysign(abs(cs) ** (2.0 / p), cs)
        dz = math.copysign(abs(sn) ** (2.0 / p), sn)
        out.append((cx + w * dx, zm + hz * dz))
    return out


def _profile(cx, w, zl, zt, zsb, welt, nu, lace, depth):
    """Crowd r34: section points (lateral offset, z) of a boot on its sole, as one closed loop: the upper's arc from
    its right side at the welt line zl over the top (zt) to its left side (nu points, superellipse P_TOP), the lacing
    gap's two edge points round the top when lace (the top point sunk by depth), then the sole: out by the welt,
    down to the tread zsb, across, up, and in."""
    hz = max(zt - zl, 0.004)
    arc = []
    for j in range(nu):
        ph = math.pi * j / (nu - 1)
        cs, sn = math.cos(ph), math.sin(ph)
        arc.append((cx + w * math.copysign(abs(cs) ** (2.0 / P_TOP), cs), zl + hz * abs(sn) ** (2.0 / P_TOP)))
    if lace:
        # nu odd: the top point is arc[nu // 2]; the facing edges lie on the arc at +-LACE_HW
        m = nu // 2
        xe = min(LACE_HW / max(w, 1e-6), 0.6)
        ze = zl + hz * (1.0 - xe ** P_TOP) ** (1.0 / P_TOP)
        top = arc[m]
        arc = arc[:m] + [(cx + w * xe, ze), (top[0], top[1] - depth), (cx - w * xe, ze)] + arc[m + 1:]
    sole = [(cx - w - welt, zl), (cx - w - welt, zsb), (cx + w + welt, zsb), (cx + w + welt, zl)]
    return arc + sole


def _loft(rows, tip_a, tip_b, n):
    """Faces of rows (lists of n vertex indices) closed by fans to the single points tip_a (before the first row)
    and tip_b (after the last)."""
    F = []
    for r in range(len(rows) - 1):
        A, B = rows[r], rows[r + 1]
        for j in range(n):
            j2 = (j + 1) % n
            F += [(A[j], A[j2], B[j2]), (A[j], B[j2], B[j])]
    if tip_a is not None:
        A = rows[0]
        F += [(A[(j + 1) % n], A[j], tip_a) for j in range(n)]
    if tip_b is not None:
        B = rows[-1]
        F += [(B[j], B[(j + 1) % n], tip_b) for j in range(n)]
    return F


def _outward(V, F, centre_fn):
    """Flip the whole face list if its triangles face inwards on average (centre_fn: a point on the shape's axis
    for each triangle centroid)."""
    V = np.asarray(V)
    F = np.asarray(F, dtype=np.int64)
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    n = np.cross(b - a, c - a)
    C = (a + b + c) / 3.0
    if float(np.sum(np.einsum("ij,ij->i", n, C - centre_fn(C)))) < 0:
        F = F[:, [0, 2, 1]]
    return F


def _weights(Q, Vd, Wd, side_bones, kd, k=6):
    out = np.zeros((len(Q), Wd.shape[1]))
    keep = np.zeros(Wd.shape[1])
    keep[side_bones] = 1.0
    for i, q in enumerate(Q):
        hits = kd.find_n(Vector(q), k)
        ws = np.zeros(Wd.shape[1])
        tot = 0.0
        for _, idx, d in hits:
            g = 1.0 / max(d, 1e-4)
            ws += g * Wd[idx]
            tot += g
        ws = ws / max(tot, 1e-12) * keep
        out[i] = ws / max(ws.sum(), 1e-12) if ws.sum() > 1e-9 else keep * 0.0
        if ws.sum() <= 1e-9:
            out[i][side_bones[2]] = 1.0          # foot joint
    return out


def boots(sk, b, lod, part_fn):
    """Two boot parts (region boots, piece body) for body arrays at this lod. part_fn: char_mh_build._part."""
    s = sk.H / 1.7
    V = np.asarray(b["V"])
    W = np.asarray(b["W"])
    REG = np.asarray(b["reg"])
    J = b["J"]
    res = RES[lod]
    parts = []
    for sd, S in (("l", "L"), ("r", "R")):
        a = np.array(J["%s-ankle" % sd])
        side = np.sign(a[0])
        a2 = a[:2]
        foot = (REG == cr.R["boots"]) & (np.sign(V[:, 0]) == side) & (V[:, 2] < a[2] + 0.01 * s)
        if foot.sum() < 20:
            continue
        u, v, t0, t1, cy, cm, hwm, topm = _measure(V[foot], a2, s)
        tb0, tb1 = t0 - HEEL_EASE * s, t1 + TOE_ALLOW * s
        if R34 and lod in RES34:
            P, F, axis_pt = _last34(s, a2, u, v, t0, t1, tb0, tb1, cy, cm, hwm, topm, RES34[lod])
            parts.append(_shaft_and_part(s, a, a2, side, S, V, W, P, F, axis_pt, RES34[lod], SHAFT_TOP_R34,
                                         part_fn))
            continue
        nt, nth = res["nt"], res["nth"]
        qs = 0.5 - 0.5 * np.cos(np.pi * np.arange(nt) / (nt - 1))     # denser at both ends
        P, rows = [], []
        for q in qs[1:-1]:
            t = tb0 + q * (tb1 - tb0)
            tc = min(max(t, t0), t1)
            c = float(np.interp(tc, cy, cm))
            w = max(float(np.interp(tc, cy, hwm)) + EASE * s, 0.026 * s)
            top = max(float(np.interp(tc, cy, topm)) + EASE * s, TOE_CAP_MIN * s)
            kh = math.sqrt(max(0.0, 1.0 - ((HEEL_ROUND - q) / HEEL_ROUND) ** 2)) if q < HEEL_ROUND else 1.0
            kn = math.sqrt(max(0.0, 1.0 - ((q - (1 - NOSE)) / NOSE) ** 2)) if q > 1 - NOSE else 1.0
            zb = TOE_SPRING * s * ((q - (1 - NOSE)) / NOSE) ** 2 if q > 1 - NOSE else 0.0
            zt = zb + (top - zb) * (0.45 + 0.55 * kn)
            row = []
            for lx, z in _section(c, w * min(kh, kn), zb, zt, nth):
                xy = a2 + u * t + v * lx
                row.append(len(P))
                P.append((xy[0], xy[1], max(z, 0.0)))
            rows.append(row)
        # end points: behind the heel at half its height, in front of the toe at the toe cap's mid height
        th = topm[0] + EASE * s
        heel = a2 + u * tb0 + v * float(cm[0])
        P.append((heel[0], heel[1], 0.45 * th))
        ih = len(P) - 1
        toe = a2 + u * tb1 + v * float(cm[-1])
        P.append((toe[0], toe[1], TOE_SPRING * s + 0.45 * (TOE_CAP_MIN * s - TOE_SPRING * s)))
        it = len(P) - 1
        F = _loft(rows, ih, it, nth)

        def axis_pt(C, u=u, v=v, a2=a2):
            t = (C[:, :2] - a2) @ u
            ax = a2[None, :] + t[:, None] * u[None, :]
            return np.stack([ax[:, 0], ax[:, 1], np.full(len(C), 0.03 * s)], axis=1)
        F = _outward(P, F, axis_pt)
        parts.append(_shaft_and_part(s, a, a2, side, S, V, W, P, F, axis_pt, res, SHAFT_TOP, part_fn))
    return parts


def _last34(s, a2, u, v, t0, t1, tb0, tb1, cy, cm, hwm, topm, res):
    """Crowd r34: the last on its sole (see the module note). Returns (points, faces, axis function)."""
    nu, lace = res["nu"], res["lace"]
    P, rows = [], []
    for q in res["qs"]:
        t = tb0 + q * (tb1 - tb0)
        tc = min(max(t, t0), t1)
        c = float(np.interp(tc, cy, cm))
        w = max(float(np.interp(tc, cy, hwm)) + EASE * s, 0.026 * s)
        top = max(float(np.interp(tc, cy, topm)) + EASE * s, TOE_CAP_MIN * s)
        kh = math.sqrt(max(0.0, 1.0 - ((HEEL_ROUND - q) / HEEL_ROUND) ** 2)) if q < HEEL_ROUND else 1.0
        kn = math.sqrt(max(0.0, 1.0 - ((q - (1 - NOSE)) / NOSE) ** 2)) if q > 1 - NOSE else 1.0
        spring = TOE_SPRING * s * ((q - (1 - NOSE)) / NOSE) ** 2 if q > 1 - NOSE else 0.0
        if q < HEEL_Q:                                   # heel block
            zsb, zl, welt = 0.0, HEEL_T * s, HEEL_WELT * s
        else:
            lift = SHANK_LIFT * s * ((BALL_Q - q) / (BALL_Q - HEEL_Q)) ** 1.5 if q < BALL_Q else 0.0
            zsb = lift + spring
            zl, welt = zsb + SOLE_T * s, WELT * s
        zt = max(spring + (top - spring) * (0.45 + 0.55 * kn), zl + 0.012 * s)
        inl = lace and LACE_Q0 <= q <= LACE_Q1
        k = min(kh, kn)
        row = []
        for lx, z in _profile(c, w * k, zl, zt, zsb, welt * max(k, 0.5), nu, lace, LACE_DEPTH * s if inl else 0.0):
            xy = a2 + u * t + v * lx
            row.append(len(P))
            P.append((xy[0], xy[1], max(z, 0.0)))
        rows.append(row)
    n = len(rows[0])
    # end points: behind the heel at mid heel-block height, in front of the toe at the toe cap's mid height
    heel = a2 + u * tb0 + v * float(cm[0])
    P.append((heel[0], heel[1], 0.5 * HEEL_T * s + 0.25 * (topm[0] + EASE * s)))
    ih = len(P) - 1
    toe = a2 + u * tb1 + v * float(cm[-1])
    P.append((toe[0], toe[1], TOE_SPRING * s + 0.45 * (TOE_CAP_MIN * s - TOE_SPRING * s)))
    it = len(P) - 1
    F = _loft(rows, ih, it, n)

    def axis_pt(C, u=u, a2=a2):
        t = (C[:, :2] - a2) @ u
        ax = a2[None, :] + t[:, None] * u[None, :]
        return np.stack([ax[:, 0], ax[:, 1], np.full(len(C), 0.03 * s)], axis=1)
    return P, _outward(P, F, axis_pt), axis_pt


def _shaft_and_part(s, a, a2, side, S, V, W, P, F, axis_pt, res, shaft_top, part_fn):
    """The shaft (elliptic rings round the leg from the ankle joint up by shaft_top), the skin weights, the part."""
    legmask = (np.sign(V[:, 0]) == side) & (np.linalg.norm(V[:, :2] - a2, axis=1) < 0.14 * s)
    nths = res["nths"]
    zs = np.linspace(a[2], a[2] + shaft_top * s, res["ns"])
    Ps, srows = [], []
    for z in zs:
        band = legmask & (np.abs(V[:, 2] - z) < 0.012 * s)
        B = V[band] if band.sum() >= 6 else V[legmask & (np.abs(V[:, 2] - z) < 0.03 * s)]
        cx, cyy = 0.5 * (B[:, 0].min() + B[:, 0].max()), 0.5 * (B[:, 1].min() + B[:, 1].max())
        rx = 0.5 * (B[:, 0].max() - B[:, 0].min()) + SHAFT_EASE * s
        ry = 0.5 * (B[:, 1].max() - B[:, 1].min()) + SHAFT_EASE * s
        row = []
        for j in range(nths):
            ph = 2.0 * math.pi * j / nths
            row.append(len(Ps))
            Ps.append((cx + rx * math.cos(ph), cyy + ry * math.sin(ph), z))
        srows.append(row)
    Fs = _loft(srows, None, None, nths)
    cen = np.array([np.mean([Ps[i] for i in r], axis=0) for r in srows])

    def shaft_axis(C, cen=cen):
        return np.stack([np.interp(C[:, 2], cen[:, 2], cen[:, 0]), np.interp(C[:, 2], cen[:, 2], cen[:, 1]),
                         C[:, 2]], axis=1)
    Fs = _outward(Ps, Fs, shaft_axis)
    Vb = np.array(list(P) + Ps)
    Fb = np.concatenate([np.asarray(F), np.asarray(Fs) + len(P)])
    # weights from the nearest bare-body vertices of this leg
    near = np.where((np.sign(V[:, 0]) == side) & (V[:, 2] < a[2] + 0.12 * s))[0]
    kd = KDTree(len(near))
    for k_, i in enumerate(near):
        kd.insert(Vector(V[i]), k_)
    kd.balance()
    bones = [cr.BONE_ORDER.index(n + S) for n in ("thigh_", "shin_", "foot_", "toe_")]
    Wb = _weights(Vb, V[near], W[near], bones, kd)
    return part_fn(Vb, Fb, Wb, cr.R["boots"], layer=0)
