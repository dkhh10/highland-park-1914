"""Light pass 35c: split one asset's pixels (rect code) in a band by the path trace's normal class and height.
  <blender python> -I lmsplit.py <ptdir> <lmdir> <lightmap.json> VIEW LODKEY ASSET [band]"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
PTD, LMD, META, view, k, A = sys.argv[1:7]
band = sys.argv[7] if len(sys.argv) > 7 else "all"
sys.argv = [sys.argv[0], PTD, LMD, META, "/dev/null"]
import importlib.util
spec = importlib.util.spec_from_file_location("lmattr_lib", os.path.join(os.path.dirname(__file__), "lmattr.py"))
src = open(os.path.join(os.path.dirname(__file__), "lmattr.py")).read().split("res = {}")[0]
g = {}; exec(src, g)
d = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = d["Combined_R"].shape
REC = g["REC"]
Lpt = sum(np.stack([d[f"Diffuse {q}_R"], d[f"Diffuse {q}_G"], d[f"Diffuse {q}_B"]], -1).astype(np.float64) for q in ("Direct", "Indirect")) @ REC
Ldir = np.stack([d["Diffuse Direct_R"], d["Diffuse Direct_G"], d["Diffuse Direct_B"]], -1).astype(np.float64) @ REC
Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1); Nn = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)
Lrt = np.nanmedian(np.stack(g["pick"](g["decL"](g["png"](os.path.join(LMD, f"{view}_L_{k}.png"))), h, w)), 0)
codes = g["pick"](g["png"](os.path.join(LMD, f"{view}_rect_{k}.png")), h, w); c = codes[0]
same = np.all([np.all(cc == c, -1) for cc in codes], 0)
known = g["known"]
key = (c[..., 0] + 256 * (c[..., 2] & 15)) * 100000 + (c[..., 1] + 256 * (c[..., 2] >> 4))
ok = np.zeros((h, w), bool)
for (x, y), a in known.items():
    if a == A:
        ok |= key == x * 100000 + y
m = ok & same & np.isfinite(Lrt) & (Lpt > 0)
if band == "ceiling":
    m &= Pp[..., 2] > 3.0
nz = Nn[..., 2]
cls = {"down nz<-0.7": nz < -0.7, "side |nz|<0.3": np.abs(nz) < 0.3, "up nz>0.7": nz > 0.7, "slant": (np.abs(nz) >= 0.3) & (np.abs(nz) <= 0.7)}
print(view, k, A, band, "n", int(m.sum()), "ratio %.2f" % (Lrt[m].sum() / Lpt[m].sum()))
for cn, cm in cls.items():
    mm = m & cm
    if mm.sum() < 10: continue
    zs = Pp[..., 2][mm]
    print(f"  {cn:14s} n{int(mm.sum()):6d} rt {Lrt[mm].mean():.5f} pt {Lpt[mm].mean():.5f} ptDirect {Ldir[mm].mean():.5f} ratio {Lrt[mm].sum()/Lpt[mm].sum():.2f} z {np.percentile(zs,5):.2f}-{np.percentile(zs,95):.2f}")
    for z0, z1 in ((0, 4), (4, 5), (5, 5.5), (5.5, 6), (6, 7), (7, 9), (9, 20)):
        z3 = mm & (Pp[..., 2] >= z0) & (Pp[..., 2] < z1)
        if z3.sum() >= 10:
            print(f"      z {z0}-{z1}: n{int(z3.sum()):6d} rt {Lrt[z3].mean():.5f} pt {Lpt[z3].mean():.5f} ratio {Lrt[z3].sum()/Lpt[z3].sum():.2f}")
