"""Light pass 38 item 1: the floor's probe specular per 20 ft probe cell (cell centred on a coarse probe, +-10 ft),
mid and far bands (6-40 m), against the path trace: PT glossy (Direct + Indirect, 'glossy in', i.e. the lobe-averaged
radiance), PT Glossy Color (the directional albedo the PT applies), their product, and the runtime's specular as drawn
(bare_f0 - bare_f0_nospec, cmp34 inversion). Luminance sums / means over fully covered floor pixels.
  <blender python> -I cell38.py <ptdir> <rtdir> VIEW [VIEW ...] [--cells X,Y;X,Y]   (default: every cell with >= 150 px)
"""
import json, math, os, sys
import numpy as np

A = sys.argv[1:]
CELLS = None
if "--cells" in A:
    i = A.index("--cells")
    CELLS = [tuple(float(v) for v in c.split(",")) for c in A[i + 1].split(";")]
    A = A[:i] + A[i + 2:]
PTD, RTD, VIEWS = A[0], A[1], A[2:]
sys.argv = [sys.argv[0], PTD, RTD, VIEWS[0]]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "split37.py")).read().split("d = np.load")[0])
FT = 0.3048
PJ = json.load(open(os.path.join(ROOT, "assets/light/shop_se.probes.json")))
OX, OY, ST = PJ["origin_ft"]["X"], PJ["origin_ft"]["Y"], PJ["step_ft"]
res = {}
for V in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{V}_day.npz"))
    g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
    h, w = d["Combined_R"].shape
    Pb = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    valid = np.abs(Pb).sum(-1) > 1e-6
    dist = np.linalg.norm(Pb - d["cam"], axis=-1)
    floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(Pb[..., 2]) < 0.15) & valid & (dist >= 6) & (dist < 40)
    ex = json.load(open(os.path.join(RTD, f"{V}.json")))["exposure"]
    c = lambda k: down(inv(load_png(os.path.join(RTD, f"{V}_{k}.png")), ex), h, w)
    spec = c("bare_f0") - c("bare_f0_nospec")
    gin = g3(d, "Glossy Direct") + g3(d, "Glossy Indirect")
    gcol = g3(d, "Glossy Color")
    NV = np.abs(d["cam"][2] - Pb[..., 2]) / np.maximum(dist, 1e-6)
    Xft, Yft = Pb[..., 0] / FT, Pb[..., 1] / FT
    ix = np.round((Xft - OX) / ST)
    iy = np.round((Yft - OY) / ST)
    cells = sorted(set(zip(ix[floor].astype(int).tolist(), iy[floor].astype(int).tolist())))
    print(f"{V}: cell (X,Y ft)   n    NV    PTcol   PTin      RT/PTgloss  RT/(PTin)  dist m")
    for cx, cy in cells:
        X0, Y0 = OX + cx * ST, OY + cy * ST
        if CELLS and (X0, Y0) not in CELLS:
            continue
        m = floor & (ix == cx) & (iy == cy)
        n = int(m.sum())
        if n < 150:
            continue
        L = lambda a: float((a[m] @ REC).sum())
        r_g = L(spec) / L(gin * gcol)
        r_i = L(spec) / L(gin)
        print(f"  {X0:4.0f},{Y0:4.0f}  {n:6d}  {NV[m].mean():.3f}  {float((gcol[m] @ REC).mean()):.4f}  {float((gin[m] @ REC).mean()):.5f}   {r_g:5.2f}      {r_i:.4f}    {dist[m].mean():.1f}")
        res.setdefault(V, {})[f"{X0:.0f},{Y0:.0f}"] = {"n": n, "NV": float(NV[m].mean()), "PTcol": float((gcol[m] @ REC).mean()), "PTin": float((gin[m] @ REC).mean()), "RT_over_PTgloss": r_g}
json.dump(res, open(os.path.join(RTD, "cell38.json"), "w"), indent=1)
