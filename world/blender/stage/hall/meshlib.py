"""Mesh building blocks of the showpiece hall kit (numpy only, no bpy).

Local frame: metres, x = plant east, y = plant north, z = up. Every vertex carries
  uv    metres on the surface (the shader divides by the layer's tile size)
  lm    lightmap position inside the part's own tile (masonry only)
  tint  rgb multiplier on the layer's albedo, layer index
  mask  cavity, edge wear, grime, metal
"""
import math
import numpy as np

FT = .3048
LAYERS = ["smooth", "board", "brick", "floor_worn", "floor_plain", "floor_smooth", "paving", "iron", "planks", "timber", "wool", "linen",
          "props0", "props1", "props2"]  # order of textures.py
LID = {n: i for i, n in enumerate(LAYERS)}
# what a surface is called in the kit -> layer, flag (100 oil-painted steel, 200 the sash: paint with putty), tone
ALIAS = {"steel_paint": ("smooth", 100, .222), "sash_paint": ("smooth", 200, .25), "rust": ("iron", 0, .8), "cloth": ("linen", 0, .58), "brick_in": ("brick", 0, 1.), "brick_out": ("brick", 0, 1.), "cast": ("board", 0, 1.)}
def layer_of(n):
    if not isinstance(n, str): return n, 1.
    b, f, t = ALIAS.get(n, (n, 0, 1.)); return LID[b] + f, t


# ---------------------------------------------------------------- noise
def _h(ix, iy, iz, s):
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff


def noise3(p, scale=1., seed=0):
    """Value noise in [-1, 1]; p (n,3)."""
    q = np.asarray(p, float) / scale + 1000.
    i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f)
    r = 0.
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                r = r + w * _h(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, seed)
    return r * 2 - 1


def fbm(p, scale, seed=0, o=3):
    return sum(noise3(p, scale / 2 ** k, seed + k) * .5 ** k for k in range(o)) / sum(.5 ** k for k in range(o))


def rot(ax, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax], float)


def R(*pairs):
    m = np.eye(3)
    for ax, d in pairs: m = rot(ax, d) @ m
    return m


I3 = np.eye(3)


class Mesh:
    def __init__(self):
        self.P, self.N, self.UV, self.LM, self.T, self.M, self.F = [], [], [], [], [], [], []
        self.n = 0
        self.patches = []  # (start, count, w, h) lightmap charts, uv in LM as 0..1 of the chart
        self.st = dict(layer="smooth", tint=(1, 1, 1), metal=0., grime=0.)

    def style(self, **k):
        self.st = {**self.st, **k}; return self

    def add(self, P, N, UV, F, lm=None, wear=0., cav=1., **k):
        s = {**self.st, **k}
        P = np.asarray(P, np.float64); n = len(P)
        if n == 0: return self
        self.P.append(P); self.N.append(np.asarray(N, float)); self.UV.append(np.asarray(UV, float))
        lay, tone = layer_of(s["layer"]); self.T.append(np.tile([*(t * tone for t in s["tint"]), lay], (n, 1)).astype(float))
        M = np.zeros((n, 4)); M[:, 0] = cav; M[:, 1] = wear; M[:, 2] = s["grime"]; M[:, 3] = s["metal"]
        self.M.append(M)
        self.LM.append(np.zeros((n, 2)) if lm is None else np.asarray(lm[0], float))
        if lm is not None: self.patches.append((self.n, n, lm[1], lm[2]))
        self.F.append(np.asarray(F, np.int64) + self.n); self.n += n
        return self

    def merge(self, o, at=(0, 0, 0), r=I3, s=1.):
        if not o.P: return self
        P, N, UV, LM, T, M, F = o.arrays(pack=False)
        for (a, c, w, h) in o.patches: self.patches.append((self.n + a, c, w, h))
        self.P.append((P * s) @ np.asarray(r).T + np.asarray(at, float)); self.N.append(N @ np.asarray(r).T)
        self.UV.append(UV); self.LM.append(LM); self.T.append(T); self.M.append(M); self.F.append(F + self.n); self.n += len(P)
        return self

    def arrays(self, pack=True, lm_px=64, lm_aspect=1.):
        c = np.concatenate
        P, N, UV, LM, T, M, F = c(self.P), c(self.N), c(self.UV), c(self.LM), c(self.T), c(self.M), c(self.F)
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        if pack and self.patches: LM = self._pack(LM, lm_px, lm_aspect)
        return P, N, UV, LM, T, M, F

    def _pack(self, LM, px, aspect):
        """Shelf packing of the charts into the unit tile (aspect = tile width / height), 1.5 px gutter."""
        LM = LM.copy(); pad = 1.5 / px
        order = sorted(range(len(self.patches)), key=lambda i: -self.patches[i][3])
        lo, hi = 1e-3, 10.
        def run(k):
            x = y = 0.; row = 0.; out = {}
            for i in order:
                _, _, w, h = self.patches[i]; w, h = max(w * k / aspect, pad * .7), max(h * k, pad * .7)
                if x + w + 2 * pad > 1: x = 0.; y += row; row = 0.
                if w + 2 * pad > 1 or y + h + 2 * pad > 1: return None
                out[i] = (x + pad, y + pad, w, h); x += w + 2 * pad; row = max(row, h + 2 * pad)
            return out
        for _ in range(40):
            m = (lo * hi) ** .5
            if run(m): lo = m
            else: hi = m
        out = run(lo)
        assert out, "lightmap charts do not fit"
        self.lm_scale = lo
        for i, (x, y, w, h) in out.items():
            a, c, _, _ = self.patches[i]; LM[a:a + c] = LM[a:a + c] * [w, h] + [x, y]
        return LM

    # ------------------------------------------------------------ primitives
    def box(self, size, at=(0, 0, 0), r=I3, b=.004, grain="auto", off=None, **k):
        """Chamfered box, main faces flat-shaded with rounded edge normals."""
        sx, sy, sz = size; H = np.array(size, float) / 2; b = min(b, *(H * .8))
        long = int(np.argmax(size)) if grain == "auto" else {"x": 0, "y": 1, "z": 2}[grain]
        rng = np.random.default_rng(abs(hash((round(sx, 4), round(sy, 4), round(sz, 4), *(round(float(q), 3) for q in at)))) % 2 ** 32)
        uo = rng.random(2) * 4 if off is None else np.asarray(off, float)
        V, N, U, W, F = [], [], [], [], []
        idx = {}
        for ax in range(3):
            a1, a2 = [i for i in range(3) if i != ax]
            if a2 != long and a1 == long: ua, va = a2, a1
            elif a2 == long: ua, va = a1, a2
            else: ua, va = a1, a2
            for sg in (-1, 1):
                n = np.zeros(3); n[ax] = sg; s0 = len(V)
                for (cu, cv) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3); p[ax] = sg * H[ax]; p[a1] = cu * (H[a1] - b); p[a2] = cv * (H[a2] - b)
                    idx[(ax, sg, a1, cu, a2, cv)] = len(V)
                    V.append(p); N.append(n); U.append([p[ua] + uo[0] + ax * .37, p[va] + uo[1] + sg * .21]); W.append(0.)
                f = [[s0, s0 + 1, s0 + 2], [s0, s0 + 2, s0 + 3]]
                if np.dot(np.cross(V[s0 + 1] - V[s0], V[s0 + 2] - V[s0]), n) < 0: f = [q[::-1] for q in f]
                F += f
        if b > 0:
            dup = {}
            def d(i):
                if i not in dup:
                    dup[i] = len(V); V.append(V[i]); N.append(N[i]); U.append(U[i]); W.append(1.)
                return dup[i]
            def key(ax, s):  # vertex on face ax with corner signs s
                a1, a2 = [i for i in range(3) if i != ax]
                return idx[(ax, s[ax], a1, s[a1], a2, s[a2])]
            for e in range(3):  # edges along axis e
                a, c = [i for i in range(3) if i != e]
                for sa in (-1, 1):
                    for sc in (-1, 1):
                        s1 = [0, 0, 0]; s1[a] = sa; s1[c] = sc; s1[e] = -1; s2 = s1.copy(); s2[e] = 1
                        q = [d(key(a, s1)), d(key(a, s2)), d(key(c, s2)), d(key(c, s1))]
                        n = np.zeros(3); n[a] = sa; n[c] = sc
                        t = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
                        if np.dot(np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]), n) < 0: t = [z[::-1] for z in t]
                        F += t
            for s in [(i, j, l) for i in (-1, 1) for j in (-1, 1) for l in (-1, 1)]:
                q = [d(key(0, s)), d(key(1, s)), d(key(2, s))]
                if np.dot(np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]]), s) < 0: q = q[::-1]
                F.append(q)
        V = np.array(V) @ np.asarray(r).T + np.asarray(at, float)
        return self.add(V, np.array(N) @ np.asarray(r).T, U, F, wear=np.array(W), **k)

    def lathe(self, prof, seg=16, at=(0, 0, 0), r=I3, crease=40., arc=360., **k):
        """prof: [(radius, z), ...]; outside is to the right of the profile direction (z up = outward)."""
        prof = np.array(prof, float); d = np.diff(prof, axis=0); L = np.hypot(d[:, 0], d[:, 1]); keep = L > 1e-7
        prof = np.vstack([prof[:1], prof[1:][keep]]); d = np.diff(prof, axis=0); L = np.hypot(d[:, 0], d[:, 1])
        n = np.c_[d[:, 1], -d[:, 0]] / L[:, None]
        ang = np.linspace(0, math.radians(arc), seg + 1); ca, sa = np.cos(ang), np.sin(ang)
        rows = []; s = 0.; rm = max(prof[:, 0].max(), 1e-4)
        for i in range(len(d)):
            n0, n1 = n[i].copy(), n[i].copy()
            if i > 0 and n[i] @ n[i - 1] > math.cos(math.radians(crease)): n0 = n[i] + n[i - 1]
            if i + 1 < len(d) and n[i] @ n[i + 1] > math.cos(math.radians(crease)): n1 = n[i] + n[i + 1]
            hard0 = i == 0 or n[i] @ n[i - 1] <= math.cos(math.radians(crease))
            hard1 = i + 1 == len(d) or n[i] @ n[i + 1] <= math.cos(math.radians(crease))
            rows.append((prof[i], n0, s, prof[i + 1], n1, s + L[i], float(hard0 and i > 0), float(hard1 and i + 1 < len(d)))); s += L[i]
        for p0, n0, s0, p1, n1, s1, w0, w1 in rows:
            P, N, U, W = [], [], [], []
            for p, nn, sv, w in ((p0, n0, s0, w0), (p1, n1, s1, w1)):
                P.append(np.c_[p[0] * ca, p[0] * sa, np.full(seg + 1, p[1])]); N.append(np.c_[nn[0] * ca, nn[0] * sa, np.full(seg + 1, nn[1])])
                U.append(np.c_[ang * rm, np.full(seg + 1, sv)]); W.append(np.full(seg + 1, w * .8))
            i = np.arange(seg); m = seg + 1; F = []
            if p0[0] > 1e-6: F.append(np.c_[i, i + 1, i + 1 + m])
            if p1[0] > 1e-6: F.append(np.c_[i, i + 1 + m, i + m])
            if not F: continue
            self.add(np.vstack(P) @ np.asarray(r).T + np.asarray(at, float), np.vstack(N) @ np.asarray(r).T, np.vstack(U), np.vstack(F), wear=np.concatenate(W), **k)
        return self

    def cyl(self, rad, h, seg=12, at=(0, 0, 0), r=I3, b=None, caps=True, **k):
        b = min(rad * .12, .004, h * .3) if b is None else b
        p = [(rad, 0), (rad, h)] if not caps else [(0, 0), (rad - b, 0), (rad, b), (rad, h - b), (rad - b, h), (0, h)]
        return self.lathe(p, seg, at, r, crease=50 if caps else 30, **k)

    def tube(self, path, rad, seg=8, caps=True, **k):
        path = np.array(path, float); n = len(path)
        t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
        u = np.cross(t[0], [0, 0, 1.] if abs(t[0][2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u)
        rad = np.broadcast_to(rad, n)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; ang = np.linspace(0, 2 * np.pi, seg + 1)
        P, N, U = [], [], []
        for i in range(n):
            u = u - t[i] * (u @ t[i]); u /= np.linalg.norm(u); v = np.cross(t[i], u)
            q = np.cos(ang)[:, None] * u + np.sin(ang)[:, None] * v
            P.append(path[i] + q * rad[i]); N.append(q); U.append(np.c_[ang * rad.max(), np.full(seg + 1, s[i])])
        m = seg + 1; a = (np.arange(n - 1)[:, None] * m + np.arange(seg)).ravel()
        F = np.vstack([np.c_[a, a + 1, a + 1 + m], np.c_[a, a + 1 + m, a + m]])
        self.add(np.vstack(P), np.vstack(N), np.vstack(U), F, **k)
        if caps:
            for i, sg in ((0, -1), (n - 1, 1)):
                q = P[i][:-1]; f = [[0, j, j + 1] for j in range(1, seg - 1)]
                if sg < 0: f = [z[::-1] for z in f]
                self.add(q, np.tile(t[i] * sg, (seg, 1)), q[:, :2], f, **k)
        return self

    def prism(self, poly, y0, y1, at=(0, 0, 0), r=I3, caps=True, **k):
        """Extrudes a counter-clockwise (x, z) polygon along y, flat-shaded."""
        poly = np.array(poly, float); n = len(poly); s = 0.
        rm, at = np.asarray(r), np.asarray(at, float)
        for i in range(n):
            a, b = poly[i], poly[(i + 1) % n]; d = b - a; L = np.hypot(*d)
            if L < 1e-9: continue
            nn = np.array([d[1], 0, -d[0]]) / L
            V = np.array([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]])
            f = [[0, 1, 2], [0, 2, 3]]
            if np.cross(V[1] - V[0], V[2] - V[0]) @ nn < 0: f = [z[::-1] for z in f]
            self.add(V @ rm.T + at, np.tile(nn, (4, 1)) @ rm.T, [[s, y0], [s + L, y0], [s + L, y1], [s, y1]], f, **k); s += L
        if caps:  # convex or star-shaped about vertex 0
            for y, sg in ((y0, -1), (y1, 1)):
                V = np.c_[poly[:, 0], np.full(n, y), poly[:, 1]]; nn = np.array([0, sg, 0.])
                f = [[0, j, j + 1] for j in range(1, n - 1)]
                f = [z if np.cross(V[z[1]] - V[z[0]], V[z[2]] - V[z[0]]) @ nn >= 0 else z[::-1] for z in f]
                self.add(V @ rm.T + at, np.tile(nn, (n, 1)) @ rm.T, V[:, [0, 2]], f, **k)
        return self

    def patch(self, fn, nu, nv, w, h, uv=None, flip=False, lm=True, wear=None, cav=1., us=None, vs=None, skip=None, **k):
        """Grid patch fn(u, v) -> (n,3), u, v in 0..1; smooth normals from the grid itself."""
        us = np.linspace(0, 1, nu + 1) if us is None else np.asarray(us, float); vs = np.linspace(0, 1, nv + 1) if vs is None else np.asarray(vs, float)
        nu, nv = len(us) - 1, len(vs) - 1
        V, U = np.meshgrid(vs, us, indexing="ij"); u, v = U.ravel(), V.ravel()
        P = fn(u, v); e = 1e-3
        du = fn(np.minimum(u + e, 1), v) - fn(np.maximum(u - e, 0), v); dv = fn(u, np.minimum(v + e, 1)) - fn(u, np.maximum(v - e, 0))
        N = np.cross(du, dv); ln = np.linalg.norm(N, axis=1, keepdims=True); N = N / np.maximum(ln, 1e-12) * (-1 if flip else 1)
        m = nu + 1; J, I = np.meshgrid(np.arange(nv), np.arange(nu), indexing="ij")
        if skip is not None: keep = ~skip((us[I] + us[I + 1]) / 2, (vs[J] + vs[J + 1]) / 2); J, I = J[keep], I[keep]
        a = (J * m + I).ravel()
        F = np.vstack([np.c_[a, a + 1, a + 1 + m], np.c_[a, a + 1 + m, a + m]])
        if flip: F = F[:, ::-1]
        T = np.c_[u * w, v * h] if uv is None else uv(u, v, P)
        W = 0. if wear is None else wear(u, v, P)
        return self.add(P, N, T, F, lm=(np.c_[u, v], w, h) if lm else None, wear=W, cav=cav, **k)

    def slab(self, lo, hi, step=.25, disp=.002, chip=.0, b=.012, faces="xXyYzZ", seed=0, swap=False, lm=True, **k):
        """Masonry block lo..hi with subdivided faces, slightly uneven, edges broken off by chance.
        faces: x = -x side, X = +x side, ... ; swap turns the board direction by 90 degrees."""
        lo, hi = np.array(lo, float), np.array(hi, float); D = hi - lo
        def warp(P, n):
            q = P + 0.
            dist = np.minimum(P - lo, hi - P)  # distance to each face
            edge = np.sort(dist, axis=1)[:, 1]  # distance to the nearest edge (second smallest: on a face one is 0)
            amt = fbm(P, .9, seed) * disp * np.clip(edge / .05, 0, 1)
            q = q + n * amt[:, None]
            if chip > 0:
                c = np.clip(fbm(P, .11, seed + 5, 2) * 1.8 - .55 + .35 * fbm(P, .8, seed + 9, 2), 0, 1) * np.clip(1 - edge / .05, 0, 1)
                cen = np.where(dist < .05, np.where(P - lo < hi - P, 1., -1.), 0.)
                q = q + cen * (c * chip)[:, None]
            # broken arris
            cen = np.where(dist < b, np.where(P - lo < hi - P, 1., -1.) * (b - dist) * .3, 0.)
            nearedge = edge < b
            q = q + cen * nearedge[:, None]
            return q
        def ticks(L):
            n = max(1, int(round(L / step))); t = np.linspace(0, 1, n + 1)
            e = min(b / L, .2); f = min(.045 / L, .3)
            t = np.r_[0, e, f, t[(t > f * 1.5) & (t < 1 - f * 1.5)], 1 - f, 1 - e, 1] if f > e * 1.3 else np.r_[0, e, t[1:-1], 1 - e, 1]
            return np.unique(np.round(t, 6))
        for c in faces:
            ax = "xyz".index(c.lower()); sg = 1 if c.isupper() else -1
            a, bb = [i for i in range(3) if i != ax]
            n = np.zeros(3); n[ax] = sg
            def fn(u, v, ax=ax, a=a, bb=bb, sg=sg, n=n):
                P = np.zeros((len(u), 3)); P[:, ax] = hi[ax] if sg > 0 else lo[ax]; P[:, a] = lo[a] + u * D[a]; P[:, bb] = lo[bb] + v * D[bb]
                return warp(P, n)
            cr = np.zeros(3); ea = np.zeros(3); eb = np.zeros(3); ea[a] = 1; eb[bb] = 1; flip = np.cross(ea, eb)[ax] * sg < 0
            def uv(u, v, P, a=a, bb=bb, ax=ax):
                s = np.c_[lo[a] + u * D[a], lo[bb] + v * D[bb]] + ax * .31
                return s[:, ::-1] if swap else s
            def wear(u, v, P, a=a, bb=bb):
                d = np.minimum(np.minimum(u, 1 - u) * D[a], np.minimum(v, 1 - v) * D[bb]); return np.clip(1 - d / .05, 0, 1)
            self.patch(fn, 1, 1, D[a], D[bb], uv=uv, flip=flip, lm=lm, wear=wear, us=ticks(D[a]), vs=ticks(D[bb]), **k)
        return self
