"""Light pass 43: close-range crops of the near floor, full resolution, main above branch, and the per-pixel change.
  python3.13 crop43.py <mainPng> <branchPng> <out.jpg> x0 y0 x1 y1"""
import sys

import numpy as np
from PIL import Image

a_p, b_p, out = sys.argv[1:4]
x0, y0, x1, y1 = (int(v) for v in sys.argv[4:8])
a = Image.open(a_p).convert("RGB").crop((x0, y0, x1, y1))
b = Image.open(b_p).convert("RGB").crop((x0, y0, x1, y1))
d = np.abs(np.asarray(b).astype(int) - np.asarray(a).astype(int)).max(-1)
sheet = Image.new("RGB", (x1 - x0, 2 * (y1 - y0) + 6), (255, 0, 255))
sheet.paste(a, (0, 0))
sheet.paste(b, (0, y1 - y0 + 6))
sheet.save(out, quality=90)
la = np.asarray(a).astype(float) @ [0.2126, 0.7152, 0.0722]
lb = np.asarray(b).astype(float) @ [0.2126, 0.7152, 0.0722]
print(f"{out}: crop mean {la.mean():.1f} -> {lb.mean():.1f}; changed > 4 levels {(d > 4).mean() * 100:.1f} %, > 10 {(d > 10).mean() * 100:.1f} %")
