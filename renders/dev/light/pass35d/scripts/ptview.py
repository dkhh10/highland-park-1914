"""Light pass 35d: a path trace (pt34/pt35d npz) printed through cmp34's photo chain (shadow-percentile rule, no flash),
plus a false-colour key of the scene: world Z and facing. <blender python> -I ptview.py <pt.npz> <view> <out.png>"""
import os, sys
import numpy as np
import OpenImageIO as oiio
src = open(os.path.join(os.getcwd(), "renders/dev/light/pass34/scripts/cmp34.py")).read()
src = src[: src.index("res = {}")]
npz, view, outp = sys.argv[1:4]
sys.argv = ["cmp34", "", "", "", ""]
G = {"__name__": "cmp34lib"}
exec(compile(src, "cmp34.py", "exec"), G)
d = np.load(npz)
rgb = np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(np.float64)
v, info = G["photo"](rgb, view, 0.0)
print(info)
img = (np.clip(v, 0, 1) * 255).astype(np.uint8)
o = oiio.ImageOutput.create(outp); o.open(outp, oiio.ImageSpec(img.shape[1], img.shape[0], 1, "uint8")); o.write_image(np.ascontiguousarray(img[..., None])); o.close()
