"""Light pass 35c: log2(runtime baked L / path-trace diffuse light) as a picture (blue -2 .. red +2), beside the
path trace (ortho luminance, log tone) and the runtime baked L. <blender python> -I ratioimg.py <ptdir> <lmdir> VIEW KEY out.png [x0 y0 x1 y1 crop fractions]"""
import sys, os
import numpy as np
import OpenImageIO as oiio
PTD, LMD, view, key, outp = sys.argv[1:6]
crop = [float(v) for v in sys.argv[6:10]] if len(sys.argv) > 9 else [0, 0, 1, 1]
d = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
REC = np.array([0.2126, 0.7152, 0.0722])
Lpt = sum(np.stack([d[f"Diffuse {q}_R"], d[f"Diffuse {q}_G"], d[f"Diffuse {q}_B"]], -1).astype(np.float64) for q in ("Direct", "Indirect")) @ REC
r = np.load(os.path.join(LMD, f"{view}_ratio_{key}.npy"))
Lrt = r * Lpt
h, w = r.shape
def tone(L):
    v = np.clip((np.log2(np.maximum(L, 1e-6)) + 12) / 10, 0, 1)
    return np.stack([v, v, v], -1)
lr = np.clip(np.log2(r) / 2, -1, 1)
col = np.stack([np.clip(lr, 0, 1), 1 - np.abs(lr), np.clip(-lr, 0, 1)], -1) * 0.9 + 0.1
col[~np.isfinite(r)] = 0
x0, y0, x1, y1 = int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)
panels = [tone(Lpt), tone(np.where(np.isfinite(Lrt), Lrt, 0)), col]
img = np.concatenate([p[y0:y1, x0:x1] for p in panels], 0)
img = np.nan_to_num(img)
rep = max(1, int(1280 / (x1 - x0)))
img = np.repeat(np.repeat(img, rep, 0), rep, 1)
o = oiio.ImageOutput.create(outp); s = oiio.ImageSpec(img.shape[1], img.shape[0], 3, "uint8"); o.open(outp, s); o.write_image((img * 255).astype(np.uint8)); o.close()
print(outp, img.shape)
