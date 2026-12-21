"""Texture coordinates (TEXCOORD_2, 'uv2' in three.js) for the near worker meshes: one shared,
landmark-normalised atlas for all five bodies (2026-12-10, crowd pass 7).

Why shared: every chart is parametrised in normalised body coordinates (angle round a limb or
trunk axis, position along it between landmarks), so the same garment and head textures fit
every body type and a man's texture set does not depend on his body. Per-worker variation then
comes from the shader (a seed per worker mixing the channels of the shared textures; see the
frontend request in the crowd report), not from more textures.

Charts (one rectangle each, packed below; sizes follow the reference body b1 so texel density is
about even, the head at 1.6x):
  torso      shirt body, cylinder round the trunk, seam at the centre back
  jacket     jacket body (crowd r13: its own chart, so lapels, pocket flaps and the centre back
             seam are not drawn on the shirts); same cylinder as the torso
  sleeve_L/R shirt and jacket sleeves (cuffs too), cylinder round shoulder->wrist, seam underarm
  vest       waistcoat; the braces (never worn with a waistcoat) share it
  leg_L/R    trousers and overall legs, cylinder round hip->ankle, seam on the inside of the leg
             (the waistband and seat take the leg of their side: seams at centre front and back)
  bib        overall bib, planar from the front
  apron      long and half apron, planar from the front (straps project onto it)
  head       head, neck, hair shell, brows, lashes, eyes, moustache: cylinder round the head,
             seam at the back, registered on the eyes (u) and on chin, mouth, eyes, crown (v)
  hand_L/R   forearm skin below a rolled sleeve and the hand, cylinder round elbow->fingertips
  boot_L/R   boots, cylinder round the shin axis, seam at the heel
  cap        every headwear piece, cylinder round the head above the brim
A triangle belongs to one chart (its majority); its corners are split from neighbouring
triangles of other charts and across a cylinder seam, so a seam costs duplicated vertices only.

This module is bpy-free (numpy).
"""

import math

import numpy as np

import char_rig as cr

PAD = 0.006          # gap between charts (atlas units: 12 px at 2048)
WRAP_PAD = 0.035     # inner margin of a cylinder chart along u (a seam-straddling triangle runs past u = 1)
HEAD_SCALE = 1.6     # texel density of the head chart relative to the rest
MOUTH_R = 0.78       # lip corner angle / eye angle the head chart registers every body to (bodies: 0.75-0.84)

# reference sizes (m, at H 1.7): u extent = circumference, v extent = length
SIZES = {
    "torso": (1.02, 0.66), "jacket": (1.02, 0.66), "sleeve_L": (0.34, 0.62), "sleeve_R": (0.34, 0.62), "vest": (0.98, 0.42),
    "leg_L": (0.56, 1.02), "leg_R": (0.56, 1.02), "bib": (0.36, 0.30), "apron": (0.62, 0.92),
    "head": (0.60, 0.34), "hand_L": (0.26, 0.46), "hand_R": (0.26, 0.46), "boot_L": (0.34, 0.24),
    "boot_R": (0.34, 0.24), "cap": (0.62, 0.24),
}
ORDER = ["leg_L", "leg_R", "apron", "torso", "jacket", "head", "vest", "sleeve_L", "sleeve_R", "hand_L",
         "hand_R", "bib", "cap", "boot_L", "boot_R"]
# the layout before crowd r13 (no jacket chart; the jacket body on the torso chart): the per-vertex
# wear (char_mh_build._wear) samples the soil field in this layout, so it is unchanged by the new chart
ORDER_LEGACY = [k for k in ORDER if k != "jacket"]


def _pack(d, order=None):
    """Shelf packing of the charts at density d (atlas units per metre); None if they overflow."""
    rects, x, y, shelf = {}, PAD, PAD, 0.0
    for k in (order or ORDER):
        w, h = SIZES[k]
        if k == "head":
            w, h = w * HEAD_SCALE, h * HEAD_SCALE
        w, h = w * d, h * d
        if x + w + PAD > 1.0:
            x, y, shelf = PAD, y + shelf + PAD, 0.0
        if y + h + PAD > 1.0:
            return None
        rects[k] = (x, y, w, h)
        x += w + PAD
        shelf = max(shelf, h)
    return rects


def layout(order=None):
    """The densest packing (bisection on d); returns (rects {chart: (u0, v0, w, h)}, d)."""
    lo, hi = 0.1, 1.5
    for _ in range(40):
        mid = 0.5 * (lo + hi)
        if _pack(mid, order) is None:
            hi = mid
        else:
            lo = mid
    return _pack(lo, order), lo


RECTS, DENSITY = layout()
RECTS_LEGACY, DENSITY_LEGACY = layout(ORDER_LEGACY)


def report(px=2048):
    """Layout table for the manifest and the crowd report."""
    rows = []
    for k in ORDER:
        u0, v0, w, h = RECTS[k]
        sw, sh = SIZES[k]
        rows.append({"chart": k, "rect": [round(u0, 4), round(v0, 4), round(w, 4), round(h, 4)],
                     "px_per_m_at_%d" % px: round(px * w / sw), "size_m_b1": [sw, sh]})
    return {"density_atlas_per_m": round(DENSITY, 4), "px_per_m_at_2048": round(2048 * DENSITY),
            "px_per_m_at_1024": round(1024 * DENSITY), "charts": rows}


# ------------------------------------------------------------------ chart assignment

def _wsum(arr, names):
    J, W = arr["J"], arr["W"]
    ids = [cr.BONE_ORDER.index(n) for n in names if n in cr.BONE_ORDER]
    return np.sum(np.where(np.isin(J, ids), W, 0.0), axis=1)


ARM = ("upperarm_", "forearm_", "hand_", "fingers_", "fingers2_", "thumb_")


def vertex_charts(arr, L):
    """Chart name per vertex (the triangle takes the majority of its corners)."""
    V, P, REG = arr["V"], arr["PIECE"], arr["REG"]
    R, PC = cr.R, cr.PC
    x, z = V[:, 0], V[:, 2]
    side = np.where(x >= 0, "L", "R")
    a_arm = _wsum(arr, [n + s for n in ARM for s in "LR"])
    out = np.empty(len(V), dtype=object)
    for i in range(len(V)):
        p, r, sd = P[i], REG[i], side[i]
        if p in (PC["shirt_long"], PC["shirt_rolled"], PC["jacket"]):
            if r in (R["forearm_lower"], R["skin_hands"]):
                out[i] = "hand_" + sd
            elif a_arm[i] > 0.5:
                out[i] = "sleeve_" + sd
            else:
                out[i] = "jacket" if p == PC["jacket"] else "torso"
        elif p in (PC["waistcoat"], PC["braces"], PC["belt"]):     # crowd r38: + the belt
            out[i] = "vest"
        elif p in (PC["trousers"], PC["overalls"]):
            out[i] = "bib" if (p == PC["overalls"] and r == R["overall_bib"] and z[i] > L["waist"] + 0.02 * L["s"]) \
                else "leg_" + sd
        elif p in (PC["apron_long"], PC["apron_half"], PC["apron_long_coat"]):     # crowd r38: + over the jacket
            out[i] = "apron"
        elif p in [PC[k] for k in cr.HEAD_PIECES] + [PC["spectacles"]]:     # crowd r38: + the spectacles
            out[i] = "cap"
        elif p == PC["moustache"]:
            out[i] = "head"
        else:  # body
            if r in (R["skin_hands"], R["forearm_lower"]):
                out[i] = "hand_" + sd
            elif r == R["boots"]:
                out[i] = "boot_" + sd
            elif r in (R["trousers"],):
                out[i] = "leg_" + sd
            elif r in (R["torso_upper"], R["sleeve_upper"]):
                out[i] = "torso"
            else:
                out[i] = "head"
    return out


# ------------------------------------------------------------------ parametrisations

def _frame(axis, seam):
    """Orthonormal (seam direction, third axis) perpendicular to axis."""
    a = axis / np.linalg.norm(axis)
    s = seam - a * np.dot(seam, a)
    s /= np.linalg.norm(s)
    return a, s, np.cross(a, s)


def _cyl(P, o, a, s, t, t0, t1):
    """(theta in [0, 1) from the seam, v in [0, 1] between t0 and t1 along the axis)."""
    d = P - o
    th = np.arctan2(d @ t, d @ s) % (2 * math.pi) / (2 * math.pi)
    v = np.clip(((d @ a) - t0) / max(t1 - t0, 1e-9), 0.0, 1.0)
    return th, v


def _pw(x, xs, ys):
    return np.interp(x, xs, ys)


def params(arr, L, J):
    """Functions chart -> (P -> (u, v, wraps)); wraps = the chart is a cylinder in u."""
    s, H, waist = L["s"], L["H"], L["waist"]
    up = np.array([0.0, 0.0, 1.0])
    back = np.array([0.0, 1.0, 0.0])
    fns = {}
    # torso: axis up through the chest centre, seam at the centre back
    oc = np.array([0.0, L["yc"], 0.0])
    a, sd, td = _frame(up, back)
    z0, z1 = 0.40 * H, L["neck"][2] + 0.07 * s
    fns["torso"] = (lambda P, o=oc, a=a, sd=sd, td=td: _cyl(P, o, a, sd, td, z0, z1), True)
    fns["jacket"] = fns["torso"]
    zv0, zv1 = waist - 0.08 * s, L["neck"][2] + 0.03 * s
    fns["vest"] = (lambda P, o=oc, a=a, sd=sd, td=td: _cyl(P, o, a, sd, td, zv0, zv1), True)
    for S, sdn in (("L", "l"), ("R", "r")):
        sh, wr = L["sh_" + sdn], L["wr_" + sdn]
        ax = wr - sh
        a2, s2, t2 = _frame(ax, -up)            # seam under the arm
        ln = float(np.linalg.norm(ax))
        fns["sleeve_" + S] = (lambda P, o=sh, a=a2, s_=s2, t=t2, ln=ln: _cyl(P, o, a, s_, t, -0.06 * ln, 1.04 * ln), True)
        el = L["el_" + sdn]
        ax3 = wr - el
        ln3 = float(np.linalg.norm(ax3))
        a3, s3, t3 = _frame(ax3, -up)
        fns["hand_" + S] = (lambda P, o=el, a=a3, s_=s3, t=t3, ln=ln3: _cyl(P, o, a, s_, t, 0.0, 1.95 * ln), True)
        hip = np.array(J["%s-upper-leg" % sdn])
        ank = np.array(J["%s-ankle" % sdn])
        top = hip + np.array([0.0, 0.0, waist + 0.05 * s - hip[2]])
        ax4 = ank - top
        medial = np.array([-1.0 if S == "L" else 1.0, 0.0, 0.0])
        a4, s4, t4 = _frame(ax4, medial)          # seam on the inside of the leg
        ln4 = float(np.linalg.norm(ax4))
        fns["leg_" + S] = (lambda P, o=top, a=a4, s_=s4, t=t4, ln=ln4: _cyl(P, o, a, s_, t, -0.02 * ln, 1.02 * ln), True)
        a5, s5, t5 = _frame(up, back)
        bo = np.array([ank[0], ank[1], 0.0])
        fns["boot_" + S] = (lambda P, o=bo, a=a5, s_=s5, t=t5: _cyl(P, o, a, s_, t, 0.0, 0.16 * s), True)
    # planar charts, seen from the front (-Y): u = x across, v = z up
    def planar(x0, x1, z0_, z1_):
        def f(P):
            return np.clip((P[:, 0] - x0) / (x1 - x0), 0, 1), np.clip((P[:, 2] - z0_) / (z1_ - z0_), 0, 1)
        return f
    fns["bib"] = (planar(-0.09 * s, 0.09 * s, waist - 0.02 * s, 0.75 * H), False)
    fns["apron"] = (planar(-0.17 * s, 0.17 * s, 0.22 * H, L["neck"][2]), False)
    # head: registered on the eyes and on chin, mouth, eyes, crown
    le, re = np.array(J["l-eye"]), np.array(J["r-eye"])
    eye = 0.5 * (le + re)
    ch = np.array([0.0, eye[1] + 0.095 * s, 0.0])
    th_eye = math.atan2(abs(le[0] - re[0]) * 0.5, -(eye[1] - ch[1]))
    mz = float(J["mouth"].z) if "mouth" in J else eye[2] - 0.075 * s
    crown = eye[2] + 0.125 * s
    zk = [L["neck"][2] - 0.05 * s, mz - 0.045 * s, mz, eye[2], crown]
    vk = [0.0, 0.25, 0.40, 0.58, 1.0]
    if L.get("face") is not None:
        # crowd r15 follow-up: the MakeHuman mouth joint sits at the nose (30-32 mm under the eyes), so the old
        # knots registered the bodies at no facial feature between eyes and neck; knots on the lip line, the
        # nose base and the nose tip measured on the skin (char_face_landmarks.py) put each at the same v on
        # every body (values: b1's under the old knots, so the chart barely moves)
        fl_ = L["face"]
        zst, zsn, znt = float(fl_["stomion"][2]), float(fl_["subnasale"][2]), float(fl_["nose_tip"][2])
        zk = [L["neck"][2] - 0.05 * s, zst - 0.008 * s, zst, zsn, znt, eye[2]]
        vk = [0.0, 0.25, 0.278, 0.323, 0.366, 0.58]
        if "brow_z" in fl_:
            # and the brow line (the body's brow offset, char_mh_build.BROW, moves it 3 mm either way)
            zk.append(float(fl_["brow_z"]))
            vk.append(0.58 + 0.42 * 0.018 / 0.125)
        zk.append(crown)
        vk.append(1.0)
        # across: the eyes register u; the mouth's width relative to the eyes differs by body (lip corners at
        # 0.75 to 0.84 of the eye angle), so in a band round the lip line the angle is scaled to put the corners
        # at MOUTH_R of the eye angle on every body (fading out above the nose base and over the cheeks)
        cx = 0.5 * (abs(fl_["lip_corner_l"][0]) + abs(fl_["lip_corner_r"][0]))
        cy = 0.5 * (fl_["lip_corner_l"][1] + fl_["lip_corner_r"][1])
        th_c = math.atan2(cx, -(cy - ch[1]))
        k_mouth = MOUTH_R * th_eye / th_c - 1.0
    else:
        zst, k_mouth, th_c = 0.0, 0.0, 1.0

    def head(P):
        d = P - ch
        th = np.arctan2(d[:, 0], -d[:, 1])                 # 0 at the front, + to his left
        if k_mouth:
            wz = np.exp(-((P[:, 2] - zst) / (0.016 * s)) ** 2)
            g = 1.0 - np.clip((np.abs(th) / th_c - 1.0) / 0.8, 0.0, 1.0)     # full to the corners, gone at 1.8x
            th = th * (1.0 + k_mouth * wz * g)
        ath = np.abs(th)
        uu = np.where(ath <= th_eye, ath / th_eye * 0.07, 0.07 + (ath - th_eye) / (math.pi - th_eye) * 0.43)
        u = 0.5 + np.sign(th) * uu
        v = _pw(P[:, 2], zk, vk)
        return u, np.clip(v, 0, 1)
    fns["head"] = (head, True)
    cz0 = eye[2] + 0.02 * s

    def cap(P):
        d = P - ch
        th = np.arctan2(d[:, 0], -d[:, 1])
        return 0.5 + th / (2 * math.pi), np.clip((P[:, 2] - cz0) / (0.17 * s), 0, 1)
    fns["cap"] = (cap, True)
    return fns


def apply(arr, L, J):
    """Split vertices along chart borders and cylinder seams and add arr['UV2'] (atlas coords,
    glTF convention: v down from the top). Every per-vertex array of arr is carried along.
    arr['UV2_LEGACY']: the same chart coordinates in the pre-r13 layout (RECTS_LEGACY, the jacket on
    the torso chart), for the per-vertex wear only (not exported)."""
    V, F = arr["V"], arr["F"]
    nv = len(V)
    vch = vertex_charts(arr, L)
    fns = params(arr, L, J)
    # per vertex, per chart parameters computed lazily
    cache = {}

    def uvs(ch):
        if ch not in cache:
            f, wraps = fns[ch]
            u, v = f(V)
            cache[ch] = (np.asarray(u, dtype=np.float64), np.asarray(v, dtype=np.float64), wraps)
        return cache[ch]
    key, src, U, UL = {}, [], [], []
    newF = np.zeros_like(F)
    for k, f in enumerate(F):
        names, cnt = np.unique(vch[f], return_counts=True)
        ch = names[cnt.argmax()]
        u, v, wraps = uvs(ch)
        uf = u[f].copy()
        wrap = np.zeros(3, dtype=bool)
        if wraps and uf.max() - uf.min() > 0.5:
            wrap = uf < 0.5
            uf[wrap] += 1.0
        x0, y0, w, h = RECTS[ch]
        m = WRAP_PAD if wraps else 0.0
        for j in range(3):
            kk = (int(f[j]), ch, bool(wrap[j]))
            if kk not in key:
                key[kk] = len(src)
                src.append(int(f[j]))
                uu = x0 + w * (m + (1 - 2 * m) * uf[j])
                vv = y0 + h * v[f[j]]
                U.append((uu, 1.0 - vv))
                lx0, ly0, lw, lh = RECTS_LEGACY["torso" if ch == "jacket" else ch]
                UL.append((lx0 + lw * (m + (1 - 2 * m) * uf[j]), 1.0 - (ly0 + lh * v[f[j]])))
            newF[k, j] = key[kk]
    src = np.array(src, dtype=np.int64)
    out = {}
    for k, a in arr.items():
        if isinstance(a, np.ndarray) and a.ndim >= 1 and len(a) == nv and k != "F":
            out[k] = a[src]
        else:
            out[k] = a
    out["F"] = newF
    out["UV2"] = np.array(U, dtype=np.float64)
    out["UV2_LEGACY"] = np.array(UL, dtype=np.float64)
    out["UV2_CHART"] = np.array([ch for (_, ch, _) in sorted(key, key=key.get)], dtype=object)
    return out
