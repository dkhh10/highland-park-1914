"""
Slice 2 (environment): headless Blender build of the John R building's ground storey around the
FINAL ASSEMBLY room, State B (April 1914). Reproducible: every number comes from
world/layout/plant.json (structure["bldg.johnR"].finalAssembly, storeyHeights) and, for the line
positions, from sim/params/chassis_B.json, both through world/src/johnR.ts, whose output
build/assets/env/johnr_instances.json (npx tsx world/tools/expand_johnr.ts) this script reads.

Run from the repository root:
    npx tsx world/tools/expand_johnr.ts
    blender -b --factory-startup -P world/blender/build_johnr.py -- [--no-render] [--only R007,walk1]
    npx tsx world/tools/pack_johnr.ts

Outputs:
    build/assets/env/<assetId>.glb      raw exports (git-ignored; packed by pack_johnr.ts)
    build/assets/env/johnr_build.json   triangles per LOD and the UV2 (lightmap) report
    renders/dev/env/slice2/*.png        flat-lit (Workbench) check renders: the matched-camera
                                        guesses of world/cameras/slice2/*.json and two walking views

The mesh builder, materials, lightmap packer/checker and exporter are those of build_env.py
(imported; its main() is guarded), so the lighting agent sees one material set and one UV2 rule.
Geometry is written in plant feet: instanced assets in their local frame (origin and axes in
each docstring), unique assets (shell, exterior, platforms) in plant coordinates. No bake, no
Cycles here (the lighting agent bakes).
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_env as BE  # noqa: E402  (toolkit only; main() is guarded)
import build_paths as BP  # noqa: E402

MB = BE.MB
FT = BE.FT
ROOT = BE.ROOT
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DO_RENDER = "--no-render" not in ARGS
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None
# --export a,b: build every asset (the previews need them) but write raw .glb files only for these, so a
# pass that adds one asset does not re-export (and re-hash) the shipped others
EXPORT = ARGS[ARGS.index("--export") + 1].split(",") if "--export" in ARGS else None
RENDER_DIR = os.path.join(ROOT, "renders/dev/env/slice2")

PLANT = BE.PLANT
JR = PLANT["structure"]["bldg.johnR"]
FA = JR["finalAssembly"]
INST = json.load(open(os.path.join(ROOT, BP.JOHNR_INSTANCES)))
D = INST["derived"]
ft = BE.ft

# ---- numbers (plant.json; see provenance there) ------------------------------------------
STOREYS = D["storeys"]                       # [13, 13, 13, 13]
PARAPET = D["parapet"]                       # 4
H_TOP = sum(STOREYS)                         # 52 (roof slab bottom)
CLEAR = D["clearHeight"]                     # 12 (soffit)
F2F = D["floorToFloor"]                      # 13
T_EAST = D["eastWallThickness"]              # 1.25
X_IN_E = D["eastWallInner"]                  # 818
X_IN_W = D["westWallInner"]                  # 742.5
T_WEST = D["westWallThickness"]              # 0.5
EXT = D["builtExtent"]
Y0, Y1 = EXT["Y"]
ROWS_X = D["rowsX"]
ROWS_Y = D["rowsY"]
LINE_X = D["lineX"]
SOUTH = D["southEndY"]
COL = FA["column"]
SHAFT_W = ft(COL["shaft"]) / 2              # half width, 10 in
CHAMFER = ft(COL["shaft"]["chamfer"])        # 2 in
FLARE_Z = ft(COL["capital"]["flareBottom"])  # 9.25
BLOCK_Z = ft(COL["capital"]["blockBottom"])  # 11.25
BLOCK_W = ft(COL["capital"]["blockWidth"]) / 2
BAND_Z = ft(COL["darkBand"])                 # 3.5
EW = FA["eastWall"]
PIER = ft(EW["pierWidth"]) / 2               # half pier each side of the bay line, 1 ft
SASH_W = ft(EW["pierWidth"]["sashWidth"])    # 16
SASH_H = ft(EW["pierWidth"]["sashHeight"])   # 8.5
SILL = ft(EW["pierWidth"]["sill"])           # 3
DADO = ft(EW["dado"])                        # 3
DOOR_W = D["door"]["Y"][1] - D["door"]["Y"][0]   # 14
DOOR_H = D["door"]["height"]                 # 10
PITS = FA["pits"]["s"]
PIT_S = PITS["ft"]
PIT_W = ft(PITS["width"])
PIT_D = ft(PITS["depth"])
PL = FA["platforms"]
DECK = ft(PL["deck"])
POST = ft(PL["deck"]["postSection"])
CH = FA["chuteOpenings"]
BAY = 20.0
CARD_DEPTH = 12.0   # interior card behind the upper-storey sash, ft inside the facade plane (estimate, as slice 1's wall bays)

CONC, BRICK, PAINT, DARK = "mat.env.concrete", "mat.env.brick", "mat.env.paint_white", "mat.env.steel_dark"
INTERIOR, WOOD, ROOFING = "mat.env.interior_dark", "mat.wood_raw", "mat.env.roofing"

# lightmap texels per instance / unique asset: nominal until the lighting agent defines an atlas
LM_PX = {"env.johnR.column": 128, "env.johnR.bay.east": 256, "env.johnR.bay.east_door": 256, "env.johnR.bay.east_closed": 128,
         "env.johnR.sash.16x8_5_vent": 64, "env.johnR.platforms_B": 512, "env.bldg.johnR_fa.shell": 2048, "env.bldg.johnR.exterior": 1024,
         "env.bldg.johnR_fa.shafts": 512}


# ---- helpers ------------------------------------------------------------------------------
def loft(mb, a, b, mat):
    """Side faces between two closed rings of equal length, both counter-clockwise from above,
    ring a below ring b (outward, as MB.cyl)."""
    n = len(a)
    for k in range(n):
        j = (k + 1) % n
        mb.face([a[k], a[j], b[j], b[k]], mat)


def ring(w, c, z):
    """Square of half-width w with chamfer c at height z, counter-clockwise from above (8 points;
    4 when c == 0)."""
    if c <= 0:
        return [(w, -w, z), (w, w, z), (-w, w, z), (-w, -w, z)]
    return [(w - c, -w, z), (w, -w + c, z), (w, w - c, z), (w - c, w, z), (-w + c, w, z), (-w, w - c, z), (-w, -w + c, z), (-w + c, -w, z)]


def quad_y(mb, x0, x1, z0, z1, y, mat, facing):
    """Vertical quad in a plane y = const, facing +Y (facing > 0) or -Y."""
    if facing > 0:
        mb.face([(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)], mat)
    else:
        mb.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], mat)


def quad_x(mb, y0, y1, z0, z1, x, mat, facing):
    """Vertical quad in a plane x = const, facing +X (facing > 0) or -X."""
    if facing > 0:
        mb.face([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], mat)
    else:
        mb.face([(x, y1, z0), (x, y0, z0), (x, y0, z1), (x, y1, z1)], mat)


def quad_z(mb, x0, x1, y0, y1, z, mat, facing):
    """Horizontal quad at z, facing up (facing > 0) or down."""
    if facing > 0:
        mb.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat)
    else:
        mb.face([(x0, y0, z), (x0, y1, z), (x1, y1, z), (x1, y0, z)], mat)


def grid_cells(xs, ys, skip=()):
    """Cells of the rectilinear grid xs x ys whose centre lies in none of the skip rectangles."""
    out = []
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            if any(r[0] < cx < r[1] and r[2] < cy < r[3] for r in skip):
                continue
            out.append((xs[i], xs[i + 1], ys[j], ys[j + 1]))
    return out


def subdiv(a, b, step):
    n = max(1, int(round((b - a) / step)))
    return [a + (b - a) * i / n for i in range(n + 1)]


def breaks(lo, hi, cuts, step):
    """Sorted grid lines from lo to hi through every cut inside, each span split near step."""
    pts = sorted({lo, hi, *[c for c in cuts if lo < c < hi]})
    out = set()
    for a, b in zip(pts, pts[1:]):
        out.update(subdiv(a, b, step))
    return sorted(round(v, 4) for v in out)


# ---- instanced assets ----------------------------------------------------------------------
def column(lod):
    """env.johnR.column: origin at the base centre on the floor. Square shaft with chamfered
    corners (lod0), dark painted band to 3.5 ft, straight flare from 9.25 ft to a square capital
    block 5 ft wide, 11.25-12 ft (soffit at 12 ft)."""
    mb = MB()
    c = CHAMFER if lod == 0 else 0.0
    cb = 0.05 if lod == 0 else 0.0   # the block keeps 8 corners at lod0 so the flare lofts 8 to 8
    r0, r1, r2 = ring(SHAFT_W, c, 0.0), ring(SHAFT_W, c, BAND_Z), ring(SHAFT_W, c, FLARE_Z)
    r3, r4 = ring(BLOCK_W, cb, BLOCK_Z), ring(BLOCK_W, cb, CLEAR)
    if lod < 2:
        loft(mb, r0, r1, DARK)
        loft(mb, r1, r2, PAINT)
    else:
        loft(mb, r0, r2, PAINT)
    loft(mb, r2, r3, PAINT)
    loft(mb, r3, r4, PAINT)               # the flare ends at the block's full width: no underside
    # no base face: it lies on the floor, unseen (as slice 1's column, skip -z); at z = 0 it adds
    # nothing to the signed volume, and a square lod1 base under an octagonal lod0 base would read
    # degenerate lightmap texels (check_lod_uv2 gate)
    mb.face(r4, PAINT)                   # top against the soffit (closes the solid)
    return mb


def wall_bay(lod, kind):
    """env.johnR.bay.east / _door / _closed: one 20-ft bay of the John R facade, all four storeys
    and the parapet. Local X [0, 20] along the wall (pier halves at both ends, the column rows on
    the bay lines), facade plane at local Y = 0 facing local +Y (the street), wall body to
    Y = -1.25 (the room). kind 'open': ground storey seen from the room (painted lining over a dark
    dado on the inner face); 'door': the same with door D's 14 x 10-ft opening instead of the
    ground sash; 'closed': outside the built extent, a dark interior card behind every storey.
    Upper storeys always have the card (12 ft inside). Openings are 16 x 8.5 ft from the sill
    (3 ft); the sash are separate instanced assets."""
    mb = MB()
    T = T_EAST
    W = BAY
    ox0, ox1 = (W - SASH_W) / 2, (W + SASH_W) / 2          # 2, 18
    dx0, dx1 = (W - DOOR_W) / 2, (W + DOOR_W) / 2          # 3, 17
    inner = kind in ("open", "door")
    sk0 = ("-y", "-z") if inner else ("-z",)               # ground pieces: inner face replaced by the lining
    # piers (concrete), ground storey separate so its inner face can be lining
    for x0, x1 in ((0, PIER), (W - PIER, W)):
        mb.box(x0, x1, -T, 0, 0, F2F, CONC, skip=sk0)
        mb.box(x0, x1, -T, 0, F2F, H_TOP + PARAPET, CONC)
    z = 0.0
    for s, h in enumerate(STOREYS):
        sk = sk0 if s == 0 else ()
        if s == 0 and kind == "door":
            mb.box(PIER, dx0, -T, 0, 0, DOOR_H, BRICK, skip=sk)
            mb.box(dx1, W - PIER, -T, 0, 0, DOOR_H, BRICK, skip=sk)
            mb.box(PIER, W - PIER, -T, 0, DOOR_H, DOOR_H + 0.5, DARK, skip=sk[:1])    # steel lintel
            mb.box(PIER, W - PIER, -T, 0, DOOR_H + 0.5, z + h - 1.0, BRICK, skip=sk[:1])
        else:
            mb.box(PIER, W - PIER, -T, 0, z, z + SILL, BRICK, skip=sk)
            mb.box(PIER, ox0, -T, 0, z + SILL, z + SILL + SASH_H, BRICK, skip=sk[:1])
            mb.box(ox1, W - PIER, -T, 0, z + SILL, z + SILL + SASH_H, BRICK, skip=sk[:1])
            mb.box(PIER, W - PIER, -T, 0, z + SILL + SASH_H, z + h - 1.0, CONC, skip=sk[:1])  # lintel
            if lod == 0:
                mb.box(ox0 - 0.2, ox1 + 0.2, 0, 0.25, z + SILL - 0.35, z + SILL, CONC)      # outside sill
        mb.box(PIER, W - PIER, -T, 0, z + h - 1.0, z + h, CONC, skip=("-y",) if s == 0 and inner else ())  # floor band
        if lod == 0 and s + 1 < len(STOREYS):
            mb.box(0, W, 0, 0.15, z + h - 0.8, z + h - 0.2, CONC)                          # band projection
        z += h
    mb.box(PIER, W - PIER, -T, 0, H_TOP, H_TOP + PARAPET, BRICK)
    if lod < 2:
        mb.box(0, W, -T - 0.1, 0.1, H_TOP + PARAPET, H_TOP + PARAPET + 0.3, CONC)           # coping
    if inner:
        y = -T
        quad_y(mb, 0, W, CLEAR, F2F, y, CONC, -1)          # band face above the soffit line (hidden by the slab)
        if kind == "open":
            quad_y(mb, 0, W, 0, DADO, y, DARK, -1)
            quad_y(mb, 0, ox0, DADO, CLEAR, y, PAINT, -1)
            quad_y(mb, ox1, W, DADO, CLEAR, y, PAINT, -1)
            quad_y(mb, ox0, ox1, SILL + SASH_H, CLEAR, y, PAINT, -1)
        else:
            for a, b in ((0, dx0), (dx1, W)):
                quad_y(mb, a, b, 0, DADO, y, DARK, -1)
                quad_y(mb, a, b, DADO, CLEAR, y, PAINT, -1)
            quad_y(mb, dx0, dx1, DOOR_H, CLEAR, y, PAINT, -1)
    # dark interior cards behind the storeys that look into rooms not modelled
    zc0 = 0.0 if kind == "closed" else F2F
    # a thin closed slab (not a one-sided sheet), so the asset stays a closed solid for the
    # signed-volume check and reads from both sides
    mb.box(0, W, -CARD_DEPTH - 0.1, -CARD_DEPTH, zc0, H_TOP, INTERIOR)
    return mb


def sash_vent(lod):
    """env.johnR.sash.16x8_5_vent: the 16 x 8.5-ft, 15 x 5-pane steel sash (as slice 1's
    env.wall.sash.16x8_5, origin at the bottom-left corner of the opening on the facade plane,
    unit 0.4 ft inside) with one pivoted ventilator of 3 x 2 panes (columns 7-9, rows 2-3 from the
    bottom) opened 25 degrees, top inward, bottom outward (R023, R024: ventilators open at an
    angle; size and angle estimated)."""
    mb = MB()
    S, G = DARK, "mat.env.glass_window"
    w, h, cols, rows = SASH_W, SASH_H, 15, 5
    pw, ph = w / cols, h / rows
    vx0, vx1, vz0, vz1 = 6 * pw, 9 * pw, 1 * ph, 3 * ph
    y = -0.4
    fr = 0.2
    # fixed glass around the vent opening
    for (a, b, c, d) in ((0, w, 0, vz0), (0, w, vz1, h), (0, vx0, vz0, vz1), (vx1, w, vz0, vz1)):
        quad_y(mb, a, b, c, d, y, G, +1)
    mb.box(0, w, y - 0.08, y + 0.08, 0, fr, S)
    mb.box(0, w, y - 0.08, y + 0.08, h - fr, h, S)
    mb.box(0, fr, y - 0.08, y + 0.08, fr, h - fr, S)
    mb.box(w - fr, w, y - 0.08, y + 0.08, fr, h - fr, S)

    def vbar(x, z0, z1):
        if lod == 0:
            mb.box(x - 0.04, x + 0.04, y - 0.06, y + 0.06, z0, z1, S)
        else:
            quad_y(mb, x - 0.04, x + 0.04, z0, z1, y - 0.06, S, +1)
            quad_y(mb, x - 0.04, x + 0.04, z0, z1, y + 0.06, S, -1)

    def hbar(z, x0, x1):
        if lod == 0:
            mb.box(x0, x1, y - 0.06, y + 0.06, z - 0.04, z + 0.04, S)
        else:
            quad_y(mb, x0, x1, z - 0.04, z + 0.04, y - 0.06, S, +1)
            quad_y(mb, x0, x1, z - 0.04, z + 0.04, y + 0.06, S, -1)
    for k in range(1, cols):
        x = k * pw
        if vx0 - 1e-6 <= x <= vx1 + 1e-6:
            vbar(x, fr, vz0)
            vbar(x, vz1, h - fr)
        else:
            vbar(x, fr, h - fr)
    for k in range(1, rows):
        z = k * ph
        if vz0 - 1e-6 <= z <= vz1 + 1e-6:
            hbar(z, fr, vx0)
            hbar(z, vx1, w - fr)
        else:
            hbar(z, fr, w - fr)
    # the ventilator, pivoted on a horizontal axis at its mid-height
    a = math.radians(25)
    zc = (vz0 + vz1) / 2

    def rot(px, pz, dy=0.0):
        dz = pz - zc
        return (px, y + dy * math.cos(a) - dz * math.sin(a), zc + dz * math.cos(a) + dy * math.sin(a))
    inset = 0.08
    g = [rot(vx0 + inset, vz0 + inset), rot(vx1 - inset, vz0 + inset), rot(vx1 - inset, vz1 - inset), rot(vx0 + inset, vz1 - inset)]
    mb.face([g[1], g[0], g[3], g[2]], G)
    up = (0, -math.sin(a), math.cos(a))
    for p0, p1 in (((vx0, vz0), (vx1, vz0)), ((vx0, vz1), (vx1, vz1)), ((vx0, vz0), (vx0, vz1)), ((vx1, vz0), (vx1, vz1))):
        mb.beam(rot(*p0), rot(*p1), 0.12, 0.14, S, up=(0, math.cos(a), math.sin(a)) if p0[1] == p1[1] else (1, 0, 0))
    if lod == 0:
        for k in (1, 2):
            mb.beam(rot(vx0 + k * pw, vz0), rot(vx0 + k * pw, vz1), 0.08, 0.1, S, up=(1, 0, 0))
        mb.beam(rot(vx0, zc), rot(vx1, zc), 0.08, 0.1, S, up=up)
    return mb


# ---- unique assets (plant coordinates) --------------------------------------------------
def pit_rects():
    out = []
    for x in LINE_X:
        out.append((x - PIT_W / 2, x + PIT_W / 2, SOUTH + PIT_S[0], SOUTH + PIT_S[1]))
    return out


def chute_rects():
    out = []
    for c in CH["wheel"] + CH["dash"]:
        out.append((c["X"][0], c["X"][1], SOUTH + c["s"][0], SOUTH + c["s"][1]))
    return out


def shell():
    """env.bldg.johnR_fa.shell: floor (concrete) with the three starter pits, slab soffit at 12 ft
    with the chute openings, west wall lining, dark end cards at the built extent's ends. Plant
    coordinates (feet), lod0 only; exact positions in the packed file (D100)."""
    mb = MB()
    pits = pit_rects()
    chutes = chute_rects()
    xa, xb = X_IN_W, X_IN_E
    # floor: 20-ft cells on the column grid, split at the pits
    xs = breaks(xa, xb, ROWS_X + [v for r in pits for v in r[:2]], 12.5)
    ys = breaks(Y0, Y1, ROWS_Y + [v for r in pits for v in r[2:]], 20.0)
    for (a, b, c, d) in grid_cells(xs, ys, skip=pits):
        quad_z(mb, a, b, c, d, 0.0, CONC, +1)
    for (x0, x1, y0, y1) in pits:
        quad_z(mb, x0, x1, y0, y1, -PIT_D, CONC, +1)
        quad_x(mb, y0, y1, -PIT_D, 0, x0, CONC, +1)
        quad_x(mb, y0, y1, -PIT_D, 0, x1, CONC, -1)
        quad_y(mb, x0, x1, -PIT_D, 0, y0, CONC, +1)
        quad_y(mb, x0, x1, -PIT_D, 0, y1, CONC, -1)
        for k in range(3):   # steps down at the south end, 1-ft treads, equal risers
            top = -PIT_D * (k + 1) / 4
            mb.box(x0, x1, y0 + k, y0 + k + 1, -PIT_D, top, CONC, skip=("-z", "-x", "+x", "-y"))
    # soffit, split at the chute openings
    ys = breaks(Y0, Y1, ROWS_Y + [v for r in chutes for v in r[2:]], 20.0)
    xs = breaks(xa, xb, ROWS_X + [v for r in chutes for v in r[:2]], 12.5)
    for (a, b, c, d) in grid_cells(xs, ys, skip=chutes):
        quad_z(mb, a, b, c, d, CLEAR, CONC, -1)
    for (x0, x1, y0, y1) in chutes:
        zt = F2F + 2.0
        quad_x(mb, y0, y1, CLEAR, zt, x0, CONC, +1)
        quad_x(mb, y0, y1, CLEAR, zt, x1, CONC, -1)
        quad_y(mb, x0, x1, CLEAR, zt, y0, CONC, +1)
        quad_y(mb, x0, x1, CLEAR, zt, y1, CONC, -1)
        quad_z(mb, x0, x1, y0, y1, zt, INTERIOR, -1)
    # west wall lining: inner face (dado + paint) per 20-ft panel, back face, top
    xw0 = xa - T_WEST
    for c, d in zip(ROWS_Y, ROWS_Y[1:]):
        quad_x(mb, c, d, 0, DADO, xa, DARK, +1)
        quad_x(mb, c, d, DADO, CLEAR, xa, PAINT, +1)
        quad_x(mb, c, d, 0, CLEAR, xw0, CONC, -1)
    quad_z(mb, xw0, xa, Y0, Y1, CLEAR, CONC, +1)
    # end cards: the rest of the ground floor, not modelled
    quad_y(mb, xa, xb, 0, CLEAR, Y0, INTERIOR, +1)
    quad_y(mb, xa, xb, 0, CLEAR, Y1, INTERIOR, -1)
    return mb


def exterior():
    """env.bldg.johnR.exterior: John R Street surface in front of the facade (X from the facade
    plane to the street's east line, S106 p.20) and the roof slab of the four storeys, over the
    facade's length. Plant coordinates, lod0 only. Paving not known: concrete material as a
    stand-in (estimate)."""
    mb = MB()
    fy = D["facadeY"]
    street = next(l for l in PLANT["lots"] if l["id"] == "street.john_r")["footprint"]
    xf = X_IN_E + T_EAST
    xs = breaks(xf, street["X"][1], [], 20.0)
    ys = breaks(fy[0], fy[-1], fy, 20.0)
    for (a, b, c, d) in grid_cells(xs, ys):
        quad_z(mb, a, b, c, d, 0.0, CONC, +1)
    mb.box(X_IN_W - T_WEST, X_IN_E, fy[0], fy[-1], H_TOP, H_TOP + 0.67, CONC, top=ROOFING)
    return mb


def shafts():
    """env.bldg.johnR_fa.shafts (D128 rulings 1-3): the two west-wall shafts inside the room, plant
    coordinates (feet), lod0 only, as the shell. Position and footprint from the Feb 1914 plans
    (plant.json finalAssembly.westShafts: S106 p.20, S001 leaf 47, +-5 ft); everything else is an
    estimate: a closed enclosure from the floor to the soffit (12 ft), faced as the west lining
    (dark dado to 3 ft, light paint above), one 6 x 8-ft opening on the east face (centre of the
    south cell) with a plain timber door set 0.5 ft into the reveal. No elevator, stair or
    machinery. The west face stands 0.05 ft clear of the lining (never coplanar) and with the top
    closes each shaft, so probes inside read as inside closed geometry and are refilled."""
    mb = MB()
    GAP = 0.05
    for sh in D["westShafts"]:
        xa, xb = sh["X"]
        ya, yb = sh["Y"]
        d0, d1 = sh["doorY"]
        dh, sb = sh["doorHeight"], sh["doorSetBack"]
        if not (ya + 1 < d0 < d1 < yb - 1) or sb >= sh["wall"] or dh >= CLEAR:
            raise RuntimeError(f"shaft {sh['id']}: door {d0}-{d1} x {dh} ft does not fit")
        xa += GAP
        # east face (toward the room): dado and paint either side of the door, paint over it
        for a, b in ((ya, d0), (d1, yb)):
            quad_x(mb, a, b, 0, DADO, xb, DARK, +1)
            quad_x(mb, a, b, DADO, CLEAR, xb, PAINT, +1)
        quad_x(mb, d0, d1, dh, CLEAR, xb, PAINT, +1)
        # reveals (jambs dado + paint, head) and the door leaf
        xr = xb - sb
        for y, f in ((d0, +1), (d1, -1)):
            for z0, z1, m in ((0, DADO, DARK), (DADO, dh, PAINT)):
                if f > 0:   # south jamb faces north (+Y), into the opening
                    mb.face([(xb, y, z0), (xr, y, z0), (xr, y, z1), (xb, y, z1)], m)
                else:
                    mb.face([(xr, y, z0), (xb, y, z0), (xb, y, z1), (xr, y, z1)], m)
        mb.face([(xr, d0, dh), (xr, d1, dh), (xb, d1, dh), (xb, d0, dh)], PAINT)       # head, facing down
        quad_x(mb, d0, d1, 0, dh, xr, WOOD, +1)                                          # plank door
        # south and north faces
        quad_y(mb, xa, xb, 0, DADO, ya, DARK, -1)
        quad_y(mb, xa, xb, DADO, CLEAR, ya, PAINT, -1)
        quad_y(mb, xa, xb, 0, DADO, yb, DARK, +1)
        quad_y(mb, xa, xb, DADO, CLEAR, yb, PAINT, +1)
        # hidden faces that close the solid: against the lining, against the soffit
        quad_x(mb, ya, yb, 0, CLEAR, xa, PAINT, -1)
        quad_z(mb, xa, xb, ya, yb, CLEAR, PAINT, +1)
    return mb


def platforms(lod):
    """env.johnR.platforms_B: the crosswise supply platforms of State B (tank, dash, two radiator
    bars) with their side landings, as timber decks on posts, plant coordinates. Decks from the
    east wall's inner face to 1.5 ft west of the west column row; posts under both deck edges at
    the wall, between the lines (at least 2.7 ft from any line axis) and at the west end; a
    ladder at each deck's west end (lod < 2)."""
    mb = MB()
    x0, x1 = min(ROWS_X) - 1.5, X_IN_E
    post_x = [x1 - 0.5, (LINE_X[0] + LINE_X[1]) / 2, (LINE_X[1] + LINE_X[2]) / 2, LINE_X[2] - 11.0, x0 + 0.5]
    for xp in post_x:
        if min(abs(xp - lx) for lx in LINE_X) < 2.7:
            raise RuntimeError(f"platform post at X {xp} stands within 2.7 ft of a line axis")

    def deck(ya, yb, under, landings):
        top = under + DECK
        mb.box(x0, x1, ya, yb, under, top, WOOD)
        if lod == 2:
            for L in landings:
                mb.box(L["X"] - 1.0, L["X"] + 1.0, yb, SOUTH + L["s"][1], under, top, WOOD)
            return
        for xp in post_x:
            for yp in (ya + POST / 2, yb - POST / 2):
                mb.box(xp - POST / 2, xp + POST / 2, yp - POST / 2, yp + POST / 2, 0, under, WOOD, skip=("-z", "+z"))
        for L in landings:
            le = SOUTH + L["s"][1]
            mb.box(L["X"] - 1.0, L["X"] + 1.0, yb, le, under, top, WOOD)
            for xp in (L["X"] - 0.75, L["X"] + 0.75):
                mb.box(xp - 0.2, xp + 0.2, le - 0.6, le - 0.2, 0, under, WOOD, skip=("-z", "+z"))
        # ladder at the west end, on the south side
        lx = x0 + 1.5
        ya_l = ya - 1.2
        for xs_ in (lx - 0.8, lx + 0.8):
            mb.beam((xs_, ya_l, 0), (xs_, ya, top + 3.0), 0.15, 0.3, WOOD, up=(0, 1, 0))
        if lod == 0:
            n = int(top)
            for k in range(1, n + 1):
                t = k / (top + 3.0)
                yy = ya_l + (ya - ya_l) * t
                mb.beam((lx - 0.8, yy, k * 1.0), (lx + 0.8, yy, k * 1.0), 0.1, 0.1, WOOD)
    tank = PL["tank"]
    deck(SOUTH + tank["s"][0], SOUTH + tank["s"][1], ft(tank["underside"]), tank["landings"])
    dash = PL["dash"]
    deck(SOUTH + dash["s"][0], SOUTH + dash["s"][1], ft(dash["underside"]), [])
    rad = PL["radiator"]
    for k, b in enumerate(rad["bars"]):
        deck(SOUTH + b["s"][0], SOUTH + b["s"][1], ft(rad["underside"]), rad["landings"] if k == 1 else [])
    return mb


INSTANCED = {
    "env.johnR.column": column,
    "env.johnR.bay.east": lambda lod: wall_bay(lod, "open"),
    "env.johnR.bay.east_door": lambda lod: wall_bay(lod, "door"),
    "env.johnR.bay.east_closed": lambda lod: wall_bay(lod, "closed"),
    "env.johnR.sash.16x8_5_vent": sash_vent,
    "env.johnR.platforms_B": platforms,
}
UNIQUE_LOD0 = {"env.bldg.johnR_fa.shell": shell, "env.bldg.johnR.exterior": exterior, "env.bldg.johnR_fa.shafts": shafts}
STATE = {"env.johnR.platforms_B": "B"}


def build(mats):
    BE.winding_selftest()
    report, uv2, lod_meshes = {}, {}, {}
    for aid, fn in INSTANCED.items():
        root = bpy.data.objects.new(aid, None)
        bpy.context.scene.collection.objects.link(root)
        root["state"] = STATE.get(aid, "AB")
        tris = []
        px = LM_PX[aid]
        for lod in (0, 1, 2):
            mb = fn(lod)
            ob = BE.to_object(mb, f"{aid}_lod{lod}", mats)
            ob.parent = root
            ob["lod"] = lod
            tris.append(sum(len(p.vertices) - 2 for p in ob.data.polygons))
            lod_meshes[(aid, lod)] = ob
            if lod == 0:
                vol = BE.signed_volume(mb)
                info, minor = BE.lightmap_pack(ob, px)
                uv2[aid] = {"px": px, "baked": False, **info, **BE.lightmap_check(ob, px, skip=minor), "signedVolume_ft3": round(vol, 3)}
                if vol < 0:
                    uv2[aid]["pass"] = False
            else:
                BE.lightmap_transfer(lod_meshes[(aid, 0)], ob)
        if EXPORT is None or aid in EXPORT:
            BE.export_selection(root, BE.raw_path(aid))
        report[aid] = tris
        print(f"[johnr] {aid}: tris lod0/1/2 = {tris}; UV2 pass {uv2[aid]['pass']}, islands {uv2[aid].get('islands')}")
    for aid, fn in UNIQUE_LOD0.items():
        root = bpy.data.objects.new(aid, None)
        bpy.context.scene.collection.objects.link(root)
        root["state"] = "AB"
        mb = fn()
        ob = BE.to_object(mb, f"{aid}_lod0", mats)
        ob.parent = root
        ob["lod"] = 0
        px = LM_PX[aid]
        info, minor = BE.lightmap_pack(ob, px)
        uv2[aid] = {"px": px, "baked": False, **info, **BE.lightmap_check(ob, px, skip=minor)}
        lod_meshes[(aid, 0)] = ob
        if EXPORT is None or aid in EXPORT:
            BE.export_selection(root, BE.raw_path(aid))
        if aid == "env.bldg.johnR_fa.shafts":
            uv2[aid]["signedVolume_ft3"] = round(BE.signed_volume(mb), 3)
            if uv2[aid]["signedVolume_ft3"] <= 0:
                uv2[aid]["pass"] = False
        report[aid] = [sum(len(p.vertices) - 2 for p in ob.data.polygons)]
        print(f"[johnr] {aid}: tris lod0 = {report[aid][0]}; UV2 pass {uv2[aid]['pass']}, islands {uv2[aid].get('islands')}")
    out = os.path.join(ROOT, BP.JOHNR_BUILD)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump({"tris": report, "uv2": uv2}, open(out, "w"), indent=1)
    bad = [a for a, r in uv2.items() if not r["pass"]]
    print(f"[johnr] UV2 check: {len(uv2) - len(bad)} of {len(uv2)} pass" + (f"; FAIL: {bad}" if bad else ""))
    return lod_meshes


# ---- preview and check renders (Workbench, flat lighting; no Cycles) ----------------------
def place(lod_meshes):
    coll = bpy.data.collections.new("preview")
    bpy.context.scene.collection.children.link(coll)
    sash_src = None
    n = 0
    for aid, lst in INST["assets"].items():
        if (aid, 0) in lod_meshes:
            data = lod_meshes[(aid, 0)].data
        else:
            # slice 1's sash unit (env.wall.sash.16x8_5): rebuilt here with build_env's own function
            if sash_src is None:
                sash_src = BE.to_object(BE.sash(0, 16, 8.5, 15, 5), "sash16x8_5_preview", MATS_)
                sash_src.hide_render = True
            data = sash_src.data
        for i, t in enumerate(lst):
            o = bpy.data.objects.new(f"{aid}#{i}", data)
            o.location = (t["X"] * FT, t["Y"] * FT, t["Z"] * FT)
            o.rotation_euler = (0, 0, math.radians(t["rotZ"]))
            coll.objects.link(o)
            n += 1
    for ob in lod_meshes.values():
        ob.hide_render = True
    print(f"[johnr] preview: {n} instances")


def setup_workbench():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_cavity = True
    sh.cavity_type = "WORLD"
    sh.show_shadows = False
    sh.show_object_outline = False
    sc.view_settings.view_transform = "Standard"
    sc.render.film_transparent = False
    try:
        sc.world = bpy.data.worlds.new("bg")
        sc.world.color = (0.55, 0.6, 0.7)
    except Exception:
        pass


WALKS = {
    # walking views (eye 5.4 ft), not matched to any photo
    "walk1": {"position": {"X": 806.6, "Y": 215.0, "Z": 5.4}, "target": {"X": 798.0, "Y": 420.0, "Z": 5.0}, "hfov_deg": 70, "sensorAspect": 1.6},
    "walk2": {"position": {"X": 770.0, "Y": 600.0, "Z": 5.4}, "target": {"X": 812.0, "Y": 560.0, "Z": 3.0}, "hfov_deg": 70, "sensorAspect": 1.6},
    # D128 shafts: from inside the room toward each west-wall shaft (eye 5.4 ft)
    "shaftM_east": {"position": {"X": 786.0, "Y": 384.0, "Z": 5.4}, "target": {"X": 752.0, "Y": 399.0, "Z": 5.0}, "hfov_deg": 70, "sensorAspect": 1.6},
    "shaftM_north": {"position": {"X": 764.0, "Y": 440.0, "Z": 5.4}, "target": {"X": 754.0, "Y": 400.0, "Z": 4.5}, "hfov_deg": 70, "sensorAspect": 1.6},
    "shaftN_east": {"position": {"X": 784.0, "Y": 625.0, "Z": 5.4}, "target": {"X": 752.0, "Y": 600.0, "Z": 5.0}, "hfov_deg": 70, "sensorAspect": 1.6},
    "shaftN_south": {"position": {"X": 765.0, "Y": 560.0, "Z": 5.4}, "target": {"X": 754.0, "Y": 600.0, "Z": 4.5}, "hfov_deg": 70, "sensorAspect": 1.6},
}


def main():
    global MATS_
    BE.reset()
    MATS_ = BE.make_materials()
    lod_meshes = build(MATS_)
    if not DO_RENDER:
        return
    place(lod_meshes)
    setup_workbench()
    os.makedirs(RENDER_DIR, exist_ok=True)
    camdir = os.path.join(ROOT, "world/cameras/slice2")
    cams = {f[:-5]: json.load(open(os.path.join(camdir, f))) for f in sorted(os.listdir(camdir)) if f.endswith(".json")}
    cams.update(WALKS)
    for cid, cfg in cams.items():
        if ONLY and cid not in ONLY:
            continue
        cfg = dict(cfg)
        cfg["renderWidth"] = 1000
        BE.camera_from(cfg, f"cam.{cid}")
        out = os.path.join(RENDER_DIR, f"{cid}_flat.png")
        BE.render_to(out)
        ph = cfg.get("photoFile")
        if ph and os.path.exists(os.path.join(ROOT, ph)):
            BE.side_by_side(out, os.path.join(ROOT, ph), os.path.join(RENDER_DIR, f"{cid}_side_by_side.png"), cfg.get("photoCrop"))
        print(f"[johnr] rendered {out}")


MATS_ = None
if __name__ == "__main__":
    main()
