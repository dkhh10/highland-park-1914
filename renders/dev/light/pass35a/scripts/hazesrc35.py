"""Light pass 35a: how many along-ray source samples does the haze need? Offline, on the path trace's own
pixel positions (pt_<view>_day.npz), the runtime's haze integral (6 midpoint steps, sigma profile of
shop_se.json, albedo and colour cancel in ratios) with four sources:
  cube_lens  the six-face cube at the camera's plan position per probe level, HG(g gs) (main: lit.ts updateHaze)
  sh_lens    the same model from the SH grid's bands 0 and 1 at the camera's plan position (isolates the data)
  exact      the SH source at every one of 64 steps (the along-ray integral the shader approximates)
  K=1,2,3    the branch's shader: K SH samples at (j + 0.5) / K of the ray, linear between them, 6 steps
Prints, per view and band, in-scatter of each source / cube_lens (what the change does to the veil) and
K / exact (how well K samples do the job).
  <blender python> -I hazesrc35.py <ptdir> VIEW [VIEW ...]
"""
import base64
import json
import os
import sys

import numpy as np

PTD, VIEWS = sys.argv[1], sys.argv[2:]
PR = json.load(open("assets/light/shop_se.probes.json"))
FT = 0.3048
nx, ny, nz = PR["dims"]
CUBE = np.array(PR["data"], dtype=np.float64).reshape(nz, ny, nx, 6, 3)
SH = np.frombuffer(base64.b64decode(PR["sh"]["data"]), dtype="<f2").astype(np.float64).reshape(nz, ny, nx, 9, 3)
Zl = np.array(PR["Z_ft"])
H = json.load(open("world/lighting/shop_se.json"))["haze"]
g = H["anisotropy_g"]
W709 = np.array([0.2126, 0.7152, 0.0722])
ORTHO = np.array(json.load(open("world/src/photo1914.params.json"))["orthochromaticResponse"]["weights_linearRGB"])
GSMAX = 0.95
Y0, Y1 = 0.282095, 0.488603


def sigma(zm):
    zf = zm / FT
    a, b = H["heightFalloff"]["from_ft"], H["heightFalloff"]["to_ft"]
    t = np.clip((zf - a) / (b - a), 0, 1)
    s = H["extinction_per_m"]["floor"] + (H["extinction_per_m"]["roof"] - H["extinction_per_m"]["floor"]) * t * t * (3 - 2 * t)
    return np.where(zf > H["top_ft"], 0.0, s)


def interp(F, X, Y, Zf):
    """Trilinear as the GPU's texture3D on the grid (plan clamp to edge; height piecewise linear, clamped)."""
    fx = np.clip((X - PR["origin_ft"]["X"]) / PR["step_ft"], 0, nx - 1)
    fy = np.clip((Y - PR["origin_ft"]["Y"]) / PR["step_ft"], 0, ny - 1)
    idx = np.zeros_like(Zf)
    for k in range(nz - 1):
        idx = idx + np.clip((Zf - Zl[k]) / (Zl[k + 1] - Zl[k]), 0, 1)
    i0 = np.minimum(fx.astype(int), nx - 2); j0 = np.minimum(fy.astype(int), ny - 2); k0 = np.minimum(idx.astype(int), nz - 2)
    ax, ay, az = (fx - i0)[..., None, None], (fy - j0)[..., None, None], (idx - k0)[..., None, None]
    out = 0
    for dk, wk in ((0, 1 - az), (1, az)):
        for dj, wj in ((0, 1 - ay), (1, ay)):
            for di, wi in ((0, 1 - ax), (1, ax)):
                out = out + F[k0 + dk, j0 + dj, i0 + di] * wk * wj * wi
    return out


def hg(G, c):
    return (1 - G * G) / np.maximum(1 + G * G - 2 * G * c, 1e-4) ** 1.5


def src_from(c0, b1, view):
    """c0 (..., 3) sphere-mean radiance, b1 (..., 3) world band-1 vector (luminance): c0 HG(g gs, d . view)."""
    m = np.linalg.norm(b1, axis=-1)
    gs = np.minimum(GSMAX, m / np.maximum(3 * (c0 @ W709), 1e-12))
    d = b1 / np.maximum(m, 1e-12)[..., None]
    return c0 * hg(g * gs, (d * view).sum(-1))[..., None]


def cube_src(X, Y, Zf, view):
    f = interp(CUBE, X, Y, Zf)                      # (..., 6, 3) E/pi along +x -x +y -y +z -z (world)
    c0 = f.mean(-2)
    l = f @ W709
    b1 = 1.5 * 0.5 * np.stack([l[..., 0] - l[..., 1], l[..., 2] - l[..., 3], l[..., 4] - l[..., 5]], -1)
    return src_from(c0, b1, view)


def sh_src(X, Y, Zf, view):
    c = interp(SH, X, Y, Zf)                        # (..., 9, 3); 1 = y, 2 = z, 3 = x (three.js order)
    c0 = np.maximum(c[..., 0, :] * Y0, 0)
    b1 = Y1 * np.stack([c[..., 3, :] @ W709, c[..., 1, :] @ W709, c[..., 2, :] @ W709], -1)
    return src_from(c0, b1, view)


def world(P):
    """Blender (X east, Y north, Z up, m) -> plant ft (X, Y, Z) and the world view frame (x, y up, z = -Y)."""
    return P[..., 0] / FT, P[..., 1] / FT, P[..., 2] / FT


def inscatter(cam, P, mode, K=0, n=6):
    ray = P - cam
    dist = np.linalg.norm(ray, axis=-1)
    view_b = ray / np.maximum(dist, 1e-6)[..., None]
    view = np.stack([view_b[..., 0], view_b[..., 2], -view_b[..., 1]], -1)   # world frame for the band-1 dot
    steps = 64 if mode == "exact" else n
    dt = dist / steps
    if mode.endswith("lens"):
        fn = cube_src if mode == "cube_lens" else sh_src
        lens = [fn(np.full(dist.shape, cam[0] / FT), np.full(dist.shape, cam[1] / FT), np.full(dist.shape, z), view) for z in Zl]
    if K:
        A = []
        for j in range(K):
            q = cam + ray * (j + 0.5) / K
            A.append(sh_src(*world(q), view))
    tau = np.zeros(dist.shape)
    L = 0
    for i in range(steps):
        s = (i + 0.5) / steps
        q = cam + ray * s
        sg = sigma(q[..., 2])
        if mode == "exact":
            src = sh_src(*world(q), view)
        elif K:
            x = min(max(s * K - 0.5, 0), K - 1)
            j0 = min(int(np.floor(x)), K - 1)
            f = x - j0
            src = A[j0] * (1 - f) + A[j0 + 1] * f if (f > 1e-6 and j0 + 1 < K) else A[j0]
        else:
            zf = q[..., 2] / FT
            src = lens[0]
            for k in range(nz - 1):
                src = src + (lens[k + 1] - src) * np.clip((zf - Zl[k]) / (Zl[k + 1] - Zl[k]), 0, 1)[..., None]
        L = L + src * (sg * dt * np.exp(-(tau + sg * dt * 0.5)))[..., None]
        tau = tau + sg * dt
    return L @ ORTHO


res = {}
for V in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{V}_day.npz"))
    P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1).astype(np.float64)
    N = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)
    cam = d["cam"]
    valid = np.abs(P).sum(-1) > 1e-6
    dist = np.linalg.norm(P - cam, axis=-1)
    mi = d["Material Index_X"]
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15)
    masks = {"floor near": floor & (dist >= 2) & (dist < 6), "floor mid": floor & (dist >= 6) & (dist < 15), "floor far": floor & (dist >= 15) & (dist < 40),
             "far wall": valid & ~floor & (np.abs(N[..., 2]) < 0.3) & (dist >= 25) & (P[..., 2] < 6.0), "ceiling": valid & (P[..., 2] > 3.0)}
    print(f"== {V}  camera {cam.round(2).tolist()}")
    res[V] = {}
    for nm, m in masks.items():
        if not m.any():
            continue
        p = P[m]
        r = {k: inscatter(cam, p, k) for k in ("cube_lens", "sh_lens", "exact")}
        for K in (1, 2, 3, 4):
            r[f"K{K}"] = inscatter(cam, p, "K", K=K)
        mean = {k: float(v.mean()) for k, v in r.items()}
        perpx = {k: float(np.median(np.abs(np.log2(np.maximum(v, 1e-12) / np.maximum(r["exact"], 1e-12))))) for k, v in r.items() if k.startswith("K")}
        row = {"n": int(m.sum()), "dist_m": float(np.median(dist[m]))}
        row.update({f"{k}/cube_lens": mean[k] / mean["cube_lens"] for k in mean})
        row.update({f"{k}/exact": mean[k] / mean["exact"] for k in mean if k.startswith("K") or k.endswith("lens")})
        row.update({f"{k} median |log2| vs exact": v for k, v in perpx.items()})
        res[V][nm] = row
        print(f"  {nm:10s} n {row['n']:6d} d {row['dist_m']:5.1f} | /cube_lens: sh_lens {row['sh_lens/cube_lens']:.3f} exact {row['exact/cube_lens']:.3f} "
              f"K1 {row['K1/cube_lens']:.3f} K2 {row['K2/cube_lens']:.3f} K3 {row['K3/cube_lens']:.3f} K4 {row['K4/cube_lens']:.3f} | /exact: "
              + " ".join(f"K{K} {row[f'K{K}/exact']:.3f} ({row[f'K{K} median |log2| vs exact']:.3f})" for K in (1, 2, 3, 4)))
json.dump(res, open(os.path.join(PTD, "hazesrc35.json"), "w"), indent=1)
