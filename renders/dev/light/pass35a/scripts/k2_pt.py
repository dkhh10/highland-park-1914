"""Light pass 35a, K2: flash light on the R111 proxy capsule in the path trace, against the analytic inverse-square
value at each pixel's own position and normal (Position / Normal passes; flash I and lamp position from the
runtime, rt35k2), and against the runtime's own light on the real man (rt35k2 white-man captures, k2.json).
PT flash E/pi = (full - day) / capsule albedo (0.5), ortho. Pixels: capsule by material index 900 or by position
(cmp34.py rule), front faces, 1.0-1.5 m (pass 34's band), Position pass present.
  <blender python> -I k2_pt.py build/p35a/pt_man build/p35a/k2
"""
import json
import os
import sys

import numpy as np

PTD, KD = sys.argv[1:3]
ORTHO = np.array(json.load(open("world/src/photo1914.params.json"))["orthochromaticResponse"]["weights_linearRGB"])
J = json.load(open(os.path.join(KD, "R111_k2.json")))
fl = J["flash"]["flashShadow"]
I = fl["intensity"]
L = np.array([fl["position"][0], -fl["position"][2], fl["position"][1]])
man = J["who"][0]["pos"]
day, full = (np.load(os.path.join(PTD, f"pt_R111_{n}.npz")) for n in ("day", "full"))
g3 = lambda d, k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
P = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1).astype(np.float64)
N = np.stack([day["Normal_X"], day["Normal_Y"], day["Normal_Z"]], -1).astype(np.float64)
cam = day["cam"]
valid = np.abs(P).sum(-1) > 1e-6
mi = day["Material Index_X"]
cap = valid & ((np.abs(mi - 900) < 0.5) | ((np.hypot(P[..., 0] - man[0], P[..., 1] + man[2]) < 0.24) & (P[..., 2] < 1.70) & (P[..., 2] > 0.02)))
front = (N * (cam - P)).sum(-1) > 0
band = cap & front & (P[..., 2] >= 1.0) & (P[..., 2] <= 1.5)
fl_rad = (g3(full, "Combined") - g3(day, "Combined")) @ ORTHO
dd = (g3(full, "Diffuse Direct") - g3(day, "Diffuse Direct")) @ ORTHO
E_pt = fl_rad / 0.5
E_dd = dd / 0.5 if "Diffuse Direct_R" in day else None
vl = L - P
dl = np.linalg.norm(vl, axis=-1)
cl = np.clip((N * vl).sum(-1) / np.maximum(dl, 1e-9), 0, None)
E_an = I * cl / (np.pi * dl ** 2)
k2 = json.load(open(os.path.join(KD, "k2.json")))
res = {"n_band_px": int(band.sum()), "I": I, "lamp_B": L.round(3).tolist(),
       "pt_flash_E_over_pi_band_mean": float(E_pt[band].mean()),
       "pt_flash_diffuse_direct_E_over_pi_band_mean": float(E_dd[band].mean()) if E_dd is not None else None,
       "analytic_E_over_pi_same_pixels_mean": float(E_an[band].mean()),
       "pt_over_analytic_mean": float(E_pt[band].mean() / E_an[band].mean()),
       "pt_direct_over_analytic_median_px": float(np.median(E_dd[band] / np.maximum(E_an[band], 1e-9))) if E_dd is not None else None,
       "median_lamp_dist_m": float(np.median(dl[band])), "median_cos_lamp": float(np.median(cl[band])),
       "rt_white_man_flash_E_over_pi_cloth_mean": k2["flash_E_over_pi_cloth"]["mean"],
       "rt_over_pt_capsule": k2["flash_E_over_pi_cloth"]["mean"] / float(E_pt[band].mean())}
print(json.dumps(res, indent=1))
json.dump(res, open(os.path.join(KD, "k2_pt.json"), "w"), indent=1)
