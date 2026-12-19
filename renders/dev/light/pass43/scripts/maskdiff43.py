"""Light pass 43: the floor mask, main against branch. Channel statistics of the change and a plan crop of both
(R oil, G wear, B litter as RGB), men drawn as circles (white AB, yellow A, cyan B), magneto stations as squares.
  python3.13 maskdiff43.py <main.webp> <branch.webp> <out.png> [X0 X1 Y0 Y1]"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.getcwd()
a_p, b_p, out = sys.argv[1:4]
X0w, X1w, Y0w, Y1w = (float(v) for v in sys.argv[4:8]) if len(sys.argv) >= 8 else (520, 600, 120, 175)
fl = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))["bakeSettings"]["atlases"]["floor"]
A = np.asarray(Image.open(a_p).convert("RGB")).astype(np.int16)
B = np.asarray(Image.open(b_p).convert("RGB")).astype(np.int16)
H, W = A.shape[:2]
X0, X1 = fl["X_ft"]
Y0, Y1 = fl["Y_ft"]
s = (X1 - X0) / W
d = B - A
for c, nm in enumerate("RGB"):
    ch = d[..., c]
    print(f"{nm}: changed {np.mean(ch != 0) * 100:.2f} % of texels, > 20 levels {np.mean(np.abs(ch) > 20) * 100:.2f} %, "
          f"up {np.mean(ch > 0) * 100:.2f} % down {np.mean(ch < 0) * 100:.2f} %; mean {A[..., c].mean():.2f} -> {B[..., c].mean():.2f}")
print(f"bytes {os.path.getsize(a_p)} -> {os.path.getsize(b_p)}")


def px(X, Y):
    return int((X - X0) / s), int((Y1 - Y) / s)          # file rows north-up


x0, y0 = px(X0w, Y1w)
x1, y1 = px(X1w, Y0w)
k = 3
panels = []
bg = json.load(open(os.path.join(ROOT, "world/layout/background_se.json")))
for img in (A, B):
    im = Image.fromarray(img[y0:y1, x0:x1].astype(np.uint8)).resize(((x1 - x0) * k, (y1 - y0) * k), Image.NEAREST)
    dr = ImageDraw.Draw(im)
    for m in bg["men"]:
        X, Y = m["at"]["X"], m["at"]["Y"]
        if X0w < X < X1w and Y0w < Y < Y1w:
            u, v = px(X, Y)
            u, v = (u - x0) * k, (v - y0) * k
            dr.ellipse([u - 4, v - 4, u + 4, v + 4], outline={"AB": (255, 255, 255), "A": (255, 255, 0), "B": (0, 255, 255)}[m.get("state", "AB")])
    panels.append(im)
sheet = Image.new("RGB", (panels[0].width * 2 + 10, panels[0].height), (40, 40, 40))
sheet.paste(panels[0], (0, 0))
sheet.paste(panels[1], (panels[0].width + 10, 0))
sheet.save(out)
print("wrote", out, sheet.size)
