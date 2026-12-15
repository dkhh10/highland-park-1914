#!/usr/bin/env python3
"""Generate world/layout/magneto_A.json, magneto_B.json and magneto_B_early.json.

Plain Python (no bpy). Run from anywhere:

    python3 world/blender/make_magneto_layout.py

Inputs (read-only): sim/scenarios/magneto_*.json, sim/params/magneto_*.json and the
editable stage table world/layout/magneto_stages.json (reconstructed operation ->
visual stage). When the historian regroups or renames operations, edit the stage
table (or the grouping parameters) and re-run; no code change is needed. The
script stops with an error if an operation name in the params no longer matches
the name recorded in the stage table, so a silent re-numbering cannot slip through.

Geometry: plant frame, feet (world_scene.md sec.2). The line's position inside the
Transmission Assembly bay (X 503-627, Y 133-170, architecture.md) is NOT sourced: the
transport path is a straight east-west placeholder, marked estimate.
"""

import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
SCHEMA = "layout/0.1"
BUILDING = "bldg.shop.transmission_assembly"
BUILDING_NOTE = ("Department id per world_scene.md sec.12 and world/layout/plant.json. The Feb 1914 "
                 "plan's only TRANSMISSION ASSEMBLY bay is X 503-627, Y 133-170; the magneto line is "
                 "not labelled on that plan. Same place in both states (docs/research/"
                 "magneto_location.md sec.3: rebuilt in place, S001 p.109 caption).")

# Asset frame of the line assets (build_magneto.py): line along local X, worker side = asset
# front. rotZ 180 turns the front to plant north (and local +X to plant west).
ROT_WORKERS_NORTH = 180.0

# Working side and parts side per state, decided from the photographs (machinery builder,
# pass two, 2026-12-09). Written into each layout as "sides".
SIDES_A = {
    "workingSide": "N", "partsSide": "S", "facing": "S",
    "source": "S107", "locator": "NARA 1633486 (R001) and S001 p.19 (R108)", "confidence": "medium",
    "reasoning": [
        "Both 1913 views show the men on one side of the low line and the deep parts troughs on the "
        "other, under the heavy edge pipe on the camera side (R001 lower half; R108 lower left). "
        "docs/research/magneto_inputs_review.md sec.3 reads the same: 'far side only; parts troughs "
        "on the near side'.",
        "Both cameras look downstream, i.e. east: R108's caption says 'the work is moving toward the "
        "back of the picture', and in R001 the bare flywheel is nearest and the magnets are added "
        "further on; the 1914 drive and finished racks are at the east end (S001 p.110), and the line "
        "was rebuilt in place (S001 p.109).",
        "Looking east with the near line at the lower left and the vanishing point at the right (both "
        "photos) puts the camera SOUTH of the line, so the troughs (camera side) are SOUTH and the men "
        "work from the NORTH, facing south. The environment builder's matched cameras "
        "(world/cameras/R001.json, R108.json) reached the same geometry independently.",
        "Reach: the troughs are across the line from the men (trough centre 0.39 m from the line axis "
        "on the far side, D015: 0.33-0.45 m). On the 27 in line the men stoop over the wheel to reach them, "
        "as R001 shows (man in the knitted cap); the crowd clips must reach across, not to their own side.",
    ],
}
SIDES_B = {
    # D022 item 2 (2026-12-10): both sides worked. Each station's side is the sim parameter
    # magneto.B.stations.side_14 / magneto.B_early.stations.side_18 (1 or 2); side1 / side2 say
    # which compass side each number is drawn on. "workingSide" stays a compass letter for older
    # readers: it is the side of side 1.
    "workingSide": "S", "side1": "S", "side2": "N", "partsSide": "each man's own side", "facing": "towards the line",
    "source": "S001", "locator": "p.109 photo (R002, leaf 132); p.110 upper (R003) and lower (R004) photos, leaf 133",
    "confidence": "low",
    "reasoning": [
        "Scored baseline is both-sides working (D022 item 2; sim/params/magneto_B.json "
        "magneto.B.workers.side_of_line both_sides). All three 1914 plates show men south of the line or at "
        "its ends: R002 north 1, south 1 (+1 dim); R003 far (north) 3, near (south) or beyond the work band 6; "
        "R004 north 0, south or east end 5-7 (docs/research/magneto_layout_evidence.md sec.2.1). One-sided "
        "working (D010 b) is a sensitivity only and is not drawn.",
        "Which station stands on which side is the sim parameter (side 1 or 2 per station, chosen by the "
        "fewest re-presentations of the far half; a method, not a source). Which compass side side 1 is "
        "is not in any source; it is a layout estimate taken from the plates: side 1 is drawn SOUTH and side 2 "
        "NORTH because (a) the plates show more men south than north (1 + 6 + 5-7 against 1 + 3 + 0) and side 1 "
        "holds 8 of the 14 men; (b) R004 shows the east end worked from the south with the racks of finished "
        "flywheels NORTH of the line, and on the 14-man line the last station (op29 'remove to rack') is side 2, "
        "so it stands north beside the racks and does not carry the unit across the chain, and stations 11-13 "
        "(side 1) stand south at the east end as R004's group does. On the 18-man start-up line the last station "
        "(s18, op28 + op29) is side 1 by the parameter and so stands south, across the chain from the racks "
        "(known conflict, not resolved here).",
        "R003 ('Middle of ...'): men with geared drivers on the far side face the camera, which looks west "
        "(the overhead is the opaque back of the sawtooth, plant.json glazingFaces_src), so the far side is NORTH; "
        "the apron row and two dark figures stand on the near (south) side or beyond the end of the work band.",
        "Parts: no 1914 photo shows the parts. The 35 in line has the chain under the work, so the 1913 "
        "under-rail troughs on the far side would be out of reach of upright men (crowd builder's reach check). "
        "Each man's trough and magnet tray therefore sit on a ledge on HIS side, inner edge 1.5 in outside the "
        "flywheel and centre 14 in from the line axis (within 0.25 m of the working edge). This is an estimate; "
        "each station has its own ledge section (mach.magneto.line_b.ledge) on its side (pass four).",
        "Confidence low: R003's direction rests on the overhead reading; whether R003's and R004's south-side "
        "men are line operators is low-medium and low (R002's is medium). The July 1914 Engineering Magazine "
        "plates (S106 seq 581-583) would settle it.",
    ],
}

LINE_Y = 151.5        # bay centre line, estimate
LINE_X0 = 530.0       # west (entry) end of the transport path, estimate
PLACEHOLDER = ("Straight east-west placeholder inside the Transmission Assembly bay "
               "(X 503-627, Y 133-170). The line's exact position, and whether it stood "
               "there in 1913, are not sourced (architecture.md, magneto line row). Flow "
               "west to east: S001 p.110 puts the chain drive and the racks of finished "
               "work at the eastern end (R004).")


def load(path):
    with open(os.path.join(REPO, path)) as f:
        return json.load(f)


PARAMS = {}
OPS = {}
for _f in ("magneto_A.json", "magneto_B.json"):
    _d = load("sim/params/" + _f)
    for _p in _d["params"]:
        PARAMS[_p["id"]] = _p
    for _o in _d["operations"]:
        OPS[_o["op_id"]] = _o

TO_FT = {"in": 1 / 12, "ft": 1.0}
# Layout-side parameters: geometry values the layout needs that sim/params does not (yet) carry
# correctly. Same record shape as sim/params so ft() resolves them; they never feed the sim.
_OD_IN = float(PARAMS["magneto.A.flywheel.diameter"]["value"])     # 14.63 in (S311, D023)
_K_PHOTO = _OD_IN / 16.0          # photo lengths read against the old 16 in OD, rescaled (pass four)
_A_BAY_WHEELS = 3                 # build_magneto.A_BAY_WHEELS: flywheels per pipe-leg bay (D015 rule)
A_TROUGH_W_FT = 12.0 * _K_PHOTO / 12   # build_magneto.A_TROUGH["W"] (trough width, in -> ft)
TOTE_HALF_D_FT = 0.2032 / 0.3048       # prop.box.tote half depth across its length (manifest bbox_m, 0.2032 m)
LAYOUT_PARAMS = [
    {"id": "layout.magneto.A.pipe_leg_bay", "value": round(_A_BAY_WHEELS * _OD_IN / 12, 3), "unit": "ft",
     "kind": "estimate",
     "source": "S001", "locator": "R001 (S001 p.19 photo): legs measured in flywheel diameters "
     "(2.6-3.5 wheels per bay); D015; docs/research/magneto_A_layout_review.md sec.3; OD from S311 (D023)",
     "confidence": "low-medium",
     "range": [round(3.5 * _K_PHOTO, 2), round(4.7 * _K_PHOTO, 2)],
     "notes": "1913 pipe-leg bay of the slide (build_magneto.A_BAY = 3 x OD). D015 measures 2.6-3.5 wheel "
              "diameters per bay in R001 (3.5-4.7 ft at the old 16 in OD); the rule '3 flywheels per bay' "
              "gives 3 x 14.63 in = 3.66 ft at the S311 OD (D023; was 4 ft). The sim parameter "
              "magneto.A.line.pipe_leg_spacing (%.2f ft, 'about 4 flywheels' at queue spacing) reads the "
              "same legs differently and is not used for geometry." % float(
                  PARAMS["magneto.A.line.pipe_leg_spacing"]["value"])},
]
for _p in LAYOUT_PARAMS:
    if _p["id"] in PARAMS:
        sys.exit("layout parameter %s is also in sim/params" % _p["id"])
    if not _p["range"][0] <= _p["value"] <= _p["range"][1]:
        sys.exit("layout parameter %s is outside its range" % _p["id"])
    PARAMS[_p["id"]] = _p
A_BAY_PID = "layout.magneto.A.pipe_leg_bay"


def ft(pid):
    p = PARAMS[pid]
    return float(p["value"]) * TO_FT[p["unit"].split(" ")[0]]


def est(reason, **kw):
    d = {"source": "estimate", "reason": reason}
    d.update(kw)
    return d


def r3(x):
    return round(x, 3)


def pt(x, y, z):
    return {"X": r3(x), "Y": r3(y), "Z": r3(z)}


# ------------------------------------------------------------------ stages

def stage_table():
    t = load("world/layout/magneto_stages.json")
    for op_id, row in t["afterOp"].items():
        if op_id not in OPS:
            sys.exit("stage table: %s not in sim/params (operations revised?)" % op_id)
        name = OPS[op_id]["name"]
        if row.get("opName") and row["opName"] != name:
            sys.exit("stage table: %s is now '%s' (table says '%s'); review the stage "
                     "mapping, then update opName" % (op_id, name, row["opName"]))
    missing = [o for o in OPS if o.startswith("magneto.op") and o not in t["afterOp"]]
    if missing:
        sys.exit("stage table: no stage for %s" % missing)
    for whole, halves in t.get("wholeOps", {}).items():
        if whole in t["afterOp"] or whole in OPS:
            sys.exit("stage table: wholeOps %s is also an operation row" % whole)
        for h in halves:
            if h not in t["afterOp"]:
                sys.exit("stage table: wholeOps %s -> %s has no row" % (whole, h))
    unused = t.get("unused", {})
    for op_id, row in t["afterOp"].items():
        if row["stage"] in unused.get("stages", []) or row.get("tool") in unused.get("tools", []):
            sys.exit("stage table: %s uses an asset listed as unused" % op_id)
    return t


def expand(table, recon):
    """Reconstructed operation ids of a group, whole operations replaced by their parts."""
    out = []
    for r in recon:
        parts = table.get("wholeOps", {}).get(r, [r])
        for q in parts:
            if q not in table["afterOp"]:
                sys.exit("stage table: no stage for %s (grouping parameters revised?)" % q)
        out.extend(parts)
    return out


def stages_for(table, ops_of_station):
    """afterOp map for a scenario: each scenario operation shows the stage after
    the last reconstructed operation it contains."""
    after = {}
    for op_id, recon in ops_of_station:
        after[op_id] = table["afterOp"][expand(table, recon)[-1]]["stage"]
    return {"unit": "flywheel_magneto", "initial": table["initial"], "afterOp": after,
            "derivedFrom": "world/layout/magneto_stages.json",
            "source": "estimate",
            "reason": "operation content is the historian's reconstruction "
                      "(docs/research/magneto_estimates.md sec.2); the stage after each "
                      "group of operations is the stage after its last operation"}


def grouping(pid):
    return [["magneto." + o for o in grp] for grp in PARAMS[pid]["value"]]


# ------------------------------------------------------------------- props

def prop(pid, asset, x, y, z, rot=0.0, **kw):
    d = {"id": pid, "asset": asset, "at": pt(x, y, z), "rotZ": rot}
    d.update(kw)
    return d


def common_stock(state, props, buffers, buf_id, x_west, side="N", why=""):
    """Flywheel stock skids at the west end, on the side of the man who loads the line (station 1)."""
    cap = int(PARAMS["magneto.%s.flywheel_stock.capacity" % state]["value"])
    n_skids = -(-cap // 10)
    sg = 1.0 if side == "N" else -1.0
    slots = []
    for k in range(n_skids):
        sid = "magneto.%s.prop.skid%02d" % (state, k + 1)
        props.append(prop(sid, "prop.skid.flywheel", x_west - 4.0 - (k // 2) * 3.5,
                          LINE_Y + sg * (0.5 + (k % 2) * 3.5), 0.0, 90.0,
                          **est("R002 shows stacked round parts at the west end; skids of ten "
                                "(prop.skid.flywheel) to hold the stock buffer, on the %s side beside the man who "
                                "loads the line%s" % ({"N": "north", "S": "south"}[side], why))))
        slots.append({"prop": sid, "sockets": "slot_00..slot_09"})
    buffers.append({"id": buf_id, "asset": "prop.skid.flywheel", "slots": slots,
                    "capacityCheck": {"param": "magneto.%s.flywheel_stock.capacity" % state},
                    **est("position of the flywheel stock not sourced")})


# Finished-goods stand (prop.rack.magneto_finished, pass three): one stand of five stacks of eight
# (40 seats = the rack capacity estimate of sim/params/magneto_stocks.json), long side along the
# line, front to the line. R004 (looking west from beyond the drive) shows the stacks on the right
# of the line (north), at about the depth of the drive housing; magneto_estimates.md sec.3 has the
# last man carry the unit "to a rack, 3 paces". Centre 1.5 ft east of the line end, near edge
# 2.6 ft north of the axis: clear of the drive bed (1 ft half-width) and of the last man's place.
RACK_DX, RACK_DY = 1.5, 3.4
RACK_LEN = 5 * (_OD_IN + 2.0) / 12   # build_magneto.RACK: 5 stacks at OD + 2 in pitch, long side along the line
RACK_GAP = 0.5               # ft between the end of the last work zone and the west end of the stand


def finished_racks(state, props, x_centre, where):
    props.append(prop("magneto.%s.prop.rack01" % state, "prop.rack.magneto_finished",
                      x_centre, LINE_Y + RACK_DY, 0.0, 0.0,
                      **est("R004: stacks of light round parts, about 2-3 ft high, at least five, beside the "
                            "east end of the line on the right looking west = north "
                            "(sides.reasoning); stand and spindles not resolvable; " + where,
                            photoRef="R004")))


def trucks(state, props, x_west, x_east):
    props.append(prop("magneto.%s.prop.handtruck01" % state, "prop.truck.hand",
                      x_west - 9.0, LINE_Y + 4.0, 0.0, 0.0,
                      **est("period shop equipment for moving flywheel stock; not in the photos")))
    props.append(prop("magneto.%s.prop.platformtruck01" % state, "prop.truck.platform",
                      x_east + 8.0, LINE_Y + 8.0, 0.0, 90.0,
                      **est("period shop equipment for taking finished work away; not in the photos")))


# ------------------------------------------------------------------ state A

def layout_A(table):
    sc = load("sim/scenarios/magneto_A.json")
    H = ft("magneto.A.line.height")
    L = ft("magneto.A.line.length")
    bay = ft(A_BAY_PID)
    spacing = ft("magneto.A.station.spacing")
    entry = 4.0  # ft, magneto_estimates.md sec.6: "29 x 22 in + 2 x 4 ft ends"
    x0, x1 = LINE_X0, LINE_X0 + L
    props, buffers = [], []
    n_bays = int(-(-L // bay))
    trough_off = 15.5 / 12      # build_magneto.A_TROUGH_Y (socket 'bin'), parts side = south (D015: 0.33-0.45 m)
    trough_top = H - 4.0 * _K_PHOTO / 12   # build_magneto.A_TROUGH_TOP (rail top - 4 in x OD/16, pass four)
    for k in range(n_bays):
        props.append(prop("magneto.A.prop.bay%02d" % (k + 1), "mach.magneto.slide_a.bay",
                          x0 + bay * (k + 0.5), LINE_Y, 0.0, ROT_WORKERS_NORTH,
                          **est("bays repeat at the pipe-leg spacing measured in R001 (layout parameter %s = "
                                "%.2f ft, 3 wheel diameters, estimate inside the rescaled D015 range; not the "
                                "%.2f ft sim parameter magneto.A.line.pipe_leg_spacing) from the west end of the "
                                "placeholder path; %d bays cover %.1f ft; turned so the worker side (asset front) "
                                "faces north (sides)"
                                % (A_BAY_PID, bay, ft("magneto.A.line.pipe_leg_spacing"), n_bays, n_bays * bay))))
        # machinery pass 13: separate bins in the first three bays (R001), one continuous run from the fourth
        # bay on (R108, hist_r11 item 7): a splice closes the gap at the legs between this trough and the last
        if k >= 4:
            props.append(prop("magneto.A.prop.trough_joint%02d" % k, "prop.bin.trough.joint",
                              x0 + bay * k, LINE_Y - trough_off, trough_top, ROT_WORKERS_NORTH,
                              source="S001", locator="p.19 (leaf 40), plate R108: a long trough under the near rail, "
                              "continuous over at least two bays (docs/research/hist_r11.md item 7)", confidence="medium",
                              note="splice over the 3-in gap between troughs %02d and %02d at the pipe legs; separate "
                                   "bins in the first three bays as R001" % (k, k + 1)))
        props.append(prop("magneto.A.prop.trough%02d" % (k + 1), "prop.bin.trough",
                          x0 + bay * (k + 0.5), LINE_Y - trough_off, trough_top, ROT_WORKERS_NORTH,
                          attach={"to": "magneto.A.prop.bay%02d" % (k + 1), "socket": "bin"},
                          source="S107", locator="NARA 1633486 lower half; S001 p.19 (R108) lower left; "
                          "magneto.A.parts.bin_layout", confidence="medium",
                          note="one deep trough per bay between the bin-side legs, outboard of the edge pipe, "
                               "centre 15.5 in (0.39 m) from the line axis on the side away from the men "
                               "(south, see sides; D015 0.33-0.45 m); the '/fill' child follows the sim's "
                               "station stocks bound to the nearest trough (world/src/stocks.ts)"))
    # machinery pass 13 (R108, hist_r11 item 7): a white cloth or garment draped over the trough's outer rim at
    # mid-right of the plate (x 0.69-0.76, y 0.60-0.75): through the R108 camera (pass-13 pose) at X 560.5. The
    # plate's second cloth at the right edge (x 0.93-1.0) cannot lie on this trough in that camera; not placed.
    props.append(prop("magneto.A.prop.cloth01", "prop.bg.cloth_draped", 560.5,
                      LINE_Y - trough_off - A_TROUGH_W_FT / 2, trough_top, 3.0, source="S001",
                      locator="p.19 (leaf 40), plate R108: white cloths or garments draped over the trough edge "
                      "(docs/research/hist_r11.md section 1a, item 7)", confidence="low",
                      note="machinery pass 13: on the outer rim of the trough of bay 9; what it is and its size are "
                           "estimates"))
    for pid, x in (("magneto.A.prop.end_w", x0), ("magneto.A.prop.end_e", x0 + n_bays * bay)):
        props.append(prop(pid, "mach.magneto.slide_a.end", x, LINE_Y, 0.0, ROT_WORKERS_NORTH,
                          **est("slide end with stop")))
    # magnet boards for the four magnet-placing operations, on a bench behind the men (north)
    props.append(prop("magneto.A.prop.bench01", "prop.bench.work", x0 + entry + 2.5 * spacing,
                      LINE_Y + 4.5, 0.0, 0.0,
                      **est("magnets came in trays in polarity order, one tray per motor (S144 p.313, "
                            "D013 F2); where the trays stood on the 1913 line is not shown in R001 (magnets "
                            "are not seen in the troughs); a bench behind the magnet men")))
    for k in range(4):
        props.append(prop("magneto.A.prop.board%02d" % (k + 1), "prop.board.magnets16",
                          x0 + entry + (1.5 + k) * spacing, LINE_Y + 4.5 - 0.6, 34.05 / 12, 0.0,
                          attach={"to": "magneto.A.prop.bench01", "socket": "worktop"},
                          **est("one magnet tray (S144; asset id keeps the name 'board') per magnet-placing "
                                "man (ops 02-05)")))
    # Machinery pass 11 had moved three stock boxes (prop.box.tote) from the open aisle to the floor under the
    # troughs. Machinery pass 24 (QA rounds 06-12, "aisle boxes", seven rounds): R001 shows the trough side of
    # the line as an open plank aisle with bins only under the rail, R108 the aisle clear, and no photograph
    # shows a box there; the three boxes are removed. In their place, what the period sources describe for
    # stock delivery: a trucker's load (S001 p.68 tagged receptacles, S001 p.272 'a box or can' moved by a
    # laborer, S001 p.284 'truck men', S142 'gangs of truckers'), one platform truck with three filled stock
    # boxes (prop.truck.stock_load) parked in the trough-side aisle. Its place is an estimate chosen so that it
    # stands outside the R001 and R108 frames (right edges 5.3 and -3.2 deg from those lenses; matched cameras
    # unchanged, D087) and in the right half of tour waypoint W01, which the critic named.
    trough_out = trough_off + A_TROUGH_W_FT / 2           # outer wall of the troughs, ft south of the axis
    props.append(prop("magneto.A.prop.stockload01", "prop.truck.stock_load", 549.0, round(LINE_Y - 6.2, 3), 0.0,
                      3.5,
                      **est("trucker's load of three stock boxes for the troughs, parked in the trough-side aisle "
                            "%.1f ft south of the troughs' outer wall, a little off square, pull handle to the west "
                            "on the floor; where trucks stood while the troughs were refilled is not shown in any "
                            "photograph (magneto_A_layout_review.md sec.5)" % (6.2 - trough_out - 1.0))))
    common_stock("A", props, buffers, "magneto.A.buf.flywheel", x0)
    finished_racks("A", props, x0 + n_bays * bay + RACK_DX,
                   "1913 (State A) has no evidence and uses the same stand, centre 1.5 ft past the "
                   "east end of the slide")
    trucks("A", props, x0, x0 + n_bays * bay)

    stations = []
    for i, st in enumerate(sc["stations"]):
        stations.append({
            "id": st["id"], "side": SIDES_A["workingSide"], "standOff": {"ft": 1.5},
            "facing": SIDES_A["facing"],
            "along": {"base": {"ft": entry}, "step": {"param": "magneto.A.station.spacing"},
                      "index": i + 0.5},
            "source": SIDES_A["source"], "locator": SIDES_A["locator"],
            "confidence": SIDES_A["confidence"],
            "note": "working side north from the photographs (layout 'sides'); men stand 22 in apart "
                    "(param) from a 4 ft entry end (estimate, magneto_estimates.md sec.6)"})
    for b in sc["buffers"]:
        if b.get("kind") != "wip":
            continue
        a, c = b["between"]
        ia = int(a[-2:])
        buffers.append({"id": b["id"], "asset": None, "on": "magneto.A.line",
                        "along": {"base": {"ft": entry}, "step": {"param": "magneto.A.station.spacing"},
                                  "index": ia},
                        "slotPitch": {"param": "magneto.A.work.min_pitch"},
                        **est("flywheels wait on the flat-bar rails between two men (R001: wheels "
                              "touching); the rails are continuous, so any spacing down to min_pitch fits")})
    ops = [(st["ops"][0], st["ops"]) for st in sc["stations"]]
    return {
        "schema": SCHEMA, "scenario": sc["id"], "state": "A",
        "building": BUILDING, "buildingNote": BUILDING_NOTE,
        "sides": SIDES_A,
        "transports": [{
            "id": sc["transport"][0]["id"], "kind": sc["transport"][0]["kind"],
            "path": [pt(x0, LINE_Y, 0.0), pt(x1, LINE_Y, 0.0)],
            "height": {"param": "magneto.A.line.height"},
            "lengthCheck": {"param": "magneto.A.line.length"},
            "flow": "+X (west to east)",
            **est(PLACEHOLDER)}],
        "stations": stations,
        "buffers": buffers,
        "props": props,
        "stages": stages_for(table, ops),
        "toolHints": tool_hints(table, ops),
    }


# ------------------------------------------------------------------ state B

# build_magneto (pass four): ledge inner angle 1.5 in outside the wheel, 9 in slot -> centre OD/2 + 6 in
B_LEDGE_Y = (_OD_IN / 2 + 1.5 + 4.5) / 12
B_LEDGE_TOP = (float(PARAMS["magneto.B.line.height"]["value"]) - 3.0) / 12
B_TROUGH_L = float(PARAMS["magneto.B.work.pitch"]["value"]) / 12    # trough one work pitch long
B_BOARD_L = float(PARAMS["magneto.B.work.pitch"]["value"]) / 12     # magnet tray one work pitch long
MAGNET_OPS = {"magneto.op02", "magneto.op03", "magneto.op04", "magneto.op05"}


def layout_B(table, early=False):
    scid = "magneto_B_early" if early else "magneto_B"
    sc = load("sim/scenarios/%s.json" % scid)
    L = ft("magneto.B.line.length")
    pipe_bay = ft(A_BAY_PID)    # the remaining 1913 pipe bays keep the 1913 leg spacing
    gray_bay = 5.0          # build_magneto.BAY_B (60 in), estimate
    x0, x1 = LINE_X0, LINE_X0 + L
    props, buffers = [], []
    R = ROT_WORKERS_NORTH
    props.append(prop("magneto.B.prop.tail", "mach.magneto.line_b.tail", x0, LINE_Y, 0.0, R,
                      source="S001", locator="p.109 caption (leaf 132): 'at this end the old pipe construction yet "
                      "remains in place'; plate R002 (docs/research/hist_r11.md item 5)", confidence="low",
                      note="machinery pass 13: tail sprocket on an X-braced pipe stand carrying a vertical spindle "
                           "fixture with a lever outboard (R002); stand and fixture sizes are estimates"))
    # machinery pass 13 (R002, hist_r11 section 2 and item 5): static pieces the plate shows at the line end, placed
    # through the R002 camera (world/cameras/R002.json): a large spoked wheel on edge at the right edge (x 83-100 %,
    # y 40-75 %: u 0.86-1.0), a thin pipe column at the left (x 15-19 %: u 0.14-0.19, foot v 0.72) and a box on the
    # floor at the bottom (x 37-50 %, y 91-99 %: u 0.41, v 0.84-0.9). The wheel stands south of the s01/s02 men's
    # zones (their stand-off 2 ft, Y 149.5), the box under the rails east of the stand. Identities unknown; estimates.
    for pid, asset, x, y, why in (
            ("magneto.B.prop.r002_wheel", "prop.bg.wheel_spoked", 534.0, 147.3, "large wheel on edge, R002 right edge"),
            ("magneto.B.prop.r002_pipe", "prop.bg.pipe_stanchion", 533.0, 153.7, "thin round pipe column, R002 left"),
            ("magneto.B.prop.r002_box", "prop.box.tote", 530.9, 151.9, "box on the floor, R002 bottom")):
        props.append(prop(pid, asset, x, y, 0.0, 0.0, source="S001", locator="p.109 (leaf 132), plate R002; "
                          "docs/research/hist_r11.md item 5", confidence="low",
                          note="machinery pass 13: %s; place from the plate through the R002 camera (estimate)" % why))
    xa = x0 + 1.5
    n_pipe = 2
    for k in range(n_pipe):
        props.append(prop("magneto.B.prop.pipebay%02d" % (k + 1), "mach.magneto.line_b.pipe_bay",
                          xa + pipe_bay * (k + 0.5), LINE_Y, 0.0, R,
                          source="S001", locator="p.109 caption (leaf 132): 'at this end the old pipe "
                          "construction yet remains in place'", confidence="medium",
                          note="number of remaining pipe bays (2) is an estimate"))
    xb = xa + n_pipe * pipe_bay
    n_gray = int((x1 - 2.5 - xb) // gray_bay)
    for k in range(n_gray):
        props.append(prop("magneto.B.prop.bay%02d" % (k + 1), "mach.magneto.line_b.bay",
                          xb + gray_bay * (k + 0.5), LINE_Y, 0.0, R,
                          source="S001", locator="p.110 caption (leaf 133): 'gray-iron and angle-bar "
                          "construction'", confidence="medium",
                          note="standard spacing 5 ft is an estimate"))
    props.append(prop("magneto.B.prop.drive", "mach.magneto.line_b.drive", x1, LINE_Y, 0.0, R,
                      source="S001", locator="p.110 lower photo and caption (leaf 133)",
                      confidence="medium", note="drive at the east end (caption); worm on the asset's rear = "
                      "south side (with both sides worked, D022, the south side is also worked; the worm's side is "
                      "not visible in R004); geometry estimate"))
    props.append(prop("magneto.B.prop.belt01", "prop.belt.flat", x1 + 14.0 / 12, LINE_Y - 18.5 / 12,
                      2.0, 0.0, attach={"to": "magneto.B.prop.drive", "socket": "belt"},
                      spanTo="overhead line shaft (env, height from plant.json)",
                      **est("belt from the overhead line shaft (R004 shows shafting and belts)")))
    side_pid = "magneto.B_early.stations.side_18" if early else "magneto.B.stations.side_14"
    sides = PARAMS[side_pid]["value"]
    if len(sides) != len(sc["stations"]):
        sys.exit("%s has %d entries for %d stations" % (side_pid, len(sides), len(sc["stations"])))
    side_st1 = SIDES_B["side1"] if sides[0] == 1 else SIDES_B["side2"]
    common_stock("B", props, buffers, "magneto.B.buf.flywheel", x0, side_st1,
                 " (pass four: station 1 stands on side %d = %s, %s[0]; R002, looking east from the west end, "
                 "shows stacked parts on shelves on the left (north, kept as the background stock rack) and a man, "
                 "a large round object and a box on the floor on the right (south); nothing there contradicts "
                 "the flywheel stock beside the loader)" % (sides[0], side_st1, side_pid.split(".")[-1]))
    trucks("B", props, x0, x1 + 4.0)
    if early:
        groups = grouping("magneto.B_early.stations.grouping_18")
    else:
        groups = grouping("magneto.B.stations.grouping_14")
    if len(groups) != len(sc["stations"]):
        sys.exit("grouping has %d groups for %d stations" % (len(groups), len(sc["stations"])))
    entry = ft("magneto.B.line.entry_length")
    zone = ft("magneto.B.station.zone_length")
    # D018: the 14-man line spreads its zones at zone_pitch (zone k starts at entry + k x pitch,
    # man at the zone centre); the 18-man early line keeps contiguous zones (pitch = zone length)
    step_pid = "magneto.B.station.zone_length" if early else "magneto.B.station.zone_pitch"
    pitch = ft(step_pid)
    half = (zone / 2) / pitch           # index offset of the zone centre (18/47 on the 14-man line)
    n_st = len(sc["stations"])
    x_last_end = x0 + entry + pitch * (n_st - 1) + zone
    finished_racks("B", props, x_last_end + RACK_GAP + RACK_LEN / 2,
                   "the last man carries the unit 'to a rack, 3 paces' (magneto_estimates.md sec.3): the "
                   "stand starts 0.5 ft past the end of the last work zone (derived from entry_length, "
                   "%s and zone_length), so it stands beside the last man" % step_pid.split(".")[-1])
    stations = []
    for i, (st, grp) in enumerate(zip(sc["stations"], groups)):
        if sides[i] not in (1, 2):
            sys.exit("%s[%d] = %r: expected 1 or 2" % (side_pid, i, sides[i]))
        side = SIDES_B["side1"] if sides[i] == 1 else SIDES_B["side2"]
        stations.append({
            "id": st["id"], "side": side, "standOff": {"ft": 2.0},
            "facing": {"N": "S", "S": "N"}[side],
            "sideParam": {"param": side_pid, "index": i},
            "along": {"base": {"param": "magneto.B.line.entry_length"},
                      "step": {"param": step_pid}, "index": i + half},
            **est(("zone centre from the scenario's zone rule (contiguous zones of zone_length)" if early else
                   "zone centre from the scenario's zone rule (D018: zone k starts at entry_length + k x "
                   "zone_pitch; centre = entry_length + zone_pitch x (k + 18/47), i.e. + zone_length / 2)")
                  + "; side from the sim parameter (both sides worked, D022 item 2): side 1 drawn south, side 2 north "
                  "(layout 'sides'); stand-off 2 ft so the man stands behind the ledge with his trough on his own side")})
        # parts within reach: one short trough per man on the ledge, plus the magnet board for
        # the magnet-placing men; on the man's own side of the line
        xc = x0 + entry + pitch * (i + half)
        sgn = 1.0 if side == "N" else -1.0
        has_magnets = any(op in MAGNET_OPS for op in expand(table, grp))
        xt = xc - (B_BOARD_L / 2 + 0.05) if has_magnets else xc
        props.append(prop("%s.prop.ledge" % st["id"], "mach.magneto.line_b.ledge",
                          xc, LINE_Y, 0.0, R if side == "N" else 0.0, station=st["id"],
                          **est("pass four: one ledge section (mach.magneto.line_b.ledge, zone_length long) per "
                                "station on the man's own side, hung from the rail on that side (both sides worked, "
                                "D022 item 2); carries his trough and magnet tray. R003 shows light small parts at "
                                "line height on the near (south) side; the 1914 parts presentation is otherwise not "
                                "visible (R002, R003, R004)")))
        props.append(prop("%s.prop.trough" % st["id"], "prop.bin.trough.short",
                          xt, LINE_Y + sgn * B_LEDGE_Y, B_LEDGE_TOP + 0.1 / 12,
                          R if side == "N" else 0.0,
                          station=st["id"],
                          **est("1914 parts presentation not visible in R003/R004; a short trough per man "
                                "on the ledge on his own side of the line (socket 'ledge' of his "
                                "mach.magneto.line_b.ledge), within 0.25 m of the working edge (sides)")))
        if has_magnets:
            props.append(prop("%s.prop.board" % st["id"], "prop.board.magnets16",
                              xc + (B_TROUGH_L / 2 + 0.05), LINE_Y + sgn * B_LEDGE_Y, B_LEDGE_TOP,
                              R if side == "N" else 0.0, station=st["id"],
                              **est("magnet tray of 16 (S144 trays; magneto.B.magnet.supply_form) beside the "
                                    "trough on the ledge, for the men whose operations place magnets")))
    ops = []
    for st, grp in zip(sc["stations"], groups):
        ops.append((st["ops"][0], grp))
    chain = {"asset": "mach.magneto.chain.segment", "pitch": {"param": "magneto.B.work.pitch"},
             "speed": {"param": "magneto.B.conveyor.speed" if not early else "magneto.B_early.conveyor.speed"},
             "topStrand": "transport path at chain line (rail top - 0.75 in)",
             "returnStrand": "below, between the tail and drive sprockets, segment rotated 180 deg about X",
             **est("chain type, lug form and return strand not visible in the photos; estimates until the "
                   "July 1914 Engineering Magazine plates (S106 seq 581-583) are measured (D010 b)")}
    return {
        "schema": SCHEMA, "scenario": sc["id"], "state": "B",
        "building": BUILDING, "buildingNote": BUILDING_NOTE,
        "sides": SIDES_B,
        "transports": [{
            "id": sc["transport"][0]["id"], "kind": sc["transport"][0]["kind"],
            "path": [pt(x0, LINE_Y, 0.0), pt(x1, LINE_Y, 0.0)],
            "height": {"param": "magneto.B.line.height"},
            "lengthCheck": {"param": "magneto.B.line.length"},
            "flow": "+X (west to east)", "chain": chain,
            **est(PLACEHOLDER)}],
        "stations": stations,
        "buffers": buffers,
        "props": props,
        "stages": stages_for(table, ops),
        "toolHints": tool_hints(table, ops, geared=True),
    }


def tool_hints(table, ops, geared=False):
    """Tool per scenario operation (for anim_map.json, owned by the crowd builder):
    the tools of all reconstructed operations in the group, in order."""
    out = {}
    for op_id, recon in ops:
        tools = []
        for r in expand(table, recon):
            t = table["afterOp"][r].get("tool")
            if t == "prop.tool.brace" and geared and table["afterOp"][r].get("rundown"):
                t = "prop.tool.geared_driver"   # magneto.B.tool.rundown
            if t and t not in tools:
                tools.append(t)
        out[op_id] = tools
    return out


def main():
    table = stage_table()
    out = os.path.join(REPO, "world", "layout")
    for name, data in (("magneto_A.json", layout_A(table)),
                       ("magneto_B.json", layout_B(table)),
                       ("magneto_B_early.json", layout_B(table, early=True))):
        # length check as the loader will do it (path vs lengthCheck within 1 %)
        tp = data["transports"][0]
        a, b = tp["path"][0], tp["path"][-1]
        length = ((b["X"] - a["X"]) ** 2 + (b["Y"] - a["Y"]) ** 2) ** 0.5
        want = ft(tp["lengthCheck"]["param"])
        assert abs(length - want) <= 0.01 * want, (name, length, want)
        with open(os.path.join(out, name), "w") as f:
            json.dump(data, f, indent=2)
            f.write("\n")
        n_est = sum(1 for k in ("transports", "stations", "buffers", "props")
                    for e in data[k] if e.get("source") == "estimate")
        n_all = sum(len(data[k]) for k in ("transports", "stations", "buffers", "props"))
        print("%s: %d entries, %d estimate" % (name, n_all, n_est))


if __name__ == "__main__":
    main()
