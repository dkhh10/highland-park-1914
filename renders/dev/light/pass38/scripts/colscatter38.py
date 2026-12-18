"""Light pass 38 item 2: texel-to-texel scatter of the column rects (env.shop.column, column_mark) in the instance atlas.
Per covered texel: |ln(L / mean of its covered 8-neighbours)| (any normal), for the raw bake and encoded atlases.
  <blender python> colscatter38.py <part_inst.json> <rawdir> <atlas.webp> [...]"""
import json, sys
import numpy as np, OpenImageIO as o
REC = np.array([.2126, .7152, .0722], np.float32)
fr, raw, atl = sys.argv[1], sys.argv[2], sys.argv[3:]
inst = json.load(open(fr))["instances"]
D = np.load(f"{raw}/inst_AB_DIFFUSE.npy", mmap_mode="r"); H, W = D.shape[:2]
mask = np.zeros((H, W), bool)
for a in ("env.shop.column", "env.shop.column_mark"):
    for su, sv, ou, ow in inst[a]["lightmapST"]:
        x0, s = int(round(ou * W)), int(round(su * W)); y0 = int(round((1 - sv - ow) * H))
        mask[y0:y0 + s, x0:x0 + s] = True
cov = (np.asarray(D[..., 3]) > 0.5) & mask
def rd(f):
    i = o.ImageInput.open(f); s = i.spec(); a = i.read_image(0, 0, 0, 3, "float").reshape(s.height, s.width, 3); i.close()
    return (a[::-1] ** 2.2) @ REC          # bottom-up like the raw arrays; monotone decode is enough for ratios
def scat(L):
    num = np.zeros_like(L); cnt = np.zeros_like(L)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                c = np.roll(np.roll(cov, dy, 0), dx, 1); v = np.roll(np.roll(L, dy, 0), dx, 1)
                num += np.where(c, v, 0); cnt += c
    m = cov & (cnt > 0) & (L > 0)
    r = np.abs(np.log(L[m] / np.maximum(num[m] / cnt[m], 1e-12)))
    return m.sum(), np.median(r), np.percentile(r, 90), np.percentile(r, 99), np.exp(np.percentile(r, 99))
Lr = np.asarray(D[..., :3]) @ REC
print("raw  n %d |ln ratio to neighbours| p50 %.3f p90 %.3f p99 %.3f (x%.2f)" % scat(Lr))
for f in atl:
    print("%-40s n %d p50 %.3f p90 %.3f p99 %.3f (x%.2f)" % ((f.split('/')[-1],) + scat(rd(f))))
