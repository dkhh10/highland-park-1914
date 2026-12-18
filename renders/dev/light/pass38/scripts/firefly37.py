"""Light pass 37: outlier texels in the raw instance bake (proxy for single-sample fireflies; per-sample data is not
kept). A covered texel is an outlier when its luminance is above K x the median of its covered 8-neighbours on the same
surface (normal dot > 0.9) and above the 5th-percentile light. Reported for all texels and for the env.shop.column rects.
  <blender python> -I firefly37.py <rawdir> <lightmap.json> [K ...]"""
import json, sys
import numpy as np
raw, lmj = sys.argv[1:3]; Ks = [float(k) for k in sys.argv[3:]] or [3.0, 5.0]
D = np.load(f"{raw}/inst_AB_DIFFUSE.npy"); N = np.load(f"{raw}/inst_AB_NORMAL.npy") * 2 - 1
H, W = D.shape[:2]
L = (D[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)); cov = D[..., 3] > 0.5
nb = []
for dy in (-1, 0, 1):
    for dx in (-1, 0, 1):
        if dy == 0 and dx == 0:
            continue
        sh = lambda a: np.roll(np.roll(a, dy, 0), dx, 1)
        ok = sh(cov) & ((sh(N) * N).sum(-1) > 0.9)
        nb.append(np.where(ok, sh(L), np.nan))
nb = np.stack(nb)
med = np.nanmedian(nb, 0); cnt = np.sum(~np.isnan(nb), 0)
base = cov & (cnt >= 3) & np.isfinite(med) & (L > np.percentile(L[cov], 5))
m = json.load(open(lmj))
colmask = np.zeros((H, W), bool)
for st in m["instances"]["env.shop.column"]["lightmapST"]:
    x0, x1 = int(round(st[2] * W)), int(round((st[2] + st[0]) * W)); y0, y1 = int(round(st[3] * H)), int(round((st[3] + st[1]) * H))
    colmask[H - y1:H - y0, x0:x1] = True  # raw arrays are bottom-up
for K in Ks:
    o = base & (L > K * med)
    oc = o & colmask
    print(f"K {K}: all {o.sum()} of {base.sum()} ({100 * o.sum() / base.sum():.2f} %), light share {L[o].sum() / L[base].sum():.3f}; "
          f"columns {oc.sum()} of {(base & colmask).sum()} ({100 * oc.sum() / max(1, (base & colmask).sum()):.2f} %), light share {L[oc].sum() / max(1e-12, L[base & colmask].sum()):.3f}")
