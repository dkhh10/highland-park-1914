"""John R Street and the yard east of it: what door D and the windows look at.
Sources: street width, buildings, docks, yard tracks ending at John R Street S106 p.20; the angle-iron track on the street with the length
233'6" from door D southwards S001 pp.139-140, S106 p.672. Forms, sizes and surfaces of cars, poles, freight: estimates
of ordinary American railway and street furniture of about 1910. No lettering: no source for any.
Parts are class "ext" (lit by sky and sun in the shader, no shadow map); mask = (cavity, wear, grime, metal)."""
import math
import numpy as np
from meshlib import FT, I3, Mesh, R, rot
from kit_objects import CAST, IRON, OLDWOOD, TIMBER, WOOD, crate, rngof

RED = dict(layer="steel_paint", tint=(.62, .19, .115), metal=0., grime=.55)
BROWN = dict(layer="steel_paint", tint=(.44, .20, .13), metal=0., grime=.6)
DARK = dict(layer="steel_paint", tint=(.30, .28, .27), metal=0., grime=.75)
SOOT = dict(layer="planks", tint=(.55, .50, .46), metal=0., grime=.6)


def truck(m, x, q):
    """Arch-bar truck, 5 ft 6 in wheelbase, 33-in wheels."""
    s = 22 if q == 0 else 9; m.style(**DARK); w = 1.676 / 2
    for sx in (-1, 1):
        for y in (-.717, .717):
            sg = 1 if y > 0 else -1; m.style(**{**DARK, "tint": (.42, .33, .27)}).lathe([(0, .06), (.10, .06), (.13, .02), (.34, .015), (.36, .05), (.419, .055), (.419, -.055), (.445, -.06), (.445, -.085), (.36, -.09), (.30, -.05), (0, -.05)][::-1], s, (x + sx * w, y, .419), rot("x", -90 * sg), crease=35)
        m.style(**DARK).cyl(.06, 1.75, 8, (x + sx * w, -.875, .419), rot("x", -90), b=0)
    for y in (-.98, .98):
        for sx in (-1, 1): m.box((.22, .20, .24), (x + sx * w, y, .43), b=.01 if q == 0 else 0)
        for z0, z1 in ((.56, .76), (.56, .30), (.32, .28)):  # upper and lower arch bars, tie bar
            p = np.array([[-w - .14, z0], [-w + .12, z0], [-.24, z1], [.24, z1], [w - .12, z0], [w + .14, z0]])
            for a, b in zip(p[:-1], p[1:]): d = b - a; m.box((np.hypot(*d) + .01, .10, .028), (x + (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), rot("y", -math.degrees(math.atan2(d[1], d[0]))), b=0)
        if q == 0:
            for sx in (-1, 1): m.cyl(.018, .52, 6, (x + sx * .24, y, .27))
            for k in (-.1, .1): m.cyl(.055, .22, 9, (x + k, y, .33))
    m.box((.30, 2.2, .20), (x, 0, .62), b=0)


def boxcar(kind, q):
    """36-ft wooden box car. 0: vertical sheathing over truss rods; 1: horizontal boards behind outside steel posts and braces."""
    m = Mesh(); L, W, z0, z1 = 11.0, 2.62, 1.07, 3.52; col = RED if kind == 0 else BROWN; b = .006 if q == 0 else 0; rng = rngof(kind, 401)
    tone = lambda: {**col, "tint": tuple(np.array(col["tint"]) * rng.uniform(.86, 1.12))}
    m.style(**DARK).box((L - .02, W - .06, z1 - z0), (0, 0, (z0 + z1) / 2), b=0)
    if q > 1:
        m.style(**col).box((L, W, z1 - z0), (0, 0, (z0 + z1) / 2), b=0); m.style(**SOOT).box((L + .3, W + .3, .10), (0, 0, z1 + .07), b=0); m.style(**DARK)
        for x in (-3.75, 3.75): m.box((2.5, 2.1, .8), (x, 0, .45), b=0)
        for s in (-1, 1): m.style(**{**col, "tint": tuple(np.array(col["tint"]) * .8)}).box((1.75, .04, 2.2), (.1, s * (W / 2 + .03), z0 + 1.15), b=0)
        return m
    for s in (-1, 1):  # sides
        if kind == 0:
            n = 66 if q == 0 else 22
            for i in range(n): m.style(**tone()).box((L / n - (.006 if q == 0 else 0), .03, z1 - z0), ((i + .5) * L / n - L / 2, s * (W / 2 - .012 + (.0015 * rng.random())), (z0 + z1) / 2), b=0, grain="z")
        else:
            n = 13 if q == 0 else 5
            for i in range(n): m.style(**tone()).box((L, .03, (z1 - z0) / n - (.007 if q == 0 else 0)), (0, s * (W / 2 - .04), z0 + (i + .5) * (z1 - z0) / n), b=0, grain="x")
            m.style(**{**col, "tint": tuple(np.array(col["tint"]) * .9)}); X = [-5.45, -4.1, -2.75, -1.30, 1.30, 2.75, 4.1, 5.45]
            for x in X: m.box((.085, .07, z1 - z0), (x, s * (W / 2 + .01), (z0 + z1) / 2), b=b); m.box((.16, .012, z1 - z0), (x, s * (W / 2 - .02), (z0 + z1) / 2), b=0)
            for i, (a, c) in enumerate(((-5.45, -4.1), (-4.1, -2.75), (-2.75, -1.3), (2.75, 1.3), (4.1, 2.75), (5.45, 4.1))):
                h = z1 - z0 - .1; LL = math.hypot(c - a, h); m.box((LL, .05, .075), ((a + c) / 2, s * (W / 2 - .005), (z0 + z1) / 2), rot("y", math.degrees(math.atan2(h, c - a)) * (1 if i % 2 else 1)), b=0)
        # side sill, eaves board, door with rail, stops, hasp and battens
        m.style(**{**col, "tint": tuple(np.array(col["tint"]) * .8)}).box((L + .04, .05, .20), (0, s * (W / 2 + .005), z0 - .02), b=b); m.box((L + .04, .045, .16), (0, s * (W / 2 + .005), z1 - .07), b=b)
        sl = .0 if kind == 0 else .35; n = 9 if q == 0 else 3
        for i in range(n): m.style(**tone()).box((1.72 / n - .005, .035, 2.18), (sl - .86 + (i + .5) * 1.72 / n, s * (W / 2 + .055), z0 + 1.18), b=0, grain="z")
        m.style(**{**col, "tint": tuple(np.array(col["tint"]) * .72)})
        for z in (z0 + .14, z0 + 1.18, z0 + 2.22): m.box((1.74, .03, .13), (sl, s * (W / 2 + .085), z), b=b)
        m.style(**IRON).box((3.75, .035, .06), (.9 * (1 if s > 0 else -1) * .9, s * (W / 2 + .09), z0 + 2.33), b=0)
        if q == 0:
            for x in (sl - .6, sl + .6): m.box((.05, .02, .22), (x, s * (W / 2 + .11), z0 + 2.27), b=0); m.cyl(.045, .025, 10, (x, s * (W / 2 + .11), z0 + 2.37), rot("x", 90))
            m.box((.30, .02, .045), (sl + .92, s * (W / 2 + .10), z0 + 1.1), b=0); m.tube([[sl - .3, s * (W / 2 + .10), z0 + .85], [sl - .3, s * (W / 2 + .15), z0 + .87], [sl - .3, s * (W / 2 + .15), z0 + 1.03], [sl - .3, s * (W / 2 + .10), z0 + 1.05]], .010, 5)
            # ladder at one end, grab irons and a stirrup at the other
            e = s * (L / 2 - .32)
            for k in range(7): z = z0 + .18 + k * .34; m.tube([[e - .2, s * (W / 2 + .01), z], [e - .2, s * (W / 2 + .07), z], [e + .2, s * (W / 2 + .07), z], [e + .2, s * (W / 2 + .01), z]], .009, 5)
            for z in (z0 + .3, z0 + .75): m.tube([[-e - .2, s * (W / 2 + .01), z], [-e - .2, s * (W / 2 + .07), z], [-e + .2, s * (W / 2 + .07), z], [-e + .2, s * (W / 2 + .01), z]], .009, 5)
            for ee in (e, -e): m.tube([[ee - .17, s * W / 2, z0 - .08], [ee - .15, s * W / 2, z0 - .42], [ee + .15, s * W / 2, z0 - .42], [ee + .17, s * W / 2, z0 - .08]], .011, 5)
        # truss rods over queen posts
        if kind == 0:
            for y in (s * .45, s * .95): m.style(**IRON).tube([[-L / 2 + .3, y, z0 - .1], [-1.4, y, z0 - .52], [1.4, y, z0 - .52], [L / 2 - .3, y, z0 - .1]], .016, 5 if q == 0 else 3, caps=False)
    if kind == 0:
        for x in (-1.4, 1.4): m.style(**DARK).box((.10, 2.0, .42), (x, 0, z0 - .32), b=0)
    for s in (-1, 1):  # ends
        n = 16 if q == 0 else 5
        for i in range(n): m.style(**tone()).box((.03, W / n - (.006 if q == 0 else 0), z1 - z0 + .10), (s * (L / 2 - .01), (i + .5) * W / n - W / 2, (z0 + z1) / 2 + .05), b=0, grain="z")
        m.style(**DARK).box((.18, 2.5, .24), (s * (L / 2 + .06), 0, z0 - .08), b=b); m.box((.55, .16, .18), (s * (L / 2 + .36), 0, .88), b=.01 if q == 0 else 0); m.box((.24, .28, .26), (s * (L / 2 + .60), 0, .88), b=.03 if q == 0 else 0)
        if q == 0:
            m.style(**IRON)
            for y in (-.9, .9): m.box((.05, .10, z1 - z0), (s * (L / 2 + .02), y, (z0 + z1) / 2), b=0)
            for k in range(6): z = z0 + .3 + k * .36; m.tube([[s * (L / 2), .95, z], [s * (L / 2 + .06), .95, z], [s * (L / 2 + .06), 1.25, z], [s * (L / 2), 1.25, z]], .009, 5)
    # roof: low gable, boards crosswise, running board on saddles, brake staff and wheel
    pitch = math.degrees(math.atan2(.17, W / 2 + .1))
    for s in (-1, 1):
        n = 40 if q == 0 else 4
        for i in range(n): m.style(**{**SOOT, "tint": tuple(np.array(SOOT["tint"]) * rng.uniform(.8, 1.15))}).box(((L + .2) / n - .006, W / 2 + .16, .028), ((i + .5) * (L + .2) / n - L / 2 - .1, s * (W / 4 + .055), z1 + .125), rot("x", -s * pitch), b=0, grain="y")
        m.style(**{**col, "tint": tuple(np.array(col["tint"]) * .7)}).box((L + .22, .03, .12), (0, s * (W / 2 + .13), z1 + .0), b=0)
    for k in (-1, 0, 1): m.style(**{**TIMBER, "tint": (.55, .5, .45), "grime": .6}).box((L + .9, .15, .03), (0, k * .165, z1 + .30), b=0, grain="x")
    if q == 0:
        for i in range(9): m.box((.07, .5, .07), (-L / 2 + .3 + i * (L - .6) / 8, 0, z1 + .25), b=0)
        m.style(**IRON).cyl(.014, 1.3, 6, (L / 2 + .12, -.55, z1 - .75)); m.lathe([(.17, -.012), (.195, -.012), (.195, .012), (.17, .012), (.17, -.012)], 20, (L / 2 + .12, -.55, z1 + .55))
        for a in range(5): m.box((.18, .022, .012), np.array([L / 2 + .12, -.55, z1 + .55]) + rot("z", a * 72) @ [.09, 0, 0], rot("z", a * 72), b=0)
        # brake cylinder and reservoir under the floor
        m.style(**DARK).cyl(.15, .55, 12, (.6, .3, z0 - .38), rot("y", 90)); m.cyl(.19, .8, 12, (-1.0, .3, z0 - .38), rot("y", 90))
    for x in (-3.75, 3.75): truck(m, x, q)
    return m


def pole(q):
    """Street pole with two cross-arms and glass insulators, steps, a guard at the foot."""
    m = Mesh().style(**{**TIMBER, "tint": (.42, .36, .30), "grime": .5}); s = 14 if q == 0 else 6
    m.tube([[0, 0, -.3], [.01, .01, 3], [.02, -.01, 7], [0, 0, 10.6]], [.165, .15, .13, .10], s)
    for z in (9.6, 8.8):
        m.box((2.4, .09, .115), (0, .13, z), b=.004 if q == 0 else 0, grain="x"); m.style(**IRON)
        for sg in (-1, 1): m.box((.80, .03, .03), (sg * .36, .15, z - .20), rot("y", sg * 30), b=0)
        for x in (-1.1, -.75, -.4, .4, .75, 1.1): m.style(**{**TIMBER, "tint": (.4, .34, .28)}).cyl(.015, .12, 5, (x, .13, z + .05), b=0); m.style(layer="smooth", tint=(.22, .42, .38), metal=0., grime=.2).lathe([(.042, 0), (.045, .03), (.03, .05), (.034, .07), (0, .09)][::1], 9 if q == 0 else 5, (x, .13, z + .13))
        m.style(**{**TIMBER, "tint": (.42, .36, .30), "grime": .5})
    if q == 0:
        m.style(**IRON)
        for k in range(12): z = 2.6 + k * .5; sg = 1 if k % 2 else -1; m.cyl(.009, .16, 5, (0, sg * .14, z), rot("x", -90 * sg), b=0)
        m.style(**{**DARK, "tint": (.35, .33, .31)}).lathe([(.172, 0), (.172, 1.1), (.160, 1.1)], 14, (0, 0, 0))
    return m


def hydrant(q):
    m = Mesh().style(layer="steel_paint", tint=(.55, .16, .10), metal=0., grime=.5); s = 18 if q == 0 else 8
    m.lathe([(0, 0), (.17, 0), (.17, .03), (.10, .04), (.095, .55), (.125, .56), (.125, .60), (.105, .61), (.09, .70), (.04, .76), (.035, .80), (0, .80)], s, crease=35)
    for sg in (-1, 1): m.cyl(.05, .09, 10, (0, sg * .09, .42), rot("x", -90 * sg)); m.style(**IRON).cyl(.03, .03, 5, (0, sg * .18, .42), rot("x", -90 * sg)); m.style(layer="steel_paint", tint=(.55, .16, .10), metal=0., grime=.5)
    return m


def street_track(q):
    """20 ft of the angle-iron track of 1914 (S001 p.139): two steel angles spiked to cross timbers let into the paving; the tyres run on the flat legs. No source gives the spacing of the irons; it follows from the car: 56-in gauge (S001 p.20), so the tyre's middle runs 0.711 m out and the upright leg stands just inside it."""
    m = Mesh(); L = 20 * FT; b = .003 if q == 0 else 0; g = .705
    for i in range(7): m.style(**{**TIMBER, "tint": (.27, .235, .20), "grime": .8}).box((1.95, .18, .06), (0, (i + .5) * L / 7, -.024), b=b, grain="x")
    for s in (-1, 1):
        m.style(**{**IRON, "tint": (.55, .50, .46), "grime": .35}).box((.10, L - .006, .010), (s * (g + .0), L / 2, .011), b=0, grain="y"); m.box((.010, L - .006, .085), (s * (g - .05), L / 2, .048), b=.002 if q == 0 else 0, grain="y")
        if q == 0:
            for i in range(7): m.style(**IRON).cyl(.012, .010, 6, (s * (g + .02), (i + .5) * L / 7, .015), b=.002)
    return m


RAIL = dict(layer="smooth", tint=(1.0, .97, .92), metal=.85, grime=.2)


def yard_track(q):
    """20 ft of standard-gauge yard track along x. The ties lie in cinders up to their tops (yard.webp draws the ballast); far off only the rails are left."""
    m = Mesh(); L = 20 * FT; rng = rngof(3, 415)
    if q == 0:
        for i in range(11): t = rng.uniform(.7, 1.1); m.style(**{**OLDWOOD, "tint": (.27 * t, .235 * t, .20 * t), "grime": .9}).box((.20, 2.45 + .12 * rng.random(), .12), ((i + .5) * L / 11 + rng.normal(0, .015), rng.normal(0, .03), -.052 + rng.uniform(-.022, .012)), rot("z", rng.normal(0, 1.2)), b=0, grain="y")
    for s in (-1, 1):
        if q == 0: m.style(**{**IRON, "tint": (.42, .33, .27)}).box((L, .12, .02), (L / 2, s * .75, .02), b=0)
        m.style(**{**IRON, "tint": (.42, .33, .27)}).box((L, .02 if q == 0 else .05, .10), (L / 2, s * .75, .07), b=0); m.style(**RAIL).box((L, .066, .035), (L / 2, s * .75, .13), b=0)
    return m


def bumper(q):
    """End of a yard track at the street: two posts, a cross-beam faced with iron, raking struts, a heap of cinders behind. Origin on the track centre, cars stand towards +x."""
    m = Mesh(); W = {**TIMBER, "tint": (.27, .23, .19), "grime": .8}; b = .012 if q == 0 else 0
    for s in (-1, 1):
        m.style(**W).box((.30, .30, 1.45), (0, s * .75, .55), b=b, grain="z"); d = np.array([-1.5, 0, -1.02]); n = np.hypot(d[0], d[2]); m.box((n, .24, .24), (-.75, s * .75, .45), rot("y", -math.degrees(math.atan2(-d[2], -d[0]))), b=b, grain="x")
    m.box((.32, 2.5, .34), (.05, 0, .93), b=b, grain="y")
    if q == 0:
        m.style(**IRON).box((.02, 1.9, .20), (.22, 0, .93), b=.003)
        for s in (-1, 1):
            for z in (.86, 1.0): m.cyl(.028, .03, 6, (.21, s * .75, z), rot("y", 90), b=.003)
    rng = rngof(5, 417); ph = rng.random(6) * 6.28; nu, nv = (26, 7) if q == 0 else (12, 3)
    def f(u, v):
        a = u * 2 * np.pi; r = (1 - v) * (1 + .10 * np.sin(3 * a + ph[0]) + .06 * np.sin(5 * a + ph[1])); return np.c_[-.55 + 1.15 * r * np.cos(a), 1.75 * r * np.sin(a), -.16 + .62 * np.clip(1 - r, 0, 1) ** .8 + .03 * np.sin(9 * a + ph[2] + 7 * v) * r]
    m.style(layer="floor_worn", tint=(.22, .205, .19), metal=0., grime=.1).patch(f, nu, nv, 7, 1.4, lm=False, cav=.8); return m


def crossing(q):
    """Planked road crossing, 12 ft along the track, planks level with the rail heads and chamfered ends."""
    m = Mesh(); L = 12 * FT; rng = rngof(7, 419)
    for y, n in ((0., 5), (-1.06, 2), (1.06, 2)):
        w = .245
        for i in range(n if q == 0 else 1):
            t = rng.uniform(.8, 1.12); m.style(**{**OLDWOOD, "tint": (.44 * t, .385 * t, .32 * t), "grime": .7}).box((L + rng.normal(0, .03), (w - .012) if q == 0 else n * w, .14), (L / 2, y + ((i - (n - 1) / 2) * w if q == 0 else 0), .072 + rng.normal(0, .004)), b=.012 if q == 0 else 0, grain="x")
    return m


def tie_stack(q):
    """Spare ties and planks beside the track."""
    m = Mesh(); rng = rngof(9, 421)
    for k in range(4):
        for i in range(10 if q == 0 else 1):
            t = rng.uniform(.75, 1.15); m.style(**{**OLDWOOD, "tint": (.36 * t, .31 * t, .26 * t), "grime": .6}); a = (2.5, .21, .17) if q == 0 else (2.5, 2.42, .17); y = (i - 4.5) * .245 + rng.normal(0, .015) if q == 0 else 0.; z = .09 + k * .185
            m.box(a if k % 2 == 0 else (a[1], a[0], a[2]), ((rng.normal(0, .04), y, z) if k % 2 == 0 else (y, rng.normal(0, .04), z)), b=.008 if q == 0 else 0, grain="x" if k % 2 == 0 else "y")
    return m


def body_chute(q):
    """The incline on which bodies came from the second floor down to John R Street (S001 p.139, p.151 caption; place about X 823-842, Y 367-410, S106 p.672).
    Origin at its south-west foot, x east, y north. Trestle, platform, rails and boards: estimate. The street track runs under it, x 6 to 11 ft."""
    m = Mesh(); rng = rngof(11, 423); b = .008 if q == 0 else 0; W = {**OLDWOOD, "tint": (.42, .37, .31), "grime": .6}; f = FT
    def beam(p0, p1, w, h, tone=1.):
        p0, p1 = np.array(p0, float) * f, np.array(p1, float) * f; d = p1 - p0; n = np.linalg.norm(d); yaw = math.degrees(math.atan2(d[1], d[0])); pit = -math.degrees(math.asin(d[2] / n)); t = tone * rng.uniform(.88, 1.1)
        m.style(**{**W, "tint": tuple(np.array(W["tint"]) * t)}).box((n, w, h), (p0 + p1) / 2, R(("y", pit), ("z", yaw)), b=b, grain="x")
    top, low = 13.4, 7.6; zz = lambda y: top if y >= 22 else low + (top - low) * y / 22
    for y in (0, 11, 22, 32.5, 43):  # bents: two posts, a cap, a brace on either side
        for x in (1.2, 17.8): beam((x, y, 0), (x, y, zz(y) - .9), .19, .19); beam((x, y, zz(y) - 3.6), (x + (3 if x < 9 else -3), y, zz(y) - .9), .10, .14)
        beam((.3, y, zz(y) - .75), (18.7, y, zz(y) - .75), .20, .24)
    for x in (1.2, 17.8):  # long braces and stringers
        for a, c in ((0, 11), (11, 22), (22, 32.5), (32.5, 43)): beam((x, a, 1.2), (x, c, zz(c) - 1.4), .05, .13)
    for x in (1.2, 6.8, 12.2, 17.8): beam((x, 22, top - .35), (x, 43.4, top - .35), .10, .20); beam((x, -.6, low - .5), (x, 22, top - .35), .10, .20)
    n = 38 if q == 0 else 3
    for i in range(n): y = 22 + (i + .5) * 21.4 / n; beam((.2, y, top), (18.8, y, top), 21.4 / n * f - (.008 if q == 0 else 0), .04)
    n = 40 if q == 0 else 2; pit = math.degrees(math.atan2(top - low, 22))
    for i in range(n):  # sliding way, 9 ft wide, boards along the fall, worn pale
        if q == 0: x = 5 + (i % 10 + .5) * .9; k = i // 10; beam((x, k * 5.5, zz(k * 5.5) - .02), (x, k * 5.5 + 5.46, zz(k * 5.5 + 5.46) - .02), .9 * f - .006, .035, 1.35)
        else: beam((9.5, i * 11, zz(i * 11)), (9.5, i * 11 + 11, zz(i * 11 + 11)), 9 * f, .035, 1.35)
    for x in (4.8, 14.2): beam((x, -.4, low + .35), (x, 22, top + .35), .09, .22)
    for x in (.4, 18.6):  # hand rails
        for z in (1.8, 3.6): beam((x, 22, top + z), (x, 43, top + z), .04, .10)
        for y in (22, 27.5, 32.5, 38, 43): beam((x, y, top - .3), (x, y, top + 3.7), .08, .08)
    for z in (1.8, 3.6): beam((.4, 43, top + z), (18.6, 43, top + z), .04, .10)
    n = 6 if q == 0 else 1
    for i in range(n): x = -3.6 + (i + .5) * 4 / n; beam((x, 27, top), (x, 37, top), 4 / n * f - .006, .04)  # gangway to the opening in the second floor
    m.style(**IRON)
    if q == 0:
        for x in (6.2, 9.5, 12.8): m.box((.05, 22.7 * f, .012), (x * f, 11 * f, (low + top) / 2 * f + .022), rot("x", pit), b=0)
    return m


def freight(k, q):
    """Goods on a dock or beside the kerb: crates, barrels, bundles."""
    m = Mesh(); rng = rngof(k, 411)
    for i in range(7):
        x, y = rng.uniform(-1.6, 1.6), rng.uniform(-1.1, 1.1); s = rng.uniform(.5, 1.1, 3)
        if q == 2: m.style(**WOOD).box(tuple(s), (x, y, s[2] / 2), b=0); continue
        crate(m, s[0], s[1], s[2], (x, y, 0), rot("z", rng.normal(0, 7)), open_=False, q=q, seed=k * 11 + i)
        if rng.random() < .5: crate(m, s[0] * .8, s[1] * .8, .45, (x, y, s[2] + .025), rot("z", rng.normal(0, 9)), open_=False, q=q, seed=k * 17 + i)
    return m


def dock_bay(q):
    """19 ft of platform with posts and roof (docks 1 to 3, S106 p.20); along x, origin at its south edge."""
    m = Mesh(); L, W = 19 * FT, 48 * FT; m.style(**SOOT)
    n = 30 if q == 0 else 1
    for i in range(n): m.box((L / n - .008, W, .07), ((i + .5) * L / n, W / 2, 1.06), b=0, grain="y")
    for y in (.1, W - .1):
        m.style(**TIMBER).box((L, .2, .25), (L / 2, y, .90), b=0)
        for x in (.4, L / 2, L - .4): m.box((.25, .25, .9), (x, y, .45), b=0)
        m.box((.2, .2, 3.6), (.3, y + (2.2 if y < 1 else -2.2), 2.9), b=0)
    for s, y in ((1, W * .27), (-1, W * .73)): m.style(**{**DARK, "tint": (.5, .48, .46)}).box((L + .02, W * .47, .08), (L / 2, y, 5.0), rot("x", s * 5), b=0)
    m.style(**TIMBER).box((L, .15, .3), (L / 2, W / 2, 5.25), b=0); return m


def build(part):
    E = dict(shadow=False, nobake=True)
    for k in (0, 1): part(f"boxcar{k}", "ext", [boxcar(k, i) for i in range(3)], [38, 90, 400], **E)
    part("pole", "ext", [pole(0), pole(1)], [28, 400], **E); part("hydrant", "ext", [hydrant(0), hydrant(1)], [14, 120], **E)
    part("street_track", "ext", [street_track(0), street_track(1)], [22, 160], **E); part("yard_track", "ext", [yard_track(0), yard_track(1)], [55, 260], **E)
    part("bumper", "ext", [bumper(0), bumper(1)], [30, 200], **E); part("crossing", "ext", [crossing(0), crossing(1)], [40, 220], **E); part("body_chute", "ext", [body_chute(0), body_chute(1)], [45, 400], **E); part("tie_stack", "ext", [tie_stack(0), tie_stack(1)], [35, 200], **E)
    for k in (0, 1): part(f"freight{k}", "ext", [freight(k, 0), freight(k, 1), freight(k, 2)], [14, 30, 160], **E)
    part("dock_bay", "ext", [dock_bay(0), dock_bay(1)], [70, 400], **E)
