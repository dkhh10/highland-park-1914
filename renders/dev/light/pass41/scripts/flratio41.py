"""Light pass 41: floor-line bake over floor bake (Rec.709 luminance) on the floor-line rect, by plan Y and X; and the
floor-line AO against the floor AO. <blender python> -I flratio41.py"""
import json, os
import numpy as np
import OpenImageIO as oiio
ROOT = os.getcwd()
M = json.load(open(os.path.join(ROOT, "assets/light/shop_se.lightmap.json")))
def load(f):
    i = oiio.ImageInput.open(os.path.join(ROOT, f)); s = i.spec()
    a = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels).astype(np.float64) / 255; i.close(); return a
fa = M["atlases"]["floor"]; F = load(fa["file"]); fp = fa["planar"]
W = np.array([0.2126, 0.7152, 0.0722])
for st in ("A", "B"):
    la = M["atlases"][f"floorLine_{st}"]; Lt = load(la["file"]); lp = la["planar"]
    h, w = Lt.shape[:2]
    # texel centres of the floor-line atlas in plan ft; image row 0 = north (Y max) as the floor atlas (flipY true)
    X = lp["X0_ft"] + (np.arange(w) + 0.5) / w * lp["W_ft"]
    Y = lp["Y0_ft"] + (1 - (np.arange(h) + 0.5) / h) * lp["H_ft"]
    XX, YY = np.meshgrid(X, Y)
    fh, fw = F.shape[:2]
    u = (XX - fp["X0_ft"]) / fp["W_ft"] * fw - 0.5; v = (1 - (YY - fp["Y0_ft"]) / fp["H_ft"]) * fh - 0.5
    x0 = np.floor(u).astype(int); y0 = np.floor(v).astype(int); tx = u - x0; ty = v - y0
    g = lambda yy, xx: F[np.clip(yy, 0, fh - 1), np.clip(xx, 0, fw - 1)]
    Fb = (g(y0, x0) * ((1 - tx) * (1 - ty))[..., None] + g(y0, x0 + 1) * (tx * (1 - ty))[..., None] + g(y0 + 1, x0) * ((1 - tx) * ty)[..., None] + g(y0 + 1, x0 + 1) * (tx * ty)[..., None])
    Lf = (Fb[..., :3] ** 2.2 * fa["range"]) @ W
    Ll = (Lt[..., :3] ** 2.2 * la["range"]) @ W
    r = Ll / np.maximum(Lf, 1e-9)
    print(f"state {st}: ratio floorLine/floor median {np.median(r):.3f}; AO floorLine {Lt[...,3].mean():.3f} floor {Fb[...,3].mean():.3f}")
    for a, b in ((130, 140), (140, 145), (145, 150), (150, 152.5), (152.5, 155), (155, 160), (160, 165), (165, 175)):
        m = (YY >= a) & (YY < b)
        print(f"  Y {a:6.1f}-{b:6.1f}: ratio p10/50/90 {np.percentile(r[m],10):.3f} {np.median(r[m]):.3f} {np.percentile(r[m],90):.3f}  L floor {np.median(Lf[m]):.5f} line {np.median(Ll[m]):.5f}  AO fl {np.median(Lt[...,3][m]):.2f} floor {np.median(Fb[...,3][m]):.2f}")
    for a, b in ((500, 520), (520, 540), (540, 560), (560, 580), (580, 600), (600, 620)):
        m = (XX >= a) & (XX < b) & (YY >= 165)
        print(f"  X {a}-{b}, Y>=165: ratio median {np.median(r[m]):.3f}")
    np.save(os.path.join(ROOT, f"build/p41/flratio_{st}.npy"), r)
    np.save(os.path.join(ROOT, f"build/p41/flao_{st}.npy"), Lt[..., 3])
    np.save(os.path.join(ROOT, f"build/p41/flL_{st}.npy"), Ll)
    np.save(os.path.join(ROOT, f"build/p41/fL_{st}.npy"), Lf)
