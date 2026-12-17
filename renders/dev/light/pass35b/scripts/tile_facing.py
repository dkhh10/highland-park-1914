"""Light pass 35b: mean baked radiance (inst atlas, decoded per lightmap.json encoding) per material and facing
(down ny<-0.5, up ny>0.5, side +-x/+-z) of an instanced asset, area-weighted, over its first N instance rects.
Triangles come from tris_dump.ts. <blender python> -I tile_facing.py <tris.json> <lm.json> <atlas.webp> <assetId> [N]"""
import json, sys
from collections import defaultdict
import numpy as np
import OpenImageIO as oiio
tj, lmj, atl, aid = sys.argv[1:5]
N = int(sys.argv[5]) if len(sys.argv) > 5 else 40
T = json.load(open(tj))
ny = np.array([t[0] for t in T]); area = np.array([t[1] for t in T]); uc = np.array([t[2] for t in T]); vc = np.array([t[3] for t in T])
nx = np.array([t[5] for t in T]); nz = np.array([t[6] for t in T])
def face(i):
    if ny[i] < -0.5: return "down"
    if ny[i] > 0.5: return "up"
    return ("+x" if nx[i] > 0 else "-x") if abs(nx[i]) > abs(nz[i]) else ("+z" if nz[i] > 0 else "-z")
key = np.array([T[i][4] + " " + face(i) for i in range(len(T))])
lm = json.load(open(lmj)); ATL = sys.argv[6] if len(sys.argv) > 6 else "inst"
IDX = json.loads(sys.argv[7]) if len(sys.argv) > 7 else None
st = (np.array(lm["instances"][aid]["lightmapST"])[IDX] if IDX else np.array(lm["instances"][aid]["lightmapST"])[:N]) if ATL == "inst" else np.array([[1.0, 1.0, 0.0, 0.0]]); rng = lm["atlases"][ATL]["range"]
i = oiio.ImageInput.open(atl); s = i.spec(); im = i.read_image(0, 0, 0, 3, "uint8").reshape(s.height, s.width, 3).astype(np.float64) / 255.0; i.close()
H, W = im.shape[:2]
lum = (im ** 2.2 * rng) @ np.array([0.2126, 0.7152, 0.0722])
res = defaultdict(list)
for r in st:
    x = np.clip(((uc * r[0] + r[2]) * W).astype(int), 0, W - 1); y = np.clip(((vc * r[1] + r[3]) * H).astype(int), 0, H - 1)
    L = lum[y, x]
    for k in set(key):
        m = key == k
        res[k].append((L[m] * area[m]).sum() / area[m].sum())
for k in sorted(res):
    print(f"{k:40s} area {area[key == k].sum():7.3f}  L {np.mean(res[k]):.5f}")
