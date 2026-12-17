"""Light pass 35e: texel noise of the floor, shell, bg and floor-line atlases. Per texel whose four neighbours are
covered: relative residual against their mean, r = (L - mean4) / ((L + mean4) / 2) / sqrt(1 + 1/4); robust sigma
(1.4826 MAD) over texels with L above the 5th percentile. On the raw bake (build/light/raw_<part>.npz, HP_KEEP_RAW) and
on the shipped EXR after the denoiser (build/light/shop_se.<part>.lm.exr), so an older (adaptive) EXR can be measured
the same way. Also the plain masked Gaussian's effective sample count (sigma 1.2): predicted after = raw / sqrt(N_eff).
  <blender python> -I noise35e.py <lightdir> <part> [<part> ...]"""
import os, sys
import numpy as np
import OpenImageIO as oiio
D = sys.argv[1]
REC = np.array([0.2126, 0.7152, 0.0722])


def sig(L, cov):
    sh = lambda a, dy, dx: np.roll(np.roll(a, dy, 0), dx, 1)
    n4 = cov & sh(cov, 1, 0) & sh(cov, -1, 0) & sh(cov, 0, 1) & sh(cov, 0, -1)
    m4 = (sh(L, 1, 0) + sh(L, -1, 0) + sh(L, 0, 1) + sh(L, 0, -1)) / 4
    ok = n4 & (L > 0) & (m4 > 0)
    if not ok.any():
        return None
    ok &= L > np.percentile(L[ok], 5)
    r = (L - m4)[ok] / ((L + m4)[ok] / 2) / np.sqrt(1.25)
    return float(1.4826 * np.median(np.abs(r - np.median(r)))), int(ok.sum())


g = np.exp(-0.5 * (np.arange(-4, 5)[:, None] ** 2 + np.arange(-4, 5)[None, :] ** 2) / 1.2 ** 2)
neff_full = g.sum() ** 2 / (g ** 2).sum()
for part in sys.argv[2:]:
    out = {"part": part}
    rf = os.path.join(D, f"raw_{part}.npz")
    if os.path.exists(rf):
        z = np.load(rf)
        d = z["DIFFUSE"]
        s_ = sig(d[..., :3] @ REC, d[..., 3] > 0.5)
        if s_:
            out["raw_sigma"], out["raw_n"] = round(s_[0], 4), s_[1]
            out["pred_after"] = round(s_[0] / np.sqrt(neff_full), 4)
    ef = os.path.join(D, f"shop_se.{part}.lm.exr")
    if os.path.exists(ef):
        i = oiio.ImageInput.open(ef); sp = i.spec(); a = i.read_image(0, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels); i.close()
        L = a[..., :3] @ REC
        s_ = sig(L, L > 0)
        if s_:
            out["exr_sigma"], out["exr_n"] = round(s_[0], 4), s_[1]
    print(out)
