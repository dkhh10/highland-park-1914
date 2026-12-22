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
yy, xx = np.mgrid[0:ny, 0:nx].astype("f4"); out = []
for yr in ("1913", "1914"):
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
solid = ((hi > .3) & (lo < 2)).astype("f4")[:, :nx]; roof = (hi > 4).astype("f4")[:, :nx]
ao = 1 - .75 * nd.gaussian_filter(solid, 5) ** .8 - .55 * nd.gaussian_filter(roof, 14); xw = xx * PX; ao *= 1 - .45 * np.exp(-xw / 1.6)  # the building itself takes half the sky at its foot
Image.fromarray((np.clip(np.dstack([*out, ao]), 0, 1) * 255).astype("u1")).save(f"{ROOT}/assets/stage/hall/street.webp", quality=88, method=6); print(nx, ny, [round(float(v.mean()), 3) for v in out], round(float(ao.mean()), 2))
