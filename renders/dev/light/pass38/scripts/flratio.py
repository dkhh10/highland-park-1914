"""Light pass 35e: the per-state floor-line atlas (build/light/shop_se.floorLine_<S>.lm.exr) against the floor atlas
(shop_se.floor.lm.exr) resampled to the same plant points: L ratio over the rect, by distance from the rect edge
(the seam the runtime draws at the rect border), and at the cmp34 near-floor points of R111, R001, W02, R004 (plant
X, Y ranges from the path trace's own floor pixels).  <blender python> -I flratio.py <lightdir> A [B]"""
import json, os, sys
import numpy as np
import OpenImageIO as oiio
D = sys.argv[1]
REC = np.array([0.2126, 0.7152, 0.0722])
BS = json.load(open("world/lighting/shop_se.json"))["bakeSettings"]["atlases"]
def rd(f):
    i = oiio.ImageInput.open(f); sp = i.spec(); a = i.read_image(0, 0, 0, sp.nchannels, "float").reshape(sp.height, sp.width, sp.nchannels); i.close(); return a
fl = BS["floor"]; F = rd(os.path.join(D, "shop_se.floor.lm.exr"))
fx0, fx1 = fl["X_ft"]; fy0, fy1 = fl["Y_ft"]; FH, FW = F.shape[:2]
def floor_at(X, Y, ch):
    u = (X - fx0) / (fx1 - fx0) * FW - 0.5; v = (fy1 - Y) / (fy1 - fy0) * FH - 0.5     # EXR rows top = north
    x0 = np.clip(np.floor(u).astype(int), 0, FW - 2); y0 = np.clip(np.floor(v).astype(int), 0, FH - 2); fx = u - x0; fy = v - y0
    g = lambda yy, xx: F[yy, xx][..., ch] if ch == 3 else F[yy, xx][..., :3] @ REC
    return (1 - fy) * ((1 - fx) * g(y0, x0) + fx * g(y0, x0 + 1)) + fy * ((1 - fx) * g(y0 + 1, x0) + fx * g(y0 + 1, x0 + 1))
r = BS["floorLine"]; X0, X1 = r["X_ft"]; Y0, Y1 = r["Y_ft"]
for st in sys.argv[2:]:
    A = rd(os.path.join(D, f"shop_se.floorLine_{st}.lm.exr")); H, W = A.shape[:2]
    X = X0 + (np.arange(W) + 0.5) / W * (X1 - X0); Y = Y1 - (np.arange(H) + 0.5) / H * (Y1 - Y0)
    XX, YY = np.meshgrid(X, Y)
    La = A[..., :3] @ REC; Lf = floor_at(XX, YY, None)
    ok = (La > 1e-7) & (Lf > 1e-7)
    edge = np.minimum.reduce([XX - X0, X1 - XX, YY - Y0, Y1 - YY])
    print(f"state {st}: floorLine / floor L over the rect: sum ratio {La[ok].sum() / Lf[ok].sum():.3f}, median {np.median(La[ok] / Lf[ok]):.3f}; AO {A[..., 3][ok].mean():.3f} vs floor {floor_at(XX, YY, 3)[ok].mean():.3f}")
    for lo, hi in ((0, 1), (1, 3), (3, 6), (6, 12), (12, 99)):
        m = ok & (edge >= lo) & (edge < hi)
        print(f"   {lo:2d}-{hi:2d} ft from the rect edge: ratio {La[m].sum() / Lf[m].sum():.3f} (median {np.median(La[m] / Lf[m]):.3f})")
    for v, (xa, xb, ya, yb) in {"R111": (567, 579, 136, 151), "R001": (536, 547, 148, 160), "W02": (550, 563, 144, 158), "R004": (590, 591, 143, 157)}.items():
        m = ok & (XX >= xa) & (XX <= xb) & (YY >= ya) & (YY <= yb)
        print(f"   near floor box of {v}: ratio {La[m].sum() / Lf[m].sum():.3f}")
