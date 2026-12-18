"""Light pass 35e: along image rows of the walk-distance sash view (lmdiag captures: L_auto = decoded baked light,
UV_auto = instance-atlas texel, rect_auto = rect code), list the atlas texels the pier pixels read, with the runtime L,
and, when a raw diagnostic bake (diag_inst.sh: inst_AB_<kind>.npy, row 0 = bottom) is given, the raw texel's coverage,
diffuse light, world position and normal.
  <blender python> -I sashprof.py <lmdir> <view> <rows,comma> [<rawdir>]"""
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

lmd, view, rows = sys.argv[1:4]
raw = sys.argv[4] if len(sys.argv) > 4 else None
def rd(f):
    i = oiio.ImageInput.open(f); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "uint8").reshape(sp.height, sp.width, sp.nchannels)[..., :3].astype(np.int64); i.close()
    return a
Lc = rd(os.path.join(lmd, f"{view}_L_auto.png")); U = rd(os.path.join(lmd, f"{view}_UV_auto.png")); R = rd(os.path.join(lmd, f"{view}_rect_auto.png"))
tt = (Lc[..., 0] + Lc[..., 1] / 255.0) / 255.0
L = np.where(_full(Lc), 2.0 ** (tt * 24 - 20), np.nan)
ux = U[..., 0] + 256 * (U[..., 2] % 16); uy = U[..., 1] + 256 * (U[..., 2] // 16)
rx = R[..., 0] + 256 * (R[..., 2] % 16); ry = R[..., 1] + 256 * (R[..., 2] // 16)
REC = np.array([0.2126, 0.7152, 0.0722])
if raw:
    D = np.load(os.path.join(raw, "inst_AB_DIFFUSE.npy"), mmap_mode="r"); P = np.load(os.path.join(raw, "inst_AB_POSITION.npy"), mmap_mode="r")
    N = np.load(os.path.join(raw, "inst_AB_NORMAL.npy"), mmap_mode="r"); H = D.shape[0]
for r in [int(v) for v in rows.split(",")]:
    print(f"--- row {r}")
    prev = None
    for x in range(L.shape[1]):
        key = (ux[r, x], uy[r, x])
        if key == prev:
            continue
        prev = key
        s = f"x {x:4d} rect ({rx[r, x]},{ry[r, x]}) texel ({ux[r, x]},{uy[r, x]}) L {L[r, x]:.3e}"
        if raw:
            by = H - 1 - uy[r, x]
            d = D[by, ux[r, x]]
            s += f" | raw cov {d[3]:.0f} L {d[:3] @ REC:.3e} P ({P[by, ux[r, x], 0]:.3f},{P[by, ux[r, x], 1]:.3f},{P[by, ux[r, x], 2]:.3f}) N ({N[by, ux[r, x], 0] * 2 - 1:.2f},{N[by, ux[r, x], 1] * 2 - 1:.2f},{N[by, ux[r, x], 2] * 2 - 1:.2f})"
        print(s)
