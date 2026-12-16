"""Light pass 33 step C, path-trace side only: far-field pixels (non-floor, >= 30 m) of each view,
grouped by material and object class: share of pixels, path-trace irradiance E/pi, the coarse
probe SH irradiance at the same points and normals (diag_far.py functions), and their ratio.
  P33_REF=<ref dir> <blender python> build/p33/diag_far_pt.py R111 W02 R004 W04
"""
import json
import os
import sys
from collections import defaultdict

import numpy as np

sys.argv, VIEWS = sys.argv[:1], sys.argv[1:]
os.environ.setdefault("RTDIR", "/nonexistent")
src = open(os.path.join(os.path.dirname(__file__), "diag_far.py")).read()
src = src[: src.index("res = {}")]
exec(compile(src, "diag_far.py", "exec"))

for view in VIEWS:
    seeds = sorted(int(f.split("_s")[1].split(".")[0]) for f in os.listdir(REF) if f.startswith(f"ref_{view}_s") and f.endswith(".npz"))
    D = [np.load(os.path.join(REF, f"ref_{view}_s{s}.npz")) for s in seeds]
    d0 = D[0]
    cam = d0["cam"]
    P = np.stack([d0["Position_X"], d0["Position_Y"], d0["Position_Z"]], -1)
    Nn = np.stack([d0["Normal_X"], d0["Normal_Y"], d0["Normal_Z"]], -1)
    valid = np.abs(P).sum(-1) > 1e-6
    mi = np.rint(d0["Material Index_X"]).astype(int)
    oi = np.rint(d0["Object Index_X"]).astype(int)
    floor = (mi == 1) & (np.abs(P[..., 2]) < 0.15) & valid
    dist = np.linalg.norm(P - cam, axis=-1)
    irr = np.mean([sum(W[i] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    dif = np.mean([sum(W[i] * d[f"Diffuse Color_{c}"] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    glo = np.mean([sum(W[i] * d[f"Glossy Color_{c}"] * (d[f"Glossy Direct_{c}"] + d[f"Glossy Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    m = valid & ~floor & (dist >= 30.0)
    idx = np.nonzero(m)
    p = P[idx] / FT
    n = Nn[idx]
    nw = np.stack([n[:, 0], n[:, 2], -n[:, 1]], -1)
    pirr = sh_irr(tri(p[:, 0], p[:, 1], p[:, 2]), nw)
    dn, dxy = nearest_probe(p[:, 0], p[:, 1], p[:, 2])
    I, Dd, G = irr[idx], dif[idx], glo[idx]
    mats = np.array([MAT.get(int(x), f"#{x}") for x in mi[idx]])
    objs = np.array([objclass(OBJ.get(int(x), f"#{x}")) for x in oi[idx]])
    print(f"\n== {view}: far-field pixels {len(I)}; PT diffuse mean {Dd.mean():.3e}, glossy {G.mean():.3e}; PT irr {I.mean():.4f}; probe SH irr at the PT points {pirr.mean():.4f} (x{pirr.mean() / I.mean():.2f})")
    print(f"   X ft {np.percentile(p[:, 0], [5, 50, 95]).round(0)}, Y ft {np.percentile(p[:, 1], [5, 50, 95]).round(0)}, Z ft {np.percentile(p[:, 2], [5, 50, 95]).round(1)}; dist m {np.percentile(dist[idx], [5, 50, 95]).round(0)}")

    def tab(title, keys, top=14):
        g = defaultdict(list)
        for i, k in enumerate(keys):
            g[k].append(i)
        print(f"  -- {title}: key | px share | PT diffuse share | PT irr | probe irr | probe/PT | PT albedo-ish (dif/irr) | Z ft median")
        for k, ii in sorted(g.items(), key=lambda kv: -len(kv[1]))[:top]:
            ii = np.array(ii)
            print(f"     {str(k):46s} {len(ii) / len(I):6.3f} {Dd[ii].sum() / Dd.sum():6.3f} {I[ii].mean():.4f} {pirr[ii].mean():.4f} {pirr[ii].mean() / max(I[ii].mean(), 1e-9):6.2f} {Dd[ii].sum() / max(I[ii].sum(), 1e-12):.3f} {np.median(p[ii, 2]):5.1f}")

    tab("material", mats)
    tab("object class", objs)
    hb = np.where(p[:, 2] < 3, "Z<3", np.where(p[:, 2] < 6, "Z 3-6", np.where(p[:, 2] < 10, "Z 6-10", np.where(p[:, 2] < 14, "Z 10-14", "Z>=14"))))
    tab("height", hb)
    db = np.where(dn < 3, "d<3ft", np.where(dn < 6, "d 3-6", np.where(dn < 10, "d 6-10", "d>=10")))
    tab("3-D distance to nearest coarse probe", db)
    nb = np.where(n[:, 2] > 0.5, "up", np.where(n[:, 2] < -0.5, "down", "side"))
    tab("normal", nb)
