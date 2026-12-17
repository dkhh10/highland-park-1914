"""Light pass 35d: on the ceiling band (path-trace z > 3 m) of a view, split runtime/path-trace diffuse into light and
albedo: runtime diffuse radiance (rt35d bare_f0_nospec, inverted as cmp34) / runtime baked light (lmdiag35d L_auto,
E/pi) = runtime effective albedo; path trace Diffuse Color pass = path-trace albedo (grime from its AO node);
light ratio = runtime L / path-trace (Diffuse Direct + Indirect). Rec.709 luminance, sums over pixels where all are
present.  <blender python> -I albedo_split.py <ptdir> <view> <rtdir>:<lmdir>:<label> [...]"""
import json, os, sys
import numpy as np
args = sys.argv; sys.argv = args[:1] + ["", "", "", ""]
G = {"__name__": "cmp34lib"}
exec(compile(open("renders/dev/light/pass34/scripts/cmp34.py").read().split("\nres = {}\n")[0], "cmp34", "exec"), G)
import OpenImageIO as oiio
ptd, view = args[1:3]
REC = np.array([0.2126, 0.7152, 0.0722])
d = np.load(os.path.join(ptd, f"pt_{view}_day.npz"))
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(float)
Lpt = (g3("Diffuse Direct") + g3("Diffuse Indirect")) @ REC
Apt = g3("Diffuse Color") @ REC
z = d["Position_Z"]; P = np.stack([d["Position_X"], d["Position_Y"], z], -1)
m = (np.abs(P).sum(-1) > 1e-6) & (z > 3.0)
h, w = z.shape


def decode(png):
    i = oiio.ImageInput.open(png); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "uint8").reshape(sp.height, sp.width, sp.nchannels)[..., :3].astype(float); i.close()
    tt = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(a[..., 2] > 127, 2.0 ** (tt * 24 - 20), np.nan)


for arg in args[3:]:
    rtd, lmd, lab = arg.split(":")
    ex = json.load(open(os.path.join(rtd, f"{view}.json")))["exposure"]
    dif = G["down"](G["inv"](G["load_png"](os.path.join(rtd, f"{view}_bare_f0_nospec.png")), ex)[0], h, w) @ REC
    Lr = decode(os.path.join(lmd, f"{view}_L_auto.png"))
    H, W = Lr.shape; ys = ((np.arange(h) + .5) * H / h).astype(int); xs = ((np.arange(w) + .5) * W / w).astype(int)
    Lr = Lr[ys][:, xs]
    k = m & np.isfinite(Lr) & (Lr > 0) & (Lpt > 0)
    print(f"{view} {lab:5s} n {int(k.sum())}: diffuse RT/PT {dif[k].sum() / (Apt[k] * Lpt[k]).sum():.2f} | light RT/PT {Lr[k].sum() / Lpt[k].sum():.2f} | "
          f"effective albedo RT {dif[k].sum() / Lr[k].sum():.3f} PT {(Apt[k] * Lpt[k]).sum() / Lpt[k].sum():.3f} (light-weighted)")
