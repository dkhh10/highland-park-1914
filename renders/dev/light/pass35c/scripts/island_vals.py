"""Light pass 35c: baked texels per triangle group of one instanced asset (glTF tris dump), for chosen instance
indices: mean over texels whose centre lies inside the triangle ('inside') in the linear EXR atlas, and the same
group's count of inside texels. <blender python> -I island_vals.py <tris.json> <lightmap.json> <atlas.exr> <asset> '[idx,...]'"""
import json, sys
from collections import defaultdict
import numpy as np
import OpenImageIO as oiio
tj, lmj, exr, aid, idxs = sys.argv[1:6]
T = json.load(open(tj)); lm = json.load(open(lmj))
STs = np.array(lm["instances"][aid]["lightmapST"])[json.loads(idxs)]
i = oiio.ImageInput.open(exr); s = i.spec(); im = i.read_image(0, 0, 0, 3, "float").reshape(s.height, s.width, 3); i.close()
H, W = im.shape[:2]
lum = im @ np.array([0.2126, 0.7152, 0.0722])
def grp(t):
    n = np.round(np.array(t["n"]) * 2) / 2
    return f'{t["mat"]} n({n[0]:g},{n[1]:g},{n[2]:g})'
acc = defaultdict(lambda: [0.0, 0, 0.0])
for st in STs:
    for t in T:
        uv = np.array(t["uv"]) * st[:2] + st[2:]
        P = uv * [W, H]
        x0, y0 = np.floor(P.min(0)).astype(int); x1, y1 = np.ceil(P.max(0)).astype(int)
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        a, b, c = P
        def ed(p, q, X, Y):
            return (q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0])
        e0, e1, e2 = ed(a, b, xs, ys), ed(b, c, xs, ys), ed(c, a, xs, ys)
        ins = ((e0 >= 0) & (e1 >= 0) & (e2 >= 0)) | ((e0 <= 0) & (e1 <= 0) & (e2 <= 0))
        g = grp(t)
        acc[g][2] += t["area"]
        if ins.any():
            yy = np.clip(ys[ins].astype(int), 0, H - 1); xx = np.clip(xs[ins].astype(int), 0, W - 1)
            acc[g][0] += lum[yy, xx].sum(); acc[g][1] += int(ins.sum())
for g, (sm, n, ar) in sorted(acc.items(), key=lambda kv: -kv[1][2]):
    print(f"{g:44s} area/inst {ar/len(STs):7.2f}  inside texels/inst {n/len(STs):7.1f}  mean L {sm/max(n,1):.5f}")
