"""Geometry kit for the stage cars: explicit-normal primitives in numpy plus castings as signed distance fields.

Units: inches. Axes: +X ahead, +Y left, +Z up (export turns them into the stage frame: +Z ahead, +X left, +Y up).
Every primitive is generated for a level of detail: curves get as many segments as the chord error of that level
asks for, and a feature smaller than the level's minimum size is left out. Castings (block, covers, manifolds,
housings) are smooth unions of distance fields, so they get real casting fillets; their meshes are reduced and the
shading normals are taken from the field itself.
"""
import hashlib
import math
import os

import numpy as np

EPS = (0.008, 0.045, 0.17, 0.6)      # chord error per level, in
MINSEG = (8, 6, 5, 4)
SKIP = (0.0, 0.22, 1.1, 3.2)          # features with a largest size below this are dropped, in
CREASE = math.cos(math.radians(32))
F32 = np.float32


def rot(axis, deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    m = np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = c; m[i, j] = -s; m[j, i] = s; m[j, j] = c
    return m


def T(x=0, y=0, z=0):
    m = np.eye(4); m[:3, 3] = (x, y, z); return m


def S(x, y=None, z=None):
    y = x if y is None else y; z = x if z is None else z
    return np.diag([x, y, z, 1.0])


def norm(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n < 1e-12, 1, n)


def align(d, up=(0, 0, 1)):
    """Matrix whose local +Z points along d, local +X as near to `up` as it can."""
    z = norm(d); u = np.asarray(up, float)
    if abs(np.dot(z, norm(u))) > 0.98:
        u = np.array([1.0, 0, 0]) if abs(z[0]) < 0.9 else np.array([0, 1.0, 0])
    x = norm(u - z * np.dot(u, z)); y = np.cross(z, x)
    m = np.eye(4); m[:3, 0] = x; m[:3, 1] = y; m[:3, 2] = z
    return m


class Mesh:
    __slots__ = ('V', 'N', 'UV', 'F')

    def __init__(self, V, N, UV, F):
        self.V = np.asarray(V, float).reshape(-1, 3); self.N = np.asarray(N, float).reshape(-1, 3)
        self.UV = np.asarray(UV, float).reshape(-1, 2); self.F = np.asarray(F, np.int64).reshape(-1, 3)

    def x(self, *Ms):
        M = np.eye(4)
        for m in Ms:
            M = M @ m
        A = M[:3, :3]
        V = self.V @ A.T + M[:3, 3]
        det = np.linalg.det(A)
        N = norm(self.N @ np.linalg.inv(A))
        F = self.F if det > 0 else self.F[:, ::-1]
        return Mesh(V, N, self.UV, F)


def join(ms):
    ms = [m for m in ms if m is not None and len(m.F)]
    if not ms:
        return Mesh(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 3), int))
    off = np.cumsum([0] + [len(m.V) for m in ms[:-1]])
    return Mesh(np.concatenate([m.V for m in ms]), np.concatenate([m.N for m in ms]),
                np.concatenate([m.UV for m in ms]), np.concatenate([m.F + o for m, o in zip(ms, off)]))


def drop_degenerate(m):
    a, b, c = (m.V[m.F[:, i]] for i in range(3))
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    return Mesh(m.V, m.N, m.UV, m.F[ar > 1e-9])


def box_uv(V, N, F):
    """Box projection in inches; vertices are split where the dominant axis of the face changes."""
    fn = N[F].mean(axis=1); ax = np.argmax(np.abs(fn), axis=1)
    key = F * 3 + ax[:, None]
    uniq, inv = np.unique(key.ravel(), return_inverse=True)
    vi = uniq // 3; a = uniq % 3
    P = V[vi]
    UV = np.where((a == 0)[:, None], P[:, [1, 2]], np.where((a == 1)[:, None], P[:, [0, 2]], P[:, [1, 0]]))
    return Mesh(P, N[vi], UV, inv.reshape(-1, 3))


class G:
    """Generator for one level of detail; collects (mesh, material, tone, grime)."""

    def __init__(self, lod):
        self.lod = lod; self.items = []; self.stack = [np.eye(4)]

    # ---- collection
    def push(self, *Ms):
        M = self.stack[-1]
        for m in Ms:
            M = M @ m
        self.stack.append(M); return self

    def pop(self): self.stack.pop()
    def __enter__(self): return self
    def __exit__(self, *a): self.pop()

    def add(self, mesh, mat, M=None, tone=0.5, grime=0.5):
        if mesh is None or not len(mesh.F): return
        M = self.stack[-1] @ (np.eye(4) if M is None else M)
        self.items.append((mesh.x(M), mat, tone, grime))

    def small(self, size): return size < SKIP[self.lod]

    def seg(self, r, full=1.0):
        r = max(abs(r), 1e-4); e = EPS[self.lod]
        n = math.pi / math.acos(max(-0.2, 1 - e / r)) if e < r * 1.2 else 3
        return max(MINSEG[self.lod] if full >= 1 else 1, int(math.ceil(n * full)))

    # ---- profiles
    def fillet(self, pts, closed=False):
        """pts: (x, y[, r]) -> polyline with rounded corners."""
        out = []; n = len(pts)
        for i, p in enumerate(pts):
            r = p[2] if len(p) > 2 else 0
            if r <= 0 or self.lod >= 2 and r < EPS[self.lod] * 2 or (not closed and i in (0, n - 1)):
                out.append((p[0], p[1])); continue
            a = np.array(pts[(i - 1) % n][:2], float); b = np.array(p[:2], float); c = np.array(pts[(i + 1) % n][:2], float)
            u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v)
            u /= lu; v /= lv
            ang = math.acos(np.clip(np.dot(u, v), -1, 1))
            if ang > math.pi - 0.02: out.append(tuple(b)); continue
            d = min(r / math.tan(ang / 2), lu * 0.49, lv * 0.49); rr = d * math.tan(ang / 2)
            cen = b + norm(u + v) * (rr / math.sin(ang / 2))
            s, e = b + u * d - cen, b + v * d - cen
            sweep = math.pi - ang
            k = max(1, min(8, self.seg(rr, sweep / (2 * math.pi)))) if self.lod < 2 else 1
            sgn = 1 if s[0] * e[1] - s[1] * e[0] > 0 else -1
            for j in range(k + 1):
                t = sgn * sweep * j / k; ct, st = math.cos(t), math.sin(t)
                out.append((cen[0] + s[0] * ct - s[1] * st, cen[1] + s[0] * st + s[1] * ct))
        return out

    @staticmethod
    def _profile(pts, closed):
        """Split a polyline at creases; returns points, 2-D normals (to the right of the direction), arc length and segments."""
        P = np.array(pts, float)
        keep = [0] + [i for i in range(1, len(P)) if np.linalg.norm(P[i] - P[i - 1]) > 1e-6]
        P = P[keep]
        if closed and np.linalg.norm(P[0] - P[-1]) < 1e-6: P = P[:-1]
        n = len(P); m = n if closed else n - 1
        d = np.array([P[(i + 1) % n] - P[i] for i in range(m)]); L = np.linalg.norm(d, axis=1); d = d / L[:, None]
        nr = np.stack([d[:, 1], -d[:, 0]], 1)
        pts2, nrm, arc, segs = [], [], [], []
        s = 0.0; last = None
        for i in range(m):
            pr = (i - 1) % m if (closed or i > 0) else None
            nx = (i + 1) % m if (closed or i < m - 1) else None
            na = nr[i]; nb = nr[i]
            if pr is not None and np.dot(nr[pr], nr[i]) > CREASE: na = norm(nr[pr] * L[i] + nr[i] * L[pr])
            if nx is not None and np.dot(nr[nx], nr[i]) > CREASE: nb = norm(nr[nx] * L[i] + nr[i] * L[nx])
            if last is not None and np.allclose(na, nrm[last]) and i > 0: a = last
            else: a = len(pts2); pts2.append(P[i]); nrm.append(na); arc.append(s)
            s += L[i]
            b = len(pts2); pts2.append(P[(i + 1) % n]); nrm.append(nb); arc.append(s)
            segs.append((a, b)); last = b
        return np.array(pts2), np.array(nrm), np.array(arc), segs

    # ---- solids
    def lathe(self, prof, n=None, size=None, arc=360.0):
        """Revolve (r, z[, fillet]) about +Z; the outside is to the right of the direction, so profiles run upward."""
        rm = max(p[0] for p in prof)
        if self.small(size if size is not None else max(2 * rm, max(p[1] for p in prof) - min(p[1] for p in prof))): return None
        P, Nn, A, segs = self._profile(self.fillet(prof), False)
        n = n or self.seg(rm)
        full = arc >= 360
        th = np.linspace(0, math.radians(arc), n + 1)
        c, s = np.cos(th), np.sin(th)
        V = np.stack([np.outer(P[:, 0], c), np.outer(P[:, 0], s), np.outer(P[:, 1], np.ones(n + 1))], -1)
        N = np.stack([np.outer(Nn[:, 0], c), np.outer(Nn[:, 0], s), np.outer(Nn[:, 1], np.ones(n + 1))], -1)
        UV = np.stack([np.outer(np.full(len(P), rm), th), np.outer(A, np.ones(n + 1))], -1)
        flat = np.abs(Nn[:, 1]) > .97; UV[flat] = V[flat][:, :, :2]      # end faces take a flat projection, not a fan
        F = []
        w = n + 1; j = np.arange(n)
        for a, b in segs:
            i0, i1 = a * w + j, b * w + j
            F.append(np.stack([i0, i0 + 1, i1 + 1], 1)); F.append(np.stack([i0, i1 + 1, i1], 1))
        return drop_degenerate(Mesh(V, N, UV, np.concatenate(F)))

    def cyl(self, r, h, fil=None, n=None, r2=None):
        """Solid cylinder z 0..h with broken edges."""
        r2 = r if r2 is None else r2
        f = min(r, r2, h) * 0.12 if fil is None else fil
        f = min(f, 0.06) if fil is None else f
        return self.lathe([(0, 0), (r, 0, f), (r2, h, f), (0, h)], n)

    def ring(self, ro, ri, h, fil=0.03, n=None):
        return self.lathe([(ri, 0), (ro, 0, fil), (ro, h, fil), (ri, h), (ri, 0)], n)

    def sphere(self, r):
        k = max(3, self.seg(r) // 2)
        return self.lathe([(r * math.sin(math.pi * i / k), -r * math.cos(math.pi * i / k)) for i in range(k + 1)])

    def box(self, dx, dy, dz, r=0.06, seg=None):
        """Box centred on the origin with rounded edges and flat-shaded faces."""
        if self.small(max(dx, dy, dz)): return None
        h = np.array([dx, dy, dz]) / 2; r = min(r, h.min() * 0.98)
        if self.lod >= 2 and r < EPS[self.lod] * 1.5 or r <= 0:
            k, r = 0, 0.0
        else: k = seg or (1 if self.lod else (2 if r > 0.1 else 1))
        Vs, Ns, UVs, Fs, off = [], [], [], [], 0
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            def line(H):
                if k == 0: return np.array([-H, H])
                t = np.tan(np.linspace(-math.pi / 4, 0, k + 1))
                return np.concatenate([-H + r + r * t, H - r - r * t[::-1]])
            a, b = line(h[u]), line(h[v])
            A, B = np.meshgrid(a, b, indexing='ij')
            for sg in (1, -1):
                P = np.zeros(A.shape + (3,)); P[..., u] = A; P[..., v] = B; P[..., ax] = sg * h[ax]
                if k:
                    C = np.clip(P, -(h - r), h - r); n = norm(P - C); P = C + r * n
                else:
                    n = np.zeros_like(P); n[..., ax] = sg
                uv = P[..., [u, v]]
                na, nb = A.shape; idx = np.arange(na * nb).reshape(na, nb) + off
                q0, q1, q2, q3 = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
                f = np.concatenate([np.stack([q0, q1, q2], 1), np.stack([q0, q2, q3], 1)])
                Fs.append(f if sg > 0 else f[:, ::-1])
                Vs.append(P.reshape(-1, 3)); Ns.append(n.reshape(-1, 3)); UVs.append(uv.reshape(-1, 2)); off += na * nb
        return Mesh(np.concatenate(Vs), np.concatenate(Ns), np.concatenate(UVs), np.concatenate(Fs))

    def boxab(self, a, b, r=0.06):
        a, b = np.array(a, float), np.array(b, float)
        m = self.box(*np.abs(b - a), r=r)
        return m and m.x(T(*((a + b) / 2)))

    def sweep(self, sec, path, up=(0, 0, 1), scale=None, caps=True, closed_path=False, fixed_up=True, size=None, roll=None):
        """Sweep a closed section [(x, y[, fillet])] (counter-clockwise, x along `up`-side normal, y along up) on a 3-D path."""
        P = np.array(path, float); m = len(P)
        if size is None: size = np.ptp(P, axis=0).max() + max(np.ptp([p[0] for p in sec]), np.ptp([p[1] for p in sec]))
        if self.small(size): return None
        if closed_path: tan = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0))
        else:
            tan = np.zeros_like(P); tan[1:-1] = norm(norm(P[2:] - P[1:-1]) + norm(P[1:-1] - P[:-2])); tan[0] = norm(P[1] - P[0]); tan[-1] = norm(P[-1] - P[-2])
        U = np.zeros_like(P); u = np.asarray(up, float)
        for i in range(m):
            if fixed_up: u = np.asarray(up, float)
            q = u - tan[i] * np.dot(u, tan[i])
            if np.linalg.norm(q) < 1e-3: q = np.cross(tan[i], [0.3, 0.9, 0.1])
            u = norm(q); U[i] = u
        R = np.cross(tan, U)            # right of the direction of travel
        if roll is not None:
            for i in range(m):
                c, s = math.cos(math.radians(roll[i])), math.sin(math.radians(roll[i]))
                R[i], U[i] = R[i] * c + U[i] * s, U[i] * c - R[i] * s
        pts = self.fillet(sec, closed=True)
        ar = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
        if ar < 0: pts = pts[::-1]
        Q, Nq, A, segs = self._profile(pts, True)
        sc = np.ones(m) if scale is None else np.asarray(scale, float)
        # mitre: keep the section width in bends
        mit = np.ones(m)
        if not closed_path and m > 2:
            c = np.einsum('ij,ij->i', norm(P[2:] - P[1:-1]), norm(P[1:-1] - P[:-2])); mit[1:-1] = 1 / np.sqrt(np.clip((1 + c) / 2, 0.3, 1))
        V = P[:, None] + (R[:, None] * Q[None, :, :1] + U[:, None] * Q[None, :, 1:]) * sc[:, None, None]
        N = norm(R[:, None] * Nq[None, :, :1] + U[:, None] * Nq[None, :, 1:])
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        k = len(Q)
        UV = np.stack([np.broadcast_to(A, (m, k)), np.broadcast_to(L[:, None], (m, k))], -1)
        F = []; rows = np.arange(m if closed_path else m - 1)
        for a, b in segs:
            i0 = rows * k + a; i1 = rows * k + b; j0 = ((rows + 1) % m) * k + a; j1 = ((rows + 1) % m) * k + b
            F.append(np.stack([i0, i1, j1], 1)); F.append(np.stack([i0, j1, j0], 1))
        F = np.concatenate(F)
        # orientation: section counter-clockwise seen with R to the right and U up means looking along +tan ... fix by test
        out = Mesh(V, N, UV, F)
        a, b, c = (out.V[out.F[:, i]] for i in range(3))
        if np.sum(np.einsum('ij,ij->i', np.cross(b - a, c - a), out.N[out.F].mean(1))) < 0: out.F = out.F[:, ::-1]
        ms = [out]
        if caps and not closed_path:
            tri = tessellate([pts])
            q = np.array(pts)
            for i, sg in ((0, -1), (m - 1, 1)):
                Vc = P[i] + (R[i] * q[:, :1] + U[i] * q[:, 1:]) * sc[i]
                f = np.array(tri); n = tan[i] * sg
                if len(f):
                    if np.dot(np.cross(Vc[f[0, 1]] - Vc[f[0, 0]], Vc[f[0, 2]] - Vc[f[0, 0]]), n) < 0: f = f[:, ::-1]
                    ms.append(Mesh(Vc, np.tile(n, (len(Vc), 1)), q, f))
        return drop_degenerate(join(ms))

    def circle(self, r, n=None):
        n = n or self.seg(r)
        return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]

    def tube(self, path, r, n=None, caps=True, scale=None, size=None):
        """Round bar along a path."""
        if size is None: size = max(np.ptp(np.array(path, float), axis=0).max(), 2 * r)
        if self.lod >= 2 and r < (0.13, 0.13, 0.13, 0.3)[self.lod]: return None
        n = n or max((8, 6, 4, 3)[self.lod], min(self.seg(r), 40))
        if len(path) == 2 and np.ndim(scale) == 0 and size > 6:          # occlusion is stored per vertex: ends in a joint must not darken the whole rod
            a, b = np.array(path[0], float), np.array(path[1], float); path = [a, a + (b - a) * .1, a + (b - a) * .9, b]
        return self.sweep(self.circle(r, n), path, fixed_up=False, caps=caps, scale=scale, size=size)

    def curve(self, pts, per=None, tension=0.5):
        """Catmull-Rom through points, thinned per level."""
        P = np.array(pts, float); per = per or (10, 5, 2, 1)[self.lod]
        if per <= 1 or len(P) < 3: return P
        E = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
        for i in range(1, len(E) - 2):
            p0, p1, p2, p3 = E[i - 1:i + 3]
            for t in np.arange(per) / per:
                out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
        out.append(P[-1]); return np.array(out)

    def bend(self, pts, r):
        """Polyline with rounded bends of radius r (rod or pipe bending)."""
        P = [np.array(p, float) for p in pts]; out = [P[0]]
        for a, b, c in zip(P[:-2], P[1:-1], P[2:]):
            u, v = norm(a - b), norm(c - b); ang = math.acos(np.clip(np.dot(u, v), -1, 1))
            if ang > math.pi - 0.03: out.append(b); continue
            d = min(r / math.tan(ang / 2), 0.48 * np.linalg.norm(a - b), 0.48 * np.linalg.norm(c - b))
            rr = d * math.tan(ang / 2); sweep = math.pi - ang
            k = max(1, min(14, int(math.ceil(self.seg(rr, sweep / 6.283))))) if self.lod < 3 else 1
            cen = b + norm(u + v) * (rr / math.sin(ang / 2)); s = b + u * d - cen; w = np.cross(np.cross(s, b + v * d - cen), s); w = norm(w) * rr
            for j in range(k + 1):
                t = sweep * j / k; out.append(cen + s * math.cos(t) + w * math.sin(t))
        out.append(P[-1]); return np.array(out)

    def helix(self, r, pitch, turns, wire, n=None, r2=None):
        k = (14, 8, 5, 4)[self.lod]; m = int(turns * k) + 1
        if self.small(2 * r): return None
        r2 = r if r2 is None else r2
        t = np.linspace(0, turns, m)
        rr = r + (r2 - r) * t / turns
        return self.tube(np.stack([rr * np.cos(t * 6.2832), rr * np.sin(t * 6.2832), t * pitch], 1), wire, n or (7, 5, 3, 3)[self.lod])

    def plate(self, outline, t, holes=(), bev=0.03, size=None):
        """Flat plate in XY, z 0..t; outline [(x, y[, fillet])] counter-clockwise, holes [(x, y, r)] or outlines."""
        o = self.fillet(outline, closed=True)
        if size is None: size = max(np.ptp([p[0] for p in o]), np.ptp([p[1] for p in o]))
        if self.small(size): return None
        area = sum(o[i][0] * o[(i + 1) % len(o)][1] - o[(i + 1) % len(o)][0] * o[i][1] for i in range(len(o)))
        if area < 0: o = o[::-1]
        loops = [o]
        for h in holes:
            if isinstance(h, tuple) and len(h) == 3 and not isinstance(h[0], (tuple, list)):
                if 2 * h[2] < SKIP[self.lod] * 0.8: continue
                loops.append([(h[0] + x, h[1] + y) for x, y in self.circle(h[2])][::-1])
            else:
                q = self.fillet(h, closed=True)
                a = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))
                loops.append(q[::-1] if a > 0 else q)
        bev = 0 if self.lod >= 2 else min(bev, t * 0.45)
        ins = [offset(l, bev) if bev else l for l in loops]
        tri = np.array(tessellate(ins)); flat = np.array([p for l in ins for p in l], float)
        ms = []
        for z, sg in ((t, 1), (0, -1)):
            V = np.column_stack([flat, np.full(len(flat), z)])
            f = tri
            if len(f):
                cr = np.cross(flat[f[:, 1]] - flat[f[:, 0]], flat[f[:, 2]] - flat[f[:, 0]])
                f = np.where((cr * sg < 0)[:, None], f[:, ::-1], f)
            ms.append(Mesh(V, np.tile([0, 0, sg], (len(V), 1)), flat, f))
        for l, li in zip(loops, ins):
            Q, Nq, A, segs = self._profile(l, True)
            l2 = np.array(l, float); i2 = np.array(li, float)
            # inset partner of every split point
            near = np.array([np.argmin(np.sum((l2 - q) ** 2, 1)) for q in Q]); Qi = i2[near]
            rows = [(Qi, 0.0, -1), (Q, bev, 0), (Q, t - bev, 0), (Qi, t, 1)] if bev else [(Q, 0.0, 0), (Q, t, 0)]
            V, N, UV = [], [], []
            for q, z, b in rows:
                V.append(np.column_stack([q, np.full(len(q), z)])); N.append(norm(np.column_stack([Nq, np.full(len(q), b * 1.0)]))); UV.append(np.column_stack([A, np.full(len(q), z)]))
            k = len(Q); F = []
            for r in range(len(rows) - 1):
                for a, b in segs: F += [(r * k + a, r * k + b, (r + 1) * k + b), (r * k + a, (r + 1) * k + b, (r + 1) * k + a)]
            ms.append(Mesh(np.concatenate(V), np.concatenate(N), np.concatenate(UV), F))
        return drop_degenerate(join(ms))

    # ---- fasteners (af = across flats)
    def hex(self, af, h, chamfer=True, hole=0.0):
        if self.small(af): return None
        R = af / math.sqrt(3); pts = [(R * math.cos(math.radians(60 * i + 30)), R * math.sin(math.radians(60 * i + 30))) for i in range(6)]
        if self.lod >= 1: return self.plate([(x, y) for x, y in pts], h, bev=0)
        b = self.plate([(x, y) for x, y in pts], h * 0.88, bev=0.0)
        top = self.lathe([(R * 1.0, h * 0.86), (R * 0.84, h), (hole, h)] , 24)
        # chamfer cone clipped to the hexagon: move ring points outside the flats inward
        V = top.V; ang = np.arctan2(V[:, 1], V[:, 0]); lim = (af / 2) / np.cos(((ang - math.radians(0) + math.pi / 6) % (math.pi / 3)) - math.pi / 6)
        r = np.hypot(V[:, 0], V[:, 1]); k = np.minimum(1, lim / np.maximum(r, 1e-6)); V[:, 0] *= k; V[:, 1] *= k
        return join([b, top])

    def bolt(self, d=0.375, shank=0.25, grip=0.0, washer=False, castle=False, cotter=False):
        """Hexagon head or nut with the end of its bolt, seated on z = 0."""
        af = 1.5 * d + 0.06
        if self.small(af): return None
        ms = [self.hex(af, 0.72 * d)]
        if self.lod == 0:
            ms.append(self.cyl(d / 2, 0.72 * d + shank, fil=d * 0.12, n=12))
            if washer: ms.append(self.ring(af * 0.64, d / 2, 0.06, 0.015, n=18).x(T(0, 0, -0.0)))
            if castle:
                z = 0.72 * d
                for i in range(6):
                    ms.append(self.box(d * 0.36, d * 0.42, d * 0.36, 0.02).x(rot('z', 60 * i), T(d * 0.66, 0, z + d * 0.16)))
            if cotter:
                z = 0.72 * d + d * 0.16
                ms.append(self.tube(self.bend([(-af * .62, 0.02, z), (af * .55, 0.02, z), (af * .6, 0.02, z - d * .6)], .04), d * 0.07, 5))
                ms.append(self.tube([(-af * .62, 0.02, z), (-af * .72, 0.06, z), (-af * .62, -0.03, z), (af * .55, -0.03, z), (af * .72, -0.05, z + d * .3)], d * 0.07, 5))
        return join(ms)

    def rivet(self, d=0.375):
        if self.small(d * 1.7): return None
        r = d * 0.85; h = d * 0.62
        k = 4 if self.lod == 0 else 2
        return self.lathe([(r * math.cos(math.pi / 2 * i / k), h * math.sin(math.pi / 2 * i / k)) for i in range(k + 1)], (12, 6, 5, 4)[self.lod])


def offset(loop, d):
    """Inset a closed loop (positive area shrinks, holes given clockwise grow)."""
    P = np.array(loop, float); a = norm(P - np.roll(P, 1, 0)); b = norm(np.roll(P, -1, 0) - P)
    na = np.stack([-a[:, 1], a[:, 0]], 1); nb = np.stack([-b[:, 1], b[:, 0]], 1)
    m = na + nb; k = 1 + np.einsum('ij,ij->i', na, nb)
    return [tuple(p) for p in P + m * (d / np.maximum(k, 0.35))[:, None]]


def tessellate(loops):
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    return [tuple(t) for t in tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l] for l in loops])]


# ============================================================ distance fields
class Field:
    """Helpers on coordinate grids X, Y, Z (inches). Negative inside."""

    def __init__(self, lo, hi, res):
        self.lo = np.array(lo, float); self.res = res
        n = np.ceil((np.array(hi, float) - self.lo) / res).astype(int) + 1
        self.X, self.Y, self.Z = np.meshgrid(*[(self.lo[i] + np.arange(n[i]) * res).astype(F32) for i in range(3)], indexing='ij', sparse=True)
        self.shape = tuple(n)

    def box(self, a, b, r=0.0):
        a, b = np.minimum(a, b), np.maximum(a, b); c = (a + b) / 2; h = (b - a) / 2 - r
        qx, qy, qz = np.abs(self.X - F32(c[0])) - F32(h[0]), np.abs(self.Y - F32(c[1])) - F32(h[1]), np.abs(self.Z - F32(c[2])) - F32(h[2])
        out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
        return out + np.minimum(np.maximum(np.maximum(qx, qy), qz), 0) - F32(r)

    def cyl(self, a, b, r, r2=None, rnd=0.0):
        """Cylinder or cone from a to b with flat ends."""
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d = d / L; r2 = r if r2 is None else r2
        px, py, pz = self.X - F32(a[0]), self.Y - F32(a[1]), self.Z - F32(a[2])
        t = px * F32(d[0]) + py * F32(d[1]) + pz * F32(d[2])
        rad = np.sqrt(np.maximum(px * px + py * py + pz * pz - t * t, 0))
        R = F32(r) + (F32(r2) - F32(r)) * np.clip(t / F32(L), 0, 1)
        q1 = (rad - R) * F32(math.cos(math.atan2(abs(r2 - r), L))) + F32(rnd); q2 = np.abs(t - F32(L / 2)) - F32(L / 2 - rnd)
        return np.sqrt(np.maximum(q1, 0) ** 2 + np.maximum(q2, 0) ** 2) + np.minimum(np.maximum(q1, q2), 0) - F32(rnd)

    def capsule(self, a, b, r, r2=None, sy=1.0):
        a, b = np.array(a, float), np.array(b, float); d = b - a; L2 = max(np.dot(d, d), 1e-9); r2 = r if r2 is None else r2
        px, py, pz = self.X - F32(a[0]), self.Y - F32(a[1]), self.Z - F32(a[2])
        t = np.clip((px * F32(d[0]) + py * F32(d[1]) + pz * F32(d[2])) / F32(L2), 0, 1)
        q = np.sqrt((px - t * F32(d[0])) ** 2 + ((py - t * F32(d[1])) / F32(sy)) ** 2 + (pz - t * F32(d[2])) ** 2)
        return q - (F32(r) + t * F32(r2 - r))

    def pipe(self, pts, r, k=0.0):
        rs = r if isinstance(r, (list, tuple)) else [r] * len(pts)
        out = None
        for i in range(len(pts) - 1):
            c = self.capsule(pts[i], pts[i + 1], rs[i], rs[i + 1]); out = c if out is None else np.minimum(out, c)
        return out

    def ellipsoid(self, c, r):
        x, y, z = (self.X - F32(c[0])) / F32(r[0]), (self.Y - F32(c[1])) / F32(r[1]), (self.Z - F32(c[2])) / F32(r[2])
        k0 = np.sqrt(x * x + y * y + z * z); k1 = np.sqrt((x / F32(r[0])) ** 2 + (y / F32(r[1])) ** 2 + (z / F32(r[2])) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    def poly(self, pts, axis, a, b, r=0.0):
        """Extruded polygon along axis ('x','y','z') between a and b; pts in the two other coordinates in xyz order."""
        co = {'x': (self.Y, self.Z, self.X), 'y': (self.X, self.Z, self.Y), 'z': (self.X, self.Y, self.Z)}[axis]
        U, W, Q = co; P = np.array(pts, float); n = len(P)
        d = None; s = None
        for i in range(n):
            j = (i - 1) % n; e = P[j] - P[i]; wx, wy = U - F32(P[i, 0]), W - F32(P[i, 1])
            t = np.clip((wx * F32(e[0]) + wy * F32(e[1])) / F32(e @ e), 0, 1)
            q = (wx - F32(e[0]) * t) ** 2 + (wy - F32(e[1]) * t) ** 2
            d = q if d is None else np.minimum(d, q)
            c1, c2, c3 = W >= F32(P[i, 1]), W < F32(P[j, 1]), F32(e[0]) * wy > F32(e[1]) * wx
            fl = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -1, 1); s = fl if s is None else s * fl
        d2 = np.sqrt(d) * s + F32(r); h = np.abs(Q - F32((a + b) / 2)) - F32(abs(b - a) / 2 - r)
        return np.sqrt(np.maximum(d2, 0) ** 2 + np.maximum(h, 0) ** 2) + np.minimum(np.maximum(d2, h), 0) - F32(r)

    def half(self, n, d):
        n = norm(n); return self.X * F32(n[0]) + self.Y * F32(n[1]) + self.Z * F32(n[2]) - F32(d)


def smin(a, b, k):
    if a is None: return b
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(F32(k) - np.abs(a - b), 0) / F32(k); return np.minimum(a, b) - h * h * F32(k / 4)


def smax(a, b, k): return -smin(-a, -b, k)


CACHE = None


def casting(name, lo, hi, res, fn, tris, src):
    """Mesh of the field fn(Field) for each level: tris = triangle targets. Cached by the source text."""
    key = hashlib.sha1(repr((name, lo, hi, res, tris, src)).encode()).hexdigest()[:16]
    p = os.path.join(CACHE, f'{name}.{key}.npz') if CACHE else None
    if p and os.path.exists(p):
        z = np.load(p); return [Mesh(z[f'V{i}'], z[f'N{i}'], z[f'U{i}'], z[f'F{i}']) for i in range(len(tris))]
    import openvdb
    f = Field(lo, hi, res); d = np.array(np.broadcast_to(fn(f), f.shape), F32)
    d = np.clip(d, -4 * res, 4 * res)
    g = openvdb.FloatGrid(float(4 * res)); g.copyFromArray(d)
    V, _, Q = g.convertToPolygons(0.0, 0.0)
    V = V.astype(float); Q = Q.astype(np.int64)
    F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    grad = np.stack(np.gradient(d), -1)
    def sample(A, P):
        i = np.clip(np.floor(P).astype(int), 0, np.array(d.shape) - 2); t = P - i; out = 0
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); w = np.prod(np.where(o, t, 1 - t), 1); q = A[i[:, 0] + o[0], i[:, 1] + o[1], i[:, 2] + o[2]]
            out = out + (q * w[:, None] if q.ndim > 1 else q * w)
        return out
    a, b, c = (V[F[:, i]] for i in range(3))
    if np.sum(np.einsum('ij,ij->i', np.cross(b - a, c - a), sample(grad, (a + b + c) / 3))) < 0: F = F[:, ::-1]
    out = []; cur = (V, F)
    for t in tris:
        if t < len(cur[1]): cur = decimate(*cur, t)
        P, Fc = cur
        n = norm(sample(grad, P))
        for _ in range(2):
            P = P - n * np.clip(sample(d, P) / res, -0.6, 0.6)[:, None] if len(out) == 0 else P
        out.append(drop_degenerate(box_uv(P * res + f.lo, n, Fc)))
    if p:
        np.savez(p, **{f'{k}{i}': getattr(m, 'UV' if k == 'U' else k) for i, m in enumerate(out) for k in 'VNUF'})
    print(f'  casting {name}: grid {f.shape} -> {[len(m.F) for m in out]}')
    return out


def decimate(V, F, target):
    import bpy
    me = bpy.data.meshes.new('d'); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
    ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = target / len(F); md.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); m2 = ev.to_mesh()
    m2.calc_loop_triangles()
    V2 = np.empty(len(m2.vertices) * 3); m2.vertices.foreach_get('co', V2)
    F2 = np.empty(len(m2.loop_triangles) * 3, np.int32); m2.loop_triangles.foreach_get('vertices', F2)
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return V2.reshape(-1, 3), F2.reshape(-1, 3).astype(np.int64)
