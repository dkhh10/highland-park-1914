"""K2: analytic inverse-square flash E/pi on pass 34's proxy capsule (shop_se.json bakeSettings.lineProbes.proxyMan,
pt34.py add_man geometry) at the near man's position, front faces 1.0-1.5 m, averaged per camera pixel (weights
|cos to camera| / d_cam^2), with the runtime flash (rt35k2: SpotLight I, position). No shadow, no daylight.
Run with any python3 + numpy.  <blender python> -I k2_capsule.py build/p35a/k2/R111_k2.json"""
import json, sys
import numpy as np
J = json.load(open(sys.argv[1]))
pm = json.load(open("world/lighting/shop_se.json"))["bakeSettings"]["lineProbes"]["proxyMan"]
fl = J["flash"]["flashShadow"]; I = fl["intensity"]
w2b = lambda p: np.array([p[0], -p[2], p[1]])                 # world (x, y up, z) -> Blender (X, Y, Z up)
L = w2b(fl["position"]); C = w2b(J["cameraPose"]["position"]); M = w2b(J["who"][0]["pos"])
yaw = J["who"][0]["yaw"]
h, rl, rd = pm["height_m"], pm["radiusLateral_m"], pm["radiusDepth_m"]
# parametric ellipsoid-capped capsule as add_man: unit sphere scaled, z = z*rd + (h - rd if up else rd)
th, ph = np.meshgrid(np.linspace(0, np.pi, 801), np.linspace(-np.pi, np.pi, 1601), indexing="ij")
x, y, z = np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)
P = np.stack([x * rl, y * rd, z * rd + np.where(z > 0, h - rd, rd)], -1)
Nn = np.stack([x / rl, y / rd, z / rd], -1); Nn /= np.linalg.norm(Nn, axis=-1, keepdims=True)
# the straight side between the caps (the sphere's equator stretched to h - 2 rd): sample it too
zz, pp = np.meshgrid(np.linspace(rd, h - rd, 400), np.linspace(-np.pi, np.pi, 1601), indexing="ij")
P2 = np.stack([np.cos(pp) * rl, np.sin(pp) * rd, zz], -1); N2 = np.stack([np.cos(pp) / rl, np.sin(pp) / rd, 0 * zz], -1); N2 /= np.linalg.norm(N2, axis=-1, keepdims=True)
P = np.concatenate([P.reshape(-1, 3), P2.reshape(-1, 3)]); Nn = np.concatenate([Nn.reshape(-1, 3), N2.reshape(-1, 3)])
R = np.array([[np.cos(yaw), -np.sin(yaw), 0], [np.sin(yaw), np.cos(yaw), 0], [0, 0, 1]])
P = P @ R.T + M; Nn = Nn @ R.T
vc = C - P; dc = np.linalg.norm(vc, axis=-1); cc = (Nn * vc).sum(-1) / dc
vl = L - P; dl = np.linalg.norm(vl, axis=-1); cl = np.clip((Nn * vl).sum(-1) / dl, 0, None)
E = I * cl / (np.pi * dl ** 2)
band = (cc > 0) & (P[:, 2] >= 1.0) & (P[:, 2] <= 1.5)
wgt = cc / dc ** 2                                              # projected pixel weight of each surface sample
print(json.dumps({"I": I, "lamp_B": L.round(3).tolist(), "cam_B": C.round(3).tolist(), "man_B": M.round(3).tolist(), "capsule": pm,
  "capsule_front_1.0_1.5_E_over_pi_pixel_mean": float((E[band] * wgt[band]).sum() / wgt[band].sum()),
  "median_cam_dist": float(np.median(dc[band])), "median_lamp_dist": float(np.median(dl[band])), "median_cos_lamp": float(np.median(cl[band])),
  "E_over_pi_if_cos1_at_median_lamp_dist": float(I / (np.pi * np.median(dl[band]) ** 2))}, indent=1))
