"""Light pass 39 item 1: haze source (sphere-mean radiance c0 and band-1 moment) from path-traced panoramas outside
the coarse probe grid, against what the runtime's hazeSourceSH reads there (the grid clamps at its edge: X 493 ft).
python panohaze39.py <panodir> [--json out.json]"""
import base64, json, math, os, sys
import numpy as np
ROOT = os.getcwd()
D = sys.argv[1]
PJ = json.load(open(os.path.join(ROOT, "assets/light/shop_se.probes.json")))
nx, ny, nz = PJ["dims"]
raw = base64.b64decode(PJ["sh"]["data"])
SH = np.frombuffer(raw, dtype="<f2").astype(np.float64).reshape(nz, ny, nx, 9, 3)
Y0, Y1 = 0.28209479177387814, 0.4886025119029199
REC = np.array([0.2126, 0.7152, 0.0722])


def rt_source(X, Y, Z):
    """hazeSourceSH's m0 (rgb) and b (world x, y=up, z=-Y) at a plant point, with the texture's clamp."""
    fx = np.clip((X - PJ["origin_ft"]["X"]) / PJ["step_ft"], 0, nx - 1)
    fy = np.clip((Y - PJ["origin_ft"]["Y"]) / PJ["step_ft"], 0, ny - 1)
    Zs = PJ["Z_ft"]; fz = 0.0
    for k in range(nz - 1):
        fz += min(max((Z - Zs[k]) / (Zs[k + 1] - Zs[k]), 0), 1)
    acc = np.zeros((9, 3))
    for (i, wi) in ((int(math.floor(fx)), 1 - (fx - math.floor(fx))), (min(int(math.floor(fx)) + 1, nx - 1), fx - math.floor(fx))):
        for (j, wj) in ((int(math.floor(fy)), 1 - (fy - math.floor(fy))), (min(int(math.floor(fy)) + 1, ny - 1), fy - math.floor(fy))):
            for (k, wk) in ((int(math.floor(fz)), 1 - (fz - math.floor(fz))), (min(int(math.floor(fz)) + 1, nz - 1), fz - math.floor(fz))):
                acc += wi * wj * wk * SH[k, j, i]
    m0 = np.maximum(acc[0] * Y0, 0)
    b = np.array([acc[3] @ REC, acc[1] @ REC, acc[2] @ REC]) * Y1   # x, y (up), z
    return m0, b


out = {}
rows = []
for f in sorted(os.listdir(D)):
    if not f.endswith(".npz"):
        continue
    z = np.load(os.path.join(D, f))
    pid = f[5:-4]
    X, Y, Zf = [float(v) for v in z["plant_ft"]]
    L = np.stack([z["Combined_R"], z["Combined_G"], z["Combined_B"]], -1).astype(np.float64)
    H, W = L.shape[:2]
    lat = (0.5 - (np.arange(H) + 0.5) / H) * math.pi
    lon = ((np.arange(W) + 0.5) / W) * 2 * math.pi
    wgt = np.cos(lat)[:, None] * np.ones((1, W))
    wgt /= wgt.sum()
    c0 = (L * wgt[..., None]).sum((0, 1))
    lum = L @ REC
    up = (lum * wgt * np.sin(lat)[:, None]).sum()
    hx = (lum * wgt * (np.cos(lat)[:, None] * np.cos(lon)[None, :])).sum()
    hy = (lum * wgt * (np.cos(lat)[:, None] * np.sin(lon)[None, :])).sum()
    b = 3 * np.array([hx, up, hy])          # band-1 x Y1, as hazeSourceSH's b (horizontal axes up to a rotation)
    m0r, br = rt_source(X, Y, Zf)
    l0, l0r = c0 @ REC, m0r @ REC
    r = {"id": pid, "plant_ft": [X, Y, Zf], "pt": {"c0": c0.tolist(), "c0_lum": l0, "b_up": b[1], "b_hor": float(math.hypot(b[0], b[2])), "gs": float(np.linalg.norm(b) / (3 * l0))},
         "rt": {"c0": m0r.tolist(), "c0_lum": l0r, "b_up": float(br[1]), "b_hor": float(math.hypot(br[0], br[2])), "gs": float(min(np.linalg.norm(br) / (3 * max(l0r, 1e-9)), 0.95))},
         "ratio_c0": l0 / max(l0r, 1e-12)}
    out[pid] = r
    rows.append(r)
print("id              X     Y     Z |  PT c0    gs   up/|b| |  RT c0    gs   up/|b| | PT/RT c0")
for r in sorted(rows, key=lambda r: (r["id"][0], r["plant_ft"][2], r["plant_ft"][0], r["plant_ft"][1])):
    p, q = r["pt"], r["rt"]
    print(f"{r['id']:14s} {r['plant_ft'][0]:5.0f} {r['plant_ft'][1]:5.0f} {r['plant_ft'][2]:4.0f} | {p['c0_lum']:.5f} {p['gs']:.2f} {p['b_up'] / max(math.hypot(p['b_up'], p['b_hor']), 1e-12):+.2f} | {q['c0_lum']:.5f} {q['gs']:.2f} {q['b_up'] / max(math.hypot(q['b_up'], q['b_hor']), 1e-12):+.2f} | {r['ratio_c0']:.2f}")
if "--json" in sys.argv:
    json.dump(out, open(sys.argv[sys.argv.index("--json") + 1], "w"), indent=1)
