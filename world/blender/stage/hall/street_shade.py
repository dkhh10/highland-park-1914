"""Shade on the ground of John R Street and the first yard tracks: assets/stage/hall/street.webp
  R sun reaching the ground 15 Sept 1913 08:30, G the same 15 April 1914, B open sky (soft contact shade).
Ray march over a height field of the cars, docks, crates and poles in layout.json. Row 0 = south end.
  python3 world/blender/stage/hall/street_shade.py
"""
import json, os, sys
import numpy as np
import scipy.ndimage as nd
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from meshlib import FT
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
L = json.load(open(f"{ROOT}/assets/stage/hall/layout.json")); X0, W, Y0, H, PX = 819 * FT, 131 * FT, 60 * FT, 720 * FT, .13
EXT = 60.  # the field reaches farther east: the sun stands there
nx, ny, ne = int(W / PX), int(H / PX), int((W + EXT) / PX); lo, hi = np.full((ny, ne), 9., "f4"), np.zeros((ny, ne), "f4")
def box(x0, x1, y0, y1, z0, z1):
    s = np.s_[max(0, int((y0 - Y0) / PX)):max(0, int(np.ceil((y1 - Y0) / PX))), max(0, int((x0 - X0) / PX)):max(0, int(np.ceil((x1 - X0) / PX)))]; lo[s] = np.minimum(lo[s], z0); hi[s] = np.maximum(hi[s], z1)
S = L["sets"]["1913"]
for k in ("boxcar0", "boxcar1"):
    for r in S.get(k, []): box(r[0] - 5.5, r[0] + 5.5, r[1] - 1.35, r[1] + 1.35, .75, 3.75)
for r in S["dock_bay"]: box(r[0], r[0] + 5.8, r[1], r[1] + 14.6, 4.9, 5.1); box(r[0], r[0] + 5.8, r[1], r[1] + 14.6, 4.9, 5.1)
for k in ("freight0", "freight1"):
    for r in S.get(k, []): box(r[0] - 1.3, r[0] + 1.3, r[1] - 1.1, r[1] + 1.1, 0 if r[2] < .5 else 1, r[2] + .9)
for r in S.get("bumper", []): box(r[0] - .1, r[0] + .25, r[1] - 1.3, r[1] + 1.3, 0, 1.1)
for r in S.get("tie_stack", []): box(r[0] - 1.2, r[0] + 1.2, r[1] - 1.2, r[1] + 1.2, 0, .8)
for x, y, *_ in L["parked"]:  # chassis: frame and motor, radiator, dash, tank, wheels
    box(x - .30, x + .30, y - 1.75, y + 1.6, .35, .75); box(x - .28, x + .28, y - 1.45, y - 1.3, .4, 1.15); box(x - .4, x + .4, y - .55, y - .45, .5, 1.2); box(x - .3, x + .3, y + .2, y + .75, .7, .95)
    for a in (-.71, .71):
        for b in (-1.27, 1.27): box(x + a - .05, x + a + .05, y + b - .35, y + b + .35, 0, .72)
yy, xx = np.mgrid[0:ny, 0:nx].astype("f4"); out = []
solid = ((hi > .3) & (lo < 2)).astype("f4")[:, :nx]; roof = (hi > 4).astype("f4")[:, :nx]
ao = 1 - .75 * nd.gaussian_filter(solid, 5) ** .8 - .55 * nd.gaussian_filter(roof, 14); xw = xx * PX; ao *= 1 - .45 * np.exp(-xw / 1.6)  # the building itself takes half the sky at its foot
touch = np.zeros((ny, nx), "f4")
for x, y, *_ in L["parked"]:
    for u in (-.71, .71):
        for w in (-1.27, 1.27): touch = np.maximum(touch, np.exp(-((xx * PX + X0 - x - u) / .13) ** 2 - ((yy * PX + Y0 - y - w) / .26) ** 2))
    touch = np.maximum(touch, .35 * np.exp(-((xx * PX + X0 - x) / .6) ** 4 - ((yy * PX + Y0 - y) / 1.6) ** 4))
ao *= 1 - .7 * touch
for yr in ("1913", "1914"):
    for r in L["sets"][yr].get("body_chute", []):  # platform and way as slabs, posts as they stand (kit_exterior.py), feet from its corner
        at = lambda x0, x1, y0, y1, z0, z1: box(r[0] + x0 * FT, r[0] + x1 * FT, r[1] + y0 * FT, r[1] + y1 * FT, z0 * FT, z1 * FT)
        for y in (0, 11, 22, 32.5, 43):
            for x in (1.2, 17.8): at(x - .3, x + .3, y - .3, y + .3, 0, 7 + 6 * min(1, y / 22))
        for k in range(8): z = 7.6 + 5.8 * (k + .5) / 8; at(4.8, 14.2, k * 2.75, k * 2.75 + 2.75, z - .4, z + .2)
        at(.2, 18.8, 22, 43.4, 12.6, 13.5)
    d = np.array(L["sun"][yr]["directionWorld"]); v = np.zeros((ny, nx), "f4"); N = 7
    for i in range(N):
        a = (i - (N - 1) / 2) / N * .0093; sx, sy, sz = d[0] - a * d[2], -d[2] - a * d[0], d[1] + a * .4; hit = np.zeros((ny, nx), bool)
        for t in np.arange(.1, 8.2, .11):
            X = np.rint(xx + t * sx / sz / PX).astype(int); Y = np.rint(yy + t * sy / sz / PX).astype(int); ok = (X < ne) & (Y >= 0) & (Y < ny); Xc, Yc = X.clip(0, ne - 1), Y.clip(0, ny - 1); hit |= ok & (lo[Yc, Xc] < t) & (hi[Yc, Xc] > t)
        v += ~hit / N
    # poles and arms: thin capsules, drawn directly
    for r in S["pole"]:
        for x, w, z0, z1 in ((r[0], .15, 0, 10.6), *(((r[0] + e, .055, z - .06, z + .06)) for z in (9.6, 8.8) for e in np.linspace(-1.2, 1.2, 40))):
            px, py = xx * PX + X0 - x, yy * PX + Y0 - r[1]; g = np.array([-d[0], d[2]]) / d[1]; t = np.clip((px * g[0] + py * g[1]) / (g @ g), z0, z1); q = np.hypot(px - g[0] * t, py - g[1] * t); pen = .03 + t * .009; v = np.minimum(v, np.clip((q - w + pen) / (2 * pen), 0, 1))
    out.append(nd.gaussian_filter(v, .5))
Image.fromarray((np.clip(np.dstack([*out, ao]), 0, 1) * 255).astype("u1")).save(f"{ROOT}/assets/stage/hall/street.webp", quality=88, method=6); print(nx, ny, [round(float(v.mean()), 3) for v in out], round(float(ao.mean()), 2))

# ---------------------------------------------------------------- yard.webp: what the ground of the yard is made of (all estimates; tracks S106 p.20)
#   R coarse cinder ballast along the tracks, G wheel ruts, B hollows where water stands
from PIL import ImageDraw
from layout import YROAD
YX, YW, YY, YH, P = 880 * FT, 400 * FT, 240 * FT, 500 * FT, .15; rng = np.random.default_rng(1914)
mx, my = int(YW / P), int(YH / P); gx, gy = YX + (np.arange(mx) + .5) * P, YY + (np.arange(my) + .5) * P; GX, GY = np.meshgrid(gx, gy)
nz = lambda s, seed: (lambda a: (a - a.mean()) / a.std())(nd.gaussian_filter(np.random.default_rng(seed).normal(size=(my, mx)), s / P))
tr = sorted({round(r[1] / FT) for r in S["yard_track"]}); ball = np.zeros((my, mx), "f4")
for Y in tr: d = abs(GY - Y * FT) + .16 * nz(1.2, Y); ball = np.maximum(ball, np.clip(1 - (d - 1.35) / .9, 0, 1) * np.clip((GX - 890 * FT + 1.2 + .4 * nz(1.5, Y + 1)) / 1., 0, 1))
rut = Image.new("L", (mx, my)); dr = ImageDraw.Draw(rut); wat = Image.new("L", (mx, my)); dw = ImageDraw.Draw(wat)
def way(pts, n, spread, dark, wd=1):
    """n wagons along a way (ft): two wheel tracks 1.42 m apart, each a little beside the last."""
    p = np.array(pts, float) * FT; s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, s[-1], 160); q = nd.gaussian_filter1d(np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 7, axis=0, mode="nearest")
    for _ in range(n):
        w = nd.gaussian_filter1d(rng.normal(size=160), 18); o = rng.normal(0, spread) + .7 * spread * w / w.std(); v = np.gradient(q, axis=0); v /= np.hypot(*v.T)[:, None]; k = np.c_[-v[:, 1], v[:, 0]]
        for sd in (-.71, .71):
            l = q + k * (o + sd)[:, None]; xy = [((a - YX) / P, (b - YY) / P) for a, b in l]; dr.line(xy, fill=int(dark * rng.uniform(.6, 1)), width=wd)
            for _ in range(3): i = rng.integers(8, 140); dw.line(xy[i:i + rng.integers(4, 14)], fill=int(rng.uniform(150, 255)), width=2)
# from the street in between the tracks, along the yard road, and to the docks
for Y, n in ((646, 9), (660, 6), (592, 5), (600, 3), (540, 7), (430, 5), (345, 4)): way([(878, Y - 14), (890, Y - 5), (915, Y), (960, Y + 2), (YROAD - 12, Y), (1280, Y + 3)], n, .55, 210)
way([(YROAD + 6, 250), (YROAD + 7, 420), (YROAD + 5, 600), (YROAD + 6, 735)], 9, .5, 220); way([(884, 250), (885, 450), (884.5, 600), (885, 735)], 6, .30, 170)
way([(887, 640), (905, 622), (940, 600), (1000, 598)], 4, .5, 170); way([(887, 655), (900, 690), (960, 697), (1200, 697)], 5, .5, 180)
G = nd.gaussian_filter(np.asarray(rut, "f4") / 255, .8) * 1.5; h = nz(2.6, 5) * .6 + nz(.8, 6) * .4
B = np.clip(nd.gaussian_filter(np.asarray(wat, "f4") / 255, 1.3) * 1.25 * (h > -.3), 0, 1)
for _ in range(34):  # hollows between the tracks and beside the kerb
    x, y = rng.uniform(YX + 1, YX + YW * .7), rng.uniform(YY, YY + YH); a, b = rng.uniform(.7, 2.6), rng.uniform(.35, .9); B = np.maximum(B, rng.uniform(.5, .95) * np.exp(-(((GX - x) / a) ** 2 + ((GY - y) / b) ** 2)))
B = np.clip(B * (1 - .8 * ball) + .05 * h, 0, 1) * .75
out = np.dstack([ball * np.clip(.92 + .1 * h, 0, 1), np.clip(G * (1 - .6 * ball), 0, 1), B]); Image.fromarray((np.clip(out, 0, 1) * 255).astype("u1")).save(f"{ROOT}/assets/stage/hall/yard.webp", quality=80, method=6); print("yard", mx, my, os.path.getsize(f"{ROOT}/assets/stage/hall/yard.webp"), out.reshape(-1, 3).mean(0).round(3))
