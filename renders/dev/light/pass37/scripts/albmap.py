"""Light pass 36: floor albedo, runtime debug 7 (final albedo^(1/2.2)) against the path trace's Diffuse Color / (1 - Glossy Color)
(Cycles' dielectric layering takes the specular albedo out of the diffuse weight), on the path trace's floor pixels.
Writes a side-by-side PNG (PT | RT | ratio, ratio 1 = grey 128, x2 = white) and prints quantiles by distance band.
  <blender python> -I albmap.py <ptdir> <rtdir> <view> <out.png>"""
import os, sys
import numpy as np
import OpenImageIO as oiio
PTD, RTD, view, OUT = sys.argv[1:5]
sys.argv = [sys.argv[0], PTD, RTD, "/dev/null"]
exec(open(os.path.join(os.path.dirname(__file__), "spec36.py")).read().split("res = {}")[0])
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = day["Combined_R"].shape
g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
Pp = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1)
mi = day["Material Index_X"]
dist = np.linalg.norm(Pp - day["cam"], axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15)
Dc = g3(day, "Diffuse Color") @ ORTHO
Gc = g3(day, "Glossy Color") @ ORTHO
pt_alb = Dc / np.maximum(1 - Gc, 1e-3)
rt_alb = down(load_png(os.path.join(RTD, f"{view}_albedo.png")) ** 2.2, h, w) @ ORTHO
ratio = np.where(floor, rt_alb / np.maximum(pt_alb, 1e-6), np.nan)
for nm, a, b in (("near", 2, 6), ("mid", 6, 15), ("far", 15, 40)):
    m = floor & (dist >= a) & (dist < b)
    if m.sum() > 20:
        q = np.percentile(ratio[m], [10, 50, 90])
        print(f"{view} {nm}: n {m.sum()} rt alb {rt_alb[m].mean():.4f} pt alb {pt_alb[m].mean():.4f} mean ratio {rt_alb[m].mean() / pt_alb[m].mean():.3f} q10/50/90 {q.round(3).tolist()}")
g = lambda a, s: np.clip(np.nan_to_num(a) * s, 0, 1) ** (1 / 2.2)
s = 1 / max(np.percentile(pt_alb[floor], 99), 1e-6)
img = np.concatenate([g(np.where(floor, pt_alb, 0), s), g(np.where(floor, rt_alb, 0), s), np.clip(np.nan_to_num(np.log2(ratio), nan=-9) / 2 + 0.5, 0, 1) * (floor)], 1)
o = oiio.ImageOutput.create(OUT); o.open(OUT, oiio.ImageSpec(img.shape[1], img.shape[0], 1, "uint8")); o.write_image((img * 255).astype(np.uint8)); o.close()
