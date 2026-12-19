"""Light pass 42 task 2: the floor (2-40 m) split by N.V (= cos of the view angle to the floor normal) and by plan Y,
inside and outside the floor-line rect: PT diffuse and glossy against runtime no-spec (diffuse) and probe specular, for
one or more runtime capture sets.  <blender python> -I near42.py <ptdir> VIEW <rtdir> [<rtdir> ...]
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0]
A = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(src, "cmp37.py", "exec"))
PTD, view = A[0], A[1]
RTS = A[2:]
FT = 0.3048
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = day["Combined_R"].shape
g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
cam = day["cam"]
Pp = gx("Position")
mi = day["Material Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
nv = (cam[2] - Pp[..., 2]) / np.maximum(dist, 1e-6)
Xft, Yft = Pp[..., 0] / FT, Pp[..., 1] / FT
inside = (Xft > 500) & (Xft < 620) & (Yft > 136) & (Yft < 170)
PD = ((g3("Diffuse Direct") + g3("Diffuse Indirect")) * g3("Diffuse Color")) @ ORTHO
PG = ((g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")) @ ORTHO
sets = []
for d in RTS:
    ex = json.load(open(os.path.join(d, f"{view}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(d, f"{view}_{k}.png")), ex)[0], h, w) @ ORTHO
    b, ns = c("bare_f0"), c("bare_f0_nospec")
    sets.append((os.path.basename(d.rstrip("/")), ns, b - ns, b))
print(f"{view}: camera height {cam[2]:.2f} m; columns per set: total RT/PT | diffuse RT/PT | spec RT / glossy PT")
bins = []
for lo, hi in ((2, 6), (6, 15), (15, 40)):
    m0 = floor & (dist >= lo) & (dist < hi)
    bins.append((f"{lo}-{hi} m all", m0))
    bins.append((f"{lo}-{hi} m out rect", m0 & ~inside))
    bins.append((f"{lo}-{hi} m in rect", m0 & inside))
near = floor & (dist >= 2) & (dist < 6)
for a, b in ((0.0, 0.15), (0.15, 0.2), (0.2, 0.25), (0.25, 0.3), (0.3, 0.35), (0.35, 0.4), (0.4, 0.5), (0.5, 0.7)):
    bins.append((f"near N.V {a:.2f}-{b:.2f} out", near & ~inside & (nv >= a) & (nv < b)))
    bins.append((f"near N.V {a:.2f}-{b:.2f} in", near & inside & (nv >= a) & (nv < b)))
for a, b in ((100, 120), (120, 130), (130, 140), (140, 150), (150, 155), (155, 160), (160, 170), (170, 190)):
    bins.append((f"near Y {a}-{b} out", near & ~inside & (Yft >= a) & (Yft < b)))
    bins.append((f"near Y {a}-{b} in", near & inside & (Yft >= a) & (Yft < b)))
for lbl, m in bins:
    if m.sum() < 30:
        continue
    pt_t = (PD + PG)[m].mean()
    s = f"  {lbl:22s} n {int(m.sum()):6d} N.V {nv[m].mean():.2f} PT dif {PD[m].mean():.5f} gl {PG[m].mean():.5f} (gl {PG[m].mean() / pt_t:.2f})"
    for nm, ns, sp, b in sets:
        s += f" | {nm} {b[m].mean() / pt_t:.2f} {ns[m].mean() / PD[m].mean():.2f} {sp[m].mean() / PG[m].mean():.2f}"
    print(s)
