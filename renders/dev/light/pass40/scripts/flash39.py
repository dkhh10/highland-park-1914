"""Light pass 39 item 3: R111 flash term on the floor by distance, path trace (full - day; diffuse and glossy parts
from the passes) against the runtime ((bare_f1 - bare_f0) / fs). python flash39.py <ptdir> <rtdir> [VIEW]"""
import json, os, sys
import numpy as np
A = sys.argv[1:]
sys.argv = sys.argv[:1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "haze39.py")).read().split("out = {}")[0].replace("a = sys.argv[1:]", "a = []").replace("PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]", ""))
PTD, RTD = A[:2]
view = A[2] if len(A) > 2 else "R111"
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz")); full = np.load(os.path.join(PTD, f"pt_{view}_full.npz"))
h, w = day["Combined_R"].shape
g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
cam = day["cam"]; Pp = gx("Position"); Nn = gx("Normal"); mi = day["Material Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
fl = (g3(full, "Combined") - g3(day, "Combined")) @ ORTHO
gpart = lambda z: ((g3(z, "Glossy Direct") + g3(z, "Glossy Indirect")) * g3(z, "Glossy Color")) @ ORTHO
dpart = lambda z: ((g3(z, "Diffuse Direct") + g3(z, "Diffuse Indirect")) * g3(z, "Diffuse Color")) @ ORTHO
flg = gpart(full) - gpart(day); fld = dpart(full) - dpart(day)
rj = json.load(open(os.path.join(RTD, f"{view}.json"))); ex = rj["exposure"]; fs = rj["fs"]
c = lambda k: down(inv(load_png(os.path.join(RTD, f"{view}_{k}.png")), ex), h, w) @ ORTHO
rfl = (c("bare_f1") - c("bare_f0")) / fs
rfln = (c("bare_f1_nospec") - c("bare_f0_nospec")) / fs if os.path.exists(os.path.join(RTD, f"{view}_bare_f1_nospec.png")) else None
fp = np.array(day["flashPos"]) if "flashPos" in day.files else None
print(view, "flash lamp (Blender m)", fp, "camera", cam)
print("  bin            n     PT flash   (diff, gloss)          RT flash   ratio   RT nospec-part ratio vs PT diffuse")
for lo, hi in ((2, 6), (6, 10), (10, 15), (15, 20), (20, 25), (25, 30), (30, 40)):
    k = floor & (dist >= lo) & (dist < hi)
    if k.sum() < 30:
        continue
    s = f"  d {lo:2d}-{hi:2d} m {k.sum():6d} {fl[k].mean():.3e} ({fld[k].mean():.2e}, {flg[k].mean():.2e})  {rfl[k].mean():.3e} {rfl[k].mean() / fl[k].mean():.3f}"
    if rfln is not None:
        s += f"   {rfln[k].mean() / max(fld[k].mean(), 1e-12):.3f}"
    print(s)
print("  robust: trimmed mean (drop top 1 %), share of the bin's PT flash in its top 1 % of pixels; volume part")
vol = lambda z: ((g3(z, "Volume Direct") + g3(z, "Volume Indirect")) @ ORTHO) if "Volume Direct_R" in z.files else 0
flv = vol(full) - vol(day)
emi = lambda z: (g3(z, "Emit") @ ORTHO) if "Emit_R" in z.files else 0
for lo, hi in ((2, 6), (6, 10), (10, 15), (15, 20), (20, 25), (25, 30), (30, 40), (15, 40)):
    k = floor & (dist >= lo) & (dist < hi)
    if k.sum() < 30:
        continue
    v = fl[k]; q = np.percentile(v, 99)
    top = v[v > q].sum() / v.sum()
    tm = v[v <= q].mean(); rt_tm = rfl[k][v <= q].mean()
    print(f"  d {lo:2d}-{hi:2d} m trimmed PT {tm:.3e} RT {rt_tm:.3e} ratio {rt_tm / tm:.3f}; top-1% share {top:.2f}; median PT {np.median(v):.2e} RT {np.median(rfl[k]):.2e}; PT volume part {np.mean(flv[k]) if np.ndim(flv) else 0:.2e}")
