"""bbox (fractions) of an asset's pixels by rect code. <py> assetbox.py <lmdir> <lightmap.json> VIEW KEY ASSET"""
import json, sys, os
import numpy as np
import OpenImageIO as oiio
LMD, LMJ, v, k, A = sys.argv[1:6]
meta = json.load(open(LMJ)); W, H = meta["atlases"]["inst"]["px"]
keys = {(round(st[2] * W), round(st[3] * H)) for st in meta["instances"][A]["lightmapST"]}
i = oiio.ImageInput.open(os.path.join(LMD, f"{v}_rect_{k}.png")); s = i.spec(); c = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3].astype(int); i.close()
x = c[..., 0] + 256 * (c[..., 2] & 15); y = c[..., 1] + 256 * (c[..., 2] >> 4)
m = np.zeros(x.shape, bool)
for kx, ky in keys: m |= (x == kx) & (y == ky)
ys, xs = np.nonzero(m)
print(A, m.sum(), "box", xs.min() / s.width, ys.min() / s.height, (xs.max() + 1) / s.width, (ys.max() + 1) / s.height)
