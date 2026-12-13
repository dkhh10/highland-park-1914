# Bake 17 emptied-station test: runtime / path trace around a station whose man was taken away
# (what-if staffing 0) while the line probes still carry his proxy, against the same camera with
# the man present. Pixels by plan distance from the emptied spot (PT position pass), men and
# non-men separately; radii 0.5, 1, 1.5, 2.5 m.
#   python build/bake17/empty_station.py CAM RT PT X_ft Y_ft
import json, sys
import numpy as np
cam, rt, pv, Xf, Yf = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5])
FT = 0.3048
L = lambda a: 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
def load(D):
    m = json.load(open(f"{D}/{cam}_pt_{pv}.json"))
    W, H = m["width"], m["height"]
    f = lambda n, c: np.fromfile(f"{D}/{n}", np.float32).reshape(H, W, c)
    r = f(f"{cam}_{rt}.f32", 3)
    p = f(f"{cam}_pt_{pv}.Combined.f32", 3)
    o = np.round(f(f"{cam}_pt_{pv}.ObjectIndex.f32", 1)[..., 0])
    ps = f(f"{cam}_pt_{pv}.Position.f32", 3)
    return L(r), L(p), o, ps
out = {}
for tag, D in (("man present", "build/bake17"), ("station emptied", "build/bake17/empty")):
    r, p, o, ps = load(D)
    d = np.hypot(ps[..., 0] - Xf * FT, ps[..., 1] - Yf * FT)
    ok = np.isfinite(r) & (p > 0) & (ps[..., 2] < 2.0) & (o != 0) & (p < 0.1)  # below 2 m, no class 0, no emitting pixels (a class-7 emitter of PT radiance 1.3 sits within 1 m)
    row = {}
    for R in (0.5, 1.0, 1.5, 2.5):
        for grp, g in (("surfaces", o < 1000), ("men", o >= 1000)):
            s = ok & g & (d <= R)
            if s.sum() > 50:
                row[f"{grp} <= {R} m"] = (round(float(r[s].mean() / p[s].mean()), 3), int(s.sum()))
    out[tag] = row
    print(tag)
    for k, v in row.items():
        print(f"  {k:18s} ratio {v[0]:.3f}  n {v[1]}")
json.dump(out, open(f"build/bake17/empty/{cam}_empty_station_{rt}.json", "w"), indent=1)
