"""Light pass 41: runtime spec ratio branch/main per pixel against the atlas ratio rho at the pixel's plan position.
<blender python> -I rhochk41.py <ptdir> VIEW STATE <rt_main> <rt_branch>"""
import json, os, sys
import numpy as np
A = sys.argv[1:]; sys.argv = sys.argv[:1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "haze39.py")).read().split("out = {}")[0].replace("a = sys.argv[1:]", "a = []").replace("PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]", ""))
PTD, view, st, RM, RB = A
day = np.load(os.path.join(PTD, f"pt_{view}_day.npz")); h, w = day["Combined_R"].shape
gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
cam = day["cam"]; Pp = gx("Position"); mi = day["Material Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6; dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
def spec(d):
    ex = json.load(open(os.path.join(d, f"{view}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(d, f"{view}_{k}.png")), ex), h, w) @ ORTHO
    return c("bare_f0") - c("bare_f0_nospec")
sm, sb = spec(RM), spec(RB)
r = np.load(f"build/p41/flratio_{st}.npy"); rh, rw = r.shape
Xf, Yf = Pp[..., 0] / FT, Pp[..., 1] / FT
ix = np.clip(((Xf - 500) / 120 * rw).astype(int), 0, rw - 1); iy = np.clip(((1 - (Yf - 130) / 45) * rh).astype(int), 0, rh - 1)
rho = np.clip(r[iy, ix], 0, 1)
inside = (Xf > 502) & (Xf < 618) & (Yf > 132) & (Yf < 173)
for a, b in ((2, 6), (6, 15)):
    for ya, yb in ((140, 145), (145, 150), (150, 152.5), (152.5, 155), (155, 160)):
        m = floor & inside & (dist >= a) & (dist < b) & (Yf >= ya) & (Yf < yb) & (sm > 1e-6)
        if m.sum() < 50: continue
        print(f"{view} d {a}-{b} Y {ya}-{yb} n {m.sum():6d}: spec b/m mean {sb[m].sum()/sm[m].sum():.3f}  rho mean {rho[m].mean():.3f} (spec-weighted {np.sum(rho[m]*sm[m])/sm[m].sum():.3f})")
