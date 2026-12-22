"""Texture layers of the showpiece hall, from CC0 scans (Poly Haven; docs/showpiece/credits.md).

Reads   <downloads>/<scan>/{diff,nor,arm}.jpg            (2k, git-ignored; nor = the nor_gl map)
Writes  assets/stage/hall/tex/LNN.webp   1024 x 2560, opaque, three images on top of each other:
          albedo (1024 x 1024), normal.x normal.y roughness (1024 x 1024),
          height or mask, cavity, 0 (512 px high, squeezed to half height)
        assets/stage/hall/tex/stain.webp, noise.webp     (generated here)
        assets/stage/hall/tex/layers.json                (tile size, mean albedo, credit)

Run (any python3 with numpy, scipy, pillow):
  python3 world/blender/stage/hall/textures.py <downloads folder>
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
OUT = os.path.join(ROOT, "assets/stage/hall/tex")
N = 1024
# id, scan, real size of the scan (m), mean luminance to bring it to (None: as scanned), quarter turn, neutral grey
# The building was two to three years old (S004, D250): no scan with flaking paint, spalls or heavy rust.
LAYERS = [
    ("smooth", "painted_plaster_wall", 2.0, None, 0, 0),
    ("board", "wood_textured_concrete", 1.8, .21, 1, 0),      # real board marks; boards along u
    ("brick", "red_brick_03", 1.0, None, 0, 0),
    ("floor_worn", "concrete_floor_02", 2.0, None, 0, 0),
    ("floor_plain", "garage_floor", 1.886, None, 0, 0),
    ("floor_smooth", "concrete_floor_worn_001", 3.0, .16, 0, 0),
    ("paving", "brick_pavement_04", 2.0, None, 0, 0),
    ("iron", "rusty_metal_04", 2.0, None, 0, 0),
    ("planks", "old_planks_02", 2.0, None, 0, 0),
    ("timber", "plywood", 0.5, .17, 1, 0),                    # clean sawn grain, along v
    ("wool", "poly_wool_herringbone", 0.27, .20, 0, 0),
    ("linen", "rough_linen", 0.27, .36, 0, 1),
]
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055)
LUM = np.array([.2126, .7152, .0722])


def load(p, size=N):
    im = Image.open(p).convert("RGB")
    return np.asarray(im.resize((size, size), Image.LANCZOS), np.float32) / 255


def save(a, p, q=84):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), "RGB").save(p, quality=q, method=4)


def tile_noise(n, cells, rng, octaves=5, gain=.55):
    out = np.zeros((n, n), np.float32); amp = 1.; tot = 0.
    for o in range(octaves):
        c = cells * 2 ** o
        if c > n // 2: break
        g = rng.random((c, c)).astype(np.float32)
        g = np.pad(g, 3, mode="wrap")
        z = nd.zoom(g, (n / c), order=3)
        k = int(round(3 * n / c)); z = z[k:k + n, k:k + n]
        out += amp * z; tot += amp; amp *= gain
    out /= tot
    return (out - out.min()) / (out.max() - out.min())


def stains(n, rng):
    """Tileable floor marks over 4 m. R: drips and splashes, G: drag marks and heel scuffs, B: rings
    and spills with soft edge (height field to threshold)."""
    R = np.zeros((n, n), np.float32); G = R.copy(); B = R.copy()
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    def blob(T, x, y, r, asp, th, v, soft=.35, irr=.25):
        dx = (xx - x + n / 2) % n - n / 2; dy = (yy - y + n / 2) % n - n / 2
        m = (abs(dx) < r * 3) & (abs(dy) < r * 3)
        c, s = np.cos(th), np.sin(th)
        u = (dx[m] * c + dy[m] * s) / asp; w = (-dx[m] * s + dy[m] * c) * asp
        a = np.arctan2(w, u); ph = rng.random(4) * 6.28
        rr = r * (1 + irr * (np.sin(2 * a + ph[0]) * .5 + np.sin(3 * a + ph[1]) * .35 + np.sin(5 * a + ph[2]) * .25))
        d = np.hypot(u, w) / rr
        T[m] = np.maximum(T[m], v * np.clip((1 - d) / soft, 0, 1))
    for _ in range(420):  # single drops, clustered in trails
        x, y = rng.random(2) * n; th = rng.random() * 6.28; k = int(rng.integers(1, 14))
        for i in range(k):
            r = rng.lognormal(.75, .5)
            blob(R, x + np.cos(th) * i * rng.uniform(8, 26) + rng.normal(0, 5), y + np.sin(th) * i * rng.uniform(8, 26) + rng.normal(0, 5), r * 1.3, rng.uniform(.8, 1.25), th, rng.uniform(.5, 1), .5)
    for _ in range(26):  # splashes with satellites
        x, y = rng.random(2) * n; r = rng.uniform(9, 26)
        blob(R, x, y, r, rng.uniform(.75, 1.3), rng.random() * 6.28, rng.uniform(.7, 1), .3, .35)
        for _ in range(26):
            a = rng.random() * 6.28; d = r * rng.uniform(1.1, 3.2)
            blob(R, x + np.cos(a) * d, y + np.sin(a) * d, rng.uniform(1, 4), 1.2, a, .9, .5)
    for _ in range(240):  # heel scuffs and drags, along y mostly
        x, y = rng.random(2) * n; th = rng.normal(np.pi / 2, .5); L = rng.integers(20, 200); w = rng.uniform(.6, 2.2); cur = rng.normal(0, .003)
        v = rng.uniform(.25, .9)
        for i in range(0, int(L), 2):
            px, py = int(x) % n, int(y) % n
            r = int(np.ceil(w)) + 1
            for ay in range(-r, r + 1):
                for ax in range(-r, r + 1):
                    d = np.hypot(ax, ay)
                    if d < w + .5:
                        q = (py + ay) % n, (px + ax) % n
                        G[q] = max(G[q], v * min(1, w + .5 - d) * min(1, i / 12, (L - i) / 20))
            x += np.cos(th) * 2; y += np.sin(th) * 2; th += cur
    for _ in range(9):  # can and barrel rings
        x, y = rng.random(2) * n; r = rng.uniform(14, 36)
        dx = (xx - x + n / 2) % n - n / 2; dy = (yy - y + n / 2) % n - n / 2
        d = np.hypot(dx, dy); a = np.arctan2(dy, dx)
        R[:] = np.maximum(R, np.clip(1 - abs(d - r) / 2.2, 0, 1) * np.clip(.55 + .6 * np.sin(a + rng.random() * 6.28), 0, 1))
    B = tile_noise(n, 5, rng, 6, .5)
    R = nd.gaussian_filter(R, .7, mode="wrap")
    return np.dstack([R, G, B])


# four 512-px prop maps per layer: lower left, lower right, upper left, upper right
PROP_LAYERS = [["wine_barrel_01", "wooden_bucket_01", "wooden_stool_01", "wooden_ladder"], ["bench_vice_01", "wooden_broom", "rusted_spade_01", "pipe_wrench"],
               ["WoodenTable_01", "metal_jug", "cross_pein_hammer", "Lantern_01"]]


def props_meta(j, names):
    return dict(id=f"props{j}", scan=", ".join(names), size=1.0, alpha="metal", mean=[.2, .2, .2], meanY=.2, rough=.6, source="; ".join(f"https://polyhaven.com/a/{n}" for n in names), licence="CC0-1.0")


def props(dl, meta):
    """Scanned props share three more layers; the tone of new wood and metal is taken down to shop use."""
    H = N // 2
    for j, names in enumerate(PROP_LAYERS):
        D, NR, HC = np.zeros((N, N, 3), np.float32), np.zeros((N, N, 3), np.float32), np.zeros((N, N, 3), np.float32)
        for q, scan in enumerate(names):
            t = f"{dl}/{scan}/textures/"; f = {k: [t + x for x in sorted(os.listdir(t)) if k in x and "bristle" not in x and "glass" not in x] for k in ("_diff_", "_nor_", "_arm_", "_rough_")}
            d, nor = load(f["_diff_"][0], H), load(f["_nor_"][0], H); arm = load(f["_arm_"][0], H) if f["_arm_"] else np.dstack([np.ones((H, H)), load(f["_rough_"][0], H)[..., 0], np.zeros((H, H))])
            y, x = (N - H - H * (q // 2)), H * (q % 2); s = (slice(y, y + H), slice(x, x + H)); D[s] = d
            NR[s] = np.dstack([nor[..., 0], nor[..., 1], arm[..., 1]]); HC[s] = np.dstack([arm[..., 2], arm[..., 0], arm[..., 0] * 0])
        i = len(LAYERS) + j
        save(np.vstack([D, NR, (HC[0::2] + HC[1::2]) / 2]), f"{OUT}/L{i:02d}.webp")
        meta.append(props_meta(j, names))


GLYPH = {  # strokes on a 4 x 6 field, painted with a flat brush
    "0": [[(1, 0), (3, 0), (4, 1), (4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0)]], "1": [[(1, 5), (2, 6), (2, 0)], [(1, 0), (3, 0)]], "2": [[(0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (0, 0), (4, 0)]],
    "3": [[(0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (3, 3.2), (4, 2), (4, 1), (3, 0), (1, 0), (0, 1)], [(1.5, 3.2), (3, 3.2)]], "4": [[(3, 0), (3, 6), (0, 2), (4, 2)]], "5": [[(4, 6), (0, 6), (0, 3.4), (3, 3.6), (4, 2.6), (4, 1), (3, 0), (1, 0), (0, 1)]],
    "6": [[(4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0), (3, 0), (4, 1), (4, 2.4), (3, 3.3), (0, 3)]], "7": [[(0, 6), (4, 6), (1.4, 0)]], "8": [[(1, 3.2), (0, 4.2), (0, 5), (1, 6), (3, 6), (4, 5), (4, 4.2), (3, 3.2), (1, 3.2), (0, 2), (0, 1), (1, 0), (3, 0), (4, 1), (4, 2), (3, 3.2)]],
    "9": [[(0, 1), (1, 0), (3, 0), (4, 1), (4, 5), (3, 6), (1, 6), (0, 5), (0, 3.7), (1, 2.8), (4, 3)]], "A": [[(0, 0), (2, 6), (4, 0)], [(.8, 2), (3.2, 2)]], "B": [[(0, 0), (0, 6), (3, 6), (4, 5), (4, 4), (3, 3.2), (0, 3.2)], [(3, 3.2), (4, 2), (4, 1), (3, 0), (0, 0)]],
    "D": [[(0, 0), (0, 6), (2.6, 6), (4, 4.6), (4, 1.4), (2.6, 0), (0, 0)]], "E": [[(4, 6), (0, 6), (0, 0), (4, 0)], [(0, 3.1), (3, 3.1)]], "G": [[(4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0), (3, 0), (4, 1), (4, 2.8), (2.4, 2.8)]], "N": [[(0, 0), (0, 6), (4, 0), (4, 6)]],
    "R": [[(0, 0), (0, 6), (3, 6), (4, 5), (4, 4), (3, 3), (0, 3)], [(2, 3), (4, 0)]],
}


def decals():
    """1024 sheet, straight alpha. Column 0..3: sectional numbers and letters; then a danger sign,
    three notices without readable text, chalk tallies. The brushwork is ours; that such marks and
    signs were there: S001 p.36 and p.438 (facts_hall.md)."""
    from PIL import ImageDraw
    rng = np.random.default_rng(7); K = 4; sheet = np.zeros((N, N, 4), np.float32); nz = tile_noise(N, 24, rng, 5, .6); nf = tile_noise(N, 90, rng, 3, .6); rects = {}
    def strokes(w, h, chars, brush, pad, jitter=.0, fill=.74):
        im = Image.new("L", (w * K, h * K), 0); d = ImageDraw.Draw(im); cw = (w - 2 * pad) / len(chars); gw = cw * fill / 4; gh = (h - 2 * pad) / 6
        for i, c in enumerate(chars):
            for st in GLYPH[c]:
                p = [((pad + cw * (i + (1 - fill) / 2) + (x + rng.normal(0, jitter)) * gw) * K, (h - pad - (y + rng.normal(0, jitter)) * gh) * K) for x, y in st]
                d.line(p, fill=255, width=int(brush * K), joint="curve")
                for x, y in p: d.ellipse([x - brush * K / 2, y - brush * K / 2, x + brush * K / 2, y + brush * K / 2], fill=255)
        return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
    def put(name, x, y, w, h, rgb, a): sheet[y:y + h, x:x + w, :3] = rgb; sheet[y:y + h, x:x + w, 3] = a; rects[name] = [x, y, w, h]
    for i, c in enumerate("0123456789AB"):  # painted marks, thin where the brush ran dry
        x, y = (i % 6) * 100 + 4, (i // 6) * 170 + 4; m = strokes(92, 162, c, 15, 14, .05); s = (slice(y, y + 162), slice(x, x + 92))
        put(c, x, y, 92, 162, (.09, .08, .075), np.clip(m * 1.1, 0, 1) * np.clip(1.25 - 1.1 * np.clip((nf[s] - .55) * 5, 0, 1) * (nz[s] > .5), .12, .95))
    w, h = 300, 190; x, y = 640, 4; m = strokes(w, h, "DANGER", 9, 34, .02, .58); s = (slice(y, y + h), slice(x, x + w)); wear = np.clip((nz[s] - .66) * 7, 0, 1)
    b = np.ones((h, w)); b[:5] = b[-5:] = 0; b[:, :5] = b[:, -5:] = 0; base = np.array([.80, .77, .68]) * (.85 + .2 * nz[s][..., None]); red = np.array([.52, .07, .05]); fr = np.zeros((h, w)); fr[12:22, 12:-12] = fr[-22:-12, 12:-12] = 1; fr[12:-12, 12:22] = fr[12:-12, -22:-12] = 1
    col = base * (1 - np.maximum(m, fr)[..., None]) + red * np.maximum(m, fr)[..., None]; col = col * (1 - wear[..., None]) + np.array([.28, .20, .14]) * wear[..., None]; put("danger", x, y, w, h, col, b)
    for i in range(3):  # typed and printed sheets, words as grey dashes: nothing to read, so nothing invented
        w, h = 118, 164; x, y = 640 + i * 126, 210; s = (slice(y, y + h), slice(x, x + w)); col = np.array([.70, .63, .48]) * (.8 + .3 * nz[s][..., None]); ink = np.zeros((h, w)); yy = 20
        if i: ink[14:24, 24:w - 24] = nf[14:24, 24:w - 24] > .33; yy = 36
        while yy < h - 22:
            xx = 14 + int(rng.integers(0, 6)); end = w - 14 - int(rng.integers(0, 40))
            while xx < end: l = int(rng.integers(5, 19)); ink[yy:yy + 3, xx:min(xx + l, end)] = .75; xx += l + 4
            yy += 9 if rng.random() < .85 else 17
        a = np.ones((h, w)); c = int(rng.integers(8, 26)); a[np.add.outer(np.arange(h), np.arange(w)) < c] = 0; put(f"note{i}", x, y, w, h, col * (1 - ink[..., None] * .8), a)
    for i in range(4):  # chalk: strokes of five, ticks, a circled cross
        w, h = 240, 150; x, y = i * 250 + 4, 400; im = Image.new("L", (w * K, h * K), 0); d = ImageDraw.Draw(im); X = 16
        for g in range(int(rng.integers(3, 6))):
            for k in range(4 if g < 3 else int(rng.integers(1, 4))): xx = X + k * 8 + rng.normal(0, 1); d.line([(xx * K, (30 + rng.normal(0, 4)) * K), ((xx + rng.normal(0, 3)) * K, (82 + rng.normal(0, 5)) * K)], fill=230, width=9)
            if g < 3: d.line([((X - 6) * K, 74 * K), ((X + 32) * K, 38 * K)], fill=230, width=9)
            X += 46
        if i % 2: d.ellipse([30 * K, 98 * K, 66 * K, 134 * K], outline=220, width=9); d.line([(38 * K, 106 * K), (58 * K, 126 * K)], fill=220, width=9); d.line([(58 * K, 106 * K), (38 * K, 126 * K)], fill=220, width=9)
        m = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; g = np.random.default_rng(i).random((h, w)); m = m * (nd.gaussian_filter(g, .7) > .43); m = np.maximum(m, .16 * nd.gaussian_filter(m, 7) * 3)
        put(f"chalk{i}", x, y, w, h, (.78, .77, .73), np.clip(m, 0, .85))
    a = (np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(a, "RGBA").save(f"{OUT}/decals.webp", quality=90, alpha_quality=92, method=4, exact=True)
    json.dump(dict(px=N, rects=rects), open(f"{OUT}/decals.json", "w"))


def main(dl):
    os.makedirs(OUT, exist_ok=True)
    meta = []
    for i, (lid, scan, size, mean, turn, grey) in enumerate(LAYERS):
        d = load(f"{dl}/{scan}/diff.jpg"); nor = load(f"{dl}/{scan}/nor.jpg"); arm = load(f"{dl}/{scan}/arm.jpg")
        if turn:  # picture turned by 90 degrees counter-clockwise, normals with it
            d, nor, arm = (np.rot90(x).copy() for x in (d, nor, arm)); nor = np.dstack([1 - nor[..., 1], nor[..., 0], nor[..., 2]])
        L = lin(d)
        if grey: L = np.repeat((L @ LUM)[..., None], 3, 2)
        if mean: L = np.clip(L * mean / float((L @ LUM).mean()), 0, 1)
        d = srgb(L); Y = L @ LUM; alpha = "height"
        # height from low-passed luminance and cavity: good enough for layer blending
        h = nd.gaussian_filter(srgb(Y), 1.2, mode="wrap") - nd.gaussian_filter(srgb(Y), 40, mode="wrap")
        A = np.clip(.5 + h * 2.2 + (arm[..., 0] - .9), 0, 1); ma = L.reshape(-1, 3).mean(0)
        hc = np.dstack([A, arm[..., 0], A * 0]); hc = (hc[0::2] + hc[1::2]) / 2
        save(np.vstack([d, np.dstack([nor[..., 0], nor[..., 1], arm[..., 1]]), hc]), f"{OUT}/L{i:02d}.webp")
        meta.append(dict(id=lid, scan=scan, size=size, alpha=alpha, mean=[round(float(v), 4) for v in ma], meanY=round(float(ma @ LUM), 4),
                         rough=round(float(arm[..., 1].mean()), 3), source=f"https://polyhaven.com/a/{scan}", licence="CC0-1.0"))
        print(i, lid, meta[-1]["meanY"], meta[-1]["rough"])
    if os.path.isdir(f"{dl}/wine_barrel_01"): props(dl, meta)
    else:  # the scanned props were not fetched again: their three sheets stay as they are
        meta += [props_meta(j, names) for j, names in enumerate(PROP_LAYERS)]
    decals()
    rng = np.random.default_rng(1914)
    save(stains(1024, rng), f"{OUT}/stain.webp", 88)
    save(np.dstack([tile_noise(512, 4, rng, 6, .6), tile_noise(512, 16, rng, 5, .6), tile_noise(512, 64, rng, 3, .7)]), f"{OUT}/noise.webp", 90)
    json.dump(dict(schema="hall_layers/1", px=N, layers=meta), open(f"{OUT}/layers.json", "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
