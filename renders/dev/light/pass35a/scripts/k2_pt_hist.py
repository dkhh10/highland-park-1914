"""K2: per-pixel PT/analytic flash on the capsule band (k2_pt.py masks): histogram, by height and lateral side, and an
image (PT flash E/pi | analytic | ratio) of the capsule's box.  <blender python> -I k2_pt_hist.py build/p35a/pt_man build/p35a/k2"""
import json, os, sys
import numpy as np
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "k2_pt.py")).read().split("k2 = json.load")[0]
sys.argv = sys.argv[:3]; exec(src)
r = (E_pt / np.maximum(E_an, 1e-9))[band]
print("ratio PT/analytic per pixel: p10 %.2f p25 %.2f p50 %.2f p75 %.2f p90 %.2f; share < 0.3: %.2f; share 0.7-1.3: %.2f" % (*np.percentile(r, [10, 25, 50, 75, 90]), (r < 0.3).mean(), ((r > 0.7) & (r < 1.3)).mean()))
z = P[..., 2][band]
for a, b in ((1.0, 1.1), (1.1, 1.2), (1.2, 1.3), (1.3, 1.4), (1.4, 1.5)):
    m = (z >= a) & (z < b); print(f"  z {a:.1f}-{b:.1f}: n {m.sum():5d} PT {E_pt[band][m].mean():.3f} analytic {E_an[band][m].mean():.3f} ratio {E_pt[band][m].mean() / E_an[band][m].mean():.2f}")
ys, xs = np.nonzero(band); print("capsule band box px", xs.min(), xs.max(), ys.min(), ys.max(), "of", band.shape[::-1])
xm = np.median(xs)
for nm, m in (("left half (screen)", xs < xm), ("right half", xs >= xm)):
    print(f"  {nm}: PT {E_pt[ys[m], xs[m]].mean():.3f} analytic {E_an[ys[m], xs[m]].mean():.3f} ratio {E_pt[ys[m], xs[m]].mean() / E_an[ys[m], xs[m]].mean():.2f}")
