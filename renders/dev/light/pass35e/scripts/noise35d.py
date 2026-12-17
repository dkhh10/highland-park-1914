"""Light pass 35d: bake noise of the shop instance atlas, per asset, from the raw (unfiltered) result of bake_inst.sh.
Per covered texel: residual against the mean of its same-surface 4-neighbours (normal within 8 deg, world distance
under 1.5 x the texel's own spacing), relative to the local mean: raw noise sigma_rel = std(residual) / sqrt(1 + 1/n).
Then the denoiser's effective sample count per texel (light_pass.py surface_weights_blur weights: N_eff = (sum w)^2 /
sum w^2) and the predicted noise after it, sigma_rel / sqrt(N_eff). Diffuse light only (Rec.709).
  <blender python> -I noise35d.py <rawdir> <out.json> [asset ...]"""
import json, math, os, sys
import numpy as np
RAW, OUTJ = sys.argv[1:3]
ASSETS = sys.argv[3:] or ["env.shop.tarpaulin_band", "env.shop.tarpaulin", "env.shop.sawtooth_tile", "env.shop.girder.20ft", "env.wall.bay_4storey", "env.craneway.bay"]
frag = json.load(open(os.path.join(RAW, "part_inst.json")))
W, H = frag["atlases"]["inst"]["px"]
res = {k: np.load(os.path.join(RAW, f"inst_AB_{k}.npy"), mmap_mode="r") for k in ("DIFFUSE", "POSITION", "NORMAL")}
crops = {}
for f in os.listdir(RAW):
    if f.startswith("inst_state_") and f.endswith(".npz"):
        crops[f] = np.load(os.path.join(RAW, f))
REC = np.array([0.2126, 0.7152, 0.0722])
COS_N, REACH, SIG = 0.9, 1.5, 1.2   # light_pass.py LM_BILATERAL_COS / REACH, sigma


def region(x0, y0, w, h):
    """y0: first row of the rect in the bake arrays (row 0 = bottom, Blender image space)"""
    r0 = y0
    out = {}
    for k, a in res.items():
        out[k] = np.array(a[r0:r0 + h, x0:x0 + w, :3 if k != "DIFFUSE" else 4], np.float64)
    for f, z in crops.items():
        yb0, yb1, xb0, xb1 = [int(v) for v in z["box"][:4]]
        ya, yb, xa, xb = max(r0, yb0), min(r0 + h, yb1), max(x0, xb0), min(x0 + w, xb1)
        if ya < yb and xa < xb:
            for k in out:
                c = z[k][ya - yb0:yb - yb0, xa - xb0:xb - xb0]
                out[k][ya - r0:yb - r0, xa - x0:xb - x0] += c[..., :out[k].shape[-1]]
    return out


def analyse(rg):
    d = rg["DIFFUSE"]; cov = d[..., 3] > 0.5
    L = d[..., :3] @ REC
    n = rg["NORMAL"] * 2 - 1
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    p = rg["POSITION"]
    sh = lambda a, dy, dx: np.roll(np.roll(a, dy, 0), dx, 1)
    # own spacing s0 as in surface_weights_blur
    s0 = np.full(cov.shape, 1e9)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok = sh(cov, dy, dx) & ((sh(n, dy, dx) * n).sum(-1) > COS_N)
        dd = np.linalg.norm(sh(p, dy, dx) - p, axis=-1)
        s0 = np.where(ok & (dd < s0), dd, s0)
    s0 = np.where(s0 >= 1e9, 0, s0)
    # raw residual against strict same-surface 4-neighbours
    acc = np.zeros(cov.shape); cnt = np.zeros(cov.shape)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok = sh(cov, dy, dx) & ((sh(n, dy, dx) * n).sum(-1) > math.cos(math.radians(8))) & (np.linalg.norm(sh(p, dy, dx) - p, axis=-1) <= 1.5 * np.maximum(s0, 1e-6))
        acc += np.where(ok, sh(L, dy, dx), 0); cnt += ok
    m = cov & (cnt >= 2) & (L > 0)
    loc = np.where(cnt > 0, acc / np.maximum(cnt, 1), 0)
    rel = (L - loc) / np.maximum((L + loc) / 2, 1e-9) / np.sqrt(1 + 1 / np.maximum(cnt, 1))
    # N_eff of the denoiser
    r = int(math.ceil(3 * SIG)); sw = np.zeros(cov.shape); sw2 = np.zeros(cov.shape)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            g = math.exp(-0.5 * (dy * dy + dx * dx) / SIG ** 2)
            if g < 1e-3:
                continue
            if dy == 0 and dx == 0:
                ok = cov
            else:
                ok = sh(cov, dy, dx) & ((sh(n, dy, dx) * n).sum(-1) > COS_N) & (np.linalg.norm(sh(p, dy, dx) - p, axis=-1) <= REACH * s0 * math.hypot(dy, dx) + 1e-4)
            sw += ok * g; sw2 += ok * g * g
    neff = np.where(cov, sw ** 2 / np.maximum(sw2, 1e-12), 0)
    if not m.any():
        return None
    q = rel[m]
    sig = float(1.4826 * np.median(np.abs(q - np.median(q))))   # robust std
    ne = neff[m]
    return {"texels": int(cov.sum()), "measured": int(m.sum()), "raw_sigma_rel": sig, "neff_median": float(np.median(ne)), "neff_p10": float(np.percentile(ne, 10)),
            "after_sigma_rel_median": float(np.median(sig / np.sqrt(ne))), "after_sigma_rel_p90": float(np.percentile(sig / np.sqrt(ne), 90)),
            "s0_median_m": float(np.median(s0[m])), "L_median": float(np.median(L[m]))}


out = {}
for a in ASSETS:
    sts = frag["instances"][a]["lightmapST"]
    sizes = [round(st[0] * W) for st in sts]
    big = max(sizes)
    idx = [i for i, s in enumerate(sizes) if s == big][:12]
    rows = []
    for i in idx:
        su, sv, ou, ov = sts[i]
        x0, yt = round(ou * W), round(ov * H)
        w, h = round(su * W), round(sv * H)
        rg = region(x0, H - yt - h, w, h)   # region() takes the bottom-origin y
        a_ = analyse(rg)
        if a_:
            rows.append(a_)
    if not rows:
        continue
    agg = {k: float(np.median([r[k] for r in rows])) for k in rows[0]}
    agg["instances"] = len(rows); agg["rect_px"] = big
    out[a] = agg
    print(f"{a:28s} rect {big:4d} px x{len(rows):2d}: raw sigma {agg['raw_sigma_rel']:.3f}  N_eff median {agg['neff_median']:.1f} (p10 {agg['neff_p10']:.1f})  after {agg['after_sigma_rel_median']:.3f} (p90 {agg['after_sigma_rel_p90']:.3f})  s0 {agg['s0_median_m']:.3f} m")
json.dump(out, open(OUTJ, "w"), indent=1)
