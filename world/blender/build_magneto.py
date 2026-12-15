"""Slice 1 (flywheel-magneto line) machinery, props and parts, both states.

Run headless from the repository root, then pack:

    blender -b --factory-startup -P world/blender/build_magneto.py -- [--only <id-prefix>]
    npx tsx world/tools/pack_mach.ts

The Blender step writes raw exports to build/assets/{mach,prop,part}/<id>.glb (git-ignored; world/blender/build_paths.py)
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

from lib_mach import (IN, MeshBuilder, bbox_gltf, clear_scene, empty, end_grain_for,  # noqa: E402
                      export_glb, rotx, roty, rotz, to_object, tr, write_json)
import build_paths as BP  # noqa: E402  (raw exports under build/)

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
FW_OD = P("magneto.A.flywheel.diameter")          # 14.63 in, S311 (Ford drawing T-701-C), D023
FW_T = P("magneto.A.flywheel.rim_thickness")      # 1.06 in finish, S311 (D023 follow-ups)
N_MAG = int(PARAMS["magneto.A.magnet.count"]["value"])  # 16, S132
H_A = P("magneto.A.line.height")                  # 27 in, S001 p.111
H_B = P("magneto.B.line.height")                  # 35 in, S001 p.111
PITCH_B = P("magneto.B.work.pitch")               # OD + 2 in lug allowance, estimate (S311, D023)

FW_R = FW_OD / 2
# Pass four (D023, 2026-12-10): every length that was read off R001 "scaled against the 16 in
# OD" is rescaled by its own rule to the corrected OD: photo length = (photo fraction of the
# OD) x OD, so the value is multiplied by OD / 16 (K_PHOTO). Sourced and parameter values are
# not touched by this factor.
K_PHOTO = FW_OD / 16.0
# The 16 holes on a 7 in radius at 22 deg 30 min (S311 section and plan view) are the clamp-screw
# holes in the outer rim; the 13.435 in step of the same print (seat of the post-1919 starter ring
# gear) is NOT modelled on the 1913/14 wheel.
HOLE_CIRCLE_R = 7.0
HOLE_PITCH_DEG = 22.5
# Material slots of the flywheel build-up (pass three, 2026-12-10): four at most per stage --
# body, magnets, black fasteners, brass. Bolts, washers, clamps and hole markers share the
# black mill-scale slot: period commercial bolts and washers were black (unfinished), and the
# bright machined slot on small flat faces (washer tops, hex-head tops) mirrored the roof
# glazing as white points and rings in the runtime (snapshot 13, QA round 05 "LED" note).
# Machinery pass 11 (D064 item 7): the fitted bolts, washers and clamps took the black mill-scale slot
# (mat.steel_rolled, linear albedo about 0.05) while the same parts loose in the troughs took
# mat.parts_heap_steel (about 0.26). One part, one finish: the fitted ones now take the heap value.
# Reasons: the magnet bolt is a cap screw (S152, Ford manual 1914, Answer 84: "remove the cap screw and
# bronze screw which holds each in place"); period cap screws were finished (turned and milled from bright
# drawn bar), not black like hot-forged machine bolts, and Ford made such small parts on automatic screw
# machines (S001 pp.226 ff., Brown & Sharpe and Acme machines); clamps and washers are cut and stamped from
# strip (estimate: bright, unpainted). R001 shows the trough heaps as mid-grey pieces with bright edges, not
# black. Under an oil film, hence the heap alias (machined-steel slot tinted 0.66, roughness +0.2), which
# also keeps the small flat faces from mirroring the roof as white points (the pass-three "LED" fault that
# had led to the black slot). Confidence low-medium (no plate resolves a fitted bolt head's tone).
# DARK stays for the tapped-hole markers of the stages before all magnets are bolted (bare to magnets12).
BODY = "mat.cast_iron_machined"
DARK = "mat.steel_rolled"
FASTENER = "mat.parts_heap_steel"
PIN_D = 0.6755  # S001 p.277 ops 6-8: three .6755 holes bored for the triple-gear pins

# Flywheel face, read off R001 at full resolution (NARA 1633486, bare flywheel at
# x 900-1800, y 1830-2130 px) as fractions of the OD; pass four rescales them to the S311 OD
# (K_PHOTO). Estimates.
OUTER_SCREW_R = HOLE_CIRCLE_R   # S311: 16 holes on 7 R (was S135 'about 14 in circle')
RIM_CH = 0.15         # chamfer on the rim edges
# Pass three: the R001 crop (bare wheel and the second wheel with magnets laid in) shows a
# narrow raised rim round a thinner face: the magnets lie INSIDE the rim like spokes and the
# rim hoop stands about level with them (S154: "practically a thin cast-iron disk"). The
# axial rim thickness is the parameter (S311 finish 1.06 in since D023's follow-ups; it was 1.75 in);
# the face inside it was read 1 in below the rim top against a 1.75 in rim (x K_PHOTO for the OD),
# so that depth keeps its proportion of the rim (x FW_T / RIM_T_PHOTO, estimate).
# Pass four: with the S311 OD the 7 in hole circle lies in the rim (inner radius FW_R - RIM_W),
# so the support spools stand on the rim top and the clamps reach inward over the pole ends.
RIM_W = 0.5 * K_PHOTO                  # radial width of the raised rim (estimate, R001 crop)
RIM_T_PHOTO = 1.75                     # rim width the photo-read face depth was taken against (in)
FACE_Z = FW_T - 1.0 * K_PHOTO * FW_T / RIM_T_PHOTO   # the face inside the rim
STEP1_R, STEP1_Z = 5.25 * K_PHOTO, FACE_Z + 0.30 * K_PHOTO   # first (outer) step of the hub
SEAT_R_OUT, SEAT_R_IN = 4.65 * K_PHOTO, 2.30 * K_PHOTO      # magnet seat ring = second step
SEAT_Z = FACE_Z + 0.60 * K_PHOTO       # top of the magnet seat (magnets lie on it)
RECESS_Z = FACE_Z + 0.20 * K_PHOTO     # floor of the centre recess around the bore
BORE_R = 1.05 * K_PHOTO
PIN_R = 2.85 * K_PHOTO
PIN_BOSS_H, PIN_H = 1.0 * K_PHOTO, 1.25 * K_PHOTO   # boss and pin above the seat (R001)
APEX_R = 3.55 * K_PHOTO   # inner (bent) end of each V magnet
BOLT_R = 4.05 * K_PHOTO   # magnet bolt in the throat of the V, washer bridging both legs
LEG_END_R = FW_R - RIM_W - 0.25 * K_PHOTO   # pole ends just inside the raised rim
LEG_HALF_ANGLE = 360.0 / N_MAG / 4   # 32 legs evenly spaced, like spokes (R001)
MAG_W = 0.75
MAG_T = 0.625         # thinner than 3/4 in before Sep 1914 (S136)
MAG_TOP = SEAT_Z + MAG_T
SPOOL_Z = FW_T                         # support spool stands on the rim at the hole circle
SPOOL_H = MAG_TOP - SPOOL_Z            # rim top to top of the magnets, so the clamp bears on both
CLAMP_R0, CLAMP_R1 = LEG_END_R - 0.35, OUTER_SCREW_R + 0.27   # radial extent of a clamp
CLAMP_DR = 0.5 * (CLAMP_R0 + CLAMP_R1) - OUTER_SCREW_R        # clamp centre from its screw
CLAMP_W = CLAMP_R1 - CLAMP_R0
BAY_B = 60.0          # gray-iron standard spacing, estimate
SPROCKET_TEETH = 12
# detachable-link chain: whole links per work pitch, link pitch about 2 in (estimate)
CHAIN_N_PER_PITCH = max(1, round(PITCH_B / 2.0))
CHAIN_LINK = PITCH_B / CHAIN_N_PER_PITCH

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
                (FW_R - RIM_CH, FW_T), (FW_R - RIM_W + 0.08, FW_T), (FW_R - RIM_W, FW_T - 0.08),
                (FW_R - RIM_W - 0.12, FACE_Z), (STEP1_R + 0.12, FACE_Z), (STEP1_R, STEP1_Z),
                (SEAT_R_OUT + 0.12, STEP1_Z), (SEAT_R_OUT, SEAT_Z),
                (SEAT_R_IN, SEAT_Z), (SEAT_R_IN - 0.15, RECESS_Z), (BORE_R, RECESS_Z),
                (BORE_R, 0.0)]
    else:
        prof = [(BORE_R, 0.0), (FW_R, 0.0), (FW_R, FW_T), (FW_R - RIM_W, FW_T), (FW_R - RIM_W, FACE_Z), (STEP1_R, FACE_Z),
                (SEAT_R_OUT, SEAT_Z), (SEAT_R_IN, SEAT_Z), (BORE_R, RECESS_Z), (BORE_R, 0.0)]
    mb.lathe(prof, n, BODY, cap_top=False, cap_bottom=False)
    if lod < 2:
        # three triple-gear pins on cast bosses (pressed in before the line, S107 / S001
        # p.277); half a magnet step off the magnet axes so they stand between the V tips.
        # Pass three: R001 crop (full res x 1150-1500, y 1750-1900) shows ROUND bosses about
        # 1 in across with a cross hole and the pin end just proud of the boss; pins and
        # bosses share the body material (pressed-in pins read the same tone in R001, and a
        # separate slot costs a draw call per stage and level).
        for k in range(3):
            a = math.radians(90 + 120 * k + 180.0 / N_MAG)
            m = tr(PIN_R * math.cos(a), PIN_R * math.sin(a), SEAT_Z) @ rotz(math.degrees(a))
            mb.cyl(0.55, PIN_BOSS_H, seg(lod, 12, 8, 6), BODY, m)
            mb.cyl(PIN_D / 2, PIN_H, seg(lod, 10, 6, 6), BODY, m, z0=0.0)
            if lod == 0 and holes:
                # cross hole; pass 11: only on the stages that carry the DARK hole markers anyway, so
                # the later stages keep four material slots (the 0.34 in disc is sub-pixel beyond 1 m)
                mb.disc(0.17, 6, DARK, m @ tr(0.555, 0, 0.55 * PIN_BOSS_H) @ roty(90))
    if lod == 0 and holes:
        # tapped holes as small discs flush with the faces in the fastener slot (pass three:
        # the separate mat.hole_dark slot cost one draw call per stage and level; the black
        # mill-scale slot reads dark enough at this size). R001 shows two rings of small holes.
        for i in range(N_MAG):
            a = math.radians(i * 360 / N_MAG)
            mb.disc(0.19, 6, DARK, tr(BOLT_R * math.cos(a), BOLT_R * math.sin(a), SEAT_Z + 0.005))
            b = a + math.radians(180 / N_MAG)
            mb.disc(0.12, 6, DARK, tr(OUTER_SCREW_R * math.cos(b), OUTER_SCREW_R * math.sin(b), SPOOL_Z + 0.005))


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
                 FASTENER, mtx, False, False)


def magnet_bolt(mb, lod, mtx, seated=True):
    """3/8-24 magnet bolt, hex head 9/16 AF; mtx at the washer top."""
    rise = 0.0 if seated else STARTED_RISE
    if lod == 0 and rise > 0:
        mb.cyl(0.1875, rise, 8, FASTENER, mtx)
    mb.hexagon(0.5625, 0.25, FASTENER, mtx, z0=rise)


def spool(mb, lod, mtx):
    """Magnet support spool (brass per S132 p.52), from its seat to the top of the magnets.
    Pass four: on the rim top the spool is a short collar (SPOOL_H about 1/4 in); the waisted
    profile is kept for a spool taller than 0.4 in."""
    h = SPOOL_H
    if lod == 0:
        if h > 0.4:
            prof = [(0.12, 0.0), (0.24, 0.0), (0.24, 0.08), (0.17, 0.14),
                    (0.17, h - 0.14), (0.24, h - 0.08), (0.24, h), (0.12, h)]
        else:
            c = min(0.04, h / 4)
            prof = [(0.12, 0.0), (0.24 - c, 0.0), (0.24, c), (0.24, h - c), (0.24 - c, h), (0.12, h)]
        mb.lathe(prof, 10, "mat.brass", mtx, True, True)
    else:
        mb.cyl(0.22, h, 6, "mat.brass", mtx)


def clamp(mb, lod, mtx):
    """Magnet clamp: tangential bridge over two adjacent pole ends, ends turned down. Origin at
    the screw hole; the plate reaches CLAMP_DR inward (local -X = towards the hub) so that it
    bears on the pole ends inside the rim and on the spool on the rim (pass four)."""
    mb.box((CLAMP_DR, 0, 0.07), (CLAMP_W, 1.6, 0.14), FASTENER, mtx)
    if lod == 0:
        for s in (-1, 1):
            mb.box((CLAMP_DR - CLAMP_W / 4, s * 0.74, 0.02), (CLAMP_W / 2, 0.12, 0.1), FASTENER, mtx)


def brass_screw(mb, lod, mtx, seated=True, slot=True):
    """No.14-24 brass clamp screw, fillister head; mtx at the clamp top. Pass 11: the flywheel stages
    draw no screwdriver slot (a 0.05 in dark line, sub-pixel beyond 1 m) so that they keep four
    material slots after the fasteners left the DARK slot; the loose screw (part.screw.clamp_brass)
    keeps it."""
    rise = 0.0 if seated else STARTED_RISE
    if lod == 0 and rise > 0:
        mb.cyl(0.12, rise, 6, "mat.brass", mtx)
    mb.cyl(0.21, 0.17, seg(lod, 10, 6, 6), "mat.brass", mtx, z0=rise)
    if lod == 0 and slot:
        mb.box((0, 0, rise + 0.17), (0.42, 0.05, 0.02), DARK, mtx)  # screwdriver slot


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
    top = MAG_TOP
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
                spool(mb, lod, tr(p[0], p[1], SPOOL_Z))
            if i < c:
                clamp(mb, lod, tr(p[0], p[1], top) @ rotz(math.degrees(a)))
                brass_screw(mb, lod, tr(p[0], p[1], top + 0.14) @ rotz(math.degrees(a) + 90),
                            seated=i < r, slot=False)
        elif i < c:
            # lod2: clamp as a single top quad (the brass dots are lost at that distance)
            m2 = tr(p[0], p[1], top + 0.14) @ rotz(math.degrees(a)) @ tr(CLAMP_DR, 0, 0)
            h = CLAMP_W / 2
            mb.add([(-h, -0.8, 0), (h, -0.8, 0), (h, 0.8, 0), (-h, 0.8, 0)],
                   [(0, 1, 2, 3)], FASTENER, m2)
    if lod == 0 and w:
        # lock wire through pairs of drilled bolt heads (INFERENCE ONLY, UNUSED: D009 a)
        for i in range(0, w, 2):
            a0, a1 = math.radians(i * step), math.radians((i + 1) * step)
            z = top + 0.065 + 0.125
            p0 = (BOLT_R * math.cos(a0), BOLT_R * math.sin(a0), z)
            p1 = (BOLT_R * math.cos(a1), BOLT_R * math.sin(a1), z)
            mid = ((p0[0] + p1[0]) / 2 * 1.04, (p0[1] + p1[1]) / 2 * 1.04, z + 0.05)
            mb.rod(p0, mid, 0.025, 4, FASTENER)
            mb.rod(mid, p1, 0.025, 4, FASTENER)
    return mb


FLYWHEEL_DIMS = [
    DP("flywheel outside diameter", "magneto.A.flywheel.diameter"),
    DP("flywheel rim thickness (axial)", "magneto.A.flywheel.rim_thickness"),
    DP("magnets per flywheel", "magneto.A.magnet.count"),
    DS("triple-gear pin diameter", 0.6755, "in", "S001",
       "p.277 (leaf 300) ops 6-8, three .6755 holes bored", "high"),
    DS("magnet bolt thread", "3/8-24", "in", "S001", "p.278 op 9, p.279 op 13 (leaves 301-302)", "high"),
    DS("clamp screw thread", "No.14-24", "-", "S001", "p.278 op 10, p.279 op 14", "high"),
    DS("outer (clamp screw) hole circle", "16 holes on %.1f in radius at %s deg 30 min (radius %.1f in)" % (
        2 * HOLE_CIRCLE_R, int(HOLE_PITCH_DEG), HOLE_CIRCLE_R), "in", "S311",
       "Ford drawing T-701-C record print (1927), plan view: '16 holes', '7 R.', '22 deg 30 min' (D023); "
       "agrees with S135 'about 14 in'", "medium"),
    DE("face steps", "raised rim %.2f in wide; face %.2f in below the rim top; outer step r %.2f +%.2f; magnet "
       "seat r %.2f-%.2f +%.2f; recess +%.2f (above the face)" % (
        RIM_W, FW_T - FACE_Z, STEP1_R, STEP1_Z - FACE_Z, SEAT_R_IN, SEAT_R_OUT, SEAT_Z - FACE_Z, RECESS_Z - FACE_Z), "in",
       "R001 (NARA 1633486) full-resolution crop of the bare wheel and the second wheel (magnets laid in): a "
       "narrow raised rim round a thinner face (S154 'practically a thin cast-iron disk'), a low first step and a "
       "raised ring that carries the inner ends of the magnets; read as fractions of the OD and rescaled to the "
       "S311 OD (x %.4f = 14.63/16, D023; pass four)" % K_PHOTO),
    DE("magnet bolt hole circle", round(2 * BOLT_R, 3), "in",
       "not on the partial drawing; in the throat of the V on the seat ring, washer bridging both legs; "
       "R001 fraction of the OD rescaled to the S311 OD (D023)"),
    DE("triple-gear pin circle radius", round(PIN_R, 3), "in",
       "R001: three pins on round bosses close to the hub; must clear a driven gear of about 1.5 in radius; "
       "rescaled to the S311 OD (D023)"),
    DE("pin projection above face", round(SEAT_Z + PIN_H - FACE_Z, 3), "in",
       "R001 bare flywheel: seat step + pin above the seat, read as fractions of the OD and rescaled to the S311 "
       "OD (D023; was 1.85 in at 16 in)"),
    DE("magnet bar section", "%.3f x %.3f" % (MAG_W, MAG_T), "in",
       "thinner than 3/4 in before 4 Sep 1914 (S136); width scaled from R001 (32 legs read as spokes)"),
    DE("magnet V geometry", "apex r %.2f, pole ends r %.2f, legs +/-%.3f deg" % (APEX_R, LEG_END_R, LEG_HALF_ANGLE), "in",
       "R001: the 32 legs lie like evenly spaced wheel spokes with the poles just inside the raised rim; the "
       "inner ends rest on the seat ring, the pole ends over the face; radii rescaled to the S311 OD (D023)"),
    DE("support spool height", round(SPOOL_H, 3), "in",
       "rim top (where the S311 7 in hole circle lies) to the top of the magnets, so the clamp bears on the spool "
       "and on the pole ends; the clamp plate reaches %.2f in inward from its screw (pass four)" % -CLAMP_DR),
    DE("bolt head", "hex 9/16 AF x 1/4", "in", "period US-standard heads were larger (11/16); reduced to fit inside the V"),
    DE("started fastener rise", round(STARTED_RISE, 3), "in",
       "(revs_to_seat - 2 finger revolutions) / 24 tpi; R001 shows started screws standing up in two rings"),
    DE("lock wire", "pairs of bolt heads (stages lockwired08/16 UNUSED)", "-",
       "D009 (a): lock-wiring dropped in both states; stage assets kept on disk only"),
    DS("weight after machining", "36 lb approx. (35 lb, S001 p.277, is the sim parameter)", "lb", "S311",
       "Ford drawing T-701-C record print, title block (D023); not used for geometry", "medium"),
    DS("ring-gear seat", "13.435 in step NOT modelled", "in", "S311",
       "T-701-C section: '13.435 / 13.437 dia. finish', the seat of the starter ring gear (post-1919, D023); "
       "the 1913/14 wheel is drawn without it", "medium"),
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
    mb.cyl(0.1875, 0.75, seg(lod, 8, 6, 4), FASTENER)
    magnet_bolt(mb, lod, tr(0, 0, 0.75))
    return {"mesh": mb, "sockets": [("tip", (0, 0, 0)), ("head", (0, 0, 1.0))]}


@asset("part.washer.magnet", "AB", ["R001"], [DE("washer", "7/8 OD x 0.065", "in", "standard washer for a 3/8 bolt")])
def _washer(lod):
    mb = MeshBuilder()
    if lod == 0:
        washer(mb, lod, tr(0, 0, 0))
    else:
        mb.tube(0.44, 0.2, 0.065, 6, FASTENER)
    return {"mesh": mb, "sockets": []}


@asset("part.spool.support", "AB", ["R001"], [FLYWHEEL_DIMS[13],
                                             DE("spool", "0.48 dia", "in",
                                                "stands on the rim at the 7 in hole circle (S311) between "
                                                "neighbouring pole ends; brass per S132 p.52")])
def _spool(lod):
    mb = MeshBuilder()
    spool(mb, lod, tr(0, 0, 0))
    return {"mesh": mb, "sockets": []}


@asset("part.clamp.magnet", "AB", ["R001"], [DE("clamp", "1.6 x %.2f x 0.14, ends turned down" % CLAMP_W, "in",
                                                "bridges two pole ends and reaches out over the spool on the rim "
                                                "(S311 hole circle, pass four); S134 item 3277 'clamp (plate), small'")])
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

# State A cross-section, pass three (2026-12-10), from the R001 full-resolution crop of the
# bare flywheel and the first trough (x 500-2200, y 1700-2800) and the layout review
# (docs/research/magneto_A_layout_review.md, D015). Read against the flywheel; pass four (D023)
# rescales the photo-read lengths to the S311 OD (K_PHOTO); the trough centre keeps D015's metres.
# - The wheels ride on two ANGLE rails: a flat top flange under the wheel's outer band and a
#   vertical leg facing outward (the dark band under the bare wheel's near edge in R001).
# - Outboard of the near rail and a few inches lower runs a thinner round pipe (the troughs'
#   inner lips sit under it); the troughs stand outboard of it, centre 0.33-0.45 m from the
#   line axis (D015), not under the rails.
# - Pipe-leg bays: D015 reads 2.6-3.5 wheel diameters per bay in R001 (3.5-4.7 ft at the old
#   16 in OD); the rule "3 flywheels per bay" gives 3 x 14.63 in = 43.9 in (3.66 ft) at the S311 OD.
A_RAIL_Y0, A_RAIL_Y1 = 6.0 * K_PHOTO, 8.0 * K_PHOTO   # top flange of each angle rail, |y| from the axis
A_RAIL_T = 0.25                   # 2 x 2 x 1/4 angle
A_LEG_Y = 7.0 * K_PHOTO           # pipe legs under the rails, both sides
A_XPIPE_Z = H_A - 2.0 - PIPE_15   # tee and cross pipe under the angle legs
A_LOW_Z = 8.0                     # lower stretchers and cross pipe
PIPE_125 = 1.66 / 2               # 1-1/4 in nominal pipe, OD 1.660 in
A_EDGE_Y = 9.4 * K_PHOTO          # round edge pipe outboard of the bin-side rail
A_EDGE_ZC = H_A - 3.2 * K_PHOTO
A_TROUGH_Y = 15.5                 # trough centre: 0.394 m, inside D015's 0.33-0.45 m
A_TROUGH_TOP = H_A - 4.0 * K_PHOTO
A_BAY_WHEELS = 3                  # flywheels per pipe-leg bay (D015 rule, R001)
A_BAY = A_BAY_WHEELS * FW_OD      # pipe-leg spacing used for the bays, in
A_TROUGH = dict(L=A_BAY - 3.0, W=12.0 * K_PHOTO, D=10.0 * K_PHOTO)
BAY_A = A_BAY


def floor_flange(mb, lod, x, y):
    mb.cyl(2.6, 0.45, seg(lod, 14, 8, 6), "mat.pipe_painted", tr(x, y, 0))
    mb.cyl(1.45, 1.7, seg(lod, 12, 8, 6), "mat.pipe_painted", tr(x, y, 0.45))
    if lod == 0:
        for k in range(4):  # lag screw heads into the plank floor
            a = math.radians(45 + 90 * k)
            mb.hexagon(0.6, 0.2, "mat.pipe_painted", tr(x + 2.0 * math.cos(a), y + 2.0 * math.sin(a), 0.45))


def pipe_fitting(mb, lod, p, r, axis="z", mat="mat.pipe_painted"):
    """Tee/elbow body as a short fat cylinder around a pipe joint."""
    L = 2 * r + 0.8
    m = tr(*p)
    if axis == "x":
        m = m @ roty(90)
    elif axis == "y":
        m = m @ rotx(90)
    mb.cyl(r + 0.35, L, seg(lod, 10, 6, 6), mat, m, z0=-L / 2)


def slide_a_section(mb, lod, x, H, braces=False):
    """One leg pair of the 1913 pipe construction at station x."""
    ps = seg(lod, 10, 6, 4)
    for y in (-A_LEG_Y, A_LEG_Y):
        floor_flange(mb, lod, x, y)
        mb.rod((x, y, 0.45), (x, y, A_XPIPE_Z), PIPE_15, ps, "mat.pipe_painted")
        if lod < 2:
            pipe_fitting(mb, lod, (x, y, A_XPIPE_Z), PIPE_15, "z")
            pipe_fitting(mb, lod, (x, y, A_LOW_Z), PIPE_15, "z")
        # flat cap plate under the angle rail
        mb.box_between((x - 1.5, y - 1.3, A_XPIPE_Z + PIPE_15), (x + 1.5, y + 1.3, H - 2.0), "mat.pipe_painted")
    mb.rod((x, -A_LEG_Y, A_XPIPE_Z), (x, A_LEG_Y, A_XPIPE_Z), PIPE_15, ps, "mat.pipe_painted")
    mb.rod((x, -A_LEG_Y, A_LOW_Z), (x, A_LEG_Y, A_LOW_Z), PIPE_15 * 0.8, ps, "mat.pipe_painted")
    # bracket stub carrying the edge pipe on the bin side
    mb.rod((x, A_LEG_Y, A_EDGE_ZC), (x, A_EDGE_Y, A_EDGE_ZC), PIPE_125 * 0.8, seg(lod, 8, 6, 4), "mat.pipe_painted")
    if braces:
        mb.rod((x, -A_LEG_Y, A_LOW_Z + 0.5), (x, A_LEG_Y, A_XPIPE_Z - 1.0), PIPE_15 * 0.6, ps, "mat.pipe_painted")


def angle_rail(mb, x0, x1, side, H):
    """2 x 2 x 1/4 angle: top flange under the wheel, vertical leg on the outside, facing out."""
    y_in, y_out = side * A_RAIL_Y0, side * A_RAIL_Y1
    mb.box_between((x0, min(y_in, y_out), H - A_RAIL_T), (x1, max(y_in, y_out), H), "mat.steel_rolled")
    yv = side * (A_RAIL_Y1 - A_RAIL_T)
    mb.box_between((x0, min(yv, y_out), H - 2.0), (x1, max(yv, y_out), H - A_RAIL_T), "mat.steel_rolled")


def slide_a_runs(mb, lod, x0, x1, H):
    """Longitudinal members of one 1913 bay between x0 and x1."""
    for s in (-1, 1):
        angle_rail(mb, x0, x1, s, H)
    # round edge pipe along the bin side, below and outboard of the rail (R001 crop)
    mb.rod((x0, A_EDGE_Y, A_EDGE_ZC), (x1, A_EDGE_Y, A_EDGE_ZC), PIPE_125, seg(lod, 12, 8, 5), "mat.pipe_painted")
    # lower stretchers, both leg lines
    for y in (-A_LEG_Y, A_LEG_Y):
        mb.rod((x0, y, A_LOW_Z), (x1, y, A_LOW_Z), PIPE_15 * 0.8, seg(lod, 8, 6, 4), "mat.pipe_painted")
    # diagonal brace in the bin-side leg plane from the lower stretcher up to the bracket
    # height of the edge pipe (R001 right edge, x 3500-3900; brace top estimate)
    if lod < 2:
        mb.rod((x0 + 2, A_LEG_Y, A_LOW_Z + 1), (x0 + 0.45 * (x1 - x0), A_LEG_Y, A_EDGE_ZC - 1.0), PIPE_15 * 0.6,
               seg(lod, 6, 4, 4), "mat.pipe_painted")


def trough_cradles(mb, lod, x0, x1, tr_y, tr_top, tr_w, tr_d):
    """U-straps hooked over the edge pipe, carrying a trough under its bottom (estimate:
    the trough supports are hidden in R001)."""
    inner, outer = tr_y - tr_w / 2 - 0.1, tr_y + tr_w / 2 + 0.1
    bot = tr_top - tr_d - 0.12
    top = A_EDGE_ZC + PIPE_125 + 0.12
    for x in (x0 + 5.0, x1 - 5.0):
        a, b = x - 0.6, x + 0.6
        mb.box_between((a, A_EDGE_Y - 0.2, top - 0.12), (b, inner, top), "mat.steel_rolled")   # hook over the pipe
        mb.box_between((a, inner - 0.12, bot), (b, inner, top), "mat.steel_rolled")            # inner leg
        mb.box_between((a, inner, bot), (b, outer, bot + 0.12), "mat.steel_rolled")            # under the bottom
        mb.box_between((a, outer, bot), (b, outer + 0.12, tr_top - 1.0), "mat.steel_rolled")   # outer leg
        if lod < 2:  # stay from the outer leg back to the bin-side leg line
            xl = x0 - 1.5 if x < (x0 + x1) / 2 else x1 + 1.5
            mb.rod((x, outer, bot + 0.5), (xl, A_LEG_Y, A_LOW_Z + 1.0), 0.25, 4, "mat.steel_rolled")


SLIDE_DIMS_A = [
    DP("rail top height", "magneto.A.line.height"),
    DE("bay length = pipe-leg spacing", round(A_BAY, 3), "in",
       "D015 and docs/research/magneto_A_layout_review.md sec.3 Q4: legs at R001 full-res x about 2330, 3080, "
       "3460, 3700, 3880 give 2.5-3 wheels per bay (low-medium); rule %d wheels per bay x the S311 OD %.2f in "
       "(D023; was 48 in = 4 ft at the 16 in OD). The sim parameter magneto.A.line.pipe_leg_spacing (%.2f ft, "
       "'about 4 flywheels' at queue spacing) reads the same legs differently and is not used for the geometry"
       % (A_BAY_WHEELS, FW_OD, P("magneto.A.line.pipe_leg_spacing") / 12)),
    DP("construction", "magneto.A.line.construction"),
    DE("rails", "2 x 2 x 1/4 angles, top flanges %.1f-%.1f in each side of the axis, vertical legs outward" % (A_RAIL_Y0, A_RAIL_Y1), "in",
       "R001 full-res crop of the bare flywheel (x 900-1800, y 1830-2150): the wheel's outer band rests on a flat "
       "top with a vertical dark face below it on the outside; the wheels span both rails"),
    DE("edge pipe", "1-1/4 in nominal (1.66 in OD), %.1f in out, centre %.1f in below the rail top" % (A_EDGE_Y, H_A - A_EDGE_ZC), "in",
       "R001 crop: a round bar runs outboard of and below the near rail, above the trough's inner wall"),
    DE("pipe legs", "1-1/2 in nominal under each rail on cast floor flanges; lower stretchers at %.0f in; a diagonal "
       "per bay in the bin-side leg plane up to the edge-pipe bracket" % A_LOW_Z, "-",
       "R001 lower right (floor flange) and right edge (diagonal); brace top height estimate"),
    DE("trough", "%.1f x %.1f x %.1f in deep, top %.2f in below the rails, centre %.1f in (%.3f m) out" % (
        A_TROUGH["L"], A_TROUGH["W"], A_TROUGH["D"], H_A - A_TROUGH_TOP, A_TROUGH_Y, A_TROUGH_Y * IN), "in",
       "D015: trough centre 0.33-0.45 m from the line axis, outboard of the near legs (R001, R108); one trough per "
       "bay with a 3 in gap at the legs; carried on U-straps hooked over the edge pipe (supports hidden, estimate)"),
]


@asset("mach.magneto.slide_a.bay", "A", PHOTO_A, SLIDE_DIMS_A,
       "One repeating bay of the 1913 hand slide (pipe construction): leg pair at the bay's -X end "
       "(x = -L/2), two angle rails, the round edge pipe and stringers to the next bay, trough cradles. "
       "Instance along the line; finish with mach.magneto.slide_a.end. Worker side is the asset front "
       "(+Z glTF); the trough (prop.bin.trough at socket 'bin') hangs on the back. Rails are continuous "
       "and unobstructed, so units can stand at any spacing down to touching (magneto.A.work.min_pitch); "
       "socket 'railtop' is a unit seat height reference.")
def _slide_a_bay(lod):
    mb = MeshBuilder()
    L = BAY_A
    slide_a_section(mb, lod, -L / 2, H_A)
    slide_a_runs(mb, lod, -L / 2, L / 2, H_A)
    if lod < 2:
        trough_cradles(mb, lod, -A_TROUGH["L"] / 2, A_TROUGH["L"] / 2, A_TROUGH_Y, A_TROUGH_TOP,
                       A_TROUGH["W"], A_TROUGH["D"])
    return {"mesh": mb, "sockets": [("railtop", (0, 0, H_A)),
                                    ("bin", (0, A_TROUGH_Y, A_TROUGH_TOP))],
            "pick": ((-L / 2, -10, 0), (L / 2, A_TROUGH_Y + 7, H_A + 2)), "uv2": 128}


@asset("mach.magneto.slide_a.end", "A", PHOTO_A, SLIDE_DIMS_A[:1] + SLIDE_DIMS_A[3:6] + [
    DE("end stop", "oak block 3 x 16 x 2 in across the rails", "in", "not visible in R001; a stop is needed at the slide ends")],
       "End leg pair and end stop of the 1913 slide; origin at the leg pair. Use at both ends, "
       "turned like the bays (front = worker side).")
def _slide_a_end(lod):
    mb = MeshBuilder()
    slide_a_section(mb, lod, 0, H_A, braces=True)
    mb.box_between((-1.5, -8.0, H_A), (1.5, 8.0, H_A + 2.0), "mat.pipe_painted")
    return {"mesh": mb, "sockets": [], "pick": ((-3, -10, 0), (3, A_EDGE_Y + 3, H_A + 2)), "uv2": 64}


# ---------------------------------------------------- 1914 chain line (B)

SPR_RP = CHAIN_LINK / (2 * math.sin(math.pi / SPROCKET_TEETH))  # pitch radius
CHAIN_Z_OFF = 0.75  # chain pitch line below rail top
RETURN_Z_B = H_B - CHAIN_Z_OFF - 2 * SPR_RP
B_RAIL_Y = 5.0
# worker-side ledge carrying the troughs and magnet trays (within 0.25 m of the working edge).
# Pass four (D022 item 2, both sides worked): the ledge is its own asset, one section per
# station on that man's side (mach.magneto.line_b.ledge), no longer part of the bays. Inner
# angle 1.5 in outside the wheel (rule kept, OD from S311), slot 9 in wide for the 8.5 in trough.
B_LEDGE_GAP = 1.5
B_LEDGE_IN = -(FW_R + B_LEDGE_GAP)     # y of the inner ledge angle (front = worker side)
B_LEDGE_OUT = B_LEDGE_IN - 9.0         # y of the outer ledge angle
B_LEDGE_Z = H_B - 3.0
B_LEDGE_L = P("magneto.B.station.zone_length")   # one station's work zone (36 in)
B_TROUGH = dict(L=PITCH_B, W=8.5, D=6.0)          # one work pitch long (rule kept, pitch from S311)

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
    DE("chain", "detachable-link, %.3f in link pitch (%d links per work pitch), %d-tooth sprockets" % (CHAIN_LINK, CHAIN_N_PER_PITCH, SPROCKET_TEETH), "-",
       "ESTIMATE until the July 1914 Engineering Magazine plates (S106 seq 581-583) are measured (D010 b); "
       "type not stated in S001; detachable malleable chain was the common conveyor chain of the period"),
    DE("return strand height", round(RETURN_Z_B, 2), "in",
       "ESTIMATE: directly under the top strand round the sprockets; R003 caption mentions 'the bottom line of the driving chain'"),
    DE("worker-side ledge", "two 1-1/2 in angles at y %.2f and %.2f in (inner one %.1f in outside the wheel), top "
       "%.0f in; one %.0f in section per station on the man's side (mach.magneto.line_b.ledge)" % (
        -B_LEDGE_IN, -B_LEDGE_OUT, B_LEDGE_GAP, B_LEDGE_Z, B_LEDGE_L), "in",
       "1914 parts presentation not visible in R002/R003/R004 except R003's light small parts at line height on the "
       "near (south) side; troughs and magnet trays within 0.25 m of the working edge so the men reach them without "
       "turning (crowd builder's reach check); both sides worked (D022 item 2)"),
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
    """Two angle bars on brackets off the worker-side rail: troughs hang between them. The
    bracket straps are bolted to the outside face of the rail angle's vertical leg (pass four:
    the strap reaches up the leg, so a ledge section can hang anywhere along the rail)."""
    z = B_LEDGE_Z
    for y, s in ((B_LEDGE_IN, -1), (B_LEDGE_OUT, 1)):
        # angle: horizontal flange pointing into the trough slot, vertical leg down
        mb.box_between((x0, min(y, y + s * 1.5), z - 0.1875), (x1, max(y, y + s * 1.5), z), "mat.steel_rolled")
        mb.box_between((x0, min(y, y + s * 0.1875), z - 1.5), (x1, max(y, y + s * 0.1875), z), "mat.steel_rolled")
    for x in arms:
        mb.box_between((x - 0.75, B_LEDGE_OUT - 0.5, z - 1.7), (x + 0.75, -(B_RAIL_Y + 1.0), z - 1.5), "mat.steel_rolled")
        mb.box_between((x - 0.75, -(B_RAIL_Y + 1.25), z - 1.7), (x + 0.75, -(B_RAIL_Y + 1.0), H - 0.6), "mat.steel_rolled")
        if lod == 0:  # two bolt heads through the strap into the rail leg
            for zb in (H - 1.6, H - 1.0):
                mb.box_between((x - 0.22, -(B_RAIL_Y + 1.45), zb - 0.22), (x + 0.22, -(B_RAIL_Y + 1.25), zb + 0.22),
                               "mat.steel_rolled")
        if lod < 2:  # diagonal stay
            mb.rod((x, B_LEDGE_OUT + 1.0, z - 1.6), (x, -(B_RAIL_Y + 1.1), z - 9.0), 0.3, 6, "mat.steel_rolled")


B_SOCKETS = [("railtop", (0, 0, H_B)), ("chainline", (0, 0, H_B - CHAIN_Z_OFF))]


@asset("mach.magneto.line_b.bay", "B", PHOTO_B, LINE_B_DIMS,
       "One repeating bay of the 1914 high line: panelled gray-iron standard at x = -L/2, angle-bar "
       "rails, chain guide and return guide. Pass four: no ledge in the bay; the worker-side ledges are "
       "mach.magneto.line_b.ledge, one per station on its man's side (both sides worked, D022). The "
       "chain itself is mach.magneto.chain.segment, placed by the runtime from the simulated chain position.")
def _line_b_bay(lod):
    mb = MeshBuilder()
    L = BAY_B
    panel_frame_yz(mb, lod, -L / 2, H_B)
    chain_runs(mb, lod, -L / 2, L / 2, H_B)
    return {"mesh": mb, "sockets": B_SOCKETS,
            "pick": ((-L / 2, -13, 0), (L / 2, 13, H_B + 2))}


@asset("mach.magneto.line_b.ledge", "B", PHOTO_B, [
    DP("rail top height", "magneto.B.line.height"),
    DP("section length = work zone length", "magneto.B.station.zone_length"),
    DP("flywheel diameter (ledge clears it by %.1f in)" % B_LEDGE_GAP, "magneto.A.flywheel.diameter"),
    LINE_B_DIMS[8],
],
       "Worker-side ledge for one State B station: two angle bars on two brackets whose straps bolt to the "
       "outside of the rail angle on the man's side, carrying his trough (prop.bin.trough.short) and, for "
       "the magnet men, his magnet tray (prop.board.magnets16) at socket 'ledge'. Placed by the layout per "
       "station, front (glTF +Z) to the man's side (both sides worked, D022 item 2). Origin on the line axis "
       "at the floor, at the middle of the section.")
def _line_b_ledge(lod):
    mb = MeshBuilder()
    L = B_LEDGE_L
    worker_ledge(mb, lod, -L / 2, L / 2, H_B, (-L / 2 + 3.0, L / 2 - 3.0))
    return {"mesh": mb, "sockets": [("ledge", (0, 0.5 * (B_LEDGE_IN + B_LEDGE_OUT), B_LEDGE_Z))], "uv2": 64,
            "pick": ((-L / 2, B_LEDGE_OUT - 2, B_LEDGE_Z - 10), (L / 2, -(B_RAIL_Y + 1.0), B_LEDGE_Z + 1))}


@asset("mach.magneto.line_b.pipe_bay", "B", ["R002"], [
    DP("rail top height", "magneto.B.line.height"),
    DP("construction (west end pipe)", "magneto.B.line.construction"),
    DE("bay length = 1913 pipe-leg spacing reused", round(A_BAY, 3), "in",
       "same bay as mach.magneto.slide_a.bay (D015 rule, %d wheels at the S311 OD)" % A_BAY_WHEELS),
    DE("diagonal bracing", "cross braces in the leg plane", "-", "R002: vertical tubes with diagonal cross bracing"),
] + LINE_B_DIMS[5:8],
       "The 'old pipe construction' that S001 p.109 says remained at the west end, raised to the "
       "1914 rail height, with the chain guide (ledges: mach.magneto.line_b.ledge per station).")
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
    return {"mesh": mb, "sockets": B_SOCKETS,
            "pick": ((-L / 2, -10, 0), (L / 2, 10, H_B + 2))}


def sprocket(mb, lod, mtx):
    """Sprocket in its own frame: axis along Y (across the line), centre at origin. Toothed rim,
    thinner web with four cored openings at lod0 (cast sprocket wheels of the period), hub."""
    m = mtx @ rotx(90)
    rim_in = SPR_RP - 1.2
    mb.gear(SPR_RP - 0.45, SPR_RP + 0.45, SPROCKET_TEETH, 1.0, "mat.cast_iron", m, z0=-0.5)
    if lod == 0:
        # web as four sectors between arms (the openings are the gaps)
        for k in range(4):
            a0 = math.radians(90 * k + 18)
            a1 = math.radians(90 * k + 72)
            mb.lathe([(1.6, -0.25), (rim_in, -0.25), (rim_in, 0.25), (1.6, 0.25)], 4, "mat.cast_iron", m,
                     False, False, a0=a0, a1=a1)
            for a in (a0, a1):
                mb.box_between((1.6, -0.25, -0.25), (rim_in, 0.25, 0.25), "mat.cast_iron", m @ rotz(math.degrees(a)) @ tr(0, 0, 0))
    else:
        mb.cyl(rim_in, 0.5, seg(lod, 16, 12, 8), "mat.cast_iron", m, z0=-0.25)
    mb.cyl(1.6, 3.0, seg(lod, 12, 8, 6), "mat.cast_iron", m, z0=-1.5)


def chain_link(mb, lod, x, p, mtx=None):
    """One detachable (hook-joint) malleable link of pitch p, x .. x + p, pitch line at z = 0:
    two side bars with rounded ends, a barrel at the leading end and the cross bar at the trailing
    end that hooks into the next link's barrel. Period conveyor chain (estimate, D010 b)."""
    h, t, half = 0.62, 0.2, 0.62     # side bar height and thickness; half the inside width
    if lod == 0:
        n = 4
        r = h / 2
        prof = []
        for i in range(n + 1):        # trailing round end
            a = math.pi / 2 + math.pi * i / n
            prof.append((x + r + r * math.cos(a), r * math.sin(a)))
        for i in range(n + 1):        # leading round end
            a = -math.pi / 2 + math.pi * i / n
            prof.append((x + p - r + r * math.cos(a), r * math.sin(a)))
        for s in (-1, 1):
            # prism along +Y from the XZ outline: map (u, v) -> (u, y, v)
            M = Matrix(((1, 0, 0, 0), (0, 0, 1, s * half + (0 if s > 0 else -t)), (0, 1, 0, 0), (0, 0, 0, 1)))
            mb.prism([(u, v) for u, v in reversed(prof)], t, "mat.cast_iron", M if mtx is None else mtx @ M)
        mb.rod((x + p - h / 2, -half, 0), (x + p - h / 2, half, 0), 0.3, 8, "mat.cast_iron")     # barrel
        mb.rod((x + h / 2, -half, 0), (x + h / 2, half, 0), 0.14, 4, "mat.cast_iron")            # hook bar
    else:
        for s in (-1, 1):
            y0 = s * half + (0 if s > 0 else -t)
            mb.box_between((x, y0, -h / 2), (x + p, y0 + t, h / 2), "mat.cast_iron", mtx)
        if lod == 1:
            mb.rod((x + p - h / 2, -half, 0), (x + p - h / 2, half, 0), 0.3, 6, "mat.cast_iron")


@asset("mach.magneto.chain.segment", "B", PHOTO_B, [
    DP("segment length = work pitch", "magneto.B.work.pitch"),
    DP("chain speed (runtime motion)", "magneto.B.conveyor.speed"),
    LINE_B_DIMS[6],
    DE("link", "detachable hook-joint malleable link, %.3f in pitch, side bars 0.62 x 0.2 in with rounded ends, "
       "barrel 0.6 in dia" % CHAIN_LINK, "in",
       "ESTIMATE (D010 b): chain type not stated in S001; detachable malleable chain was the common conveyor "
       "chain of the period; R003 caption mentions 'the bottom line of the driving chain' only"),
    DE("lug (pusher dog)", "attachment link with a raised dog 0.75 x 1.4 in, top 1.25 in above the pitch line, "
       "front face bevelled", "in",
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
            chain_link(mb, lod, -(k + 1) * p, p)
    else:
        mb.box_between((-PITCH_B, -0.82, -0.31), (0, 0.82, 0.31), "mat.cast_iron")
    top = CHAIN_Z_OFF + 1.25
    # attachment dog: a block on the link with a bevelled pushing face (+X) and a sloped back
    dog = [(-1.1, -0.31), (0.375, -0.31), (0.375, top - 0.25), (0.2, top), (-0.35, top), (-1.1, 0.31)]
    M = Matrix(((1, 0, 0, 0), (0, 0, 1, -0.375), (0, 1, 0, 0), (0, 0, 0, 1)))
    mb.prism([(u, v) for u, v in reversed(dog)], 0.75, "mat.cast_iron", M)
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
    DE("guards", "sheet-steel hoods over the top of the worm wheel and the outer half of the drive sprocket", "-",
       "not resolvable in R004; added as period shop practice for exposed gearing at hip height (estimate)"),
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
    # Guards (estimate: not resolvable in R004; Ford shops guarded gears and sprockets, and an
    # open worm wheel at hip height beside the aisle would be unusual): a sheet-steel hood over
    # the top half of the worm wheel, and a hood over the outer (east) half of the drive
    # sprocket where the chain turns down, carried on flat straps from the bed.
    gm = tr(0, WORM_Y, zc) @ rotx(-90)
    # (local angle a maps to world x = r cos a, z = -r sin a about the shaft: 170-370 deg is the top)
    mb.lathe([(7.4, -1.4), (7.4, 1.4)], seg(lod, 20, 12, 8), "mat.steel_rolled", gm, False, False,
             a0=math.radians(170), a1=math.radians(370))
    if lod < 2:
        for sy in (-1, 1):  # side cheeks of the worm-wheel hood (rim band only), facing outward
            prof = [(5.2, sy * 1.4), (7.4, sy * 1.4)]
            mb.lathe(prof if sy < 0 else prof[::-1], seg(lod, 20, 12, 8), "mat.steel_rolled", gm, False, False,
                     a0=math.radians(170), a1=math.radians(370))
        mb.box_between((-0.6, WORM_Y - 1.4, 0.0), (0.6, WORM_Y + 1.4, zc - 7.2), "mat.steel_rolled")  # strap
    hm = tr(0, 0, zc) @ rotx(-90)
    rh = SPR_RP + 1.6
    mb.lathe([(rh, -2.4), (rh, 2.4)], seg(lod, 16, 10, 6), "mat.steel_rolled", hm, False, False,
             a0=math.radians(110), a1=math.radians(275))
    if lod < 2:
        for sy in (-1, 1):
            prof = [(SPR_RP - 1.0, sy * 2.4), (rh, sy * 2.4)]
            mb.lathe(prof if sy < 0 else prof[::-1], seg(lod, 16, 10, 6), "mat.steel_rolled", hm,
                     False, False, a0=math.radians(110), a1=math.radians(275))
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


# Machinery pass 13 (brief task 3, hist_r11 item 5): R002 (S001 p.109, "at this end the old pipe construction yet
# remains in place") shows the line end as an X-braced pipe stand carrying a vertical spindle fixture with a lever,
# men on both sides; the gray-iron standard is replaced by that stand. Sprocket, take-up and sockets keep their
# places (the sim's line layout is not touched). Fixture centre 16.5 in outboard of the sprocket axis, so its
# 13-in seat clears a 14.63-in flywheel standing at the chain start.
TAIL_FIX_X = 16.5
TAIL_FIX_SEAT_Z = H_B - 0.35


@asset("mach.magneto.line_b.tail", "B", ["R002"], [
    DP("rail top height", "magneto.B.line.height"),
    LINE_B_DIMS[6],
    DE("take-up", "screw take-up bearings, 6 in travel", "in",
       "ESTIMATE: needed for any chain conveyor; not visible in the photos"),
    DS("end stand", "X-braced pipe stand with a vertical spindle fixture and lever at the line end", "-", "S001",
       "p.109 (leaf 132) caption 'at this end the old pipe construction yet remains in place'; plate R002 "
       "(docs/research/hist_r11.md section 2, item 5)", "medium"),
    DE("stand and fixture", "1-1/2 in pipe legs at x -4 and +24 in, y +-9 in, top rails under the take-up, X-braces "
       "in both sides and the outer end; fixture centre %.1f in outboard: cast body 7 in dia, seat 13 in dia at "
       "%.2f in, spindle 1.2 in dia to 45 in with a 10-in lever" % (TAIL_FIX_X, TAIL_FIX_SEAT_Z), "in",
       "ESTIMATE read on R002 against the 35 in rail; the fixture's operation is not stated"),
],
       "West (tail) end of the chain on the old pipe construction (S001 p.109): idler sprocket in screw take-up "
       "bearings on an X-braced pipe stand that carries a vertical spindle fixture with a lever outboard. The line "
       "runs towards local -X, so the layout turns it with the bays (rotZ 180). Rotating child 'sprocket' turns "
       "with the chain. Socket 'fixture' = centre of the fixture seat.")
def _tail(lod):
    mb = MeshBuilder()
    H = H_B
    zc = H - CHAIN_Z_OFF - SPR_RP
    ps = seg(lod, 8, 6, 4)
    pipe = "mat.cast_iron_painted"                           # painted pipe on the painted-iron slot: 2 draw calls, as before
    xs, ys = (-4.0, 24.0), (-9.0, 9.0)
    ztop = zc - 1.75 - PIPE_15
    chain_runs(mb, lod, -18.0, 0.0, H)
    for x in xs:                                             # legs, flanges, cross pipes
        for y in ys:
            mb.cyl(2.6, 0.45, seg(lod, 8, 6, 4), pipe, tr(x, y, 0))   # plain flange (download budget)
            mb.rod((x, y, 0.45), (x, y, ztop + PIPE_15), PIPE_15, ps, pipe)
            if lod < 2:
                pipe_fitting(mb, lod, (x, y, ztop), PIPE_15, "z", pipe)
        mb.rod((x, ys[0], ztop), (x, ys[1], ztop), PIPE_15, ps, pipe)
        mb.rod((x, ys[0], A_LOW_Z), (x, ys[1], A_LOW_Z), PIPE_15 * 0.8, ps, pipe)
    for y in ys:                                             # side rails and X-braces
        mb.rod((xs[0], y, ztop), (xs[1], y, ztop), PIPE_15, ps, pipe)
        mb.rod((xs[0], y, A_LOW_Z), (xs[1], y, A_LOW_Z), PIPE_15 * 0.8, ps, pipe)
        mb.rod((xs[0] + 1, y, A_LOW_Z + 0.8), (xs[1] - 1, y, ztop - 1.0), PIPE_15 * 0.6, ps, pipe)
        mb.rod((xs[1] - 1, y, A_LOW_Z + 0.8), (xs[0] + 1, y, ztop - 1.0), PIPE_15 * 0.6, ps, pipe)
    x = xs[1]                                                # X-brace in the outer end
    mb.rod((x, ys[0] + 1, A_LOW_Z + 0.8), (x, ys[1] - 1, ztop - 1.0), PIPE_15 * 0.6, ps, pipe)
    mb.rod((x, ys[1] - 1, A_LOW_Z + 0.8), (x, ys[0] + 1, ztop - 1.0), PIPE_15 * 0.6, ps, pipe)
    for y in ys:                                             # take-up slides on the side rails
        mb.box((0, y, zc), (12.0, 2.5, 3.5), "mat.cast_iron_painted")
        if lod < 2:
            mb.rod((8.0, y, zc), (-6.0, y, zc), 0.375, 6, "mat.steel_rolled")  # take-up screw
            mb.hexagon(0.9, 0.5, "mat.steel_rolled", tr(8.0, y, zc) @ roty(90))
    # the fixture: plate on the side rails, cast body, seat, spindle, lever towards local -y (plant north)
    fx = TAIL_FIX_X
    pz = ztop + PIPE_15
    mb.box_between((9.0, -10.0, pz), (25.0, 10.0, pz + 0.5), "mat.cast_iron_painted")
    mb.cyl(3.5, TAIL_FIX_SEAT_Z - 0.75 - pz - 0.5, seg(lod, 14, 10, 6), "mat.cast_iron_painted", tr(fx, 0, pz + 0.5))
    mb.cyl(6.5, 0.75, seg(lod, 20, 12, 8), "mat.cast_iron_painted", tr(fx, 0, TAIL_FIX_SEAT_Z - 0.75))
    mb.rod((fx, 0, TAIL_FIX_SEAT_Z), (fx, 0, 45.0), 0.6, seg(lod, 8, 6, 4), "mat.steel_rolled")
    if lod < 2:
        mb.cyl(1.4, 2.0, seg(lod, 10, 6, 4), "mat.cast_iron_painted", tr(fx, 0, 43.0))   # lever boss
        mb.rod((fx, -1.0, 44.0), (fx, -10.5, 45.5), 0.4, 6, "mat.steel_rolled")              # lever
        mb.cyl(0.8, 1.6, 6, "mat.steel_rolled", tr(fx, -10.5, 44.7))                          # knob
    spr = MeshBuilder()
    sprocket(spr, lod, tr(0, 0, 0))
    spr.rod((0, -10.5, 0), (0, 10.5, 0), 0.9375, seg(lod, 10, 8, 6), "mat.steel_machined")
    return {"mesh": mb,
            "parts": {"sprocket": (spr, (0, 0, zc), {"spin": {"axis_gltf": [0, 0, -1], "drivenBy": "chain",
                                                               "radiansPerChainMetre": round(1 / (SPR_RP * IN), 4)}})},
            "sockets": [("chainline", (0, 0, H - CHAIN_Z_OFF)), ("railtop", (-18.0, 0, H)),
                        ("fixture", (fx, 0, TAIL_FIX_SEAT_Z))],
            "pick": ((-18, -12, 0), (26, 12, H + 12))}


# ==================================================================== PROPS
# Heaped small parts. Each heap is a low mound plus individual low-poly parts dropped on
# it (seeded, so reproducible); the trough's '/fill' child holds all heaps and is scaled
# by the runtime along glTF Y from the parts level, about its pivot on the heap's floor.
#
# Machinery pass 7 (D042 item 6, D043 item 5: the display mapping 0.8 + 0.2 x fill ends): the heap
# drawn is the simulation's heap. Its full volume is computed from the sim's stock (capacity in sets
# x pieces per set at a station, read from sim/params and sim/scenarios, nothing changed there) and
# the bulk volume of each part (solid volume of the modelled part / packing fraction, estimates
# below). The trough keeps the outer body the plates show; a raised false bottom (a sheet across the
# compartments) carries the heap, set so that the full stock of the design compartment stands just
# under the rim with a low crown, and the runtime's scale (fill 0..1 about the false bottom) lowers
# the heap in proportion to the stock until the bare false bottom shows at 0.

def _load_stock_tables():
    import json
    with open(os.path.join(REPO, "sim", "params", "magneto_stocks.json")) as fh:
        per_unit = {p["id"]: p for p in json.load(fh)["params"]}
    consumers = {}
    for st in ("A", "B"):
        with open(os.path.join(REPO, "sim", "scenarios", "magneto_%s.json" % st)) as fh:
            sc = json.load(fh)
        n = {}
        for s in sc["stations"]:
            for c in s.get("consumes", []):
                part = c["buffer"].split(".")[-1]
                n[part] = n.get(part, 0) + 1
        consumers[st] = n
    return per_unit, consumers


_STOCK_PARAMS, _STOCK_CONSUMERS = _load_stock_tables()


def pieces_per_set(state, part):
    """Pieces of `part` one station draws per flywheel ('one set' in the scenario): the per-flywheel
    count (magneto.both.stock.<part>.per_unit, 16) shared by the stations that consume it in that
    state's scenario (A: bolts and washers at st02-st05 -> 4, clamps and screws at st16-st19 -> 4,
    supports at st14-st15 -> 8; B: bolts and washers at s01-s04 -> 4, supports s07-s08 -> 8, clamps and
    screws s09-s10 -> 8). The sim's compartment level counts these sets (sim/src/load/scenario.ts)."""
    per = float(_STOCK_PARAMS["magneto.both.stock.%s.per_unit" % part]["value"])
    return per / _STOCK_CONSUMERS[state][part]


# Solid volume of one modelled piece (cu in), from the dimensions the piece functions below draw,
# and the packing fraction of a loose pile of it (estimates: poured small hardware has a bulk density
# of about 2.5 to 3.5 against 7.85 for steel, i.e. 0.3 to 0.45 solid; short headed bolts and screws
# interlock poorly, 0.35; flat washers lie partly stacked, 0.45; flat clamp bars 0.35; short spools 0.4).
def _hexarea(af):
    return 2 * math.sqrt(3) * (af / 2) ** 2


BOLT_AF, BOLT_HEAD_T, BOLT_D, BOLT_L = 0.5625, 0.25, 0.375, 0.75     # 3/8-24 magnet bolt (S001 p.278 thread), length estimate
WASHER_OD, WASHER_ID, WASHER_T = 0.88, 0.40, 0.065                  # estimate (pass three)
# Loose clamp in the heaps. Machinery pass 11: this line read "CLAMP_W, CLAMP_L, CLAMP_T = ..." from pass 7
# (d604d71) and so rebound the module name CLAMP_W (the fitted clamp's radial width, CLAMP_R1 - CLAMP_R0 =
# about 0.99 in, line ~147) to 0.55 after the decorators had run: every later build of part.clamp.magnet and
# of the clamps on the flywheel stages drew 0.55 in clamps, while the committed assets (last built 5034a6d)
# and the manifest text carry 0.99 in. The heap piece keeps its own name and the 0.55 in it was built with
# (the committed troughs); the loose piece is thus narrower than the fitted clamp of the same part (open,
# changing it moves the trough design compartment and false bottom; left for a pass that rebuilds the troughs'
# bodies with a bake).
HEAP_CLAMP_W, CLAMP_L, CLAMP_T = 0.55, 1.6, 0.14                    # estimate (pass three)
SCREW_HEAD_R, SCREW_HEAD_T, SCREW_R, SCREW_L = 0.21, 0.17, 0.12, 0.73  # No.14-24 brass clamp screw (S001 p.278), sizes estimate
PIECE_SOLID_IN3 = {
    "magnet_bolt": _hexarea(BOLT_AF) * BOLT_HEAD_T + math.pi * (BOLT_D / 2) ** 2 * BOLT_L,
    "magnet_bolt_washer": math.pi * ((WASHER_OD / 2) ** 2 - (WASHER_ID / 2) ** 2) * WASHER_T,
    "magnet_clamp": HEAP_CLAMP_W * CLAMP_L * CLAMP_T,
    "clamp_screw": math.pi * SCREW_HEAD_R ** 2 * SCREW_HEAD_T + math.pi * SCREW_R ** 2 * SCREW_L,
    "magnet_support": math.pi * (0.24 ** 2 - 0.12 ** 2) * max(SPOOL_H, 0.25),
}
PACKING = {"magnet_bolt": 0.35, "magnet_bolt_washer": 0.45, "magnet_clamp": 0.35, "clamp_screw": 0.35,
           "magnet_support": 0.40}


def bulk_in3(part):
    return PIECE_SOLID_IN3[part] / PACKING[part]


def stock_volume(state, parts):
    """Bulk volume (cu in) of the sim's full stock of the given station-stock parts in one compartment:
    capacity (sets, magneto.<state>.parts.bin_capacity_sets) x pieces per set x bulk volume per piece."""
    cap = float(PARAMS["magneto.%s.parts.bin_capacity_sets" % state]["value"])
    return sum(cap * pieces_per_set(state, p) * bulk_in3(p) for p in parts)


def _bolt_lp(mb, lod, m, mat):
    """3/8 x 3/4 magnet bolt: hex head and a 4-sided shank (no caps inside)."""
    mb.hexagon(BOLT_AF, BOLT_HEAD_T, mat, m)
    if lod == 0:
        mb.lathe([(0.19, BOLT_HEAD_T), (0.19, BOLT_HEAD_T + BOLT_L)], 4, mat, m, True, False)


def _washer_lp(mb, lod, m, mat):
    """7/8 in washer: one flat ring (both faces share it). 10 sides at lod 0, 6 at lod 1."""
    n = 10 if lod == 0 else 6
    ro, ri, z = WASHER_OD / 2, WASHER_ID / 2, WASHER_T
    verts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        verts += [(ro * math.cos(a), ro * math.sin(a), z), (ri * math.cos(a), ri * math.sin(a), z)]
    faces = [(2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i + 1) for i in range(n)]
    mb.add(verts, faces, mat, m)


def _screw_lp(mb, lod, m, mat):
    mb.cyl(SCREW_HEAD_R, SCREW_HEAD_T, 6 if lod == 0 else 4, mat, m)
    if lod == 0:
        mb.lathe([(SCREW_R, SCREW_HEAD_T), (SCREW_R, SCREW_HEAD_T + SCREW_L)], 3, mat, m, True, False)


def _clamp_lp(mb, lod, m, mat):
    mb.box((0, 0, CLAMP_T / 2), (HEAP_CLAMP_W, CLAMP_L, CLAMP_T), mat, m)


def _spool_lp(mb, lod, m, mat):
    mb.cyl(0.24, SPOOL_H, 6 if lod == 0 else 4, mat, m)


BULK = "mat.parts_bulk"
BRASS = "mat.brass"
PIECE = "mat.parts_heap_steel"


# How each part type comes to rest in a poured heap (pass 7, QA round 08 N4: "a flat scatter of
# identical chips"). Estimates read in R001 (full-resolution crops of the near troughs) and R108:
# washers mostly flat but many tipped against their neighbours and some on edge; bolts on their
# sides at every heading, some nose-down with the head up; clamps flat or tipped on one another;
# screws like small bolts; spools on end or rolled over. Each entry: (share, tilt range in degrees
# from the piece's rest pose, lift in inches to keep a tipped piece out of the mound).
def _pose_bolt(rng):
    r = rng.random()
    if r < 0.7:    # lying on its side, axis roughly horizontal
        return roty(90 + rng.uniform(-25, 25)), 0.22
    if r < 0.9:    # nose down in the heap, head up and leaning
        return roty(180 + rng.uniform(-50, 50)), 0.15
    return roty(rng.uniform(-40, 40)), -0.3   # head down, shank sticking out


def _pose_washer(rng):
    r = rng.random()
    if r < 0.5:
        return rotx(rng.uniform(-12, 12)), 0.0
    if r < 0.88:
        return rotx(rng.uniform(15, 45) * rng.choice((-1, 1))), 0.12
    return rotx(rng.uniform(60, 85) * rng.choice((-1, 1))), 0.3   # on edge, leaning


def _pose_clamp(rng):
    if rng.random() < 0.7:
        return rotx(rng.uniform(-15, 15)), 0.0
    return rotx(rng.uniform(25, 55) * rng.choice((-1, 1))), 0.25


def _pose_screw(rng):
    if rng.random() < 0.75:
        return roty(90 + rng.uniform(-30, 30)), 0.18
    return roty(180 + rng.uniform(-45, 45)), 0.1


def _pose_spool(rng):
    if rng.random() < 0.5:
        return rotx(rng.uniform(-15, 15)), 0.0
    return roty(90 + rng.uniform(-20, 20)), 0.24


CONTENTS = {
    "bolts": (BULK, [(_bolt_lp, 1.0, PIECE, _pose_bolt)]),
    "washers": (BULK, [(_washer_lp, 1.0, PIECE, _pose_washer)]),
    "bolts_washers": (BULK, [(_bolt_lp, 0.45, PIECE, _pose_bolt), (_washer_lp, 0.55, PIECE, _pose_washer)]),
    "clamps": (BULK, [(_clamp_lp, 0.6, PIECE, _pose_clamp), (_spool_lp, 0.4, BRASS, _pose_spool)]),
    "screws": (BULK, [(_screw_lp, 1.0, BRASS, _pose_screw)]),
}
# The sim's station stocks each compartment kind stands for (sim/params/magneto_stocks.json names).
COMPARTMENT_STOCKS = {
    "bolts": ["magnet_bolt"],
    "washers": ["magnet_bolt_washer"],
    "bolts_washers": ["magnet_bolt", "magnet_bolt_washer"],
    "clamps": ["magnet_clamp"],
    "screws": ["clamp_screw"],
}
# pieces per sq in at lod0 and lod1. Pass 6 had (1.2, 0.24), pass 7 (1.19, 0.22). Pass 11 (D064, QA round 10:
# "litter only as sparse pale flakes" on the troughs at the lower detail level): lod1 raised to 0.6, about half
# of lod0, so the heap reads as a continuous layer of pieces rather than a mound with flakes (cost: the
# manifest's lod1 triangles, reported in the pass record).
HEAP_DENSITY = (1.19, 0.6)
HEAP_LAYER_IN = 0.2
HEAP_CROWN_IN = 0.8        # crown of a full heap above its level at the walls (estimate: R001, R108 heaps a little domed)
HEAP_RIM_GAP_IN = 0.3      # full heap at the walls this far under the rim (estimate: R001 near troughs full to the rim)
SHEET_T = 0.08


def _profile_mean(p=0.6, n=400):
    s = sum(math.sin(math.pi * (i + 0.5) / n) ** p for i in range(n)) / n
    return s * s


def heap(mb, lod, x0, x1, w, h_wall, crown, kind, seed, base=0.0, density=None):
    """Lumpy mound from base + h_wall at the walls to base + h_wall + crown in the middle (jitter of
    about a washer's thickness, smooth-shaded), then a dense
    layer of loose parts at real size on it, each type at rest in its own way."""
    rng = random.Random(seed)
    L = x1 - x0
    mound_mat, kinds = CONTENTS[kind]
    cell = (0.75, 2.0, 4.0)[lod]
    nx, ny = max(2, int(round(L / cell))), max(2, int(round(w / cell)))
    hz = lambda u, v: h_wall + crown * (math.sin(math.pi * u) ** 0.6) * (math.sin(math.pi * v) ** 0.6)  # noqa: E731
    grid = {}
    amp = (0.18, 0.1, 0.0)[lod]
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            inner = 0 < i < nx and 0 < j < ny
            grid[i, j] = (x0 + L * u, -w / 2 + w * v, base + hz(u, v) + (rng.uniform(-amp, amp) if inner else 0.0))
    verts = [grid[i, j] for j in range(ny + 1) for i in range(nx + 1)]
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    mb.add(verts, faces, mound_mat)
    if lod == 2:
        return
    count = int(L * w * (density or HEAP_DENSITY)[lod])   # density: pieces per sq in at lod 0 and 1 (default the troughs')
    for _ in range(count):
        u, v = rng.uniform(0.06, 0.94), rng.uniform(0.08, 0.92)
        r = rng.random()
        fn, mat, pose = kinds[-1][0], kinds[-1][2], kinds[-1][3]
        acc = 0.0
        for f, share, mt, ps in kinds:
            acc += share
            if r <= acc:
                fn, mat, pose = f, mt, ps
                break
        rot, lift = pose(rng)
        z = base + hz(u, v) - rng.uniform(0.0, HEAP_LAYER_IN) + lift
        m = tr(x0 + L * u, -w / 2 + w * v, z) @ rotz(rng.uniform(0, 360)) @ rot
        fn(mb, lod, m, mat)


def trough_design(state, L, W, D, kinds):
    """False-bottom depth below the rim and the heap's wall level for a trough whose compartments hold
    `kinds`. The design compartment is the one with the largest sim stock volume (bolts, or bolts
    and washers): its full stock stands HEAP_RIM_GAP_IN under the rim at the walls with a crown of
    HEAP_CROWN_IN. One false bottom per trough (the runtime scales the whole '/fill' child about one
    pivot), so the other compartments' full heaps are drawn at the same height: their ratio of drawn
    to sim volume is reported (extras.fill.volumes) for the historian."""
    t = 0.08
    ncomp = len(kinds)
    Lc, Wc = L / ncomp - 0.3, W - 0.3
    area = Lc * Wc
    vols = {k: stock_volume(state, COMPARTMENT_STOCKS[k]) for k in kinds}
    design = max(vols, key=vols.get)
    m = _profile_mean()
    crown = HEAP_CROWN_IN
    h_wall = vols[design] / area - crown * m
    if h_wall < 0.2:   # too little stock for the crown: lower it
        h_wall = 0.2
        crown = max(0.0, (vols[design] / area - h_wall) / m)
    fb_depth = HEAP_RIM_GAP_IN + h_wall
    if fb_depth > D - t - SHEET_T:
        raise RuntimeError("trough %s: the sim stock does not fit (false bottom %.2f in, depth %.2f in)" % (kinds, fb_depth, D))
    drawn = area * (h_wall + crown * m)
    return {"fb_depth": fb_depth, "h_wall": h_wall, "crown": crown, "design": design,
            "volumes": {k: {"sim_full_in3": round(v, 1), "drawn_full_in3": round(drawn, 1),
                            "drawn_over_sim": round(drawn / v, 2)} for k, v in vols.items()}}


def trough(lod, L, W, D, kinds, seed, des):
    mb = MeshBuilder()
    t = 0.08
    ncomp = len(kinds)
    fb = des["fb_depth"]
    # sides, ends, dividers (open top); origin at the trough top centre. The true bottom is not drawn
    # (pass 7): the false bottom below closes the trough to every view and its 12 triangles pay for it.
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - t / 2, -D), (L / 2, s * W / 2 + t / 2, 0), "mat.sheet_steel")
    for k in range(ncomp + 1):
        x = -L / 2 + L * k / ncomp
        h = 0 if k in (0, ncomp) else -1.0   # dividers stop 1 in below the rim
        mb.box_between((x - t / 2, -W / 2, -D), (x + t / 2, W / 2, h), "mat.sheet_steel")
    # raised false bottom carrying the heaps (pass 7): one sheet across the compartments
    mb.box_between((-L / 2 + t / 2, -W / 2 + t / 2, -fb - SHEET_T), (L / 2 - t / 2, W / 2 - t / 2, -fb), "mat.sheet_steel")
    if lod < 2:
        # rolled top edges on the long sides
        for s in (-1, 1):
            mb.rod((-L / 2, s * (W / 2 + 0.1), 0), (L / 2, s * (W / 2 + 0.1), 0), 0.18, seg(lod, 6, 4, 4),
                   "mat.sheet_steel")
    # heaps authored FULL, standing on the false bottom (z = -fb, the '/fill' pivot)
    fill = MeshBuilder()
    for k, kind in enumerate(kinds):
        x0 = -L / 2 + L * k / ncomp + 0.15
        heap(fill, lod, x0, x0 + L / ncomp - 0.3, W - 0.3, des["h_wall"], des["crown"], kind, seed + k, -fb)
    return mb, fill


def _trough_asset(state, L, W, D, kinds, seed, uv2):
    des = trough_design(state, L, W, D, kinds)

    def fn(lod):
        mb, fill = trough(lod, L, W, D, kinds, seed, des)
        return {"mesh": mb, "sockets": [("hang", (0, 0, 0))], "uv2": uv2,
                "parts": {"fill": (fill, (0, 0, -des["fb_depth"]),
                                   {"fill": {"scaleAxis_gltf": "y", "origin": "false bottom (heap floor)",
                                             "full": 1.0, "empty": 0.0,
                                             "falseBottomBelowRim_in": round(des["fb_depth"], 2),
                                             "designCompartment": des["design"],
                                             "volumes": des["volumes"],
                                             "note": "machinery pass 7: the heap is the sim's heap. Authored full = the sim's "
                                                     "full station stock (capacity in sets x pieces per set x bulk volume per "
                                                     "piece) of the design compartment, standing just under the rim on a raised "
                                                     "false bottom; the runtime scales glTF Y by the sim's fill (0..1) about "
                                                     "the false bottom, so the drawn volume is proportional to the stock. "
                                                     "Strewn parts flatten with the scale; below about 0.3 the mound-only "
                                                     "level is drawn. volumes: sim and drawn full volume per compartment"}})}}
    return fn, des


TROUGH_LOD_NOTE = ("The '/fill' child dominates: lod0 is a lumpy mound (0.75 in cells) under a dense layer of "
                   "loose bolts, washers, clamps, spools and screws at real size, each type at rest in its own way "
                   "(bolts on their sides or nose-down, washers flat, tipped and on edge, seeded); "
                   "about 1.2 pieces per sq in; lod1 a 2 in mound with one piece in five; lod2 the "
                   "mound only. Three material slots in the fill (mat.parts_bulk mound, mat.parts_heap_steel pieces, "
                   "mat.brass) and one in the trough body.")


def _vol_text(des):
    return "; ".join("%s sim %.0f cu in, drawn %.0f (x%.2f)" % (k, v["sim_full_in3"], v["drawn_full_in3"], v["drawn_over_sim"])
                     for k, v in des["volumes"].items())


_TROUGH_A_FN, _TROUGH_A_DES = _trough_asset("A", A_TROUGH["L"], A_TROUGH["W"], A_TROUGH["D"], ["bolts", "washers", "clamps"], 1913, 64)
_TROUGH_B_FN, _TROUGH_B_DES = _trough_asset("B", B_TROUGH["L"], B_TROUGH["W"], B_TROUGH["D"], ["bolts_washers", "screws"], 1914, 32)
STOCK_BASIS = ("sim full stock per compartment = capacity (magneto.%s.parts.bin_capacity_sets, sets) x pieces per set "
               "(magneto.both.stock.<part>.per_unit / stations consuming it in sim/scenarios/magneto_%s.json) x bulk "
               "volume (solid volume of the modelled piece / packing fraction: bolts, screws and clamps 0.35, washers "
               "0.45, spools 0.40; estimates from the bulk density of poured small hardware, 2.5-3.5 against 7.85 for steel)")

asset("prop.bin.trough", "A", ["R001", "R108"], [
    DS("layout", "sheet-metal troughs on the side away from the men, 2-3 compartments per bay", "-", "S107",
       "magneto.A.parts.bin_layout (NARA 1633486, lower half); D015 position", "medium"),
    DE("trough", "%.1f x %.1f x %.1f in deep, three compartments (magnet bolts; washers; clamps and spools)"
       % (A_TROUGH["L"], A_TROUGH["W"], A_TROUGH["D"]),
       "in", "R001 near troughs read against the flywheel and rescaled to the S311 OD (D023); one per pipe-leg bay "
             "(D015) with a 3 in gap at the legs. Re-measured in pass 7 on R001 (full scan) against the bin-side pipe "
             "leg beside the second trough (27 in rail top, S001 p.111): rim about 5 to 8 in under the rail top, the "
             "outer wall's lower edge not resolved in the dark under the rim (9 to 13 in if the faint edge at scan "
             "v 2280 is the bottom); R108 does not resolve it either. No change: 3.7 in under the rail and 9.1 in deep "
             "are inside what the plates allow"),
    DE("false bottom", "%.2f in under the rim (sheet across the three compartments)" % _TROUGH_A_DES["fb_depth"], "in",
       "pass 7: the plates show every compartment heaped to or just under the rim (R001 near troughs, R108) and "
       "nothing below the heaps; the sim's full stock fills only the top of a %.1f in deep compartment, so the heap "
       "stands on a raised false bottom set from the stock volume (%s). Design compartment: %s. %s"
       % (A_TROUGH["D"], STOCK_BASIS % ("A", "A"), _TROUGH_A_DES["design"], _vol_text(_TROUGH_A_DES))),
],
      "Three-compartment sheet-steel parts trough of the 1913 line, carried on the bay's U-straps "
      "(socket 'bin' of mach.magneto.slide_a.bay; origin = trough top centre), heaps on a raised false "
      "bottom. Child '/fill' holds the heaped parts (see extras.fill).", lod_note=TROUGH_LOD_NOTE)(_TROUGH_A_FN)

# Machinery pass 13 (brief task 2, hist_r11 item 7): R108 shows "a long trough under the near rail, continuous over at
# least two bays as far as the scan resolves" where R001 shows separate open bins in the first three leg bays (both
# may be true at different bays, hist_r11). The run trough is prop.bin.trough at the full bay length, so that
# neighbouring troughs read as one. Not a longer trough (a second heaped trough asset is about 390 kB more to
# download): a short splice of the same section closes the 3-in gap at the legs between two troughs; the layout
# places it from the fourth bay on.
A_TROUGH_GAP = A_BAY - A_TROUGH["L"]


@asset("prop.bin.trough.joint", "A", ["R108"], [
    DS("layout", "one continuous trough under the near rail over several bays", "-", "S001",
       "p.19 (leaf 40), plate R108: 'a long trough under the near rail, continuous over at least two bays' "
       "(docs/research/hist_r11.md section 1a and item 7)", "medium"),
    DE("splice", "%.1f in long (the %.1f in gap between two troughs and 0.5 in over each), section of prop.bin.trough "
       "(%.1f x %.1f in), bottom at its false bottom" % (A_TROUGH_GAP + 1.0, A_TROUGH_GAP, A_TROUGH["W"], A_TROUGH["D"]),
       "in", "ESTIMATE: R108 does not resolve joints in the run"),
],
       "Splice between two prop.bin.trough of the 1913 line so that successive bays read as one continuous trough "
       "(R108). Origin = trough top centre, as prop.bin.trough; sides, rolled rims and a bottom at the false bottom.")
def _trough_joint(lod):
    mb = MeshBuilder()
    L, W, D, t = A_TROUGH_GAP + 1.0, A_TROUGH["W"], A_TROUGH["D"], 0.08
    fb = _TROUGH_A_DES["fb_depth"]
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - t / 2, -D), (L / 2, s * W / 2 + t / 2, 0), "mat.sheet_steel")
        if lod < 2:
            mb.rod((-L / 2, s * (W / 2 + 0.1), 0), (L / 2, s * (W / 2 + 0.1), 0), 0.18, seg(lod, 6, 4, 4), "mat.sheet_steel")
    mb.box_between((-L / 2, -W / 2 + t / 2, -fb - SHEET_T), (L / 2, W / 2 - t / 2, -fb), "mat.sheet_steel")
    return {"mesh": mb, "sockets": [("hang", (0, 0, 0))]}

asset("prop.bin.trough.short", "B", ["R001"], [
    DE("trough", "%.1f x %.1f x %.1f in, two compartments (bolts and washers; brass screws)" % (B_TROUGH["L"], B_TROUGH["W"], B_TROUGH["D"]), "in",
       "1914 parts presentation not visible in R003/R004; one short trough per man on the worker-side "
       "ledge of the B line (within 0.25 m of the working edge), same construction as the 1913 troughs"),
    DE("false bottom", "%.2f in under the rim" % _TROUGH_B_DES["fb_depth"], "in",
       "pass 7: as prop.bin.trough, from the stock volume (%s). Design compartment: %s. %s"
       % (STOCK_BASIS % ("B", "B"), _TROUGH_B_DES["design"], _vol_text(_TROUGH_B_DES))),
],
      "Two-compartment trough for the 1914 line's worker-side ledge (socket 'ledge' height of the "
      "line_b bays; origin = trough top centre), heaps on a raised false bottom. Child '/fill' as prop.bin.trough.",
      lod_note=TROUGH_LOD_NOTE)(_TROUGH_B_FN)


@asset("prop.board.magnets16", "AB", ["R001"], [
    DS("supply form", "trays: after charging the magnets go into trays in polarity order, one tray per motor, "
       "and stay so until assembled on the flywheel", "-", "S144", "American Machinist v.39 p.313 right column "
       "(D013 F2: sourced trays replace the estimated boards)", "high"),
    DE("tray", "%.2f x 10 x 1.5 in wooden tray, 3/8 in sides, two rows of 8 magnets laid flat, nested pairs" % PITCH_B, "in",
       "S144 gives the tray and the order, not the form or size; one work pitch long (magneto.B.work.pitch, "
       "pass four) so that it fits beside the trough on a station's ledge; holds one set of 16 V magnets "
       "(about %.1f in long) lying flat" % (LEG_END_R - APEX_R + 0.5)),
],
       "Magnet tray (S144: one tray per motor, magnets in polarity order). The asset id keeps the old "
       "name 'board' because world/src/stocks.ts binds the stock toggle to it; the form is the sourced "
       "tray. Child '/magnets' can be hidden when the tray is empty.")
def _board(lod):
    mb = MeshBuilder()
    L, W, Hh, t = PITCH_B, 10.0, 1.5, 0.375
    mb.box_between((-L / 2, -W / 2, 0), (L / 2, W / 2, 0.5), "mat.wood_raw")          # bottom
    for s in (-1, 1):
        mb.box_between((-L / 2, s * W / 2 - (t if s > 0 else 0), 0.5), (L / 2, s * W / 2 + (0 if s > 0 else t), Hh),
                       "mat.wood_raw")
        mb.box_between((s * L / 2 - (t if s > 0 else 0), -W / 2 + t, 0.5), (s * L / 2 + (0 if s > 0 else t), W / 2 - t, Hh),
                       "mat.wood_raw")
    if lod < 2:  # centre divider between the two rows
        mb.box_between((-L / 2 + t, -0.15, 0.5), (L / 2 - t, 0.15, 1.1), "mat.wood_raw")
    mags = MeshBuilder()
    for row in (-1, 1):
        for k in range(8):
            span = L - 2 * t - 2 * LEG_END_R * math.sin(math.radians(LEG_HALF_ANGLE)) - MAG_W
            x = -span / 2 + k * span / 7
            magnet_v(mags, min(lod + 1, 2) if lod else 1,
                     tr(x, row * 2.45, 0.5) @ rotz(90 * row) @ tr(-(APEX_R + LEG_END_R) / 2, 0, 0))
    out = {"mesh": mb, "sockets": [("grip_l", (-L / 2, 0, 1.0)), ("grip_r", (L / 2, 0, 1.0))], "uv2": 32}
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
            mb.box((sx * (L / 2 + 0.01), 0, D - 1.5), (0.05, 4.0, 1.0), "mat.steel_rolled")  # hand hole
    return {"mesh": mb, "sockets": [("grip_l", (-L / 2, 0, D - 1.5)), ("grip_r", (L / 2, 0, D - 1.5)),
                                    ("contents", (0, 0, t))]}


@asset("prop.skid.flywheel", "AB", ["R001", "R002"], [
    DP("flywheel diameter", "magneto.A.flywheel.diameter"),
    DP("flywheel rim thickness", "magneto.A.flywheel.rim_thickness"),
    DE("skid", "36 x 18 x 5 in hardwood skid, 2 stacks of 5, stack centres %.2f in apart (OD + 1 in)" % (FW_OD + 1.0), "in",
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
    for st, x in enumerate((-(FW_R + 0.5), FW_R + 0.5)):
        for lvl in range(5):
            socks.append(("slot_%02d" % (st * 5 + lvl), (x, 0, 4.0 + lvl * stack_h)))
    return {"mesh": mb, "sockets": socks}


UNIT_H = max(FW_T, SEAT_Z + MAG_T + 0.14 + 0.17)   # finished unit: seat, magnet, clamp, screw head
RACK_CLEAR = 2.0   # in between neighbouring stacks (estimate; the 18 in pitch was the 16 in OD + 2 in)
RACK = dict(stacks=5, per=8, pitch=FW_OD + RACK_CLEAR, D=20.0, H=33.0)   # H: R004 'about 3 ft' (pass four)


@asset("prop.rack.magneto_finished", "AB", ["R004"], [
    DP("flywheel diameter", "magneto.A.flywheel.diameter"),
    DE("rack", "panelled cast stand %.1f x %.0f in, %.0f in high, plank top; %d stacks of %d finished units on 1-1/2 in "
       "pipe spindles through the bore, stack pitch %.2f in (OD + %.0f in); stack height %.1f in" % (
        RACK["stacks"] * RACK["pitch"], RACK["D"], RACK["H"], RACK["stacks"], RACK["per"], RACK["pitch"], RACK_CLEAR,
        RACK["per"] * UNIT_H), "in",
       "R004 (S001 p.110 lower) right half: at least five stacks of light round objects about 2-3 ft high "
       "(magneto_stocks_and_tools.md sec.1.1) standing on a low dark body about 3 ft high with raised borders round "
       "recessed panels (pass four reading of the plate's lower right, north of the drive end); spindles not "
       "resolvable (estimate). 40 seats = the rack capacity estimate of sim/params/magneto_stocks.json"),
    DE("rack ends and lip", "ends framed as the long faces (2.5 in border, 0.4 in proud, 1.5 in mid-rail); 1-1/4 x 3/4 in "
       "raised lip round the top plank", "in",
       "machinery pass 27: R004 (S001 p.110 lower, leaf 133) low structure at the plate's lower right, a raised "
       "rectangular panel outline at x 0.73-0.80, y 0.70-0.85 of the crop and a lip along its top edge; sizes read off "
       "the plate through world/cameras/R004.json (estimate)"),
],
       "Finished-magneto stand at the delivery end: stacks of flywheels laid face up on spindles. Sockets "
       "slot_00..39 are unit seats (bottom-face centre), stack by stack, bottom up, so a filling rack "
       "builds one stack at a time. Front (glTF +Z) faces the line.")
def _rack(lod):
    mb = MeshBuilder()
    ns, per, p, D, Ht = RACK["stacks"], RACK["per"], RACK["pitch"], RACK["D"], RACK["H"]
    W = ns * p
    # Pass four: R004's low panelled structure north of the drive end (plate lower right: a long
    # dark body about 3 ft high with raised borders round recessed panels, the light stacks of
    # flywheels standing on its top) is read as the stand of the finished stacks: a closed cast
    # base with panelled long faces (panel_box, as the drive housing) under a plank top.
    panel_box(mb, -W / 2, W / 2, -D / 2, D / 2, 0.0, Ht - 1.5, border=2.5, relief=0.4)
    # Machinery pass 27 (R004 target plate, D138 ruling 1; check4_target_plate.md W7): the end that faces the R004 camera
    # was plain, so the stand read as a smooth box. The plate's low structure (x 0.62-0.97) shows a raised rectangular
    # panel outline (x 0.73-0.80, y 0.70-0.85, about 16 x 18 in through the camera) and a lip along its top edge. Both
    # ends now carry the long faces' frame (2.5 in border standing 0.4 in proud round a recessed field, plus a 1.5 in
    # mid-rail splitting the field into two panels of about the plate's size), and the top plank a 1-1/4 in raised lip
    # round its edge (stacks clear it: they stand within FW_R of the centre line). Sizes estimate, from the plate.
    END_B, END_R, LIP_H, LIP_W = 2.5, 0.4, 1.25, 0.75
    zt = Ht - 1.5
    for sx in (-1, 1):
        xa, xb = sorted((sx * W / 2, sx * (W / 2 + END_R)))
        mb.box_between((xa, -D / 2, zt - END_B), (xb, D / 2, zt), "mat.cast_iron_painted")
        mb.box_between((xa, -D / 2, 0.0), (xb, D / 2, END_B), "mat.cast_iron_painted")
        mb.box_between((xa, -D / 2, END_B), (xb, -D / 2 + END_B, zt - END_B), "mat.cast_iron_painted")
        mb.box_between((xa, D / 2 - END_B, END_B), (xb, D / 2, zt - END_B), "mat.cast_iron_painted")
        if lod < 2:
            mb.box_between((xa, -0.75, END_B), (xb, 0.75, zt - END_B), "mat.cast_iron_painted")    # mid-rail
    if lod < 2:
        mb.box_between((-W / 2 - 0.5, -D / 2 - 0.6, 0.0), (W / 2 + 0.5, D / 2 + 0.6, 1.0), "mat.cast_iron_painted")  # plinth
    mb.box_between((-W / 2 - 0.75, -D / 2 - 0.75, Ht - 1.5), (W / 2 + 0.75, D / 2 + 0.75, Ht), "mat.wood_raw")   # top plank
    if lod < 2:
        xo, yo = W / 2 + 0.75, D / 2 + 0.75
        for sy in (-1, 1):
            ya, yb = sorted((sy * yo, sy * (yo - LIP_W)))
            mb.box_between((-xo, ya, Ht), (xo, yb, Ht + LIP_H), "mat.wood_raw")                   # lip, long sides
        for sx in (-1, 1):
            xa, xb = sorted((sx * xo, sx * (xo - LIP_W)))
            mb.box_between((xa, -yo + LIP_W, Ht), (xb, yo - LIP_W, Ht + LIP_H), "mat.wood_raw")    # lip, ends
    socks = []
    top = per * UNIT_H + 1.5
    for s in range(ns):
        x = -W / 2 + (s + 0.5) * p
        mb.cyl(PIPE_15, top, seg(lod, 8, 6, 4), "mat.pipe_painted", tr(x, 0, Ht))
        if lod < 2:
            mb.cyl(2.2, 0.4, seg(lod, 10, 6, 4), "mat.pipe_painted", tr(x, 0, Ht))   # flange
        for k in range(per):
            socks.append(("slot_%02d" % (s * per + k), (x, 0, Ht + 0.4 + k * UNIT_H)))
    return {"mesh": mb, "sockets": socks, "uv2": 64,
            "pick": ((-W / 2, -D / 2, 0), (W / 2, D / 2, Ht + top))}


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


# Machinery pass 24 (QA rounds 06-12, "aisle boxes", seven rounds): the three empty tote boxes that stood
# against the State A line under the troughs are gone (R001 and R108 show the trough-side aisle clear and no
# box there). What the sources do say about stock: components were counted "into suitable receptacles" with a
# tag wired to each and delivered to the department "by crane, mono rail or otherwise" (S001 p.68, leaf 91;
# Form 708 'Stock Advance Tag', "No. of Boxes"); before the 1914 slides parts went "into a box or can" moved by
# a laborer (S001 p.272); presses were fed "in barrels, by truck men" (S001 p.284); stock reached the 1913
# assembly floor by "gangs of truckers" (S142 pp.761-762). How the magneto troughs were refilled is not shown
# (magneto_A_layout_review.md sec.5: "an aisle on the trough side suggests truckers from that side"). So: one
# trucker's load, a platform truck with three filled, worn stock boxes, parked in that aisle.
SL_DECK_L, SL_DECK_W = 48.0, 24.0     # deck as prop.truck.platform (estimate there)
SL_WHEEL_R = 4.0                      # 8 in iron wheels, as prop.truck.platform
SL_DECK_H = 2 * SL_WHEEL_R + 1.5 + 3.0   # 12.5 in: wheels under the deck, axle brackets 1.5 in, sills and boards 3 in
SL_BOX = [  # (x centre on the deck, depth in, heap kind, heap level as a share of the depth, rotZ, seed)
    (-17.0, 8.0, "bolts_washers", 0.78, 1.5, 241),
    (0.0, 8.0, "clamps", 0.5, -2.0, 242),
    (17.2, 7.0, "washers", 0.3, 2.5, 243),
]
SL_BOX_L, SL_BOX_W, SL_BOARD = 24.0, 16.0, 0.875       # the stock-box footprint of prop.box.tote (estimate there)
SL_METAL = "mat.parts_heap_steel"                      # iron fittings and the parts: one metal piece (draw calls)
SL_WOOD = "mat.wood_raw"


def _remap(mb, to):
    """Every face whose material is not the wood goes to `to` (one metal piece per LOD: draw calls)."""
    mb.faces = [(f, m if m == SL_WOOD else to) for f, m in mb.faces]
    return mb


def _stock_box(mb, lod, mtx, D, kind, level, seed):
    """One worn stock box (24 x 16 in, depth D) with a heap of the trough parts at `level` of its depth; the
    boards are separate (a gap shows between them), one side board of the shallow box is split lower (wear)."""
    L, W, t = SL_BOX_L, SL_BOX_W, SL_BOARD
    rng = random.Random(seed)
    mb.box_between((-L / 2, -W / 2, 0), (L / 2, W / 2, t), SL_WOOD, mtx)                       # bottom
    for s in (-1, 1):
        top = D - (rng.uniform(0.0, 0.25) if lod < 2 else 0.0)
        if lod < 2 and D < 8.0 and s > 0:   # the split side board: its upper half broken away over half the length
            mb.box_between((-L / 2, W / 2 - t, 0), (L / 2, W / 2, D * 0.55), SL_WOOD, mtx)
            mb.box_between((-L / 2, W / 2 - t, D * 0.55), (-L / 2 + L * 0.45, W / 2, top), SL_WOOD, mtx)
        else:
            mb.box_between((-L / 2, s * W / 2 - (t if s > 0 else 0), 0), (L / 2, s * W / 2 + (0 if s > 0 else t), top),
                           SL_WOOD, mtx)
        mb.box_between((s * L / 2 - (t if s > 0 else 0), -W / 2 + t, 0), (s * L / 2 + (0 if s > 0 else t), W / 2 - t, D),
                       SL_WOOD, mtx)
    if lod < 2:   # iron corner straps (as prop.box.tote) and a hand hole cleat each end
        for sx in (-1, 1):
            for sy in (-1, 1):
                mb.box((sx * (L / 2 + 0.03), sy * (W / 2 - 1.0), D / 2), (0.06, 2.0, D), SL_METAL, mtx)
    # the heap: mound from wall level to a low crown, loose parts on it (build_magneto.heap, lower density)
    h = MeshBuilder()
    h_wall = max(0.4, level * (D - t) - 0.5)
    heap(h, lod, -L / 2 + t + 0.1, L / 2 - t - 0.1, W - 2 * t - 0.2, h_wall, 0.8, kind, seed, base=t,
         density=(0.3, 0.12))
    mb.extend(_remap(h, SL_METAL), mtx)


@asset("prop.truck.stock_load", "A", ["R001", "R108"], [
    DE("four-wheel platform truck", "%g x %g in deck of five loose boards on two iron sills, %g in deck height, "
       "%g in iron wheels in brackets under the deck, pull tongue down on the floor"
       % (SL_DECK_L, SL_DECK_W, SL_DECK_H, 2 * SL_WHEEL_R), "in",
       "ESTIMATE: deck and wheels as prop.truck.platform (common shop truck of the period, catalogue norm, not "
       "sourced for Highland Park); the deck height follows from wheels set under the deck (wheel diameter + "
       "1.5 in bracket + 3 in sill and board) instead of that asset's 18 in on long legs. That trucks carried "
       "stock to the floor is sourced (S142 pp.761-762 'gangs of truckers'; S001 p.284 'barrels, by truck men'); "
       "this truck's form is not"),
    DE("stock boxes", "three boxes 24 x 16 in, 8, 8 and 7 in deep, 7/8 in boards with iron corner straps, set a "
       "little off square on the deck; the shallow one has a split side board", "in",
       "ESTIMATE: footprint as prop.box.tote (one man's carry). Boxes as the receptacles of S001 p.68 (leaf 91: "
       "components counted 'into suitable receptacles', a tag wired to each; Form 708 'No. of Boxes'); sizes, "
       "wear and the split board are not sourced. The wired paper tag is not modelled (one more material)"),
    DE("contents", "the magneto troughs' parts at real size: bolts and washers (78 % of the depth), flat clamps and "
       "support spools (50 %), washers (30 %)", "-",
       "ESTIMATE: the kinds are what R001 shows in the troughs (bolts, washers, spool supports, flat clamps; "
       "photo_index.md R001 correction 2026-12-09); piece sizes and resting poses as the trough heaps "
       "(build_magneto.py heap, estimates there); the levels are illustrative and show no simulated quantity"),
],
       "State A: a trucker's load parked in the aisle on the trough side of the 1913 line (machinery pass 24, "
       "replacing the three empty tote boxes under the troughs). Origin on the floor under the deck centre, deck "
       "along local X, pull handle towards -X lying on the floor. Not simulated: no buffer, station or quantity "
       "behind it. Two materials only (wood; one metal for the iron fittings and the parts, mat.parts_heap_steel) "
       "so it costs two draw calls per LOD level.")
def _stock_load(lod):
    mb = MeshBuilder()
    L, W, Hd, R = SL_DECK_L, SL_DECK_W, SL_DECK_H, SL_WHEEL_R
    # deck: five loose boards with gaps; the second board's end broken back (wear)
    nb, gap = 5, 0.25
    bw = (W - (nb - 1) * gap) / nb
    for k in range(nb):
        y0 = -W / 2 + k * (bw + gap)
        x1 = L / 2 - (2.5 if (k == 1 and lod < 2) else 0.0)
        if lod == 2 and k:
            continue
        if lod == 2:
            mb.box_between((-L / 2, -W / 2, Hd - 1.75), (L / 2, W / 2, Hd), SL_WOOD)
        else:
            mb.box_between((-L / 2, y0, Hd - 1.75), (x1, y0 + bw, Hd), SL_WOOD)
    # two iron sills under the boards, a fork bracket per wheel and four iron wheels set under the deck
    for s in (-1, 1):
        y_in = s * (W / 2 - 2.0)
        mb.box_between((-L / 2, min(y_in, s * (W / 2 - 0.5)), Hd - 3.0), (L / 2, max(y_in, s * (W / 2 - 0.5)), Hd - 1.75),
                       SL_METAL)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L / 2 - 7), sy * (W / 2 - 3.5)
            for yy in (y - 1.25, y + 1.25):   # fork cheeks either side of the wheel
                mb.box_between((x - 1.0, yy - 0.2, R - 0.5), (x + 1.0, yy + 0.2, Hd - 3.0), SL_METAL)
            w = MeshBuilder()
            wheel(w, lod, tr(x, y, R) @ rotx(90), R, 1.5, 5)
            mb.extend(_remap(w, SL_METAL))
    # pull tongue: a forged bar from a clevis at the -X end down to the floor, a loop grip at its end
    tip = (-L / 2 - 26.0, 0.0, 1.2)
    mb.rod((-L / 2 + 1.0, 0, Hd - 2.5), tip, 0.75, seg(lod, 6, 4, 4), SL_METAL)
    if lod < 2:
        mb.torus(3.0, 0.45, seg(lod, 10, 6, 4), 4, SL_METAL, tr(tip[0] - 2.6, 0, 1.0))
    # the load
    for x, D, kind, level, rz, seed in SL_BOX:
        _stock_box(mb, lod, tr(x, 0.3 * (1 if seed % 2 else -1), Hd) @ rotz(90 + rz), D, kind, level, seed)
    return {"mesh": mb, "sockets": [("deck", (0, 0, Hd)), ("handle", tip)]}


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
    DE("sweep", 8.0, "in", "D046 item 1 (conflict B2): 8 in for both the clip and the prop, inside the period "
       "catalogue range 6-14 in and nearer the R001 reading (crank offset 2.2-2.6 in as seen, S107 addition "
       "2026-12-12) than 10 in. The MTM 'crank, 10 in' time element of magneto_estimates.md sec.3.1 is not changed"),
    DE("overall length", 0.36, "m", "D046 item 1 (conflict B1): head top to bit tip about 0.36 m (range 0.30-0.42), "
       "measured on R001 against the same man's fist and profile (S107 addition 2026-12-12: 13-15 in); one "
       "photograph, low confidence. Split (estimate): bit and chuck 4.0 in below the chuck top (the asset "
       "origin), crank frame 9.0 in, head pad 1.2 in: 14.2 in = 0.361 m"),
],
       "Bit brace with two bits as children: '/bit_socket' (hex socket for the magnet bolts) and "
       "'/bit_screwdriver' (for the brass clamp screws); show one. Sockets: grip_head (left hand on "
       "the head), grip_crank (right hand), tip. Machinery pass 8 (D046): 0.36 m overall, 8 in sweep "
       "(was 0.56 m, 10 in); grip convention unchanged: origin at the chuck top on the brace axis, "
       "tip = bit tip on the axis, grip_head = top centre of the head pad on the axis, grip_crank = "
       "middle of the sweep handle, half the sweep off the axis towards local +X.")
def _brace(lod):
    mb = MeshBuilder()
    s = 4.0  # half sweep (8 in sweep, D046)
    zh = 9.0  # top of the crank frame, foot of the head pad
    pts = [(0, 0, 0.0), (0, 0, 1.2), (s, 0, 2.6), (s, 0, 6.4), (0, 0, 7.8), (0, 0, zh)]
    for a, b in zip(pts, pts[1:]):
        mb.rod(a, b, 0.22, seg(lod, 8, 6, 4), "mat.steel_machined")
    wood_handle(mb, lod, tr(s, 0, 2.9), 3.2, 0.55)
    mb.lathe([(0.0001, zh), (1.1, zh + 0.15), (1.2, zh + 0.7), (0.85, zh + 1.1), (0.0001, zh + 1.2)],
             seg(lod, 12, 8, 6), "mat.wood_oiled", None, False, False)
    mb.lathe([(0.0001, -1.6), (0.33, -1.6), (0.52, -0.35), (0.48, 0.0), (0.0001, 0.0)],
             seg(lod, 10, 6, 6), "mat.steel_machined", None, False, False)
    sock = MeshBuilder()
    sock.rod((0, 0, -3.0), (0, 0, -1.6), 0.18, 6, "mat.steel_machined")
    sock.tube(0.45, 0.33, 1.0, seg(lod, 6, 6, 6), "mat.steel_machined", tr(0, 0, -4.0))
    sdr = MeshBuilder()
    sdr.rod((0, 0, -3.6), (0, 0, -1.6), 0.18, 6, "mat.steel_machined")
    sdr.box((0, 0, -3.8), (0.3, 0.05, 0.4), "mat.steel_machined")
    return {"mesh": mb,
            "parts": {"bit_socket": (sock, (0, 0, 0), {}), "bit_screwdriver": (sdr, (0, 0, 0), {})},
            "sockets": [("grip_head", (0, 0, zh + 1.2)), ("grip_crank", (s, 0, 4.5)), ("tip", (0, 0, -4.0))]}


@asset("prop.tool.geared_driver", "AB", ["R001", "R003"], [
    DS("tool", "geared hand driver, T-handle and side crank, box gear case", "-", "S107",
       "NARA 1633486 x about 3560, y 820-1100; S001 p.110 upper photo (leaf 133)", "medium"),
    DE("size", "%.1f in overall, %.1f in gear case, 6 in crank" % (20.0 * K_PHOTO, 4.0 * K_PHOTO), "in",
       "read against the flywheel in R001 (20 in overall at the old 16 in OD) and rescaled to the S311 OD "
       "(x %.4f, D023, pass four); crank radius from the MTM 'crank, 6 in' element (not rescaled)" % K_PHOTO),
],
       "Vertical geared driver: T-handle on top, bevel-gear case with side crank, spindle with a "
       "hex socket. Gear ratio about 3:1 (magneto_estimates.md, rundown_geared).")
def _geared(lod):
    mb = MeshBuilder()
    k = K_PHOTO   # lengths along the spindle read off R001 against the flywheel
    zc, zh = 11.0 * k, 16.5 * k
    mb.rod((0, 0, -2.0 * k), (0, 0, 16.0 * k), 0.25, seg(lod, 8, 6, 4), "mat.steel_machined")
    mb.box((0, 0, zc), (3.0 * k, 3.0 * k, 4.0 * k), "mat.cast_iron_painted")
    if lod < 2:
        mb.gear(1.2, 1.5, 16, 0.4, "mat.cast_iron", tr(0, 1.5 * k + 0.2, zc) @ rotx(-90))
    mb.rod((0, 0, zc), (0, 2.5, zc), 0.25, 6, "mat.steel_machined")
    mb.rod((0, 2.5, zc), (6.0, 2.5, zc), 0.25, 6, "mat.steel_machined")
    wood_handle(mb, lod, tr(6.0, 2.5, zc) @ rotx(-90), 3.5, 0.45)
    wood_handle(mb, lod, tr(-3.5, 0, zh) @ roty(90), 7.0, 0.55)
    mb.tube(0.45, 0.33, 1.0, seg(lod, 6, 6, 6), "mat.steel_machined", tr(0, 0, -3.0 * k))
    return {"mesh": mb, "sockets": [("grip_head", (0, 0, zh)), ("grip_crank", (6.0, 4.0, zc)),
                                    ("tip", (0, 0, -3.0 * k))]}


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
    end_grain_for(aid)   # machinery pass 25: end-grain UVs on wood boards (lib_mach.py)
    cls = aid.split(".")[0]
    root = empty(aid)
    root["state"] = spec["state"]
    root["assetId"] = aid
    tris = []
    bbox = None
    parts_tris = {}
    mats = set()
    uv2_lods, uv2_report = {}, {}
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
        body = to_object("%s_lod%d" % (aid, lod), mb, root)
        px = res.get("uv2") or UV2_PX.get(aid)
        if px:
            uv2_lods[lod] = body
            add_lightmap_uv(body, px, uv2_lods.get(0) if lod else None, uv2_report, aid)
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
    path = BP.raw_glb(REPO, aid)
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
    if uv2_report:
        entry["lightmapUV2"] = uv2_report
    return entry


# Static pieces that get a lightmap UV (TEXCOORD_1 'Lightmap') with the environment builder's
# packer and checker (build_env.lightmap_pack / lightmap_check; world_scene.md sec.6), at the
# texel budget per instance given here or by the asset ('uv2'). Moving or stock-driven parts
# (flywheel stages, chain, sprockets, trough fill, tray magnets, tools) get none. The lighting
# agent decides whether to bake them into the instance atlas.
UV2_PX = {
    "mach.magneto.line_b.bay": 128, "mach.magneto.line_b.pipe_bay": 128, "mach.magneto.line_b.drive": 128,
    "mach.magneto.line_b.tail": 64, "prop.skid.flywheel": 32, "prop.bench.work": 64, "prop.box.tote": 32,
    "prop.truck.stock_load": 64,
}


def add_lightmap_uv(ob, px, lod0, report, aid):
    """Weld coincident vertices, then pack (lod0) or transfer from lod0 (lower LODs)."""
    import bmesh
    import build_env as BE  # noqa: E402  (main() is guarded; toolkit only; cwd = repository root)
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    try:  # edges created by the weld need the same 35 deg split as to_object gives
        me.set_sharp_from_angle(angle=math.radians(35))
    except AttributeError:
        pass
    me.uv_layers.new(name="Lightmap")
    if lod0 is None:
        info, minor = BE.lightmap_pack(ob, px)
        chk = BE.lightmap_check(ob, px, skip=minor)
        # the same fields pack_env.ts ships for the environment assets (lightmapUV2)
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
