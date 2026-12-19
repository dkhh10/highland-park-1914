"""Light pass 41: offline evaluation of candidate fine-scale reflection occlusion factors f on main's captures:
day RT/PT per band with the floor's probe specular scaled by f (rt_day - spec x (1 - f)), f from the atlases at each
pixel's plan position (PT position pass). <blender python> -I occeval41.py <ptdir> <rt_main> [VIEW:STATE ...]"""
import json, math, os, sys
import numpy as np
A = sys.argv[1:]; sys.argv = sys.argv[:1]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "haze39.py")).read().split("out = {}")[0].replace("a = sys.argv[1:]", "a = []").replace("PTD, RTD, VIEWS = pos[0], pos[1], pos[2:]", ""))
PTD, RM = A[:2]; VS = [v.split(":") for v in A[2:]]
def boxblur(a, k):
    p = np.pad(a, k, mode="edge"); c = np.cumsum(np.cumsum(p, 0), 1); c = np.pad(c, ((1, 0), (1, 0)))
    n = 2 * k + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / n ** 2
MAPS = {}
for st in "AB":
    r = np.clip(np.load(f"build/p42/flratio_{st}.npy"), 0, 1)
    ao = np.load(f"build/p42/flao_{st}.npy"); Ll = np.load(f"build/p42/flL_{st}.npy"); Lf = np.load(f"build/p42/fL_{st}.npy")
    k2 = 8  # 17 texels = 2.0 ft (8.53 px/ft)
    rbar = boxblur(Ll, k2) / np.maximum(boxblur(Lf, k2), 1e-9)
    hp = np.clip(r / np.maximum(rbar, 1e-6), 0, 1)
    MAPS[st] = {"rho": r, "ao": ao, "rho_hp2ft": hp}
def gtso(ao, nv, rough):
    # Jimenez et al. 2016 cone-cone specular occlusion with the bent normal = the floor normal: visibility cone
    # cos a_v = sqrt(1 - ao); reflection cone about R, half-angle from roughness (GGX lobe, their fit
    # cos a_s = exp2(-3.32193 r^2)), angle between = acos(R.N) = acos(N.V) for a flat floor; area-ratio of the
    # intersection by their smoothstep approximation.
    av = np.arccos(np.sqrt(np.clip(1 - ao, 0, 1)))
    as_ = np.arccos(np.clip(np.exp2(-3.32193 * rough ** 2), -1, 1))
    b = np.arccos(np.clip(nv, -1, 1))
    lo, hi = np.abs(av - as_), av + as_
    t = np.clip((b - lo) / np.maximum(hi - lo, 1e-6), 0, 1)
    s = 1 - (t * t * (3 - 2 * t))
    ratio = np.where(b <= lo, np.where(av >= as_, 1.0, (1 - np.cos(av)) / np.maximum(1 - np.cos(as_), 1e-6)), s * np.minimum(1.0, (1 - np.cos(av)) / np.maximum(1 - np.cos(as_), 1e-6)))
    return np.clip(ratio, 0, 1)
for view, st in VS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz")); h, w = day["Combined_R"].shape
    gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
    g3 = lambda k: np.stack([day[f"{k}_R"], day[f"{k}_G"], day[f"{k}_B"]], -1).astype(np.float64)
    cam = day["cam"]; Pp = gx("Position"); mi = day["Material Index_X"]
    valid = np.abs(Pp).sum(-1) > 1e-6; dist = np.linalg.norm(Pp - cam, axis=-1)
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
    ptd = g3("Combined") @ ORTHO
    ex = json.load(open(os.path.join(RM, f"{view}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(RM, f"{view}_{k}.png")), ex), h, w) @ ORTHO
    rt = c("bare_f0"); sm = rt - c("bare_f0_nospec")
    Xf, Yf = Pp[..., 0] / FT, Pp[..., 1] / FT
    rh, rw = MAPS[st]["rho"].shape
    ix = np.clip(((Xf - 500) / 120 * rw).astype(int), 0, rw - 1); iy = np.clip(((1 - (Yf - 130) / 45) * rh).astype(int), 0, rh - 1)
    inside = (Xf > 500) & (Xf < 620) & (Yf > 130) & (Yf < 175)
    vdir = (cam - Pp); nv = np.clip(vdir[..., 2] / np.maximum(np.linalg.norm(vdir, axis=-1), 1e-9), 0, 1)
    F = {k: np.where(inside, m[iy, ix], 1.0) for k, m in MAPS[st].items()}
    F["ao_lagarde"] = F["ao"]
    for rr in (0.6, 0.8):
        F[f"gtso_r{rr}"] = np.where(inside, gtso(F["ao"], nv, rr), 1.0)
    del F["ao"]
    print(f"{view} ({st}) day RT/PT, floor bands near | mid | far:")
    for name in ["none"] + list(F):
        vals = []
        for a, b in ((2, 6), (6, 15), (15, 40)):
            m = floor & (dist >= a) & (dist < b)
            f = 1.0 if name == "none" else F[name]
            new = rt - sm * (1 - f)
            vals.append(f"{new[m].sum() / ptd[m].sum():5.2f}")
        print(f"   {name:12s} " + " | ".join(vals))
