"""Light pass 35e: floor-line atlas / floor atlas sampled (bilinear, EXR) at the plant points of a path trace's floor
bands (cmp34 masks: material index 1, z < 0.15 m, near 2-6 m, mid 6-15 m), and the path trace's own full-scene /
floor-scene diffuse light on the same pixels.  <blender python> -I flatpt.py <lightdir> <ptfull dir> <ptfloor dir> <view> <state>"""
import json, os, sys
import numpy as np
import OpenImageIO as oiio
LD, PF, PS, view, st = sys.argv[1:6]
REC = np.array([0.2126, 0.7152, 0.0722]); FT = 0.3048
A = json.load(open("world/lighting/shop_se.json"))["bakeSettings"]["atlases"]
def rd(f):
    i = oiio.ImageInput.open(f); sp = i.spec(); a = i.read_image(0, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels); i.close(); return a
def sampler(img, X0, X1, Y0, Y1):
    H, W = img.shape[:2]; Lm = img[..., :3] @ REC
    def f(X, Y):
        u = (X - X0) / (X1 - X0) * W - 0.5; v = (Y1 - Y) / (Y1 - Y0) * H - 0.5
        x0 = np.clip(np.floor(u).astype(int), 0, W - 2); y0 = np.clip(np.floor(v).astype(int), 0, H - 2); fx = np.clip(u - x0, 0, 1); fy = np.clip(v - y0, 0, 1)
        return (1 - fy) * ((1 - fx) * Lm[y0, x0] + fx * Lm[y0, x0 + 1]) + fy * ((1 - fx) * Lm[y0 + 1, x0] + fx * Lm[y0 + 1, x0 + 1])
    return f
F = sampler(rd(os.path.join(LD, "shop_se.floor.lm.exr")), *A["floor"]["X_ft"], *A["floor"]["Y_ft"])
G = sampler(rd(os.path.join(LD, f"shop_se.floorLine_{st}.lm.exr")), *A["floorLine"]["X_ft"], *A["floorLine"]["Y_ft"])
d = np.load(os.path.join(PF, f"pt_{view}_day.npz")); s = np.load(os.path.join(PS, f"pt_{view}_day.npz"))
P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
valid = np.abs(P).sum(-1) > 1e-6
floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & valid
dist = np.linalg.norm(P - d["cam"], axis=-1)
g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(float)
Lf = (g3(d, "Diffuse Direct") + g3(d, "Diffuse Indirect")) @ REC; Ls = (g3(s, "Diffuse Direct") + g3(s, "Diffuse Indirect")) @ REC
X, Y = P[..., 0] / FT, P[..., 1] / FT
for nm, a, b in (("near", 2, 6), ("mid", 6, 15)):
    m = floor & (dist >= a) & (dist < b)
    print(f"{view} {st} {nm}: n {int(m.sum())}, X {X[m].min():.0f}-{X[m].max():.0f} Y {Y[m].min():.0f}-{Y[m].max():.0f} ft; floorLine/floor atlas {G(X[m], Y[m]).sum() / F(X[m], Y[m]).sum():.3f}; PT full/floor-scene {Lf[m].sum() / Ls[m].sum():.3f}; floor atlas/PT floor-scene {F(X[m], Y[m]).sum() / Ls[m].sum():.3f}; floorLine/PT full {G(X[m], Y[m]).sum() / Lf[m].sum():.3f}")
