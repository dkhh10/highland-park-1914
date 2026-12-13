"""Eyeballs of the near workers (crowd r12, item 2: "bowed heads show the eyeballs as grey slits under the lids; since
r11 the painted iris is gone, so the eyes read as blank").

Before: the MakeHuman eye helpers (helper-l-eye / helper-r-eye, 70 quads each, CC0) went through the body's uniform
decimation with the skin, and their iris and pupil were vertex regions inside a 19 deg / 7 deg cone round the forward
axis (char_mh_build._regions). After decimation about one vertex lay inside that cone, so the colour of the iris was
one vertex smeared over the neighbouring triangles: a soft grey smudge, no pupil, no edge. The runtime colours the
men per vertex (world/src/crowd.ts lookNodes, region colour interpolated across the triangle); the head detail
texture is not bound at runtime, so a painted iris never showed there and cannot be the answer.

Here each eyeball is rebuilt on the MakeHuman helper's own sphere (centre and radius fitted to the helper's vertices
of this body, after the MakeHuman fit; the helper's front axis is the man's forward axis, -Y) as concentric rings
round the axis, with the region boundaries on split vertex rings so the edges stay sharp under per-vertex colour:
  pupil  (region boots: near black)        0 .. PUPIL_DEG
  iris   (region hair: the man's hair colour, brown to black)   .. IRIS_DEG
  limbal ring (region boots)               .. LIMBAL_DEG
  sclera (region eyes)                     .. SCLERA_DEG (behind the lids)
The geometry is part of the eyeball surface (it cannot slide off the eye); rigid on the head bone like the helper.
Values are estimates (iris 11.5 mm on a 12 mm eyeball is about 29 deg; drawn smaller, as the lids and the brow's
shadow cover its edge in every plate; pupil 3.5 mm in daylight). No new texture; no asset outside D020's MakeHuman
CC0 set: only the helper's centre and radius are read.
"""
import math

import numpy as np

import char_rig as cr

PUPIL_DEG = 9.0
IRIS_DEG = 21.0
LIMBAL_DEG = 24.0
# crowd r15 (Part A: "eyes that carry a highlight"): catchlight disc, CATCH_DEG off the eye axis, CATCH_R_DEG radius;
# estimates. HP_CHAR_HEAD_R14=1 builds the r14 eyes (before/after renders)
import os  # noqa: E402
CATCHLIGHT = os.environ.get("HP_CHAR_HEAD_R14") != "1"
CATCH_DEG, CATCH_R_DEG = 9.0, 2.6
# lod0: rings of the sclera out to 85 deg (the eye opening reaches about 70 deg at the corners)
RINGS = {0: dict(seg=12, sclera=(40.0, 62.0, 85.0), limbal=True),
         1: dict(seg=8, sclera=(50.0, 85.0), limbal=False)}


def fit_sphere(P):
    """Least-squares sphere through points P (n, 3): centre, radius."""
    A = np.hstack([2 * P, np.ones((len(P), 1))])
    b = (P ** 2).sum(axis=1)
    x, *_ = np.linalg.lstsq(A, b, rcond=None)
    c = x[:3]
    return c, float(math.sqrt(max(1e-12, x[3] + (c ** 2).sum())))


def _ring(c, r, axis, u, v, deg, seg):
    a = math.radians(deg)
    out = []
    for k in range(seg):
        ph = 2 * math.pi * k / seg
        d = axis * math.cos(a) + (u * math.cos(ph) + v * math.sin(ph)) * math.sin(a)
        out.append(c + r * d)
    return out


def eyeballs(V, eye_faces, lod):
    """Arrays (V, F, N, region per vertex) of both rebuilt eyeballs, from the fitted body vertices V and the
    helper faces (vertex indices into V). Returns None for the far LOD."""
    if lod not in RINGS:
        return None
    cfg = RINGS[lod]
    seg = cfg["seg"]
    idx = np.array(sorted({i for f in eye_faces for i in f}), dtype=np.int64)
    P = np.asarray(V)[idx]
    Vo, Fo, Ro = [], [], []
    axis = np.array([0.0, -1.0, 0.0])
    u, v = np.array([1.0, 0.0, 0.0]), np.array([0.0, 0.0, 1.0])
    for side in (P[:, 0] > 0, P[:, 0] <= 0):
        c, r = fit_sphere(P[side])
        base = len(Vo)
        Vo.append(c + r * axis)
        Ro.append(cr.R["boots"])
        bands = [(PUPIL_DEG, "boots"), (IRIS_DEG, "hair")]
        if cfg["limbal"]:
            bands.append((LIMBAL_DEG, "boots"))
        # rings: each band ends on its own ring; the next band starts on a split copy of it
        prev = None        # (first vertex index, region) of the inner ring of the current annulus
        for bi, (deg, reg) in enumerate(bands):
            outer0 = len(Vo)
            Vo.extend(_ring(c, r, axis, u, v, deg, seg))
            Ro.extend([cr.R[reg]] * seg)
            if bi == 0:
                for k in range(seg):
                    Fo.append((base, outer0 + k, outer0 + (k + 1) % seg))
            else:
                inner0 = prev
                for k in range(seg):
                    a0, a1 = inner0 + k, inner0 + (k + 1) % seg
                    b0, b1 = outer0 + k, outer0 + (k + 1) % seg
                    Fo += [(a0, b0, b1), (a0, b1, a1)]
            # split copy of the band's outer ring in the next band's region
            nxt = bands[bi + 1][1] if bi + 1 < len(bands) else "eyes"
            prev = len(Vo)
            Vo.extend(_ring(c, r, axis, u, v, deg, seg))
            Ro.extend([cr.R[nxt]] * seg)
        for deg in cfg["sclera"]:
            outer0 = len(Vo)
            Vo.extend(_ring(c, r, axis, u, v, deg, seg))
            Ro.extend([cr.R["eyes"]] * seg)
            for k in range(seg):
                a0, a1 = prev + k, prev + (k + 1) % seg
                b0, b1 = outer0 + k, outer0 + (k + 1) % seg
                Fo += [(a0, b0, b1), (a0, b1, a1)]
            prev = outer0
    if CATCHLIGHT:
        # crowd r15: a catchlight on the cornea over the iris (the roof glazing's reflection, up and to the
        # man's left in both eyes), raised 0.3 mm off the eyeball so it never fights the iris; sclera colour
        for side in (P[:, 0] > 0, P[:, 0] <= 0):
            c, r = fit_sphere(P[side])
            a = math.radians(CATCH_DEG)
            d0 = axis * math.cos(a) + (u * 0.55 + v * 0.83) * math.sin(a)
            d0 /= np.linalg.norm(d0)
            uu = np.cross(d0, v)
            uu /= np.linalg.norm(uu)
            vv = np.cross(uu, d0)
            base = len(Vo)
            rr = r + 0.0003
            Vo.append(c + rr * d0)
            Ro.append(cr.R["eyes"])
            Vo.extend(_ring(c, rr, d0, uu, vv, CATCH_R_DEG, 6))
            Ro.extend([cr.R["eyes"]] * 6)
            for k in range(6):
                Fo.append((base, base + 1 + k, base + 1 + (k + 1) % 6))
    Vo = np.array(Vo, dtype=np.float64)
    F = np.array(Fo, dtype=np.int64)
    # winding: the front faces look out of the eyeball (face normal along the radius)
    cen = np.array([fit_sphere(P[s])[0] for s in (P[:, 0] > 0, P[:, 0] <= 0)])
    tri = Vo[F]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    mid = tri.mean(axis=1)
    cc = np.where((mid[:, 0] > 0)[:, None], cen[0], cen[1])
    flip = (n * (mid - cc)).sum(axis=1) < 0
    F[flip] = F[flip][:, [0, 2, 1]]
    # smooth sphere normals
    N = np.zeros_like(Vo)
    left = Vo[:, 0] > 0
    N[left] = Vo[left] - cen[0]
    N[~left] = Vo[~left] - cen[1]
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    return Vo, F, N, np.array(Ro, dtype=np.int64)


def n_tris(lod):
    if lod not in RINGS:
        return 0
    c = RINGS[lod]
    bands = 3 if c["limbal"] else 2
    return 2 * (c["seg"] + 2 * c["seg"] * (bands - 1) + 2 * c["seg"] * len(c["sclera"])) + (12 if CATCHLIGHT else 0)
