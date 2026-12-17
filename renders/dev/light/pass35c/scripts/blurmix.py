"""Light pass 35c: how much of the masked Gaussian (light_pass.py denoise_and_dilate, sigma 1.2 texels) of each
covered texel of one triangle group comes from texels of OTHER triangle groups (and other islands), for chosen
instances. Texel ownership by centre-inside (as Cycles' coverage). Values from the shipped bake's linear EXR.
 <blender python> -I blurmix.py <tris.json> <lightmap.json> <atlas.exr> <asset> '[idx,...]' [sigma]"""
import json, sys
from collections import defaultdict
import numpy as np
import OpenImageIO as oiio
tj, lmj, exr, aid, idxs = sys.argv[1:6]
SIG = float(sys.argv[6]) if len(sys.argv) > 6 else 1.2
T = json.load(open(tj)); lm = json.load(open(lmj))
STs = np.array(lm["instances"][aid]["lightmapST"])[json.loads(idxs)]
i = oiio.ImageInput.open(exr); s = i.spec(); im = i.read_image(0, 0, 0, 3, "float").reshape(s.height, s.width, 3); i.close()
H, W = im.shape[:2]
lum = im @ np.array([0.2126, 0.7152, 0.0722])
def grp(t):
    n = np.round(np.array(t["n"]) * 2) / 2
    return f'{t["mat"]} n({n[0]:g},{n[1]:g},{n[2]:g})'
names = sorted(set(grp(t) for t in T)); gid = {n: k for k, n in enumerate(names)}
R = int(np.ceil(3 * SIG))
acc = defaultdict(lambda: np.zeros(4))
for st in STs:
    x0, y0 = int(st[2] * W) - 4, int(st[3] * H) - 4
    x1, y1 = int((st[0] + st[2]) * W) + 4, int((st[1] + st[3]) * H) + 4
    own = -np.ones((y1 - y0, x1 - x0), int)
    for t in T:
        P = (np.array(t["uv"]) * st[:2] + st[2:]) * [W, H] - [x0, y0]
        a, b, c = P
        bx0, by0 = np.floor(P.min(0)).astype(int); bx1, by1 = np.ceil(P.max(0)).astype(int)
        xs, ys = np.meshgrid(np.arange(bx0, bx1 + 1) + 0.5, np.arange(by0, by1 + 1) + 0.5)
        ed = lambda p, q: (q[0] - p[0]) * (ys - p[1]) - (q[1] - p[1]) * (xs - p[0])
        e0, e1, e2 = ed(a, b), ed(b, c), ed(c, a)
        ins = ((e0 >= 0) & (e1 >= 0) & (e2 >= 0)) | ((e0 <= 0) & (e1 <= 0) & (e2 <= 0))
        yy, xx = ys[ins].astype(int), xs[ins].astype(int)
        ok = (yy >= 0) & (yy < own.shape[0]) & (xx >= 0) & (xx < own.shape[1])
        own[yy[ok], xx[ok]] = gid[grp(t)]
    L = lum[y0:y1, x0:x1]
    for yy, xx in zip(*np.nonzero(own >= 0)):
        g0 = own[yy, xx]
        wsum = wother = vother = 0.0
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                y2, x2 = yy + dy, xx + dx
                if not (0 <= y2 < own.shape[0] and 0 <= x2 < own.shape[1]) or own[y2, x2] < 0:
                    continue
                wgt = np.exp(-(dx * dx + dy * dy) / (2 * SIG * SIG))
                wsum += wgt
                if own[y2, x2] != g0:
                    wother += wgt; vother += wgt * L[y2, x2]
        acc[names[g0]] += [1, wother / wsum, (vother / wother if wother else 0) , L[yy, xx]]
for nme, (n, fo, vo, v) in sorted(acc.items(), key=lambda kv: -kv[1][0]):
    print(f"{nme:44s} texels {int(n):6d}  weight from other groups {fo/n:.2f}  their mean L {vo/n:.4f}  own (blurred) L {v/n:.4f}")
