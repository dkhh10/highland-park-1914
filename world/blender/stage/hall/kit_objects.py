"""Things that stand, hang and lie in the hall. All forms and sizes are estimates of ordinary shop
equipment of about 1913 unless facts_hall.md gives a source. Origin on the floor at the back edge;
y runs along the wall, +x points into the room."""
import math, os
import numpy as np
from meshlib import FT, I3, Mesh, R, fbm, noise3, rot

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
WOOD = dict(layer="planks", tint=(1.0, .92, .80), metal=0., grime=.55)
TIMBER = dict(layer="timber", tint=(.95, .86, .72), metal=0., grime=.6)
OLDWOOD = dict(layer="planks", tint=(.62, .55, .47), metal=0., grime=.8)
IRON = dict(layer="smooth", tint=(.13, .125, .12), metal=.75, grime=.7)
CAST = dict(layer="steel_paint", tint=(.75, .75, .74), metal=0., grime=.8)
BRIGHT = dict(layer="smooth", tint=(1.25, 1.22, 1.16), metal=1., grime=.45)
RUST = dict(layer="rust", tint=(.62, .55, .50), metal=.25, grime=.5)
BRASS = dict(layer="smooth", tint=(1.5, 1.08, .48), metal=1., grime=.5)
CLOTHS = [(.18, .17, .16), (.10, .10, .11), (.26, .21, .16), (.14, .16, .21), (.33, .30, .25), (.08, .075, .07)]


def rngof(*k): return np.random.default_rng([int(abs(v) * 1000) % 2 ** 31 for v in k])


# ---------------------------------------------------------------- small stock
def bit(m, kind, at, r, s=1.):
    at = np.asarray(at, float)
    if kind == "bolt":
        m.cyl(.009 * s, .008 * s, 6, at, r, b=.0008); m.cyl(.0045 * s, .055 * s, 6, at + r @ [0, 0, .008 * s], r, b=0)
    elif kind == "nut":
        m.lathe([(.0045 * s, 0), (.0105 * s, 0), (.0105 * s, .009 * s), (.0045 * s, .009 * s), (.0045 * s, 0)], 6, at, r, crease=20)
    elif kind == "washer":
        m.lathe([(.005 * s, 0), (.012 * s, 0), (.012 * s, .002 * s), (.005 * s, .002 * s)], 10, at, r, crease=20)
    elif kind == "clip":
        m.box((.05 * s, .018 * s, .003), at, r, b=.0006); m.box((.003, .018 * s, .03 * s), at + r @ [.024 * s, 0, .014 * s], r, b=.0006)
    elif kind == "bushing":
        m.lathe([(.011 * s, 0), (.016 * s, 0), (.016 * s, .03 * s), (.011 * s, .03 * s), (.011 * s, 0)], 10, at, r, crease=30)
    elif kind == "bracket":
        m.box((.09 * s, .03 * s, .008), at, r, b=.002); m.box((.008, .03 * s, .07 * s), at + r @ [.04 * s, 0, .035 * s], r, b=.002); m.cyl(.012 * s, .014, 8, at + r @ [-.03 * s, 0, .003], r)
    elif kind == "rod":
        m.cyl(.006 * s, .30 * s, 6, at, r, b=.001)
    elif kind == "fork":
        m.cyl(.008 * s, .12 * s, 7, at, r, b=.001); m.box((.03 * s, .012 * s, .035 * s), at + r @ [0, 0, .13 * s], r, b=.003)


KINDS = ["bolt", "nut", "clip", "bushing", "bracket", "rod", "fork", "washer"]


def heap(m, x0, x1, y0, y1, z, h, kind, seed, n=46, style=None, floor=True):
    """A bin of small parts: a dark mound with loose pieces on top."""
    rng = rngof(seed, x0 + 9, y0 + 9, z); w, d = y1 - y0, x1 - x0; cx, cy = rng.uniform(.35, .65, 2)
    H = lambda u, v: z + h * (.55 + .45 * np.clip(1 - 1.7 * ((u - cx) ** 2 + (v - cy) ** 2), 0, 1)) + .008 * noise3(np.c_[u * 40, v * 40, np.full(np.shape(u), seed)], 3.)
    st = style or (IRON if rng.random() < .5 else BRIGHT if rng.random() < .6 else RUST)
    m.style(**{**st, "grime": .9, "tint": tuple(.5 * t for t in st["tint"])})
    m.patch(lambda u, v: np.c_[x0 + u * d, y0 + v * w, H(u, v)], 4, 4, d, w, lm=False, cav=.55)
    m.style(**st)
    for _ in range(n):
        u, v = rng.random(2) * .92 + .04; k0 = len(m.P)
        bit(m, kind, (x0 + u * d, y0 + v * w, float(H(np.array([u]), np.array([v]))[0]) + .003), R(("x", rng.uniform(55, 125)), ("y", rng.uniform(-25, 25)), ("z", rng.uniform(0, 360))), rng.uniform(.85, 1.15))
        q = np.vstack(m.P[k0:]); lo, hi = q.min(0), q.max(0)  # a long piece that would stick out through the side is pushed back in
        for ax, a, b in ((0, x0, x1), (1, y0, y1)):
            s = max(a - lo[ax], 0) + min(b - hi[ax], 0) if hi[ax] - lo[ax] < b - a else (a + b - lo[ax] - hi[ax]) / 2
            if s:
                for p in m.P[k0:]: p[:, ax] += s
    return m


# ---------------------------------------------------------------- racks and boxes
def rack_bins(seed, q, L=2.44, Hh=2.05, Dp=.56, nc=6, nr=6):
    """Timber bin rack for the assemblers' small parts ('lots sufficient for 50 cars', S143)."""
    m = Mesh(); rng = rngof(seed); t = .024; cw = L / nc; ch = (Hh - .12) / nr; b = .003 if q == 0 else 0
    m.style(**{**WOOD, "tint": tuple(np.array(WOOD["tint"]) * rng.uniform(.75, 1.05))})
    for i in range(nc + 1): m.box((Dp, t, Hh), (Dp / 2, i * cw, Hh / 2), rot("x", rng.normal(0, .25)), b=b, grain="z")
    for j in range(nr + 1): m.box((Dp, L, t), (Dp / 2 + rng.normal(0, .003), L / 2, .1 + j * ch), rot("x", rng.normal(0, .12)), b=b, grain="y", cav=.9)
    for j in range(nr): m.box((t, L, .075), (Dp - t / 2, L / 2, .1 + j * ch + .045), rot("y", rng.normal(0, 1.)), b=b, grain="y")
    for z in (.2, .55, .95, 1.35, 1.75): m.box((.018, L, .33), (.012, L / 2, z), b=0, cav=.45)
    m.box((.02, L, .1), (Dp - .03, L / 2, .05), b=b)
    for j in range(nr):
        for i in range(nc):
            if rng.random() < .13: continue
            f = rng.uniform(.18, .62) * ch
            heap(m, .04, Dp - .03, i * cw + .02, (i + 1) * cw - .02, .115 + j * ch, f, KINDS[int(rng.integers(len(KINDS)))], seed * 31 + j * 7 + i, n=(17 if j > 1 else 9) if q == 0 else 0)
            if q == 0 and rng.random() < .4:  # tag on a nail, no text readable
                m.style(layer="smooth", tint=(1.4, 1.25, .95), grime=.6); m.box((.002, .05, .035), (Dp + .002, i * cw + cw * .4, .1 + j * ch + .05), rot("x", rng.normal(0, 7)), b=0)
    return m


def crate(m, sx, sy, sz, at, r=I3, open_=True, q=0, seed=0, fill=None, tint=None):
    rng = rngof(seed, sx, sy, sz); t = .019; b = .002 if q == 0 else 0; at = np.asarray(at, float)
    c = Mesh().style(**{**(WOOD if rng.random() < .6 else OLDWOOD), "tint": tuple(np.array(tint or WOOD["tint"]) * rng.uniform(.7, 1.1))})
    n = max(2, int(round(sz / .11)))
    for s in (-1, 1):
        for i in range(n):
            z = (i + .5) * sz / n; g = .004 + rng.random() * .004
            c.box((sx, t, sz / n - g), (0, s * (sy / 2 - t / 2), z), rot("y", rng.normal(0, .3)), b=b, grain="x"); c.box((t, sy - 2 * t, sz / n - g), (s * (sx / 2 - t / 2), 0, z), rot("x", rng.normal(0, .3)), b=b, grain="y")
    for x in (-1, 1):
        for y in (-1, 1): c.box((.05, .022, sz + .004), (x * (sx / 2 - .03), y * (sy / 2 + .010), sz / 2), b=b, grain="z")
    c.box((sx - t, sy - t, t), (0, 0, t / 2), b=0, cav=.6)
    if not open_:
        k = max(2, int(round(sy / .12)))
        for i in range(k): c.box((sx + .02, sy / k - .005, t), (0, -sy / 2 + (i + .5) * sy / k, sz + t / 2), rot("x", rng.normal(0, .5)), b=b, grain="x")
    elif fill:
        heap(c, -sx / 2 + t, sx / 2 - t, -sy / 2 + t, sy / 2 - t, sz * .25, sz * .55, fill, seed, n=40 if q == 0 else 0)
    m.merge(c, at, r); return m


def crates(seed, q):
    m = Mesh(); rng = rngof(seed, 5); z = 0; y = 0.
    for k in range(3):
        sx, sy, sz = rng.uniform(.45, .62), rng.uniform(.55, .85), rng.uniform(.3, .48); z = 0; y += sy / 2
        for l in range(int(rng.integers(1, 4))):
            top = l >= 1 and rng.random() < .5
            crate(m, sx * rng.uniform(.86, 1), sy * rng.uniform(.86, 1), sz, (.36 + rng.normal(0, .02), y, z), rot("z", rng.normal(0, 4)), open_=top or l == 2, q=q, seed=seed * 9 + k * 3 + l, fill=KINDS[int(rng.integers(8))]); z += sz + .022
            if top: break
        y += sy / 2 + rng.uniform(.03, .2)
    return m


def rack_rods(seed, q):
    """Rods and tubes in a timber frame ('bundles of rods', plates R008, R011 in the dossier)."""
    m = Mesh().style(**TIMBER); rng = rngof(seed, 11); L = 3.; b = .005 if q == 0 else 0
    for y in (.3, L / 2, L - .3):
        for x in (.06, .66): m.box((.09, .09, 1.7), (x, y, .85), b=b, grain="z")
        for z in (.18, .62, 1.06, 1.5): m.box((.66, .07, .09), (.36, y, z), b=b, grain="x")
    for l, z in enumerate((.225, .665, 1.105)):
        rad = rng.choice([.008, .011, .016, .021]); st = [IRON, RUST, BRIGHT][int(rng.integers(3))]; m.style(**st); x = .12; row = 0; per = int(.46 / (rad * 2.1))
        for i in range(min(per * 4, 46 if q == 0 else 12)):
            row, c = divmod(i, per); LL = L * rng.uniform(.86, 1.05)
            if rng.random() < .15: continue
            m.cyl(rad, LL, 7 if q == 0 else 4, (.12 + c * rad * 2.1 + (row % 2) * rad + rng.normal(0, .002), rng.uniform(-.12, .1), z + rad + row * rad * 1.8), R(("x", -90), ("z", rng.normal(0, .5))), b=0)
        m.style(**TIMBER)
    return m


def shelf(seed, q, L=2.2):
    """Open shelving with cans, boxes, coils and cloth."""
    m = Mesh().style(**OLDWOOD); rng = rngof(seed, 3); H = 1.95; Dp = .45; b = .003 if q == 0 else 0
    for y in (.03, L / 2, L - .03):
        for x in (.03, Dp - .03): m.box((.05, .05, H), (x, y, H / 2), b=b, grain="z")
    for z in (.12, .58, 1.03, 1.45, 1.86):
        for i in range(3): m.box((Dp / 3 - .004, L, .024), ((i + .5) * Dp / 3, L / 2, z), rot("x", rng.normal(0, .15)), b=b, grain="y")
        if z > 1.8 and rng.random() < .4: continue
        y = .12
        while y < L - .25:
            k = rng.random(); zz = z + .012
            if k < .3:
                r = rng.uniform(.045, .09); h = rng.uniform(.1, .24); m.style(**[CAST, RUST, dict(layer="smooth", tint=(.55, .16, .10), metal=0., grime=.6), dict(layer="smooth", tint=(.75, .72, .62), metal=.4, grime=.6)][int(rng.integers(4))])
                m.lathe([(0, 0), (r, 0), (r, h), (r - .004, h + .004), (r - .012, h - .002), (0, h - .002)], 16 if q == 0 else 7, (rng.uniform(.16, .28), y + r, zz)); y += 2 * r + rng.uniform(.01, .09)
            elif k < .75:
                sy = rng.uniform(.2, .42); crate(m, rng.uniform(.26, .36), sy, rng.uniform(.11, .26), (.21, y + sy / 2, zz), rot("z", rng.normal(0, 3)), open_=rng.random() < .7, q=q if rng.random() < .5 else 1, seed=int(y * 100) + seed, fill=KINDS[int(rng.integers(8))]); y += sy + rng.uniform(.02, .1)
            elif k < .88:
                m.style(**RUST); r = .11
                for j in range(4): a = np.linspace(0, 2 * np.pi, 18 if q == 0 else 8); m.tube(np.c_[.22 + (r - j * .004) * np.cos(a), y + r + (r - j * .004) * np.sin(a), zz + .012 + j * .012 + 0 * a], .006, 5, caps=False)
                y += 2 * r + .05
            else: y += rng.uniform(.12, .3)
            m.style(**OLDWOOD)
    return m


def lumps(m, r, h, seed, style, res=14, tight=1.):
    """Soft heap: rags, cotton waste, sawdust, sand."""
    m.style(**style); off = seed * 3.7
    def fn(u, v):
        a = u * 2 * np.pi; q = v ** .8; rr = r * (1 + .25 * np.sin(a * 2 + off) + .13 * np.sin(a * 5 + off * 2)) * q
        P = np.c_[rr * np.cos(a), rr * np.sin(a), h * (1 - q ** 1.6)]
        n = fbm(np.c_[P[:, :2] / r * 1.6, P[:, 2] / max(h, .01)] + off, .42, seed, 3); P[:, 2] = np.maximum(P[:, 2] + n * h * .55 * tight * (1 - q ** 4), 0) + .001
        return P
    m.patch(fn, res * 2, res, 4 * r, r, lm=False, uv=lambda u, v, P: P[:, :2], cav=.9); return m


# ---------------------------------------------------------------- benches, tools
def bench(seed, q, L=3.66):
    m = Mesh(); rng = rngof(seed, 21); b = .006 if q == 0 else 0; H = .86; W = .74
    m.style(**{**TIMBER, "tint": (.80, .68, .52), "grime": .85})
    for i in range(3): m.box((W / 3 - .005, L, .065), ((i + .5) * W / 3 + .02, L / 2, H - .0325), rot("x", rng.normal(0, .05)), b=b, grain="y")
    m.style(**TIMBER)
    for y in (.18, L / 2, L - .18):
        for x in (.1, W - .06): m.box((.095, .095, H - .065), (x, y, (H - .065) / 2), b=b, grain="z")
        m.box((W - .1, .05, .12), (W / 2, y + .07, H - .13), b=b, grain="x")
    m.style(**OLDWOOD)
    for i in range(3): m.box((.19, L - .2, .026), (.16 + i * .2, L / 2, .24), rot("x", rng.normal(0, .15)), b=b, grain="y")
    m.box((.026, L, .16), (.02, L / 2, H + .07), b=b, grain="y")
    for y in (.75, L - .95):  # drawer with iron pull
        m.style(**WOOD).box((.5, .52, .15), (W - .27, y, H - .15), b=b); m.box((.022, .54, .16), (W - .01, y, H - .15), b=b, grain="y"); m.style(**IRON); m.tube([[W + .002, y - .05, H - .15], [W + .03, y - .045, H - .155], [W + .03, y + .045, H - .155], [W + .002, y + .05, H - .15]], .005, 6)
    # on top: boxes of parts, files, a pan of oil, spanners
    crate(m, .30, .40, .13, (.24, L * .30, H), rot("z", rng.normal(0, 6)), q=q, seed=seed + 1, fill="bushing"); crate(m, .26, .34, .10, (.25, L * .30 + .46, H), rot("z", rng.normal(0, 8)), q=q, seed=seed + 2, fill="nut")
    m.style(**{**RUST, "tint": (.4, .37, .35)}).lathe([(0, .003), (.13, .003), (.16, .05), (.165, .05), (.135, 0), (0, 0)], 20 if q == 0 else 8, (.4, L * .62, H)); m.style(layer="smooth", tint=(.05, .04, .03), metal=0., grime=0).lathe([(.148, .028), (0, .0281)], 20 if q == 0 else 8, (.4, L * .62, H))
    if q == 0:
        for k in range(9):
            x, y, a = rng.uniform(.2, .62), rng.uniform(.1, L - .1), rng.uniform(0, 360); rr = rot("z", a)
            if k % 3 == 0:  # file with handle
                m.style(**IRON).box((.24, .024, .006), (x, y, H + .006), rr, b=.001); m.style(**WOOD).lathe([(0, 0), (.008, .002), (.015, .03), (.011, .075), (.013, .10), (0, .108)], 8, np.array([x, y, H + .014]) + rr @ [.118, 0, 0], rr @ rot("y", 90))
            elif k % 3 == 1:  # open-ended spanner
                m.style(**{**IRON, "tint": (.3, .29, .28)}).box((.17, .017, .007), (x, y, H + .005), rr, b=.002)
                for s in (-1, 1):
                    for d in (-1, 1): m.box((.032, .010, .009), np.array([x, y, H + .006]) + rr @ [s * .096, d * .013, 0], rr @ rot("z", s * d * 14), b=.002)
            else:  # ball-pein hammer
                m.style(**WOOD).tube(np.array([x, y, H + .016]) + np.array([[0, 0, 0], [.12, 0, 0], [.27, 0, 0]]) @ rr.T, [.010, .008, .012], 7); m.style(**IRON).lathe([(0, -.05), (.014, -.05), (.016, -.03), (.010, -.01), (.012, .015), (.014, .025), (.009, .045), (0, .052)], 9, np.array([x, y, H + .018]) + rr @ [.27, 0, 0], rr @ rot("x", 90))
        rag_at(m, (.50, L * .8, H), seed, 0, .8)
    crate(m, .4, .6, .28, (.36, L * .33, .255), q=1, seed=seed + 4, fill="bracket"); crate(m, .36, .5, .22, (.36, L * .7, .255), q=1, seed=seed + 5, open_=False)
    return m


def oil_can(m, at, r=I3):
    m.style(**{**CAST, "tint": (.5, .5, .5)}).lathe([(0, 0), (.055, 0), (.057, .006), (.055, .012), (.050, .055), (.018, .085), (.012, .09), (.011, .11), (0, .11)], 16, at, r); m.style(**BRASS).tube(np.array([[0, 0, .105], [.01, 0, .16], [.05, 0, .25], [.09, 0, .30]]) @ np.asarray(r).T + at, [.007, .006, .0035, .002], 7)


# ---------------------------------------------------------------- clothes, pails, buckets, brooms
_CLOTH = {}
GARMENTS = ["jacket0", "jacket1", "waistcoat", "jacket0", "longcoat", "jacket1", "apron"]


# length and chest of the cuts in cloth.py; first and last button from the collar, number, side pockets, sleeves
CUT = dict(jacket0=(.72, .50, .33, .60, 4, .60, True), longcoat=(1.02, .56, .34, .78, 5, .70, True), waistcoat=(.58, .47, .32, .62, 5, .46, False))


def tailor(m, name, V, F, r, at, q, tint, hand=1):
    """What a tailor adds to the bare cloth: stitched edges and seams, pocket flaps, buttons and holes. Placed on the simulated
    mesh through its pattern coordinates (u round the body from the front opening, v down from the collar, metres)."""
    from scipy.spatial import cKDTree
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    L, chest, b0, b1, nb, pk, sl = CUT[name]; W, H = chest * 2 + .15, L + .15; uv = V[:, 6:8]; a, b, c = uv[F[:, 0]], uv[F[:, 1]], uv[F[:, 2]]
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); area = area * hand; mid = (a + b + c) / 3
    # body and sleeves are separate pieces of cloth; the pattern of the left one (from u = 1) lies partly over that of the body
    _, weld = np.unique(V[:, :3].round(4), axis=0, return_inverse=True); g = weld.reshape(-1)[F]; n = g.max() + 1
    _, comp = connected_components(coo_matrix((np.ones(len(g) * 2), (np.r_[g[:, 0], g[:, 1]], np.r_[g[:, 1], g[:, 2]])), (n, n)), directed=False); comp = comp[g[:, 0]]; piece = np.zeros(len(F), int)
    for k in np.unique(comp):
        lo = mid[comp == k, 0].min(); piece[comp == k] = 2 if lo > 2.5 else 1 if lo > .9 else 0
    out = np.where(piece == 1, area > 1e-9, area < -1e-9); T, pc = F[out], piece[out]; tree = [cKDTree(mid[out][pc == k]) if (pc == k).any() else None for k in range(3)]; ids = [np.flatnonzero(pc == k) for k in range(3)]
    def on(p, lift, part=0):
        """Pattern points -> places and normals on the outer face."""
        p = np.atleast_2d(np.asarray(p, float)); P, N = np.empty((len(p), 3)), np.empty((len(p), 3)); _, near = tree[part].query(p, k=min(12, len(ids[part]))); near = ids[part][near]
        for i, (x, ks) in enumerate(zip(p, near)):
            best = None
            for k in ks:
                A, B, C = uv[T[k]]; d = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); w1 = ((x[0] - A[0]) * (C[1] - A[1]) - (x[1] - A[1]) * (C[0] - A[0])) / d; w2 = ((B[0] - A[0]) * (x[1] - A[1]) - (B[1] - A[1]) * (x[0] - A[0])) / d
                w = np.array([1 - w1 - w2, w1, w2]); e = -w.min()
                if best is None or e < best[0]: best = (e, k, w)
                if e <= 0: break
            w = np.clip(best[2], 0, 1); w /= w.sum(); P[i] = w @ V[T[best[1]], :3]; N[i] = w @ V[T[best[1]], 3:6]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); return P + N * lift, N
    def sheet(p0, p1, w, nu, nv, tone, lift, edge=0., part=0):
        """A strip from p0 to p1 of width w on the cloth, its rim turned under."""
        p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; n = np.array([-d[1], d[0]]) / np.hypot(*d); us, vs = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)
        g = np.array([p0 + d * u + n * w * (v - .5) for v in vs for u in us]); P, N = on(g, lift, part); k = nu + 1; J, I = np.meshgrid(np.arange(nv), np.arange(nu), indexing="ij"); a = (J * k + I).ravel(); Q = np.vstack([np.c_[a, a + 1, a + 1 + k], np.c_[a, a + 1 + k, a + k]])
        t = P[Q]; nn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); bad = (nn * N[Q].mean(1)).sum(1) < 0; Q[bad] = Q[bad][:, ::-1]
        side = np.repeat(vs, k) * 2 - 1; along = P[np.minimum(np.arange(len(P)) + k, len(P) - 1)] - P[np.maximum(np.arange(len(P)) - k, 0)]; along /= np.maximum(np.linalg.norm(along, axis=1, keepdims=True), 1e-9); N = N + along * (side * edge)[:, None]; N /= np.linalg.norm(N, axis=1, keepdims=True)
        m.style(layer="wool", tint=tuple(np.asarray(tint) * tone), metal=0., grime=.3); m.add(P @ r.T + at, N @ r.T, g, Q, cav=np.full(len(P), .9), wear=np.zeros(len(P)))
    sheet((.014, .30 * H), (.014, .97 * H), .005, 22 if q == 0 else 6, 1, .50, .0012); 
    if q == 0:
        sheet((W - .014, .30 * H), (W - .014, .97 * H), .005, 22, 1, .50, .0012); sheet((.03, H - .028), (W - .03, H - .028), .005, 44, 1, .50, .0012)
        for u in (.26, .5, .74): sheet((u * W, .20 * H), (u * W, .97 * H), .007, 22, 2, .62, .0010, .8)
        if sl:
            for k, o in ((1, 1.), (2, 3.)): sheet((o + .02, .60 - .085), (o + .48, .60 - .085), .005, 16, 1, .50, .0012, 0., k); sheet((o + .25, .05), (o + .25, .58), .006, 16, 2, .62, .0010, .8, k)
    for u in (.13, .87):  # pocket flaps
        sheet(((u - .062) * W, pk * H + .022), ((u + .062) * W, pk * H + .022), .052, 8 if q == 0 else 3, 3 if q == 0 else 1, 1.06, .0042, .35); sheet(((u - .064) * W, pk * H - .006), ((u + .064) * W, pk * H - .006), .006, 8 if q == 0 else 3, 1, .45, .0034)
        if q == 0: sheet(((u - .062) * W, pk * H + .047), ((u + .062) * W, pk * H + .047), .004, 8, 1, .45, .0036)
    vs = np.linspace(b0, b1, nb) * L + .05
    P, N = on([(W - .032, v) for v in vs], .0008)
    if sl and q == 0:
        for k, o in ((1, 1.), (2, 3.)): p, n = on([(o + .12 + .024 * j, .57) for j in range(3)], .0008, k); P, N = np.vstack([P, p]), np.vstack([N, n])
    for i, (p, n) in enumerate(zip(P, N)):
        z = n / np.linalg.norm(n); x = np.cross([0, 0, 1.], z); x = x / max(np.linalg.norm(x), 1e-6); M = r @ np.c_[x, np.cross(z, x), z]; R_ = .0105 if i < nb else .0075
        m.style(layer="smooth", tint=(.16, .12, .09), metal=0., grime=.1).lathe([(R_, 0), (R_, .0022), (R_ * .86, .0034), (R_ * .62, .0022), (0, .0020)] if q == 0 else [(R_, 0), (R_ * .8, .003), (0, .003)], 14 if q == 0 else 6, r @ p + at, M)
    if q == 0:
        for v in vs: sheet((.020, v), (.042, v), .0035, 3, 1, .30, .0014)


def sim(m, name, at, q, r=I3, layer="wool", tint=(.5, .5, .5), grime=.25, press=None):
    """A piece from cloth.py (cloth simulation), its seams and folds in the mesh; press = (height, spread): trodden flat."""
    if not _CLOTH: _CLOTH.update(np.load(os.path.join(ROOT, "build/hall/cloth.npz")))
    flip = name == "jacket1"; name = "jacket0" if flip else name  # the second jacket of cloth.py came to rest askew; the first one serves mirrored
    V, F = _CLOTH[f"{name}_v{q}"].astype(float), _CLOTH[f"{name}_f{q}"].astype(int); r = np.asarray(r, float)
    if flip: V = V.copy(); V[:, 1] *= -1; V[:, 4] *= -1; F = F[:, ::-1]
    if press:
        h, b = press; V = V.copy(); top = V[:, 2].max(); k = h / top; V[:, :3] *= (b, b, k); N = V[:, 3:6] / (b, b, k); V[:, 3:6] = N / np.linalg.norm(N, axis=1, keepdims=True)
    if layer == "wool" and name in CUT and q < 2: tailor(m, name, V, F, r, np.asarray(at, float), q, tint, -1 if flip else 1)
    m.style(layer=layer, tint=tint, metal=0., grime=grime); return m.add(V[:, :3] @ r.T + np.asarray(at, float), V[:, 3:6] @ r.T, V[:, 6:8], F, cav=V[:, 8], wear=V[:, 9])


def coat(m, y, z, seed, q):
    """One garment on its nail; mirrored by a turn of a few degrees, cloth and tone by chance."""
    rng = rngof(seed, 71); name = GARMENTS[int(rng.integers(len(GARMENTS)))]; t = np.array(CLOTHS[int(rng.integers(len(CLOTHS)))]); t = (t * .7 + t.mean() * .3) * rng.uniform(2.2, 3.3)
    if name == "apron": layer, t = "linen", np.array([.62, .56, .45]) * rng.uniform(.5, 1.)
    else: layer = "wool"
    return sim(m, name, (.004, y, z), q, rot("z", rng.normal(0, 7)), layer, tuple(t), .3)


def hat(m, y, z, seed, q):
    """Cap, derby or soft felt on the shelf or a nail; an oval head, brim and crown each a little out of true."""
    rng = rngof(seed, 91); k = int(rng.integers(4)); nu, nv = {0: (56, 26), 1: (22, 10), 2: (11, 5)}[q]; r = R(("y", 60 + rng.normal(0, 6)), ("x", rng.normal(0, 12))); at = np.array([.062, y, z]); ph = rng.random(4) * 6.28
    if k < 2:  # cloth cap: eight pieces, soft crown drawn forward, stiff peak
        prof = np.array([(.090, .000), (.092, .018), (.098, .030), (.124, .040), (.134, .052), (.124, .066), (.085, .074), (.035, .078), (0, .079)]); tint = np.array(CLOTHS[int(rng.integers(len(CLOTHS)))]) * 2.6; lay = "wool"
        def f(a, h, rad): sl = np.clip((h - .03) / .04, 0, 1); return np.c_[rad * 1.12 * np.cos(a) + .022 * sl, rad * .96 * np.sin(a), h - .020 * sl * np.cos(a) + .005 * sl * np.sin(3 * a + ph[0]) - .0022 * sl * np.abs(np.cos(4 * a)) ** 12]
    elif k == 2:  # derby
        prof = np.array([(.150, .016), (.153, .020), (.150, .022), (.128, .010), (.100, .006), (.094, .008), (.094, .040), (.090, .080), (.074, .112), (.045, .130), (0, .137)]); tint = np.array([.11, .10, .10]); lay = "wool"
        def f(a, h, rad): br = np.clip((rad - .10) / .05, 0, 1); return np.c_[rad * 1.14 * np.cos(a), rad * .95 * np.sin(a), h + br * .022 * np.abs(np.sin(a)) ** 2 - br * .010 * np.cos(a) ** 2]
    else:  # soft felt with a creased crown
        prof = np.array([(.158, .006), (.160, .009), (.157, .011), (.120, .008), (.098, .008), (.092, .014), (.090, .050), (.084, .090), (.066, .112), (.036, .116), (0, .112)]); tint = np.array([.36, .30, .24]) * rng.uniform(.5, 1.1); lay = "wool"
        def f(a, h, rad): br = np.clip((rad - .10) / .06, 0, 1); cr = np.clip((h - .07) / .045, 0, 1); return np.c_[rad * 1.12 * np.cos(a) - .012 * cr, rad * (.96 - .22 * cr * np.clip(np.cos(a), 0, 1)) * np.sin(a), h + br * (.012 * np.sin(a) ** 2 + .008 * np.sin(2 * a + ph[1])) - cr * .030 * np.exp(-(rad * np.sin(a) / .022) ** 2)]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]; s /= s[-1]
    fn = lambda u, v: f(u * 2 * np.pi, np.interp(v, s, prof[:, 1]), np.interp(v, s, prof[:, 0])) @ r.T + at
    m.style(layer=lay, tint=tuple(tint), metal=0., grime=.35); m.patch(fn, nu, nv, .8, .26, lm=False, uv=lambda u, v, P: np.c_[u * .7, v * .26], cav=.95)
    if k == 2 and q < 2: m.style(layer="linen", tint=(.06, .055, .055), metal=0., grime=.2); m.patch(lambda u, v: f(u * 2 * np.pi, .010 + v * .022, np.full(len(u), .0955)) @ r.T + at, nu, 1, .6, .02, lm=False)
    if k < 2 and q < 2: m.patch(lambda u, v: np.c_[(.088 + v * .062 * np.cos((u - .5) * 2.2)) * 1.12 * np.cos((u - .5) * 1.9) , (.088 + v * .03) * .98 * np.sin((u - .5) * 1.9), .004 - .020 * v ** 1.5 + .006 * np.cos((u - .5) * 3)] @ r.T + at, 14 if q == 0 else 5, 4 if q == 0 else 1, .16, .06, lm=False)
    return m


def coat_rail(seed, q, L=2.6):
    """Board with nine hooks and a shelf; hats and pails on it. The coats on the hooks are the parts coat0 to coat5 (layout_dressing.py), so that each is stored once."""
    m = Mesh().style(**{**OLDWOOD, "tint": (.5, .44, .37)}); rng = rngof(seed, 41); Z = 1.72; b = .004 if q == 0 else 0
    m.box((.026, L, .13), (.013, L / 2, Z), b=b, grain="y"); m.box((.15, L, .022), (.085, L / 2, Z + .20), b=b, grain="y")
    for y in (.2, L - .2): m.box((.13, .03, .12), (.07, y, Z + .13), b=b)
    n = 9
    for i in range(n):
        y = (i + .5) * L / n; m.style(**IRON).tube([[.02, y, Z + .01], [.07, y, Z + .012], [.088, y, Z + .035], [.085, y, Z + .055]], .0045, 5); m.tube([[.02, y, Z - .02], [.05, y, Z - .035], [.066, y, Z - .02], [.066, y, Z]], .0045, 5)
        if i % 4 == 2: hat(m, y, Z + .05, seed * 17 + i, q)
        if rng.random() < .35: pail(m, (.095, y + rng.normal(0, .03), Z + .211), seed * 5 + i, q)
    return m


def pail(m, at, seed, q):
    """Dinner pail: tinned drum with a lid that holds the cup, wire bail."""
    rng = rngof(seed, 61); r, h = rng.uniform(.062, .078), rng.uniform(.13, .17); s = 18 if q == 0 else 7; at = np.asarray(at, float); t = rng.uniform(.55, 1.)
    m.style(layer="smooth", tint=(1.05 * t, 1.05 * t, 1.02 * t), metal=.8, grime=.55).lathe([(0, 0), (r - .003, 0), (r, .004), (r, h), (r + .003, h + .002), (r + .003, h + .022), (r - .01, h + .030), (.036, h + .034), (.036, h + .07), (.030, h + .074), (0, h + .074)], s, at)
    if q == 0: a = np.linspace(0, np.pi, 12); rr = rng.uniform(-50, 50); m.tube(at + np.c_[0 * a, (r + .004) * np.cos(a), h * .86 + (r + .03) * np.sin(a)] @ rot("z", rr).T, .002, 4)


def buckets(seed, q, n=3):
    """Fire buckets on a painted board (round-bottomed type, red; estimate)."""
    m = Mesh().style(layer="planks", tint=(.75, .16, .10), metal=0., grime=.6); L = .42 * n; Z = 1.55; m.box((.024, L, .12), (.012, L / 2, Z), b=.003 if q == 0 else 0, grain="y"); s = 20 if q == 0 else 8
    for i in range(n):
        y = (i + .5) * .42; m.style(**IRON).tube([[.02, y, Z], [.09, y, Z - .01], [.12, y, Z + .02]], .006, 5); c = np.array([.145, y, Z - .42])
        m.style(layer="steel_paint", tint=(1.9, .36, .24), metal=0., grime=.5).lathe([(0, -.03), (.05, -.022), (.085, .0), (.128, .235), (.134, .238), (.134, .246), (.124, .243), (.082, .012), (0, .01)], s, c, crease=60)
        a = np.linspace(0, np.pi, 11); m.style(**IRON).tube(c + np.c_[0 * a, .132 * np.cos(a), .24 + .185 * np.sin(a)], .0035, 5)
        m.style(layer="smooth", tint=(.42, .36, .28), metal=0., grime=.5).lathe([(.118, .20), (0, .205)], s, c)
    return m


def scrap_bin(seed, q):
    """Sheet-steel bin with rod ends and offcuts ('scrap bin with rods', dossier section 4)."""
    m = Mesh(); rng = rngof(seed, 81); s = 24 if q == 0 else 8; r, h = .29, .62
    m.style(**{**RUST, "tint": (.55, .5, .47)}).lathe([(0, .01), (r - .02, .01), (r, .02), (r + .012, .10), (r, .115), (r, .34), (r + .012, .355), (r, .37), (r, h - .02), (r + .014, h - .01), (r + .010, h), (r - .006, h - .004), (r - .008, .3), (0, .29)], s, (.35, .35, 0), crease=50)
    for _ in range(26 if q == 0 else 7):
        a, d = rng.random() * 6.28, rng.uniform(0, .22); L = rng.uniform(.35, 1.0); m.style(**[IRON, RUST, BRIGHT][int(rng.integers(3))])
        m.cyl(rng.uniform(.005, .012), L, 6, (.35 + d * math.cos(a), .35 + d * math.sin(a), .3), R(("x", rng.normal(0, 9)), ("y", rng.normal(0, 9))), b=0)
    if q == 0:
        for _ in range(40):
            a, d = rng.random() * 6.28, rng.uniform(0, .24); m.style(**[IRON, RUST][int(rng.integers(2))]); m.box((rng.uniform(.03, .12), rng.uniform(.015, .05), .003), (.35 + d * math.cos(a), .35 + d * math.sin(a), .52 + rng.uniform(-.03, .06)), R(("x", rng.normal(0, 35)), ("y", rng.normal(0, 35)), ("z", rng.uniform(0, 360))), b=.0008)
    return m


def switchboard(seed, q):
    """Slate panel with knife switches on a timber back, hung at a column face; conduit to the soffit."""
    m = Mesh(); b = .004 if q == 0 else 0
    m.style(**OLDWOOD).box((.03, .50, .66), (.015, 0, 1.62), b=b, grain="z"); m.style(layer="smooth", tint=(.17, .175, .185), metal=0., grime=.35).box((.026, .42, .56), (.046, 0, 1.62), b=.005 if q == 0 else 0)
    for i, y in enumerate((-.12, .0, .12)):
        for dy in (-.022, .022):
            m.style(**BRASS)
            for z in (1.50, 1.70): m.box((.03, .014, .032), (.072, y + dy, z), b=.002 if q == 0 else 0)
            m.style(layer="smooth", tint=(1.3, .62, .36), metal=1., grime=.5).box((.004, .012, .24), (.082, y + dy, 1.60), rot("y", 0 if i != 1 else 38), b=0)
        m.style(layer="timber", tint=(.25, .16, .1), metal=0., grime=.3).cyl(.011, .06, 8, (.092 if i != 1 else .15, y, 1.72 if i != 1 else 1.68), rot("y", 90))
    m.style(**CAST)
    for y in (-.15, .15): m.tube([[.04, y, 1.95], [.04, y, 2.6], [.03, y, 3.4]], .0125, 7 if q == 0 else 4, caps=False)
    return m


def trestle(seed, q):
    """Pair of saw-horses with planks and boards laid over."""
    m = Mesh().style(**TIMBER); rng = rngof(seed, 33); b = .004 if q == 0 else 0
    for y in (.5, 2.5):
        m.box((.95, .09, .10), (.5, y, .66), b=b, grain="x")
        for x in (.12, .88):
            for s in (-1, 1): m.box((.045, .085, .72), (x, y + s * .15, .33), rot("x", s * 14), b=b, grain="z")
        m.box((.72, .02, .09), (.5, y, .3), b=b, grain="x")
    for l in range(3):
        for i in range(4 if l < 2 else 2):
            m.style(**(WOOD if rng.random() < .6 else OLDWOOD)); m.box((.2, rng.uniform(2.7, 3.6), .026), (.15 + i * .215 + rng.normal(0, .012), 1.5 + rng.normal(0, .12), .725 + l * .0275), rot("z", rng.normal(0, 1.2)), b=b, grain="y")
    return m


def hoist_plank(q, L=1.8, W=.45, H=.20):
    """Low platform beside the motor hoist of 1914, on which one man of operation 10 stands. Origin on the floor under its middle. L, W, H: estimates."""
    m = Mesh(); b = .006 if q == 0 else 0; t = .045; w = (W - .010) / 2
    for i, (tint, e) in enumerate((((.44, .46, .49), 0.), ((.53, .55, .57), .03))):  # two boards, one a little short
        x0 = (i - .5) * (w + .010); m.style(**{**TIMBER, "tint": tint, "grime": 1.}); m.box((w, L - e, t - .001), (x0, -e / 2, H - .001 - (t - .001) / 2), b=b, grain="y")
        # the trodden top: flat at H, black with oil and shoes where he stands, the bare wood along the edges
        X, Y = w / 2 - b, (L - e) / 2 - b; n = (10, 72) if q == 0 else (3, 16)
        m.patch(lambda u, v: np.c_[x0 + X * (2 * u - 1), -e / 2 + Y * (2 * v - 1), 0 * u + H], *n, 2 * X, 2 * Y, lm=False, uv=lambda u, v, P: P[:, :2] + [.31 + i * .57, .2])
        P = m.P[-1]; even = lambda z: np.argsort(np.argsort(z)) / (len(z) - 1); f = even(fbm(P * [1.6, 1, 1], .30, 71 + i)); g = even(fbm(P, .09, 74 + i))  # shares, 0..1
        c = np.abs(P[:, 0]) / (W / 2); tread = np.clip(1.25 - c, 0, 1) * np.clip(1.5 - np.abs(P[:, 1]) / (L / 2), 0, 1)
        k = 1.15 - .70 * tread * (.35 + .65 * f) - .30 * g * f; k = k * (1 - .5 * np.clip((.6 * f + .4 * g - .64) / .08, 0, 1)); m.T[-1][:, :3] *= np.c_[k, k * .985, k * .96]
    for y in (-L / 2 + .14, 0., L / 2 - .14):
        m.style(**{**TIMBER, "tint": (.48, .49, .50), "grime": .9}); m.box((W - .03, .075, .06), (0, y, H - t - .03), b=b, grain="x")
        for x in (-W / 2 + .06, W / 2 - .06): m.box((.075, .075, H - t - .06), (x, y, (H - t - .06) / 2), b=b, grain="z")
        if q == 0:  # nail heads, 0.4 mm proud
            m.style(**IRON)
            for x in (-.17, -.06, .06, .17): m.cyl(.0055, .003, 7, (x, y + .012 * (1 if x * y > 0 else -1), H - .0026), I3, b=0)
    return m


def split_pin(m, x, y, rz): m.style(**BRIGHT); m.tube(np.array([[0, .001, 0], [.02, .0015, .001], [.036, .003, .001], [.040, 0, .001], [.036, -.003, .001], [.02, -.0015, .001], [0, -.001, 0]]) @ rz.T + [x, y, .0022], .0011, 4)
def splinter(m, x, y, z, rz, rng): m.style(**{**WOOD, "tint": (1.05, .88, .66), "grime": .4}); m.box((rng.uniform(.010, .05), rng.uniform(.004, .012), .002), (x, y, z + .0018), rz @ rot("x", rng.normal(0, 5)), b=0)
def threads(m, at, r, n, seed, tint=(.95, .9, .78), h=.05):
    """Cotton waste: a nest of loose yarn."""
    rng = rngof(seed, 301); m.style(layer="linen", tint=tint, metal=0., grime=.3)
    for _ in range(n):
        k = 9; t = np.linspace(0, 1, k); a = rng.random() * 6.28 + np.cumsum(rng.normal(0, .9, k)); st = r * .32; p = np.cumsum(np.c_[np.cos(a), np.sin(a)] * st, 0); p -= p.mean(0); p += rng.normal(0, r * .35, 2); d = np.hypot(*p.T) / r
        m.tube(np.c_[p, np.maximum(h * (1 - np.clip(d, 0, 1) ** 2) * rng.uniform(.5, 1.1) + rng.normal(0, .004, k), .0015)] + np.asarray(at, float), .0014, 3, caps=False)
    return m


def litter(seed):
    """Dropped things on 1.8 m of floor: nuts, washers, split pins, chips, wire, a rag or some waste."""
    m = Mesh(); rng = rngof(seed, 123)
    for i in range(64):
        a, d = rng.random() * 6.28, rng.random() ** .6 * 1.0; x, y = d * math.cos(a), d * math.sin(a); k = rng.random(); rz = rot("z", rng.uniform(0, 360))
        if k < .42: m.style(**[IRON, BRIGHT, IRON][int(rng.integers(3))]); bit(m, ["nut", "washer", "washer", "nut"][int(rng.integers(4))], (x, y, .0005), rz, rng.uniform(.8, 1.4))
        elif k < .55: m.style(**IRON); bit(m, "bolt", (x, y, .0085), rz @ rot("y", 90), rng.uniform(.8, 1.3))
        elif k < .72: split_pin(m, x, y, rz)
        elif k < .90: splinter(m, x, y, 0, rz, rng)
        else: a2 = np.linspace(0, rng.uniform(3, 9), 14); m.style(**IRON); m.tube(np.c_[.02 * np.cos(a2) + a2 * .006, .02 * np.sin(a2), .002 + .002 * abs(np.sin(a2))] @ rz.T + [x, y, 0], .0009, 4)
    if seed % 3 == 0: threads(m, (.42, -.25, 0), .07, 14, seed, (.6, .55, .46), .02)
    if seed % 3 == 1: rag_at(m, (.36, -.2, 0), seed, 1, .7)
    return m


def rag_at(m, at, seed, q, s=1., tone=1.):
    """A crumpled wiping rag from cloth.py, oily."""
    rng = rngof(seed, 311); n = Mesh(); sim(n, f"rag{seed % 3}", (0, 0, 0), q, layer="linen", tint=tuple(np.array([[.50, .43, .33], [.30, .26, .21], [.42, .44, .46], [.44, .30, .26]][int(rng.integers(4))]) * tone), grime=.55, press=(rng.uniform(.055, .085), rng.uniform(1.25, 1.5)))
    return m.merge(n, at, rot("z", rng.uniform(0, 360)), s)


def waste(seed, q):
    m = Mesh(); lumps(m, .13, .06, seed, dict(layer="linen", tint=(.62, .58, .49), metal=0., grime=.4), 12 if q == 0 else 5)
    return threads(m, (0, 0, .012), .17, 90, seed, h=.075) if q == 0 else m


def spill(seed, q):
    """A tin knocked over, its nuts or split pins across the floor."""
    m = Mesh(); rng = rngof(seed, 331); r = rot("z", rng.uniform(-30, 30)); s = 20 if q == 0 else 8
    m.style(**{**CAST, "tint": (1.3, 1.3, 1.25), "grime": .5}).lathe([(0, 0), (.05, 0), (.052, .004), (.052, .13), (.049, .131), (.048, .006), (0, .005)], s, (-.06, 0, .052), r @ rot("y", 90))
    if q: return m
    for i in range(110):
        t = rng.random() ** 1.7; a = rng.normal(0, .42); d = .02 + t * .62; p = r @ np.array([d * math.cos(a), d * math.sin(a), 0]); rz = rot("z", rng.uniform(0, 360)); z = .0005 + max(0, .02 - d * .12) * rng.random()
        if seed % 2: m.style(**[IRON, BRIGHT][i % 3 == 0]); bit(m, "nut", (p[0], p[1], z), rz @ rot("x", rng.choice([0, 0, 90])) if z < .002 else rz, 1.)
        else: split_pin(m, p[0], p[1], rz)
    return m


def sweep(seed, q):
    """Sweepings pushed together: dust, chips, pins, scraps of paper and waste."""
    m = Mesh(); rng = rngof(seed, 341); lumps(m, .34, .05, seed, dict(layer="floor_plain", tint=(.62, .52, .40), metal=0., grime=0.), 20 if q == 0 else 6, .8)
    if q: return m
    for i in range(120):
        a, d = rng.random() * 6.28, rng.random() ** .7 * .42; x, y = d * math.cos(a), d * math.sin(a); z = max(0, .046 * (1 - (d / .34) ** 1.6)); rz = rot("z", rng.uniform(0, 360)); k = rng.random()
        if k < .6: splinter(m, x, y, z, rz @ rot("y", rng.normal(0, 14)), rng)
        elif k < .75: split_pin(m, x, y, rz)
        elif k < .9: m.style(**IRON); bit(m, "washer", (x, y, z), rz, 1.)
        else: m.style(layer="linen", tint=(1.4, 1.25, .95), metal=0., grime=.3).box((rng.uniform(.03, .08), rng.uniform(.03, .06), .0006), (x, y, z + .006), rz @ R(("x", rng.normal(0, 18)), ("y", rng.normal(0, 18))), b=0)
    return threads(m, (.12, .05, .03), .08, 12, seed, (.6, .55, .45), .03)


def keg(m, at, q, seed, fill="bolt", h=.36, r=.13):
    """Nail keg with the head out."""
    s = 22 if q == 0 else 9; at = np.asarray(at, float); m.style(**{**TIMBER, "tint": (.62, .54, .43)})
    m.lathe([(0, .01), (r * .88, .01), (r * .88, 0), (r, h * .3), (r * 1.03, h * .5), (r, h * .72), (r * .90, h), (r * .82, h), (r * .92, h * .6), (0, h * .58)], s, at, crease=60); m.style(**IRON)
    for z in (.10, .24, .76, .90): rr = r * (1.035 - .55 * abs(z - .5) ** 2 * .9); m.lathe([(rr - .004, h * z - .012), (rr + .003, h * z - .012), (rr + .003, h * z + .012), (rr - .004, h * z + .012)], s, at)
    n = Mesh(); heap(n, -r * .72, r * .72, -r * .72, r * .72, h * .62, .05, fill, seed, n=42 if q == 0 else 0); return m.merge(n, at)


def tin(m, at, q, r=.05, h=.12, tint=(1.0, 1.0, .96), fill=None):
    s = 20 if q == 0 else 8; m.style(**{**CAST, "tint": tint, "grime": .55}).lathe([(0, 0), (r, 0), (r + .002, .004), (r, .008), (r, h - .006), (r + .002, h - .003), (r, h), (r - .003, h - .004), (r - .003, h * .7), (0, h * .7)], s, at, crease=50)
    if fill: m.style(layer="smooth", tint=fill, metal=0., grime=.1).lathe([(r - .004, h * .74), (0, h * .75)], s, at)
    return m


def foot(k, q):
    """What collects at the foot of a column: at most 0.30 m deep, 0.6 m wide, back edge on the column."""
    m = Mesh(); rng = rngof(k, 351)
    if k == 0: keg(m, (.145, -.14, 0), q, 1); oil_can(m, np.array([.10, .14, 0.]), rot("z", 200)); rag_at(m, (.17, .24, 0), 1, q, .55)
    elif k == 1: crate(m, .27, .40, .24, (.145, -.05, 0), open_=False, q=q, seed=11); tin(m, (.10, -.16, .262), q, fill=(.12, .09, .05)); rag_at(m, (.17, .02, .262), 2, q, .5); tin(m, (.08, .22, 0), q, .07, .17, (.7, .9, .75))
    elif k == 2: crate(m, .28, .44, .17, (.15, 0, 0), q=q, seed=12, fill="bracket"); crate(m, .20, .28, .11, (.14, -.10, .19), rot("z", 12), q=q, seed=13, fill="nut"); m.style(**{**CAST, "tint": (.7, .7, .7)}); m.box((.012, .30, .045), (.24, .30, .03), R(("x", 8), ("z", 14)), b=.003)
    elif k == 3: n = waste(5, q); m.merge(n, (.17, .06, 0), s=.8); tin(m, (.10, -.2, 0), q, .085, .20, (.5, .5, .5), (.05, .04, .03)); tin(m, (.2, -.12, 0), q, .04, .09)
    elif k == 4: keg(m, (.14, -.17, 0), q, 5, "nut", .33, .125); keg(m, (.15, .13, 0), q, 6, "clip", .30, .12)
    else:
        for i in range(5): m.style(**(OLDWOOD if i % 2 else {**TIMBER, "tint": (.62, .55, .45), "grime": .7})).box((.022, .12, 1.1 + .25 * rng.random()), (.03 + i * .026, -.16 + .07 * i, .60), R(("y", -4 - i), ("x", rng.normal(0, 3))), b=.002 if q == 0 else 0, grain="z")
        tin(m, (.2, .24, 0), q, .06, .15, (1.1, .5, .35))
    return m


def sill_junk(k, q):
    """Under the windows: boxes, tins and rolled things, 0.33 m deep, 1.6 m long."""
    m = Mesh(); rng = rngof(k, 361); y = .05
    while y < 1.45:
        c = rng.random()
        if c < .45: w = rng.uniform(.28, .46); crate(m, rng.uniform(.22, .30), w, rng.uniform(.12, .26), (.17, y + w / 2, 0), rot("z", rng.normal(0, 5)), open_=rng.random() < .75, q=q, seed=k * 7 + int(y * 50), fill=KINDS[int(rng.integers(8))]); y += w + rng.uniform(.02, .16)
        elif c < .62: keg(m, (.15, y + .14, 0), q, k * 5 + int(y * 40), KINDS[int(rng.integers(4))]); y += .32
        elif c < .85: r = rng.uniform(.04, .075); tin(m, (rng.uniform(.09, .2), y + r, 0), q, r, rng.uniform(.1, .22), tuple(rng.uniform(.5, 1.3, 3)), (.06, .05, .035)); y += 2 * r + rng.uniform(.01, .1)
        else: rag_at(m, (.18, y + .14, 0), k + 1, q, .7); y += .34
    return m


# ---------------------------------------------------------------- scanned props
SLOT = dict(barrel=(0, 0), bucket=(0, 1), stool=(0, 2), ladder=(0, 3), vice=(1, 0), broom=(1, 1), spade=(1, 2), wrench=(1, 3), table=(2, 0), jug=(2, 1), hammer=(2, 2), lantern=(2, 3))
METAL = dict(vice=.55, spade=.4, wrench=.7, jug=.6, lantern=.6)
TONE = dict(table=.75, stool=.8, ladder=.8, broom=.85, bucket=.85, barrel=.95)
_NPZ = {}


def prop(m, name, at=(0, 0, 0), r=I3, q=0, s=1., tone=1.):
    if not _NPZ: _NPZ.update(np.load(os.path.join(ROOT, "build/hall/props.npz")))
    V, F = _NPZ[f"{name}_v{q}"], _NPZ[f"{name}_f{q}"].astype(int); l, k = SLOT[name]; uv = np.clip(V[:, 6:8] % 1.0001, .004, .996) * .5 + [.5 * (k % 2), .5 * (k // 2)]; t = TONE.get(name, 1.) * tone; tt = (t * .60, t * .66, t * .70) if name in ("bucket", "barrel", "stool", "ladder", "table") else (t, t, t); br = V[:, 8] > .5
    r = np.asarray(r); P, N = (V[:, :3] * s) @ r.T + np.asarray(at, float), V[:, 3:6] @ r.T
    keep = ~br[F[:, 0]]
    m.style(layer=f"props{l}", tint=tt, metal=METAL.get(name, 0.), grime=.25).add(P, N, uv, F[keep])
    if br.any(): m.style(layer="timber", tint=(1.5, 1.15, .6), metal=0., grime=.3).add(P, N, np.c_[P[:, 0] * .3, P[:, 2]], F[~keep])
    return m


def bench_vice(seed, q): m = bench(seed, q); return prop(m, "vice", (.60, 2.6, .86), rot("z", -90), q)


def barrels(seed, q):
    m = Mesh(); rng = rngof(seed, 7)
    for i, (x, y) in enumerate(((.42, .42), (.46, 1.24), (1.16, .80), (.40, 2.05))[: 3 + seed % 2]): prop(m, "barrel", (x + rng.normal(0, .03), y + rng.normal(0, .03), 0), rot("z", rng.uniform(0, 360)), q, tone=rng.uniform(.7, 1.05))
    if q == 0: prop(m, "jug", (.44, .40, .878), rot("z", 40), 0)
    return m


def crib_panel(q, counter=False, L=10 * FT, Hh=2.25):
    """Tool crib front: slats on rails (form is an estimate); the counter version has an opening with a shelf."""
    m = Mesh().style(**TIMBER); b = .004 if q == 0 else 0
    for y in (.05, L - .05): m.box((.09, .09, Hh), (0, y, Hh / 2), b=b, grain="z")
    for z in (.08, 1.02, Hh - .05): m.box((.045, L - .1, .09), (0, L / 2, z), b=b, grain="y")
    m.style(**OLDWOOD); n = 26
    for i in range(n):
        y = .1 + (i + .5) * (L - .2) / n
        if counter and .28 < (i + .5) / n < .72:
            m.box((.02, .068, .92), (.03, y, .54), rot("x", .4 * math.sin(i * 7)), b=b, grain="z"); m.box((.02, .068, .42), (.03, y, Hh - .22), b=b, grain="z"); continue
        m.box((.02, .068, Hh - .06), (.03, y, Hh / 2 + .01), rot("x", .5 * math.sin(i * 5.3)), b=b, grain="z")
    if counter: m.style(**{**TIMBER, "tint": (.8, .68, .52)}).box((.42, L * .46, .04), (.06, L / 2, 1.07), b=b, grain="y")
    return m


def one_coat(seed, q, with_hat):
    """A coat on a nail in the column."""
    m = Mesh().style(**IRON).cyl(.004, .075, 6, (-.01, 0, 1.70), rot("y", 78), b=0); coat(m, 0, 1.712, seed, q)
    if with_hat: hat(m, 0, 1.76, seed + 5, q)
    return m


def shaft_door(q):
    """Closed pair of plank doors in the shaft's face, 6 x 8 ft (plant.json westShafts door, estimate)."""
    m = Mesh(); b = .004 if q == 0 else 0; w, h = 6 * FT, 8 * FT; m.style(**TIMBER)
    for y in (-.06, w + .06): m.box((.07, .12, h + .12), (.02, y, (h + .12) / 2), b=b, grain="z")
    m.box((.075, w + .30, .16), (.022, w / 2, h + .13), b=b, grain="y"); m.style(**{**OLDWOOD, "tint": (.66, .62, .56)}); n = 12
    for i in range(n): m.box((.03, w / n - .004, h), (.018, (i + .5) * w / n, h / 2 + .01), b=b, grain="z")
    for y in (w * .25, w * .75):
        for z in (.32, 1.22, 2.12): m.box((.028, w / 2 - .06, .15), (.045, y, z), b=b, grain="y")
        m.box((.026, .13, 1.06), (.044, y, .77), rot("x", 38 if y < w / 2 else -38), b=b, grain="z")
    m.style(**IRON)
    for z in (.32, 2.12):
        for y in (.30, w - .30): m.box((.006, .58, .045), (.062, y, z), b=.001)
    m.tube([[.05, w / 2 + .08, 1.02], [.10, w / 2 + .08, 1.05], [.10, w / 2 + .08, 1.18], [.05, w / 2 + .08, 1.21]], .008, 7); return m


def notice_board(q):
    m = Mesh().style(**OLDWOOD).box((.02, 1.1, .8), (.01, 0, 1.6), b=.003 if q == 0 else 0, grain="y"); m.style(**TIMBER)
    for z in (1.19, 2.01): m.box((.03, 1.16, .05), (.015, 0, z), b=.003 if q == 0 else 0, grain="y")
    return m


def decal():
    m = Mesh(); m.style(layer="smooth", tint=(1, 1, 1)).add([[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], [[0, -1, 0]] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 1, 2], [0, 2, 3]]); return m


# ---------------------------------------------------------------- stock that waits in the west bay in 1914 (estimate; the parts themselves are Model T parts of docs/showpiece/facts_cars.md)
def wheel_row(seed, q, n=11):
    """Wheels stood on edge between two rails on a low timber frame: 30 in over the tyre, twelve spokes, grey-white tyres."""
    m = Mesh(); rng = rngof(seed, 431); p = .155; L = n * p + .30; b = .004 if q == 0 else 0
    for x in (.10, .52): m.style(**TIMBER).box((.075, L, .09), (x, L / 2, .115), b=b, grain="y")
    for y in (.06, L - .06): m.box((.66, .09, .07), (.31, y, .035), b=b, grain="x"); m.box((.07, .07, .92), (.03, y, .46), b=b, grain="z")
    m.box((.045, L, .09), (.03, L / 2, .86), b=b, grain="y")
    s, t = ((26, 9), (14, 6), (9, 4))[q]
    for i in range(n):
        if rng.random() < .10: continue
        y = .19 + i * p; lean = rng.normal(0, 2.0) + 3; M = R(("x", 90 + lean), ("z", rng.normal(0, 1.5))); at = np.array([.33 + rng.normal(0, .006), y, .47]); front = i % 3 == 0; r1 = .381
        a = np.linspace(0, 2 * np.pi, t, endpoint=False); w = .038 if front else .044
        m.style(layer="linen", tint=(1.05, 1.0, .92), metal=0., grime=.35).lathe([(r1 - w + w * np.cos(k), w * np.sin(k)) for k in np.r_[a, a[:1]]], s, at, M)
        m.style(layer="steel_paint", tint=(.10, .095, .09), metal=0., grime=.3).lathe([(r1 - 2 * w - .018, -.024), (r1 - 2 * w + .008, -.024), (r1 - 2 * w + .008, .024), (r1 - 2 * w - .018, .024), (r1 - 2 * w - .018, -.024)], s, at, M, crease=30)
        if q < 2:
            for k in range(12): c = k * 30 + 7 * i; d = R(("z", c)); m.box((r1 - 2 * w - .07, .030 if q == 0 else .034, .024), at + M @ (d @ np.array([(r1 - 2 * w + .05) / 2, 0, 0])), M @ d, b=0)
            m.lathe([(0, -.05), (.052, -.05), (.052, -.018), (.075, -.014), (.075, .014), (.052, .018), (.040, .07), (0, .07)], 12 if q == 0 else 7, at, M, crease=35)
        else: m.lathe([(0, -.01), (r1 - 2 * w - .02, -.01), (r1 - 2 * w - .02, .01), (0, .01)], s, at, M)
    if q == 0: m.style(layer="linen", tint=(1.2, 1.1, .85), metal=0., grime=.1).box((.002, .10, .14), (-.006, L * .5, .86), rot("x", 4), b=0)
    return m


def tank_pile(seed, q):
    """Gasoline tanks of terne plate, laid three, two and one high on skids with chocks."""
    m = Mesh(); rng = rngof(seed, 433); r, L = .1245, .86; s = (22, 12, 8)[q]
    for x in (.15, .75): m.style(**TIMBER).box((.09, 1.5, .08), (x, .75, .04), b=.004 if q == 0 else 0, grain="y"); [m.box((.09, .06, .07), (x, y, .11), b=0) for y in (.02, 1.36)] if q < 2 else None
    for row, n in enumerate((5, 4, 3)):
        for i in range(n):
            if row == 2 and rng.random() < .3: continue
            at = np.array([.02 + rng.normal(0, .015), .175 + row * r + i * (2 * r + .004), .08 + r + row * 1.735 * r]) ; t = rng.uniform(.85, 1.1)
            prof = [(0, .012), (r - .018, .012), (r - .010, 0), (r, 0), (r, .18), (r + .003, .19), (r, .20), (r, L - .20), (r + .003, L - .19), (r, L - .18), (r, L), (r - .010, L), (r - .018, L - .012), (0, L - .012)] if q == 0 else [(0, .01), (r, .0), (r, L), (0, L - .01)]
            m.style(layer="smooth", tint=(.92 * t, .91 * t, .87 * t), metal=.85, grime=.45).lathe(prof, s, at, R(("z", 0)) @ rot("y", 90), crease=35)
            if q == 0: a = rng.uniform(-60, 60); d = rot("x", a) @ np.array([0, 0, 1.]); m.style(**BRASS).cyl(.032, .022, 12, at + [L * .5, 0, 0] + d * (r - .004), rot("x", a), b=.002)
    return m


def wash_trough(q, L=2.6):
    """Wash place of the gang: galvanised trough on iron legs, a pipe with taps over it, soap, roller towel."""
    m = Mesh(); G = dict(layer="smooth", tint=(.62, .63, .62), metal=.55, grime=.5); b = .003 if q == 0 else 0
    for x, z, w, r in ((.27, .62, .42, 0), (.05, .74, .26, 90), (.49, .74, .26, 90)): m.style(**G).box((w, L, .014), (x, L / 2, z), rot("y", r), b=b)
    for y in (.007, L - .007): m.box((.44, .014, .26), (.27, y, .74), b=b)
    for y in (.3, L - .3):
        for x in (.08, .46): m.style(**IRON).box((.04, .04, .62), (x, y, .31), b=b)
    m.style(**IRON).tube([[.05, .0, .2], [.05, .0, 1.12], [.05, L, 1.12]], .017, 8 if q == 0 else 5); m.style(**G).tube([[.27, L * .5, .61], [.27, L * .5, .02]], .025, 8 if q == 0 else 5)
    for i in range(5):
        y = (i + .5) * L / 5; m.style(**BRASS).tube([[.05, y, 1.12], [.13, y, 1.14], [.16, y, 1.12], [.16, y, 1.06]], .011, 7 if q == 0 else 4)
        if q == 0: m.box((.012, .06, .012), (.12, y, 1.175), b=0); m.cyl(.007, .03, 6, (.12, y, 1.145))
    if q == 0:
        for y in (.52, 1.83): m.style(layer="smooth", tint=(1.0, .92, .62), metal=0., grime=.3).box((.05, .085, .03), (.30 + .1 * (y > 1), y, .642), rot("z", 20 * y), b=.008)
    m.style(**TIMBER).box((.03, .62, .10), (.02, L + .38, 1.62), b=b, grain="y"); m.cyl(.018, .56, 8 if q == 0 else 5, (.085, L + .10, 1.60), rot("x", -90))
    def f(u, v): a = u * 2 * np.pi; h = .46; z = np.where(u < .5, 1.60 - h * u * 2, 1.60 - h * (1 - u) * 2); return np.c_[.085 + .020 * np.cos(u * 2 * np.pi) * 1.1 + .006 * np.sin(v * 14 + u * 5), L + .16 + v * .40 + .010 * np.sin(u * 9), z]
    m.style(layer="linen", tint=(1.5, 1.42, 1.25), metal=0., grime=.35).patch(f, 28 if q == 0 else 8, 10 if q == 0 else 3, .9, .4, lm=False); return m


def wall_bench(seed, q, L=2.9):
    """Plank bench where the gang eats and changes, pails and a jacket thrown down on it."""
    m = Mesh(); rng = rngof(seed, 437); b = .005 if q == 0 else 0; m.style(**OLDWOOD).box((.30, L, .038), (.20, L / 2, .45), b=b, grain="y")
    for y in (.25, L / 2, L - .25): m.box((.26, .04, .43), (.20, y, .215), b=b, grain="z")
    m.box((.022, L - .5, .10), (.20, L / 2, .32), b=0, grain="y")
    for i in range(3): pail(m, (.20 + rng.normal(0, .03), .35 + i * .62 + rng.uniform(0, .3), .469), seed * 7 + i, q)
    sim(m, "rag2", (.20, L - .45, .47), min(q, 1), rot("z", 80), "wool", tuple(np.array(CLOTHS[seed % 3]) * 2.6), .3, (.10, 1.1))
    return m


def build(part, D):
    for i in range(2): part(f"bench_vice{i}", "object", [bench_vice(i + 3, 0), bench_vice(i + 3, 1)], [12, 90], albedo=[.13, .11, .08])
    for i in range(2): part(f"barrels{i}", "object", [barrels(i + 1, 0), barrels(i + 1, 1)], [12, 80], albedo=[.12, .10, .08])
    part("crib_panel", "object", [crib_panel(0), crib_panel(1)], [14, 90], albedo=[.12, .10, .08]); part("crib_counter", "object", [crib_panel(0, True), crib_panel(1, True)], [14, 90], albedo=[.12, .10, .08])
    for i in range(6): part(f"coat{i}", "object", [one_coat(i + 21, k, i % 2 == 0) for k in (0, 1, 2)], [4.5, 13, 50], nobake=True)
    part("shaft_door", "object", [shaft_door(0), shaft_door(1)], [16, 120], albedo=[.10, .09, .08]); part("notice_board", "object", [notice_board(0), notice_board(1)], [12, 50], nobake=True)
    for n in ("barrel", "bucket", "stool", "ladder", "broom", "spade", "table", "jug", "lantern", "hammer", "wrench"):
        a, b = prop(Mesh(), n, q=0), prop(Mesh(), n, q=1); part(n, "object", [a, b], [9 if n not in ("barrel", "table") else 13, 45], nobake=n not in ("barrel", "table"), albedo=[.12, .10, .08])
    part("decal", "decal", [decal()], [45], shadow=False, nobake=True)
    d1 = [9, 26, 90]
    for i in range(2): part(f"wheel_row{i}", "object", [wheel_row(i + 1, k) for k in (0, 1, 2)], [9, 26, 90], albedo=[.16, .15, .13])
    for i in range(2): part(f"tank_pile{i}", "object", [tank_pile(i + 1, k) for k in (0, 1, 2)], [8, 30, 95], albedo=[.2, .2, .19])
    part("wash_trough", "object", [wash_trough(0), wash_trough(1)], [11, 60], albedo=[.15, .15, .14])
    for i in range(2): part(f"wall_bench{i}", "object", [wall_bench(i + 1, 0), wall_bench(i + 1, 1)], [9, 50], albedo=[.10, .08, .06])
    A = lambda rgb: dict(albedo=list(rgb))
    wood = (.13, .11, .08); dark = (.07, .06, .055)
    for i in range(3): part(f"rack_bins{i}", "object", [rack_bins(i + 1, 0), rack_bins(i + 1, 1)], [10, 95], **A(wood))
    for i in range(2): part(f"crates{i}", "object", [crates(i + 1, 0), crates(i + 1, 1)], [10, 80], **A(wood))
    part("rack_rods", "object", [rack_rods(1, 0), rack_rods(1, 1)], [12, 80], **A(wood))
    for i in range(2): part(f"shelf{i}", "object", [shelf(i + 1, 0), shelf(i + 1, 1)], [11, 80], **A(wood))
    for i in range(2): part(f"bench{i}", "object", [bench(i + 1, 0), bench(i + 1, 1)], [12, 90], **A(wood))
    for i in range(3): part(f"coats{i}", "object", [coat_rail(i + 1, 0), coat_rail(i + 1, 1)], [6, 40], **A(dark))
    part("buckets", "object", [buckets(1, 0), buckets(1, 1)], [12, 50], **A((.12, .05, .04)))
    part("bucket_fire", "object", [buckets(2, 0, 1), buckets(2, 1, 1)], [12, 50], nobake=True)
    part("scrap_bin", "object", [scrap_bin(1, 0), scrap_bin(1, 1)], [9, 50], **A(dark))
    part("switchboard", "object", [switchboard(1, 0), switchboard(1, 1)], [10, 45], **A(dark))
    part("trestle", "object", [trestle(1, 0), trestle(1, 1)], [12, 70], **A(wood))
    part("hoist_plank", "object", [hoist_plank(0), hoist_plank(1)], [12, 60], nobake=True)
    for i in range(6): part(f"litter{i}", "object", [litter(i + 1)], [8], shadow=False, nobake=True)
    part("sawdust", "object", [lumps(Mesh(), .55, .16, 3, dict(layer="floor_plain", tint=(1.5, 1.2, .82), metal=0., grime=0.), r) for r in (22, 6)], [10, 40], nobake=True)
    for i in range(3): part(f"rag{i}", "object", [rag_at(Mesh(), (0, 0, 0), i * 4 + i, q) for q in (0, 1)], [4, 26], nobake=True)
    for i in range(2): part(f"waste{i}", "object", [waste(i + 1, 0), waste(i + 1, 1)], [6, 26], nobake=True)
    for i in range(2): part(f"spill{i}", "object", [spill(i + 1, 0), spill(i + 1, 1)], [9, 22], shadow=False, nobake=True)
    m0, m1 = Mesh(), Mesh()
    for m, q in ((m0, 0), (m1, 1)): crate(m, .16, .26, .09, (0, 0, 0), q=q, seed=31, fill="nut"); tin(m, (.02, .21, 0), q, .035, .08)
    part("tin_box", "object", [m0, m1], [6, 28], nobake=True)
    for i in range(2): part(f"sweep{i}", "object", [sweep(i + 1, 0), sweep(i + 1, 1)], [8, 30], shadow=False, nobake=True)
    for i in range(6): part(f"foot{i}", "object", [foot(i, 0), foot(i, 1)], [8, 45], nobake=True)
    for i in range(4): part(f"sill_junk{i}", "object", [sill_junk(i + 1, 0), sill_junk(i + 1, 1)], [8, 45], nobake=True)
    m = Mesh(); m.style(layer="smooth", tint=(1, 1, 1)).add([[-.5, -.31, .003], [.5, -.31, .003], [.5, .31, .003], [-.5, .31, .003]], [[0, 0, 1]] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 1, 2], [0, 2, 3]]); part("decal_floor", "decal", [m], [30], shadow=False, nobake=True)
    m = Mesh(); oil_can(m, np.zeros(3)); part("oil_can", "object", [m], [14], nobake=True)
    m = Mesh(); pail(m, (0, 0, 0), 4, 0); part("pail", "object", [m], [16], nobake=True)
