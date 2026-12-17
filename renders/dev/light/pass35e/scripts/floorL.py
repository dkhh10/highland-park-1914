"""Light pass 35d item 4: the baked floor light of the runtime (lmdiag35d L_auto, E/pi) against the path trace's diffuse
light (Diffuse Direct + Indirect, Rec.709) on the floor bands of cmp34 (material index 1, z < 0.15 m; near 2-6 m, mid
6-15 m, far 15-40 m), for one or more path traces of the same view (e.g. the full scene and the floor bake's scene).
  <blender python> -I floorL.py <lmdir> <view> <ptdir:label> [...]"""
import os, sys
import numpy as np
import OpenImageIO as oiio


def _full(a):
    """Light pass 35e: only fully covered debug pixels: b == 255 (b > 127 let MSAA-blended edge pixels in, D-mat-ceiling-albedo
    item 3) and no 4-neighbour whose high code byte differs by more than 6 (log2 0.56; an edge between two lit surfaces blends the
    log codes too)."""
    r = a[..., 0].astype(float)
    ok = a[..., 2] >= 254.5
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok &= np.abs(np.roll(np.roll(r, dy, 0), dx, 1) - r) <= 6
    return ok

lmd, view = sys.argv[1:3]
REC = np.array([0.2126, 0.7152, 0.0722])


def decode(png):
    i = oiio.ImageInput.open(png); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "uint8").reshape(sp.height, sp.width, sp.nchannels)[..., :3].astype(float); i.close()
    tt = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(_full(a), 2.0 ** (tt * 24 - 20), np.nan)


Lr0 = decode(os.path.join(lmd, f"{view}_L_auto.png"))
for arg in sys.argv[3:]:
    ptd, lab = arg.split(":")
    d = np.load(os.path.join(ptd, f"pt_{view}_day.npz"))
    g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(float)
    Lpt = (g3("Diffuse Direct") + g3("Diffuse Indirect")) @ REC
    P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    valid = np.abs(P).sum(-1) > 1e-6
    floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & valid
    dist = np.linalg.norm(P - d["cam"], axis=-1)
    h, w = Lpt.shape
    H, W = Lr0.shape
    Lr = Lr0[((np.arange(h) + .5) * H / h).astype(int)][:, ((np.arange(w) + .5) * W / w).astype(int)]
    out = []
    for nm, a, b in (("near", 2, 6), ("mid", 6, 15), ("far", 15, 40)):
        m = floor & (dist >= a) & (dist < b) & np.isfinite(Lr)
        out.append(f"{nm} {Lr[m].sum() / Lpt[m].sum():.2f} (n {int(m.sum())})" if m.any() else f"{nm} -")
    print(f"{view} vs {lab:10s} baked floor L / PT diffuse light: " + "  ".join(out))
    if lab == "floorscene":
        np.save(os.path.join(ptd, f"floorratio_{view}.npy"), np.where(floor & np.isfinite(Lr), Lr / np.maximum(Lpt, 1e-9), np.nan))
