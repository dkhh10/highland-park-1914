"""Path-trace renders as small JPEGs through the runtime's colour mapping at the runtime's exposure
(build/p33/rt/<view>.json), so they sit beside the runtime captures on the same scale.
Writes build/p33/ref/<view>_pt_{total,diffuse,glossy}.png (800 px) and a diffuse ratio map.
  <blender python> build/p33/ref_jpg.py R004 W04 R111
"""
import json
import os
import sys

import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
GAIN, SHOULDER = 1.1397609988749466, 1.287912947452943


def cmap(x, ex):
    v = x * ex
    m = GAIN * v / (1 + v / SHOULDER)
    m = np.clip(m, 0, 1)
    s = np.where(m <= 0.0031308, 12.92 * m, 1.055 * np.power(m, 1 / 2.4) - 0.055)
    return (np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8)


def save(a, path):
    h, w = a.shape[:2]
    o = oiio.ImageOutput.create(path)
    o.open(path, oiio.ImageSpec(w, h, 3, "uint8"))
    o.write_image(a)
    o.close()


for view in sys.argv[1:]:
    ex = json.load(open(os.path.join(ROOT, f"build/p33/mainrt/rt/{view}.json")))["exposure"]
    d = np.load(os.path.join(ROOT, f"build/p33/ref/ref_{view}_s1.npz"))
    comb = np.stack([d[f"Combined_{c}"] for c in "RGB"], -1)
    diff = np.stack([d[f"Diffuse Color_{c}"] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for c in "RGB"], -1)
    glos = np.stack([d[f"Glossy Color_{c}"] * (d[f"Glossy Direct_{c}"] + d[f"Glossy Indirect_{c}"]) for c in "RGB"], -1)
    for nm, a in (("total", comb), ("diffuse", diff), ("glossy", glos)):
        save(cmap(a, ex), os.path.join(ROOT, f"build/p33/ptW02/{view}_pt_{nm}.png"))
    print(view, "exposure", ex, "written")
