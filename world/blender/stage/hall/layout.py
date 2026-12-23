"""Where everything in the showpiece hall stands, for both years.

Reads  build/hall/derived.json, build/hall/kit/kit.json
Writes assets/stage/hall/layout.json
  sets.{both,1913,1914}.<part> = flat list of 8 numbers per instance:
      X, Y, Z (plant metres), rotation about +Z (deg), scale xy, scale z, lightmap rect index (-1 none), seed 0..1
  lm.{1913,1914}.rects = [x, y, w, h] in lightmap pixels
  blockers.{both,1913,1914} = [minX, maxX, minZ, maxZ] (world metres)
Run python3 world/blender/stage/hall/layout.py
"""
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from meshlib import FT

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
D = json.load(open(f"{ROOT}/build/hall/derived.json")); KIT = json.load(open(f"{ROOT}/build/hall/kit/kit.json"))
FY = D["facadeY"]; NB = len(FY) - 1; XW, XE = D["westWallInner"], D["eastWallInner"]; CLEAR = D["clearHeight"]
LMPX = 2048
WEST_SASH = True


def h01(*k):
    h = 2166136261
    for v in k:
        h ^= int(round(v * 1000)) & 0xffffffff; h = (h * 16777619) & 0xffffffff; h ^= h >> 13
    return (h % 100003) / 100003


class Set:
    def __init__(self): self.a = {}; self.b = []
    def put(self, part, X, Y, Z=0., rz=0., s=1., sz=None, lm=-1, seed=None):
        """X, Y, Z in plant feet."""
        self.a.setdefault(part, []).append([round(X * FT, 4), round(Y * FT, 4), round(Z * FT, 4), round(rz % 360, 2), round(s, 4), round(sz if sz is not None else s, 4), lm,
                                            round(seed if seed is not None else h01(X, Y, Z, len(part)), 4)])
    def block(self, X0, X1, Y0, Y1): self.b.append([round(v, 3) for v in (min(X0, X1) * FT, max(X0, X1) * FT, -max(Y0, Y1) * FT, -min(Y0, Y1) * FT)])


class Atlas:
    """Contiguous strips for floor and soffit, shelves for all other masonry."""
    def __init__(self): self.r = []; self.x = 1024; self.y = 4; self.row = 0; self.x0 = 1024
    def rect(self, w, h):
        if self.x + w + 2 > LMPX: self.x = self.x0; self.y += self.row + 2; self.row = 0
        assert self.y + h + 2 <= LMPX, "lightmap atlas full"
        self.r.append([self.x, self.y, w, h]); self.x += w + 2; self.row = max(self.row, h); return len(self.r) - 1
    def strip(self, x, y, w, h): self.r.append([x, y, w, h]); return len(self.r) - 1


def structure(S, A, year):
    """Building fabric. Same in both years except the starter pits of 1914."""
    fl, cl = 102, 51
    sh = D["planBoxes"]["westWall"]
    in_shaft = lambda y: any(q["Y"][0] - .5 < y < q["Y"][1] + .5 for q in sh)
    for i in range(NB):
        y = FY[i]
        k, r = divmod(i, 19)
        S.put("floor" if not (year == "1914" and f"floor_pit{i}" in KIT) else f"floor_pit{i}", XW, y, lm=A.strip(4 + k * 396, 4 + r * fl, 388, fl))
        S.put("ceiling", XW, y, lm=A.strip(800, 4 + i * cl, 194, cl), seed=h01(i, 1))
        door = y == D["doorBay"][0]
        # K5: the west face was finished as an outer front of piers and sash before the shop was built against it
        # (audit57.md section 3, S004; low to medium confidence). Bays behind the enclosures stay closed.
        west = WEST_SASH and not any(q["Y"][0] < y + 20 and y < q["Y"][1] for q in sh)
        S.put("backing_door" if door else "backing_pit" if year == "1914" and f"floor_pit{i}" in KIT else "backing" if west else "backing_solid", XW, y)
        S.put("east_bay_door" if door else "east_bay", XE, y, lm=A.rect(128, 88))
        if west:
            S.put("east_bay", XW, y + 20, rz=180, lm=A.rect(96, 66)); S.put("sash_closed", XW - .75, y + 18, D["sash"]["sill"], rz=180); S.put("glass_shop", XW - .75, y + 18, D["sash"]["sill"], rz=180)
        else: S.put("west_bay", XW, y, lm=A.rect(64, 48))
        if not door:
            v = h01(i, 0, 7); kind = "closed" if v > D["ventShare"] + .15 else ("vent1", "vent2", "vent3")[int(h01(i, 3) * 3)]
            S.put(f"sash_{kind}", XE + .75, y + 2, D["sash"]["sill"], seed=h01(i, 9)); S.put(f"glass_{kind}", XE + .75, y + 2, D["sash"]["sill"], seed=h01(i, 9))
    for i, y in enumerate(FY):
        S.put("east_pier", XE, y, lm=A.rect(64, 64)); S.put("west_pier", XW, y, lm=A.rect(64, 64))
        for j, x in enumerate(D["rowsX"]):
            S.put("column_a" if h01(i, j, 3) < .5 else "column_b", x, y, rz=90 * int(h01(i, j, 5) * 4), lm=A.rect(80, 80))
            r = D["column"]["shaft"] / 2; S.block(x - r, x + r, y - r, y + r)
    S.block(XE - .1, XE + 2, FY[0] - 5, FY[-1] + 5); S.block(XW - 2, XW + .4, FY[0] - 5, FY[-1] + 5)
    S.block(XW, XE, FY[0] - 3, FY[0]); S.block(XW, XE, FY[-1], FY[-1] + 3)
    for i, q in enumerate(sh):
        if f"shaft{i}" in KIT: S.put(f"shaft{i}", XW, q["Y"][0], lm=A.rect(176, 120))
        S.block(XW, XW + 20, *q["Y"])
    if year == "1914" and "pit" in KIT:
        w, (a, b) = D["pits"]["s"]["width"]["ft"], D["pits"]["s"]["ft"]
        for x in D["lineX"]: S.put("pit_jacket", x - w / 2, D["southEndY"] + a); S.put("pit", x - w / 2, D["southEndY"] + a, lm=A.rect(64, 128)); S.block(x - w / 2, x + w / 2, D["southEndY"] + a, D["southEndY"] + b)
    # the two leaves of door D stand open, folded back against the outside wall
    a, b = D["door"]["Y"]; S.put("door_leaf", XE + 1.62, a - 7.3); S.put("door_leaf", XE + 1.62, b + .1)
    if "end_wall" in KIT:
        S.put("end_wall", XW, FY[0], lm=A.rect(128, 40)); S.put("end_wall", XE, FY[-1], rz=180, lm=A.rect(128, 40))


SHAFTS = [q["Y"] for q in D["planBoxes"]["westWall"]]
def clear_of_shafts(x, y0, y1): return x > XW + 21 or not any(a - 1 < y1 and y0 < b + 1 for a, b in SHAFTS)


def services(S, year):
    """Pipes and conduit hug the soffit; nothing hangs over the three lines of 1914 (D249)."""
    z = CLEAR
    for i in range(NB):
        y = FY[i]
        S.put("pipe4", 772.0, y, z - .14 / FT - .19, seed=h01(i, 21)); S.put("pipe2", 773.0, y, z - .14 / FT - .10, seed=h01(i, 22))
        S.put("pipe1", 777.0, y, z - .14 / FT - .07, seed=h01(i, 23)); S.put("pipe2", 764.0, y, z - .14 / FT - .10, seed=h01(i, 24))
        for x in (805.6, 780.4): S.put("conduit", x, y, z, seed=h01(i, x))
        if clear_of_shafts(755, y, y + 20): S.put("conduit", 755.2, y, z, seed=h01(i, 755))
        for x in (805.6, 780.4, 755.2):
            for dy in (5., 15.):
                if clear_of_shafts(x, y + dy - 1, y + dy + 1):
                    S.put("lamp_high" if year == "1914" and x > 784 else "lamp", x + .03, y + dy, z - .08, rz=360 * h01(i, x, dy), s=1., sz=.92 + .16 * h01(i, x, dy, 2))


def outside(S, year):
    """John R Street and the yard (kit_exterior.py). X, Y of docks and tracks S106 p.20; the street track S106 p.672, 1914 only."""
    for k, (X, Y, n) in enumerate(((902, 299, 5), (934, 372, 3), (896, 496, 4), (921, 571, 5), (906, 682, 3), (946, 612, 3), (1160, 571, 4), (1130, 496, 5))):
        for i in range(n): S.put(f"boxcar{int(h01(k, i, 5) < .45)}", X + 18 + i * 40.6, Y, .13 / FT - .35, rz=180 * int(h01(k, i, 6) < .5), seed=h01(k, i, 7))
    for Y in (285, 299, 372, 392, 472, 496, 571, 585, 612, 682):
        for i in range(18): S.put("yard_track", 890 + 20 * i, Y, -.35)
        S.put("bumper", 893.2, Y, -.35)  # the tracks end at John R Street (S106 p.20); bumpers, crossings, spare ties: estimate
        S.put("crossing", YROAD, Y, -.35)
    for X, Y, a in ((912, 634, 82), (899, 549, -8), (905, 402, 5)): S.put("tie_stack", X, Y, -.37, rz=a)
    for X0, Y0, n in ((915, 509, 26), (915, 310, 14)):
        for i in range(n): S.put("dock_bay", X0 + 19 * i, Y0, -.35)
        for i in range(9): S.put(f"freight{i % 2}", X0 + 8 + 14 * i, Y0 + 9 + 26 * h01(i, Y0), 1.1 / FT - .35, rz=90 * int(h01(i, 8) * 4))
    for y in range(89, 780, 118): S.put("pole", 882.0, y, -.3)
    S.put("hydrant", 880.9, 592, .1); S.put("hydrant", 880.9, 300, .1)
    for i, y in enumerate((556., 660., 470.)): S.put(f"freight{i % 2}", 886.5, y, -.3, rz=90)
    if year == "1914":
        S.put("body_chute", 823.2, 367.4, -.05)
        for i in range(12): S.put("street_track", D_STREET, 593.5 - 20 * (i + 1) + (6.5 if i == 11 else 0), 0.)


D_STREET = 832.7
# chassis set aside along the far kerb, facing south as they came (S001 p.156: faulty ones go "across the street"); number and places: estimate
PARKED = (676, 655, 593.5, 574, 556, 539.5, 520, 503, 484, 466.5, 447, 430)
YROAD = 1034.  # yard road across the tracks (ft); the ruts of street_shade.py follow it


def main():
    out = dict(schema="hall_layout/1", clear=CLEAR * FT, x=[XW * FT, XE * FT], y=[FY[0] * FT, FY[-1] * FT], bay=20 * FT, sets={}, lm={}, blockers={}, parked=[[round((876.2 + .8 * h01(i, 3)) * FT, 3), round(y * FT, 3), -.148, round(.05 * h01(i, 4) - .025, 3), -.0226] for i, y in enumerate(PARKED)], decals=json.load(open(f"{ROOT}/assets/stage/hall/tex/decals.json")), sun=D["sun"])
    try: import layout_dressing as ld
    except ImportError: ld = None
    for year in ("1913", "1914"):
        S, A = Set(), Atlas(); structure(S, A, year); services(S, year); outside(S, year)
        if ld: ld.dress(S, A, year, D, KIT)
        out["sets"][year] = S.a; out["blockers"][year] = S.b; out["lm"][year] = dict(px=LMPX, rects=A.r)
        print(year, sum(len(v) for v in S.a.values()), "instances,", sum(len(v) * KIT[k]["lods"][0]["tris"] for k, v in S.a.items() if k in KIT), "tris at LOD0, atlas y", A.y + A.row,
              "missing", [k for k in S.a if k not in KIT])
    json.dump(out, open(f"{ROOT}/assets/stage/hall/layout.json", "w"), separators=(",", ":"))


if __name__ == "__main__": main()
