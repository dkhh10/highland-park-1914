"""Light pass 34: haze source (probe cube six-face mean, ortho weights) at the camera, as the runtime
takes it (lit.ts updateHaze), against its mean along the far-wall rays of the path trace (the probe
field sampled at 16 points along each ray, transmittance-weighted, at the ray's height). Answers: would
a source taken along the view instead of at the lens move the runtime's far-wall in-scatter towards
the path trace? Nothing here changes the runtime.
  <blender python> -I hazesrc34.py <ptdir> VIEW [VIEW ...]
"""
import json
import os
import sys

import numpy as np

PTD, VIEWS = sys.argv[1], sys.argv[2:]
PR = json.load(open("assets/light/shop_se.probes.json"))
FT = 0.3048
nx, ny, nz = PR["dims"]
D = np.array(PR["data"], dtype=np.float64).reshape(nz, ny, nx, 6, 3)
O = np.array([0, 0.024, 0.976])
c0 = (D @ O).mean(-1)          # nz, ny, nx: six-face mean (ortho)
Z = np.array(PR["Z_ft"])
L = json.load(open("world/lighting/shop_se.json"))["haze"]


def c0_at(X, Y, Zf):
    fx = np.clip((X - PR["origin_ft"]["X"]) / PR["step_ft"], 0, nx - 1)
    fy = np.clip((Y - PR["origin_ft"]["Y"]) / PR["step_ft"], 0, ny - 1)
    i0 = np.minimum(fx.astype(int), nx - 2); j0 = np.minimum(fy.astype(int), ny - 2)
    ax, ay = fx - i0, fy - j0
    # piecewise linear in height over the levels, clamped (as lit.ts level())
    out = 0
    for k in range(nz):
        lo = Z[k - 1] if k > 0 else None
        hi = Z[k + 1] if k + 1 < nz else None
        w = np.ones_like(X)
        if lo is not None:
            w = np.where(Zf < Z[k], np.clip((Zf - lo) / (Z[k] - lo), 0, 1), w)
        else:
            w = np.where(Zf < Z[k], 1.0, w)
        if hi is not None:
            w = np.where(Zf >= Z[k], np.clip((hi - Zf) / (hi - Z[k]), 0, 1), w)
        else:
            w = np.where(Zf >= Z[k], 1.0, w)
        v = (c0[k, j0, i0] * (1 - ax) * (1 - ay) + c0[k, j0, i0 + 1] * ax * (1 - ay) + c0[k, j0 + 1, i0] * (1 - ax) * ay + c0[k, j0 + 1, i0 + 1] * ax * ay)
        out = out + w * v
    return out


def sigma(zm):
    zf = zm / FT
    a, b = L["heightFalloff"]["from_ft"], L["heightFalloff"]["to_ft"]
    t = np.clip((zf - a) / (b - a), 0, 1)
    s = L["extinction_per_m"]["floor"] + (L["extinction_per_m"]["roof"] - L["extinction_per_m"]["floor"]) * t * t * (3 - 2 * t)
    return np.where(zf > L["top_ft"], 0.0, s)


for V in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{V}_day.npz"))
    P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1).astype(np.float64)
    N = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)
    cam = d["cam"]
    valid = np.abs(P).sum(-1) > 1e-6
    dist = np.linalg.norm(P - cam, axis=-1)
    mi = d["Material Index_X"]
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15)
    for nm, m in (("far wall", valid & ~floor & (np.abs(N[..., 2]) < 0.3) & (dist >= 25) & (P[..., 2] < 6.0)), ("ceiling", valid & (P[..., 2] > 3.0))):
        p = P[m]
        # runtime: the level values at the camera's plan position, read at each step's height
        n = 16
        acc_cam = acc_ray = wsum = 0
        tau = np.zeros(len(p))
        for i in range(n):
            q = cam + (p - cam) * (i + 0.5) / n
            sg = sigma(q[:, 2])
            w = sg * np.exp(-tau)
            acc_cam = acc_cam + w * c0_at(np.full(len(p), cam[0] / FT), np.full(len(p), cam[1] / FT), q[:, 2] / FT)
            acc_ray = acc_ray + w * c0_at(q[:, 0] / FT, q[:, 1] / FT, q[:, 2] / FT)
            wsum = wsum + w
            tau = tau + sg * np.linalg.norm(p - cam, axis=-1) / n
        r = (acc_ray / np.maximum(acc_cam, 1e-12)).mean()
        print(f"{V} {nm:9s} n {m.sum():6d}: in-scatter-weighted source along the rays / at the lens = {r:.2f} (median over pixels {np.median(acc_ray / np.maximum(acc_cam, 1e-12)):.2f})")
