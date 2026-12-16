import numpy as np, sys, math
sys.path.insert(0, 'world/blender')
import light_finalize as F
sh = np.load('build/light/probes_sh.npy').astype(float) @ F.LUM   # (n, 9)
Y = F.sh9(F.fib_sphere())
def minrec(h):
    hh = np.repeat(np.array(h), [1, 3, 5])
    R = np.einsum('kl,nl->nk', Y * hh[None], sh)
    return (R.min(1) / (sh[:, 0] * 0.282095)).min()
for s in (0, 0.25, 0.5, 1, 1.5, 2, 3, 5, 10, 30):
    g = (1, (s + 1) / (s + 2), s / (s + 3))
    a = math.sqrt(1 / (2 * (s + 0.5)))
    print(f"s {s:5} alpha {a:.3f} r {math.sqrt(a):.3f} g {g[1]:.3f} {g[2]:.3f} min/mean {minrec(g):.3f}")
print('irradiance bands min/mean', minrec((1, 2 / 3, 1 / 4)))
