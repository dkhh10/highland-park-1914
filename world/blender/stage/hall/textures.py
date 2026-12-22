"""Texture layers of the showpiece hall, from CC0 scans (Poly Haven; docs/showpiece/credits.md).

Reads   <downloads>/<scan>/{diff,nor,arm}.jpg            (2k, git-ignored)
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
# id, scan, real size of the scan (m), what the alpha channel of `a` holds
LAYERS = [
    ("limewash", "white_rough_plaster", 1.6, "paint"),   # alpha: 1 = paint, 0 = flaked off (scan 1.0 m, shown at 1.6 m)
    ("board", "concrete_layers_02", 2.0, "height"),
    ("cast", "concrete_wall_007", 2.16, "height"),
    ("floor_worn", "concrete_floor_02", 2.0, "height"),
    ("floor_plain", "garage_floor", 1.886, "height"),
    ("floor_oil", "damaged_concrete_floor", 4.5, "height"),
    ("floor_crack", "cracked_concrete_02", 2.23, "height"),
    ("brick_in", "whitewashed_brick", 2.0, "height"),
    ("brick_out", "red_brick_03", 1.0, "height"),
    ("steel_paint", "green_metal_rust", 1.0, "height"),
    ("rust", "rusty_metal_04", 2.0, "height"),
    ("planks", "old_planks_02", 2.0, "height"),
    ("timber", "rough_wood", 0.5, "height"),
    ("leather", "brown_leather", 0.4, "height"),
    ("cloth", "hessian_230", 0.268, "height"),
    ("smooth", "painted_plaster_wall", 2.0, "height"),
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


def main(dl):
    os.makedirs(OUT, exist_ok=True)
    meta = []
    for i, (lid, scan, size, alpha) in enumerate(LAYERS):
        d = load(f"{dl}/{scan}/diff.jpg"); nor = load(f"{dl}/{scan}/nor.jpg"); arm = load(f"{dl}/{scan}/arm.jpg")
        L = lin(d); Y = L @ LUM
        if alpha == "paint":
            sat = (d.max(2) - d.min(2))
            m = nd.gaussian_filter(np.clip((srgb(Y) - .60) / .16, 0, 1), .8, mode="wrap")
            A = m
        else:
            # height from low-passed luminance and cavity: good enough for layer blending
            h = nd.gaussian_filter(srgb(Y), 1.2, mode="wrap") - nd.gaussian_filter(srgb(Y), 40, mode="wrap")
            A = np.clip(.5 + h * 2.2 + (arm[..., 0] - .9), 0, 1)
        ma = L.reshape(-1, 3).mean(0)
        if alpha == "paint": ma = (L * A[..., None]).reshape(-1, 3).sum(0) / A.sum()
        hc = np.dstack([A, arm[..., 0], A * 0]); hc = (hc[0::2] + hc[1::2]) / 2
        save(np.vstack([d, np.dstack([nor[..., 0], nor[..., 1], arm[..., 1]]), hc]), f"{OUT}/L{i:02d}.webp")
        meta.append(dict(id=lid, scan=scan, size=size, alpha=alpha, mean=[round(float(v), 4) for v in ma], meanY=round(float(ma @ LUM), 4),
                         rough=round(float(arm[..., 1].mean()), 3), source=f"https://polyhaven.com/a/{scan}", licence="CC0-1.0"))
        print(i, lid, meta[-1]["meanY"], meta[-1]["rough"])
    rng = np.random.default_rng(1914)
    save(stains(1024, rng), f"{OUT}/stain.webp", 88)
    save(np.dstack([tile_noise(512, 4, rng, 6, .6), tile_noise(512, 16, rng, 5, .6), tile_noise(512, 64, rng, 3, .7)]), f"{OUT}/noise.webp", 90)
    json.dump(dict(schema="hall_layers/1", px=N, layers=meta), open(f"{OUT}/layers.json", "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
