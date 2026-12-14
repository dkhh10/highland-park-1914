"""Face cavity occlusion for the near workers (crowd r11, item 5: "faces read flat and mask-like at R001,
hard white eye shapes").

The per-vertex AO of char_mh_build (12 rays out to 0.22 m) sees the body at large (an arm, the chest under
the chin) but not the small hollows of a face: the eye sockets under the brow, the lids over the eyeball,
the sides of the nose, the mouth line, behind the ears. With every face vertex near 1.0 the indirect light
(the probe term the AO multiplies, world/src/crowd.ts bakedAO) lit the face evenly and the sclera, set in
the open, printed as a hard white shape.

Here a short-range occlusion is added on the head only: CAVITY_RAYS hemisphere rays per vertex out to
CAVITY_DIST against the bare body's own surface plus the brows and lashes (piece body), fixed seed. The
baked AO of a head vertex becomes ao * (CAVITY_FLOOR + (1 - CAVITY_FLOOR) * open), open = share of rays
that leave. No new texture or asset: the same TEXCOORD_0.y channel; the MakeHuman CC0 mesh only (D020).
Applied at export (char_bake.primitive) for meshes of more than CAVITY_MIN_VERTS vertices (lod0 and lod1;
the far lod2 is seen from too far for it). Values are estimates (a visual rule, no source).
"""
import os

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import char_rig as cr

CAVITY_RAYS = 32
CAVITY_DIST = 0.035      # m: the depth of an eye socket under the brow is about 1.5-2.5 cm
CAVITY_FLOOR = 0.25      # a fully closed point keeps a quarter of the indirect light
CAVITY_MIN_VERTS = 4000
HEAD_REGIONS = ("skin_head", "eyes", "moustache")


def head_cavity(arr):
    """Multiplier (n,) on the baked AO: 1 off the head, the cavity term on head vertices of the body piece."""
    n = len(arr["V"])
    out = np.ones(n)
    if os.environ.get("HP_CHAR_NO_CAVITY") == "1" or n < CAVITY_MIN_VERTS:
        return out
    V, F, P, REG = arr["V"], arr["F"], arr["PIECE"], arr["REG"]
    N = arr["N"] if "N" in arr else cr.vertex_normals(V, F)
    body = P == cr.PC["body"]
    head = body & np.isin(REG, [cr.R[r] for r in HEAD_REGIONS])
    if not head.any():
        return out
    fb = F[body[F].all(axis=1)]
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in f) for f in fb])
    rng = np.random.default_rng(11)
    dirs = rng.normal(size=(CAVITY_RAYS, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    for i in np.where(head)[0]:
        nv = Vector(N[i])
        if nv.length < 1e-9:
            continue
        nv.normalize()
        o = Vector(V[i]) + nv * 0.0015
        hit = 0
        for d in dirs:
            dv = Vector(d)
            if dv.dot(nv) < 0:
                dv = -dv
            if bvh.ray_cast(o, dv, CAVITY_DIST)[0] is not None:
                hit += 1
        out[i] = CAVITY_FLOOR + (1.0 - CAVITY_FLOOR) * (1.0 - hit / CAVITY_RAYS)
    if EYE_EVEN and "AO" in arr:
        out = _eye_even(arr, out, body)
    return out


# crowd r18 (D094 ruling 2, "occlusion around the eye socket"): at vertex resolution the occlusion drew the eye's
# outline. Each eyeball vertex took its own value (open at the middle, near black where a lid overhangs it), which
# painted a ring inside the opening; the lid's inner lining and the corners of the eye (canthi) went near black, which
# drew dark spikes round the opening (r18 face tiles, b1, 0.5 m). Real lids shade the ball as a whole. Now the whole
# eyeball (sclera, iris, pupil) takes one value per eye, the median of its vertices' AO x cavity, and the skin
# within EYE_RIM_R of the eyeball keeps at least EYE_RIM_FLOOR of the indirect light (the socket under the brow,
# further out, keeps its full term). Same channel, no new data. Estimates. HP_CHAR_EYES_R17=1: the r17 term.
EYE_EVEN = os.environ.get("HP_CHAR_EYES_R17") != "1"
EYE_RIM_R = 0.006
EYE_RIM_FLOOR = 0.55


def _eye_even(arr, mult, body):
    import char_eyes as ce
    V, REG, AO = np.asarray(arr["V"]), np.asarray(arr["REG"]), np.asarray(arr["AO"], dtype=float)
    scl = body & (REG == cr.R["eyes"])
    if scl.sum() < 8:
        return mult
    out = mult.copy()
    final = AO * mult
    skin = body & (REG == cr.R["skin_head"])
    for side in (V[:, 0] > 0, V[:, 0] <= 0):
        sel = scl & side
        if sel.sum() < 4:
            continue
        c, r = ce.fit_sphere(V[sel])
        d = np.linalg.norm(V - c, axis=1)
        ball = body & side & (d < r + 0.0004) & np.isin(REG, [cr.R["eyes"], cr.R["hair"], cr.R["boots"], cr.R["apron"]])
        med = float(np.median(final[ball])) if ball.any() else None
        if med is not None:
            out[ball] = med / np.maximum(AO[ball], 1e-3)
        rim = skin & side & (d < r + EYE_RIM_R) & (final < EYE_RIM_FLOOR)
        out[rim] = EYE_RIM_FLOOR / np.maximum(AO[rim], 1e-3)
    return out
