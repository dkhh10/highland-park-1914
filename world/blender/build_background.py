"""
Headless Blender build of the background-layer assets (decision D014): generic period machine
tools, benches, racks, piles and the R006 chain elevator that the slice-1 photographs show
around the magneto line. None of these is simulated; every asset root carries the glTF extras
{"simulated": false, "photoRefs": [...]} and the layer file world/layout/background_se.json
places them.

Run from the repository root:
    blender -b --factory-startup -P world/blender/build_background.py
    npx tsx world/tools/pack_background.ts

Outputs:
    build/assets/<class>/<assetId>.glb          raw exports (git-ignored; packed by pack_background.ts)
    build/assets/prop/background_build.json      triangles per LOD, sockets and UV2 (lightmap) report
    (paths in world/blender/build_paths.py)

Geometry is written in plant feet in the asset's local frame (+X along the machine or bench,
the operator's side towards local -Y, which is glTF +Z, world_scene.md §6), origin at the floor
contact centre, and converted to metres by build_env.to_object(). The mesh builder, the
materials and the lightmap packer/checker are those of world/blender/build_env.py, so the
lighting agent sees one material set and one UV2 rule.

Dimensions: the flat-top bench (14 x 4 ft, vises 60 in apart) is from S001 pp.106 and 109; every
other size is an estimate, read against the men and the line in the photographs named per
asset (see META below and the manifest notes). The machines are generic period types
(engine lathe, upright drill, plain column-and-knee miller), not identified models.
"""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_env as BE  # noqa: E402  (main() is guarded; only the toolkit is used)

MB = BE.MB   # outward-wound primitives (build_env.winding_selftest)
cyl_axis = BE.cyl_axis
tube = BE.tube
ROOT = BE.ROOT
# Belt drop end (dressing_se.json dimensions.beltSmall): the machines' drive pulleys sit there.
BELT_Z = BE.B14_MZ                      # 4 ft
IRON, SHEET, STEEL = "mat.mach.iron_cast", "mat.mach.sheet_steel", "mat.mach.steel_shaft"
WOOD, PIPE = "mat.mach.oiled_wood", "mat.mach.painted_pipe"
# Merged materials (draw calls, world_scene.md §11): box wood and bulk fill share the bench wood
# and the cast iron; at background distances the difference does not read.
RAW, BULK = WOOD, IRON
# Flywheel outside diameter from the parameter tables (magneto.A.flywheel.diameter, S311, D023).
FW_OD_IN = float(next(p for p in json.load(open(os.path.join(ROOT, "sim", "params", "magneto_A.json")))["params"]
                      if p["id"] == "magneto.A.flywheel.diameter")["value"])


def seg(lod, n0):
    return {0: n0, 1: max(6, n0 // 2), 2: 4}[lod]


def vcyl(mb, x, y, z0, z1, r, n, mat):
    cyl_axis(mb, (x, y, z0), (x, y, z1), r, n, mat)


def cone(mb, x, y, z, radii, face, lod, mat=IRON, axis="x"):
    """Stepped cone pulley, axis along local X (default) or Y, centred at (x, y, z)."""
    n = seg(lod, 14)
    k0 = -(len(radii) - 1) / 2
    for k, r in enumerate(radii):
        a = (k0 + k) * face
        if axis == "x":
            cyl_axis(mb, (x + a - face / 2, y, z), (x + a + face / 2, y, z), r, n, mat)
        else:
            cyl_axis(mb, (x, y + a - face / 2, z), (x, y + a + face / 2, z), r, n, mat)


def handwheel(mb, c, axis, r, lod, mat=IRON):
    """Small spoked handwheel with its axis along local X or Y."""
    if lod == 2:
        return
    d = Vector((1, 0, 0)) if axis == "x" else Vector((0, 1, 0))
    c = Vector(c)
    tube(mb, c - d * 0.03, c + d * 0.03, r, r - 0.04, seg(lod, 12), mat)
    if lod == 0:
        u = Vector((0, 1, 0)) if axis == "x" else Vector((1, 0, 0))
        w = Vector((0, 0, 1))
        for k in range(3):
            a = 2 * math.pi * k / 3
            e = u * math.cos(a) + w * math.sin(a)
            mb.beam(c, c + e * (r - 0.03), 0.03, 0.03, mat)


# ---- machine tools (class mach) -----------------------------------------------------------
# Drive: each machine's driving cone sits where the dressing's small belt drop ends (8-in
# placeholder pulley at 4 ft, axis along local X); socket "belt" marks that point. Socket
# "operator" is where a background man stands (feet), facing local +Y (the machine).
LATHE = {"bed": 8.0, "centre": BELT_Z, "cone_x": -3.3}


def lathe(lod):
    """mach.bg.lathe: engine lathe, about 18-in swing, 8-ft bed (estimate). Headstock with a
    three-step cone on the spindle at 4 ft (the belt from the line shaft lands on it), back gear
    box, faceplate, work between centres, tailstock, carriage with apron and tool post, lead
    screw, two cabinet legs."""
    mb = MB()
    L = LATHE["bed"] / 2
    cz = LATHE["centre"]
    bt = 3.05                                           # bed top
    # legs (cabinet legs, splayed foot)
    for x in (-L + 0.7, L - 0.7):
        mb.box(x - 0.42, x + 0.42, -0.55, 0.55, 0, 0.25, IRON)
        mb.box(x - 0.32, x + 0.32, -0.42, 0.42, 0.25, bt - 0.45, IRON)
    # bed (two box ways on a web) and chip tray
    mb.box(-L, L, -0.48, 0.48, bt - 0.45, bt - 0.3, IRON)
    for y in (-0.36, 0.36):
        mb.box(-L, L, y - 0.12, y + 0.12, bt - 0.3, bt, IRON)
    # headstock: two bearing housings with the cone between, back gear box behind
    hx0, hx1 = -L, -L + 1.55
    for x in (hx0, hx1 - 0.3):
        mb.box(x, x + 0.3, -0.42, 0.42, bt, cz + 0.32, IRON)
    cone(mb, LATHE["cone_x"], 0, cz, (0.42, 0.33, 0.25), 0.25, lod)
    if lod < 2:
        mb.box(hx0 + 0.3, hx1 - 0.3, 0.32, 0.55, bt, cz - 0.1, IRON)
        cyl_axis(mb, (hx0 - 0.05, 0, cz), (hx1 + 0.25, 0, cz), 0.09, seg(lod, 8), STEEL)
    # faceplate / chuck and the work between centres
    cyl_axis(mb, (hx1 + 0.05, 0, cz), (hx1 + 0.3, 0, cz), 0.5, seg(lod, 16), IRON)
    if lod < 2:
        cyl_axis(mb, (hx1 + 0.3, 0, cz), (L - 2.1, 0, cz), 0.13, seg(lod, 10), STEEL)
    # tailstock
    mb.box(L - 2.0, L - 1.1, -0.38, 0.38, bt, cz - 0.2, IRON)
    cyl_axis(mb, (L - 2.1, 0, cz), (L - 1.1, 0, cz), 0.2, seg(lod, 10), IRON)
    if lod < 2:
        cyl_axis(mb, (L - 1.1, 0, cz), (L - 0.7, 0, cz), 0.06, 6, STEEL)
        handwheel(mb, (L - 0.65, 0, cz), "x", 0.28, lod)
    # carriage: saddle, apron hanging in front, cross slide, tool post
    cx = -0.4
    mb.box(cx - 0.7, cx + 0.7, -0.6, 0.6, bt, bt + 0.22, IRON)
    mb.box(cx - 0.55, cx + 0.55, -0.72, -0.5, bt - 0.75, bt + 0.12, IRON)
    mb.box(cx - 0.25, cx + 0.25, -0.5, 0.35, bt + 0.22, bt + 0.4, IRON)
    mb.box(cx - 0.12, cx + 0.12, -0.25, 0.0, bt + 0.4, bt + 0.62, STEEL)
    if lod < 2:
        handwheel(mb, (cx, -0.76, bt - 0.35), "y", 0.3, lod)
        # lead screw and feed rod along the front of the bed
        for z in (bt - 0.42, bt - 0.58):
            cyl_axis(mb, (-L + 0.2, -0.56, z), (L - 0.2, -0.56, z), 0.045, 6, STEEL)
    return mb


DRILL = {"cone": (-0.75, 0.72, BELT_Z), "table": 2.78, "spindle_y": -0.6}


def drill_press(lod):
    """mach.bg.drill_press: upright drill press, about 7 ft high (estimate): box base, round
    column, swinging round table, head with spindle and quill, feed handwheel; drive by a
    horizontal shaft at the back at 4 ft with a three-step cone (the belt lands on it) and a
    vertical shaft with bevel boxes up to the head."""
    mb = MB()
    n = seg(lod, 14)
    mb.box(-0.85, 0.85, -1.1, 0.95, 0, 0.35, IRON)                  # base
    vcyl(mb, 0, 0.3, 0.35, 6.4, 0.27, n, IRON)                      # column
    mb.box(-0.22, 0.22, -0.55, 0.3, 2.45, 2.62, IRON)               # table arm
    vcyl(mb, 0, -0.55, 2.62, 2.78, 0.85, seg(lod, 18), IRON)        # table
    mb.box(-0.36, 0.36, -0.75, 0.55, 4.9, 6.25, IRON)               # head
    vcyl(mb, 0, -0.6, 3.25, 4.9, 0.09, seg(lod, 8), STEEL)          # spindle and quill
    vcyl(mb, 0, -0.6, 3.05, 3.25, 0.03, 6, STEEL)                   # drill
    # back drive: cone on a horizontal shaft at 4 ft, bevel box, vertical shaft to the head
    x, y, z = DRILL["cone"]
    cone(mb, x, y, z, (0.42, 0.33, 0.25), 0.22, lod)
    mb.box(-0.95, 0.3, y - 0.12, y + 0.12, z - 0.5, z - 0.35, IRON)  # shaft bracket from the column
    if lod < 2:
        cyl_axis(mb, (x - 0.4, y, z), (0.25, y, z), 0.07, 6, STEEL)
        mb.box(0.12, 0.42, y - 0.15, y + 0.15, z - 0.15, z + 0.15, IRON)
        vcyl(mb, 0.27, y, z + 0.15, 6.1, 0.07, 6, STEEL)
        mb.box(0.12, 0.42, y - 0.15, y + 0.15, 6.1, 6.4, IRON)
        handwheel(mb, (0.45, -0.3, 5.45), "x", 0.4, lod)
    return mb


# Pass four (men audit 2026-12-10): the table was at 3.48 ft, above the operator's hands (work.generic
# fingers at 3.13 ft, 1.54 ft in front of his feet), and his head ran into the overarm. The knee,
# saddle and table come down 0.7 ft, the work (prop.bg.wip.mill_work, 0.35 ft high) stands on the
# table at the hands, the arbor is lowered so the cutter touches its top, and the overarm and
# arbor support end 1.15 ft in front of the column face.
MILL = {"cone": (0.0, 2.3, BELT_Z), "table": 2.78, "work_y": -0.75, "work_h": 0.35, "cutter_r": 0.32}


def miller(lod):
    """mach.bg.miller: plain column-and-knee milling machine (estimate): plinth, box column,
    round overarm with an arbor support, knee, saddle and table (4.8 ft) with handwheels,
    arbor and cutter; drive by a three-step cone at the back of the column at 4 ft."""
    mb = MB()
    mb.box(-1.1, 1.1, -0.7, 2.3, 0, 0.4, IRON)                      # plinth
    mb.box(-0.85, 0.85, 0.25, 2.05, 0.4, 5.3, IRON)                  # column
    tt = MILL["table"]
    az = tt + MILL["work_h"] + MILL["cutter_r"]                       # arbor axis: cutter on the work
    cyl_axis(mb, (0, 2.0, 5.0), (0, -1.15, 5.0), 0.22, seg(lod, 12), IRON)   # overarm
    mb.box(-0.18, 0.18, -1.15, -0.95, az - 0.15, 4.85, IRON)         # arbor support
    mb.box(-0.7, 0.7, -1.0, 0.25, tt - 1.58, tt - 0.48, IRON)        # knee
    mb.box(-0.6, 0.6, -1.25, 0.1, tt - 0.48, tt - 0.26, IRON)        # saddle
    mb.box(-2.4, 2.4, -1.0, -0.3, tt - 0.26, tt, IRON)               # table
    cyl_axis(mb, (0, 0.25, az), (0, -1.0, az), 0.09, seg(lod, 8), STEEL)  # arbor
    wy = MILL["work_y"]
    cyl_axis(mb, (0, wy - 0.1, az), (0, wy + 0.1, az), MILL["cutter_r"], seg(lod, 16), STEEL)  # cutter
    x, y, z = MILL["cone"]
    cone(mb, x, y, z, (0.42, 0.33, 0.25), 0.22, lod)
    if lod < 2:
        handwheel(mb, (-2.5, -0.65, tt - 0.13), "x", 0.3, lod)
        handwheel(mb, (2.5, -0.65, tt - 0.13), "x", 0.3, lod)
        handwheel(mb, (0.0, -1.1, tt - 1.08), "y", 0.28, lod)
        vcyl(mb, 0, -0.4, 0.4, tt - 1.58, 0.12, 8, STEEL)            # elevating screw
    return mb


# ---- benches, racks, piles (class prop) ----------------------------------------------------
BENCH = {"L": 14.0, "W": 4.0, "H": 35 / 12.0, "viseX": (-5.0, 0.0, 5.0)}


def vise(mb, x, y, z, side, lod):
    """Bench vise at the bench edge (side -1 front, +1 back), jaws across the edge."""
    s = side
    mb.box(x - 0.3, x + 0.3, y - s * 0.05, y + s * 0.45, z, z + 0.12, IRON)            # base
    mb.box(x - 0.25, x + 0.25, y + s * 0.05, y + s * 0.18, z + 0.12, z + 0.42, IRON)    # fixed jaw
    mb.box(x - 0.25, x + 0.25, y - s * 0.12, y - s * 0.0, z + 0.05, z + 0.42, IRON)     # moving jaw
    if lod < 2:
        cyl_axis(mb, (x, y - s * 0.12, z + 0.22), (x, y - s * 0.42, z + 0.22), 0.04, 6, STEEL)
        cyl_axis(mb, (x - 0.3, y - s * 0.42, z + 0.22), (x + 0.3, y - s * 0.42, z + 0.22), 0.025, 6, STEEL)


def piston_rod(mb, x, y, z, lod, lying=False):
    """Piston (3 3/4-in bore) with its connecting rod, standing on the piston crown or lying."""
    if lod == 2:
        return
    n = seg(lod, 10)
    r = 3.75 / 24.0
    if lying:
        cyl_axis(mb, (x - 0.18, y, z + r), (x + 0.18, y, z + r), r, n, STEEL)
        mb.beam((x + 0.18, y, z + 0.06), (x + 0.85, y, z + 0.06), 0.09, 0.05, STEEL)
    else:
        vcyl(mb, x, y, z, z + 0.36, r, n, STEEL)
        mb.beam((x, y, z + 0.3), (x, y, z + 0.95), 0.09, 0.05, STEEL, up=(1, 0, 0))


def tray(mb, x0, x1, y0, y1, z, h, lod, fill=True):
    """Open wooden parts box with a bulk fill."""
    t = 0.05
    mb.box(x0, x1, y0, y1, z, z + t, RAW)
    mb.box(x0, x1, y0, y0 + t, z, z + h, RAW)
    mb.box(x0, x1, y1 - t, y1, z, z + h, RAW)
    mb.box(x0, x0 + t, y0 + t, y1 - t, z, z + h, RAW)
    mb.box(x1 - t, x1, y0 + t, y1 - t, z, z + h, RAW)
    if fill:
        mb.box(x0 + t, x1 - t, y0 + t, y1 - t, z + t, z + h * 0.7, BULK)


def bench_flat(lod, vises=True, wip="pistons"):
    """prop.bg.bench_flat: flat-top sheet-metal covered bench, 14 x 4 ft (S001 p.106 OCR), top at
    35 in (estimate: 'of the same height as the assembly line', S001 p.120 caption, R114), iron
    leg frames with a low shelf; vises 60 in apart along both long edges (S001 p.109); work in
    progress on the top (piston-and-rod assemblies in rows, R110) and two parts boxes."""
    mb = MB()
    L, W, H = BENCH["L"] / 2, BENCH["W"] / 2, BENCH["H"]
    mb.box(-L, L, -W, W, H - 0.17, H, WOOD, top=SHEET)
    mb.box(-L, L, -W - 0.03, -W, H - 0.25, H, SHEET)       # sheet lip front
    mb.box(-L, L, W, W + 0.03, H - 0.25, H, SHEET)         # sheet lip back
    for x in (-L + 0.4, 0.0, L - 0.4):
        for y in (-W + 0.3, W - 0.3):
            mb.box(x - 0.1, x + 0.1, y - 0.1, y + 0.1, 0, H - 0.17, IRON)
        mb.box(x - 0.07, x + 0.07, -W + 0.3, W - 0.3, 0.45, 0.6, IRON)
    mb.box(-L + 0.3, L - 0.3, -W + 0.35, W - 0.35, 0.6, 0.68, RAW)   # low shelf
    if lod < 2:
        tray(mb, -L + 0.8, -L + 2.2, -0.8, 0.3, 0.68, 0.4, lod)
        tray(mb, L - 2.6, L - 1.2, -0.3, 0.8, 0.68, 0.4, lod)
    if vises:
        for x in BENCH["viseX"]:
            vise(mb, x, -W, H, -1, lod)
            vise(mb, x, W, H, 1, lod)
    if wip == "pistons" and lod < 2:
        step = 0.55 if lod == 0 else 1.1
        x = -L + 1.2
        k = 0
        while x < L - 1.2:
            piston_rod(mb, x, -0.55, H, lod)
            piston_rod(mb, x + 0.2, 0.55, H, lod, lying=(k % 3 == 0))
            x += step
            k += 1
        tray(mb, -1.4, -0.3, -0.25, 0.25, H, 0.35, lod)
        tray(mb, 2.3, 3.3, -0.25, 0.25, H, 0.35, lod)
    return mb


def bench_motor(lod):
    """prop.bg.bench_motor: the same 14 x 4 ft flat-top bench without vises, as a motor bench
    (R113, R114: motors stand in a row on a flat-top bench of line height). Cylinder blocks are
    placed on it separately (prop.bg.wip.cylinder_block)."""
    return bench_flat(lod, vises=False, wip=None)


def cylinder_block(lod):
    """prop.bg.wip.cylinder_block: Model T cylinder block with its upper crankcase as work in
    progress (R113-R116); about 26 x 10 x 15 in (estimate from the men in R113), four bores
    marked on the deck."""
    mb = MB()
    mb.box(-1.08, 1.08, -0.42, 0.42, 0.0, 0.18, IRON)          # pan rail
    mb.box(-1.0, 1.0, -0.36, 0.36, 0.18, 1.2, IRON)            # block
    mb.box(-1.08, -0.95, -0.3, 0.3, 0.4, 1.0, IRON)            # end bosses
    mb.box(0.95, 1.08, -0.3, 0.3, 0.4, 1.0, IRON)
    if lod < 2:
        for k in range(4):
            x = -0.69 + k * 0.46
            vcyl(mb, x, 0, 1.2, 1.215, 0.16, seg(lod, 12), STEEL)
    return mb


def rack_stock(lod):
    """prop.bg.rack_stock: open pipe-frame shelf rack, 8 x 2 ft, 6.5 ft high, four plank
    shelves loaded with rough castings and boxes of parts (R114 'open shelf rack of small
    parts', R118 cylinder blocks on pipe-frame racks; R002 stacked parts on shelves).
    Sizes estimated."""
    mb = MB()
    L, D, H = 4.0, 1.0, 6.5
    n = seg(lod, 8)
    for x in (-L + 0.1, L - 0.1):
        for y in (-D + 0.1, D - 0.1):
            vcyl(mb, x, y, 0, H, 0.08, n, PIPE)
    if lod < 2:
        cyl_axis(mb, (0, -D + 0.1, 0.3), (0, D - 0.1, 0.3), 0.05, 6, PIPE)
    rng = random.Random(41)
    for z in (0.35, 2.0, 3.65, 5.3):
        mb.box(-L, L, -D, D, z, z + 0.1, RAW)
        if lod == 2:
            mb.box(-L + 0.2, L - 0.2, -D + 0.2, D - 0.2, z + 0.1, z + 0.75, BULK)
            continue
        x = -L + 0.3
        while x < L - 0.6:
            w = rng.uniform(0.45, 0.8)
            h = rng.uniform(0.35, 0.9)
            if rng.random() < 0.35:
                tray(mb, x, x + w, -D + 0.2, D - 0.2, z + 0.1, min(h, 0.5), lod)
            else:
                mb.box(x, x + w, -D + 0.25, D - 0.25, z + 0.1, z + 0.1 + h, IRON if rng.random() < 0.6 else BULK)
            x += w + (0.12 if lod == 0 else 0.3)
    return mb


def rack_flywheel(lod):
    """prop.bg.rack_flywheel: tall rack of finished flywheel magnetos stacked flat, four stacks
    per shelf on three shelves (R004 right: 'racks stacked high with flywheels', light stacks
    about 3-6.5 ft above the floor). 7 x 1.75 ft, 6.75 ft high; flywheel Ø14.63 in (S311, D023),
    2.5 in per wheel in the stack; sizes estimated. Not the simulated finished-goods racks
    (prop.rack.magneto_finished): static stock beyond them."""
    mb = MB()
    L, D, H = 3.5, 0.875, 6.75
    n = seg(lod, 8)
    for x in (-L + 0.08, 0.0, L - 0.08):
        for y in (-D + 0.08, D - 0.08):
            vcyl(mb, x, y, 0, H, 0.07, n, PIPE)
    r = FW_OD_IN / 24.0
    nw = seg(lod, 18)
    for z in (0.9, 3.0, 5.0):
        mb.box(-L, L, -D, D, z, z + 0.1, RAW)
        for k in range(4):
            x = -L + 0.85 + k * 1.75
            if lod == 2:
                vcyl(mb, x, 0, z + 0.1, z + 0.1 + 6 * 0.21, r, 6, STEEL)
                continue
            for j in range(6):
                z0 = z + 0.1 + j * 0.21
                vcyl(mb, x + (0.03 if j % 2 else -0.02), 0, z0, z0 + 0.19, r, nw, STEEL)
                if lod == 0 and j == 5:
                    vcyl(mb, x, 0, z0 + 0.19, z0 + 0.27, 0.2, 10, STEEL)   # hub on top
    return mb


def pile_castings(lod):
    """prop.bg.pile_castings: floor pile of rough castings about 5 x 4 ft and up to 1.6 ft high
    (R041 piled stock, R006 heaps beside the line); seeded random, sizes estimated."""
    mb = MB()
    rng = random.Random(7)
    count = {0: 34, 1: 16, 2: 0}[lod]
    if lod == 2:
        mb.box(-2.2, 2.2, -1.7, 1.7, 0, 0.9, IRON)
        return mb
    for k in range(count):
        a = rng.uniform(0, 2 * math.pi)
        rr = rng.uniform(0, 1) ** 0.5
        x, y = 2.1 * rr * math.cos(a), 1.6 * rr * math.sin(a)
        z = (1 - rr) * rng.uniform(0.3, 0.9)
        w, d, h = rng.uniform(0.5, 1.1), rng.uniform(0.4, 0.8), rng.uniform(0.3, 0.6)
        ang = rng.uniform(0, math.pi)
        c, s = math.cos(ang), math.sin(ang)
        p0 = Vector((x - c * w / 2, y - s * w / 2, z + h / 2))
        p1 = Vector((x + c * w / 2, y + s * w / 2, z + h / 2))
        mb.beam(p0, p1, d, h, IRON)
    return mb


# ---- R006: inclined chain elevator with the heads of two gravity chutes (class mach) -------
# Head at 11.9 ft and 18-ft chutes: the chutes cross the next girder row (top 11.5 ft) above it
# and stay under the roof-frame bottom chords (about 12.7 ft) when the foot is 12 ft south of a
# girder row (layer placement).
ELEV = {"foot": (0.0, 0.0), "top_y": 10.5, "top_z": 11.9, "chute_len": 18.0, "chute_deg": 7.0, "width": 1.6}


def chain_elevator(lod):
    """mach.bg.chain_elevator: inclined chain elevator of the combined transmission and magneto
    line (R006 upper, S001 p.285: 'an inclined chain elevator ... two gravity chutes'), mid or
    late 1914 (post-B). Two channel stringers from a boot at the floor up local +Y at about 50 deg
    to a head frame at 11.9 ft, chain with flights, two supporting bents, and the upper 18 ft of
    the two chutes descending along +Y at 7 deg (the rest of the chutes and their delivery end,
    R006 lower, is not modelled: its position is unknown, conflict C1). A switch pedal on the
    floor at the boot (S001 p.285 text). All sizes estimated."""
    mb = MB()
    D = "mat.env.steel_dark"
    w = ELEV["width"] / 2
    y1, z1 = ELEV["top_y"], ELEV["top_z"]
    z0 = 0.8
    for x in (-w, w):                                    # stringers (channels as flat beams)
        mb.beam((x, -0.4, z0), (x, y1 + 0.4, z1 + 0.45), 0.18, 0.55, D, up=(0, -1, 1))
    mb.box(-w - 0.3, w + 0.3, -1.2, 0.6, 0, z0 + 0.4, D)  # boot
    steps = int(math.hypot(y1, z1 - z0) / 1.25)
    for k in range(1, steps):
        t = k / steps
        y, z = t * y1, z0 + t * (z1 - z0)
        if lod < 2:
            mb.beam((-w, y, z - 0.2), (w, y, z - 0.2), 0.08, 0.08, D)           # cross tie
        if lod == 0:
            mb.beam((-w + 0.25, y + 0.15, z + 0.25), (w - 0.25, y + 0.15, z + 0.25), 0.12, 0.1, IRON)  # flight
    if lod < 2:
        for x in (-0.35, 0.35):                          # chain strands
            mb.beam((x, -0.3, z0 + 0.35), (x, y1, z1 + 0.35), 0.06, 0.06, IRON, up=(0, -1, 1))
        cyl_axis(mb, (-w - 0.3, y1, z1 + 0.2), (w + 0.3, y1, z1 + 0.2), 0.45, seg(lod, 14), IRON)   # head sprocket
        cyl_axis(mb, (-w - 0.2, 0.0, z0 + 0.2), (w + 0.2, 0.0, z0 + 0.2), 0.35, seg(lod, 12), IRON)  # boot sprocket
    for t in (0.35, 0.75):                               # bents
        y, z = t * y1, z0 + t * (z1 - z0)
        for x in (-w - 0.1, w + 0.1):
            mb.box(x - 0.1, x + 0.1, y - 0.1, y + 0.1, 0, z - 0.3, D)
        mb.box(-w - 0.2, w + 0.2, y - 0.08, y + 0.08, z - 0.45, z - 0.3, D)
    # head frame
    mb.box(-w - 0.4, w + 0.4, y1 - 0.4, y1 + 0.8, z1 - 0.3, z1 - 0.15, D)
    for x in (-w - 0.3, w + 0.3):
        mb.box(x - 0.08, x + 0.08, y1 + 0.6, y1 + 0.76, 0, z1 - 0.15, D)
    # two chutes: open sheet troughs (bottom + sides) side by side
    a = math.radians(ELEV["chute_deg"])
    Lc = ELEV["chute_len"]
    for xc in (-0.85, 0.85):
        ya, za = y1 + 0.8, z1 - 0.1
        yb, zb = ya + Lc * math.cos(a), za - Lc * math.sin(a)
        mb.beam((xc, ya, za), (xc, yb, zb), 1.4, 0.06, D, up=(0, math.sin(a), math.cos(a)))
        for sx in (-0.7, 0.7):
            mb.beam((xc + sx, ya, za + 0.3), (xc + sx, yb, zb + 0.3), 0.05, 0.6, D, up=(0, math.sin(a), math.cos(a)))
        if lod < 2:
            for t in (0.3, 0.65, 0.98):                   # hanger rods to the roof framing
                y, z = ya + t * (yb - ya), za + t * (zb - za)
                mb.box(xc - 0.03, xc + 0.03, y - 0.03, y + 0.03, z + 0.6, 12.8, D)
    # switch pedal on the floor beside the boot
    mb.box(w + 0.6, w + 1.4, -1.0, -0.6, 0, 0.25, IRON)
    return mb



# ---- work in progress at the men's hands (pass four, men audit 2026-12-10, D021 item 3) -------
# Each piece is placed by world/tools/make_background.ts at the work point of the man's clip
# (tool tip or fingers, measured from the shipped clips), on the bench, line or machine table.
# Origin: the work point on the supporting surface; the man stands on the local +Y side.

def wip_piston_rod(lod):
    """prop.bg.wip.piston_rod: a piston-and-rod assembly lying on the bench for the wrist-pin
    clamp screw or the rod bolts (R110 front man at a rod with a wrench; R111, R112): Model T
    piston (3 3/4 in bore, S001 p.105 context) lying across, its rod running away from the man.
    Top 0.31 ft (0.095 m) above the bench; the brace and wrench clips put the tool tip there."""
    mb = MB()
    r = 3.75 / 24.0
    n = seg(lod, 12)
    cyl_axis(mb, (-0.18, 0.0, r), (0.18, 0.0, r), r, n, STEEL)                  # piston, axis along X
    mb.beam((0.0, -0.05, 0.035), (0.0, -0.78, 0.035), 0.09, 0.07, STEEL)        # rod, lying flat
    cyl_axis(mb, (-0.13, -0.86, 0.07), (0.13, -0.86, 0.07), 0.12, seg(lod, 10), STEEL)   # big end + cap
    if lod < 2:
        for x in (-0.09, 0.09):                                                  # cap bolts
            vcyl(mb, x, -0.86, 0.19, 0.24, 0.035, 6, STEEL)
    return mb


def wip_rod_parts(lod):
    """prop.bg.wip.rod_parts: loose parts being placed or fitted at the bench: a shallow wooden tray
    of small parts (bolts, rings) at the fingers, a connecting rod and its cap lying on top of the
    fill (R110, R112 parts on the bench top; illustrative). About 0.16 ft (0.05 m) high; the
    place.small_part and work.generic clips put the fingers just above it."""
    mb = MB()
    tray(mb, -0.42, 0.42, -0.5, 0.22, 0.0, 0.14, lod)             # fill top 0.098 ft
    zf = 0.098
    mb.beam((0.0, 0.1, zf + 0.03), (0.0, -0.45, zf + 0.03), 0.09, 0.06, STEEL)   # rod
    mb.box(0.12, 0.32, -0.35, -0.27, zf, zf + 0.05, STEEL)        # cap
    if lod < 2:
        for k in range(3):                                         # rings
            cyl_axis(mb, (-0.22, -0.2, zf), (-0.22, -0.2, zf + 0.015 * (k + 1)), 0.13, seg(lod, 10), STEEL)
    return mb


def wip_drill_jig(lod):
    """prop.bg.wip.drill_jig: a small casting clamped in a box drill jig, standing on the drill
    table under the spindle (R118: castings at the drills; R040 lower: drills with fixtures).
    0.27 ft high so the drill point (3.05 ft) touches its bushing plate on the 2.78 ft table.
    Generic, not an identified part (illustrative)."""
    mb = MB()
    mb.box(-0.38, 0.38, -0.3, 0.3, 0.0, 0.06, IRON)              # base plate
    mb.box(-0.26, 0.26, -0.2, 0.2, 0.06, 0.2, BULK)              # casting
    for x in (-0.36, 0.3):
        mb.box(x, x + 0.06, -0.3, 0.3, 0.06, 0.27, IRON)          # jig sides
    mb.box(-0.36, 0.36, -0.1, 0.1, 0.22, 0.27, IRON)              # bushing plate across
    if lod < 2:
        vcyl(mb, 0.0, 0.0, 0.27, 0.29, 0.05, 8, STEEL)            # bushing
    return mb


def wip_mill_work(lod):
    """prop.bg.wip.mill_work: a casting held in a machine vise on the miller table, 0.35 ft high,
    under the cutter (generic, illustrative)."""
    mb = MB()
    mb.box(-0.5, 0.5, -0.25, 0.25, 0.0, 0.12, IRON)               # vise base
    mb.box(-0.5, -0.4, -0.22, 0.22, 0.12, 0.3, IRON)              # fixed jaw
    mb.box(0.4, 0.5, -0.22, 0.22, 0.12, 0.3, IRON)                # moving jaw
    mb.box(-0.4, 0.4, -0.18, 0.18, 0.12, 0.35, BULK)              # casting
    if lod < 2:
        cyl_axis(mb, (0.5, 0.0, 0.2), (0.8, 0.0, 0.2), 0.04, 6, STEEL)
    return mb


# ---- the State A "second line" at its photographed height (D022 item 4) -----------------------
# R001: the dressing's pipe line (prop.line.pipe_bench_20ft) had its heights scaled against a 35 in
# rail, but the magneto line in the same photograph is 27 in (D015); every length read off the
# photograph is rescaled by 27/35. Plank deck flush with the rail tops: R001 shows the work heaped
# on the line top. The trough is a separate asset (prop.bg.trough_27) so that the layout can put it
# between the men.
L2K = 27.0 / 35.0
L2 = {"rail_h": 34.0 * L2K / 12, "rail_r": 1.9 * L2K / 24, "w": 20.0 * L2K / 12, "leg": 6.667, "L": 20.0,
      "tw": 14.0 * L2K / 12, "td": 9.0 * L2K / 12, "tt": 28.0 * L2K / 12}
L2["deck"] = L2["rail_h"] + L2["rail_r"]


def line_pipe_27(lod):
    """prop.bg.line_pipe_27: 20 ft of the second pipe line, rails at 26.2 in, deck top at 27 in.
    Origin on the floor at the west end of the line axis; line along local X; near side local -Y."""
    mb = MB()
    L, hw, r, H = L2["L"], L2["w"] / 2, L2["rail_r"], L2["rail_h"]
    n = {0: 8, 1: 6, 2: 4}[lod]
    if lod == 2:
        mb.box(0, L, -hw - r, hw + r, H - 0.15, L2["deck"], PIPE)
        return mb
    for y in (-hw, hw):
        cyl_axis(mb, (0, y, H), (L, y, H), r, n, PIPE)
    nl = int(round(L / L2["leg"]))
    for k in range(nl):
        x = k * L2["leg"] + L2["leg"] / 2
        for y in (-hw, hw):
            cyl_axis(mb, (x, y, 0.02), (x, y, H), r * 0.9, n, PIPE)
            if lod == 0:
                cyl_axis(mb, (x, y, 0.0), (x, y, 0.05), 0.2, 6, PIPE)
        cyl_axis(mb, (x, -hw, H - 0.12), (x, hw, H - 0.12), r * 0.8, n, PIPE)    # cross pipe
    # plank deck between the rails, top flush with the rail tops
    np_ = 2 if lod == 0 else 1
    for k in range(np_):
        y0 = -hw + r + k * (2 * (hw - r) / np_)
        mb.box(0.05, L - 0.05, y0 + 0.01, y0 + 2 * (hw - r) / np_ - 0.01, L2["deck"] - 0.1, L2["deck"], WOOD)
    return mb


def trough_27(lod):
    """prop.bg.trough_27: a 3-ft sheet-steel trough of small parts on the near side of the second
    line (R001: heaped parts low on the near side), at the rescaled height (top 21.6 in), on two
    pipe legs. Origin on the line axis at the floor, trough centred on local X, near side local -Y."""
    mb = MB()
    hw = L2["w"] / 2
    y0, y1 = -hw - L2["tw"], -hw - 0.02
    zt = L2["tt"]
    zb = zt - L2["td"]
    t = 0.04
    mb.box(-1.5, 1.5, y0, y1, zb, zb + t, SHEET)
    mb.box(-1.5, 1.5, y0, y0 + t, zb, zt, SHEET)
    mb.box(-1.5, 1.5, y1 - t, y1, zb, zt, SHEET)
    for x in (-1.5, 1.5 - t):
        mb.box(x, x + t, y0, y1, zb, zt, SHEET)
    mb.box(-1.5 + t, 1.5 - t, y0 + t, y1 - t, zb + t, zt - 0.12, BULK)          # heaped parts
    for x in (-1.2, 1.2):
        vcyl(mb, x, 0.5 * (y0 + y1), 0.0, zb, L2["rail_r"] * 0.9, seg(lod, 8), PIPE)
    return mb

ASSETS = {
    "mach.bg.lathe": lathe,
    "mach.bg.drill_press": drill_press,
    "mach.bg.miller": miller,
    "mach.bg.chain_elevator": chain_elevator,
    "prop.bg.bench_flat": bench_flat,
    "prop.bg.bench_motor": bench_motor,
    "prop.bg.wip.cylinder_block": cylinder_block,
    "prop.bg.rack_stock": rack_stock,
    "prop.bg.rack_flywheel": rack_flywheel,
    "prop.bg.pile_castings": pile_castings,
    "prop.bg.wip.piston_rod": wip_piston_rod,
    "prop.bg.wip.rod_parts": wip_rod_parts,
    "prop.bg.wip.drill_jig": wip_drill_jig,
    "prop.bg.wip.mill_work": wip_mill_work,
    "prop.bg.line_pipe_27": line_pipe_27,
    "prop.bg.trough_27": trough_27,
}
# Sockets (plant feet, local frame): "belt" = where the dressing's belt drop ends (the driving
# cone), "operator" = feet of a background man working the machine, facing local +Y.
SOCKETS = {
    "mach.bg.lathe": {"belt": (LATHE["cone_x"], 0.0, LATHE["centre"]), "operator": (-0.4, -2.05, 0.0)},
    "mach.bg.drill_press": {"belt": DRILL["cone"], "operator": (0.0, -2.2, 0.0),
                            "work": (0.0, DRILL["spindle_y"], DRILL["table"])},
    "mach.bg.miller": {"belt": MILL["cone"], "operator": (0.0, -2.35, 0.0),
                       "work": (0.0, MILL["work_y"], MILL["table"])},
    "prop.bg.line_pipe_27": {"deck": (0.0, 0.0, L2["deck"]), "nearRail": (0.0, -L2["w"] / 2, L2["deck"])},
}
# Plan footprint (plant feet, local frame, [x0, x1, y0, y1]) used by the layer generator for
# clearance checks; measured from lod0 below and written to the build report.
STATE = {"mach.bg.chain_elevator": "B", "prop.bg.rack_flywheel": "B", "prop.bg.line_pipe_27": "A",
         "prop.bg.trough_27": "A"}
PHOTOS = {
    "mach.bg.lathe": ["R001", "R113", "R040"],
    "mach.bg.drill_press": ["R001", "R113", "R118"],
    "mach.bg.miller": ["R001", "R040"],
    "mach.bg.chain_elevator": ["R006"],
    "prop.bg.bench_flat": ["R110", "R111", "R112"],
    "prop.bg.bench_motor": ["R113", "R114"],
    "prop.bg.wip.cylinder_block": ["R113", "R114", "R116"],
    "prop.bg.rack_stock": ["R114", "R118", "R002"],
    "prop.bg.rack_flywheel": ["R004"],
    "prop.bg.pile_castings": ["R041", "R006"],
    "prop.bg.wip.piston_rod": ["R110", "R111", "R112"],
    "prop.bg.wip.rod_parts": ["R110", "R112"],
    "prop.bg.wip.drill_jig": ["R118", "R040"],
    "prop.bg.wip.mill_work": ["R040"],
    "prop.bg.line_pipe_27": ["R001"],
    "prop.bg.trough_27": ["R001"],
}
LM_PX = {"mach.bg.chain_elevator": 256, "prop.bg.bench_flat": 128, "prop.bg.bench_motor": 128, "mach.bg.lathe": 128,
         "mach.bg.miller": 128, "mach.bg.drill_press": 128, "prop.bg.rack_stock": 128, "prop.bg.rack_flywheel": 128}


def main():
    BE.reset()
    BE.winding_selftest()
    mats = BE.make_materials()
    report = {}
    for aid, fn in ASSETS.items():
        root = bpy.data.objects.new(aid, None)
        bpy.context.scene.collection.objects.link(root)
        root["state"] = STATE.get(aid, "AB")
        root["simulated"] = False
        root["photoRefs"] = PHOTOS[aid]
        tris, lods = [], {}
        px = LM_PX.get(aid, BE.LM_NOMINAL_PX)
        uv2 = None
        bbox = None
        for lod in (0, 1, 2):
            mb = fn(lod)
            ob = BE.to_object(mb, f"{aid}_lod{lod}", mats)
            ob.parent = root
            ob["lod"] = lod
            tris.append(sum(len(p.vertices) - 2 for p in ob.data.polygons))
            lods[lod] = ob
            if lod == 0:
                vol = BE.signed_volume(mb)
                info, minor = BE.lightmap_pack(ob, px)
                uv2 = {"px": px, **info, **BE.lightmap_check(ob, px, skip=minor), "signedVolume_ft3": round(vol, 3)}
                if vol < 0:
                    uv2["pass"] = False   # inward faces (build_env.winding_selftest)
                xs = [v.x for v in mb.v]
                ys = [v.y for v in mb.v]
                zs = [v.z for v in mb.v]
                bbox = [round(min(xs), 3), round(max(xs), 3), round(min(ys), 3), round(max(ys), 3), round(min(zs), 3), round(max(zs), 3)]
            else:
                BE.lightmap_transfer(lods[0], ob)
        for nm, p in SOCKETS.get(aid, {}).items():
            e = bpy.data.objects.new(f"{aid}_socket_{nm}", None)
            e.location = Vector(p) * BE.FT
            bpy.context.scene.collection.objects.link(e)
            e.parent = root
        BE.export_selection(root, BE.raw_path(aid))
        report[aid] = {"triangles": tris, "uv2": uv2, "footprint_ft": bbox[:4], "height_ft": bbox[5],
                       "sockets_ft": {k: list(v) for k, v in SOCKETS.get(aid, {}).items()},
                       "state": STATE.get(aid, "AB"), "photoRefs": PHOTOS[aid]}
        print(f"[bg] {aid}: tris {tris}; UV2 pass={uv2['pass']} islands={uv2.get('islands')} pad={uv2.get('minPadPx')}; vol {uv2['signedVolume_ft3']}")
    out = os.path.join(ROOT, BE.BP.BACKGROUND_BUILD)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(report, open(out, "w"), indent=1)
    bad = [a for a, r in report.items() if not r["uv2"]["pass"]]
    print(f"[bg] UV2 check: {len(report) - len(bad)} of {len(report)} pass" + (f"; FAIL: {bad}" if bad else ""))


if __name__ == "__main__":
    main()
