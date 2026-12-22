"""Surface detail of the stage cars as two tileable texture arrays (no photographs, no downloads).
detail (512 px, 14 layers, 0.25 m per tile): R,G = normal, B = roughness offset, A = albedo factor.
marks (1024 px, 1 layer, 0.8 m per tile): R = finger marks and wiping, G = oil film and drips, B = dust and assembly dirt, A = slow variation.
Run: python3 world/blender/stage/cars/textures.py <numpy+pillow python not needed: writes PNG through Pillow>, then basisu makes KTX2.
"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../..')); TMP = os.path.join(REPO, 'build/stage_cars/tex'); OUT = os.path.join(REPO, 'assets/stage/cars')
os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
N = 512
rng = np.random.default_rng(1914)


def noise(n, lo, hi, ax=1.0, ay=1.0, slope=1.0):
    """Tileable band-passed noise; lo and hi in cycles per tile, ax/ay stretch the grain."""
    f = np.fft.fftfreq(n) * n; X, Y = np.meshgrid(f * ax, f * ay)
    r = np.hypot(X, Y); amp = np.where((r >= lo) & (r <= hi), 1 / np.maximum(r, 1) ** slope, 0)
    z = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * amp).real
    return (z - z.mean()) / z.std()


def blur(a, s):
    n = a.shape[0]; f = np.fft.fftfreq(n); X, Y = np.meshgrid(f, f)
    return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (X * X + Y * Y))).real


def ss(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)


def dots(n, count, r0, r1):
    a = np.zeros((n, n)); yy, xx = np.mgrid[0:n, 0:n]
    for _ in range(count):
        x, y, r = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(r0, r1); k = int(r * 2 + 2)
        xs, ys = np.arange(int(x) - k, int(x) + k + 1), np.arange(int(y) - k, int(y) + k + 1)
        gx, gy = np.meshgrid(xs, ys); a[gy % n, gx % n] = np.maximum(a[gy % n, gx % n], np.clip(1 - ((gx - x) ** 2 + (gy - y) ** 2) / r ** 2, 0, 1))
    return a


def lines(n, count, w, soft, ang=None, length=(60, 300)):
    """Scratches as anti-aliased strokes, tileable."""
    a = np.zeros((n, n))
    for _ in range(count):
        t = rng.uniform(0, np.pi) if ang is None else ang + rng.normal(0, .06); L = rng.uniform(*length); x, y = rng.uniform(0, n, 2); s = rng.uniform(.3, 1)
        m = int(L * 1.5); u = np.linspace(-.5, .5, m); c = rng.normal(0, L * .03)
        px, py = x + np.cos(t) * L * u - np.sin(t) * c * (4 * u * u), y + np.sin(t) * L * u + np.cos(t) * c * (4 * u * u)
        a[py.astype(int) % n, px.astype(int) % n] = np.maximum(a[py.astype(int) % n, px.astype(int) % n], s * (1 - (2 * np.abs(u)) ** 4))
    return blur(a, soft) if soft else a


def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; z = np.sqrt(1 + gx * gx + gy * gy)
    return -gx / z, gy / z


def layer(h, k, rough, alb):
    nx, ny = normal(h, k); q = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    return np.dstack([q(nx * .5 + .5), q(ny * .5 + .5), q(.5 + rough), q(np.broadcast_to(alb, h.shape))])


L = []
# 0 black japan: dipped and baked, a slow orange peel and a few dust nibs
peel = noise(N, 10, 46, slope=.6); nib = dots(N, 46, 1.2, 2.6)
L.append(layer(peel * .10 + nib * .8, .16, .035 * noise(N, 3, 30) + .12 * nib, .92 + .03 * noise(N, 2, 9)))
# 1 sand casting
g = noise(N, 30, 190, slope=.35); lump = noise(N, 5, 26, slope=.8); pit = ss(noise(N, 24, 90, slope=.4), 1.4, 2.4)
L.append(layer(g * .42 + lump * .6 - pit * 1.2, .34, .05 * g - .04 * lump, .86 + .05 * lump - .05 * pit + .03 * g))
# 2 turned or ground steel: grain along u
tr = noise(N, 6, 250, ax=30, slope=.15)
L.append(layer(tr * .42 + lines(N, 24, 1, .5) * 1.2, .22, .05 * tr + .05 * noise(N, 2, 12), .93 + .03 * tr))
# 3 forged steel with scale
sc = noise(N, 6, 60, slope=.9); ed = ss(sc, .2, .45)
L.append(layer(ed * .5 + g * .16, .3, .1 * (ed - .5) + .03 * g, .74 + .22 * ed + .03 * g))
# 4 polished brass with fine scratches
fs = lines(N, 260, 1, 0, None, (20, 160))
L.append(layer(noise(N, 3, 20) * .12 + fs * .5, .12, .04 * fs + .018 * noise(N, 2, 14), .95 + .01 * noise(N, 2, 10)))
# 5 tyre: moulded rubber, talc and scuffs
sk = noise(N, 60, 240, slope=.2); bl = noise(N, 2, 14, slope=1)
L.append(layer(sk * .28 + bl * .3, .2, .03 * sk + .05 * bl, .90 + .045 * bl + .015 * sk - .10 * ss(noise(N, 3, 18), 1.1, 2.2)))
# 6 varnished ash or poplar, grain along u
v = np.arange(N) / N; warp = noise(N, 1, 5, ax=2.5, ay=1) * .035
ring = np.sin((np.tile(v[:, None], (1, N)) + warp) * 2 * np.pi * 19 + 2.6 * noise(N, 1, 9, ax=5)); pore = ss(noise(N, 60, 256, ax=20, slope=.1), 1.1, 2.2)
L.append(layer(ring * .05 - pore * .35 + peel * .07, .2, .03 * peel + .10 * pore, .78 + .07 * ring - .22 * pore + .06 * noise(N, 3, 40, ax=8)))
# 7 rough-sawn pine or oak, worn: grain along u, saw marks across
saw = noise(N, 20, 90, ay=25, slope=.3); fib = noise(N, 40, 256, ax=20, slope=.2); ck = ss(noise(N, 8, 60, ax=20, slope=.5), 1.5, 2.4)
ring7 = np.sin((np.tile(v[:, None], (1, N)) + warp * 1.6) * 2 * np.pi * 9)
L.append(layer(saw * .05 + fib * .45 - ck * 2.2, .34, .04 * fib + .1 * ck, .74 + .08 * ring7 + .10 * fib - .4 * ck + .04 * noise(N, 1, 8)))
# 8 terne plate: dull spangle, solder runs
sp = noise(N, 3, 26, slope=1.2); L.append(layer(sp * .14 + lines(N, 30, 1, .6) * .6, .14, .022 * sp + .05 * lines(N, 40, 1, 1.2), .92 + .02 * sp))
# 9 woven asbestos
u = np.arange(N) / N; wx = np.sin(2 * np.pi * 96 * u)[None, :]; wy = np.sin(2 * np.pi * 96 * u)[:, None]
wv = np.where((wx * wy) > 0, np.abs(wx), np.abs(wy)); L.append(layer(wv * 1.2 + g * .4, .4, 0 * g, .72 + .2 * wv + .05 * lump))
# 10 rubber hose, leather, bakelite: fine pebble
pb = noise(N, 70, 200, slope=.1); L.append(layer(pb * .36 + lump * .2, .26, .05 * pb, .9 + .05 * lump + .02 * pb))
# 11 worn painted machine steel: chips down to metal in the albedo channel (< 0.5)
ch = ss(noise(N, 8, 90, slope=.7), 1.55, 1.75); L.append(layer(peel * .1 - ch * .5 + lines(N, 60, 1, .5) * .6, .24, -.10 * ch + .05 * lines(N, 60, 1, .8) + .04 * noise(N, 3, 20), .93 + .04 * noise(N, 2, 16) - .5 * ch))
# 12 radiator fins, 76 to a tile (0.13 in apart), lines along u; from a distance the mip levels give one even dark tone
f_ = (np.arange(N) / N * 76) % 1; fin = np.tile(np.exp(-((f_ - .5) / .16) ** 2)[:, None], (1, N))
L.append(layer(fin * 1.4, .5, .12 * (1 - fin), .42 + .5 * fin + .03 * noise(N, 2, 30)))
# 13 galvanised sheet: zinc crystals of 5 to 15 mm, each with its own tone
pts = rng.uniform(0, N, (620, 2)); val = rng.normal(0, 1, 620); yy, xx = np.mgrid[0:N, 0:N]; best = np.full((N, N), 1e9); sec = best.copy(); own = np.zeros((N, N), int)
for i, (px, py) in enumerate(pts):
    dx, dy = np.abs(xx - px), np.abs(yy - py); d = np.hypot(np.minimum(dx, N - dx), np.minimum(dy, N - dy)); hit = d < best; sec = np.where(hit, best, np.minimum(sec, d)); own = np.where(hit, i, own); best = np.where(hit, d, best)
cr = np.clip(val[own], -2, 2); L.append(layer(blur(cr, 1.2) * .10 + noise(N, 3, 20) * .2, .16, .05 * cr + .03 * noise(N, 2, 14), np.clip(.80 + .07 * cr + .04 * noise(N, 1, 9), 0, 1)))
assert len(L) == 14

M = 1024


def print_marks(n, count):
    """Finger and palm marks: groups of small ridged ovals, smeared."""
    a = np.zeros((n, n))
    for _ in range(count):
        cx, cy, t = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(0, 6.28); sm = rng.uniform(0, 26)
        for i in range(rng.integers(1, 5)):
            ox, oy = cx + np.cos(t) * i * 24 + rng.normal(0, 3), cy + np.sin(t) * i * 24 + rng.normal(0, 3); al = t + 1.57 + rng.normal(0, .15); k = 34
            gx, gy = np.meshgrid(np.arange(int(ox) - k, int(ox) + k), np.arange(int(oy) - k, int(oy) + k)); dx, dy = gx - ox, gy - oy
            q, w = dx * np.cos(al) + dy * np.sin(al), -dx * np.sin(al) + dy * np.cos(al); rr = np.hypot(q / (11 + sm * .5), w / 8.5)
            rid = .55 + .45 * np.sin(np.hypot(q * .8, w + 3) * 2.2); v_ = np.clip(1.25 - rr, 0, 1) * (rid if sm < 8 else .75)
            a[gy % n, gx % n] = np.maximum(a[gy % n, gx % n], v_ * rng.uniform(.35, 1))
    return a


def marks(prints, wipe, oil, dust):
    wp = sum(lines(M, 60, 1, 1.2, rng.uniform(0, 3.14), (200, 420)) for _ in range(6)); wp = np.clip(wp / max(wp.max(), 1e-6) * 2, 0, 1) * ss(noise(M, 1, 6), -.2, 1.2)
    r = np.clip(prints_a * prints + wipe * wp, 0, 1)
    ol = ss(noise(M, 2, 40, slope=1.2), .5, 2.6); dr = .6 * dots(M, 150, 1.5, 6); o = np.clip((np.maximum(ol, dr * .9)) * oil, 0, 1)
    d = np.clip((.38 + .22 * noise(M, 1, 24, slope=1.1) + .10 * noise(M, 60, 400, slope=.2) + .6 * dots(M, 700, .8, 2.2)) * dust, 0, 1)
    s = np.clip(.5 + .18 * noise(M, 1, 7, slope=1), 0, 1)
    return np.dstack([(np.clip(c, 0, 1) * 255).round().astype(np.uint8) for c in (r, o, d, s)])


prints_a = print_marks(M, 34)
K = [marks(1.0, .28, 1.0, .8)]


def ktx(name, layers, mip=True):
    fs = []
    for i, a in enumerate(layers):
        p = os.path.join(TMP, f'{name}_{i:02d}.png'); Image.fromarray(a, 'RGBA').save(p); fs += ['-file', p]
    o = os.path.join(OUT, f'{name}.ktx2')
    subprocess.run(['basisu', '-ktx2', '-uastc', '-uastc_level', '1', '-uastc_rdo_l', '2.0', '-linear', '-mipmap', '-mip_linear', '-tex_type', '2darray', '-output_file', o] + fs, check=True, stdout=subprocess.DEVNULL)
    if name == 'detail': print('LAYER_MEAN (surface.ts):', ', '.join(f'[{a[..., 2].mean() / 255:.3f}, {a[..., 3].mean() / 255:.3f}]' for a in layers))
    else: print('MARKS_MEAN (surface.ts):', (layers[0].reshape(-1, 4).mean(0) / 255).round(3).tolist())
    print(name, len(layers), 'layers', round(os.path.getsize(o) / 1e6, 2), 'MB')


ktx('detail', L); ktx('marks', K)
Image.fromarray(np.vstack([np.hstack([a[:256, :256, :3] for a in L[:6]]), np.hstack([a[:256, :256, :3] for a in L[6:12]]), np.hstack([np.dstack([a[:256, :256, 3]] * 3) for a in L[:6]]), np.hstack([np.dstack([a[:256, :256, 3]] * 3) for a in L[6:12]])])).save(os.path.join(TMP, 'sheet.png'))
Image.fromarray(np.hstack([K[0][..., i] for i in range(4)])).resize((2048, 512)).save(os.path.join(TMP, 'marks_sheet.png'))
