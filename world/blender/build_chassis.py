"""Slice 2 (chassis final assembly, State B, April 1914): the Model T chassis in its stages, its
components, the elevated chain lines and their supply equipment.

Run headless from the repository root, then pack:

    blender -b --factory-startup -P world/blender/build_chassis.py -- [--only <id-prefix>]
    npx tsx world/tools/pack_mach.ts --generator build_chassis.py

Raw exports go to build/assets/{mach,prop,part}/<id>.glb (git-ignored); the manifest entries are
merged into assets/manifest.json (bytes and compression are filled in by pack_mach.ts).
Deterministic (no random numbers).

Every dimension is read from a sim parameter (sim/params/chassis_B.json: one truth per
dimension), cited to a source id with a locator, or marked `estimate` with a reason; the records
go into each manifest entry's `dimensions`. Reference: docs/research/slice2_build_dossier.md
(sections 3, 4, 6) and the rulings of D103. Plates read for form only (R007, R008, R011, R013,
R016, R017; S001 leaves 160-171): nothing is traced or textured from them.

Frames and origins (docs/interfaces/world_scene.md sec.5-6; glTF +Y up; Blender is Z-up and the
exporter maps Blender (x, y, z) to glTF (x, z, -y)):

- Line pieces (mach.chassis.*): the line runs towards local +X (glTF +X), as the magneto line
  pieces do; origin at floor level on the line axis (centre between the two rails). The layout
  turns them so that +X points along travel (State B: plant north).
- Chassis stages (part.chassis.<stage>): +X = direction of travel = front of the car (radiator
  end); glTF -Z (Blender +Y) = the car's left (driver's) side; origin on the car's centre line,
  midway between the axle centres, at the level where the axles rest on the rails (the underside
  of the front-axle beam and the rear-axle housing tubes: 'the chassis slid on its axles', S001
  p.138). Placed on a line: origin = line axis at rail-top height (sim parameter per line).
  Socket 'ground' = the wheels' contact plane under the origin, for the stages on wheels when
  they run on the roller frames and the floor. Sockets 'mount_<component>' give the pose of each
  component that a later stage adds (a hoisted engine is brought to mount_engine and so on).
- Components (part.model_t.*): each in its own frame, axes as the chassis; origin at the point
  named in its notes (its mount point on the chassis), so that component at
  part.chassis.<stage>_socket_mount_<component> sits where the next stage draws it.
"""

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402,F401
from mathutils import Euler, Matrix, Vector  # noqa: E402

from lib_mach import (IN, MeshBuilder, bbox_gltf, clear_scene, empty, end_grain_for,  # noqa: E402
                      export_glb, rotx, roty, rotz, to_object, tr, write_json)
import build_paths as BP  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
GENERATOR = "world/blender/build_chassis.py + world/tools/pack_mach.ts"
RIGHTS = ("Procedural geometry and factor-only materials authored by script; no photograph or "
          "restricted source is embedded or used as texture input.")

# ------------------------------------------------------------------ params


def _load_params():
    out = {}
    with open(os.path.join(REPO, "sim", "params", "chassis_B.json")) as fh:
        for p in json.load(fh)["params"]:
            out[p["id"]] = p
    return out


PARAMS = _load_params()
_TO_IN = {"in": 1.0, "ft": 12.0}


def P(pid):
    p = PARAMS[pid]
    return float(p["value"]) * _TO_IN.get((p.get("unit") or "").split(" ")[0], 1.0)


def DP(name, pid):
    p = PARAMS[pid]
    return {"name": name, "value": p["value"], "unit": p.get("unit"), "param": pid,
            "source": p.get("source"), "locator": p.get("locator"), "confidence": p.get("confidence")}


def DS(name, value, unit, source, locator, confidence="medium"):
    return {"name": name, "value": value, "unit": unit, "source": source, "locator": locator,
            "confidence": confidence}


def DE(name, value, unit, reason):
    return {"name": name, "value": value, "unit": unit, "source": "estimate", "reason": reason}


def seg(lod, s0, s1, s2):
    return (s0, s1, s2)[lod]


# --------------------------------------------------------------- materials
# Slot names (bound by name in world/materials/library.json; the aliases marked 'slice 2' were
# added with this script, each with its source or estimate there).
JAPAN = "mat.japan_black"          # black japan enamel: frame, axles, pan, dash, spokes, fenders
IRON = "mat.cast_iron"             # bare cast iron: block, head, transmission cover, diff halves
STEEL = "mat.steel_machined"       # bright: shafts, spindles, rods ends, steering column
ROLLED = "mat.steel_rolled"        # black mill-scale: springs, rails, angles, chain
BRASS = "mat.brass"                # radiator shell and filler, hub caps, carburettor body
RUBBER = "mat.rubber_tyre"         # light grey tyres (every plate shows them white)
WOOD = "mat.wood_oiled"            # steering-wheel rim, platform decks, timber
WOOD_RAW = "mat.wood_raw"          # racks, boxes
TERNE = "mat.terne_plate"          # gasoline tank (prints light in R007, R017)
TERNE_STOCK = "mat.terne_plate_stock"   # machinery pass 25: the staged tanks; library alias of the same slot with a
                                        # world-space tone variation from tank to tank (static stock only: on a
                                        # moving chassis a world-space tone would slide over the tank)
CASING_LIGHT = "mat.paint_light"   # drive casings above the dark band (R017)
PAINTED = "mat.cast_iron_painted"  # painted iron and steel of the line (stands, idler frame)
CORE = "mat.hole_dark"             # radiator core face, openings

# ---------------------------------------------------------- sourced numbers
WB = 100.0      # wheelbase, S001 p.20 (leaf 41)
GAUGE = 56.0    # tread, S001 p.20 (leaf 41)
H_L2 = P("chassis.B.line2.rail_height")       # 26.75 in, S001 p.139
H_L13 = P("chassis.B.line1_3.rail_height")    # 24.5 in, S001 p.139
LINE_LEN = P("chassis.B.line.length")         # 300 ft working (D103 C2)
LINE_PLAN = P("chassis.B.line.length_plan")   # 327 ft chain run on the plan (D103 C2)
STARTER_LEN = P("chassis.B.starting_drive.length")  # 32.5 ft

S001_P20 = ("S001", "p.20 (leaf 41): 'The 1914 \"Model T\" Ford car is 56-inch gauge, 100-inch wheel base, "
            "has wood-spoke wheels'")
DIM_WB = DS("wheelbase", WB, "in", *S001_P20, confidence="high")
DIM_GAUGE = DS("gauge (tread)", GAUGE, "in", *S001_P20, confidence="high")

# ------------------------------------------------------------ estimates
WHEEL_D = 30.0          # overall tyre diameter
TYRE_F, TYRE_R = 3.0, 3.5
AXLE_SEAT = 13.5        # wheel contact to the rail seat (axle underside)
AXLE_Z = WHEEL_D / 2 - AXLE_SEAT   # axle centre above the origin (+1.5 in)
FR_TOP = 25.0 - AXLE_SEAT          # frame top above origin (25 in above the ground)
FR_D = 4.0              # side-rail channel depth
FR_FL = 1.5             # channel flange
FR_W = 32.0             # frame width outside
FR_FRONT = WB / 2 + 10.0     # front end of the side rails (x)
FR_REAR = -(WB / 2 + 22.0)   # rear end
TANK_D, TANK_L = 11.0, 26.0
ENGINE_MOUNT_X = 28.0     # rear face of the block: block front + timing cover 6 in behind the radiator
TORQUE_REAR_TO_UJ = WB / 2 + ENGINE_MOUNT_X - 21.0   # rear axle centre to the universal ball (57 in)
BALL_X = WB / 2 - (ENGINE_MOUNT_X - 18.0)   # front radius-rod ball under the flywheel housing
STEER_WHEEL_D = 15.0

D_WHEEL = DE("wheel and tyre", "30 in overall; tyres 30 x 3 front, 30 x 3 1/2 rear; 12 wood spokes; clincher "
             "rims; brass hub caps", "in",
             "ESTIMATE (dossier sec.4: 'wheel diameter 30 in (estimate', Model T 30 x 3 and 30 x 3 1/2 tyres, period "
             "general knowledge, not in a held source; S001 p.20 'wood-spoke wheels'). R016 side-on view read against "
             "the 100 in wheelbase gives about 32 in (+-3) including perspective; 30 kept. Spoke count read on R017 "
             "(12 visible on the near wheel). White tyres in every plate (R013, R016, R017)")
D_AXLE_SEAT = DE("axle seat to ground", AXLE_SEAT, "in",
                 "ESTIMATE: wheel radius 15 in minus half an axle-beam / housing-tube depth (about 1.5 in); front "
                 "beam and rear tubes taken at the same level so the chassis slides level on the rails. "
                 "Consequence: on wheels, the origin is 13.5 in above the ground")
D_FRAME = DE("frame", "side rails %g in channel (%g in flanges), %g in wide outside, %g in long (%g in ahead of "
             "the front axle, %g in behind the rear axle), top %g in above the ground" %
             (FR_D, FR_FL, FR_W, FR_FRONT - FR_REAR, FR_FRONT - WB / 2, -FR_REAR - WB / 2, FR_TOP + AXLE_SEAT), "in",
             "ESTIMATE (dossier sec.4: 'frame length and width not sourced (estimate: frame about 11 ft x 2.8 ft)'; "
             "gap G11). Length 132 in = the dossier's 11 ft; width 32 in inside its 2.8 ft; channel depth and "
             "ride height by proportion against the 30 in wheels on R016 and R017")


# ================================================================= REGISTRY
REGISTRY = []


def asset(aid, state, photo_refs, dims, notes="", lod_note=None, uv2=None):
    def deco(fn):
        REGISTRY.append(dict(id=aid, state=state, photoRefs=photo_refs, dims=dims, notes=notes, fn=fn,
                             lodNote=lod_note, uv2=uv2))
        return fn
    return deco


# ============================================================ COMPONENTS
# All in inches, Blender axes: +X front, +Y left, +Z up.

def channel_x(mb, x0, x1, y, z_top, depth, flange, t, outward, mat):
    """Channel along X with the web vertical at y and the flanges pointing to `outward` (+1/-1)."""
    s = outward
    yw0, yw1 = (y, y + s * t) if s > 0 else (y + s * t, y)
    mb.box_between((x0, min(yw0, yw1), z_top - depth), (x1, max(yw0, yw1), z_top), mat)
    for zz in (z_top - t, z_top - depth):
        ya, yb = y, y + s * flange
        mb.box_between((x0, min(ya, yb), zz), (x1, max(ya, yb), zz + t), mat)


def leaf_spring(mb, lod, x, y_half, z_eye, camber, leaves, width, mat=ROLLED):
    """Transverse semi-elliptic spring across Y, eyes at (x, +-y_half, z_eye), the centre arched
    up by `camber`; each leaf a curved strip (prism of its arc profile), shorter leaves stacked on
    top. lod2: the master leaf and the stack as one thick strip."""
    n = seg(lod, 10, 6, 4)
    t = 0.28
    M = Matrix(((0, 0, 1, x - width / 2), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    stack = leaves if lod < 2 else 1
    for k in range(stack):
        lh = y_half * (1.0 - 0.13 * k)
        th = t if lod < 2 else t * leaves * 0.7
        lower, upper = [], []
        for i in range(n + 1):
            u = -1 + 2 * i / n
            yy = u * lh
            zz = z_eye + camber * (1 - u * u) + k * t
            lower.append((yy, zz))
            upper.append((yy, zz + th))
        poly = lower + list(reversed(upper))
        mb.prism(poly, width, mat, M)
    if lod < 2:
        for s in (-1, 1):   # spring eyes
            mb.cyl(0.55, width, 6, mat, tr(x - width / 2, s * y_half, z_eye + 0.1) @ roty(90))


def frame_mesh(mb, lod):
    """Pressed-steel frame as it reaches the side line: two side rails, front, rear and middle
    cross members (milestone 'frame', the unit before op 1)."""
    yo = FR_W / 2
    for s in (-1, 1):
        # side rail: web at the outside, flanges inward (estimate)
        channel_x(mb, FR_REAR, FR_FRONT, s * yo, FR_TOP, FR_D, FR_FL, 0.19, -s, JAPAN)
        if lod < 2:
            # front horn down to the front cross member
            mb.box_between((FR_FRONT - 4, s * yo - (0.19 if s > 0 else 0), FR_TOP - FR_D - 1.0),
                           (FR_FRONT, s * yo + (0 if s > 0 else 0.19), FR_TOP - FR_D), JAPAN)
    mb.box_between((FR_FRONT - 4.5, -yo, FR_TOP - FR_D - 1.5), (FR_FRONT - 0.5, yo, FR_TOP - FR_D + 1.0), JAPAN)
    mb.box_between((FR_REAR + 0.5, -yo, FR_TOP - 4.5), (FR_REAR + 5.0, yo, FR_TOP), JAPAN)
    mb.box_between((10.0, -yo, FR_TOP - 3.0), (12.0, yo, FR_TOP - 1.0), JAPAN)


def brackets_mesh(mb, lod):
    """Mud-guard (fender) iron and running-board brackets riveted on by the press at the side
    line (op 1, 'brackets'): three per side, in the chassis frame."""
    yo = FR_W / 2
    for s in (-1, 1):
        for xb in (WB / 2 - 14, 6.0, -WB / 2 + 18):
            mb.box_between((xb - 0.75, min(s * yo, s * (yo + 7.5)), FR_TOP - 3.0),
                           (xb + 0.75, max(s * yo, s * (yo + 7.5)), FR_TOP - 2.4), JAPAN)
            if lod < 2:
                mb.box_between((xb - 0.6, min(s * (yo + 6.8), s * (yo + 7.5)), FR_TOP - 6.0),
                               (xb + 0.6, max(s * (yo + 6.8), s * (yo + 7.5)), FR_TOP - 2.4), JAPAN)


def springs_mesh(mb, lod):
    """The two transverse springs with their clips (op 2, 'springs'), in the chassis frame:
    front under the front cross member, rear arched under the rear cross member."""
    x_f = WB / 2
    leaf_spring(mb, lod, x_f, 15.0, AXLE_Z + 2.2, 2.6, 6, 2.0)
    leaf_spring(mb, lod, -WB / 2, 22.0, AXLE_Z + 3.5, 4.2, 7, 2.25)
    if lod < 2:
        for x, z in ((x_f, AXLE_Z + 2.2 + 2.6 + 1.6), (-WB / 2, AXLE_Z + 3.5 + 4.2 + 1.9)):
            for s in (-1, 1):
                mb.box_between((x - 1.4, s * 1.5 - 0.25, z - 1.0), (x + 1.4, s * 1.5 + 0.25, FR_TOP - FR_D + 0.5), ROLLED)


def _arc_xz(mb, cx, cz, r0, r1, a0, a1, n, y0, y1, mat):
    """Curved sheet in the XZ plane (annular sector, angles from +X towards +Z) extruded y0..y1."""
    inner = [(cx + r0 * math.cos(a0 + (a1 - a0) * i / n), cz + r0 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    outer = [(cx + r1 * math.cos(a0 + (a1 - a0) * i / n), cz + r1 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    poly = outer + list(reversed(inner))
    M = Matrix(((1, 0, 0, 0), (0, 0, 1, y0), (0, 1, 0, 0), (0, 0, 0, 1)))
    mb.prism(list(reversed(poly)), y1 - y0, mat, M)


def front_guards_mesh(mb, lod):
    """Front mud-guards on their irons and the lamp brackets (op 4, 'front_guards'), chassis frame.
    Each guard: a crowned sheet arched over the front wheel, 7 in wide, from ahead of the wheel to
    the dash line where the running board will join."""
    n = seg(lod, 12, 7, 4)
    for s in (-1, 1):
        yc = s * GAUGE / 2
        _arc_xz(mb, WB / 2, AXLE_Z, WHEEL_D / 2 + 2.0, WHEEL_D / 2 + 2.12, math.radians(15), math.radians(165), n,
                yc - 3.5, yc + 3.5, JAPAN)
        # rear apron of the guard down to the bracket at the frame
        mb.box_between((WB / 2 - 20.0, yc - 3.5, FR_TOP - 3.0), (WB / 2 - 16.0, yc + 3.5, FR_TOP - 2.88), JAPAN)
        if lod < 2:
            mb.box_between((WB / 2 - 15.0, min(s * FR_W / 2, yc), FR_TOP - 3.4), (WB / 2 - 13.5, max(s * FR_W / 2, yc), FR_TOP - 2.9), JAPAN)
            # lamp bracket on the frame horn (lamps themselves are not fitted at this line)
            mb.rod((FR_FRONT - 2.0, s * (FR_W / 2 + 0.5), FR_TOP - 2.0), (FR_FRONT - 1.0, s * (FR_W / 2 + 4.0), FR_TOP + 8.0),
                   0.35, 6, JAPAN)


def muffler_mesh(mb, lod):
    """Muffler and exhaust pipe (op 19, 'muffler'), chassis frame: a cylinder 6 in x 22 in under
    the right frame rail behind the transmission, the pipe forward to the manifold."""
    y = -(FR_W / 2 - 5.0)
    zc = FR_TOP - FR_D - 4.5
    mb.lathe([(0.0001, 0), (2.6, 0.2), (3.0, 1.0), (3.0, 21.0), (2.6, 21.8), (0.0001, 22.0)], seg(lod, 12, 8, 6),
             ROLLED, tr(-32.0, y, zc) @ roty(90), False, False)
    mb.rod((-10.0, y, zc), (ENGINE_MOUNT_X - 3.0, -6.5, FR_TOP - FR_D + 2.0), 0.9, seg(lod, 8, 6, 4), ROLLED)
    if lod < 2:
        mb.rod((-32.0, y, zc), (-40.0, y, zc - 0.5), 0.8, 6, ROLLED)


def pans_mesh(mb, lod):
    """Motor pans (op 30, 'pans'): sheet-steel splash pans between the crankcase and the side rails
    from the front cross member back to the dash line, chassis frame."""
    z = FR_TOP - FR_D - 0.2
    for s in (-1, 1):
        mb.box_between((ENGINE_MOUNT_X + 1.0, min(s * 5.8, s * (FR_W / 2 - 0.5)), z),
                       (FR_FRONT - 5.0, max(s * 5.8, s * (FR_W / 2 - 0.5)), z + 0.12), JAPAN)
        if lod < 2:
            mb.box_between((ENGINE_MOUNT_X + 1.0, min(s * 5.8, s * 7.0), z - 1.5),
                           (FR_FRONT - 5.0, max(s * 5.8, s * 7.0), z), JAPAN)


def front_axle_mesh(mb, lod):
    """Forged I-beam front axle with spindles, king-pin bosses, spring perches, wheel spindles
    and the radius rods ('wishbone') converging to the ball under the engine (op 41's globe).
    Frame: origin at the axle centre (x = 0 is the axle line), z = 0 at the rail seat."""
    zc = AXLE_Z
    half = GAUGE / 2 - 2.5   # king pins just inside the wheel planes
    # I-beam: flanges and web, with a slight drop between the perches
    for (y0, y1, z0) in ((-half + 2, -10, zc - 1.25), (-10, 10, zc - 1.5), (10, half - 2, zc - 1.25)):
        mb.box_between((-0.9, y0, z0), (0.9, y1, z0 + 0.35), JAPAN)
        mb.box_between((-0.9, y0, z0 + 2.15), (0.9, y1, z0 + 2.5), JAPAN)
        mb.box_between((-0.22, y0, z0 + 0.35), (0.22, y1, z0 + 2.15), JAPAN)
    for s in (-1, 1):
        # king-pin boss and spindle with the steering arm
        mb.cyl(1.0, 3.6, seg(lod, 10, 6, 4), JAPAN, tr(0, s * half, zc - 1.8))
        mb.rod((0, s * half, zc), (0, s * (GAUGE / 2 + 2.5), zc), 0.65, seg(lod, 8, 6, 4), STEEL)
        if lod < 2:
            mb.rod((0, s * half, zc + 1.2), (-6.5, s * (half - 1.5), zc + 1.6), 0.4, 6, JAPAN)
            # spring perch
            mb.cyl(0.55, 3.0, 6, STEEL, tr(0, s * 15.0, zc + 1.0))
        # radius rods from the beam ends to the ball under the engine
        mb.rod((0.5, s * (half - 3), zc - 0.2), (-BALL_X + 0.6, s * 0.6, zc - 1.0), 0.55, seg(lod, 6, 4, 3), JAPAN)
    if lod < 2:
        mb.lathe([(0.0001, -1.4), (1.3, -0.8), (1.4, 0.0), (1.3, 0.8), (0.0001, 1.4)], seg(lod, 10, 6, 4), JAPAN,
                 tr(-BALL_X, 0, zc - 1.0), False, False)
        # tie rod behind the axle between the steering arms
        mb.rod((-6.5, -(half - 1.5), zc + 1.6), (-6.5, half - 1.5, zc + 1.6), 0.45, 6, JAPAN)


def rear_axle_mesh(mb, lod):
    """Rear axle: split differential housing (two cast halves bolted at the centre flange),
    housing tubes to the wheel bearings, brake drums inside the hubs, torque tube forward to the
    universal-joint ball at the transmission, and the two radius rods.
    Frame: origin at the axle centre line x = 0, z = 0 at the rail seat."""
    zc = AXLE_Z
    seg_r = seg(lod, 14, 8, 6)
    # differential: two bowls meeting at a bolted flange
    prof = [(0.0001, -5.5), (2.5, -5.3), (4.4, -4.2), (5.2, -2.0), (5.5, -0.4), (6.0, -0.4), (6.0, 0.4), (5.5, 0.4),
            (5.2, 2.0), (4.4, 4.2), (2.5, 5.3), (0.0001, 5.5)]
    mb.lathe(prof, seg_r, IRON, tr(0, 0, zc) @ rotx(90), False, False)
    for s in (-1, 1):
        mb.lathe([(2.6, 5.3), (1.75, 9.0), (1.6, GAUGE / 2 - 4.5), (2.0, GAUGE / 2 - 3.5), (1.4, GAUGE / 2 - 1.0)],
                 seg(lod, 10, 6, 4), JAPAN, tr(0, 0, zc) @ rotx(-90 * s), False, True)
        mb.rod((0, s * (GAUGE / 2 - 1.0), zc), (0, s * (GAUGE / 2 + 3.0), zc), 0.75, seg(lod, 8, 6, 4), STEEL)
        # spring perch on the housing
        if lod < 2:
            mb.cyl(0.6, 3.4, 6, STEEL, tr(0, s * 22.0, zc + 1.4))
        # radius rods to the front of the torque tube
        mb.rod((0, s * (GAUGE / 2 - 5.5), zc - 1.0), (TORQUE_REAR_TO_UJ - 9.0, s * 1.4, zc + 0.4), 0.5, seg(lod, 6, 4, 3), JAPAN)
    # torque tube forward (x up to the universal joint ball at the transmission rear)
    tt = TORQUE_REAR_TO_UJ - 5.0
    mb.lathe([(2.0, 5.0), (1.75, 9.0), (1.6, tt - 4.0), (2.2, tt - 2.0), (2.2, tt)], seg(lod, 10, 6, 4), JAPAN,
             tr(0, 0, zc) @ roty(90), False, True)
    if lod < 2:
        mb.lathe([(0.0001, -0.2), (3.0, 0.8), (3.4, 2.6), (3.0, 4.4), (0.0001, 5.0)], seg(lod, 12, 8, 4), JAPAN,
                 tr(tt, 0, zc) @ roty(90), False, False)
        # bolts round the centre flange
        if lod == 0:
            for k in range(8):
                a = 2 * math.pi * k / 8
                mb.box((5.7 * math.cos(a), 0, zc + 5.7 * math.sin(a)), (0.6, 1.6, 0.6), STEEL)




def engine_mesh(mb, lod):
    """Model T engine and transmission unit at block level: cylinder block (four cylinders en
    bloc), detachable head with water outlet, one-piece pressed-steel crankcase that runs back
    under the flywheel and transmission as the oil pan, transmission cover with the three pedals
    and the hand-brake lever, fan, starting crank, intake and exhaust manifolds on the right side,
    carburettor. Frame: +X front, origin at the crankshaft axis under the rear face of the block
    ('mount' point on the chassis); the crankcase arms rest on the frame side rails.
    Overall length and widths are estimates (block about 22 in long)."""
    blk_x0, blk_x1 = 0.0, 22.0       # block from its rear face to the front (timing gear cover)
    zc = 0.0                         # crank axis
    # oil pan / crankcase: front nose to the rear of the transmission
    pan_x0, pan_x1 = -21.0, 25.0
    n = seg(lod, 12, 8, 4)
    prof = []
    for i in range(n + 1):           # half-round bottom section, 6.5 in deep, 9 in wide
        a = math.pi + math.pi * i / n
        prof.append((4.5 * math.cos(a), -2.0 + 4.5 * math.sin(a)))
    poly = [(y, z) for y, z in prof] + [(5.6, 0.6), (-5.6, 0.6)]
    M = Matrix(((0, 0, 1, pan_x0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    mb.prism(list(reversed(poly)), pan_x1 - pan_x0, JAPAN, M)
    # flywheel housing bulge (round) under the transmission cover
    mb.lathe([(0.0001, -0.1), (8.2, 0.0), (8.2, 9.5), (0.0001, 9.6)], seg(lod, 16, 10, 6), JAPAN,
             tr(-18.5, 0, zc) @ roty(90), False, False)
    # crankcase arms to the frame side rails (rear engine support): flat arms at frame level
    for s in (-1, 1):
        mb.box_between((-7.0, s * 4.5, 0.2), (-4.0, s * (FR_W / 2 - 0.2), 1.0), JAPAN)
    # cylinder block
    mb.box_between((blk_x0, -4.1, 0.6), (blk_x1, 4.1, 11.0), IRON)
    if lod < 2:
        # water jacket side plate (left) and the four exhaust ports (right)
        mb.box_between((3.0, 4.1, 4.0), (19.0, 4.5, 9.5), IRON)
        for k in range(4):
            x = blk_x0 + 3.2 + k * 5.2
            mb.cyl(1.0, 1.0, 6, IRON, tr(x, -4.1, 7.6) @ rotx(90))
    # head
    mb.box_between((blk_x0 - 0.3, -4.0, 11.0), (blk_x1 + 0.3, 4.0, 13.2), IRON)
    if lod < 2:
        for k in range(4):   # spark plugs on top of the head
            mb.cyl(0.4, 1.6, 6, STEEL, tr(blk_x0 + 3.2 + k * 5.2, 0.8, 13.2))
        # water outlet neck towards the radiator top tank
        mb.rod((blk_x1 - 2.5, 0, 13.2), (blk_x1 + 5.5, 0, 24.0), 1.2, seg(lod, 8, 6, 4), IRON)
    # timing-gear cover, fan and starting crank at the front
    mb.box_between((blk_x1, -3.6, -2.0), (blk_x1 + 3.0, 3.6, 8.0), IRON)
    mb.rod((blk_x1 + 3.0, 0, 0), (blk_x1 + 9.0, 0, 0), 0.5, 6, STEEL)
    mb.rod((blk_x1 + 9.0, 0, 0), (blk_x1 + 9.0, 0, -6.5), 0.4, 6, STEEL)
    if lod < 2:
        mb.rod((blk_x1 + 9.0, 0, -6.5), (blk_x1 + 12.0, 0, -6.5), 0.5, 6, WOOD)
        mb.rod((blk_x1 + 1.0, 0, 9.5), (blk_x1 + 3.5, 0, 9.5), 0.4, 6, STEEL)  # fan spindle
        for k in range(2):          # two-blade fan
            mb.box((0, 0, 0), (0.3, 14.0, 2.2), ROLLED, tr(blk_x1 + 3.6, 0, 9.5) @ rotx(90 * k + 20))
    # front motor support (to the front cross member)
    mb.box_between((blk_x1 + 1.0, -2.0, -5.5), (blk_x1 + 3.0, 2.0, -2.0), JAPAN)
    # transmission cover (cast iron) on top of the flywheel housing, with the pedals
    mb.box_between((-17.5, -4.5, 0.6), (-1.0, 4.5, 8.5), IRON)
    if lod < 2:
        mb.box_between((-16.5, -3.0, 8.5), (-9.0, 3.0, 9.4), IRON)   # inspection plate
        # three pedals (clutch, reverse, brake) rising through the floor boards, slanted back
        for k, y in enumerate((2.6, 0.0, -2.6)):
            mb.box_between((-8.0, y - 0.35, 8.5), (-7.0, y + 0.35, 15.0), JAPAN)
            mb.box_between((-11.0, y - 1.2, 15.0), (-7.0, y + 1.2, 15.6), JAPAN)
        # hand-brake lever on the left (driver's) side
        mb.rod((-12.0, 6.0, 0.5), (-15.0, 7.0, 20.0), 0.45, 6, JAPAN)
        mb.cyl(0.7, 2.0, 6, JAPAN, tr(-15.0, 7.0, 20.0))
        # manifolds and carburettor on the right side
        mb.rod((2.0, -5.2, 7.6), (20.0, -5.2, 7.6), 1.1, seg(lod, 8, 6, 4), IRON)   # exhaust
        mb.rod((6.0, -4.8, 4.0), (16.0, -4.8, 4.0), 0.8, 6, IRON)                  # intake
        mb.rod((11.0, -4.8, 4.0), (11.0, -7.5, 0.5), 0.8, 6, IRON)
        mb.cyl(1.6, 3.0, seg(lod, 10, 6, 4), BRASS, tr(11.0, -7.5, -2.5))           # carburettor bowl
        # exhaust pipe stub from the manifold downwards (the muffler goes on at the line, ops 19 ff.)
        mb.rod((2.5, -5.2, 7.6), (0.0, -6.5, 0.0), 0.9, 6, IRON)
    # universal-joint socket at the rear of the transmission (torque-tube ball seat)
    mb.cyl(3.2, 3.5, seg(lod, 12, 8, 6), JAPAN, tr(-21.0, 0, 0) @ roty(-90))


ENGINE_LEN = 25.0 + 21.0 + 12.0


def dash_mesh(mb, lod):
    """Dash assembly: dash board (fire wall) with the coil box, the steering column and wheel.
    Frame: origin at the bottom centre of the dash board, where it sits on the frame top; the
    column runs forward and down to the steering gear on the left frame rail."""
    W, H, T = 34.0, 15.0, 1.0
    mb.box_between((-T, -W / 2, 0.0), (0.0, W / 2, H), JAPAN)
    if lod < 2:
        # rolled top edge and side brackets onto the frame rails
        mb.rod((-T / 2, -W / 2, H), (-T / 2, W / 2, H), 0.8, 6, JAPAN)
        for s in (-1, 1):
            mb.box_between((-0.5, s * (FR_W / 2 - 1.2) - 0.6, -0.5), (3.0, s * (FR_W / 2 - 1.2) + 0.6, 4.0), JAPAN)
        # coil box on the driver's face of the dash (rear, -X), right of centre
        mb.box_between((-T - 4.5, -8.0, 7.0), (-T, 2.0, 13.0), WOOD)
        mb.box_between((-T - 4.6, -7.5, 9.5), (-T - 4.5, 1.5, 10.5), BRASS)
    # steering column: from the gear at the left frame rail (forward, low) up and back
    yl = FR_W / 2 - 3.0
    gear = Vector((8.0, yl, -1.0))
    top = Vector((-24.0, yl - 2.0, 26.0))
    mb.rod(tuple(gear), tuple(top), 0.75, seg(lod, 8, 6, 4), STEEL)
    mb.cyl(1.6, 3.0, seg(lod, 10, 6, 4), JAPAN, tr(*gear) @ tr(0, 0, -1.5))   # steering gear case
    # steering wheel square to the column
    d = (top - gear).normalized()
    q = Vector((0, 0, 1)).rotation_difference(d)
    mw = Matrix.Translation(top) @ q.to_matrix().to_4x4()
    R = STEER_WHEEL_D / 2
    mb.torus(R - 0.5, 0.5, seg(lod, 20, 12, 8), seg(lod, 6, 4, 3), WOOD, mw)
    if lod < 2:
        for k in range(4):   # four spokes
            a = math.radians(45 + 90 * k)
            mb.rod(tuple(mw @ Vector((0, 0, 0))), tuple(mw @ Vector((R * 0.9 * math.cos(a), R * 0.9 * math.sin(a), 0))),
                   0.3, 4, JAPAN)
        # spark and throttle quadrant under the wheel
        mb.box((0, 0, -1.5), (5.0, 0.4, 0.6), BRASS, mw)
    return top


def radiator_mesh(mb, lod):
    """Radiator: brass shell with top tank, filler neck and cap, the core face (dark), lower tank
    and the outlet; on two feet that bolt to the front cross member. Origin at the bottom centre
    of the feet."""
    W, Hc, D = 20.0, 22.0, 4.0
    mb.box_between((-D / 2, -W / 2 + 1.2, 2.5), (D / 2, W / 2 - 1.2, 2.5 + Hc), CORE)          # core
    # shell: two side posts, top tank (rounded front), lower tank
    for s in (-1, 1):
        mb.box_between((-D / 2 - 0.2, s * (W / 2 - 1.2), 0.5), (D / 2 + 0.2, s * W / 2, 2.5 + Hc), BRASS)
    mb.box_between((-D / 2 - 0.4, -W / 2, 2.5 + Hc), (D / 2 + 0.4, W / 2, 2.5 + Hc + 4.5), BRASS)
    mb.box_between((-D / 2 - 0.2, -W / 2, 0.5), (D / 2 + 0.2, W / 2, 2.5), BRASS)
    if lod < 2:
        # the front face of the core is shown by a thin bright frame (shell lip)
        mb.box_between((D / 2, -W / 2 + 1.2, 2.5 + Hc - 0.6), (D / 2 + 0.25, W / 2 - 1.2, 2.5 + Hc), BRASS)
        mb.cyl(1.0, 1.6, seg(lod, 10, 6, 4), BRASS, tr(0, 0, 2.5 + Hc + 4.5))        # filler neck
        mb.cyl(1.35, 0.6, seg(lod, 10, 6, 4), BRASS, tr(0, 0, 2.5 + Hc + 6.1))       # cap
        mb.rod((-D / 2, 0, 1.5), (-D / 2 - 5.0, 0, 3.0), 1.0, 6, BRASS)              # outlet to the pump-less inlet
        mb.rod((-D / 2, 0, 2.5 + Hc + 2.0), (-D / 2 - 4.0, 0, 2.5 + Hc + 1.0), 1.0, 6, BRASS)
    for s in (-1, 1):
        mb.box_between((-2.0, s * 7.0 - 1.2, 0.0), (2.0, s * 7.0 + 1.2, 0.5), JAPAN)    # feet


RAD_H = 2.5 + 22.0 + 4.5


def tank_mesh(mb, lod):
    """Gasoline tank: terne-plate cylinder with swaged end seams, filler cap on top, sediment
    bulb and outlet underneath. Lies crosswise on the chassis; frame: origin at the centre of the
    cylinder, axis along Y."""
    R, L = TANK_D / 2, TANK_L
    n = seg(lod, 12, 8, 6)
    mb.lathe([(0.0001, -L / 2), (R - 0.5, -L / 2), (R, -L / 2 + 0.5), (R, L / 2 - 0.5), (R - 0.5, L / 2),
              (0.0001, L / 2)], n, TERNE, rotx(90), False, False)
    if lod < 2:
        for yy in (-L / 2 + 0.6, L / 2 - 0.6):
            mb.torus(R + 0.05, 0.18, n, 3, TERNE, tr(0, yy, 0) @ rotx(90))
        mb.cyl(1.0, 1.2, seg(lod, 10, 6, 4), BRASS, tr(0, -4.0, R - 0.2))
        mb.cyl(0.8, 1.4, 6, BRASS, tr(0, 6.0, -R - 1.3))
        # two cradle straps
        for yy in ((-8.0, 8.0) if lod == 0 else ()):
            mb.torus(R + 0.12, 0.12, n, 3, ROLLED, tr(0, yy, 0) @ rotx(90))


def wheel_mesh(mb, lod, tyre, rear):
    """Wood-spoke artillery wheel on a clincher rim with the tyre; hub flanges, brass hub cap;
    rear wheels with the larger hub flange of the brake drum. Frame: origin at the hub centre, axle
    along Y, the hub cap towards +Y (the outside of a LEFT wheel; right wheels are turned 180
    degrees about Z by their mount sockets). Spins about Y (extras.spin)."""
    R = WHEEL_D / 2
    r_rim = R - tyre
    n = seg(lod, 24, 12, 8)
    m = rotx(-90)   # lathe axis Z -> +Y
    # rounded tyre: inner foot, sides, round crown
    rs = tyre / 2
    tp = [(r_rim, -rs * 0.85)]
    k = seg(lod, 6, 3, 2)
    for i in range(k + 1):
        a = -math.pi / 2 + math.pi * i / k
        tp.append((R - rs + rs * math.cos(a), rs * math.sin(a)))
    tp.append((r_rim, rs * 0.85))
    mb.lathe(tp, n, RUBBER, m, False, False)
    # clincher rim (steel channel)
    if lod < 2:
        mb.lathe([(r_rim - 1.0, -1.1), (r_rim, -1.1), (r_rim, 1.1), (r_rim - 1.0, 1.1)], n, JAPAN, m, False, False)
    # felloe (wood ring under the rim)
    if lod < 2:
        mb.lathe([(r_rim - 2.4, -0.9), (r_rim - 1.0, -0.9), (r_rim - 1.0, 0.9), (r_rim - 2.4, 0.9)], n, JAPAN, m,
                 False, True)
    # spokes
    hub_r = 3.6 if rear else 2.6
    if lod < 2:
        for i in range(12):
            a = 2 * math.pi * i / 12
            p0 = Vector((hub_r * math.cos(a), 0.0, hub_r * math.sin(a)))
            p1 = Vector(((r_rim - 2.0) * math.cos(a), 0.0, (r_rim - 2.0) * math.sin(a)))
            mb.rod(tuple(p0), tuple(p1), 0.62 if i % 2 else 0.58, seg(lod, 6, 4, 3), JAPAN)
    else:
        # lod2: the spoke field as a thin dark disc
        mb.lathe([(0.0001, -0.3), (r_rim, -0.3), (r_rim, 0.3), (0.0001, 0.3)], n, JAPAN, m, False, False)
        mb.lathe([(1.5, 0.3), (1.5, 6.0), (0.0001, 6.1)], 6, BRASS, m, False, False)
        return
    # hub, flanges and cap
    mb.lathe([(0.0001, -2.8), (hub_r + 0.3, -2.4), (hub_r + 0.3, -1.6), (2.0, -1.4), (2.0, 1.4), (hub_r + 0.3, 1.6),
              (hub_r + 0.3, 2.4), (1.4, 2.6), (1.4, 4.2), (0.0001, 4.4)], seg(lod, 12, 6, 6), JAPAN, m, False, False)
    mb.lathe([(1.45, 4.0), (1.5, 5.6), (1.1, 6.0), (0.0001, 6.1)], seg(lod, 12, 6, 6), BRASS, m, False, False)
    if rear and lod < 2:
        mb.lathe([(4.0, -3.6), (5.4, -3.6), (5.4, -1.8), (4.0, -1.8)], seg(lod, 16, 10, 6), JAPAN, m, True, True)


# Mount poses on the chassis (Blender inches, origin = chassis origin). Rotation in degrees.
MOUNT = {
    "axle_front": ((WB / 2, 0.0, 0.0), 0.0),
    "axle_rear": ((-WB / 2, 0.0, 0.0), 0.0),
    "motor": ((ENGINE_MOUNT_X, 0.0, FR_TOP - FR_D + 2.0), 0.0),
    "tank": ((-4.0, 0.0, FR_TOP + TANK_D / 2 + 0.6), 0.0),
    "dash": ((ENGINE_MOUNT_X + 1.0, 0.0, FR_TOP), 0.0),
    "radiator": ((FR_FRONT - 2.5, 0.0, FR_TOP - FR_D + 1.0), 0.0),
    "wheel_fl": ((WB / 2, GAUGE / 2, AXLE_Z), 0.0),
    "wheel_fr": ((WB / 2, -GAUGE / 2, AXLE_Z), 180.0),
    "wheel_rl": ((-WB / 2, GAUGE / 2, AXLE_Z), 0.0),
    "wheel_rr": ((-WB / 2, -GAUGE / 2, AXLE_Z), 180.0),
}


def mount_mtx(key):
    (x, y, z), rz = MOUNT[key]
    return tr(x, y, z) @ rotz(rz)


def comp(fn, lod, *a):
    mb = MeshBuilder()
    fn(mb, lod, *a)
    return mb


def wheel_front(mb, lod):
    wheel_mesh(mb, lod, TYRE_F, False)


def wheel_rear(mb, lod):
    wheel_mesh(mb, lod, TYRE_R, True)


COMPONENTS = {   # component -> (mesh fn, mount keys; None = authored in the chassis frame)
    "frame": (frame_mesh, [None]),
    "brackets": (brackets_mesh, [None]),
    "springs": (springs_mesh, [None]),
    "axle_front": (front_axle_mesh, ["axle_front"]),
    "axle_rear": (rear_axle_mesh, ["axle_rear"]),
    "front_guards": (front_guards_mesh, [None]),
    "tank": (tank_mesh, ["tank"]),
    "motor": (engine_mesh, ["motor"]),
    "dash": (dash_mesh, ["dash"]),
    "muffler": (muffler_mesh, [None]),
    "pans": (pans_mesh, [None]),
    "wheel_front": (wheel_front, ["wheel_fl", "wheel_fr"]),
    "wheel_rear": (wheel_rear, ["wheel_rl", "wheel_rr"]),
    "radiator": (radiator_mesh, ["radiator"]),
}

# State B: the simulation's milestones (sim/scenarios/slice2/chassis_B.json `milestones`, D105;
# sim_api.md v0.6 event unit.stage), in order. 'frame' is the unit before op 1. 'started' (op 44)
# and 'driven_off' (op 45) add nothing visible to the chassis: both map to part.chassis.radiator.
_B = ["frame", "brackets", "springs", "axle_front", "axle_rear", "front_guards", "tank", "motor", "dash",
      "muffler", "pans", "wheel_front", "wheel_rear", "radiator"]
STAGES_B = [
    ("frame", "-", _B[:1]),
    ("brackets", "chassis.B.op01", _B[:2]),
    ("springs", "chassis.B.op02", _B[:3]),
    ("axles", "chassis.B.op03", _B[:5]),
    ("front_guards", "chassis.B.op04", _B[:6]),
    ("tank", "chassis.B.op08", _B[:7]),
    ("motor", "chassis.B.op10", _B[:8]),
    ("dash", "chassis.B.op18", _B[:9]),
    ("muffler", "chassis.B.op19", _B[:10]),
    ("pans", "chassis.B.op30", _B[:11]),
    ("wheels", "chassis.B.op33", _B[:13]),
    ("radiator", "chassis.B.op38", _B[:14]),
]
# State A (chassis_A.json milestones: axles, frame, wheels, components, driven_off): axles laid
# first, then the frame with springs on them, wheels, then every other component (S001 p.135-136).
STAGES_A = [
    ("axles", "chassis.A.op01", ["axle_front", "axle_rear"]),
    ("frame", "chassis.A.op02", ["axle_front", "axle_rear", "frame", "brackets", "springs"]),
    ("wheels", "chassis.A.op03", ["axle_front", "axle_rear", "frame", "brackets", "springs", "wheel_front", "wheel_rear"]),
    ("components", "chassis.A.op04", list(_B)),
]
NEXT_MOUNTS = {   # mount sockets per stage: where the next delivered component goes
    "frame": [], "brackets": [], "springs": ["axle_front", "axle_rear"], "axles": [], "front_guards": ["tank"],
    "tank": ["motor"], "motor": ["dash"], "dash": [], "muffler": [], "pans": ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"],
    "wheels": ["radiator"], "radiator": [],
    "a.axles": [], "a.frame": ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"],
    "a.wheels": ["motor", "dash", "tank", "radiator"], "a.components": [],
}

CHASSIS_DIMS = [DIM_WB, DIM_GAUGE, D_WHEEL, D_AXLE_SEAT, D_FRAME]
D_ENGINE = DE("engine and transmission", "block 22 x 8.2 x 10.4 in, head 2.2 in, crankcase/pan 46 in from the "
              "front nose to the universal joint, flywheel housing 16.4 in dia; crank axis 2 in above the frame "
              "rails' underside", "in",
              "ESTIMATE, block level (brief: slice 3 details the engine). Proportions against the frame and wheels "
              "on R017 and leaf 167 ('Lowering Motor'); Model T layout (four cylinders en bloc, detachable head, "
              "pressed-steel crankcase forming the pan of the transmission, three pedals) is period general "
              "knowledge, not measured from a drawing. A Ford engine drawing would fix it (not fetched)")
D_DASH = DE("dash and steering", "dash board 34 x 15 in; steering column about 42 in from the gear on the left "
            "rail; wheel %g in dia, four spokes, wood rim" % STEER_WHEEL_D, "in",
            "ESTIMATE (dossier sec.4: 'steering wheel about 15-16 in (estimate)'); dash proportions from R017 and "
            "R016 against the 32 in frame; the dash unit of S147 (c.1916) includes the coil, the 1914 form is assumed "
            "the same (post-B detail, medium)")
D_TANK = DE("gasoline tank", "%g in dia x %g in long, crosswise on the frame behind the dash" % (TANK_D, TANK_L), "in",
            "ESTIMATE: R017 and R016 show a short cylinder lying crosswise behind the dash, about twice as long as "
            "its diameter and a little narrower than the frame (the driver sits on it, R016); the period 10-gallon "
            "capacity (general knowledge, not in a held source) gives about 11 x 26 in")
D_RAD = DE("radiator", "core 20 x 22 in, 4 in deep; brass shell with top tank 4.5 in; overall %g in high" % RAD_H,
           "in", "ESTIMATE: brass radiator of the 1913/14 car (period general knowledge); height against the "
           "front wheel on R016 and R017 (top a little over 1.5 wheel diameters above the ground)")
D_GUARDS = DE("front mud-guards", "crowned sheet 7 in wide arched 2 in clear of the 30 in tyre, 15-165 deg; lamp "
              "brackets on the frame horns", "in",
              "S001 p.142 op 4 (lamp brackets and front mud-guards at this line, chassis_B.json); form and clearance "
              "ESTIMATES (Model T pattern, general knowledge). Rear guards and running boards: not in this line's op "
              "list (S142 lists 'footboard and fenders' with the body in early 1913), so not built")
D_MUFF = DE("muffler", "cylinder 6 x 22 in under the right rail, pipe to the manifold", "in",
            "S001 op 19 (muffler and exhaust, chassis_B.json); 'Pile of mufflers at left hand' (S001 p.138 caption, "
            "R008). Size ESTIMATE")
D_PANS = DE("motor pans", "flat sheet pans from the crankcase to the side rails, dash to front cross member", "in",
            "S001 op 30 ('motor pans', chassis_B.json); form ESTIMATE (Model T splash pans)")
DIMS_FOR = {"motor": D_ENGINE, "dash": D_DASH, "tank": D_TANK, "radiator": D_RAD, "front_guards": D_GUARDS,
            "muffler": D_MUFF, "pans": D_PANS}


def build_stage_mesh(comps, lod):
    mb = MeshBuilder()
    for c in comps:
        fn, keys = COMPONENTS[c]
        for k in keys:
            m = mount_mtx(k) if k else None
            mb.extend(comp(fn, lod), m)
    return mb


# ---------------------------------------------------- stage LODs (mach-slice2b)
# The stage assets are drawn by the hundred along three 327-ft lines, so their lower LODs follow
# the guide (world_scene.md: lod1 about 30 %, lod2 about 8 % of lod0) rather than reusing the
# component LODs (which stay as they are for the part.model_t.* assets):
# - stage lod1: every component at its own lod2, then components raised to their lod1 in the
#   order of STAGE_LOD1_ORDER while the stage stays within STAGE_LOD1_SHARE of its lod0;
# - stage lod2: far meshes (FAR below): each component as a handful of boxes, 6-8 sided
#   cylinders and one ring per wheel, same frames and mount sockets.
STAGE_LOD1_SHARE = 0.36
STAGE_LOD1_ORDER = ["wheel_front", "wheel_rear", "motor", "dash", "axle_rear", "axle_front", "springs", "tank",
                    "front_guards", "radiator", "muffler", "frame", "brackets", "pans"]


def _far_frame(mb):
    yo = FR_W / 2
    for s in (-1, 1):
        mb.box_between((FR_REAR, min(s * yo, s * (yo - FR_FL)), FR_TOP - FR_D), (FR_FRONT, max(s * yo, s * (yo - FR_FL)), FR_TOP), JAPAN)
    mb.box_between((FR_FRONT - 4.5, -yo, FR_TOP - FR_D - 1.5), (FR_FRONT - 0.5, yo, FR_TOP - FR_D + 1.0), JAPAN)
    mb.box_between((FR_REAR + 0.5, -yo, FR_TOP - 4.5), (FR_REAR + 5.0, yo, FR_TOP), JAPAN)
    mb.box_between((10.0, -yo, FR_TOP - 3.0), (12.0, yo, FR_TOP - 1.0), JAPAN)


def _far_brackets(mb):
    pass   # 1.5-in irons: below a pixel beyond the lod2 distance


def _far_springs(mb):
    for x, yh, z, c, w in ((WB / 2, 15.0, AXLE_Z + 2.2, 2.6, 2.0), (-WB / 2, 22.0, AXLE_Z + 3.5, 4.2, 2.25)):
        mb.box_between((x - w / 2, -yh, z), (x + w / 2, yh, z + c * 0.6 + 1.0), ROLLED)


def _far_axle_front(mb):
    zc = AXLE_Z
    mb.box_between((-0.9, -GAUGE / 2 - 2.5, zc - 1.5), (0.9, GAUGE / 2 + 2.5, zc + 1.0), JAPAN)
    for s in (-1, 1):
        mb.rod((0.5, s * (GAUGE / 2 - 5.5), zc - 0.2), (-BALL_X + 0.6, s * 0.6, zc - 1.0), 0.55, 3, JAPAN, caps=False)


def _far_axle_rear(mb):
    zc = AXLE_Z
    mb.lathe([(0.0001, -5.5), (4.4, -4.2), (6.0, 0.0), (4.4, 4.2), (0.0001, 5.5)], 6, IRON, tr(0, 0, zc) @ rotx(90), False, False)
    mb.box_between((-1.7, -GAUGE / 2 - 3.0, zc - 1.7), (1.7, GAUGE / 2 + 3.0, zc + 1.7), JAPAN)
    mb.rod((0, 0, zc), (TORQUE_REAR_TO_UJ, 0, zc), 1.8, 4, JAPAN, caps=False)
    for s in (-1, 1):
        mb.rod((0, s * (GAUGE / 2 - 5.5), zc - 1.0), (TORQUE_REAR_TO_UJ - 9.0, s * 1.4, zc + 0.4), 0.5, 3, JAPAN, caps=False)


def _far_front_guards(mb):
    for s in (-1, 1):
        yc = s * GAUGE / 2
        _arc_xz(mb, WB / 2, AXLE_Z, WHEEL_D / 2 + 2.0, WHEEL_D / 2 + 2.12, math.radians(15), math.radians(165), 3,
                yc - 3.5, yc + 3.5, JAPAN)
        mb.box_between((WB / 2 - 20.0, yc - 3.5, FR_TOP - 3.0), (WB / 2 - 16.0, yc + 3.5, FR_TOP - 2.88), JAPAN)


def _far_tank(mb):
    mb.rod((0, -TANK_L / 2, 0), (0, TANK_L / 2, 0), TANK_D / 2, 6, TERNE)


def _far_motor(mb):
    mb.box_between((-21.0, -4.5, -6.5), (25.0, 4.5, 0.6), JAPAN)          # pan / crankcase
    mb.box_between((0.0, -4.1, 0.6), (22.3, 4.1, 13.2), IRON)             # block and head
    mb.box_between((-17.5, -4.5, 0.6), (-1.0, 4.5, 8.5), IRON)            # transmission cover
    mb.rod((-18.5, 0, 0), (-9.0, 0, 0), 8.2, 6, JAPAN)                    # flywheel housing
    mb.box_between((22.0, -3.6, -2.0), (25.0, 3.6, 8.0), IRON)            # timing cover


def _far_dash(mb):
    mb.box_between((-1.0, -17.0, 0.0), (0.0, 17.0, 15.0), JAPAN)
    yl = FR_W / 2 - 3.0
    gear = Vector((8.0, yl, -1.0))
    top = Vector((-24.0, yl - 2.0, 26.0))
    mb.rod(tuple(gear), tuple(top), 0.75, 3, STEEL, caps=False)
    d = (top - gear).normalized()
    q = Vector((0, 0, 1)).rotation_difference(d)
    mw = Matrix.Translation(top) @ q.to_matrix().to_4x4()
    mb.cyl(STEER_WHEEL_D / 2, 1.0, 6, WOOD, mw, z0=-0.5)


def _far_muffler(mb):
    y = -(FR_W / 2 - 5.0)
    zc = FR_TOP - FR_D - 4.5
    mb.rod((-32.0, y, zc), (-10.0, y, zc), 3.0, 6, ROLLED)
    mb.rod((-10.0, y, zc), (ENGINE_MOUNT_X - 3.0, -6.5, FR_TOP - FR_D + 2.0), 0.9, 3, ROLLED, caps=False)


def _far_pans(mb):
    pans_mesh(mb, 2)


def _far_wheel(mb, tyre):
    R = WHEEL_D / 2
    r_rim = R - tyre
    rs = tyre / 2
    m = rotx(-90)
    mb.lathe([(r_rim, -rs), (R, 0.0), (r_rim, rs)], 8, RUBBER, m, False, False)
    mb.cyl(r_rim, 0.6, 8, JAPAN, m, z0=-0.3)


def _far_radiator(mb):
    W, Hc, D = 20.0, 22.0, 4.0
    mb.box_between((-D / 2 - 0.4, -W / 2, 0.5), (D / 2 + 0.4, W / 2, 2.5 + Hc + 4.5), BRASS)
    mb.box_between((D / 2 + 0.4, -W / 2 + 1.2, 2.5), (D / 2 + 0.5, W / 2 - 1.2, 2.5 + Hc), CORE)


FAR = {"frame": _far_frame, "brackets": _far_brackets, "springs": _far_springs, "axle_front": _far_axle_front,
       "axle_rear": _far_axle_rear, "front_guards": _far_front_guards, "tank": _far_tank, "motor": _far_motor,
       "dash": _far_dash, "muffler": _far_muffler, "pans": _far_pans,
       "wheel_front": lambda mb: _far_wheel(mb, TYRE_F), "wheel_rear": lambda mb: _far_wheel(mb, TYRE_R),
       "radiator": _far_radiator}


def _stage_from(comps, level_of):
    """Stage mesh with each component at its own level: an int = component LOD, 'far' = FAR mesh."""
    mb = MeshBuilder()
    for c in comps:
        fn, keys = COMPONENTS[c]
        lvl = level_of(c)
        part = MeshBuilder()
        if lvl == "far":
            FAR[c](part)
        else:
            fn(part, lvl)
        for k in keys:
            mb.extend(part, mount_mtx(k) if k else None)
    return mb


def stage_lod_mesh(comps, lod):
    """Mesh of a chassis stage at its own LOD (see the block comment above)."""
    if lod == 0:
        return build_stage_mesh(comps, 0)
    if lod == 2:
        return _stage_from(comps, lambda c: "far")
    t0 = build_stage_mesh(comps, 0).tris()
    one = set()
    cost = {c: (comp(COMPONENTS[c][0], 1).tris() - comp(COMPONENTS[c][0], 2).tris()) * len(COMPONENTS[c][1])
            for c in comps}
    total = _stage_from(comps, lambda c: 2).tris()
    for c in STAGE_LOD1_ORDER:
        if c in comps and total + cost[c] <= STAGE_LOD1_SHARE * t0:
            one.add(c)
            total += cost[c]
    return _stage_from(comps, lambda c: 1 if c in one else 2)


def stage_pick_box(comps):
    """Pick proxy of a stage: the lod0 mesh's bounding box plus 1 in (Blender inches)."""
    mb = build_stage_mesh(comps, 0)
    lo = [min(v[i] for v in mb.verts) - 1.0 for i in range(3)]
    hi = [max(v[i] for v in mb.verts) + 1.0 for i in range(3)]
    return (tuple(lo), tuple(hi))


def stage_sockets(key, comps):
    out = [("ground", (0, 0, -AXLE_SEAT)), ("rail_front", (WB / 2, 0, 0)), ("rail_rear", (-WB / 2, 0, 0)),
           ("frame_seat", (0, 0, FR_TOP - FR_D)),   # underside of the side rails (stages before the axles)
           # a point on solid geometry of every stage (top face of the middle cross member): aim a scripted
           # click here, not at the origin plus a fixed height (above a bare frame that misses it)
           ("pick", (11.0, 0, FR_TOP - 1.0))]
    for k in NEXT_MOUNTS[key]:
        (x, y, z), rz = MOUNT[k]
        out.append(("mount_" + k, (x, y, z), rz))
    if "dash" in comps and "tank" in comps:
        out.append(("driver_seat", (MOUNT["tank"][0][0], 4.0, MOUNT["tank"][0][2] + TANK_D / 2)))
    if "wheel_rear" in comps:
        out.append(("lever_hook", (-WB / 2, 0.0, AXLE_Z + 2.0)))   # starter lever over the rear axle
    if "radiator" in comps:
        out.append(("filler", (MOUNT["radiator"][0][0], 0.0, MOUNT["radiator"][0][2] + RAD_H + 1.0)))
    if "axle_front" in comps:
        out.append(("globe", (WB / 2 - BALL_X, 0, AXLE_Z - 1.0)))   # op 41, the radius-rod ball
    return out


def _reg_stage(aid, key, state, idx, n, name, op, comps):
    dims = list(CHASSIS_DIMS)
    for c, d in DIMS_FOR.items():
        if c in comps:
            dims.append(d)
    if state == "B":
        dims.append(DS("milestones", "frame, brackets, springs, axles, front_guards, tank, motor, dash, muffler, pans, "
                       "wheels, radiator (started, driven_off: no visible change)", "-", "S001",
                       "pp.142-150 ops 1-45 as in sim/scenarios/slice2/chassis_B.json milestones (D105); supply points "
                       "S106 p.672 (dossier sec.3.3-3.4)", "medium"))
    else:
        dims.append(DS("milestones", "axles, frame, wheels, components (driven_off: no visible change)", "-", "S001",
                       "p.135-136 (leaf 158-159) as in sim/scenarios/slice2/chassis_A.json milestones", "medium"))
    notes = ("Chassis stage %d of %d of State %s, milestone '%s' (shown after %s): %s, merged per material. "
             "Origin on the car centre line midway between the axle centres at the rail seat (underside of the "
             "axles); +X = front of the car = travel; Blender +Y (glTF -Z) = the car's left (driver's) side. On a "
             "State B line: origin at the line axis, rail-top height. Socket 'ground' = the wheel contact plane (on "
             "wheels, on roller frames, the floor or State A stands: put this socket on the surface); 'frame_seat' = "
             "underside of the side rails, for the stages before the axles (side line, stacks, State A horses). mount_* "
             "sockets: pose of a delivered component (part.model_t.<component> origin; right wheels turned 180 deg "
             "about up)." % (idx + 1, n, state, name, ("%s ends" % op) if op != "-" else "nothing: the frame as it "
                             "reaches op 1", ", ".join(comps)))
    if state == "B" and name == "radiator":
        notes += " Also shown for milestones 'started' (op 44) and 'driven_off' (op 45)."
    if state == "A" and name == "components":
        notes += " Also shown for milestone 'driven_off' (op 05). No body: it is dropped later."
    photos = ["R007", "R011", "R013", "R016", "R017"] if state == "B" else ["R057"]

    notes += (" Pick proxy (_pick) = the lod0 bounding box plus 1 in; socket 'pick' = a point on the middle cross "
              "member's top face, on solid geometry at every stage.")
    lod_note = ("Stage LODs (mach-slice2b): lod1 = every component at its own lod2, raised to lod1 in the order wheels, "
                "motor, dash, axles, springs, tank, guards, radiator while the stage stays within %d %% of lod0; lod2 = "
                "far meshes (boxes, 6-8 sided cylinders, one ring and disc per wheel). Small early stages (frame, "
                "brackets) are boxes already and cannot reach the 8 %% guide." % round(100 * STAGE_LOD1_SHARE))

    @asset(aid, "AB" if state == "B" else "A", photos, dims, notes, lod_note=lod_note)
    def fn(lod, _c=comps, _k=key):
        mb = stage_lod_mesh(_c, lod)
        return {"mesh": mb, "sockets": stage_sockets(_k, _c), "pick": stage_pick_box(_c)}
    return fn


for _i, (_n, _op, _c) in enumerate(STAGES_B):
    _reg_stage("part.chassis." + _n, _n, "B", _i, len(STAGES_B), _n, _op, _c)
for _i, (_n, _op, _c) in enumerate(STAGES_A):
    _reg_stage("part.chassis_a." + _n, "a." + _n, "A", _i, len(STAGES_A), _n, _op, _c)


def _reg_component(cname, fn, dims, notes, origin_shift=None, spin=None, sockets=None):
    @asset("part.model_t." + cname, "AB", ["R016", "R017"], dims, notes)
    def f(lod, _fn=fn):
        mb = MeshBuilder()
        _fn(mb, lod)
        out = {"mesh": mb, "sockets": sockets or []}
        return out
    return f


_reg_component("frame", frame_mesh, [DIM_WB, D_FRAME, D_AXLE_SEAT],
               "Bare frame as it reaches the side line (before op 1: no brackets, no springs; milestone 'frame'). "
               "Origin = chassis origin (identical to part.chassis.frame); a frame lying in a stack is "
               "placed by the socket 'stack' (underside of the side rails).",
               sockets=[("stack", (0, 0, FR_TOP - FR_D))])
_reg_component("axle_front", front_axle_mesh, [DIM_GAUGE, D_AXLE_SEAT,
               DE("front axle", "I-beam 2.5 in deep, king pins 2.5 in inside the wheel planes, radius rods to a "
                  "ball %g in behind the axle, under the flywheel housing" % BALL_X, "in", "ESTIMATE: Model T front axle form (period general knowledge); "
                  "op 41 caps the radius-rod 'globe' (S001 p.150), so the ball is modelled")],
               "Front axle, radius rods and tie rod. Origin at the axle centre line on the car centre line, at the "
               "rail seat (underside of the beam); mounts at part.chassis.springs_socket_mount_axle_front. Socket "
               "'globe' = the radius-rod ball (op 41).",
               sockets=[("globe", (-BALL_X, 0, AXLE_Z - 1.0))])
_reg_component("axle_rear", rear_axle_mesh, [DIM_GAUGE, D_AXLE_SEAT,
               DE("rear axle", "split differential 11 in dia, housing tubes to the bearings, torque tube 56 in to "
                  "the universal ball, two radius rods", "in", "ESTIMATE: Model T rear axle form (period general "
                  "knowledge); torque tube length set so the universal ball meets the transmission rear of the "
                  "block-level engine")],
               "Rear axle with torque tube and radius rods. Origin at the axle centre line on the car centre line, at "
               "the rail seat (underside of the housing tubes); mounts at part.chassis.springs_socket_mount_axle_rear. "
               "Socket 'universal' = the torque-tube ball (op 10 couples the universal joint).",
               sockets=[("universal", (TORQUE_REAR_TO_UJ, 0, AXLE_Z))])
_reg_component("motor", engine_mesh, [D_ENGINE],
               "Engine with transmission, block level. Origin on the crank axis under the rear face of the block; "
               "mounts at part.chassis.tank_socket_mount_motor ('motor' is the simulation's name). Sockets: 'hook_front' and 'hook_rear' (two chain "
               "blocks per hoist, leaf 167), 'truck' (underside of the pan, for the motor trucks).",
               sockets=[("hook_front", (18.0, 0, 15.5)), ("hook_rear", (-10.0, 0, 10.0)), ("truck", (0, 0, -6.6))])
_reg_component("dash", dash_mesh, [D_DASH],
               "Dash assembly with steering column and wheel. Origin at the bottom centre of the dash board; mounts "
               "at part.chassis.motor_socket_mount_dash. Socket 'grip' (top of the board, two men carry it, op 18).",
               sockets=[("grip", (-0.5, 0, 15.0))])
_reg_component("tank", tank_mesh, [D_TANK],
               "Gasoline tank, lying crosswise (axis along Blender Y). Origin at the cylinder centre; mounts at "
               "part.chassis.front_guards_socket_mount_tank. Standing on end on the tank platform: turn 90 deg about X "
               "and put socket 'end' on the deck.",
               sockets=[("end", (0, -TANK_L / 2, 0)), ("filler", (0, -4.0, TANK_D / 2 + 1.0))])
_reg_component("radiator", radiator_mesh, [D_RAD],
               "Radiator. Origin at the bottom centre of its feet; mounts at part.chassis.wheels_socket_mount_radiator.",
               sockets=[("filler", (0, 0, RAD_H + 1.0))])


def _reg_wheel(cname, fn, tyre, rear):
    @asset("part.model_t." + cname, "AB", ["R013", "R016", "R017"], [D_WHEEL, DIM_GAUGE],
           "%s wheel with tyre (%s). Origin at the hub centre, axle along Blender Y (glTF Z), hub cap to +Y "
           "(outside of a left wheel); right wheels are the same asset turned 180 deg about up (the mount sockets "
           "carry the turn). Child 'spokes' is not split: the whole wheel turns about its origin (extras.spin "
           "about local Y, set by the runtime from distance / radius). Socket 'ground' = tyre contact under the hub."
           % ("Rear" if rear else "Front", "30 x 3 1/2" if rear else "30 x 3"))
    def f(lod, _fn=fn):
        mb = MeshBuilder()
        _fn(mb, lod)
        return {"mesh": mb, "sockets": [("ground", (0, 0, -WHEEL_D / 2))]}
    return f


_reg_wheel("wheel_front", wheel_front, TYRE_F, False)
_reg_wheel("wheel_rear", wheel_rear, TYRE_R, True)


# ================================================================ THE LINE
RAIL_G = 36.0       # rail centres
RAIL_DEPTH = 7.0    # channel on edge
RAIL_FL = 2.5
RAIL_T = 0.38
STAND_PITCH = 96.0  # one stand per 8 ft bay
CHAIN_PITCH = 4.0
CHAIN_TOP = -0.75   # chain top below the rail top
CHAIN_RETURN = -RAIL_DEPTH - 4.0   # return strand below the rails

D_RAIL = DE("rail section and gauge", "channel %g x %g in on edge (web vertical, flanges outward), %g in centres"
            % (RAIL_DEPTH, RAIL_FL, RAIL_G), "in",
            "ESTIMATE, LOW (dossier sec.3.2: 'heavy channel or angle on edge, about 6-8 in deep'; gauge 'about 3 ft, "
            "range 2.5-3.5 ft'): R007 shows a deep section with an inner lip at the top; the axles slide on the rail "
            "tops inside the 56 in tread (S001 p.138)")
D_STAND = DE("rail stands", "one stand per %g in: a post under each rail with a cast flared foot, a cross tie "
             "carrying the chain's return strand" % STAND_PITCH, "in",
             "ESTIMATE, LOW (dossier sec.3.2: 'pedestal legs with flared feet under each rail (R008); about 8 ft apart, "
             "range 6-10')")
D_CHAIN = DE("chain", "heavy roller chain, %g in pitch, top strand %g in below the rail top, return strand %g in "
             "below it; no pusher dogs modelled" % (CHAIN_PITCH, -CHAIN_TOP, CHAIN_TOP - CHAIN_RETURN), "in",
             "ESTIMATE, LOW (dossier sec.3.2: 'roller chain with links visible at rail-top level (R007); pitch, dogs "
             "or pushers not stated'; gap G7). How the chain takes hold of the chassis is not known, so no dog is drawn")
D_LEN = [DP("working line length (simulation)", "chassis.B.line.length"),
         DP("chain run on the plan (geometry)", "chassis.B.line.length_plan"),
         DS("geometry ruling", "rails 327 ft overall with the drive and idler casings, of which 300 ft working line",
            "-", "D103", "C2 ruling", "medium")]


def rail_pair(mb, lod, x0, x1, H):
    for s in (-1, 1):
        channel_x(mb, x0, x1, s * RAIL_G / 2, H, RAIL_DEPTH, RAIL_FL, RAIL_T, s, ROLLED)


def chain_run(mb, lod, x0, x1, z, links=True):
    """Roller chain along X between the rails, pitch line at z."""
    if lod == 0 and links:
        n = int(round((x1 - x0) / CHAIN_PITCH))
        p = (x1 - x0) / n
        for k in range(n):
            x = x0 + k * p
            for s in (-1, 1):
                mb.box_between((x + 0.15, s * 0.9 - 0.12, z - 0.7), (x + p - 0.15, s * 0.9 + 0.12, z + 0.7), ROLLED)
            mb.rod((x, -0.78, z), (x, 0.78, z), 0.42, 6, ROLLED)
    else:
        mb.box_between((x0, -1.02, z - 0.7), (x1, 1.02, z + 0.7), ROLLED)


def stand(mb, lod, x, H):
    """Rail stand: a post under each rail (pipe with a cast flared foot and a cap plate), a cross
    tie at the return-strand level with a guide for the chain."""
    zr = H - RAIL_DEPTH
    for s in (-1, 1):
        y = s * RAIL_G / 2
        mb.cyl(1.25, zr - 1.0, seg(lod, 10, 6, 4), PAINTED, tr(x, y, 1.0))
        mb.lathe([(4.0, 0.0), (4.0, 0.5), (2.0, 1.2), (1.4, 3.5)], seg(lod, 12, 8, 4), PAINTED, tr(x, y, 0), False, True)
        mb.box_between((x - 3.0, y - 2.5, zr - 0.5), (x + 3.0, y + 2.5, zr), PAINTED)
    zt = H + CHAIN_RETURN - 1.5
    mb.box_between((x - 1.0, -RAIL_G / 2, zt - 2.0), (x + 1.0, RAIL_G / 2, zt), PAINTED)
    if lod < 2:
        for s in (-1, 1):   # diagonal braces from the tie to the posts' feet
            mb.rod((x, s * 4.0, zt - 2.0), (x, s * (RAIL_G / 2 - 1.5), 4.0), 0.5, 4, PAINTED)


def _rail_bay(H):
    def fn(lod):
        mb = MeshBuilder()
        L = STAND_PITCH
        rail_pair(mb, lod, -L / 2, L / 2, H)
        stand(mb, lod, 0.0, H)
        # return-strand guide (an angle on the tie, the chain itself is mach.chassis.chain.segment)
        mb.box_between((-L / 2, -2.0, H + CHAIN_RETURN - 1.5), (L / 2, 2.0, H + CHAIN_RETURN - 1.2), ROLLED)
        # top-strand guide between the rails (a flat bar the chain slides on)
        mb.box_between((-L / 2, -2.0, H + CHAIN_TOP - 1.3), (L / 2, 2.0, H + CHAIN_TOP - 0.7), ROLLED)
        for s in (-1, 1):
            mb.box_between((-L / 2, s * 2.0 - 0.2, H + CHAIN_TOP - 3.5), (L / 2, s * 2.0 + 0.2, H + CHAIN_TOP - 0.7), ROLLED)
            # brackets carrying the guide from the rail webs
            mb.box_between((-1.5, min(s * 2.0, s * (RAIL_G / 2)), H + CHAIN_TOP - 3.5),
                           (1.5, max(s * 2.0, s * (RAIL_G / 2)), H + CHAIN_TOP - 3.0), ROLLED)
        return {"mesh": mb, "sockets": [("rail_top", (0, 0, H)), ("chain", (0, 0, H + CHAIN_TOP - 0.7))],
                "pick": ((-L / 2, -RAIL_G / 2 - 3, 0), (L / 2, RAIL_G / 2 + 3, H))}
    return fn


LINE_NOTES = ("Line piece; the line runs towards local +X (travel), origin at floor level on the line axis. %s "
              "Instance pitch along the line: %s. Rail-top height by variant: .l2 = line No. 2 (middle, %g in), .l13 = "
              "lines No. 1 and 3 (%g in), from the sim parameters.")

for _sfx, _H, _pid in (("l2", H_L2, "chassis.B.line2.rail_height"), ("l13", H_L13, "chassis.B.line1_3.rail_height")):
    asset("mach.chassis.rail_bay." + _sfx, "B", ["R007", "R008", "R011"],
          [DP("rail top height", _pid), D_RAIL, D_STAND, D_CHAIN] + D_LEN,
          LINE_NOTES % ("One 8-ft bay: two rails, one stand at its centre, the chain guides (top and return strand).",
                        "%g in (bay centre to bay centre); 327 ft / 8 ft = 40.9 bays, the layout scales the last or adds "
                        "a short bay" % STAND_PITCH, H_L2, H_L13), uv2=128)(_rail_bay(_H))


@asset("mach.chassis.chain.segment", "B", ["R007", "R008"], [D_CHAIN, DP("chain speed (runtime motion)", "chassis.B.chain.speed")],
       "Eight feet of chain, top strand only: origin on the line axis at the top strand's pitch line, chain running "
       "towards +X. The runtime instances it along the top strand (socket 'chain' of the rail bays) and upside down "
       "along the return strand, offset by the simulated chain distance modulo the %g in pitch." % CHAIN_PITCH)
def _chain_segment(lod):
    mb = MeshBuilder()
    chain_run(mb, lod, -STAND_PITCH / 2, STAND_PITCH / 2, 0.0)
    return {"mesh": mb, "sockets": []}


def sprocket_x(mb, lod, x, z, r, teeth, w=2.0, mat=IRON):
    m = tr(x, 0, z) @ rotx(90)
    mb.gear(r - 0.6, r + 0.5, teeth if lod < 2 else max(8, teeth // 2), w, mat, m, z0=-w / 2)
    mb.cyl(2.2, w + 2.0, seg(lod, 12, 8, 6), mat, m, z0=-(w + 2.0) / 2)


D_IDLER = DE("idler", "sprocket 16 in pitch dia on a cross shaft in two bearing boxes on a take-up frame (screws), "
             "below the rail ends; rails carried 2 ft past the sprocket", "in",
             "ESTIMATE from R007 (S001 leaf 160 caption: 'endless-chain idler at south end of chain'): a sprocket on a "
             "frame with bearing boxes below the rail top between the rails; sizes by proportion to the 26 3/4 in rail")
D_DRIVE = DE("drive", "drive sprocket 16 in on a cross shaft, a 30 in belt pulley beside the line inside a sheet-steel "
             "casing that rises to the ceiling (12 ft) tapering from 34 x 16 in at its foot to 24 x 12 in at the top, "
             "light paint above a dark band 5 ft high; worm reduction in a cast box", "in",
             "S001 p.148 caption (leaf 171): 'The sheet-steel casings enclosing the chain-driving belt'; R017: tall "
             "tapering casings, light with a dark lower band, rising from the line to the ceiling. Sizes, the band "
             "height and the reduction gearing are ESTIMATES (12 ft ceiling: D103). Worm reduction is a guess for "
             "slowing a line-shaft belt to the chain speed")


def _idler(H):
    def fn(lod):
        mb = MeshBuilder()
        r = 8.0
        zc = H + CHAIN_TOP - r
        # rails end 24 in past the sprocket (towards -X: the idler is the south / start end)
        rail_pair(mb, lod, -24.0, 48.0, H)
        sprocket_x(mb, lod, 0.0, zc, r, 15)
        mb.rod((0, -RAIL_G / 2 + 2, zc), (0, RAIL_G / 2 - 2, zc), 1.0, seg(lod, 8, 6, 4), STEEL)
        for s in (-1, 1):
            y = s * (RAIL_G / 2 - 5.0)
            mb.box_between((-5.0, y - 1.8, zc - 3.0), (5.0, y + 1.8, zc + 3.0), PAINTED)       # bearing box
            mb.box_between((-14.0, y - 1.2, 0.0), (20.0, y + 1.2, zc - 3.0), PAINTED)         # take-up frame side
            if lod < 2:
                mb.rod((-14.0, y, zc), (-5.0, y, zc), 0.6, 6, STEEL)                            # take-up screw
                mb.box_between((-16.0, y - 1.8, zc - 2.0), (-14.0, y + 1.8, zc + 2.0), PAINTED)
            mb.box_between((-16.0, y - 3.0, 0.0), (22.0, y + 3.0, 1.0), PAINTED)               # foot
        stand(mb, lod, 40.0, H)
        # the chain wraps the sprocket: a half-ring of chain at lod0/1, a block at lod2
        n = seg(lod, 12, 6, 3)
        for k in range(n):
            a0 = math.pi / 2 + math.pi * k / n
            a1 = math.pi / 2 + math.pi * (k + 1) / n
            p0 = (r * math.cos(a0), r * math.sin(a0))
            p1 = (r * math.cos(a1), r * math.sin(a1))
            mb.box_between((min(p0[0], p1[0]) - 0.35, -1.02, zc + min(p0[1], p1[1]) - 0.35),
                           (max(p0[0], p1[0]) + 0.35, 1.02, zc + max(p0[1], p1[1]) + 0.35), ROLLED)
        return {"mesh": mb, "sockets": [("chain_top", (0, 0, H + CHAIN_TOP)), ("rail_top", (0, 0, H))],
                "pick": ((-24.0, -RAIL_G / 2 - 6, 0), (48.0, RAIL_G / 2 + 6, H))}
    return fn


def casing(mb, lod, x, y, z0, z1, w0, d0, w1, d1, band_top):
    """Tapering sheet-steel casing (rectangular section, w along X, d along Y), dark band below
    band_top, light above; seams and rivet strips at lod0."""
    def ring(z):
        f = (z - z0) / (z1 - z0)
        w, d = w0 + (w1 - w0) * f, d0 + (d1 - d0) * f
        return [(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z)]
    for (za, zb, mat) in ((z0, band_top, PAINTED), (band_top, z1, CASING_LIGHT)):
        a, b = ring(za), ring(zb)
        verts = a + b
        faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        mb.add(verts, faces, mat)
    top = ring(z1)
    mb.add(top, [(0, 1, 2, 3)], CASING_LIGHT)
    bot = ring(z0)
    mb.add(bot, [(3, 2, 1, 0)], PAINTED)
    if lod == 0:
        # vertical seam strips on the two broad faces
        for s in (-1, 1):
            for fx in (-0.25, 0.25):
                pa = Vector((x + fx * w0, y + s * d0 / 2, z0))
                pb = Vector((x + fx * w1, y + s * d1 / 2, z1))
                off = Vector((0, s * 0.15, 0))
                mb.rod(tuple(pa + off), tuple(pb + off), 0.3, 4, CASING_LIGHT)


CEIL = 144.0


def _drive(H):
    def fn(lod):
        mb = MeshBuilder()
        r = 8.0
        zc = H + CHAIN_TOP - r
        rail_pair(mb, lod, -48.0, 24.0, H)
        stand(mb, lod, -40.0, H)
        sprocket_x(mb, lod, 0.0, zc, r, 15)
        mb.rod((0, -RAIL_G / 2 - 14, zc), (0, RAIL_G / 2 - 2, zc), 1.25, seg(lod, 8, 6, 4), STEEL)
        # cast gear box (worm reduction) under the sprocket, beside the line (driver's right = -Y)
        mb.box_between((-14.0, -RAIL_G / 2 - 22.0, 0.0), (14.0, -RAIL_G / 2 - 4.0, zc + 6.0), PAINTED)
        mb.box_between((-16.0, -RAIL_G / 2 - 24.0, 0.0), (16.0, RAIL_G / 2 + 4.0, 1.0), PAINTED)
        for s in (-1, 1):
            y = s * (RAIL_G / 2 - 5.0)
            mb.box_between((-5.0, y - 1.8, 0.0), (5.0, y + 1.8, zc + 3.0), PAINTED)
        # belt casing: foot on the gear box, rising to the ceiling, tapering (R017)
        yc = -RAIL_G / 2 - 13.0
        casing(mb, lod, 0.0, yc, zc + 6.0, CEIL, 34.0, 16.0, 24.0, 12.0, 60.0)
        if lod < 2:
            # pulley housing bulge at the top where the casing meets the line shaft
            mb.cyl(17.0, 10.0, seg(lod, 16, 10, 6), CASING_LIGHT, tr(0, yc - 5.0, CEIL - 17.0) @ rotx(90), z0=-5.0)
        n = seg(lod, 12, 6, 3)
        for k in range(n):
            a0 = -math.pi / 2 + math.pi * k / n
            a1 = -math.pi / 2 + math.pi * (k + 1) / n
            p0 = (r * math.cos(a0), r * math.sin(a0))
            p1 = (r * math.cos(a1), r * math.sin(a1))
            mb.box_between((min(p0[0], p1[0]) - 0.35, -1.02, zc + min(p0[1], p1[1]) - 0.35),
                           (max(p0[0], p1[0]) + 0.35, 1.02, zc + max(p0[1], p1[1]) + 0.35), ROLLED)
        return {"mesh": mb, "sockets": [("chain_top", (0, 0, H + CHAIN_TOP)), ("rail_top", (0, 0, H)),
                                        ("shaft_pulley", (0, yc - 5.0, CEIL - 17.0))],
                "pick": ((-48.0, -RAIL_G / 2 - 24, 0), (24.0, RAIL_G / 2 + 4, CEIL))}
    return fn


for _sfx, _H, _pid in (("l2", H_L2, "chassis.B.line2.rail_height"), ("l13", H_L13, "chassis.B.line1_3.rail_height")):
    asset("mach.chassis.idler." + _sfx, "B", ["R007"], [DP("rail top height", _pid), D_IDLER, D_RAIL, D_CHAIN] + D_LEN,
          LINE_NOTES % ("South (start) end: idler sprocket at x = 0 (the chain turns there), rails from x = -24 to "
                        "+48 in, one stand.", "one per line", H_L2, H_L13), uv2=128)(_idler(_H))
    asset("mach.chassis.drive." + _sfx, "B", ["R015", "R017"], [DP("rail top height", _pid), D_DRIVE, D_RAIL, D_CHAIN] + D_LEN,
          LINE_NOTES % ("North end: drive sprocket at x = 0, rails from x = -48 to +24 in, the gear box and the belt "
                        "casing on the -Y side (the layout mirrors it for the other hand by a 180 deg turn of the "
                        "whole piece if needed; the plate shows the casings beside the lines). Socket 'shaft_pulley' "
                        "= centre of the overhead pulley at the casing top (12 ft ceiling, estimate).", "one per line",
                        H_L2, H_L13), uv2=128)(_drive(_H))


# ------------------------------------------------------- starter section
ROLLER_TOP_L2 = H_L2 - AXLE_SEAT
ROLLER_TOP_L13 = H_L13 - AXLE_SEAT
RF_W = 68.0
RF_SEG = 96.0
D_RF = DE("roller frame", "8-ft sections, %g in wide over the side members; transverse rollers 2.5 in dia at 4 in "
          "pitch; side members (channels) carrying rows of small edge rollers; roller tops at rail height less the "
          "axle seat (%.2f in on line 2, %.2f in on lines 1 and 3) so the wheels meet the rollers as the axles leave "
          "the rails" % (RF_W, ROLLER_TOP_L2, ROLLER_TOP_L13), "in",
          "Form: S001 p.140 caption, p.148 caption ('Chassis Leaving Rails on Which the Axles Slide, to Run on Its Own "
          "Wheels'); R017 (closely spaced transverse rollers, side members with rows of small rollers). Width, "
          "roller size and pitch ESTIMATES by proportion to the 56 in tread; the height is a consequence of the "
          "axle-seat estimate, not read from a plate. 'Over the pit' (S001 p.147): the pit itself is building "
          "fabric (environment builder)")


def _roller_frame(H):
    def fn(lod):
        mb = MeshBuilder()
        L = RF_SEG
        top = H
        r = 1.25
        for s in (-1, 1):
            y = s * RF_W / 2
            channel_x(mb, -L / 2, L / 2, y, top - r - 0.2 + 3.0, 8.0, 2.5, 0.35, s, PAINTED)
            if lod < 2:
                # rows of small edge rollers along the side members (R017)
                for k in range(int(L // 8)):
                    x = -L / 2 + 4.0 + k * 8.0
                    mb.cyl(1.2, 1.2, seg(lod, 8, 6, 4), IRON, tr(x, y + s * 2.7, top - 3.0) @ rotx(90), z0=-0.6)
            # legs at the section ends
            for xl in (-L / 2 + 3.0, L / 2 - 3.0):
                mb.box_between((xl - 2.0, y - s * 0.0 - 1.5, 0.0), (xl + 2.0, y + 1.5, top - 5.0), PAINTED)
        # transverse rollers
        n = int(L // 4.0)
        for k in range(n):
            x = -L / 2 + 2.0 + k * 4.0
            mb.rod((x, -RF_W / 2 + 0.5, top - r), (x, RF_W / 2 - 0.5, top - r), r, seg(lod, 8, 5, 3), STEEL,
                   caps=lod < 2)
        # cross ties
        for xl in (-L / 2 + 3.0, L / 2 - 3.0):
            mb.box_between((xl - 1.5, -RF_W / 2, top - 9.5), (xl + 1.5, RF_W / 2, top - 7.5), PAINTED)
        return {"mesh": mb, "sockets": [("wheel_track", (0, 0, top))],
                "pick": ((-L / 2, -RF_W / 2 - 4, 0), (L / 2, RF_W / 2 + 4, top))}
    return fn


for _sfx, _H, _pid in (("l2", ROLLER_TOP_L2, "chassis.B.line2.rail_height"), ("l13", ROLLER_TOP_L13, "chassis.B.line1_3.rail_height")):
    asset("mach.chassis.roller_frame." + _sfx, "B", ["R014", "R017"],
          [DP("rail top height (roller top = rail top - axle seat)", _pid), D_AXLE_SEAT, D_RF,
           DP("starter section length (roller frames + incline + friction drive)", "chassis.B.starting_drive.length")],
          LINE_NOTES % ("One 8-ft roller-frame section of the starter section (32 ft 6 in: about three sections, then "
                        "the incline and friction drive mach.chassis.starter). Socket 'wheel_track' = roller top, the "
                        "surface for the chassis stages' 'ground' socket.", "96 in", H_L2, H_L13), uv2=128)(_roller_frame(_H))


D_STARTER = DE("friction starter", "two pairs of 14 in grooved friction wheels flush with a floor frame 84 x 72 in, one "
               "pair under each rear wheel, on a cross shaft driven by a belt from overhead; a 48 in incline down from "
               "the roller frames; a weight lever 7 ft long pivoted on a floor bracket, hooked over the rear axle", "in",
               "Form: S001 p.148 caption ('The lever man stands on a lever hooked over the rear axle, to give adhesion "
               "of the rear wheels to a friction drive (seen in the floor) to start the motor'); S001 p.140 ('down a "
               "short incline onto the motor-starting drive'); S147 p.23 (c.1916): 'revolving grooved wheels, sunk "
               "into the concrete floor, and driven by an overhead motor' (post-B; belt from the line shaft assumed for "
               "April 1914). Block level: every size an ESTIMATE")


def _starter(H_in):
    def fn(lod):
        mb = MeshBuilder()
        # floor frame flush with the floor (top at z = 0.5), rear-wheel friction wheels at x = 0
        mb.box_between((-36.0, -42.0, 0.0), (48.0, 42.0, 0.5), ROLLED)
        for s in (-1, 1):
            y = s * GAUGE / 2
            for dx in (-6.5, 6.5):
                m = tr(dx, y, -3.5) @ rotx(90)
                mb.lathe([(7.0, -2.5), (7.0, -1.0), (6.2, -0.3), (6.2, 0.3), (7.0, 1.0), (7.0, 2.5)], seg(lod, 20, 12, 8),
                         IRON, m, True, True)
            # slot covers either side of the wheels
            mb.box_between((-14.0, y - 4.0, 0.5), (-8.0, y + 4.0, 0.7), ROLLED)
            mb.box_between((8.0, y - 4.0, 0.5), (14.0, y + 4.0, 0.7), ROLLED)
        mb.rod((-6.5, -GAUGE / 2 - 6, -3.5), (-6.5, GAUGE / 2 + 6, -3.5), 1.0, seg(lod, 8, 6, 4), STEEL)
        # incline from the roller frames (roller top at the line's height) down to the floor, front side
        mb.add([(48.0, -RF_W / 2, 0.5), (48.0 + 48.0, -RF_W / 2, H_in), (48.0 + 48.0, RF_W / 2, H_in), (48.0, RF_W / 2, 0.5)],
               [(0, 1, 2, 3)], ROLLED)
        mb.add([(48.0, -RF_W / 2, 0.0), (48.0, RF_W / 2, 0.0), (96.0, RF_W / 2, 0.0), (96.0, -RF_W / 2, 0.0)],
               [(0, 1, 2, 3)], ROLLED)
        for s in (-1, 1):
            mb.add([(48.0, s * RF_W / 2, 0.0), (96.0, s * RF_W / 2, 0.0), (96.0, s * RF_W / 2, H_in), (48.0, s * RF_W / 2, 0.5)],
                   [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], PAINTED)
        mb.add([(96.0, -RF_W / 2, 0.0), (96.0, RF_W / 2, 0.0), (96.0, RF_W / 2, H_in), (96.0, -RF_W / 2, H_in)],
               [(0, 1, 2, 3)], PAINTED)
        # belt pulley at the shaft end and a short belt guard rising from the floor (the belt goes up)
        mb.cyl(9.0, 5.0, seg(lod, 16, 10, 6), IRON, tr(-6.5, -GAUGE / 2 - 9.0, -3.5) @ rotx(90), z0=-2.5)
        mb.box_between((-17.0, -GAUGE / 2 - 13.0, 0.5), (4.0, -GAUGE / 2 - 5.0, 40.0), PAINTED)
        # weight lever: pivot bracket behind the rear axle, lever over the axle to the lever man
        piv = Vector((-40.0, 0.0, 6.0))
        mb.box_between((-44.0, -3.0, 0.0), (-36.0, 3.0, 7.0), PAINTED)
        hook = Vector((0.0, 0.0, AXLE_Z + AXLE_SEAT + 3.0))
        d = (hook - piv).normalized()
        end = piv + d * 84.0
        mb.rod(tuple(piv), tuple(end), 1.0, seg(lod, 8, 6, 4), STEEL)
        if lod < 2:
            mb.rod(tuple(hook), tuple(hook + Vector((0, 0, -3.5))), 0.5, 6, STEEL)
            mb.box_between((end.x - 4.0, -5.0, end.z - 0.5), (end.x + 4.0, 5.0, end.z + 0.5), ROLLED)   # tread plate
        return {"mesh": mb,
                "sockets": [("rear_axle", (0, 0, AXLE_SEAT)), ("lever_stand", tuple(end)),
                            ("ground", (0, 0, 0.5)), ("belt_up", (-6.5, -GAUGE / 2 - 9.0, 40.0))],
                "pick": ((-44.0, -GAUGE / 2 - 13.0, 0), (96.0, 42.0, 40.0))}
    return fn


for _sfx, _H, _pid in (("l2", ROLLER_TOP_L2, "chassis.B.line2.rail_height"), ("l13", ROLLER_TOP_L13, "chassis.B.line1_3.rail_height")):
    asset("mach.chassis.starter." + _sfx, "B", ["R016", "R087"],
          [DP("roller top above which the incline starts", _pid), D_AXLE_SEAT, D_STARTER,
           DP("starter section length", "chassis.B.starting_drive.length")],
          "Motor-starting drive at the end of the starter section, block level. Origin on the line axis at floor "
          "level under the rear axle of a chassis in starting position, +X = travel. The incline (x 48-96 in) is "
          "on the +X side because the rear wheels stop on the friction wheels after the front wheels have rolled "
          "down past them: the layout turns the piece 180 deg if the incline must face the roller frames (the "
          "plates do not show which). Sockets: rear_axle (the chassis' rail seat level over the friction wheels), "
          "lever_stand (where the lever man stands), belt_up (belt to the overhead shaft).", uv2=128)(_starter(_H))


# ---------------------------------------------------------- supply equipment
DECK_Z = 84.0      # platform deck top (7 ft)
DECK_W = 72.0      # deck width (along the lines)
PLAT_SEG = 120.0   # one 10-ft deck section (across the lines)
D_PLAT = DE("overhead platform", "deck top %g in above the floor, %g in wide, 10-ft sections; timber deck on steel "
            "channels, pipe railing on the working side, a shelf rail at deck + 28 in for the upper tier; bents of "
            "two posts carried down between the lines" % (DECK_Z, DECK_W), "in",
            "Tank platform: S001 p.137 caption (leaf 160): 'The crosswise-placed gasoline-tank platform is shown filled "
            "two-high, with tanks standing on end'; R007 (deck, posts, two tiers). Dash platform: S106 p.672 (plan, "
            "crosswise); the same construction is assumed. Heights ESTIMATES (dossier sec.4: underside about 6-7 ft, "
            "top of tanks about 11 ft from R007; gap G13)")


@asset("mach.chassis.platform.deck", "B", ["R007", "R011"], [D_PLAT, D_TANK],
       "One 10-ft section of an overhead crosswise platform (tank platform, dash platform). Local +X runs ALONG THE "
       "PLATFORM (across the chassis lines); origin at floor level under the section centre; the deck spans "
       "x -60..+60 in at %g in. Sockets slot_lo_NN / slot_hi_NN: 10 places per tier at 12 in pitch (tanks on end: "
       "part.model_t.tank turned 90 deg about X, socket 'end' on the slot; dashes and other loads use the same "
       "places). Posts are separate (mach.chassis.platform.bent) so the layout can put them between the lines. "
       "Instance scale along X may absorb +-10 %%." % DECK_Z, uv2=128)
def _deck(lod):
    mb = MeshBuilder()
    L, W = PLAT_SEG, DECK_W
    z = DECK_Z
    for s in (-1, 1):
        channel_x(mb, -L / 2, L / 2, s * W / 2, z - 1.5, 8.0, 2.5, 0.35, -s, ROLLED)
    for k in range(int(L // 6)):
        x = -L / 2 + 3.0 + k * 6.0
        mb.box_between((x - 2.9, -W / 2, z - 1.5), (x + 2.9, W / 2, z), WOOD)
    if lod == 2:
        pass
    # railing on the working (+Y) side: posts and two pipes; shelf rail for the upper tier
    for k in range(3):
        x = -L / 2 + 4.0 + k * (L - 8.0) / 2
        mb.cyl(0.75, 40.0, seg(lod, 8, 6, 4), PAINTED, tr(x, W / 2 - 2.0, z))
        mb.cyl(0.75, 40.0, seg(lod, 8, 6, 4), PAINTED, tr(x, -W / 2 + 2.0, z))
    for zz in (z + 20.0, z + 40.0):
        mb.rod((-L / 2, W / 2 - 2.0, zz), (L / 2, W / 2 - 2.0, zz), 0.75, seg(lod, 8, 6, 4), PAINTED)
    mb.rod((-L / 2, -W / 2 + 2.0, z + 40.0), (L / 2, -W / 2 + 2.0, z + 40.0), 0.75, seg(lod, 8, 6, 4), PAINTED)
    # shelf for the upper tier (timber boards on brackets) at deck + 28 in, front half of the deck
    mb.box_between((-L / 2, -W / 2 + 4.0, z + 27.0), (L / 2, -W / 2 + 16.0, z + 28.0), WOOD)
    for k in range(3):
        x = -L / 2 + 4.0 + k * (L - 8.0) / 2
        mb.box_between((x - 0.5, -W / 2 + 2.0, z + 25.0), (x + 0.5, -W / 2 + 16.0, z + 27.0), ROLLED)
    socks = []
    for k in range(10):
        x = -L / 2 + 6.0 + k * 12.0
        socks.append(("slot_lo_%02d" % k, (x, -W / 2 + 10.0, z)))
        socks.append(("slot_hi_%02d" % k, (x, -W / 2 + 10.0, z + 28.0)))
    return {"mesh": mb, "sockets": socks, "pick": ((-L / 2, -W / 2, z - 9.5), (L / 2, W / 2, z + 40.0))}


@asset("mach.chassis.platform.bent", "B", ["R007"], [D_PLAT],
       "A bent of two posts under a platform deck (mach.chassis.platform.deck), with a knee brace each side and a cap "
       "beam. Local +X along the platform (as the deck), the posts at y = +-%g in; origin on the floor between the "
       "posts. Placed between the chassis lines (the plan's line centres are 152 in and 134 in apart, so a bent fits "
       "between neighbouring lines, outside the rails and the men's aisles as the layout decides)." % (DECK_W / 2 - 3),
       uv2=64)
def _bent(lod):
    mb = MeshBuilder()
    z = DECK_Z - 9.5
    for s in (-1, 1):
        y = s * (DECK_W / 2 - 3.0)
        mb.box_between((-3.0, y - 3.0, 0.0), (3.0, y + 3.0, z), WOOD)       # 6 x 6 timber post (R007 posts dark)
        mb.box_between((-5.0, y - 5.0, 0.0), (5.0, y + 5.0, 1.0), PAINTED)  # base plate
        if lod < 2:
            mb.rod((0, y, z - 24.0), (0, y - s * 20.0, z), 1.5, 4, WOOD)
    mb.box_between((-3.0, -DECK_W / 2, z - 6.0), (3.0, DECK_W / 2, z), WOOD)
    return {"mesh": mb, "sockets": [("deck", (0, 0, DECK_Z))], "pick": ((-5, -DECK_W / 2, 0), (5, DECK_W / 2, z))}


HOIST_Z = CEIL - 10.0   # top of the hoist rail's bottom flange (trolley wheels run on it)
D_HOIST = DE("hoist rail and trolley", "5 in I-beam hung from the slab on rods every 5 ft, bottom flange %g in above "
             "the floor; a two-wheel trolley with a differential chain block (two blocks per hoist, fore and aft); hook "
             "60 in below the rail by default" % HOIST_Z, "in",
             "S001 p.144 caption (leaf 167): 'shows overhead chain-hoist rails' and two chain blocks over the motor; "
             "S106 p.672: five engine conveyors from the west across the lines; c.1916 'elevated by a hoist' (S147 p.23). "
             "Section, hanger spacing and rail height ESTIMATES (12 ft ceiling, D103)")


@asset("mach.chassis.hoist.rail", "B", ["R011"], [D_HOIST],
       "One 10-ft section of overhead hoist rail (I-beam) with its hangers to the ceiling. Local +X along the rail "
       "(across the chassis lines, from the west); origin at floor level under the rail; the rail hangs from the "
       "slab soffit at %g in (12 ft, estimate). Socket 'run' = the trolley running plane on the bottom flange."
       % CEIL, uv2=64)
def _hoist_rail(lod):
    mb = MeshBuilder()
    L = 120.0
    z0 = HOIST_Z
    mb.box_between((-L / 2, -1.5, z0), (L / 2, 1.5, z0 + 0.35), ROLLED)
    mb.box_between((-L / 2, -0.15, z0 + 0.35), (L / 2, 0.15, z0 + 4.65), ROLLED)
    mb.box_between((-L / 2, -1.5, z0 + 4.65), (L / 2, 1.5, z0 + 5.0), ROLLED)
    for x in (-30.0, 30.0):
        mb.rod((x, 0, z0 + 5.0), (x, 0, CEIL), 0.4, seg(lod, 6, 4, 3), ROLLED)
        mb.box_between((x - 2.0, -2.0, CEIL - 0.5), (x + 2.0, 2.0, CEIL), ROLLED)
    return {"mesh": mb, "sockets": [("run", (0, 0, z0 + 0.35))], "pick": ((-L / 2, -1.5, z0), (L / 2, 1.5, CEIL))}


@asset("mach.chassis.hoist.trolley", "B", ["R011"], [D_HOIST],
       "Trolley with a differential chain block (Weston pattern, period). Origin on the rail running plane (put it on "
       "mach.chassis.hoist.rail_socket_run); +X along the rail. The lifting chain is drawn to the default hook "
       "socket 60 in below the rail; a deeper lift uses prop.belt.flat-style scaling of the child 'lift' (unit length, "
       "1 m along -up), set by the runtime. Socket 'hook' = the hook's eye; 'hand_chain' = the hand-chain loop bottom.")
def _trolley(lod):
    mb = MeshBuilder()
    for s in (-1, 1):
        mb.box_between((-4.0, s * 2.0 - 0.3, -3.0), (4.0, s * 2.0 + 0.3, 1.5), ROLLED)
        for dx in (-2.5, 2.5):
            mb.cyl(1.4, 0.6, seg(lod, 10, 6, 4), IRON, tr(dx, s * 1.2, 1.4) @ rotx(90), z0=-0.3)
    mb.box_between((-1.0, -2.3, -5.0), (1.0, 2.3, -3.0), ROLLED)
    # chain block body: sheave case
    mb.cyl(4.5, 3.0, seg(lod, 14, 8, 6), IRON, tr(0, 0, -11.0) @ rotx(90), z0=-1.5)
    mb.rod((0, 0, -5.0), (0, 0, -6.5), 0.6, 6, STEEL)
    if lod < 2:
        # hand chain loop hanging on the -Y side
        mb.rod((0, -2.0, -11.0 - 4.5), (0, -2.0, -48.0), 0.25, 4, ROLLED)
        mb.rod((0, -2.0, -11.0 + 4.5), (3.0, -2.0, -48.0), 0.25, 4, ROLLED)
    lift = MeshBuilder()
    lift.box_between((-0.3, -0.3, -1.0 / IN), (0.3, 0.3, 0.0), ROLLED)
    hook = Vector((0, 0, -60.0))
    mb.rod((0, 0, -15.5), tuple(hook), 0.3, 4, ROLLED)
    mb.torus(1.4, 0.35, seg(lod, 10, 6, 4), 4, STEEL, tr(*hook) @ tr(0, 0, -1.4) @ rotx(90))
    return {"mesh": mb, "sockets": [("hook", tuple(hook + Vector((0, 0, -2.8)))), ("hand_chain", (1.5, -2.0, -48.0))]}


D_TRUCK = DE("motor truck", "four-wheel flat truck, deck 104 x 40 in at 16 in, iron wheels 10 in, steering handle; "
             "five places for motors lying crosswise at 20 in pitch", "in",
             "S001 p.131 caption (leaf 154): motors leave the test blocks in trucks of 5 (param "
             "chassis.B.motor_delivery.truck_capacity); R025. Truck size and form ESTIMATES (the period four-wheel shop "
             "truck enlarged to take five engines crosswise)")


@asset("prop.truck.motor", "B", ["R025"], [D_TRUCK, DP("motors per truck", "chassis.B.motor_delivery.truck_capacity")],
       "Motor truck. Origin at floor level under the deck centre; +X = the handle end. Sockets motor_0..4 = the "
       "engine's 'truck' socket (pan underside), engines lying crosswise (part.model_t.engine turned 90 deg about up).")
def _motor_truck(lod):
    mb = MeshBuilder()
    L, W, Hd = 104.0, 40.0, 16.0
    mb.box_between((-L / 2, -W / 2, Hd - 2.0), (L / 2, W / 2, Hd), WOOD)
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - (2.0 if s > 0 else 0), Hd - 5.0), (L / 2, s * W / 2 + (0 if s > 0 else 2.0), Hd - 2.0), ROLLED)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L / 2 - 10.0), sy * (W / 2 - 4.0)
            mb.cyl(5.0, 2.0, seg(lod, 14, 8, 6), IRON, tr(x, y, 5.0) @ rotx(90), z0=-1.0)
            mb.box_between((x - 1.5, y - 0.5, 5.0), (x + 1.5, y + 0.5, Hd - 5.0), ROLLED)
    mb.rod((L / 2, 0, Hd - 4.0), (L / 2 + 34.0, 0, 34.0), 0.7, 6, ROLLED)
    mb.rod((L / 2 + 34.0, -7.0, 34.0), (L / 2 + 34.0, 7.0, 34.0), 0.7, 6, ROLLED)
    socks = [("motor_%d" % k, (-40.0 + k * 20.0, 0.0, Hd)) for k in range(5)]
    socks += [("grip_l", (L / 2 + 34.0, 6.0, 34.0)), ("grip_r", (L / 2 + 34.0, -6.0, 34.0))]
    return {"mesh": mb, "sockets": socks, "pick": ((-L / 2, -W / 2, 0), (L / 2 + 34, W / 2, 34))}


RP_Z = 60.0
D_RADPLAT = DE("radiator platform", "raised deck 96 x 60 in at %g in on four posts, railing, ladder; an inclined "
               "slide of two timber runners from the deck edge down to 36 in beside the line" % RP_Z, "in",
               "S106 p.672 (two radiator platforms with the radiator conveyor from the west); R012 (inclined slide from "
               "the platform down to the line; 'Applying Radiator to Chassis, looking southward, showing radiator "
               "platform'); R013 taken from a platform (lens about 10 ft, dossier sec.4 and sec.6). Sizes ESTIMATES "
               "(gap G13)")


@asset("mach.chassis.radiator_platform", "B", ["R012", "R013"], [D_RADPLAT, D_RAD],
       "Radiator platform with its slide. Origin at floor level under the deck centre; +X along the chassis line "
       "(travel); the slide leaves the -Y edge of the deck towards the line and ends 36 in above the floor. "
       "Sockets slot_00..07 = radiator places on the deck (part.model_t.radiator origin), 'slide_top' and "
       "'slide_foot' = the slide's path for a radiator in transit.", uv2=128)
def _rad_platform(lod):
    mb = MeshBuilder()
    L, W, z = 96.0, 60.0, RP_Z
    for k in range(int(L // 6)):
        x = -L / 2 + 3.0 + k * 6.0
        mb.box_between((x - 2.9, -W / 2, z - 1.5), (x + 2.9, W / 2, z), WOOD)
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - (6.0 if s > 0 else 0.0), z - 7.5), (L / 2, s * W / 2 + (0.0 if s > 0 else 6.0), z - 1.5), WOOD)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L / 2 - 3.0), sy * (W / 2 - 3.0)
            mb.box_between((x - 3.0, y - 3.0, 0.0), (x + 3.0, y + 3.0, z - 7.5), WOOD)
            if lod < 2:
                mb.rod((x, y, z + 36.0), (x, y, z), 0.75, 6, PAINTED)
    for zz in (z + 18.0, z + 36.0):
        mb.rod((-L / 2 + 3, W / 2 - 3, zz), (L / 2 - 3, W / 2 - 3, zz), 0.75, seg(lod, 8, 6, 4), PAINTED)
        for sx in (-1, 1):
            mb.rod((sx * (L / 2 - 3), -W / 2 + 3, zz), (sx * (L / 2 - 3), W / 2 - 3, zz), 0.75, seg(lod, 8, 6, 4), PAINTED)
    # ladder at the +X end
    if lod < 2:
        for sy in (-1, 1):
            mb.box_between((L / 2 + 2.0, sy * 9.0 - 1.0, 0.0), (L / 2 + 4.0, sy * 9.0 + 1.0, z), WOOD)
        for k in range(int(z // 12)):
            mb.rod((L / 2 + 3.0, -9.0, 10.0 + k * 12.0), (L / 2 + 3.0, 9.0, 10.0 + k * 12.0), 0.6, 6, WOOD)
    # slide: two runners from the -Y deck edge down to 36 in, 60 in out towards the line
    top = Vector((0.0, -W / 2, z))
    foot = Vector((0.0, -W / 2 - 60.0, 36.0))
    for dx in (-9.0, 9.0):
        a, b = top + Vector((dx, 0, 0)), foot + Vector((dx, 0, 0))
        mb.rod(tuple(a), tuple(b), 1.5, 4, WOOD)
        if lod < 2:
            mb.rod(tuple(a + Vector((dx * 0.25, 0, 5.0))), tuple(b + Vector((dx * 0.25, 0, 5.0))), 0.75, 4, WOOD)
    mb.box_between((-11.0, foot.y - 2.0, 0.0), (11.0, foot.y + 2.0, foot.z), WOOD)
    socks = [("slot_%02d" % k, (-L / 2 + 12.0 + (k % 4) * 24.0, 10.0 if k < 4 else 26.0, z)) for k in range(8)]
    socks += [("slide_top", tuple(top)), ("slide_foot", tuple(foot))]
    return {"mesh": mb, "sockets": socks, "pick": ((-L / 2, foot.y - 2, 0), (L / 2 + 4, W / 2, z + 36))}


D_RACK = DE("wheel rack", "timber rack 96 in long, 34 in high, wheels standing on edge in 10 slots at 9 in pitch, "
            "one side", "in", "R013 (racks of wheels beside the line at the wheel station); S106 p.672 (two wheel chutes "
            "between the lines; the April 1914 form of the chutes is not known, gap G12). Sizes ESTIMATES")


@asset("prop.chassis.wheel_rack", "B", ["R013"], [D_RACK, D_WHEEL],
       "Wheel rack. Origin at floor level under the rack centre; +X along the rack. Sockets wheel_00..09 = hub centre "
       "of a wheel standing on edge in its slot (part.model_t.wheel_* origin; axle along the rack's Y).", uv2=64)
def _wheel_rack(lod):
    mb = MeshBuilder()
    L, Wd = 96.0, 14.0
    for sy in (-1, 1):
        mb.box_between((-L / 2, sy * Wd / 2 - 1.0, 0.0), (L / 2, sy * Wd / 2 + 1.0, 3.0), WOOD_RAW)       # sills
        mb.box_between((-L / 2, sy * Wd / 2 - 0.75, 32.5), (L / 2, sy * Wd / 2 + 0.75, 34.0), WOOD_RAW)   # top rails
        for x in (-L / 2 + 1.5, 0.0, L / 2 - 1.5):
            mb.box_between((x - 1.5, sy * Wd / 2 - 1.5, 0.0), (x + 1.5, sy * Wd / 2 + 1.5, 34.0), WOOD_RAW)
    for k in range(11):
        x = -L / 2 + 3.5 + k * 9.0
        if lod < 2:
            mb.box_between((x - 0.5, -Wd / 2, 32.5), (x + 0.5, Wd / 2, 33.5), WOOD_RAW)   # slot dividers
    socks = [("wheel_%02d" % k, (-L / 2 + 8.0 + k * 9.0, 0.0, WHEEL_D / 2 + 3.0)) for k in range(10)]
    return {"mesh": mb, "sockets": socks, "pick": ((-L / 2, -Wd / 2 - 1.5, 0), (L / 2, Wd / 2 + 1.5, 34))}


# ======================================================= SLICE 2b (mach-slice2b)
# Side lines (ops 1-2), the side-line press, the line shaft at the drive end, the starter end's
# exhaust hood and drain boxes, a narrow radiator landing. Block level; every size an estimate
# unless cited.

def flat_strip(mb, p0, p1, w, t, mat):
    """Flat belt strand from p0 to p1 (both in a plane y = const), width w across Y, thickness t."""
    a, b = Vector(p0), Vector(p1)
    d = (b - a)
    d.y = 0.0
    d.normalize()
    n = Vector((-d.z, 0.0, d.x)) * (t / 2)
    hw = Vector((0.0, w / 2, 0.0))
    v = [a - n - hw, b - n - hw, b - n + hw, a - n + hw, a + n - hw, b + n - hw, b + n + hw, a + n + hw]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 4, 7, 3)]
    mb.add([tuple(x) for x in v], f, mat)


# existing slots only (lib_mach.MATERIALS; world/materials/library.json binds them at runtime)
LEATHER = "mat.belt_canvas"        # belt: the slot slice 1 uses for its drive belts (canvas or leather)
SHEET = "mat.sheet_steel"
PIPE = "mat.pipe_painted"
SHAFT_MAT = STEEL
HOSE = ROLLED                      # flexible metal hose, dark

# ------------------------------------------------------------- side line
SIDE_TOP = 24.0     # rail top = the frame's 'frame_seat' (underside of the side rails) on the side line
SIDE_G = 30.0       # rail centres: under the frame side rails (32 in outside, flanges inward)
SIDE_LEN = 96.0     # one 8-ft piece
SIDE_CHAIN = SIDE_TOP - 2.0   # chain pitch line: clears the front cross member (1.5 in below the rails' underside)
SIDE_RETURN = 9.5

D_SIDE_HEIGHT = DE("rail top (frame seat)", SIDE_TOP, "in",
                   "ESTIMATE: R009 (S001 leaf 164 upper, 'Mounting Chassis Frames on Springs') shows the frames worked "
                   "on a low timber bench, its top at about the upper thigh of the standing men, about 24-30 in; 24 in "
                   "taken so the frame top (28 in) is at a bent man's hands and so it equals the runtime's side-line "
                   "seat (world/src/chassisLayout.ts SIDE_SEAT_FT 2.0, itself an estimate). Confidence low")
D_SIDE_TRACK = DE("side-line track", "two timber stringers 4 x 6 in capped by 2 x 2 in steel angles at %g in centres "
                  "under the frame's side rails; a timber trestle every 8 ft; a chain between the rails, top strand "
                  "%g in below the rail top, return strand on the lower tie" % (SIDE_G, SIDE_TOP - SIDE_CHAIN), "in",
                  "S001 p.141 caption (leaf 164): 'the north end of the chain-driven chassis-and-springs assembling "
                  "line, on which the chassis frames are carried to the south'; p.142 ops 1-2 'on a side line, work "
                  "moving from north to south' (ops 2: 'On moving line fix rear spring'). Form ESTIMATE (R009: timber "
                  "bench construction); gauge set by the 32-in frame (itself an estimate). Note: the layout file and "
                  "the simulation call the side line a hand slide (chassis_B.json kind 'hand_slide'); S001 says "
                  "chain-driven. The chain is drawn, static")
D_SIDE_POS = DE("side-line position and length", "two side lines, 90 ft, X 761 and 752, Y 330 to 240", "ft",
                "world/layout/chassis_B.json transports chassis.B.side1/2 (gap G9: not on the p.672 plan; estimate, "
                "low). The pieces follow that polyline")


@asset("mach.chassis.side_track", "B", ["R009", "R010"], [D_SIDE_HEIGHT, D_SIDE_TRACK, D_SIDE_POS],
       "One 8-ft piece of the side-line track (ops 1-2, frames with brackets and springs). Local +X along the line, "
       "origin at floor level on the line axis; the piece is symmetric end to end. Socket 'frame_seat' = rail top "
       "on the axis (%g in): put a frame stage's socket 'frame_seat' there. Instance scale along X may absorb +-10 %%. "
       "A frame at stage 'springs' has its spring eyes 2.5-3.8 in below the frame underside where the springs cross "
       "the rails (both springs are wider than the rail gauge): they pass through the rail caps by up to 3.8 in at "
       "that stage only (the unit then leaves for the transfer stack)." % SIDE_TOP, uv2=128)
def _side_track(lod):
    mb = MeshBuilder()
    L = SIDE_LEN
    for s in (-1, 1):
        y = s * SIDE_G / 2
        mb.box_between((-L / 2, y - 2.0, SIDE_TOP - 6.5), (L / 2, y + 2.0, SIDE_TOP - 0.25), WOOD)      # stringer
        mb.box_between((-L / 2, y - 1.0, SIDE_TOP - 0.25), (L / 2, y + 1.0, SIDE_TOP), ROLLED)          # angle, flat leg
        yo = y + s * 1.0
        mb.box_between((-L / 2, min(yo, yo + s * 0.25), SIDE_TOP - 2.0), (L / 2, max(yo, yo + s * 0.25), SIDE_TOP), ROLLED)
        # trestle legs under the stringer, splayed foot block
        mb.box_between((-2.0, y - 2.0, 0.0), (2.0, y + 2.0, SIDE_TOP - 6.5), WOOD)
        if lod < 2:
            mb.box_between((-5.0, y - 3.0, 0.0), (5.0, y + 3.0, 2.0), WOOD)
            mb.rod((-2.0, y, 4.0), (-14.0, y, SIDE_TOP - 7.0), 1.0, 4, WOOD)   # knee braces along the line
            mb.rod((2.0, y, 4.0), (14.0, y, SIDE_TOP - 7.0), 1.0, 4, WOOD)
    # cross ties: top (carries the chain guide) and low (return strand)
    mb.box_between((-2.0, -SIDE_G / 2 - 2.0, SIDE_TOP - 10.5), (2.0, SIDE_G / 2 + 2.0, SIDE_TOP - 6.5), WOOD)
    mb.box_between((-2.0, -SIDE_G / 2, SIDE_RETURN - 4.0), (2.0, SIDE_G / 2, SIDE_RETURN - 0.7), WOOD)
    # chain guide between the rails and its posts on the top tie
    mb.box_between((-L / 2, -2.0, SIDE_CHAIN - 1.3), (L / 2, 2.0, SIDE_CHAIN - 0.7), ROLLED)
    if lod < 2:
        for s in (-1, 1):
            mb.box_between((-L / 2, s * 2.0 - 0.2, SIDE_CHAIN - 2.5), (L / 2, s * 2.0 + 0.2, SIDE_CHAIN - 0.7), ROLLED)
        mb.box_between((-1.5, -2.0, SIDE_TOP - 6.5), (1.5, 2.0, SIDE_CHAIN - 2.5), ROLLED)
    chain_run(mb, lod, -L / 2, L / 2, SIDE_CHAIN)
    if lod < 2:
        chain_run(mb, 1, -L / 2, L / 2, SIDE_RETURN)
    return {"mesh": mb, "sockets": [("frame_seat", (0, 0, SIDE_TOP)), ("chain", (0, 0, SIDE_CHAIN))],
            "pick": ((-L / 2, -SIDE_G / 2 - 3, 0), (L / 2, SIDE_G / 2 + 3, SIDE_TOP))}


# ------------------------------------------------------------- side-line press
SHAFT_Z = CEIL - 17.0        # the drive's 'shaft_pulley' height: one height for every line shaft of the room
SHAFT_D = 2.4375
PR_BED = 36.0
PR_FLY_R, PR_FLY_X, PR_FLY_Y, PR_FLY_Z = 22.0, -6.0, 18.5, 84.0
PR_PULLEY_R = 12.0           # mach.shafting.pulley.d24 on the line shaft above
D_PRESS = DE("side-line press", "C-frame (gap) flywheel press: base 34 x 28 in, bed %g in, crown 96 in; flywheel "
             "%g in dia on the right side, axis across, centre %g in; open leather belt 4 in up to a 24-in pulley on "
             "the line shaft at %g in; foot treadle" % (PR_BED, 2 * PR_FLY_R, PR_FLY_Z, SHAFT_Z), "in",
             "S001 p.142 op 1 ('one press man and two chassis-frame handlers. Fix mud-guard brackets, 5 on each side, "
             "to the chassis frame'), p.142-144 (one press per two main lines, 'two presses and 18 men' for three); "
             "R010 (S001 leaf 164 lower: 'Press Operator Fixing Fender and Run-Board Brackets', a large flywheel press "
             "about 1.5 times a man's height, the flywheel at the top). Sizes ESTIMATES by proportion to the men "
             "(5.6 ft) on R010; belt drive from overhead shafting assumed (period practice; R010 shows no motor)")


@asset("mach.chassis.side_press", "B", ["R010"], [D_PRESS, D_SIDE_POS],
       "Bracket press at the north end of a side line, block level. Origin at floor level under the bed centre; +X = "
       "the front (die opening, where the frame rail is presented and the press man stands), flywheel on the +Y "
       "side. Sockets: 'feed' (bed top), 'operator' (the press man's floor point), 'shaft' (where the line shaft "
       "passes along local Y, at %g in: put mach.chassis.line_shaft and a mach.shafting.pulley.d24 there)." % SHAFT_Z,
       uv2=128)
def _side_press(lod):
    mb = MeshBuilder()
    # base and the C-frame: column at the back, lower arm with the bed, upper arm (crown)
    mb.box_between((-20.0, -14.0, 0.0), (14.0, 14.0, 6.0), IRON)
    mb.box_between((-20.0, -10.0, 6.0), (-8.0, 10.0, 96.0), IRON)
    mb.box_between((-20.0, -9.0, PR_BED - 10.0), (12.0, 9.0, PR_BED - 2.0), IRON)
    mb.box_between((-6.0, -11.0, PR_BED - 2.0), (12.0, 11.0, PR_BED), IRON)           # bolster
    mb.box_between((-20.0, -9.0, 74.0), (12.0, 9.0, 96.0), IRON)                      # crown
    mb.box_between((-3.0, -4.5, 52.0), (7.0, 4.5, 74.0), STEEL)                        # ram
    if lod < 2:
        mb.box_between((-1.0, -3.0, 46.0), (5.0, 3.0, 52.0), STEEL)                    # punch holder
        mb.box_between((-1.0, -3.5, PR_BED), (5.0, 3.5, PR_BED + 3.0), STEEL)          # die
        for s in (-1, 1):                                                              # gibs
            mb.box_between((-3.5, s * 4.5 - (0.8 if s < 0 else 0), 52.0), (-2.0, s * 4.5 + (0.8 if s > 0 else 0), 74.0), IRON)
        mb.box_between((-20.0, -8.0, 40.0), (-8.0, 8.0, 74.0), IRON)                   # web between the arms (back)
    # crankshaft across, flywheel on +Y, a clutch hub on -Y
    mb.rod((PR_FLY_X, -13.0, PR_FLY_Z), (PR_FLY_X, PR_FLY_Y + 3.0, PR_FLY_Z), 2.5, seg(lod, 10, 8, 6), STEEL)
    mb.box_between((PR_FLY_X - 5.0, -11.0, PR_FLY_Z - 5.0), (PR_FLY_X + 5.0, 11.0, PR_FLY_Z + 5.0), IRON)   # bearings
    fm = tr(PR_FLY_X, PR_FLY_Y, PR_FLY_Z) @ rotx(-90)
    if lod < 2:
        mb.lathe([(PR_FLY_R - 3.0, -2.5), (PR_FLY_R, -2.5), (PR_FLY_R, 2.5), (PR_FLY_R - 3.0, 2.5), (PR_FLY_R - 3.0, -2.5)],
                 seg(lod, 28, 16, 10), IRON, fm, False, False)                         # rim
        mb.lathe([(0.0001, -2.0), (4.0, -2.0), (4.0, 2.0), (0.0001, 2.0)], seg(lod, 10, 8, 6), IRON, fm, False, False)
        for k in range(6):                                                             # six arms
            a = 2 * math.pi * k / 6
            mb.rod((PR_FLY_X + 4.0 * math.cos(a), PR_FLY_Y, PR_FLY_Z + 4.0 * math.sin(a)),
                   (PR_FLY_X + (PR_FLY_R - 3.0) * math.cos(a), PR_FLY_Y, PR_FLY_Z + (PR_FLY_R - 3.0) * math.sin(a)),
                   1.0, seg(lod, 6, 4, 4), IRON, caps=False)
        mb.cyl(5.0, 4.0, seg(lod, 12, 8, 6), IRON, tr(PR_FLY_X, -13.0, PR_FLY_Z) @ rotx(90), z0=-2.0)   # clutch
        # foot treadle and its rod to the clutch
        mb.box_between((12.0, -6.0, 3.0), (30.0, 6.0, 4.5), ROLLED)
        mb.rod((-4.0, -12.0, 4.0), (-4.0, -12.0, PR_FLY_Z - 6.0), 0.5, 4, STEEL)
    else:
        mb.cyl(PR_FLY_R, 5.0, 12, IRON, fm, z0=-2.5)
    # open belt: flywheel rim up to the 24-in pulley on the line shaft
    for sx in (-1, 1):
        flat_strip(mb, (PR_FLY_X + sx * PR_FLY_R, PR_FLY_Y, PR_FLY_Z), (PR_FLY_X + sx * PR_PULLEY_R, PR_FLY_Y, SHAFT_Z),
                   4.0, 0.25, LEATHER)
    return {"mesh": mb,
            "sockets": [("feed", (2.0, 0, PR_BED)), ("operator", (30.0, 0, 0)), ("shaft", (PR_FLY_X, PR_FLY_Y, SHAFT_Z))],
            "pick": ((-20.0, -14.0, 0), (30.0, PR_FLY_Y + 3.0, PR_FLY_Z + PR_FLY_R))}


# ------------------------------------------------------------- line shaft
D_SHAFT = DE("line shaft", "Ø %g in shaft in 10-ft lengths at %g in (the drive casings' pulley head, 12 ft ceiling), "
             "drop hangers to the slab soffit, flange couplings" % (SHAFT_D, SHAFT_Z), "in",
             "R016 and R017 show overhead line shafting with spoked pulleys and drop hangers under the slab at the "
             "drive end (dossier sec.5 'Overhead line shafting and pulleys at the drive end', medium); S001 p.148 "
             "caption: casings 'enclosing the chain-driving belt' from the shaft down to the line. Diameter as the "
             "slice 1 line shaft (mach.shafting.line_shaft.20ft, estimate); height = the drive asset's shaft_pulley "
             "socket so the shaft runs through the three casing heads. Where this shaft takes its power is not "
             "shown in a plate I can resolve (R017: a dark box hung under the slab, perhaps a motor): not built")


@asset("mach.chassis.line_shaft", "B", ["R016", "R017"], [D_SHAFT],
       "One 10-ft length of line shaft. Local +X along the shaft; origin at floor level under the length's centre; the "
       "shaft at %g in, a flange coupling at the +X end. Instance scale along X fits a run (any factor: the shaft is "
       "plain). Hangers are separate (mach.chassis.shaft_hanger). Socket 'shaft' = shaft centre." % SHAFT_Z)
def _line_shaft(lod):
    mb = MeshBuilder()
    L = 120.0
    mb.rod((-L / 2, 0, SHAFT_Z), (L / 2, 0, SHAFT_Z), SHAFT_D / 2, seg(lod, 10, 8, 6), SHAFT_MAT)
    if lod < 2:
        mb.cyl(3.5, 3.0, seg(lod, 12, 8, 6), IRON, tr(L / 2 - 2.0, 0, SHAFT_Z) @ roty(90), z0=-1.5)
    return {"mesh": mb, "sockets": [("shaft", (0, 0, SHAFT_Z))]}


@asset("mach.chassis.shaft_hanger", "B", ["R016", "R017"], [D_SHAFT],
       "Drop hanger for mach.chassis.line_shaft: a cast yoke from a plate on the slab soffit (%g in) down to a bearing "
       "box at the shaft. Local +X along the shaft; origin at floor level under the bearing. Socket 'shaft'." % CEIL)
def _shaft_hanger(lod):
    mb = MeshBuilder()
    mb.box_between((-5.0, -6.0, CEIL - 1.0), (5.0, 6.0, CEIL), IRON)
    for s in (-1, 1):
        mb.box_between((-1.5, s * 4.5 - 0.8, SHAFT_Z + 3.0), (1.5, s * 4.5 + 0.8, CEIL - 1.0), IRON)
    mb.box_between((-1.5, -5.3, SHAFT_Z + 3.0), (1.5, 5.3, SHAFT_Z + 4.5), IRON)
    mb.box_between((-3.0, -2.8, SHAFT_Z - 2.8), (3.0, 2.8, SHAFT_Z + 3.0), IRON)          # bearing box
    if lod < 2:
        mb.box_between((-3.5, -4.0, SHAFT_Z - 3.4), (3.5, 4.0, SHAFT_Z - 2.8), IRON)      # cap flange
        mb.cyl(0.5, 1.5, 6, BRASS, tr(0, 0, SHAFT_Z + 3.0))                             # oil cup
    return {"mesh": mb, "sockets": [("shaft", (0, 0, SHAFT_Z))]}


# ---------------------------------------------------- exhaust hood, drain box
HD_W, HD_D, HD_H = 40.0, 18.0, 60.0
HOSE_PTS = [(-10.0, HD_D / 2, 30.0), (-12.0, 12.0, 26.0), (-14.0, 15.0, 16.0), (-16.0, 17.0, 6.0), (-18.0, 19.0, 2.0),
            (-20.0, 20.0, 1.5)]
D_HOOD = DE("exhaust hood and hose", "sheet-steel hood %g x %g x %g in on a pipe frame, a %g-in stack to the slab, a "
            "2.5-in flexible hose from the hood to the floor beside the line" % (HD_W, HD_D, HD_H, 10), "in",
            "S001 p.150 op 44: two men 'lift rear wheels off starting friction-wheels and attach exhaust hose'; p.147 "
            "caption (R014): 'The figure at the right is handling the exhaust hose'. Hood form from R018 (LoC print 197: "
            "a sheet-metal box on a pipe frame beside a chassis on floor friction rollers, a vertical duct to the "
            "ceiling, a hose looping to the car): R018's date (late 1913 to early 1914) and room are uncertain, so "
            "the hood on these lines is an ESTIMATE, low. Sizes by proportion to the men and the 30-in wheels on R018")
D_DRAIN = DE("drain box", "cast-iron grated box 24 x 18 in, top flush with the floor", "in",
             "S106 p.672 plan: 'Drain' marks past the starter (dossier sec.1.3, s about 372 ft; sec.5 'small boxes "
             "past the starter (plan)', low). Purpose assumed (radiator water spilled at op 44); size ESTIMATE")


@asset("mach.chassis.exhaust_hood", "B", ["R014", "R018"], [D_HOOD],
       "Exhaust hood with its stack and a flexible hose, block level, beside the motor-starting drive. Origin at floor "
       "level under the hood centre; +X along the line (travel), the hose side (+Y) towards the line. The hose lies "
       "in its rest pose; socket 'hose_end' is its free end on the floor, 'hose_inlet' the hood side, for a runtime "
       "that moves the end to a car's tail pipe (part.chassis stages: the pipe ends 10 in ahead of the rear axle, "
       "11 in right of the centre line, 16.5 in above the ground on wheels).", uv2=64)
def _exhaust_hood(lod):
    mb = MeshBuilder()
    w, d, h = HD_W / 2, HD_D / 2, HD_H
    mb.box_between((-w, -d, 6.0), (w, d, h), SHEET)
    if lod < 2:
        for sx in (-1, 1):
            for sy in (-1, 1):
                mb.cyl(0.75, h + 2.0, seg(lod, 8, 6, 4), PIPE, tr(sx * (w + 0.75), sy * (d + 0.75), 0.0))
        for z in (h + 1.0,):
            for sy in (-1, 1):
                mb.rod((-w - 0.75, sy * (d + 0.75), z), (w + 0.75, sy * (d + 0.75), z), 0.75, seg(lod, 8, 6, 4), PIPE)
        mb.cyl(2.0, 3.0, seg(lod, 10, 6, 4), SHEET, tr(*HOSE_PTS[0]) @ rotx(-90), z0=-1.0)   # inlet collar
    mb.cyl(5.0, CEIL - h, seg(lod, 12, 8, 6), SHEET, tr(0, 0, h), caps=False)                # stack
    if lod < 2:
        mb.box_between((-8.0, -8.0, CEIL - 0.5), (8.0, 8.0, CEIL), SHEET)
    pts = HOSE_PTS if lod == 0 else HOSE_PTS[::2] + [HOSE_PTS[-1]]
    for a, b in zip(pts[:-1], pts[1:]):
        mb.rod(a, b, 1.25, seg(lod, 8, 6, 4), HOSE, caps=False)
    return {"mesh": mb, "sockets": [("hose_inlet", HOSE_PTS[0]), ("hose_end", HOSE_PTS[-1])],
            "pick": ((-w - 2, -d - 2, 0), (w + 2, HOSE_PTS[-1][1] + 2, h + 3))}


@asset("mach.chassis.drain_box", "B", [], [D_DRAIN],
       "Floor drain past the motor-starting drive: cast frame and grate flush with the floor (top 0.25 in above it). "
       "Origin at floor level at the centre; +X along the line.")
def _drain_box(lod):
    mb = MeshBuilder()
    L, W = 24.0, 18.0
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - (1.5 if s > 0 else 0), 0.0), (L / 2, s * W / 2 + (0 if s > 0 else 1.5), 0.25), IRON)
        mb.box_between((s * L / 2 - (1.5 if s > 0 else 0), -W / 2, 0.0), (s * L / 2 + (0 if s > 0 else 1.5), W / 2, 0.25), IRON)
    mb.box_between((-L / 2 + 1.5, -W / 2 + 1.5, 0.0), (L / 2 - 1.5, W / 2 - 1.5, 0.05), CORE)   # the dark opening
    if lod < 2:
        for k in range(7):
            x = -L / 2 + 1.5 + (k + 1) * (L - 3.0) / 8
            mb.box_between((x - 0.35, -W / 2 + 1.5, 0.0), (x + 0.35, W / 2 - 1.5, 0.2), IRON)
    return {"mesh": mb, "sockets": []}


# ---------------------------------------------- narrow radiator landing
NR_W, NR_L = 24.0, 168.0
D_RAD_NARROW = DE("radiator landing between the lines", "deck %g x %g in at %g in on six posts, railings both sides, "
                  "ladder at the north end, a short cantilevered slide to each neighbouring line ending at 36 in, "
                  "18 in out from the deck edge (no foot post: the chassis there run on their wheels)"
                  % (NR_W, NR_L, RP_Z), "in",
                  "S106 p.672 (plant.json finalAssembly.platforms.radiator.landings): two landings 14 ft long and about "
                  "2 ft wide north of the radiator platform's north bar, one between Lines 1 and 2 (X 807) and one "
                  "about 5 ft west of Line 3 (X 783.9). Deck height as mach.chassis.radiator_platform (estimate, G13); "
                  "slides from R012 (form). Between Lines 1 and 2 the wheeled chassis leave 7 ft between their hubs: the "
                  "landing is set midway (X 806.67) with 30 in clear each side")


@asset("mach.chassis.radiator_platform.narrow", "B", ["R012", "R013"], [D_RAD_NARROW, D_RADPLAT, D_RAD],
       "Narrow radiator landing for the gap between Lines 1 and 2. Origin at floor level under the deck centre; +X "
       "along the lines (travel), ladder at the +X (north) end. Slides: '_l' leaves the +Y edge, '_r' the -Y edge, "
       "at x = +-24 in. Sockets slot_00..05 = radiator places on the deck (part.model_t.radiator origin), "
       "slide_top_l/r and slide_foot_l/r = a radiator's path. Built, not placed (placement is the frontend's: "
       "suggested X 806.67, s about 286.5 ft, between the plan's landing marks s 279.4-293.6).", uv2=128)
def _rad_landing(lod):
    mb = MeshBuilder()
    L, W, z = NR_L, NR_W, RP_Z
    if lod < 2:
        for k in range(int(L // 6)):
            x = -L / 2 + 3.0 + k * 6.0
            mb.box_between((x - 2.9, -W / 2, z - 1.5), (x + 2.9, W / 2, z), WOOD)
    else:   # 24-in boards: a single deck box gets a degenerate lightmap face (check_lod_uv2)
        for k in range(int(L // 24)):
            x = -L / 2 + 12.0 + k * 24.0
            mb.box_between((x - 11.9, -W / 2, z - 1.5), (x + 11.9, W / 2, z), WOOD)
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - (3.0 if s > 0 else 0.0), z - 7.5), (L / 2, s * W / 2 + (0.0 if s > 0 else 3.0), z - 1.5), WOOD)
    for x in (-L / 2 + 3.0, 0.0, L / 2 - 3.0):
        for s in (-1, 1):
            y = s * (W / 2 - 2.0)
            mb.box_between((x - 2.0, y - 2.0, 0.0), (x + 2.0, y + 2.0, z - 7.5), WOOD)
            if lod < 2:
                mb.rod((x, y, z + 36.0), (x, y, z), 0.75, 6, PIPE)
    slides = ((-24.0, 1), (24.0, -1))   # (x, side): '_l' on +Y, '_r' on -Y
    for zz in (z + 18.0, z + 36.0):
        for s in (-1, 1):
            # railing along each side, broken where that side's slide leaves the deck
            gaps = sorted(x for x, sd in slides if sd == s)
            xs = [-L / 2 + 3.0] + [g for x in gaps for g in (x - 12.0, x + 12.0)] + [L / 2 - 3.0]
            for a, b in zip(xs[0::2], xs[1::2]):
                mb.rod((a, s * (W / 2 - 2.0), zz), (b, s * (W / 2 - 2.0), zz), 0.75, seg(lod, 8, 6, 4), PIPE)
    if lod < 2:   # ladder at the +X end, within the deck width
        for sy in (-1, 1):
            mb.box_between((L / 2 + 2.0, sy * 9.0 - 1.0, 0.0), (L / 2 + 4.0, sy * 9.0 + 1.0, z), WOOD)
        for k in range(int(z // 12)):
            mb.rod((L / 2 + 3.0, -9.0, 10.0 + k * 12.0), (L / 2 + 3.0, 9.0, 10.0 + k * 12.0), 0.6, 6, WOOD)
    socks = [("slot_%02d" % k, (-L / 2 + 24.0 + k * 24.0, 0.0, z)) for k in range(6)]
    for x, s in slides:
        top = Vector((x, s * W / 2, z))
        foot = Vector((x, s * (W / 2 + 18.0), 36.0))
        for dx in (-7.0, 7.0):
            mb.rod(tuple(top + Vector((dx, 0, 0))), tuple(foot + Vector((dx, 0, 0))), 1.5, 4, WOOD)
            if lod < 2:
                mb.rod(tuple(top + Vector((dx * 1.25, 0, 5.0))), tuple(foot + Vector((dx * 1.25, 0, 5.0))), 0.75, 4, WOOD)
        if lod < 2:   # brace from the deck edge down under the slide's foot
            mb.rod((x, s * (W / 2 - 2.0), z - 30.0), tuple(foot + Vector((0, 0, -1.5))), 0.75, 4, ROLLED)
        tag = "l" if s > 0 else "r"
        socks += [("slide_top_" + tag, tuple(top)), ("slide_foot_" + tag, tuple(foot))]
    return {"mesh": mb, "sockets": socks,
            "pick": ((-L / 2, -W / 2 - 19.0, 0), (L / 2 + 4.0, W / 2 + 19.0, z + 36.0))}


# ======================================================= SLICE 2c (mach-slice2c)
# Tank platform guard rails (D114 ruling 2, conflict C3) and the room's pendant lamps (D114 ruling 6).
# Room numbers are read from world/layout/plant.json (the same values the room's fabric is built
# from: build_johnr.py env.johnR.platforms_B and the soffit), so the pieces meet the built room.
with open(os.path.join(REPO, "world", "layout", "plant.json")) as _fh:
    _PLANT = json.load(_fh)
_FA = _PLANT["structure"]["bldg.johnR"]["finalAssembly"]
_SHOP_LAMP = _PLANT["structure"]["bldg.shop"]["lighting"]


def _ft_in(v):
    """plant.json length {'ft': x} or {'in': x} -> inches."""
    return float(v.get("ft", 0.0)) * 12.0 + float(v.get("in", 0.0))


TP_DECK_TOP = _ft_in(_FA["platforms"]["tank"]["underside"]) + _ft_in(_FA["platforms"]["deck"])   # 84 in (estimates G13)
JR_SOFFIT = _ft_in(_FA["groundStorey"]["clearHeight"])                                           # 144 in (D103, C1 open)

TR_LEN = 576.0       # nominal run, 48 ft; the layout scales it along X to the deck (sx within +-10 %)
TR_LO = 22.0         # lower pipe above the deck top
TR_HI = 42.0         # upper pipe above the deck top
TR_R = 1.66 / 2      # 1 1/4-in standard pipe, 1.66 in outside diameter
TR_POST_PITCH = 96.0  # posts every 8 ft (7 posts on the nominal run, one at each end)
D_TP_RAIL = DE("tank platform guard rail", "two horizontal pipe rails at deck + %g in and deck + %g in, pipe %.2f in "
               "outside diameter, posts of the same pipe every %g in on cast floor flanges; deck top %g in (plant.json "
               "platforms.tank, as built)" % (TR_LO, TR_HI, 2 * TR_R, TR_POST_PITCH, TP_DECK_TOP), "in",
               "ESTIMATES. Form: R007 (S001 p.137, leaf 160; S106 p.674) shows two horizontal pipe rails along the deck "
               "edge in front of the tanks (matched_cameras_slice2.md sec.4.1 and C3, medium-high). Heights: read on "
               "the leaf-160 plate against the tanks standing on end behind the rail, the lower pipe at about 0.95 and "
               "the upper at about 1.8 tank heights above the deck edge; with the tank on end 24-26 in (hyp. C's "
               "1.9-2.0 ft tier; TANK_L 26 in is itself an estimate) that is about 22-25 in and 42-47 in. 42 in also "
               "agrees with the usual top-rail height of pipe railings of the period (general practice, not a held "
               "source); 22 in puts the mid rail at half of it. Pipe: the rails read about a tenth of a tank diameter "
               "(11 in), i.e. 1-2 in; 1 1/4-in pipe is the common railing size. Posts: none can be told apart from the "
               "gaps between the tanks on the plate, so they are not conspicuous; 8 ft is a usual span for 1 1/4-in "
               "pipe railing. Only the south (camera) edge is railed: no plate shows the north edge or the landings")


@asset("mach.johnr.tank_platform_rail", "B", ["R007"], [D_TP_RAIL],
       "Guard rail along the south edge of the John R tank platform (env.johnR.platforms_B, deck top %g in). One "
       "piece per run: local +X along the deck edge (plant east at rotZ 0), origin at floor level under the middle of "
       "the run on the post line; the nominal run is %g in with posts at both ends and every %g in, and the layout "
       "scales it along X to the deck (posts then %g in +-10 %%). Not a lightmapped piece (probe-lit as the room's "
       "other hardware)." % (TP_DECK_TOP, TR_LEN, TR_POST_PITCH, TR_POST_PITCH))
def _tp_rail(lod):
    mb = MeshBuilder()
    z = TP_DECK_TOP
    n_post = int(round(TR_LEN / TR_POST_PITCH)) + 1
    for k in range(n_post):
        x = -TR_LEN / 2 + k * TR_POST_PITCH
        mb.rod((x, 0, z), (x, 0, z + TR_HI + TR_R), TR_R, seg(lod, 8, 6, 4), PIPE)
        if lod < 2:   # cast floor flange screwed to the deck
            mb.cyl(2.0, 0.6, seg(lod, 10, 6, 4), PIPE, tr(x, 0, z))
    for zz in (z + TR_LO, z + TR_HI):
        mb.rod((-TR_LEN / 2 - TR_R, 0, zz), (TR_LEN / 2 + TR_R, 0, zz), TR_R, seg(lod, 8, 6, 4), PIPE)
    return {"mesh": mb, "sockets": [("deck", (0, 0, z))]}


# ---------------------------------------------- pendant lamps of the John R room
# Materials: the shop's own lamp slots (mat.env.enamel_dome, mat.env.cord; world/materials/library.json),
# so the dome looks like the shop's; the bulb is NOT mat.env.lamp_glass (emissive): unlit in this pass.
ENAMEL = "mat.env.enamel_dome"
CORD = "mat.env.cord"
PL_D = _ft_in(_SHOP_LAMP["diameter"])   # 18 in, as the shop's dome (plant.json bldg.shop.lighting, R001)
PL_H = 5.4                              # dome depth, as env.shop.lamp_pendant (0.45 ft)
PL_RIM = 114.0                          # dome rim 9.5 ft above the floor
D_PLAMP = DE("pendant lamp (John R room)", "enamelled dome reflector %g in across and %g in deep, rim %g in above the "
             "floor, a bare lamp in a brass key socket inside, black cord straight up to a ceiling canopy at the "
             "soffit (%g in, plant.json clearHeight)" % (PL_D, PL_H, PL_RIM, JR_SOFFIT), "in",
             "Form: matched_cameras_slice2.md sec.8 (R008, R012, R013, R016, R017: dome reflectors on drops between "
             "the column rows, of the same kind as R001 in the machine shop; confidence 0.7, D114 ruling 6), so the "
             "dome repeats the shop's (diameter 18 in from plant.json bldg.shop.lighting, R001 lamp-scale reading, "
             "low; depth as env.shop.lamp_pendant). ESTIMATES: rim height 9.5 ft = the middle of the historian's "
             "'about capital height (9-10 ft)' read in R017 (confidence 0.3), just under the built flare bottom "
             "(9.25-ft flare start, 12-ft soffit); cord length follows the built 12-ft soffit (C1 open: if the "
             "soffit moves, the asset is rebuilt). The shop asset is not reused: its cord runs to the shop's roof "
             "valley (12.5 ft above an 8-ft rim) and its lamp glass is the emissive slot")


@asset("mach.johnr.pendant_lamp", "B", ["R008", "R012", "R013", "R016", "R017"], [D_PLAMP],
       "Pendant lamp of the John R Final Assembly room: enamelled dome reflector on a drop cord. Origin on the floor "
       "below the lamp; rim at %g in, cord to the soffit at %g in. Unlit object: no light is attached and no material "
       "glows (the bulb uses the dome's enamel slot); the room's light set is unchanged (world/lighting/johnr_fa.json "
       "lamps: none). lod2 is the closed dome silhouette only (the 1/2-in cord is sub-pixel there, as the shop "
       "lamp's lod2)." % (PL_RIM, JR_SOFFIT))
def _pendant_lamp(lod):
    mb = MeshBuilder()
    R, h, z = PL_D / 2, PL_H, PL_RIM
    n = seg(lod, 16, 8, 4)
    th = 0.36
    if lod == 2:
        mb.lathe([(R, z), (0.6, z + h)], n, ENAMEL)   # closed frustum: rim cap and top cap
        return {"mesh": mb}
    outer = [(R, 0.0), (R * 0.75, h * 0.55), (R * 0.3, h * 0.9), (0.6, h)]
    inner = [(0.6, h - th), (R * 0.3 - th, h * 0.9 - th), (R * 0.75 - th, h * 0.55 - th), (R - th, 0.0)]
    prof = [(R - th, 0.0)] + outer + inner
    mb.lathe([(r, z + dz) for r, dz in prof], n, ENAMEL, cap_top=False, cap_bottom=False)
    # brass key socket under the dome's crown and a bare lamp (unlit: enamel slot, not the emissive glass)
    mb.cyl(0.75, 2.2, seg(lod, 8, 6, 4), BRASS, tr(0, 0, z + h - th - 2.2))
    mb.lathe([(0.01, z + 0.3), (0.9, z + 0.9), (1.25, z + 2.0), (0.55, z + h - th - 2.2)],
             seg(lod, 8, 6, 4), ENAMEL, cap_top=True, cap_bottom=False)
    # cord from the crown to a canopy on the soffit
    mb.rod((0, 0, z + h), (0, 0, JR_SOFFIT - 1.2), 0.22, 4, CORD)
    mb.cyl(2.2, 1.2, seg(lod, 10, 6, 4), BRASS, tr(0, 0, JR_SOFFIT - 1.2))
    return {"mesh": mb}


# ---------------------------------------------- tank stock staged on the tank platform (machinery pass 24)
# Owed from D116 ruling 3. S001 p.137 caption (leaf 160, plate R007): "The crosswise-placed gasoline-tank
# platform is shown filled two-high, with tanks standing on end"; R007 shows the two tiers directly behind
# the two pipe rails (matched_cameras_slice2.md sec.4.1). One column of two tanks on end per instance,
# the tank of part.model_t.tank (11 x 26 in, an estimate there), on the built deck top.
TS_PITCH = 12.0      # along the deck: the deck sockets' pitch of mach.chassis.platform.deck (estimate there)
# Machinery pass 24 follow-up (chief: "a wall of identical cylinders"): one instance is now a RUN of 15
# positions, irregular inside the source's two-high-on-end: D = two tanks, S = one tank (the upper one taken),
# - = an empty position (gaps of one to three), L = two tanks with the upper one leaning about 4 deg against its
# +x neighbour (its foot pushed back on the lower tank's head). Each tank gets its own turn about its axis (seam
# and filler cap position), a small offset and its own UV0 offset (tone of the terne-plate texture), all from a
# fixed seed. The layout (chassisLayout.ts tankStock) places three runs, each turned 0 or 180 deg by a hash, so
# the pattern does not repeat in step. One material, one draw call per LOD level as before.
TS_RUN = "SDLD-DSDD---LDS"   # ESTIMATE: which positions are full, single, empty or leaning (no source)
TS_LEAN_DEG = 4.0            # ESTIMATE: lean of an upper tank resting against its neighbour
TS_SEED = 24
D_TANK_STOCK = DE("tank stock on the tank platform", "runs of %d positions, one every %g in along the deck, behind "
                  "the south rail; at each position two gasoline tanks on end (%g in dia x %g in each, top at %g in), "
                  "one tank, or none (pattern %s); upper tanks leaning %g deg against a neighbour at L"
                  % (len(TS_RUN), TS_PITCH, TANK_D, TANK_L, TP_DECK_TOP + 2 * TANK_L, TS_RUN, TS_LEAN_DEG), "in",
                  "Two-high and on end: S001 p.137 caption (leaf 160), 'filled two-high, with tanks standing on "
                  "end' (sourced). ESTIMATES: the tank size (part.model_t.tank: 11 x 26 in, R016/R017 proportions "
                  "and a 10-gallon capacity, general knowledge); the 12-in pitch (the platform deck asset's slot "
                  "pitch, an estimate); one row behind the rail (R007 shows one face of the stock only; how many "
                  "rows stood across the 4.2-ft deck is not known); the run pattern of gaps, single tanks and "
                  "leaning tanks, the 4-deg lean, each tank's turn, offset and texture offset, and the tank-to-tank tone "
                  "variation of mat.terne_plate_stock (machinery pass 25; library.json) (a stock drawn from "
                  "as the line used it is not uniformly full; nothing sources the pattern). Tops at 136 in agree "
                  "with the dossier's 'top of tanks about 11 ft' read in R007 (low). Brass filler caps and cradle "
                  "straps are drawn in the tank's terne plate (one material, one draw call per LOD level)")


def _tank_copy(lod, du, dv):
    """One tank of part.model_t.tank in terne plate (the stock alias), its UV0 shifted by (du, dv) inches."""
    t = MeshBuilder()
    tank_mesh(t, lod)
    t.faces = [(f, TERNE_STOCK) for f, _m in t.faces]
    t.uvs = [None if uv is None else [(u + du, v + dv) for u, v in uv] for uv in t.uvs]
    return t


@asset("prop.johnr.tank_stock", "B", ["R007"], [D_TANK_STOCK],
       "Staged gasoline tanks on the John R tank platform (env.johnR.platforms_B, deck top %g in): a run of %d "
       "positions at %g in along local +X, centred on the origin: two tanks on end, one, or none, some upper tanks "
       "leaning against a neighbour (pattern %s, an estimate). Origin on the floor under the run's centre, geometry "
       "on the deck top. NOT simulated: static stock beside the sim's tank buffer display (chassis.B.stock.tanks, one "
       "tank per slot at the deck centre, world/src/chassisArea.ts); it shows no simulated quantity. Placed by "
       "world/src/chassisLayout.ts tankStock() through roomHardware. One material (mat.terne_plate_stock: the tank's "
       "terne plate with a tone that varies from tank to tank, machinery pass 25)."
       % (TP_DECK_TOP, len(TS_RUN), TS_PITCH, TS_RUN), uv2=128)
def _tank_stock(lod):
    import random
    rng = random.Random(TS_SEED)
    mb = MeshBuilder()
    z = TP_DECK_TOP
    n = len(TS_RUN)
    stand = tr(0, 0, TANK_L / 2) @ rotx(90)          # tank on end, foot at the origin
    for i, c in enumerate(TS_RUN):
        x = (i - (n - 1) / 2) * TS_PITCH
        # draw every random number whatever the position holds, so the pattern can change without reshuffling
        lo = (rng.uniform(-0.2, 0.2), rng.uniform(-0.4, 0.4), rng.uniform(0, 360), rng.uniform(0, 40), rng.uniform(0, 40))
        up = (rng.uniform(-0.3, 0.3), rng.uniform(-0.5, 0.5), rng.uniform(0, 360), rng.uniform(0, 40), rng.uniform(0, 40))
        if c == "-":
            continue
        mb.extend(_tank_copy(lod, lo[3], lo[4]), tr(x + lo[0], lo[1], z) @ rotz(lo[2]) @ stand)
        if c == "S":
            continue
        if c == "L":
            # foot pushed back so the leaning top just meets the neighbour (1 in between tanks at the 12-in pitch)
            top = TANK_L * math.sin(math.radians(TS_LEAN_DEG))
            back = top - (TS_PITCH - TANK_D) * 0.9
            mb.extend(_tank_copy(lod, up[3], up[4]),
                      tr(x + lo[0] - back, lo[1] + up[1] * 0.5, z + TANK_L) @ roty(TS_LEAN_DEG) @ rotz(up[2]) @ stand)
        else:
            mb.extend(_tank_copy(lod, up[3], up[4]), tr(x + lo[0] + up[0], lo[1] + up[1], z + TANK_L) @ rotz(up[2]) @ stand)
    return {"mesh": mb, "sockets": [("deck", (0, 0, z))]}


# ================================================================== BUILD

def _mats(mb):
    return {m for _, m in mb.faces}


def build_one(spec):
    clear_scene()
    aid = spec["id"]
    end_grain_for(aid)   # machinery pass 25: end-grain UVs on wood boards (lib_mach.py)
    cls = aid.split(".")[0]
    root = empty(aid)
    root["state"] = spec["state"]
    root["assetId"] = aid
    tris, mats = [], set()
    bbox = None
    uv2_lods, uv2_report = {}, {}
    for lod in (0, 1, 2):
        res = spec["fn"](lod)
        mb = res["mesh"]
        tris.append(mb.tris())
        mats |= _mats(mb)
        body = to_object("%s_lod%d" % (aid, lod), mb, root)
        if aid.startswith("part.model_t.wheel"):
            body["spin"] = {"axis_gltf": [0, 0, -1], "drivenBy": "travel",
                            "radiansPerChainMetre": round(1 / (WHEEL_D / 2 * IN), 4),
                            "note": "rolling wheel: radians per metre travelled on its own tyre"}
        px = spec.get("uv2")
        if px:
            uv2_lods[lod] = body
            add_lightmap_uv(body, px, uv2_lods.get(0) if lod else None, uv2_report, aid)
        if lod == 0:
            bbox = bbox_gltf(mb)
            for s in res.get("sockets", []):
                name, loc = s[0], s[1]
                rot = (0, 0, math.radians(s[2])) if len(s) > 2 and s[2] else None
                empty("%s_socket_%s" % (aid, name), loc, root, rot=rot)
            if "pick" in res:
                a, b = res["pick"]
                pm = MeshBuilder()
                pm.box_between(a, b, "mat.pick")
                po = to_object("%s_pick" % aid, pm, root)
                po["pick"] = True
    path = BP.raw_glb(REPO, aid)
    export_glb(root, path)
    sources = sorted({d.get("source") for d in spec["dims"] if d.get("source") not in (None, "estimate")})
    n_est = sum(1 for d in spec["dims"] if d.get("source") == "estimate")
    entry = {
        "id": aid, "file": "assets/%s/%s.glb" % (cls, aid), "class": cls, "bbox_m": bbox, "triangles": tris,
        "textures": [], "materials": sorted(m for m in mats if m != "mat.pick"),
        "uv0": "metres (1 UV unit = 1 m): lathe walls unrolled, flat rings and caps planar, prisms unrolled, boxes box-projected",
        "state": spec["state"], "sources": sources, "photoRefs": spec["photoRefs"], "rights": RIGHTS,
        "generator": GENERATOR, "dimensions": spec["dims"], "dimensionsEstimated": "%d of %d" % (n_est, len(spec["dims"])),
        "notes": spec["notes"],
    }
    if tris[0] and tris[2] / tris[0] > 0.08:
        entry["lodNote"] = spec.get("lodNote") or (
            "lod2 is %.0f %% of lod0 (%d of %d triangles): lod2 keeps the closed silhouette of every piece; the "
            "instance count, not the per-instance count, drives the cost." % (100.0 * tris[2] / tris[0], tris[2], tris[0]))
    if uv2_report:
        entry["lightmapUV2"] = uv2_report
    return entry


def add_lightmap_uv(ob, px, lod0, report, aid):
    """As build_magneto.add_lightmap_uv: weld, then pack (lod0) or transfer from lod0."""
    import bmesh
    import build_env as BE  # noqa: E402
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    try:
        me.set_sharp_from_angle(angle=math.radians(35))
    except AttributeError:
        pass
    me.uv_layers.new(name="Lightmap")
    if lod0 is None:
        info, minor = BE.lightmap_pack(ob, px)
        chk = BE.lightmap_check(ob, px, skip=minor)
        report.update({"atlasPx": px, "islands": chk.get("islands"), "texelsPerMetre": chk.get("texelsPerMetre"),
                       "uvCoverage": chk.get("uvCoverage"), "minPadPx": chk.get("minPadPx"),
                       "borderPx": chk.get("borderPx"), "overlapTexels": chk.get("overlapTexels"),
                       "sharedTexelFaces": info.get("borrowingFaces"), "pass": chk.get("pass")})
        print("[uv2] %-36s px %d pass=%s islands=%s pad=%s" % (aid, px, chk.get("pass"), chk.get("islands"),
                                                               chk.get("minPadPx")))
    else:
        BE.lightmap_transfer(lod0, ob)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = argv[argv.index("--only") + 1] if "--only" in argv else None
    entries = []
    for spec in REGISTRY:
        if only and not any(spec["id"].startswith(p) for p in only.split(",")):   # id prefixes, comma-separated
            continue
        e = build_one(spec)
        print("built %-40s tris %s" % (e["id"], e["triangles"]))
        entries.append(e)
    mpath = os.path.join(REPO, "assets", "manifest.json")
    with open(mpath) as f:
        man = json.load(f)
    byid = {a["id"]: a for a in man["assets"]}
    if not only:   # drop entries of this generator that are no longer built (renamed assets)
        ids = {spec["id"] for spec in REGISTRY}
        for k in [k for k, a in byid.items() if a.get("generator") == GENERATOR and k not in ids]:
            del byid[k]
            print("dropped stale entry", k)
    for e in entries:
        old = byid.get(e["id"], {})
        for k in ("bytes", "bytesRaw", "compression"):
            if k in old:
                e[k] = old[k]
        byid[e["id"]] = e
    man["assets"] = sorted(byid.values(), key=lambda a: a["id"])
    write_json(mpath, man)


if __name__ == "__main__":
    main()
