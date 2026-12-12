"""Cloth detail of the shared character atlas (crowd r13): construction lines, folds and a tone
break, written by script; no image input of any kind (no photograph, scan or downloaded texture).
Called by gen_char_textures.py main(); needs build/assets/char/tex/cloth_maps.npz and
cloth_landmarks.json from char_cloth_maps.py (the garments' own geometry and posed strain).

Output per atlas texel (TEXCOORD_2 space, char_uv.py layout):
  height (m)  seams (a sunk line between two raised lips), overlapping edges (a step with a shadow
              on the low side), buttons, pocket welts and flaps, and folds: ridges drawn ACROSS the
              compression direction measured on the posed garments (char_cloth_maps.py), as many as
              the measured gathering asks for, plus anatomical clusters the clips under-sample
              (shirt bloused over the waistband, behind the knee, crotch, apron lap)
  tone        albedo multiplier: 1 - 0.45 * cavity (seams, the low side of edges, fold valleys,
              under the collar, armpits) times a low-frequency wool mottle; normalised to mean 1 over
              each chart's cloth, so the garment palette (and the plate tone rule) is unchanged on
              average.

What is drawn where (period construction, read from the plates listed in docs/reference/
photo_index.md for clothing only: R001, R003, R053, R054, R108; sizes are estimates):
  torso (shirts)   side seams, back yoke 10 cm under the shoulder with a box pleat under it, a patch
                   pocket on the left breast, blousing above the waistband, collar and armpit shadow
  jacket           centre back and side-back seams, side seams, front edge (left over right), four
                   buttons, lapels with the gap between them in shadow, hip pocket flaps, a breast
                   welt, hem stitching, collar shadow
  vest (waistcoat) front edge and six buttons, four welt pockets, back strap with buckle, side and
                   centre back seams, a lighter lining back (estimate +6 %)
  sleeves          set-in armhole seam, underarm seam, cuff seam, sleeve placket and two cuff
                   buttons on the back of the wrist, elbow and armpit folds
  legs             outseam, inseam, a soft front crease, centre front seam and the fly stitching
                   (left leg), slant side pockets, a hip pocket (right leg), brace buttons at the
                   waistband, knee bagging, folds behind the knee and from the crotch, hem stitching
  apron            hems 1.5 cm in from the outline (from the apron's own coverage), a front patch
                   pocket, waist gathers at the ties, lap folds
  bib (overalls)   hem round the bib, patch pocket with a pencil division, strap buttons
  boots            toe cap seam, lace row with eyelets, welt and heel seam
"""

import json
import math
import os

import numpy as np

import build_paths
import char_uv as cu

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(REPO, build_paths.CHAR_TEX_BUILD)
K_AO = 0.45          # tone darkening per unit cavity (estimate, a visual rule)
TONE_MAX = 1.25      # tone is stored as tone / TONE_MAX in the B channel
FOLD_DENSITY = 5200  # ridges per m^2 per unit of measured compression (estimate; tuned by eye on the turntables)
FOLD_GAIN = 1.8     # crowd r13: fold heights x 1.8 after the first turntable and R003/R112 crops (folds barely read at 2-3 m); estimate


def g(x, w):
    return np.exp(-(x / w) ** 2)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def wrapd(x, c):
    return (x - c + 0.5) % 1.0 - 0.5


def blur(a, px):
    fy = np.fft.fftfreq(a.shape[0])[:, None]
    fx = np.fft.fftfreq(a.shape[1])[None, :]
    filt = np.exp(-(fx * fx + fy * fy) * (math.pi * px) ** 2 / 2.0)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * filt))


def load_inputs():
    p = os.path.join(SRC, "cloth_maps.npz")
    q = os.path.join(SRC, "cloth_landmarks.json")
    if not (os.path.exists(p) and os.path.exists(q)):
        raise SystemExit("gen_char_cloth: %s or %s missing; run world/blender/char_cloth_maps.py first" % (p, q))
    z = np.load(p)
    maps = {k: z[k] for k in z.files}
    # normalised convolution: fill the sampling holes of the splatted grids (one cell)
    cnt = maps["count"]
    bc = blur(cnt, 1.5)
    for k in ("gather", "c2", "s2"):
        maps[k] = blur(maps[k] * cnt, 1.5) / np.maximum(bc, 1e-6)
    maps["count"] = bc
    return maps, json.load(open(q))


def bilinear(grid, au, av):
    """Sample an M x M grid (glTF uv: row = v) at atlas uv arrays."""
    m = grid.shape[0]
    x = np.clip(au * m - 0.5, 0, m - 1.001)
    y = np.clip(av * m - 0.5, 0, m - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    a = grid[y0, x0] * (1 - fx) + grid[y0, x0 + 1] * fx
    b = grid[y0 + 1, x0] * (1 - fx) + grid[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


class Chart:
    def __init__(self, name, n, maps):
        self.name = name
        x0, y0, w, h = cu.RECTS[name]
        c0, c1 = int(math.floor(x0 * n)), int(math.ceil((x0 + w) * n))
        r0, r1 = int(math.floor((1 - (y0 + h)) * n)), int(math.ceil((1 - y0) * n))
        self.win = (r0, r1, c0, c1)
        cols = (np.arange(c0, c1) + 0.5) / n
        rows = (np.arange(r0, r1) + 0.5) / n
        self.au, yy = np.meshgrid(cols, rows)
        self.av = yy                                   # glTF v of each pixel (row down)
        self.wraps = name not in ("bib", "apron")
        m = cu.WRAP_PAD if self.wraps else 0.0
        cU = ((self.au - x0) / w - m) / (1 - 2 * m)
        self.cU = cU % 1.0 if self.wraps else np.clip(cU, -0.2, 1.2)
        self.cV = np.clip((1.0 - yy - y0) / h, -0.1, 1.1)
        self.Su, self.Sv = cu.SIZES[name]
        if name == "head":
            pass
        # metres per pixel along a column step and a row step
        self.dx = self.Su / (w * n * (1 - 2 * m))
        self.dy = self.Sv / (h * n)
        self.H = np.zeros(self.cU.shape)
        self.C = np.zeros(self.cU.shape)
        self.T = np.ones(self.cU.shape)
        self.gather = bilinear(maps["gather"], self.au, self.av)
        c2 = bilinear(maps["c2"], self.au, self.av)
        s2 = bilinear(maps["s2"], self.au, self.av)
        self.ang = 0.5 * np.arctan2(s2, c2)          # compression axis, pixel space (u right, v down)
        self.cover = np.clip(bilinear(maps["count"], self.au, self.av) * 4.0, 0, 1)

    # metric offsets (m) of every pixel from a chart point
    def X(self, u0):
        return (wrapd(self.cU, u0) if self.wraps else self.cU - u0) * self.Su

    def Y(self, v0):
        return (self.cV - v0) * self.Sv

    # ---------------------------------------------------------------- primitives
    def seam(self, d, mask, k=1.0):
        """A sewn seam along d = 0: sunk line between two raised lips, cavity on the line."""
        self.H += mask * k * (-0.0007 * g(d, 0.0016) + 0.00045 * (g(d - 0.0036, 0.0019) + g(d + 0.0036, 0.0019)))
        self.C += mask * k * 0.85 * g(d, 0.0026)

    def edge(self, d, mask, h=0.0013):
        """Overlapping cloth edge along d = 0, the upper layer on d > 0; shadow on the low side."""
        # the upper layer is a band that thins out over 1-2.5 cm (a half plane over the whole chart
        # ended in a crisp step where the segment mask ends: long diagonals across the trouser legs)
        self.H += mask * h * sstep(-0.0016, 0.0016, d) * sstep(0.025, 0.008, d)
        self.C += mask * 0.8 * g(d + 0.0032, 0.0034)

    def button(self, u, v, r=0.0075, h=0.0022):
        rr = np.hypot(self.X(u), self.Y(v))
        self.H += h * np.sqrt(np.clip(1 - (rr / r) ** 2, 0, 1))
        self.C += 0.65 * g(rr - r - 0.0012, 0.0016)

    def dome(self, u, v, R, A):
        self.H += A * g(np.hypot(self.X(u), self.Y(v)), R)

    def seg(self, p0, p1, fade=0.004):
        """(signed perpendicular distance, along mask) to the segment p0 -> p1 (chart u, v); d > 0 on
        the left of the direction (u right, v up)."""
        X, Y = self.X(p0[0]), self.Y(p0[1])
        Dx = (wrapd(p1[0], p0[0]) if self.wraps else p1[0] - p0[0]) * self.Su
        Dy = (p1[1] - p0[1]) * self.Sv
        L = max(math.hypot(Dx, Dy), 1e-6)
        tx, ty = Dx / L, Dy / L
        al = X * tx + Y * ty
        d = -X * ty + Y * tx
        return d, sstep(-fade, fade, al) * sstep(L + fade, L - fade, al)

    def poly(self, pts, fade=0.004):
        best_d = np.full(self.cU.shape, 1e3)
        best_m = np.zeros(self.cU.shape)
        for a, b in zip(pts[:-1], pts[1:]):
            d, m = self.seg(a, b, fade)
            take = (np.abs(d) < np.abs(best_d)) & (m > 0)
            best_d = np.where(take, d, best_d)
            best_m = np.where(take, m, best_m)
        return best_d, best_m

    def vline(self, u, v0, v1, k=1.0):
        d = self.X(u)
        lo, hi = min(v0, v1), max(v0, v1)
        self.seam(d, sstep(lo - 0.01, lo + 0.01, self.cV) * sstep(hi + 0.01, hi - 0.01, self.cV), k)

    def hline(self, v, u0=None, u1=None, k=1.0):
        d = self.Y(v)
        if u0 is None:
            m = np.ones(self.cU.shape)
        else:
            c = 0.5 * (u0 + u1) if not self.wraps else (u0 + 0.5 * wrapd(u1, u0)) % 1.0
            half = 0.5 * abs(wrapd(u1, u0) if self.wraps else u1 - u0) * self.Su
            x = np.abs(self.X(c))
            m = sstep(half + 0.004, half - 0.004, x)
        self.seam(d, m, k)

    def rect_outline(self, uc, vc, wm, hm, kind="patch"):
        """Patch pocket (seams round three sides, hem line at the top) or flap (edge + shadow)."""
        x, y = self.X(uc), self.Y(vc)
        inx = sstep(wm / 2 + 0.003, wm / 2 - 0.003, np.abs(x))
        iny = sstep(hm / 2 + 0.003, hm / 2 - 0.003, np.abs(y))
        if kind == "patch":
            self.edge(wm / 2 - np.abs(x), iny * sstep(-hm / 2 - 0.01, -hm / 2, y) * sstep(hm / 2 + 0.01, hm / 2, y), 0.0009)
            self.edge(y + hm / 2, inx, 0.0009)
            self.seam(y - hm / 2 + 0.012, inx, 0.7)
            self.H += 0.0008 * inx * iny
        elif kind == "flap":
            self.edge(wm / 2 - np.abs(x), iny, 0.0012)
            self.edge(y + hm / 2, inx, 0.0014)
            self.seam(y - hm / 2, inx, 0.8)
            self.H += 0.0012 * inx * iny
        elif kind == "welt":
            self.H += 0.0009 * inx * iny
            self.seam(y - hm / 2, inx, 0.8)
            self.seam(y + hm / 2, inx, 0.8)
            self.C += 0.5 * inx * g(y + hm / 2 + 0.002, 0.002)

    def ridge(self, uc, vc, theta, half_len, w, A, bend=0.0):
        """One fold: a ridge along direction theta (radians, u right, v UP), cosine taper, a shallow
        valley either side."""
        reach = half_len + 3 * w
        tx, ty = math.cos(theta), math.sin(theta)
        # row window: pixels whose cV is within reach of vc
        rows = np.where(np.abs(self.cV[:, 0] - vc) * self.Sv <= reach + 0.002)[0]
        if len(rows) == 0:
            return
        r0, r1 = rows.min(), rows.max() + 1
        cUs = self.cU[r0:r1]
        X = (wrapd(cUs, uc) if self.wraps else cUs - uc) * self.Su
        Y = (self.cV[r0:r1] - vc) * self.Sv
        al = X * tx + Y * ty
        pe = -X * ty + Y * tx + bend * al * al
        t = np.clip(al / half_len, -1, 1)
        taper = 0.5 * (1 + np.cos(math.pi * t))
        self.H[r0:r1] += FOLD_GAIN * A * (g(pe, w) - 0.35 * g(pe, 2.2 * w)) * taper

    def folds_from_gather(self, rng, k=1.0, amp=0.0026, half_len=(0.025, 0.06), w=(0.004, 0.008), region=None):
        """Ridges across the measured compression, count and height from the gathering."""
        G = self.gather * self.cover
        if region is not None:
            G = G * region
        area = self.dx * self.dy
        total = float(G.sum() * area)
        n = int(min(FOLD_DENSITY * k * total, 900))
        if n <= 0:
            return 0
        p = G.ravel() / max(G.sum(), 1e-12)
        idx = rng.choice(len(p), size=n, p=p)
        rr, cc = np.unravel_index(idx, G.shape)
        for r, c in zip(rr, cc):
            a = self.ang[r, c]
            # compression axis in pixel space (u right, v down) -> metric (u right, v up); ridge across it
            ca, sa = math.cos(a), -math.sin(a)
            theta = math.atan2(sa, ca) + math.pi / 2 + rng.normal(0, 0.18)
            gl = float(G[r, c])
            A = amp * float(np.clip(gl / 0.08, 0.35, 1.6)) * rng.uniform(0.6, 1.2)
            self.ridge(float(self.cU[r, c]), float(self.cV[r, c]), theta, rng.uniform(*half_len),
                       rng.uniform(*w), A, bend=rng.normal(0, 4.0))
        return n

    def cluster(self, rng, n, uc, vc, du, dv, theta, theta_sd, amp, half_len, w):
        """n ridges scattered round (uc, vc) within (du, dv) (chart units), direction theta +- sd."""
        for _ in range(n):
            u = (uc + rng.uniform(-du, du)) % 1.0 if self.wraps else uc + rng.uniform(-du, du)
            v = vc + rng.uniform(-dv, dv)
            self.ridge(u, v, theta + rng.normal(0, theta_sd), rng.uniform(*half_len), rng.uniform(*w),
                       amp * rng.uniform(0.6, 1.2), bend=rng.normal(0, 5.0))


# -------------------------------------------------------------------- per chart recipes

def _torso_common(c, lm, rng, jacket):
    t = lm["torso"]
    side = t["side_u"]                       # his left side seam (~0.75); the right one mirrored
    for su in (side, (1.0 - side) % 1.0):
        c.vline(su, -0.05, t["armpit"] + 0.01)
        c.C += 0.45 * g(c.X(su), 0.035) * g(c.Y(t["armpit"]), 0.04)     # armpit shadow
    # collar shadow: under the collar (stand and fall over the top of the body)
    c.C += 0.55 * sstep(t["neck"] - 0.075, t["neck"] - 0.005, c.cV) * (0.6 + 0.4 * (1 - np.abs(wrapd(c.cU, 0.5)) / 0.5))
    c.folds_from_gather(rng, k=1.0)
    # armpit drag folds (arms forward): diagonals from the armpit across the back and chest
    for su, sg in ((side, 1), ((1.0 - side) % 1.0, -1)):
        c.cluster(rng, 7, su, t["armpit"] - 0.06, 0.05, 0.05, math.pi / 2 + sg * 0.9, 0.25, 0.0022, (0.03, 0.06), (0.004, 0.007))
    if not jacket:
        # shirt bloused over the waistband: short near-vertical folds, a shadow under the overhang
        c.cluster(rng, 46, 0.5, t["waist"] + 0.065, 0.5, 0.045, math.pi / 2, 0.35, 0.0026, (0.018, 0.04), (0.004, 0.007))
        c.C += 0.55 * g(c.Y(t["waist"] + 0.012), 0.012)


def torso(c, lm, rng):
    t = lm["torso"]
    _torso_common(c, lm, rng, jacket=False)
    # back yoke 10 cm under the shoulder top, across the back between the armholes; box pleat under it
    vy = t["shoulder"] - 0.10 / c.Sv
    c.hline(vy, -0.21, 0.21, 1.0)
    for sg in (1, -1):
        d, m = c.seg((sg * 0.012 % 1.0, vy), (sg * 0.012 % 1.0, vy - 0.11 / c.Sv))
        c.edge(-sg * d, m, 0.0008)
    # front: placket lines (the placket itself is geometry) and a patch pocket on his left breast
    for sg in (1, -1):
        c.vline(0.5 + sg * 0.014 / c.Su, t["waist"], t["neck"] - 0.02, 0.6)
    c.rect_outline(0.5 + 0.105 / c.Su, t["armpit"] - 0.02, 0.12, 0.135, "patch")


def jacket(c, lm, rng):
    t = lm["torso"]
    _torso_common(c, lm, rng, jacket=True)
    bot = lm["pieces"].get("jacket", {}).get("jacket", [0.0, 1.0])[0]
    # centre back seam and curved side-back seams
    c.vline(0.0, bot - 0.02, t["neck"])
    for sg in (1, -1):
        pts = [((sg * 0.165) % 1.0, t["armpit"] + 0.02), ((sg * 0.13) % 1.0, t["waist"] + 0.02), ((sg * 0.14) % 1.0, bot - 0.02)]
        d, m = c.poly(pts)
        c.seam(d, m)
    # front: left front over right, four buttons, lapels from the collar notch to the top button
    b1 = t["armpit"] - 0.07
    bv = [b1, b1 - 0.10 / c.Sv, b1 - 0.20 / c.Sv, b1 - 0.30 / c.Sv]
    d, m = c.seg((0.5 - 0.011 / c.Su, bot - 0.02), (0.5 - 0.011 / c.Su, b1 + 0.01))
    c.edge(-d, m, 0.0016)
    for v in bv:
        c.button(0.5 + 0.0 / c.Su, v, r=0.0085)
    top = t["neck"] - 0.02
    for sg in (1, -1):
        d, m = c.seg((0.5 + sg * 0.004 / c.Su, b1 + 0.015), (0.5 + sg * 0.085 / c.Su, top))
        c.edge(sg * d, m, 0.0018)                      # the lapel lies over the body on its outer side
        d2, m2 = c.seg((0.5 + sg * 0.032 / c.Su, b1 + 0.08), (0.5 + sg * 0.065 / c.Su, top))
        c.H += 0.0012 * m2 * sstep(0.0, 0.03, -sg * d2) * sstep(0.06, 0.03, -sg * d2)   # lapel roll
    # the gap between the lapels (the shirt or waistcoat under it): darker
    gap = np.abs(c.X(0.5)) < (0.004 + (c.cV - b1) / max(top - b1, 1e-3) * 0.081)
    c.T *= np.where(gap & (c.cV > b1 + 0.01) & (c.cV < top), 0.72, 1.0)
    # hip pocket flaps and a breast welt (his left), hem stitching
    for sg in (1, -1):
        c.rect_outline(0.5 + sg * 0.135 / c.Su, t["hip"] + 0.03, 0.16, 0.055, "flap")
    c.rect_outline(0.5 + 0.10 / c.Su, t["armpit"] - 0.02, 0.11, 0.02, "welt")
    c.hline(bot + 0.035 / c.Sv, k=0.8)


def vest(c, lm, rng):
    v = lm["vest"]
    t = lm["torso"]
    side = t["side_u"]
    for su in (side, (1.0 - side) % 1.0):
        c.vline(su, -0.05, v["armpit"])
    c.vline(0.0, -0.05, v["neck"] - 0.05, 0.8)
    # front edge and six buttons; the V of the opening above the top button
    top_b = v["armpit"] - 0.02
    d, m = c.seg((0.5 - 0.010 / c.Su, -0.05), (0.5 - 0.010 / c.Su, top_b))
    c.edge(-d, m, 0.0014)
    for i in range(6):
        c.button(0.5, top_b - i * (top_b - (v["waist"] - 0.05)) / 5.5, r=0.0065)
    for sg in (1, -1):
        d, m = c.seg((0.5 + sg * 0.004 / c.Su, top_b + 0.01), (0.5 + sg * 0.07 / c.Su, v["neck"]))
        c.edge(sg * d, m, 0.0014)
    gap = np.abs(c.X(0.5)) < (0.004 + (c.cV - top_b) / max(v["neck"] - top_b, 1e-3) * 0.066)
    c.T *= np.where(gap & (c.cV > top_b + 0.01), 1.18, 1.0)              # the light shirt in the V
    for sg in (1, -1):
        c.rect_outline(0.5 + sg * 0.095 / c.Su, v["waist"] + 0.05 / c.Sv, 0.10, 0.016, "welt")
        c.rect_outline(0.5 + sg * 0.095 / c.Su, v["armpit"] - 0.09 / c.Sv, 0.085, 0.014, "welt")
    # back strap with buckle at the small of the back; ripples gathered by it
    bs = v["back_strap"]
    for sg in (1, -1):
        x = c.X(0.0)
        m = sstep(0.0, 0.006, sg * x) * sstep(0.12, 0.10, sg * x)
        c.edge(0.0125 - np.abs(c.Y(bs)), m, 0.0012)
        c.H += 0.0006 * m * sstep(0.0125, 0.010, np.abs(c.Y(bs)))
    c.dome(0.0, bs, 0.012, 0.0016)
    c.C += 0.5 * g(np.abs(c.X(0.0)) - 0.014, 0.003) * g(c.Y(bs), 0.012)
    c.cluster(rng, 10, 0.0, bs, 0.1, 0.05, math.pi / 2, 0.2, 0.0016, (0.012, 0.025), (0.003, 0.005))
    # lining back (sateen) a little lighter than the wool front (estimate)
    c.T *= np.where(np.abs(wrapd(c.cU, 0.0)) < 0.22, 1.06, 0.98)
    c.folds_from_gather(rng, k=0.8)


def sleeve(c, lm, rng):
    s = lm["sleeve_L"]
    fu = s["front_u"] if c.name.endswith("L") else (1.0 - s["front_u"]) % 1.0
    bu = (fu + 0.5) % 1.0
    c.hline(0.06)                                                         # set-in armhole seam
    c.vline(0.0, 0.06, 1.0)                                               # underarm seam
    c.folds_from_gather(rng, k=1.1, half_len=(0.02, 0.05))
    # inner elbow: curved folds across the arm; armpit gathers at the top of the underarm
    c.cluster(rng, 9, fu, s["elbow"], 0.12, 0.06, 0.0, 0.3, 0.003, (0.02, 0.045), (0.004, 0.007))
    c.cluster(rng, 6, 0.0, 0.12, 0.12, 0.06, 0.4, 0.4, 0.0024, (0.02, 0.04), (0.004, 0.006))
    # cuff: seam at its top, the sleeve placket on the back of the wrist, two buttons, gathers above
    cuff_top = s["wrist"] - 0.055 / c.Sv
    c.hline(cuff_top, k=0.9)
    c.vline(bu, cuff_top + 0.005, cuff_top - 0.10 / c.Sv, 0.8)
    for k in (0, 1):
        c.button((bu + 0.012 + k * 0.03) % 1.0, cuff_top + 0.025 / c.Sv, r=0.005, h=0.0016)
    c.cluster(rng, 8, bu, cuff_top - 0.03, 0.2, 0.03, math.pi / 2, 0.25, 0.0018, (0.012, 0.025), (0.003, 0.005))


def leg(c, lm, rng):
    S = c.name[-1]
    l = lm["leg_" + S]
    fu, ou = l["front_u"], l["outer_u"]
    bu = (fu + 0.5) % 1.0
    c.vline(ou, -0.05, 1.05)                                              # outseam
    c.vline(0.0, l["crotch"] - 0.01, 1.05, 0.9)                           # inseam
    c.vline(l["fly_u"], -0.05, l["crotch"] + 0.02, 0.9)                   # centre front seam
    c.vline(bu, -0.05, l["crotch"] + 0.02, 0.9)                           # centre back seam (approx.)
    # pressed front crease, worn soft below the knee
    c.H += 0.0008 * g(c.X(fu), 0.0025) * (1 - 0.6 * sstep(l["knee"] - 0.05, l["knee"] + 0.1, c.cV))
    if S == "L":
        # fly stitching: a J from the waistband, 3.5 cm from the centre front, round to the crotch
        sgn = 1.0 if wrapd(ou, l["fly_u"]) > 0 else -1.0
        fx = (l["fly_u"] + sgn * 0.035 / c.Su) % 1.0
        pts = [(fx, l["waist"] + 0.01), (fx, l["crotch"] - 0.05), ((l["fly_u"] + sgn * 0.012 / c.Su) % 1.0, l["crotch"] - 0.015)]
        d, m = c.poly(pts)
        c.seam(d, m, 0.8)
    else:
        # hip pocket (right seat)
        c.rect_outline((bu + 0.03) % 1.0, l["waist"] + 0.085 / c.Sv, 0.13, 0.016, "welt")
    # slant side pocket from the waistband towards the outseam
    pu = l["pocket_u"]
    # (the end is taken on the near side of the chart's wrap: a pocket whose outseam lies across u = 0
    # drew a line across the whole leg; at most 6 cm across)
    du = wrapd(ou, pu)
    du = math.copysign(min(abs(du), 0.06 / c.Su), du)
    d, m = c.seg((pu, l["waist"] + 0.02 / c.Sv), (pu + du, l["waist"] + 0.15 / c.Sv))
    c.edge(d * (1 if du > 0 else -1), m, 0.0012)
    # brace buttons at the waistband, front and back
    wtop = lm["pieces"].get("trousers", {}).get("leg_" + S, [l["waist"], 1.0])[0]
    for u in (l["brace_front_u"], (l["brace_front_u"] + (0.035 if wrapd(ou, l["brace_front_u"]) > 0 else -0.035)) % 1.0,
              l["brace_back_u"]):
        c.button(u, wtop + 0.018 / c.Sv, r=0.006, h=0.002)
    # knee bagging; folds behind the knee, across the front of a bent knee, from the crotch
    c.dome(fu, l["knee"], 0.06, 0.0028)
    c.folds_from_gather(rng, k=1.0, half_len=(0.025, 0.07))
    c.cluster(rng, 10, bu, l["knee"], 0.12, 0.05, 0.0, 0.25, 0.0028, (0.025, 0.05), (0.004, 0.007))
    c.cluster(rng, 6, fu, l["knee"] - 0.05, 0.1, 0.05, 0.0, 0.3, 0.002, (0.03, 0.06), (0.005, 0.008))
    sgc = 1 if wrapd(fu, 0.0) > 0 else -1
    c.cluster(rng, 6, (0.5 * wrapd(fu, 0.0)) % 1.0, l["crotch"] + 0.06, 0.08, 0.04,
              sgc * 0.6, 0.25, 0.0022, (0.03, 0.06), (0.004, 0.007))
    # hem: stitching and the break over the boot
    hem = lm["pieces"].get("trousers", {}).get("leg_" + S, [0.0, 0.97])[1]
    c.hline(hem - 0.035 / c.Sv, k=0.8)
    c.cluster(rng, 8, 0.5, hem - 0.05, 0.5, 0.03, 0.0, 0.3, 0.002, (0.025, 0.05), (0.004, 0.007))


def _outline_dist(c, cover_grid, px_m):
    """Distance (m) inside a piece's outline, from its coverage grid (erosion steps of one grid cell)."""
    m = cover_grid > 0.5
    d = np.zeros(m.shape)
    cur = m.copy()
    for k in range(12):
        d += cur
        nb = cur.copy()
        nb[1:] &= cur[:-1]
        nb[:-1] &= cur[1:]
        nb[:, 1:] &= cur[:, :-1]
        nb[:, :-1] &= cur[:, 1:]
        cur = nb
    cell = 1.0 / (cover_grid.shape[0] * cu.DENSITY)
    dm = blur(d, 0.8) * cell
    return bilinear(dm, c.au, c.av), bilinear(m.astype(float), c.au, c.av)


def apron(c, lm, rng, maps):
    a = lm["apron"]
    dist, inside = _outline_dist(c, maps["cover_apron_long"] + maps["cover_apron_half"], None)
    c.seam(dist - 0.016, inside, 0.9)                                     # hem 1.6 cm in from the edge
    c.C += 0.35 * inside * g(dist, 0.004)                                 # turned edge
    c.rect_outline(0.5, a["waist"] - 0.12 / c.Sv, 0.22, 0.17, "patch")
    # gathers at the ties (sides at the waist), lap folds between the knees
    for su in (0.06, 0.94):
        c.cluster(rng, 8, su, a["waist"] - 0.03, 0.05, 0.05, math.pi / 2, 0.3, 0.0024, (0.03, 0.07), (0.004, 0.008))
    c.cluster(rng, 12, 0.5, 0.5 * (a["crotch"] + a["knee"]), 0.3, 0.5 * (a["crotch"] - a["knee"]), 0.0, 0.3, 0.003,
              (0.04, 0.09), (0.006, 0.011))
    c.folds_from_gather(rng, k=0.8, half_len=(0.03, 0.08), w=(0.005, 0.01))


def bib(c, lm, rng, maps):
    dist, inside = _outline_dist(c, maps["cover_overalls"], None)
    c.seam(dist - 0.012, inside, 0.9)
    c.rect_outline(0.5, 0.62, 0.14, 0.12, "patch")
    c.vline(0.58, 0.56, 0.68, 0.7)
    for u in (0.12, 0.88):
        c.button(u, 0.93, r=0.008, h=0.0025)
    c.folds_from_gather(rng, k=0.8)


def boot(c, lm, rng):
    c.H += 0.0012 * sstep(0.05, 0.03, c.cV)                              # welt above the sole
    c.seam(c.Y(0.055), np.ones(c.cU.shape), 0.9)
    d, m = c.poly([(0.36, 0.08), (0.42, 0.24), (0.5, 0.27), (0.58, 0.24), (0.64, 0.08)])
    c.seam(d, m, 0.9)                                                     # toe cap
    for v in np.linspace(0.42, 0.95, 7):
        for sg in (1, -1):
            c.button(0.5 + sg * 0.012 / c.Su, v, r=0.0035, h=0.0012)       # eyelets
        d, m = c.seg((0.5 - 0.012 / c.Su, v), (0.5 + 0.012 / c.Su, v + 0.06))
        c.H += 0.0012 * m * g(d, 0.0015)                                  # lace
    c.vline(0.0, 0.05, 0.55, 0.9)                                         # heel seam
    c.C += 0.4 * g(c.X(0.5), 0.012) * sstep(0.38, 0.45, c.cV)              # lace gap shadow


RECIPES = {"torso": torso, "jacket": jacket, "vest": vest, "sleeve_L": sleeve, "sleeve_R": sleeve, "leg_L": leg,
           "leg_R": leg, "boot_L": boot, "boot_R": boot}


def build(n, legacy_height, legacy_mottle, seed=19140413):
    """Full atlas (n x n): normal xy (tangent space, x along +u, y along +v of the glTF uv) and tone.
    legacy_height / legacy_mottle: per pixel fields of gen_char_textures.build in the current layout
    (head, hands and cap keep their legacy relief; the legacy creases stay at 30 % on cloth)."""
    maps, lm = load_inputs()
    nrm = np.zeros((n, n, 3))
    nrm[..., 0] = nrm[..., 1] = 0.5
    tone = np.ones((n, n))
    stats = {}
    for k, name in enumerate(cu.ORDER):
        rng = np.random.default_rng(seed + 104729 * k)
        c = Chart(name, n, maps)
        r0, r1, c0, c1 = c.win
        Hl = legacy_height[r0:r1, c0:c1] * 0.0006
        cloth = name not in ("head", "hand_L", "hand_R")
        if name in RECIPES:
            RECIPES[name](c, lm, rng)
        elif name == "apron":
            apron(c, lm, rng, maps)
        elif name == "bib":
            bib(c, lm, rng, maps)
        H = c.H + (0.3 if name in RECIPES or name in ("apron", "bib") else 1.0) * Hl
        gy, gx = np.gradient(H)
        nx, ny = -gx / c.dx, -gy / c.dy
        nz = np.ones_like(nx)
        ln = np.sqrt(nx * nx + ny * ny + nz * nz)
        nrm[r0:r1, c0:c1, 0] = 0.5 + 0.5 * nx / ln
        nrm[r0:r1, c0:c1, 1] = 0.5 + 0.5 * ny / ln
        if cloth:
            hp = H - blur(H, 0.008 / c.dx)
            Cf = np.clip(-hp / 0.0016, 0, 1) * 0.5
            Ct = np.clip(c.C + Cf, 0, 1)
            mott = legacy_mottle[r0:r1, c0:c1]
            t = (1 - K_AO * Ct) * c.T * (1 + 0.10 * (mott - 0.5) * 2)
            w = np.maximum(c.cover, 1e-3) if name not in ("boot_L", "boot_R", "cap") else np.ones_like(t)
            mean = float((t * w).sum() / w.sum())
            t = t / mean
            tone[r0:r1, c0:c1] = np.clip(t, 0, TONE_MAX)
            stats[name] = {"tone_p5": round(float(np.percentile(t, 5)), 3), "tone_mean": round(float((t * w).sum() / w.sum()), 3),
                           "height_mm_p99": round(float(np.percentile(np.abs(H), 99) * 1000), 2)}
    return nrm, tone, stats
