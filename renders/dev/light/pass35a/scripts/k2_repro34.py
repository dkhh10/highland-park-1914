"""K2: pass 34's shirt-albedo estimator (cmp34.py 'nearest man shirt') re-run on today's captures: runtime rt34 frames
(build/p35a/rtA, main's code) on the path trace's pixel grid, capsule band of the capsule path trace (pt_man), the
brightest half of the near man's flash frame. Then the same with the runtime's true albedo map and white-man light (k2).
  <blender python> -I k2_repro34.py build/p35a/pt_man build/p35a/rtA build/p35a/k2"""
import json, os, sys
import numpy as np
PTD, RTD, KD = sys.argv[1:4]
exec(open("renders/dev/light/pass34/scripts/ratiomap.py").read().split("rgb = lambda")[0].replace("PTD, RTD, VIEW, TERM, OUT = sys.argv[1:6]\n", ""))
day, full = (np.load(os.path.join(PTD, f"pt_R111_{n}.npz")) for n in ("day", "full"))
g3 = lambda d, k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
P = np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1); N = np.stack([day["Normal_X"], day["Normal_Y"], day["Normal_Z"]], -1)
cam = day["cam"]; valid = np.abs(P).sum(-1) > 1e-6; h, w = P.shape[:2]
man = json.load(open(os.path.join(KD, "R111_k2.json")))["who"][0]["pos"]
man_pt = valid & (np.hypot(P[..., 0] - man[0], P[..., 1] + man[2]) < 0.24) & (P[..., 2] < 1.70) & (P[..., 2] > 0.02)
front = (np.einsum("ijk,ijk->ij", N, cam - P) > 0); mpt = man_pt & front & (P[..., 2] >= 1.0) & (P[..., 2] <= 1.5)
lum = lambda x, m: float((x[m] @ ORTHO).mean())
pfl = lum(g3(full, "Combined") - g3(day, "Combined"), mpt) / 0.5
rj = json.load(open(os.path.join(RTD, "R111.json"))); ex = rj["exposure"]; fs = rj["fs"]
rd = {k: down(inv(load_png(os.path.join(RTD, f"R111_{k}.png")), ex), h, w) for k in ("men_f0", "men_f1", "bare_f1")}
diffm = np.abs(rd["men_f1"] - rd["bare_f1"]).max(-1) > 0.15 * np.abs(rd["bare_f1"]).max(-1) + 1e-5
cand = mpt & diffm; y1 = rd["men_f1"] @ ORTHO; sel = cand & (y1 >= np.median(y1[cand]))
rfl = (lum(rd["men_f1"], sel) - lum(rd["men_f0"], sel)) / fs
kd = json.load(open(os.path.join(KD, "R111_k2.json"))); exk = kd["real"]["exposure"]
A = down(load_png(os.path.join(KD, "R111_albedo.png")) ** 2.2, h, w) @ ORTHO
E = (down(inv(load_png(os.path.join(KD, "R111_white_f1.png")), exk), h, w) - down(inv(load_png(os.path.join(KD, "R111_white_f0.png")), exk), h, w)) @ ORTHO / kd["fs"]
print(json.dumps({"pt_capsule_flash_E_over_pi": pfl, "rt_flash_radiance_selected": rfl, "pass34_estimate_albedo": rfl / pfl, "n_sel": int(sel.sum()),
  "runtime_albedo_ortho_on_selected_px": float(A[sel].mean()), "runtime_flash_E_over_pi_on_selected_px": float(E[sel].mean()),
  "runtime_E_over_pt_E": float(E[sel].mean()) / pfl}, indent=1))
