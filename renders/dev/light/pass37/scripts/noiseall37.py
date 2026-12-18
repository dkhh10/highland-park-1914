"""Light pass 37: whole-atlas texel noise of a shipped lightmap webp (noise35e's residual against the four neighbours,
robust sigma 1.4826 MAD, texels whose four neighbours are lit, L above the 5th percentile).
  <blender python> -I noiseall37.py <atlas.webp> [...]"""
import sys
import numpy as np
import OpenImageIO as oiio
for f in sys.argv[1:]:
    i = oiio.ImageInput.open(f); s = i.spec(); A = i.read_image(0, 0, 0, s.nchannels, "float").reshape(s.height, s.width, s.nchannels); i.close()
    L = (A[..., :3] ** 2.2) @ np.array([0.2126, 0.7152, 0.0722])
    nb = [np.roll(np.roll(L, dy, 0), dx, 1) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    ok = (L > 0) & np.all([n > 0 for n in nb], 0)
    m4 = np.mean(nb, 0)
    ok &= L > np.percentile(L[ok], 5)
    r = (L - m4) / ((L + m4) / 2) / np.sqrt(1.25)
    rr = r[ok]
    print(f"{f}: texels {ok.sum()}, robust sigma {1.4826 * np.median(np.abs(rr - np.median(rr))):.4f}")
