"""
Headless Blender build of the background-layer assets (decision D014): generic period machine
tools, benches, racks, piles and the R006 chain elevator that the slice-1 photographs show
around the magneto line. None of these is simulated; every asset root carries the glTF extras
{"simulated": false, "photoRefs": [...]} and the layer file world/layout/background_se.json
places them.

Run from the repository root:
    blender -b --factory-startup -P world/blender/build_background.py [-- --only <id-prefix>[,<id-prefix>...]]
    npx tsx world/tools/pack_background.ts [--only <id-prefix>[,<id-prefix>...]]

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


# Machinery pass five: workpiece materials. Names resolve in world/materials/library.json (aliases of
# the machinery slots), so cast iron, machined iron, machined steel, forged steel, brass and babbitt
# read differently at runtime. Babbitt has no slot of its own: it uses mat.parts_bulk (machined-steel
# slot tinted 0.55, rougher), i.e. a dull matte metal between the oily machined iron and the bright
# steel; a babbitt alias is a request to the lighting owner. Factors below are for offline renders only.
CI_RAW = "mat.mach.iron_cast"            # rough gray-iron castings (slot mat.mach.cast_iron)
CI_MACH = "mat.cast_iron_machined_small"  # machined gray iron: pistons finished all over (S001 p.197); light pass 7d (D029 item 9): the small-part alias (0.05 m repeat, tint 0.7)
STL_MACH = "mat.steel_machined"          # ground and turned steel: piston pins, bolts, crank journals
# steel drop forgings as forged (rods, crankshaft webs): dark, unbrushed. Drawn with the rough-iron
# material: both are dark scaled metal at bench distance, and every extra material is one more
# instanced draw call per LOD level (pass five draw-call budget)
FORGED = CI_RAW
BRASS = "mat.brass"                      # brass bushes and liners (S001 p.197)
BABBITT = "mat.babbitt"                  # babbitt linings (S001 p.197): library alias of lighting pass 7
EXTRA_MATS = {
    CI_MACH: ((0.30, 0.30, 0.29), 0.5, 0.85, 1.0, False),
    STL_MACH: ((0.55, 0.55, 0.54), 0.3, 1.0, 1.0, False),
    BRASS: ((0.55, 0.42, 0.18), 0.4, 1.0, 1.0, False),
    BABBITT: ((0.44, 0.44, 0.43), 0.55, 0.8, 1.0, False),
    # machinery pass 13: the draped cloth (closed boxes, single-sided); machinery pass 25: its own alias
    # mat.cloth_rag of the sheet canvas slot, a soiled white (library.json; was mat.belt_canvas, brown belting)
    "mat.cloth_rag": ((0.42, 0.40, 0.36), 0.9, 0.0, 1.0, False),
    # machinery pass 24: the flywheels of prop.bg.rack_flywheel (the line's flywheel material; offline
    # factors as world/blender/lib_mach.py MAT "mat.cast_iron_machined")
    "mat.cast_iron_machined": ((0.40, 0.40, 0.39), 0.42, 1.0, 1.0, False),
}


# the single material of each workpiece's far level (its largest visible surface)
WIP_FAR_MAT = {"prop.bg.wip.piston_rod": CI_MACH, "prop.bg.wip.rod_parts": CI_RAW,
               "prop.bg.wip.main_caps": CI_RAW, "prop.bg.wip.drill_jig": CI_RAW,
               "prop.bg.wip.mill_work": CI_RAW, "prop.bg.wip.cylinder_block": CI_RAW,
               "prop.bg.wip.piston_rod_block": CI_MACH, "prop.bg.wip.pr_pile": CI_MACH, "prop.bg.wip.rod_heap": CI_RAW,
               "prop.bg.wip.pr_stand": CI_MACH, "prop.bg.wip.piston_pins": CI_MACH, "prop.bg.wip.piston_pin_out": CI_MACH,
               "prop.bg.wip.rods": CI_RAW}
# materials folded at every level (pass 5b, D028 item 5: at most two materials per workpiece, each one
# instanced draw call per LOD level). What each part keeps is the contrast that names it:
#   piston_rod: machined iron piston against the dark forged rod (pin, bolts and bush ends are inside
#     the piston or under a few pixels; the big-end lining goes with the forging);
#   rod_parts: dark forging against the bright machined pin and bolts (lining and liners go bright);
#   main_caps: dark caps against the pale babbitt faces (the thin brass liners go with the babbitt,
#     the bolt heads with the caps);
#   cylinder_block: raw casting against the machined pan rail and crankshaft journals (the babbitt
#     seats, mostly under the shaft, go bright);
#   drill_jig: the rod in the jig as one machined forging (its bearing is not yet lined at drilling);
#   bench_flat: the vise screws and handles with the machined iron of the pistons in the rows.
MAT_MERGE = {"prop.bg.wip.piston_rod": {BRASS: CI_MACH, STL_MACH: CI_MACH, BABBITT: CI_RAW},
             "prop.bg.wip.rod_parts": {BABBITT: STL_MACH, BRASS: STL_MACH},
             "prop.bg.wip.main_caps": {BRASS: BABBITT, STL_MACH: CI_RAW},
             "prop.bg.wip.cylinder_block": {BABBITT: STL_MACH},
             "prop.bg.wip.drill_jig": {BRASS: STL_MACH, BABBITT: STL_MACH},
             "prop.bg.bench_flat": {STEEL: CI_MACH},
             "prop.bg.vise_piston": {STEEL: CI_MACH},
             # the casting in the miller's vise: one material (the milled face is a few pixels under
             # the cutter at any distance a visitor sees it from the floor)
             "prop.bg.wip.mill_work": {STL_MACH: CI_RAW},
             # machinery pass 12: the posts go with the sheet steel (one draw call less per level)
             "prop.bg.work_slide": {PIPE: SHEET},
             "prop.bg.sort_shelves": {PIPE: SHEET},
             # machinery pass 13: the chocks go with the iron (one draw call per level)
             "prop.bg.wheel_spoked": {WOOD: IRON},
             # mach-blockg: the part supply keeps two materials (pistons against the bright pins; rods as rod_parts)
             "prop.bg.wip.piston_pins": {BRASS: STL_MACH},
             "prop.bg.wip.piston_pin_out": {BRASS: STL_MACH},
             "prop.bg.wip.rods": {BABBITT: STL_MACH, BRASS: STL_MACH}}
# smooth normals on turned parts (pass 5b): faces of one mesh shade smooth across edges under 40 deg
# (the sides of a 16-sided piston meet at 22.5 deg) and stay hard at the crown, ring grooves and every
# box edge (90 deg); hex bolt heads (60 deg) stay faceted
SMOOTH = {"prop.bg.wip.piston_rod", "prop.bg.wip.rod_parts", "prop.bg.wip.main_caps",
          "prop.bg.wip.cylinder_block", "prop.bg.bench_flat", "prop.bg.wip.piston_rod_block",
          "prop.bg.wip.pr_pile", "prop.bg.wip.rod_heap", "prop.bg.tote_assemblies",
          "prop.bg.work_slide", "prop.bg.sort_shelves", "prop.bg.wip.pr_stand", "prop.bg.wip.piston_pins",
          "prop.bg.wip.piston_pin_out", "prop.bg.wip.rods"}
SMOOTH_DEG = 40.0
# Machinery pass mach-wheels (D190 queue: the flywheels on the section 4 racks read as octagons at R004, W06, W08).
# Cause: the wheels were flat shaded (not in SMOOTH) and the background layer draws them at lod1 (world.ts
# updateCulling: from lod1 up on every tier), where they had 9 sides; lod0 (18) is never drawn at runtime.
# Now: sides per level, the wheel sides shaded smooth across edges under 50 deg (the lod2 stack's 8 sides meet at
# 45 deg; every box edge, 90 deg, and the wheel rims, 90 deg, stay hard). The flat wheel faces keep their edge, so a
# stack still reads as single wheels.
FW_SEG = {0: 24, 1: 16, 2: 8}      # wheel sides: lod0 (bake source, offline renders), lod1 (drawn to 45 m, high tier), lod2
FW_HUB_SEG = {0: 12, 1: 8}         # hub boss on a top wheel
SMOOTH_DEG_OF = {"prop.bg.rack_flywheel": 50.0, "prop.bg.flywheel_stock": 50.0}

# Machinery pass mach-detail (QA round 19 machinery item 2, D194: "the stacked flywheels are plain cylinders, with no
# pockets, hub or rim; they read as drums or cheese wheels at close range", W08). The stacks on the section 4 racks are
# FINISHED flywheel magnetos (prop.bg.rack_flywheel: R004 right, the east (finished) end of the State B line), so the
# wheel is the line's last build-up stage (build_magneto.py flywheel_body + magnets + clamps), reduced to what a stack
# shows: the rim, the recessed magnet ring behind it, and on the top wheel the face: the V magnets, the clamps, the hub
# (magnet seat ring) and the centre bore. Dimensions are the line's (inches; the same formulas as build_magneto.py, keep
# in step): OD 14.63 and rim 1.06 (S311, D023), 16 magnets (S132) 0.625 thick (S136), the face steps read off R001
# and rescaled to the S311 OD (K = OD / 16, build_magneto.py K_PHOTO, estimates).
_MAG_PARAMS = {p["id"]: p for p in json.load(open(os.path.join(ROOT, "sim", "params", "magneto_A.json")))["params"]}
FW_T_IN = float(_MAG_PARAMS["magneto.A.flywheel.rim_thickness"]["value"])   # 1.06 in, S311
FW_NMAG = int(_MAG_PARAMS["magneto.A.magnet.count"]["value"])               # 16, S132
_FK = FW_OD_IN / 16.0
FWI = {}                                       # inches (build_magneto.py names)
FWI["R"] = FW_OD_IN / 2
FWI["RIM_IN"] = FWI["R"] - 0.5 * _FK           # inner edge of the raised rim (RIM_W)
FWI["FACE_Z"] = FW_T_IN - 1.0 * _FK * FW_T_IN / 1.75
FWI["SEAT_R_OUT"] = 4.65 * _FK                # magnet seat ring (the hub boss here)
FWI["SEAT_Z"] = FWI["FACE_Z"] + 0.60 * _FK
FWI["BORE_R"] = 1.05 * _FK
FWI["APEX_R"] = 3.55 * _FK
FWI["LEG_END_R"] = FWI["RIM_IN"] - 0.25 * _FK
FWI["MAG_W"], FWI["MAG_T"] = 0.75, 0.625       # S136 (5/8 in before Sep 1914)
FWI["MAG_TOP"] = FWI["SEAT_Z"] + FWI["MAG_T"]
FWI["HOLE_R"] = 7.0                            # clamp-screw hole circle, S311
FWI["CLAMP_R0"], FWI["CLAMP_R1"] = FWI["LEG_END_R"] - 0.35, FWI["HOLE_R"] + 0.27
FWI["CLAMP_W"], FWI["CLAMP_T"] = 1.6, 0.14
FWI["PIN_R"], FWI["PIN_RAD"] = 2.85 * _FK, 0.6755 / 2   # triple-gear pins: circle (R001, rescaled), .6755 in (S001 p.277)
FWI["PIN_TOP"] = FWI["SEAT_Z"] + 1.25 * _FK    # 2.20 in: the unit's highest point (build_magneto.py PIN_H)
# The magnet ring as a stack shows it from the side: one band at the legs' outer ends (32 legs 0.75 in wide on a 6.6 in
# radius, about 60 % of the circle), its top sloping in to the face. Band width: estimate (the legs' outer 0.6 in).
FWI["BAND_W"] = 0.6
FW = {k: v / 12.0 for k, v in FWI.items()}     # plant feet
# Stack pitch: a finished wheel lying on the one below rests on that one's three triple-gear pins, the unit's highest
# point (2.20 in); 0.185 ft (2.22 in) leaves 0.02 in. Was 0.21 ft (2.52 in, "2.5 in per wheel", estimate), which left
# the detailed wheels floating 0.7 in above the clamps below. world/src/stackVary.ts RACK.pitch: keep in step.
FW_PITCH = 0.185
assert abs(FW_PITCH - FW["PIN_TOP"] - 0.0017) < 0.001
FW_SEAT_SEG = {1: 12}                          # seat ring (hub boss), 4.25 in radius (lod1; lod0 is the envelope)
FW_BORE_SEG = {1: 8}                           # centre bore, 0.96 in radius


def _newell(pts):
    nx = ny = nz = 0.0
    for i in range(len(pts)):
        x0, y0, z0 = pts[i]
        x1, y1, z1 = pts[(i + 1) % len(pts)]
        nx += (y0 - y1) * (z0 + z1)
        ny += (z0 - z1) * (x0 + x1)
        nz += (x0 - x1) * (y0 + y1)
    return nx, ny, nz


def _face_out(mb, pts, want, mat, uv=None):
    """Face wound so that its normal points along `want`."""
    n = _newell(pts)
    if n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0:
        pts = pts[::-1]
        uv = uv[::-1] if uv is not None else None
    mb.face(pts, mat, uv=uv)


def fw_lathe(mb, cx, cy, z0, prof, mat):
    """Solid of revolution about the vertical through (cx, cy), base z0 (plant feet). prof: [(r, z, n)] in order
    bottom -> outward -> up the outside -> inward over the top (outward normal of a segment in the r-z plane is
    (dz, -dr)). Segments with equal n are quad strips; a segment steeper than 45 deg gets a cylindrical UV0 (u = arc
    length at the segment's mean radius, v = length along the profile, metres) in place of the box projection, whose
    switch between the x and y planes at 45 deg drew seams on every wheel (D193 'remaining'). Flatter segments keep the
    box projection (one plane, no seam). Unequal n (flat annuli only) are zipped by angle; r = 0 ends are one n-gon."""
    FTm = BE.FT
    s0 = 0.0
    for i in range(len(prof) - 1):
        (ra, za, na), (rb, zb, nb) = prof[i], prof[i + 1]
        dr, dz = rb - ra, zb - za
        L = math.hypot(dr, dz)
        nr, nz = dz / L, -dr / L
        if ra == 0 or rb == 0:
            r, n = (rb, nb) if ra == 0 else (ra, na)
            ring = [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n), z0 + za) for k in range(n)]
            _face_out(mb, ring, (0, 0, nz), mat)
            s0 += L
            continue
        A = [(2 * math.pi * k / na, ra) for k in range(na)]
        B = [(2 * math.pi * k / nb, rb) for k in range(nb)]
        P = lambda t, r, z: (cx + r * math.cos(t), cy + r * math.sin(t), z0 + z)
        W = lambda t: (nr * math.cos(t), nr * math.sin(t), nz)
        if na == nb:
            cylu = abs(dz) >= abs(dr)
            rm = 0.5 * (ra + rb)
            for k in range(na):
                t0, t1 = 2 * math.pi * k / na, 2 * math.pi * (k + 1) / na
                pts = [P(t0, ra, za), P(t1, ra, za), P(t1, rb, zb), P(t0, rb, zb)]
                uv = None
                if cylu:
                    uv = [(t0 * rm * FTm, s0 * FTm), (t1 * rm * FTm, s0 * FTm), (t1 * rm * FTm, (s0 + L) * FTm), (t0 * rm * FTm, (s0 + L) * FTm)]
                _face_out(mb, pts, W(0.5 * (t0 + t1)), mat, uv)
        else:
            assert abs(dz) < 1e-9, "fw_lathe: unequal ring counts only on flat annuli"
            i_, j_ = 0, 0
            while i_ < na or j_ < nb:
                if i_ < na and (j_ >= nb or (i_ + 1) / na <= (j_ + 1) / nb):
                    tri = [P(*A[i_], za), P(*A[(i_ + 1) % na], za), P(*B[j_ % nb], zb)]
                    i_ += 1
                else:
                    tri = [P(*A[i_ % na], za), P(*B[(j_ + 1) % nb], zb), P(*B[j_], zb)]
                    j_ += 1
                _face_out(mb, tri, (0, 0, nz), mat)
        s0 += L


def _polar_quad(cx, cy, z, ang, r0, r1, w):
    """Corners (r0,-w/2) (r1,-w/2) (r1,w/2) (r0,w/2) of a radial strip at angle ang (rad), height z."""
    c, s = math.cos(ang), math.sin(ang)
    out = []
    for r, t in ((r0, -w / 2), (r1, -w / 2), (r1, w / 2), (r0, w / 2)):
        out.append((cx + r * c - t * s, cy + r * s + t * c, z))
    return out


def _v_outline_ft():
    """One V magnet lying flat, apex towards the hub, axis along +X (build_magneto.py _v_outline, plant feet)."""
    d = math.radians(360.0 / FW_NMAG / 4)
    A = Vector((FW["APEX_R"], 0.0))
    w = FW["MAG_W"]
    pts = {}
    for sg in (-1, 1):
        E = Vector((FW["LEG_END_R"] * math.cos(d), sg * FW["LEG_END_R"] * math.sin(d)))
        u = (E - A).normalized()
        nrm = Vector((-u.y, u.x)) * sg * (w / 2)
        pts[sg] = dict(out0=A + nrm - u * (0.30 / 12), out1=E + nrm, in1=E - nrm, u=u)
    e, u = pts[1]["in1"], pts[1]["u"]
    I = e - u * (e.y / u.y)
    return [pts[-1]["out0"], pts[-1]["out1"], pts[-1]["in1"], I, pts[1]["in1"], pts[1]["out1"], pts[1]["out0"]]


def fw_unit(mb, cx, cy, z0, lod, top, phase=0.0, mat="mat.cast_iron_machined"):
    """mach-detail: one finished flywheel magneto lying magnet face up, base (back face) at z0. lod 0 / 1 only (lod 2
    stays a plain stack). Not `top`: the rim and the recessed magnet ring (band), closed at the magnets' top: from the
    side a stack reads as rim, recess, rim. `top` (the wheel whose face shows: the top of a rack stack, the loose
    wheels): the rim, the band sloping in to the face, the seat ring (hub boss) and the centre bore; at lod 1 also the
    16 V magnets (top faces) and the 16 clamps (top and outer end). lod 0 is the wheel's envelope (a closed cylinder to
    the clamps' top): the background layer never draws lod 0 (world.ts updateCulling); lod 0 is the bake's occluder and
    the source of the lightmap UVs (lod 1 takes them by lightmap_transfer), and the packer (build_env.lightmap_pack)
    slows down with every small island (a lod 0 with magnet walls, spools and pins packed one wheel in over seven
    minutes, the rack with the recesses alone in over five). The rack's wheels are probe-lit at runtime
    (background.ts stackRackMat), so their UV2 carries no light. One material: one draw call."""
    n = FW_SEG[lod]
    T, MT = FW_T_IN / 12, FW["MAG_TOP"]
    R, LE = FW["R"], FW["LEG_END_R"]
    if lod == 0:
        # the envelope only: a closed cylinder to the clamps' top (see the docstring: lod 0 is never drawn by the
        # background layer; a lod 0 with the recesses still packed the rack's UV2 for over five minutes)
        vcyl(mb, cx, cy, z0, z0 + (FW["PIN_TOP"] if top else MT + FW["CLAMP_T"]), R, n, mat)
        return
    if not top:
        fw_lathe(mb, cx, cy, z0, [(0, 0, n), (R, 0, n), (R, T, n), (LE, T, n), (LE, MT, n), (0, MT, n)], mat)
        return
    ns, nb = FW_SEAT_SEG[lod], FW_BORE_SEG[lod]
    BR, SO, SZ, FZ = FW["BORE_R"], FW["SEAT_R_OUT"], FW["SEAT_Z"], FW["FACE_Z"]
    fw_lathe(mb, cx, cy, z0, [(BR, 0, nb), (R, 0, n), (R, T, n), (LE, T, n), (LE, MT, n), (LE - FW["BAND_W"], FZ, n),
                              (SO, FZ, ns), (SO, SZ, ns), (BR, SZ, nb), (BR, 0, nb)], mat)
    if lod != 1:
        return
    step = 2 * math.pi / FW_NMAG
    V = _v_outline_ft()
    for i in range(FW_NMAG):
        a = phase + i * step
        c, s = math.cos(a), math.sin(a)
        rot = lambda p, z: (cx + p.x * c - p.y * s, cy + p.x * s + p.y * c, z0 + z)
        # magnet top: the concave outline as three convex pieces (two legs and the apex triangle)
        for piece in ((0, 1, 2, 3), (3, 4, 5, 6), (6, 0, 3)):
            _face_out(mb, [rot(V[q], MT) for q in piece], (0, 0, 1), mat)
        # clamp over two pole ends, centred between magnets on the hole circle: top and outer end
        ac = a + step / 2
        top_q = _polar_quad(cx, cy, z0 + MT + FW["CLAMP_T"], ac, FW["CLAMP_R0"], FW["CLAMP_R1"], FW["CLAMP_W"])
        lo = _polar_quad(cx, cy, z0 + MT, ac, FW["CLAMP_R0"], FW["CLAMP_R1"], FW["CLAMP_W"])
        _face_out(mb, top_q, (0, 0, 1), mat)
        _face_out(mb, [lo[1], lo[2], top_q[2], top_q[1]], (math.cos(ac), math.sin(ac), 0), mat)
    for k in range(3):   # triple-gear pins, half a magnet step off the magnet axes (build_magneto.py), six-sided, open below
        a = phase + math.radians(90 + 120 * k) + step / 2
        fw_lathe(mb, cx + FW["PIN_R"] * math.cos(a), cy + FW["PIN_R"] * math.sin(a), z0,
                 [(FW["PIN_RAD"], SZ, 6), (FW["PIN_RAD"], FW["PIN_TOP"], 6), (0, FW["PIN_TOP"], 6)], mat)


for _k, _v in EXTRA_MATS.items():   # this process only: build_env's table gains the workpiece materials
    BE.MATS.setdefault(_k, _v)


def revolve_selftest():
    """revolve() must wind outward for a closed solid and for a hollow cup (signed volume > 0)."""
    out = {}
    for name, axis, prof in (("solid_z", (0, 0, 1), [(0, 0), (0.5, 0), (0.5, 1), (0.3, 1.2), (0, 1.2)]),
                             ("solid_x", (1, 0, 0), [(0, 0), (0.5, 0), (0.5, 1), (0, 1)]),
                             ("cup_y", (0, -1, 0), [(0, 0.8), (0.4, 0.8), (0.4, 0), (0.5, 0), (0.5, 1), (0, 1)])):
        mb = MB()
        revolve(mb, (0, 0, 0), axis, prof, 12, CI_MACH)
        out[name] = round(BE.signed_volume(mb), 4)
    print(f"[bg] revolve self-test: {out}")
    if any(v <= 0 for v in out.values()):
        raise RuntimeError(f"revolve() winds inward: {out}")


def seg(lod, n0):
    return {0: n0, 1: max(6, n0 // 2), 2: 4}[lod]


def revolve(mb, base, axis, prof, n, mat, mats=None):
    """Solid of revolution about the line through `base` along unit vector `axis` (plant feet).
    `prof` is a list of (r, t) points, t along the axis from base; a closed solid starts and ends on
    the axis (r = 0) and runs along the outside with t increasing (hollow parts return inside with t
    decreasing). Winding as build_env.cyl_axis: outward for that order. `mats` (optional) gives one
    material per profile segment."""
    a = Vector(axis).normalized()
    s = a.cross(Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))).normalized()
    u = a.cross(s).normalized()
    flip = s.cross(u).dot(a) < 0
    B = Vector(base)
    rings = [[B + a * t + (s * math.cos(2 * math.pi * k / n) + u * math.sin(2 * math.pi * k / n)) * r for k in range(n)]
             for r, t in prof]
    for i in range(len(prof) - 1):
        lo, hi = rings[i], rings[i + 1]
        m = mats[i] if mats else mat
        if prof[i][0] == 0 and prof[i + 1][0] == 0:
            continue
        for k in range(n):
            j = (k + 1) % n
            q = [lo[k], lo[j], hi[j], hi[k]]
            mb.face(q[::-1] if flip else q, m)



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


# ---- far level (pass five) ------------------------------------------------------------------
# lod2 is drawn beyond lod2M (45 m on the high tier, 26 m medium; world/src/renderer.ts). Pass five
# rebuilds it for the machines and props of the far-hall fill as a few closed boxes in ONE material
# (one draw call per level instead of two to four), on the lod0 outline: every box spans the extent
# of the lod0 parts it stands for, so the silhouette does not change at that distance; parts thinner
# than about 1 px at 45 m (handwheels, lead screws, spindles under 0.1 ft) are left out. Faces
# that rest on the floor or on another box are not emitted.
def far_boxes(boxes, mat):
    mb = MB()
    for b in boxes:
        x0, x1, y0, y1, z0, z1 = b[:6]
        mb.box(x0, x1, y0, y1, z0, z1, mat, skip=("-z",) if (z0 <= 0.001 or (len(b) > 6 and b[6])) else ())
    return mb


def lathe_far():
    L, bt, cz = LATHE["bed"] / 2, 3.05, LATHE["centre"]
    hx0, hx1, cx = -L, -L + 1.55, -0.4
    return far_boxes([
        (-L + 0.28, -L + 1.12, -0.55, 0.55, 0, bt - 0.45), (L - 1.12, L - 0.28, -0.55, 0.55, 0, bt - 0.45),  # legs
        (-L, L, -0.48, 0.48, bt - 0.45, bt, True),                                                        # bed
        (hx0, hx1, -0.42, 0.55, bt, cz + 0.42, True),                                                     # headstock + cone
        (hx1 + 0.05, hx1 + 0.3, -0.5, 0.5, cz - 0.5, cz + 0.5),                                           # faceplate
        (hx1 + 0.3, L - 2.1, -0.13, 0.13, cz - 0.13, cz + 0.13),                                          # work
        (L - 2.1, L - 0.7, -0.38, 0.38, bt, cz + 0.2, True),                                              # tailstock
        (cx - 0.7, cx + 0.7, -0.72, 0.6, bt - 0.75, bt + 0.62),                                           # carriage
    ], IRON)


def drill_far():
    x, y, z = DRILL["cone"]
    return far_boxes([
        (-0.85, 0.85, -1.1, 0.95, 0, 0.35),                       # base
        (-0.27, 0.27, 0.03, 0.57, 0.35, 6.4, True),               # column
        (-0.85, 0.85, -1.4, 0.3, 2.45, 2.78),                     # arm and table
        (-0.36, 0.36, -0.75, 0.55, 4.9, 6.4),                     # head and top bevel box
        (-0.09, 0.09, -0.69, -0.51, 3.05, 4.9),                   # spindle, quill and drill
        (x - 0.33, 0.42, y - 0.42, y + 0.42, z - 0.5, z + 0.42),  # back drive: cone and bracket
    ], IRON)


def miller_far():
    tt = MILL["table"]
    az = tt + MILL["work_h"] + MILL["cutter_r"]
    x, y, z = MILL["cone"]
    return far_boxes([
        (-1.1, 1.1, -0.7, 2.3, 0, 0.4),                           # plinth
        (-0.85, 0.85, 0.25, 2.05, 0.4, 5.3, True),                # column
        (-0.22, 0.22, -1.15, 2.0, 4.78, 5.22),                    # overarm
        (-0.18, 0.18, -1.15, -0.95, az - 0.15, 4.85),             # arbor support
        (-0.7, 0.7, -1.25, 0.25, tt - 1.58, tt - 0.26),           # knee and saddle
        (-2.4, 2.4, -1.0, -0.3, tt - 0.26, tt, True),             # table
        (-0.1, 0.1, -1.0, 0.25, az - MILL["cutter_r"], az + MILL["cutter_r"]),   # arbor and cutter
        (x - 0.33, x + 0.33, y - 0.42, y + 0.42, z - 0.42, z + 0.42),  # cone
    ], IRON)


def bench_far():
    L, W, H = BENCH["L"] / 2, BENCH["W"] / 2, BENCH["H"]
    bx = [(-L, L, -W - 0.03, W + 0.03, H - 0.25, H)]
    for x in (-L + 0.4, 0.0, L - 0.4):
        for y in (-W + 0.3, W - 0.3):
            bx.append((x - 0.1, x + 0.1, y - 0.1, y + 0.1, 0, H - 0.25))
    bx.append((-L + 0.3, L - 0.3, -W + 0.35, W - 0.35, 0.45, 0.68))   # shelf and its frame rails
    return far_boxes(bx, SHEET)


def rack_stock_far():
    L, D, H = 4.0, 1.0, 6.5
    bx = [(x - 0.08, x + 0.08, y - 0.08, y + 0.08, 0, H) for x in (-L + 0.1, L - 0.1) for y in (-D + 0.1, D - 0.1)]
    for z in (0.35, 2.0, 3.65, 5.3):
        bx.append((-L, L, -D, D, z, z + 0.85))                 # shelf with its load
    return far_boxes(bx, IRON)


def lathe(lod):
    """mach.bg.lathe: engine lathe, about 18-in swing, 8-ft bed (estimate). Headstock with a
    three-step cone on the spindle at 4 ft (the belt from the line shaft lands on it), back gear
    box, faceplate, work between centres, tailstock, carriage with apron and tool post, lead
    screw, two cabinet legs."""
    if lod == 2:
        return lathe_far()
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
    if lod == 2:
        return drill_far()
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
# saddle and table come down 0.7 ft, the work (prop.bg.wip.mill_work, 0.35 ft high; 0.29 ft since pass 10) stands on the
# table at the hands, the arbor is lowered so the cutter touches its top, and the overarm and
# arbor support end 1.15 ft in front of the column face.
# Machinery pass 10: work_h 0.35 -> 0.29 ft (estimate): with 0.35 the milled face stood 0.06 ft above the
# operator's fingers (work.generic.h35 work point 3.071 ft, world/tools/work_points.ts); the cutter
# follows the face down (arbor axis tt + work_h + cutter_r).
MILL = {"cone": (0.0, 2.3, BELT_Z), "table": 2.78, "work_y": -0.75, "work_h": 0.29, "cutter_r": 0.32}


def miller(lod):
    """mach.bg.miller: plain column-and-knee milling machine (estimate): plinth, box column,
    round overarm with an arbor support, knee, saddle and table (4.8 ft) with handwheels,
    arbor and cutter; drive by a three-step cone at the back of the column at 4 ft."""
    if lod == 2:
        return miller_far()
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


# ---- Model T piston and connecting rod (machinery pass five) ---------------------------------
# Inches; every figure is S001 or an estimate with its reasoning:
#   piston_d 3.75   S001 p.18 (leaf 41): "pistons 3 3/4-inch diameter with 4-inch stroke"
#   crank_r 2.0     half the 4-in stroke (S001 p.18); S001 p.197 (leaf 220) gives the crank radius
#   grooves 3       S001 p.197: "three grooves cut in it to take gray-iron, eccentric piston rings"
#   piston_L 4.1    estimate: about 1.1 x bore, inside the 1.0-1.3 x bore of period practice
#   pin_d 0.75      estimate: S001 p.197 calls the Ford pin "of comparatively small diameter" (in brass bushes)
#   pin_t 1.9       estimate: pin centre about half the piston length below the crown
#   rod_cc 7.5      estimate: centre to centre about 1.9 x stroke, the usual ratio of the period
#   big_bore 1.25   estimate: crank-pin diameter; big_ro 1.0, big_w 1.25 (eye) from it
#   small_ro 0.5    estimate: eye round the 0.75 in pin; small_w 1.0
#   shank           estimate: I-section 0.7 x 0.45 in, web 0.18 in (drop forging, S001 p.197)
#   babbitt 0.095   estimate: lining thickness in the big end (S001 p.197: "capped and babbitted")
#   liner 0.03      S001 p.197 gives about 0.006 in brass liners; drawn 5 x thicker so the line reads
P = {"piston_d": 3.75, "piston_L": 4.1, "pin_d": 0.75, "pin_t": 1.9, "rod_cc": 7.5, "big_bore": 1.25,
     "big_ro": 1.0, "big_w": 1.25, "small_ro": 0.5, "small_w": 1.0, "shank_w": 0.7, "shank_h": 0.45,
     "web": 0.18, "babbitt": 0.095, "liner": 0.03, "crank_r": 2.0}
IN = 1 / 12.0


def piston(mb, base, axis, lod, detail=True, pin_dir=None, mats=None):
    """Model T piston, base = skirt bottom centre, axis towards the crown. Machined gray iron all
    over outside (S001 p.197); with `detail` (lod 0-1) hollow skirt, three ring grooves and the pin
    with brass bush ends across it, else a closed solid."""
    m = (lambda x: (mats or {}).get(x, x))               # mats: material substitutions (mach-clutter fix 1)
    R, L = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    # 16 sides at lod1 for the rows (sides meet at 22.5 deg: smooth-shaded, the outline reads round
    # at bench distance), 18 for the detailed piston at the men's hands
    n = {0: 20, 1: 18, 2: 6}[lod] if detail else {0: 16, 1: 16, 2: 4}[lod]
    if lod == 2 or not detail:
        revolve(mb, base, axis, [(0, 0), (R, 0), (R, L), (0, L)], n, m(CI_MACH))
        return
    w, d, wall = 0.16 * IN, 0.09 * IN, 0.2 * IN
    prof = [(0, L - 0.45 * IN), (R - wall, L - 0.45 * IN), (R - wall, 0), (R, 0)]
    for k in (2, 1, 0):                                   # grooves from the lowest up; crown land 0.22 in
        top = L - (0.22 + k * 0.3) * IN
        prof += [(R, top - w), (R - d, top - w), (R - d, top), (R, top)]
    prof += [(R, L), (0, L)]
    revolve(mb, base, axis, prof, n, m(CI_MACH))
    # piston pin across, in brass bushes whose ends show on the skirt (S001 p.197)
    a = Vector(axis).normalized()
    side = Vector(pin_dir).normalized() if pin_dir else a.cross(Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))).normalized()
    c = Vector(base) + a * (L - P["pin_t"] * IN)
    rb = P["pin_d"] / 2 * IN
    for sg in (-1, 1):
        tube(mb, c + side * sg * (R - 0.12 * IN), c + side * sg * (R + 0.012 * IN), rb + 0.07 * IN, rb, seg(lod, 12), m(BRASS))
    cyl_axis(mb, c - side * (R - 0.05 * IN), c + side * (R - 0.05 * IN), rb, seg(lod, 12), m(STL_MACH))
    return c, side


def conrod(mb, small_c, big_c, eye_axis, lod, pin=False, mats=None):
    """Model T connecting rod (S001 p.197: steel drop forging, pin clamped in the top eye by a
    pinch screw, big end capped and babbitted, cap on two bolts, brass liners between cap and rod).
    small_c, big_c: eye centres; eye_axis: pin direction (perpendicular to the rod)."""
    m = (lambda x: (mats or {}).get(x, x))               # mats: material substitutions (mach-clutter fix 1)
    S, Bc = Vector(small_c), Vector(big_c)
    d = (Bc - S).normalized()
    e = Vector(eye_axis)
    e = (e - d * e.dot(d)).normalized()
    p = d.cross(e).normalized()                          # across the rod, in the plane of the eyes
    nn = seg(lod, 14)
    sro, bro, bri = P["small_ro"] * IN, P["big_ro"] * IN, P["big_bore"] / 2 * IN
    sw, bw = P["small_w"] * IN, P["big_w"] * IN
    # eyes
    tube(mb, S - e * sw / 2, S + e * sw / 2, sro, P["pin_d"] / 2 * IN, nn, m(FORGED))
    tube(mb, Bc - e * bw / 2, Bc + e * bw / 2, bro, bri + P["babbitt"] * IN, nn, m(FORGED))
    if lod < 2:
        tube(mb, Bc - e * (bw / 2 - 0.01 * IN), Bc + e * (bw / 2 - 0.01 * IN), bri + P["babbitt"] * IN, bri, nn, m(BABBITT))
    # shank: I-section (flanges along the rod edges, thin web) from eye to eye
    a0, a1 = S + d * (sro - 0.05 * IN), Bc - d * (bro - 0.05 * IN)
    W, H = P["shank_w"] * IN, P["shank_h"] * IN
    if lod < 2:
        for sg in (-1, 1):
            mb.beam(a0 + p * sg * (W / 2 - 0.08 * IN), a1 + p * sg * (W / 2 - 0.08 * IN), 0.16 * IN, H, m(FORGED), up=tuple(e))
        mb.beam(a0, a1, W - 0.3 * IN, P["web"] * IN, m(FORGED), up=tuple(e))
        # pinch-screw boss on the small eye and its screw (S001 p.106: "the pin-pinching screw in the rod top-end")
        bc = S + p * (sro + 0.12 * IN)
        mb.beam(bc - d * 0.22 * IN, bc + d * 0.22 * IN, 0.3 * IN, sw * 0.8, m(FORGED), up=tuple(e))
        cyl_axis(mb, bc + p * 0.15 * IN - d * 0.3 * IN, bc + p * 0.15 * IN - d * 0.42 * IN, 0.12 * IN, 6, m(STL_MACH))
    else:
        mb.beam(a0, a1, W, H, m(FORGED), up=tuple(e))
    # cap: bolt bosses either side of the big eye, brass liner at the joint, bolts with nuts
    for sg in (-1, 1):
        q = Bc + p * sg * (bro + 0.12 * IN)
        mb.beam(q - d * 0.42 * IN, q + d * 0.42 * IN, 0.34 * IN, bw * 0.9, m(FORGED), up=tuple(e))
        if lod < 2:
            mb.beam(q - d * P["liner"] / 2 * IN, q + d * P["liner"] / 2 * IN, 0.4 * IN, bw * 0.94, m(BRASS), up=tuple(e))
            cyl_axis(mb, q - d * 0.55 * IN, q + d * 0.5 * IN, 0.15 * IN, 6, m(STL_MACH))                # bolt
            cyl_axis(mb, q + d * 0.42 * IN, q + d * 0.68 * IN, 0.26 * IN, 6, m(STL_MACH))               # nut
    if pin:
        cyl_axis(mb, S - e * 1.3 * IN, S + e * 1.3 * IN, P["pin_d"] / 2 * IN, seg(lod, 10), m(STL_MACH))
    return d, e, p


def piston_rod(mb, x, y, z, lod, lying=False):
    """A piston-and-rod assembly in the bench rows (R110: assemblies in rows on the bench top): standing on
    the piston crown with the rod up, or lying with the rod along local X. Plain piston (no grooves) in
    the rows; the assemblies at the men's hands are separate, detailed props (prop.bg.wip.*)."""
    if lod == 2:
        return
    lod = 1  # the background layer never draws lod0 nearer than lod1 (renderer minLevel 1): same rows
    R, L = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    if lying:
        piston(mb, (x - L / 2, y, z + R), (1, 0, 0), lod, detail=False)
        pc = Vector((x - L / 2 + L - P["pin_t"] * IN, y, z + R))
        rod_simple(mb, pc, Vector((pc.x + P["rod_cc"] * IN, y, z + P["big_w"] / 2 * IN)), (0, 0, 1), lod)
    else:
        piston(mb, (x, y, z + L), (0, 0, -1), lod, detail=False)
        pc = Vector((x, y, z + P["pin_t"] * IN))
        rod_simple(mb, pc, Vector((x, y, pc.z + P["rod_cc"] * IN)), (0, 1, 0), lod)


def rod_simple(mb, S, Bc, eye_axis, lod):
    """The rod of an assembly in the bench rows: forged shank, two eyes and the cap bosses (no
    babbitt, liners or bolts: at bench-row size they are under a pixel beyond a few feet)."""
    d = (Bc - S).normalized()
    e = Vector(eye_axis)
    e = (e - d * e.dot(d)).normalized()
    p = d.cross(e).normalized()
    nn = 8 if lod == 0 else 6
    sro, bro = P["small_ro"] * IN, P["big_ro"] * IN
    # the small eye sits inside the piston skirt (pin 1.9 in from the crown): not drawn; the big end is
    # drawn solid (its bore, closed by the cap, is not seen in the rows)
    cyl_axis(mb, Bc - e * P["big_w"] / 2 * IN, Bc + e * P["big_w"] / 2 * IN, bro, nn, FORGED)
    mb.beam(S + d * (sro - 0.05 * IN), Bc - d * (bro - 0.05 * IN), P["shank_w"] * IN, P["shank_h"] * IN, FORGED, up=tuple(e))
    mb.beam(Bc - p * (bro + 0.3 * IN), Bc + p * (bro + 0.3 * IN), 0.7 * IN, P["big_w"] * 0.9 * IN, FORGED, up=tuple(e))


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
    leg frames with a low shelf with two parts boxes; vises 60 in apart along both long edges (S001
    p.109). Since machinery pass 11 the work and boxes on the top are placed separately."""
    if lod == 2:
        return bench_far()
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
    # Machinery pass 11 (QA round 10 N9, machinery item 1: "the bench in the centre is a grid of identical
    # cylinders"): the two regular rows of standing assemblies and the two fixed parts boxes are no longer
    # part of the bench. The load is placed by world/tools/make_background.ts as seeded, irregular runs
    # (prop.bg.wip.piston_rod_block, .pr_pile, .rod_heap and open tote boxes, R111: a pale open box on the
    # bench top) and the floor and shelf stock round it. wip="rows" draws the old rows and boxes.
    if wip == "rows" and lod < 2:
        tray(mb, -1.4, -0.3, -0.25, 0.25, H, 0.35, lod)
        tray(mb, 2.3, 3.3, -0.25, 0.25, H, 0.35, lod)
        step = 0.55 if lod == 0 else 1.1
        x = -L + 1.2
        k = 0
        while x < L - 1.2:
            piston_rod(mb, x, -0.55, H, lod)
            piston_rod(mb, x + 0.2, 0.55, H, lod, lying=(k % 3 == 0))
            x += step
            k += 1
    return mb


def bench_piston(lod):
    """prop.bg.bench_piston (environment pass env-pistonbench, D199): the piston-and-rod bench without its vises, which
    are placed separately per state (prop.bg.vise_piston: 7 a side in the old style of State A, 3 a side and the
    inspector's jig in the new style of State B; S001 pp.104-108). Same 14 x 4 ft bench as bench_flat."""
    return bench_flat(lod, vises=False, wip=None)


def vise_piston(lod):
    """prop.bg.vise_piston (env-pistonbench): one piston-holding vise of the piston-and-rod bench, the bench vise of
    bench_flat (vise()) on its own. Origin: the bench top at the bench edge under the vise centre; the edge runs along
    local X, the bench lies towards local -Y (the screw over the top), the base overhangs towards local +Y."""
    mb = MB()
    if lod == 2:
        mb.box(-0.3, 0.3, -0.05, 0.45, 0.0, 0.42, IRON)
        return mb
    vise(mb, 0.0, 0.0, 0.0, 1, lod)
    return mb


def inspect_block(lod):
    """prop.bg.inspect_block (env-pistonbench): the inspector's block G at the low end of the work-slide of the
    piston-and-rod bench (S001 p.104 drawing, "G - INSPECTOR'S BLOCK"). About 6 x 6 in in plan read off the drawing's
    scale (bench 4 ft 0 in wide); 5 in high and hardwood: estimates (the drawing gives neither). Origin: the bench top
    under the block centre."""
    mb = MB()
    mb.box(-0.24, 0.24, -0.24, 0.24, 0.0, 0.42, WOOD)
    return mb


def bench_motor(lod):
    """prop.bg.bench_motor: the same 14 x 4 ft flat-top bench without vises, as a motor bench
    (R113, R114: motors stand in a row on a flat-top bench of line height). Cylinder blocks are
    placed on it separately (prop.bg.wip.cylinder_block)."""
    return bench_flat(lod, vises=False, wip=None)


# Cylinder casting on the motor bench (pass five). Inches, estimates unless noted:
#   bore 3.75 (S001 p.18); bore pitch 4.75 (block length 21 = 3 x 4.75 + 3.75 bore + 2 x 1.5 end walls);
#   cylinder body 21 x 9.5 x 7 (deck to the crankcase), crankcase half 23 x 11 x 3.5, pan-rail flange
#   24 x 13 x 0.5 (machined); three main bearings (S001 p.119 ops 22-26: front, centre and rear
#   bearings with liners and bolts) at x = -9, 0, +9; journals 1.25 dia; crank radius 2 (S001 p.18,
#   p.197); throws 1 and 4 at 0 deg, 2 and 3 at 180 deg (four-cylinder practice).
BLK = {"L": 21.0, "W": 9.5, "H": 7.0, "cc_L": 23.0, "cc_W": 11.0, "cc_H": 3.5, "fl_L": 24.0, "fl_W": 13.0, "fl_H": 0.5,
       "pitch": 4.75, "bearings": (-9.0, 0.0, 9.0), "journal_d": 1.25}


def crankshaft(mb, z_c, x0, x1, lod, up_throws=True):
    """Model T crankshaft (S001 p.197: integral four-throw drop forging, heat-treated) along local X
    at height z_c (inches given in BLK/P, converted here): journals machined, webs as forged, rear
    flange for the flywheel at x1. With `up_throws`, throws 1 and 4 point +Z (2 and 3 -Z)."""
    jr = BLK["journal_d"] / 2 * IN
    cr = P["crank_r"] * IN
    n = seg(lod, 12)
    cyl_axis(mb, (x0, 0, z_c), (x1, 0, z_c), jr, n, STL_MACH)                     # journals and the shaft
    for k in range(4):
        cx = (-1.5 + k) * BLK["pitch"] * IN
        sg = 1 if (k in (0, 3)) == up_throws else -1
        pz = z_c + sg * cr
        for wx in (cx - 0.85 * IN, cx + 0.85 * IN):                             # webs
            mb.beam((wx, 0, z_c - sg * 0.7 * IN), (wx, 0, pz + sg * 0.75 * IN), 2.1 * IN, 0.38 * IN, FORGED, up=(1, 0, 0))
        cyl_axis(mb, (cx - 0.7 * IN, 0, pz), (cx + 0.7 * IN, 0, pz), jr, n, STL_MACH)   # crank pin
    cyl_axis(mb, (x1, 0, z_c), (x1 + 0.45 * IN, 0, z_c), 2.3 * IN, seg(lod, 16), STL_MACH)   # flywheel flange


def cylinder_block(lod):
    """prop.bg.wip.cylinder_block: Model T cylinder casting upside down on the motor bench with the
    crankshaft laid in its babbitted main bearings (R113, S001 p.118: "Placing the crank shafts";
    S001 p.118 ops 1-11: the bearings are babbitted on the motor line). Raw gray iron with the
    machined pan-rail face up; babbitt in the three bearing seats; crankshaft forged webs with
    machined journals and pins; the rear flange takes the magneto flywheel. Deck face on the bench.
    Total height 1.1 ft (the throws at the top)."""
    mb = MB()
    L, W, H = BLK["L"] / 2 * IN, BLK["W"] / 2 * IN, BLK["H"] * IN
    cL, cW, cH = BLK["cc_L"] / 2 * IN, BLK["cc_W"] / 2 * IN, BLK["cc_H"] * IN
    fL, fW, fH = BLK["fl_L"] / 2 * IN, BLK["fl_W"] / 2 * IN, BLK["fl_H"] * IN
    if lod == 2:
        mb.box(-L, L, -W, W, 0, H + cH, CI_RAW, skip=("-z",))
        mb.box(-fL, fL, -fW, fW, H + cH, H + cH + fH, CI_RAW, skip=("-z",))
        return mb
    mb.box(-L, L, -W, W, 0.0, H, CI_RAW)                                         # cylinder body (deck down)
    mb.box(-L * 0.86, L * 0.86, -W - 1.4 * IN, -W, 0.9 * IN, H - 1.0 * IN, CI_RAW)   # valve chamber side
    for k in range(4 if lod == 0 else 0):                                         # valve-chamber cover studs
        vx = (-1.5 + k) * BLK["pitch"] * IN
        cyl_axis(mb, (vx, -W - 1.4 * IN, H / 2), (vx, -W - 1.6 * IN, H / 2), 0.2 * IN, 6, STL_MACH)
    cyl_axis(mb, (L, 0, H * 0.55), (L + 0.6 * IN, 0, H * 0.55), 1.6 * IN, seg(lod, 12), CI_RAW)   # timing boss
    mb.box(-cL, cL, -cW, cW, H, H + cH, CI_RAW)                                   # crankcase half
    z_f = H + cH + fH
    mb.box(-fL, fL, -fW, fW, H + cH, z_f, STL_MACH)                               # pan-rail flange, machined
    jr = BLK["journal_d"] / 2 * IN
    for bx in BLK["bearings"]:                                                    # babbitt seats
        mb.box(bx * IN - 0.8 * IN, bx * IN + 0.8 * IN, -jr - 0.35 * IN, jr + 0.35 * IN, z_f - 0.2 * IN, z_f + 0.02 * IN, BABBITT)
    if lod == 0:
        for sx in (-fL + 0.6 * IN, fL - 0.6 * IN):                                 # pan-rail bolt holes as studs
            for sy in (-fW + 0.5 * IN, fW - 0.5 * IN):
                vcyl(mb, sx, sy, z_f, z_f + 0.1 * IN, 0.2 * IN, 6, STL_MACH)
    crankshaft(mb, z_f + jr * 0.4, -fL - 0.8 * IN, fL + 0.3 * IN, lod)
    return mb


def rack_stock(lod):
    """prop.bg.rack_stock: open pipe-frame shelf rack, 8 x 2 ft, 6.5 ft high, four plank
    shelves loaded with rough castings and boxes of parts (R114 'open shelf rack of small
    parts', R118 cylinder blocks on pipe-frame racks; R002 stacked parts on shelves).
    Sizes estimated."""
    if lod == 2:
        return rack_stock_far()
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
    # Machinery pass 24 (QA round 12 R004: the pale stacks print dark): the flywheels were drawn in
    # shaft steel (metalness 1.0, lit only by probe and bake specular since light pass 22, D109).
    # They are the same finished part as the line's flywheels, which use mat.cast_iron_machined
    # (S319, build_magneto.py BODY), so they take that material here. Geometry and UV2 unchanged.
    FW_MAT = "mat.cast_iron_machined"
    mb = MB()
    L, D, H = 3.5, 0.875, 6.75
    n = seg(lod, 8)
    for x in (-L + 0.08, 0.0, L - 0.08):
        for y in (-D + 0.08, D - 0.08):
            vcyl(mb, x, y, 0, H, 0.07, n, PIPE)
    r = FW_OD_IN / 24.0
    # mach-wheels: the wheel sides at FW_SEG (was seg(lod, 18): 18 / 9 sides, and 6 for the lod2 stack), shaded
    # smooth (SMOOTH_DEG_OF). The background layer draws from lod1 up (world.ts updateCulling), so lod1 is the level
    # R004, W06 and W08 see; lod0 is the bake's source and the offline renders'.
    # mach-detail: the wheels are fw_unit (rim, recessed magnet band; the face on the top wheel of each stack) at the
    # unit's own pitch FW_PITCH (0.185 ft, was 0.21): each wheel rests on the pins of the one below.
    for z in (0.9, 3.0, 5.0):
        mb.box(-L, L, -D, D, z, z + 0.1, RAW)
        for k in range(4):
            x = -L + 0.85 + k * 1.75
            if lod == 2:
                vcyl(mb, x, 0, z + 0.1, z + 0.1 + 6 * FW_PITCH, r, FW_SEG[2], FW_MAT)
                continue
            for j in range(6):
                z0 = z + 0.1 + j * FW_PITCH
                # mach-detail: the finished flywheel magneto (fw_unit) in place of a 0.19 ft cylinder; the face only on
                # the top wheel of the stack (j 5), turned per stack so that the clamps do not line up rack-wide
                fw_unit(mb, x + (0.03 if j % 2 else -0.02), 0, z0, lod, top=(j == 5),
                        phase=math.radians((7.3 * (4 * round((z - 0.9) / 2.05) + k)) % 22.5), mat=FW_MAT)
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



# ---- motor-testing block (pass five) ----------------------------------------------------------
# S001 p.132 (leaf 155): "Each test-block consists of a Westinghouse direct-current shunt-wound motor,
# constant speed, showing 20 horse power at 230 volts, 73 amperes and 750 revolutions per minute,
# equipped with Weston instruments and supported on a stand adapted to take the motor and hold the
# transmission shaft in line with the motor-armature shaft." R033 (S001 p.130, leaf 153, spring 1914):
# the block with a motor in place: a round machine housing at the left end, two round dials one above
# the other on an upright at the left, the Model T motor at hip-to-chest height on a low stand, a
# sheet pan under it, a bent rod lever at the front. R080 (S147 p.19, post-B): rows of stands, "each
# driven by an electric motor". Drive is electric and direct, not by belt.
# Feet; estimates read against the two men in R033 (taken as about 5.7 ft) unless noted:
#   crank and armature axis 2.75 (the motor's pan bottom at about 2.1 ft, a man's upper thigh);
#   DC motor frame 2.0 dia x 2.0 long (a 20 hp, 750 rpm machine of the period; plate: the housing is
#   about as tall as the Model T motor beside it), on a cast pedestal; coupling 0.7 dia;
#   Model T motor: pan 3.6 long (block 21 in + transmission about 18 in + front cover), transmission
#   housing 1.36 dia (the 14.63 in flywheel inside, S311), block 1.75 x 0.8 x 0.92 with head 0.2;
#   stand: two rails 6.0 long at 2.05 ft on four legs; instrument board 0.7 x 1.45 with two dials
#   0.6 dia, top 5.55 ft (plate: dials at about head height); drip pan 3.8 x 1.8 at 1.0 ft.
TB = {"axis": 2.75, "dc_r": 1.0, "dc_x": (-3.0, -1.0), "pan_x": (-0.6, 3.0), "blk_x": (0.9, 2.65)}


def motor_test_block(lod):
    """mach.bg.motor_test_block: one motor-testing block with a Model T motor in place for running in
    (S001 p.132 text, R033 plate, see above). Origin on the floor below the stand centre; shafts along
    local X, the DC motor at -X, the attendant's side local -Y. Not belt-driven."""
    mb = MB()
    z = TB["axis"]
    n = seg(lod, 16)
    x0, x1 = TB["dc_x"]
    P_ = PIPE
    if lod == 2:
        return far_boxes([
            (-3.1, -0.9, -0.85, 0.85, 0, z + TB["dc_r"]),               # DC motor and pedestal
            (-0.6, 3.0, -0.75, 0.75, 0, z + 0.68),                       # stand, pan, transmission
            (0.9, 2.65, -0.55, 0.42, z + 0.68, z + 1.12, True),          # block and head
            (-2.3, -1.6, 0.05, 0.35, 0, 5.55),                           # instrument post and board
        ], CI_RAW)
    # Westinghouse DC motor: frame, end bells, feet on a cast pedestal, shaft to the coupling
    mb.box(x0 - 0.1, x1 + 0.1, -0.8, 0.8, 0.0, 0.35, CI_RAW)                          # base plate
    mb.box(x0 + 0.2, x1 - 0.2, -0.6, 0.6, 0.35, z - TB["dc_r"] + 0.25, CI_RAW)        # pedestal
    cyl_axis(mb, (x0 + 0.25, 0, z), (x1 - 0.25, 0, z), TB["dc_r"], n, CI_RAW)          # frame
    for xa, xb in ((x0, x0 + 0.25), (x1 - 0.25, x1)):                                  # end bells
        cyl_axis(mb, (xa, 0, z), (xb, 0, z), TB["dc_r"] * 0.78, n, CI_RAW)
    if lod == 0:
        for k in range(4):                                                             # frame bolts / lifting eye
            a = 2 * math.pi * (k + 0.5) / 4
            cyl_axis(mb, (x0 + 0.27, math.cos(a) * 0.9, z + math.sin(a) * 0.9), (x0 + 0.17, math.cos(a) * 0.9, z + math.sin(a) * 0.9), 0.05, 6, STL_MACH)
        mb.box(-2.05, -1.95, -0.08, 0.08, z + TB["dc_r"] - 0.02, z + TB["dc_r"] + 0.2, CI_RAW)
    cyl_axis(mb, (x1, 0, z), (-0.62, 0, z), 0.12, seg(lod, 10), STL_MACH)               # armature shaft
    cyl_axis(mb, (-0.9, 0, z), (-0.62, 0, z), 0.35, seg(lod, 14), STL_MACH)             # coupling
    # terminal box and conduit up to the instrument board (Weston instruments, S001 p.132)
    mb.box(-2.15, -1.85, 0.75, 1.0, z - 0.3, z + 0.1, CI_RAW)
    mb.beam((-2.0, 0.92, z + 0.1), (-2.0, 0.6, 4.2), 0.08, 0.08, P_)
    # instrument upright and board, two round dials one above the other (R033)
    mb.box(-2.05, -1.9, 0.15, 0.3, 0.0, 4.1, P_)                                       # upright
    mb.box(-2.35, -1.6, 0.18, 0.32, 4.1, 5.55, CI_RAW)                                  # board
    for dz in (4.5, 5.15):
        cyl_axis(mb, (-1.975, 0.18, dz), (-1.975, 0.06, dz), 0.3, seg(lod, 16), CI_RAW)  # dial case
        cyl_axis(mb, (-1.975, 0.06, dz), (-1.975, 0.05, dz), 0.25, seg(lod, 16), "mat.env.paint_white")  # dial face
        if lod == 0:
            mb.beam((-1.975, 0.04, dz), (-1.975 + 0.17, 0.04, dz + 0.1), 0.01, 0.01, CI_RAW)   # needle
    # stand: two rails on four legs, adapted to take the motor (S001 p.132)
    for y in (-0.55, 0.55):
        mb.box(-0.7, 3.1, y - 0.12, y + 0.12, 1.85, 2.05, CI_RAW)
        for x in (-0.55, 2.95):
            mb.box(x - 0.13, x + 0.13, y - 0.13, y + 0.13, 0.0, 1.85, CI_RAW)
    for x in (-0.55, 2.95):
        mb.box(x - 0.1, x + 0.1, -0.55, 0.55, 0.3, 0.45, CI_RAW)                       # tie at the feet
    # drip pan under the motor (R033 lower: a sheet pan)
    pz, t = 1.0, 0.03
    mb.box(-0.6, 3.0, -0.9, 0.9, pz, pz + t, SHEET)
    for (a0, a1, b0, b1) in ((-0.6, 3.0, -0.9, -0.9 + t), (-0.6, 3.0, 0.9 - t, 0.9), (-0.6, -0.6 + t, -0.9, 0.9), (3.0 - t, 3.0, -0.9, 0.9)):
        mb.box(a0, a1, b0, b1, pz, pz + 0.25, SHEET)
    # --- the Model T motor in place ---------------------------------------------------------
    px0, px1 = TB["pan_x"]
    mb.box(px0 + 0.3, px1 - 0.2, -0.45, 0.45, 2.1, z, SHEET)                           # crankcase pan
    mb.box(px0 + 0.2, px1 - 0.1, -0.58, 0.58, z - 0.05, z, SHEET)                       # pan flange on the rails' feet
    for y in (-0.55, 0.55):                                                            # motor feet on the rails
        mb.box(1.0, 1.3, y - 0.1, y + 0.1, 2.05, z - 0.05, CI_RAW)
    cyl_axis(mb, (px0, 0, z), (0.9, 0, z), 0.68, seg(lod, 18), CI_RAW)                  # flywheel and transmission housing
    if lod < 2:
        cyl_axis(mb, (0.3, 0, z + 0.6), (0.8, 0, z + 0.6), 0.25, seg(lod, 10), CI_RAW)  # transmission cover boss
    bx0, bx1 = TB["blk_x"]
    mb.box(bx0, bx1, -0.4, 0.4, z, z + 0.92, CI_RAW)                                   # cylinder block
    mb.box(bx0 + 0.15, bx1 - 0.15, -0.53, -0.4, z + 0.1, z + 0.75, CI_RAW)              # valve chamber
    mb.box(bx0 - 0.02, bx1 + 0.02, -0.42, 0.42, z + 0.92, z + 1.12, CI_RAW)             # cylinder head
    cyl_axis(mb, (bx1 - 0.3, 0, z + 1.12), (bx1 - 0.3, 0, z + 1.3), 0.13, seg(lod, 10), CI_RAW)   # water outlet
    mb.beam((bx0 + 0.1, -0.55, z + 0.55), (bx1 - 0.1, -0.55, z + 0.55), 0.14, 0.2, CI_RAW)       # manifolds
    cyl_axis(mb, (bx1, 0, z + 0.2), (px1, 0, z + 0.2), 0.42, seg(lod, 14), CI_RAW)       # timing gear cover
    if lod == 0:
        for k in range(8):                                                             # head bolts
            hx = bx0 + 0.15 + k * (bx1 - bx0 - 0.3) / 7
            for hy in (-0.3, 0.3):
                vcyl(mb, hx, hy, z + 1.12, z + 1.16, 0.035, 6, STL_MACH)
    # the tester's lever at the front (R033: a bent rod rising from the stand)
    mb.beam((0.2, -0.75, 1.2), (0.0, -0.95, 3.4), 0.07, 0.07, P_, up=(0, 1, 0))
    mb.beam((0.0, -0.95, 3.4), (-0.4, -0.95, 3.55), 0.07, 0.07, P_)
    return mb


# ---- work in progress at the men's hands (pass four, men audit 2026-12-10, D021 item 3) -------
# Each piece is placed by world/tools/make_background.ts at the work point of the man's clip
# (tool tip or fingers, measured from the shipped clips), on the bench, line or machine table.
# Origin: the work point on the supporting surface; the man stands on the local +Y side.

def wip_piston_rod(lod):
    """prop.bg.wip.piston_rod: a Model T piston-and-rod assembly lying on the bench as it is put
    together (S001 pp.106-109: pin through rod and piston, pinch screw turned in with the brace and
    tightened with the open wrench; R110 front man at a rod with a wrench; R111, R112). The piston
    lies on its skirt, crown towards the man (+Y), the pin vertical so a brass bush end is on top at
    the origin (the work point of the brace and wrench clips); the rod runs away from the man to its
    big end on the bench. Top 0.31 ft (0.095 m) above the bench, as in pass four. Machined gray-iron
    piston, forged rod, machined pin and bolts, brass bushes and liners, babbitted big end."""
    mb = MB()
    R, L = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    base = (0.0, -(L - P["pin_t"] * IN), R)             # skirt bottom, so that the pin axis passes the origin
    piston(mb, base, (0, 1, 0), lod, pin_dir=(0, 0, 1))
    S = Vector((0.0, 0.0, R))
    Bc = Vector((0.0, -P["rod_cc"] * IN * 0.99, P["big_w"] / 2 * IN))
    conrod(mb, S, Bc, (0, 0, 1), lod)
    return mb


# Machinery pass 6 (QA round 07 N9 item 7, N12 machinery item 2: "benches sparse in R110 to R112, the
# plates are packed"): a block of assemblies stood close together, placed by make_background.ts on the
# piston benches beside the rows that bench_flat carries (bench_flat itself is not changed: its .glb hash
# is part of the background bake).
# Machinery pass 7 (QA round 08 N4: "identical dark cylinders on a thin stick with a small block on top,
# set out in a regular grid; they read as chess rooks"): rebuilt from the plates. R110 (S001 p.105, lower
# half of the page image): along the bench centre the assemblies stand on their crowns in a tight,
# irregular cluster with the rods up and leaning every way, the big ends showing as open eyes at the top;
# others lie on their sides. R112 (S001 p.107 lower): assemblies lying in groups among loose parts. Not
# on a grid; no two leans alike.
GROUP = {"standing": [(-0.88, -0.2), (-0.52, -0.2), (-0.16, -0.2), (-0.70, 0.2), (-0.34, 0.2), (0.02, 0.2)],
         "jitter": 0.02, "lying_x": 0.38, "pins": 2, "lean": (3.0, 24.0), "x": (-1.05, 0.2), "seed": 110}
# standing: two staggered rows 0.36 ft along and 0.4 ft across (the 3.75 in piston, S001 p.18, with a
# hair between: skirts nearly touching, R110), jittered; lean 3-24 deg: rods resting against one another
# in R110 (estimate); the two lying assemblies across the bench at the +X end, rods swung out flat
# along the bench; all positions estimates. Group within |x| <= 1.1 ft, |y| <= 0.38 ft (the bench rows'
# pistons start at |y| 0.39 ft, bench_flat).


def _group_rod(mb, pc, d, e, n=6):
    """Rod of a group assembly: forged shank and an open big-end eye (R110: the big ends show as
    rings at the top of the standing rods), pin axis e, rod direction d from the pin centre pc."""
    Bc = pc + d * P["rod_cc"] * IN
    bro, bri, bw = P["big_ro"] * IN, P["big_bore"] / 2 * IN, P["big_w"] * IN
    tube(mb, Bc - e * bw / 2, Bc + e * bw / 2, bro, bri, n, FORGED)
    mb.beam(pc + d * (P["small_ro"] - 0.05) * IN, Bc - d * (bro - 0.03 * IN), P["shank_w"] * IN, P["shank_h"] * IN,
            FORGED, up=tuple(e))
    return Bc


def wip_piston_rod_block(lod):
    """prop.bg.wip.piston_rod_block (pass 11): a packed, irregular cluster of piston-and-rod assemblies
    standing on their crowns with the rods up, leaning every way, as R110 shows them along the bench
    centre (S001 p.105): rows of unequal length, staggered and jittered, gaps where an assembly has been
    taken, two lying across the ends and loose pins. Replaces the pass-7 group of six (kept below as
    wip_piston_rod_block_p7). Origin: the bench top under the cluster centre; within about 2.3 x 1.0 ft.
    lod0 = lod1 (the background layer never draws lod0); lod2 two boxes."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    top = P["pin_t"] * IN + P["rod_cc"] * IN + P["big_ro"] * IN
    if lod == 2:
        mb = MB()
        mb.box(-1.1, 1.1, -0.42, 0.42, 0.0, PL * 0.9, CI_MACH, skip=("-z",))
        mb.box(-0.95, 0.95, -0.3, 0.3, PL * 0.9, top * 0.9, CI_MACH)
        return mb
    mb = MB()
    rng = random.Random(1105)
    pitch = 2 * R + 0.02                               # skirts almost touching (R110)
    for row, yr in enumerate((-0.29, 0.0, 0.29)):
        n = (5, 6, 4)[row]
        x0 = -0.5 * (n - 1) * pitch + (0.09 if row == 1 else -0.05)
        for k in range(n):
            if rng.random() < 0.14:                   # a gap where one has been taken off
                continue
            _pr_standing(mb, x0 + k * pitch + rng.uniform(-0.03, 0.03), yr + rng.uniform(-0.035, 0.035), 0.0, rng)
    for sg in (-1, 1):                                # one lying across each end, rod swung out
        psi = math.radians((90 if sg > 0 else -90) + rng.uniform(-25, 25))
        _pr_lying(mb, Vector((sg * (1.05 + rng.uniform(0.0, 0.08)), rng.uniform(-0.15, 0.15), 0.0)), psi,
                  rng.uniform(-50, 50), rng)
    for k in range(3):
        _pin(mb, Vector((rng.uniform(-1.0, 1.0), 0.43 if k % 2 else -0.43, 0.0)), rng.uniform(0, math.pi))
    return mb


# ---- Machinery pass 11: bench and floor loads (QA round 10 N9, machinery item 1; D063 item 3) ----------
# R110 (S001 p.105): the bench top packed along its centre with assemblies standing and lying, others in
# heaps; R111 (S001 p.107 upper): a pale open box on the bench, parts and assemblies crowding the top;
# R112 (S001 p.107 lower): at the near end a jumble of pistons with their rods among loose parts, heaps of
# unequal height. Pieces: the Model T piston (3.75 in, S001 p.18) and rod (drop forging, capped and
# babbitted, S001 p.197; rods "come to the bench by themselves", S001 p.106), dimensions as the P table
# (estimates where marked there). How they lie, how many and where: estimates read in those plates.
# Eight-sided pistons and eight-sided eyes keep an assembly near 110 triangles (six-sided eyes read as hex nuts on
# sticks in the first after render).
PR_N, PR_EN = 8, 8


def _pr_standing(mb, x, y, z0, rng, lean=(3.0, 26.0)):
    """An assembly standing on its crown at (x, y, z0) with the rod up, leaning about its pin."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    revolve(mb, (x, y, z0 + PL), (0, 0, -1), [(0, 0), (R, 0), (R, PL), (0, PL)], PR_N, CI_MACH)
    yaw = rng.uniform(0, 2 * math.pi)
    e = Vector((math.cos(yaw), math.sin(yaw), 0.0))
    q = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
    ln = math.radians(rng.uniform(*lean)) * rng.choice((-1, 1))
    _group_rod(mb, Vector((x, y, z0 + P["pin_t"] * IN)), Vector((0, 0, 1)) * math.cos(ln) + q * math.sin(ln), e, PR_EN)


def _pr_lying(mb, c, psi, swing_deg, rng):
    """An assembly lying on its side: piston axis horizontal at heading psi (skirt to crown), skirt
    centre-line through c (plan), resting on z = c.z; the rod swung `swing_deg` off the piston axis
    in plan and sloping down to rest its big end on the same surface. Pin vertical."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    a = Vector((math.cos(psi), math.sin(psi), 0.0))
    cz = Vector((c.x, c.y, c.z + R))
    base = cz - a * PL / 2
    revolve(mb, tuple(base), tuple(a), [(0, 0), (R, 0), (R, PL), (0, PL)], PR_N, CI_MACH)
    pc = base + a * (PL - P["pin_t"] * IN)
    sw = math.radians(swing_deg)
    h = Vector((-a.x * math.cos(sw) + a.y * math.sin(sw), -a.y * math.cos(sw) - a.x * math.sin(sw), 0.0))
    drop = (R - P["big_w"] / 2 * IN) / (P["rod_cc"] * IN)
    d = (h + Vector((0, 0, -drop))).normalized()
    _group_rod(mb, pc, d, Vector((0, 0, 1)), PR_EN)


def _loose_rod(mb, S, d, e=Vector((0, 0, 1))):
    """A connecting rod on its own (no piston): both eyes, the shank, the cap bosses (S001 p.197)."""
    sro, sw = P["small_ro"] * IN, P["small_w"] * IN
    tube(mb, S - e * sw / 2, S + e * sw / 2, sro, P["pin_d"] / 2 * IN, PR_EN, FORGED)
    Bc = _group_rod(mb, S, d, e, PR_EN)
    p = d.cross(e).normalized()
    mb.beam(Bc - p * (P["big_ro"] + 0.3) * IN, Bc + p * (P["big_ro"] + 0.3) * IN, 0.7 * IN, P["big_w"] * 0.9 * IN, FORGED, up=tuple(e))
    return Bc


def _pin(mb, c, ang):
    """A loose piston pin lying on the surface at c (S001 p.106: the pins come with the pistons)."""
    r = P["pin_d"] / 2 * IN
    h = Vector((math.cos(ang), math.sin(ang), 0.0)) * 1.3 * IN
    cc = Vector((c.x, c.y, c.z + r))
    cyl_axis(mb, cc - h, cc + h, r, 6, CI_MACH)


def _wrench(mb, c, ang):
    """Open-end wrench lying flat (S001 pp.106-109: the pinch screw tightened with the open wrench);
    7 in long, estimate. Drawn in the forging material (one draw call less)."""
    u = Vector((math.cos(ang), math.sin(ang), 0.0))
    v = Vector((-u.y, u.x, 0.0))
    t = 0.022
    c = Vector((c.x, c.y, c.z + t / 2))
    mb.beam(c - u * 0.26, c + u * 0.2, 0.055, t, FORGED, up=(0, 0, 1))
    for sg in (-1, 1):                                       # the two jaws of the open end
        mb.beam(c + u * 0.2 + v * sg * 0.035, c + u * 0.29 + v * sg * 0.04, 0.03, t, FORGED, up=(0, 0, 1))


def _brace(mb, c, ang):
    """Bit brace lying on its side (S001 p.106: the pinch screw turned in with the brace), 0.36 m overall
    with an 8 in sweep as prop.tool.brace (D046 item 1); bent bar of 0.04 ft, head and chuck as short
    bars. Forging material."""
    u = Vector((math.cos(ang), math.sin(ang), 0.0))
    v = Vector((-u.y, u.x, 0.0))
    z = Vector((0, 0, 0.025))
    o = Vector((c.x, c.y, c.z)) + z
    pts = [o, o + u * 0.3, o + u * 0.3 + v * 0.33, o + u * 0.75 + v * 0.33, o + u * 0.75, o + u * 1.18]
    for a, b in zip(pts[:-1], pts[1:]):
        mb.beam(a, b, 0.04, 0.04, FORGED, up=(0, 0, 1))
    mb.beam(o - u * 0.12, o + u * 0.02, 0.13, 0.05, FORGED, up=(0, 0, 1))       # head
    mb.beam(o + u * 1.0, o + u * 1.18, 0.07, 0.07, FORGED, up=(0, 0, 1))        # chuck


def wip_pr_pile(lod):
    """prop.bg.wip.pr_pile: a pile of piston-and-rod assemblies lying every way in two layers of unequal
    height, loose rods and pins among them and a brace left on top (R112 near end, R110: assemblies
    lying among the standing ones). Origin: the surface under the pile centre; within about
    2.0 x 1.0 ft, top about 0.45 ft. lod2 two boxes."""
    R = P["piston_d"] / 2 * IN
    if lod == 2:
        mb = MB()
        mb.box(-0.95, 0.95, -0.45, 0.45, 0.0, 2 * R, CI_MACH, skip=("-z",))
        mb.box(-0.5, 0.45, -0.28, 0.28, 2 * R, 4 * R * 0.95, CI_MACH)
        return mb
    mb = MB()
    rng = random.Random(1121)
    # first layer: seven lying in a loose band along the pile, headings spread
    for k in range(7):
        x = -0.85 + k * 0.28 + rng.uniform(-0.05, 0.05)
        y = rng.uniform(-0.3, 0.3)
        psi = math.radians(rng.choice((90, -90, 0, 180)) + rng.uniform(-35, 35))
        _pr_lying(mb, Vector((x, y, 0.0)), psi, rng.uniform(-55, 55), rng)
    # second layer: three resting on the first, across it (the pile stands higher in its middle)
    for k in range(3):
        psi = math.radians(rng.uniform(0, 360))
        _pr_lying(mb, Vector((-0.4 + k * 0.38 + rng.uniform(-0.06, 0.06), rng.uniform(-0.15, 0.15), 2 * R * 0.85)),
                  psi, rng.uniform(-40, 40), rng)
    for k in range(2):                                     # loose rods at the edge of the pile
        ang = rng.uniform(-0.6, 0.6) + (math.pi if k else 0.0)
        S = Vector((rng.uniform(-0.6, 0.6), (0.42 if k else -0.42) + rng.uniform(-0.04, 0.04), P["small_w"] / 2 * IN))
        _loose_rod(mb, S, Vector((math.cos(ang), math.sin(ang), 0.0)))
    for k in range(3):
        _pin(mb, Vector((rng.uniform(-0.9, 0.9), rng.uniform(-0.45, 0.45), 0.0)), rng.uniform(0, math.pi))
    _brace(mb, Vector((-0.55, -0.05, 4 * R * 0.85)), math.radians(rng.uniform(-20, 20)))
    return mb


def wip_rod_heap(lod):
    """prop.bg.wip.rod_heap: connecting rods as they come to the bench by themselves (S001 p.106), a
    tangle of nine lying every way, some resting across others, two pistons and an open wrench among
    them; on the bench tops, on the low shelves and on the floor against the bench legs (R112: loose
    parts at the near end; R110: rods lying on the bench). Origin: the surface under the heap centre;
    within about 1.6 x 1.0 ft. lod2 one box."""
    if lod == 2:
        mb = MB()
        mb.box(-0.75, 0.75, -0.45, 0.45, 0.0, 0.17, CI_MACH, skip=("-z",))
        return mb
    mb = MB()
    rng = random.Random(1131)
    flat_z = P["big_w"] / 2 * IN
    ends = []
    for k in range(6):                                       # first layer, mostly along the heap
        ang = math.radians(rng.uniform(-35, 35) + (180 if rng.random() < 0.5 else 0))
        d = Vector((math.cos(ang), math.sin(ang), 0.0))
        S = Vector((rng.uniform(-0.45, 0.45), rng.uniform(-0.38, 0.38), flat_z)) - d * 0.3
        ends.append(_loose_rod(mb, S, d))
    for k in range(3):                                       # second layer, small end propped on a rod below
        ang = math.radians(rng.uniform(0, 360))
        d = Vector((math.cos(ang), math.sin(ang), 0.0))
        S = Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.3, 0.3), flat_z * 2.6))
        d = (d + Vector((0, 0, -0.12))).normalized()
        _loose_rod(mb, S, d)
    for k in range(2):
        psi = math.radians(rng.uniform(0, 360))
        _pr_lying(mb, Vector(((-0.55 if k else 0.5) + rng.uniform(-0.05, 0.05), rng.uniform(-0.3, 0.3), 0.0)), psi,
                  rng.uniform(-60, 60), rng)
    _wrench(mb, Vector((rng.uniform(-0.3, 0.3), 0.42, 0.0)), math.radians(rng.uniform(-30, 30)))
    for k in range(2):
        _pin(mb, Vector((rng.uniform(-0.7, 0.7), rng.uniform(-0.45, 0.45), 0.0)), rng.uniform(0, math.pi))
    return mb


TOTE = {"L": 2.01, "W": 1.333, "H": 0.667, "t": 0.06}   # as prop.box.tote (assets/manifest.json bbox), so the two stack


def tote_assemblies(lod):
    """prop.bg.tote_assemblies: a wooden tote box of finished piston-and-rod assemblies standing on their
    crowns, rods up and leaning (finished work at the bench end, waiting for the motor-assembling line,
    S001 p.105: "no rejections from the motor-assembling line"; R109 and R114: boxes of parts on the floor
    of the motor-assembling department). Box as prop.box.tote (outer 2.01 x 1.33 x 0.67 ft) so it stacks
    on one; count (eleven, with gaps) and leans estimates. Origin: floor contact centre."""
    L, W, H, t = TOTE["L"] / 2, TOTE["W"] / 2, TOTE["H"], TOTE["t"]
    mb = MB()
    if lod == 2:
        mb.box(-L, L, -W, W, 0.0, H, RAW, skip=("-z",))
        mb.box(-L + 0.15, L - 0.15, -W + 0.15, W - 0.15, H, H + 0.3, CI_MACH, skip=("-z",))
        return mb
    mb.box(-L, L, -W, W, 0.0, t, RAW)                                       # bottom
    mb.box(-L, L, -W, -W + t, t, H, RAW)
    mb.box(-L, L, W - t, W, t, H, RAW)
    mb.box(-L, -L + t, -W + t, W - t, t, H, RAW)
    mb.box(L - t, L, -W + t, W - t, t, H, RAW)
    rng = random.Random(1141)
    R = P["piston_d"] / 2 * IN
    pitch = 2 * R + 0.03
    for j in range(3):
        for k in range(5):
            if rng.random() < 0.27:
                continue
            x = -2 * pitch + k * pitch + rng.uniform(-0.03, 0.03)
            y = (j - 1) * (pitch + 0.04) + rng.uniform(-0.03, 0.03)
            _pr_standing(mb, x, y, t, rng, lean=(4.0, 20.0))
    return mb


# Machinery pass 12 (D067 item 6, hist_r11 section 2): the north bench of R111/R112 gets the two pieces the
# captions and S001 pp.105-109 name and the bench asset does not carry: the inspector's four shelves and the
# work-slide along the bench.
# Machinery pass 13 (R110 follow-up): the slide's section narrowed from a 9-in channel to an inclined sheet-iron
# trough just wider than a piston (S001 p.110 OCR: "gravity work-slides, usually inclined sheet-iron troughs";
# p.109: "The slide is used for the completed assembly only, and delivers the completed assemblies clear in front
# of the inspector"; R110: a narrow pale bar along the bench). w = inside width 4.5 in (piston 3.75 in, S001 p.18,
# + 3/4 in play, estimate); lips 2 in (estimate); the iron bright-worn by the sliding work (STL_MACH).
SLIDE = {"L": 8.0, "w": (P["piston_d"] + 0.75) * IN, "lip": 2.0 * IN, "z_lo": 0.82, "z_hi": 0.98, "t": 0.03}
SHELVES = {"W": 2.0, "D": 1.2, "z": (1.5, 2.5, 3.5, 4.5), "H": 4.75}


def work_slide(lod):
    """prop.bg.work_slide: the work-slide of the new-style piston-and-rod bench (S001 p.105, OCR: "placing a
    short work-slide lengthwise of the assembling bench"; p.108: "Bench provided with slide, 3 men on each side
    of bench and inspector at one end"; p.110: work-slides are "usually inclined sheet-iron troughs"; p.109: it
    carries the completed assemblies only, to the inspector). R112 (S001 p.107 lower): its near part reads level
    at about 0.7-0.9 ft above the bench top, parallel to the bench (hist_r11 section 2, machinery pass 12); R110
    (S001 p.105): a narrow pale bar along the bench (machinery pass 13: the pass-12 9-in channel read as a broad
    grey slab). Form: a sheet-iron trough 4.5 in wide inside (a piston and 3/4 in play) with 2-in sides, worn
    bright, 8 ft long, falling 2 in towards the inspector's end (local -X), on three pipe posts standing on the
    bench top; completed assemblies lying in it end to end, rods along the trough. Width, sides, length, fall and
    posts are estimates. Origin: bench top under the slide's middle. lod2 one slab."""
    L, w, lip, t = SLIDE["L"] / 2, SLIDE["w"] / 2, SLIDE["lip"], SLIDE["t"]
    zl, zh = SLIDE["z_lo"], SLIDE["z_hi"]
    mb = MB()
    if lod == 2:
        mb.beam(Vector((-L, 0, zl)), Vector((L, 0, zh)), w * 2 + 2 * t, lip, STL_MACH, up=(0, 0, 1))
        return mb
    a, b = Vector((-L, 0, zl)), Vector((L, 0, zh))
    mb.beam(a, b, w * 2 + 2 * t, t, STL_MACH, up=(0, 0, 1))                    # bottom of the trough
    for sg in (-1, 1):                                                         # the two sides
        mb.beam(a + Vector((0, sg * (w + t / 2), lip / 2)), b + Vector((0, sg * (w + t / 2), lip / 2)), t, lip, STL_MACH, up=(0, 0, 1))
    n = 6 if lod == 0 else 4
    for x in (-L + 0.4, 0.0, L - 0.4):                                         # posts on the bench top
        z = zl + (zh - zl) * (x + L) / (2 * L)
        vcyl(mb, x, 0.0, 0.0, z - t / 2, 0.045, n, PIPE)
        if lod == 0:
            mb.box(x - 0.12, x + 0.12, -0.12, 0.12, 0.0, 0.02, PIPE)              # foot flange
    xs = (-L + 0.5, -L + 1.6, -0.9, 0.3, 1.5, L - 1.2)                          # assemblies on their way to the inspector
    if lod == 0:
        rng = random.Random(1301)
        for x in xs:
            z = zl + (zh - zl) * (x + L) / (2 * L) + t / 2
            _pr_lying(mb, Vector((x, 0.0, z)), math.radians(rng.choice((0, 180)) + rng.uniform(-4, 4)), rng.uniform(-6, 6), rng)
    else:
        R = P["piston_d"] / 2 * IN
        for x in xs:                                                           # lod1: the pistons as six-sided drums
            z = zl + (zh - zl) * (x + L) / (2 * L) + t / 2
            cyl_axis(mb, (x - 0.17, 0, z + R), (x + 0.17, 0, z + R), R, 6, CI_MACH)
    return mb


def sort_shelves(lod):
    """prop.bg.sort_shelves: the inspector's four shelves at one end of the piston-and-rod bench (S001 p.105,
    OCR: "After inspection, the inspector places the assemblies on one or another of four shelves, according to
    center marks on the piston head"; S001 p.107 lower caption: "Showing four assembling shelves at the left";
    R112 x 0-10 %, y 40-45 %: a shelf edge at about 4.5 ft). Form estimated: open pipe-frame stand 2.0 ft wide
    (local X) and 1.2 ft deep, four sheet-steel shelves with lips at 1.5, 2.5, 3.5 and 4.5 ft, each with a row
    or two of assemblies standing on their crowns (a few gaps, seeded). The inspector stands on local -Y.
    Origin: floor point below the stand centre. lod2 boxes."""
    W, D, H = SHELVES["W"] / 2, SHELVES["D"] / 2, SHELVES["H"]
    mb = MB()
    if lod == 2:
        for z in SHELVES["z"]:
            mb.box(-W, W, -D, D, z, z + 0.04, SHEET)
            mb.box(-W + 0.1, W - 0.1, -D + 0.15, D - 0.15, z + 0.04, z + 0.42, CI_MACH)
        mb.box(-W, -W + 0.08, -D, D, 0.0, H, PIPE)
        mb.box(W - 0.08, W, -D, D, 0.0, H, PIPE)
        return mb
    n = 6 if lod == 0 else 4
    for x in (-W + 0.05, W - 0.05):
        for y in (-D + 0.05, D - 0.05):
            vcyl(mb, x, y, 0.0, H, 0.05, n, PIPE)
    rng = random.Random(1211)
    R = P["piston_d"] / 2 * IN
    pitch = 2 * R + 0.05
    for i, z in enumerate(SHELVES["z"]):
        mb.box(-W, W, -D, D, z, z + 0.04, SHEET)
        mb.box(-W, W, -D, -D + 0.03, z + 0.04, z + 0.12, SHEET)               # front lip
        if lod == 1:
            mb.box(-W + 0.1, W - 0.1, -D + 0.2, D - 0.2, z + 0.04, z + 0.36, CI_MACH)
            continue
        rows = 2 if i < 3 else 1                                              # the top shelf half filled
        for j in range(rows):
            for k in range(int((2 * W - 0.2) / pitch)):
                if rng.random() < 0.22:
                    continue
                x = -W + 0.1 + R + k * pitch + rng.uniform(-0.02, 0.02)
                y = -D + 0.3 + j * (pitch + 0.08) + rng.uniform(-0.02, 0.02)
                _pr_standing_shelf(mb, x, y, z + 0.04, rng, lean=(2.0, 8.0))
    return mb


def _pr_standing_shelf(mb, x, y, z0, rng, lean=(2.0, 8.0)):
    """Rebake queue item mach-clutter fix 1 (D219 option a): the sort shelves' assemblies at lod0 are seen 3 ft from the
    R110 lens, where the 8-sided group stand-ins (PR_N, PR_EN) read as octagonal pedestals and the open big-end ring as
    an oversized eye (docs/qa/dev_mach_clutter.md). Here: a 16-sided solid piston, and a rod with 12-sided eyes, its
    shank and the two cap bosses either side of the big end (S001 p.197: big end capped, cap on two bolts), no bolts,
    liners or babbitt (lightmap islands: UV2 must pass at LM_PX 128). Sizes as P. Lean 2-8 deg (estimate)."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    revolve(mb, (x, y, z0 + PL), (0, 0, -1), [(0, 0), (R, 0), (R, PL), (0, PL)], 16, CI_MACH)
    yaw = rng.uniform(0, 2 * math.pi)
    e = Vector((math.cos(yaw), math.sin(yaw), 0.0))           # pin axis
    q = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
    ln = math.radians(rng.uniform(*lean)) * rng.choice((-1, 1))
    d = Vector((0, 0, 1)) * math.cos(ln) + q * math.sin(ln)
    S = Vector((x, y, z0 + P["pin_t"] * IN))
    Bc = S + d * P["rod_cc"] * IN
    sro, sw = P["small_ro"] * IN, P["small_w"] * IN
    bro, bri, bw = P["big_ro"] * IN, P["big_bore"] / 2 * IN, P["big_w"] * IN
    tube(mb, S - e * sw / 2, S + e * sw / 2, sro, P["pin_d"] / 2 * IN, 12, FORGED)
    tube(mb, Bc - e * bw / 2, Bc + e * bw / 2, bro, bri, 12, FORGED)
    mb.beam(S + d * (sro - 0.05 * IN), Bc - d * (bro - 0.03 * IN), P["shank_w"] * IN, P["shank_h"] * IN, FORGED, up=tuple(e))
    p = d.cross(e).normalized()
    for sg in (-1, 1):                                          # cap bolt bosses
        c = Bc + p * sg * (bro + 0.12 * IN)
        mb.beam(c - d * 0.42 * IN, c + d * 0.42 * IN, 0.34 * IN, bw * 0.9, FORGED, up=tuple(e))



# ---- machinery pass 13: R108 cloths, R002 line end ------------------------------------------------------------
CLOTH = {"W": 1.5, "drop": (1.05, 0.8, 1.2), "inside": 0.35, "t": 0.02}
RAG = "mat.cloth_rag"
# machinery pass 26: the draped shape (ft; estimates): roll radius over the edge, cloth thickness (a folded rag,
# two layers) and at the roll, the hang's pull towards the hem, outward flare, broad wrinkles (depth, spacing)
RAG_SHAPE = {"inside": 0.35, "drop": 1.0, "roll_r": 0.045, "thick": 0.02, "thick_roll": 0.045, "pull": 0.12,
             "flare": 0.05, "wrinkle": 0.07, "wrinkle_l": 0.5}
WHEEL = {"D": 2.9, "face": 0.45, "arms": 6, "hub_r": 0.32, "hub_L": 0.6}
STANCHION = {"r": 1.9 / 24, "H": 10.0}


def cloth_draped(lod):
    """prop.bg.cloth_draped: a white cloth or garment draped over an edge (R108, S001 p.19: "white cloths or
    garments draped over its edge at mid-right and at the right edge", hist_r11 section 1 and item 7). Origin: the
    top of the edge it hangs on; the cloth lies over the top towards local +Y and falls down the outside (local -Y).
    Machinery pass 25 (D123 ruling 3): mat.cloth_rag, a soiled white cloth (alias of the hung sheets' canvas slot,
    library.json); the cloth itself is not identified.
    Machinery pass 26 (D129 item 2: a flat hanging block in both versions): one continuous cloth instead of three
    boxes, built as a thin closed shell on a grid (x across, u along the drape: lying part, roll over the edge,
    hanging part), smooth-shaded (SMOOTH). Shape (every value an estimate, CLOTH and RAG_SHAPE): about 1.5 ft
    wide, the lying part 0.3-0.4 ft with a ragged inner end; a rounded roll over the edge, thicker than the cloth
    (a rag bunches where it bends); the hanging part pulled in towards the hem (sag), flaring out a little, with
    three broad wrinkles that open towards the hem and an uneven hem 0.8-1.2 ft down, one corner hanging lowest;
    the side edges wander. Wrinkles bulge outward only (local -Y), clear of the trough wall at Y 0. lod0 8 x 11
    cells, lod1 4 x 6, lod2 2 x 3 (same shell, coarser)."""
    W = CLOTH["W"]
    S = RAG_SHAPE
    nx, nt, nw, nh = {0: (8, 2, 3, 6), 1: (4, 1, 2, 3), 2: (2, 1, 1, 1)}[lod]
    nu = nt + nw + nh
    r, th0, th1 = S["roll_r"], S["thick"], S["thick_roll"]

    def frame(i, j):
        """Mid-surface point, its normal (outward of the drape, i.e. up on the top, -Y on the hang) and thickness."""
        a = i / nx
        x = -W / 2 + W * a
        if j <= nt:                     # lying part, inner end ragged
            ins = S["inside"] * (1 + 0.12 * math.sin(5.1 * a + 0.4) + 0.08 * math.sin(11.3 * a))
            f = 1 - j / nt
            y = 0.0 + ins * f
            z = r + 0.012 * math.sin(3.0 * x + 1.3) * f
            return Vector((x + 0.03 * math.sin(4 * a) * f, y, z)), Vector((0, 0, 1)), th0 + (th1 - th0) * (1 - f) ** 2
        if j <= nt + nw:                # roll over the edge: quarter circle of radius r round (0, 0)
            q = (j - nt) / nw
            ang = math.pi / 2 + q * math.pi / 2
            n = Vector((0, math.cos(ang), math.sin(ang)))
            return Vector((x, 0, 0)) + n * r, n, th1
        sdep = (j - nt - nw) / nh       # hanging part: 0 at the roll, 1 at the hem
        drop = S["drop"] + 0.13 * math.sin(2.3 * x + 1.0) + 0.12 * (x / W) * 2 + 0.035 * math.sin(7.7 * x + 0.3)
        pull = 1 - S["pull"] * sdep ** 1.3                                      # sag: drawn in towards the hem
        wob = 0.03 * sdep * math.sin(6.0 * sdep + (2.0 if a > 0.5 else 0.7)) * (1 if a in (0.0, 1.0) else 0.3)
        xx = x * pull + wob
        wr = S["wrinkle"] * (0.5 + 0.5 * math.cos(2 * math.pi * (xx / S["wrinkle_l"]) + 0.6)) * sdep ** 0.8
        y = -r - S["flare"] * sdep ** 1.2 - wr
        z = -drop * sdep
        return Vector((xx, y, z)), Vector((0, -1, 0)), th1 + (th0 - th1) * min(1.0, sdep * 4)

    P = [[frame(i, j) for j in range(nu + 1)] for i in range(nx + 1)]
    outer = [[p + n * t / 2 for (p, n, t) in col] for col in P]
    inner = [[p - n * t / 2 for (p, n, t) in col] for col in P]
    mb = MB()
    for i in range(nx):
        for j in range(nu):
            mb.face([outer[i][j], outer[i + 1][j], outer[i + 1][j + 1], outer[i][j + 1]], RAG)
            mb.face([inner[i][j + 1], inner[i + 1][j + 1], inner[i + 1][j], inner[i][j]], RAG)
    for j in range(nu):                 # side edges
        mb.face([inner[0][j], outer[0][j], outer[0][j + 1], inner[0][j + 1]], RAG)
        mb.face([outer[nx][j], inner[nx][j], inner[nx][j + 1], outer[nx][j + 1]], RAG)
    for i in range(nx):                 # inner end on the top and the hem
        mb.face([inner[i][0], inner[i + 1][0], outer[i + 1][0], outer[i][0]], RAG)
        mb.face([outer[i][nu], outer[i + 1][nu], inner[i + 1][nu], inner[i][nu]], RAG)
    if BE.signed_volume(mb) < 0:        # one winding for the whole shell, outward
        mb.f = [(ix[::-1], m) for ix, m in mb.f]
    return mb


def wheel_spoked(lod):
    """prop.bg.wheel_spoked: a large spoked wheel standing on edge (R002, S001 p.109: "a large wheel standing on
    edge at the right edge", hist_r11 section 2 and item 5; a rim, arms and a hub read on the plate). Identity not
    known; drawn as a cast-iron belt pulley of the shop's kind, 2.9 ft across (its height on the plate with the
    R002 camera file, estimate), 5.4-in face, six arms, held upright by two wooden chocks. Axis along local X;
    origin: floor point under the wheel centre."""
    R, f, na = WHEEL["D"] / 2, WHEEL["face"], WHEEL["arms"]
    mb = MB()
    c = Vector((0, 0, R))
    ax = Vector((1, 0, 0))
    if lod == 2:
        tube(mb, c - ax * f / 2, c + ax * f / 2, R, R - 0.1, 10, IRON)
        return mb
    n = 20 if lod == 0 else 12
    tube(mb, c - ax * f / 2, c + ax * f / 2, R, R - 0.07, n, IRON)                  # rim
    cyl_axis(mb, c - ax * WHEEL["hub_L"] / 2, c + ax * WHEEL["hub_L"] / 2, WHEEL["hub_r"], 10 if lod == 0 else 6, IRON)
    for k in range(na):
        a = 2 * math.pi * (k + 0.25) / na
        e = Vector((0, math.cos(a), math.sin(a)))
        mb.beam(c + e * (WHEEL["hub_r"] - 0.03), c + e * (R - 0.06), 0.12, 0.07, IRON, up=(1, 0, 0))
    for sg in (-1, 1):                                                                  # chocks
        mb.box(-0.3, 0.3, sg * 0.55 - 0.18, sg * 0.55 + 0.18, 0.0, 0.18, WOOD)
    return mb


def pipe_stanchion(lod):
    """prop.bg.pipe_stanchion: a thin round pipe standing on the floor (R002, S001 p.109: "a thin round pipe
    (column) in the left foreground whose foot stands higher in the frame than the stand's legs", hist_r11
    section 2). Function not known (a service pipe or a light support post); drawn as 1-1/2 in pipe (1.9 in OD)
    from a floor flange to a clamp under the girder line at 10 ft (plant.json girders about 10 ft, estimate).
    Origin: floor point at the pipe axis."""
    r, H = STANCHION["r"], STANCHION["H"]
    mb = MB()
    n = 8 if lod == 0 else (6 if lod == 1 else 4)
    vcyl(mb, 0.0, 0.0, 0.0 if lod == 2 else 0.04, H, r, n, PIPE)
    if lod < 2:
        vcyl(mb, 0.0, 0.0, 0.0, 0.04, 0.22, n, PIPE)                                  # floor flange
        mb.box(-0.12, 0.12, -0.05, 0.05, H - 0.2, H, PIPE)                            # clamp at the top
        if lod == 0:
            for z in (3.4, 6.9):                                                       # couplings
                vcyl(mb, 0.0, 0.0, z, z + 0.15, r + 0.025, n, PIPE)
    return mb


def wip_piston_rod_block_p7(lod):
    """prop.bg.wip.piston_rod_block as built in pass 7 (not registered since pass 11): an irregular group of piston-and-rod assemblies as R110 and
    R112 show them: six standing on their crowns in a tight staggered cluster with the rods up, each
    leaning its own way about its pin (3-24 deg, seeded), two lying on their sides across the bench with
    the pin upright and the rod swung out flat along it, and two loose piston pins. Piston 3.75 in (S001
    p.18), 4.1 in long, rod 7.5 in centres (estimates, as bench_flat's rows). 12-sided pistons and
    6-sided eyes keep the group well under the pass-6 block's 1296 triangles. Origin: the bench top under
    the group centre, group along local X, within 2.2 x 0.76 ft. Placements vary it by turning it end for end and shifting it along
    the bench (make_background.ts, seeded). Far level: two boxes (one material)."""
    mb = MB()
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    pin_z = P["pin_t"] * IN
    x0, x1 = GROUP["x"]
    if lod == 2:
        top = pin_z + P["rod_cc"] * IN + P["big_ro"] * IN
        mb.box(-1.05, 1.05, -0.3, 0.3, 0.0, PL * 0.8, CI_MACH)
        mb.box(x0, x1, -0.2, 0.2, PL * 0.8, top * 0.92, CI_MACH)
        return mb
    rng = random.Random(GROUP["seed"])
    j = GROUP["jitter"]
    for (x, y) in GROUP["standing"]:
        x, y = x + rng.uniform(-j, j), y + rng.uniform(-j, j)
        revolve(mb, (x, y, PL), (0, 0, -1), [(0, 0), (R, 0), (R, PL), (0, PL)], 12, CI_MACH)
        yaw = rng.uniform(0, 2 * math.pi)
        e = Vector((math.cos(yaw), math.sin(yaw), 0.0))                 # pin axis
        q = Vector((-math.sin(yaw), math.cos(yaw), 0.0))                # the rod swings about the pin
        lean = math.radians(rng.uniform(*GROUP["lean"])) * rng.choice((-1, 1))
        if q.y * lean * y > 0:   # lean towards the group's centre line, clear of the bench rows beside it
            lean = -lean
        d = Vector((0, 0, 1)) * math.cos(lean) + q * math.sin(lean)
        _group_rod(mb, Vector((x, y, pin_z)), d, e)
    # two lying on their sides across the bench, crowns outward, pin upright, rods swung out flat along +X
    for k, sg in enumerate((-1, 1)):
        psi = math.radians(90 * sg + rng.uniform(-10, 10))
        a = Vector((math.cos(psi), math.sin(psi), 0.0))                 # skirt -> crown
        c = Vector((GROUP["lying_x"] + rng.uniform(-0.03, 0.03), sg * 0.19, R))
        base = c - a * PL / 2
        revolve(mb, tuple(base), tuple(a), [(0, 0), (R, 0), (R, PL), (0, PL)], 12, CI_MACH)
        pc = base + a * (PL - pin_z)
        d = Vector((1.0, sg * rng.uniform(0.0, 0.2), 0.0)).normalized()
        _group_rod(mb, pc, d, Vector((0, 0, 1)))
    # loose piston pins (S001 p.106: the pins come to the bench with the pistons)
    for k in range(GROUP["pins"]):
        ang = rng.uniform(0, math.pi)
        c = Vector((rng.uniform(0.62, 0.8), rng.uniform(-0.08, 0.08) + (0.05 if k else -0.05), P["pin_d"] / 2 * IN))
        h = Vector((math.cos(ang), math.sin(ang), 0.0)) * 1.3 * IN
        cyl_axis(mb, c - h, c + h, P["pin_d"] / 2 * IN, 6, CI_MACH)
    return mb


def wip_rod_parts(lod):
    """prop.bg.wip.rod_parts: parts at the fingers of a man placing or fitting them on the piston bench
    (S001 p.106: "the rods come to the bench by themselves", the pistons with their pins in them):
    a connecting rod lying on its side with its big end at the work point (origin), its cap on, and a
    piston pin beside it. No tray (pass four's wooden tray read as the bench). Top 0.167 ft (the big
    eye standing), about the 0.16 ft of pass four, so the fingers of the place.small_part and
    work.generic clips stay just above it."""
    mb = MB()
    bro = P["big_ro"] * IN
    Bc = Vector((0.0, 0.0, bro))
    S = Vector((P["rod_cc"] * IN, 0.0, P["small_ro"] * IN + 0.02 * IN))
    conrod(mb, S, Bc, (0, 1, 0), lod)
    if lod < 2:
        rp = P["pin_d"] / 2 * IN
        cyl_axis(mb, (0.12, 0.17, rp), (0.37, 0.17, rp), rp, seg(lod, 12), STL_MACH)          # loose piston pin
    return mb


def main_cap(mb, x, y, length, lod, bolts=True):
    """One main-bearing cap lying with its babbitted half-bore up (S001 p.119 ops 22-26: bearings put
    on "with liners and bolts"), its brass liners on the two joint faces and its two bolts pushed
    through, threads up. Estimates: bore 1.25 in, babbitt 0.12 in, cap outer radius 1.3 in, ears
    to +-2.0 in, bolts 3/8 in standing 0.6 in proud. Raw gray iron, babbitt, brass, machined steel."""
    ri, rb, ro, ear = BLK["journal_d"] / 2 * IN, (BLK["journal_d"] / 2 + 0.12) * IN, 1.3 * IN, 2.0 * IN
    h = ro                                             # joint faces on top
    n = {0: 10, 1: 8, 2: 4}[lod]
    # closed XZ profile, counter-clockwise seen from -Y (prism_y): left ear, outer back underneath,
    # right ear, then the babbitted half-bore from right to left over the top (edge i = point i to i+1)
    ed = 0.55 * IN                                     # ear depth below the joint face
    a0 = math.asin(ed / ro)
    prof = [(-ear, h), (-ear, h - ed)]
    for k in range(n + 1):
        a = math.pi + a0 + (math.pi - 2 * a0) * k / n
        prof.append((ro * math.cos(a), h + ro * math.sin(a)))
    prof += [(ear, h - ed), (ear, h)]
    nb = len(prof)
    for k in range(n + 1):
        a = math.pi * k / n
        prof.append((rb * math.cos(a), h - rb * math.sin(a)))
    mats = [CI_RAW] * len(prof)
    for i in range(nb, len(prof) - 1):
        mats[i] = BABBITT
    prof = [(px + x, pz) for px, pz in prof]
    mb.prism_y(prof, y - length / 2, y + length / 2, mats + [CI_RAW])
    if lod < 2:
        for sg in (-1, 1):
            ex = x + sg * (ri + 0.12 * IN + (ear - ri - 0.12 * IN) / 2)
            mb.box(ex - 0.32 * IN, ex + 0.32 * IN, y - length / 2 + 0.05 * IN, y + length / 2 - 0.05 * IN, h, h + P["liner"] * IN, BRASS)
            if bolts:
                vcyl(mb, ex, y, h - 0.3 * IN, h + 0.6 * IN, 0.19 * IN, 6, STL_MACH)


def wip_main_caps(lod):
    """prop.bg.wip.main_caps: the work of a man at the motor bench (pass five, replacing pass four's
    rod parts there): three main-bearing caps lying babbitt-up with liners and bolts, ready to go
    on the bearings (S001 p.119 ops 22-26; R113 "placing the crank shafts"). Front, centre and rear
    caps 1.4, 1.8 and 2.0 in long (estimates). The centre cap is at the origin (the work point); top
    0.158 ft (the bolt ends), about the 0.16 ft of pass four's piece."""
    mb = MB()
    for x, Lc in ((-0.33, 1.4), (0.0, 1.8), (0.33, 2.0)):
        main_cap(mb, x, 0.0, Lc * IN, lod, bolts=True)
    return mb


def wip_drill_jig(lod):
    """prop.bg.wip.drill_jig: a connecting-rod forging clamped in a box drill jig on the drill table under
    the spindle (rod machining, S145 Colvin 26 Jun 1913 "crankshafts and rods" by title only; R118 drills
    with work; R040 lower: drills with fixtures). The rod (Model T sizes as above) lies flat across the
    jig, its eyes out either side; cast-iron jig with a machined bushing plate and a hardened steel
    bushing. 0.27 ft high so the drill point (3.05 ft) touches the bushing on the 2.78 ft table.
    Illustrative: which rod operation is not sourced."""
    mb = MB()
    mb.box(-0.38, 0.38, -0.3, 0.3, 0.0, 0.06, CI_RAW)                          # base plate
    for x in (-0.36, 0.3):
        mb.box(x, x + 0.06, -0.3, 0.3, 0.06, 0.27, CI_RAW)                      # jig sides
    mb.box(-0.36, 0.36, -0.1, 0.1, 0.22, 0.27, STL_MACH)                        # bushing plate across
    # the rod lies across (along local Y) with its eyes beyond the jig sides' open ends
    rc = P["rod_cc"] * IN
    conrod(mb, (0.0, rc / 2, 0.06 + P["small_w"] / 2 * IN), (0.0, -rc / 2, 0.06 + P["big_w"] / 2 * IN), (0, 0, 1), lod)
    if lod < 2:
        vcyl(mb, 0.0, 0.0, 0.27, 0.29, 0.05, seg(lod, 10), STL_MACH)            # bushing
        for x in (-0.2, 0.2):                                                   # clamp screws
            vcyl(mb, x, 0.0, 0.27, 0.31, 0.03, 6, STL_MACH)
    return mb


def wip_mill_work(lod):
    """prop.bg.wip.mill_work: a rough gray-iron casting with its top face milled, held in a machine vise
    on the miller table under the cutter, MILL["work_h"] high (0.29 ft since machinery pass 10, before
    0.35 ft; generic: the casting is not identified; illustrative). Cast-iron vise body, machined steel
    jaws and screw, raw casting with a machined top. Pass 10: the casting is 0.06 ft lower and the jaws
    end 0.04 ft under its milled face, so the operator's fingers (work.generic.h35, 3.071 ft) are at the
    face (2.78 + 0.29 = 3.07 ft) instead of 0.06 ft under it; vise base unchanged (estimates)."""
    H = MILL["work_h"]
    mb = MB()
    mb.box(-0.5, 0.5, -0.25, 0.25, 0.0, 0.12, CI_RAW)              # vise base
    mb.box(-0.5, -0.4, -0.22, 0.22, 0.12, H - 0.04, CI_RAW)        # fixed jaw body
    mb.box(0.4, 0.5, -0.22, 0.22, 0.12, H - 0.04, CI_RAW)          # moving jaw body
    mb.box(-0.4, -0.37, -0.2, 0.2, 0.14, H - 0.04, STL_MACH)        # jaw plates
    mb.box(0.37, 0.4, -0.2, 0.2, 0.14, H - 0.04, STL_MACH)
    mb.box(-0.37, 0.37, -0.16, 0.16, 0.12, H - 0.02, CI_RAW)       # casting (rough sides)
    mb.box(-0.35, 0.35, -0.15, 0.15, H - 0.02, H, STL_MACH)        # its milled top face
    if lod < 2:
        mb.box(-0.12, 0.12, -0.17, 0.17, H - 0.09, H - 0.01, CI_RAW)   # a cored boss on the casting
        cyl_axis(mb, (0.5, 0.0, 0.18), (0.8, 0.0, 0.18), 0.04, 6, STL_MACH)
        cyl_axis(mb, (0.8, -0.15, 0.18), (0.8, 0.15, 0.18), 0.025, 6, STL_MACH)   # vise handle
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

# ---- machinery pass 8: overhead of the motor-assembly bays (dressing_se.json dimensions.jackShaft, .duct) ----
JS = BE.DIM["jackShaft"]
JS_Z, JS_R = BE.ft(JS["height"]), BE.ft(JS["shaftDiameter"]) / 2
JS_SPAN = BE.ft(JS["driveSpan"])
JS_END_Z, JS_OFF = BE.ft(JS["beltEnd"]), BE.ft(JS["beltOffset"])
CHORD_UNDER = BE.VALLEY - 0.15 - BE.FR_CHORD / 2          # underside of the roof-frame bottom chord (12.725 ft)
_SE = next(b for b in BE.SHOP["blocks"] if b["id"] == "se")
SE_TOOTH = (_SE["X"][1] - _SE["X"][0]) / round((_SE["X"][1] - _SE["X"][0]) / 20.0)   # 19.846 ft (instances.ts divide)
SE_FRAME = (_SE["Y"][1] - _SE["Y"][0]) / round((_SE["Y"][1] - _SE["Y"][0]) / 20.0) / 2  # frame lines every 9.963 ft from Y0
DU = BE.DIM["duct"]
DU_R, DU_Z = BE.ft(DU["diameter"]) / 2, BE.ft(DU["centreHeight"])
DU_X0, DU_X1, DU_Y = DU["run"]["X"][0], DU["run"]["X"][1], DU["run"]["Y"]
DU_HX = DU["hangerX"]["ft"]
HUNG_HANGERS = (5.0, 15.0)   # drop hangers along the segment from its west valley (the chord spans valley + 0.6 to + 19.6)


def shaft_hung(lod):
    """mach.bg.shaft_hung.20ft: one tooth-width segment (SE_TOOTH) of the lighter shaft hung from the
    roof-frame bottom chords at JS_Z, along local X from the west valley, centred on local Y = 0, with two
    drop hangers (yoke rods, bearing box, clamp plate on the chord) and a flange coupling at its west end.
    Origin on the floor below the west end."""
    mb = MB()
    L = SE_TOOTH
    n = {0: 8, 1: 6, 2: 4}[lod]
    cyl_axis(mb, (0, 0, JS_Z), (L, 0, JS_Z), max(JS_R, 0.07), n, STEEL, caps=lod < 2)
    for x in HUNG_HANGERS:
        if lod < 2:
            for sg in (-1, 1):
                mb.beam((x, sg * 0.15, CHORD_UNDER - 0.06), (x, sg * 0.1, JS_Z + 0.2), 0.1, 0.07, IRON, up=(1, 0, 0))
            mb.box(x - 0.22, x + 0.22, -0.15, 0.15, JS_Z - 0.18, JS_Z + 0.2, IRON)        # bearing box
            mb.box(x - 0.3, x + 0.3, -0.2, 0.2, CHORD_UNDER - 0.06, CHORD_UNDER, IRON)    # clamp plate on the chord
        else:
            mb.box(x - 0.06, x + 0.06, -0.06, 0.06, JS_Z, CHORD_UNDER, IRON)
    if lod == 0:
        cyl_axis(mb, (0.02, 0, JS_Z), (0.26, 0, JS_Z), 0.3, 10, IRON)                     # coupling
    return mb


def belt_drop_hung(lod):
    """mach.bg.belt_drop_hung: open flat belt from a 14-in pulley on the hung shaft (origin axis, JS_Z)
    down to the 8-in drive pulley of a machine at JS_END_Z, JS_OFF towards local +Y (the machine's
    "belt" socket is placed on that point by the layer generator). The 14-in pulley itself is a separate
    instance (mach.shafting.pulley.d14, raised to JS_Z)."""
    mb = MB()
    top_c = Vector((0, 0, JS_Z))
    bot_c = Vector((0, JS_OFF, JS_END_Z))
    BE.belt_strands(mb, top_c, BE.P14_R, bot_c, BE.B14_MR, BE.B14_W, lod)
    if lod < 2:
        cyl_axis(mb, bot_c - Vector((0.12, 0, 0)), bot_c + Vector((0.12, 0, 0)), BE.B14_MR, 10 if lod == 0 else 6, IRON)
    return mb


def belt_jack(lod):
    """mach.bg.belt_jack: the drive of a hung shaft: open belt from a 24-in pulley on the girder-row line
    shaft (JS_SPAN towards local +Y, at the line-shaft height SHAFT_Z) up to a 24-in pulley on the hung
    shaft (origin axis, JS_Z). Both pulleys are separate instances (mach.shafting.pulley.d24)."""
    mb = MB()
    BE.belt_strands(mb, Vector((0, 0, JS_Z)), 1.0, Vector((0, JS_SPAN, BE.SHAFT_Z)), 1.0, BE.BELT_W, lod, wrap=False)
    return mb


# machinery pass 9: the drives of the hung shafts over the magneto line bay (dressing_se.json dimensions.lineBayShaft)
LB = BE.DIM["lineBayShaft"]
LB_SPAN_LONG, LB_SPAN_SHORT = BE.ft(LB["driveSpans"]["long"]), BE.ft(LB["driveSpans"]["short"])


def belt_jack_span(span):
    """mach.bg.belt_jack_8ft / _2ft: as belt_jack, with the exact horizontal span of a line-bay frame line from its
    girder-row line shaft (span towards local +Y, at the line-shaft height SHAFT_Z; the hung shaft's 24-in pulley at
    the origin axis, JS_Z). Both pulleys are separate instances (mach.shafting.pulley.d24)."""
    def build(lod):
        mb = MB()
        BE.belt_strands(mb, Vector((0, 0, JS_Z)), 1.0, Vector((0, span, BE.SHAFT_Z)), 1.0, BE.BELT_W, lod, wrap=False)
        return mb
    return build


def duct_run(lod):
    """mach.bg.duct_run: sheet-metal air duct (R112), DU_R radius at DU_Z, along local X from 0 to
    DU_X1 - DU_X0 (plant X DU_X0-DU_X1 on Y DU_Y): girth seams, a closed west end, a bend and a riser to
    the roof deck at the east end; strap hangers at DU_HX up to a stringer under the roof-frame chords on
    either side. Origin on the floor below the west end."""
    mb = MB()
    L = DU_X1 - DU_X0
    n = {0: 16, 1: 10, 2: 6}[lod]
    rb = 1.0                                      # bend radius (centre line)
    cyl_axis(mb, (0, 0, DU_Z), (L - rb, 0, DU_Z), DU_R, n, SHEET, caps=True)
    # riser: the roof deck height over the east end (tooth-local position from the valley line)
    xe = DU_X1 - (_SE["X"][0] + SE_TOOTH * math.floor((DU_X1 - _SE["X"][0]) / SE_TOOTH))
    z_deck = BE.VALLEY + BE.RISE * (xe - 0.7) / (BE.RIDGE_Y - 0.7)
    if lod < 2:
        k = 4 if lod == 0 else 2                  # bend in k mitred pieces
        for i in range(k):
            a0, a1 = (math.pi / 2) * i / k, (math.pi / 2) * (i + 1) / k
            p0 = Vector((L - rb + rb * math.sin(a0), 0, DU_Z + rb - rb * math.cos(a0)))
            p1 = Vector((L - rb + rb * math.sin(a1), 0, DU_Z + rb - rb * math.cos(a1)))
            cyl_axis(mb, tuple(p0), tuple(p1), DU_R, n, SHEET, caps=True)
        cyl_axis(mb, (L, 0, DU_Z + rb), (L, 0, z_deck), DU_R, n, SHEET, caps=True)
    else:
        cyl_axis(mb, (L - rb, 0, DU_Z), (L + DU_R * 0.6, 0, DU_Z), DU_R, n, SHEET, caps=True)
        cyl_axis(mb, (L, 0, DU_Z), (L, 0, z_deck), DU_R, n, SHEET, caps=True)
    if lod == 0:
        for x in [2.5 + 5 * i for i in range(int((L - rb - 2.5) / 5) + 1)]:   # girth seams every 5 ft
            cyl_axis(mb, (x - 0.04, 0, DU_Z), (x + 0.04, 0, DU_Z), DU_R + 0.02, n, SHEET)
    # hangers: strap over the duct, rod to the stringer, stringer to the frame chords north and south
    fs = math.floor((DU_Y - _SE["Y"][0]) / SE_FRAME)
    y_s, y_n = _SE["Y"][0] + fs * SE_FRAME - DU_Y, _SE["Y"][0] + (fs + 1) * SE_FRAME - DU_Y
    for hx in DU_HX:
        x = hx - DU_X0
        if lod < 2:
            mb.box(x - 0.05, x + 0.05, -DU_R - 0.03, DU_R + 0.03, DU_Z + DU_R - 0.02, DU_Z + DU_R + 0.04, SHEET)
            mb.box(x - 0.03, x + 0.03, -0.03, 0.03, DU_Z + DU_R + 0.04, CHORD_UNDER - 0.08, SHEET)
            mb.box(x - 0.08, x + 0.08, y_s, y_n, CHORD_UNDER - 0.08, CHORD_UNDER, IRON)
        else:
            mb.box(x - 0.05, x + 0.05, -0.05, 0.05, DU_Z + DU_R, CHORD_UNDER, SHEET)
    return mb


# Machinery pass 28 (D145 rulings 2 and 3; docs/research/r112_camera_resolve.md sections 4-6): the member that replaces
# mach.bg.duct_ns (machinery pass 13's 14-in N-S duct; asset retired in light pass 28 with the background re-bake that
# dropped it from the bake record, D146 open item b). One level
# round member, 6 in diameter (estimate, low: the low end of R112's 7.5-10.4 in band/post reading, the nearest that
# range comes to R004's 2-4 in), underside 9.3 ft, on the line common to R112's band and R004's member A under both
# committed cameras (bearing 125.2 deg; renders/dev/mach/pass28/scripts/line.mjs re-runs the document's triangulation). Its length is
# the seen run only: from R112's band end over the post (u 466) to the south-east end R004 shows (member A at u 20);
# not extended beyond either plate. Material: the documents' "pale" is a flash-exposure reading (any near overhead
# object prints pale under the flash), not a paint reading, so the member is what such a run was in a 1914 shop:
# black sheet-iron pipe or round duct with shop grime, the same slot as the pass-8 duct body (mach.bg.duct_run, SHEET
# mat.mach.sheet_steel), so the two read as the same kind of object (coordinator, machinery pass 28 review); no new
# material or texture. Pipe or round duct: n.d. Hangers are n.d. in both plates; one flat strap where the run passes
# 0.2 ft under the bottom flange of the girder on row Y 141.5 (BE.G_UNDER, 10 ft) is an estimate. The origin is the
# south-east end (the layer's origins stay off the magneto line envelope, background.test.ts), "strap_x" is measured
# from it.
R112_MEMBER = {"L": 11.588, "d_in": 6.0, "under": 9.3, "strap_x": 0.234}
R112_MAT = SHEET


def pipe_6in_r112(lod):
    """mach.bg.pipe_6in_r112: a level 6-in round member R112_MEMBER["L"] ft long along local +X, underside
    R112_MEMBER["under"] ft, both ends capped (it is drawn only as far as the plates show it), with one flat strap
    up to the girder's bottom flange at R112_MEMBER["strap_x"]. Origin: floor point below the south-east end (where
    R004 last shows member A); placed with rotZ so that local +X runs north-west on bearing 125.2 deg to the top of
    R112's post."""
    mb = MB()
    M = R112_MEMBER
    r = M["d_in"] / 24.0
    z = M["under"] + r
    n = {0: 16, 1: 10, 2: 6}[lod]
    cyl_axis(mb, (0.0, 0.0, z), (M["L"], 0.0, z), r, n, R112_MAT, caps=True)
    if lod < 2:
        x = M["strap_x"]
        mb.box(x - 0.05, x + 0.05, -0.02, 0.02, z + r - 0.02, BE.G_UNDER, R112_MAT)                 # strap to the flange
        mb.box(x - 0.05, x + 0.05, -r - 0.02, r + 0.02, z + r - 0.01, z + r + 0.02, R112_MAT)       # saddle over the top
    return mb


# Machinery pass 29 (QA round 15 N5, N6 d, N12: both ends of the member stop square in mid-air): its ends, as
# separate assets placed with the member's own transform (origin at its south-east end, local +X north-west), so
# that mach.bg.pipe_6in_r112 and its placement, which the background bake's hash record names, stay as they are.
# Not in the bake record: probe-lit until the next background re-bake.
# Machinery pass 30 (D152's exit condition; QA round 16 (e), N5): the north-west end's drop (mach.bg.pipe_r112_drop,
# R112's post read as an 8.2 in pipe drop ending open at 6.0 ft; readings in docs/sources.md, machinery pass 29) read
# as a tell at R004 and as a mid-air fault at W04 and W08, and was taken out with its builder; the cap stays.


# South-east end (D145 ruling 3; docs/research/r004_camera_resolve.md R5): the member ends 0.2 ft under the bottom
# flange of the girder on row Y 141.5, where its strap hangs it (R112_MEMBER["strap_x"]). Continuing along its bearing
# would put it inside R004's frame from plate u 20 to the left edge, where R004's plate shows dark at the line's
# continuation (grey levels about 2-3 of 10 against 4-5 on the band at u 20-60; the lit band begins at u 16-20);
# a turn up at the end itself would run into the girder. So the end stays where it is and is closed: a sheet-metal
# slip cap with a rolled bead at its lip (estimate; added length 0.03 ft).
R112_CAP = {"r_in": 3.25, "x0": -0.03, "x1": 0.12}


def pipe_r112_cap(lod):
    """mach.bg.pipe_r112_cap: slip cap over the south-east end of mach.bg.pipe_6in_r112 (local x R112_CAP["x0"] to
    ["x1"], R112_CAP["r_in"] in radius) with a rolled bead at its lip. Origin and frame as the member."""
    mb = MB()
    C, M = R112_CAP, R112_MEMBER
    zc = M["under"] + M["d_in"] / 24.0
    rc = C["r_in"] / 12.0
    n = {0: 16, 1: 12, 2: 6}[lod]
    cyl_axis(mb, (C["x0"], 0.0, zc), (C["x1"], 0.0, zc), rc, n, R112_MAT, caps=True)
    if lod < 2:
        cyl_axis(mb, (C["x1"] - 0.03, 0.0, zc), (C["x1"], 0.0, zc), rc + 0.02, n, R112_MAT, caps=True)   # bead
    return mb


# Machinery pass 31 (D161; proposal (B) of machinery pass 30): the north-west end, open in mid-air since the drop
# came out, is closed with the cap of R112_CAP (mirrored onto the end) and hung by one flat strap of the south-east
# strap's section (0.1 x 0.04 ft) from the member's top, 0.2 ft in from the end, up to the north flange edge of the
# roof-frame bottom chord on frame line Y 149.556 (dressing_se.json dimensions.sawtoothFrame; chord centre VALLEY -
# 0.15, 3 in deep: underside CHORD_UNDER 12.725 ft, north edge Y 149.556 + 0.125), where it turns up the flange's
# north face as a clip tab with a short lip over the top. The strap leans 17.7 deg off vertical towards the chord and
# so stays 0.9 ft north of the hung shaft on the same frame line (a vertical rod at the frame line would hit it, D152).
# Ordinary practice for a hung run (estimate); R112's plate shows a pale upright rising from the band's end to the
# plate's top edge within about 2 px of this strap's projection (renders/dev/mach/pass30/R112_plate_levels_above_
# band_end.txt); R004 neither supports nor contradicts it; the chord itself is an estimate (D155). Confidence low.
# A separate asset in the member's frame (origin at the member's south-east end): an origin at the north-west end
# would stand inside the magneto line envelope (background.test.ts), so mach.bg.pipe_r112_cap cannot be placed there
# itself; its shape is reused here.
R112_PLACE = (589.96, 141.309, 125.179)   # the member's placement (make_background.ts section 17): X, Y, rotZ deg
R112_NW = {"foot_in": 0.2, "strap_w": 0.1, "strap_t": 0.04, "lip": 0.1}


def _r112_local(X, Y):
    """Plant (X, Y) to the member's local (x, y) (origin and rotZ of R112_PLACE)."""
    a = math.radians(R112_PLACE[2])
    dx, dy = X - R112_PLACE[0], Y - R112_PLACE[1]
    return dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)


def pipe_r112_nw_end(lod):
    """mach.bg.pipe_r112_nw_end: the member's north-west end: R112_CAP mirrored onto local x = R112_MEMBER["L"], and
    a flat strap (R112_NW) from a saddle over the member's top at L - foot_in up to the north flange edge of the
    frame-line chord on Y 149.556, with a clip tab up the flange's north face and a lip over its top. Origin and
    frame as mach.bg.pipe_6in_r112."""
    mb = MB()
    C, M, S = R112_CAP, R112_MEMBER, R112_NW
    L = M["L"]
    r = M["d_in"] / 24.0
    zc = M["under"] + r
    top = M["under"] + 2 * r
    rc = C["r_in"] / 12.0
    n = {0: 16, 1: 12, 2: 6}[lod]
    # cap, mirrored: outer end at L - x0, lip (bead) over the member at L - x1
    cyl_axis(mb, (L - C["x1"], 0.0, zc), (L - C["x0"], 0.0, zc), rc, n, R112_MAT, caps=True)
    if lod < 2:
        cyl_axis(mb, (L - C["x1"], 0.0, zc), (L - C["x1"] + 0.03, 0.0, zc), rc + 0.02, n, R112_MAT, caps=True)  # bead
    # strap: foot on the member's axis line at L - foot_in, head at the chord's north flange edge
    a = math.radians(R112_PLACE[2])
    fx, fy = L - S["foot_in"], 0.0
    FX = R112_PLACE[0] + fx * math.cos(a)                     # plant X of the foot (the strap's plane, X = const)
    yf = _SE["Y"][0] + round((150.0 - _SE["Y"][0]) / SE_FRAME) * SE_FRAME   # frame line Y 149.556
    hy = yf + BE.FR_CHORD / 2 + S["strap_t"] / 2                # tab centre just north of the flange edge
    hx, hyl = _r112_local(FX, hy)
    xdir = Vector((math.cos(a), -math.sin(a), 0.0))             # plant +X in the member's frame: the strap's width
    p0 = Vector((fx, fy, top + 0.02))
    p1 = Vector((hx, hyl, CHORD_UNDER))
    ax = (p1 - p0).normalized()
    up = xdir.cross(ax)                                         # so that beam's side vector (ax x up) is plant X
    mb.beam(tuple(p0), tuple(p1), S["strap_w"], S["strap_t"], R112_MAT, up=tuple(up))
    ny = Vector((math.sin(a), math.cos(a), 0.0))                # plant +Y in the member's frame
    mb.beam(tuple(p1), tuple(p1 + Vector((0, 0, BE.FR_CHORD + 0.02))), S["strap_w"], S["strap_t"], R112_MAT, up=tuple(ny))  # tab
    if lod < 2:
        tip = p1 + Vector((0, 0, BE.FR_CHORD + 0.02))
        mb.beam(tuple(tip + ny * (S["strap_t"] / 2)), tuple(tip - ny * S["lip"]), S["strap_w"], S["strap_t"], R112_MAT)  # lip
        mb.box(fx - S["strap_w"] / 2, fx + S["strap_w"] / 2, -r - 0.02, r + 0.02, top - 0.01, top + 0.02, R112_MAT)  # saddle
    return mb


# ---- machinery pass 27 (D138 ruling 1): R004, S001 p.110 lower (leaf 133), the target plate ---------------------
# Every size below is read off the plate (678 x 358 px crop of world/cameras/R004.json, docs/research/
# check4_target_plate.md section 4) through the R004 camera or taken from a period standard size; all are
# estimates. Positions are world positions reasoned from the plate and the plan (D138 ruling 4), set in
# world/tools/make_background.ts section 18.
# Nominal pipe sizes as outside diameters (period wrought-iron pipe, the same table as STANCHION's 1-1/2 in):
PIPE_OD = {1.25: 1.660, 2.0: 2.375, 3.0: 3.500}   # in
# The lattice runs: (plant Y, centre height ft, nominal size in). Origin of the segment = floor below its west end on
# the south girder row Y 141.5. South group between the roof-frame lines Y 139.593 and 149.556, north group between
# 149.556 and 159.519 (SE_FRAME). Heights 10.6-11.2 ft: above the 14-in duct (top 9.98 ft), the belt jacks' upper
# strands (10.1-10.5 ft where they cross these Y) and the hung shafts' 24-in pulleys (top 11.25 ft, only at Y
# 148.6-150.6 and 158.5-160.5), below the valley beams (from 11.5 ft) the runs pass under at every valley line.
# Y clears the drop cords on Y 143.5, 149.5, 151.5, 153.5 and 155.5 and the duct straps on Y 144 and 154.
# The 3-in size is dressing_se.json dimensions.pipeRun.steamDiameter, 1-1/4 in its airDiameter; 2 in is between.
LATTICE_RUNS = [(143.0, 11.0, 3.0), (145.0, 10.6, 1.25), (146.5, 11.2, 2.0),
                (155.0, 10.7, 1.25), (156.5, 11.1, 3.0), (157.5, 10.6, 2.0)]
LATTICE_Y0 = 141.5
LATTICE_STRONGBACK_X = (4.0, 14.0)   # N-S hanger bars under the chords, clear of the hung shafts' hangers at 5 and 15
DROP_TOP_Z, DROP_END_Z = 10.6, 6.4   # drop pipes leave the 10.6-ft runs; open end with a valve above head height


def pipe_lattice(lod):
    """mach.bg.pipe_lattice: one tooth-width segment (SE_TOOTH, 19.846 ft, valley to valley) of the thin pipe runs
    R004 shows overhead at many levels (plate y 0.02-0.33, lit along their edges): six E-W runs (LATTICE_RUNS, 1-1/4
    to 3 in) in two groups either side of the line bay's hung shaft, each run on rod hangers from two N-S hanger bars
    (strongbacks) under the roof-frame bottom chords; coupling collars at the west end and mid-span, two tees with
    capped stubs (the plate's small pale fittings). What the pipes carried (steam, air, water) is not determinable.
    Origin: floor below the west end on the girder row Y 141.5; runs along local +X, plant Y = 141.5 + local y."""
    mb = MB()
    L = SE_TOOTH
    n = {0: 8, 1: 6, 2: 4}[lod]
    for k, (Y, z, size) in enumerate(LATTICE_RUNS):
        y, r = Y - LATTICE_Y0, PIPE_OD[size] / 24.0
        cyl_axis(mb, (0.0, y, z), (L, y, z), r, n, PIPE, caps=lod < 2)
        if lod == 0:
            for x in (0.12, L / 2 + 0.7 * (k % 3 - 1)):
                cyl_axis(mb, (x - 0.09, y, z), (x + 0.09, y, z), r + 0.028, n, PIPE)        # coupling collar
        if lod < 2:
            for xs in LATTICE_STRONGBACK_X:
                mb.box(xs - 0.02, xs + 0.02, y - 0.02, y + 0.02, z + r, CHORD_UNDER - 0.15, PIPE)   # hanger rod
                mb.box(xs - 0.05, xs + 0.05, y - r - 0.03, y + r + 0.03, z - r - 0.035, z - r, PIPE)  # saddle
    if lod < 2:
        for xs in LATTICE_STRONGBACK_X:
            for y0, y1 in ((139.593, 149.556), (149.556, 159.519)):
                mb.box(xs - 0.08, xs + 0.08, y0 - LATTICE_Y0, y1 - LATTICE_Y0, CHORD_UNDER - 0.15, CHORD_UNDER, PIPE)
    if lod == 0:
        for k, x in ((1, 7.3), (4, 12.1)):     # tees with capped stubs on the 1-1/4 in runs
            Y, z, size = LATTICE_RUNS[k]
            y, r = Y - LATTICE_Y0, PIPE_OD[size] / 24.0
            cyl_axis(mb, (x - 0.12, y, z), (x + 0.12, y, z), r + 0.03, n, PIPE)
            cyl_axis(mb, (x, y, z), (x, y, z - 0.45), r, n, PIPE)
            cyl_axis(mb, (x, y, z - 0.45), (x, y, z - 0.53), r + 0.03, n, PIPE)
    return mb


def pipe_drop(lod):
    """mach.bg.pipe_drop: a 1-1/4 in drop pipe from a tee on a lattice run at DROP_TOP_Z down to DROP_END_Z, with a
    globe valve (body and handwheel) near the lower end and a capped nipple below it (R004: vertical drop pipes at
    plate x 0.36 and 0.85). Service not determinable. Origin: floor point below the drop; the run it leaves lies
    along local X."""
    mb = MB()
    r = PIPE_OD[1.25] / 24.0
    n = {0: 8, 1: 6, 2: 4}[lod]
    cyl_axis(mb, (0, 0, DROP_END_Z + 0.08), (0, 0, DROP_TOP_Z), r, n, PIPE, caps=lod < 2)
    if lod < 2:
        cyl_axis(mb, (-0.15, 0, DROP_TOP_Z), (0.15, 0, DROP_TOP_Z), r + 0.03, n, PIPE)                 # tee
        cyl_axis(mb, (0, 0, DROP_END_Z + 0.5), (0, 0, DROP_END_Z + 0.75), r + 0.045, n, PIPE)          # valve body
        cyl_axis(mb, (0, 0, DROP_END_Z), (0, 0, DROP_END_Z + 0.08), r + 0.02, n, PIPE)                 # cap
    if lod == 0:
        cyl_axis(mb, (0, 0, DROP_END_Z + 0.62), (0.2, 0, DROP_END_Z + 0.62), 0.025, 6, PIPE)           # stem
        cyl_axis(mb, (0.2, 0, DROP_END_Z + 0.62), (0.23, 0, DROP_END_Z + 0.62), 0.13, 10, PIPE)        # handwheel
    return mb


# The left column of R004 (model column (582.231, 141.5), plate x 0.155-0.19): a thinner pipe beside it at plate
# x 0.19-0.205 (about 0.35 ft wide at the column's 26 ft: a 3-in pipe, 3.5 in OD) with fittings at plate
# y 0.31-0.37 (5.9-7.1 ft on the column plane), a clamp across column and pipe at y 0.30 (7.4 ft) and a collar on
# the column at y about 0.40 (5.9 ft); the pipe runs on below the bright part of the shaft to the floor.
COLPIPE = {"off": 0.7, "collar": (5.85, 6.07), "clamp": 7.4, "tee": 6.6, "union": 6.05, "col_r": 4.0 / 12}


def pipe_column(lod):
    """mach.bg.pipe_column: the service pipe on R004's left column, 3 in (3.5 in OD) from a floor flange to a clamp
    under the girder (10 ft), COLPIPE["off"] ft beside the column axis towards local +Y, with a union, a tee and a
    globe valve on a short branch towards local +X, a flat-bar clamp from the column to the pipe and a collar on the
    column (plant.json column: 8 in round). Origin: floor point on the column axis."""
    mb = MB()
    C = COLPIPE
    r, y = PIPE_OD[3.0] / 24.0, C["off"]
    n = {0: 10, 1: 8, 2: 4}[lod]
    top = BE.G_UNDER
    cyl_axis(mb, (0, y, 0.0 if lod == 2 else 0.05), (0, y, top), r, n, PIPE, caps=lod < 2)
    # collar on the column (a band round the 8-in shaft)
    tube(mb, Vector((0, 0, C["collar"][0])), Vector((0, 0, C["collar"][1])), C["col_r"] + 0.07, C["col_r"] - 0.01, n + 4 if lod < 2 else 8, PIPE)
    if lod < 2:
        cyl_axis(mb, (0, y, 0.0), (0, y, 0.05), r + 0.12, n, PIPE)                                     # floor flange
        mb.box(-0.06, 0.06, C["col_r"] - 0.02, y + r + 0.03, C["clamp"] - 0.06, C["clamp"] + 0.06, PIPE)  # clamp bar
        cyl_axis(mb, (0, y, C["clamp"] - 0.07), (0, y, C["clamp"] + 0.07), r + 0.03, n, PIPE)         # clamp ring
        cyl_axis(mb, (0, y, C["union"] - 0.07), (0, y, C["union"] + 0.07), r + 0.05, 6, PIPE)         # union (hex)
        cyl_axis(mb, (0, y, C["tee"] - 0.14), (0, y, C["tee"] + 0.14), r + 0.03, n, PIPE)             # tee
        cyl_axis(mb, (0, y, C["tee"]), (0.42, y, C["tee"]), r * 0.8, n, PIPE)                          # branch
        cyl_axis(mb, (0.24, y, C["tee"]), (0.42, y, C["tee"]), r + 0.04, n, PIPE)                      # valve body
        mb.box(-0.1, 0.1, y - 0.12, y + 0.12, top - 0.18, top, PIPE)                                    # top clamp
    if lod == 0:
        cyl_axis(mb, (0.33, y, C["tee"] + r), (0.33, y, C["tee"] + r + 0.25), 0.03, 6, PIPE)          # valve stem
        cyl_axis(mb, (0.33, y, C["tee"] + r + 0.25), (0.33, y, C["tee"] + r + 0.28), 0.15, 10, PIPE)  # handwheel
        for z in (2.9, 8.7):
            cyl_axis(mb, (0, y, z - 0.08), (0, y, z + 0.08), r + 0.03, n, PIPE)                       # couplings
    return mb


def flywheel_stock(lod):
    """prop.bg.flywheel_stock (machinery pass mach-stacks): one loose finished flywheel lying flat, as stacked on the
    six wheels of each prop.bg.rack_flywheel stack (R004 right, S001 p.110 lower). Same wheel as rack_flywheel: 14.63 in
    (S311, D023), 0.19 ft high at a 0.21 ft pitch in the stack, the line's flywheel material, a hub boss on top (it sits
    inside the next wheel when one lies on it). Origin at the centre of the wheel's underside. One wheel per placement:
    world/tools/make_background.ts places 0 to 3 per stack through world/src/stackVary.ts (count, lean, turn, offset);
    the runtime adds the tilt and a per-wheel tone (instance colour). Replaces prop.bg.rack_flywheel_fill, whose one
    mesh gave both racks the same seeded stacks. Probe-lit (light_pass.py BG_PROBE_LIT).
    mach-detail: the finished flywheel magneto with its face (fw_unit, top); the triple-gear pins top out at 2.20 in
    (0.183 ft) above the back face, at the stack pitch FW_PITCH."""
    FW_MAT = "mat.cast_iron_machined"
    mb = MB()
    r = FW_OD_IN / 24.0
    if lod == 2:
        vcyl(mb, 0.0, 0.0, 0.0, FW["PIN_TOP"], r, FW_SEG[2], FW_MAT)
    else:
        # mach-detail: the finished flywheel magneto with its face (fw_unit top), as the top wheel of a rack stack
        fw_unit(mb, 0.0, 0.0, 0.0, lod, top=True, mat=FW_MAT)
    return mb


# Machinery pass 32 (QA round 16 N3: R110 "tidy pale blocks and boxes on a clean bench", R111 "sparse bench with a
# few pale objects", R112 "tidy bench with a few blocks"). Two faults, both measured on the round-16 renders and the
# shipped files: (1) the pistons of every bench piece are eight-sided (PR_N) and SMOOTH_DEG is 40, so their sides
# (45 deg apart) stay hard: they render as flat-faced octagonal prisms, i.e. blocks; (2) their material alias was
# paler than its own recorded target (library.json mat.cast_iron_machined_small, fixed in this pass). The baked
# pieces cannot be reshaped without invalidating the background bake (their .glb hashes are in the bake record), so
# the standing clusters on the piston benches are drawn by a new, probe-lit asset: prop.bg.wip.pr_stand.
# R110 (S001 p.105) shows the assemblies standing on their crowns, rods up and leaning, the skirts almost touching,
# in runs along the bench on both sides of the slide; R112 (S001 p.107 lower) a packed mass of open big-end eyes at
# the near end. Each unit is a short run of two staggered rows; make_background.ts section 19 places it seeded.
STAND = {"rows": ((-0.165, (-0.5, -0.167, 0.167, 0.5)), (0.165, (-0.333, 0.0, 0.333))), "jitter": 0.02,
         "gap": 0.12, "lean": (3.0, 15.0), "seed": 3201}
# lod0 12-sided pistons (30 deg between sides: shaded smooth under SMOOTH_DEG) with the top ring groove (S001 p.18:
# three rings near the crown; one groove kept for triangles: the crown stands on the bench, the groove is the bright
# band just above it in R110); eyes eight-sided; lod1 ten-sided plain pistons, six-sided eyes; lod2 one box.
STAND_N = {0: (12, 8), 1: (10, 6)}


def _stand_piston(mb, x, y, z0, n, groove):
    """Piston standing on its crown at (x, y, z0): solid of revolution, skirt up; with `groove` the top ring groove
    0.22-0.38 in above the crown (build_background.piston's groove section). Machined gray iron (S001 p.197)."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    if groove:
        w, d = 0.16 * IN, 0.09 * IN
        g0 = PL - (0.22 * IN + w)                    # t runs from the skirt (t 0, top) down to the crown (t PL)
        prof = [(0, 0), (R, 0), (R, g0), (R - d, g0), (R - d, g0 + w), (R, g0 + w), (R, PL), (0, PL)]
    else:
        prof = [(0, 0), (R, 0), (R, PL), (0, PL)]
    revolve(mb, (x, y, z0 + PL), (0, 0, -1), prof, n, CI_MACH)


def wip_pr_stand(lod):
    """prop.bg.wip.pr_stand (machinery pass 32): a short run of piston-and-rod assemblies standing on their crowns,
    rods up and leaning 3-15 deg every way, big-end eyes open at the top, in two staggered rows (four and three,
    skirts almost touching, seeded gaps), as R110 shows them along the bench on both sides of the slide and R112 at
    the near end. Origin: the bench top under the run's centre; the run along local X, within 1.30 x 0.72 ft (footprint -0.67..0.64, -0.41..0.31) and
    0.87 ft high (leans included). Round pistons shaded smooth (the baked pieces' eight-sided pistons render as
    blocks). Counts, leans and gaps are estimates; piston 3.75 in (S001 p.18), rod as the P table. lod2 one box."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    top = P["pin_t"] * IN + P["rod_cc"] * IN + P["big_ro"] * IN
    mb = MB()
    if lod == 2:
        mb.box(-0.66, 0.66, -0.34, 0.34, 0.0, top * 0.92, CI_MACH, skip=("-z",))
        return mb
    n, ne = STAND_N[lod]
    rng = random.Random(STAND["seed"])
    for yr, xs in STAND["rows"]:
        for x in xs:
            if rng.random() < STAND["gap"]:                          # one taken off (same draws at every LOD)
                continue
            px, py = x + rng.uniform(-STAND["jitter"], STAND["jitter"]), yr + rng.uniform(-STAND["jitter"], STAND["jitter"])
            _stand_piston(mb, px, py, 0.0, n, lod == 0)
            yaw = rng.uniform(0, 2 * math.pi)
            e = Vector((math.cos(yaw), math.sin(yaw), 0.0))
            q = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
            ln = math.radians(rng.uniform(*STAND["lean"])) * rng.choice((-1, 1))
            _group_rod(mb, Vector((px, py, P["pin_t"] * IN)), Vector((0, 0, 1)) * math.cos(ln) + q * math.sin(ln), e, ne)
    return mb


# Machinery pass 33 (QA round 17: "benches sparse against the plates' clutter", "the near strip at R111 bare").
# Two small dressing pieces in the materials the bench pieces already use (no new material, no new program), probe-lit
# and fetched after the first view. What and why (docs/research/mach_pass33.md source table):
#  - loose small parts lying on a surface: S001 p.197 (piston pins, rod bolts and nuts; drop-forged rods), S001 p.106
#    ("the rods come to the bench by themselves"), R112 (S001 p.107 lower: assemblies "among loose parts"), R110
#    (rods lying on the bench); on the floor: R001 (S107: "small washers or nuts and a rod lie on the boards") and
#    hist_r18 item 8 (litter on the floor in 5 of 17 views). Counts and poses estimates.
#  - an open sheet-iron can of small parts: S001 p.272 (pieces moved "in a box or can"), hist_r18 item 3 (R110:
#    "pistons in cans") and photo_index R111 ("parts boxes on the bench"). What is in a can (pins, nuts, bolts) and its
#    size are estimates.
LITTER = {"seed": 3301}


def _nut(mb, c, ang):
    """A hex nut lying flat (rod-cap nut, S001 p.197; 0.42 in across, estimate). Small-parts material."""
    cyl_axis(mb, Vector((c.x, c.y, c.z)), Vector((c.x, c.y, c.z + 0.26 * IN)), 0.24 * IN, 6, CI_MACH)


def _bolt(mb, c, ang):
    """A rod-cap bolt lying on the surface (S001 p.197), 1.9 in, with its head; estimate."""
    u = Vector((math.cos(ang), math.sin(ang), 0.0))
    r = 0.15 * IN
    cc = Vector((c.x, c.y, c.z + 0.26 * IN))
    cyl_axis(mb, cc - u * 0.8 * IN, cc + u * 1.1 * IN, r, 6, CI_MACH)
    cyl_axis(mb, cc - u * 1.05 * IN, cc - u * 0.8 * IN, 0.26 * IN, 6, CI_MACH)


def wip_litter(lod):
    """prop.bg.wip.litter (machinery pass 33): loose small parts lying on a bench top, a low shelf or the floor: two
    loose connecting rods, three piston pins, five cap nuts, two cap bolts and an open wrench, spread over about
    1.2 x 0.5 ft, all flat (top under 0.12 ft). Forging material for rods and wrench, the small-parts alias for pins,
    nuts and bolts (the two materials of the bench pieces). Origin: the surface under the patch centre. lod0 = lod1
    (the layer never draws lod0); lod2 one thin slab."""
    mb = MB()
    if lod == 2:
        mb.box(-0.55, 0.55, -0.22, 0.22, 0.0, 0.06, CI_RAW, skip=("-z",))
        return mb
    rng = random.Random(LITTER["seed"])
    flat_z = P["big_w"] / 2 * IN
    for k in range(2):                                       # two rods, mostly along the patch
        ang = math.radians(rng.uniform(-15, 15) + (180 if k else 0))
        d = Vector((math.cos(ang), math.sin(ang), 0.0))
        S = Vector(((-0.1 if k else 0.1) + rng.uniform(-0.06, 0.06), (0.1 if k else -0.1) + rng.uniform(-0.03, 0.03), flat_z)) - d * 0.35
        _loose_rod(mb, S, d)
    for k in range(3):
        _pin(mb, Vector((rng.uniform(-0.48, 0.48), rng.uniform(-0.18, 0.18), 0.0)), rng.uniform(0, math.pi))
    for k in range(5):
        _nut(mb, Vector((rng.uniform(-0.5, 0.5), rng.uniform(-0.2, 0.2), 0.0)), 0.0)
    for k in range(2):
        _bolt(mb, Vector((rng.uniform(-0.45, 0.45), rng.uniform(-0.17, 0.17), 0.0)), rng.uniform(0, math.pi))
    _wrench(mb, Vector((rng.uniform(-0.25, 0.25), rng.choice((-0.17, 0.17)), 0.0)), math.radians(rng.choice((0, 180)) + rng.uniform(-12, 12)))
    return mb


# Machinery pass 33 (QA round 17: "the pale chute pieces at R110"). Measured on main at R110 (photo mode, albedo debug
# output, renders/dev/mach/pass33): the slide's trough is the palest surface on the bench (albedo grey about 130-142
# against the bench top's 65), because pass 13 drew it in the machined-steel slot ("worn bright"), and its six pistons
# are six-sided drums at lod1 whose flat, hard-edged end caps face the camera and its flash squarely (the background
# layer draws lod1 nearest). The bake is present and verified for both slides; it is not the cause. The source names
# the trough's material: S001 p.110, work-slides are "usually inclined sheet-iron troughs" -> the black-sheet slot
# (mat.mach.sheet_steel, "trough linings"). The baked file cannot change (the background bake is all or nothing on
# its asset hashes), so the corrected slide is a new, probe-lit asset with the same form, the same footprint and the
# same seeded pieces as work_slide's lod0 (lying assemblies with their rods), the pistons twelve-sided and smooth.
# The "worn bright" bottom of pass 13 had no source and is not kept.
SLIDE_SHEET_N = 12


def _pr_lying_n(mb, c, psi, swing_deg, rng, n):
    """_pr_lying with an n-sided piston (smooth-shaded at 30 deg for n = 12) and a six-sided big-end eye."""
    R, PL = P["piston_d"] / 2 * IN, P["piston_L"] * IN
    a = Vector((math.cos(psi), math.sin(psi), 0.0))
    cz = Vector((c.x, c.y, c.z + R))
    base = cz - a * PL / 2
    revolve(mb, tuple(base), tuple(a), [(0, 0), (R, 0), (R, PL), (0, PL)], n, CI_MACH)
    pc = base + a * (PL - P["pin_t"] * IN)
    sw = math.radians(swing_deg)
    h = Vector((-a.x * math.cos(sw) + a.y * math.sin(sw), -a.y * math.cos(sw) - a.x * math.sin(sw), 0.0))
    drop = (R - P["big_w"] / 2 * IN) / (P["rod_cc"] * IN)
    d = (h + Vector((0, 0, -drop))).normalized()
    _group_rod(mb, pc, d, Vector((0, 0, 1)), PR_EN)


# Machinery pass mach-slide (D199, D200 gap G1): the slide rebuilt to S001's own drawing, p.104 (leaf 127, "Plan and
# Elevation of Piston-and-Rod-Assembling Bench and Slide, Showing Dimensions"; not a scored plate), read on the page image
# at 400 dpi (bench 14 ft 0 in = 1473 px in plan, 8.77 px/in along the bench, 8.94 px/in across it). Pass 12/13's slide
# (8 ft, 2-in fall, 0.82-0.98 ft over the top, 0.5 ft south of the centre line, 4.5 in wide) came from the R112 and R110
# plates (D082) and is replaced. Figures (docs/research/mach_slide.md):
#   L 14 ft          drawing dimension "14'-0"" over the slide in plan (measured 14.08 ft);
#   overhang 1.5 ft  drawing dimension "18"" from the slide's high end to the bench end (measured 17.9 in);
#   z_tip 1.5 ft     drawing dimension "18"" in the elevation, bench top to the slide's underside at its high end
#                    (measured 18.1-18.5 in);
#   slope            elevation: the underside falls 0.113-0.115 ft per ft (6.5 deg) and meets the bench top about
#                    9 in before the low end; the last 9 in (measured 8.8 in) lie on the bench top, closed by an end
#                    plate. Modelled: straight from z_tip at the high end to the top at run 0.75 ft from the low end
#                    (1.5 / 13.25 = 0.113), then flat; the run-out length is a reading of the drawing (estimate);
#   W 8 in           plan: 8.05 in between the line centres of the two edges (7.0 in inside, 9.1 in outside); estimate
#                    within that range;
#   H 5 in           elevation: the slide's drawn depth, 5.0 in (outer line centres); a second line 0.9 in under the
#                    top edge is read as a turned edge and not modelled; estimate;
#   post             elevation: one upright under the slide at the bench's high end, 2.5 in wide, its outer face at the
#                    bench end (measured 0-2.5 in inside it); drawn as a 2-in pipe (2.375 in outside) with a foot
#                    flange: pipe and flange are estimates (the drawing gives an outline only). No other support is
#                    drawn: the low end rests on the bench top.
#   material         sheet iron as machinery pass 33 (S001 p.110 as recorded in docs/sources.md: "usually inclined
#                    sheet-iron troughs"; S001 p.160, OCR: "such metal troughs, or 'work slides' as they are here named").
# Origin: the bench top under the middle of the slide; local +X is the high end. The slide's middle stands 1.5 ft east
# of the bench centre (high end 8.5 ft east, low end 5.5 ft west), placed by make_background.ts (PB.slideX).
SLIDE14 = {"L": 14.0, "overhang": 1.5, "z_tip": 1.5, "run": 0.75, "W": 8.0 * IN, "H": 5.0 * IN, "t": 0.03,
           "post_in": 0.1, "post_r": 2.375 / 2 * IN}


def _slide14_z(x):
    """Underside of the 14-ft slide over the bench top at slide-local x (0 on the flat run-out)."""
    L, run = SLIDE14["L"] / 2, SLIDE14["run"]
    xk = -L + run
    return max(0.0, (x - xk) * SLIDE14["z_tip"] / (L - xk))


def _append_tilted(mb, sub, origin, theta):
    """Append sub's faces to mb, turned by theta about local Y (a point at +x rises) and moved to origin."""
    c, s = math.cos(theta), math.sin(theta)
    i0 = len(mb.v)
    for v in sub.v:
        mb.v.append(Vector((origin[0] + v.x * c - v.z * s, origin[1] + v.y, origin[2] + v.x * s + v.z * c)))
    for idx, mat in sub.f:
        mb.f.append(([i + i0 for i in idx], mat))


def work_slide_sheet(lod):
    """prop.bg.work_slide_sheet: the work-slide of the new-style piston-and-rod bench as S001 p.104 draws it (machinery
    pass mach-slide; figures and readings at SLIDE14 above): a 14-ft sheet-iron trough 8 in wide with 5-in sides, its
    high end 18 in over the bench top and overhanging the bench end by 18 in, on one pipe post at the bench end,
    falling 6.5 deg to the inspector's end, where its last 9 in lie on the bench top against an end plate. Five
    completed assemblies lie in it (S001 p.109: "The slide is used for the completed assembly only, and delivers the
    completed assemblies close in front of the inspector"): three queued at the low end, two on the way; places are
    seeded estimates. Three materials as before (sheet, machined small parts, forging). Origin: the bench top under the
    slide's middle; the high end at local +X. lod2 two slabs and the post."""
    L, run, W, H, t = SLIDE14["L"] / 2, SLIDE14["run"], SLIDE14["W"], SLIDE14["H"], SLIDE14["t"]
    xk = -L + run
    theta = math.atan2(SLIDE14["z_tip"], L - xk)
    xp = L - SLIDE14["overhang"] - SLIDE14["post_in"]                          # the post, at the bench's high end
    zp = _slide14_z(xp)
    mb = MB()
    flat0, flat1 = Vector((-L, 0, 0)), Vector((xk, 0, 0))
    inc0, inc1 = Vector((xk, 0, 0)), Vector((L, 0, SLIDE14["z_tip"]))
    nrm = Vector((-math.sin(theta), 0, math.cos(theta)))                       # up, square to the incline
    if lod == 2:
        mb.beam(flat0 + Vector((0, 0, H / 2)), flat1 + Vector((0, 0, H / 2)), W, H, SHEET, up=(0, 0, 1))
        mb.beam(inc0 + nrm * (H / 2), inc1 + nrm * (H / 2), W, H, SHEET, up=(0, 0, 1))
        vcyl(mb, xp, 0.0, 0.0, zp, SLIDE14["post_r"], 4, SHEET)
        return mb
    for (a, b, up) in ((flat0, flat1, Vector((0, 0, 1))), (inc0, inc1, nrm)):
        mb.beam(a + up * (t / 2), b + up * (t / 2), W, t, SHEET, up=(0, 0, 1))                     # bottom
        for sg in (-1, 1):                                                                         # the two sides
            off = Vector((0, sg * (W - t) / 2, 0)) + up * (H / 2)
            mb.beam(a + off, b + off, t, H, SHEET, up=(0, 0, 1))
    mb.box(-L, -L + t, -W / 2, W / 2, 0.0, H, SHEET)                           # end plate at the low end
    n = 8 if lod == 0 else 6
    vcyl(mb, xp, 0.0, 0.02, zp, SLIDE14["post_r"], n, SHEET)                   # the post, on a foot flange
    mb.box(xp - 0.12, xp + 0.12, -0.12, 0.12, 0.0, 0.02, SHEET)
    # completed assemblies, crown downhill: the first against the end plate on the flat, two queued behind it on the
    # incline, two on the way down (seeded; the assembly is 0.9 ft from crown to big end)
    rng = random.Random(1301)
    x0 = -L + t + P["piston_L"] * IN / 2 + 0.01                               # crown 0.01 ft off the end plate
    for k, x in enumerate((x0, x0 + 0.95, x0 + 1.9, -1.2, 3.4)):
        psi = math.radians(180 + rng.uniform(-3, 3))
        swing = rng.uniform(-5, 5)
        if k == 0:
            _pr_lying_n(mb, Vector((x, 0.0, t)), psi, swing, rng, SLIDE_SHEET_N)
            continue
        sub = MB()
        _pr_lying_n(sub, Vector((0.0, 0.0, 0.0)), psi, swing, rng, SLIDE_SHEET_N)
        z = _slide14_z(x)
        _append_tilted(mb, sub, (x, 0.0, z + t), theta)
    return mb


CAN = {"r": 0.27, "h": 0.5, "t": 0.012, "fill": 0.42, "n": {0: 12, 1: 12}, "seed": 3302}


def can_parts(lod):
    """prop.bg.can_parts (machinery pass 33): an open sheet-iron can of small parts (S001 p.272: pieces moved "in a
    box or can"; hist_r18: R110 "pistons in cans"), 6.5 in across and 6 in high (estimate), filled to about 5 in with
    pins, nuts and bolts (a heap of small machined pieces, estimate). Black sheet (mat.mach.sheet_steel, the slot of
    the trough linings) and the small-parts alias. Origin: the surface under the can's centre. lod2 a box."""
    r, h, t, f = CAN["r"], CAN["h"], CAN["t"], CAN["fill"]
    mb = MB()
    if lod == 2:
        mb.box(-r, r, -r, r, 0.0, h, SHEET, skip=("-z",))
        return mb
    n = CAN["n"][lod]
    tube(mb, Vector((0, 0, 0)), Vector((0, 0, h)), r, r - t, n, SHEET)
    cyl_axis(mb, Vector((0, 0, 0)), Vector((0, 0, f - 0.04)), r - t, n, CI_MACH)        # the fill (closed body)
    rng = random.Random(CAN["seed"])
    for k in range(7):                                                                  # pieces on top of the fill
        a, q = rng.uniform(0, 2 * math.pi), rng.uniform(0, r - t - 0.06)
        c = Vector((q * math.cos(a), q * math.sin(a), f - 0.04))
        if k % 3 == 0:
            _pin(mb, c, rng.uniform(0, math.pi))
        elif k % 3 == 1:
            _nut(mb, c, 0.0)
        else:
            _bolt(mb, c, rng.uniform(0, math.pi))
    return mb


# Machinery pass mach-blockg (D202 ruling 2): the State B part supply at the vises of the new-style piston-and-rod
# bench, from S001's text (pp.106-109), not from the plates. What each man has at hand:
#  - operation 1: the pistons, which "come to the piston-and-rod-assembling bench with the pins in the pistons" (p.106),
#    and oil ("Drive out pin, oil pin, enter pin-end in piston", p.108; the old style's "box of oil", p.108, with
#    "Operations, tools, and benches ... the same as now used", p.106);
#  - between operations 1 and 2: the pistons "placed on the bench after operation 1, ready to hand to the man who
#    performs operation 2" (p.109), their pins entered at one end only;
#  - operation 2: the rods, which "come to the bench by themselves" (p.106), and the pinch screws;
#  - operation 3: the cotter pins (p.108). Its output goes on the slide (p.109).
# Counts, poses and the oil box's size are estimates. Probe-lit, outside the bake record (BG_LATE_ASSETS).
SUPPLY = {"piston_pitch": 3.95, "pins_rows": 2, "pins_cols": 3, "pin_out": 1.2, "rods": 4, "rod_pitch": 2.35,
          "oil": (6.0, 4.0, 1.25, 0.85, 0.04), "seed": 4501}


def _pistons_up(mb, n_rows, n_cols, lod, rng, pin_out=0.0):
    """Pistons standing on their skirts, crowns up, pins across (S001 p.106: they come with the pins in them), in
    n_rows x n_cols at SUPPLY piston_pitch, centred on the origin; with pin_out the pin of each sticks out that many
    inches on one side (entered at one end only, S001 p.108 operation 1)."""
    pitch = SUPPLY["piston_pitch"] * IN
    R = P["piston_d"] / 2 * IN
    for i in range(n_rows):
        for j in range(n_cols):
            x = (j - (n_cols - 1) / 2) * pitch + rng.uniform(-0.01, 0.01)
            y = (i - (n_rows - 1) / 2) * pitch + rng.uniform(-0.01, 0.01)
            a = rng.uniform(-0.35, 0.35)
            side = Vector((math.cos(a), math.sin(a), 0.0))
            r = piston(mb, (x, y, 0.0), (0, 0, 1), lod, detail=lod < 2, pin_dir=tuple(side))
            if pin_out and r:
                c, s = r
                cyl_axis(mb, c + s * (R - 0.05 * IN), c + s * (R + pin_out * IN), P["pin_d"] / 2 * IN, seg(lod, 10), STL_MACH)


def wip_piston_pins(lod):
    """prop.bg.wip.piston_pins (mach-blockg): six Model T pistons with their pins in them (S001 p.106), standing on
    their skirts in two rows of three, as they come to the bench for operation 1. Origin: the surface under the group's
    centre; rows along local X. About 0.98 x 0.65 ft, 0.34 ft high. Machined gray iron, steel pins, brass bush ends."""
    mb = MB()
    _pistons_up(mb, SUPPLY["pins_rows"], SUPPLY["pins_cols"], lod, random.Random(SUPPLY["seed"]))
    return mb


def wip_piston_pin_out(lod):
    """prop.bg.wip.piston_pin_out (mach-blockg): two pistons after operation 1 (S001 p.108: "Drive out pin, oil pin,
    enter pin-end in piston"), standing on their skirts side by side with each pin entered at one end only and
    sticking out 1.2 in (estimate), placed on the bench "ready to hand to the man who performs operation 2" (p.109).
    Origin: the surface under the pair's centre; pair along local X."""
    mb = MB()
    _pistons_up(mb, 1, 2, lod, random.Random(SUPPLY["seed"] + 1), pin_out=SUPPLY["pin_out"])
    return mb


def wip_rods(lod):
    """prop.bg.wip.rods (mach-blockg): four loose connecting rods lying flat side by side, end for end (S001 p.106:
    "The rods come to the bench by themselves"), as they lie at operation 2. Rod as the P table (S001 p.197:
    drop forging, capped and babbitted, pinch screw in the top eye). Origin: the surface under the group's centre;
    rods along local X, side by side along local Y. lod2 one box."""
    n, pitch = SUPPLY["rods"], SUPPLY["rod_pitch"] * IN
    half = (P["rod_cc"] * IN) / 2
    mb = MB()
    if lod == 2:
        w = (n - 1) * pitch / 2 + 1.3 * IN
        mb.box(-half - P["big_ro"] * IN, half + P["big_ro"] * IN, -w, w, 0.0, P["big_w"] * IN, CI_RAW, skip=("-z",))
        return mb
    rng = random.Random(SUPPLY["seed"] + 2)
    for k in range(n):
        y = (k - (n - 1) / 2) * pitch
        sg = 1 if k % 2 == 0 else -1                           # end for end
        a = math.radians(rng.uniform(-4.0, 4.0))
        u = Vector((math.cos(a), math.sin(a), 0.0)) * sg
        c = Vector((rng.uniform(-0.02, 0.02), y, 0.0))
        S = c - u * half + Vector((0, 0, P["small_w"] / 2 * IN))
        B = c + u * half + Vector((0, 0, P["big_w"] / 2 * IN))
        conrod(mb, S, B, (0, 0, 1), lod)
    return mb


def oil_box(lod):
    """prop.bg.oil_box (mach-blockg): a shallow open sheet-iron box of oil for dipping the pin (S001 p.108, old style
    operation 2: "Oil pin, by dipping end in box of oil"; p.106: operations and tools the same in the new style, where
    operation 1 oils the pin). 6 x 4 in, 1.25 in deep, oil to 0.85 in: estimates. Black sheet for box and oil (no new
    material). Origin: the surface under the box centre; long side along local X."""
    L, W, H, F, t = (v * IN for v in SUPPLY["oil"])
    mb = MB()
    if lod == 2:
        mb.box(-L / 2, L / 2, -W / 2, W / 2, 0.0, H, SHEET, skip=("-z",))
        return mb
    mb.box(-L / 2, L / 2, -W / 2, W / 2, 0.0, t, SHEET)
    mb.box(-L / 2, L / 2, -W / 2, -W / 2 + t, t, H, SHEET)
    mb.box(-L / 2, L / 2, W / 2 - t, W / 2, t, H, SHEET)
    mb.box(-L / 2, -L / 2 + t, -W / 2 + t, W / 2 - t, t, H, SHEET)
    mb.box(L / 2 - t, L / 2, -W / 2 + t, W / 2 - t, t, H, SHEET)
    mb.box(-L / 2 + t, L / 2 - t, -W / 2 + t, W / 2 - t, t, F, SHEET)          # the oil
    return mb


ASSETS = {
    "mach.bg.lathe": lathe,
    "mach.bg.drill_press": drill_press,
    "mach.bg.miller": miller,
    "mach.bg.chain_elevator": chain_elevator,
    "prop.bg.bench_flat": bench_flat,
    "prop.bg.bench_motor": bench_motor,
    "prop.bg.bench_piston": bench_piston,
    "prop.bg.vise_piston": vise_piston,
    "prop.bg.inspect_block": inspect_block,
    "prop.bg.wip.cylinder_block": cylinder_block,
    "prop.bg.rack_stock": rack_stock,
    "prop.bg.rack_flywheel": rack_flywheel,
    "prop.bg.pile_castings": pile_castings,
    "prop.bg.wip.piston_rod": wip_piston_rod,
    "prop.bg.wip.rod_parts": wip_rod_parts,
    "prop.bg.wip.piston_rod_block": wip_piston_rod_block,
    "prop.bg.wip.pr_pile": wip_pr_pile,
    "prop.bg.wip.rod_heap": wip_rod_heap,
    "prop.bg.tote_assemblies": tote_assemblies,
    "prop.bg.wip.drill_jig": wip_drill_jig,
    "prop.bg.wip.mill_work": wip_mill_work,
    "prop.bg.wip.main_caps": wip_main_caps,
    "mach.bg.motor_test_block": motor_test_block,
    "prop.bg.line_pipe_27": line_pipe_27,
    "prop.bg.trough_27": trough_27,
    "mach.bg.shaft_hung.20ft": shaft_hung,
    "mach.bg.belt_drop_hung": belt_drop_hung,
    "mach.bg.belt_jack": belt_jack,
    "mach.bg.duct_run": duct_run,
    "mach.bg.belt_jack_8ft": belt_jack_span(LB_SPAN_LONG),
    "mach.bg.belt_jack_2ft": belt_jack_span(LB_SPAN_SHORT),
    "prop.bg.work_slide": work_slide,
    "prop.bg.sort_shelves": sort_shelves,
    "prop.bg.cloth_draped": cloth_draped,
    "prop.bg.wheel_spoked": wheel_spoked,
    "prop.bg.pipe_stanchion": pipe_stanchion,
    "mach.bg.pipe_6in_r112": pipe_6in_r112,
    "mach.bg.pipe_r112_cap": pipe_r112_cap,
    "mach.bg.pipe_r112_nw_end": pipe_r112_nw_end,
    "mach.bg.pipe_lattice": pipe_lattice,
    "mach.bg.pipe_drop": pipe_drop,
    "mach.bg.pipe_column": pipe_column,
    "prop.bg.flywheel_stock": flywheel_stock,
    "prop.bg.wip.pr_stand": wip_pr_stand,
    "prop.bg.wip.litter": wip_litter,
    "prop.bg.can_parts": can_parts,
    "prop.bg.work_slide_sheet": work_slide_sheet,
    "prop.bg.wip.piston_pins": wip_piston_pins,
    "prop.bg.wip.piston_pin_out": wip_piston_pin_out,
    "prop.bg.wip.rods": wip_rods,
    "prop.bg.oil_box": oil_box,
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
    # pass five: "work" of a workpiece = the point its man's tool tip or fingers act on (top at the origin)
    "prop.bg.wip.piston_rod": {"work": (0.0, 0.0, P["piston_d"] * IN)},
    "prop.bg.wip.rod_parts": {"work": (0.0, 0.0, 2 * P["big_ro"] * IN)},
    "prop.bg.wip.main_caps": {"work": (0.0, 0.0, (1.3 + 0.6) * IN)},
    "prop.bg.wip.drill_jig": {"work": (0.0, 0.0, 0.27)},
    "prop.bg.wip.mill_work": {"work": (0.0, 0.0, MILL["work_h"])},
    # test block: the attendant's feet (facing local +Y) and the side of the motor at his hands
    "mach.bg.motor_test_block": {"operator": (1.8, -2.35, 0.0), "work": (1.8, -0.55, TB["axis"] + 0.45),
                                 "coupling": (-0.76, 0.0, TB["axis"])},
}
# Plan footprint (plant feet, local frame, [x0, x1, y0, y1]) used by the layer generator for
# clearance checks; measured from lod0 below and written to the build report.
STATE = {"mach.bg.chain_elevator": "B", "prop.bg.rack_flywheel": "B", "prop.bg.wip.pr_pile": "B", "prop.bg.line_pipe_27": "A",
         "prop.bg.trough_27": "A", "prop.bg.work_slide": "B", "prop.bg.sort_shelves": "B", "prop.bg.cloth_draped": "A",
         "prop.bg.wheel_spoked": "B", "prop.bg.pipe_stanchion": "B", "prop.bg.flywheel_stock": "B",
         "prop.bg.work_slide_sheet": "B", "prop.bg.inspect_block": "B",
         "prop.bg.wip.piston_pins": "B", "prop.bg.wip.piston_pin_out": "B", "prop.bg.wip.rods": "B", "prop.bg.oil_box": "B"}
PHOTOS = {
    "mach.bg.lathe": ["R001", "R113", "R040"],
    "mach.bg.drill_press": ["R001", "R113", "R118"],
    "mach.bg.miller": ["R001", "R040"],
    "mach.bg.chain_elevator": ["R006"],
    "prop.bg.bench_flat": ["R110", "R111", "R112"],
    "prop.bg.bench_motor": ["R113", "R114"],
    "prop.bg.bench_piston": ["R110", "R111", "R112"],
    "prop.bg.vise_piston": ["R110", "R111", "R112"],
    "prop.bg.inspect_block": [],
    "prop.bg.wip.cylinder_block": ["R113", "R114", "R116"],
    "prop.bg.rack_stock": ["R114", "R118", "R002"],
    "prop.bg.rack_flywheel": ["R004"],
    "prop.bg.pile_castings": ["R041", "R006"],
    "prop.bg.wip.piston_rod": ["R110", "R111", "R112"],
    "prop.bg.wip.rod_parts": ["R110", "R112"],
    "prop.bg.wip.piston_rod_block": ["R110", "R111", "R112"],
    "prop.bg.wip.pr_pile": ["R110", "R112"],
    "prop.bg.wip.rod_heap": ["R110", "R112"],
    "prop.bg.tote_assemblies": ["R109", "R114", "R110"],
    "prop.bg.wip.drill_jig": ["R118", "R040"],
    "prop.bg.wip.mill_work": ["R040"],
    "prop.bg.wip.main_caps": ["R113"],
    "mach.bg.motor_test_block": ["R033", "R080"],
    "prop.bg.line_pipe_27": ["R001"],
    "prop.bg.trough_27": ["R001"],
    "mach.bg.shaft_hung.20ft": ["R004", "R110", "R111", "R112"],
    "mach.bg.belt_drop_hung": ["R113", "R001"],
    "mach.bg.belt_jack": ["R004", "R112"],
    "mach.bg.duct_run": ["R112"],
    "mach.bg.belt_jack_8ft": ["R001", "R112"],
    "mach.bg.belt_jack_2ft": ["R001", "R112"],
    "prop.bg.work_slide": ["R112", "R111"],
    "prop.bg.sort_shelves": ["R112"],
    "prop.bg.cloth_draped": ["R108"],
    "prop.bg.wheel_spoked": ["R002"],
    "prop.bg.pipe_stanchion": ["R002"],
    "mach.bg.pipe_6in_r112": ["R112", "R004"],
    "mach.bg.pipe_r112_cap": ["R004"],
    "mach.bg.pipe_r112_nw_end": ["R112", "R004"],
    "mach.bg.pipe_lattice": ["R004"],
    "mach.bg.pipe_drop": ["R004"],
    "mach.bg.pipe_column": ["R004"],
    "prop.bg.flywheel_stock": ["R004"],
    "prop.bg.wip.pr_stand": ["R110", "R111", "R112"],
    "prop.bg.wip.litter": ["R110", "R112", "R001"],
    "prop.bg.can_parts": ["R110", "R111"],
    "prop.bg.work_slide_sheet": [],   # mach-slide: drawn from S001 p.104, no plate
    # mach-blockg: the State B part supply, from S001's text (pp.106-109), no plate
    "prop.bg.wip.piston_pins": [],
    "prop.bg.wip.piston_pin_out": [],
    "prop.bg.wip.rods": [],
    "prop.bg.oil_box": [],
}
LM_PX = {"mach.bg.chain_elevator": 256, "prop.bg.bench_flat": 128, "prop.bg.bench_motor": 128, "prop.bg.bench_piston": 128, "mach.bg.lathe": 128,
         "mach.bg.miller": 128, "mach.bg.drill_press": 128, "prop.bg.rack_stock": 128, "prop.bg.rack_flywheel": 128,
         "mach.bg.motor_test_block": 128, "prop.bg.sort_shelves": 128}


def main():
    BE.reset()
    BE.winding_selftest()
    revolve_selftest()
    mats = BE.make_materials()
    # machinery pass 8: "-- --only <id-prefix>" builds the matching assets only and merges their entries
    # into the existing build report (the other assets' raw exports are left as they are)
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = tuple(argv[argv.index("--only") + 1].split(",")) if "--only" in argv else None
    out = os.path.join(ROOT, BE.BP.BACKGROUND_BUILD)
    report = json.load(open(out)) if only and os.path.exists(out) else {}
    for aid, fn in ASSETS.items():
        if only and not aid.startswith(only):
            continue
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
            if aid in MAT_MERGE:
                mb.f = [(idx, MAT_MERGE[aid].get(m, m)) for idx, m in mb.f]
            if lod == 2 and aid.startswith("prop.bg.wip."):
                # a workpiece beyond 45 m is a few pixels: one material, one draw call at that level
                mb.f = [(idx, WIP_FAR_MAT.get(aid, CI_RAW)) for idx, _m in mb.f]
            ob = BE.to_object(mb, f"{aid}_lod{lod}", mats)
            if aid in SMOOTH or aid in SMOOTH_DEG_OF:
                ob.data.shade_smooth()
                ob.data.set_sharp_from_angle(angle=math.radians(SMOOTH_DEG_OF.get(aid, SMOOTH_DEG)))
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
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(report, open(out, "w"), indent=1)
    bad = [a for a, r in report.items() if not r["uv2"]["pass"]]
    print(f"[bg] UV2 check: {len(report) - len(bad)} of {len(report)} pass" + (f"; FAIL: {bad}" if bad else ""))


if __name__ == "__main__":
    main()
