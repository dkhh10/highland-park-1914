"""Light pass 35e: the switch test's decoded baked-light captures (switch35e.ts): on the floor pixels inside the line
rect (pixels whose L differs between the fresh A and the first B by more than 2 %, i.e. where the states' line
hardware matters), the switched A against the fresh A and the switched-back B against the first B.
  <blender python> -I cmp_switch.py <dir>"""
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

D = sys.argv[1]
def L(n):
    i = oiio.ImageInput.open(os.path.join(D, f"{n}.png")); sp = i.spec()
    a = i.read_image(0, 0, 0, sp.nchannels, "uint8").reshape(sp.height, sp.width, sp.nchannels)[..., :3].astype(float); i.close()
    t = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(_full(a), 2.0 ** (t * 24 - 20), np.nan)
B0, A1, B2, AF = L("B_first"), L("A_switched"), L("B_back"), L("A_fresh")
ok = np.isfinite(B0) & np.isfinite(AF) & np.isfinite(A1) & np.isfinite(B2)
H = B0.shape[0]
low = np.zeros_like(ok); low[H // 2:] = True        # lower half: the near floor
# the floor: lower half, and pixels that keep their value between the two B captures within 5 % (the sim's units
# move between captures; they are not baked and are not the floor)
stable = ok & low & (np.abs(np.log(B2 / B0)) < np.log(1.05))
diff = stable & (np.abs(np.log(AF / B0)) > np.log(1.02))
print(f"lower half: {int((ok & low).sum())} drawn px, {int(stable.sum())} stable between the B captures; A and B differ by > 2 % on {int(diff.sum())}")
r = A1[ok & low] / AF[ok & low]
print(f"all drawn lower-half px, A switched / A fresh: share within 1 % {np.mean(np.abs(r - 1) < 0.01):.3f}")
for nm, a, b in (("A switched / A fresh", A1, AF), ("B back / B first", B2, B0), ("A fresh / B first", AF, B0)):
    r = a[diff] / b[diff]
    print(f"{nm}: median {np.median(r):.4f}  p1 {np.percentile(r, 1):.4f}  p99 {np.percentile(r, 99):.4f}  share within 1 % {np.mean(np.abs(r - 1) < 0.01):.3f}")
