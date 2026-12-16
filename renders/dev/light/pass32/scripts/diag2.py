import numpy as np, sys
sys.path.insert(0, 'world/blender')
import light_finalize as F
v = np.load('build/light/probes_dirs26.npy').astype(float)
sh = np.load('build/light/probes_sh.npy').astype(float)
L = F.LUM
lv = v @ L
s2, s3 = 1 / 2 ** .5, 1 / 3 ** .5
dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
for a, b in ((0, 1), (0, 2), (1, 2)):
    for sa in (1, -1):
        for sb in (1, -1):
            q = [0., 0., 0.]; q[a], q[b] = sa * s2, sb * s2; dirs.append(q)
dirs += [(sx * s3, sy * s3, sz * s3) for sx in (1, -1) for sy in (1, -1) for sz in (1, -1)]
D = np.array(dirs)
E = np.einsum('kl,nl->nk', F.sh9(D), (sh @ L) / F.SH_BAND)
mean = (sh[:, 0] @ L) * 0.282095
# ambient cube from the six faces along each direction
f = lv[:, :6]
d2 = D ** 2
C = np.zeros_like(E)
for k, (x, y, z) in enumerate(D):
    C[:, k] = d2[k, 0] * (f[:, 0] if x > 0 else f[:, 1]) + d2[k, 1] * (f[:, 2] if y > 0 else f[:, 3]) + d2[k, 2] * (f[:, 4] if z > 0 else f[:, 5])
for name, X in (('SH L2', E), ('cube', C)):
    r = np.abs(X - lv) / mean[:, None]
    r20 = r[:, 6:]
    print(name, 'all p50/p90/p99', np.round(np.percentile(r, [50, 90, 99]), 4), '| 20 diag dirs p50/p90/p99', np.round(np.percentile(r20, [50, 90, 99]), 4))
    nz = 4
    print('   p99 by level', [round(float(np.percentile(r.reshape(nz, -1, 26)[k], 99)), 3) for k in range(nz)])
    print('   p99 by dir', np.round(np.percentile(r, 99, axis=0), 2))
