"""Model T chassis of 1913/14 in assembly groups. Inches, origin mid wheelbase on the tyre contact plane,
+X ahead, +Y left, +Z up. Dimensions and their sources: docs/showpiece/facts_cars.md. What is not in that table
is read by proportion from the figures named there or is an estimate of detail (fastener sizes, fillets, sheet gauges).
"""
import inspect
import math

import numpy as np

import geo
from geo import G, T, S, rot, align, casting, smin, smax, norm

MATS = ['japan', 'iron', 'steel', 'scale', 'brass', 'aluminium', 'tyre', 'varnish', 'pine', 'terne', 'asbestos',
        'wheel', 'copper', 'hose', 'core', 'paper', 'chain', 'machine', 'whitepaint', 'rail', 'porcelain', 'leather', 'deck', 'coilbox', 'rope', 'greased', 'galv', 'fins']
M = {n: i for i, n in enumerate(MATS)}

XF, XR = 50.0, -50.0        # axles
HUB = 15.0
RAIL_Y, RAIL_TOP, RAIL_D, RAIL_FL = 11.5, 25.0, 3.0, 1.5
CRANK = 20.0
BF = 42.4                    # front face of the block
UJ = (4.0, 0.0, 19.6)
COL_A = 40.0                 # steering column to the horizontal, S131 Fig. 4


def E(e, y, h):
    """Engine coordinates (behind the block front, left, above the crank line) to the car frame."""
    return (BF - e, y, CRANK + h)


def sides(g):
    for s in (1, -1):
        g.push(np.diag([1.0, s, 1.0, 1.0])); yield s; g.pop()


# ------------------------------------------------------------------ frame
def frame(g):
    x0, x1 = 51.6, -49.9
    t = 0.13
    d, f = RAIL_D, RAIL_FL
    for s in sides(g):
        # channel, web outside, flanges inward (section x is to the right of travel = -Y)
        sec = [(0, -d, .16), (f, -d, .02), (f, -d + t, .02), (t, -d + t, .07), (t, -t, .07), (f, -t, .02), (f, 0, .02), (0, 0, .16)]
        n = 9 if g.lod == 0 else 2
        g.add(g.sweep(sec, [(x, RAIL_Y, RAIL_TOP) for x in np.linspace(x1, x0, n)]), M['japan'], grime=.35)
        # front gusset and rivets
        g.add(g.plate([(0, 0), (6.2, 0, .3), (6.2, .9, .3), (.9, 5.2, .3), (0, 5.2, .3)], .12), M['japan'], T(48.4, RAIL_Y - .2, RAIL_TOP - .26) @ rot('z', 180))
        for x in (47.9, 46.0, 44.2, 42.8):
            g.add(g.rivet(.3), M['japan'], T(x, RAIL_Y - .75, RAIL_TOP))
        for x in (50.7, 49.4):
            g.add(g.rivet(.36), M['japan'], T(x, RAIL_Y - .75, RAIL_TOP))
            g.add(g.rivet(.36), M['japan'], T(x, RAIL_Y, RAIL_TOP - 1.0) @ rot('x', -90))
        # rear gusset
        g.add(g.plate([(0, 0), (5.6, 0, .3), (5.6, 1.0, .3), (1.0, 6.0, .3), (0, 6.0, .3)], .12), M['japan'], T(-50.2, RAIL_Y - .2, RAIL_TOP - .26) @ rot('z', -90) @ np.diag([1., 1, 1, 1]))
        for x in (-46.2, -47.6, -49.3):
            g.add(g.rivet(.36), M['japan'], T(x, RAIL_Y - .75, RAIL_TOP))
        for x in (-48.2, -49.4):
            g.add(g.rivet(.36), M['japan'], T(x, RAIL_Y, RAIL_TOP - 1.5) @ rot('x', -90))
        # holes in the web read as dark discs with a raised lip
        if g.lod < 2:
            for x in (30.5, 9.5, -8.0, -14.0, -30.0):
                g.add(g.ring(.3, .2, .02, .006), M['core'], T(x, RAIL_Y + .0, RAIL_TOP - 1.5) @ rot('x', -90))
    # cross members: inverted channels bent in the vertical plane
    def cross(x, pts, w, h, t):
        P = g.bend(pts, 4.0) if g.lod < 3 else np.array(pts, float)
        a = w / 2
        sec = [(-a, -h, .02), (-a, 0, .22), (a, 0, .22), (a, -h, .02), (a - t, -h, .02), (a - t, -t, .1), (-a + t, -t, .1), (-a + t, -h, .02)]
        g.add(g.sweep(sec, [(x, p[1], p[2]) for p in P], up=(0, 0, 1)), M['japan'], grime=.4)
    cross(XF, [(0, -11.35, 24.8), (0, -9.3, 24.5), (0, -4.6, 21.9), (0, 4.6, 21.9), (0, 9.3, 24.5), (0, 11.35, 24.8)], 2.7, 1.9, .17)
    cross(XR - 1.5, [(0, -16.6, 24.9), (0, -10.6, 25.2), (0, -5.2, 29.6), (0, 5.2, 29.6), (0, 10.6, 25.2), (0, 16.6, 24.9)], 2.7, 1.8, .17)
    for s in sides(g):      # flared ends of the long rear member with the body bolt hole
        g.add(g.plate([(-1.35, 0), (1.35, 0), (1.9, 3.6, .3), (1.9, 5.4, .5), (-1.9, 5.4, .5), (-1.9, 3.6, .3)], .17, holes=[(0, 4.2, .28)]), M['japan'], T(XR - 1.5, 11.6, 24.9))
    # frame number tag side: small bosses for the steering bracket and controls
    for x in (36.2, 33.4):
        g.add(g.bolt(.44, .2), M['steel'], T(x, RAIL_Y - .8, RAIL_TOP), grime=.6)


def brackets(g):
    """Fender and running-board brackets of op 1: forged arms riveted to the rail, with the foot for the board."""
    for s in sides(g):
        for x in (3.0, -21.0):
            g.add(g.plate([(-1.5, -1.0, .35), (1.5, -1.0, .35), (1.0, 1.0, .35), (-1.0, 1.0, .35)], .25), M['japan'], T(x, RAIL_Y, 23.6) @ rot('x', -90))
            for dx in (-.95, .95):
                g.add(g.rivet(.4), M['japan'], T(x + dx, RAIL_Y + .25, 24.0) @ rot('x', -90))
            P = g.bend([(x, RAIL_Y, 23.4), (x, 14.6, 23.2), (x, 21.6, 17.3), (x, 31.0, 16.3)], 3.5)
            k = np.linspace(0, 1, len(P)); g.add(g.tube(P, .42, scale=1.15 - .45 * k), M['japan'])
            g.add(g.boxab((x - .75, 21.3, 16.55), (x + .75, 23.2, 17.5), .2), M['japan'])
            g.add(g.cyl(.55, .95, .1), M['japan'], T(x, 22.1, 16.3))
            g.add(g.plate([(-.55, 0, .3), (.55, 0, .3), (.55, 1.4, .5), (-.55, 1.4, .5)], .2, holes=[(0, .8, .19)]), M['japan'], T(x, 30.2, 16.1))


# ------------------------------------------------------------------ springs
def leaf_spring(g, x, ye, ze, zc, leaves, w, t, step, eye_r):
    """Transverse spring, main leaf below with the eyes, shorter leaves on top, rebound clips."""
    def z(y): u = abs(y) / ye; return zc - (zc - ze) * (0.72 * u ** 1.75 + 0.28 * u ** 1.05)
    n = (17, 9, 5, 3)[g.lod]
    if g.lod == 3:
        ys = np.linspace(-ye, ye, 5); g.add(g.sweep([(-w / 2, 0), (w / 2, 0), (w / 2, leaves * t * .7), (-w / 2, leaves * t * .7)], [(x, y, z(y)) for y in ys]), M['japan']); return
    for k in range(leaves):
        L = ye * (1 - k * step) if k else ye
        ys = np.linspace(-L, L, 2 * n + 1)
        P = np.array([(x, y, z(y) + k * t * 1.02) for y in ys])
        c = min(.05, t * .2)
        g.add(g.sweep([(-w / 2, 0, c), (w / 2, 0, c), (w / 2, t, c), (-w / 2, t, c)], P), M['japan'], tone=.35 + .3 * ((k * 7) % 5) / 5, grime=.6)
    for s in (1, -1):
        g.add(g.ring(eye_r, eye_r * .5, w, .05, n=g.seg(eye_r)), M['japan'], T(x - w / 2, s * ye, ze + eye_r * .35) @ rot('y', 90))
        yc = s * ye * .62; zk = z(yc)
        sl = math.degrees(math.atan2(z(yc + .5) - z(yc - .5), 1.0))
        nk = sum(1 for k in range(leaves) if ye * (1 - k * step) > abs(yc) + .4)
        with g.push(T(x, yc, zk), rot('x', sl)):
            h = nk * t
            for a, b in (((-w / 2 - .16, -.4, -.14), (w / 2 + .16, .4, 0)), ((-w / 2 - .16, -.4, h), (w / 2 + .16, .4, h + .14)),
                         ((-w / 2 - .16, -.4, 0), (-w / 2 - .02, .4, h)), ((w / 2 + .02, -.4, 0), (w / 2 + .16, .4, h))):
                g.add(g.boxab(a, b, .04), M['japan'])
    return z


def springs(g):
    # front, straight over the axle, seated in the front cross member; two U clips
    leaf_spring(g, XF, 15.9, 16.4, 19.55, 7, 1.75, .235, .125, .5)
    for s in (1, -1):
        y = 2.6 * s
        g.add(g.tube(g.bend([(XF - 1.6, y, 22.6), (XF - 1.6, y, 19.2), (XF + 1.6, y, 19.2), (XF + 1.6, y, 22.6)], .5), .25), M['japan'])
        g.add(g.boxab((XF - 1.9, y - .55, 21.95), (XF + 1.9, y + .55, 22.15), .05), M['japan'])
        for dx in (-1.6, 1.6):
            g.add(g.bolt(.5, .3, castle=True, cotter=True), M['steel'], T(XF + dx, y, 22.15))
    leaf_spring(g, XR - 1.5, 23.0, 19.6, 27.2, 8, 2.1, .27, .118, .55)
    for s in (1, -1):
        y = 3.0 * s; x = XR - 1.5
        g.add(g.tube(g.bend([(x - 1.75, y, 30.3), (x - 1.75, y, 26.8), (x + 1.75, y, 26.8), (x + 1.75, y, 30.3)], .5), .27), M['japan'])
        g.add(g.boxab((x - 2.05, y - .6, 29.62), (x + 2.05, y + .6, 29.85), .05), M['japan'])
        for dx in (-1.75, 1.75):
            g.add(g.bolt(.54, .3, castle=True, cotter=True), M['steel'], T(x + dx, y, 29.85))


def shackle(g, x, w, a, b, oiler=True):
    """Pair of plates between the spring eye a and the perch eye b (y, z)."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); ang = math.degrees(math.atan2(d[1], d[0]))
    for s in (1, -1):
        with g.push(T(x + s * (w / 2 + .06), a[0], a[1]), rot('x', ang), rot('z', 90), rot('y', 90)):
            # local: x along the link after the turns
            pass
        with g.push(T(x + s * (w / 2 + .05), a[0], a[1]), rot('x', ang), rot('y', 90) if s > 0 else rot('y', -90)):
            o = [(-.42, -.1, .3), (.42, -.1, .3), (.42, L + .1, .3), (-.42, L + .1, .3)]
            o = [(px, py + (-.32 if i < 2 else .32), pr) for i, (px, py, pr) in enumerate(o)]
            g.add(g.plate(o, .2), M['japan'])
            for yy in (0, L):
                g.add(g.bolt(.42, .18, castle=s > 0, cotter=s > 0), M['steel'] if s > 0 else M['japan'], T(0, yy, .2))
    if oiler:
        for p in (a, b):
            g.add(g.lathe([(0, 0), (.13, 0), (.13, .22, .03), (.2, .24, .04), (.2, .5, .06), (0, .54)]), M['brass'], T(x - w / 2 - .62, p[0], p[1]) @ rot('y', -90))


# ------------------------------------------------------------------ front axle
def front_axle(g):
    lod = g.lod
    z0 = 13.55
    # I-beam: web and two flanges as one section, tips swelling into the yokes
    a, h, w = .62, .86, .16
    sec = [(-a, -h, .1), (a, -h, .1), (a, -h + .3, .1), (w, -h + .5, .18), (w, h - .5, .18), (a, h - .3, .1), (a, h, .1), (-a, h, .1), (-a, h - .3, .1), (-w, h - .5, .18), (-w, -h + .5, .18), (-a, -h + .3, .1)]
    pts = [(XF, -22.4, 15.0), (XF, -20.6, 14.35), (XF, -18.4, 13.8), (XF, -10, 13.55), (XF, 0, 13.45), (XF, 10, 13.55), (XF, 18.4, 13.8), (XF, 20.6, 14.35), (XF, 22.4, 15.0)]
    P = g.curve(pts, per=(5, 2, 1, 1)[lod]); k = np.abs(P[:, 1]) / 22.4
    g.add(g.sweep(sec, P, scale=1.0 - .1 * k ** 6), M['japan'], grime=.45)
    ys = np.array([24.0])
    def yoke(f):
        d = f.box((-1.0, 21.9, 12.55), (1.0, 23.0, 17.35), .3)
        d = smin(d, f.cyl((0, 24.0, 16.45), (0, 24.0, 17.6), .98, rnd=.12), .5)
        d = smin(d, f.cyl((0, 24.0, 12.35), (0, 24.0, 13.35), .98, rnd=.12), .5)
        d = smin(d, f.box((-.8, 22.4, 16.55), (.8, 24, 17.5), .15), .35)
        d = smin(d, f.box((-.8, 22.4, 12.45), (.8, 24, 13.25), .15), .35)
        d = smin(d, f.box((-.6, 20.2, 14.0), (.6, 22.6, 15.6), .2), .8)
        return d
    yk = casting('yoke', (-1.6, 19.6, 11.8), (1.6, 25.6, 18.2), .06, yoke, (2600, 700, 160, 60), inspect.getsource(yoke))[lod]
    def spindle(f):
        d = f.cyl((0, 24.0, 13.5), (0, 24.0, 16.3), .8, rnd=.1)
        d = smin(d, f.cyl((0, 24.3, 15.0), (0, 26.0, 15.0), .95, .72, rnd=.1), .5)
        d = smin(d, f.capsule((-.3, 24.0, 14.1), (-3.0, 23.7, 13.7), .52, .42), .5)
        d = smin(d, f.capsule((-3.0, 23.7, 13.7), (-5.6, 22.9, 13.55), .42, .4), .3)
        d = smin(d, f.cyl((-5.8, 22.85, 13.1), (-5.8, 22.85, 14.0), .62, rnd=.1), .25)
        return d
    sp = casting('spindle', (-7.0, 21.8, 12.6), (1.4, 26.6, 17.0), .07, spindle, (3200, 800, 200, 60), inspect.getsource(spindle))[lod]
    def perch(f):
        d = f.cyl((0, 17.15, 12.1), (0, 17.15, 14.9), .82, rnd=.12)          # boss of the beam
        d = smin(d, f.cyl((0, 17.15, 14.8), (0, 17.15, 15.5), .6, rnd=.05), .2)
        d = smin(d, f.cyl((-.8, 17.6, 16.0), (.8, 17.6, 16.0), .62, rnd=.08), .4)
        return d
    pe = casting('perch', (-1.4, 15.6, 11.6), (1.4, 18.9, 17.0), .06, perch, (1500, 420, 120, 40), inspect.getsource(perch))[lod]
    for s in sides(g):
        g.add(yk, M['japan'], T(XF, 0, 0)); g.add(sp, M['japan'], T(XF, 0, 0)); g.add(pe, M['japan'], T(XF, 0, 0))
        # king bolt: oiler above, castle nut below; stub of the spindle until the wheel hides it
        g.add(g.hex(1.0, .45), M['steel'], T(XF, 24.0, 17.6))
        g.add(g.lathe([(0, 0), (.16, 0), (.16, .2, .03), (.24, .22, .05), (.24, .55, .08), (0, .6)]), M['brass'], T(XF, 24.0, 18.05))
        g.add(g.bolt(.62, .25, castle=True, cotter=True), M['steel'], T(XF, 24.0, 12.35) @ rot('x', 180))
        g.add(g.bolt(.66, .3, castle=True, cotter=True), M['steel'], T(XF, 17.15, 12.1) @ rot('x', 180))
        g.add(g.lathe([(0, 0), (.95, 0, .05), (.95, .5, .1), (.72, .75, .1), (.62, 2.9, .05), (.48, 3.0, .03), (.48, 4.4, .06), (0, 4.4)]), M['steel'], T(XF, 26.0, 15.0) @ rot('x', -90), grime=.6)
        shackle(g, XF, 1.75, (15.9, 16.57), (17.6, 16.0))
        # radius rod: forged eye over the axle, rod to the ball
        g.add(g.ring(.75, .36, .4, .06), M['japan'], T(XF, 17.15, 14.95))
        g.add(g.tube(g.curve([(XF - .6, 17.0, 15.15), (XF - 3.0, 15.6, 15.1), (XF - 13, 8.9, 14.9), (24.6, .75, 14.55), (23.6, 0.0, 14.5)], per=(6, 2, 1, 1)[lod]), .46, scale=None), M['japan'])
    g.add(g.sphere(.8), M['steel'], T(23.4, 0, 14.5), grime=.8)
    # tie rod behind the axle with its yokes, and the drag link from the left to the right spindle arm
    g.add(g.tube([(XF - 5.8, -21.4, 13.55), (XF - 5.8, 21.4, 13.55)], .36), M['japan'])
    for s in sides(g):
        g.add(g.boxab((XF - 6.35, 21.2, 13.0), (XF - 5.25, 23.4, 13.12), .04), M['japan']); g.add(g.boxab((XF - 6.35, 21.2, 13.98), (XF - 5.25, 23.4, 14.1), .04), M['japan'])
        g.add(g.cyl(.52, 1.2, .08), M['japan'], T(XF - 5.8, 20.3, 13.55) @ rot('x', -90))
        g.add(g.bolt(.42, .2, castle=True, cotter=True), M['steel'], T(XF - 5.8, 22.85, 14.1))
        g.add(g.hex(.62, .3), M['japan'], T(XF - 5.8, 22.85, 13.0) @ rot('x', 180))
    b = (-.4 + math.cos(math.radians(COL_A)) * 49.8 + 2.6, 7.4, 16.9); e2 = (XF - 7.4, -20.6, 14.1)
    g.add(g.sphere(.62), M['steel'], T(*b), grime=.8); g.add(g.tube([b, e2], .34), M['japan'])
    d = norm(np.array(e2) - np.array(b))
    for p, q in ((b, d), (e2, -d)): g.add(g.cyl(.85, 1.7, .15), M['japan'], T(*(np.array(p) - q * .85)) @ align(q))


# ------------------------------------------------------------------ rear axle
def rear_axle(g):
    lod = g.lod
    def half(f):                         # left half of the housing: bell, tube, flange
        d = f.cyl((0, 5.2, 0), (0, 25.6, 0), 1.45, 1.28, rnd=.1)
        d = smin(d, f.ellipsoid((0, .4, 0), (4.6, 4.4, 4.6)), 3.0)
        d = smax(d, f.half((0, -1, 0), -.03), .12)                      # split plane
        fl = f.cyl((0, .03, 0), (0, .42, 0), 5.05, rnd=.1); d = smin(d, fl, .18)
        for i in range(7):                                              # bolt bosses round the flange
            a = math.radians(-102 + 34 * i + 90); c = (4.75 * math.cos(a), 4.75 * math.sin(a))
            d = smin(d, f.cyl((c[0], .03, c[1]), (c[0], .85, c[1]), .42, rnd=.08), .25)
        d = smin(d, f.cyl((0, 21.9, 0), (0, 25.6, 0), 1.62, rnd=.12), .25)
        d = smin(d, f.cyl((0, 25.2, 0), (0, 25.75, 0), 3.0, rnd=.1), .4)
        d = smin(d, f.cyl((-1.5, 23.5, 1.2), (-1.5, 24.4, 3.4), .85, .7, rnd=.1), .7)    # spring perch
        d = smin(d, f.cyl((-2.4, 24.3, 3.55), (-.55, 24.3, 3.55), .72, rnd=.1), .3)
        d = smin(d, f.box((1.2, 24.0, -.8), (3.3, 25.7, .8), .25), .5)                    # radius rod lug
        return d
    ho = casting('rearhouse', (-6, -.4, -6), (6, 26.6, 6), .115, half, (15000, 3400, 760, 170), inspect.getsource(half))[lod]
    for s in sides(g):
        g.add(ho, M['japan'], T(XR, 0, HUB), grime=.55)
        for i in range(7):
            a = math.radians(-102 + 34 * i + 90)
            g.add(g.bolt(.36, .16, castle=s < 0, cotter=s < 0), M['japan'] if s > 0 else M['steel'], T(XR + 4.75 * math.cos(a), .85, HUB + 4.75 * math.sin(a)) @ rot('x', -90))
        # rivets that hold the flared axle tube to the cast centre
        for i in range(12):
            a = math.radians(30 * i + 15)
            r = 2.35
            g.add(g.rivet(.26), M['japan'], T(XR, 5.4, HUB) @ rot('y', math.degrees(a)) @ T(0, 0, r) @ rot('x', -32))
        # backing plate and the inside of the brake: shoes, spring, cam
        g.add(g.lathe([(0, 0), (4.05, 0, .05), (4.05, .13, .05), (0, .13)]), M['japan'], T(XR, 25.75, HUB) @ rot('x', -90))
        for a in (0, 180):
            pts = [(3.55 * math.cos(math.radians(a + t)), 3.55 * math.sin(math.radians(a + t))) for t in np.linspace(14, 166, (12, 7, 4, 3)[lod])]
            g.add(g.sweep([(-.16, -.4, .05), (.16, -.4, .05), (.16, .4, .05), (-.16, .4, .05)], [(XR + p[0], 26.4, HUB + p[1]) for p in pts], up=(0, 1, 0)), M['iron'], grime=.7)
        g.add(g.helix(.16, .1, 16, .035), M['steel'], T(XR - 1.0, 26.4, HUB + 2.2) @ rot('y', 90))
        # shaft end with taper, key and thread for the wheel
        g.add(g.lathe([(0, 0), (.62, 0, .03), (.62, .6, .03), (.4, 2.75, .02), (.36, 2.8, .02), (.36, 3.6, .05), (0, 3.6)]), M['steel'], T(XR, 25.9, HUB) @ rot('x', -90), grime=.6)
        shackle(g, XR - 1.5, 2.1, (23.0, 19.75), (24.3, HUB + 3.55))
        # radius rod to the front of the torque tube, brake lever and cam shaft
        g.add(g.tube(g.curve([(XR + 2.8, 24.7, HUB), (XR + 4.6, 24.0, HUB + .1), (XR + 25, 13.6, 17.0), (-.6, 2.35, 18.95), (1.1, 2.05, 19.1)], per=(5, 2, 1, 1)[lod]), .44), M['japan'])
        g.add(g.bolt(.5, .3, castle=True, cotter=True), M['steel'], T(1.5, 2.02, 19.15) @ align((1, 0, .1)))
        g.add(g.cyl(.42, 2.0, .06), M['steel'], T(XR + 3.3, 23.7, HUB + 1.6) @ rot('x', -90))
        g.add(g.plate([(-.45, -.45, .4), (.45, -.45, .4), (.36, 2.5, .3), (-.36, 2.5, .3)], .32), M['japan'], T(XR + 3.3, 23.6, HUB + 1.6) @ rot('x', 90))
        g.add(g.boxab((XR + 24.4, 13.4, 16.1), (XR + 25.6, 16.6, 16.4), .1), M['japan'])
    # pinion housing (spool), its studs, torque tube, ball
    ax = norm(np.array(UJ) - np.array([XR, 0, HUB])); A = T(XR, 0, HUB) @ align(ax, up=(0, 1, 0))
    with g.push(A):
        n = None
        g.add(g.lathe([(2.6, 3.6), (2.6, 4.15, .08), (2.15, 4.3, .2), (1.55, 5.0, .4), (1.5, 7.4, .4), (1.95, 8.2, .15), (1.95, 8.6, .06), (1.35, 8.62, .08), (1.18, 9.6, .3), (1.05, 10.6, .3), (1.05, 50.6), (1.2, 50.8, .1), (1.55, 51.0, .1), (1.55, 51.7, .1), (1.3, 51.9, .1), (1.3, 52.6, .1)]), M['japan'])
        for i in range(6):
            g.add(g.cyl(.2, 4.4, .02, n=6 if lod else None), M['japan'], rot('z', 60 * i + 30) @ T(1.72, 0, 4.1))
            g.add(g.bolt(.36, .2, castle=True), M['steel'], rot('z', 60 * i + 30) @ T(1.72, 0, 8.6))
            g.add(g.boxab((1.5, -.09, 4.3), (1.9, .09, 8.2), .03), M['japan'], rot('z', 60 * i))
        g.add(g.boxab((-2.75, -.5, 51.0), (2.75, .5, 51.5), .2), M['japan'], rot('z', 0))
        g.add(g.lathe([(1.25, 52.5), (1.75, 53.0, .4), (1.95, 53.9, .5), (1.75, 54.8, .5), (1.2, 55.3, .1), (0, 55.3)]), M['steel'], grime=.7)      # ball and joint knuckle
        g.add(g.boxab((-.55, -.55, 55.2), (.55, .55, 56.6), .08), M['steel'])
        # grease cup at the front bushing
        g.add(g.lathe([(0, 0), (.3, 0), (.3, .3, .05), (.55, .32, .08), (.55, .95, .15), (0, 1.0)]), M['brass'], T(0, 0, 49) @ rot('y', 90) @ T(0, 0, 1.0))


# ------------------------------------------------------------------ irons, truss rods, hand lever
def front_guards(g):
    lod = g.lod
    for s in sides(g):
        # combined fender iron and lamp bracket at the front corner
        g.add(g.boxab((XF - 1.3, 11.55, 23.0), (XF + 1.4, 11.95, 24.9), .12), M['japan'])
        for dx in (-.8, .9): g.add(g.bolt(.42, .15), M['steel'], T(XF + dx, 11.95, 24.0) @ rot('x', -90))
        g.add(g.tube(g.bend([(XF, 11.9, 24.0), (XF, 14.4, 24.9), (XF + .4, 23.6, 34.0), (XF + .6, 27.2, 34.1)], 1.6), .38, scale=None), M['japan'])
        g.add(g.tube(g.bend([(XF + 1.5, 10.8, 33.2), (XF + 1.5, 10.8, 27.3), (XF + 1.5, 17.6, 27.3), (XF + 1.5, 17.6, 33.2)], 2.6), .32), M['japan'])
        for y in (10.8, 17.6):
            g.add(g.cyl(.44, .22, .05), M['japan'], T(XF + 1.5, y, 31.6))
        g.add(g.tube([(XF + 1.4, 14.3, 27.25), (XF + .3, 14.4, 25.0)], .4), M['japan'])
    # truss rods across the car between the running-board brackets
    for x in (3.0, -21.0):
        g.add(g.tube(g.bend([(x + .9, -22.4, 17.0), (x + .9, -10, 15.2), (x + .9, 10, 15.2), (x + .9, 22.4, 17.0)], 9), .19), M['japan'])
        for s in sides(g): g.add(g.bolt(.36, .25), M['steel'], T(x + .9, 22.35, 17.0) @ rot('x', -90))
    # control rock shaft, hand lever with its quadrant on the left, brake rods
    X = 6.5; Z = 20.6
    g.add(g.tube([(X, -13.2, Z), (X, 13.6, Z)], .42), M['japan'])
    for s in sides(g):
        g.add(g.boxab((X - .8, 11.0, 21.8), (X + .8, 11.5, 22.0), .05), M['japan'])
        g.add(g.ring(.72, .4, .7, .06), M['japan'], T(X, 11.2, Z) @ rot('x', -90)); g.add(g.boxab((X - .7, 11.2, Z + .4), (X + .7, 11.9, 22.0), .1), M['japan'])
        g.add(g.plate([(-.42, .4, .3), (.42, .4, .3), (.34, -3.0, .3), (-.34, -3.0, .3)], .3), M['japan'], T(X, 13.2, Z) @ rot('x', 90))
        g.add(g.tube(g.curve([(X, 13.05, 17.9), (X - 26, 16.0, 17.1), (XR + 3.4, 23.45, 18.7)], per=(4, 2, 1, 1)[lod]), .16), M['japan'])
        g.add(g.boxab((X - 1.1, 12.7, 17.6), (X + .35, 13.4, 18.2), .1), M['japan'])
        g.add(g.boxab((XR + 3.0, 23.1, 18.35), (XR + 4.4, 23.8, 19.0), .1), M['japan'])
    y = 12.9
    P = g.curve([(X, y + .4, Z), (X, y + .6, 27.0), (X - .6, y + 1.6, 34.0), (X - 1.4, y + 2.4, 41.0)], per=(4, 2, 1, 1)[lod])
    g.add(g.sweep([(-.2, -.5, .12), (.2, -.5, .12), (.2, .5, .12), (-.2, .5, .12)], P, up=(1, 0, 0), scale=1.15 - .3 * np.linspace(0, 1, len(P))), M['japan'])
    g.add(g.tube(g.curve([(X - 1.4, y + 2.4, 40.6), (X - 1.9, y + 2.5, 43.5), (X - 2.6, y + 2.55, 45.6)], per=(4, 2, 1, 1)[lod]), .36), M['japan'], tone=.6, grime=.7)
    g.add(g.tube(g.curve([(X - 2.3, y + 2.4, 40.4), (X - 3.0, y + 2.45, 42.6), (X - 4.0, y + 2.5, 44.6)], per=(4, 2, 1, 1)[lod]), .19), M['steel'])
    g.add(g.tube([(X - 2.3, y + 2.4, 40.4), (X - 1.0, y + .75, 28.2)], .11), M['steel'])
    arc = [(X + 5.2 * math.cos(math.radians(t)) - 1, 0, 23.2 + 5.2 * math.sin(math.radians(t))) for t in np.linspace(28, 152, (15, 8, 5, 3)[lod])]
    g.add(g.sweep([(-.13, -.42, .03), (.13, -.42, .03), (.13, .42, .03), (-.13, .42, .03)], [(p[0], y - .15, p[2]) for p in arc], up=(0, 0, 1), fixed_up=True), M['japan'])
    if lod == 0:
        for t in np.linspace(62, 146, 22):
            c, sn = math.cos(math.radians(t)), math.sin(math.radians(t))
            g.add(g.boxab((-.12, -.13, -.16), (.12, .13, .16), .02), M['steel'], T(X - 1 + 5.65 * c, y - .15, 23.2 + 5.65 * sn) @ rot('y', 90 - t))
    for t in (28, 152):
        c, sn = math.cos(math.radians(t)), math.sin(math.radians(t))
        g.add(g.tube(g.bend([(X - 1 + 5.2 * c, y - .15, 23.2 + 5.2 * sn), (X - 1 + 5.6 * c, y - .3, 24.4), (X - 1 + 5.6 * c, 11.8, 23.6)], .5), .28), M['japan'])
        g.add(g.bolt(.4, .15), M['steel'], T(X - 1 + 5.6 * c, 11.95, 23.6) @ rot('x', -90))


# ------------------------------------------------------------------ gasoline tank
def tank(g):
    X, Zc, R, L = -9.0, 31.3, 5.2, 14.5
    with g.push(T(X, 0, Zc), rot('x', -90)):         # local z = +Y (left)
        prof = [(0, -L + .5), (R - .55, -L + .5, .2), (R - .28, -L + .42, .1), (R - .12, -L + .02, .06), (R + .12, -L, .08), (R + .14, -L + .5, .06), (R, -L + .62, .03)]
        for z in (-L + 2.0, -4.9, 4.9, L - 2.0):
            prof += [(R, z - .32, .06), (R + .1, z - .16, .06), (R + .1, z + .16, .06), (R, z + .32, .06)] if g.lod < 2 else []
        prof += [(R, L - .62, .03), (R + .14, L - .5, .06), (R + .12, L, .08), (R - .12, L - .02, .06), (R - .28, L - .42, .1), (R - .55, L - .5, .2), (0, L - .5)]
        g.add(g.lathe(prof, n=(72, 28, 14, 8)[g.lod]), M['terne'], grime=.55)
        g.add(g.boxab((-.42, -R - .07, -L + .6), (.42, -R + .05, L - .6), .03), M['terne'], rot('z', 62), tone=.7)     # soldered lap seam
        if g.lod == 0:
            for z in np.linspace(-L + 1.1, L - 1.1, 24): g.add(g.rivet(.13), M['terne'], rot('z', 62) @ T(0, -R - .07, z) @ rot('x', 90), tone=.8)
    # filler neck and vented cap (right), sediment bulb and cock below
    g.add(g.lathe([(1.25, 0), (1.25, .5, .05), (1.05, .55, .05), (1.05, .8), (1.32, .8, .04), (1.32, 1.25, .12), (.45, 1.42, .1), (.38, 1.8, .1), (0, 1.84)]), M['brass'], T(X, -8.6, Zc + R - .12), grime=.4)
    g.add(g.boxab((-.95, -.14, 0), (.95, .14, .42), .08), M['brass'], T(X, -8.6, Zc + R + 1.25))
    g.add(g.lathe([(0, 0), (.4, 0, .05), (.62, .3, .15), (.62, 1.4, .1), (.42, 1.6, .05), (.42, 2.6)]), M['brass'], T(X, -4.0, Zc - R - 2.3))
    g.add(g.cyl(.2, 1.2), M['brass'], T(X, -4.0, Zc - R - 1.5) @ rot('y', 90)); g.add(g.boxab((X + 1.1, -4.6, Zc - R - 1.65), (X + 1.25, -3.4, Zc - R - 1.35), .05), M['brass'])


def tank_fit(g):
    """Brackets, straps and feed pipe: on the car only, not on a loose tank."""
    X, Zc, R, L = -9.0, 31.3, 5.2, 14.5
    # brackets on the rails: cast saddles with a steel strap over the tank
    for s in sides(g):
        for x in (X - 3.6, X + 3.6):
            g.add(g.boxab((x - .9, 10.0, RAIL_TOP), (x + .9, 11.8, RAIL_TOP + .35), .08), M['japan'])
            sx = 1 if x > X else -1
            g.add(g.plate([(-.8, 0), (.8, 0), (.55, 2.4, .2), (-.3, 2.6, .2)], .5), M['japan'], T(x, 11.2, RAIL_TOP + .3) @ rot('x', 90) @ np.diag([-sx, 1., 1, 1]))
            g.add(g.bolt(.38, .15), M['steel'], T(x + sx * .5, 11.2, RAIL_TOP + .35))
        st = [(X + (R + .22) * math.cos(math.radians(t)), 10.95, Zc + (R + .22) * math.sin(math.radians(t))) for t in np.linspace(-46, 226, (30, 14, 8, 5)[g.lod])]
        g.add(g.sweep([(-.5, -.04), (.5, -.04), (.5, .04), (-.5, .04)], st, up=(0, 1, 0), roll=[90] * len(st)), M['terne'], tone=.3)
    # feed pipe along the right rail to the carburettor
    g.add(g.tube(g.curve([(X, -4.0, Zc - R - 2.2), (X + 1, -5.5, 22.6), (X + 5, -9.4, 22.2), (10, -9.8, 22.4), (17, -9.9, 21.4), (22.5, -9.0, 20.6), (27.2, -8.0, 20.8)], per=(7, 3, 2, 1)[g.lod]), .14), M['copper'], grime=.5)


# ------------------------------------------------------------------ power plant
def block_field(f):
    # coordinates e (x), y, h (z)
    d = f.poly([(3.05, 4.6), (3.05, 11.45), (-5.35, 11.45), (-5.5, 11.2), (-5.5, 4.2), (-4.2, 2.6), (-3.9, .3), (4.0, .3), (4.0, 2.4), (3.6, 4.0)], 'x', .05, 19.95, .22)
    # barrel of the crankcase half and the four cylinder swellings on the left
    d = smin(d, smax(f.cyl((.1, 0, 0), (19.9, 0, 0), 4.35, rnd=.1), f.half((0, 0, -1), 0), .1), .6)
    for e in (2.9, 7.3, 12.7, 17.1):
        d = smin(d, f.cyl((e, 1.1, 4.8), (e, 1.1, 11.2), 2.35, rnd=.2), .5)
    # flange to the pan with bolt pads
    d = smin(d, f.box((0, -4.9, 0), (20, 4.9, .42), .08), .3)
    for e in (1.2, 5.6, 10, 14.4, 18.8):
        for s in (1, -1): d = smin(d, f.cyl((e, 4.35 * s, .1), (e, 4.35 * s, .95), .55, rnd=.08), .3)
    # deck flange below the head
    d = smin(d, f.box((0, -5.5, 10.95), (20, 3.2, 11.5), .06), .2)
    # recesses of the two valve chambers on the right (doors lie in them)
    for a, b in ((.95, 9.2), (10.8, 19.05)): d = smax(d, -f.box((a, -6.2, 5.0), (b, -5.22, 8.9), .08), .1)
    # port bosses for the manifolds
    for e in (2.1, 5.35, 9.0, 11.0, 14.65, 17.9): d = smin(d, f.cyl((e, -5.2, 9.95), (e, -5.95, 9.95), .98, rnd=.06), .35)
    # water inlet boss on the left, freeze plugs, front and rear faces
    d = smin(d, f.box((8.3, 2.8, 5.6), (11.7, 3.75, 7.8), .2), .35)
    d = smin(d, f.box((-.02, -5.6, .2), (.65, 3.6, 11.2), .08), .2)
    d = smin(d, f.box((19.2, -6.0, 0), (20.1, 6.0, 6.0), .3), .5)
    return d


def head_bolts():
    out = []
    for e in (1.1, 6.0, 10.0, 14.0, 18.9):
        top = 14.42 - .05 * max(0, e - 3)
        for y in (2.2, -1.0 if e not in (1.1, 18.9) else -1.2, -4.75):
            out.append((e, y, 13.55 if y < -4 else top - (.35 if y > 2 else 0)))
    return out


def head_field(f):
    top = f.poly([(0, 11.55), (0, 14.35), (3, 14.4), (20, 13.55), (20, 11.55)], 'y', -5.45, 3.15, .3)
    # chamfered left side
    d = smax(top, f.half((0, 1, .9), (2.55 + .9 * 14.2) / math.hypot(1, .9)), .4)
    d = smax(d, f.half((0, -1, 1.3), (5.0 + 1.3 * 13.6) / math.hypot(1, 1.3)), .4)
    d = smin(d, f.box((0, -5.45, 11.55), (20, 3.15, 12.35), .1), .25)
    for e, y, z in head_bolts(): d = smin(d, f.cyl((e, y, 11.6), (e, y, z), .62, rnd=.06), .3)
    for e in (2.9, 7.3, 12.7, 17.1):
        d = smin(d, f.cyl((e, -2.9, 12), (e, -2.9, 13.95), 1.05, rnd=.08), .35)
        d = smax(d, -f.cyl((e, -2.9, 13.75), (e, -2.9, 14.6), .72, rnd=.02), .06)
    d = smin(d, f.box((-.1, -1.5, 13.0), (2.3, 1.5, 14.75), .2), .4)
    return d


def hog_field(f):
    # flywheel drum of the cover (upper half) and the tapered gear case with its sloping door face
    dr = f.cyl((20.1, 0, 0), (27.6, 0, 0), 9.45, rnd=.9)
    dr = smin(dr, f.box((20.3, -8.6, 0), (27.3, 8.6, 5.5), 1.2), 1.0)
    dr = smax(dr, f.half((0, 0, 1), 9.35), .7)
    tp = f.poly([(26.5, -.5), (26.5, 8.9), (27.6, 8.75), (35.6, 4.7), (36.4, 3.2), (36.4, -.5)], 'y', -8, 8, .25)
    n = norm((3.0, 9.4, 0)); 
    for s in (1, -1): tp = smax(tp, f.half((3.05, 9.4 * s, 0), (3.05 * 27 + 9.4 * 6.15) / math.hypot(3.05, 9.4)), .9)
    d = smin(dr, tp, 1.1)
    d = smin(d, f.cyl((35.2, 0, 0), (36.75, 0, 0), 3.45, rnd=.12), .5)
    # door frame, raised
    c, s = math.cos(math.radians(-26.9)), math.sin(math.radians(-26.9))
    # flange at the split with bolt pads
    d = smin(d, f.poly([(20.1, 9.75), (27.9, 9.75), (28.8, 7.1), (35.4, 4.25), (36.7, 4.2), (36.7, -4.2), (35.4, -4.25), (28.8, -7.1), (27.9, -9.75), (20.1, -9.75)], 'z', 0, .45, .08), .35)
    for e, y in ((21.2, 9.2), (26.9, 9.2), (30.2, 5.95), (33.8, 4.4)):
        for q in (1, -1): d = smin(d, f.cyl((e, y * q, .1), (e, y * q, 1.0), .5, rnd=.08), .3)
    # bosses of the three pedal shafts and the clutch lever shaft
    for e, h in ((29.4, 5.4), (31.4, 4.5), (33.2, 3.4)):
        d = smin(d, f.cyl((e, -5.9 + (e - 29) * .35, h), (e, 6.1 - (e - 29) * .35, h), .82, rnd=.1), .4)
    d = smin(d, f.cyl((23.9, -1.4, 8.8), (23.9, -1.4, 9.95), .85, rnd=.08), .3)     # magneto contact seat
    return smax(d, f.half((0, 0, -1), 0), .05)


def pan_field(f):
    # pressed-steel crankcase: trough under the block, bowl of the flywheel, tapered tail, long nose
    d = f.poly([(4.35, .1), (4.2, -1.8), (3.2, -3.55), (-3.2, -3.55), (-4.2, -1.8), (-4.35, .1)], 'x', -1.2, 21, .5)
    d = smin(d, smax(f.cyl((20.4, 0, 0), (27.3, 0, 0), 9.4, rnd=1.1), f.half((0, 0, 1), 0), .1), .9)
    tail = f.cyl((26.6, 0, .2), (36.6, 0, -.1), 8.3, 3.35, rnd=.2); d = smin(d, tail, 1.0)
    d = smin(d, f.poly([(-8.2, .1), (-8.2, -1.2), (-6, -1.5), (-1, -3.5), (1.5, -3.5), (1.5, .1)], 'y', -1.35, 1.35, .5), .9)
    d = smin(d, f.poly([(-1.4, 4.2), (-7.5, 1.35), (-7.5, -1.35), (-1.4, -4.2)], 'z', -1.6, .1, .3), .8)
    d = smax(d, f.half((0, 0, 1), 0), .05)
    d = smin(d, f.poly([(-7.6, 1.4), (-1.2, 4.9), (19.6, 4.9), (20.2, 9.75), (27.9, 9.75), (28.8, 7.1), (35.4, 4.25), (36.7, 4.2), (36.7, -4.2), (35.4, -4.25), (28.8, -7.1), (27.9, -9.75), (20.2, -9.75), (19.6, -4.9), (-1.2, -4.9), (-7.6, -1.4)], 'z', -.13, 0, .04), .25)
    # three dips below the rods, stiffening beads
    for e in (5.2, 9.9, 14.8): d = smin(d, f.ellipsoid((e, 0, -3.6), (1.7, 1.9, .85)), .5)
    d = smin(d, f.box((1.6, -3.1, -3.95), (18.2, 3.1, -3.6), .1), .12)
    return d


def exhaust_field(f):
    y = -7.15
    d = f.pipe([(2.1, y - .1, 10.3), (3.0, y, 11.5), (5.0, y, 11.95), (17.0, y, 12.0), (19.4, y, 11.4), (21.6, y - .1, 9.5), (22.3, y - .1, 8.8)], [.95, 1.0, 1.05, 1.12, 1.15, 1.18, 1.2])
    d = smin(d, f.capsule((2.1, -6.0, 9.95), (2.1, y, 10.2), .98), .4)
    for e in (9.0, 11.0): d = smin(d, f.pipe([(e, -6.0, 9.95), (e + (.3 if e < 10 else -.3), y + .2, 10.3), (10, y, 11.6)], .95), .5)
    d = smin(d, f.pipe([(17.9, -6.0, 9.95), (17.9, y + .1, 10.3), (18.2, y, 11.4)], .98), .5)
    d = smin(d, f.cyl((22.0, y - .1, 9.1), (22.75, y - .1, 8.35), 1.42, rnd=.1), .2)
    return d


def intake_field(f):
    y = -7.05
    d = f.pipe([(5.35, -6.0, 9.95), (5.35, y + .1, 9.7), (6.4, y, 8.75), (8.2, y, 8.45), (10.0, y, 8.3)], [.9, .88, .82, .8, .8])
    d = smin(d, f.pipe([(14.65, -6.0, 9.95), (14.65, y + .1, 9.7), (13.6, y, 8.75), (11.8, y, 8.45), (10.0, y, 8.3)], [.9, .88, .82, .8, .8]), .4)
    d = smin(d, f.pipe([(10.0, y, 8.3), (10.0, y, 6.2), (10.3, y, 5.0), (11.1, y, 4.35), (11.9, y, 4.25)], [.86, .82, .8, .78, .78]), .6)
    d = smin(d, f.box((11.65, y - 1.35, 3.6), (11.95, y + 1.35, 4.9), .1), .15)
    return d


def front_field(f):
    # aluminium cover over the timing gears with the oil filler and the seat of the commutator
    d = f.poly([(3.0, .2), (3.0, 5.0), (1.6, 7.4), (-1.0, 8.3), (-4.6, 8.0), (-5.6, 6.4), (-5.6, 2.2), (-3.4, .2)], 'x', -1.75, 0, .4)
    d = smin(d, f.poly([(3.4, .1), (3.4, 5.3), (1.8, 7.9), (-1.0, 8.8), (-4.9, 8.5), (-6.0, 6.6), (-6.0, 1.9), (-3.8, .1)], 'x', -.45, 0, .1), .2)
    d = smin(d, f.cyl((-2.6, -3.15, 4.2), (-.5, -3.15, 4.2), 1.95, rnd=.12), .5)
    d = smin(d, f.cyl((-2.4, 0, .1), (-.5, 0, .1), 1.5, rnd=.12), .5)
    d = smin(d, f.pipe([(-.9, -4.6, 6.6), (-1.5, -5.4, 8.0), (-1.5, -5.6, 8.9)], [1.05, 1.1, 1.12]), .6)
    d = smin(d, f.box((-1.7, -.7, 7.6), (-.3, .7, 9.4), .15), .4)
    return d


CAST = {
    'block': (block_field, (-.6, -7, -.3), (20.8, 6.6, 12.1), .1, (30000, 6000, 1100, 180), 'iron'),
    'head': (head_field, (-.6, -6.1, 11.2), (20.6, 3.9, 15.2), .085, (17000, 3600, 700, 110), 'iron'),
    'hog': (hog_field, (19.6, -10.4, -.4), (37.3, 10.4, 10.5), .11, (21000, 4600, 900, 170), 'aluminium'),
    'pan': (pan_field, (-8.9, -10.4, -10.2), (37.3, 10.4, .5), .15, (24000, 5200, 1000, 200), 'japan'),
    'exhaust': (exhaust_field, (.6, -9.2, 7.0), (24.0, -5.6, 13.6), .075, (13000, 3000, 560, 110), 'iron'),
    'intake': (intake_field, (3.9, -8.8, 3.1), (16.1, -5.6, 11.2), .06, (9000, 2100, 420, 80), 'aluminium'),
    'front': (front_field, (-3.1, -7.3, -.4), (.6, 4.2, 10.4), .06, (11000, 2600, 480, 90), 'aluminium'),
}


def motor(g):
    lod = g.lod
    EM = np.eye(4); EM[:3, :3] = np.array([[-1, 0, 0], [0, 1, 0], [0, 0, 1.0]]); EM[:3, 3] = (BF, 0, CRANK)
    for n, (fn, lo, hi, res, tris, mat) in CAST.items():
        g.add(casting(n, lo, hi, res, fn, tris, inspect.getsource(fn) + (inspect.getsource(head_bolts) if n == 'head' else ''))[lod], M[mat], EM, grime=.55)
    with g.push(EM):
        # head: fifteen bolts, four plugs with porcelains
        for e, y, z in head_bolts():
            g.add(g.bolt(.44, 0), M['steel'], T(e, y, z), tone=.3 + .4 * ((e * 3 + y) % 1), grime=.7)
        for i, e in enumerate((2.9, 7.3, 12.7, 17.1)):
            with g.push(T(e, -2.9, 13.72)):
                g.add(g.hex(1.12, .55), M['steel'])
                g.add(g.lathe([(0, .5), (.46, .55), (.46, .85, .06), (.3, .92, .04), (.3, 1.15), (.38, 1.15, .06), (.33, 1.9, .06), (.2, 2.25, .1), (.2, 2.4)]), M['porcelain'])
                g.add(g.lathe([(.1, 2.35), (.1, 2.75), (.24, 2.75, .04), (.24, 2.95, .04), (0, 2.95)]), M['brass'])
        # water outlet, its two bolts, hose and clips to the radiator
        g.add(g.sweep(g.circle(1.18, (28, 12, 8, 5)[lod]), g.curve([(1.0, 0, 14.5), (.5, 0, 15.3), (-.5, 0, 16.25), (-1.6, 0, 17.2)], per=(5, 2, 1, 1)[lod]), fixed_up=False), M['iron'], grime=.4)
        g.add(g.plate([(-1.35, -2.0, .5), (1.35, -2.0, .5), (1.35, 2.0, .5), (-1.35, 2.0, .5)], .4), M['iron'], T(1.1, 0, 14.6))
        for y in (1.55, -1.55): g.add(g.bolt(.42, .1), M['steel'], T(1.1, y, 15.0))
        # water inlet elbow on the left and the lower pipe
        g.add(g.plate([(-1.5, -.95, .4), (1.5, -.95, .4), (1.5, .95, .4), (-1.5, .95, .4)], .35), M['iron'], T(10, 3.72, 6.7) @ rot('x', -90))
        for q in (-1.05, 1.05): g.add(g.bolt(.4, .1), M['steel'], T(10 + q, 4.07, 6.7) @ rot('x', -90))
        g.add(g.tube(g.bend([(10, 3.9, 6.7), (10, 5.3, 6.5), (6.6, 5.5, 5.9)], 1.2), 1.0), M['iron'])
        # valve doors with their hand nuts
        for a, b in ((.95, 9.2), (10.8, 19.05)):
            c = (a + b) / 2
            g.add(g.boxab((a + .1, -5.34, 5.1), (b - .1, -5.22, 8.8), .05), M['japan'], tone=.6, grime=.7)
            g.add(g.boxab((a + .55, -5.42, 5.5), (b - .55, -5.3, 8.4), .06), M['japan'], tone=.6, grime=.7)
            g.add(g.bolt(.42, .2, washer=True), M['steel'], T(c, -5.42, 6.95) @ rot('x', 90))
        # pan bolts and nuts at the split
        for s in (1, -1):
            for e in (1.2, 5.6, 10, 14.4, 18.8): 
                g.add(g.bolt(.36, 0), M['steel'], T(e, 4.35 * s, .95), grime=.7); g.add(g.bolt(.36, .15), M['steel'], T(e, 4.35 * s, -.14) @ rot('x', 180), grime=.8)
            for e, y in ((21.2, 9.2), (26.9, 9.2), (30.2, 5.95), (33.8, 4.4)):
                g.add(g.bolt(.36, 0), M['steel'], T(e, y * s, 1.0), grime=.6); g.add(g.bolt(.36, .15), M['steel'], T(e, y * s, -.14) @ rot('x', 180), grime=.8)
        for e in np.linspace(2.2, 17.6, 7):
            for s in (1, -1): g.add(g.bolt(.28, 0), M['steel'], T(e, 2.75 * s, -3.95) @ rot('x', 180), grime=.8)
        # drain plug, two level cocks on the right
        g.add(g.lathe([(0, 0), (.62, 0, .06), (.62, .35, .05), (1.0, .4, .08), (1.35, 1.0, .3), (1.5, 1.5)]), M['japan'], T(23.9, 0, -10.6))
        g.add(g.hex(.85, .35), M['steel'], T(23.9, 0, -10.6) @ rot('x', 180))
        for h, y, e in ((-4.6, -6.9, 28.9), (-6.6, -5.6, 28.7)):
            with g.push(T(e, y, h), rot('x', 90 + 25)):
                g.add(g.lathe([(0, -.3), (.24, -.3), (.24, .4, .04), (.34, .42, .05), (.34, .9, .06), (.18, 1.0), (.18, 1.5, .03), (0, 1.5)]), M['brass'])
                g.add(g.boxab((-.7, -.09, .55), (.7, .09, .8), .06), M['brass'])
        # supporting arms: pressed channels riveted to the bowl, resting on the rails
        for s in (1, -1):
            with g.push(np.diag([1.0, s, 1, 1])):
                P = g.bend([(24.2, 8.7, -4.4), (24.2, 9.75, .2), (24.2, 9.9, 5.0), (24.2, 12.0, 5.25)], .9)
                g.add(g.sweep([(-2.1, -.06, .05), (2.1, -.06, .05), (2.1, .75, .1), (1.95, .75, .05), (1.95, .09, .1), (-1.95, .09, .1), (-1.95, .75, .05), (-2.1, .75, .1)], P, up=(0, 1, .02), fixed_up=False), M['japan'])
                for q in (-1.35, 1.35):
                    for h in (-1.2, -3.0): g.add(g.rivet(.34), M['japan'], T(24.2 + q, 9.75 + (h + 1) * .28, h) @ rot('x', -78))
                g.add(g.bolt(.5, .3, castle=True, cotter=True), M['steel'], T(24.2, 10.9, 5.3))
        # front bearing on the cross member, starting crank held up by its spring
        g.add(g.lathe([(.7, 0), (1.55, 0, .1), (1.55, .3, .08), (1.35, .35, .05), (1.35, 1.6, .08), (.7, 1.6)]), M['japan'], T(-6.8, 0, .1) @ rot('y', -90))
        g.add(g.cyl(.52, 5.2, .05), M['steel'], T(-5.4, 0, .1) @ rot('y', -90))
        g.add(g.helix(.72, .26, 6, .09), M['steel'], T(-8.45, 0, .1) @ rot('y', -90))
        P = g.bend([(-9.6, 0, .1), (-11.2, 0, .1), (-11.3, 0, -7.6), (-14.8, 0, -7.7)], 1.3)
        g.add(g.tube(P, .44), M['japan'])
        g.add(g.lathe([(.44, 0), (.6, .1, .05), (.78, 1.6, .5), (.62, 3.2, .5), (.68, 3.7, .2), (.4, 3.9), (0, 3.9)]), M['japan'], T(-11.6, 0, -7.65) @ rot('y', -90))
        # crank pulley, leather belt, fan with four pressed blades on its bracket
        g.add(g.lathe([(0, 0), (1.9, 0, .05), (1.9, .12, .03), (1.72, .16), (1.72, 1.2), (1.9, 1.24, .03), (1.9, 1.36, .05), (0, 1.36)]), M['iron'], T(-2.5, 0, .1) @ rot('y', -90))
        fe, fh = -3.25, 8.7
        g.add(g.lathe([(0, -.2), (1.45, -.2, .05), (1.45, -.05, .03), (1.3, 0), (1.3, 1.05), (1.45, 1.1, .03), (1.45, 1.2, .05), (.75, 1.3, .1), (.62, 2.4, .1), (.62, 3.1, .1), (0, 3.1)]), M['aluminium'], T(-2.6, 0, fh) @ rot('y', -90))
        ang = math.asin((1.72 - 1.32) / (fh - .1))
        bl = [(0 + 1.76 * math.cos(t), .1 + 1.76 * math.sin(t)) for t in np.linspace(math.pi - ang, 2 * math.pi + ang, (14, 8, 5, 3)[lod])]
        bl += [(1.34 * math.cos(t), fh + 1.34 * math.sin(t)) for t in np.linspace(ang, math.pi - ang, (12, 7, 4, 3)[lod])]
        g.add(g.sweep([(-.5, -.05), (.5, -.05), (.5, .05), (-.5, .05)], [(fe + .08, p[0], p[1]) for p in bl], up=(1, 0, 0), closed_path=True, roll=[90] * len(bl)), M['leather'])
        g.add(g.tube(g.curve([(-1.0, 0, 8.6), (-1.1, .2, 9.6), (-1.6, .1, 9.3), (-2.5, 0, fh)], per=(5, 3, 1, 1)[lod]), .42), M['iron'])
        g.add(g.bolt(.4, .3), M['steel'], T(-1.0, 1.0, 8.3) @ rot('x', -90))
        for i in range(4):
            with g.push(T(-5.35, 0, fh), rot('x', 90 * i + 24)):
                o = [(-.42, .4), (.42, .4), (.5, 1.7, .3), (1.35, 3.1, .7), (1.45, 7.2, .5), (-1.45, 7.2, .5), (-1.35, 3.1, .7), (-.5, 1.7, .3)]
                b = g.plate(o, .075, bev=.02)
                if b is not None:       # twist the blade
                    V = b.V.copy(); tw = np.radians(32) * np.clip((V[:, 1] - .8) / 2.2, 0, 1)
                    x, z = V[:, 0], V[:, 2]; b.V[:, 0] = x * np.cos(tw) - z * np.sin(tw); b.V[:, 2] = x * np.sin(tw) + z * np.cos(tw)
                    nx, nz = b.N[:, 0].copy(), b.N[:, 2].copy(); b.N[:, 0] = nx * np.cos(tw) - nz * np.sin(tw); b.N[:, 2] = nx * np.sin(tw) + nz * np.cos(tw)
                    g.add(b, M['japan'], rot('x', 0) @ np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]]), tone=.7)
                for r in (.62, 1.15): g.add(g.rivet(.2), M['japan'], T(-.08, 0, r) @ rot('y', -90))
        g.add(g.plate(g.circle(1.0, (20, 10, 6, 4)[lod]), .16), M['japan'], T(-5.2, 0, fh) @ rot('y', -90))
        # commutator with four terminals and its pull rod, oil filler cap
        with g.push(T(-2.55, -3.15, 4.2), rot('y', -90)):
            g.add(g.lathe([(0, 0), (1.62, 0, .06), (1.72, .1, .05), (1.72, 1.1, .12), (1.5, 1.28, .1), (.7, 1.34, .08), (.62, 1.6, .1), (0, 1.66)]), M['brass'], grime=.6)
            for i in range(4):
                a = 90 * i + 40
                g.add(g.cyl(.34, .5, .05), M['core'], rot('z', a) @ T(1.6, 0, .6) @ rot('y', 90)); g.add(g.lathe([(0, .5), (.12, .5), (.12, .8), (.22, .8, .04), (.22, 1.05, .05), (0, 1.05)]), M['brass'], rot('z', a) @ T(1.6, 0, .6) @ rot('y', 90))
            g.add(g.boxab((-.3, -2.6, .3), (.3, -1.5, .5), .08), M['steel'])
            g.add(g.sweep([(-.3, -.05), (.3, -.05), (.3, .05), (-.3, .05)], g.bend([(0, 3.2, -.3), (0, 1.9, 1.5), (0, -.2, 1.75)], .6), up=(1, 0, 0), roll=None), M['steel'])
        g.add(g.lathe([(0, 0), (1.2, 0), (1.2, .2, .04), (1.45, .22, .05), (1.45, .95, .25), (.3, 1.25, .1), (0, 1.25)]), M['japan'], T(-1.5, -5.6, 8.75), tone=.6)
        for y, h in ((3.0, .8), (3.05, 4.6), (1.4, 7.5), (-1.9, 8.45), (-5.6, 7.3), (-5.65, 4.4), (-4.3, .9)):
            g.add(g.bolt(.34, 0), M['steel'], T(-.45, y, h) @ rot('y', -90))
        # manifold clamps: stud, yoke, brass nut
        for e in (3.7, 7.2, 12.85, 16.3):
            g.add(g.boxab((e - 1.35, -8.05, 9.65), (e + 1.35, -7.6, 10.25), .18), M['iron'], tone=.35)
            g.add(g.tube([(e, -5.6, 9.95), (e, -8.6, 9.95)], .2), M['steel']); g.add(g.bolt(.5, .0), M['brass'], T(e, -8.05, 9.95) @ rot('x', 90))
        # exhaust pack nut
        g.add(g.lathe([(1.1, 0), (1.62, 0, .06), (1.62, .8, .08), (1.1, .8)], n=(8, 8, 8, 5)[lod]), M['brass'], T(22.3, -7.25, 8.8) @ align((1, 0, -1)), tone=.4, grime=.8)
        # carburettor: float bowl, body, needle, throttle lever, choke wire, hot-air pipe
        y = -7.05
        with g.push(T(13.9, y, 0)):
            g.add(g.lathe([(0, .55), (.5, .55), (.55, .9, .1), (1.38, 1.05, .15), (1.42, 2.55, .06), (1.56, 2.6, .04), (1.56, 2.95, .06), (.9, 3.1, .15), (.85, 3.5)]), M['brass'], grime=.5)
            g.add(g.lathe([(0, .15), (.22, .15, .04), (.22, .6), (0, .6)]), M['brass'])
            g.add(g.cyl(.86, 4.0, .08), M['brass'], T(-2.0, 0, 4.25) @ rot('y', 90), grime=.5)
            g.add(g.boxab((-2.05, -1.3, 3.55), (-1.8, 1.3, 4.95), .1), M['brass'])
            for q in (-1.0, 1.0): g.add(g.bolt(.36, .25), M['steel'], T(-1.8, q, 4.25) @ rot('y', 90))
            g.add(g.lathe([(0, 4.9), (.55, 4.95), (.55, 5.4, .06), (.32, 5.45), (.32, 5.9, .04), (.16, 5.95), (.16, 6.6), (.62, 6.62, .05), (.62, 6.85, .06), (0, 6.9)]), M['brass'])
            g.add(g.boxab((-.2, -2.2, 4.1), (.0, -.8, 4.4), .06), M['steel']); g.add(g.cyl(.16, .7), M['steel'], T(-.1, -2.0, 4.0))
            g.add(g.boxab((.95, .2, 4.9), (1.1, 1.6, 5.2), .05), M['steel'])
        g.add(g.tube(g.bend([(15.9, y, 4.25), (18.2, y, 4.3), (18.9, y + .1, 6.0), (18.6, y + .4, 9.2)], 1.3), .82), M['scale'], tone=.6)
        # transmission door with its screws and the maker's name cast on it
        a = math.degrees(math.atan2(8.75 - 4.7, 35.6 - 27.6))
        with g.push(T(31.6, 0, 6.78), rot('y', a)):
            g.add(g.plate([(-4.0, 3.75, .5), (-4.0, -3.75, .5), (3.7, -2.6, .5), (3.7, 2.6, .5)], .16), M['japan'], T(0, 0, .02), tone=.55, grime=.6)
            for x, w in ((-3.5, 3.2), (.1, 2.75), (3.25, 2.1)):
                for s in (1, -1): g.add(g.bolt(.3, 0), M['steel'], T(x, w * s, .18))
            if lod < 2: script(g, T(-.6, 0, .18) @ rot('z', -90), 2.6, .05, M['japan'])
        # pedals (C, R, B from the left), shafts through the bosses
        for i, (e, h, yb, yp, eh, hh) in enumerate(((29.4, 5.4, 5.6, 8.9, 29.2, 15.4), (31.4, 4.5, 4.9, 5.7, 30.2, 14.6), (33.2, 3.4, 4.3, 2.4, 30.4, 15.0))):
            g.add(g.tube([(e, -6.4 + i * .7, h), (e, 6.9 - i * .7, h)], .38), M['steel'], grime=.7)
            g.add(g.bolt(.6, .0), M['steel'], T(e, -6.3 + i * .7, h) @ rot('x', 90))
            P = g.curve([(e, yb + .5, h), (e + .7, (yb + yp) / 2 + .4, h + 3.0), (e + .2, yp + .1, hh - 5.2), (eh - .8, yp, hh - 2.6), (eh + .4, yp, hh - .9), (eh + .1, yp, hh)], per=(5, 2, 1, 1)[lod])
            g.add(g.sweep([(-.26, -.42, .1), (.26, -.42, .1), (.26, .42, .1), (-.26, .42, .1)], P, up=(1, 0, .4), scale=1.2 - .35 * np.linspace(0, 1, len(P))), M['steel'], tone=.3, grime=.7)
            g.add(g.cyl(.72, .7, .1), M['steel'], T(e, yb + .15, h) @ rot('x', -90), tone=.3)
            with g.push(T(eh - .1, yp, hh + .35), rot('y', -38)):
                g.add(g.box(1.15, 2.3, .32, .14), M['steel'], tone=.5)
                if lod == 0:
                    for q in np.linspace(-.42, .42, 5): g.add(g.boxab((q - .05, -1.0, .15), (q + .05, 1.0, .22), .02), M['steel'], tone=.7)
        # magneto contact and terminal
        g.add(g.lathe([(0, 9.9), (.62, 9.9), (.62, 10.2, .05), (.3, 10.25), (.3, 10.7, .04), (.14, 10.72), (.14, 11.1), (0, 11.1)]), M['brass'], T(23.9, -1.4, 0))
        for x, w in ((22.0, 1.8), (25.6, 1.8)): pass
        # globe cap at the tail and the seat of the front radius rods
        g.add(g.lathe([(2.2, 0), (3.4, 0, .08), (3.4, .4, .08), (2.6, .5, .2), (2.5, 1.5, .4), (2.05, 2.1, .1)]), M['japan'], T(36.7, 0, 0) @ rot('y', 90))
        for a in (45, 135, 225, 315): g.add(g.bolt(.44, .2, castle=True, cotter=True), M['steel'], T(37.1, 2.95 * math.cos(math.radians(a)), 2.95 * math.sin(math.radians(a))) @ rot('y', 90))
        g.add(g.boxab((17.7, -1.5, -5.3), (20.0, 1.5, -3.6), .2), M['japan'])
        g.add(g.lathe([(0, 0), (1.35, 0, .1), (1.35, .4, .1), (.9, 1.0, .3), (0, 1.1)]), M['japan'], T(19.0, 0, -5.3) @ rot('x', 180))


def script(g, MM, w, t, mat):
    """The script name: strokes drawn by hand after S131 Fig. 6 (shape only), swept as a flat raised bead. w = total width."""
    L = [
        [(-.50, .20), (-.47, .30), (-.36, .33), (-.22, .30), (-.05, .33), (.10, .37)],                      # top bar of the F
        [(-.27, .30), (-.31, .12), (-.37, -.10), (-.45, -.20), (-.53, -.17), (-.52, -.09), (-.44, -.05)],    # stem
        [(-.42, .06), (-.31, .09), (-.20, .08)],
        [(-.12, .08), (-.20, .02), (-.21, -.10), (-.14, -.15), (-.06, -.09), (-.05, .02), (-.11, .08), (-.02, .06), (.03, .08)],   # o
        [(.03, .08), (.07, .05), (.03, -.15)], [(.05, -.02), (.12, .08), (.18, .07)],                       # r
        [(.38, .06), (.28, .08), (.21, -.02), (.21, -.12), (.28, -.15), (.36, -.05), (.44, .16), (.49, .32), (.47, .35), (.42, .20), (.37, -.04), (.39, -.15), (.50, -.10)],   # d
    ]
    r = w * .017
    for s in L:
        P = g.curve([(x * w, y * w, 0) for x, y in s], per=(5, 2, 1, 1)[g.lod])
        k = np.linspace(0, 1, len(P)); sc = .65 + .75 * np.sin(k * math.pi) ** .8
        g.add(g.sweep([(-r, 0), (r, 0), (r * .7, t), (-r * .7, t)], P, up=(0, 0, 1), scale=sc, size=w), mat, MM)


# ------------------------------------------------------------------ dash, coil box, steering
def dash(g):
    lod = g.lod
    X, W, H, th = 22.0, 15.65, 21.5, .88
    with g.push(T(X, 0, RAIL_TOP), rot('x', 90), rot('y', 90)):        # local x = -Y? : plate in the YZ plane
        pass
    D = T(X - th / 2, 0, RAIL_TOP) @ np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])     # plate x -> Y, y -> Z, thickness -> X
    cut = [(-W, 0, .1), (-7.6, 0, .4), (-7.6, 6.2, 1.2), (7.6, 6.2, 1.2), (7.6, 0, .4), (W, 0, .1), (W, H, .35), (-W, H, .35)]
    g.add(g.plate(cut, th, bev=.05), M['varnish'], D, grime=.3)
    # metal strip on the edges
    for s in sides(g):
        g.add(g.boxab((X - th / 2 - .03, W, .1 + RAIL_TOP), (X + th / 2 + .03, W + .07, RAIL_TOP + H), .03), M['brass'], tone=.6, grime=.6)
        for z in np.linspace(2, 20, 7): g.add(g.rivet(.12), M['brass'], T(X, W + .07, RAIL_TOP + z) @ rot('x', -90))
        # feet to the frame, lamp bracket plates, windshield hinges at the top
        g.add(g.boxab((X - 2.4, 10.1, RAIL_TOP), (X - th / 2, 11.4, RAIL_TOP + .25), .05), M['japan']); g.add(g.boxab((X - th / 2 - .25, 10.1, RAIL_TOP), (X - th / 2, 11.4, RAIL_TOP + 3.2), .05), M['japan'])
        g.add(g.bolt(.4, .15), M['steel'], T(X - 1.7, 10.75, RAIL_TOP + .25))
        for z in (1.2, 2.5): g.add(g.bolt(.36, .15), M['steel'], T(X - th / 2 - .25, 10.75, RAIL_TOP + z) @ rot('y', -90))
        g.add(g.boxab((X + th / 2, 13.9, RAIL_TOP + 13.2), (X + th / 2 + .3, 15.1, RAIL_TOP + 17.2), .1), M['japan'])
        g.add(g.tube(g.bend([(X + th / 2 + .2, 14.5, RAIL_TOP + 16.4), (X + th / 2 + 2.2, 14.9, RAIL_TOP + 16.2), (X + th / 2 + 2.2, 15.0, RAIL_TOP + 14.2)], .7), .26), M['japan'])
        g.add(g.boxab((X - th / 2 - .1, 11.0, RAIL_TOP + H - 2.2), (X + th / 2 + .1, 11.8, RAIL_TOP + H + 1.4), .08), M['brass'], tone=.4)
        for z in (-1.6, -.7): g.add(g.bolt(.26, 0), M['steel'], T(X - th / 2 - .1, 11.4, RAIL_TOP + H + z) @ rot('y', -90))
    # name plate (op 20) and the patent plate
    g.add(g.boxab((X - th / 2 - .05, -12.6, RAIL_TOP + 11.6), (X - th / 2, -9.6, RAIL_TOP + 13.4), .02), M['brass'], tone=.7)
    # coil box on the driver's side of the board
    bx, by, bz, bw, bh = X - th / 2, 0.0, RAIL_TOP + 9.4, 9.9, 8.6
    dp = 4.7
    g.add(g.boxab((bx - dp, by - bw / 2, bz), (bx, by + bw / 2, bz + bh - 1.0), .06), M['coilbox'], grime=.35)
    g.add(g.boxab((bx - dp - .18, by - bw / 2 - .18, bz + bh - 1.0), (bx, by + bw / 2 + .18, bz + bh), .1), M['coilbox'], tone=.65, grime=.3)
    if lod < 2:
        for s in (1, -1):
            g.add(g.boxab((bx - dp - .3, by + s * 3.4 - .3, bz + bh - 1.6), (bx - dp - .12, by + s * 3.4 + .3, bz + bh - .3), .05), M['brass'])
        for z in (.35, bh - 1.4):       # screws of the box corners
            for y in (-bw / 2 + .35, bw / 2 - .35): g.add(g.rivet(.16), M['brass'], T(bx - dp, by + y, bz + z) @ rot('y', -90))
    g.add(g.boxab((bx - dp - .1, by - 2.3, bz + 1.1), (bx - dp, by + 2.3, bz + 5.9), .04), M['brass'], tone=.75, grime=.5)      # switch plate
    with g.push(T(bx - dp - .1, by, bz + 3.4), rot('y', -90)):
        g.add(g.lathe([(0, 0), (1.35, 0, .06), (1.35, .35, .1), (.8, .5, .1), (.7, .95, .1), (0, 1.0)]), M['core'], tone=.8)
        g.add(g.boxab((-.28, -1.1, .9), (.28, 1.1, 1.35), .12), M['brass'], rot('z', 24))
    # terminals through the board and the wires on the engine side
    for i, y in enumerate((-3.6, -1.2, 1.2, 3.6)):
        g.add(g.lathe([(0, 0), (.42, 0), (.42, .35, .08), (.2, .4), (.2, .75, .05), (0, .75)]), M['porcelain'], T(X + th / 2, y, RAIL_TOP + 14.4) @ rot('y', 90))
    # steering column, 40 degrees, on the left; gear case, wheel
    c, s = math.cos(math.radians(COL_A)), math.sin(math.radians(COL_A)); Y = 8.3; O = np.array([-.4, Y, 54.0]); dv = np.array([c, 0, -s])
    A = np.eye(4); A[:3, :3] = align(-dv, up=(0, 1, 0))[:3, :3]; A[:3, 3] = O          # local z up along the column, x to the left
    LL = 49.8
    with g.push(A):
        g.add(g.lathe([(0, -LL), (.42, -LL, .05), (.42, -LL + 21), (.42, -LL + 20.9)]), M['steel'], tone=.3, grime=.8)
        g.add(g.lathe([(.78, -32.5), (.78, -4.2)]), M['japan'])
        dz = -(O[0] - X) / -c        # distance to the dash plane
        g.add(g.lathe([(.78, 0), (1.9, 0, .1), (1.9, .3, .1), (1.1, .7, .3), (1.0, 1.8, .1), (.78, 1.8)]), M['japan'], T(0, 0, -(X - th / 2 + .4 + .4) / c - .2))
        # gear case (brass), quadrants, spark and throttle levers
        g.add(g.lathe([(.78, -4.6), (1.0, -4.5, .1), (1.05, -3.6, .1), (2.05, -3.2, .15), (2.12, -1.9, .1), (1.95, -1.75, .08), (1.95, -1.4, .1), (.9, -1.25, .1), (.7, -.7, .05)]), M['brass'], grime=.35)
        for sd in (1, -1):
            q = [(4.1 * math.cos(math.radians(a)) * 1.0, 4.1 * math.sin(math.radians(a)), -4.4) for a in np.linspace(25, 155, (16, 8, 5, 3)[lod])]
            q = [(p[0], p[1] * 1.0, p[2]) for p in q]
            with g.push(rot('z', 0 if sd > 0 else 180), rot('z', -90)):
                g.add(g.sweep([(-.22, -.05), (.22, -.05), (.22, .05), (-.22, .05)], [(p[0], p[1], p[2]) for p in q], up=(0, 0, 1)), M['brass'])
                g.add(g.tube([(0, .8, -4.4), (0, 4.0, -4.4)], .13), M['brass'])
            P = g.curve([(0, sd * .9, -4.9), (.4, sd * 3.2, -4.8), (.9, sd * 5.0, -3.6), (1.1, sd * 6.2, -3.2)], per=(5, 2, 1, 1)[lod])
            g.add(g.tube(P, .15), M['steel']); g.add(g.lathe([(0, 0), (.2, 0), (.34, .3, .1), (.3, 1.1, .15), (0, 1.15)]), M['core'], T(1.1, sd * 6.1, -3.2) @ align((.1, sd, .1)))
            g.add(g.tube([(.95, sd * .55, -4.8), (.95, sd * .55, -41)], .14), M['steel'])         # control rods on the column
        # wheel: turned rim, four-arm forged spider
        R = 7.05
        n = (64, 24, 12, 7)[lod]
        rim = [(R * math.cos(2 * math.pi * i / n), R * math.sin(2 * math.pi * i / n), 0) for i in range(n)]
        g.add(g.sweep([(p[0] * .46, p[1] * .53) for p in g.circle(1.0, (14, 8, 5, 4)[lod])], rim, up=(0, 0, 1), closed_path=True), M['wheel'], tone=.4, grime=.6)
        g.add(g.lathe([(0, -.9), (1.0, -.9, .1), (1.05, -.2, .1), (.75, .1, .1), (0, .1)]), M['japan'])
        g.add(g.bolt(.6, .1), M['brass'], T(0, 0, .1))
        for i in range(4):
            with g.push(rot('z', 45 + 90 * i)):
                P = g.curve([(.6, 0, -.55), (2.6, .5, -.75), (4.6, .25, -.55), (6.7, 0, -.12)], per=(5, 2, 1, 1)[lod])
                g.add(g.sweep([(-.36, -.14, .08), (.36, -.14, .08), (.26, .16, .08), (-.26, .16, .08)], P, up=(0, 0, 1), scale=1.25 - .45 * np.linspace(0, 1, len(P))), M['japan'])
                g.add(g.plate([(5.9, -.5, .3), (7.4, -.55, .3), (7.4, .55, .3), (5.9, .5, .3)], .16), M['japan'], T(0, 0, -.62))
        # the inspection envelope that travels with the chassis (S001 p.157), tied to the wheel
        if lod < 3:
            with g.push(T(-6.6, 1.0, -.6), rot('y', 58), rot('z', 8)):
                g.add(g.plate([(0, -2.1), (6.2, -2.0), (6.3, 2.1), (.1, 2.1)], .03, bev=0), M['paper'])
                g.add(g.plate([(.4, -1.7), (5.7, -1.7), (5.7, 1.6), (.4, 1.8)], .02, bev=0), M['paper'], T(0, 0, .035) @ rot('z', 3), tone=.8)
        # lower end: bracket on the rail, pitman arm and drag link
        g.add(g.cyl(.95, 2.2, .1), M['japan'], T(0, 0, -LL + 2.0))
    end = O + dv * LL
    g.add(g.plate([(-2.2, -1.0, .5), (2.2, -1.0, .5), (1.4, 1.2, .5), (-1.4, 1.2, .5)], .7), M['japan'], T(end[0] - 2.2, RAIL_Y - 1.4, RAIL_TOP - 1.6) @ rot('x', -90))
    g.add(g.tube([(end[0] - 2.2, RAIL_Y - 1.0, RAIL_TOP - 1.6), (end[0] - 2.0, Y + .4, end[2] + 1.7)], .8), M['japan'])
    P = g.curve([tuple(end + np.array([-.6, 0, .5])), (end[0] + 1.0, Y - .3, 19.8), (end[0] + 2.4, Y - .8, 17.4)], per=(5, 2, 1, 1)[lod])
    g.add(g.sweep([(-.35, -.5, .15), (.35, -.5, .15), (.35, .5, .15), (-.35, .5, .15)], P, up=(1, 0, .5), scale=1.2 - .4 * np.linspace(0, 1, len(P))), M['japan'])
    # throttle and spark rods to the engine
    g.add(g.tube(g.curve([(20, 7.6, 33.6), (25, 3, 33.2), (28.3, -8.9, 24.4)], per=(5, 2, 1, 1)[lod]), .11), M['japan'])
    g.add(g.tube(g.curve([(21, 9.0, 33.5), (32, 6.0, 31), (44.5, 3.0, 26.4), (45.3, -1.0, 24.2)], per=(5, 2, 1, 1)[lod]), .11), M['japan'])


# ------------------------------------------------------------------ muffler and exhaust pipe
def muffler(g):
    lod = g.lod; Y = -7.2
    a, b = np.array([-31.8, Y, 21.6]), np.array([-46.2, Y, 21.2]); d = norm(b - a)
    p0 = np.array(E(22.4, -7.25, 8.7))
    g.add(g.tube(g.curve([p0, p0 + np.array([-1.6, 0, -1.7]), (15.2, Y - .3, 24.0), (10.5, Y - .2, 22.6), (2, Y, 22.2), (-20, Y, 21.9), tuple(a)], per=(8, 3, 2, 1)[lod]), .9), M['scale'], tone=.55, grime=.4)
    with g.push(T(*a), align(d, up=(0, 0, 1))):
        L = 14.4
        g.add(g.lathe([(.9, -.5), (1.25, -.5, .08), (1.35, .1, .2), (2.35, .3, .2), (2.62, .45, .08), (2.62, .95, .08), (2.45, 1.0)]), M['iron'])
        g.add(g.lathe([(2.45, .95), (2.52, 1.1, .1), (2.5, L * .5), (2.53, L - 1.1, .1), (2.45, L - .95)], n=(48, 20, 10, 6)[lod]), M['asbestos'], grime=.35)
        g.add(g.lathe([(2.45, L - 1.0), (2.62, L - .95, .08), (2.62, L - .45, .08), (2.35, L - .3, .2), (1.2, L - .1, .2), (1.1, L + .8, .08), (.8, L + .8)]), M['iron'])
        for z in (3.2, L - 3.2):
            g.add(g.ring(2.62, 2.5, .62, .02, n=(48, 20, 10, 6)[lod]), M['japan'], T(0, 0, z - .31))
            g.add(g.boxab((2.5, -.35, z - .3), (3.1, -.2, z + .3), .04), M['japan']); g.add(g.boxab((2.5, .2, z - .3), (3.1, .35, z + .3), .04), M['japan'])
            g.add(g.bolt(.26, .5), M['steel'], T(2.85, .35, z) @ rot('x', -90))
        for q in (45, 165, 285):
            g.add(g.tube([(2.3 * math.cos(math.radians(q)), 2.3 * math.sin(math.radians(q)), .1), (2.3 * math.cos(math.radians(q)), 2.3 * math.sin(math.radians(q)), .35)], .2), M['steel'])
    g.add(g.tube(g.curve([tuple(b - d * .2), (-49.5, Y - .1, 20.6), (-53.0, Y - .3, 18.6), (-55.6, Y - .5, 17.6)], per=(6, 3, 1, 1)[lod]), .62), M['scale'], tone=.5)
    for x in (-32.2, -46.0):       # hangers to the rail
        g.add(g.boxab((x - .5, -10.6, 21.9), (x + .5, -9.3, 22.05), .03), M['japan']); g.add(g.tube(g.bend([(x, -10.0, 22.0), (x, -9.6, 21.2), (x, -9.4, 20.8)], .3), .3), M['japan'])


# ------------------------------------------------------------------ pans, hood blocks, wiring (ops 23 to 32)
def pans(g):
    lod = g.lod
    for s in sides(g):
        # sheet from under the rail to the crankcase flange, with a rolled edge and stiffening bead
        if lod < 3:
            xs = np.linspace(21.5, 45.5, 5 if lod < 2 else 2)
            def yi(x): return 5.0 if x > 23.2 else 9.6
            sec = [(-RAIL_Y + 1.6, 21.9), (-RAIL_Y + .2, 21.86), (-9.0, 21.5), (-7.4, 20.6), (-5.0, 19.75)]
            sh = [(p[0], p[1]) for p in sec] + [(p[0], p[1] - .06) for p in sec[::-1]]
            g.add(g.sweep(sh, [(x, 0, 0) for x in xs[::-1]], up=(0, 0, 1)) if s else None, M['japan'], np.diag([1., -1, 1, 1]) @ np.eye(4) if False else None, grime=.5)
        for x in (24.5, 31, 38, 44): g.add(g.bolt(.3, .15), M['steel'], T(x, 5.05, 19.7) @ rot('x', 180))
        # hood blocks: wood strips on the rail, with spring clips
        g.add(g.boxab((23.0, 10.25, RAIL_TOP), (46.8, 11.35, RAIL_TOP + 1.05), .1), M['varnish'], tone=.35)
        for x in (28.0, 41.5):
            P = g.curve([(x, 11.4, 25.3), (x, 12.1, 25.8), (x, 12.0, 27.4), (x, 11.3, 28.6), (x, 11.7, 29.3)], per=(5, 2, 1, 1)[lod])
            g.add(g.sweep([(-.5, -.04), (.5, -.04), (.5, .04), (-.5, .04)], P, up=(0, 1, 0), fixed_up=True), M['steel'], tone=.4)
    # plug wires from the board to the plugs, commutator loom, magneto wire, lighting pipe in the rail
    for i, (y, e) in enumerate(zip((-3.6, -1.2, 1.2, 3.6), (17.1, 12.7, 7.3, 2.9))):
        q = E(e, -2.9, 16.5)
        g.add(g.tube(g.curve([(23.1, y, 39.4), (24.4, y * .8 - .4, 39.6 - .2 * i), ((23.4 + q[0]) / 2, -2.2 - .28 * i, 38.4 - .25 * i), (q[0] - 1.2, -2.8, q[2] + .5), (q[0], -2.9, q[2] - .05)], per=(7, 3, 1, 1)[lod]), .15), M['hose'], tone=.3 + .1 * i)
        g.add(g.ring(.2, .09, .06, .01), M['copper'], T(q[0], -2.9, q[2] - .1))
    g.add(g.tube(g.curve([(22.6, -5.2, 37.0), (24, -5.9, 34.9), (28, -5.7, 34.4), (39, -5.75, 33.0), (43.6, -6.2, 28.6), (45.6, -4.8, 25.6)], per=(7, 3, 2, 1)[lod]), .27), M['hose'], tone=.6)
    if lod < 2:
        c0 = np.array(E(-3.15, -3.15, 4.2))
        for a in (40, 130, 220, 310):
            u = math.radians(a); w = c0 + np.array([0, -2.6 * math.sin(u), 2.6 * math.cos(u)])
            g.add(g.tube(g.curve([(45.6, -4.8, 25.6), tuple((np.array([45.7, -4.6, 25.4]) + w) / 2 + np.array([.5, 0, .2])), tuple(w)], per=(5, 2, 1, 1)[lod]), .1), M['hose'], tone=a / 400)
    g.add(g.tube(g.curve([E(23.9, -1.4, 11.0), (19.6, -1.9, 31.8), (20.6, -3.4, 33.6), (21.5, -4.2, 35)], per=(6, 3, 1, 1)[lod]), .13), M['hose'], tone=.7)
    g.add(g.tube(g.curve([(23.0, 10.0, 26.5), (24.5, 9.7, 24.2), (28, 9.7, 23.2), (47, 9.7, 23.2), (50.8, 10.0, 25.6)], per=(5, 2, 1, 1)[lod]), .17), M['copper'], tone=.4)


# ------------------------------------------------------------------ radiator
def radiator(g):
    lod = g.lod
    xb, xf = 47.0, 50.7
    # shell outline (front view), corners cut at the top as in Fig. 6
    W = 9.4; z0, zs, zt = 21.8, 37.3, 42.5
    out = [(-W, z0 + .2, .5), (W, z0 + .2, .5), (W, zs - .1, .5), (5.6, zt, .9), (-5.6, zt, .9), (-W, zs - .1, .5)]
    core = [(-8.0, 23.0, .35), (8.0, 23.0, .35), (8.0, 36.7, .35), (-8.0, 36.7, .35)]
    F = lambda x: T(x, 0, 0) @ np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])
    g.add(g.plate(out, .16, holes=[core], bev=.05), M['brass'], F(xf - .16), grime=.35)               # face
    inner = [(p[0] * .985, z0 + (p[1] - z0) * .992 + .08) + tuple(p[2:]) for p in out]
    n = len(out)
    P = g.fillet(out, closed=True)
    # shell wall as a swept strip around the outline
    g.add(g.sweep([(-(xf - xb) / 2, -.05), ((xf - xb) / 2, -.05), ((xf - xb) / 2, .05), (-(xf - xb) / 2, .05)], [((xf + xb) / 2 - .02, p[0], p[1]) for p in P], up=(1, 0, 0), closed_path=True, roll=[90] * len(P)), M['brass'], grime=.35)
    # beads: rim at the front and the hood ledge at the back
    for x, r in ((xf - .05, .13), (xb + .1, .1)):
        if lod < 2: g.add(g.sweep(g.circle(r, (8, 5, 4, 3)[lod]), [(x, p[0], p[1]) for p in P], fixed_up=True, up=(1, 0, 0), closed_path=True), M['brass'])
    led = [(p[0] * .965, z0 + (p[1] - z0) * .975 + .3) + tuple(p[2:]) for p in out]
    g.add(g.plate(out, .1, holes=[[(-7.9, 22.9, .3), (7.9, 22.9, .3), (7.9, 36.8, .3), (-7.9, 36.8, .3)]], bev=0), M['brass'], F(xb), tone=.3, grime=.6)
    # top tank behind the face
    # core: fins and three rows of flat tubes
    zc0, zc1 = 23.0, 36.7
    if lod < 1:
        nf = 104
        zs_ = np.linspace(zc0 + .05, zc1 - .05, nf)
        x0, x1 = xb + .3, xf - .3
        V, N, UV, Fc = [], [], [], []
        for z in zs_:
            for (a, b2), nn, q in ((((x1, z - .012), (x1, z + .012)), (1, 0, 0), 0), (((x1, z + .012), (x0, z + .012)), (0, 0, 1), 0), (((x0, z - .012), (x1, z - .012)), (0, 0, -1), 0), (((x0, z + .012), (x0, z - .012)), (-1, 0, 0), 0)):
                o = len(V)
                for (xx, zz) in (a, b2):
                    for y in (8.0, -8.0): V.append((xx, y, zz)); N.append(nn); UV.append((y, xx))
                Fc += [(o, o + 2, o + 1), (o + 1, o + 2, o + 3)]
        m = geo.Mesh(V, N, UV, Fc); a, b2, c = (m.V[m.F[:, i]] for i in range(3))
        bad = np.einsum('ij,ij->i', np.cross(b2 - a, c - a), m.N[m.F[:, 0]]) < 0; m.F[bad] = m.F[bad][:, ::-1]
        g.add(m, M['core'], tone=.55)
        for k, xr in enumerate((xf - .75, xf - 1.75, xf - 2.75)[:3 - lod * 2]):
            for y in np.linspace(-7.6, 7.6, 25) + (k % 2) * .16:
                g.add(g.lathe([(.09, zc0 - .2), (.09, zc1 + .2)], n=6, size=9), M['core'], T(xr, y, 0) @ np.diag([1.9, 1, 1, 1.]), tone=.75)
    else:
        # fins of 0.13 in are finer than a pixel from about 0.6 m on and crawl: here they are a texture that blurs with distance
        for x, s in ((xf - .32, 1), (xb + .32, -1)):
            g.add(geo.Mesh([(x, y, z) for z in (zc0 - .1, zc1 + .1) for y in (-8.1, 8.1)], [(s, 0, 0)] * 4, [(y, z) for z in (zc0, zc1) for y in (-8.1, 8.1)], [(0, 1, 3), (0, 3, 2)] if s > 0 else [(0, 3, 1), (0, 2, 3)]), M['fins'], tone=.5)
    # filler and cap, script, overflow pipe
    with g.push(T((xb + xf) / 2, 0, zt)):
        g.add(g.lathe([(1.7, -.05), (1.7, .1, .05), (1.25, .35, .3), (1.12, 1.5, .1), (1.3, 1.5, .04), (1.3, 2.35, .1), (1.0, 2.7, .3), (.35, 2.85, .1), (0, 2.85)]), M['brass'], grime=.3)
        g.add(g.boxab((-1.65, -.22, 2.2), (1.65, .22, 2.65), .15), M['brass'])
        if lod == 0:
            for i in range(24): g.add(g.boxab((1.26, -.05, 1.6), (1.36, .05, 2.25), .02), M['brass'], rot('z', 15 * i))
    if lod < 3: script(g, F(xf + .01) @ T(0, 39.3, 0), 6.2, .07, M['brass'])
    # feet with studs and springs on the frame
    for s in sides(g):
        g.add(g.boxab((XF - 1.9, 8.6, 25.05), (XF - .2, 11.2, 25.3), .06), M['brass'], tone=.3)


def hoses(g):
    """Hoses, clips, lower pipe, studs and the stay to the board: only on a car with its radiator."""
    lod = g.lod
    # hose from the head, lower outlet and pipe on the left
    p = np.array(E(-1.2, 0, 16.85)); q = np.array([47.2, 0, 39.7])
    d = norm(q - p)
    g.add(g.tube([tuple(p - d * .4), tuple(p + (q - p) * .5), tuple(q)], 1.42), M['hose'], tone=.15, grime=.5)
    for t in (.12, .72):
        c = p + (q - p) * t; g.add(g.ring(1.52, 1.4, .5, .03), M['steel'], T(*c) @ align(d), tone=.6)
        g.add(g.boxab((1.45, -.3, 0), (1.95, .3, .5), .08), M['steel'], T(*c) @ align(d))
    lo = [E(6.7, 5.5, 5.9), E(4.0, 5.6, 5.2), E(-1.0, 5.4, 4.6), (47.2, 5.2, 24.4)]
    P = g.curve(lo, per=(6, 3, 1, 1)[lod])
    g.add(g.tube(P, .95), M['scale'], tone=.35)
    for i, (a, b2) in enumerate(((0, .22), (.76, 1.0))):
        k0, k1 = int(a * (len(P) - 1)), max(int(a * (len(P) - 1)) + 1, int(b2 * (len(P) - 1)))
        g.add(g.tube(P[k0:k1 + 1], 1.2), M['hose'], tone=.15)
        mid = P[(k0 + k1) // 2]; dd = norm(P[k1] - P[k0]); g.add(g.ring(1.3, 1.15, .45, .03), M['steel'], T(*mid) @ align(dd), tone=.6)
    # studs with springs, stay rod to the board
    for s in sides(g):
        g.add(g.bolt(.4, .25, castle=True, cotter=True), M['steel'], T(XF - 1.0, 10.4, 25.3))
        g.add(g.helix(.36, .16, 5, .06), M['steel'], T(XF - 1.0, 10.4, 21.0))
    g.add(g.tube([(47.2, 0, 41.2), (22.4, 0, 43.6)], .19), M['japan'], tone=.4); g.add(g.bolt(.42, .2), M['steel'], T(22.45, 0, 43.6) @ rot('y', 90)); g.add(g.bolt(.42, .2), M['steel'], T(46.6, 0, 41.26) @ rot('y', 90))


# ------------------------------------------------------------------ wheels (hub at the origin, axle along +Y outwards)
def wheel(g, rear):
    lod = g.lod
    sec, Rr = (3.45, 11.55) if rear else (3.0, 12.0)           # tyre section, rim seat radius
    Ro = 15.0; n = (128, 72, 40, 20)[lod]; w = sec / 2
    c = Ro - w * .98
    # casing: round section, flattened tread band, beads into the clincher rim (revolved about Y)
    with g.push(rot('x', -90)):                               # local z = +Y outwards
        prof = []
        for t in np.linspace(-138, 138, (26, 13, 8, 5)[lod]):
            a = math.radians(t); r = c + w * math.cos(a) ; z = w * math.sin(a)
            r = min(r, Ro - .02 * abs(z)); prof.append((r, z))
        prof = [(Rr - .05, -w * .55)] + prof + [(Rr - .05, w * .55)]
        g.add(g.lathe([(p[0], p[1]) for p in prof], n=n), M['tyre'], grime=.35)
        if lod < 2:                                          # mould ribs beside the tread
            for z in (-.62 * w, .62 * w):
                r = c + w * math.cos(math.asin(.62)); g.add(g.lathe([(r - .06, z - .09), (r + .045, z - .03), (r + .045, z + .03), (r - .06, z + .09)] if z > 0 else [(r - .06, z - .09), (r + .045, z - .03), (r + .045, z + .03), (r - .06, z + .09)], n=n), M['tyre'], tone=.55)
        # clincher rim: hooked channel; felloe with rounded inner corners
        rw = w * .92
        rim = [(Rr - .1, -rw + .3), (Rr + .42, -rw + .36, .1), (Rr + .5, -rw + .06, .1), (Rr + .2, -rw - .1, .1), (Rr - .5, -rw + .02, .1), (Rr - .5, rw - .02, .1), (Rr + .2, rw + .1, .1), (Rr + .5, rw - .06, .1), (Rr + .42, rw - .36, .1), (Rr - .1, rw - .3)]
        # the visible side of the rim is its outside, so the profile runs from bead to bead round the inner face
        m = g.lathe(rim, n=n)
        if m is not None:
            m.N = -m.N; m.F = m.F[:, ::-1]; g.add(m, M['wheel'], tone=.55, grime=.35)
        fi = Rr - 1.75
        m = g.lathe([(Rr - .3, -.82), (Rr - .34, -.84, .06), (fi + .35, -.8, .2), (fi, -.5, .3), (fi, .5, .3), (fi + .35, .8, .2), (Rr - .34, .84, .06), (Rr - .3, .82)], n=n)
        if m is not None:
            m.N = -m.N; m.F = m.F[:, ::-1]; g.add(m, M['wheel'], grime=.4)
        # hub: flange plates, barrel, brake drum (rear)
        g.add(g.lathe([(0, -.62), (2.95, -.62, .06), (2.95, -.42, .06), (2.6, -.4)]), M['wheel'], tone=.35)
        g.add(g.lathe([(2.6, .4), (2.95, .42, .06), (2.95, .62, .08), (1.6, .74, .2), (1.42, 1.1, .2), (1.3, 2.3, .06), (1.18, 2.36, .02), (1.18, 3.1, .06), (.8, 3.12, .04), (.78, 2.7), (.55, 2.66), (0, 2.66)]), M['wheel'], tone=.35)
        g.add(g.lathe([(1.2, 2.36), (1.26, 2.4)] + [(1.17 + .05 * (i % 2), 2.42 + i * .055) for i in range(12)] + [(1.1, 3.12, .03), (.8, 3.14)]), M['steel'], grime=.6) if lod == 0 else None
        g.add(g.bolt(.66, .22, castle=True, cotter=True, washer=True), M['steel'], T(0, 0, 2.68), grime=.6)
        if rear:
            g.add(g.lathe([(0, -.95), (3.9, -.95, .1), (4.02, -.85, .08), (4.02, -.62)][::1] if False else [(3.72, -1.98), (4.12, -1.98, .04), (4.12, -1.86, .04), (4.02, -1.82), (4.02, -.72, .12), (3.8, -.62, .1), (2.4, -.62)], n=(56, 24, 12, 8)[lod]), M['wheel'], tone=.3)
            g.add(g.lathe([(3.8, -.7), (3.8, -1.98)][::-1] if False else [(3.86, -1.98), (3.86, -.7), (2.2, -.7)][::-1], n=(56, 24, 12, 8)[lod]), M['iron'], tone=.4)
        else:
            g.add(g.lathe([(.95, -2.1), (1.55, -2.1, .06), (1.6, -1.2, .2), (1.75, -.62, .3)]), M['wheel'], tone=.35)
        for i in range(6):
            a = 60 * i + 15
            g.add(g.bolt(.42, .16), M['wheel'], rot('z', a) @ T(2.35, 0, .6), tone=.6); g.add(g.rivet(.4), M['wheel'], rot('z', a) @ T(2.35, 0, -.62) @ rot('x', 180))
    # twelve spokes: wedge-shaped at the hub, oval above, round tenon at the felloe
    prof = [(1.5, .78, .40), (2.95, .82, .74), (3.55, .72, .78), (4.6, .58, .66), (6.5, .5, .57), (fi - .8, .5, .56), (fi + .05, .56, .6)]
    k = (14, 8, 5, 4)[lod]
    if lod >= 2: prof = [prof[0], prof[2], prof[4], prof[-1]] if lod == 2 else [prof[1], prof[-1]]
    sp = []
    for i in range(12):
        th = math.radians(30 * i)
        ax = np.array([math.cos(th), 0, math.sin(th)]); tg = np.array([-math.sin(th), 0, math.cos(th)]); yy = np.array([0, 1.0, 0])
        V, N, UV, Fc = [], [], [], []
        for j, (r, a, b) in enumerate(prof):
            for q in range(k + 1):
                t = 2 * math.pi * q / k; ct, st = math.cos(t), math.sin(t)
                e = 2.6 if j < 2 else 2.15                   # squarer near the hub
                sx = math.copysign(abs(ct) ** (2 / e), ct) * a; sy = math.copysign(abs(st) ** (2 / e), st) * b
                V.append(ax * r + yy * sx + tg * sy); N.append(norm(yy * ct / a + tg * st / b)); UV.append((t * .6, r))
        for j in range(len(prof) - 1):
            for q in range(k):
                o = j * (k + 1) + q; Fc += [(o, o + 1, o + k + 2), (o, o + k + 2, o + k + 1)]
        m = geo.Mesh(V, N, UV, Fc); a_, b_, c_ = (m.V[m.F[:, z]] for z in range(3))
        if np.sum(np.einsum('ij,ij->i', np.cross(b_ - a_, c_ - a_), m.N[m.F[:, 0]])) < 0: m.F = m.F[:, ::-1]
        g.add(m, M['wheel'], tone=.35 + .3 * ((i * 5) % 7) / 7, grime=.4)
    # valve stem
    g.add(g.lathe([(0, 0), (.16, 0), (.16, 1.2), (.24, 1.22, .03), (.24, 1.75, .06), (0, 1.8)]), M['brass'], rot('y', 105) @ T(0, 0, fi + .1) @ rot('x', 180) @ T(0, 0, 0))


def wheel_f(g): wheel(g, False)
def wheel_r(g): wheel(g, True)


GROUPS = dict(frame=frame, brackets=brackets, springs=springs, front_axle=front_axle, rear_axle=rear_axle, front_guards=front_guards,
              tank=tank, tank_fit=tank_fit, motor=motor, dash=dash, muffler=muffler, pans=pans, radiator=radiator, hoses=hoses, wheel_f=wheel_f, wheel_r=wheel_r)
