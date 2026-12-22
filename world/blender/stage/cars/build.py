"""Build the stage car assets. Run from the repository root:
  blender -b --factory-startup -t 4 -P world/blender/stage/cars/build.py -- [--only a,b] [--no-ao]
Writes raw arrays to build/stage_cars/<set>.<group>.<lod>.npz-like .bin files; world/stage/cars/tools/pack.ts makes the .glb files.
"""
import json
import math
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import geo  # noqa: E402
from geo import G, join  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, '../../../..')); OUT = os.path.join(REPO, 'build/stage_cars')
os.makedirs(OUT, exist_ok=True); geo.CACHE = os.path.join(OUT, 'cache'); os.makedirs(geo.CACHE, exist_ok=True)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k: argv[argv.index(k) + 1] if k in argv else None
IN = 0.0254


def merge(g):
    V, N, UV, C, F, o = [], [], [], [], [], 0
    for m, mat, tone, grime in g.items:
        n = len(m.V); V.append(m.V); N.append(m.N); UV.append(m.UV)
        C.append(np.tile([1.0, tone, grime, mat], (n, 1))); F.append(m.F + o); o += n
    return [np.concatenate(a) for a in (V, N, UV, C, F)]


def weld(V, N, UV, C, F):
    q = np.concatenate([np.round(V * 2000), np.round(N * 200), np.round(UV * 200), np.round(C * 255)], 1).astype(np.int64)
    _, idx, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    F = inv[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    return V[idx], N[idx], UV[idx], C[idx], F


def ao(V, N, F, occ, rays=40, dist=9.0):
    """Ambient occlusion per vertex by ray casting against the group and what stands before it."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    P = np.concatenate([V] + [o[0] for o in occ]); off = np.cumsum([0, len(V)] + [len(o[0]) for o in occ]); I = np.concatenate([F] + [o[1] + off[i + 1] for i, o in enumerate(occ)])
    t = BVHTree.FromPolygons(P.tolist(), I.tolist(), all_triangles=True)
    g = (1 + 5 ** .5) / 2; i = np.arange(rays) + .5
    ph = 2 * math.pi * i / g; r = np.sqrt(i / rays); L = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], 1)
    out = np.empty(len(V))
    up = np.where(np.abs(N[:, 2:3]) > .9, [[1.0, 0, 0]], [[0, 0, 1.0]]); A = geo.norm(np.cross(up, N)); B = np.cross(N, A)
    cast = t.ray_cast
    for v in range(len(V)):
        o = Vector(V[v] + N[v] * .03); D = L @ np.stack([A[v], B[v], N[v]]); s = 0.0
        for d in D:
            h = cast(o, d, dist)
            if h[3] is not None: s += 1 - (h[3] / dist) ** .6
        out[v] = 1 - s / rays
    return out


def transfer(Vh, Nh, a, V, N):
    """AO of a coarser level from the nearest fine vertices with a similar normal."""
    from mathutils.kdtree import KDTree
    k = KDTree(len(Vh)); [k.insert(p, i) for i, p in enumerate(Vh)]; k.balance(); out = np.ones(len(V))
    for i, p in enumerate(V):
        f = k.find_n(p, 8); w = np.array([max(0.02, float(Nh[j] @ N[i])) / (.05 + d) for _, j, d in f]); out[i] = (w * a[[j for _, j, _ in f]]).sum() / w.sum()
    return out


def write(name, lod, V, N, UV, C, F):
    # car frame (x ahead, y left, z up) -> stage frame (x left, y up, z ahead), metres
    P = V[:, [1, 2, 0]] * IN; Q = N[:, [1, 2, 0]]
    with open(os.path.join(OUT, f'{name}.{lod}.bin'), 'wb') as fh:
        np.array([len(P), len(F)], np.uint32).tofile(fh); P.astype(np.float32).tofile(fh); Q.astype(np.float32).tofile(fh)
        (UV * IN).astype(np.float32).tofile(fh); np.clip(np.round(C * [255, 255, 255, 1]), 0, 255).astype(np.uint8).tofile(fh); F.astype(np.uint32).tofile(fh)


def run(module, prefix, occluders=lambda n: []):
    only = opt('--only'); only = only.split(',') if only else None; stats = {}
    sp = os.path.join(OUT, 'stats.json')
    if os.path.exists(sp): stats = json.load(open(sp))
    done = {}
    def lod(name, l):
        if (name, l) not in done:
            g = G(l); module.GROUPS[name](g); done[name, l] = weld(*merge(g))
        return done[name, l]
    for name in module.GROUPS:
        if only and name not in only: continue
        t = time.time(); fine = None; tr = []
        for l in range(4):
            V, N, UV, C, F = lod(name, l); C = C.copy()
            if '--no-ao' not in argv:
                if l == 0:
                    a = ao(V, N, F, [(lambda q: (q[0], q[4]))(lod(o, 1)) for o in occluders(name)]); fine = (V, N, a)
                    C[:, 0] = a
                else: C[:, 0] = transfer(*fine, V, N)
            write(f'{prefix}.{name}', l, V, N, UV, C, F); tr.append(len(F))
            if '--npz' in argv: np.savez(os.path.join(OUT, f'{prefix}.{name}.{l}.npz'), V=V, F=F)
        lo, hi = lod(name, 0)[0].min(0), lod(name, 0)[0].max(0)
        stats[f'{prefix}.{name}'] = dict(tris=tr, verts=len(lod(name, 0)[0]), lo=lo.round(2).tolist(), hi=hi.round(2).tolist())
        print(f'{prefix}.{name}: tris {tr}  bbox {lo.round(1)} {hi.round(1)}  {time.time() - t:.1f}s', flush=True)
        json.dump(stats, open(sp, 'w'), indent=1)


if __name__ == '__main__':
    import car
    import plant
    before = {'motor': ['frame'], 'dash': ['frame'], 'pans': ['frame'], 'springs': ['frame'], 'radiator': ['frame'], 'muffler': ['frame'], 'tank': ['frame']}
    which = opt('--set')
    if which in (None, 'car'): run(car, 'car', lambda n: before.get(n, []))
    if which in (None, 'plant'): run(plant, 'plant')
