"""Light pass 42 task 1: side-by-side crops of the stack region, path trace | runtime capture(s), linear light on one
scale (the PT's 99th percentile in the crop = white, sRGB encoded), 3x nearest upscale; and a log-contrast table at
two scales (3 x 3 and 9 x 9 masked box means): sd of log10 luminance over the wheel mask, RT sd / PT sd.
  <blender python> -I stackcrop42.py <ptdir> <outdir> VIEW <rtdir>[,<rtdir>...]
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "stacks42.py")).read().split("out = {}")[0]
A = sys.argv[1:]
sys.argv = [sys.argv[0], A[0], A[3], A[2]]
exec(compile(src, "stacks42.py", "exec"))
PTD, OUTD, view = A[0], A[1], A[2]
RTS = A[3].split(",")
os.makedirs(OUTD, exist_ok=True)
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
idf = [f for f in os.listdir(PTD) if f.startswith("idmap_") and view in f.replace(".json", "").split("_")]
idm = json.load(open(os.path.join(PTD, idf[0])))
import re
h, w = day["Combined_R"].shape
oi = np.rint(day["Object Index_X"]).astype(int)
mi = np.rint(day["Material Index_X"]).astype(int)
racks = [v for k, v in idm["object"].items() if "flywheel_racks" in k]
loose = [v for k, v in idm["object"].items() if "r004_stacks" in k]
irons = [v for k, v in idm["material"].items() if re.fullmatch(r"mat\.(mach\.)?cast_iron_machined(\.\d+)?", k)]
wheels = (np.isin(oi, racks) & np.isin(mi, irons)) | np.isin(oi, loose)
ys, xs = np.nonzero(np.isin(oi, racks + loose))
y0, y1 = max(ys.min() - 10, 0), min(ys.max() + 10, h)
x0, x1 = max(xs.min() - 10, 0), min(xs.max() + 10, w)
g3 = lambda d, k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
pt = g3(day, "Combined")
imgs = [pt]
for d in RTS:
    ex = json.load(open(os.path.join(d, f"{view}.json")))["exposure"]
    imgs.append(down(inv(load_png(os.path.join(d, f"{view}_bare_f0.png")), ex)[0], h, w))
crop = lambda a: a[y0:y1, x0:x1]
scale = np.percentile(crop(pt @ ORTHO)[crop(wheels)], 99)
tiles = []
for a in imgs:
    t = srgb_enc(np.clip(crop(a) / scale, 0, 1))
    t = np.repeat(np.repeat(t, 3, 0), 3, 1)
    tiles.append(t)
    tiles.append(np.ones((t.shape[0], 6, 3)))
im = (np.concatenate(tiles[:-1], 1) * 255).astype(np.uint8)
fn = os.path.join(OUTD, f"{view}_stacks_pt_vs_rt.png")
o = oiio.ImageOutput.create(fn)
o.open(fn, oiio.ImageSpec(im.shape[1], im.shape[0], 3, "uint8"))
o.write_image(np.ascontiguousarray(im))
o.close()
print(f"{view}: crop x {x0}-{x1} y {y0}-{y1}, white = PT p99 {scale:.5f}; -> {fn}")


def boxk(a, m, k):
    a = np.where(m, a, 0.0)
    wt = m.astype(np.float64)
    r = range(-(k // 2), k // 2 + 1)
    s = sum(np.roll(np.roll(a, dy, 0), dx, 1) for dy in r for dx in r)
    n = sum(np.roll(np.roll(wt, dy, 0), dx, 1) for dy in r for dx in r)
    return np.where(m & (n > k), s / np.maximum(n, 1), np.nan)


for k in (3, 9):
    vals = []
    for a in imgs:
        b = boxk(a @ ORTHO, wheels, k)
        lv = np.log10(np.maximum(b[np.isfinite(b)], 1e-9))
        vals.append(lv.std())
    print(f"  wheels, {k}x{k} box: sd log10 PT {vals[0]:.3f} | " + " | ".join(f"{os.path.basename(r.rstrip('/'))} {v:.3f} ({v / vals[0]:.2f})" for r, v in zip(RTS, vals[1:])))
