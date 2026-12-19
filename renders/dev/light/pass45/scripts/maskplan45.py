"""Light pass 45: plan crop of the floor mask (main | branch) round the two piston benches, men drawn by state.
python3 maskplan45.py <main mask webp> <branch mask webp> <out png>   (run from the repo root; Pillow + numpy)"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
fl = json.load(open("world/lighting/shop_se.json"))["bakeSettings"]["atlases"]["floor"]
X0, X1 = fl["X_ft"]; Y0, Y1 = fl["Y_ft"]
def load(p):
    a = np.asarray(Image.open(p).convert("RGB"))
    H, W = a.shape[:2]
    return a, (X1 - X0) / W
xa, xb, ya, yb = 535, 590, 120, 165            # plan ft window
men = json.load(open("world/layout/background_se.json"))["men"]
panels = []
for p in sys.argv[1:3]:
    a, s = load(p)
    H = a.shape[0]
    # file rows: north up (row 0 = Y1)
    r0, r1 = int((Y1 - yb) / s), int((Y1 - ya) / s)
    c0, c1 = int((xa - X0) / s), int((xb - X0) / s)
    crop = a[r0:r1, c0:c1].astype(np.float32)
    # show R (oil) and G (wear) as tones: dark = oil, green tint = wear
    img = np.stack([255 - crop[..., 0], 255 - crop[..., 0] * 0.7 + crop[..., 1] * 0.0, 255 - crop[..., 0] - crop[..., 1] * 0.8], -1)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize(((c1 - c0) * 2, (r1 - r0) * 2), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for m in men:
        X, Y = m["at"]["X"], m["at"]["Y"]
        if xa <= X <= xb and ya <= Y <= yb:
            u, v = (X - xa) / s * 2, (yb - Y) / s * 2
            col = {"A": (200, 0, 0), "B": (0, 0, 220)}.get(m.get("state", "AB"), (0, 140, 0))
            d.ellipse([u - 4, v - 4, u + 4, v + 4], outline=col, width=2)
    panels.append(im)
W = sum(p.width for p in panels) + 10
out = Image.new("RGB", (W, panels[0].height), (255, 255, 255))
out.paste(panels[0], (0, 0)); out.paste(panels[1], (panels[0].width + 10, 0))
out.save(sys.argv[3])
print("plan X", xa, xb, "Y", ya, yb, "->", sys.argv[3], out.size)
