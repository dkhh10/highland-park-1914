"""Combines the bake steps into what the viewer loads (assets/stage/hall/light).
Light map: sky + bounced sun, denoised, gutters filled, gamma 3 WebP, colour apart.
Probes: six facets per probe to L1 (c, gx, gy, gz) per channel and the share of the axes (qx, qy, qz) in world axes; probes inside solids take their neighbours.
Run python3 world/blender/stage/hall/bake_pack.py [years] [--probes]      (--probes: leave the light maps as they are)
    python3 world/blender/stage/hall/bake_pack.py --evening               (only the two layers of the evening shift, 1914: sky with the sun in the west, and lamps; D590)
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from meshlib import FT
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
B, OUT = f"{ROOT}/build/hall/bake", f"{ROOT}/assets/stage/hall/light"; os.makedirs(OUT, exist_ok=True)
LAY = json.load(open(f"{ROOT}/assets/stage/hall/layout.json")); D = json.load(open(f"{ROOT}/build/hall/derived.json"))
LUM = np.array([.2126, .7152, .0722])


def denoise(E, valid):
    """Outliers to the local median, then a joint bilateral on log irradiance. Where a patch is noisier than it is
    structured (the dark west side) the range filter opens up, so grain does not turn into blotches."""
    v = valid.astype(float); Y = E @ LUM; med = nd.median_filter(np.where(valid, Y, 0), 3); hot = valid & (med > 1e-4) & (Y > 2.2 * med)
    E = np.where(hot[..., None], E * (med / np.maximum(Y, 1e-9))[..., None], E); X = np.log(np.maximum(E, 1e-4)); G = X @ LUM
    ga = lambda f, s: nd.gaussian_filter(f * v, s) / np.maximum(nd.gaussian_filter(v, s), 1e-3)
    fine, mean = ga(G, .9), ga(G, 1.6); grain = np.sqrt(np.maximum(ga((G - fine) ** 2, 2.5), 0))  # pixel noise around a small blur
    L0 = mean
    for pas, (R, sp) in enumerate(((5, 14.), (4, 9.))):
        sig = np.clip(grain * (1.1 if pas == 0 else .6), .10 if pas == 0 else .07, .6); num = np.zeros_like(X); den = np.zeros(valid.shape)
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                v2 = np.roll(valid, (dy, dx), (0, 1)); g = np.roll(L0, (dy, dx), (0, 1))
                w = v2 * np.exp(-(dx * dx + dy * dy) / sp - ((g - L0) / sig) ** 2 / 2)
                num += w[..., None] * np.roll(X, (dy, dx), (0, 1)); den += w
        X = np.where(den[..., None] > 1e-6, num / np.maximum(den, 1e-6)[..., None], X); L0 = ga(X @ LUM, .7)
    return np.exp(X)


def load(y, what, layer): return np.load(f"{B}/{y}_{what}_{layer}.npy") if layer else sum(np.load(f"{B}/{y}_{what}_{k}.npy") * [[[1, 1, 1, .5]]] for k in ("sky", "sun"))


def lightmap(y, layer=None):
    a = load(y, "lm", layer); valid = a[..., 3] > .5; name = f"{y}_{layer}" if layer else y
    E = np.maximum(a[..., :3], 0); valid &= nd.gaussian_filter(E @ LUM, 1.) > 3e-4  # buried faces stay out of the filter
    E = denoise(E, valid)
    # black interiors (faces buried in other masonry) and gutters take the nearest lit texel of their own tile
    good = valid & (E @ LUM > 2e-4); out = E.copy()
    for x, yy, w, h in LAY["lm"][y]["rects"]:
        s = (slice(int(yy), int(yy + h)), slice(int(x), int(x + w))); g = good[s]
        if not g.any(): continue
        i = nd.distance_transform_edt(~g, return_distances=False, return_indices=True); out[s] = E[s][i[0], i[1]]
    m = np.zeros(valid.shape, bool)
    for x, yy, w, h in LAY["lm"][y]["rects"]: m[int(yy):int(yy + h), int(x):int(x + w)] = True
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); out = out[i[0], i[1]]
    Y = np.maximum(out @ LUM, 1e-5); rng = float(np.percentile(Y[m], 99.95) * 1.3); q = np.clip(Y / rng, 0, 1) ** (1 / 3.0)
    q = np.clip(q + (np.random.default_rng(1).random(q.shape) - .5) / 255, 0, 1); Image.fromarray((np.dstack([q] * 3) * 255 + .5).astype(np.uint8)).save(f"{OUT}/lm_{name}.webp", quality=94, method=4)
    # colour apart from brightness and at half size: 8-bit video chroma would tint the dark end of the hall
    h = out / Y[..., None]; h = np.dstack([nd.gaussian_filter(h[..., k], 1.2) for k in range(3)])[::2, ::2]; Image.fromarray((np.clip(h / 2, 0, 1) * 255 + .5).astype(np.uint8)).save(f"{OUT}/lmc_{name}.webp", quality=95, method=4)
    print(y, "range", round(rng, 3), "bytes", os.path.getsize(f"{OUT}/lm_{name}.webp")); return rng, out


def probes(y, layer=None):
    n = (24, 6, 229); N = np.prod(n)
    A = load(y, "pr", layer)[..., :3]
    F = np.maximum(A.reshape(-1, 3)[:N * 6].reshape(n[2], n[1], n[0], 6, 3), 0)  # Y, height, X, facet, rgb
    x0, x1 = LAY["x"]; y0, y1 = LAY["y"]; X = np.linspace(x0 + .25, x1 - .15, n[0]); Y = np.linspace(y0 + .4, y1 - .4, n[2]); Z = np.linspace(.18, LAY["clear"] - .12, n[1])
    yy, zz, xx = np.meshgrid(Y, Z, X, indexing="ij"); bad = np.zeros(xx.shape, bool)
    half = np.where(zz > 2.8, .29 + (zz - 2.8) * .82, .29)
    for cx in D["rowsX"]:
        for cy in D["facadeY"]: bad |= (abs(xx - cx * FT) < half) & (abs(yy - cy * FT) < half)
    for q in D["planBoxes"]["westWall"]: bad |= (xx < x0 + 20 * FT + .03) & (yy > q["Y"][0] * FT - .03) & (yy < q["Y"][1] * FT + .03)
    # single outliers of the path tracer
    L = F @ LUM; med = nd.median_filter(L, size=(3, 1, 3, 1)); F *= np.minimum(1, (med * 1.6 + .02) / np.maximum(L, 1e-6))[..., None]
    i = nd.distance_transform_edt(bad, sampling=(1, .8, 1), return_distances=False, return_indices=True); F = F[i[0], i[1], i[2]]
    F = nd.gaussian_filter(F, (.45, .35, .45, 0, 0))
    P = [F[..., k, :] for k in range(6)]  # +x -x +y -y +z -z in plant axes
    c = sum(P) / 6; g = [(P[0] - P[1]) / 2, (P[4] - P[5]) / 2, -(P[2] - P[3]) / 2]  # world x, y, z = plant x, z, -y
    # Light from one side only: the sum of the two facets across the windows is far above that of the other pairs, and with one
    # mean for all three the side away from the windows came out below zero, that is black. q keeps each pair's own mean, as a
    # share of c (one for all channels), so that E(+-axis) is again what the six facets measured.
    m = c @ LUM; q = np.stack([(P[0] + P[1]) @ LUM / 2, (P[4] + P[5]) @ LUM / 2, (P[2] + P[3]) @ LUM / 2, m], -1) / np.maximum(m, 1e-5)[..., None] - 1
    V = np.stack([c, *g], -1)[::-1]  # world z grows southwards
    np.concatenate([*(V[..., k, :].astype("<f2").ravel() for k in range(3)), q[::-1].astype("<f2").ravel()]).tofile(f"{OUT}/probes_{y}{"_" + layer if layer else ""}.bin")
    away = P[1] @ LUM; print(y, "facet away from the windows / towards them at 1.5 m", round(float(away[:, 2, 12:].mean() / (P[0] @ LUM)[:, 2, 12:].mean()), 3))
    eye = (abs(zz - 1.5) < .4) & ~bad
    print(y, "probes: mean E at 1.5 m", (c @ LUM)[eye].mean().round(3), "by x:", [(round(float(X[k] / FT)), round(float((c @ LUM)[:, 2, k].mean()), 3)) for k in range(0, 24, 4)])
    return dict(n=list(n), min=[float(X[0]), float(Z[0]), float(-Y[-1])], max=[float(X[-1]), float(Z[-1]), float(-Y[0])])


p = f"{OUT}/light.json"; J = json.load(open(p)) if os.path.exists(p) else dict(lightmap=dict(range={}))
J.update(schema="hall_light/1", unit="irradiance; 1 = 6000 lux (estimate)", sun=dict(intensity=7.0, colour=[1.17, .97, .72], outside=10.0, glass=.70, solarHour=8.5, dates={"1913": "1913-09-15", "1914": "1914-04-15"}))
J["lightmap"].update(px=LAY["lm"]["1914"]["px"], gamma=3.0)
if "--evening" in sys.argv:
    J["evening"] = dict(lightmap={k: round(lightmap("1914", k)[0], 5) for k in ("eve", "lamp")}); probes("1914", "eve"); probes("1914", "lamp")
else:
  for y in [a for a in sys.argv[1:] if a[0] != "-"] or ("1913", "1914"):
      if "--probes" not in sys.argv: J["lightmap"]["range"][y] = round(lightmap(y)[0], 5)
      J["probes"] = probes(y)
json.dump(J, open(p, "w"), indent=1)
