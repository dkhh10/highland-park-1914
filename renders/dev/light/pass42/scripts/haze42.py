"""Light pass 42 item 4: haze share, like with like. cmp37 takes the runtime share as 1 - nohaze / haze, which is net of
the surface's extinction ((L_in - S (1 - T)) / total), while the path trace's share is its Volume pass (gross
in-scatter L_in) over Combined. Here the runtime's gross in-scatter is haze - nohaze x T, T = exp(-int sigma ds) along
each path-trace pixel's ray (camera to its Position) through the runtime's extinction profile (shop_se.json haze:
floor..roof by smoothstep 4..14 ft, 0 above top_ft; hazeFogNode); T of the path trace's own two layers is printed too.
Bands (own masks): far floor (floor material, 15-40 m), far vertical (|Nz| < 0.3, > 15 m), ceiling (Z > 12 ft, Nz < -0.3).
  <blender python> -I haze42.py <ptdir> <rtdir> VIEW [VIEW ...]"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ARGS42 = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0], "cmp37.py", "exec"))
PTD, RTD, VIEWS = ARGS42[0], ARGS42[1], ARGS42[2:]
FT = 0.3048
H = json.load(open(os.path.join(HERE, "../../../../../world/lighting/shop_se.json")))["haze"]
sF, sR = H["extinction_per_m"]["floor"], H["extinction_per_m"]["roof"]
f0, f1, TOP, SPL = H["heightFalloff"]["from_ft"], H["heightFalloff"]["to_ft"], H["top_ft"], H["layerSplit_ft"]


def sig_rt(zft):
    t = np.clip((zft - f0) / (f1 - f0), 0, 1); t = t * t * (3 - 2 * t)
    return np.where(zft > TOP, 0.0, sF + (sR - sF) * t)


def sig_pt(zft):
    return np.where(zft < SPL, sF, np.where(zft < TOP, sR, 0.0))


for view in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    h, w = day["Combined_R"].shape
    gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
    g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
    P, N, cam = gx("Position"), gx("Normal"), day["cam"].astype(np.float64)
    valid = np.abs(P).sum(-1) > 1e-6
    dist = np.linalg.norm(P - cam, axis=-1)
    s = (np.arange(64) + 0.5) / 64
    zft = (cam[2] + (P[..., 2:3] - cam[2]) * s) / FT
    T_rt = np.exp(-sig_rt(zft).mean(-1) * dist); T_pt = np.exp(-sig_pt(zft).mean(-1) * dist)
    pt = g3("Combined") @ ORTHO
    vol = (g3("Volume Direct") + g3("Volume Indirect")) @ ORTHO
    meta = json.load(open(os.path.join(RTD, f"{view}.json")))
    rd = lambda k: down(inv(load_png(os.path.join(RTD, f"{view}_{k}.png")), meta["exposure"])[0], h, w) @ ORTHO
    hz, nh = rd("bare_f0"), rd("bare_f0_nohaze")
    mi = day["Material Index_X"]
    floor = valid & (np.abs(mi - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15)
    bands = {"far floor": floor & (dist > 15) & (dist < 40), "far vertical": valid & ~floor & (np.abs(N[..., 2]) < 0.3) & (dist > 15),
             "ceiling": valid & (P[..., 2] > 12 * FT) & (N[..., 2] < -0.3)}
    print(f"== {view}")
    for nm, m in bands.items():
        if m.sum() < 200: continue
        lin_rt = hz[m] - nh[m] * T_rt[m]
        print(f"  {nm:12s} n {int(m.sum()):6d} d {dist[m].mean():5.1f} m  T rt {T_rt[m].mean():.3f} pt {T_pt[m].mean():.3f} | share RT net {1 - nh[m].mean() / hz[m].mean():.2f} gross {lin_rt.mean() / hz[m].mean():.2f} PT {vol[m].mean() / pt[m].mean():.2f} | in-scatter RT/PT {lin_rt.mean() / vol[m].mean():.2f} | surface RT nohaze*T / PT (Combined-Vol) {(nh[m] * T_rt[m]).mean() / (pt[m] - vol[m]).mean():.2f}")
