"""Face texture of the near workers (crowd r15, Part A): soft socket shade, a lid line, brows as
hair-toned soft shapes, cheek / nose / ear / lip tone, stubble shadow, creases, grime, the hairline
feathered at the temples and nape, and strand detail on the hair shell, in FACE_VARIANTS variants
stacked in one texture; each man takes one variant (char_style.decode field "face").

    blender -b --factory-startup --python-exit-code 1 -P world/blender/gen_char_faces.py -- --maps
        (once per head mesh change: rasterises each body's lod0 head chart to a rest-pose position map,
         build/assets/char/tex/face_maps.npz; needs char_rig.body_arrays)
    blender -b --factory-startup --python-exit-code 1 -P world/blender/gen_char_faces.py
        (the texture from the maps; numpy only, seconds)

Writes
  assets/char/tex/tex.char.face.webp   RGBA, linear data, FACE_W x (FACE_H x FACE_VARIANTS), lossy, covers the
      head chart rect of the shared atlas (TEXCOORD_2) once per variant, variant 0 on top:
      RGB  albedo multiplier / 2 (0.5 = no change; range 0 .. 2x), applied to the region colour
      A    mix toward the man's hair colour (brows, stubble, the feathered hairline; 0 = none)
  build/assets/char/tex/tex.char.face.png (lossless source, git-ignored; render_heads.py reads it)
  and files.face in assets/char/tex/tex.char.atlas.json (rect, variants, regions it is bound on).

Feature placement: every field is a function of the rest-pose 3D position under each texel (the five
bodies' lod0 head charts rasterised; landmarks: the MakeHuman eye joints, the mouth joint, the upper lash
strips, the nose tip, char_mh_build.hair_field), computed per body and averaged over the five bodies,
weighted by BODY_WEIGHTS (the atlas is shared and landmark-normalised at eyes, mouth, chin and crown, so
the bodies agree within a few millimetres). Pore and crease detail: MakeHuman CC0 young and old skins,
high-passed (gen_char_heads.skin_detail; S160); hair strands: MakeHuman CC0 short02 (gen_char_heads.hair_channel).
Everything else is procedural (seeded numpy noise). All strengths are estimates (a visual rule, no source);
the variants are generic working faces, no likeness of anyone.
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import build_paths  # noqa: E402
import char_uv as cu  # noqa: E402
import gen_char_heads as gh  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "assets", "char", "tex")
SRC = os.path.join(REPO, build_paths.CHAR_TEX_BUILD)
MAPS = os.path.join(SRC, "face_maps.npz")
FACE_W = 512   # the maps and fields; the shipped texture is OUT_W wide
OUT_W = 384     # 512 cost 576 kB with 8 tiles (budget +300 kB); a head is about 100 px tall at R001
X0, Y0, RW, RH = cu.RECTS["head"]
FACE_H = int(round(FACE_W * RH / RW))
OUT_H = int(round(OUT_W * RH / RW))


def shrink(T):
    """Each FACE_W x FACE_H tile resampled (area-weighted, separable linear) to OUT_W x OUT_H."""
    def axis_matrix(n_in, n_out):
        M = np.zeros((n_out, n_in))
        sc = n_in / n_out
        for o in range(n_out):
            a, b = o * sc, (o + 1) * sc
            for i in range(int(a), min(n_in, int(np.ceil(b)))):
                M[o, i] = min(b, i + 1) - max(a, i)
        return M / M.sum(axis=1, keepdims=True)
    Mx, My = axis_matrix(FACE_W, OUT_W), axis_matrix(FACE_H, OUT_H)
    tiles = [np.stack([My @ T[k * FACE_H:(k + 1) * FACE_H, :, c] @ Mx.T for c in range(T.shape[2])], -1)
             for k in range(len(T) // FACE_H)]
    return np.concatenate(tiles, axis=0)
BODIES = ["b1", "b2", "b3", "b4", "b5"]
BODY_W = [0.34, 0.18, 0.18, 0.12, 0.18]
# regions the runtime binds the texture on (world/src/crowd.ts faceNodes)
REGIONS = ["skin_head", "neck", "hair", "moustache", "eyes"]

# per variant: (name, pores young..old 0..1, brow bushiness, brow lift m, brow inner drop m (furrow), redness,
#               stubble, creases, under-eye, grime, hairline strength)
VARIANTS = [
    dict(name="young, clean-shaven", age=0.0, brow=0.85, lift=0.0015, furrow=0.0, red=0.55, stubble=0.10,
         crease=0.0, bags=0.15, grime=0.0, hairline=0.85),
    dict(name="mid-age, day's stubble", age=0.45, brow=1.10, lift=-0.0015, furrow=0.0025, red=0.85, stubble=0.42,
         crease=0.45, bags=0.45, grime=0.15, hairline=1.0),
    dict(name="older, weathered", age=1.0, brow=1.25, lift=-0.001, furrow=0.0015, red=1.1, stubble=0.22,
         crease=1.0, bags=1.0, grime=0.1, hairline=0.7),
    dict(name="young, grimy", age=0.15, brow=1.0, lift=0.0025, furrow=-0.001, red=0.7, stubble=0.26,
         crease=0.15, bags=0.3, grime=0.85, hairline=0.95),
]
FACES = len(VARIANTS)
# moustache tiles: tile FACES + k is face k with a painted moustache (the runtime picks it when the man wears the
# moustache piece and leaves the moustache card undrawn: the card stood off the lip, crowd r15 head diagnosis).
# Shapes per face (half-width, depth, droop; fractions of stature/1.7, estimates after R001, R053: clipped, full,
# walrus, brush; no likeness of anyone)
MOUSTACHES = [(0.020, 0.0085, 0.002), (0.024, 0.0105, 0.004), (0.027, 0.0125, 0.007), (0.017, 0.0080, 0.001)]
FACE_VARIANTS = 2 * FACES


def ss(a, b, x):
    return gh.smoothstep(a, b, x)


# ------------------------------------------------------------------ maps (Blender, body arrays)

def _raster(uv, P, F, reg):
    """Rest positions (H, W, 3), region (H, W) and coverage of the head-chart triangles."""
    px = (uv[:, 0] - X0) / RW * FACE_W - 0.5
    py = (uv[:, 1] - (1.0 - Y0 - RH)) / RH * FACE_H - 0.5
    pos = np.zeros((FACE_H, FACE_W, 3))
    rg = -np.ones((FACE_H, FACE_W), dtype=np.int64)
    cov = np.zeros((FACE_H, FACE_W), dtype=bool)
    for f in F:
        xs, ys = px[f], py[f]
        if xs.max() - xs.min() > FACE_W * 0.5:
            continue
        x0, x1 = int(max(0, math.floor(xs.min()))), int(min(FACE_W - 1, math.ceil(xs.max())))
        y0, y1 = int(max(0, math.floor(ys.min()))), int(min(FACE_H - 1, math.ceil(ys.max())))
        if x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(d) < 1e-12:
            continue
        l0 = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d
        l1 = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d
        l2 = 1 - l0 - l1
        m = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        if not m.any():
            continue
        p = l0[m, None] * P[f[0]] + l1[m, None] * P[f[1]] + l2[m, None] * P[f[2]]
        pos[gy[m], gx[m]] = p
        rg[gy[m], gx[m]] = reg[f[0]]
        cov[gy[m], gx[m]] = True
    # fill uncovered texels from the nearest covered one (a few passes of 4-neighbour growth)
    for _ in range(64):
        if cov.all():
            break
        g = cov.copy()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(cov, dy, 0), dx, 1)
            take = sh & ~g
            pos[take] = np.roll(np.roll(pos, dy, 0), dx, 1)[take]
            rg[take] = np.roll(np.roll(rg, dy, 0), dx, 1)[take]
            g |= take
        cov = g
    return pos, rg


def make_maps():
    import char_mh_build as mb
    import char_rig as cr
    out = {}
    for bid in BODIES:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        arr = cr.body_arrays(sk, 0)
        b = mb._base(sk)
        J = b["J"]
        ch = arr["UV2_CHART"]
        body = arr["PIECE"] == cr.PC["body"]
        keepv = (ch == "head") & body
        F = arr["F"][keepv[arr["F"]].all(axis=1)]
        pos, rg = _raster(arr["UV2"], arr["V"], F, arr["REG"])
        V = arr["V"]
        hv = V[body & (arr["REG"] == cr.R["skin_head"])]
        E = 0.5 * (np.array(J["l-eye"]) + np.array(J["r-eye"]))
        mz = float(J["mouth"].z)
        front = hv[(np.abs(hv[:, 0]) < 0.006) & (hv[:, 2] > mz + 0.01) & (hv[:, 2] < E[2] - 0.01)]
        nose = front[np.argmin(front[:, 1])] if len(front) else E + np.array([0, -0.03, -0.04])
        out[bid] = dict(pos=pos, reg=rg, le=np.array(J["l-eye"]), re=np.array(J["r-eye"]),
                        mouth=np.array(J["mouth"]), neck=np.array(J["neck"]), nose=nose,
                        lash=np.asarray(b["lash"]["V"]), H=sk.H,
                        hair=mb.hair_field(pos.reshape(-1, 3), J, bid, sk.H).reshape(FACE_H, FACE_W))
        print("face maps %s: covered head chart, nose tip %s" % (bid, np.round(nose, 3)))
    os.makedirs(SRC, exist_ok=True)
    flat = {}
    for bid, d in out.items():
        for k, v in d.items():
            flat["%s.%s" % (bid, k)] = v
    np.savez_compressed(MAPS, **flat)
    print("wrote", MAPS)


# ------------------------------------------------------------------ texture (numpy)

def blur2(a, sy, sx):
    out = a
    for axis, s in ((0, sy), (1, sx)):
        if s <= 0:
            continue
        r = int(3 * s) + 1
        k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
        k /= k.sum()
        pad = [(0, 0)] * a.ndim
        pad[axis] = (r, r)
        p = np.pad(out, pad, mode="wrap" if axis == 1 else "reflect")
        out = np.apply_along_axis(lambda x: np.convolve(x, k, "valid"), axis, p)
    return out


def noise(rng, sy, sx, shape=(FACE_H, FACE_W)):
    n = blur2(rng.normal(size=shape), sy, sx)
    return n / max(n.std(), 1e-9)


def fields(d):
    """Feature fields of one body in its own landmarks (all 0..1 unless noted)."""
    P = d["pos"]
    s = d["H"] / 1.7
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    le, re, mo, nose = d["le"], d["re"], d["mouth"], d["nose"]
    E = 0.5 * (le + re)
    front = ss(0.02 * s, -0.01 * s, y - E[1])                 # 1 on the face, 0 behind the cheekbones
    f = {}
    # socket: soft, wide, deepest under the brow at the inner upper corner; no rim
    sock = np.zeros_like(x)
    lid = np.zeros_like(x)
    for e in (le, re):
        sd = 1.0 if e[0] > 0 else -1.0
        dx = (x - e[0] + sd * 0.002 * s) / (0.024 * s)
        dz = (z - e[2] - 0.003 * s) / (0.016 * s)
        sock = np.maximum(sock, 1 - ss(0.35, 1.25, np.hypot(dx, dz)))
    f["socket"] = sock * front
    # upper lid line: distance to the upper lash strip (MakeHuman lash helper, both sides)
    L = d["lash"]
    flat = P.reshape(-1, 3)
    dl = np.full(len(flat), np.inf)
    for k in range(0, len(L), 64):
        q = L[k:k + 64]
        dl = np.minimum(dl, np.sqrt(((flat[:, None, :] - q[None]) ** 2).sum(axis=2)).min(axis=1))
    dl = dl.reshape(x.shape)
    f["lidline"] = np.exp(-(dl / (0.0024 * s)) ** 2) * front
    # lid crease above the eye: an arc 8 mm over the eye centre
    cre = np.zeros_like(x)
    for e in (le, re):
        dx = (x - e[0]) / (0.016 * s)
        zc = e[2] + 0.009 * s - 0.004 * s * dx ** 2
        cre = np.maximum(cre, np.exp(-((z - zc) / (0.0018 * s)) ** 2) * (1 - ss(0.8, 1.2, np.abs(dx))))
    f["crease_lid"] = cre * front
    # brows: the centre line of char_mh_build._brows (u along the brow, 0 inner .. 1 outer)
    bu = np.full(x.shape, -1.0)
    bdz = np.full(x.shape, 9.0)
    for e in (le, re):
        sd = 1.0 if e[0] > 0 else -1.0
        u = (sd * (x - e[0]) + 0.017 * s) / (0.040 * s)
        zc = E[2] + (0.018 + 0.008 * np.sin(np.pi * np.clip(u * 1.1, 0, 1)) - 0.004 * u) * s
        on = (u > -0.15) & (u < 1.15) & (np.sign(x) == sd)
        bu = np.where(on, u, bu)
        bdz = np.where(on, (z - zc) / s, bdz)
    f["brow_u"], f["brow_dz"] = bu, bdz
    f["front"] = front
    # tone areas
    cheek = np.zeros_like(x)
    for e in (le, re):
        cheek = np.maximum(cheek, 1 - ss(0.3, 1.0, np.hypot((x - e[0] * 1.3) / (0.026 * s), (z - e[2] + 0.034 * s) / (0.022 * s))))
    f["cheek"] = cheek * front
    f["nose"] = (1 - ss(0.2, 1.0, np.hypot((x - nose[0]) / (0.012 * s), (z - nose[2]) / (0.014 * s)))) * front
    lip_dz = (z - mo[2] + 0.002 * s) / (0.0085 * s)
    f["lip"] = (1 - ss(0.5, 1.0, np.hypot(x / (0.026 * s), lip_dz))) * front
    # moustache coordinates from the upper lip border, placed from the nose tip found on the surface (the MakeHuman
    # mouth joint sits deep in the head and put the moustache on the nose, crowd r15 line-up); 26 mm: estimate
    f["mx"], f["mz"] = x / s, (z - (nose[2] - 0.026 * s)) / s
    f["mouthline"] = np.exp(-((z - mo[2] + 0.0005 * s) / (0.0012 * s)) ** 2) * (1 - ss(0.020 * s, 0.027 * s, np.abs(x))) * front
    side = np.abs(x) > 0.055 * s
    f["ear"] = (side & (np.abs(z - E[2] + 0.016 * s) < 0.035 * s)).astype(float) * ss(0.055 * s, 0.065 * s, np.abs(x))
    # beard zone: below the cheek line, above the neck; not the lips
    cheekline = E[2] - 0.030 * s - 0.25 * np.clip(np.abs(x) - 0.02 * s, 0, None)
    beard = ss(0.004 * s, -0.008 * s, z - cheekline) * ss(d["neck"][2] - 0.01 * s, d["neck"][2] + 0.03 * s, z)
    beard *= 1 - f["lip"] * 0.9
    beard *= ss(E[1] + 0.075 * s, E[1] + 0.055 * s, y)       # forward of the jaw angle: not the neck sides or nape
    beard *= 1 - ss(0.050 * s, 0.062 * s, np.abs(x)) * ss(E[2] - 0.05 * s, E[2] - 0.02 * s, z)    # not on the ears
    f["beard"] = np.clip(beard, 0, 1)
    # creases: forehead lines, nasolabial folds, crow's feet, under-eye
    fh = np.zeros_like(x)
    for k, h in enumerate((0.040, 0.050, 0.060)):
        fh += np.exp(-((z - E[2] - h * s - 0.002 * s * np.cos(x / (0.03 * s))) / (0.0013 * s)) ** 2) * (1 - ss(0.025 * s, 0.040 * s, np.abs(x)))
    f["forehead"] = np.clip(fh, 0, 1) * front
    nl = np.zeros_like(x)
    for sd in (1.0, -1.0):
        a = np.array([sd * 0.017 * s, nose[2] - 0.004 * s])
        b = np.array([sd * 0.029 * s, mo[2] - 0.010 * s])
        ab = b - a
        t = np.clip(((x - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (ab @ ab), 0, 1)
        dd = np.hypot(x - a[0] - t * ab[0], z - a[1] - t * ab[1])
        nl = np.maximum(nl, np.exp(-(dd / (0.0022 * s)) ** 2))
    f["nasolabial"] = nl * front
    cf = np.zeros_like(x)
    bags = np.zeros_like(x)
    for e in (le, re):
        sd = 1.0 if e[0] > 0 else -1.0
        ox, oz = e[0] + sd * 0.019 * s, e[2]
        r = np.hypot(x - ox, z - oz)
        ang = np.arctan2(z - oz, sd * (x - ox))
        cf = np.maximum(cf, (np.cos(ang * 7) * 0.5 + 0.5) ** 6 * ss(0.002 * s, 0.006 * s, r) * (1 - ss(0.010 * s, 0.016 * s, r))
                        * (sd * (x - ox) > -0.002 * s))
        bz = e[2] - 0.011 * s - 0.004 * s * ((x - e[0]) / (0.014 * s)) ** 2
        bags = np.maximum(bags, np.exp(-((z - bz) / (0.003 * s)) ** 2) * (1 - ss(0.010 * s, 0.017 * s, np.abs(x - e[0]))))
    f["crowsfeet"] = cf * front
    f["bags"] = bags * front
    # hairline: inside the hair field's zero line (cropped hair feathered onto the skin)
    c = d["hair"] / s
    f["hairline"] = ss(-0.011, 0.002, c)
    f["scalp"] = ss(0.0, 0.004, c)
    f["temple"] = ss(0.045 * s, 0.06 * s, np.abs(x)) * ss(E[2] - 0.03 * s, E[2] + 0.01 * s, z)
    f["neckz"] = (z - d["neck"][2]) / s
    f["back"] = ss(E[1] + 0.03 * s, E[1] + 0.09 * s, y)
    return f


def brow_shape(f, V):
    """0..1 brow of one body's fields for variant V (bushiness, lift, a furrow lowering the inner end)."""
    bu, bdz = f["brow_u"], f["brow_dz"]
    lift = V["lift"] - V["furrow"] * np.clip(1 - bu * 2.5, 0, 1)
    half = (0.0064 - 0.0024 * np.clip(bu, 0, 1)) * V["brow"]
    prof = 1 - ss(0.45, 1.05, np.abs(bdz - lift) / half)
    ends = ss(-0.12, 0.08, bu) * (1 - ss(0.88, 1.12, bu))
    return np.clip(prof * ends, 0, 1)


def texture():
    M = np.load(MAPS)
    per = []
    for bid in BODIES:
        d = {k.split(".", 1)[1]: M[k] for k in M.files if k.startswith(bid + ".")}
        per.append(fields(d))
    keys = per[0].keys()
    wts = np.array(BODY_W) / sum(BODY_W)
    F = {k: sum(w * p[k] for w, p in zip(wts, per)) for k in keys}
    # skin detail from the MakeHuman CC0 skins (high-pass, re-registered onto the head chart)
    gh.W, gh.HPX = FACE_W, FACE_H
    u, v = gh.chart_grid()
    young = gh.skin_detail(os.path.join(gh.MH, gh.SKIN["young"]), u, v, 1.3) * 2.0       # multiplier
    old = gh.skin_detail(os.path.join(gh.MH, gh.SKIN["old"]), u, v, 1.0) * 2.0
    strands = gh.hair_channel(u, v) * 2.0
    rng = np.random.default_rng(1915)
    fine = noise(rng, 0.7, 0.7)
    mid = noise(rng, 3.0, 3.0)
    low = noise(rng, 14.0, 14.0)
    brow_n = noise(rng, 0.6, 2.2)            # strands along the brow (u is across the texture)
    hair_n = noise(rng, 1.6, 0.6)            # hair runs down (v)
    tiles = []
    for vi, V in enumerate(VARIANTS):
        r = np.random.default_rng(100 + vi)
        grime_n = blur2(r.normal(size=(FACE_H, FACE_W)), 6.0, 6.0)
        grime_n = grime_n / grime_n.std()
        mul = np.ones((FACE_H, FACE_W, 3))
        A = np.zeros((FACE_H, FACE_W))
        det = young * (1 - V["age"]) + old * V["age"]
        mul *= (1 + (det - 1) * 0.3)[..., None]
        # low-frequency tone (blotchy daylight complexion)
        mul *= (1 + 0.035 * low)[..., None]
        # socket: soft shade (no rim), slightly cool; the lid crease
        mul *= (1 - 0.16 * F["socket"])[..., None] * np.array([1.0, 0.985, 1.0])
        mul *= (1 - 0.10 * F["crease_lid"] * (0.6 + 0.4 * V["age"]))[..., None]
        # lid line (lashes): a soft dark line, part hair tone
        mul *= (1 - 0.50 * F["lidline"])[..., None]
        A = np.maximum(A, 0.55 * F["lidline"])
        # brows: soft hair-toned shapes with strands; bushiness, lift and a furrow (inner end lowered)
        # per body, then averaged: brow_u / brow_dz are coordinates with off-brow sentinels, and averaging
        # them across bodies put brow strokes across the nose (crowd r15 line-up)
        brow = sum(w * brow_shape(p, V) for w, p in zip(wts, per))
        brow_a = brow * np.clip(0.80 + 0.25 * brow_n, 0.3, 1.0) * 0.95
        A = np.maximum(A, brow_a)
        mul *= (1 - 0.35 * brow)[..., None]
        # tone: cheeks, nose, ears, lips (estimates; ruddier with age and outdoor work)
        red = V["red"]
        for key, k in (("cheek", 0.10), ("nose", 0.14), ("ear", 0.12)):
            a = F[key] * k * red
            mul *= np.stack([1 + 0.6 * a, 1 - 0.55 * a, 1 - 0.65 * a], -1)
        a = F["lip"]
        mul *= np.stack([1 - 0.02 * a, 1 - 0.13 * a, 1 - 0.12 * a], -1)
        mul *= (1 - 0.28 * F["mouthline"])[..., None]
        # creases with age
        cr_ = V["crease"]
        mul *= (1 - (0.13 * F["forehead"] + 0.17 * F["nasolabial"] + 0.12 * F["crowsfeet"]) * cr_)[..., None]
        b_ = F["bags"] * V["bags"]
        mul *= np.stack([1 - 0.06 * b_, 1 - 0.10 * b_, 1 - 0.07 * b_], -1)
        # stubble: a shadow toward the hair colour, grainy
        st = F["beard"] * V["stubble"] * np.clip(0.75 + 0.35 * fine, 0, 1.4)
        A = np.maximum(A, np.clip(st, 0, 0.6))
        mul *= (1 - 0.10 * F["beard"] * V["stubble"])[..., None]
        # grime: soot smudges on temples, cheekbones, jaw and neck, brown-black, low frequency
        g = np.clip(grime_n * 0.6 + 0.2, 0, 1.5) * V["grime"]
        zone = np.clip(F["temple"] + F["cheek"] * 0.8 + F["beard"] * 0.5 + (1 - F["front"]) * 0.4, 0, 1)
        gg = np.clip(g * zone, 0, 1)
        mul *= np.stack([1 - 0.33 * gg, 1 - 0.36 * gg, 1 - 0.38 * gg], -1)
        # hairline: cropped hair feathered onto the skin at forehead, temples, sideburns and the nape;
        # on the shell (scalp) the strand detail of the MakeHuman short02 texture
        hl = F["hairline"] * (1 - F["scalp"])
        nape = F["back"] * ss(-0.02, 0.03, F["neckz"])
        hair_edge = np.clip(hl * (0.55 + 0.45 * np.clip(hair_n * 0.6 + 0.6, 0, 1)) * V["hairline"], 0, 0.95)
        A = np.maximum(A, hair_edge * (0.85 + 0.15 * nape))
        mul = np.where(F["scalp"][..., None] > 0.5, (1 + (strands - 1) * 0.6)[..., None] * np.ones(3), mul)
        A = np.where(F["scalp"] > 0.5, 0.0, A)     # the shell is hair-coloured already
        tiles.append((mul.copy(), A.copy()))
        print("variant %d %-24s mul %.2f..%.2f (mean %.3f on the face) A max %.2f" % (
            vi, V["name"], mul.min(), mul.max(), mul[F["front"] > 0.5].mean(), A.max()))
    out = [np.concatenate([np.clip(m * 0.5, 0, 1), np.clip(a, 0, 1)[..., None]], -1) for m, a in tiles]
    # moustache tiles: the face's tile with a moustache over the upper lip, hair-toned, strands downward
    must_n = noise(np.random.default_rng(77), 0.5, 1.4)
    for vi, (m, a) in enumerate(tiles):
        hw, dep, dr = MOUSTACHES[vi]
        mx, mz = F["mx"], F["mz"]
        t = np.clip(np.abs(mx) / hw, 0, 2)
        lo = 0.0002 - dr * t ** 2                      # lower edge just over the lip line, drooping to the ends
        hi = lo + dep * (1 - 0.45 * t ** 2)
        band = ss(lo - 0.0012, lo + 0.0006, mz) * (1 - ss(hi - 0.0018, hi + 0.0004, mz))
        band *= (1 - ss(0.85, 1.05, t)) * F["front"]
        band *= 1 - 0.55 * np.exp(-(mx / 0.0022) ** 2) * ss(hi - 0.004, hi, mz)   # the philtrum parts it at the top
        am = np.clip(band * np.clip(0.80 + 0.30 * must_n, 0.3, 1.0), 0, 0.97)
        a2 = np.maximum(a, am)
        m2 = m * (1 - 0.45 * band)[..., None]
        out.append(np.concatenate([np.clip(m2 * 0.5, 0, 1), np.clip(a2, 0, 1)[..., None]], -1))
        print("moustache tile %d: %d texels" % (vi, int((am > 0.5).sum())))
    return np.concatenate(out, axis=0)


RULE = {
    "file": "assets/char/tex/tex.char.face.webp",
    "covers": "the head chart rect of the atlas (x0, y0, w, h = files.face.rect), once per variant, variant 0 on top",
    "sample": "t = ((uv2.x - x0) / w, (uv2.y - (1 - y0 - h)) / h); texel = (t.x, (variant + clamp(t.y)) / variants); "
              "variant = the man's face index (char_style.decode 'face'), plus faces when he wears the moustache (look row: G of piece texel 0)",
    "apply": "on the regions listed: c = mix(c * 2 * T.rgb, hair colour, T.a)  (T linear RGBA, alpha is data)",
    "rights": "Pore, crease and strand detail derived from MakeHuman system assets, CC0 1.0 (docs/sources.md S160); "
              "everything else procedural (world/blender/gen_char_faces.py)",
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--maps" in argv or not os.path.exists(MAPS):
        make_maps()
        if "--maps" in argv:
            return
    import gen_char_textures as gt
    T = shrink(texture())
    png = os.path.join(SRC, "tex.char.face.png")
    gt.write_png(png, T)
    webp = os.path.join(OUT, "tex.char.face.webp")
    n = gt.to_webp(png, webp, 82, lossless_alpha=False)
    meta_p = os.path.join(OUT, "tex.char.atlas.json")
    meta = json.load(open(meta_p))
    meta["files"]["face"] = {"file": os.path.relpath(webp, REPO), "px": [OUT_W, OUT_H * FACE_VARIANTS], "bytes": n,
                             "rect": [X0, Y0, RW, RH], "variants": FACE_VARIANTS, "regions": REGIONS,
                             "faces": FACES, "moustacheTiles": True,
                             "variantNames": [v["name"] for v in VARIANTS] + [v["name"] + ", moustache" for v in VARIANTS]}
    meta["rule"]["face"] = RULE
    meta["bytes"] = sum(f["bytes"] for f in meta["files"].values())
    with open(meta_p, "w") as f:
        json.dump(meta, f, indent=1)
        f.write("\n")
    print("face texture %d x %d: %d B" % (OUT_W, OUT_H * FACE_VARIANTS, n))


if __name__ == "__main__":
    main()
