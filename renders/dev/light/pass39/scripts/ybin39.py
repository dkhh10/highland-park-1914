"""Light pass 39: R001-style band split by plan Y: PT glossy / runtime probe specular for several runtime capture sets.
python ybin39.py <ptdir> VIEW BAND <rtdir> [<rtdir> ...]"""
import json, os, sys
import numpy as np
A = sys.argv[1:]
sys.argv = sys.argv[:1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "haze39.py")).read().split("out = {}")[0].replace("a = sys.argv[1:]", "a = []").replace("PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]", ""))
PTD, view, band = A[:3]
RTS = A[3:]
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = day["Combined_R"].shape
g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
cam = day["cam"]; Pp = gx("Position"); mi = day["Material Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
lo, hi = {"floor near": (2, 6), "floor mid": (6, 15), "floor far": (15, 40)}[band]
m = floor & (dist >= lo) & (dist < hi)
G = ((g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")) @ ORTHO
Yft = Pp[..., 1] / FT; Xft = Pp[..., 0] / FT
specs = []
for d in RTS:
    ex = json.load(open(os.path.join(d, f"{view}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(d, f"{view}_{k}.png")), ex), h, w) @ ORTHO
    specs.append(c("bare_f0") - c("bare_f0_nospec"))
print(f"{view} {band}: PT glossy / RT spec per runtime set ({', '.join(os.path.basename(r) for r in RTS)}); in = inside the line probe rect")
inside = (Xft > 500) & (Xft < 620) & (Yft > 136) & (Yft < 170)
bins = [("all", m), ("in rect", m & inside), ("out rect", m & ~inside)]
for a_, b_ in ((120, 140), (140, 145), (145, 150), (150, 152.5), (152.5, 155), (155, 157.5), (157.5, 160), (160, 165), (165, 175), (175, 200)):
    bins.append((f"Y {a_}-{b_}", m & (Yft >= a_) & (Yft < b_)))
for lbl, k in bins:
    if k.sum() < 30:
        continue
    print(f"  {lbl:14s} n {k.sum():6d} PT {G[k].mean():.6f} " + " ".join(f"{s[k].mean() / G[k].mean():.3f}" for s in specs))
