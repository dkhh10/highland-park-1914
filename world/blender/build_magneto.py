"""Slice 1 (flywheel-magneto line) machinery, props and parts, both states.

Run headless from the repository root, then pack:

    blender -b --factory-startup -P world/blender/build_magneto.py -- [--only <id-prefix>]
    npx tsx world/tools/pack_mach.ts

The Blender step writes raw exports to assets/{mach,prop,part}/src/<id>.glb (git-ignored)
and merges the manifest entries; pack_mach.ts writes the shipped Meshopt + quantised
assets/{mach,prop,part}/<id>.glb and fills in bytes and compression. Deterministic: no
random numbers except seeded generators for the parts heaps.

Every dimension is either read from a sim parameter (one truth per dimension,
world_scene.md sec.1), cited to a source id with a locator, or marked `estimate` with a
reason. The citations are written into the manifest entry of each asset (`dimensions`).

Pass two (2026-12-09): flywheel and build-up remodelled from photo R001 (NARA 1633486,
full resolution), State A line from R001 and R108 (heavy round pipe at the bin-side edge,
flat-bar rails, pipe legs with floor flanges, deep troughs with heaped parts), State B
standards, drive housing and racks from R003/R004 as far as the halftones resolve them.
Material slots and UV0 conventions: lib_mach.MATERIALS.
"""

import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402

from lib_mach import (IN, MeshBuilder, bbox_gltf, clear_scene, empty,  # noqa: E402
                      export_glb, rotx, roty, rotz, to_object, tr, write_json)

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
GENERATOR = "world/blender/build_magneto.py + world/tools/pack_mach.ts"

# ------------------------------------------------------------------ params


def _load_params():
    import json
    out = {}
    for f in ("magneto_A.json", "magneto_B.json"):
        with open(os.path.join(REPO, "sim", "params", f)) as fh:
            for p in json.load(fh)["params"]:
                out[p["id"]] = p
    return out


PARAMS = _load_params()
_TO_IN = {"in": 1.0, "ft": 12.0, "inch": 1.0, "inches": 1.0, "feet": 12.0}


def P(pid):
    """Value of a length parameter in inches (or a plain number)."""
    p = PARAMS[pid]
    u = (p.get("unit") or "").split(" ")[0]
    return float(p["value"]) * _TO_IN.get(u, 1.0)


def DP(name, pid):
    """Dimension record that points at a sim parameter."""
    p = PARAMS[pid]
    return {"name": name, "value": p["value"], "unit": p.get("unit"),
            "param": pid, "source": p.get("source"), "locator": p.get("locator"),
            "confidence": p.get("confidence")}


def DS(name, value, unit, source, locator, confidence="medium"):
    return {"name": name, "value": value, "unit": unit, "source": source,
            "locator": locator, "confidence": confidence}


def DE(name, value, unit, reason):
    return {"name": name, "value": value, "unit": unit, "source": "estimate",
            "reason": reason}


# Sourced / parameter dimensions used below
FW_OD = P("magneto.A.flywheel.diameter")          # 16 in, S135 low
FW_T = P("magneto.A.flywheel.rim_thickness")      # 1.75 in, S107 low
N_MAG = int(PARAMS["magneto.A.magnet.count"]["value"])  # 16, S132
H_A = P("magneto.A.line.height")                  # 27 in, S001 p.111
H_B = P("magneto.B.line.height")                  # 35 in, S001 p.111
BAY_A = P("magneto.A.line.pipe_leg_spacing")      # 5.5 ft, S107 low
PITCH_B = P("magneto.B.work.pitch")               # 18 in, estimate (S135)

FW_R = FW_OD / 2
PIN_D = 0.6755  # S001 p.277 ops 6-8: three .6755 holes bored for the triple-gear pins

# Flywheel face, read off R001 at full resolution (NARA 1633486, bare flywheel at
# x 900-1800, y 1830-2130 px, scaled against the 16 in OD). Estimates.
OUTER_SCREW_R = 7.0   # S135: outer tapped holes on a circle of about 14 in
RIM_CH = 0.15         # chamfer on the rim edges
STEP1_R, STEP1_Z = 5.25, FW_T + 0.30   # first (outer) step of the hub
SEAT_R_OUT, SEAT_R_IN = 4.65, 2.30     # magnet seat ring = second step
SEAT_Z = FW_T + 0.60                   # top of the magnet seat (magnets lie on it)
RECESS_Z = FW_T + 0.20                 # floor of the centre recess around the bore
BORE_R = 1.05
PIN_R = 2.85
APEX_R = 3.55         # inner (bent) end of each V magnet
BOLT_R = 4.05         # magnet bolt in the throat of the V, washer bridging both legs
LEG_END_R = 7.70      # pole ends just inside the rim
LEG_HALF_ANGLE = 360.0 / N_MAG / 4   # 32 legs evenly spaced, like spokes (R001)
MAG_W = 0.75
MAG_T = 0.625         # thinner than 3/4 in before Sep 1914 (S136)
SPOOL_H = SEAT_Z + MAG_T - FW_T       # support spool: face to top of the magnets
BAY_B = 60.0          # gray-iron standard spacing, estimate
CHAIN_LINK = 2.0      # detachable-link chain pitch, estimate
SPROCKET_TEETH = 12

REVS_TO_SEAT = float(PARAMS["magneto.A.fastener.revs_to_seat"]["value"])
TPI = 24.0  # S001 p.278-279: 3/8-24 and No.14-24
STARTED_RISE = (REVS_TO_SEAT - 2) / TPI  # head height above seat after a 2-rev finger start

PHOTO_A = ["R001", "R108", "R002"]
PHOTO_B = ["R002", "R003", "R004"]
RIGHTS = ("Procedural geometry and factor-only materials authored by script; no "
          "photograph or restricted source is embedded or used as texture input.")

REGISTRY = []


def asset(aid, state, photo_refs, dims, notes="", lod_note=None):
    def deco(fn):
        REGISTRY.append(dict(id=aid, state=state, photoRefs=photo_refs,
                             dims=dims, notes=notes, fn=fn, lodNote=lod_note))
        return fn
    return deco


def seg(lod, s0, s1, s2):
    return (s0, s1, s2)[lod]


# =================================================================== PARTS
# Flywheel T-701 and the magneto build-up. Flywheel lies face up (magnet face
# up, as on the line in R001), origin at the bottom-face centre.

def flywheel_body(mb, lod, holes=True):
    """Bare flywheel as in R001: chamfered rim, broad flat outer face, a low first step,
    the raised magnet seat ring, a centre recess round the bore, three triple-gear pins
    standing on bosses, rings of drilled and tapped holes."""
    n = seg(lod, 64, 32, 16)
    if lod < 2:
        prof = [(BORE_R, 0.0), (FW_R - RIM_CH, 0.0), (FW_R, RIM_CH), (FW_R, FW_T - RIM_CH),
                (FW_R - RIM_CH, FW_T), (STEP1_R + 0.12, FW_T), (STEP1_R, STEP1_Z),
                (SEAT_R_OUT + 0.12, STEP1_Z), (SEAT_R_OUT, SEAT_Z),
                (SEAT_R_IN, SEAT_Z), (SEAT_R_IN - 0.15, RECESS_Z), (BORE_R, RECESS_Z),
                (BORE_R, 0.0)]
    else:
        prof = [(BORE_R, 0.0), (FW_R, 0.0), (FW_R, FW_T), (STEP1_R, FW_T),
                (SEAT_R_OUT, SEAT_Z), (SEAT_R_IN, SEAT_Z), (BORE_R, RECESS_Z), (BORE_R, 0.0)]
    mb.lathe(prof, n, "mat.cast_iron_machined", cap_top=False, cap_bottom=False)
    if lod < 2:
        # three triple-gear pins on cast bosses (pressed in before the line, S107 / S001
        # p.277); half a magnet step off the magnet axes so they stand between the V tips
        for k in range(3):
            a = math.radians(90 + 120 * k + 180.0 / N_MAG)
            m = tr(PIN_R * math.cos(a), PIN_R * math.sin(a), SEAT_Z) @ rotz(math.degrees(a))
            # R001: blocky bosses about 1.2 in square and 1 in high with a hole in the face,
            # the pin ends standing a little above them
            mb.box((0, 0, 0.5), (1.2, 1.1, 1.0), "mat.cast_iron_machined", m)
            mb.cyl(PIN_D / 2, 0.8, seg(lod, 12, 8, 6), "mat.steel_machined", m, z0=1.0)
            if lod == 0:
                mb.disc(0.2, 8, "mat.hole_dark", m @ tr(0.605, 0, 0.5) @ roty(90))  # cross hole
    if lod == 0 and holes:
        # tapped holes, drawn as dark discs flush with the faces (R001 shows two rings)
        for i in range(N_MAG):
            a = math.radians(i * 360 / N_MAG)
            mb.disc(0.19, 6, "mat.hole_dark",
                    tr(BOLT_R * math.cos(a), BOLT_R * math.sin(a), SEAT_Z + 0.005))
            b = a + math.radians(180 / N_MAG)
            mb.disc(0.12, 6, "mat.hole_dark",
                    tr(OUTER_SCREW_R * math.cos(b), OUTER_SCREW_R * math.sin(b), FW_T + 0.005))


def _v_outline():
    """Outline of one V magnet lying flat, apex towards the hub, axis along +X (CCW)."""
    d = math.radians(LEG_HALF_ANGLE)
    A = Vector((APEX_R, 0.0))
    pts = {}
    for s in (-1, 1):
        E = Vector((LEG_END_R * math.cos(d), s * LEG_END_R * math.sin(d)))
        u = (E - A).normalized()
        nrm = Vector((-u.y, u.x)) * s * (MAG_W / 2)   # away from the other leg
        pts[s] = dict(out0=A + nrm - u * 0.30, out1=E + nrm, in1=E - nrm, u=u, nrm=nrm, E=E)
    # inner edges meet on the axis
    e = pts[1]["in1"]
    u = pts[1]["u"]
    t = e.y / u.y
    I = e - u * t
    return [tuple(pts[-1]["out0"]), tuple(pts[-1]["out1"]), tuple(pts[-1]["in1"]), tuple(I),
            tuple(pts[1]["in1"]), tuple(pts[1]["out1"]), tuple(pts[1]["out0"])]


V_POLY = None


def magnet_v(mb, lod, mtx):
    """One V magnet lying flat (bottom at z = 0 of mtx), apex at x = APEX_R."""
    global V_POLY
    if V_POLY is None:
        V_POLY = _v_outline()
    if lod < 2:
        mb.prism(V_POLY, MAG_T, "mat.magnet_steel_bright", mtx)
    else:
        verts = [(x, y, MAG_T) for x, y in V_POLY]
        mb.add(verts, [tuple(range(len(verts)))], "mat.magnet_steel_bright", mtx,
               [[(x, y) for x, y in V_POLY]])


def washer(mb, lod, mtx):
    if lod == 0:
        mb.lathe([(0.2, 0.0), (0.44, 0.0), (0.44, 0.065), (0.2, 0.065), (0.2, 0.0)], 12,
                 "mat.steel_machined", mtx, False, False)


def magnet_bolt(mb, lod, mtx, seated=True):
    """3/8-24 magnet bolt, hex head 9/16 AF; mtx at the washer top."""
    rise = 0.0 if seated else STARTED_RISE
    if lod == 0 and rise > 0:
        mb.cyl(0.1875, rise, 8, "mat.steel_machined", mtx)
    mb.hexagon(0.5625, 0.25, "mat.steel_machined", mtx, z0=rise)


def spool(mb, lod, mtx):
    """Magnet support spool (brass per S132 p.52), face to the top of the magnets."""
    h = SPOOL_H
    if lod == 0:
        prof = [(0.12, 0.0), (0.24, 0.0), (0.24, 0.08), (0.17, 0.14),
                (0.17, h - 0.14), (0.24, h - 0.08), (0.24, h), (0.12, h)]
        mb.lathe(prof, 10, "mat.brass", mtx, True, True)
    else:
        mb.cyl(0.22, h, 6, "mat.brass", mtx)


def clamp(mb, lod, mtx):
    """Magnet clamp: tangential bridge over two adjacent pole ends, ends turned down."""
    mb.box((0, 0, 0.07), (0.55, 1.6, 0.14), "mat.steel_rolled", mtx)
    if lod == 0:
        for s in (-1, 1):
            mb.box((0, s * 0.74, 0.02), (0.55, 0.12, 0.1), "mat.steel_rolled", mtx)


def brass_screw(mb, lod, mtx, seated=True):
    """No.14-24 brass clamp screw, fillister head; mtx at the clamp top."""
    rise = 0.0 if seated else STARTED_RISE
    if lod == 0 and rise > 0:
        mb.cyl(0.12, rise, 6, "mat.brass", mtx)
    mb.cyl(0.21, 0.17, seg(lod, 10, 6, 6), "mat.brass", mtx, z0=rise)
    if lod == 0:
        mb.box((0, 0, rise + 0.17), (0.42, 0.05, 0.02), "mat.hole_dark", mtx)


STAGES = [
    # id suffix, counts: m magnets placed (bolts started), b bolts run down,
    # s supports, c clamps (screws started), r screws run down, w bolts lock-wired
    ("bare", dict()),
    ("magnets04", dict(m=4)), ("magnets08", dict(m=8)),
    ("magnets12", dict(m=12)), ("magnets16", dict(m=16)),
    ("boltsdown04", dict(m=16, b=4)), ("boltsdown08", dict(m=16, b=8)),
    ("boltsdown12", dict(m=16, b=12)), ("boltsdown16", dict(m=16, b=16)),
    ("supports08", dict(m=16, b=16, s=8)), ("supports16", dict(m=16, b=16, s=16)),
    ("clamps04", dict(m=16, b=16, s=16, c=4)), ("clamps08", dict(m=16, b=16, s=16, c=8)),
    ("clamps12", dict(m=16, b=16, s=16, c=12)), ("clamps16", dict(m=16, b=16, s=16, c=16)),
    ("screwsdown04", dict(m=16, b=16, s=16, c=16, r=4)),
    ("screwsdown08", dict(m=16, b=16, s=16, c=16, r=8)),
    ("screwsdown12", dict(m=16, b=16, s=16, c=16, r=12)),
    ("screwsdown16", dict(m=16, b=16, s=16, c=16, r=16)),
    # UNUSED (D009 a): kept on disk in case the lock-wire evidence turns
    ("lockwired08", dict(m=16, b=16, s=16, c=16, r=16, w=8)),
    ("lockwired16", dict(m=16, b=16, s=16, c=16, r=16, w=16)),
]


def build_flywheel_stage(lod, st):
    mb = MeshBuilder()
    flywheel_body(mb, lod, holes=st.get("m", 0) < N_MAG)
    m, b, s = st.get("m", 0), st.get("b", 0), st.get("s", 0)
    c, r, w = st.get("c", 0), st.get("r", 0), st.get("w", 0)
    step = 360.0 / N_MAG
    top = SEAT_Z + MAG_T
    for i in range(m):
        th = i * step
        magnet_v(mb, lod, rotz(th) @ tr(0, 0, SEAT_Z))
        if lod < 2:
            a = math.radians(th)
            p = (BOLT_R * math.cos(a), BOLT_R * math.sin(a))
            washer(mb, lod, tr(p[0], p[1], top))
            magnet_bolt(mb, lod, tr(p[0], p[1], top + (0.065 if lod == 0 else 0)) @ rotz(th),
                        seated=i < b)
    for i in range(max(s, c)):
        a = math.radians(i * step + step / 2)
        p = (OUTER_SCREW_R * math.cos(a), OUTER_SCREW_R * math.sin(a))
        if lod < 2:
            if i < s:
                spool(mb, lod, tr(p[0], p[1], FW_T))
            if i < c:
                clamp(mb, lod, tr(p[0], p[1], top) @ rotz(math.degrees(a)))
                brass_screw(mb, lod, tr(p[0], p[1], top + 0.14) @ rotz(math.degrees(a) + 90),
                            seated=i < r)
        elif i < c:
            # lod2: clamp as a single top quad (the brass dots are lost at that distance)
            m2 = tr(p[0], p[1], top + 0.14) @ rotz(math.degrees(a))
            mb.add([(-0.28, -0.8, 0), (0.28, -0.8, 0), (0.28, 0.8, 0), (-0.28, 0.8, 0)],
                   [(0, 1, 2, 3)], "mat.steel_rolled", m2)
    if lod == 0 and w:
        # lock wire through pairs of drilled bolt heads (INFERENCE ONLY, UNUSED: D009 a)
        for i in range(0, w, 2):
            a0, a1 = math.radians(i * step), math.radians((i + 1) * step)
            z = top + 0.065 + 0.125
            p0 = (BOLT_R * math.cos(a0), BOLT_R * math.sin(a0), z)
            p1 = (BOLT_R * math.cos(a1), BOLT_R * math.sin(a1), z)
            mid = ((p0[0] + p1[0]) / 2 * 1.04, (p0[1] + p1[1]) / 2 * 1.04, z + 0.05)
            mb.rod(p0, mid, 0.025, 4, "mat.steel_machined")
            mb.rod(mid, p1, 0.025, 4, "mat.steel_machined")
    return mb


FLYWHEEL_DIMS = [
    DP("flywheel outside diameter", "magneto.A.flywheel.diameter"),
    DP("flywheel rim thickness (axial)", "magneto.A.flywheel.rim_thickness"),
    DP("magnets per flywheel", "magneto.A.magnet.count"),
    DS("triple-gear pin diameter", 0.6755, "in", "S001",
       "p.277 (leaf 300) ops 6-8, three .6755 holes bored", "high"),
    DS("magnet bolt thread", "3/8-24", "in", "S001", "p.278 op 9, p.279 op 13 (leaves 301-302)", "high"),
    DS("clamp screw thread", "No.14-24", "-", "S001", "p.278 op 10, p.279 op 14", "high"),
    DS("outer (clamp screw) hole circle", 14.0, "in", "S135",
       "Fig.4 T-701-C partial: outer tapped holes on a circle of about 14 in", "low"),
    DE("face steps", "outer step r %.2f +%.2f; magnet seat r %.2f-%.2f +%.2f; recess +%.2f" % (
        STEP1_R, STEP1_Z - FW_T, SEAT_R_IN, SEAT_R_OUT, SEAT_Z - FW_T, RECESS_Z - FW_T), "in",
       "R001 (NARA 1633486) bare flywheel at full resolution: broad flat outer face, a low first "
       "step and a raised ring that carries the inner ends of the magnets; scaled against the 16 in OD"),
    DE("magnet bolt hole circle", 2 * BOLT_R, "in",
       "not on the partial drawing; in the throat of the V on the seat ring, washer bridging both legs"),
    DE("triple-gear pin circle radius", PIN_R, "in",
       "R001: three pins on square bosses close to the hub; must clear a driven gear of about 1.5 in radius"),
    DE("pin projection above face", 1.8, "in", "R001 bare flywheel, scaled against the 16 in OD"),
    DE("magnet bar section", "%.3f x %.3f" % (MAG_W, MAG_T), "in",
       "thinner than 3/4 in before 4 Sep 1914 (S136); width scaled from R001 (32 legs read as spokes)"),
    DE("magnet V geometry", "apex r %.2f, pole ends r %.2f, legs +/-%.3f deg" % (APEX_R, LEG_END_R, LEG_HALF_ANGLE), "in",
       "R001: the 32 legs lie like evenly spaced wheel spokes with the poles at the rim; the inner ends "
       "rest on the seat ring, the pole ends over the outer face on support spools"),
    DE("support spool height", round(SPOOL_H, 3), "in", "outer face to the top of the magnets, so the clamp bears on both"),
    DE("bolt head", "hex 9/16 AF x 1/4", "in", "period US-standard heads were larger (11/16); reduced to fit inside the V"),
    DE("started fastener rise", round(STARTED_RISE, 3), "in",
       "(revs_to_seat - 2 finger revolutions) / 24 tpi; R001 shows started screws standing up in two rings"),
    DE("lock wire", "pairs of bolt heads (stages lockwired08/16 UNUSED)", "-",
       "D009 (a): lock-wiring dropped in both states; stage assets kept on disk only"),
]

FLYWHEEL_LOD_NOTE = ("lod0 carries every fastener (80 at the finished stage) and stays under the 15 k "
                     "unit-assembly budget (world_scene.md sec.12); lod1 drops washers, chamfers and "
                     "started shanks and halves the segments; lod2 is the turned body at 16 segments with "
                     "the magnets as single top faces and the clamps as quads (no bolts or screws).")

for _sid, _st in STAGES:
    def _mk(st=_st):
        def fn(lod):
            return {"mesh": build_flywheel_stage(lod, st),
                    "sockets": [("base", (0, 0, 0)),
                                ("grip_l", (0, -FW_R, FW_T / 2)),
                                ("grip_r", (0, FW_R, FW_T / 2))]}
        return fn
    _unused = _sid.startswith("lockwired")
    asset("part.flywheel." + _sid, "AB", PHOTO_A, FLYWHEEL_DIMS,
          ("UNUSED (D009 a): lock-wire stage kept on disk only. " if _unused else "") +
          "Visual stage of the flywheel-magneto build-up; stage after each operation is mapped in "
          "world/layout/magneto_<state>.json (stages.afterOp). Socket base = bottom-face centre (the "
          "seat on the rails or the chain).", lod_note=FLYWHEEL_LOD_NOTE)(_mk())


# individual small parts (bins, boards, close-ups)

@asset("part.magnet.v", "AB", ["R001"], FLYWHEEL_DIMS[2:3] + FLYWHEEL_DIMS[11:13])
def _magnet(lod):
    mb = MeshBuilder()
    magnet_v(mb, min(lod, 1), tr(-(APEX_R + LEG_END_R) / 2, 0, 0))
    return {"mesh": mb, "sockets": [("grip", (0, 0, MAG_T))]}


@asset("part.bolt.magnet", "AB", ["R001"], [FLYWHEEL_DIMS[4], FLYWHEEL_DIMS[14]])
def _bolt(lod):
    mb = MeshBuilder()
    mb.cyl(0.1875, 0.75, seg(lod, 8, 6, 4), "mat.steel_machined")
    magnet_bolt(mb, lod, tr(0, 0, 0.75))
    return {"mesh": mb, "sockets": [("tip", (0, 0, 0)), ("head", (0, 0, 1.0))]}


@asset("part.washer.magnet", "AB", ["R001"], [DE("washer", "7/8 OD x 0.065", "in", "standard washer for a 3/8 bolt")])
def _washer(lod):
    mb = MeshBuilder()
    if lod == 0:
        washer(mb, lod, tr(0, 0, 0))
    else:
        mb.tube(0.44, 0.2, 0.065, 6, "mat.steel_machined")
    return {"mesh": mb, "sockets": []}


@asset("part.spool.support", "AB", ["R001"], [FLYWHEEL_DIMS[13],
                                             DE("spool", "0.48 dia", "in",
                                                "fits between neighbouring pole ends; brass per S132 p.52")])
def _spool(lod):
    mb = MeshBuilder()
    spool(mb, lod, tr(0, 0, 0))
    return {"mesh": mb, "sockets": []}


@asset("part.clamp.magnet", "AB", ["R001"], [DE("clamp", "1.6 x 0.55 x 0.14, ends turned down", "in",
                                                "bridges two pole ends; S134 item 3277 'clamp (plate), small'")])
def _clamp(lod):
    mb = MeshBuilder()
    clamp(mb, lod, tr(0, 0, 0))
    return {"mesh": mb, "sockets": []}


@asset("part.screw.clamp_brass", "AB", ["R001"], [FLYWHEEL_DIMS[5]])
def _screw(lod):
    mb = MeshBuilder()
    mb.cyl(0.12, 0.9, seg(lod, 6, 6, 4), "mat.brass")
    brass_screw(mb, lod, tr(0, 0, 0.9))
    return {"mesh": mb, "sockets": [("tip", (0, 0, 0))]}


# ================================================================ MACHINERY
# Asset frame (Blender, inches): line along X, worker side is the asset FRONT (Blender
# -Y = glTF +Z), the non-working side is the back (+Y). Layouts turn the assets with
# rotZ so that the front faces the working side (180 deg = workers on the north).

YZX = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # (u,v,w) -> (w,u,v)

PIPE_15 = 1.9 / 2     # 1-1/2 in nominal pipe, OD 1.900 in (period standard sizes)
PIPE_2 = 2.375 / 2    # 2 in nominal pipe
PIPE_25 = 2.875 / 2   # 2-1/2 in nominal pipe, OD 2.875 in

# State A cross-section (R001 / R108, scaled against the 16 in flywheel)
A_RAIL_Y = 4.5        # flat-bar rail centres
A_RAIL_W, A_RAIL_T = 2.0, 0.375
A_PIPE_Y = 11.0       # heavy round pipe at the bin-side edge, on the bin-side legs
A_PIPE_ZC = H_A - 0.9
A_LEG_FRONT = -7.5    # worker-side legs
A_XPIPE_Z = H_A - 2.6 # cross pipe under the rails
A_LOW_Z = 7.0         # lower stretchers
A_TROUGH_Y = 14.0     # trough centre (bin socket), outboard under the heavy pipe
A_TROUGH_TOP = H_A - 4.0
A_TROUGH = dict(L=58.0, W=12.0, D=10.0)


def floor_flange(mb, lod, x, y):
    mb.cyl(2.6, 0.45, seg(lod, 14, 8, 6), "mat.pipe_painted", tr(x, y, 0))
    mb.cyl(1.45, 1.7, seg(lod, 12, 8, 6), "mat.pipe_painted", tr(x, y, 0.45))
    if lod == 0:
        for k in range(4):  # lag screw heads into the plank floor
            a = math.radians(45 + 90 * k)
            mb.hexagon(0.6, 0.2, "mat.steel_machined", tr(x + 2.0 * math.cos(a), y + 2.0 * math.sin(a), 0.45))


def pipe_fitting(mb, lod, p, r, axis="z"):
    """Tee/elbow body as a short fat cylinder around a pipe joint."""
    L = 2 * r + 0.8
    m = tr(*p)
    if axis == "x":
        m = m @ roty(90)
    elif axis == "y":
        m = m @ rotx(90)
    mb.cyl(r + 0.35, L, seg(lod, 10, 6, 6), "mat.pipe_painted", m, z0=-L / 2)


def slide_a_section(mb, lod, x, H, braces=False):
    """One leg pair of the 1913 pipe construction at station x."""
    ps = seg(lod, 10, 6, 4)
    for y in (A_LEG_FRONT, A_PIPE_Y):
        floor_flange(mb, lod, x, y)
        top = A_PIPE_ZC if y == A_PIPE_Y else A_XPIPE_Z
        mb.rod((x, y, 0.45), (x, y, top), PIPE_15, ps, "mat.pipe_painted")
        if lod < 2:
            pipe_fitting(mb, lod, (x, y, top), PIPE_15, "z")
            pipe_fitting(mb, lod, (x, y, A_LOW_Z), PIPE_15, "z")
    # cross pipe under the rails, lower cross pipe
    mb.rod((x, A_LEG_FRONT, A_XPIPE_Z), (x, A_PIPE_Y, A_XPIPE_Z), PIPE_15, ps, "mat.pipe_painted")
    mb.rod((x, A_LEG_FRONT, A_LOW_Z), (x, A_PIPE_Y, A_LOW_Z), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    # cast saddles on the cross pipe carrying the flat-bar rails
    if lod < 2:
        for s in (-1, 1):
            mb.box_between((x - 1.0, s * A_RAIL_Y - 1.2, A_XPIPE_Z), (x + 1.0, s * A_RAIL_Y + 1.2, H - A_RAIL_T),
                           "mat.cast_iron")
    if braces:
        mb.rod((x, A_LEG_FRONT, A_LOW_Z + 0.5), (x, A_PIPE_Y, A_XPIPE_Z - 1.0), PIPE_15 * 0.6, ps, "mat.pipe_painted")


def slide_a_runs(mb, lod, x0, x1, H):
    """Longitudinal members of one 1913 bay between x0 and x1."""
    ps = seg(lod, 12, 8, 5)
    # flat bars the flywheels slide on (R001: wheels sit flat, touching, on two bars)
    for s in (-1, 1):
        mb.box_between((x0, s * A_RAIL_Y - A_RAIL_W / 2, H - A_RAIL_T), (x1, s * A_RAIL_Y + A_RAIL_W / 2, H),
                       "mat.steel_rolled")
    # heavy round pipe along the bin-side edge (R001 near edge, R108 lower left)
    mb.rod((x0, A_PIPE_Y, A_PIPE_ZC), (x1, A_PIPE_Y, A_PIPE_ZC), PIPE_25, ps, "mat.pipe_painted")
    # worker-side stringer
    mb.rod((x0, A_LEG_FRONT, A_XPIPE_Z), (x1, A_LEG_FRONT, A_XPIPE_Z), PIPE_15, ps, "mat.pipe_painted")
    # lower stretchers
    for y in (A_LEG_FRONT, A_PIPE_Y):
        mb.rod((x0, y, A_LOW_Z), (x1, y, A_LOW_Z), PIPE_15 * 0.8, seg(lod, 8, 6, 4), "mat.pipe_painted")
    # diagonal brace in the bin-side leg plane (R001 right edge, x 3500-3900)
    if lod < 2:
        mb.rod((x0 + 2, A_PIPE_Y, A_LOW_Z + 1), (x0 + 20, A_PIPE_Y, A_PIPE_ZC - 1.6), PIPE_15 * 0.6,
               seg(lod, 6, 4, 4), "mat.pipe_painted")


def trough_hangers(mb, lod, x0, x1, pipe_y, pipe_zc, pipe_r, tr_y, tr_top, tr_w):
    """Flat straps hooked over a pipe or bar, carrying a trough by its rolled lips."""
    for x in (x0 + 6.0, x1 - 6.0):
        inner = tr_y - tr_w / 2 if tr_y > pipe_y else tr_y + tr_w / 2
        outer = tr_y + tr_w / 2 if tr_y > pipe_y else tr_y - tr_w / 2
        top = pipe_zc + pipe_r + 0.15
        mb.box_between((x - 0.6, min(pipe_y, inner) - 0.1, top - 0.15), (x + 0.6, max(pipe_y, inner) + 0.1, top),
                       "mat.steel_rolled")
        for y in (inner, outer):
            zt = top if y == inner else tr_top + 0.3
            mb.box_between((x - 0.6, y - 0.08, tr_top - 0.6), (x + 0.6, y + 0.08, zt), "mat.steel_rolled")
        if lod < 2:
            mb.box_between((x - 0.6, min(inner, outer), tr_top + 0.25), (x + 0.6, max(inner, outer), tr_top + 0.4),
                           "mat.steel_rolled")


SLIDE_DIMS_A = [
    DP("rail top height", "magneto.A.line.height"),
    DP("bay length = pipe-leg spacing", "magneto.A.line.pipe_leg_spacing"),
    DP("construction", "magneto.A.line.construction"),
    DE("flat-bar rails", "2 x 3/8 in bars lying flat, centres 9 in apart", "in",
       "R001 (NARA 1633486, bare flywheel at the frame bottom): the wheels slide flat on two bars "
       "inside a heavier edge member; scaled against the 16 in flywheel"),
    DE("heavy edge pipe", "2-1/2 in nominal (2.875 in OD), centre 11 in out, top 0.5 in above the rails", "in",
       "R001 near edge and R108 lower left: a heavy round member along the parts side, at about rail "
       "height, carried on the bin-side legs"),
    DE("pipe legs", "1-1/2 in nominal on cast floor flanges, lower stretchers at 7 in, a diagonal per bay", "-",
       "R001 lower right (floor flange at x 930, y 770 of the side-by-side crop) and right edge (diagonal)"),
    DE("trough", "58 x 12 x 10 in deep, top 4 in below the rails, centre 14 in out", "in",
       "R001 and R108: deep sheet-steel troughs between the bin-side legs, below the heavy pipe; "
       "S107 / magneto.A.parts.bin_layout 'under the near rail, 2-3 compartments per bay'"),
]


@asset("mach.magneto.slide_a.bay", "A", PHOTO_A, SLIDE_DIMS_A,
       "One repeating bay of the 1913 hand slide (pipe construction): leg pair at the bay's -X end "
       "(x = -L/2), flat-bar rails, heavy round edge pipe and stringers to the next bay. Instance "
       "along the line; finish with mach.magneto.slide_a.end. Worker side is the asset front (+Z "
       "glTF); the troughs (prop.bin.trough at socket 'bin') hang on the back, under the heavy "
       "pipe. Rails are continuous and unobstructed, so units can stand at any spacing down to "
       "touching (magneto.A.work.min_pitch); socket 'railtop' is a unit seat height reference.")
def _slide_a_bay(lod):
    mb = MeshBuilder()
    L = BAY_A
    slide_a_section(mb, lod, -L / 2, H_A)
    slide_a_runs(mb, lod, -L / 2, L / 2, H_A)
    if lod < 2:
        trough_hangers(mb, lod, -A_TROUGH["L"] / 2, A_TROUGH["L"] / 2, A_PIPE_Y, A_PIPE_ZC, PIPE_25,
                       A_TROUGH_Y, A_TROUGH_TOP, A_TROUGH["W"])
    return {"mesh": mb, "sockets": [("railtop", (0, 0, H_A)),
                                    ("bin", (0, A_TROUGH_Y, A_TROUGH_TOP))],
            "pick": ((-L / 2, -12, 0), (L / 2, A_TROUGH_Y + 7, H_A + 2))}


@asset("mach.magneto.slide_a.end", "A", PHOTO_A, SLIDE_DIMS_A[:1] + SLIDE_DIMS_A[3:6] + [
    DE("end stop", "oak block 3 x 12 x 2 in on the rails", "in", "not visible in R001; a stop is needed at the slide ends")],
       "End leg pair and end stop of the 1913 slide; origin at the leg pair. Use at both ends, "
       "turned like the bays (front = worker side).")
def _slide_a_end(lod):
    mb = MeshBuilder()
    slide_a_section(mb, lod, 0, H_A, braces=True)
    mb.box_between((-1.5, -6.5, H_A), (1.5, 6.5, H_A + 2.0), "mat.wood_oiled")
    return {"mesh": mb, "sockets": [], "pick": ((-3, -12, 0), (3, A_PIPE_Y + 3, H_A + 2))}


# ---------------------------------------------------- 1914 chain line (B)

SPR_RP = CHAIN_LINK / (2 * math.sin(math.pi / SPROCKET_TEETH))  # pitch radius
CHAIN_Z_OFF = 0.75  # chain pitch line below rail top
RETURN_Z_B = H_B - CHAIN_Z_OFF - 2 * SPR_RP
B_RAIL_Y = 5.0
# worker-side ledge carrying the troughs and magnet boards (D010 b one-sided baseline;
# within 0.25 m of the working edge of the line)
B_LEDGE_IN, B_LEDGE_OUT = -9.5, -18.5   # y of the two ledge angles (front = worker side)
B_LEDGE_Z = H_B - 3.0
B_TROUGH = dict(L=18.0, W=8.5, D=6.0)

LINE_B_DIMS = [
    DP("rail top height", "magneto.B.line.height"),
    DP("construction", "magneto.B.line.construction"),
    DP("work pitch (lug spacing)", "magneto.B.work.pitch"),
    DE("standard spacing (bay length)", BAY_B, "in",
       "R004 shows standards a few feet apart; not measurable at the scan resolution"),
    DE("standard form", "panelled gray-iron frame: rim 2.5 in, web 0.5 in, 24 in at the feet, 18 in at the top", "in",
       "R004 lower right: heavy cast frames with a raised border round a recessed panel; R003 caption "
       "'gray-iron and angle-bar construction'"),
    DE("rail section", "2 x 2 x 1/4 angle, centres 10 in", "in", "same flywheel support as 1913"),
    DE("chain", "detachable-link, %.1f in link pitch, %d-tooth sprockets" % (CHAIN_LINK, SPROCKET_TEETH), "-",
       "ESTIMATE until the July 1914 Engineering Magazine plates (S106 seq 581-583) are measured (D010 b); "
       "type not stated in S001; detachable malleable chain was the common conveyor chain of the period"),
    DE("return strand height", round(RETURN_Z_B, 2), "in",
       "ESTIMATE: directly under the top strand round the sprockets; R003 caption mentions 'the bottom line of the driving chain'"),
    DE("worker-side ledge", "two 1-1/2 in angles at y %.1f and %.1f in, top %.0f in" % (-B_LEDGE_IN, -B_LEDGE_OUT, B_LEDGE_Z), "in",
       "1914 parts presentation not visible in R003/R004; troughs and magnet boards put within 0.25 m of the "
       "working edge so the men reach them without turning (crowd builder's reach check, one-sided baseline D010 b)"),
]


def panel_frame_yz(mb, lod, x, H, w_foot=24.0, w_top=18.0, t=2.5, rim=2.0):
    """Cast gray-iron standard in the YZ plane at x: tapered legs, top and bottom rails and a
    mid rail forming a raised border round two recessed web panels; feet pads."""
    yo = lambda z: w_foot / 2 + (w_top - w_foot) / 2 * (z / H)  # outer half-width at z  # noqa: E731
    mat = "mat.cast_iron_painted"
    zt, zb, zm = H - 3.0, 3.0, H * 0.48
    for s in (-1, 1):
        poly = [(s * yo(0), 0.0), (s * (yo(0) - rim - 0.8), 0.0), (s * (yo(zt) - rim), zt), (s * yo(zt), zt)]
        if s > 0:
            poly = poly[::-1]   # keep the outline counter-clockwise
        mb.prism([(p[0], p[1]) for p in poly], t, mat, tr(x - t / 2, 0, 0) @ YZX)
        mb.box((x, s * (yo(0) - 1.0), 0.4), (6.0, 5.0, 0.8), mat)
    # rails of the frame
    for z0, z1 in ((zt, zt + 1.5), (zm - rim / 2, zm + rim / 2), (zb, zb + rim)):
        w = yo((z0 + z1) / 2) - rim * 0.5
        mb.box_between((x - t / 2, -w, z0), (x + t / 2, w, z1), mat)
    # recessed web panels
    web = 0.5
    for z0, z1 in ((zb + rim, zm - rim / 2), (zm + rim / 2, zt)):
        w = yo(z1) - rim
        mb.box_between((x - web / 2, -w, z0), (x + web / 2, w, z1), mat)
    # crosshead under the rails
    mb.box_between((x - t / 2 - 0.5, -(w_top / 2 + 1.0), zt + 1.5), (x + t / 2 + 0.5, w_top / 2 + 1.0, H - 2.0), mat)


def chain_runs(mb, lod, x0, x1, H):
    """Rails, chain guide channel and return guide between x0 and x1 (no chain)."""
    for s in (-1, 1):
        y = s * B_RAIL_Y
        mb.box_between((min(x0, x1), y - 1.0, H - 0.25), (max(x0, x1), y + 1.0, H), "mat.steel_rolled")
        yo = y + s * 1.0
        mb.box_between((min(x0, x1), min(yo, yo - s * 0.25), H - 2.0), (max(x0, x1), max(yo, yo - s * 0.25), H - 0.25),
                       "mat.steel_rolled")
    a, b = min(x0, x1), max(x0, x1)
    zc = H - CHAIN_Z_OFF
    mb.box_between((a, -1.2, zc - 0.9), (b, 1.2, zc - 0.6), "mat.steel_rolled")
    if lod < 2:
        for s in (-1, 1):
            mb.box_between((a, s * 1.2 - 0.12, zc - 0.9), (b, s * 1.2 + 0.12, zc - 0.1), "mat.steel_rolled")
    mb.box_between((a, -1.0, RETURN_Z_B - 0.9), (b, 1.0, RETURN_Z_B - 0.65), "mat.steel_rolled")


def worker_ledge(mb, lod, x0, x1, H, arms):
    """Two angle bars on brackets off the worker-side rail: troughs hang between them."""
    z = B_LEDGE_Z
    for y, s in ((B_LEDGE_IN, -1), (B_LEDGE_OUT, 1)):
        # angle: horizontal flange pointing into the trough slot, vertical leg down
        mb.box_between((x0, min(y, y + s * 1.5), z - 0.1875), (x1, max(y, y + s * 1.5), z), "mat.steel_rolled")
        mb.box_between((x0, min(y, y + s * 0.1875), z - 1.5), (x1, max(y, y + s * 0.1875), z), "mat.steel_rolled")
    for x in arms:
        mb.box_between((x - 0.75, B_LEDGE_OUT - 0.5, z - 1.7), (x + 0.75, -(B_RAIL_Y + 1.0), z - 1.5), "mat.steel_rolled")
        mb.box_between((x - 0.75, -(B_RAIL_Y + 1.25), z - 1.7), (x + 0.75, -(B_RAIL_Y + 1.0), H - 2.0), "mat.steel_rolled")
        if lod < 2:  # diagonal stay
            mb.rod((x, B_LEDGE_OUT + 1.0, z - 1.6), (x, -(B_RAIL_Y + 1.1), z - 9.0), 0.3, 6, "mat.steel_rolled")


B_SOCKETS = [("railtop", (0, 0, H_B)), ("chainline", (0, 0, H_B - CHAIN_Z_OFF)),
             ("ledge", (0, 0.5 * (B_LEDGE_IN + B_LEDGE_OUT), B_LEDGE_Z))]


@asset("mach.magneto.line_b.bay", "B", PHOTO_B, LINE_B_DIMS,
       "One repeating bay of the 1914 high line: panelled gray-iron standard at x = -L/2, angle-bar "
       "rails, chain guide and return guide, worker-side ledge (front) for the troughs "
       "(prop.bin.trough.short) and magnet boards (prop.board.magnets16), which the layout places per "
       "station at socket 'ledge' height. The chain itself is mach.magneto.chain.segment, placed by "
       "the runtime from the simulated chain position.")
def _line_b_bay(lod):
    mb = MeshBuilder()
    L = BAY_B
    panel_frame_yz(mb, lod, -L / 2, H_B)
    chain_runs(mb, lod, -L / 2, L / 2, H_B)
    worker_ledge(mb, lod, -L / 2, L / 2, H_B, (-L / 2 + 1.5, 0.0))
    return {"mesh": mb, "sockets": B_SOCKETS,
            "pick": ((-L / 2, B_LEDGE_OUT - 1, 0), (L / 2, 13, H_B + 2))}


@asset("mach.magneto.line_b.pipe_bay", "B", ["R002"], [
    DP("rail top height", "magneto.B.line.height"),
    DP("construction (west end pipe)", "magneto.B.line.construction"),
    DP("bay length = pipe-leg spacing (1913 value reused)", "magneto.A.line.pipe_leg_spacing"),
    DE("diagonal bracing", "cross braces in the leg plane", "-", "R002: vertical tubes with diagonal cross bracing"),
] + LINE_B_DIMS[5:9],
       "The 'old pipe construction' that S001 p.109 says remained at the west end, raised to the "
       "1914 rail height, with the chain guide and the worker-side ledge.")
def _line_b_pipe_bay(lod):
    mb = MeshBuilder()
    L = BAY_A
    ps = seg(lod, 10, 6, 4)
    x = -L / 2
    for y in (-7.0, 7.0):
        floor_flange(mb, lod, x, y)
        mb.rod((x, y, 0.45), (x, y, H_B - 2.5), PIPE_15, ps, "mat.pipe_painted")
        if lod < 2:
            pipe_fitting(mb, lod, (x, y, H_B - 2.5), PIPE_15, "z")
            pipe_fitting(mb, lod, (x, y, A_LOW_Z), PIPE_15, "z")
    mb.rod((x, -7.0, H_B - 2.5), (x, 7.0, H_B - 2.5), PIPE_15, ps, "mat.pipe_painted")
    mb.rod((x, -7.0, A_LOW_Z), (x, 7.0, A_LOW_Z), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    mb.rod((x, -7, A_LOW_Z + 0.5), (x, 7, H_B - 3.5), PIPE_15 * 0.6, ps, "mat.pipe_painted")
    mb.rod((x, 7, A_LOW_Z + 0.5), (x, -7, H_B - 3.5), PIPE_15 * 0.6, ps, "mat.pipe_painted")
    for y in (-7.0, 7.0):
        mb.rod((-L / 2, y, H_B - 2.5), (L / 2, y, H_B - 2.5), PIPE_15, ps, "mat.pipe_painted")
        mb.rod((-L / 2, y, A_LOW_Z), (L / 2, y, A_LOW_Z), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    chain_runs(mb, lod, -L / 2, L / 2, H_B)
    worker_ledge(mb, lod, -L / 2, L / 2, H_B, (-L / 2 + 1.5, 0.0))
    return {"mesh": mb, "sockets": B_SOCKETS,
            "pick": ((-L / 2, B_LEDGE_OUT - 1, 0), (L / 2, 10, H_B + 2))}


def sprocket(mb, lod, mtx):
    """Sprocket in its own frame: axis along Y (across the line), centre at origin."""
    m = mtx @ rotx(90)
    mb.gear(SPR_RP - 0.45, SPR_RP + 0.45, SPROCKET_TEETH, 1.0, "mat.cast_iron", m, z0=-0.5)
    mb.cyl(1.6, 3.0, seg(lod, 12, 8, 6), "mat.cast_iron", m, z0=-1.5)


def chain_link(mb, lod, x, p, mtx):
    """One detachable link of pitch p starting at x (pitch line at z=0)."""
    for s in (-1, 1):
        mb.box_between((x, s * 0.55 - 0.12, -0.3), (x + p, s * 0.55 + 0.12, 0.3), "mat.cast_iron", mtx)
    if lod < 2:
        mb.rod((x + p, -0.67, 0), (x + p, 0.67, 0), 0.22, seg(lod, 8, 6, 4), "mat.cast_iron")


@asset("mach.magneto.chain.segment", "B", PHOTO_B, [
    DP("segment length = work pitch", "magneto.B.work.pitch"),
    DP("chain speed (runtime motion)", "magneto.B.conveyor.speed"),
    LINE_B_DIMS[6],
    DE("lug (pusher dog)", "0.75 x 1.2, top 1.25 in above the pitch line", "in",
       "ESTIMATE until the July 1914 plates are measured (D010 b): carrier design not visible "
       "(magneto_estimates.md sec.6); a dog pushing the rim fits the pitch estimate"),
],
       "One work pitch of chain with one pusher lug, origin on the chain pitch line at the lug. "
       "The runtime instances it every pitch along the top strand (and upside down along the "
       "return strand) at the simulated chain distance. Socket 'unit' is the flywheel seat "
       "(bottom centre) pushed by this lug; the chain runs towards +X. Chain, lug and return "
       "strand are estimates.")
def _chain_segment(lod):
    mb = MeshBuilder()
    n = max(1, round(PITCH_B / CHAIN_LINK))
    p = PITCH_B / n
    if lod < 2:
        for k in range(n):  # links trail the lug (chain runs towards +X)
            chain_link(mb, lod, -(k + 1) * p, p, None)
    else:
        mb.box_between((-PITCH_B, -0.65, -0.3), (0, 0.65, 0.3), "mat.cast_iron")
    top = CHAIN_Z_OFF + 1.25
    mb.box_between((-0.375, -0.6, -0.3), (0.375, 0.6, top), "mat.cast_iron")
    return {"mesh": mb, "sockets": [("unit", (0.375 + FW_R, 0, CHAIN_Z_OFF))]}


WORM_Y = 18.5  # plane of the worm wheel on the rear (outside) end of the sprocket shaft


def panel_box(mb, x0, x1, y0, y1, z0, z1, border=2.0, relief=0.4, mat="mat.cast_iron_painted"):
    """Closed cast housing whose two long faces (+/-Y) carry a raised border round a
    recessed panel (R004 lower right)."""
    mb.box_between((x0, y0 + relief, z0), (x1, y1 - relief, z1), mat)
    for y_a, y_b in ((y0, y0 + relief), (y1 - relief, y1)):
        mb.box_between((x0, y_a, z1 - border), (x1, y_b, z1), mat)
        mb.box_between((x0, y_a, z0), (x1, y_b, z0 + border), mat)
        mb.box_between((x0, y_a, z0 + border), (x0 + border, y_b, z1 - border), mat)
        mb.box_between((x1 - border, y_a, z0 + border), (x1, y_b, z1 - border), mat)


@asset("mach.magneto.line_b.drive", "B", ["R004"], [
    DS("drive arrangement", "chain belt-driven to a worm shaft, worm gear on the outside (rear) end of the sprocket shaft",
       "-", "S001", "p.110 lower caption (leaf 133)", "high"),
    DP("rail top height", "magneto.B.line.height"),
    DP("chain speed", "magneto.B.conveyor.speed"),
    LINE_B_DIMS[6],
    DE("worm gear", "40 teeth, 13 in dia; single-start worm", "-",
       "ratio chosen so a period line-shaft pulley speed (about 70 rpm) gives the chain speed; not sourced"),
    DE("belt pulleys", "fast and loose, 12 in dia x 4 in face", "in",
       "period practice for starting and stopping a belt-driven machine; not visible in R004"),
    DE("housing", "panelled cast bed 40 in long, 22 in wide, under the last 3 ft of the line", "in",
       "R004 lower right: a long dark cast body with a raised rectangular border round a recessed panel "
       "at the line end; proportions read off the halftone, low confidence"),
],
       "East (head) end: panelled cast bed, drive sprocket on a cross shaft, worm wheel on its rear "
       "(back, non-working side) end, worm shaft with fast and loose pulleys belted from the overhead "
       "line shaft. The line runs towards local +X from the sprocket, so the layout turns this asset "
       "with the bays (rotZ 180 = working side north, line to the west). Rotating children carry "
       "extras.spin so the runtime turns them with the simulated chain.")
def _drive(lod):
    mb = MeshBuilder()
    H = H_B
    zc = H - CHAIN_Z_OFF - SPR_RP  # sprocket centre
    panel_box(mb, -6.0, 34.0, -11.0, 11.0, 0.0, zc - 3.5)
    mb.box_between((-7.0, -12.0, 0.0), (35.0, 12.0, 1.0), "mat.cast_iron_painted")  # base flange
    chain_runs(mb, lod, 0.0, 34.0, H)
    for x in (12.0, 30.0):  # rail posts on the bed
        mb.box_between((x - 1.0, -6.0, zc - 3.5), (x + 1.0, 6.0, H - 2.0), "mat.cast_iron_painted")
    for y in (-9.0, 9.0):   # sprocket shaft bearings on the bed
        mb.box((0, y, zc - 1.75), (5.0, 3.0, 3.5), "mat.cast_iron_painted")
    # outboard bearing and worm bracket on the back
    mb.box((0, 21.0, zc - 2.0), (5.0, 3.0, 4.0), "mat.cast_iron_painted")
    mb.box((0, 21.0, (zc - 4.0) / 2), (3.0, 2.0, zc - 4.0), "mat.cast_iron_painted")
    mb.box((0, 21.0, 0.5), (8.0, 6.0, 1.0), "mat.cast_iron_painted")
    wz = zc - 6.5 - 1.2
    for x in (-6.0, 8.0):
        mb.box((x, WORM_Y, wz - 1.5), (3.0, 3.0, 3.0), "mat.cast_iron_painted")
        mb.box((x, WORM_Y, (wz - 3.0) / 2), (2.5, 2.5, wz - 3.0), "mat.cast_iron_painted")
        mb.box((x, WORM_Y, 0.5), (6.0, 6.0, 1.0), "mat.cast_iron_painted")
    spr = MeshBuilder()
    sprocket(spr, lod, tr(0, 0, 0))
    spr.rod((0, -11.0, 0), (0, 22.5, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    spr.gear(6.2, 6.6, seg(lod, 40, 20, 12), 1.5, "mat.cast_iron", tr(0, WORM_Y, 0) @ rotx(-90), z0=-0.75)
    spr.cyl(2.0, 3.0, seg(lod, 12, 8, 6), "mat.cast_iron", tr(0, WORM_Y, 0) @ rotx(-90), z0=-1.5)
    wrm = MeshBuilder()
    wrm.rod((-20.0, 0, 0), (11.0, 0, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    wrm.rod((-2.5, 0, 0), (2.5, 0, 0), 1.2, seg(lod, 12, 8, 6), "mat.steel_machined")
    for x0 in (-16.0, -11.5):
        wrm.lathe([(5.6, 0), (6.0, 0), (6.0, 4.0), (5.6, 4.0), (5.6, 0)], seg(lod, 32, 16, 10), "mat.cast_iron",
                  tr(x0, 0, 0) @ roty(90), False, False)
        if lod < 2:
            for k in range(3):
                wrm.box((x0 + 2.0, 0, 0), (1.2, 0.8, 9.6), "mat.cast_iron", _rot_about_x(k * 60, x0 + 2.0))
        wrm.cyl(1.6, 4.0, seg(lod, 10, 8, 6), "mat.cast_iron", tr(x0, 0, 0) @ roty(90))
    return {"mesh": mb,
            "parts": {
                "sprocket": (spr, (0, 0, zc), {"spin": {"axis_gltf": [0, 0, -1], "drivenBy": "chain",
                                                         "radiansPerChainMetre": round(1 / (SPR_RP * IN), 4)}}),
                "worm": (wrm, (0, WORM_Y, wz), {"spin": {"axis_gltf": [1, 0, 0], "drivenBy": "chain",
                                                        "radiansPerChainMetre": round(40 / (SPR_RP * IN), 3),
                                                        "note": "fast pulley turns with the worm; when the "
                                                                "chain is stopped the belt is on the loose pulley"}}),
            },
            "sockets": [("belt", (-14.0, WORM_Y, wz + 6.0)), ("chainline", (0, 0, H - CHAIN_Z_OFF)),
                        ("railtop", (34.0, 0, H))],
            "pick": ((-22, -12, 0), (35, 24, H + 2))}


def _rot_about_x(deg, x):
    return tr(x, 0, 0) @ rotx(deg) @ tr(-x, 0, 0)


@asset("mach.magneto.line_b.tail", "B", ["R002"], [
    DP("rail top height", "magneto.B.line.height"),
    LINE_B_DIMS[6],
    DE("take-up", "screw take-up bearings, 6 in travel", "in",
       "ESTIMATE: needed for any chain conveyor; not visible in the photos"),
],
       "West (tail) end of the chain: idler sprocket in screw take-up bearings on a panelled "
       "gray-iron standard. The line runs towards local -X, so the layout turns it with the bays "
       "(rotZ 180). Rotating child 'sprocket' turns with the chain.")
def _tail(lod):
    mb = MeshBuilder()
    H = H_B
    zc = H - CHAIN_Z_OFF - SPR_RP
    panel_frame_yz(mb, lod, -6.0, H)
    chain_runs(mb, lod, -18.0, 0.0, H)
    for y in (-9.0, 9.0):
        mb.box((0, y, zc), (12.0, 2.5, 3.5), "mat.cast_iron_painted")   # take-up slide
        mb.box((0, y, (zc - 1.75) / 2), (2.5, 2.0, zc - 1.75), "mat.cast_iron_painted")
        mb.box((0, y, 0.5), (8.0, 6.0, 1.0), "mat.cast_iron_painted")
        if lod < 2:
            mb.rod((8.0, y, zc), (-6.0, y, zc), 0.375, 6, "mat.steel_machined")  # take-up screw
            mb.hexagon(0.9, 0.5, "mat.steel_machined", tr(8.0, y, zc) @ roty(90))
    spr = MeshBuilder()
    sprocket(spr, lod, tr(0, 0, 0))
    spr.rod((0, -10.5, 0), (0, 10.5, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    return {"mesh": mb,
            "parts": {"sprocket": (spr, (0, 0, zc), {"spin": {"axis_gltf": [0, 0, -1], "drivenBy": "chain",
                                                               "radiansPerChainMetre": round(1 / (SPR_RP * IN), 4)}})},
            "sockets": [("chainline", (0, 0, H - CHAIN_Z_OFF)), ("railtop", (-18.0, 0, H))],
            "pick": ((-18, -12, 0), (10, 12, H + 2))}


# ==================================================================== PROPS
# Heaped small parts. Each heap is a low mound plus individual low-poly parts dropped on
# it (seeded, so reproducible); the trough's '/fill' child holds all heaps and is scaled
# by the runtime along glTF Y from the parts level.

def _bolt_lp(mb, lod, m):
    mb.hexagon(0.5625, 0.25, "mat.steel_machined", m)
    if lod == 0:
        mb.lathe([(0.19, 0.25), (0.19, 1.25)], 4, "mat.steel_machined", m, True, False)


def _washer_lp(mb, lod, m):
    mb.lathe([(0.44, 0.0), (0.44, 0.065)], 6, "mat.steel_machined", m, True, True)


def _screw_lp(mb, lod, m):
    mb.cyl(0.21, 0.17, 6 if lod == 0 else 4, "mat.brass", m)
    if lod == 0:
        mb.lathe([(0.12, 0.17), (0.12, 0.97)], 3, "mat.brass", m, True, False)


def _clamp_lp(mb, lod, m):
    mb.box((0, 0, 0.07), (0.55, 1.6, 0.14), "mat.steel_rolled", m)


def _spool_lp(mb, lod, m):
    mb.cyl(0.24, SPOOL_H, 6 if lod == 0 else 4, "mat.brass", m)


CONTENTS = {
    "bolts": [(_bolt_lp, 0.6), (_washer_lp, 0.4)],
    "clamps": [(_clamp_lp, 0.55), (_spool_lp, 0.45)],
    "screws": [(_screw_lp, 1.0)],
}


def heap(mb, lod, x0, x1, w, peak, kind, seed, base=0.0):
    """Mound from `base` at the walls to base + `peak` in the middle, parts strewn on it."""
    rng = random.Random(seed)
    L = x1 - x0
    nx, ny = (10, 4) if lod == 0 else (6, 3) if lod == 1 else (3, 2)
    hz = lambda u, v: peak * (math.sin(math.pi * u) ** 0.7) * (math.sin(math.pi * v) ** 0.7)  # noqa: E731
    verts, faces = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            jitter = rng.uniform(-0.08, 0.08) * peak if 0 < i < nx and 0 < j < ny else 0.0
            verts.append((x0 + L * u, -w / 2 + w * v, base + hz(u, v) + jitter))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    mb.add(verts, faces, "mat.parts_bulk")
    if lod == 2:
        return
    count = int(L * w * (0.6 if lod == 0 else 0.1))
    kinds = CONTENTS[kind]
    for _ in range(count):
        u, v = rng.uniform(0.06, 0.94), rng.uniform(0.08, 0.92)
        r = rng.random()
        fn = kinds[0][0]
        acc = 0.0
        for f, share in kinds:
            acc += share
            if r <= acc:
                fn = f
                break
        z = base + hz(u, v) + rng.uniform(-0.05, 0.15)
        m = (tr(x0 + L * u, -w / 2 + w * v, z) @ rotz(rng.uniform(0, 360)) @
             rotx(rng.choice((0, 0, 90, 90, 180)) + rng.uniform(-25, 25)))
        fn(mb, lod, m)


def trough(lod, L, W, D, kinds, seed):
    mb = MeshBuilder()
    t = 0.08
    ncomp = len(kinds)
    # bottom, sides, ends, dividers (open top); origin at the trough top centre
    mb.box_between((-L / 2, -W / 2, -D), (L / 2, W / 2, -D + t), "mat.sheet_steel")
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - t / 2, -D), (L / 2, s * W / 2 + t / 2, 0), "mat.sheet_steel")
    for k in range(ncomp + 1):
        x = -L / 2 + L * k / ncomp
        h = 0 if k in (0, ncomp) else -1.0   # dividers stop 1 in below the rim
        mb.box_between((x - t / 2, -W / 2, -D), (x + t / 2, W / 2, h), "mat.sheet_steel")
    if lod < 2:
        # rolled top edges on the long sides (hang on the straps or ledge angles)
        for s in (-1, 1):
            mb.rod((-L / 2, s * (W / 2 + 0.1), 0), (L / 2, s * (W / 2 + 0.1), 0), 0.18, seg(lod, 6, 4, 4),
                   "mat.sheet_steel")
    # heaps authored FULL: surface from 2.1 in below the rim (walls) to 0.6 in below it (middle)
    fill = MeshBuilder()
    peak = 1.5
    base = D - 0.1 - 1.5 - 0.6
    for k, kind in enumerate(kinds):
        x0 = -L / 2 + L * k / ncomp + 0.15
        heap(fill, lod, x0, x0 + L / ncomp - 0.3, W - 0.3, peak, kind, seed + k, base)
    return mb, fill


def _trough_asset(L, W, D, kinds, seed):
    def fn(lod):
        mb, fill = trough(lod, L, W, D, kinds, seed)
        return {"mesh": mb, "sockets": [("hang", (0, 0, 0))],
                "parts": {"fill": (fill, (0, 0, -D + 0.1),
                                   {"fill": {"scaleAxis_gltf": "y", "origin": "trough floor",
                                             "full": 1.0, "empty": 0.0,
                                             "note": "heaps are authored full (surface just below the rim); "
                                                     "the runtime scales glTF Y by the parts level (0..1) from "
                                                     "part.arrive / part.consume. Strewn parts flatten with the "
                                                     "scale; below about 0.3 hiding the child reads better"}})}}
    return fn


TROUGH_LOD_NOTE = ("The '/fill' child dominates: lod0 strews individual low-poly bolts, washers, clamps, "
                   "spools and screws on the mound (seeded); lod1 keeps about a fifth of them; lod2 is "
                   "the mound only.")

asset("prop.bin.trough", "A", ["R001", "R108"], [
    DS("layout", "sheet-metal troughs under the near rail, 2-3 compartments per bay", "-", "S107",
       "magneto.A.parts.bin_layout (NARA 1633486, lower half)", "medium"),
    DE("trough", "58 x 12 x 10 in deep, three compartments (bolts and washers; clamps and spools; brass screws)",
       "in", "R001 near troughs scaled against the 16 in flywheel: deeper and wider than the first pass; "
             "contents read in R001 (hex bolts and washers bottom left, screws centre right)"),
],
      "Three-compartment sheet-steel parts trough of the 1913 line, hung under the heavy edge pipe "
      "(socket 'bin' of mach.magneto.slide_a.bay; origin = trough top centre). Child '/fill' holds the "
      "heaped parts (see extras.fill).", lod_note=TROUGH_LOD_NOTE)(
    _trough_asset(A_TROUGH["L"], A_TROUGH["W"], A_TROUGH["D"], ["bolts", "clamps", "screws"], 1913))

asset("prop.bin.trough.short", "B", ["R001"], [
    DE("trough", "18 x 8.5 x 6 in, two compartments (bolts and washers; clamps, spools and screws)", "in",
       "1914 parts presentation not visible in R003/R004; one short trough per man on the worker-side "
       "ledge of the B line (within 0.25 m of the working edge), same construction as the 1913 troughs"),
],
      "Two-compartment trough for the 1914 line's worker-side ledge (socket 'ledge' height of the "
      "line_b bays; origin = trough top centre). Child '/fill' as prop.bin.trough.",
      lod_note=TROUGH_LOD_NOTE)(
    _trough_asset(B_TROUGH["L"], B_TROUGH["W"], B_TROUGH["D"], ["bolts", "screws"], 1914))


@asset("prop.board.magnets16", "AB", ["R001"], [
    DP("supply form", "magneto.A.magnet.supply_form"),
    DE("board", "17 x 9.5 x 0.875 in, two rows of 8 magnets", "in",
       "no 1913/14 picture of a board; S138 shows trays of magnets beside the bench (reference only); "
       "sized to stand on the B ledge beside a trough"),
],
       "Board of 16 charged magnets in fitting order. Child '/magnets' can be hidden when the "
       "board is empty.")
def _board(lod):
    mb = MeshBuilder()
    mb.box_between((-8.5, -4.75, 0), (8.5, 4.75, 0.875), "mat.wood_raw")
    mags = MeshBuilder()
    for row in (-1, 1):
        for k in range(8):
            x = -7.0 + k * 2.0
            magnet_v(mags, min(lod + 1, 2) if lod else 1,
                     tr(x, row * 2.35, 0.875) @ rotz(90 * row) @ tr(-(APEX_R + LEG_END_R) / 2, 0, 0))
    out = {"mesh": mb, "sockets": [("grip_l", (-8.5, 0, 0.5)), ("grip_r", (8.5, 0, 0.5))]}
    out["parts"] = {"magnets": (mags, (0, 0, 0), {})}
    return out


@asset("prop.box.tote", "AB", ["R001", "R004"], [
    DE("tote box", "24 x 16 x 8 in, 7/8 in boards, iron corner straps", "in",
       "period shop stock box; R001 background shows wooden boxes; size chosen to be carried by one man"),
])
def _tote(lod):
    mb = MeshBuilder()
    L, W, D, t = 24.0, 16.0, 8.0, 0.875
    mb.box_between((-L / 2, -W / 2, 0), (L / 2, W / 2, t), "mat.wood_raw")
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - (t if s > 0 else 0), 0), (L / 2, s * W / 2 + (0 if s > 0 else t), D),
                       "mat.wood_raw")
        mb.box_between((s * L / 2 - (t if s > 0 else 0), -W / 2 + t, 0), (s * L / 2 + (0 if s > 0 else t), W / 2 - t, D),
                       "mat.wood_raw")
    if lod < 2:
        for sx in (-1, 1):
            for sy in (-1, 1):
                mb.box((sx * (L / 2 + 0.03), sy * (W / 2 - 1.0), D / 2), (0.06, 2.0, D), "mat.steel_rolled")
        for sx in (-1, 1):
            mb.box((sx * (L / 2 + 0.01), 0, D - 1.5), (0.05, 4.0, 1.0), "mat.hole_dark")
    return {"mesh": mb, "sockets": [("grip_l", (-L / 2, 0, D - 1.5)), ("grip_r", (L / 2, 0, D - 1.5)),
                                    ("contents", (0, 0, t))]}


@asset("prop.skid.flywheel", "AB", ["R001", "R002"], [
    DP("flywheel diameter", "magneto.A.flywheel.diameter"),
    DP("flywheel rim thickness", "magneto.A.flywheel.rim_thickness"),
    DE("skid", "36 x 18 x 5 in hardwood skid, 2 stacks of 5", "in",
       "receiving stock for the line head; R002 shows stacked round parts at the west end"),
],
       "Wooden skid for bare flywheels at the head of the line. Sockets slot_00..09 give the seats "
       "(two stacks of five) for the units of the flywheel stock buffer.")
def _skid(lod):
    mb = MeshBuilder()
    for y in (-7.0, 0.0, 7.0):
        mb.box_between((-18, y - 1.5, 0), (18, y + 1.5, 3.0), "mat.wood_raw")
    for k in range(7):
        x = -16.5 + k * 5.5
        mb.box_between((x - 2.5, -9, 3.0), (x + 2.5, 9, 4.0), "mat.wood_raw")
    socks = []
    stack_h = SEAT_Z + MAG_T + 0.6  # finished-height spacing also clears a bare hub
    for st, x in enumerate((-8.5, 8.5)):
        for lvl in range(5):
            socks.append(("slot_%02d" % (st * 5 + lvl), (x, 0, 4.0 + lvl * stack_h)))
    return {"mesh": mb, "sockets": socks}


RACK = dict(W=76.0, D=20.0, H=84.0, levels=6, per=4)


@asset("prop.rack.magneto_finished", "AB", ["R004"], [
    DP("flywheel diameter", "magneto.A.flywheel.diameter"),
    DE("rack", "%d x %d x %d in, %d shelves of %d flywheels lying flat" % (RACK["W"], RACK["D"], RACK["H"],
                                                                         RACK["levels"], RACK["per"]), "in",
       "R004 right half: tall stacks of light round parts, about six high and four or five across per "
       "rack, beside the east end of the line; shelves and uprights not resolvable, timber assumed"),
],
       "Open timber rack for finished flywheel magnetos at the delivery end. Sockets "
       "slot_00..23 (level-major, 4 per shelf) are unit seats (bottom-face centre).")
def _rack(lod):
    mb = MeshBuilder()
    W, D, Ht, nl, per = RACK["W"], RACK["D"], RACK["H"], RACK["levels"], RACK["per"]
    post = 2.5
    for sx in (-1, 1):
        for sy in (-1, 1):
            x = sx * (W / 2 - post / 2)
            y = sy * (D / 2 - post / 2)
            mb.box_between((x - post / 2, y - post / 2, 0), (x + post / 2, y + post / 2, Ht), "mat.wood_raw")
    socks = []
    pitch = (Ht - 6.0) / nl
    for lvl in range(nl):
        z = 6.0 + lvl * pitch
        for sy in (-1, 1):  # shelf bearers front and back
            mb.box_between((-W / 2, sy * (D / 2 - post / 2) - 1.0, z - 2.75), (W / 2, sy * (D / 2 - post / 2) + 1.0, z - 0.875),
                           "mat.wood_raw")
        if lod < 2:
            for k in range(6):  # slats
                x0 = -W / 2 + post + k * (W - 2 * post) / 6
                mb.box_between((x0 + 0.4, -D / 2, z - 0.875), (x0 + (W - 2 * post) / 6 - 0.4, D / 2, z), "mat.wood_raw")
        else:
            mb.box_between((-W / 2, -D / 2, z - 0.875), (W / 2, D / 2, z), "mat.wood_raw")
        for k in range(per):
            socks.append(("slot_%02d" % (lvl * per + k), (-W / 2 + post + (k + 0.5) * (W - 2 * post) / per, 0, z)))
    if lod < 2:  # diagonal back braces
        for s in (-1, 1):
            mb.rod((s * (W / 2 - 2), D / 2 - 1, 4), (-s * (W / 2 - 2), D / 2 - 1, Ht - 6), 0.6, 4, "mat.wood_raw")
    return {"mesh": mb, "sockets": socks}


@asset("prop.bench.work", "AB", ["R001"], [
    DE("bench", "96 x 30 x 34 in, 2 in plank top with sheet-steel cover, 4x4 legs", "in",
       "S138 (reference only) shows a sheet-metal topped bench for the pre-line magneto job; R001 "
       "background shows long benches. Height is the period bench norm, not sourced."),
])
def _bench(lod):
    mb = MeshBuilder()
    L, W, Ht = 96.0, 30.0, 34.0
    mb.box_between((-L / 2, -W / 2, Ht - 2.0), (L / 2, W / 2, Ht), "mat.wood_oiled")
    mb.box_between((-L / 2, -W / 2, Ht), (L / 2, W / 2, Ht + 0.05), "mat.sheet_steel")
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box_between((sx * (L / 2 - 3) - 1.75, sy * (W / 2 - 2) - 1.75, 0),
                           (sx * (L / 2 - 3) + 1.75, sy * (W / 2 - 2) + 1.75, Ht - 2), "mat.wood_oiled")
    mb.box_between((-L / 2 + 2, -W / 2 + 1, 6), (L / 2 - 2, W / 2 - 1, 7), "mat.wood_oiled")  # shelf
    if lod < 2:
        mb.box_between((-L / 2 + 1, W / 2 - 2.5, Ht - 8), (L / 2 - 1, W / 2 - 1, Ht - 2), "mat.wood_oiled")
    return {"mesh": mb, "sockets": [("worktop", (0, 0, Ht))],
            "pick": ((-L / 2, -W / 2, 0), (L / 2, W / 2, Ht))}


def wheel(mb, lod, mtx, R, w, spokes):
    mb.tube(R, R - 0.6, w, seg(lod, 20, 12, 8), "mat.cast_iron", mtx, z0=-w / 2)
    mb.cyl(1.0, w + 0.6, seg(lod, 10, 6, 6), "mat.cast_iron", mtx, z0=-(w + 0.6) / 2)
    if lod < 2:
        for k in range(spokes):
            m2 = mtx @ rotz(360.0 * k / spokes)
            mb.box((R / 2, 0, 0), (R - 1.0, 0.6, 0.5), "mat.cast_iron", m2)


@asset("prop.truck.hand", "AB", ["R001"], [
    DE("two-wheel hand truck", "48 in high, 10 in cast-iron wheels, hardwood frame, steel nose", "in",
       "common shop truck of the period (catalogue norm, not sourced for Highland Park)"),
])
def _hand_truck(lod):
    mb = MeshBuilder()
    for s in (-1, 1):
        mb.box_between((s * 7 - 0.75, -1.0, 2.0), (s * 7 + 0.75, 1.0, 48.0), "mat.wood_oiled")
        if lod < 2:
            mb.rod((s * 7, 0, 48), (s * 7, 4, 52), 0.6, 6, "mat.wood_oiled")
    for z in (12.0, 24.0, 36.0):
        mb.box_between((-7, -0.5, z - 0.6), (7, 0.5, z + 0.6), "mat.wood_oiled")
    mb.box_between((-7.5, -8.0, 0.0), (7.5, 0.5, 0.5), "mat.steel_rolled")  # nose plate
    mb.rod((-10, 4.0, 5.0), (10, 4.0, 5.0), 0.5, 6, "mat.steel_machined")
    for s in (-1, 1):
        wheel(mb, lod, tr(s * 9.5, 4.0, 5.0) @ roty(90), 5.0, 1.5, 6)
    return {"mesh": mb, "sockets": [("grip_l", (-7, 4, 52)), ("grip_r", (7, 4, 52)), ("load", (0, -4, 0.5))]}


@asset("prop.truck.platform", "AB", ["R001"], [
    DE("four-wheel platform truck", "48 x 24 in deck, 18 in deck height, 8 in iron wheels, steering handle", "in",
       "common shop truck of the period (catalogue norm, not sourced for Highland Park)"),
])
def _platform_truck(lod):
    mb = MeshBuilder()
    L, W, Hd = 48.0, 24.0, 18.0
    mb.box_between((-L / 2, -W / 2, Hd - 1.75), (L / 2, W / 2, Hd), "mat.wood_oiled")
    for s in (-1, 1):
        y_in = s * (W / 2 - 1.5)
        mb.box_between((-L / 2, min(y_in, s * W / 2), Hd - 4.5), (L / 2, max(y_in, s * W / 2), Hd - 1.75),
                       "mat.steel_rolled")
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L / 2 - 6), sy * (W / 2 + 0.75)
            mb.box_between((x - 1, y - 0.4, 4), (x + 1, y + 0.4, Hd - 4.5), "mat.steel_rolled")
            wheel(mb, lod, tr(x, y + sy * 1.0, 4.0) @ rotx(90), 4.0, 1.5, 5)
    mb.rod((L / 2, 0, Hd - 3), (L / 2 + 30, 0, 32), 0.6, 6, "mat.steel_rolled")
    mb.rod((L / 2 + 30, -6, 32), (L / 2 + 30, 6, 32), 0.6, 6, "mat.steel_rolled")
    return {"mesh": mb, "sockets": [("grip_l", (L / 2 + 30, -5, 32)), ("grip_r", (L / 2 + 30, 5, 32)),
                                    ("deck", (0, 0, Hd))]}


@asset("prop.belt.flat", "B", ["R001", "R004"], [
    DE("belt", "4 in stitched canvas, 3/16 in", "in",
       "R001 and R004 show overhead line shafting with flat belts; width estimated for a light drive; "
       "canvas or leather both period-correct, canvas chosen for the material slot list"),
],
       "Unit-length (1 m) flat belt strip along +Y (glTF up): the runtime scales Y to "
       "span from a pulley socket to the line shaft.")
def _belt(lod):
    mb = MeshBuilder()
    mb.box_between((-2.0, -0.09, 0), (2.0, 0.09, 1 / IN), "mat.belt_canvas")
    return {"mesh": mb, "sockets": []}


# ==================================================================== TOOLS

def wood_handle(mb, lod, mtx, L, r):
    mb.lathe([(0.0001, 0), (r * 0.8, 0), (r, L * 0.2), (r, L * 0.8), (r * 0.8, L), (0.0001, L)],
             seg(lod, 10, 6, 6), "mat.wood_oiled", mtx)


@asset("prop.tool.brace", "AB", ["R001"], [
    DS("tool", "bit brace in hand (1913)", "-", "S107", "magneto.A.tool.rundown (NARA 1633486, x 2700-3100)", "medium"),
    DE("sweep", 10.0, "in", "MTM element 'crank, 10 in' used in magneto_estimates.md sec.3.1; common period brace sweep"),
],
       "Bit brace with two bits as children: '/bit_socket' (hex socket for the magnet bolts) and "
       "'/bit_screwdriver' (for the brass clamp screws); show one. Sockets: grip_head (left hand on "
       "the head), grip_crank (right hand), tip.")
def _brace(lod):
    mb = MeshBuilder()
    s = 5.0  # half sweep
    pts = [(0, 0, 0.0), (0, 0, 2.5), (s, 0, 4.5), (s, 0, 9.5), (0, 0, 11.5), (0, 0, 14.0)]
    for a, b in zip(pts, pts[1:]):
        mb.rod(a, b, 0.22, seg(lod, 8, 6, 4), "mat.steel_machined")
    wood_handle(mb, lod, tr(s, 0, 5.0), 4.0, 0.6)
    mb.lathe([(0.0001, 14.0), (1.2, 14.2), (1.3, 15.0), (0.9, 15.8), (0.0001, 16.0)],
             seg(lod, 12, 8, 6), "mat.wood_oiled", None, False, False)
    mb.lathe([(0.0001, -2.5), (0.35, -2.5), (0.55, -0.5), (0.5, 0.0), (0.0001, 0.0)],
             seg(lod, 10, 6, 6), "mat.steel_machined", None, False, False)
    sock = MeshBuilder()
    sock.rod((0, 0, -5.0), (0, 0, -2.5), 0.18, 6, "mat.steel_machined")
    sock.tube(0.45, 0.33, 1.0, seg(lod, 6, 6, 6), "mat.steel_machined", tr(0, 0, -6.0))
    sdr = MeshBuilder()
    sdr.rod((0, 0, -5.5), (0, 0, -2.5), 0.18, 6, "mat.steel_machined")
    sdr.box((0, 0, -5.8), (0.3, 0.05, 0.6), "mat.steel_machined")
    return {"mesh": mb,
            "parts": {"bit_socket": (sock, (0, 0, 0), {}), "bit_screwdriver": (sdr, (0, 0, 0), {})},
            "sockets": [("grip_head", (0, 0, 16.0)), ("grip_crank", (s, 0, 7.0)), ("tip", (0, 0, -6.0))]}


@asset("prop.tool.geared_driver", "AB", ["R001", "R003"], [
    DS("tool", "geared hand driver, T-handle and side crank, box gear case", "-", "S107",
       "NARA 1633486 x about 3560, y 820-1100; S001 p.110 upper photo (leaf 133)", "medium"),
    DE("size", "20 in overall, 4 in gear case, 6 in crank", "in",
       "scaled against the 16 in flywheel in R001; crank radius from the MTM 'crank, 6 in' element"),
],
       "Vertical geared driver: T-handle on top, bevel-gear case with side crank, spindle with a "
       "hex socket. Gear ratio about 3:1 (magneto_estimates.md, rundown_geared).")
def _geared(lod):
    mb = MeshBuilder()
    mb.rod((0, 0, -2.0), (0, 0, 16.0), 0.25, seg(lod, 8, 6, 4), "mat.steel_machined")
    mb.box((0, 0, 11.0), (3.0, 3.0, 4.0), "mat.cast_iron_painted")
    if lod < 2:
        mb.gear(1.2, 1.5, 16, 0.4, "mat.cast_iron", tr(0, 1.7, 11.0) @ rotx(-90))
    mb.rod((0, 0, 11.0), (0, 2.5, 11.0), 0.25, 6, "mat.steel_machined")
    mb.rod((0, 2.5, 11.0), (6.0, 2.5, 11.0), 0.25, 6, "mat.steel_machined")
    wood_handle(mb, lod, tr(6.0, 2.5, 11.0) @ rotx(-90), 3.5, 0.45)
    wood_handle(mb, lod, tr(-3.5, 0, 16.5) @ roty(90), 7.0, 0.55)
    mb.tube(0.45, 0.33, 1.0, seg(lod, 6, 6, 6), "mat.steel_machined", tr(0, 0, -3.0))
    return {"mesh": mb, "sockets": [("grip_head", (0, 0, 16.5)), ("grip_crank", (6.0, 4.0, 11.0)),
                                    ("tip", (0, 0, -3.0))]}


@asset("prop.tool.wrench", "AB", [], [
    DE("wrench", "forged S-wrench, 9/16 opening, 6 in", "in", "fits the modelled 9/16 hex bolt head; period forged pattern"),
])
def _wrench(lod):
    mb = MeshBuilder()
    mb.box((0, 0, 0.1), (6.0, 0.6, 0.2), "mat.steel_rolled")
    for sx in (-1, 1):
        m = tr(sx * 3.3, 0, 0) @ rotz(sx * 15)
        mb.box((0, 0.5, 0.1), (1.2, 0.3, 0.2), "mat.steel_rolled", m)
        mb.box((0, -0.5, 0.1), (1.2, 0.3, 0.2), "mat.steel_rolled", m)
        mb.box((sx * -0.45, 0, 0.1), (0.3, 1.3, 0.2), "mat.steel_rolled", m)
    return {"mesh": mb, "sockets": [("grip", (-1.0, 0, 0.1)), ("tip", (3.3, 0, 0.1))]}


@asset("prop.tool.pliers", "AB", [], [
    DE("pliers", "7 in side-cutting pliers", "in", "UNUSED (D009 a): for the dropped lock-wire operations"),
])
def _pliers(lod):
    mb = MeshBuilder()
    for s in (-1, 1):
        mb.box((-2.0, s * 0.35, 0.15), (4.5, 0.35, 0.3), "mat.steel_rolled", rotz(s * 4))
        mb.box((1.6, s * 0.18, 0.15), (2.0, 0.35, 0.3), "mat.steel_rolled")
    mb.cyl(0.3, 0.4, 8, "mat.steel_machined", tr(0.4, 0, -0.05))
    return {"mesh": mb, "sockets": [("grip", (-2.5, 0, 0.15)), ("tip", (2.6, 0, 0.15))]}


@asset("prop.tool.hammer_copper", "AB", [], [
    DE("copper hammer", "1-1/4 in dia x 3 in copper head, 11 in handle", "in",
       "S130 par.317 (1925 service practice): high clamps tapped down with a copper or lead hammer"),
])
def _hammer(lod):
    mb = MeshBuilder()
    wood_handle(mb, lod, None, 11.0, 0.45)
    mb.cyl(0.625, 3.0, seg(lod, 12, 8, 6), "mat.copper", tr(-1.5, 0, 11.0) @ roty(90))
    return {"mesh": mb, "sockets": [("grip", (0, 0, 2.0)), ("tip", (1.5, 0, 11.0))]}


@asset("prop.tool.gauge_clamp", "AB", [], [
    DE("clamp height gauge", "flat steel bar 8 in with stepped feet, centred on the hub", "in",
       "UNUSED (D009 b). S130 pars.316-317 (1925): clamp faces gauged for height; form of a 1913/14 gauge unknown"),
],
       "Clamp-height gauge (form is a guess). Sockets: grip, centre (sits on the hub).")
def _gauge(lod):
    mb = MeshBuilder()
    mb.box((3.5, 0, 0.6), (8.0, 0.75, 0.25), "mat.steel_machined")
    mb.box((7.0, 0, 0.25), (0.5, 0.75, 0.5), "mat.steel_machined")
    mb.cyl(0.6, 0.6, seg(lod, 10, 6, 6), "mat.steel_machined", tr(0, 0, 0.1))
    mb.box((3.0, 0, 1.4), (3.0, 0.6, 1.4), "mat.wood_oiled")
    return {"mesh": mb, "sockets": [("grip", (3.0, 0, 2.1)), ("centre", (0, 0, 0))]}


# ================================================================== BUILD

def _mats(mb):
    return {m for _, m in mb.faces}


def build_one(spec, out_root):
    clear_scene()
    aid = spec["id"]
    cls = aid.split(".")[0]
    root = empty(aid)
    root["state"] = spec["state"]
    root["assetId"] = aid
    tris = []
    bbox = None
    parts_tris = {}
    mats = set()
    for lod in (0, 1, 2):
        res = spec["fn"](lod)
        mb = res["mesh"]
        t = mb.tris()
        mats |= _mats(mb)
        part_objs = res.get("parts", {})
        for pname, (pmb, pivot, extras) in part_objs.items():
            t += pmb.tris()
            mats |= _mats(pmb)
        tris.append(t)
        to_object("%s_lod%d" % (aid, lod), mb, root)
        for pname, (pmb, pivot, extras) in part_objs.items():
            if pmb.tris() == 0:
                continue
            po = to_object("%s/%s_lod%d" % (aid, pname, lod), pmb, root)
            po.location = Vector(pivot) * IN
            for k, v in extras.items():
                po[k] = v
            parts_tris.setdefault(pname, []).append(pmb.tris())
        if lod == 0:
            allmb = MeshBuilder()
            allmb.extend(mb)
            for pname, (pmb, pivot, extras) in part_objs.items():
                allmb.extend(pmb, Matrix.Translation(Vector(pivot)))
            bbox = bbox_gltf(allmb)
            for name, loc in res.get("sockets", []):
                empty("%s_socket_%s" % (aid, name), loc, root)
            if "pick" in res:
                a, b = res["pick"]
                pm = MeshBuilder()
                pm.box_between(a, b, "mat.pick")
                po = to_object("%s_pick" % aid, pm, root)
                po["pick"] = True
    path = os.path.join(out_root, cls, "src", aid + ".glb")
    export_glb(root, path)
    sources = sorted({d.get("source") for d in spec["dims"] if d.get("source") not in (None, "estimate")})
    n_est = sum(1 for d in spec["dims"] if d.get("source") == "estimate")
    entry = {
        "id": aid,
        "file": "assets/%s/%s.glb" % (cls, aid),
        "class": cls,
        "bbox_m": bbox,
        "triangles": tris,
        "textures": [],
        "materials": sorted(m for m in mats if m != "mat.pick"),
        "uv0": "metres (1 UV unit = 1 m): lathe walls unrolled, flat rings and caps planar, prisms unrolled, boxes box-projected",
        "state": spec["state"],
        "sources": sources,
        "photoRefs": spec["photoRefs"],
        "rights": RIGHTS,
        "generator": GENERATOR,
        "dimensions": spec["dims"],
        "dimensionsEstimated": "%d of %d" % (n_est, len(spec["dims"])),
        "notes": spec["notes"],
    }
    if tris[0] and tris[2] / tris[0] > 0.08:
        entry["lodNote"] = spec.get("lodNote") or (
            "lod2 is %.0f %% of lod0 (%d of %d triangles): the asset is small and lod2 is already its "
            "closed box/prism silhouette; the instance count, not the per-instance count, drives the cost."
            % (100.0 * tris[2] / tris[0], tris[2], tris[0]))
    elif spec.get("lodNote"):
        entry["lodNote"] = spec["lodNote"]
    if parts_tris:
        entry["childParts"] = {k: v for k, v in parts_tris.items()}
    return entry


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = None
    if "--only" in argv:
        only = argv[argv.index("--only") + 1]
    out_root = os.path.join(REPO, "assets")
    entries = []
    for spec in REGISTRY:
        if only and not spec["id"].startswith(only):
            continue
        e = build_one(spec, out_root)
        print("built %-40s tris %s" % (e["id"], e["triangles"]))
        entries.append(e)
    # merge into the manifest (keeps entries written by other builders; bytes and
    # compression are filled in by world/tools/pack_mach.ts)
    import json
    mpath = os.path.join(out_root, "manifest.json")
    if os.path.exists(mpath):
        with open(mpath) as f:
            man = json.load(f)
    else:
        man = {"schema": "manifest/0.1",
               "note": "One entry per shipped asset; see docs/interfaces/world_scene.md sec.6.",
               "assets": []}
    byid = {a["id"]: a for a in man["assets"]}
    for e in entries:
        old = byid.get(e["id"], {})
        for k in ("bytes", "compression"):
            if k in old:
                e[k] = old[k]
        byid[e["id"]] = e
    man["assets"] = sorted(byid.values(), key=lambda a: a["id"])
    write_json(mpath, man)


if __name__ == "__main__":
    main()
