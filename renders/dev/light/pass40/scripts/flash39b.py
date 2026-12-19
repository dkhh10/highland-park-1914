"""Light pass 39 item 3: R111 flash term on the floor by distance against a flash-only path trace (pt37.py with
P39_FLASHONLY=1: world strength 0, 1024 spp), so the PT flash is not a difference of two noisy daylight renders.
python flash39b.py <flash-only ptdir> <rtdir> [VIEW]"""
import json, os, sys
import numpy as np
A = sys.argv[1:]
sys.argv = sys.argv[:1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "haze39.py")).read().split("out = {}")[0].replace("a = sys.argv[1:]", "a = []").replace("PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]", ""))
PTD, RTD = A[:2]
view = A[2] if len(A) > 2 else "R111"
z = np.load(os.path.join(PTD, f"pt_{view}_flashonly.npz"))
h, w = z["Combined_R"].shape
g3 = lambda k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([z[f"{k}_X"], z[f"{k}_Y"], z[f"{k}_Z"]], -1).astype(np.float64)
cam = z["cam"]; Pp = gx("Position"); mi = z["Material Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
fl = g3("Combined") @ ORTHO
fd = ((g3("Diffuse Direct") + g3("Diffuse Indirect")) * g3("Diffuse Color")) @ ORTHO
fg = ((g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")) @ ORTHO
fdd = (g3("Diffuse Direct") * g3("Diffuse Color")) @ ORTHO
fv = ((g3("Volume Direct") + g3("Volume Indirect")) @ ORTHO) if "Volume Direct_R" in z.files else np.zeros_like(fl)
rj = json.load(open(os.path.join(RTD, f"{view}.json"))); ex = rj["exposure"]; fs = rj["fs"]
c = lambda k: down(inv(load_png(os.path.join(RTD, f"{view}_{k}.png")), ex), h, w) @ ORTHO
rfl = (c("bare_f1") - c("bare_f0")) / fs
print(view, "flash-only PT", z["samples"] if "samples" in z.files else "")
print("  bin              n    PT flash  (diffuse [direct], glossy, volume)              RT flash   RT/PT  RT/PT surface (no volume)")
for lo, hi in ((2, 6), (6, 15), (15, 40), (15, 20), (20, 25), (25, 30), (30, 40)):
    k = floor & (dist >= lo) & (dist < hi)
    if k.sum() < 30:
        continue
    print(f"  d {lo:2d}-{hi:2d} m {k.sum():6d} {fl[k].mean():.3e} ({fd[k].mean():.2e} [{fdd[k].mean():.2e}], {fg[k].mean():.2e}, {fv[k].mean():.2e})  {rfl[k].mean():.3e} {rfl[k].mean() / fl[k].mean():.3f}  {rfl[k].mean() / (fl[k].mean() - fv[k].mean()):.3f}")
