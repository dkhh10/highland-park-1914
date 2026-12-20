"""Light pass 46: floor bands (pass 38's: near 2-6 m, mid 6-15 m, far 15-40 m; floor material, point height < 0.15 m) of
rt46.ts captures, scene-linear through the colour curve inverse of cmp34.py (Rec.709 luminance / exposure).
Per tree and view: band mean with the table on, with it off, the table's share; then main -> branch.
  <blender python> band46.py <main rt dir> <branch rt dir> <out.json> VIEW [VIEW ...]"""
import json, math, os, sys
import numpy as np
from PIL import Image
ROOT = os.getcwd()
MD, BD, OUTJ = sys.argv[1:4]
VIEWS = sys.argv[4:]
P = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
REC = np.array([0.2126, 0.7152, 0.0722])
FLOOR = ("mat.env.wood_block", "mat.env.wood_plank", "mat.env.concrete")


def colour_map():
    c = P["colourPreview"]["displayCurve"]
    s = c["white"]["displaySrgb"]
    m2 = s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    mg = c["midGrey"]
    a = (1 / mg["displayLinear"] - 1 / m2) / (1 / mg["x"] - 1 / c["white"]["x"])
    b = 1 / mg["displayLinear"] - a / mg["x"]
    return 1 / a, a / b


GAIN, SHOULDER = colour_map()


def lin(path, ex):
    v = np.asarray(Image.open(path).convert("RGB")).astype(np.float64) / 255
    m = np.where(v <= 0.04045, v / 12.92, np.power((v + 0.055) / 1.055, 2.4))
    m = np.minimum(m, 0.999)
    return (m / (GAIN - m / SHOULDER) / ex) @ REC


def bands(d, v):
    j = json.load(open(os.path.join(d, f"{v}.json")))
    on = lin(os.path.join(d, f"{v}_on.png"), j["exposureOn"])
    off = lin(os.path.join(d, f"{v}_off.png"), j["exposureOff"])
    H, W = on.shape
    out = {}
    for name, lo, hi in (("near", 2, 6), ("mid", 6, 15), ("far", 15, 40)):
        a, b = [], []
        for c in j["grid"]["cells"]:
            mat = (c["mat"] or "").split("#")[0]
            if not c["p"] or c["dist"] is None or not any(mat.startswith(f) for f in FLOOR) or c["p"][1] >= 0.15 or not (lo <= c["dist"] < hi):
                continue
            y, x = min(int(c["fy"] * H), H - 1), min(int(c["fx"] * W), W - 1)
            a.append(on[max(0, y - 1):y + 2, max(0, x - 1):x + 2].mean()); b.append(off[max(0, y - 1):y + 2, max(0, x - 1):x + 2].mean())
        if a:
            out[name] = {"cells": len(a), "on": float(np.mean(a)), "off": float(np.mean(b)), "tableShare": float(1 - np.mean(b) / np.mean(a))}
    return out, j


res = {}
for v in VIEWS:
    m, jm = bands(MD, v)
    b, jb = bands(BD, v)
    res[v] = {"exposure": [jm["exposureOn"], jb["exposureOn"]], "bake": [jm.get("bake"), jb.get("bake")], "bands": {}}
    for k in m:
        if k in b:
            res[v]["bands"][k] = {"cells": m[k]["cells"], "mainOn": round(m[k]["on"], 6), "branchOn": round(b[k]["on"], 6),
                                  "branchOverMain": round(b[k]["on"] / m[k]["on"], 4), "offMainOverOffBranch": round(m[k]["off"] / b[k]["off"], 4),
                                  "tableShareMain": round(m[k]["tableShare"], 4), "tableShareBranch": round(b[k]["tableShare"], 4)}
json.dump(res, open(OUTJ, "w"), indent=1)
print(json.dumps(res, indent=1))
