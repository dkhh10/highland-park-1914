# Bake 17 diagnosis: two runtime captures of one camera, ratio per PT object class, plus a ratio image.
#   python build/bake17/rt_cmp.py CAM RT_A RT_B [PTVAR]
import json, sys
import numpy as np
cam, a, b = sys.argv[1:4]
pv = sys.argv[4] if len(sys.argv) > 4 else "nohaze"
D = "build/bake17"
m = json.load(open(f"{D}/{cam}_pt_{pv}.json"))
W, H = m["width"], m["height"]
ra = np.fromfile(f"{D}/{cam}_{a}.f32", np.float32).reshape(H, W, 3)
rb = np.fromfile(f"{D}/{cam}_{b}.f32", np.float32).reshape(H, W, 3)
ob = np.round(np.fromfile(f"{D}/{cam}_pt_{pv}.ObjectIndex.f32", np.float32).reshape(H, W))
L = lambda x: 0.2126 * x[..., 0] + 0.7152 * x[..., 1] + 0.0722 * x[..., 2]
la, lb = L(ra), L(rb)
ok = np.isfinite(la) & np.isfinite(lb)
for c, name in [(1, "floor"), (2, "flywheel"), (4, "line"), (5, "env inst"), (6, "shell rest"), (7, "dressing/bg")]:
    s = ok & (ob == c)
    if s.sum():
        print(f"{name:12s} n {int(s.sum()):7d}  {a}/{b} mean {la[s].mean() / lb[s].mean():.3f}  median px ratio {np.median(la[s] / np.maximum(lb[s], 1e-9)):.3f}")
s = ok & (ob >= 1000)
print(f"{'men':12s} n {int(s.sum()):7d}  {a}/{b} mean {la[s].mean() / lb[s].mean():.3f}")
# ratio image of the floor (grey = 1, darker = A darker)
try:
    from PIL import Image
    r = np.where(ok & (ob == 1), la / np.maximum(lb, 1e-9), 1.0)
    img = np.clip(r * 128, 0, 255).astype(np.uint8)
    Image.fromarray(img).save(f"{D}/{cam}_ratio_{a}_vs_{b}.png")
except Exception as e:
    print("no image", e)
