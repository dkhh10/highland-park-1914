"""What carries the cars: stands, trucks and boxes of 1913; rails, chain, hoist, platforms, slides, racks and starter of 1914.
Inches; +X along the car or the line, +Y left, +Z up, floor at z = 0 unless noted. Sources: docs/showpiece/facts_cars.md.
Timber sizes, bolt sizes and small shapes are estimates in period practice.
"""
import inspect
import math
from functools import partial

import numpy as np

import geo
from geo import T, S, rot, align, casting, norm, smin, smax
from car import M, sides

CLEAR = 144.0        # soffit of the ground storey, plant.json (estimate 12 ft)


def beam(g, a, b, mat='pine', r=.12, tone=.5, grime=.7, M4=None, seed=0):
    """Timber from corner a to corner b; grain along its longest side, never the same piece twice."""
    a, b = np.array(a, float), np.array(b, float); d = np.abs(b - a); m = g.box(*d, r=r)
    if m is None: return
    L = int(np.argmax(d)); n = np.argmax(np.abs(m.N), 1); o = [i for i in range(3) if i != L]
    v = np.where(n == o[0], m.V[:, o[1]], m.V[:, o[0]]); q = (seed * 7.31 + a[0] * .37 + a[1] * .53 + a[2] * .71)
    m.UV = np.column_stack([m.V[:, L] + 40 * math.sin(q), v + 23 * math.sin(q * 1.7)])
    end = n == L; m.UV[end] = np.column_stack([m.V[end][:, o[0]] * .3 + 9, m.V[end][:, o[1]]])
    t = T(*((a + b) / 2)); g.add(m, M[mat], t if M4 is None else M4 @ t, tone=tone + .22 * math.sin(q * 3.1), grime=grime)


def plank(g, p, q, w, t, up=(0, 0, 1), mat='pine', **k):
    """Board between two points: w across, t thick (t along `up`)."""
    p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); x = d / L
    u = np.array(up, float); u = norm(u - x * (u @ x)); y = np.cross(u, x); A = np.eye(4); A[:3, 0], A[:3, 1], A[:3, 2], A[:3, 3] = x, y, u, p
    beam(g, (0, -w / 2, -t / 2), (L, w / 2, t / 2), mat, M4=A, seed=p.sum() + q[0] * .3, **k)


def nails(g, pts, axis=(0, 0, 1), d=.22):
    if g.lod: return
    for p in pts: g.add(g.rivet(d), M['scale'], T(*p) @ align(axis), grime=.9)


def angle(g, p, q, w=2.0, t=.22, up=(0, 0, 1), mat='machine', **k):
    g.add(g.sweep([(0, 0), (w, 0, .04), (w, t, .06), (t, t, .1), (t, w, .06), (0, w, .04)], [p, q], up=up), M[mat], **k)


# ------------------------------------------------------------------ 1913
def horse(g):
    """Tall horse under the frame: two built-up posts with splayed boards and a foot (R057), a beam across."""
    beam(g, (-1.9, -17, 18.2), (1.9, 17, 22.0), tone=.6)
    for s in sides(g):
        beam(g, (-1.8, 9.6, 1.6), (1.8, 13.3, 18.2)); beam(g, (-7.5, 9.0, 0), (7.5, 14.0, 1.6), tone=.3)
        for x in (-1, 1):
            plank(g, (x * 6.4, 11.4, 1.6), (x * 2.2, 11.4, 16.8), 4.2, 1.0, up=(x, 0, .3))
            nails(g, [(x * 2.75, 10.6 + 1.7 * i, 15.4) for i in range(2)], (x, 0, .3))
        nails(g, [(dx, 13.3, z) for dx in (-1, 1) for z in (17.2, 15.6)], (0, 1, 0))
    plank(g, (-2.4, -11.5, 5.0), (-2.4, 11.5, 14.5), 3.4, .9, up=(1, 0, 0)); plank(g, (2.4, -11.5, 14.5), (2.4, 11.5, 5.0), 3.4, .9, up=(1, 0, 0))


def axle_stand(g):
    """Short stand under an axle, top 12.55 in, worn notch."""
    beam(g, (-2.6, -4.6, 10.6), (2.6, 4.6, 12.55), tone=.35)
    for s in (1, -1):
        plank(g, (s * 6.0, 0, 0), (s * 1.9, 0, 11.2), 7.6, 1.5, up=(s, 0, .3)); nails(g, [(s * 2.7, y, 9.6) for y in (-2.4, 0, 2.4)], (s, 0, .3))
    beam(g, (-4.6, -3.0, 4.0), (4.6, 3.0, 5.2)); beam(g, (-6.9, -4.6, 0), (-4.8, 4.6, 1.2)); beam(g, (4.8, -4.6, 0), (6.9, 4.6, 1.2))


def truck(g):
    """Four-wheel platform truck: oak sills, plank deck at 17 in, iron corner plates, stake pockets, tee handle."""
    L, W, H = 33.0, 14.0, 17.0
    for s in sides(g):
        beam(g, (-L, W - 3.2, H - 5.2), (L, W - .6, H - 1.6), 'deck', tone=.5)
        for x in (-23.6, 23.6):
            g.add(g.plate([(-3.6, 0), (3.6, 0), (1.5, -5.6, .8), (-1.5, -5.6, .8)], .4), M['machine'], T(x, W - 1.6, H - 5.2) @ rot('x', 90))
            for dx in (-2.4, 2.4): g.add(g.bolt(.4, .2), M['steel'], T(x + dx, W - .6, H - 3.4) @ rot('x', -90))
        for x in (-30.5, 30.5):
            g.add(g.boxab((x - 1.4, W - .7, H - 5.4), (x + 1.4, W + 1.3, H - 5.0), .05), M['machine']); g.add(g.boxab((x - 1.4, W + 1.0, H - 5.4), (x + 1.4, W + 1.3, H - 1.4), .05), M['machine'])
    n = 8
    for i in range(n):
        w = 2 * W / n; y = -W + i * w; beam(g, (-L - .6 * math.sin(i * 2.3), y + .06, H - 1.6), (L + .6 * math.sin(i * 1.7), y + w - .08, H + .06 * math.sin(i * 5)), 'deck', r=.1, tone=.45, grime=.9)
        nails(g, [(x, y + w / 2, H) for x in (-31.5, -23, 0, 23, 31.5)])
    for x in (-31, -15, 0, 15, 31): beam(g, (x - 1.4, -W + 3.2, H - 5.0), (x + 1.4, W - 3.2, H - 1.6), 'deck')
    for x in (-23.6, 23.6): g.add(g.cyl(.6, 2 * W - 1.0, .06), M['steel'], T(x, -W + .5, 6.7) @ rot('x', -90))
    # push bar at the rear
    P = g.bend([(-31.5, -11.5, H - 3), (-34.5, -11.5, H + 2), (-38.5, -11.5, 37), (-38.5, 11.5, 37), (-34.5, 11.5, H + 2), (-31.5, 11.5, H - 3)], 2.6)
    g.add(g.tube(P, .62), M['machine'], tone=.6)
    g.add(g.tube([(-36.8, -11.5, 27.5), (-36.8, 11.5, 27.5)], .45), M['machine'])


def truck_wheel(g):
    """Cast-iron truck wheel, 13.4 in (0.17 m radius), axle along Y."""
    with g.push(rot('x', -90)):
        g.add(g.lathe([(5.7, -1.0), (6.6, -1.05, .1), (6.7, 0), (6.6, 1.05, .1), (5.7, 1.0), (5.55, .4, .2), (5.4, 0), (5.55, -.4, .2), (5.7, -1.0)], n=(48, 26, 16, 10)[g.lod]), M['iron'], tone=.35, grime=.8)
        g.add(g.lathe([(.6, -1.3), (1.5, -1.3, .1), (1.5, 1.3, .1), (.6, 1.3)]), M['iron'], grime=.9); g.add(g.cyl(.6, 1.0, .1), M['steel'], T(0, 0, 1.0))
        for i in range(5): g.add(g.sweep([(-.6, -.32, .15), (.6, -.32, .15), (.6, .32, .15), (-.6, .32, .15)], [(1.2, 0, 0), (3.4, .35, 0), (5.7, 0, 0)], up=(0, 0, 1)), M['iron'], rot('z', 72 * i), tone=.35, grime=.7)


def truck_rack(g):
    """End frames with two rails that carry axles, frames, wheels and dashes on a truck; sits on the deck (z = 17)."""
    for s in sides(g):
        for x in (-30.5, 30.5): beam(g, (x - 1.0, 12.4, 12), (x + 1.0, 14.9, 47), tone=.6)
        for z in (30.5, 44.5): beam(g, (-34, 11.0, z), (34, 12.5, z + 3.2), tone=.5); nails(g, [(x, 12.5, z + 1.6) for x in (-30.8, -29.9, 29.9, 30.8)], (0, 1, 0))
    for x in (-30.5, 30.5):
        beam(g, (x - .8, -12.4, 41.5), (x + .8, 12.4, 44.5)); plank(g, (x, -11.8, 19), (x, 11.8, 40), 3, .9, up=(1, 0, 0))


def irons(g):
    """The front guard and lamp irons, truss rods, rock shaft and brake rods of one car, each lying flat on the floor (Page 1915 p.34 for the shapes)."""
    flat = lambda pts, r, at, tone=.5: g.add(g.tube(g.bend([(x, y, r) for x, y in pts], 1.6), r), M['japan'], T(*at, 0) if len(at) == 2 else T(at[0], at[1], 0) @ rot('z', at[2]), tone=tone)
    for k, (x, y, t) in enumerate(((-15, 3, 12), (-13, -5.5, 191))):
        flat([(0, 0), (2.6, .9), (11.8, 10.0), (15.4, 10.1)], .38, (x, y, t))                       # guard iron with its foot
        with g.push(T(x, y, 0), rot('z', t)): g.add(g.boxab((-1.4, -1.0, 0), (.5, 1.0, .4), .1), M['japan']); g.add(g.bolt(.42, .1), M['steel'], T(-.5, 0, .4))
    for x, y, t in ((9, 6, -20), (13, -6, 38)):
        flat([(-3.4, 5.9), (-3.4, 0), (3.4, 0), (3.4, 5.9)], .32, (x, y, t))                          # lamp fork
        with g.push(T(x, y, 0), rot('z', t)):
            for q in (-3.4, 3.4): g.add(g.cyl(.44, .22, .05), M['japan'], T(q, 4.3, .32))
    for y, t in ((11.2, 3), (12.6, -1.5)): flat([(-22.4, 0), (-10, 1.8), (10, 1.8), (22.4, 0)], .19, (0, y, t))   # truss rods
    flat([(-27, 0), (-3, .9), (28, 0)], .16, (2, -10.6, -2)); flat([(-27, 0), (4, -.7), (28, 0)], .16, (0, -12.2, 1.5))   # brake rods
    with g.push(T(2, -1.0, 0), rot('z', 7)):                                                          # rock shaft, hand lever down on its side
        g.add(g.tube([(-13.2, 0, .45), (13.6, 0, .45)], .42), M['japan']); g.add(g.tube(g.bend([(12.9, .3, .5), (13.4, 7, .5), (15.2, 14, .5), (16.4, 21, .6)], 2), .4), M['japan'], tone=.6)
        g.add(g.tube([(12.2, 2.0, .35), (15.0, 17.0, .4)], .11), M['steel'])


def crate(g):
    """Open parts box, 22 x 14 x 9 in, with nuts and bolts in it."""
    for s in sides(g): beam(g, (-11, 6.2, .8), (11, 7, 9.2)); nails(g, [(x, 7, z) for x in (-10.4, 10.4) for z in (2, 4.6, 7.4)], (0, 1, 0))
    for x in (-1, 1):
        beam(g, (x * 11, -7, .8), (x * 11.8, 7, 9.0)); beam(g, (x * 11.8, -4, 5.4), (x * 12.8, 4, 7.0))
    beam(g, (-11, -6.2, .8), (11, 6.2, 1.6))
    rng = np.random.default_rng(3); n = (150, 60, 14, 0)[g.lod]
    g.add(g.plate([(-10.8, -6.1), (10.8, -6.1), (10.8, 6.1), (-10.8, 6.1)], .3, bev=0), M['chain'], T(0, 0, 5.6), tone=.2)
    for i in range(n):
        x, y = rng.uniform(-10, 10), rng.uniform(-5.4, 5.4); A = T(x, y, 6.0 + .9 * math.cos(x * .25) * math.cos(y * .3) + rng.uniform(-.3, .3)) @ rot('z', rng.uniform(0, 360)) @ rot('x', rng.uniform(0, 180))
        if i % 3: g.add(join_bolt(g, .4, 1.4 + (i % 4) * .5), M['chain' if i % 5 else 'steel'], A, tone=rng.uniform(.2, .9))
        else: g.add(g.ring(.42, .2, .34, .03, n=6), M['steel'], A, tone=rng.uniform(.2, .8))


def join_bolt(g, d, L):
    return geo.join([g.hex(d * 1.55, d * .7), g.cyl(d / 2, L, .03, n=8 if g.lod == 0 else 5)]) if not g.small(d) else geo.join([g.box(d, d, L, 0)])


def can(g):
    """Five-gallon can with spout, for gasoline, water and oil."""
    g.add(g.lathe([(0, .3), (5.2, .3), (5.3, 0, .05), (5.45, 0, .05), (5.4, .6), (5.4, 11.6, .1), (5.5, 11.8, .08), (5.3, 12.1, .1), (2.2, 14.6, .4), (1.3, 15.2, .2), (1.3, 16.3, .05), (1.55, 16.3, .04), (1.55, 17.0, .1), (0, 17.1)]), M['terne'], grime=.9, tone=.4)
    g.add(g.tube(g.bend([(4.6, 0, 13.0), (4.4, 0, 18.6), (-4.4, 0, 18.6), (-4.6, 0, 13.0)], 2.5), .2), M['steel'])
    g.add(g.tube(g.curve([(3.6, 0, 13.8), (6.6, 0, 16.2), (8.6, 0, 18.0), (10.4, 0, 17.6)]), .55, scale=None), M['terne'], tone=.3)
    for z in (4.0, 8.0): g.add(g.ring(5.5, 5.35, .24, .08), M['terne'], T(0, 0, z), tone=.7)


def cradle(g):
    """Wooden cradle a motor stands in: two cross pieces cut to the pan, two runners."""
    for y in (-8.2, 6.2): beam(g, (-19, y, 0), (21, y + 2, 2.4), tone=.4)
    for x, r in ((-9.0, 9.8), (15.5, 4.4)):
        o = [(-11, 2.4), (11, 2.4), (11, 9.0), (r, 9.0)] + [(r * math.cos(t), 12.4 - (r + (0 if r > 6 else -.6)) * math.sin(t) * .97) for t in np.linspace(.35, math.pi - .35, (12, 7, 4, 3)[g.lod])] + [(-r, 9.0), (-11, 9.0)]
        g.add(g.plate(o, 2.0), M['pine'], T(x - 1, 0, 0) @ np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]]), tone=.6, grime=.8)


def tools(g):
    """A fitter's things on the floor: open tray with handle, wrenches, hammer, a drift, loose nuts (estimate)."""
    for y in (-4.6, 4.6): beam(g, (-9, y - .35, 0), (9, y + .35, 3.6), grime=1)
    for x in (-9, 9): plank(g, (x, -4.9, 2.9), (x, 4.9, 2.9), 5.8, .7, up=(1, 0, 0), grime=1)
    beam(g, (-9, -4.6, 0), (9, 4.6, .6)); g.add(g.cyl(.5, 18, .05), M['pine'], T(-9, 0, 5.2) @ rot('y', 90), tone=.2, grime=1)
    def wrench(L, A, mat='scale'):
        with g.push(A):
            g.add(g.plate([(-L / 2 + .8, -.38, .2), (L / 2 - .8, -.3, .2), (L / 2 - .3, -.9, .3), (L / 2 + .9, -.8, .3), (L / 2 + .3, -.35, .1), (L / 2 + .3, .35, .1), (L / 2 + .9, .8, .3), (L / 2 - .3, .9, .3), (L / 2 - .8, .3, .2), (-L / 2 + .8, .38, .2), (-L / 2 + .3, .8, .3), (-L / 2 - .8, .7, .3), (-L / 2 - .3, .3, .1), (-L / 2 - .3, -.3, .1), (-L / 2 - .8, -.7, .3), (-L / 2 + .3, -.8, .3)], .3), M[mat], tone=.5, grime=.9)
    wrench(9, T(1, -1.6, .8) @ rot('z', 8)); wrench(7.5, T(-2, 1.4, .9) @ rot('z', -14) @ rot('x', 8)); wrench(11, T(16, -5, .02) @ rot('z', 62), 'steel'); wrench(8, T(-15, 6, .02) @ rot('z', 155))
    with g.push(T(13, 7, .75) @ rot('z', 24)):
        g.add(g.tube([(-6.5, 0, 0), (5.6, 0, .1)], .48), M['pine'], tone=.3, grime=1.2)
        g.add(g.sweep([(-.6, -.6, .15), (.6, -.6, .15), (.6, .6, .15), (-.6, .6, .15)], [(5.6, -1.9, .1), (5.6, 2.1, .1)]), M['steel'], tone=.3)
    rng = np.random.default_rng(21)
    for i in range((12, 5, 0, 0)[g.lod]): g.add(g.ring(.4, .2, .32, .03, n=6), M['steel'], T(rng.uniform(-20, 22), rng.uniform(-12, 12), 0) @ rot('z', rng.uniform(0, 60)), tone=rng.uniform(.2, .8), grime=.8)


def barrel(g):
    prof = [(0, .8), (8.6, .8), (8.8, 0, .1), (9.4, 0, .1), (11.2, 8, 3), (11.8, 15, 5), (11.2, 22, 3), (9.4, 30, .1), (8.8, 30, .1), (8.6, 29.2), (0, 29.2)]
    m = g.lathe(prof, n=(56, 28, 14, 8)[g.lod])
    if m: m.UV = m.UV[:, ::-1]
    g.add(m, M['pine'], tone=.35, grime=.8)
    for z, r in ((1.6, 9.95), (6.4, 11.05), (22.4, 11.2), (27.2, 9.95)): g.add(g.ring(r + .12, r - .3, 1.5, .03, n=(56, 28, 14, 8)[g.lod]), M['machine'], T(0, 0, z), grime=.9)


def bench(g):
    """Plank bench with a machinist's vise, tools and tins; 72 x 26 x 33 in."""
    for i in range(4): beam(g, (-36, -13 + 6.5 * i + .05, 31.2), (36, -6.6 + 6.5 * i, 33.0 + .05 * math.sin(i * 3)), 'deck', grime=1)
    for x in (-32, 32):
        for y in (-11, 11): beam(g, (x - 1.8, y - 1.8, 0), (x + 1.8, y + 1.8, 31.2))
        beam(g, (x - .8, -11, 27), (x + .8, 11, 31))
    beam(g, (-34, -12.6, 27.4), (34, -11.2, 31.0)); beam(g, (-34, -11, 8), (34, 11, 9.2), 'deck', tone=.3)
    with g.push(T(-22, -9.5, 33)):
        g.add(g.lathe([(0, 0), (3.2, 0, .1), (3.2, .6, .2), (1.9, 1.0, .3), (1.7, 3.0, .3), (0, 3.0)]), M['machine'])
        for y0, y1 in ((-3.2, -.3), (.2, 3.6)): g.add(g.boxab((-1.6, y0, 2.6), (1.6, y1, 6.2), .35), M['machine']); g.add(g.boxab((-2.3, (y1 if y0 < 0 else y0) - .35, 5.6), (2.3, (y1 if y0 < 0 else y0) + .35, 6.9), .1), M['steel'])
        g.add(g.cyl(.5, 7, .05), M['steel'], T(0, -8, 4.2) @ rot('x', -90)); g.add(g.cyl(.26, 7, .1), M['steel'], T(-3.5, -7.6, 4.2) @ rot('y', 90))
    rng = np.random.default_rng(11)
    for i in range((9, 7, 3, 0)[g.lod]):
        x, y = rng.uniform(-10, 33), rng.uniform(-10, 10)
        g.add(g.boxab((-4.2, -.45, 0), (4.2, .45, .35), .12), M['steel'], T(x, y, 33.05) @ rot('z', rng.uniform(0, 180)), tone=rng.uniform(.2, .8), grime=.9)
    for x, y, r, h in ((12, 8, 2.1, 4.8), (17, 9, 1.8, 4.2), (27, -7, 2.6, 6.0)): g.add(g.lathe([(0, .1), (r, 0, .05), (r, h, .05), (r - .1, h), (r - .1, .4), (0, .4)]), M['terne'], T(x, y, 33), tone=.3, grime=.9)


def bin_rack(g):
    """Three-deck whitewashed box rack for small and long parts (S001 leaf 168, lower plate); 72 x 24 x 50 in."""
    for x in (-35, 0, 35):
        for y in (-11, 11): beam(g, (x - 1, y - 1, 0), (x + 1, y + 1, 50), 'whitepaint', tone=.5)
    for z in (6, 21, 36):
        beam(g, (-36, -11.5, z), (36, 11.5, z + 1), 'whitepaint', tone=.35)
        for y in (-12.4, 11.6): beam(g, (-36, y, z), (36, y + .8, z + 5.4), 'whitepaint', tone=.6)
    rng = np.random.default_rng(5)
    for z in (7, 22, 37):
        for i in range((26, 12, 5, 0)[g.lod]):
            x, y = rng.uniform(-32, 32), rng.uniform(-9, 9); k = i % 3
            if k == 0: g.add(g.cyl(rng.uniform(.8, 1.6), rng.uniform(5, 9), .1), M['iron'], T(x, y, z + 1.4) @ rot('z', rng.uniform(-20, 20)) @ rot('y', 90), tone=rng.uniform(.2, .7))
            elif k == 1: g.add(g.boxab((-3, -1.4, 0), (3, 1.4, 2.2), .3), M['japan'], T(x, y, z) @ rot('z', rng.uniform(0, 180)))
            else: g.add(g.ring(rng.uniform(1.5, 2.6), .9, 1.0, .1), M['steel'], T(x, y, z) @ rot('x', rng.uniform(-25, 25)))


def rods(g):
    """Bundle of radius or truss rods on two bearers, tied with wire (S001 leaf 165)."""
    for x in (-18, 18): beam(g, (x - 1.5, -9, 0), (x + 1.5, 9, 3))
    rng = np.random.default_rng(9)
    n = 0
    for r in range(5):
        for i in range(11 - r):
            if g.lod >= 2 and (i + r) % 2: continue
            x = rng.uniform(-1.6, 1.6); y, z = (i - (10 - r) / 2) * 1.12 + rng.uniform(-.1, .1), 3.55 + r * .98
            g.add(g.tube([(-27 + x, y, z), (27 + x, y + rng.uniform(-.2, .2), z)], .5 if g.lod < 2 else .8), M['japan'], tone=rng.uniform(.3, .7)); n += 1
            if g.lod == 0: g.add(g.cyl(.34, 1.2, .03), M['steel'], T(27 + x, y, z) @ rot('y', 90))
    for x in (-12, 12): g.add(g.tube(g.curve([(x, -6.4, 3.2), (x, -5.4, 6), (x, -3, 8.1), (x, 3, 8.1), (x, 5.4, 6), (x, 6.4, 3.2)]), .08), M['steel'])


# ------------------------------------------------------------------ 1914: rails and chain
BAY = 96.0
RAIL_AT = 15.0


def rail(g, top):
    """8-ft bay, x 0..96, line axis at y = 0: two flat-topped rails of paired bars on angle legs, chain trough between them (R007, leaf 166)."""
    for s in sides(g):
        for y in (RAIL_AT - 1.75, RAIL_AT + .2):          # two bars with a slot
            g.add(g.sweep([(-.78, -.42, .05), (.78, -.42, .05), (.78, 0, .1), (-.78, 0, .1)], [(.06, y + .78, top), (BAY - .06, y + .78, top)]), M['rail'], tone=.5, grime=.35)
        g.add(g.sweep([(-1.8, -.7, .03), (1.8, -.7, .03), (1.8, -.44), (-1.8, -.44)], [(0, RAIL_AT, top), (BAY, RAIL_AT, top)]), M['machine'], grime=.9)
        for d in (-1.55, 1.55): g.add(g.sweep([(-.13, -3.4, .03), (.13, -3.4, .03), (.13, -.7), (-.13, -.7)], [(0, RAIL_AT + d, top), (BAY, RAIL_AT + d, top)]), M['machine'], grime=.8)
        for x in np.arange(6, 96, 12):
            for d in (-.97, .98): g.add(g.lathe([(.3, 0), (.24, .03), (0, .04)]), M['rail'], T(x, RAIL_AT + d, top), tone=.2)
        # splice plate, leg of two angles, flared foot with floor bolts
        g.add(g.boxab((-5, RAIL_AT + 1.68, top - 3.2), (5, RAIL_AT + 1.98, top - .9), .05), M['machine'])
        for x in (-3.6, -1.3, 1.3, 3.6): g.add(g.bolt(.44, .15), M['steel'], T(x, RAIL_AT + 1.98, top - 2.0) @ rot('x', -90), grime=.9)
        for k in (1, -1):
            g.add(g.sweep([(0, 0), (2.0, 0, .05), (2.0, .24, .06), (.24, .24, .1), (.24, 2.0, .06), (0, 2.0, .05)], [(k * .3, RAIL_AT - .3, top - .8), (k * .3, RAIL_AT - .3, 2.4), (k * .9, RAIL_AT - .3, .4)], up=(k, 0, .001), fixed_up=True), M['machine'], grime=.9)
        g.add(g.plate([(-4.2, -2.6, .6), (4.2, -2.6, .6), (4.2, 2.6, .6), (-4.2, 2.6, .6)], .45), M['machine'], T(0, RAIL_AT, 0), grime=1)
        for x in (-3.1, 3.1): g.add(g.bolt(.5, .4), M['steel'], T(x, RAIL_AT + 1.4, .45), grime=1)
        g.add(g.tube([(0, RAIL_AT + .4, 8.0), (BAY, RAIL_AT + .4, 8.0)], .38), M['machine'], grime=.9)       # tie rod low between the legs (leaf 166)
        g.add(g.tube([(0, RAIL_AT - 1, top - 4.0), (20, RAIL_AT - 1, top - 1.0)], .34), M['machine'])
    # cross ties under the trough and at the foot
    zt = top - 6.6
    angle(g, (0, -RAIL_AT, zt - 3.4), (0, RAIL_AT, zt - 3.4), 2.0, .24, up=(0, 0, 1), grime=.9)
    angle(g, (0, -RAIL_AT, 8.0), (0, RAIL_AT, 8.0), 1.8, .22, up=(0, 0, 1), grime=.9)
    for x in (48,): angle(g, (x, -RAIL_AT + 1.4, zt - 3.4), (x, RAIL_AT - 1.4, zt - 3.4), 2.0, .24, grime=.9)
    # trough: two boards with a wearing strip for the rollers
    for s in sides(g):
        beam(g, (0, 2.0, zt - 1.2), (BAY - .1, 3.4, zt + 1.7), 'deck', tone=.3, grime=1.2)
        g.add(g.boxab((0, .95, zt - 1.15), (BAY, 2.0, zt - .85), .03), M['rail'], tone=.3, grime=1)
        for x in (12, 48, 84): g.add(g.bolt(.4, .2), M['steel'], T(x, 3.4, zt + .4) @ rot('x', -90), grime=1)
        g.add(g.boxab((0, 1.2, zt - 16.8), (BAY, 1.5, zt - 16.2), .03), M['machine'], grime=1)              # guide of the return run
    for x in (24, 72): g.add(g.boxab((x - 1, -3.6, zt - 17.0), (x + 1, 3.6, zt - 16.8), .05), M['machine'])


def rail_lo(g): rail(g, 24.5)
def rail_hi(g): rail(g, 26.75)


def _links(g, n, pitch=4.0, z=0.0, roll=1.0):
    for i in range(n):
        x = i * pitch
        with g.push(T(x, 0, z)):
            g.add(g.cyl(roll, 1.5, .06, n=(20, 9, 6, 4)[g.lod]), M['greased'], T(0, -.75, 0) @ rot('x', -90), tone=.5, grime=1)
            if g.lod < 1: g.add(g.cyl(.34, 3.0, .08), M['steel'], T(0, -1.5, 0) @ rot('x', -90), tone=.35, grime=.9)
            o = .9 if i % 2 else 1.2
            for s in (1, -1):
                pl = g.plate([(-.85, -.8, .7), (.4, -.62, .8), (pitch - .4, -.62, .8), (pitch + .85, -.8, .7), (pitch + .85, .8, .7), (pitch - .4, .62, .8), (.4, .62, .8), (-.85, .8, .7)], .24) if g.lod < 1 else g.box(pitch + 1.4, 1.5, .24, 0)
                g.add(pl, M['chain'], T(0, s * o + (.12 if s > 0 else .12), 0) @ rot('x', 90) @ (T(0, 0, 0) if g.lod < 1 else T(pitch / 2, 0, .12)), tone=.35 + .2 * (i % 3), grime=.8)


def chain(g):
    """8-ft run of the chain at z = 0 (roller centres), 24 links of 4 in; moved along and wrapped every 8 in."""
    _links(g, 24)


def dog(g):
    """Pusher behind the rear axle housing: forged lug on two chain links with a shoe of hardwood."""
    g.add(g.boxab((-3.4, -1.7, -.4), (3.4, 1.7, .9), .12), M['machine'], grime=.9)
    g.add(g.sweep([(-.6, -1.3, .15), (.6, -1.3, .15), (.6, 1.3, .15), (-.6, 1.3, .15)], [(-2.6, 0, .5), (-1.2, 0, 3.6), (.5, 0, 5.8)], up=(1, 0, 0)), M['machine'], tone=.6)
    beam(g, (.4, -2.2, 3.8), (1.9, 2.2, 7.4), 'pine', tone=.3); g.add(g.tube([(-3.2, 0, .8), (.6, 0, 4.6)], .5), M['machine'])
    for y in (-1.1, 1.1): g.add(g.bolt(.44, .2), M['steel'], T(-.4, y, 5.4) @ rot('y', -90), grime=.8)


def sprocket(g):
    """Cast sprocket wheel, 12 teeth of 4 in, axle along Y at the origin."""
    R = 4.0 / (2 * math.sin(math.pi / 12)); n = 12; o = []
    for i in range(n):
        a = 2 * math.pi * i / n
        for da, r in ((-.115, R - .55), (-.07, R + .45), (-.03, R + 1.35), (.03, R + 1.35), (.07, R + .45), (.115, R - .55), (.18, R - 1.08), (.262, R - 1.2), (.344, R - 1.08)):
            o.append((r * math.cos(a + da), r * math.sin(a + da)))
    g.add(g.plate(o, 1.2, holes=[(4.3 * math.cos(q), 4.3 * math.sin(q), 1.25) for q in np.radians(np.arange(36, 396, 72))], bev=.1), M['iron'], T(0, .6, 0) @ rot('x', 90), tone=.4, grime=.9)
    g.add(g.lathe([(0, -2.6), (1.9, -2.6, .1), (1.9, 2.6, .1), (0, 2.6)]), M['iron'], rot('x', -90)); g.add(g.cyl(1.1, 34, .06), M['steel'], T(0, -17, 0) @ rot('x', -90), grime=.8)
    g.add(g.boxab((-.2, 1.9, .9), (.2, 2.9, 1.45), .03), M['steel'])


def idler(g):
    """South end frame of a chain: two wide flat uprights, bearings on take-up screws; axle at the origin, floor at z = -FLOOR (R007)."""
    F = 12.42
    for s in sides(g):
        g.add(g.sweep([(-2.0, -.5, .1), (2.0, -.5, .1), (2.0, .5, .1), (-2.0, .5, .1)], g.bend([(-7.5, 8.2, -F + .5), (-1.5, 7.6, -F + 1.0), (-.6, 6.4, -F + 5), (-.6, 6.2, 5.2)], 2.0), up=(1, 0, 0.001), roll=None), M['machine'], grime=.9)
        g.add(g.boxab((-6, 5.0, -3.4), (9, 7.4, -2.2), .15), M['machine']); g.add(g.boxab((-6, 5.0, 2.2), (9, 7.4, 3.4), .15), M['machine'])
        g.add(g.boxab((-2.5, 4.6, -2.2), (2.5, 7.8, 2.2), .4), M['iron'], tone=.4, grime=1)
        g.add(g.lathe([(0, 0), (1.9, 0, .1), (1.9, 1.0, .2), (1.2, 1.2, .1), (0, 1.2)]), M['iron'], T(0, 7.6, 0) @ rot('x', -90))
        g.add(g.cyl(.55, 12, .05), M['steel'], T(-13.5, 6.2, 0) @ rot('y', 90), grime=.8)
        for x in (-9.4, -7.6): g.add(g.bolt(.9, 0), M['steel'], T(x, 6.2, 0) @ rot('y', 90))
        g.add(g.boxab((-7.4, 4.6, -3.4), (-6, 7.8, 3.4), .15), M['machine'])
        g.add(g.lathe([(0, 0), (.5, 0), (.5, .4, .05), (.8, .45, .08), (.8, 1.3, .2), (0, 1.4)]), M['brass'], T(0, 6.2, 3.4))
    # small cover plate over the wheel
    g.add(g.sweep([(-2.6, -.08), (2.6, -.08), (2.6, .08), (-2.6, .08)], [(9.6 * math.cos(t), 0, 9.6 * math.sin(t)) for t in np.linspace(1.0, 1.75, (8, 4, 2, 2)[g.lod])], up=(0, 1, 0), roll=[90] * (8, 4, 2, 2)[g.lod]), M['machine'])


def drive(g):
    """North end drive of a chain (R015 to R017): countershaft with a spur pair beside the rail, belt casing of riveted sheet steel up to the soffit,
    dark to breast height, light above. Floor origin on the line axis at the head shaft; casing on the left (-X is upstream)."""
    zs = 12.42
    for s in sides(g):
        g.add(g.boxab((-7, 6.0, 0), (7, 9.0, 1.2), .2), M['machine'], grime=1); g.add(g.sweep([(-4.5, -.9, .2), (4.5, -.9, .2), (4.5, .9, .2), (-4.5, .9, .2)], [(0, 7.5, 1.0), (0, 7.5, zs - 2)], scale=[1, .62], up=(0, 1, 0), fixed_up=True), M['machine'], grime=.9)
        g.add(g.boxab((-2.8, 5.6, zs - 2.3), (2.8, 9.4, zs + 2.4), .6), M['machine']); g.add(g.lathe([(0, 0), (.5, 0), (.5, .4, .05), (.8, .45, .08), (.8, 1.3, .2), (0, 1.4)]), M['brass'], T(0, 7.5, zs + 2.4))
    g.add(g.cyl(.62, 52, .06), M['steel'], T(0, -46, zs) @ rot('x', -90), grime=.8)
    # large gear behind a guard, pinion shaft and pulley inside the casing
    with g.push(T(0, -35.4, zs), rot('x', 90)):
        n = 54; k = (1, 1, 0, 0)[g.lod]
        o = [((11.2 if (i % 4) in (1, 2) else 10.2) * math.cos(2 * math.pi * i / (4 * n)), (11.2 if (i % 4) in (1, 2) else 10.2) * math.sin(2 * math.pi * i / (4 * n))) for i in range(4 * n)] if k else g.circle(10.8)
        g.add(g.plate(o, 2.4, holes=[(6.2 * math.cos(q), 6.2 * math.sin(q), 2.3) for q in np.radians(np.arange(0, 360, 60))], bev=.0), M['iron'], tone=.35, grime=1.2)
        g.add(g.lathe([(0, -1), (2.6, -1, .15), (2.6, 3.4, .15), (0, 3.4)]), M['iron'])
    x0, x1, y0, y1 = -15.0, 15.0, -46.0, -36.5
    # tapered casing: plates with corner angles, rivets, a door; floor to soffit
    def side(z0, z1, wa, wb, mat, tone):
        o = [(-wa, z0), (wa, z0), (wb, z1), (-wb, z1)]
        A = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])
        for y in (y0, y1 - .12): g.add(g.plate(o, .12, bev=.02), M[mat], T(0, y, 0) @ A, tone=tone, grime=.5)
        for s in (1, -1):
            a, b = (s * wa, z0), (s * wb, z1); g.add(g.sweep([(-(y1 - y0) / 2, -.06), ((y1 - y0) / 2, -.06), ((y1 - y0) / 2, .06), (-(y1 - y0) / 2, .06)], [(a[0], (y0 + y1) / 2, a[1]), (b[0], (y0 + y1) / 2, b[1])], up=(s, 0, 0)), M[mat], tone=tone, grime=.5)
            for y in (y0 - .1, y1 + .1):
                L = z1 - z0
                g.add(g.sweep([(-.9, -.1), (.9, -.1), (.9, .1), (-.9, .1)], [(a[0] - s * .8, y, a[1]), (b[0] - s * .8, y, b[1])], up=(0, 1, 0)), M[mat], tone=tone - .15)
                if g.lod < 2:
                    for i in range(int(L / (4 if g.lod == 0 else 8))):
                        t = (i + .5) / int(L / (4 if g.lod == 0 else 8)); g.add(g.rivet(.34), M[mat], T(a[0] + (b[0] - a[0]) * t - s * .8, y + (.1 if y > y0 else -.1), a[1] + L * t) @ rot('x', -90 if y > y0 else 90), tone=tone)
    side(0, 54, 17.0, 14.8, 'machine', .35); side(54, 100, 14.8, 12.8, 'whitepaint', .4); side(100, CLEAR - .5, 12.8, 10.9, 'whitepaint', .5)
    for z, w in ((54, 14.8), (100, 12.8)): 
        for y in (y0 - .16, y1 + .16): g.add(g.boxab((-w - .4, y - .1, z - 1.1), (w + .4, y + .1, z + 1.1), .04), M['machine' if z < 60 else 'whitepaint'], tone=.3)
    g.add(g.boxab((-9, y1 + .1, 12), (9, y1 + .35, 44), .05), M['machine'], tone=.55)
    for z in (17, 39): g.add(g.boxab((-10.4, y1 + .3, z - .8), (-7, y1 + .55, z + .8), .05), M['steel'], tone=.2)
    g.add(g.tube(g.bend([(6.6, y1 + .4, 26), (6.6, y1 + 1.6, 26), (6.6, y1 + 1.6, 31), (6.6, y1 + .4, 31)], .5), .25), M['steel'])


def starter(g):
    """8-ft bay of the roller frame after the chain (R017): low side members with small flanged rollers, cross slats between; x 0..96."""
    for s in sides(g):
        for y in (25.8, 30.4): g.add(g.sweep([(0, -4.6, .04), (1.4, -4.6, .06), (1.4, -4.3, .06), (.26, -4.3, .1), (.26, -.3, .1), (1.4, -.3, .06), (1.4, 0, .06), (0, 0, .04)] if y < 28 else [(0, -4.6, .04), (-1.4, -4.6, .06), (-1.4, -4.3, .06), (-.26, -4.3, .1), (-.26, -.3, .1), (-1.4, -.3, .06), (-1.4, 0, .06), (0, 0, .04)], [(0, y, 5.0), (96, y, 5.0)]), M['machine'], grime=.9)
        for i in range(16):
            x = 3 + i * 6
            g.add(g.lathe([(0, -1.9), (1.9, -1.9, .1), (1.9, -1.6, .08), (1.55, -1.45, .08), (1.55, 1.45, .08), (1.9, 1.6, .08), (1.9, 1.9, .1), (0, 1.9)], n=(24, 12, 7, 4)[g.lod]), M['rail'], T(x, 28.1, 4.1) @ rot('x', -90), tone=.5, grime=.7)
            if g.lod < 2: g.add(g.cyl(.4, 5.6, .05), M['steel'], T(x, 25.4, 4.1) @ rot('x', -90), grime=.9)
        g.add(g.boxab((-2, 24, 0), (2, 32, .5), .1), M['machine'], grime=1)
    for i in range(12):
        x = 4 + i * 8; beam(g, (x - 2.2, -25.6, .3), (x + 2.2, 25.6, 1.7 + .06 * math.sin(i * 7)), 'deck', tone=.4 + .1 * math.sin(i * 3), grime=1.1)


def friction(g):
    """One grooved driving wheel of the motor starter, sunk in the floor under a rear tyre; axle along Y at the origin (S147 p.23, R016)."""
    with g.push(rot('x', -90)):
        g.add(g.lathe([(0, -3.0), (6.6, -3.0, .15), (7.0, -2.6, .2), (6.2, -1.2, .4), (5.9, 0, .5), (6.2, 1.2, .4), (7.0, 2.6, .2), (6.6, 3.0, .15), (0, 3.0)], n=(56, 28, 14, 8)[g.lod]), M['iron'], tone=.4, grime=.8)
        if g.lod < 2:
            for i in range(30): g.add(g.boxab((5.6, -.16, -2.0), (6.35, .16, 2.0), .06), M['rail'], rot('z', 12 * i), tone=.3)
        g.add(g.cyl(1.2, 9, .05), M['steel'], T(0, 0, -4.5))


def friction_frame(g):
    """Floor plates with the slots of the starter wheels, and the weighted lever; origin floor, between the rear wheels."""
    for s in sides(g):
        g.add(g.plate([(-15, 21, .5), (15, 21, .5), (15, 35, .5), (-15, 35, .5)], .4, holes=[[(-8.2, 24.6, .4), (8.2, 24.6, .4), (8.2, 31.4, .4), (-8.2, 31.4, .4)]]), M['machine'], grime=1.1)
        for x in (-13, 13):
            for y in (22.6, 33.4): g.add(g.bolt(.5, 0), M['steel'], T(x, y, .4), grime=1)
    g.add(g.tube(g.bend([(-6, 40, 1.2), (4, 40, 2.0), (30, 40.5, 15)], 5), .8), M['machine'], tone=.6); g.add(g.lathe([(0, 0), (2.8, 0, .3), (2.8, 3.4, .3), (0, 3.4)]), M['iron'], T(-9.5, 40, .4))
    g.add(g.boxab((-7, 37.8, .1), (3, 42.2, 1.0), .15), M['machine'])


def hood(g):
    """Exhaust hood over the starter (R018): sheet-iron box in a pipe frame, square duct to the soffit, hose for the tail pipe."""
    zb = 86.0
    o = [(-30, -22), (30, -22), (30, 22), (-30, 22)]
    for (x, y) in o: g.add(g.tube([(x, y, zb - 6), (x, y, CLEAR)], .7), M['machine'], grime=.8)
    for z in (zb - 4, zb + 16): g.add(g.tube([(x, y, z) for x, y in o], .6) if False else g.sweep(g.circle(.6, 8), [(x, y, z) for x, y in o], closed_path=True, fixed_up=False), M['machine'])
    def fr(z, a, b, z2, a2, b2, mat='galv', tone=.5):
        for s in (1, -1):
            for (p, q, p2, q2, ax) in (((-a, s * b), (a, s * b), (-a2, s * b2), (a2, s * b2), 0), ((s * a, -b), (s * a, b), (s * a2, -b2), (s * a2, b2), 1)):
                V = [(*p, z), (*q, z), (*q2, z2), (*p2, z2)]; n = norm(np.cross(np.subtract(V[1], V[0]), np.subtract(V[3], V[0]))); c = np.mean(V, 0); f = [(0, 1, 2), (0, 2, 3)]
                UV = [(v[ax], v[2]) for v in V]
                for sg in (1, -1): out = sg * float(np.dot(n, (c[0], c[1], 0))) > 0; g.add(geo.Mesh(np.array(V) + n * .03 * sg, [n * sg] * 4, UV, f if sg > 0 else [t[::-1] for t in f]), M[mat] if out else M['machine'], tone=tone if out else .1, grime=.45 if out else 1)
    # riveted lap seams, a rolled lower edge and a soldered patch; the inside is black with soot
    if g.lod < 3:
        for s in (1, -1):
            for x in (-9, 9): g.add(g.boxab((x - .5, s * 19.03 - .06, zb + .8), (x + .5, s * 19.03 + .06, zb + 9.4), 0), M['galv'], tone=.62)
            g.add(g.boxab((s * 27.03 - .06, -.5, zb + .8), (s * 27.03 + .06, .5, zb + 9.4), 0), M['galv'], tone=.62)
            for y in (-7.03, 7.03): g.add(g.boxab((-.4, y - .06, zb + 26), (.4, y + .06, CLEAR), 0), M['galv'], tone=.62)
            if g.lod < 1:
                for x in (-9, 9):
                    for z in np.linspace(zb + 1.4, zb + 8.8, 7): g.add(g.rivet(.16), M['galv'], T(x, s * 19.09, z) @ rot('x', -90 * s), tone=.7)
                for x in np.linspace(-25, 25, 21): g.add(g.rivet(.16), M['galv'], T(x, s * 19.06, zb + 9.4) @ rot('x', -90 * s), tone=.7)
        g.add(g.sweep(g.circle(.35, 6), [(x * 27, y * 19, zb) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], closed_path=True, fixed_up=False), M['galv'], tone=.4)
    fr(zb, 27, 19, zb + 10, 27, 19); fr(zb + 10, 27, 19, zb + 26, 7, 7); fr(zb + 26, 7, 7, CLEAR, 7, 7)
    for z in (zb, zb + 10, zb + 26): 
        a, b = ((27.2, 19.2) if z < zb + 20 else (7.2, 7.2)); g.add(g.sweep([(-.3, -.8, .05), (.3, -.8, .05), (.3, .8, .05), (-.3, .8, .05)], [(x * a, y * b, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], closed_path=True), M['galv'], tone=.3)
    P = g.curve([(-20, -12, zb + 6), (-22, -13, zb - 14), (-25, -12, 58), (-24, -9, 36), (-30, -8, 25), (-38, -7.8, 20)], per=(12, 6, 3, 1)[g.lod])
    n = len(P); sc = 1 + (.09 * np.cos(np.arange(n) * math.pi) if g.lod < 2 else 0)
    P = np.array([P[0] + (P[-1] - P[0]) * 0 if i < 0 else p for i, p in enumerate(P)])
    if g.lod < 2:
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); k = int(L[-1] / (.55 if g.lod == 0 else 1.6)); s = np.linspace(0, L[-1], k); P = np.stack([np.interp(s, L, P[:, i]) for i in range(3)], 1); sc = 1 + .07 * np.cos(np.arange(k) * math.pi)
    g.add(g.tube(P, 1.5, n=(16, 9, 5, 4)[g.lod], scale=np.broadcast_to(sc, (len(P),))), M['hose'], tone=.7, grime=.5)


# ------------------------------------------------------------------ 1914: motor hoist
def hoist_beam(g):
    """10-ft length of a crosswise I-beam runway under the soffit, light paint (leaf 166); x 0..120 is along the beam, lower flange at z = 0."""
    a, h, t = 2.5, 7.0, .3
    g.add(g.sweep([(-a, 0, .1), (a, 0, .1), (a, t, .15), (.14, t + .25, .3), (.14, h - t - .25, .3), (a, h - t, .15), (a, h, .1), (-a, h, .1), (-a, h - t, .15), (-.14, h - t - .25, .3), (-.14, t + .25, .3), (-a, t, .15)], [(0, 0, 0), (120, 0, 0)]), M['whitepaint'], tone=.35, grime=.5)
    for x in (30, 90):
        for s in (1, -1): g.add(g.cyl(.36, 8, .03), M['machine'], T(x, s * 2.0, h - .6)); g.add(g.bolt(.6, 0), M['machine'], T(x, s * 2.0, h - .5) @ rot('x', 180))
        g.add(g.boxab((x - 1.6, -3, h), (x + 1.6, 3, h + .4), .05), M['machine'])


def hoist(g):
    """Hand chain block on a two-wheel plain trolley: origin on the runway's lower flange, load sheave at z = -9.5 (leaf 166)."""
    for s in sides(g):
        g.add(g.plate([(-5.2, .9, 1.2), (-5.2, 1.6, .8), (5.2, 1.6, .8), (5.2, .9, 1.2), (1.6, -5.6, .8), (-1.6, -5.6, .8)], .35), M['machine'], T(0, 3.4, 0) @ rot('x', 90), grime=.8)
        for x in (-3.1, 3.1):
            g.add(g.lathe([(0, 0), (1.9, 0, .1), (1.9, .25, .05), (1.55, .3, .05), (1.5, 1.3, .1), (0, 1.3)]), M['iron'], T(x, 2.85, 1.85) @ rot('x', 90), grime=1); g.add(g.bolt(.6, .2), M['steel'], T(x, 3.4, 1.85) @ rot('x', -90))
    g.add(g.cyl(.55, 7.6, .06), M['steel'], T(0, -3.8, -4.4) @ rot('x', -90)); g.add(g.tube(g.bend([(0, 0, -4.0), (0, .9, -5.2), (0, 0, -6.4), (0, -.9, -5.2), (0, 0, -4.0)], .8), .3), M['steel'])
    # body: load sheave between cheeks, hand wheel on one side, gear cover on the other
    with g.push(T(0, 0, -9.5), rot('x', -90)):
        g.add(g.lathe([(0, -2.6), (3.4, -2.6, .3), (3.7, -2.2, .3), (3.7, -1.1, .2), (0, -1.1)]), M['machine'], tone=.6); g.add(g.lathe([(0, 1.1), (3.7, 1.1, .2), (3.9, 2.4, .5), (2.4, 3.5, .5), (0, 3.6)]), M['machine'], tone=.6)
        g.add(g.lathe([(0, -1), (2.3, -1, .1), (1.9, 0, .4), (2.3, 1, .1), (0, 1)]), M['iron'], grime=1)
        g.add(g.lathe([(4.2, 4.3), (4.9, 4.25, .1), (4.55, 4.85, .2), (4.9, 5.45, .1), (4.2, 5.4), (4.2, 4.3)], n=(40, 22, 12, 7)[g.lod]), M['iron'], grime=.9)
        for i in range(4): g.add(g.boxab((.6, -.4, 4.5), (4.4, .4, 5.2), .15), M['iron'], rot('z', 90 * i))
        g.add(g.cyl(.8, 8.6, .1), M['steel'], T(0, 0, -2.8))
    g.add(g.sweep([(-1.6, -.2, .1), (1.6, -.2, .1), (1.6, .2, .1), (-1.6, .2, .1)], g.bend([(0, -2.9, -12.6), (0, -2.9, -6.4), (0, 2.9, -6.4), (0, 2.9, -12.6)], 1.2), up=(1, 0, 0), fixed_up=True, roll=None), M['machine'])


def links(g):
    """Five links of the load chain, 5.6 in, hanging down from z = 0."""
    p, r, w = 1.12, .155, .36
    for i in range(5):
        with g.push(T(0, 0, -p * (i + .5)), rot('z', 90 * (i % 2) + 8)):
            k = (6, 4, 2, 2)[g.lod]; h = p / 2 + r * .9
            P = [(w * math.cos(t), 0, h - w + w * math.sin(t)) for t in np.linspace(0, math.pi, k + 1)] + [(w * math.cos(t), 0, -h + w + w * math.sin(t)) for t in np.linspace(math.pi, 2 * math.pi, k + 1)]
            g.add(g.sweep(g.circle(r, (8, 5, 4, 3)[g.lod]), P, closed_path=True, fixed_up=False, size=9), M['steel'], tone=.35, grime=.8)


def hook(g):
    """Bottom block: swivel, load sheave and hook; origin where the chain falls enter it, hook seat at z = -8."""
    g.add(g.lathe([(0, .6), (1.5, .5, .2), (1.6, -1.4, .3), (.9, -2.3, .3), (.8, -3.0, .1), (0, -3.0)][::-1]), M['machine'], tone=.6)
    P = g.curve([(0, 0, -2.8), (0, 0, -4.4), (0, .9, -5.4), (0, 1.75, -6.6), (0, 1.3, -8.2), (0, 0, -8.8), (0, -1.35, -8.1), (0, -1.75, -6.9), (0, -1.6, -6.3)], per=(5, 3, 1, 1)[g.lod])
    g.add(g.tube(P, .52, scale=1.1 - .45 * np.linspace(0, 1, len(P)) ** 3), M['steel'], tone=.35, grime=.7)


SLING = ((40.4, 41.6), (13.0, 40.6))        # hook seats above the motor in the car frame: (x, z) front, rear


def sling(g):
    """Two rope slings round the motor in its place in the car: one under the front of the pan, one round the transmission (leaf 166)."""
    def rope(P, r=.42):
        P = np.array(P, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); k = max(4, int(L[-1] / (.5, 1.4, 5, 12)[g.lod])); s = np.linspace(0, L[-1], k); P = np.stack([np.interp(s, L, P[:, i]) for i in range(3)], 1)
        for q in range(3 if g.lod == 0 else 1):            # three strands laid together
            if g.lod: g.add(g.tube(P, r), M['rope'], tone=.15, grime=1); break
            a = s * 2.1 + q * 2.0944; t = np.gradient(P, axis=0); t = norm(t); u = norm(np.cross(t, [.2, .3, .9])); v = np.cross(t, u)
            g.add(g.tube(P + (u * np.cos(a)[:, None] + v * np.sin(a)[:, None]) * r * .52, r * .56, 6), M['rope'], tone=.15 + .15 * q, grime=1)
    x, z = SLING[0]
    rope(g.curve([(x, 0, z + .3), (41.8, 2.4, 37.6), (43.2, 4.6, 31), (43.6, 4.8, 22), (43.7, 3.2, 17.2), (43.7, 0, 16.0), (43.7, -3.2, 17.2), (43.6, -6.4, 22), (43.2, -6.6, 31), (41.8, -3.0, 37.6), (x, 0, z + .3)], per=6))
    x, z = SLING[1]
    rope(g.curve([(x, 0, z + .3), (11.4, 3.2, 35.5), (9.4, 5.6, 28), (8.8, 6.0, 20.5), (8.8, 4.0, 16.0), (8.8, 0, 14.6), (8.8, -4.0, 16.0), (8.8, -6.0, 20.5), (9.4, -5.6, 28), (11.4, -3.2, 35.5), (x, 0, z + .3)], per=6))


# ------------------------------------------------------------------ 1914: platforms, slides, racks
def bridge(g, gate=None, post=60):
    """10-ft length of a crosswise platform over the lines, X 0..120 along the platform, 78 in wide, deck top at 83 in (estimate; two tanks on end below the soffit, R007).
    `gate` = (from, to): opening in the north railing where a slide begins (estimate)."""
    H = 83.0
    for y in (-34, 0, 34): beam(g, (0, y - 1.5, H - 9.5), (120, y + 1.5, H - 1.6), tone=.5, grime=.5)
    for i in range(20): beam(g, (i * 6 + .05, -39 + .5 * math.sin(i * 3), H - 1.6), (i * 6 + 5.9, 39 + .5 * math.sin(i * 5), H), 'deck', tone=.5 + .1 * math.sin(i * 9), grime=.8)
    for s in sides(g):
        for a, b in ([(0, gate[0]), (gate[1], 120)] if gate and s > 0 else [(0, 120)]):
            beam(g, (a, 38, H), (b, 39.2, H + 5)); beam(g, (a, 37.6, H + 34), (b, 39.4, H + 36.4), tone=.6); beam(g, (a, 38, H + 18), (b, 39.2, H + 21.6))
        for x in ((2, post) if not gate or s < 0 else sorted({2, post, gate[0] - 1.5, gate[1] + 1.5})): beam(g, (x - 1.5, 39.2, H - 9), (x + 1.5, 41.4, H + 37))
        for x in (30, 90): g.add(g.cyl(.4, CLEAR - H + 9, .03), M['machine'], T(x, 34, H - 10)); g.add(g.bolt(.6, .3, washer=True), M['steel'], T(x, 34, H - 9.6) @ rot('x', 180))


# the slides stand 76 in east of the west line's post of the platform and in the middle of the aisle between lines 1 and 2 (plant.ts)
def bridge_w(g): bridge(g, (11.6, 49.0))
def bridge_e(g): bridge(g, (57.6, 95.0), post=30)


def bridge_post(g):
    """Post pair of a platform with braces; origin floor, platform centre line, y across it."""
    for s in sides(g):
        beam(g, (-2.8, 31.2, 1.5), (2.8, 36.8, 73.5), 'whitepaint', tone=.3, grime=.8); beam(g, (-6, 28, 0), (6, 40, 1.5), 'deck')
        plank(g, (0, 31.4, 59), (0, 17, 73.2), 3.6, 1.6, up=(1, 0, 0)); plank(g, (2.8, 34, 60), (16, 34, 73.2), 3.6, 1.6, up=(0, 1, 0)); plank(g, (-2.8, 34, 60), (-16, 34, 73.2), 3.6, 1.6, up=(0, 1, 0))


def slide(g):
    """Radiator slide from the platform down to the line (R012, leaf 168): inclined trough with side boards, table with a lip, legs.
    Origin floor at the table's end; the slide rises towards -X (south): table top 40 in, upper end 83 in at x = -118."""
    a, b = np.array([-30.0, 0, 39.0]), np.array([-118.0, 0, 83.0]); n = norm(np.array([b[2] - a[2], 0, a[0] - b[0]]))
    for y in (-7.6, 0, 7.6): plank(g, a + [0, y, 0], b + [0, y, 0], 7.4, 1.0, up=n, mat='deck', grime=.5)
    for y in (-12.2, 12.2): plank(g, a + [0, y, 0] + n * 3.4, b + [0, y, 0] + n * 3.4, 9.0, 1.2, up=(0, 1, 0))
    for y in (-4.6, 4.6): g.add(g.sweep([(-.9, 0), (.9, 0), (.9, .14), (-.9, .14)], [a + [0, y, 0] + n * .5, b + [0, y, 0] + n * .5], up=n), M['rail'], tone=.4)
    beam(g, (-31, -13, 38), (2, 13, 39.4), 'deck'); beam(g, (1, -13, 39.4), (2.4, 13, 44), tone=.6)
    for s in sides(g):
        beam(g, (-31, 11.6, 39.4), (1, 13, 43)); beam(g, (-2.4, 10, 0), (.8, 13, 38)); beam(g, (-31, 10, 0), (-27.8, 13, 38)); plank(g, (-29, 12, 6), (-1, 12, 32), 3, .9, up=(0, 1, 0)); beam(g, (-76, 10.4, 0), (-72.8, 13.4, 60))


def skid(g):
    """Slide for dashes and tanks (S147 p.23: dashes come "by a chute", about 1916; form and sizes are estimates): two planks on edge boards with an open
    middle, so that the steering column hangs between them. Origin as `slide`: floor at the table's end, runners level at 40 in to x = -34, then up to the deck edge at x = -118."""
    beam, plank = partial(globals()['beam'], grime=1.35, tone=.3), partial(globals()['plank'], grime=1.35, tone=.3)       # handled all day, never washed
    a, b = np.array([-34.0, 0, 40.0]), np.array([-118.0, 0, 83.0]); n = norm(np.array([b[2] - a[2], 0, a[0] - b[0]]))
    for s in sides(g):
        y = np.array([0, 13.4, 0]); w = np.array([0, 17.2, 0])
        plank(g, a + y - n * .6, b + y - n * .6, 4.2, 1.2, up=n, mat='deck', grime=.6, tone=.35); beam(g, (-34.5, 11.3, 38.8), (0, 15.5, 40.0), 'deck', tone=.35)
        g.add(g.sweep([(-.8, 0), (.8, 0), (.8, .12), (-.8, .12)], [(0, 13.4, 40.0), a + y, b + y], up=(0, 0, 1)), M['rail'], tone=.4)
        plank(g, a + w + n * .6, b + w + n * .6, 7.6, 1.1, up=(0, 1, 0), mat='deck', tone=.45); beam(g, (-34.5, 16.65, 36.8), (0, 17.75, 44.4), 'deck', tone=.45)
        beam(g, (-15.2, 12.4, 40.1), (-13.4, 14.9, 43.2), tone=.7)          # stop
        beam(g, (-3.4, 14.8, 0), (0, 16.6, 38.8)); beam(g, (-36, 14.8, 0), (-32.6, 16.6, 38.8)); beam(g, (-79, 14.8, 0), (-75.6, 16.6, 60.6))
        plank(g, (-33.5, 15.0, 7), (-2.5, 15.0, 33), 3.2, .9, up=(0, 1, 0)); plank(g, (-77, 15.0, 14), (-35, 15.0, 9), 3.2, .9, up=(0, 1, 0))
        nails(g, [(-1.7, 16.7, z) for z in (30, 36)] + [(-34.3, 16.7, z) for z in (9, 36)], (0, 1, 0))
    for x, z in ((-34.3, 5), (-77.3, 10), (-77.3, 40)): beam(g, (x - .6, -14.8, z), (x + .6, 14.8, z + 3.4))


def chute(g):
    """Wheel chute from the floor above (S106 plan, S147 p.23): slatted shaft 36 x 12 in clear with a curved foot; wheels roll out towards +X."""
    for x in (-18, 18):
        for y in (-6.6, 6.6): beam(g, (x - 1.2, y - 1.2, 0 if x < 0 else 40), (x + 1.2, y + 1.2, CLEAR), 'whitepaint', tone=.4)
    for z in (44, 66, 88, 110, 132):
        for y in (-7.9, 7.9): beam(g, (-19.2, y - .5, z), (19.2, y + .5, z + 4.4), tone=.6)
        for x in (-19.4, 19.4): beam(g, (x - .5, -8, z + 5), (x + .5, 8, z + 9))
    P = [(-17 + 8 * (1 - math.cos(t)), 0, 1.2 + 14 * (1 - math.sin(t))) for t in np.linspace(0, math.pi / 2, (9, 5, 3, 2)[g.lod])] + [(30, 0, .6)]
    g.add(g.sweep([(-6, -.4), (6, -.4), (6, .4), (-6, .4)], P, up=(.2, 0, 1), fixed_up=True), M['deck'], tone=.4)
    for y in (-6.6, 6.6): beam(g, (-18, y - .6, 0), (30, y + .6, 6), tone=.4)


def wheel_rack(g):
    """Floor rack that holds eight wheels on edge, 60 in along X; wheel k stands at x = -26 + 7.4 k."""
    for y in (-11, 11): beam(g, (-31, y - 1.4, 0), (31, y + 1.4, 2.4), tone=.4); beam(g, (-31, y * 1.55 - .9, 20), (31, y * 1.55 + .9, 22.4))
    for i in range(9):
        x = -29.7 + 7.4 * i
        for y in (-17, 17): beam(g, (x - .6, y - .9, 0 if i % 4 == 0 else 14), (x + .6, y + .9, 27))


def saddle(g):
    """Trestle that holds a bare frame above the rails until its axles are on; origin rail top, 7.6 in high (estimate)."""
    beam(g, (-1.6, -17, 4.6), (1.6, 17, 7.6), tone=.5)
    for s in sides(g): beam(g, (-1.4, 13.2, .1), (1.4, 16.8, 4.6)); beam(g, (-5, 12.8, 0), (5, 17.2, .9), tone=.3)


def bearer(g):
    """Floor timber under a stock, 60 x 4 x 3.5 in, lying across."""
    beam(g, (-2, -30, 0), (2, 30, 3.5), tone=.4, grime=1)


def side_rail(g):
    """8-ft bay of the frame line (ops 1 and 2): two flat tracks at 24 in on wooden trestles, chain between (R009, R010); x 0..96."""
    for s in sides(g):
        beam(g, (0, 8.4, 20.4), (96, 11.6, 23.6), tone=.45); g.add(g.boxab((0, 8.8, 23.6), (96, 11.2, 24.0), .06), M['rail'], tone=.4)
        for x in (8, 72): beam(g, (x - 1.7, 8.4, 0), (x + 1.7, 11.6, 20.4)); beam(g, (x - 5, 7, 0), (x + 5, 13, 1.4))
    for x in (8, 72): beam(g, (x - 1.2, -8.4, 9), (x + 1.2, 8.4, 12))
    for s in sides(g): beam(g, (0, 1.9, 17.0), (96, 3.1, 19.8), 'deck', tone=.3, grime=1.2)


def press(g):
    """Geared bench-type riveting press with flywheel for the running-board brackets (R010): C-frame casting, ram, bolster, treadle."""
    def body(f):
        d = f.box((-14, -8, 0), (12, 8, 5), 1.2); d = smin(d, f.poly([(-13, 3), (6, 3), (3, 26), (-1, 34), (-1, 50), (6, 55), (10, 57), (10, 76), (4, 82), (-10, 82), (-14, 70)], 'y', -4.6, 4.6, 1.6), 2.0)
        d = smin(d, f.box((-2, -7, 26), (12, 7, 33), .8), 1.6); d = smin(d, f.box((4, -5.4, 54), (13.4, 5.4, 78), .8), 1.5); d = smin(d, f.cyl((-4, -12, 74), (-4, 12, 74), 4.2, rnd=.4), 1.5)
        return smax(d, -f.poly([(-9, 34), (-5, 34), (-5, 62), (-9, 60)], 'y', -6, 6, .8), .5)
    tr = casting('press', (-16, -14, -1), (16, 14, 84), .5, body, (9000, 2600, 700, 200), inspect.getsource(body))[g.lod]
    g.add(tr, M['machine'], tone=.5, grime=.8)
    g.add(g.boxab((3, -6.5, 33), (13, 6.5, 35), .1), M['steel'], grime=.9); g.add(g.cyl(2.2, 14, .1), M['steel'], T(9.4, 0, 41), tone=.4)
    g.add(g.cyl(1.9, 44, .1), M['steel'], T(-4, -22, 74) @ rot('x', -90), grime=.8)
    with g.push(T(-4, 16.5, 74), rot('x', -90)):
        g.add(g.lathe([(17, -2.4), (20, -2.6, .3), (20.3, 0), (20, 2.6, .3), (17, 2.4), (16.6, 0), (17, -2.4)], n=(72, 36, 18, 10)[g.lod]), M['iron'], tone=.35); g.add(g.lathe([(0, -3), (4, -3, .3), (4, 3, .3), (0, 3)]), M['iron'])
        for i in range(6): g.add(g.sweep([(-1.4, -.8, .4), (1.4, -.8, .4), (1.4, .8, .4), (-1.4, .8, .4)], [(3, 0, 0), (10, .9, 0), (17.4, 0, 0)], up=(0, 0, 1)), M['iron'], rot('z', 60 * i), tone=.35)
    with g.push(T(-4, -18, 74), rot('x', -90)): g.add(g.lathe([(0, -3), (8, -3, .1), (8.15, 0), (8, 3, .1), (0, 3)], n=(48, 24, 12, 8)[g.lod]), M['iron'], tone=.4)
    g.add(g.sweep([(-2.4, -.09), (2.4, -.09), (2.4, .09), (-2.4, .09)], [(-12, -18, 74), (-12, -18, CLEAR)], up=(1, 0, 0)), M['leather'], T(0, 0, 0)); g.add(g.sweep([(-2.4, -.09), (2.4, -.09), (2.4, .09), (-2.4, .09)], [(4, -18, 74), (4, -18, CLEAR)], up=(1, 0, 0)), M['leather'])
    g.add(g.tube(g.bend([(-6, 9, 6), (14, 9, 4), (18, 0, 4), (14, -9, 4), (-6, -9, 6)], 3), .7), M['machine'])


GROUPS = dict(horse=horse, axle_stand=axle_stand, truck=truck, truck_wheel=truck_wheel, truck_rack=truck_rack, crate=crate, irons=irons, can=can, cradle=cradle, tools=tools, barrel=barrel, bench=bench, bin_rack=bin_rack, rods=rods,
              rail_lo=rail_lo, rail_hi=rail_hi, chain=chain, dog=dog, sprocket=sprocket, idler=idler, drive=drive, starter=starter, friction=friction, friction_frame=friction_frame, hood=hood,
              hoist_beam=hoist_beam, hoist=hoist, links=links, hook=hook, sling=sling, bridge=bridge, bridge_w=bridge_w, bridge_e=bridge_e, skid=skid, bridge_post=bridge_post, slide=slide, chute=chute, wheel_rack=wheel_rack, saddle=saddle, bearer=bearer, side_rail=side_rail, press=press)
