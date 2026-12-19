"""Light pass 42 item 3, offline test: specular (reflection) visibility of the rack's own geometry along the wheels' GGX
lobe (rackao42 primitives, 0.6 m reach), at the PT's wheel pixels; the runtime's probe specular (rt_diag: bare_f0 -
bare_f0_nospecall) scaled by it, applied as a factor to the no-tone capture. GGX alpha from roughness 0.64 (the slot's
0.5-0.78 mid). <blender python> -I rackso42.py <ptdir> <rtdiag> <rtnotone> VIEW [VIEW ...]"""
import json, os, re, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ARGS42 = sys.argv[1:]
sys.argv = [sys.argv[0], ARGS42[0], ARGS42[1], ARGS42[3]]
exec(compile(open(os.path.join(HERE, "rackao42.py")).read().split("for view in VIEWS:")[0], "rackao42.py", "exec"))
PTD, RTD, RTN, VIEWS = ARGS42[0], ARGS42[1], ARGS42[2], ARGS42[3:]
ALPHA = 0.64 ** 2


def so_local(p, n, v, K=96):
    """Visibility of GGX-sampled reflection rays (half vectors about n, alpha ALPHA), rack frame."""
    rng = np.random.default_rng(7)
    u1, u2 = (np.arange(K) + 0.5) / K, rng.random(K)
    th = np.arctan(ALPHA * np.sqrt(u1 / (1 - u1)))
    ph = 2 * np.pi * u2
    hl = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], -1)
    t, b = frame(n)
    H = hl[None, :, 0:1] * t[:, None] + hl[None, :, 1:2] * b[:, None] + hl[None, :, 2:3] * n[:, None]
    vd = np.sum(v[:, None] * H, -1, keepdims=True)
    L = 2 * vd * H - v[:, None]
    ok = (np.sum(L * n[:, None], -1) > 0) & (vd[..., 0] > 0)
    o = np.repeat((p + n * 0.01)[:, None], K, 1)
    occ = np.zeros(o.shape[:2], bool)
    own_s = np.where(p[:, 2] < 2.6, 0, np.where(p[:, 2] < 4.7, 1, 2))
    own_k = np.clip(np.rint((p[:, 0] - STX[0]) / 1.75), 0, 3).astype(int)
    for si, z0 in enumerate(SH):
        occ |= hit_box(o, L, np.array([-L_, -D, z0]), np.array([L_, D, z0 + BOARD]))
        for k, x in enumerate(STX):
            other = ~((own_s == si) & (own_k == k))[:, None]
            occ |= other & hit_vcyl(o, L, x, 0.0, R, z0 + BOARD, z0 + BOARD + 5 * PITCH + WH)
    for x, y in POSTS:
        occ |= hit_vcyl(o, L, x, y, 0.07, 0.0, 6.75)
    return np.where(ok.sum(1) > 0, 1 - (occ & ok).sum(1) / np.maximum(ok.sum(1), 1), 1.0)


L_ = L
for view in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    idm = json.load(open(os.path.join(PTD, [f for f in os.listdir(PTD) if f.startswith("idmap_") and view in f.replace(".json", "").split("_")][0])))
    h, w = day["Combined_R"].shape
    oi = np.rint(day["Object Index_X"]).astype(int); mi = np.rint(day["Material Index_X"]).astype(int)
    irons = [v for k, v in idm["material"].items() if re.fullmatch(r"mat\.(mach\.)?cast_iron_machined(\.\d+)?", k)]
    gx = lambda k: np.stack([day[f"{k}_X"], day[f"{k}_Y"], day[f"{k}_Z"]], -1).astype(np.float64)
    P = gx("Position") / FTM; N = gx("Normal"); cam = day["cam"] / FTM
    pt = np.stack([day["Combined_R"], day["Combined_G"], day["Combined_B"]], -1) @ ORTHO
    rd = lambda d, k: down(inv(load_png(os.path.join(d, f"{view}_{k}.png")), json.load(open(os.path.join(d, f"{view}.json")))["exposure"])[0], h, w) @ ORTHO
    b, ns, nt = rd(RTD, "bare_f0"), rd(RTD, "bare_f0_nospecall"), rd(RTN, "bare_f0")
    vis = np.full((h, w), np.nan)
    for rid, (ax, ay) in RACKS.items():
        m = np.isin(oi, [v for k, v in idm["object"].items() if k == f"bg.bg.flywheel_racks.{rid}"]) & np.isin(mi, irons)
        if not m.any(): continue
        p, n = P[m], N[m]; v = cam - p; v /= np.linalg.norm(v, axis=1, keepdims=True)
        rot = lambda a: np.stack([a[:, 1], -a[:, 0], a[:, 2]], -1)
        pl = np.stack([p[:, 1] - ay, -(p[:, 0] - ax), p[:, 2]], -1)
        vis[m] = so_local(pl, rot(n), rot(v))
    m = np.isfinite(vis)
    RHO = float(os.environ.get("RHO42", "0"))
    if RHO > 0:   # Jimenez et al. 2016 multi-bounce fit (GTAO): occluders of albedo RHO return part of the light
        a_, b_, c_ = 2.0404 * RHO - 0.3324, -4.7951 * RHO + 0.6417, 2.7552 * RHO + 0.6903
        vis = np.where(m, np.maximum(vis, ((vis * a_ + b_) * vis + c_) * vis), vis)
    fac = np.where(m, (ns + (b - ns) * np.nan_to_num(vis, nan=1)) / np.maximum(b, 1e-12), 1)
    new = nt * fac
    print(f"== {view}: rack wheel px {int(m.sum())}, spec visibility mean {np.nanmean(vis):.3f}; band (no tone) {nt[m].mean() / pt[m].mean():.3f} -> {new[m].mean() / pt[m].mean():.3f}")
    Z = P[..., 2]
    for a, bb in ((1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 8)):
        k = m & (Z >= a) & (Z < bb)
        if k.sum() > 30: print(f"   Z {a}-{bb} ft vis {vis[k].mean():.2f} RT/PT {nt[k].mean() / pt[k].mean():.2f} -> {new[k].mean() / pt[k].mean():.2f}")
    az = np.degrees(np.arctan2(N[..., 1], N[..., 0])) % 360
    for a0 in range(0, 360, 45):
        k = m & (np.abs(N[..., 2]) < 0.3) & (((az - a0 + 22.5) % 360) < 45)
        if k.sum() > 30: print(f"   az {a0:3d} vis {vis[k].mean():.2f} RT/PT {nt[k].mean() / pt[k].mean():.2f} -> {new[k].mean() / pt[k].mean():.2f}")
    def sdl(a, k=9):
        r = range(-(k // 2), k // 2 + 1); a0 = np.where(m, a, 0); wt = m.astype(float)
        s = sum(np.roll(np.roll(a0, dy, 0), dx, 1) for dy in r for dx in r); nn = sum(np.roll(np.roll(wt, dy, 0), dx, 1) for dy in r for dx in r)
        bx = np.where(m & (nn > k), s / np.maximum(nn, 1), np.nan); return np.log10(np.maximum(bx[np.isfinite(bx)], 1e-9)).std()
    print(f"   contrast 9x9 sd log RT/PT: {sdl(nt) / sdl(pt):.2f} -> {sdl(new) / sdl(pt):.2f}")
