"""K2: PT flash Diffuse Direct (albedo-free, E/pi) against the analytic inverse-square I cos / (pi d^2) on every pixel of
R111 with a position (capsule run), by band; per channel too (the PT flash colour is (1, 0.97, 0.92)).
  <blender python> -I k2_pt_all.py build/p35a/pt_man build/p35a/k2"""
import json, os, sys
import numpy as np
PTD, KD = sys.argv[1:3]
J = json.load(open(os.path.join(KD, "R111_k2.json"))); fl = J["flash"]["flashShadow"]; I = fl["intensity"]
L = np.array([fl["position"][0], -fl["position"][2], fl["position"][1]])
day, full = (np.load(os.path.join(PTD, f"pt_R111_{n}.npz")) for n in ("day", "full"))
g3 = lambda d, k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
P = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1).astype(np.float64)
N = np.stack([day["Normal_X"], day["Normal_Y"], day["Normal_Z"]], -1).astype(np.float64)
cam = day["cam"]; valid = np.abs(P).sum(-1) > 1e-6; mi = day["Material Index_X"]
dd = g3(full, "Diffuse Direct") - g3(day, "Diffuse Direct")
vl = L - P; dl = np.linalg.norm(vl, axis=-1); cl = np.clip((N * vl).sum(-1) / np.maximum(dl, 1e-9), 0, None)
E = I * cl / (np.pi * dl ** 2)
dist = np.linalg.norm(P - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & valid
cap = (np.abs(mi - 900) < 0.5) & valid
lit = valid & (E > 1e-4) & (dd.max(-1) > 1e-6)
out = {}
for nm, m in (("capsule (mat 900)", cap & lit), ("floor near 2-6 m", floor & lit & (dist >= 2) & (dist < 6)), ("floor mid 6-15 m", floor & lit & (dist >= 6) & (dist < 15)), ("all lit, not capsule", lit & ~cap)):
    if not m.any(): continue
    r = dd[m] / E[m][:, None]
    out[nm] = {"n": int(m.sum()), "median ratio R,G,B": [round(float(np.median(r[:, c])), 3) for c in range(3)], "p75 B": round(float(np.percentile(r[:, 2], 75)), 3), "p90 B": round(float(np.percentile(r[:, 2], 90)), 3)}
print(json.dumps(out, indent=1))
