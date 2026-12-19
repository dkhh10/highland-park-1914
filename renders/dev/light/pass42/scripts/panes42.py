"""Light pass 42 task 3: the glazing of a view per pane cluster (PT glass pixels grouped by plan X, Y and height,
rounded to 1 ft cells merged into connected clusters of the PT's screen mask), runtime / PT per cluster with the
glass rebuilt from the 1/16 and 1/32 captures (cmp37 rule); per cluster the PT Environment share, the PT position
span and normal, and the screen box. Writes a crop pair of the worst cluster.
  <blender python> -I panes42.py <ptdir> <rtdir> VIEW <outdir>
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
A = sys.argv[1:]
sys.argv = [sys.argv[0], "x", "x", "x", "x"]
exec(compile(open(os.path.join(HERE, "cmp37.py")).read().split("res = {}")[0], "cmp37.py", "exec"))
PTD, RTD, VIEW, OUTD = A[0], A[1], A[2], A[3]
os.makedirs(OUTD, exist_ok=True)
FTM = 0.3048
d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
gx = lambda k: np.stack([d[f"{k}_X"], d[f"{k}_Y"], d[f"{k}_Z"]], -1).astype(np.float64)
h, w = d["Combined_R"].shape
cam = d["cam"]
Pp, Nn = gx("Position"), gx("Normal")
valid = np.abs(Pp).sum(-1) > 1e-6
idf = [f for f in os.listdir(PTD) if f.startswith("idmap_") and VIEW in f.replace(".json", "").split("_")]
idm = json.load(open(os.path.join(PTD, idf[0])))
gids = [v for k, v in idm["material"].items() if k.startswith("mat.env.glass")]
ptg = np.isin(np.rint(d["Material Index_X"]).astype(int), gids) & valid
pt = g3("Combined") @ ORTHO
env = g3("Environment") @ ORTHO
ex = json.load(open(os.path.join(RTD, f"{VIEW}.json")))["exposure"]
b16 = load_png(os.path.join(RTD, f"{VIEW}_bare_f0_glass16.png"))
b32 = load_png(os.path.join(RTD, f"{VIEW}_bare_f0_glass32.png"))
gm = np.abs(b16 - b32).max(-1) > 1.5 / 255
G16, G32 = inv(b16, ex)[0], inv(b32, ex)[0]
fix = G32 + 32 * (G16 - G32) * 31 / 32
rt_full = np.where(gm[..., None], fix, inv(load_png(os.path.join(RTD, f"{VIEW}_bare_f0.png")), ex)[0])
rt = down(rt_full, h, w) @ ORTHO
rtg = down(gm[..., None].astype(np.float64), h, w)[..., 0]
both = ptg & (rtg > 0.99)
# clusters: 4-connected components of `both` on screen whose plan positions stay within one 6 ft cell (split by cell)
cell = np.floor(Pp / FTM / np.array([6.0, 6.0, 3.0])).astype(int)
lab = np.full((h, w), -1)
cid = 0
for y in range(h):
    for x in range(w):
        if not both[y, x] or lab[y, x] >= 0:
            continue
        st = [(y, x)]
        lab[y, x] = cid
        key = tuple(cell[y, x])
        while st:
            cy, cx = st.pop()
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < h and 0 <= nx < w and both[ny, nx] and lab[ny, nx] < 0 and tuple(cell[ny, nx]) == key:
                    lab[ny, nx] = cid
                    st.append((ny, nx))
        cid += 1
tot_pt = pt[both].sum()
rows = []
for c in range(cid):
    m = lab == c
    n = int(m.sum())
    if n < 15:
        continue
    p = Pp[m].mean(0) / FTM
    rows.append({"n": n, "XYZ_ft": [round(float(v), 1) for v in p], "rt_pt": float(rt[m].sum() / max(pt[m].sum(), 1e-12)),
                 "pt_share": float(pt[m].sum() / tot_pt), "rt_excess_share": float((rt[m].sum() - pt[m].sum()) / tot_pt),
                 "pt_env_share": float(env[m].sum() / max(pt[m].sum(), 1e-12)), "normal": [round(float(v), 2) for v in Nn[m].mean(0)],
                 "box": [int(np.nonzero(m)[1].min()), int(np.nonzero(m)[1].max()), int(np.nonzero(m)[0].min()), int(np.nonzero(m)[0].max())],
                 "pt_med": float(np.median(pt[m])), "rt_med": float(np.median(rt[m]))})
rows.sort(key=lambda r: -abs(r["rt_excess_share"]))
print(f"== {VIEW}: glass both px {int(both.sum())}, band RT/PT {rt[both].sum() / tot_pt:.3f}; clusters {len(rows)}; largest |excess| first")
for r in rows[:12]:
    print(f"  XYZ {r['XYZ_ft']} n {r['n']:4d} RT/PT {r['rt_pt']:.2f} PT share {r['pt_share']:.3f} excess {r['rt_excess_share']:+.3f} env {r['pt_env_share']:.2f} N {r['normal']} box {r['box']} med PT {r['pt_med']:.4f} RT {r['rt_med']:.4f}")
json.dump(rows, open(os.path.join(OUTD, f"{VIEW}_panes.json"), "w"), indent=0)
if rows:
    x0, x1, y0, y1 = rows[0]["box"]
    x0, x1, y0, y1 = max(x0 - 25, 0), min(x1 + 25, w), max(y0 - 25, 0), min(y1 + 25, h)
    sc = np.percentile(pt[both], 99)
    tiles = [srgb_enc(np.clip(a[y0:y1, x0:x1] / sc, 0, 1)) for a in (pt, rt)]
    tiles = [np.repeat(np.repeat(t, 4, 0), 4, 1) for t in tiles]
    im = (np.concatenate([tiles[0], np.ones((tiles[0].shape[0], 6)), tiles[1]], 1) * 255).astype(np.uint8)
    fn = os.path.join(OUTD, f"{VIEW}_worst_pane_pt_rt.png")
    o = oiio.ImageOutput.create(fn)
    o.open(fn, oiio.ImageSpec(im.shape[1], im.shape[0], 1, "uint8"))
    o.write_image(np.ascontiguousarray(im[..., None]))
    o.close()
    print("  crop:", fn, "screen box (PT px)", (x0, x1, y0, y1))
