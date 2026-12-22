"""Hall-wide wear map of the concrete floor, one per year: R oil, G traffic (swept and polished),
B standing water and thin oil. 512 x 4096 px over the room (about 4.5 x 5.7 cm). The pattern follows
where cars, men and trucks are (positions: world/stage/core/plan.ts, estimates D247, D248; lines of
1914 from johnRDerived()). Amounts are estimates; S001 plates and the dossier (section 1.1 'Floor
finish') give 'dark, oil-stained, mottled along the lines', 'wet patches at the run-off'.

Writes assets/stage/hall/splat_<year>.webp. Run python3 world/blender/stage/hall/floor_splat.py
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from textures import tile_noise

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
D = json.load(open(f"{ROOT}/build/hall/derived.json"))
W, H = 512, 4096
X0, X1 = D["westWallInner"], D["eastWallInner"] + .2 / .3048
Y0, Y1 = D["facadeY"][0], D["facadeY"][-1]
X, Y = np.meshgrid(X0 + (np.arange(W) + .5) / W * (X1 - X0), Y0 + (np.arange(H) + .5) / H * (Y1 - Y0))


def big_noise(seed, cell_ft):
    rng = np.random.default_rng(seed); out = np.zeros((H, W)); amp = 1.; tot = 0
    for o in range(4):
        c = cell_ft / 2 ** o; g = rng.random((int((Y1 - Y0) / c) + 4, int((X1 - X0) / c) + 4))
        out += amp * nd.map_coordinates(g, [(Y - Y0) / c + 1, (X - X0) / c + 1], order=3, mode="nearest"); tot += amp; amp *= .55
    return np.clip(out / tot, 0, 1)


def band(c, half, soft): return np.clip((half + soft / 2 - abs(X - c)) / soft, 0, 1)
def along(a, b, soft=6): return np.clip((Y - a) / soft + .5, 0, 1) * np.clip((b - Y) / soft + .5, 0, 1)
def spot(x, y, rx, ry, p=2.): return np.exp(-(((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2) ** (p / 2))


def tracks(rng, ways, amount):
    """Iron truck wheels, 0.62 m apart: thin worn lines along each way; ways = [(points in ft, passes, spread in ft)]."""
    im = Image.new("L", (W * 2, H * 2)); dr = ImageDraw.Draw(im); sx, sy = W * 2 / (X1 - X0), H * 2 / (Y1 - Y0)
    for pts, n, spread in ways:
        p = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = max(24, int(s[-1] / 3)); t = np.linspace(0, s[-1], k); q = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])]
        q = nd.gaussian_filter1d(q, min(2.2, k / 12), axis=0, mode="nearest")
        for _ in range(n):
            w = nd.gaussian_filter1d(rng.normal(size=k), 9); o = rng.normal(0, spread) + .5 * spread * w / (w.std() + 1e-6); v = np.gradient(q, axis=0); v /= np.maximum(np.hypot(*v.T), 1e-6)[:, None]; e = np.c_[-v[:, 1], v[:, 0]]
            for sd in (-1.02, 1.02): l = q + e * (o + sd)[:, None]; dr.line([((a - X0) * sx, (b - Y0) * sy) for a, b in l], fill=int(255 * amount * rng.uniform(.5, 1)), width=2)
    return nd.zoom(nd.gaussian_filter(np.asarray(im, "f4") / 255, .7), .5, order=1)


def make(year):
    rng = np.random.default_rng(int(year)); n1, n2, n3 = big_noise(int(year), 9), big_noise(int(year) + 1, 3.1), big_noise(77, 21)
    oil = np.zeros((H, W)); wear = np.zeros((H, W)); wet = np.zeros((H, W))
    # common ground: the hall was in use in both years; columns collect dirt at their feet
    oil += .05 + .20 * (n3 - .45)
    for x in D["rowsX"]:
        for y in D["facadeY"]: oil += .34 * spot(x, y, 2.6, 2.6, 3) * (.5 + n2)
    # foot dirt carried in: from the street at door D, out of the three shafts, from the ends of the hall
    dirt = .34 * spot(815, 613, 9, 6.5) + .20 * spot(802, 611, 13, 8) + sum(.30 * spot(764.5, y, 4.5, 4) for y in (189.5, 393.5, 592.5)) + .16 * np.clip((Y0 + 14 - Y) / 14, 0, 1) + .16 * np.clip((Y - Y1 + 14) / 14, 0, 1)
    oil += dirt * (.55 + .9 * n2)
    oil += .28 * np.clip((X0 + 5 - X) / 5, 0, 1) * (.4 + n2) + .22 * np.clip((X - X1 + 2.2) / 2.2, 0, 1)
    if year == "1913":
        for row, dr in ((801.25, 1), (782.5, -1)):
            wear += .55 * band(row, 7.5, 5) * along(118, 722)
            for i in range(50):
                y = 120 + (i + .5) * 12
                # under each stand: motor and axle drips, more where cars are nearly finished (north)
                k = .55 + .65 * i / 49
                oil += k * (.62 * spot(row + dr * 3.2 + rng.normal(0, .5), y + rng.normal(0, .4), 2.3, 1.5) + .5 * spot(row - dr * 4 + rng.normal(0, .5), y + rng.normal(0, .5), 1.7, 1.8))
                for _ in range(4): oil += .75 * rng.random() * spot(row + rng.uniform(-6, 6), y + rng.uniform(-4, 4), rng.uniform(.25, 1.1), rng.uniform(.25, 1.1))
                wear += .30 * spot(row, y + 6, 8, 1.6, 4)
        for x, h in ((813.4, 1.9), (815.9, 1.2), (770.4, 2.0), (764.7, 1.5), (790.2, 1.3)): wear += .8 * band(x, h, 2.2) * along(100, 735)
        for x in (812.1, 814.7, 769.1, 771.7): oil += .20 * band(x, .16, .3) * along(100, 735) * (n2 > .42)  # iron-wheel tracks
        # up the truck aisles, in to a stand on either side and back into the west bay
        ways = [([(813.6, 100), (813.6, 735)], 16, .75), ([(770.4, 100), (770.4, 735)], 16, .8), ([(764.7, 120), (764.7, 730)], 7, .6), ([(790.2, 110), (790.2, 730)], 6, .5)]
        for i in range(64): y = rng.uniform(118, 706); a, b = ((813.4, 806.5) if i % 2 else (770.4, 776.5)); ways.append(([(a, y), (a, y + 7), ((a + b) / 2, y + 12), (b, y + 14)], 2, .4))
        for y in (190, 330, 410, 560, 700): ways.append(([(770.4, y - 9), (769, y), (764, y + 5), (757, y + 7)], 5, .7))
        tr = tracks(rng, ways, .9); wear += .55 * tr; oil += .16 * tr * (n1 > .45)
    else:
        a, b = D["southEndY"], 556
        for x in D["lineX"]:
            oil += .85 * band(x, 1.7, 2.6) * along(a, b) * (.45 + n2) + .3 * band(x, 4.6, 3) * along(a, 600)
            oil += .45 * band(x, 2.6, 2) * along(330, 610) * n1
            wear += .75 * (band(x - 3.4, 1.1, 1.3) + band(x + 3.4, 1.1, 1.3)) * along(a - 8, 600)
            wet += .75 * spot(x, 599, 2.6, 6) + .55 * spot(x + rng.normal(0, 1), 585, 2.2, 7) + .5 * spot(x, 502, 1.8, 6)  # drain boxes, starter, radiators filled
        for y in np.arange(a, 590, 7): oil += .55 * rng.random() * spot(rng.uniform(784, 817), y, rng.uniform(.5, 1.6), rng.uniform(.5, 1.6))
        wear += .75 * band(806.6, 1.3, 1.6) * along(215, 590) + .7 * band(794.7, 1.1, 1.4) * along(215, 590) + .85 * band(776, 3.4, 3) * along(205, 640) + .6 * band(762.5, 2.5, 2.5) * along(335, 580)
        tr = tracks(rng, [([(806.6, 215), (806.6, 590)], 7, .4), ([(776, 200), (776, 640)], 16, 1.1), ([(762.5, 335), (762.5, 580)], 7, .8), *(([(776, y), (775, y + 8), (769, y + 13), (762.5, y + 16)], 4, .6) for y in (330, 450, 566))], .9); wear += .5 * tr; oil += .14 * tr * (n1 > .45)
        wear += .8 * spot(806, 613, 13, 6, 4); wet += .5 * spot(812, 614, 4, 5)
        for x in (752, 761): oil += .4 * band(x, 1.8, 2) * along(238, 332) * (.4 + n2)
    for _ in range(46):  # forgotten puddles and mopped spots
        x, y = rng.uniform(X0 + 2, X1 - 2), rng.uniform(Y0, Y1); wet += rng.uniform(.25, .75) * spot(x, y, rng.uniform(.8, 2.8), rng.uniform(.8, 3.6))
    wet += .30 * np.clip((X - X1 + 1.8) / 1.8, 0, 1) * (n1 > .55)
    wet *= .55 + .9 * n2
    out = np.dstack([oil * (.62 + .8 * n1), wear * (.6 + .7 * n2), wet])
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), "RGB").save(f"{ROOT}/assets/stage/hall/splat_{year}.webp", quality=82, method=4)
    print(year, out.reshape(-1, 3).mean(0).round(3))


for y in ("1913", "1914"): make(y)
