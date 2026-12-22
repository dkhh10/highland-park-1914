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
SHAFT_X = 751.0
free = lambda y0, y1: not any(a - .4 < y1 and y0 < b + .4 for a, b in SH)


def dress(S, A, year, D, KIT):
    from layout import h01, FY
    size = lambda p: [(KIT[p]["lods"][0]["hi"][k] - 0) / FT for k in range(3)]
    def wall(p, y, x=W0, block=True, **k):
        """Against the west wall, running north from y (ft); returns the far end."""
        L, dp = size(p)[1], size(p)[0]; S.put(p, x, y, **k)
        if block: S.block(x, x + dp, y, y + L)
        return y + L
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
        S.put(f"coats{i}", W0 + 8 + 2.6 / FT, b + .02, rz=90); S.put(f"coats{(i + 1) % 3}", W0 + 9, a - .02, rz=270)

    # ---------------------------------------------------------------- line shaft over the west bay, both years
    from kit_objects import SHAFT_Z
    zs = SHAFT_Z / FT; z0 = D["clearHeight"]; rpm = 0
    def shafting(y0, n):
        for k in range(n):
            S.put("shaft_bar", SHAFT_X, y0 + 20 * k, zs)
            for d in (4.0, 14.0): S.put("hanger", SHAFT_X, y0 + 20 * k + d, z0)
    shafting(212, 8); shafting(414, 8)
    def machine(p, bel, pul, y):
        """Machine under the shaft: its belt pulley sits at the part's own offset, the belt hangs from x = SHAFT_X."""
        dx = {"drill": .75, "grinder": .45}[p]; own = {"drill": .02, "grinder": .35}[p]; dy = {"drill": .17, "grinder": 0.}[p]
        S.put(pul, SHAFT_X, y + dy / FT, zs); S.put(bel, SHAFT_X, y + dy / FT); S.put(p, SHAFT_X + (dx - own) / FT, y); S.block(SHAFT_X + (dx - own) / FT, SHAFT_X + (dx - own + .7) / FT, y - 1.1, y + 1.1)
        S.put("litter1", SHAFT_X + 3.4, y + 1, seed=.3); S.put("oil_can", SHAFT_X + (dx - own) / FT + .3, y - 1.35)
    for y in (344., 352.) if year == "1914" else (232., 240., 338., 346.): machine("drill", "belt_drill", "pulley_m", y)
    for y in (362.,) if year == "1914" else (254., 360.): machine("grinder", "belt_grind", "pulley_l", y)
    for y in (430., 438., 446.): machine("drill", "belt_drill", "pulley_m", y)
    machine("grinder", "belt_grind", "pulley_l", 458.); machine("grinder", "belt_grind", "pulley_l", 560.)
    for y in (376., 574.):
        S.put("pulley_m", SHAFT_X, y + .46 / FT, zs); S.put("motor", SHAFT_X - .5 / FT, y, 2.55 / FT); S.put("belt_motor", SHAFT_X, y + .46 / FT)
        S.put("switchboard", W0 + .02, y - 3)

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
            wall(p, y, seed=h01(y, tag, 1)); y += L + gap + h01(y, tag, 2) * .8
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
        run(208, 232, STORE, 2); run(340, 388, WORK, 3); run(411, 587, WORK + STORE[:4], 4, 1.6); run(612, 738, STORE + ["barrels1", "barrels0"], 5)
        for a, b in ((474, 546), (650, 732)): island(a, b, 751.6, a)
        S.put("trestle", 749, 418); S.block(749, 752.3, 417, 429)
        # the repair corner: benches and stools facing the room
        for k, y in enumerate((466., 480.5)): wall(f"bench_vice{k}", y, 756.4) if False else None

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
    for j, x in enumerate(D["rowsX"]):
        for i, y in enumerate(FY):
            if not 118 < y < 725: continue
            u = h01(i, j, 11); side = 1 if h01(i, j, 12) < .5 else -1; yf = y + side * (half + .01)
            if u < .30: S.put(f"coat{int(h01(i, j, 13) * 4) % 4}", x + .1 * side, yf, rz=90 * side)
            elif u < .42: S.put("broom", x + .35, yf + side * .55, rz=8, seed=.5)
            elif u < .52: S.put("bucket", x - .1, yf + side * .75)
            elif u < .62: S.put("pail", x + .3, yf + side * .4); S.put("pail", x - .25, yf + side * .45)
            elif u < .70: decal(f"note{i % 3}", x, yf + side * .02, 1.55, .2, .27, "N" if side > 0 else "S")
            v = h01(i, j, 17)
            if v < .5: decal(f"chalk{int(v * 8) % 4}", x + .1, y - side * (half + .022), 1.42, .34, .21, "S" if side > 0 else "N")
            if i % 5 == 2 + j: S.put("bucket_fire", x - side * .21 / FT, y - side * (half - .02), rz=-90 * side)
            if i % 4 == 1 and j == 1: S.put("switchboard", x - half, y, rz=180); decal("danger", x - half - .02, y, 2.14, .34, .22, "W")
    # window piers: hats nowhere near the sun; a broom, a bucket, a lantern on the sill
    for i, y in enumerate(FY):
        if not 118 < y < 725: continue
        u = h01(i, 5, 31)
        if u < .22: S.put("broom", 817.5, y + .4, rz=95)
        elif u < .40: S.put("bucket", 817.2, y - .3)
        elif u < .5: S.put("spade", 817.75, y, rz=90)
        if h01(i, 5, 32) < .28: S.put("jug", 817.86, y + 4 + 9 * h01(i, 3, 3), 3.02)
        elif h01(i, 5, 33) < .2: S.put("lantern", 817.85, y + 5 + 8 * h01(i, 3, 5), 3.02)

    # ---------------------------------------------------------------- on the floor
    lanes = (802., 785.) if year == "1913" else (806.6, 795., 783.)
    n = 0
    for i in range(int((720 - 120) / 6.0)):
        for x in (*lanes, 758., 774.):
            if h01(i, x, 41) < (.62 if year == "1913" else .55):
                y = 121 + i * 6 + 5 * h01(i, x, 42); xx = x + 7 * (h01(i, x, 43) - .5)
                if xx < 763.5 and not free(y - 2, y + 2): continue
                S.put(f"litter{int(h01(i, x, 44) * 4)}", xx, y, rz=360 * h01(i, x, 45)); n += 1
    for y in range(150, 720, 45):
        if free(y - 3, y + 3) and not (year == "1914" and 232 < y < 338): S.put(pick(["rags", "waste", "sawdust"], y, 3), 756.8 + 1.6 * h01(y, 6), y + 9 * h01(y, 5))
    for y in (300, 540) if year == "1914" else (168, 258, 380, 460, 640):
        if free(y - 3, y + 3): S.put("scrap_bin", 756.2, y); S.block(756.3, 758.2, y, y + 2.2)
    # fire buckets and coat rails on the open wall
    for y in (384., 584., 736.): S.put("buckets", W0, y - 4)
