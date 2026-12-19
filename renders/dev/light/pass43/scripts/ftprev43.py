"""Light pass 43: preview of the foot-traffic term without Blender, for iterating on its parameters and bytes.
Applies world/blender/floor_foot.py to main's shipped mask (decoded), with the same inputs light_pass.py gathers:
background men of both states, magneto stations (station rule of cause_grime), the line aisles (from the footprints
light_pass.py logs). Differences from the
Blender path: the litter channel is max-ed after its modulation (pipeline: before), so B may differ by a level.
Encodes as light_finalize.py (lossless webp, exact, method 6) and reports bytes.
  python3.13 ftprev43.py <main_mask.webp> <out.webp> [params.json overriding footTraffic]"""
import json
import math
import os
import runpy
import sys

import numpy as np
from PIL import Image

ROOT = os.getcwd()
src, out = sys.argv[1:3]
LIB = json.load(open(os.path.join(ROOT, "world/materials/library.json")))
FTP = LIB["grimeModel"]["floorMask"]["footTraffic"]
if len(sys.argv) > 3:
    def merge(a, b):
        for k, v in b.items():
            if isinstance(v, dict) and isinstance(a.get(k), dict):
                merge(a[k], v)
            else:
                a[k] = v
    merge(FTP, json.load(open(sys.argv[3])))
PT = LIB["grimeModel"]["floorMask"]["pattern"]
M_FT = 1 / 0.3048
fl = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))["bakeSettings"]["atlases"]["floor"]
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255.0
im = im[::-1].copy()                                   # row 0 = south
H, W = im.shape[:2]
X0, X1 = fl["X_ft"]
Y0, Y1 = fl["Y_ft"]
s = (X1 - X0) / W
X = X0 + (np.arange(W) + 0.5) * s
Y = Y0 + (np.arange(H) + 0.5) * s
XX, YY = np.meshgrid(X, Y)
oil, wear, litter = im[..., 0].copy(), im[..., 1].copy(), im[..., 2].copy()
mpar = {}
for f_ in ("magneto_A.json", "magneto_B.json"):
    for p_ in json.load(open(os.path.join(ROOT, "sim/params", f_)))["params"]:
        mpar[p_["id"]] = p_


def par_ft(pid):
    p_ = mpar[pid]
    u_ = (p_.get("unit") or "").split(" ")[0]
    return float(p_["value"]) / (12.0 if u_ in ("in", "inch", "inches") else 1.0)


def num_ft(v):
    return v["ft"] if "ft" in v else (v["in"] / 12.0 if "in" in v else par_ft(v["param"]))


FOOT = {"A": (529.0, 593.2, -1.75, 0.53), "B": (529.0, 591.0, -1.46, 1.46)}   # light_pass.py log, build/p43/mask2.log
men = [{"X": m["at"]["X"], "Y": m["at"]["Y"], "rotZ": m.get("rotZ", 0), "state": "AB", "group": m.get("group")}
       for m in json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))["men"]
       if m.get("state", "AB") == "AB" and m["at"].get("Z", 0) < 0.3]
aisles = []
for st in ("A", "B"):
    lay = json.load(open(os.path.join(ROOT, f"world/layout/magneto_{st}.json")))
    axis = lay["transports"][0]["path"][0]["Y"]
    x_in = lay["transports"][0]["path"][0]["X"]
    for s_ in lay["stations"]:
        if "along" not in s_ or "side" not in s_:
            continue
        al = s_["along"]
        sg = 1.0 if s_["side"] == "N" else -1.0
        men.append({"X": x_in + num_ft(al["base"]) + num_ft(al["step"]) * al["index"], "Y": axis + sg * num_ft(s_.get("standOff", {"ft": 1.5})),
                    "rotZ": 0.0 if sg > 0 else 180.0, "state": st, "group": None})
    x0_, x1_, pS_, pN_ = FOOT[st]
    ai_, ext_ = PT["aisle"], PT["band"]["beyondFootprint_m"] * M_FT
    for sg, edge in ((1.0, pN_ + ext_), (-1.0, -(pS_ - ext_))):
        f_, t_ = max(ai_["from_m"] * M_FT, edge), ai_["to_m"] * M_FT
        aisles.append(((x0_, axis + sg * (f_ + t_) / 2), (x1_, axis + sg * (f_ + t_) / 2), (t_ - f_) / 2))
FF = runpy.run_path(os.path.join(ROOT, "world/blender/floor_foot.py"))
FF["foot_traffic"](XX, YY, s, oil, wear, litter, men, aisles, FTP, np.random.default_rng(FTP["seed"]))
q = lambda a: np.round(np.clip(a, 0, 1) * 31) / 31
img = np.stack([q(oil), q(wear), q(litter)], -1)[::-1]
a8 = np.round(img * 255).astype(np.uint8)
Image.fromarray(a8).save(out, "WEBP", lossless=True, exact=True, quality=100, method=6)
print("bytes", os.path.getsize(out))
