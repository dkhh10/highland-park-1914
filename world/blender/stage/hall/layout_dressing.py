"""What people put into the hall, per year. All placements are estimates (facts_hall.md, section 3);
they keep clear of the rows, lines, aisles, docks and waiting places of world/stage/core/plan.ts.
The difference between the years follows from the work: in 1913 the parts for every car are fetched
from stock by hand, so the west bay is one long store; in 1914 the parts come down beside the lines
(S001 pp.139-150), so the west bay is half empty and holds repair, tools and the overflow."""
import json, os
from meshlib import FT
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
RECT = list(json.load(open(f"{ROOT}/assets/stage/hall/tex/decals.json"))["rects"])
W0 = 742.6                       # face of the west wall (ft)
SH = [(185, 207), (389, 410), (588, 611)]
free = lambda y0, y1: not any(a - .4 < y1 and y0 < b + .4 for a, b in SH)


def dress(S, A, year, D, KIT):
    from layout import h01, FY
    # room a rack takes, as it was when the light was baked (some rods then stuck out through the sides): else every place along the wall would shift
    TAKES = {"rack_bins0": (.6923, 2.5217, 2.05), "rack_bins1": (.7624, 2.536, 2.05), "rack_bins2": (.77, 2.5209, 2.05), "crates1": (.6794, 2.3448, .9502), "shelf0": (.5528, 2.2, 2.0965), "shelf1": (.4906, 2.3048, 1.95)}
    size = lambda p: [(TAKES.get(p) or KIT[p]["lods"][0]["hi"])[k] / FT for k in range(3)]
    def wall(p, y, x=W0, block=True, **k):
        """Against the west wall, running north from y (ft); returns the far end."""
        L, dp = size(p)[1], size(p)[0]; S.put(p, x, y, **k)
        if block: S.block(x, x + dp, y, y + L)
        return y + L
    def rail(p, x, y, rz=0):
        """A coat rail from (x, y), its hooks filled."""
        S.put(p, x, y, rz=rz); dx, dy = {0: (0, 1), 90: (-1, 0), 180: (0, -1), 270: (1, 0)}[rz]
        for i in range(9):
            if i % 4 != 2 and h01(x, y, i) < .84: t = (i + .5) * 2.6 / 9 / FT; S.put(f"coat{int(h01(x, y, i, 2) * 6) % 6}", x + dx * t, y + dy * t, .02 / FT, rz=rz, s=.96 + .08 * h01(x, i), sz=1.)
    def back(p, y1, x, **k):
        """Same part facing west, its back at x; runs south from y1."""
        L, dp = size(p)[1], size(p)[0]; S.put(p, x, y1, rz=180, **k); S.block(x - dp, x, y1 - L, y1)
    def loose(p, x, y, z=0., rz=None, r=.0, **k):
        S.put(p, x, y, z, rz=360 * h01(x, y, len(p)) if rz is None else rz, **k)
        if r: S.block(x - r, x + r, y - r, y + r)
    def decal(name, x, y, z, w, h, face):
        """face: direction the mark looks to (N, S, E, W); z = middle, sizes in metres."""
        S.put("decal", x, y, z / FT, rz={"S": 0, "E": 90, "N": 180, "W": 270}[face], s=w, sz=h, lm=RECT.index(name))
    pick = lambda opts, *k: opts[int(h01(*k) * len(opts)) % len(opts)]
    STORE = ["rack_bins0", "rack_bins1", "shelf0", "rack_bins2", "shelf1", "crates0", "rack_rods", "rack_bins1", "crates1"]
    WORK = ["bench0", "bench_vice0", "shelf1", "bench_vice1", "crates1", "bench1", "rack_rods"]

    # ---------------------------------------------------------------- marks on the columns (S001 p.36)
    half = D["column"]["shaft"] / 2
    for j, x in enumerate(D["rowsX"]):
        for i, y in enumerate(FY):
            t = "AB"[j] + str(i + 1)
            for f, sg in (("S", -1), ("N", 1)):
                w = .125 if len(t) == 3 else .17; n = len(t); q = 1 if f == "S" else -1
                for c, ch in enumerate(t): decal(ch, x + q * (c - (n - 1) / 2) * (w + .012) / FT, y + sg * (half + .022), 2.13 + .01 * (h01(i, j, c) - .5), w, .33, f)

    # ---------------------------------------------------------------- shafts: doors, boards
    for i, (a, b) in enumerate(SH):
        S.put("shaft_door", W0 + 19.94, a + 2.25)
        S.put("notice_board", W0 + 19.96, a + 13.5); 
        for k in range(4): decal(f"note{(i + k) % 3}", W0 + 20.055, a + 12.2 + k * .86, 1.62 + .14 * (h01(i, k) - .4), .20, .27, "E")
        S.put("switchboard", W0 + 19.95, a + 18.2); decal("danger", W0 + 19.97, a + 18.2, 2.14, .36, .23, "E")
        decal(f"chalk{i}", W0 + 19.99, a + 16.0, 1.38, .52, .32, "E")
    # coats and pails where the gangs hang them: on the shafts' sides and the clear stretches of the wall
    for i, (a, b) in enumerate(SH):
        rail(f"coats{i}", W0 + 8 + 2.6 / FT, b + .02, 90); rail(f"coats{(i + 1) % 3}", W0 + 9, a - .02, 270)

    # ---------------------------------------------------------------- west wall and west bay
    def run(y0, y1, kinds, tag, gap=.25):
        y = y0
        while y < y1 - 5:
            if not free(y, y + 1): y = next(b for a, b in SH if a - .4 < y + 1 and y < b + .4) + 1.; continue
            p = pick(kinds, y, tag); L = size(p)[1]
            if not free(y, y + L): y += .5; continue
            if y + L > y1: break
            if h01(y, tag, 5) < .10:
                S.put(pick(["ladder", "barrel", "trestle"][:2], y, 9), W0 + 1.6, y + 1.8, rz=90 * h01(y, 2)); y += 3.6; continue
            if p.startswith("coats"): rail(p, W0, y); S.block(W0, W0 + 1.6, y, y + L)
            else: wall(p, y, seed=h01(y, tag, 1))
            y += L + gap + h01(y, tag, 2) * .8
    def island(y0, y1, x, tag, kinds=STORE):
        """Double rack file in the west bay: one side opens east, the other west; gangways every 25 ft."""
        y = y0
        while y < y1 - 8:
            p, q = pick(kinds[:6], y, tag), pick(kinds[:6], y, tag, 3); L = max(size(p)[1], size(q)[1])
            if y + L > y1: break
            if free(y, y + L): wall(p, y, x + .06, seed=h01(y, 1)); back(q, y + size(q)[1], x - .06, seed=h01(y, 4))
            y += L + (.2 if h01(y, tag, 7) < .66 else 4.2)

    if year == "1913":
        run(116, 184, STORE + ["barrels0"], 1); run(208, 226, STORE, 2); run(228, 388, STORE + ["bench0"], 3); run(411, 587, STORE + ["bench_vice0"], 4); run(612, 738, STORE + ["barrels1", "barrels0"], 5)
        for a, b in ((124, 180), (264, 332), (468, 552), (620, 732)): island(a, b, 751.6, a)
        for y in (372., 416., 580.): S.put("trestle", 748.6, y - 6); S.block(748.6, 751.9, y - 7, y + 5)
    else:
        # what the trucks bring from the other departments waits here until it is carried to the lines: wheels, tanks, small stock;
        # along the wall the benches of the repair men and the places where the gangs wash, eat and leave their coats
        MEN = ["wall_bench0", "coats1", "wall_bench1", "coats0"]
        run(208, 232, STORE, 2); run(340, 388, WORK + MEN[:2], 3, .8); run(411, 470, WORK + MEN, 4, .8); run(470, 587, STORE[:6] + ["bench_vice0", "wall_bench0", "crates1"], 4, .7); run(612, 738, STORE + ["barrels1", "barrels0"], 5)
        S.put("wash_trough", W0 + 8, 410.1 + .4, rz=0); S.block(W0 + 8, W0 + 10, 410, 421)
        for a, b in ((524, 548), (650, 732)): island(a, b, 751.6, a)
        for a, b, tag in ((342, 386, 1), (430, 520, 2), (551, 586, 3), (613, 646, 4)):
            y = a
            while y < b - 6:
                p = pick(["wheel_row0", "wheel_row1", "tank_pile0", "wheel_row0", "crates0", "tank_pile1", "crates1", "wheel_row1"], y, tag, 21); L = size(p)[1]
                if y + L > b: break
                wall(p, y, 752.2, seed=h01(y, tag, 1)); q = pick(["tank_pile1", "wheel_row1", "crates1", "tank_pile0", "wheel_row0"], y, tag, 22)
                back(q, y + size(q)[1], 751.9, seed=h01(y, tag, 4)); y += max(L, size(q)[1]) + (.5 if h01(y, tag, 7) < .7 else 3.4)
        S.put("trestle", 749, 418); S.block(749, 752.3, 417, 429)

    # tool crib between the south shaft and the first bench: slatted front, racks behind
    y = 208.2 if year == "1913" else 210.
    if year == "1913":
        for k in range(1): S.put("crib_counter", 757.8, y); S.put("crib_panel", 757.8, y + 10); S.block(757.4, 758.6, y, y + 20)
        S.put("crib_panel", 757.8 - 10, y + 20.1, rz=270) ; S.block(747.8, 757.8, y + 19.8, y + 20.4)
        S.put("lantern", 757.6, y + 4.2, 1.095 / FT); S.put("stool", 755.6, y + 5.2)

    # ---------------------------------------------------------------- south and north ends: stock (the plan's rooms beyond the department lines)
    ends = ((8, 92),) if year == "1913" else ((8, 178),)
    for a, b in ends:
        run(a, min(b, 183), STORE, 11)
        for k, x in enumerate((753., 762.5, 783., 789., 799., 808.)):
            y = a + 3 * (k % 2)
            while y < b - 8:
                p, q = pick(STORE + ["crates0"], y, x), pick(STORE + ["crates1"], y, x, 3)
                L = max(size(p)[1], size(q)[1])
                if y + L > b: break
                S.put(p, x + .06, y, seed=h01(y, x)); S.put(q, x - .06, y + size(q)[1], rz=180, seed=h01(y, x, 2)); S.block(x - 2.6, x + 2.6, y, y + L); y += L + (.3 if h01(y, x, 7) < .7 else 5)
    if year == "1914":
        for k, x in enumerate((776., 784., 800., 809.)):
            y = 662.
            while y < 742:
                p = pick(STORE + ["crates0"], y, x); S.put(p, x, y, seed=h01(y, x)); q = pick(STORE, y, x, 3); S.put(q, x - .1, y + size(q)[1], rz=180); L = max(size(p)[1], size(q)[1]); S.block(x - 2.6, x + 2.6, y, y + L); y += L + (.3 if h01(y, x, 7) < .7 else 5)

    # ---------------------------------------------------------------- at the columns
    face = half + .012 / FT
    mid = lambda p: sum(KIT[p]["lods"][0][e][1] for e in ("lo", "hi")) / 2 / FT  # so that they hang and stand in the middle of the face: the men pass at the corners
    for j, x in enumerate(D["rowsX"]):
        for i, y in enumerate(FY):
            if not 118 < y < 725: continue
            side = 1 if h01(i, j, 12) < .5 else -1
            # Faces of the middle row where a man works 0.35 m from the concrete, so that nothing deeper than 0.1 m may hang or stand there. 1913: the two who
            # lift the rear axle; stands are 12 ft apart and columns 20 ft, so it repeats every 60 ft. What was there is at the free faces. 1914: one man of line 3.
            # At Y 123.3 the trucks turn close round the column.
            k = round((y - 123.3) / 20); n3 = year == "1913" and j == 0
            taken = ((1, -1) if k == 0 or k % 3 == 1 else (-1,) if k % 3 == 0 else (1,)) if n3 else (-1,) if j == 0 and k == 16 else ()
            fire = -side if i % 5 == 2 + j else 0
            if fire in taken: fire = 0 if -fire in taken else -fire
            for q, sd in enumerate((side, -side)):  # south and north face; the men pass on the other two
                u = h01(i, j, 11 + 40 * q); yf = y + sd * face
                w = h01(i, j, 61 + q)
                if n3 and sd not in taken: u *= .5 if q == 0 else .23; w *= .6  # more of them, for the other faces are bare
                if sd == fire: u = 1.  # the fire bucket hangs here
                # 1913: trucks turn close round the first columns, and trucks and finished cars pass between those of the west row
                if sd in taken or (year == "1913" and y < 130): u = w = 1.
                elif year == "1913" and j == 1: w = 1.; u = 1. if .34 <= u < .44 else u
                if u < (.34 if q == 0 else .16): p = "coat5" if j == 0 else f"coat{(0, 1, 4, 5)[int(h01(i, j, 13 + q) * 4) % 4]}"; S.put(p, x + (h01(i, j, 14 + q) - .5) * .06 + sd * mid(p), yf, rz=90 * sd)
                elif u < .44 and q == 0: S.put("broom", x + .35, yf + sd * .18, rz=4, seed=.5)
                elif u < .54: decal(f"note{(i + q) % 3}", x, y + sd * (half + .03), 1.55, .2, .27, "N" if sd > 0 else "S")
                busy = j == 0 and (year == "1913" or 190 < y < 560)  # men walk round these columns all day; test: clear.test.ts
                if w < (.62 if q == 0 else .34) and not busy: p = f"foot{int(h01(i, j, 63 + q) * 6) % 6}"; S.put(p, x + (h01(i, j, 64 + q) - .5) * .1 + sd * mid(p), yf, rz=90 * sd)
                elif w < (.74 if not busy else .42 if year == "1913" else 0): c = x - .35 * (n3 and sd < 0); S.put("pail", c + .3, yf + sd * .24); S.put("pail", c - .25, yf + sd * .24)  # 1913: a man waits at the south-east corner
                elif .74 <= w < .80 and not busy: S.put("bucket", x - .1, yf + sd * .5)
            v = h01(i, j, 17)
            if v < .7: decal(f"chalk{int(v * 40) % 4}", x + .1, y - side * (half + .022), 1.42, .34, .21, "S" if side > 0 else "N")
            for f, sg in (("E", 1), ("W", -1)):
                if h01(i, j, 18 + sg) < .35: decal(f"chalk{int(h01(i, j, 21 + sg) * 4) % 4}", x + sg * (half + .022), y + .1, 1.36 + .2 * h01(i, j, 23), .32, .20, f)
            if fire: S.put("bucket_fire", x + fire * .21 / FT, y + fire * (half - .02), rz=90 * fire)
            if i % 4 == 1 and j == 1: S.put("switchboard", x - half, y, rz=180); decal("danger", x - half - .02, y, 2.14, .34, .22, "W")
    # window wall. The finished cars of 1913 are rolled along it with a hand's breadth to spare, so nothing stands on the floor there:
    # what the men put down lies on the sills. In 1914 the men east of line 1 have
    # no more room than a step to the wall; boxes stand in the recess under the sills only beyond the ends of that line.
    # Test: world/stage/hall/test/clear.test.ts drives both years through this layout.
    SILL = 818.36  # middle of the sill, 0.18 m deep between its nosing and the sash
    for i, y in enumerate(FY):
        if not 118 < y < 725: continue
        u = h01(i, 5, 31)
        if u < .22: S.put("broom", 817.9, y + .4, rz=95)
        elif .40 <= u < .5: S.put("spade", 817.95, y, rz=90)
        if y == D["doorBay"][0]: continue  # no sill at door D
        j = 0  # where a jug or a lantern stands
        if h01(i, 5, 32) < .28: j = y + 4 + 9 * h01(i, 3, 3); S.put("jug", SILL, j, 3.0, s=.9)
        elif h01(i, 5, 33) < .2: j = y + 5 + 8 * h01(i, 3, 5); S.put("lantern", SILL, j, 3.0)
        for k in range(3) if y + 20 < 725 else ():
            if h01(i, k, 71) >= .62: continue
            if year == "1914" and not 200 < y < 560: S.put(f"sill_junk{int(h01(i, k, 72) * 4) % 4}", 818.28, y + 7.45 + k * 5.2, rz=180)
            else:
                at = y + 4.2 + k * 5.4 + h01(i, k, 73)
                if abs(at - j) > 1: S.put(("tin_box", "pail", "oil_can", "tin_box")[int(h01(i, k, 72) * 4) % 4], SILL, at, 3.0, rz=180 * (k % 2) + 8 * (h01(i, k, 74) - .5))

    # ---------------------------------------------------------------- on the floor
    lanes = (811.5, 801.5, 791., 782.) if year == "1913" else (815.4, 806.6, 803.6, 797.2, 793., 786.6)
    for i in range(int((720 - 120) / 6.0)):
        for x in (*lanes, 772., 758.):
            if h01(i, x, 41) < .62:
                y = 121 + i * 6 + 5 * h01(i, x, 42); xx = x + 3 * (h01(i, x, 43) - .5)
                if xx < 763.5 and not free(y - 2, y + 2): continue
                S.put(f"litter{int(h01(i, x, 44) * 6) % 6}", xx, y, rz=360 * h01(i, x, 45))
            # wiping rags, waste, spilled tins, sweepings: where the hands are, never piled in a lane
            k = h01(i, x, 46)
            if k < .34:
                y = 121 + i * 6 + 5 * h01(i, x, 47); xx = x + 2.4 * (h01(i, x, 48) - .5)
                if xx < 763.5 and not free(y - 2, y + 2): continue
                S.put("rag0" if k < .07 else "rag1" if k < .13 else "rag2" if k < .19 else f"waste{i % 2}" if k < .24 else f"spill{i % 2}" if k < .285 else f"sweep{i % 2}", xx, y, rz=360 * h01(i, x, 49))
            if h01(i, x, 51) < .10: S.put("decal_floor", x + 1.2 * (h01(i, x, 52) - .5), 123 + i * 6, rz=360 * h01(i, x, 53), s=.42, lm=RECT.index(f"chalk{i % 4}"))
    if year == "1914":  # what falls through the chassis stays under the rails until the sweeper comes
        for l, x in enumerate(D["lineX"]):
            # the low platform beside the motor hoist: 0.50 to 0.95 m east of the line's axis, z -83.05 to -84.85: further north stand the men of operation 11 (agreed with core, whose man stands on it at -84.20). No blocker: the lane stays open
            S.put("hoist_plank", x + .725 / .3048, 83.95 / .3048)
            for i in range(130):
                y = 229 + i * 2.45; k = h01(l, i, 81); xx = x + 1.7 * (h01(l, i, 82) - .5)
                if k > .74: continue
                S.put(f"litter{i % 6}" if k < .26 else f"rag{i % 3}" if k < .36 else f"waste{i % 2}" if k < .45 else f"sweep{i % 2}" if k < .58 else f"spill{i % 2}" if k < .66 else "tin_box", xx, y, rz=360 * h01(l, i, 83), s=.8 if k < .66 else 1.)
            for i in range(120):  # and beside them, where the men wipe their hands and strip the parts: flat things only, they stand here
                y = 228 + i * 2.7; k = h01(l, i, 91); sd = 1 if h01(l, i, 92) < .5 else -1; xx = x + sd * (2.3 + 2.2 * h01(l, i, 93))
                if k < .62: S.put(f"litter{i % 6}" if k < .30 else f"rag{i % 3}" if k < .37 else f"waste{i % 2}" if k < .42 else f"sweep{i % 2}" if k < .50 else f"spill{i % 2}", xx, y, rz=360 * h01(l, i, 94), s=.85)
    else:  # and between the horses of 1913, where each gang drops what it does not need
        for r in range(2):
            for i in range(50):
                y0 = 120 + (i + .5) * 12; x0 = (801.25, 782.5)[r]
                for j in range(3):
                    k = h01(r, i, j, 84)
                    dx = 9 * (h01(r, i, j, 85) - .5)
                    dy = (3.1 + 1.2 * h01(r, i, j, 86)) * (1 if h01(r, i, j, 87) < .5 else -1)
                    if k < .6: S.put(f"litter{i % 6}" if k < .15 else f"rag{i % 3}" if k < .28 else f"waste{i % 2}" if k < .36 else f"spill{i % 2}" if k < .44 else f"sweep{i % 2}" if k < .52 else f"litter{j}", x0 + dx, y0 + dy, rz=360 * h01(r, i, j, 88), s=.8)
    for y in range(150, 720, 45):
        if free(y - 3, y + 3) and not (year == "1914" and 232 < y < 338): S.put("sawdust", 756.8 + 1.6 * h01(y, 6), y + 9 * h01(y, 5))
    # 1914: at Y 297 against the wall, for the crews of the frame lines (Y 230 to 345) need the whole floor between X 748.5 and 767
    for x, y in ((743., 297), (756.2, 540)) if year == "1914" else [(756.2, y) for y in (168, 258, 380, 460, 640)]:
        if free(y - 3, y + 3): S.put("scrap_bin", x, y); S.block(x + .1, x + 2., y, y + 2.2)
    # fire buckets and coat rails on the open wall
    for y in (384., 584., 736.): S.put("buckets", W0, y - 4)
    # 1913: men who come home with their truck to the first dock, carry small parts or wait at a car need this ground (clear.test.ts): these are left out. Part, X, Y (ft).
    if year == "1913":
        for part, x, y in AWAY_1913:
            S.a[part] = [r for r in S.a[part] if abs(r[0] / FT - x) > .1 or abs(r[1] / FT - y) > .1]
            if part.startswith("rack"): S.b = [b for b in S.b if abs(b[0] / FT - x) > .1 or abs(-b[3] / FT - y) > .1]


AWAY_1913 = (("rack_bins1", 742.6, 116.), ("coat5", 793.04, 484.17), ("pail", 793.22, 304.41), ("pail", 792.67, 304.41))
