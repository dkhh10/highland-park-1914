"""Light pass 42 task 2: lower half of a view, path trace | runtime sets, linear on one scale (PT p99 of the region =
white), sRGB, 2x. <blender python> -I floorcrop42.py <ptdir> VIEW <out.jpg> <rtdir>[,<rtdir>...]"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
A = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0], "cmp37.py", "exec"))
PTD, view, out, RTS = A[0], A[1], A[2], A[3].split(",")
d = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
h, w = d["Combined_R"].shape
pt = np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(np.float64)
ims = [pt]
for r in RTS:
    ex = json.load(open(os.path.join(r, f"{view}.json")))["exposure"]
    ims.append(down(inv(load_png(os.path.join(r, f"{view}_bare_f0.png")), ex)[0], h, w))
y0 = int(h * 0.5)
sc = np.percentile(pt[y0:] @ ORTHO, 99)
t = [np.repeat(np.repeat(srgb_enc(np.clip(a[y0:] / sc, 0, 1)), 2, 0), 2, 1) for a in ims]
gap = np.ones((t[0].shape[0], 8, 3))
im = np.concatenate(sum([[x, gap] for x in t], [])[:-1], 1)
im = (im * 255).astype(np.uint8)
b = oiio.ImageBuf(oiio.ImageSpec(im.shape[1], im.shape[0], 3, "uint8"))
b.set_pixels(oiio.ROI(), np.ascontiguousarray(im))
b.specmod().attribute("CompressionQuality", 88)
b.write(out)
print(out, im.shape)
