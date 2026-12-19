"""Light pass 43: main | branch pairs (JPG, about 1600 px wide each side stacked side by side) and change statistics.
  python3.13 pairs43.py <mainDir> <branchDir> <outDir>   (plates/ and tour/ PNGs as views.sh writes them)"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image

A, B, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
res = {}
for pa in sorted(glob.glob(os.path.join(A, "*", "*.png"))):
    rel = os.path.relpath(pa, A)
    pb = os.path.join(B, rel)
    if not os.path.exists(pb):
        continue
    a = np.asarray(Image.open(pa).convert("RGB")).astype(np.int16)
    b = np.asarray(Image.open(pb).convert("RGB")).astype(np.int16)
    d = np.abs(b - a).max(-1)
    lum = lambda x: (x @ np.array([0.2126, 0.7152, 0.0722]))
    sj = json.load(open(pb[:-4] + ".json")) if os.path.exists(pb[:-4] + ".json") else {}
    bake = sj.get("lighting", {}).get("bake") or sj.get("bake") or {}
    nm = os.path.basename(pa)[:-4]
    res[nm] = {"changed_gt2": float((d > 2).mean()), "changed_gt10": float((d > 10).mean()), "max": int(d.max()),
               "mean_main": float(lum(a).mean()), "mean_branch": float(lum(b).mean()),
               "bake": bake.get("status") if isinstance(bake, dict) else bake}
    w = 1600
    h = int(a.shape[0] * w / a.shape[1])
    sheet = Image.new("RGB", (2 * w + 8, h), (30, 30, 30))
    sheet.paste(Image.fromarray(a.astype(np.uint8)).resize((w, h), Image.LANCZOS), (0, 0))
    sheet.paste(Image.fromarray(b.astype(np.uint8)).resize((w, h), Image.LANCZOS), (w + 8, 0))
    sheet.save(os.path.join(OUT, f"{nm}_main_branch.jpg"), quality=88)
    print(f"{nm}: > 2 levels {res[nm]['changed_gt2'] * 100:.3f} %, > 10 {res[nm]['changed_gt10'] * 100:.3f} %, max {res[nm]['max']}, "
          f"mean {res[nm]['mean_main']:.2f} -> {res[nm]['mean_branch']:.2f}, bake {res[nm]['bake']}")
json.dump(res, open(os.path.join(OUT, "pairs.json"), "w"), indent=1)
