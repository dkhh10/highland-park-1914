"""Slice 1 (flywheel-magneto line) machinery, props and parts, both states.

Run headless from the repository root:

    blender -b --factory-startup -P world/blender/build_magneto.py -- [--only <id-prefix>]

Writes assets/{mach,prop,part}/<id>.glb and merges entries into assets/manifest.json. Deterministic: no random numbers
except a seeded generator for bulk-parts heaps.

Every dimension is either read from a sim parameter (one truth per dimension,
world_scene.md sec.1), cited to a source id with a locator, or marked
`estimate` with a reason. The citations are written into the manifest entry of
each asset (`dimensions`).
"""

import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from lib_mach import (IN, MeshBuilder, bbox_gltf, clear_scene, empty,  # noqa: E402
                      export_glb, rotx, roty, rotz, to_object, tr, write_json)

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
GENERATOR = "world/blender/build_magneto.py"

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

# Estimates (reasons recorded in the manifest)
OUTER_SCREW_R = 7.0   # S135: outer tapped holes on a circle of about 14 in
BOLT_R = 3.95         # estimate: inside the V apex, clear of the triple-gear pins
APEX_R = 3.45
LEG_END_R = 7.2
LEG_HALF_ANGLE = 6.0  # deg at the outer end
MAG_W = 0.75
MAG_T = 0.625         # thinner than 3/4 in before Sep 1914 (S136)
FACE_Z = 1.0          # magnet seating face, recessed 0.75 in below the rim top
PIN_R = 2.85
BAY_B = 60.0          # gray-iron standard spacing, estimate
CHAIN_LINK = 2.0      # detachable-link chain pitch, estimate
SPROCKET_TEETH = 12

REVS_TO_SEAT = float(PARAMS["magneto.A.fastener.revs_to_seat"]["value"])
TPI = 24.0  # S001 p.278-279: 3/8-24 and No.14-24
STARTED_RISE = (REVS_TO_SEAT - 2) / TPI  # head height above seat after a 2-rev finger start

PHOTO_A = ["R001", "R002"]
PHOTO_B = ["R002", "R003", "R004"]
RIGHTS = ("Procedural geometry and factor-only materials authored by script; no "
          "photograph or restricted source is embedded or used as texture input.")

REGISTRY = []


def asset(aid, state, photo_refs, dims, notes=""):
    def deco(fn):
        REGISTRY.append(dict(id=aid, state=state, photoRefs=photo_refs,
                             dims=dims, notes=notes, fn=fn))
        return fn
    return deco


def seg(lod, s0, s1, s2):
    return (s0, s1, s2)[lod]


# =================================================================== PARTS
# Flywheel T-701 and the magneto build-up. Flywheel lies face up (magnet face
# up, as on the line in R001), origin at the bottom-face centre.

def flywheel_body(mb, lod):
    n = seg(lod, 48, 24, 12)
    rim_in = LEG_END_R + 0.1
    prof = [(1.05, 0.0), (FW_R - 0.25, 0.0), (FW_R, 0.25), (FW_R, FW_T - 0.2),
            (FW_R - 0.15, FW_T), (rim_in + 0.1, FW_T), (rim_in, FW_T - 0.2),
            (rim_in, FACE_Z), (1.9, FACE_Z), (1.8, FACE_Z + 0.15),
            (1.8, FACE_Z + 0.55), (1.05, FACE_Z + 0.55), (1.05, 0.0)]
    if lod == 2:
        prof = [(1.05, 0.0), (FW_R, 0.0), (FW_R, FW_T), (rim_in, FW_T),
                (rim_in, FACE_Z), (1.05, FACE_Z), (1.05, 0.0)]
    mb.lathe(prof, n, "mat.cast_iron_machined", cap_top=False, cap_bottom=False)
    if lod < 2:
        # three triple-gear pins (pressed in before the line, S107 / S001 p.277)
        for k in range(3):
            a = math.radians(90 + 120 * k)
            m = tr(PIN_R * math.cos(a), PIN_R * math.sin(a), FACE_Z)
            mb.cyl(0.5, 0.3, seg(lod, 12, 8, 6), "mat.cast_iron_machined", m)
            mb.cyl(PIN_D / 2, 1.6, seg(lod, 10, 6, 6), "mat.steel_machined", m)
    if lod == 0:
        # tapped holes, drawn as dark discs flush with the face
        for i in range(N_MAG):
            a = math.radians(i * 360 / N_MAG)
            mb.disc(0.19, 6, "mat.hole_dark",
                    tr(BOLT_R * math.cos(a), BOLT_R * math.sin(a), FACE_Z + 0.005))
            b = a + math.radians(180 / N_MAG)
            mb.disc(0.12, 6, "mat.hole_dark",
                    tr(OUTER_SCREW_R * math.cos(b), OUTER_SCREW_R * math.sin(b), FACE_Z + 0.005))


def magnet_v(mb, lod, mtx):
    """One V magnet lying flat, apex towards -> origin, axis along +X.
    Built in its own frame: apex at x = APEX_R; legs out to LEG_END_R."""
    d = math.radians(LEG_HALF_ANGLE)
    ax = Vector((APEX_R, 0, 0))
    for s in (-1, 1):
        e = Vector((LEG_END_R * math.cos(d), s * LEG_END_R * math.sin(d), 0))
        u = (e - ax).normalized()
        nrm = Vector((-u.y, u.x, 0)) * (MAG_W / 2)
        a0 = ax - u * 0.25
        poly = [(a0 - nrm).to_2d(), (e - nrm).to_2d(), (e + nrm).to_2d(), (a0 + nrm).to_2d()]
        h = MAG_T if lod < 2 else 0.05
        z0 = 0.0 if lod < 2 else MAG_T - 0.05
        mb.prism([tuple(p) for p in poly], h, "mat.magnet_steel", mtx, z0)


def washer(mb, lod, mtx):
    mb.tube(0.4375, 0.2, 0.065, seg(lod, 10, 6, 6), "mat.steel_machined", mtx)


def magnet_bolt(mb, lod, mtx, seated=True):
    """3/8-24 magnet bolt with drilled hex head; mtx at the washer top."""
    rise = 0.0 if seated else STARTED_RISE
    if lod == 0 and rise > 0:
        mb.cyl(0.1875, rise, 8, "mat.steel_machined", mtx)
    mb.hexagon(0.5625, 0.25, "mat.steel_machined", mtx, z0=rise)
    if lod == 0:
        # cross-drilled lock-wire hole (S134 "drilled head"), dark disc each side
        for s in (-1, 1):
            mb.box((0, s * 0.27, rise + 0.125), (0.09, 0.02, 0.09), "mat.hole_dark", mtx)


def spool(mb, lod, mtx):
    """Magnet support spool (brass per S132 p.52), height = magnet thickness."""
    if lod == 0:
        prof = [(0.12, 0.0), (0.24, 0.0), (0.24, 0.08), (0.17, 0.12),
                (0.17, MAG_T - 0.12), (0.24, MAG_T - 0.08), (0.24, MAG_T), (0.12, MAG_T)]
        mb.lathe(prof, 10, "mat.brass", mtx, True, True)
    else:
        mb.cyl(0.22, MAG_T, 6, "mat.brass", mtx)


def clamp(mb, lod, mtx):
    """Magnet clamp plate, tangential, bridging two adjacent magnet ends."""
    mb.box((0, 0, 0.06), (0.55, 1.55, 0.12), "mat.steel_dark", mtx)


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
    ("lockwired08", dict(m=16, b=16, s=16, c=16, r=16, w=8)),
    ("lockwired16", dict(m=16, b=16, s=16, c=16, r=16, w=16)),
]


def build_flywheel_stage(lod, st):
    mb = MeshBuilder()
    flywheel_body(mb, lod)
    m, b, s = st.get("m", 0), st.get("b", 0), st.get("s", 0)
    c, r, w = st.get("c", 0), st.get("r", 0), st.get("w", 0)
    step = 360.0 / N_MAG
    top = FACE_Z + MAG_T
    for i in range(m):
        th = i * step
        magnet_v(mb, lod, rotz(th) @ tr(0, 0, FACE_Z))
        if lod < 2:
            a = math.radians(th)
            p = (BOLT_R * math.cos(a), BOLT_R * math.sin(a))
            washer(mb, lod, tr(p[0], p[1], top))
            magnet_bolt(mb, lod, tr(p[0], p[1], top + 0.065) @ rotz(th), seated=i < b)
    if lod < 2:
        for i in range(max(s, c)):
            a = math.radians(i * step + step / 2)
            p = (OUTER_SCREW_R * math.cos(a), OUTER_SCREW_R * math.sin(a))
            if i < s:
                spool(mb, lod, tr(p[0], p[1], FACE_Z))
            if i < c:
                clamp(mb, lod, tr(p[0], p[1], top) @ rotz(math.degrees(a)))
                brass_screw(mb, lod, tr(p[0], p[1], top + 0.12) @ rotz(math.degrees(a) + 90),
                            seated=i < r)
    if lod == 0 and w:
        # lock wire through pairs of drilled bolt heads (INFERENCE ONLY, see manifest)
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
    DE("magnet bolt hole circle", 2 * BOLT_R, "in",
       "not on the partial drawing; placed inside the V apex and clear of the triple-gear pins"),
    DE("triple-gear pin circle radius", PIN_R, "in",
       "pins must clear a transmission driven gear of about 1.5 in radius; photo R001 shows them close to the hub"),
    DE("pin projection above face", 1.6, "in", "R001 bare flywheel, scaled against the 16 in OD"),
    DE("magnet face recess below rim top", FW_T - FACE_Z, "in",
       "R001: magnets sit about flush with the rim; rim lip visible on the bare flywheel"),
    DE("magnet bar section", "%.3f x %.3f" % (MAG_W, MAG_T), "in",
       "thinner than 3/4 in before 4 Sep 1914 (S136); width scaled from R001 (32 legs read as spokes)"),
    DE("magnet V geometry", "apex r %.2f, legs to r %.2f, +/-%g deg" % (APEX_R, LEG_END_R, LEG_HALF_ANGLE), "in",
       "radial V pattern in R001; ends must leave room for a support spool between neighbours"),
    DE("bolt head", "hex 9/16 AF x 1/4", "in", "period US-standard heads were larger (11/16); reduced to fit inside the V"),
    DE("started fastener rise", round(STARTED_RISE, 3), "in",
       "(revs_to_seat - 2 finger revolutions) / 24 tpi; revs_to_seat from magneto.A.fastener.revs_to_seat"),
    DE("lock wire", "pairs of bolt heads", "-",
       "INFERENCE ONLY from drilled heads (S134); no text or photo shows lock wire on the line"),
]

for _sid, _st in STAGES:
    def _mk(st=_st):
        def fn(lod):
            return {"mesh": build_flywheel_stage(lod, st),
                    "sockets": [("base", (0, 0, 0)),
                                ("grip_l", (0, -FW_R, FW_T / 2)),
                                ("grip_r", (0, FW_R, FW_T / 2))]}
        return fn
    asset("part.flywheel." + _sid, "AB", PHOTO_A, FLYWHEEL_DIMS,
          "Visual stage of the flywheel-magneto build-up; stage after each operation is mapped in "
          "world/layout/magneto_<state>.json (stages.afterOp).")(_mk())


# individual small parts (bins, boards, close-ups)

@asset("part.magnet.v", "AB", ["R001"], FLYWHEEL_DIMS[2:3] + FLYWHEEL_DIMS[10:12])
def _magnet(lod):
    mb = MeshBuilder()
    magnet_v(mb, min(lod, 1), tr(-(APEX_R + LEG_END_R) / 2, 0, 0))
    return {"mesh": mb, "sockets": [("grip", (0, 0, MAG_T))]}


@asset("part.bolt.magnet", "AB", ["R001"], [FLYWHEEL_DIMS[4], FLYWHEEL_DIMS[13]])
def _bolt(lod):
    mb = MeshBuilder()
    mb.cyl(0.1875, 0.75, seg(lod, 8, 6, 4), "mat.steel_machined")
    magnet_bolt(mb, lod, tr(0, 0, 0.75))
    return {"mesh": mb, "sockets": [("tip", (0, 0, 0)), ("head", (0, 0, 1.0))]}


@asset("part.washer.magnet", "AB", ["R001"], [DE("washer", "7/8 OD x 0.065", "in", "standard washer for a 3/8 bolt")])
def _washer(lod):
    mb = MeshBuilder()
    washer(mb, lod, tr(0, 0, 0))
    return {"mesh": mb, "sockets": []}


@asset("part.spool.support", "AB", ["R001"], [DE("spool", "0.48 dia x magnet thickness", "in",
                                                 "must fit between neighbouring magnet ends; brass per S132 p.52")])
def _spool(lod):
    mb = MeshBuilder()
    spool(mb, lod, tr(0, 0, 0))
    return {"mesh": mb, "sockets": []}


@asset("part.clamp.magnet", "AB", ["R001"], [DE("clamp plate", "1.55 x 0.55 x 0.12", "in",
                                                "bridges two magnet ends; S134 item 3277 'clamp (plate), small'")])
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

YZX = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # (u,v,w) -> (w,u,v)

BIN_Y = 14.0  # trough centre outboard of the near rail (R001: bins protrude past the near rail)
PIPE_15 = 1.9 / 2    # 1-1/2 in nominal pipe, OD 1.900 in (period standard sizes)
PIPE_2 = 2.375 / 2   # 2 in nominal pipe


def floor_flange(mb, lod, x, y):
    mb.cyl(2.5, 0.5, seg(lod, 12, 8, 6), "mat.pipe_painted", tr(x, y, 0))
    mb.cyl(1.35, 1.6, seg(lod, 10, 8, 6), "mat.pipe_painted", tr(x, y, 0.5))


def pipe_tee(mb, lod, p):
    mb.cyl(PIPE_15 + 0.3, 2.6, seg(lod, 10, 6, 6), "mat.pipe_painted", tr(p[0], p[1], p[2] - 1.3))


def slide_cross_section(mb, lod, x, H, braces=False):
    """One leg pair + cross pipe at station x (pipe construction)."""
    ps = seg(lod, 10, 6, 4)
    for y in (-6.0, 6.0):
        floor_flange(mb, lod, x, y)
        mb.rod((x, y, 0.5), (x, y, H - 2.5), PIPE_15, ps, "mat.pipe_painted")
        if lod < 2:
            pipe_tee(mb, lod, (x, y, H - 2.5))
            pipe_tee(mb, lod, (x, y, 7.0))
    mb.rod((x, -9.5, H - 2.5), (x, 11.0, H - 2.5), PIPE_15, ps, "mat.pipe_painted")
    mb.rod((x, -6, 7.0), (x, 6, 7.0), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    if braces:
        # diagonal cross bracing seen on the remaining pipe stand (R002)
        mb.rod((x, -6, 7.5), (x, 6, H - 3.5), PIPE_15 * 0.6, ps, "mat.pipe_painted")
        mb.rod((x, 6, 7.5), (x, -6, H - 3.5), PIPE_15 * 0.6, ps, "mat.pipe_painted")


def slide_runs(mb, lod, x0, x1, H, braces=False):
    """Longitudinal members between x0 and x1."""
    ps = seg(lod, 10, 6, 4)
    L = x1 - x0
    # two angle-bar rails, top flange at H, vertical legs outboard
    for s in (-1, 1):
        y = s * 5.0
        # L section: horizontal flange (flywheel bears on it) + outboard vertical leg
        mb.box_between((x0, y - 0.75, H - 0.1875), (x1, y + 0.75, H), "mat.steel_dark")
        yo = y + s * 0.75
        mb.box_between((x0, min(yo, yo - s * 0.1875), H - 1.5),
                       (x1, max(yo, yo - s * 0.1875), H - 0.1875), "mat.steel_dark")
    # near-side (bin side, +Y) pipe stringer and worker-side stringer
    mb.rod((x0, 11.0, H - 1.2), (x1, 11.0, H - 1.2), PIPE_2, ps, "mat.pipe_painted")
    mb.rod((x0, -9.5, H - 1.6), (x1, -9.5, H - 1.6), PIPE_15, ps, "mat.pipe_painted")
    # lower stretchers
    for y in (-6.0, 6.0):
        mb.rod((x0, y, 7.0), (x1, y, 7.0), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    # rail supports on the cross pipe (short posts)
    if lod < 2:
        for s in (-1, 1):
            for x in (x0 + 0.5,):
                mb.box_between((x - 0.75, s * 5.0 - 0.75, H - 2.5), (x + 0.75, s * 5.0 + 0.75, H - 1.5),
                               "mat.cast_iron_raw")
    # bin hangers: flat straps from the near stringer
    if lod < 2:
        for k in range(1, 3):
            x = x0 + L * k / 3
            mb.box_between((x - 0.5, 11.0 - 0.1, H - 7.0), (x + 0.5, 11.0 + 0.1, H - 1.2), "mat.steel_dark")


SLIDE_DIMS_A = [
    DP("rail top height", "magneto.A.line.height"),
    DP("bay length = pipe-leg spacing", "magneto.A.line.pipe_leg_spacing"),
    DP("construction", "magneto.A.line.construction"),
    DE("rail gauge", 10.0, "in", "two angle rails under a 16 in flywheel (R001), centres 10 in"),
    DE("pipe sizes", "1-1/2 and 2 in nominal", "-", "scaled from R001 against the 16 in flywheel"),
    DE("leg pair spread", 12.0, "in", "R001: legs under the rails, floor flanges"),
    DE("angle rail section", "1-1/2 x 1-1/2 x 3/16", "in", "R001 scale"),
]


@asset("mach.magneto.slide_a.bay", "A", PHOTO_A, SLIDE_DIMS_A,
       "One repeating bay of the 1913 hand-slide (pipe construction): leg pair at the bay's west "
       "end (x = -L/2), rails and stringers to the next bay. Instance along the line; finish with "
       "mach.magneto.slide_a.end. Worker side is the asset front (+Z glTF). Bins: prop.bin.trough.")
def _slide_a_bay(lod):
    mb = MeshBuilder()
    L = BAY_A
    slide_cross_section(mb, lod, -L / 2, H_A)
    slide_runs(mb, lod, -L / 2, L / 2, H_A)
    return {"mesh": mb, "sockets": [("railtop", (-L / 2, 0, H_A)),
                                    ("bin", (0, BIN_Y, H_A - 6.0))],
            "pick": ((-L / 2, -12, 0), (L / 2, 14, H_A + 2))}


@asset("mach.magneto.slide_a.end", "A", PHOTO_A, SLIDE_DIMS_A[:1] + SLIDE_DIMS_A[3:] + [
    DE("end stop", "4 x 12 x 2", "in", "not visible in R001; a stop is needed at the slide ends")],
       "End leg pair and end stop of the 1913 slide; origin at the leg pair. Use at both ends.")
def _slide_a_end(lod):
    mb = MeshBuilder()
    slide_cross_section(mb, lod, 0, H_A)
    mb.box_between((-1.0, -6.5, H_A), (1.0, 6.5, H_A + 2.0), "mat.wood_oiled")
    return {"mesh": mb, "sockets": [], "pick": ((-3, -12, 0), (3, 14, H_A + 2))}


# ---------------------------------------------------- 1914 chain line (B)

SPR_RP = CHAIN_LINK / (2 * math.sin(math.pi / SPROCKET_TEETH))  # pitch radius
CHAIN_Z_OFF = 0.75  # chain pitch line below rail top
RETURN_Z_B = H_B - CHAIN_Z_OFF - 2 * SPR_RP

LINE_B_DIMS = [
    DP("rail top height", "magneto.B.line.height"),
    DP("construction", "magneto.B.line.construction"),
    DP("work pitch (lug spacing)", "magneto.B.work.pitch"),
    DE("standard spacing (bay length)", BAY_B, "in",
       "R004 shows standards a few feet apart; not measurable at the scan resolution"),
    DE("standard form", "cast frame with panel opening, 22 in spread at the feet", "-",
       "R004 lower right: framed cast standards; R003 caption 'gray-iron and angle-bar construction'"),
    DE("rail section", "2 x 2 x 1/4 angle, gauge 10 in", "in", "same flywheel support as 1913"),
    DE("chain", "detachable-link, %.1f in link pitch, %d-tooth sprockets" % (CHAIN_LINK, SPROCKET_TEETH), "-",
       "type not stated in S001; detachable malleable chain was the common conveyor chain of the period"),
    DE("return strand height", round(RETURN_Z_B, 2), "in",
       "directly under the top strand around the sprockets; R003 caption mentions 'the bottom line of the driving chain'"),
]


def gray_standard(mb, lod, x, H, width_foot=22.0, width_top=16.0):
    """Cast gray-iron standard: two tapered legs, top crosshead, mid tie, feet."""
    t = 1.25
    for s in (-1, 1):
        poly = [(s * width_foot / 2 - 1.5, 0), (s * width_foot / 2 + 1.5, 0),
                (s * width_top / 2 + 1.0, H - 3.0), (s * width_top / 2 - 1.0, H - 3.0)]
        # legs: CCW profile in (y, z), extruded along X
        mb.prism(poly, t, "mat.cast_iron_painted", tr(x - t / 2, 0, 0) @ YZX)
        # foot pad
        mb.box((x, s * width_foot / 2, 0.4), (5.0, 4.0, 0.8), "mat.cast_iron_painted")
    # crosshead under the rails
    mb.box((x, 0, H - 2.25), (2.5, width_top + 4.0, 1.5), "mat.cast_iron_painted")
    # mid tie and lower tie (frame panels seen in R004)
    mb.box((x, 0, H * 0.45), (t, width_top + 3.0, 1.5), "mat.cast_iron_painted")
    if lod < 2:
        mb.box((x, 0, 4.0), (t, width_foot - 2.0, 1.5), "mat.cast_iron_painted")
        # stiffening flange ribs on the legs
        for s in (-1, 1):
            mb.box((x, s * (width_foot + width_top) / 4, H * 0.5), (3.0, 0.5, H * 0.9),
                   "mat.cast_iron_painted")




def chain_runs(mb, lod, x0, x1, H):
    """Rails, chain guide channel and return guide between x0 and x1 (no chain)."""
    for s in (-1, 1):
        y = s * 5.0
        mb.box_between((x0, y - 1.0, H - 0.25), (x1, y + 1.0, H), "mat.steel_dark")
        yo = y + s * 1.0
        mb.box_between((x0, min(yo, yo - s * 0.25), H - 2.0), (x1, max(yo, yo - s * 0.25), H - 0.25),
                       "mat.steel_dark")
    # top-strand guide: a shallow channel the chain slides in
    zc = H - CHAIN_Z_OFF
    mb.box_between((x0, -1.2, zc - 0.9), (x1, 1.2, zc - 0.6), "mat.steel_dark")
    if lod < 2:
        for s in (-1, 1):
            mb.box_between((x0, s * 1.2 - 0.12, zc - 0.9), (x1, s * 1.2 + 0.12, zc - 0.1), "mat.steel_dark")
    # return guide angle
    zr = RETURN_Z_B
    mb.box_between((x0, -1.0, zr - 0.9), (x1, 1.0, zr - 0.65), "mat.steel_dark")


@asset("mach.magneto.line_b.bay", "B", PHOTO_B, LINE_B_DIMS,
       "One repeating bay of the 1914 high line: gray-iron standard at x = -L/2, angle-bar rails, "
       "chain guide and return guide. The chain itself is mach.magneto.chain.segment, placed by "
       "the runtime from the simulated chain position.")
def _line_b_bay(lod):
    mb = MeshBuilder()
    L = BAY_B
    gray_standard(mb, lod, -L / 2, H_B)
    chain_runs(mb, lod, -L / 2, L / 2, H_B)
    # bracket arms off the near rail carrying the parts trough (estimate)
    for x in (-L / 3, L / 3):
        mb.box_between((x - 0.75, 6.0, H_B - 2.25), (x + 0.75, BIN_Y + 5.5, H_B - 1.75), "mat.steel_dark")
        if lod < 2:
            for y in (BIN_Y - 5.1, BIN_Y + 5.1):
                mb.box_between((x - 0.5, y - 0.1, H_B - 7.0), (x + 0.5, y + 0.1, H_B - 1.75), "mat.steel_dark")
    return {"mesh": mb, "sockets": [("railtop", (-L / 2, 0, H_B)),
                                    ("chainline", (-L / 2, 0, H_B - CHAIN_Z_OFF)),
                                    ("bin", (0, BIN_Y, H_B - 6.0))],
            "pick": ((-L / 2, -12, 0), (L / 2, BIN_Y + 6, H_B + 2))}


@asset("mach.magneto.line_b.pipe_bay", "B", ["R002"], [
    DP("rail top height", "magneto.B.line.height"),
    DP("construction (west end pipe)", "magneto.B.line.construction"),
    DP("bay length = pipe-leg spacing (1913 value reused)", "magneto.A.line.pipe_leg_spacing"),
    DE("diagonal bracing", "cross braces in the leg plane", "-", "R002: vertical tubes with diagonal cross bracing"),
] + LINE_B_DIMS[5:7],
       "The 'old pipe construction' that S001 p.109 says remained at the west end, raised to the "
       "1914 rail height, with the chain guide. Same frame as the 1913 bay plus bracing.")
def _line_b_pipe_bay(lod):
    mb = MeshBuilder()
    L = BAY_A
    slide_cross_section(mb, lod, -L / 2, H_B, braces=True)
    # pipe stringers and lower stretchers from the 1913 frame
    ps = seg(lod, 10, 6, 4)
    mb.rod((-L / 2, 11.0, H_B - 1.2), (L / 2, 11.0, H_B - 1.2), PIPE_2, ps, "mat.pipe_painted")
    mb.rod((-L / 2, -9.5, H_B - 1.6), (L / 2, -9.5, H_B - 1.6), PIPE_15, ps, "mat.pipe_painted")
    for y in (-6.0, 6.0):
        mb.rod((-L / 2, y, 7.0), (L / 2, y, 7.0), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    chain_runs(mb, lod, -L / 2, L / 2, H_B)
    return {"mesh": mb, "sockets": [("railtop", (-L / 2, 0, H_B)),
                                    ("chainline", (-L / 2, 0, H_B - CHAIN_Z_OFF)),
                                    ("bin", (0, BIN_Y, H_B - 6.0))],
            "pick": ((-L / 2, -12, 0), (L / 2, 14, H_B + 2))}


def sprocket(mb, lod, mtx):
    """Sprocket in its own frame: axis along Y (across the line), centre at origin."""
    m = mtx @ rotx(90)
    mb.gear(SPR_RP - 0.45, SPR_RP + 0.45, SPROCKET_TEETH, 1.0, "mat.cast_iron_raw", m, z0=-0.5)
    mb.cyl(1.6, 3.0, seg(lod, 12, 8, 6), "mat.cast_iron_raw", m, z0=-1.5)


def chain_link(mb, lod, x, p, mtx):
    """One detachable link of pitch p starting at x (pitch line at z=0)."""
    for s in (-1, 1):
        mb.box_between((x, s * 0.55 - 0.12, -0.3), (x + p, s * 0.55 + 0.12, 0.3), "mat.cast_iron_raw", mtx)
    if lod < 2:
        mb.rod((x + p, -0.67, 0), (x + p, 0.67, 0), 0.22, seg(lod, 8, 6, 4), "mat.cast_iron_raw")


@asset("mach.magneto.chain.segment", "B", PHOTO_B, [
    DP("segment length = work pitch", "magneto.B.work.pitch"),
    DP("chain speed (runtime motion)", "magneto.B.conveyor.speed"),
    LINE_B_DIMS[6],
    DE("lug (pusher dog)", "0.75 x 1.2, top 1.25 in above rail", "in",
       "carrier design not visible (magneto_estimates.md sec.6); a dog pushing the rim fits the pitch estimate"),
],
       "One work pitch of chain with one pusher lug, origin on the chain pitch line at the lug. "
       "The runtime instances it every pitch along the top strand (and upside down along the "
       "return strand) at the simulated chain distance. Socket 'unit' is the flywheel seat "
       "(bottom centre) pushed by this lug; the chain runs towards +X.")
def _chain_segment(lod):
    mb = MeshBuilder()
    n = max(1, round(PITCH_B / CHAIN_LINK))
    p = PITCH_B / n
    if lod < 2:
        for k in range(n):  # links trail the lug (chain runs towards +X)
            chain_link(mb, lod, -(k + 1) * p, p, None)
    else:
        mb.box_between((-PITCH_B, -0.65, -0.3), (0, 0.65, 0.3), "mat.cast_iron_raw")
    # pusher lug on the attachment link
    top = CHAIN_Z_OFF + 1.25
    mb.box_between((-0.375, -0.6, -0.3), (0.375, 0.6, top), "mat.cast_iron_raw")
    return {"mesh": mb, "sockets": [("unit", (0.375 + FW_R, 0, CHAIN_Z_OFF))]}


@asset("mach.magneto.line_b.drive", "B", ["R004"], [
    DS("drive arrangement", "chain belt-driven to a worm shaft, worm gear on the outside (rear) end of the sprocket shaft",
       "-", "S001", "p.110 lower caption (leaf 133)", "high"),
    DP("rail top height", "magneto.B.line.height"),
    DP("chain speed", "magneto.B.conveyor.speed"),
    LINE_B_DIMS[6],
    DE("worm gear", "40 teeth, 13 in dia; single-start worm", "-",
       "ratio chosen so a period line-shaft pulley speed (about 70 rpm) gives 44 in/min; not sourced"),
    DE("belt pulleys", "fast and loose, 12 in dia x 4 in face", "in",
       "period practice for starting and stopping a belt-driven machine; not visible in R004"),
    DE("frame", "cast bed on two standards, 30 in long", "in", "R004 shows a dark housing at the line end"),
],
       "East (head) end: drive sprocket on a cross shaft, worm wheel on its rear end, worm shaft "
       "with fast and loose pulleys belted from the overhead line shaft. Rotating children carry "
       "extras.spin so the runtime turns them with the simulated chain (sprocket) or the line "
       "shaft (pulley). Socket 'belt' is the top of the driven pulley.")
def _drive(lod):
    mb = MeshBuilder()
    H = H_B
    zc = H - CHAIN_Z_OFF - SPR_RP  # sprocket centre
    gray_standard(mb, lod, -12.0, H)
    gray_standard(mb, lod, 12.0, H)
    chain_runs(mb, lod, -30.0, 0.0, H)
    # bearing pedestals for the sprocket shaft on both sides, rear bracket for the worm
    for y in (-9.0, 9.0, 21.0):
        mb.box((0, y, zc - 2.0), (5.0, 3.0, 4.0), "mat.cast_iron_painted")
        mb.box((0, y, (zc - 4.0) / 2), (3.0, 2.0, zc - 4.0), "mat.cast_iron_painted")
        mb.box((0, y, 0.5), (8.0, 6.0, 1.0), "mat.cast_iron_painted")
    # worm shaft bearings (shaft along X, below the worm wheel at y = 21)
    wz = zc - 6.5 - 1.2
    for x in (-8.0, 10.0):
        mb.box((x, WORM_Y, wz - 1.5), (3.0, 3.0, 3.0), "mat.cast_iron_painted")
        mb.box((x, WORM_Y, (wz - 3.0) / 2), (2.5, 2.5, wz - 3.0), "mat.cast_iron_painted")
        mb.box((x, WORM_Y, 0.5), (6.0, 6.0, 1.0), "mat.cast_iron_painted")
    # rotating sprocket assembly (shaft along Y)
    spr = MeshBuilder()
    sprocket(spr, lod, tr(0, 0, 0))
    spr.rod((0, -11.0, 0), (0, 22.5, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    # worm wheel on the rear (outside) end
    spr.gear(6.2, 6.6, seg(lod, 40, 20, 12), 1.5, "mat.cast_iron_raw", tr(0, WORM_Y, 0) @ rotx(-90), z0=-0.75)
    spr.cyl(2.0, 3.0, seg(lod, 12, 8, 6), "mat.cast_iron_raw", tr(0, WORM_Y, 0) @ rotx(-90), z0=-1.5)
    # worm + shaft + pulleys (shaft along X)
    wrm = MeshBuilder()
    wrm.rod((-11.0, 0, 0), (20.0, 0, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    wrm.rod((-2.5, 0, 0), (2.5, 0, 0), 1.2, seg(lod, 12, 8, 6), "mat.steel_machined")
    for x0, mat in ((12.0, "mat.cast_iron_raw"), (16.5, "mat.cast_iron_raw")):
        wrm.lathe([(5.6, 0), (6.0, 0), (6.0, 4.0), (5.6, 4.0), (5.6, 0)], seg(lod, 32, 16, 10), mat,
                  tr(x0, 0, 0) @ roty(90), False, False)
        if lod < 2:
            for k in range(3):
                a = k * 60
                wrm.box((x0 + 2.0, 0, 0), (1.2, 0.8, 9.6), "mat.cast_iron_raw",
                        tr(0, 0, 0) @ _rot_about_x(a, x0 + 2.0))
        wrm.cyl(1.6, 4.0, seg(lod, 10, 8, 6), mat, tr(x0, 0, 0) @ roty(90))
    return {"mesh": mb,
            "parts": {
                "sprocket": (spr, (0, 0, zc), {"spin": {"axis_gltf": [0, 0, -1], "drivenBy": "chain",
                                                         "radiansPerChainMetre": round(1 / (SPR_RP * IN), 4)}}),
                "worm": (wrm, (0, WORM_Y, wz), {"spin": {"axis_gltf": [1, 0, 0], "drivenBy": "chain",
                                                        "radiansPerChainMetre": round(40 / (SPR_RP * IN), 3),
                                                        "note": "fast pulley turns with the worm; when the "
                                                                "chain is stopped the belt is on the loose pulley"}}),
            },
            "sockets": [("belt", (14.0, WORM_Y, wz + 6.0)), ("chainline", (0, 0, H - CHAIN_Z_OFF)),
                        ("railtop", (-30.0, 0, H))],
            "pick": ((-30, -12, 0), (24, 24, H + 2))}


WORM_Y = 18.5  # plane of the worm wheel on the rear end of the sprocket shaft


def _rot_about_x(deg, x):
    return tr(x, 0, 0) @ rotx(deg) @ tr(-x, 0, 0)


@asset("mach.magneto.line_b.tail", "B", ["R002"], [
    DP("rail top height", "magneto.B.line.height"),
    LINE_B_DIMS[6],
    DE("take-up", "screw take-up bearings, 6 in travel", "in", "needed for any chain conveyor; not visible in photos"),
],
       "West (tail) end of the chain: idler sprocket in screw take-up bearings on a gray-iron "
       "standard. Rotating child 'sprocket' turns with the chain.")
def _tail(lod):
    mb = MeshBuilder()
    H = H_B
    zc = H - CHAIN_Z_OFF - SPR_RP
    gray_standard(mb, lod, 6.0, H)
    chain_runs(mb, lod, 0.0, 18.0, H)
    for y in (-9.0, 9.0):
        mb.box((0, y, zc), (12.0, 2.5, 3.5), "mat.cast_iron_painted")   # take-up slide
        mb.box((0, y, (zc - 1.75) / 2), (2.5, 2.0, zc - 1.75), "mat.cast_iron_painted")
        mb.box((0, y, 0.5), (8.0, 6.0, 1.0), "mat.cast_iron_painted")
        if lod < 2:
            mb.rod((-8.0, y, zc), (6.0, y, zc), 0.375, 6, "mat.steel_machined")  # take-up screw
            mb.hexagon(0.9, 0.5, "mat.steel_machined", tr(-8.0, y, zc) @ roty(-90))
    spr = MeshBuilder()
    sprocket(spr, lod, tr(0, 0, 0))
    spr.rod((0, -10.5, 0), (0, 10.5, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    return {"mesh": mb,
            "parts": {"sprocket": (spr, (0, 0, zc), {"spin": {"axis_gltf": [0, 0, -1], "drivenBy": "chain",
                                                               "radiansPerChainMetre": round(1 / (SPR_RP * IN), 4)}})},
            "sockets": [("chainline", (0, 0, H - CHAIN_Z_OFF)), ("railtop", (18.0, 0, H))],
            "pick": ((-10, -12, 0), (18, 12, H + 2))}


# ==================================================================== PROPS

@asset("prop.bin.trough", "AB", ["R001"], [
    DS("layout", "sheet-metal troughs under the near rail, 2-3 compartments per bay", "-", "S107",
       "magneto.A.parts.bin_layout (NARA 1633486, lower half)", "medium"),
    DE("compartment", "21 x 10 x 8", "in", "magneto_estimates.md sec.6 gives about 24 x 10 x 8; length cut to fit "
       "three per 5.5 ft bay between the legs"),
],
       "Three-compartment sheet-steel parts trough, hung from the near stringer (socket 'bin' of "
       "the bay assets). Child '/fill' is a heap surface per compartment: the runtime scales it "
       "in Y (0..1) from part.arrive / part.consume; the content material is generic bulk parts.")
def _trough(lod):
    mb = MeshBuilder()
    L, W, D, t = 63.0, 10.0, 8.0, 0.08
    # bottom, sides, ends, dividers (open top); origin at the trough top centre
    mb.box_between((-L / 2, -W / 2, -D), (L / 2, W / 2, -D + t), "mat.sheet_steel")
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - t / 2, -D), (L / 2, s * W / 2 + t / 2, 0), "mat.sheet_steel")
    for k in range(4):
        x = -L / 2 + L * k / 3
        mb.box_between((x - t / 2, -W / 2, -D), (x + t / 2, W / 2, 0), "mat.sheet_steel")
    if lod == 0:
        # rolled top edge
        for s in (-1, 1):
            mb.rod((-L / 2, s * W / 2, 0), (L / 2, s * W / 2, 0), 0.15, 6, "mat.sheet_steel")
    fill = MeshBuilder()
    if lod == 0:
        rng = random.Random(1913)
        for k in range(3):
            x0 = -L / 2 + L * k / 3 + 0.2
            nx, ny = 10, 4
            cl = L / 3 - 0.4
            verts, faces = [], []
            for j in range(ny + 1):
                for i in range(nx + 1):
                    edge = i in (0, nx) or j in (0, ny)
                    z = 0.0 if edge else rng.uniform(0.3, 1.2)
                    verts.append((x0 + cl * i / nx, -W / 2 + 0.1 + (W - 0.2) * j / ny, z))
            for j in range(ny):
                for i in range(nx):
                    a = j * (nx + 1) + i
                    faces.append((a, a + 1, a + nx + 2, a + nx + 1))
            fill.add(verts, faces, "mat.parts_bulk")
        # heap surface spans 0..1.2 in; the runtime places its origin and scales by fill level
    out = {"mesh": mb, "sockets": [("hang", (0, 0, 0))]}
    if lod == 0:
        out["parts"] = {"fill": (fill, (0, 0, -D + 0.1), {"fill": {"scaleAxis_gltf": "y", "fullHeight_m": round((D - 1.5) * IN, 4)}})}
    return out


@asset("prop.board.magnets16", "AB", ["R001"], [
    DP("supply form", "magneto.A.magnet.supply_form"),
    DE("board", "20 x 9 x 0.875 in, two rows of 8 magnets", "in",
       "no 1913 picture of a board; S138 shows trays of magnets beside the bench (reference only)"),
],
       "Board of 16 charged magnets in fitting order. Child '/magnets' can be hidden when the "
       "board is empty.")
def _board(lod):
    mb = MeshBuilder()
    mb.box_between((-10, -4.5, 0), (10, 4.5, 0.875), "mat.wood_raw")
    mags = MeshBuilder()
    for row in (-1, 1):
        for k in range(8):
            x = -8.75 + k * 2.5
            magnet_v(mags, min(lod, 1), tr(x, row * 2.2, 0.875) @ rotz(90 * row) @
                     tr(-(APEX_R + LEG_END_R) / 2, 0, 0))
    out = {"mesh": mb, "sockets": [("grip_l", (-10, 0, 0.5)), ("grip_r", (10, 0, 0.5))]}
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
                mb.box((sx * (L / 2 + 0.03), sy * (W / 2 - 1.0), D / 2), (0.06, 2.0, D), "mat.steel_dark")
        # hand holes as dark slots on the ends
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
    for st, x in enumerate((-8.5, 8.5)):
        for lvl in range(5):
            socks.append(("slot_%02d" % (st * 5 + lvl), (x, 0, 4.0 + lvl * FW_T)))
    return {"mesh": mb, "sockets": socks}


@asset("prop.rack.magneto_finished", "AB", ["R004"], [
    DP("flywheel diameter", "magneto.A.flywheel.diameter"),
    DE("rack", "60 x 20 x 72 in, 5 shelves of 3 flywheels", "in",
       "R004: racks stacked high with light round parts at the east end; count and form not resolvable"),
],
       "Rack for finished flywheel magnetos at the delivery end. Sockets slot_00..14.")
def _rack(lod):
    mb = MeshBuilder()
    W, D, Ht = 60.0, 20.0, 72.0
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box_between((sx * W / 2 - (2 if sx > 0 else 0), sy * D / 2 - (2 if sy > 0 else 0), 0),
                           (sx * W / 2 + (0 if sx > 0 else 2), sy * D / 2 + (0 if sy > 0 else 2), Ht),
                           "mat.wood_raw")
    socks = []
    for lvl in range(5):
        z = 6.0 + lvl * 14.0
        for k in range(4 if lod == 0 else 1):
            if lod == 0:
                x0 = -W / 2 + 2 + k * (W - 4) / 4
                mb.box_between((x0 + 0.2, -D / 2, z - 0.875), (x0 + (W - 4) / 4 - 0.2, D / 2, z), "mat.wood_raw")
            else:
                mb.box_between((-W / 2, -D / 2, z - 0.875), (W / 2, D / 2, z), "mat.wood_raw")
        for k in range(3):
            socks.append(("slot_%02d" % (lvl * 3 + k), (-19.0 + k * 19.0, 0, z)))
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
    mb.tube(R, R - 0.6, w, seg(lod, 20, 12, 8), "mat.cast_iron_raw", mtx, z0=-w / 2)
    mb.cyl(1.0, w + 0.6, seg(lod, 10, 6, 6), "mat.cast_iron_raw", mtx, z0=-(w + 0.6) / 2)
    if lod < 2:
        for k in range(spokes):
            m2 = mtx @ rotz(360.0 * k / spokes)
            mb.box((R / 2, 0, 0), (R - 1.0, 0.6, 0.5), "mat.cast_iron_raw", m2)


@asset("prop.truck.hand", "AB", ["R001"], [
    DE("two-wheel hand truck", "48 in high, 10 in cast-iron wheels, hardwood frame, steel nose", "in",
       "common shop truck of the period (catalogue norm, not sourced for Highland Park)"),
])
def _hand_truck(lod):
    mb = MeshBuilder()
    # rails lean back 30 deg when parked upright: model upright, wheels behind
    for s in (-1, 1):
        mb.box_between((s * 7 - 0.75, -1.0, 2.0), (s * 7 + 0.75, 1.0, 48.0), "mat.wood_oiled")
        if lod < 2:
            mb.rod((s * 7, 0, 48), (s * 7, 4, 52), 0.6, 6, "mat.wood_oiled")
    for z in (12.0, 24.0, 36.0):
        mb.box_between((-7, -0.5, z - 0.6), (7, 0.5, z + 0.6), "mat.wood_oiled")
    mb.box_between((-7.5, -8.0, 0.0), (7.5, 0.5, 0.5), "mat.steel_dark")  # nose plate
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
    for s in (-1, 1):  # steel side frames under the deck
        y_in = s * (W / 2 - 1.5)
        mb.box_between((-L / 2, min(y_in, s * W / 2), Hd - 4.5), (L / 2, max(y_in, s * W / 2), Hd - 1.75),
                       "mat.steel_dark")
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L / 2 - 6), sy * (W / 2 + 0.75)
            mb.box_between((x - 1, y - 0.4, 4), (x + 1, y + 0.4, Hd - 4.5), "mat.steel_dark")
            wheel(mb, lod, tr(x, y + sy * 1.0, 4.0) @ rotx(90), 4.0, 1.5, 5)
    # handle
    mb.rod((L / 2, 0, Hd - 3), (L / 2 + 30, 0, 32), 0.6, 6, "mat.steel_dark")
    mb.rod((L / 2 + 30, -6, 32), (L / 2 + 30, 6, 32), 0.6, 6, "mat.steel_dark")
    return {"mesh": mb, "sockets": [("grip_l", (L / 2 + 30, -5, 32)), ("grip_r", (L / 2 + 30, 5, 32)),
                                    ("deck", (0, 0, Hd))]}


@asset("prop.belt.flat", "B", ["R001", "R004"], [
    DE("belt", "4 in leather, single ply, 3/16 in", "in",
       "R001 and R004 show overhead line shafting with flat belts; width estimated for a light drive"),
],
       "Unit-length (1 m) flat leather belt strip along +Y (glTF up): the runtime scales Y to "
       "span from a pulley socket to the line shaft.")
def _belt(lod):
    mb = MeshBuilder()
    mb.box_between((-2.0, -0.09, 0), (2.0, 0.09, 1 / IN), "mat.leather")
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
    wood_handle(mb, lod, tr(s, 0, 5.0), 4.0, 0.6)          # crank handle
    mb.lathe([(0.0001, 14.0), (1.2, 14.2), (1.3, 15.0), (0.9, 15.8), (0.0001, 16.0)],
             seg(lod, 12, 8, 6), "mat.wood_oiled", None, False, False)   # head
    mb.lathe([(0.0001, -2.5), (0.35, -2.5), (0.55, -0.5), (0.5, 0.0), (0.0001, 0.0)],
             seg(lod, 10, 6, 6), "mat.steel_machined", None, False, False)  # chuck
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
    mb.box((0, 0, 11.0), (3.0, 3.0, 4.0), "mat.cast_iron_painted")        # gear case
    if lod < 2:
        mb.gear(1.2, 1.5, 16, 0.4, "mat.cast_iron_raw", tr(0, 1.7, 11.0) @ rotx(-90))  # exposed bevel
    mb.rod((0, 0, 11.0), (0, 2.5, 11.0), 0.25, 6, "mat.steel_machined")
    mb.rod((0, 2.5, 11.0), (6.0, 2.5, 11.0), 0.25, 6, "mat.steel_machined")  # crank arm
    wood_handle(mb, lod, tr(6.0, 2.5, 11.0) @ rotx(-90), 3.5, 0.45)
    wood_handle(mb, lod, tr(-3.5, 0, 16.5) @ roty(90), 7.0, 0.55)           # T-handle
    mb.tube(0.45, 0.33, 1.0, seg(lod, 6, 6, 6), "mat.steel_machined", tr(0, 0, -3.0))
    return {"mesh": mb, "sockets": [("grip_head", (0, 0, 16.5)), ("grip_crank", (6.0, 4.0, 11.0)),
                                    ("tip", (0, 0, -3.0))]}


@asset("prop.tool.wrench", "AB", [], [
    DE("wrench", "forged S-wrench, 9/16 opening, 6 in", "in", "fits the modelled 9/16 hex bolt head; period forged pattern"),
])
def _wrench(lod):
    mb = MeshBuilder()
    mb.box((0, 0, 0.1), (6.0, 0.6, 0.2), "mat.steel_dark")
    for sx in (-1, 1):
        m = tr(sx * 3.3, 0, 0) @ rotz(sx * 15)
        mb.box((0, 0.5, 0.1), (1.2, 0.3, 0.2), "mat.steel_dark", m)
        mb.box((0, -0.5, 0.1), (1.2, 0.3, 0.2), "mat.steel_dark", m)
        mb.box((sx * -0.45, 0, 0.1), (0.3, 1.3, 0.2), "mat.steel_dark", m)
    return {"mesh": mb, "sockets": [("grip", (-1.0, 0, 0.1)), ("tip", (3.3, 0, 0.1))]}


@asset("prop.tool.pliers", "AB", [], [
    DE("pliers", "7 in side-cutting pliers", "in", "for the lock-wire operations, which are themselves an inference"),
])
def _pliers(lod):
    mb = MeshBuilder()
    for s in (-1, 1):
        mb.box((-2.0, s * 0.35, 0.15), (4.5, 0.35, 0.3), "mat.steel_dark", rotz(s * 4))
        mb.box((1.6, s * 0.18, 0.15), (2.0, 0.35, 0.3), "mat.steel_dark")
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
       "S130 pars.316-317 (1925): clamp faces gauged for height; form of a 1913/14 gauge unknown; low confidence"),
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
    for lod in (0, 1, 2):
        res = spec["fn"](lod)
        mb = res["mesh"]
        t = mb.tris()
        part_objs = res.get("parts", {})
        for pname, (pmb, pivot, extras) in part_objs.items():
            t += pmb.tris()
        tris.append(t)
        o = to_object("%s_lod%d" % (aid, lod), mb, root)
        for pname, (pmb, pivot, extras) in part_objs.items():
            if pmb.tris() == 0:
                continue
            # geometry authored in the part's own frame around its pivot
            po = to_object("%s/%s_lod%d" % (aid, pname, lod), pmb, root)
            po.location = Vector(pivot) * IN
            for k, v in extras.items():
                po[k] = v
            parts_tris.setdefault(pname, []).append(pmb.tris())
        del o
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
    path = os.path.join(out_root, cls, aid + ".glb")
    export_glb(root, path)
    size = os.path.getsize(path)
    sources = sorted({d.get("source") for d in spec["dims"] if d.get("source") not in (None, "estimate")})
    n_est = sum(1 for d in spec["dims"] if d.get("source") == "estimate")
    entry = {
        "id": aid,
        "file": "assets/%s/%s.glb" % (cls, aid),
        "class": cls,
        "bbox_m": bbox,
        "triangles": tris,
        "textures": [],
        "materials": "factor-only first pass (mat.* names shared across assets)",
        "compression": "none (EXT_meshopt_compression pending: no meshopt encoder available on the build machine)",
        "state": spec["state"],
        "sources": sources,
        "photoRefs": spec["photoRefs"],
        "rights": RIGHTS,
        "generator": GENERATOR,
        "bytes": size,
        "dimensions": spec["dims"],
        "dimensionsEstimated": "%d of %d" % (n_est, len(spec["dims"])),
        "notes": spec["notes"],
    }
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
        print("built %-40s tris %s  %6d B" % (e["id"], e["triangles"], e["bytes"]))
        entries.append(e)
    # merge into the manifest (keeps entries written by other builders)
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
        byid[e["id"]] = e
    man["assets"] = sorted(byid.values(), key=lambda a: a["id"])
    write_json(mpath, man)


if __name__ == "__main__":
    main()
