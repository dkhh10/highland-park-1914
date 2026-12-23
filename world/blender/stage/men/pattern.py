"""Garments cut as flat panels (metres, y along the warp), placed round the rest figure and sewn by
sharing vertices along seams. The flat panels give the rest lengths, the grain and the UVs."""
from core import *
from core import _f
from scipy.spatial import Delaunay
from poly import inside


def resample(P, n):
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, d[-1], n + 1); return np.stack([np.interp(t, d, P[:, k]) for k in range(P.shape[1])], 1)


def curve(*pts, n=24):
    """Smooth curve through points (Catmull-Rom)."""
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = P[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [P[-2][None]])


def plen(P): return np.linalg.norm(np.diff(np.asarray(P, float), axis=0), axis=1).sum()


class Panel:
    """edges: dict name -> (polyline, segments); consecutive edges close the outline."""
    def __init__(s, name, edges, h, place, seed=1):
        s.name = name; B, s.edge = [], {}
        for k, (P, n) in edges.items(): Q = resample(P, n); s.edge[k] = (len(B), n); B += list(Q[:-1])
        B = np.array(B); nb = len(B); s.edge = {k: np.arange(a, a + n + 1) % nb for k, (a, n) in s.edge.items()}
        lo, hi = B.min(0), B.max(0); g = []; r = 0; y = lo[1]; rng = np.random.default_rng(seed)
        while y < hi[1] + h:
            x = np.arange(lo[0] + (h / 2 if r % 2 else 0), hi[0] + h, h); g.append(np.stack([x, np.full_like(x, y)], 1)); y += h * .866; r += 1
        g = np.vstack(g) + rng.uniform(-.12, .12, (sum(map(len, g)), 2)) * h; g = g[inside(B, g)]
        # keep clear of the outline
        seg = np.stack([B, np.roll(B, -1, 0)], 1); dmin = np.full(len(g), 9.)
        for a, b in seg: ab = b - a; t = np.clip(((g - a) @ ab) / (ab @ ab), 0, 1); dmin = np.minimum(dmin, np.linalg.norm(g - a - t[:, None] * ab, axis=1))
        g = g[dmin > .62 * h]; s.uv = np.vstack([B, g]); T = Delaunay(s.uv).simplices; c = s.uv[T].mean(1); a = s.uv[T]; ar = np.cross(np.c_[a[:, 1] - a[:, 0], np.zeros(len(a))], np.c_[a[:, 2] - a[:, 0], np.zeros(len(a))])[:, 2]
        keep = inside(B, c) & (np.abs(ar) > 1e-3 * h * h); T = T[keep]; ar = ar[keep]; T[ar < 0] = T[ar < 0][:, ::-1]; s.F = T.astype(np.int32); s.nb = nb; s.P = np.array(place(s.uv[:, 0], s.uv[:, 1]), float); s.P = s.P.T if s.P.shape[0] == 3 and s.P.shape[1] != 3 else s.P


class Garment:
    def __init__(s, name, panels, seams, fabric, outward):
        """seams: (panelA, edgeA, panelB, edgeB). outward(P) -> point on the inside, used to orient faces outward."""
        s.name, s.fabric = name, fabric; s.panels = {p.name: p for p in panels}; o = 0; s.off = {}
        for p in panels: s.off[p.name] = o; o += len(p.uv)
        s.uv = np.vstack([p.uv for p in panels]); s.pid = np.concatenate([np.full(len(p.uv), i) for i, p in enumerate(panels)]); P = np.vstack([p.P for p in panels]); par = np.arange(o)
        def find(i):
            while par[i] != i: par[i] = par[par[i]]; i = par[i]
            return i
        s.seam_v = np.zeros(o, bool); s.seams = []
        for a, ea, b, eb in seams:
            ia = s.off[a] + s.panels[a].edge[ea]; ib = s.off[b] + s.panels[b].edge[eb]; assert len(ia) == len(ib), (a, ea, len(ia), b, eb, len(ib))
            if np.linalg.norm(P[ia[0]] - P[ib[0]]) + np.linalg.norm(P[ia[-1]] - P[ib[-1]]) > np.linalg.norm(P[ia[0]] - P[ib[-1]]) + np.linalg.norm(P[ia[-1]] - P[ib[0]]): ib = ib[::-1]
            s.seams.append((ia, ib)); s.seam_v[ia] = s.seam_v[ib] = True
            for i, j in zip(ia, ib): i, j = find(i), find(j); par[max(i, j)] = min(i, j)
        root = np.array([find(i) for i in range(o)]); u, s.part = np.unique(root, return_inverse=True); s.n = len(u); cnt = np.bincount(s.part); s.X0 = np.stack([np.bincount(s.part, P[:, k]) / cnt for k in range(3)], 1)
        s.Fp = []; 
        for p in panels:
            F = p.F.copy(); q = p.P[F]; nrm = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); c = q.mean(1); 
            if (nrm * (c - outward(p.name, c))).sum() < 0: F = F[:, ::-1]
            s.Fp.append(F + s.off[p.name])
        s.F = np.vstack(s.Fp); s.Fs = s.part[s.F].astype(np.int32)   # panel-vertex faces, particle faces

    def ids(s, panel, edge=None):
        i = s.off[panel] + (np.arange(len(s.panels[panel].uv)) if edge is None else s.panels[panel].edge[edge]); return i

    def solver(s, scale_rest=None):
        """-> native cloth handle. fabric: rho kg/m2, ks/kb N/m along the grain / on the bias, kappa N m."""
        f = s.fabric; uv = s.uv if scale_rest is None else s.uv * scale_rest; A = uv[s.F]; ar = np.abs(np.cross(np.c_[A[:, 1] - A[:, 0], np.zeros(len(A))], np.c_[A[:, 2] - A[:, 0], np.zeros(len(A))])[:, 2]) / 2; mass = np.zeros(s.n); rho = np.broadcast_to(f["rho"], len(s.F))
        for k in range(3): np.add.at(mass, s.Fs[:, k], ar * rho / 3)
        E = np.vstack([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]); d = uv[E[:, 0]] - uv[E[:, 1]]; L_ = np.linalg.norm(d, axis=1); L_ = L_ * (getattr(s, 'grow', np.ones(len(uv)))[E].mean(1)); th = np.arctan2(d[:, 1], d[:, 0]); bias = np.sin(2 * th) ** 2; Ep = np.sort(s.part[E], 1); key, inv = np.unique(Ep, axis=0, return_inverse=True); inv = inv.ravel(); c = np.bincount(inv); Lm = np.bincount(inv, L_) / c; bm = np.bincount(inv, bias) / c; ks = f["ks"] * (1 - bm) + f["kb"] * bm; rnd = np.random.default_rng(5).permutation(len(key)); key, Lm, ks = key[rnd], Lm[rnd], ks[rnd]
        # bending elements over interior edges, metric taken from the flat triangles
        em = {}
        for t, (a, b, c_) in enumerate(s.Fs):
            for k, (i, j, o) in enumerate(((a, b, c_), (b, c_, a), (c_, a, b))): em.setdefault((min(i, j), max(i, j)), []).append((t, k, o))
        Q, K, al = [], [], []; stiff = f.get("stiff")
        ln = lambda i, j: np.linalg.norm(uv[i] - uv[j])
        for (i, j), l in em.items():
            if len(l) != 2: continue
            (t0, k0, o0), (t1, k1, o1) = l; f0, f1 = s.F[t0], s.F[t1]
            def cots(f_, k):   # cot at edge start and end against the opposite vertex
                a, b, c_ = uv[f_[k]], uv[f_[(k + 1) % 3]], uv[f_[(k + 2) % 3]]; ct = lambda p, q, r: ((q - p) @ (r - p)) / max(abs(np.cross(q - p, r - p)) if False else abs((q - p)[0] * (r - p)[1] - (q - p)[1] * (r - p)[0]), 1e-10); return s.part[f_[k]], ct(a, b, c_), ct(b, a, c_)
            s0, c00, c01 = cots(f0, k0); s1, c10, c11 = cots(f1, k1)
            if s0 != i: c00, c01 = c01, c00
            if s1 != i: c10, c11 = c11, c10
            w = np.clip([c01 + c11, c00 + c10, -(c00 + c01), -(c10 + c11)], -12, 12); w[3] -= sum(w); kap = f["kappa"] * (1 if stiff is None else max(stiff[t0], stiff[t1])); Q.append((i, j, o0, o1)); K.append(w); al.append((ar[t0] + ar[t1]) / (3 * kap))
        Q, K, al = np.array(Q), np.array(K), np.array(al); rnd = np.random.default_rng(6).permutation(len(Q)); Q, K, al = Q[rnd], K[rnd], al[rnd]
        s.mass = mass; h = C.c_void_p(L.cloth_new(s.n, _f(f32(s.X0)), _f(f32(mass)))); a1, a2, a3 = f32(Lm), f32(1 / ks), f32(f.get("kc", 3.) / ks); L.cloth_edges(h, len(key), _f(i32(key)), _f(a1), _f(a2), _f(a3)); L.cloth_bend(h, len(Q), _f(i32(Q)), _f(f32(K)), _f(f32(al))); return h
