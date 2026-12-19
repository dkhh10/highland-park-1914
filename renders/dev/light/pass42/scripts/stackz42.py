"""Light pass 42 task 1: wheel band RT/PT by height (PT position Z, ft) and by the wheel normal's plan azimuth.
  <blender python> -I stackz42.py <ptdir> VIEW <rtdir>[,<rtdir>...]"""
import json, os, re, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
A = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0], "cmp37.py", "exec"))
PTD, view, RTS = A[0], A[1], A[2].split(",")
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
idf = [f for f in os.listdir(PTD) if f.startswith("idmap_") and view in f.replace(".json", "").split("_")]
idm = json.load(open(os.path.join(PTD, idf[0])))
h, w = day["Combined_R"].shape
oi = np.rint(day["Object Index_X"]).astype(int); mi = np.rint(day["Material Index_X"]).astype(int)
racks = [v for k, v in idm["object"].items() if "flywheel_racks" in k]
loose = [v for k, v in idm["object"].items() if "r004_stacks" in k]
irons = [v for k, v in idm["material"].items() if re.fullmatch(r"mat\.(mach\.)?cast_iron_machined(\.\d+)?", k)]
wheels = (np.isin(oi, racks) & np.isin(mi, irons)) | np.isin(oi, loose)
g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
P = gx("Position"); N = gx("Normal"); pt = g3("Combined") @ ORTHO
Z = P[..., 2] / 0.3048; az = np.degrees(np.arctan2(N[..., 1], N[..., 0])) % 360
rts = []
for d in RTS:
    ex = json.load(open(os.path.join(d, f"{view}.json")))["exposure"]
    rts.append((os.path.basename(d.rstrip("/")), down(inv(load_png(os.path.join(d, f"{view}_bare_f0.png")), ex)[0], h, w) @ ORTHO))
print(f"{view}: wheels {int(wheels.sum())} px; camera at {day['cam'] / 0.3048} ft")
for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 8)):
    m = wheels & (Z >= a) & (Z < b)
    if m.sum() < 30: continue
    print(f"  Z {a}-{b} ft n {int(m.sum()):5d} PT {pt[m].mean():.5f} " + " ".join(f"{n} {r[m].mean() / pt[m].mean():.2f}" for n, r in rts))
side = wheels & (np.abs(N[..., 2]) < 0.3)
for a in range(0, 360, 45):
    m = side & (((az - a + 22.5) % 360) < 45)
    if m.sum() < 30: continue
    print(f"  normal az {a:3d} (0 = +X east, 90 = +Y north) n {int(m.sum()):5d} PT {pt[m].mean():.5f} " + " ".join(f"{n} {r[m].mean() / pt[m].mean():.2f}" for n, r in rts))
