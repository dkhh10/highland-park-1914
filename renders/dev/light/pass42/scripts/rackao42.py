"""Light pass 42 task 1, offline test before any runtime change: ambient occlusion of the rack's own geometry (shelf
boards, posts, the stacks of the baked wheels; world/src/stackVary.ts RACK = build_background.py rack_flywheel) at the
wheel pixels of the path trace (its Position and Normal passes), cosine-weighted, 0.6 m reach (bakeSettings
aoDistance_m), and what the runtime band would read if its probe light were scaled by it.
  <blender python> -I rackao42.py <ptdir> <rtdir> VIEW [VIEW ...]
"""
import json
import os
import re
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
A = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0], "cmp37.py", "exec"))
PTD, RTD, VIEWS = A[0], A[1], A[2:]
FTM = 0.3048
RACKS = {"01": (580.3, 157.9), "02": (583.8, 165.3)}   # background_se.json, rotZ 90 both
L, D, SH, BOARD, R, PITCH, WH = 3.5, 0.875, (0.9, 3.0, 5.0), 0.1, 14.63 / 24, 0.21, 0.19
REACH = 0.6 / FTM
STX = [-L + 0.85 + k * 1.75 for k in range(4)]
POSTS = [(x, y) for x in (-L + 0.08, 0.0, L - 0.08) for y in (-D + 0.08, D - 0.08)]


def dirs(n=128):
    """Cosine-weighted hemisphere about +z (Fibonacci spiral, deterministic)."""
    i = np.arange(n) + 0.5
    r = np.sqrt(i / n)
    phi = i * np.pi * (3 - np.sqrt(5))
    return np.stack([r * np.cos(phi), r * np.sin(phi), np.sqrt(1 - r * r)], -1)


def frame(nrm):
    a = np.where(np.abs(nrm[:, 2:3]) < 0.9, np.array([[0, 0, 1.0]]), np.array([[1.0, 0, 0]]))
    t = np.cross(a, nrm)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(nrm, t)
    return t, b


def hit_box(o, d, lo, hi):
    with np.errstate(divide="ignore", invalid="ignore"):
        t1 = (lo - o) / d
        t2 = (hi - o) / d
    tn = np.nanmax(np.minimum(t1, t2), -1)
    tf = np.nanmin(np.maximum(t1, t2), -1)
    return (tf >= np.maximum(tn, 1e-4)) & (np.maximum(tn, 0) < REACH)


def hit_vcyl(o, d, cx, cy, rr, z0, z1):
    ox, oy = o[..., 0] - cx, o[..., 1] - cy
    a = d[..., 0] ** 2 + d[..., 1] ** 2
    b = 2 * (ox * d[..., 0] + oy * d[..., 1])
    c = ox * ox + oy * oy - rr * rr
    disc = b * b - 4 * a * c
    ok = (disc >= 0) & (a > 1e-9)
    sq = np.sqrt(np.maximum(disc, 0))
    hit = np.zeros(o.shape[:-1], bool)
    for t in ((-b - sq) / (2 * np.maximum(a, 1e-9)), (-b + sq) / (2 * np.maximum(a, 1e-9))):
        z = o[..., 2] + t * d[..., 2]
        hit |= ok & (t > 1e-3) & (t < REACH) & (z >= z0) & (z <= z1)
    # caps
    for zc in (z0, z1):
        with np.errstate(divide="ignore", invalid="ignore"):
            t = (zc - o[..., 2]) / d[..., 2]
        x, y = o[..., 0] + t * d[..., 0] - cx, o[..., 1] + t * d[..., 1] - cy
        hit |= (t > 1e-3) & (t < REACH) & (x * x + y * y <= rr * rr)
    return hit


def ao_local(p, n, K=128):
    """p, n (M, 3) in the rack frame (ft); returns the unoccluded share."""
    t, b = frame(n)
    dd = dirs(K)
    d = dd[None, :, 0:1] * t[:, None] + dd[None, :, 1:2] * b[:, None] + dd[None, :, 2:3] * n[:, None]
    o = np.repeat((p + n * 0.01)[:, None], K, 1)
    occ = np.zeros(o.shape[:2], bool)
    own_s = np.where(p[:, 2] < 2.6, 0, np.where(p[:, 2] < 4.7, 1, 2))
    own_k = np.clip(np.rint((p[:, 0] - STX[0]) / 1.75), 0, 3).astype(int)
    for si, z0 in enumerate(SH):
        occ |= hit_box(o, d, np.array([-L, -D, z0]), np.array([L, D, z0 + BOARD]))
        for k, x in enumerate(STX):
            other = ~((own_s == si) & (own_k == k))[:, None]
            occ |= other & hit_vcyl(o, d, x, 0.0, R, z0 + BOARD, z0 + BOARD + 5 * PITCH + WH)
    for x, y in POSTS:
        occ |= hit_vcyl(o, d, x, y, 0.07, 0.0, 6.75)
    return 1 - occ.mean(1)


for view in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    idf = [f for f in os.listdir(PTD) if f.startswith("idmap_") and view in f.replace(".json", "").split("_")]
    idm = json.load(open(os.path.join(PTD, idf[0])))
    h, w = day["Combined_R"].shape
    oi = np.rint(day["Object Index_X"]).astype(int)
    mi = np.rint(day["Material Index_X"]).astype(int)
    irons = [v for k, v in idm["material"].items() if re.fullmatch(r"mat\.(mach\.)?cast_iron_machined(\.\d+)?", k)]
    gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
    P = gx("Position") / FTM
    N = gx("Normal")
    pt = np.stack([day["Combined_R"], day["Combined_G"], day["Combined_B"]], -1) @ ORTHO
    ex = json.load(open(os.path.join(RTD, f"{view}.json")))["exposure"]
    rt = down(inv(load_png(os.path.join(RTD, f"{view}_bare_f0.png")), ex)[0], h, w) @ ORTHO
    aomap = np.full((h, w), np.nan)
    for rid, (ax, ay) in RACKS.items():
        obj = [v for k, v in idm["object"].items() if k == f"bg.bg.flywheel_racks.{rid}"]
        m = np.isin(oi, obj) & np.isin(mi, irons)
        if not m.any():
            continue
        p = P[m]
        n = N[m]
        dx, dy = p[:, 0] - ax, p[:, 1] - ay
        pl = np.stack([dy, -dx, p[:, 2]], -1)            # world = Rz(90) local + at
        nl = np.stack([n[:, 1], -n[:, 0], n[:, 2]], -1)
        aomap[m] = ao_local(pl, nl)
    m = np.isfinite(aomap)
    Z = P[..., 2]
    print(f"== {view}: rack wheel px {int(m.sum())}, AO mean {np.nanmean(aomap):.3f} p10 {np.nanpercentile(aomap, 10):.3f} p90 {np.nanpercentile(aomap, 90):.3f}")
    print(f"   band RT/PT {rt[m].mean() / pt[m].mean():.3f} -> with AO {(rt * np.nan_to_num(aomap, nan=1))[m].mean() / pt[m].mean():.3f}")
    for a, b in ((1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 8)):
        k = m & (Z >= a) & (Z < b)
        if k.sum() > 30:
            print(f"   Z {a}-{b} ft n {int(k.sum()):5d} AO {aomap[k].mean():.3f} RT/PT {rt[k].mean() / pt[k].mean():.3f} -> {(rt * np.nan_to_num(aomap, nan=1))[k].mean() / pt[k].mean():.3f}")
    az = np.degrees(np.arctan2(N[..., 1], N[..., 0])) % 360
    for a0 in range(0, 360, 45):
        k = m & (np.abs(N[..., 2]) < 0.3) & ((((az - a0 + 22.5) % 360)) < 45)
        if k.sum() > 30:
            print(f"   az {a0:3d} n {int(k.sum()):5d} AO {aomap[k].mean():.3f} RT/PT {rt[k].mean() / pt[k].mean():.3f} -> {(rt * np.nan_to_num(aomap, nan=1))[k].mean() / pt[k].mean():.3f}")
    np.save(os.path.join(PTD, f"rackao_{view}.npy"), aomap)
