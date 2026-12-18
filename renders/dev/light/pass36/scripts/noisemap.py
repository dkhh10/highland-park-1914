"""Light pass 36 item 5: texel noise of the shipped bg (or inst) atlas per placement rect (noise35e.py's residual: relative
residual against the four neighbours, robust sigma), with the rect's texel count, mean L and the asset. The shipped atlas
is after the denoiser, so sigma here understates the raw noise (35e: bg 0.063 shipped vs 0.173 predicted after); it ranks
where the noise is. <blender python> -I noisemap.py <atlas.webp> <bg|inst>"""
import json, sys
import numpy as np
import OpenImageIO as oiio
f, kind = sys.argv[1:3]
i = oiio.ImageInput.open(f); s = i.spec(); A = i.read_image(0, 0, 0, s.nchannels, "float").reshape(s.height, s.width, s.nchannels); i.close()
m = json.load(open("assets/light/shop_se.lightmap.json"))
rng = m["atlases"]["bg" if kind == "bg" else "inst"]["range"] if kind == "inst" else (m["atlases"].get("bg") or {}).get("range", 1)
L = (A[..., :3] ** 2.2) @ np.array([0.2126, 0.7152, 0.0722])
H, W = L.shape
cov = A[..., :3].max(-1) > 0.002
sh = lambda a, dy, dx: np.roll(np.roll(a, dy, 0), dx, 1)
n4 = cov & sh(cov, 1, 0) & sh(cov, -1, 0) & sh(cov, 0, 1) & sh(cov, 0, -1)
m4 = (sh(L, 1, 0) + sh(L, -1, 0) + sh(L, 0, 1) + sh(L, 0, -1)) / 4
r = np.where(n4 & (L > 0) & (m4 > 0), (L - m4) / np.maximum((L + m4) / 2, 1e-9) / np.sqrt(1.25), np.nan)
if kind == "bg":
    items = [(k, v["asset"], v["lightmapST"]) for k, v in m["background"]["placements"].items() if "lightmapST" in v]
else:
    items = []
    for a, lst in m["instances"].items() if "instances" in m else []:
        for j, st in enumerate(lst):
            items.append((f"{a}#{j}", a, st))
rows = []
for k, a, st in items:
    x0, x1 = int(round(st[2] * W)), int(round((st[2] + st[0]) * W)); y0, y1 = int(round(st[3] * H)), int(round((st[3] + st[1]) * H))
    rr = r[y0:y1, x0:x1]; ll = L[y0:y1, x0:x1]
    ok = np.isfinite(rr)
    if ok.sum() < 30:
        continue
    q = rr[ok]
    rows.append((1.4826 * np.median(np.abs(q - np.median(q))), int(ok.sum()), float(ll[ok].mean()), k, a))
rows.sort(reverse=True)
tot = sum(n for _, n, _, _, _ in rows)
allq = r[np.isfinite(r)]
print(f"{kind}: {len(rows)} rects, {tot} texels; whole-atlas sigma {1.4826 * np.median(np.abs(allq - np.median(allq))):.4f}")
cum = 0
for sg, n, lm, k, a in rows[:25]:
    cum += n
    print(f"  {sg:.3f} n {n:6d} ({cum / tot:5.1%} cum) L {lm:.4g} {k} {a}")
# by asset
by = {}
for sg, n, lm, k, a in rows:
    by.setdefault(a, []).append((sg, n))
print("by asset (texel-weighted sigma, texels):")
for a, v in sorted(by.items(), key=lambda kv: -sum(n for _, n in kv[1])):
    n = sum(x for _, x in v); print(f"  {a:40s} {sum(s * x for s, x in v) / n:.3f} {n:7d} ({n / tot:.1%})")
