"""Where everything in the magneto room stands, for both years: six bays of the same building as the chassis hall, built from the hall's
own kit by the hall's own rules (world/blender/stage/hall/layout.py), so that light, wear and materials are the same.
The place of the magneto line in the plant is not known (docs/showpiece/facts_magneto.md): bays, stock and benches are estimates.
Reads  build/hall/derived.json, build/hall/kit/kit.json (made by stage/hall/derive.ts and kit.py)
Writes assets/stage/magneto/layout.json      Run python3 world/blender/stage/magneto/layout.py
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "hall"))
import layout as H
from meshlib import FT
ROOT, KIT, h01 = H.ROOT, H.KIT, H.h01
FIRST, BAYS = 11, 6                                    # bays Y 223.3 to 343.3 ft of the hall's grid: no shaft and no door in them
FY = H.D["facadeY"][FIRST:FIRST + BAYS + 1]
H.FY, H.NB = FY, BAYS
H.D["planBoxes"] = {"westWall": []}; H.SHAFTS = []; H.D["doorBay"] = [-1e4, -1e4]
for k in [k for k in KIT if k.startswith(("pit", "floor_pit", "shaft"))]: KIT.pop(k)
XW, XE, W0 = H.XW, H.XE, 742.6
LINE = 806.0                                           # middle of the line (ft): 12 ft from the windows, so that the men have daylight on their work (estimate)
RECT = list(json.load(open(f"{ROOT}/assets/stage/hall/tex/decals.json"))["rects"])
size = lambda p: [KIT[p]["lods"][0]["hi"][k] / FT for k in range(3)]


def dress(S, year):
    half = H.D["column"]["shaft"] / 2; pick = lambda o, *k: o[int(h01(*k) * len(o)) % len(o)]
    def east(p, x, y, **k): S.put(p, x, y, **k); S.block(x, x + size(p)[0], y, y + size(p)[1]); return y + size(p)[1]
    def west(p, x, y1, **k): S.put(p, x, y1, rz=180, **k); S.block(x - size(p)[0], x, y1 - size(p)[1], y1)
    def decal(name, x, y, z, w, h, face): S.put("decal", x, y, z / FT, rz={"S": 0, "E": 90, "N": 180, "W": 270}[face], s=w, sz=h, lm=RECT.index(name))
    def rail(p, x, y, rz):
        S.put(p, x, y, rz=rz); dx, dy = {0: (0, 1), 90: (-1, 0), 180: (0, -1), 270: (1, 0)}[rz]
        for i in range(9):
            if i % 4 != 2 and h01(x, y, i) < .84: t = (i + .5) * 2.6 / 9 / FT; S.put(f"coat{int(h01(x, y, i, 2) * 6) % 6}", x + dx * t, y + dy * t, .02 / FT, rz=rz, s=.96 + .08 * h01(x, i), sz=1.)
    Y0, Y1 = FY[0], FY[-1]; yr = int(year)
    STORE = ["rack_bins0", "shelf0", "rack_bins1", "crates0", "rack_bins2", "shelf1", "crates1"]
    # columns: numbers, coats, brooms, a fire bucket
    for j, x in enumerate(H.D["rowsX"]):
        for i, y in enumerate(FY[1:-1]):
            t = "CD"[j] + str(i + 1) if "C" in RECT and "D" in RECT else "AB"[j] + str(i + 1)
            for f, sg in (("S", -1), ("N", 1)):
                q = 1 if f == "S" else -1
                for c, ch in enumerate(t): decal(ch, x + q * (c - (len(t) - 1) / 2) * .182 / FT, y + sg * (half + .022), 2.13, .17, .33, f)
            u = h01(i, j, 31)
            if u < .5: S.put(f"coat{int(h01(i, j, 13) * 6) % 6}", x, y - half - .012 / FT, rz=270)
            elif u < .7: S.put("bucket_fire", x + .21 / FT, y + half - .02, rz=90)
            if h01(i, j, 33) < .5: S.put(f"foot{int(h01(i, j, 63) * 5) % 5}", x + .2, y + half + .03, rz=90)
            if j == 1 and i % 2: S.put("switchboard", x - half, y, rz=180); decal("danger", x - half - .02, y, 2.14, .34, .22, "W")
            if j == 0 and i % 2 == 0: decal(f"note{i % 3}", x + half + .03, y, 1.55, .2, .27, "E")
    # west wall: stock from end to end; an island of racks before it, with two gangways
    y = Y0 + 4
    while y < Y1 - 9:
        p = pick(STORE, y, yr, 1); y = east(p, W0, y, seed=h01(y, 1)) + .3 + .8 * h01(y, 2)
    for a, b in ((Y0 + 12, Y0 + 46), (Y0 + 58, Y1 - 24)):
        y = a
        while y < b - 8:
            p, q = pick(STORE[:6], y, yr, 3), pick(STORE[:6], y, yr, 4); L = max(size(p)[1], size(q)[1]); east(p, 753.6, y, seed=h01(y, 5)); west(q, 753.5, y + size(q)[1], seed=h01(y, 6)); y += L + .3
    # middle bay: benches where parts are got ready for the line, their men with the light before them
    benches = ("bench0", "bench_vice0", "bench1", "bench_vice1")
    for i in range(5):
        y = Y0 + 15 + i * 18.6
        if i != 2: S.put(benches[i % 4], 777.5, y, seed=h01(y, 8)); S.block(777.5, 780.1, y, y + 12)
    # both end walls
    for x, p in ((770.5, "rack_bins1"), (783.5, "crates0"), (795.6, "shelf0")):  # against the south wall, open to the north
        S.put(p, x, Y0 + .25, rz=90); S.block(x - size(p)[1], x, Y0, Y0 + .3 + size(p)[0])
    for x, p in ((758, "rack_bins0"), (767, "rack_bins2"), (781.5, "crates1"), (790, "shelf1")):
        S.put(p, x, Y1 - .25, rz=270); S.block(x, x + size(p)[1], Y1 - .3 - size(p)[0], Y1)
    rail("coats0", 810.0, Y1 - .15, 270); rail("coats2", 799.5, Y1 - .15, 270); S.put("notice_board", 805.5, Y1 - .16, rz=270); S.block(798, 817, Y1 - 1.1, Y1)
    for k in range(4): decal(f"note{k % 3}", 804.4 + k * .8, Y1 - .3, 1.62 + .14 * (h01(k, 4) - .4), .20, .27, "S")
    # window wall: things on the sills, a broom
    for i, y in enumerate(FY[:-1]):
        for k in range(3):
            if h01(i, k, 71) < .6: S.put(("tin_box", "oil_can", "pail", "tin_box")[int(h01(i, k, 72) * 4) % 4], 818.36, y + 4.2 + k * 5.4 + h01(i, k, 73), 3.0, rz=180 * (k % 2) + 8 * (h01(i, k, 74) - .5))
        if i % 2: S.put("broom", 817.9, y + .4, rz=95)
        elif i: S.put("jug", 818.36, y + 11, 3.0, s=.9)
    for x, y in ((816.0, Y1 - 12), (797.2, Y0 + 7)): S.put("scrap_bin", x, y); S.block(x + .1, x + 2.1, y, y + 2.2)
    S.put("barrel", 795.5, Y1 - 5); S.block(794.2, 796.8, Y1 - 6.3, Y1 - 3.7)
    for i in range(3): S.put("stool", 774.9 + .5 * h01(i, 5), Y0 + 19 + i * 37)
    # on the floor: little, for this is clean work; more beside the line
    for i in range(44):
        for x in (LINE - 5.2, LINE + 3.4, 784.5, 772.5, 761.5):
            y = Y0 + 4 + i * 2.6 + 2 * h01(i, x, 42); xx = x + 3.4 * (h01(i, x, 43) - .5); k = h01(i, x, 46, yr)
            if k < .55 and y < Y1 - 3: S.put(f"litter{i % 6}" if k < .2 else f"rag{i % 3}" if k < .27 else f"spill{i % 2}" if k < .33 else f"sweep{i % 2}" if k < .42 else f"waste{i % 2}" if k < .46 else f"litter{(i + 3) % 6}", xx, y, rz=360 * h01(i, x, 45), s=.8)


def main():
    old = json.load(open(f"{ROOT}/assets/stage/hall/layout.json"))
    out = dict(schema="hall_layout/1", clear=H.CLEAR * FT, x=[XW * FT, XE * FT], y=[FY[0] * FT, FY[-1] * FT], bay=20 * FT, sets={}, lm={}, blockers={}, parked=old["parked"], decals=old["decals"], sun=old["sun"], line=LINE * FT)
    for year in ("1913", "1914"):
        S, A = H.Set(), H.Atlas(); H.structure(S, A, year); H.services(S, year); H.outside(S, year); S.a.pop("door_leaf")
        dress(S, year); out["sets"][year], out["blockers"][year], out["lm"][year] = S.a, S.b, dict(px=H.LMPX, rects=A.r)
        print(year, sum(len(v) for v in S.a.values()), "instances", sum(len(v) * KIT[k]["lods"][0]["tris"] for k, v in S.a.items() if k in KIT), "tris, missing", [k for k in S.a if k not in KIT])
    os.makedirs(f"{ROOT}/assets/stage/magneto/light", exist_ok=True); json.dump(out, open(f"{ROOT}/assets/stage/magneto/layout.json", "w"), separators=(",", ":"))


main()
