import numpy as np, sys, math
sys.path.insert(0, 'world/blender')
import light_finalize as F
v = np.load('build/light/probes_dirs26.npy').astype(float) @ F.LUM
sh = np.load('build/light/probes_sh.npy').astype(float) @ F.LUM
s2, s3 = 1 / 2 ** .5, 1 / 3 ** .5
dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
for a, b in ((0, 1), (0, 2), (1, 2)):
    for sa in (1, -1):
        for sb in (1, -1):
            q = [0., 0., 0.]; q[a], q[b] = sa * s2, sb * s2; dirs.append(q)
dirs += [(sx * s3, sy * s3, sz * s3) for sx in (1, -1) for sy in (1, -1) for sz in (1, -1)]
Y = F.sh9(np.array(dirs))
mean = sh[:, 0] * 0.282095
Yd = F.sh9(F.fib_sphere())
for w in (1.75, 2, 2.5, 3, 4, 6, 10, 1e9):
    s = F.hanning(w) if w < 1e8 else np.ones(3)
    h = np.repeat(s, [1, 3, 5])
    E = np.einsum('kl,nl->nk', Y * h, sh / F.SH_BAND)
    Ec = np.maximum(E, 0)
    r = np.abs(Ec - v) / mean[:, None]
    Rd = np.einsum('kl,nl->nk', Yd * h, sh)
    print(f"w {w:8.3g} sigma {np.round(s,3)} irr p50 {np.percentile(r,50):.4f} p99 {np.percentile(r,99):.4f} irr<=0 {(E<=0).sum():5d} rad min/mean {(Rd.min(1)/mean).min():.2f} rad<0 frac {(Rd<0).mean():.4f}")
