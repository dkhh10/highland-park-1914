"""Light pass 35e: new / old atlas EXR (build/light/shop_se.<part>.lm.exr), luminance, on texels lit in both:
mean ratio, median, p5 / p95, and the ratio by brightness quartile of the old.  <blender python> -I exrratio.py <old dir> <new dir> part..."""
import os, sys
import numpy as np
import OpenImageIO as oiio
REC = np.array([0.2126, 0.7152, 0.0722])
def rd(f):
    i = oiio.ImageInput.open(f); sp = i.spec(); a = i.read_image(0, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels); i.close(); return a
for p in sys.argv[3:]:
    a, b = rd(os.path.join(sys.argv[1], f"shop_se.{p}.lm.exr")), rd(os.path.join(sys.argv[2], f"shop_se.{p}.lm.exr"))
    La, Lb = a[..., :3] @ REC, b[..., :3] @ REC
    ok = (La > 1e-6) & (Lb > 1e-6)
    r = Lb[ok] / La[ok]
    q = np.percentile(La[ok], [25, 50, 75])
    by = [float(np.median(r[(La[ok] > lo) & (La[ok] <= hi)])) for lo, hi in zip([0, *q], [*q, np.inf])]
    print(p, f"sum ratio {Lb[ok].sum() / La[ok].sum():.4f} median {np.median(r):.4f} p5 {np.percentile(r, 5):.3f} p95 {np.percentile(r, 95):.3f} by old-brightness quartile {[round(x, 4) for x in by]}; AO mean {a[..., 3][ok].mean():.4f} -> {b[..., 3][ok].mean():.4f}")
