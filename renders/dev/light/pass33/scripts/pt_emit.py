"""Light pass 33 step C: which path-trace far-field surfaces emit (Emission pass), by material.
  P33_REF=<ref dir> <blender python> build/p33/pt_emit.py R111 W02 R004
"""
import json
import os
import sys
from collections import defaultdict

import numpy as np

W = np.array([0.2126, 0.7152, 0.0722])
REF = os.environ["P33_REF"]
im = json.load(open(f"{REF}/index_map.json"))
MAT = {int(k): v for k, v in im["materials"].items()}
for v in sys.argv[1:]:
    D = [np.load(f"{REF}/ref_{v}_s{s}.npz") for s in (1, 2)]
    d0 = D[0]
    P = np.stack([d0["Position_X"], d0["Position_Y"], d0["Position_Z"]], -1)
    valid = np.abs(P).sum(-1) > 1e-6
    mi = np.rint(d0["Material Index_X"]).astype(int)
    fl = (mi == 1) & (np.abs(P[..., 2]) < 0.15) & valid
    dist = np.linalg.norm(P - d0["cam"], axis=-1)
    m = valid & ~fl & (dist >= 30)
    em = np.mean([sum(W[i] * d[f"Emission_{c}"] for i, c in enumerate("RGB")) for d in D], 0)
    dif = np.mean([sum(W[i] * d[f"Diffuse Color_{c}"] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB")) for d in D], 0)
    g = defaultdict(lambda: [0, 0.0, 0.0])
    for k, e, dd in zip(mi[m], em[m], dif[m]):
        r = g[MAT.get(int(k), str(k))]
        r[0] += 1
        r[1] += e
        r[2] += dd
    print(v, "far-field px", int(m.sum()), "emitting share", round(float((em[m] > 1e-7).mean()), 3))
    for k, (n, e, dd) in sorted(g.items(), key=lambda kv: -kv[1][1])[:6]:
        print(f"   {k:36s} px {n:6d} emission share {e / em[m].sum():.3f} mean emission {e / n:.2e} mean diffuse {dd / n:.2e}")
