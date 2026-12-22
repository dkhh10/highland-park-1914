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
        u, v = rng.random(2) * .92 + .04
        bit(m, kind, (x0 + u * d, y0 + v * w, float(H(np.array([u]), np.array([v]))[0]) + .003), R(("x", rng.uniform(55, 125)), ("y", rng.uniform(-25, 25)), ("z", rng.uniform(0, 360))), rng.uniform(.85, 1.15))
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
        lumps_m = Mesh(); lumps(lumps_m, .12, .07, seed, dict(layer="cloth", tint=(.55, .5, .42), metal=0., grime=.7), 9); m.merge(lumps_m, (.55, L * .8, H))
    crate(m, .4, .6, .28, (.36, L * .33, .255), q=1, seed=seed + 4, fill="bracket"); crate(m, .36, .5, .22, (.36, L * .7, .255), q=1, seed=seed + 5, open_=False)
    return m


def oil_can(m, at, r=I3):
    m.style(**{**CAST, "tint": (.5, .5, .5)}).lathe([(0, 0), (.055, 0), (.057, .006), (.055, .012), (.050, .055), (.018, .085), (.012, .09), (.011, .11), (0, .11)], 16, at, r); m.style(**BRASS).tube(np.array([[0, 0, .105], [.01, 0, .16], [.05, 0, .25], [.09, 0, .30]]) @ np.asarray(r).T + at, [.007, .006, .0035, .002], 7)


# ---------------------------------------------------------------- clothes, pails, buckets, brooms
def coat(m, y, z, seed, q):
    """A jacket hung by its loop: drawn-in top, folds running down, two limp sleeves."""
    rng = rngof(seed, 71); tint = CLOTHS[int(rng.integers(len(CLOTHS)))]; Lh = rng.uniform(.68, .98); W = rng.uniform(.30, .40); ph = rng.random(6) * 6.28
    m.style(layer="cloth", tint=tuple((np.array(tint) * .55 + np.mean(tint) * .45) * rng.uniform(.8, 1.5)), metal=0., grime=.35)
    def fn(u, v):
        a = u * 2 * np.pi; w = W * (.16 + .84 * np.clip(v * 3.2, 0, 1) ** .7) * (1 + .13 * v) / 2; d = .045 + .075 * np.clip(v * 2, 0, 1)
        f = 1 + (.10 * np.sin(5 * a + ph[0] + v * 2) + .08 * np.sin(8 * a + ph[1] - v) + .05 * np.sin(13 * a + ph[2])) * np.clip(v * 2.5, 0, 1)
        sag = .03 * np.sin(2 * a + ph[3]) * v + .02 * np.sin(a + ph[4]) * v
        return np.c_[.012 + d * (1 + np.cos(a) * f) * .8, y + w * np.sin(a) * f + .03 * np.sin(v * 3 + ph[5]) * v, z - v * Lh + sag]
    m.patch(fn, 44 if q == 0 else 12, 16 if q == 0 else 4, 1.1, Lh, lm=False, uv=lambda u, v, P: np.c_[u * 1.1, v * Lh], cav=.8)
    for s in (-1, 1):
        n = 9 if q == 0 else 3; t = np.linspace(0, 1, n); l = Lh * rng.uniform(.66, .8)
        m.tube(np.c_[.07 + .03 * np.sin(t * 3 + ph[1]) + .03 * t, y + s * (W * .40 + .05 * np.sin(t * 2.6)), z - .10 - t * l], np.interp(t, [0, .15, .6, 1], [.026, .050, .044, .042]) * (1 + .07 * np.sin(t * 17 + ph[2])), 10 if q == 0 else 5, cav=.8)


def hat(m, y, z, seed, q):
    rng = rngof(seed, 91); k = int(rng.integers(3)); s = 20 if q == 0 else 8; r = R(("y", 62 + rng.normal(0, 6)), ("x", rng.normal(0, 10))); at = np.array([.05, y, z])
    if k == 0:  # derby
        m.style(layer="cloth", tint=(.13, .12, .115), metal=0., grime=.4).lathe([(.150, .012), (.152, .018), (.135, .006), (.100, .004), (.098, .035), (.094, .085), (.070, .122), (.035, .137), (0, .140)], s, at, r, crease=75)
    elif k == 1:  # soft felt
        m.style(layer="cloth", tint=(.27, .24, .20), metal=0., grime=.5).lathe([(.158, .004), (.156, .010), (.110, .012), (.096, .016), (.092, .06), (.080, .105), (.055, .112), (.020, .098), (0, .096)], s, at, r, crease=75)
    else:  # cloth cap
        m.style(layer="cloth", tint=(.42, .38, .33), metal=0., grime=.45).lathe([(.098, 0), (.100, .02), (.132, .036), (.128, .058), (.075, .074), (.012, .078), (.010, .084), (0, .085)], s, at, r, crease=75)
        m.box((.075, .15, .006), at + r @ [.118, 0, .006], r @ rot("y", 12), b=.002)


def coat_rail(seed, q, L=2.6):
    m = Mesh().style(**{**OLDWOOD, "tint": (.5, .44, .37)}); rng = rngof(seed, 41); Z = 1.72; b = .004 if q == 0 else 0
    m.box((.026, L, .13), (.013, L / 2, Z), b=b, grain="y"); m.box((.15, L, .022), (.085, L / 2, Z + .20), b=b, grain="y")
    for y in (.2, L - .2): m.box((.13, .03, .12), (.07, y, Z + .13), b=b)
    n = 9
    for i in range(n):
        y = (i + .5) * L / n; m.style(**IRON).tube([[.02, y, Z + .01], [.07, y, Z + .012], [.088, y, Z + .035], [.085, y, Z + .055]], .0045, 5); m.tube([[.02, y, Z - .02], [.05, y, Z - .035], [.066, y, Z - .02], [.066, y, Z]], .0045, 5)
        k = rng.random()
        if k < .72: coat(m, y, Z + .02, seed * 13 + i, q)
        if rng.random() < .62: hat(m, y, Z + .05, seed * 17 + i, q)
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


def litter(seed):
    """About fifty dropped things on 1.6 m of floor: nuts, washers, split pins, chips, a rag, wire."""
    m = Mesh(); rng = rngof(seed, 123)
    for i in range(46):
        a, d = rng.random() * 6.28, rng.random() ** .6 * .9; x, y = d * math.cos(a), d * math.sin(a); k = rng.random(); rz = rot("z", rng.uniform(0, 360))
        if k < .42: m.style(**[IRON, BRIGHT, RUST][int(rng.integers(3))]); bit(m, ["nut", "washer", "washer", "nut"][int(rng.integers(4))], (x, y, .0005), rz, rng.uniform(.8, 1.4))
        elif k < .55: m.style(**[IRON, RUST][int(rng.integers(2))]); bit(m, "bolt", (x, y, .0085), rz @ rot("y", 90), rng.uniform(.8, 1.3))
        elif k < .72: m.style(**BRIGHT); m.tube(np.array([[0, .001, 0], [.02, .0015, .001], [.036, .003, .001], [.040, 0, .001], [.036, -.003, .001], [.02, -.0015, .001], [0, -.001, 0]]) @ rz.T + [x, y, .0022], .0011, 4)
        elif k < .90: m.style(**{**WOOD, "tint": (1.6, 1.35, 1.0), "grime": .2}); m.box((rng.uniform(.012, .05), rng.uniform(.006, .02), .002), (x, y, .0018), rz @ rot("x", rng.normal(0, 5)), b=0)
        else: a2 = np.linspace(0, rng.uniform(3, 9), 14); m.style(**RUST); m.tube(np.c_[.02 * np.cos(a2) + a2 * .006, .02 * np.sin(a2), .002 + .002 * abs(np.sin(a2))] @ rz.T + [x, y, 0], .0009, 4)
    if seed % 2: n = Mesh(); lumps(n, .10, .05, seed, dict(layer="cloth", tint=(.5, .46, .40), metal=0., grime=.8), 10); m.merge(n, (.35, -.2, 0))
    if seed % 3 == 0: n = Mesh(); lumps(n, .30, .035, seed, dict(layer="floor_plain", tint=(1.9, 1.55, 1.05), metal=0., grime=0), 10, .5); m.merge(n, (-.3, .25, 0))
    return m


# ---------------------------------------------------------------- line shaft, machines
SHAFT_Z = 10.35 * FT


def hanger(q):
    """Cast drop hanger with ring-oiled bearing and drip pan, from the soffit (z = 0) down to the shaft."""
    m = Mesh(); d = 12 * FT - SHAFT_Z; b = .006 if q == 0 else 0; m.style(**TIMBER).box((.50, .14, .07), (0, 0, -.035), b=b); m.style(**CAST)
    m.box((.40, .10, .022), (0, 0, -.081), b=b); y0 = -.09
    for s in (-1, 1): m.tube([[s * .16, 0, y0], [s * .15, 0, y0 - .12], [s * .10, 0, -d + .04], [s * .065, 0, -d - .02]], [.026, .021, .019, .024], 8 if q == 0 else 5)
    m.box((.17, .05, .03), (0, 0, -d - .058), b=b); m.lathe([(.032, -.085), (.046, -.085), (.052, -.06), (.052, .06), (.046, .085), (.032, .085)], 16 if q == 0 else 7, (0, 0, -d), rot("x", 90)); m.cyl(.013, .05, 8, (0, 0, -d + .05))
    m.style(**{**RUST, "tint": (.3, .28, .26)}).lathe([(0, -.012), (.055, -.012), (.075, .012), (.070, .012), (.05, -.006), (0, -.006)], 14 if q == 0 else 6, (0, 0, -d - .10))
    if q == 0:
        for x in (-.17, .17): m.style(**IRON).cyl(.012, .012, 6, (x, .03, -.105)); m.cyl(.012, .012, 6, (x, -.03, -.105))
    return m


def shaft_bar(q):
    """20 ft of 2 3/16-in turned shafting along y about the origin, one plate coupling."""
    m = Mesh().style(**BRIGHT); m.cyl(.0278, 20 * FT + .004, 16 if q == 0 else 7, (0, 0, 0), rot("x", -90), b=0); m.style(**CAST)
    m.lathe([(.028, -.09), (.05, -.09), (.054, -.03), (.115, -.028), (.120, -.022), (.120, .022), (.115, .028), (.054, .03), (.05, .09), (.028, .09)], 24 if q == 0 else 9, (0, 1.3, 0), rot("x", -90), crease=35)
    if q == 0:
        for k in range(6): a = k * 1.047; m.style(**IRON).cyl(.012, .062, 6, (.085 * math.cos(a), 1.269, .085 * math.sin(a)), rot("x", -90))
    return m


def pulley(rad, face, q, arms=6):
    """Split cast-iron pulley about the y axis, crowned rim, curved arms."""
    m = Mesh().style(**CAST); s = 40 if q == 0 else 14; f = face / 2; t = .011
    m.style(**{**BRIGHT, "tint": (.75, .72, .66), "grime": .6}).lathe([(rad - .003, -f), (rad, 0), (rad - .003, f)], s, (0, 0, 0), rot("x", -90), crease=70); m.style(**CAST)
    m.lathe([(rad - .003, f), (rad - t, f), (rad - t - .004, 0), (rad - t, -f), (rad - .003, -f)], s, (0, 0, 0), rot("x", -90)); hub = max(.055, rad * .16)
    m.lathe([(.028, -f * .8), (hub, -f * .8), (hub + .004, 0), (hub, f * .8), (.028, f * .8)], 18 if q == 0 else 7, (0, 0, 0), rot("x", -90))
    for k in range(arms):
        a = k * 2 * math.pi / arms; n = 6 if q == 0 else 2; t_ = np.linspace(hub * .9, rad - t, n); c = a + .25 * np.sin((t_ - hub) / (rad - hub) * math.pi) * (.6 if rad > .2 else .2)
        m.tube(np.c_[t_ * np.cos(c), 0 * t_, t_ * np.sin(c)], np.linspace(.019, .013, n) * (rad / .3) ** .5, 7 if q == 0 else 4, caps=False)
    if q == 0:
        for sg in (-1, 1): m.box((.03, face * .7, .05), (sg * (rad - .03), 0, 0), b=.003); m.style(**IRON).cyl(.006, .06, 6, (sg * (rad - .045), 0, -.03)); m.style(**CAST)
    return m


def belt(r1, z1, r2, z2, x2=0., w=.075, q=0, cross=False):
    """Open leather belt between a pulley of radius r1 at height z1 and r2 at (x2, z2); uv.y runs along it."""
    d = np.array([x2, z2 - z1]); L = np.hypot(*d); u = d / L; n = np.array([-u[1], u[0]]); s = (r1 - r2) / L; c = math.sqrt(1 - s * s); pts = []
    A = lambda sg: sg * n * c + u * s
    a0, a1 = A(1), A(-1); N = 14 if q == 0 else 5
    def arc(cen, r, p, q_, way):
        t0 = math.atan2(p[1], p[0]); t1 = math.atan2(q_[1], q_[0]);
        while way * (t1 - t0) <= 0: t1 += way * 2 * math.pi
        return [np.array(cen) + r * np.array([math.cos(t), math.sin(t)]) for t in np.linspace(t0, t1, N)]
    pts += arc((0, z1), r1, a0, a1, 1 if (a0[1] * u[0] - a0[0] * u[1]) > 0 else -1)
    k = 8 if q == 0 else 3
    P, Q = pts[-1], np.array([x2, z2]) + r2 * a1; pts += [P + (Q - P) * t + n * -.035 * math.sin(math.pi * t) * (L / 2) for t in np.linspace(0, 1, k)[1:-1]]
    b2 = arc((x2, z2), r2, a1, a0, 1 if (a1[0] * u[1] - a1[1] * u[0]) > 0 else -1); pts += b2
    P, Q = pts[-1], np.array([0, z1]) + r1 * a0; pts += [P + (Q - P) * t + n * .012 * math.sin(math.pi * t) * (L / 2) for t in np.linspace(0, 1, k)[1:]]
    p = np.array(pts); s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; nn = np.c_[t[:, 1], -t[:, 0]]
    m = Mesh().style(layer="leather", tint=(1.5, 1.35, 1.15), metal=0., grime=.6); M = len(p)
    cen = np.array([x2 / 2, (z1 + z2) / 2]); sg = np.sign(np.sum((p - cen) * nn)); nn = nn * sg
    for o, f in ((.003, 1), (-.003, -1)):
        q3 = p + nn * o; V = np.vstack([np.c_[q3[:, 0], np.full(M, -w / 2), q3[:, 1]], np.c_[q3[:, 0], np.full(M, w / 2), q3[:, 1]]]); NN = np.tile(np.c_[nn[:, 0], np.zeros(M), nn[:, 1]] * f, (2, 1)); i = np.arange(M - 1)
        F = np.vstack([np.c_[i, i + 1, i + 1 + M], np.c_[i, i + 1 + M, i + M]])
        if np.cross(V[1] - V[0], V[1 + M] - V[0]) @ NN[0] < 0: F = F[:, ::-1]
        m.add(V, NN, np.r_[np.c_[np.zeros(M), s_], np.c_[np.full(M, w), s_]], F, wear=np.full(2 * M, .4))
    return m


def drill_press(q):
    """Belt-driven sensitive drill on a floor column (generic form of about 1910)."""
    m = Mesh(); s = 20 if q == 0 else 8; b = .008 if q == 0 else 0; m.style(**CAST)
    m.box((.62, .42, .06), (.31, 0, .03), b=b); m.cyl(.065, 1.62, s, (.12, 0, .05)); m.lathe([(.11, 0), (.11, .03), (.075, .09), (.066, .12)], s, (.12, 0, .06)); m.cyl(.085, .15, s, (.12, 0, .86)); m.box((.34, .07, .06), (.28, 0, .92), b=b)
    m.style(**{**BRIGHT, "grime": .7}).cyl(.17, .035, s + 8, (.44, 0, .95)); m.style(**CAST); m.box((.38, .10, .13), (.28, 0, 1.55), b=b); m.cyl(.05, .30, s, (.44, 0, 1.34)); m.style(**BRIGHT).cyl(.018, .62, 12, (.44, 0, 1.12)); m.cyl(.026, .07, 10, (.44, 0, 1.08)); m.cyl(.006, .11, 8, (.44, 0, .985)); m.style(**CAST)
    m.box((.10, .36, .10), (.06, 0, 1.70), b=b); m.merge(pulley(.10, .07, q, 4), (.44, 0, 1.70), rot("x", 90)); m.style(**CAST).cyl(.02, .42, 10, (.02, -.21, 1.70), rot("x", -90)); m.merge(pulley(.11, .08, q, 4), (.02, .17, 1.70)); m.style(**BRIGHT).tube([[.40, -.06, 1.42], [.46, -.2, 1.40], [.5, -.33, 1.34]], .008, 7); m.style(**IRON).lathe([(0, -.018), (.014, -.012), (.018, 0), (.014, .012), (0, .018)], 9, (.5, -.33, 1.34))
    return m


def grinder(q):
    """Double-ended emery stand with tool rests and water pot."""
    m = Mesh().style(**CAST); s = 26 if q == 0 else 9; b = .01 if q == 0 else 0; c = (.35, 0, 1.0)
    m.lathe([(0, 0), (.24, 0), (.25, .03), (.20, .06), (.11, .16), (.095, .75), (.12, .86), (0, .86)], s, (.35, 0, 0), crease=45); m.box((.17, .34, .10), (.35, 0, .90), b=b)
    for y in (-.12, .12): m.cyl(.055, .09, s, (.35, y - .045, 1.0), rot("x", -90))
    m.style(**BRIGHT).cyl(.02, .70, 12, (.35, -.35, 1.0), rot("x", -90))
    for sg in (-1, 1):
        m.style(layer="floor_plain", tint=(.95, .9, .85), metal=0., grime=.35).cyl(.15 if sg > 0 else .135, .045, s + 8, (.35, sg * .29 - .0225, 1.0), rot("x", -90), b=.004); m.style(**CAST).cyl(.05, .062, 14, (.35, sg * .29 - .031, 1.0), rot("x", -90)); m.box((.10, .12, .014), (.53, sg * .29, .97), b=.003); m.box((.02, .03, .2), (.53, sg * .24, .88), b=.004)
    m.merge(pulley(.08, .09, q, 4), (.35, 0, 1.0)); return m


# ---------------------------------------------------------------- scanned props
SLOT = dict(barrel=(0, 0), bucket=(0, 1), stool=(0, 2), ladder=(0, 3), vice=(1, 0), broom=(1, 1), spade=(1, 2), wrench=(1, 3), table=(2, 0), jug=(2, 1), hammer=(2, 2), lantern=(2, 3))
METAL = dict(vice=.55, spade=.4, wrench=.7, jug=.6, lantern=.6)
TONE = dict(table=.75, stool=.8, ladder=.8, broom=.85, bucket=.85, barrel=.95)
_NPZ = {}


def prop(m, name, at=(0, 0, 0), r=I3, q=0, s=1., tone=1.):
    if not _NPZ: _NPZ.update(np.load(os.path.join(ROOT, "build/hall/props.npz")))
    V, F = _NPZ[f"{name}_v{q}"], _NPZ[f"{name}_f{q}"].astype(int); l, k = SLOT[name]; uv = np.clip(V[:, 6:8] % 1.0001, .004, .996) * .5 + [.5 * (k % 2), .5 * (k // 2)]; t = TONE.get(name, 1.) * tone; br = V[:, 8] > .5
    r = np.asarray(r); P, N = (V[:, :3] * s) @ r.T + np.asarray(at, float), V[:, 3:6] @ r.T
    keep = ~br[F[:, 0]]
    m.style(layer=f"props{l}", tint=(t, t, t), metal=METAL.get(name, 0.), grime=.25).add(P, N, uv, F[keep])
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
    m = Mesh().style(**IRON).cyl(.004, .07, 6, (-.01, 0, 1.70), rot("y", 82), b=0); coat(m, 0, 1.71, seed, q)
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


def motor(q):
    """Belted group motor on a wall bracket: frame, end bells, feet."""
    m = Mesh().style(**CAST); s = 26 if q == 0 else 9; r = rot("x", -90)
    m.lathe([(0, 0), (.10, 0), (.21, .05), (.27, .09), (.27, .14), (.29, .15), (.29, .45), (.27, .46), (.27, .51), (.21, .55), (.10, .60), (0, .60)], s, (.5, -.3, 0), r, crease=35)
    for y in (-.15, .15): m.box((.50, .08, .05), (.5, y, -.30), b=.006 if q == 0 else 0)
    m.style(**BRIGHT).cyl(.022, .30, 10, (.5, .28, 0), r); m.merge(pulley(.10, .13, q, 4), (.5, .46, 0)); m.style(**TIMBER)
    for y in (-.32, .55): m.box((1.0, .12, .10), (.45, y, -.38), b=.005 if q == 0 else 0, grain="x"); m.box((.95, .09, .09), (.42, y, -.78), rot("y", -38), b=.005 if q == 0 else 0, grain="x")
    m.box((.7, 1.1, .05), (.5, .1, -.335), b=.004 if q == 0 else 0, grain="y"); return m


def decal():
    m = Mesh(); m.style(layer="smooth", tint=(1, 1, 1)).add([[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], [[0, -1, 0]] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 1, 2], [0, 2, 3]]); return m


def build(part, D):
    for i in range(2): part(f"bench_vice{i}", "object", [bench_vice(i + 3, 0), bench_vice(i + 3, 1)], [12, 90], albedo=[.13, .11, .08])
    for i in range(2): part(f"barrels{i}", "object", [barrels(i + 1, 0), barrels(i + 1, 1)], [12, 80], albedo=[.12, .10, .08])
    part("crib_panel", "object", [crib_panel(0), crib_panel(1)], [14, 90], albedo=[.12, .10, .08]); part("crib_counter", "object", [crib_panel(0, True), crib_panel(1, True)], [14, 90], albedo=[.12, .10, .08])
    for i in range(4): part(f"coat{i}", "object", [one_coat(i + 21, 0, i % 2 == 0), one_coat(i + 21, 1, i % 2 == 0)], [12, 50], nobake=True)
    part("shaft_door", "object", [shaft_door(0), shaft_door(1)], [16, 120], albedo=[.10, .09, .08]); part("notice_board", "object", [notice_board(0), notice_board(1)], [12, 50], nobake=True)
    part("motor", "object", [motor(0), motor(1)], [14, 60], nobake=True)
    part("belt_motor", "object", [belt(.215, SHAFT_Z, .10, 2.55, .0, q=0), belt(.215, SHAFT_Z, .10, 2.55, .0, q=1)], [14, 60], nobake=True, run=1)
    for n in ("barrel", "bucket", "stool", "ladder", "broom", "spade", "table", "jug", "lantern", "hammer", "wrench"):
        a, b = prop(Mesh(), n, q=0), prop(Mesh(), n, q=1); part(n, "object", [a, b], [9 if n not in ("barrel", "table") else 13, 45], nobake=n not in ("barrel", "table"), albedo=[.12, .10, .08])
    part("decal", "decal", [decal()], [45], shadow=False, nobake=True)
    d1 = [9, 26, 90]
    A = lambda rgb: dict(albedo=list(rgb))
    wood = (.13, .11, .08); dark = (.07, .06, .055)
    for i in range(3): part(f"rack_bins{i}", "object", [rack_bins(i + 1, 0), rack_bins(i + 1, 1)], [10, 95], **A(wood))
    for i in range(2): part(f"crates{i}", "object", [crates(i + 1, 0), crates(i + 1, 1)], [10, 80], **A(wood))
    part("rack_rods", "object", [rack_rods(1, 0), rack_rods(1, 1)], [12, 80], **A(wood))
    for i in range(2): part(f"shelf{i}", "object", [shelf(i + 1, 0), shelf(i + 1, 1)], [11, 80], **A(wood))
    for i in range(2): part(f"bench{i}", "object", [bench(i + 1, 0), bench(i + 1, 1)], [12, 90], **A(wood))
    for i in range(3): part(f"coats{i}", "object", [coat_rail(i + 1, 0), coat_rail(i + 1, 1)], [14, 60], **A(dark))
    part("buckets", "object", [buckets(1, 0), buckets(1, 1)], [12, 50], **A((.12, .05, .04)))
    part("bucket_fire", "object", [buckets(2, 0, 1), buckets(2, 1, 1)], [12, 50], nobake=True)
    part("scrap_bin", "object", [scrap_bin(1, 0), scrap_bin(1, 1)], [9, 50], **A(dark))
    part("switchboard", "object", [switchboard(1, 0), switchboard(1, 1)], [10, 45], **A(dark))
    part("trestle", "object", [trestle(1, 0), trestle(1, 1)], [12, 70], **A(wood))
    for i in range(4): part(f"litter{i}", "object", [litter(i + 1)], [9], shadow=False, nobake=True)
    for n, r, h, st, res in (("rags", .30, .16, dict(layer="cloth", tint=(.62, .57, .48), metal=0., grime=.6), 16), ("waste", .34, .30, dict(layer="cloth", tint=(1.5, 1.4, 1.2), metal=0., grime=.35), 18), ("sawdust", .55, .20, dict(layer="floor_plain", tint=(1.9, 1.5, 1.0), metal=0., grime=0.), 16)):
        part(n, "object", [lumps(Mesh(), r, h, 3, st, res), lumps(Mesh(), r, h, 3, st, 5)], [10, 40], **A((.25, .2, .14)))
    m = Mesh(); oil_can(m, np.zeros(3)); part("oil_can", "object", [m], [14], nobake=True)
    m = Mesh(); pail(m, (0, 0, 0), 4, 0); part("pail", "object", [m], [16], nobake=True)
    part("hanger", "object", [hanger(0), hanger(1)], [14, 70], nobake=True)
    part("shaft_bar", "object", [shaft_bar(0), shaft_bar(1)], [16, 110], nobake=True, spin=1)
    for n, r, f in (("pulley_l", .355, .13), ("pulley_m", .215, .11), ("pulley_s", .13, .10)): part(n, "object", [pulley(r, f, 0), pulley(r, f, 1)], [16, 80], nobake=True, spin=1)
    part("drill", "object", [drill_press(0), drill_press(1)], [12, 60], **A(dark)); part("grinder", "object", [grinder(0), grinder(1)], [12, 60], **A(dark))
    z = SHAFT_Z
    part("belt_drill", "object", [belt(.215, z, .11, 1.70, .75, q=0), belt(.215, z, .11, 1.70, .75, q=1)], [14, 60], nobake=True, run=1)
    part("belt_grind", "object", [belt(.355, z, .08, 1.0, .45, q=0), belt(.355, z, .08, 1.0, .45, q=1)], [14, 60], nobake=True, run=1)
