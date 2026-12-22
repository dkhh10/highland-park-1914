"""Geometry kit of the showpiece hall: ground storey of the John R building.

Reads  build/hall/derived.json (derive.ts: one truth for every sourced dimension)
Writes build/hall/kit/{kit.json,kit.bin}: raw arrays for pack.ts (GLB) and bake.py (Cycles)
Run    python3 world/blender/stage/hall/kit.py        (numpy only)

Dimensions without a source are estimates; docs/showpiece/facts_hall.md lists them.
Masonry parts use mask = (cavity, wear, dado height / 4 m, painted 0..1); all others
(cavity, wear, grime, metal).
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from meshlib import FT, I3, LID, Mesh, R, fbm, noise3, rot

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
D = json.load(open(f"{ROOT}/build/hall/derived.json"))
OUT = f"{ROOT}/build/hall/kit"
CLEAR = D["clearHeight"] * FT
FTF = D["floorToFloor"] * FT
C = {k: v * FT for k, v in D["column"].items()}
DADO_C, DADO_W = D["dado"]["column"] * FT / 4, D["dado"]["wall"] * FT / 4
XW, XE = D["westWallInner"] * FT, D["eastWallInner"] * FT
WALL = D["eastWallThickness"] * FT
SASH = {k: (v * FT if k in ("w", "h", "sill") else v) for k, v in D["sash"].items()}
BAY = 20 * FT
KIT = {}


def part(name, cls, lods, dist=None, **meta):
    """lods: list of Mesh; dist: switch distances (m) between them, last = cull distance."""
    KIT[name] = dict(cls=cls, lods=lods, dist=dist or [], **meta)


# ------------------------------------------------------------ masonry
PAINT = dict(layer="board", tint=(1, 1, 1), grime=DADO_C, metal=1.)
BARE = dict(layer="cast", tint=(1, 1, 1), grime=0., metal=0.)


def column(seed, q):
    """20-in chamfered shaft, straight flare to a 5-ft block (plant.json column, estimates)."""
    m = Mesh().style(**PAINT); H = C["shaft"] / 2; B = C["blockWidth"] / 2; ch = C["chamfer"]
    zf, zb = C["flareBottom"], C["blockBottom"]
    ns, nz, nf = {0: (8, 34, 10), 1: (2, 7, 3), 2: (1, 2, 1)}[q]
    # perimeter parameter: four sides with chamfers; seam hidden on the +x+y chamfer
    def ring(hw, c):
        pts = []
        for s in range(4):
            a = rot("z", 90 * s)[:2, :2]
            side = [(hw, -hw + c)] + [(hw, -hw + c + (2 * hw - 2 * c) * i / ns) for i in range(1, ns)] + [(hw, hw - c)]
            if q == 0: side += [(hw - c * .32, hw - c * .68), (hw - c * .68, hw - c * .32)]
            pts += [a @ np.array(p) for p in side]
        pts.append(pts[0]); return np.array(pts)
    e = [0, .012, .05] if q == 0 else [0]
    zs = np.r_[e, np.linspace(.12, zf - .06, nz), zf - .012, zf + .012, np.linspace(zf + .06, zb - .03, nf), zb]
    if q == 2: zs = np.array([0, zf, zb])
    ref = ring(H, ch); s = np.r_[0, np.cumsum(np.hypot(*np.diff(ref, axis=0).T))]; per = s[-1]
    P = []
    for z in zs:
        t = np.clip((z - zf) / (zb - zf), 0, 1); hw = H + (B - H) * t; c = ch * (1 - t) + .012 * t
        P.append(np.c_[ring(hw, c), np.full(len(s), z)])
    P = np.array(P); nzr, m1 = P.shape[:2]
    G = P.reshape(-1, 3); nrm = np.c_[G[:, :2], np.zeros(len(G))]; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    offs = np.array([seed * 7.3, seed * 3.1, 0])
    if q == 0:
        # slightly uneven forms, arrises knocked a little (more below 2 m): a sound column of two to three years
        am = fbm(G + offs, .8, seed) * .0015
        cor = np.minimum(abs(abs(G[:, 0]) - abs(G[:, 1])) / .12, 1)
        hit = np.clip(fbm(G + offs, .16, seed + 3, 2) * 2 - .7 + .5 * fbm(G + offs, .9, seed + 7, 2), 0, 1) * np.clip(1 - cor, 0, 1) * np.clip(2.6 - G[:, 2], .25, 1)
        G = G - nrm * (am + hit * .003)[:, None]
    P = G.reshape(nzr, m1, 3)
    du = np.roll(P[:, :-1], -1, 1) - np.roll(P[:, :-1], 1, 1); du = np.concatenate([du, du[:, :1]], 1); dv = np.gradient(P, axis=0)
    N = np.cross(du, dv)
    arc = np.r_[0, np.cumsum([np.linalg.norm(P[i + 1, 0, [0, 2]] - P[i, 0, [0, 2]]) for i in range(nzr - 1)])]
    U = np.stack(np.broadcast_arrays(zs[:, None] + seed * .7, s[None, :] + seed), -1)  # boards stand upright: u = height
    lm = np.stack(np.broadcast_arrays((s / per)[None, :], (arc / arc[-1])[:, None]), -1)
    cor = np.array([0.] * m1); k = ns + (3 if q == 0 else 1)
    for i in range(4):
        cor[(i * k + ns) % (m1 - 1):(i * k + k) % (m1 - 1) or m1] = 1.
    J, I = np.meshgrid(np.arange(nzr - 1), np.arange(m1 - 1), indexing="ij"); a = (J * m1 + I).ravel()
    F = np.vstack([np.c_[a, a + 1, a + 1 + m1], np.c_[a, a + 1 + m1, a + m1]])
    if F.size and np.dot(np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]), nrm[0]) < 0: F = F[:, ::-1]; N = -N
    N = N.reshape(-1, 3); fl = np.einsum("ij,ij->i", N, nrm) < 0; N[fl] *= -1
    m.add(P.reshape(-1, 3), N, U.reshape(-1, 2), F, lm=(lm.reshape(-1, 2), 2.6, arc[-1]), wear=np.tile(cor, nzr))
    m.slab((-B, -B, zb), (B, B, CLEAR + .01), step=.3 if q == 0 else 9, disp=.002, chip=.002 if q == 0 else 0, b=.01, faces="xXyYz", seed=seed)
    return m


def bracket(m, sgn, hw, depth, seed, q=0):
    """Half capital on a wall pier: flare from the pier face to a block under the soffit."""
    zf, zb = C["flareBottom"], C["blockBottom"]; B = .6; H = hw
    def side(fn, w, h, flip):
        m.patch(fn, 6 if q == 0 else 1, 5 if q == 0 else 1, w, h, flip=flip, uv=lambda u, v, P: np.c_[P[:, 2], P[:, 1] + P[:, 0]])
    t = lambda v: v
    side(lambda u, v: np.c_[sgn * depth * v, (-1 + 2 * u) * (H + (B - H) * v), zf + (zb - zf) * v], 1.0, .75, sgn > 0)
    for s in (-1, 1):
        side(lambda u, v, s=s: np.c_[sgn * depth * v * u, np.full(len(u), 0) + s * (H + (B - H) * v), zf + (zb - zf) * v], .4, .75, (sgn * s) < 0)
    lo, hi = ((0, -B, zb), (depth, B, CLEAR + .01)) if sgn > 0 else ((-depth, -B, zb), (0, B, CLEAR + .01))
    m.slab(lo, hi, step=.3 if q == 0 else 9, chip=.002 if q == 0 else 0, b=.01, faces=("X" if sgn > 0 else "x") + "yYz", seed=seed)


def east_pier(seed, q):
    m = Mesh().style(**{**PAINT, "grime": DADO_W}); h = 1 * FT; st = .22 if q == 0 else 9
    m.slab((0, -h, 0), (WALL * .8, h, FTF), step=st, disp=.003, chip=.003 if q == 0 else 0, faces="xyY", seed=seed, swap=True)
    m.style(**BARE).slab((WALL * .8, -h, 0), (WALL + .02, h, FTF), step=.5 if q == 0 else 9, chip=.002, faces="XyY", seed=seed + 2, swap=True)
    m.style(**{**PAINT, "grime": DADO_W}); bracket(m, -1, h, .46, seed, q)
    return m


def east_bay(seed, q, door=False):
    """Between two piers: brick jambs and spandrel, concrete sill and floor band. Opening 16 x 8.5 ft."""
    m = Mesh(); st = .3 if q == 0 else 9; y0, y1 = 1 * FT, 19 * FT; a, b = 2 * FT, 18 * FT; zs, zh = SASH["sill"], SASH["sill"] + SASH["h"]
    xi, xo = .07, WALL - .05; ch = .001 if q == 0 else 0
    inb = {**PAINT, "layer": "brick_in", "grime": DADO_W}; outb = dict(layer="brick_out", tint=(1, 1, 1), grime=0., metal=0.); ps = D["eastWallThickness"] * FT * .6
    def brick(lo, hi, f_in, f_out, s):
        m.style(**inb).slab(lo, (ps, hi[1], hi[2]), step=st, disp=.002, chip=ch, b=.006, faces=f_in, seed=s)
        m.style(**outb).slab((ps, lo[1], lo[2]), hi, step=st, disp=.002, chip=0, b=.006, faces=f_out, seed=s)
    if not door:
        brick((xi, y0, 0), (xo, a, zh), "xY", "XY", seed); brick((xi, b, 0), (xo, y1, zh), "xy", "Xy", seed + 1)
        brick((xi, a, 0), (xo, b, zs - .07), "x", "X", seed + 2)
        # sloped concrete sill, nosing rubbed by coats and boxes
        m.style(**{**PAINT, "layer": "floor_smooth", "grime": 0.})
        m.slab((xi - .045, a - .05, zs - .08), (ps, b + .05, zs), step=st, disp=.004, chip=.003 if q == 0 else 0, b=.01, faces="xzZyY", seed=seed + 3)
        m.style(**BARE).slab((ps, a - .05, zs - .09), (WALL + .05, b + .05, zs - .012), step=st, disp=.003, chip=.002 if q == 0 else 0, faces="XzZ", seed=seed + 4)
    else:
        dy0, dy1 = 3 * FT, 17 * FT; zh = D["door"]["height"] * FT
        brick((xi, y0, 0), (xo, dy0, zh), "xY", "XY", seed); brick((xi, dy1, 0), (xo, y1, zh), "xy", "Xy", seed + 1)
        m.style(layer="steel_paint", tint=(1, 1, 1), grime=.4, metal=.0)  # steel channel lintel and jamb angles
    top = SASH["sill"] + SASH["h"] if not door else D["door"]["height"] * FT
    m.style(**{**PAINT, "grime": 0.}).slab((.03, y0, top), (ps, y1, FTF), step=st, disp=.003, chip=.002 if q == 0 else 0, faces="xz", seed=seed + 5)
    m.style(**BARE).slab((ps, y0, top), (WALL, y1, FTF), step=st, disp=.003, chip=.002 if q == 0 else 0, faces="Xz", seed=seed + 6)
    return m


def west_pier(seed, q):
    m = Mesh().style(**{**PAINT, "grime": DADO_W}); h = C["shaft"] / 2; st = .22 if q == 0 else 9
    m.slab((0, -h, 0), (.12, h, CLEAR + .05), step=st, disp=.003, chip=.003 if q == 0 else 0, faces="XyY", seed=seed, swap=True)
    n = Mesh().style(**{**PAINT, "grime": DADO_W}); bracket(n, 1, h, .46, seed, q); m.merge(n, (.12, 0, 0))
    return m


def west_bay(seed, q):
    m = Mesh().style(**{**PAINT, "layer": "brick_in", "grime": DADO_W})
    m.slab((-.2, 0, 0), (0, BAY, CLEAR + .02), step=.4 if q == 0 else 9, disp=.003, chip=0, b=.004, faces="X", seed=seed)
    return m


def ceiling(seed, q, w):
    m = Mesh().style(**{**PAINT, "grime": 0.})
    def fn(u, v):
        P = np.c_[u * w, v * (BAY + .008) - .004, np.zeros(len(u))]
        P[:, 2] = CLEAR + (noise3(P + seed * 11, 1.3, seed) * .003 if q == 0 else 0)
        return P
    m.patch(fn, 44 if q == 0 else 1, 12 if q == 0 else 1, w, BAY, uv=lambda u, v, P: np.c_[P[:, 1], P[:, 0]], flip=True)
    return m


def floor(pits):
    """One 20-ft bay strip wall to wall, y 0..20 ft. pits: list of (x0, x1, y0, y1) metres to leave open."""
    m = Mesh().style(layer="floor_worn", tint=(1, 1, 1), grime=0, metal=0); w = XE + .2 - XW
    us = sorted({0., 1., *[(p[i] - XW) / w for p in pits for i in (0, 1)]}); vs = sorted({0., 1., *[p[i] / BAY for p in pits for i in (2, 3)]})
    fn = lambda u, v: np.c_[u * w, v * (BAY + .004) - .002, np.zeros(len(u))]
    skip = (lambda u, v: np.any([(XW + u * w > p[0]) & (XW + u * w < p[1]) & (v * BAY > p[2]) & (v * BAY < p[3]) for p in pits], axis=0)) if pits else None
    m.patch(fn, 1, 1, w, BAY, us=us, vs=vs, skip=skip)
    return m


# ------------------------------------------------------------ steel sash and glass
def sash(vent_deg, q):
    """16 x 8.5 ft, 15 x 5 panes, two centre-pivoted ventilators (4 x 2 panes; estimate)."""
    m = Mesh().style(layer="sash_paint", tint=(1, 1, 1), metal=.0, grime=.25); g = Mesh()
    W, H, nc, nr = SASH["w"], SASH["h"], SASH["cols"], SASH["rows"]; px, pz = W / nc, H / nr
    fl, dp, th = .034, .036, .006
    vents = [(2, 6), (9, 13)]; vr = (2, 4)
    def tee(L, at, r):  # tee bar along local z, flange to the room (-x)
        if q == 0:
            m.box((th, fl, L), np.asarray(at) + r @ np.array([-dp / 2, 0, 0]), r, b=.0015, grain="z")
            m.box((dp, th, L), at, r, b=.001, grain="z")
        else: m.box((dp, fl * .8, L), at, r, b=0, grain="z")
    def bars(m2, c0, c1, r0, r1, xo=0.):
        pass
    inv = lambda c, r: any(a <= c < b for a, b in vents) and vr[0] <= r < vr[1]
    rz, ry = I3, rot("x", 90)
    def run(cells, fn):  # joins consecutive cells into one bar
        s = None
        for i, on in enumerate(cells + [False]):
            if on and s is None: s = i
            if not on and s is not None: fn(s, i); s = None
    for c in range(1, nc):
        run([not (inv(c - 1, r) and inv(c, r)) for r in range(nr)], lambda a, b, c=c: tee((b - a) * pz, (0, c * px, (a + b) / 2 * pz), rz))
    for r in range(1, nr):
        run([not (inv(c, r - 1) and inv(c, r)) for c in range(nc)], lambda a, b, r=r: tee((b - a) * px, (0, (a + b) / 2 * px, r * pz), ry))
    for (sz, at) in (((.05, W, .045), (0, W / 2, .02)), ((.05, W, .045), (0, W / 2, H - .02)), ((.05, .045, H), (0, .02, H / 2)), ((.05, .045, H), (0, W - .02, H / 2))):
        m.box(sz, at, b=.003 if q == 0 else 0)
    def pane(c, r, T, flag=0.):
        gap = .004; y0, y1, z0, z1 = c * px + gap, (c + 1) * px - gap, r * pz + gap, (r + 1) * pz - gap
        P = np.array([[.004, y0, z0], [.004, y1, z0], [.004, y1, z1], [.004, y0, z1]]); P = T(P)
        n = np.cross(P[1] - P[0], P[3] - P[0]); n /= np.linalg.norm(n)
        h = (c * 53 + r * 97 + 31) % 251 / 251
        g.add(P, np.tile(-n, (4, 1)), [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 2, 1], [0, 3, 2]], tint=(h, 1. if r == 0 else 0., flag), layer=0)
    for (a, b), deg in zip(vents, vent_deg):
        zc = (vr[0] + vr[1]) / 2 * pz; rr = rot("y", deg); T = lambda P, rr=rr, zc=zc: (P - [0, 0, zc]) @ rr.T + [0, 0, zc]
        v = Mesh().style(**m.st); keep = m; hh = (vr[1] - vr[0]) * pz; ww = (b - a) * px
        for (sz, at) in (((.034, ww, .034), (0, (a + b) / 2 * px, vr[0] * pz + .017)), ((.034, ww, .034), (0, (a + b) / 2 * px, vr[1] * pz - .017)),
                         ((.034, .034, hh), (0, a * px + .017, zc)), ((.034, .034, hh), (0, b * px - .017, zc)), ((.02, ww, .02), (0, (a + b) / 2 * px, zc))):
            v.box(sz, np.array(at) - [0, 0, zc], b=.002 if q == 0 else 0)
        for c in range(a + 1, b): v.box((.03, .022, hh), (0, c * px, 0), b=.001 if q == 0 else 0)
        m.merge(v, (0, 0, zc), rr)
        for c in range(a, b):
            for r in range(*vr): pane(c, r, T)
        # fixed frame round the opening, pivots, stay with chain
        for y in (a * px, b * px): m.box((.045, .03, hh + .04), (0, y, zc), b=.002 if q == 0 else 0)
        for z in (vr[0] * pz, vr[1] * pz): m.box((.045, ww, .028), (0, (a + b) / 2 * px, z), b=.002 if q == 0 else 0)
        if q == 0:
            for y in (a * px, b * px): m.cyl(.016, .05, 10, (0, y - .025, zc), rot("x", -90))
            tip = T(np.array([[-.03, (a + b) / 2 * px, vr[0] * pz + .02]]))[0]; an = np.array([-.03, (a + b) / 2 * px, vr[0] * pz - .14])
            m.style(layer="rust", tint=(.6, .55, .5)); m.tube([tip, (tip + an) / 2 + [-.02, 0, -.03], an], .004, 5); m.box((.012, .05, .09), an + [.012, 0, 0], b=.002)
            m.style(layer="sash_paint", tint=(1, 1, 1))
    for r in range(nr):
        for c in range(nc):
            if not inv(c, r): pane(c, r, lambda P: P)
    return m, g


def door_leaf(q=0):
    """Door D: one of two sliding plank leaves, 7 x 10 ft, hung on a rail (type is an estimate)."""
    m = Mesh().style(layer="planks", tint=(.7, .72, .68), grime=.5); w, h = 7.2 * FT, 10.2 * FT; n = 13
    for i in range(n): m.box((.03, w / n - .004, h), (0, (i + .5) * w / n, h / 2 + .02), b=.003, grain="z")
    for z in (.35, h / 2, h - .3): m.box((.035, w - .04, .15), (-.032, w / 2, z), b=.004)
    L = np.hypot(w - .3, h / 2 - .3)
    for zc, s in ((h * .27, 1), (h * .75, -1)): m.box((.03, L, .12), (-.03, w / 2, zc), rot("x", s * np.degrees(np.arctan2(h / 2 - .3, w - .3))), b=.004)
    m.style(layer="rust", tint=(.6, .55, .5), metal=.6)
    for y in (w * .2, w * .8):
        m.box((.012, .06, .5), (-.055, y, h - .1), b=.003); m.cyl(.07, .03, 16, (-.07, y, h + .16), rot("y", 90))
        for z in (h - .28, h - .15, h - .02): m.cyl(.011, .012, 6, (-.062, y, z), rot("y", -90))
    m.box((.03, .03, .3), (-.075, .25, 1.15), b=.008)
    return m


# ------------------------------------------------------------ hung services
def lamp(q, L=1.0):
    """Pendant: ceiling block, twisted cord, brass socket, white-enamelled dome, clear lamp (unlit by day, air_and_lamps.md)."""
    m = Mesh(); seg = 28 if q == 0 else 10
    m.style(layer="timber", tint=(.6, .55, .5)).cyl(.055, .03, 14 if q == 0 else 6, (0, 0, -.03))
    m.style(layer="cloth", tint=(.16, .15, .13)).tube([[0, 0, -.02], [.004, 0, -L * .5], [0, .003, -L]], .0042, 6 if q == 0 else 3, caps=False)
    m.style(layer="smooth", tint=(.62, .45, .2), metal=.9, grime=.6).lathe([(0, -L + .03), (.012, -L + .028), (.021, -L), (.021, -L - .055), (.028, -L - .06), (.028, -L - .075)][::-1], 12 if q == 0 else 6)
    prof = [(.17, -.150), (.176, -.146), (.174, -.138), (.150, -.112), (.112, -.080), (.066, -.060), (.034, -.052), (.030, -.03), (.024, -.028)]
    m.style(layer="smooth", tint=(.10, .16, .11), metal=0., grime=.5).lathe([(r, z - L) for r, z in prof], seg, crease=70)
    m.style(layer="smooth", tint=(1.9, 1.85, 1.7), grime=.25).lathe([(r - .003, z - L + .001) for r, z in prof[::-1]], seg, crease=70)
    m.style(layer="smooth", tint=(.9, .9, .85), grime=.1).lathe([(0, -.185), (.018, -.178), (.029, -.155), (.028, -.13), (.018, -.105), (.013, -.085)][0:] and [(r, z - L) for r, z in [(0, -.187), (.017, -.18), (.029, -.157), (.027, -.13), (.016, -.104), (.012, -.08)]], 14 if q == 0 else 6, crease=80)
    return m


def pipe_run(rad, q, layer="steel_paint", tint=(1, 1, 1), flange=False, seed=0):
    """20 ft of hung pipe along y with sleeve couplings, one tee or union, strap hangers; ends meet the next run."""
    m = Mesh().style(layer=layer, tint=tint, grime=.6, metal=.0); s = 14 if q == 0 else 6
    y = np.linspace(0, BAY, 9 if q == 0 else 3); dz = .006 * np.sin(np.pi * y / BAY * 2)
    m.tube(np.c_[0 * y, y, dz], rad, s, caps=False)
    if q == 0:
        for yy in ((.4, BAY / 2 + .7) if not flange else ()):
            m.cyl(rad * 1.24, rad * 2.6, s, (0, yy, 0), rot("x", -90), b=.003)
        if flange:
            for yy in (1.1,):
                for o in (0, .02): m.cyl(rad * 2, .018, 20, (0, yy + o, 0), rot("x", -90), b=.002)
                for a in range(6):
                    c, n = np.cos(a * 1.047 + .3), np.sin(a * 1.047 + .3)
                    m.cyl(.011, .07, 6, (rad * 1.55 * c, yy - .016, rad * 1.55 * n), rot("x", -90), b=.001)
        for yy in (1.6, 4.7):
            m.style(layer="rust", tint=(.5, .45, .42), grime=.5, metal=.5)
            m.lathe([(rad + .001, -.012), (rad + .005, -.012), (rad + .005, .012), (rad + .001, .012)], 16, (0, yy, 0), rot("x", 90))
            m.cyl(.006, .14, 6, (0, yy, rad), b=0); m.cyl(.012, .012, 6, (0, yy, rad + .02)); m.style(layer=layer, tint=tint, grime=.6, metal=0.)
    return m


def conduit(q, seed=0):
    """20 ft of light conduit clamped to the soffit, with a round box and a loop of loose wire."""
    m = Mesh().style(layer="steel_paint", tint=(.8, .8, .8), grime=.7); s = 8 if q == 0 else 4
    y = np.linspace(0, BAY, 7 if q == 0 else 2); m.tube(np.c_[.008 * np.sin(y * 1.1 + seed), y, 0 * y - .013], .0105, s, caps=False)
    if q == 0:
        m.cyl(.045, .04, 14, (0, 3.05, -.045)); m.cyl(.036, .006, 14, (0, 3.05, -.05))
        for yy in (.5, 1.8, 4.3, 5.6):
            m.style(layer="rust", tint=(.6, .55, .5)); m.box((.05, .018, .003), (0, yy, -.002), b=0); m.lathe([(.0125, -.009), (.0125, .009)], 10, (0, yy, -.013), rot("x", 90)); m.style(layer="steel_paint", tint=(.8, .8, .8))
    return m


def shaft(L, seed, q):
    """Enclosure on the west wall (plan S106 p.20; D128): 20 ft deep, whitewashed brick, full height."""
    m = Mesh().style(**{**PAINT, "layer": "brick_in", "grime": DADO_W})
    m.slab((-.05, 0, 0), (20 * FT, L, CLEAR + .02), step=.4 if q == 0 else 9, disp=.003, chip=.001 if q == 0 else 0, b=.008, faces="XyY", seed=seed)
    return m


def end_wall(seed, q):
    """End of the building (no plan shows it: estimate): brick between two pilasters, origin at the south-west inside corner."""
    w = XE - XW; m = Mesh().style(**{**PAINT, "layer": "brick_in", "grime": DADO_W}); m.slab((-.1, -.3, 0), (w + .1, 0, CLEAR + .02), step=.8 if q == 0 else 20, disp=.003, b=.004, faces="Y", seed=seed)
    m.style(**{**PAINT, "grime": DADO_W})
    for x in (25 * FT, 50 * FT): m.slab((x - .25, -.05, 0), (x + .25, .13, CLEAR + .02), step=.3 if q == 0 else 9, disp=.003, chip=.003 if q == 0 else 0, faces="xXY", seed=seed + 1)
    return m


PITS = [(x * FT - D["pits"]["s"]["width"]["ft"] * FT / 2, x * FT + D["pits"]["s"]["width"]["ft"] * FT / 2, (D["southEndY"] + D["pits"]["s"]["ft"][0]) * FT, (D["southEndY"] + D["pits"]["s"]["ft"][1]) * FT) for x in D["lineX"]] if D.get("pits") else []


def pit(seed, q):
    """Pit under a starting drive (S001 p.147, p.150; size is an estimate): concrete walls, bottom, three steps at the south end."""
    w, L, d = PITS[0][1] - PITS[0][0], PITS[0][3] - PITS[0][2], D["pits"]["s"]["depth"]["ft"] * FT; st = .3 if q == 0 else 9; m = Mesh().style(**{**BARE, "tint": (.72, .68, .62)})
    m.slab((-.3, -.05, -d - .05), (0, L + .05, .002), step=st, disp=.004, chip=.002 if q == 0 else 0, faces="X", seed=seed); m.slab((w, -.05, -d - .05), (w + .3, L + .05, .002), step=st, disp=.004, chip=.002 if q == 0 else 0, faces="x", seed=seed + 1)
    m.slab((-.05, -.3, -d - .05), (w + .05, 0, .002), step=st, disp=.004, chip=0, faces="Y", seed=seed + 2); m.slab((-.05, L, -d - .05), (w + .05, L + .3, .002), step=st, disp=.004, chip=0, faces="y", seed=seed + 3)
    m.slab((-.05, -.05, -d - .2), (w + .05, L + .05, -d), step=st, disp=.004, chip=0, faces="Z", seed=seed + 4)
    for i in range(3): m.slab((0, i * .28, -d), (w, (i + 1) * .28, -.27 * (i + 1)), step=st, disp=.003, chip=.002 if q == 0 else 0, faces="ZY", seed=seed + 5 + i)
    return m


def pit_jacket():
    """Dark solid around a pit: no sun finds a joint between its thin faces."""
    w, L, d = PITS[0][1] - PITS[0][0], PITS[0][3] - PITS[0][2], D["pits"]["s"]["depth"]["ft"] * FT; m = Mesh().style(**{**BARE, "tint": (.2, .2, .2)}); h = d + .3
    for x in (-.2, w + .2): m.box((.3, L + .7, h), (x, L / 2, -.012 - h / 2), b=0)
    for y in (-.2, L + .2): m.box((w + .7, .3, h), (w / 2, y, -.012 - h / 2), b=0)
    m.box((w + .7, L + .7, .1), (w / 2, L / 2, -d - .3), b=0); return m


def backing(door=False, floor_=True, west=True):
    """Dark core of walls, slab and ground: closes every hairline joint. One bay."""
    m = Mesh().style(layer="smooth", tint=(.02, .02, .02), grime=1.); w = XE - XW
    y = BAY / 2; h = BAY + .02
    m.box((w + .6, h, .12), (w / 2, y, FTF - .02), b=0); 
    if floor_: m.box((w + .5, h, .1), (w / 2, y, -.08), b=0)
    else: m.box((w + .5, h, .1), (w / 2, y, -1.45), b=0)
    if west:
        for yy in (0, BAY): m.box((WALL - .16, 1.1, FTF + .1), (-WALL / 2 - .01, yy, FTF / 2 - .05), b=0)
        m.box((WALL - .22, 5.3, SASH["sill"] - .02), (-WALL / 2 - .01, y, SASH["sill"] / 2 - .13), b=0); m.box((WALL - .24, h, FTF - 11.5 * FT - .06), (-WALL / 2 - .01, y, (FTF + 11.5 * FT) / 2 + .03), b=0)
    else: m.box((.1, h, FTF), (-.12, y, FTF / 2), b=0)
    for yy in (0, BAY): m.box((WALL - .16, 1.1, FTF), (w + WALL / 2 + .01, yy, FTF / 2), b=0)
    if not door: m.box((WALL - .22, 5.3, SASH["sill"] - .14), (w + WALL / 2 + .01, y, SASH["sill"] / 2 - .07), b=0)
    m.box((WALL - .24, h, FTF - 11.5 * FT - .06), (w + WALL / 2 + .01, y, (FTF + 11.5 * FT) / 2 + .03), b=0)
    return m


def main():
    part("backing", "object", [backing()], [400]); part("backing_solid", "object", [backing(west=False)], [400])
    for i, y in enumerate(D["facadeY"][:-1]):
        a, b = y * FT, (y + 20) * FT; ps = [(p[0], p[1], max(p[2], a) - a, min(p[3], b) - a) for p in PITS if p[2] < b and p[3] > a]
        if ps: part(f"floor_pit{i}", "floor", [floor(ps)], [400], lm="planar"); print("pit bay", i, ps)
    if PITS: part("pit", "masonry", [pit(50, 0), pit(50, 1)], [25, 80], lm=[64, 128]); part("backing_pit", "object", [backing(False, False)], [400]); part("pit_jacket", "object", [pit_jacket()], [80])
    part("backing_door", "object", [backing(True)], [400])
    for i, q in enumerate(D["planBoxes"]["westWall"]): part(f"shaft{i}", "masonry", [shaft((q["Y"][1] - q["Y"][0]) * FT, 30 + i, 0), shaft((q["Y"][1] - q["Y"][0]) * FT, 30 + i, 1)], [30, 400], lm=[176, 120])
    part("end_wall", "masonry", [end_wall(40, 0), end_wall(40, 1)], [30, 400], lm=[128, 40])
    part("door_leaf", "object", [door_leaf(0)], [120])
    part("column_a", "masonry", [column(1, 0), column(1, 1), column(1, 2)], [22, 60, 400], lm=[80, 80])
    part("column_b", "masonry", [column(2, 0), column(1, 1), column(1, 2)], [22, 60, 400], lm=[80, 80])
    part("east_pier", "masonry", [east_pier(3, 0), east_pier(3, 1)], [26, 400], lm=[64, 64])
    part("east_bay", "masonry", [east_bay(5, 0), east_bay(5, 1)], [30, 400], lm=[128, 88])
    part("east_bay_door", "masonry", [east_bay(6, 0, True), east_bay(6, 1, True)], [30, 400], lm=[128, 88])
    part("west_pier", "masonry", [west_pier(7, 0), west_pier(7, 1)], [26, 400], lm=[64, 64])
    part("west_bay", "masonry", [west_bay(8, 0), west_bay(8, 1)], [30, 400], lm=[64, 48])
    part("ceiling", "masonry", [ceiling(9, 0, XE + .1 - XW), ceiling(9, 1, XE + .1 - XW)], [45, 400], lm="planar")
    part("floor", "floor", [floor([])], [400], lm="planar")
    for n, d in (("closed", (0, 0)), ("vent1", (24, 0)), ("vent2", (0, 38)), ("vent3", (14, 30))):
        a, g = sash(d, 0); b, _ = sash(d, 1)
        part(f"sash_{n}", "object", [a, b], [16, 400], pair=f"glass_{n}")
        part(f"glass_{n}", "glass", [g], [400])
        if n == "closed": part("glass_shop", "glow", [g], [400])
    part("lamp", "object", [lamp(0), lamp(1)], [12, 70])
    part("lamp_high", "object", [lamp(0, .14), lamp(1, .14)], [12, 70])
    part("pipe4", "object", [pipe_run(.057, 0, flange=True), pipe_run(.057, 1)], [16, 200])
    part("pipe2", "object", [pipe_run(.030, 0, tint=(.9, .9, .92)), pipe_run(.030, 1)], [16, 120])
    part("pipe1", "object", [pipe_run(.021, 0, "rust", (.7, .65, .6)), pipe_run(.021, 1, "rust", (.7, .65, .6))], [14, 90])
    part("conduit", "object", [conduit(0), conduit(1)], [12, 60])
    try:
        import kit_objects
        kit_objects.build(part, D)
        import kit_exterior; kit_exterior.build(part)
    except ImportError: pass
    write()


def write():
    os.makedirs(OUT, exist_ok=True); blob = bytearray(); idx = {}
    for name, p in KIT.items():
        e = {k: v for k, v in p.items() if k != "lods"}; e["lods"] = []
        px = p["lm"] if isinstance(p.get("lm"), list) else [64, 64]
        for m in p["lods"]:
            P, N, UV, LM, T, M, F = m.arrays(lm_px=px[1], lm_aspect=px[0] / px[1])
            o = dict(verts=len(P), tris=len(F), off=len(blob), lo=P.min(0).round(4).tolist(), hi=P.max(0).round(4).tolist())
            if m.patches and p["cls"] in ("masonry",) and isinstance(p.get("lm"), list): o["lmMetrePerTile"] = round(1 / m.lm_scale, 3)
            blob += np.hstack([P, N, UV, LM, T, M]).astype("<f4").tobytes(); blob += F.astype("<u4").tobytes()
            e["lods"].append(o)
        idx[name] = e
    open(f"{OUT}/kit.bin", "wb").write(blob); json.dump(idx, open(f"{OUT}/kit.json", "w"), indent=0)
    for n, e in idx.items(): print(f"{n:16s} {e['cls']:8s}", [o["tris"] for o in e["lods"]], e["lods"][0]["lo"], e["lods"][0]["hi"], e["lods"][0].get("lmMetrePerTile", ""))
    print("total", sum(o["tris"] for e in idx.values() for o in e["lods"]), len(blob) / 1e6, "MB raw")


if __name__ == "__main__":
    main()
