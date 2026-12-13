"""Facial landmarks measured on the dense MakeHuman base mesh of a body (crowd r15 follow-up).

The MakeHuman "mouth" joint sits 30-32 mm under the eyes, at the height of the nose (the nose tip is about
40 mm under the eyes, the lip line about 68 mm): every feature placed from it in r15 (lip tone, mouth line,
the nose search window and so the moustache, the mouth's decimation protection) landed on the nose. These
landmarks are read off the skin surface instead:

  nose_tip      most forward point of the midline profile between 25 and 60 mm (x s) under the eyes
  subnasale     the deepest point of the outer profile between the nose tip and the upper lip
  labrale_sup   the upper lip's most forward point under the subnasale
  stomion       the lip line: the deepest point of the outer profile between the upper and the lower lip
  lip_corner_l / _r   the lateral ends of the mouth opening at the lip line (vertices well behind the outer
                surface there: the lips' inner faces and the mouth's inside)
  brow_l / _r   the brow ridge: most forward point 6-20 mm over each eye centre, at the eye's x
  lid_l / _r    the upper lid edge: centroid of each side's MakeHuman upper lash strip (helper, on the lid edge)

Axes: x to his left, -y forward, z up (metres, rest pose). Profile: skin_head vertices within 2.5 mm of the
midline, the outer surface only (per 1.5 mm z bin the most forward vertex; the mouth's inside is behind it).
"""
import numpy as np


def _outer_profile(V, sel, E, z0, z1, bin_=0.0015):
    P = V[sel & (V[:, 2] > z0) & (V[:, 2] < z1)]
    if not len(P):
        return np.zeros((0, 3))
    k = np.floor((P[:, 2] - z0) / bin_).astype(int)
    out = []
    for b in np.unique(k):
        q = P[k == b]
        out.append(q[np.argmin(q[:, 1])])
    out = np.array(out)
    return out[np.argsort(-out[:, 2])]          # top to bottom


def _normals(V, T):
    n = np.zeros_like(V)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3):
        np.add.at(n, T[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def landmarks(V, reg, J, s, lash_V, skin_head_id, T):
    V = np.asarray(V, dtype=np.float64)
    reg = np.asarray(reg)
    le, re = np.array(J["l-eye"], dtype=np.float64), np.array(J["r-eye"], dtype=np.float64)
    E = 0.5 * (le + re)
    sh = reg == skin_head_id
    import char_rig as cr
    skin = reg != cr.R["eyes"]              # the lower lip and chin are another region than skin_head
    # the outer skin faces forward; the mouth's inside (inner lip faces, cavity) faces back, up or down
    N = _normals(V, np.asarray(T))
    if np.median(N[sh & (V[:, 1] < E[1] - 0.02 * s) & (np.abs(V[:, 0]) < 0.01)][:, 1]) > 0:
        N = -N                                   # winding: outward normals face -y on the face
    outer = N[:, 1] < -0.25
    mid = skin & outer & (np.abs(V[:, 0]) < 0.0025) & (V[:, 1] < E[1])
    prof = _outer_profile(V, mid, E, E[2] - 0.110 * s, E[2] - 0.010 * s)
    fwd = -prof[:, 1]
    dz = prof[:, 2] - E[2]

    def pick(lo, hi, fn):
        m = (dz <= -lo * s) & (dz >= -hi * s)
        if not m.any():
            raise ValueError("face landmarks: empty profile window %.3f..%.3f" % (lo, hi))
        i = np.where(m)[0]
        return int(i[fn(fwd[i])])

    i_tip = pick(0.025, 0.060, np.argmax)
    z_tip = dz[i_tip]
    # subnasale: deepest within 20 mm under the tip
    m = (dz < z_tip - 0.002 * s) & (dz > z_tip - 0.020 * s)
    i_sn = int(np.where(m)[0][np.argmin(fwd[m])])
    # upper lip: most forward within 18 mm under the subnasale
    m = (dz < dz[i_sn] - 0.003 * s) & (dz > dz[i_sn] - 0.018 * s)
    i_ls = int(np.where(m)[0][np.argmax(fwd[m])])
    # the lip line: a dip of the profile with tissue forward of it both above (upper lip) and below (lower
    # lip) within 7 mm; the deepest such dip 2-16 mm under the upper lip's most forward point
    def dip(zs, fs, i, w=0.007 * s):
        up = fs[(zs > zs[i]) & (zs < zs[i] + w)]
        dn = fs[(zs < zs[i]) & (zs > zs[i] - w)]
        if not len(up) or not len(dn):
            return -1.0
        return min(up.max(), dn.max()) - fs[i]
    cand = np.where((dz < dz[i_ls] - 0.002 * s) & (dz > dz[i_ls] - 0.016 * s))[0]
    depth = np.array([dip(dz, fwd, i) for i in cand])
    i_st = int(cand[np.argmax(depth)])
    st = prof[i_st].copy()
    m = (dz < dz[i_st]) & (dz > dz[i_st] - 0.012 * s)
    i_li = int(np.where(m)[0][np.argmax(fwd[m])]) if m.any() else i_st
    # lip corners: the lateral ends of the lips' inner faces (normals facing back, toward the teeth) at the lip
    # line (+-4 mm, at most 18 mm behind it); the corner point is put on the outer surface at that x and z
    Nraw = N
    corners = {}
    inner = skin & (Nraw[:, 1] > 0.6) & (np.abs(V[:, 2] - st[2]) < 0.004 * s) & (V[:, 1] < st[1] + 0.018 * s) \
        & (np.abs(V[:, 0]) < 0.035 * s)
    for side, sg in (("l", 1.0), ("r", -1.0)):
        S = V[inner & (np.sign(V[:, 0]) == sg)]
        if not len(S):
            corners[side] = st + np.array([sg * 0.024 * s, 0.010 * s, 0.0])
            continue
        c = S[np.argmax(sg * S[:, 0])]
        o = skin & outer & (np.abs(V[:, 0] - c[0]) < 0.002) & (np.abs(V[:, 2] - c[2]) < 0.003)
        y = V[o][:, 1].min() if o.any() else c[1]
        corners[side] = np.array([c[0], y, c[2]])
    # brow ridge over each eye
    brows = {}
    for side, e in (("l", le), ("r", re)):
        m = sh & (np.abs(V[:, 0] - e[0]) < 0.004 * s) & (V[:, 2] > e[2] + 0.006 * s) & (V[:, 2] < e[2] + 0.020 * s) & (V[:, 1] < e[1])
        q = V[m]
        brows[side] = q[np.argmin(q[:, 1])] if len(q) else e + np.array([0, -0.01, 0.015]) * s
    # upper lid edge: each side's lash strip centroid
    Lv = np.asarray(lash_V, dtype=np.float64)
    lids = {side: Lv[np.sign(Lv[:, 0]) == sg].mean(axis=0) for side, sg in (("l", 1.0), ("r", -1.0))}
    return dict(nose_tip=prof[i_tip].copy(), subnasale=prof[i_sn].copy(), labrale_sup=prof[i_ls].copy(),
                labrale_inf=prof[i_li].copy(), stomion=st,
                lip_corner_l=corners["l"], lip_corner_r=corners["r"], brow_l=brows["l"], brow_r=brows["r"],
                lid_l=lids["l"], lid_r=lids["r"], eye_l=le, eye_r=re)


def of_base(sk, b):
    """Landmarks of a body from char_mh_build._base(sk) (cached on the base dict)."""
    if "face_lm" not in b:
        import char_rig as cr
        import char_mh_build as mb
        lm = landmarks(b["V"], b["reg"], b["J"], sk.H / 1.7, b["lash"]["V"], cr.R["skin_head"], b["T"])
        # the brow line of the body's brow ridge strip (char_mh_build._brows: E + 0.018 s + the body's offset)
        E = 0.5 * (lm["eye_l"] + lm["eye_r"])
        lm["brow_z"] = float(E[2] + (0.018 + mb.BROW.get(sk.bt["id"], (1.0, 0.0))[1]) * sk.H / 1.7)
        b["face_lm"] = lm
    return b["face_lm"]
