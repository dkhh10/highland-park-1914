"""Light pass 34: per-pixel log2 ratio map runtime / path trace of one term (day or flash) on the
path trace's pixel grid. Writes the path trace (grey) beside a false-colour ratio (red = runtime
brighter, blue = runtime darker, +-2 stops full scale), both lightly blurred (9 px box).
  <blender python> -I ratiomap.py <ptdir> <rtdir> VIEW day|flash out.png
"""
import json
import os
import sys

import numpy as np
import OpenImageIO as oiio

PTD, RTD, VIEW, TERM, OUT = sys.argv[1:6]
P = json.load(open("world/src/photo1914.params.json"))
ORTHO = np.array(P["orthochromaticResponse"]["weights_linearRGB"])
c = P["colourPreview"]["displayCurve"]
s_ = c["white"]["displaySrgb"]
m2 = s_ / 12.92 if s_ <= 0.04045 else ((s_ + 0.055) / 1.055) ** 2.4
mg = c["midGrey"]
A = (1 / mg["displayLinear"] - 1 / m2) / (1 / mg["x"] - 1 / c["white"]["x"])
B = 1 / mg["displayLinear"] - A / mg["x"]
GAIN, SHOULDER = 1 / A, A / B


def load_png(p):
    i = oiio.ImageInput.open(p)
    s = i.spec()
    a = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3]
    i.close()
    return a.astype(np.float64) / 255


def inv(img, ex):
    m = np.where(img <= 0.04045, img / 12.92, ((img + 0.055) / 1.055) ** 2.4)
    m = np.minimum(m, 0.999)
    return m / (GAIN - m / SHOULDER) / ex


def down(a, h, w):
    H, W = a.shape[:2]
    ys = (np.arange(h) + 0.5) * H / h
    xs = (np.arange(w) + 0.5) * W / w
    out = 0
    for dy in (-0.25, 0.25):
        for dx in (-0.25, 0.25):
            yi = np.clip((ys + dy * H / h).astype(int), 0, H - 1)
            xi = np.clip((xs + dx * W / w).astype(int), 0, W - 1)
            out = out + a[yi][:, xi]
    return out / 4


def blur(a, k=4):
    c_ = np.cumsum(np.cumsum(np.pad(a, ((k + 1, k), (k + 1, k)), mode="edge"), 0), 1)
    n = 2 * k + 1
    return (c_[n:, n:] - c_[:-n, n:] - c_[n:, :-n] + c_[:-n, :-n]) / n ** 2


rgb = lambda d: np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(np.float64)
day = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
pt = rgb(day)
if TERM == "flash":
    pt = rgb(np.load(os.path.join(PTD, f"pt_{VIEW}_full.npz"))) - pt
h, w = pt.shape[:2]
rj = json.load(open(os.path.join(RTD, f"{VIEW}.json")))
f0 = down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0.png")), rj["exposure"]), h, w)
rt = f0
if TERM == "flash":
    rt = (down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f1.png")), rj["exposure"]), h, w) - f0) / rj["fs"]
yp, yr = blur(pt @ ORTHO), blur(rt @ ORTHO)
r = np.log2(np.maximum(yr, 1e-7) / np.maximum(yp, 1e-7))
t = np.clip(r / 2, -1, 1)
col = np.stack([np.where(t > 0, 1, 1 + t), 1 - np.abs(t), np.where(t < 0, 1, 1 - t)], -1)
g = pt @ ORTHO / np.percentile(pt @ ORTHO, 99)
g = np.clip(g, 0, 1) ** (1 / 2.2)
img = np.concatenate([np.repeat(g[..., None], 3, -1), col], 1)
img = (np.clip(img, 0, 1) * 255).astype(np.uint8)
o = oiio.ImageOutput.create(OUT)
o.open(OUT, oiio.ImageSpec(img.shape[1], img.shape[0], 3, "uint8"))
o.write_image(np.ascontiguousarray(img))
o.close()
print("written", OUT, "median log2", float(np.median(r)))
