"""Light pass 35e: R004 flywheel-stack crop, path trace (Combined, 128 spp, 2 x 2 box filter) beside runtime colour
captures (cmp34 inversion), each scaled to the same mean over the crop, shown with gamma 1/2.2. <bpy> -I stackfig.py <ptdir> <out.png> <rtdir:label> ..."""
import os, sys, json
import numpy as np
import OpenImageIO as oiio
sys.argv, ARGS = [sys.argv[0], sys.argv[1], "/nonexistent", "/nonexistent", "/dev/null", "R004"], sys.argv
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../pass34/scripts/cmp34.py")).read().split("\nres = {}")[0])
d = np.load(os.path.join(ARGS[1], "pt_R004_day.npz"))
pt = np.stack([d["Combined_R"], d["Combined_G"], d["Combined_B"]], -1).astype(float) @ ORTHO
k = np.ones((2, 2)) / 4
pt = sum(np.roll(np.roll(pt, i, 0), j, 1) * 0.25 for i in (0, 1) for j in (0, 1))
h, w = pt.shape
ys, xs = slice(int(.28 * h), int(.78 * h)), slice(int(.60 * w), int(.92 * w))
pans = [pt[ys, xs]]
for s in ARGS[3:]:
    rtd, lab = s.split(":")
    rj = json.load(open(os.path.join(rtd, "R004.json")))
    lin, _ = inv(load_png(os.path.join(rtd, "R004_bare_f0.png")), rj["exposure"])
    pans.append(down(lin, h, w)[ys, xs] @ ORTHO)
out = []
for p in pans:
    p = np.nan_to_num(p, nan=0.0, posinf=0.0); v = np.clip(p / max(np.median(p), 1e-12) * 0.2, 0, 1) ** (1 / 2.2)
    out.append(np.pad(v, ((0, 0), (0, 3)), constant_values=1))
img = np.concatenate(out, 1)
img = np.ascontiguousarray(np.repeat(np.repeat(img, 2, 0), 2, 1))
img = np.repeat(img[..., None], 3, -1)  # 3 channels: this OIIO build writes a 2-D array scrambled
o = oiio.ImageOutput.create(ARGS[2]); o.open(ARGS[2], oiio.ImageSpec(img.shape[1], img.shape[0], 3, "uint8")); o.write_image(np.ascontiguousarray((img * 255).round().astype(np.uint8))); o.close()
print("panels: path trace, " + ", ".join(s.split(":")[1] for s in ARGS[3:]))
