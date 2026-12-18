"""Light pass 36: floor albedo ratio runtime / path trace (albmap.py's definition) binned by the floor plan mask
(oil R, wear G, litter B) at the path trace's floor positions; also by the floor slot (material index cannot tell, so by
the runtime albedo texture's own level). <blender python> -I albmask.py <ptdir> <rtdir> <view>"""
import json, os, sys
import numpy as np
import OpenImageIO as oiio
PTD, RTD, view = sys.argv[1:4]
sys.argv = [sys.argv[0], PTD, RTD, "/dev/null"]
exec(open(os.path.join(os.path.dirname(__file__), "spec36.py")).read().split("res = {}")[0])
FT = 0.3048
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = day["Combined_R"].shape
g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
Pp = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1)
mi = day["Material Index_X"]
dist = np.linalg.norm(Pp - day["cam"], axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & (dist > 2) & (dist < 15)
pt_alb = (g3(day, "Diffuse Color") @ ORTHO) / np.maximum(1 - g3(day, "Glossy Color") @ ORTHO, 1e-3)
rt_alb = down(load_png(os.path.join(RTD, f"{view}_albedo.png")) ** 2.2, h, w) @ ORTHO
fl = json.load(open("world/lighting/shop_se.json"))["bakeSettings"]["atlases"]["floor"]
i = oiio.ImageInput.open(os.path.join(PTD, "shop_se.floor_mask.png")); s = i.spec()
M = i.read_image(0, 0, 0, s.nchannels, "float").reshape(s.height, s.width, s.nchannels); i.close()
u = (Pp[..., 0] / FT - fl["X_ft"][0]) / (fl["X_ft"][1] - fl["X_ft"][0])
v = (Pp[..., 1] / FT - fl["Y_ft"][0]) / (fl["Y_ft"][1] - fl["Y_ft"][0])
# light_pass.py samples the png at Blender UV (u, v), v up; row 0 of the png is the top
ix = np.clip((u * s.width).astype(int), 0, s.width - 1); iy = np.clip(((1 - v) * s.height).astype(int), 0, s.height - 1)
mk = M[iy, ix]
r = rt_alb / np.maximum(pt_alb, 1e-6)
print(view, "floor 2-15 m n", floor.sum(), "mean ratio", rt_alb[floor].mean() / pt_alb[floor].mean())
for c, nm in enumerate("oil wear litter".split()):
    for lo, hi in ((0, 0.02), (0.02, 0.2), (0.2, 0.5), (0.5, 1.01)):
        m = floor & (mk[..., c] >= lo) & (mk[..., c] < hi)
        if m.sum() > 50:
            print(f"  {nm:6s} [{lo:.2f},{hi:.2f}) n {m.sum():6d} rt {rt_alb[m].mean():.4f} pt {pt_alb[m].mean():.4f} ratio {rt_alb[m].mean() / pt_alb[m].mean():.3f}")
clean = floor & (mk.max(-1) < 0.02)
print("  all mask < 0.02: n", clean.sum(), "ratio", rt_alb[clean].mean() / max(pt_alb[clean].mean(), 1e-9) if clean.any() else None)
