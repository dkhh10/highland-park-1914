"""Light pass 34: haze in-scatter, runtime against path trace, per band (daylight term, no flash).
PT in-scatter = Volume Direct + Volume Indirect passes. Runtime in-scatter = bare_f0 - T x bare_f0_nohaze,
T = exp(-tau) integrated along each PT pixel's ray with the runtime's own extinction profile
(shop_se.json haze: smoothstep floor -> roof between from_ft and to_ft, zero above top_ft), 64 steps.
Also the PT surface radiance seen through the haze (Combined - volume) against runtime T x nohaze.
  <blender python> -I haze34.py <ptdir> <rtdir> VIEW [VIEW ...]
"""
import json
import os
import sys

import numpy as np

PTD, RTD, VIEWS = sys.argv[1], sys.argv[2], sys.argv[3:]
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "ratiomap.py")).read().split("rgb = lambda")[0].replace("PTD, RTD, VIEW, TERM, OUT = sys.argv[1:6]\n", ""))
L = json.load(open("world/lighting/shop_se.json"))["haze"]
FT = 0.3048


def sigma(z):
    zf = z / FT
    a, b = L["heightFalloff"]["from_ft"], L["heightFalloff"]["to_ft"]
    t = np.clip((zf - a) / (b - a), 0, 1)
    s = L["extinction_per_m"]["floor"] + (L["extinction_per_m"]["roof"] - L["extinction_per_m"]["floor"]) * t * t * (3 - 2 * t)
    return np.where(zf > L["top_ft"], 0.0, s)


def sigma_blender(z):
    zf = z / FT
    return np.where(zf > L["top_ft"], 0.0, np.where(zf < L["layerSplit_ft"], L["extinction_per_m"]["floor"], L["extinction_per_m"]["roof"]))


for VIEW in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
    g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
    comb = g3("Combined")
    vol = g3("Volume Direct") + g3("Volume Indirect")
    h, w = comb.shape[:2]
    Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    Nn = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)
    cam = d["cam"]
    valid = np.abs(Pp).sum(-1) > 1e-6
    dist = np.linalg.norm(Pp - cam, axis=-1)
    mi = d["Material Index_X"]
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15)
    tau = np.zeros((h, w))
    taub = np.zeros((h, w))
    n = 64
    for i in range(n):
        z = cam[2] + (Pp[..., 2] - cam[2]) * (i + 0.5) / n
        tau += sigma(z) * dist / n
        taub += sigma_blender(z) * dist / n
    T = np.exp(-tau)
    rj = json.load(open(os.path.join(RTD, f"{VIEW}.json")))
    f0 = down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0.png")), rj["exposure"]), h, w)
    nh = down(inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0_nohaze.png")), rj["exposure"]), h, w)
    rin = f0 - T[..., None] * nh
    masks = {"floor near": floor & (dist >= 2) & (dist < 6), "floor mid": floor & (dist >= 6) & (dist < 15), "floor far": floor & (dist >= 15) & (dist < 40),
             "far wall": valid & ~floor & (np.abs(Nn[..., 2]) < 0.3) & (dist >= 25) & (Pp[..., 2] < 6.0), "ceiling": valid & (Pp[..., 2] > 3.0)}
    print(f"== {VIEW} (camera z {cam[2]:.2f} m)")
    for nm, m in masks.items():
        if not m.any():
            continue
        o = lambda x: float((x[m] @ ORTHO).mean())
        print(f"  {nm:10s} dist {np.median(dist[m]):5.1f} m | tau rt {tau[m].mean():.3f} blender {taub[m].mean():.3f} | in-scatter RT {o(rin):.6f} PT {o(vol):.6f} ratio {o(rin) / max(o(vol), 1e-12):.2f}"
              f" | surface through haze RT {o(T[..., None] * nh):.6f} PT {o(comb - vol):.6f} ratio {o(T[..., None] * nh) / max(o(comb - vol), 1e-12):.2f}")
