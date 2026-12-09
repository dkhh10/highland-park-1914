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
BUILDING = "bldg.A.transmission_assembly"
BUILDING_NOTE = ("Building id as in the world_scene.md example; to be reconciled with "
                 "world/layout/plant.json (environment builder). The Feb 1914 plan's only "
                 "TRANSMISSION ASSEMBLY bay is X 503-627, Y 133-170 (architecture.md sec. on the "
                 "magneto line); the magneto line is not labelled on that plan.")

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


def common_stock(state, props, buffers, buf_id, x_west):
    """Flywheel stock skids at the west end, finished racks at the east end."""
    cap = int(PARAMS["magneto.%s.flywheel_stock.capacity" % state]["value"])
    n_skids = -(-cap // 10)
    slots = []
    for k in range(n_skids):
        sid = "magneto.%s.prop.skid%02d" % (state, k + 1)
        props.append(prop(sid, "prop.skid.flywheel", x_west - 4.0 - (k // 2) * 3.5,
                          LINE_Y - 2.0 + (k % 2) * 4.0, 0.0, 90.0,
                          **est("R002 shows stacked round parts at the west end; skids of ten "
                                "(prop.skid.flywheel) to hold the stock buffer")))
        slots.append({"prop": sid, "sockets": "slot_00..slot_09"})
    buffers.append({"id": buf_id, "asset": "prop.skid.flywheel", "slots": slots,
                    "capacityCheck": {"param": "magneto.%s.flywheel_stock.capacity" % state},
                    **est("position of the flywheel stock not sourced")})


def finished_racks(state, props, x_east):
    for k in range(2):
        props.append(prop("magneto.%s.prop.rack%02d" % (state, k + 1), "prop.rack.magneto_finished",
                          x_east - 3.0 - k * 5.5, LINE_Y + 4.0, 0.0, 180.0,
                          **est("R004: racks stacked with light round parts at the east end, "
                                "right of the line (here: north side, facing the line); count and form not resolvable",
                                photoRef="R004")))


def trucks(state, props, x_west, x_east):
    props.append(prop("magneto.%s.prop.handtruck01" % state, "prop.truck.hand",
                      x_west - 9.0, LINE_Y + 4.0, 0.0, 0.0,
                      **est("period shop equipment for moving flywheel stock; not in the photos")))
    props.append(prop("magneto.%s.prop.platformtruck01" % state, "prop.truck.platform",
                      x_east + 8.0, LINE_Y - 3.0, 0.0, 90.0,
                      **est("period shop equipment for taking finished work away; not in the photos")))


# ------------------------------------------------------------------ state A

def layout_A(table):
    sc = load("sim/scenarios/magneto_A.json")
    H = ft("magneto.A.line.height")
    L = ft("magneto.A.line.length")
    bay = ft("magneto.A.line.pipe_leg_spacing")
    spacing = ft("magneto.A.station.spacing")
    entry = 4.0  # ft, magneto_estimates.md sec.6: "29 x 22 in + 2 x 4 ft ends"
    x0, x1 = LINE_X0, LINE_X0 + L
    props, buffers = [], []
    n_bays = int(-(-L // bay))
    for k in range(n_bays):
        props.append(prop("magneto.A.prop.bay%02d" % (k + 1), "mach.magneto.slide_a.bay",
                          x0 + bay * (k + 0.5), LINE_Y, 0.0, 0.0,
                          **est("bays repeat at the pipe-leg spacing (param) from the west end of "
                                "the placeholder path; %d bays cover %.1f ft" % (n_bays, n_bays * bay),
                                param="magneto.A.line.pipe_leg_spacing")))
        props.append(prop("magneto.A.prop.trough%02d" % (k + 1), "prop.bin.trough",
                          x0 + bay * (k + 0.5), LINE_Y + 14.0 / 12, H - 6.0 / 12, 0.0,
                          attach={"to": "magneto.A.prop.bay%02d" % (k + 1), "socket": "bin"},
                          source="S107", locator="NARA 1633486 lower half; magneto.A.parts.bin_layout",
                          confidence="medium",
                          note="one trough per bay under the rail on the side away from the men; "
                               "fill not simulated (scenario note: bins assumed never empty)"))
    props.append(prop("magneto.A.prop.end_w", "mach.magneto.slide_a.end", x0, LINE_Y, 0.0, 180.0,
                      **est("slide end with stop")))
    props.append(prop("magneto.A.prop.end_e", "mach.magneto.slide_a.end", x0 + n_bays * bay, LINE_Y, 0.0, 0.0,
                      **est("slide end with stop")))
    # magnet boards for the four magnet-placing operations, on a bench behind the men
    props.append(prop("magneto.A.prop.bench01", "prop.bench.work", x0 + entry + 2.5 * spacing,
                      LINE_Y - 6.0, 0.0, 0.0,
                      **est("magnets came on boards in fitting order (magneto.A.magnet.supply_form, "
                            "1922-25 sources); where the boards stood on the line is not shown in R001 "
                            "(magnets are not seen in the bins)")))
    for k in range(4):
        props.append(prop("magneto.A.prop.board%02d" % (k + 1), "prop.board.magnets16",
                          x0 + entry + (1.5 + k) * spacing, LINE_Y - 6.0, 34.05 / 12, 0.0,
                          attach={"to": "magneto.A.prop.bench01", "socket": "worktop"},
                          **est("one board per magnet-placing man (ops 02-05)")))
    for k in range(3):
        props.append(prop("magneto.A.prop.tote%02d" % (k + 1), "prop.box.tote",
                          x0 + 12.0 + k * 16.0, LINE_Y + 3.5, 0.0, 0.0,
                          **est("stock boxes for refilling the troughs; R001 background")))
    common_stock("A", props, buffers, "magneto.A.buf.flywheel", x0)
    finished_racks("A", props, x0 + n_bays * bay)
    trucks("A", props, x0, x0 + n_bays * bay)

    stations = []
    for i, st in enumerate(sc["stations"]):
        stations.append({
            "id": st["id"], "side": "S", "standOff": {"ft": 1.5}, "facing": "N",
            "along": {"base": {"ft": entry}, "step": {"param": "magneto.A.station.spacing"},
                      "index": i + 0.5},
            **est("one side worked (magneto.A.workers.side_of_line, S001 p.19 photo); which side "
                  "faced which compass point is unknown; men stand 22 in apart (param) from a 4 ft "
                  "entry end (magneto_estimates.md sec.6)")})
    for b in sc["buffers"]:
        if b.get("kind") != "wip":
            continue
        a, c = b["between"]
        ia = int(a[-2:])
        buffers.append({"id": b["id"], "asset": None, "on": "magneto.A.line",
                        "along": {"base": {"ft": entry}, "step": {"param": "magneto.A.station.spacing"},
                                  "index": ia},
                        "slotPitch": {"param": "magneto.A.work.min_pitch"},
                        **est("flywheels wait on the rails between two men (R001: wheels touching)")})
    ops = [(st["ops"][0], st["ops"]) for st in sc["stations"]]
    return {
        "schema": SCHEMA, "scenario": sc["id"], "state": "A",
        "building": BUILDING, "buildingNote": BUILDING_NOTE,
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

def layout_B(table, early=False):
    scid = "magneto_B_early" if early else "magneto_B"
    sc = load("sim/scenarios/%s.json" % scid)
    H = ft("magneto.B.line.height")
    L = ft("magneto.B.line.length")
    pipe_bay = ft("magneto.A.line.pipe_leg_spacing")
    gray_bay = 5.0          # build_magneto.BAY_B (60 in), estimate
    x0, x1 = LINE_X0, LINE_X0 + L
    props, buffers = [], []
    props.append(prop("magneto.B.prop.tail", "mach.magneto.line_b.tail", x0, LINE_Y, 0.0, 0.0,
                      **est("tail sprocket at the west end of the chain; not visible in the photos")))
    xa = x0 + 1.5
    n_pipe = 2
    for k in range(n_pipe):
        props.append(prop("magneto.B.prop.pipebay%02d" % (k + 1), "mach.magneto.line_b.pipe_bay",
                          xa + pipe_bay * (k + 0.5), LINE_Y, 0.0, 0.0,
                          source="S001", locator="p.109 caption (leaf 132): 'at this end the old pipe "
                          "construction yet remains in place'", confidence="medium",
                          note="number of remaining pipe bays (2) is an estimate"))
    xb = xa + n_pipe * pipe_bay
    n_gray = int((x1 - 2.5 - xb) // gray_bay)
    for k in range(n_gray):
        props.append(prop("magneto.B.prop.bay%02d" % (k + 1), "mach.magneto.line_b.bay",
                          xb + gray_bay * (k + 0.5), LINE_Y, 0.0, 0.0,
                          source="S001", locator="p.110 caption (leaf 133): 'gray-iron and angle-bar "
                          "construction'", confidence="medium",
                          note="standard spacing 5 ft is an estimate"))
        props.append(prop("magneto.B.prop.trough%02d" % (k + 1), "prop.bin.trough",
                          xb + gray_bay * (k + 0.5), LINE_Y + 14.0 / 12, H - 6.0 / 12, 0.0,
                          attach={"to": "magneto.B.prop.bay%02d" % (k + 1), "socket": "bin"},
                          scaleX=round(gray_bay / ft("magneto.A.line.pipe_leg_spacing"), 3),
                          **est("1914 parts presentation not visible in R003/R004; S101 (secondary) "
                                "says bins under the line; kept from 1913")))
    props.append(prop("magneto.B.prop.drive", "mach.magneto.line_b.drive", x1, LINE_Y, 0.0, 0.0,
                      source="S001", locator="p.110 lower photo and caption (leaf 133)",
                      confidence="medium", note="drive at the east end (caption); geometry estimate"))
    props.append(prop("magneto.B.prop.belt01", "prop.belt.flat", x1 + 14.0 / 12, LINE_Y + 18.5 / 12,
                      2.0, 0.0, attach={"to": "magneto.B.prop.drive", "socket": "belt"},
                      spanTo="overhead line shaft (env, height from plant.json)",
                      **est("belt from the overhead line shaft (R004 shows shafting and belts)")))
    common_stock("B", props, buffers, "magneto.B.buf.flywheel", x0)
    finished_racks("B", props, x1 + 2.0)
    trucks("B", props, x0, x1 + 2.0)

    side_pid = "magneto.B_early.stations.side_18" if early else "magneto.B.stations.side_14"
    sides = PARAMS[side_pid]["value"]
    if len(sides) != len(sc["stations"]):
        sys.exit("%s has %d entries for %d stations" % (side_pid, len(sides), len(sc["stations"])))
    stations = []
    for i, st in enumerate(sc["stations"]):
        south = sides[i] == 1
        stations.append({
            "id": st["id"], "side": "S" if south else "N", "standOff": {"ft": 1.25},
            "facing": "N" if south else "S",
            "sideParam": {"param": side_pid, "index": i},
            "along": {"base": {"param": "magneto.B.line.entry_length"},
                      "step": {"param": "magneto.B.station.zone_length"}, "index": i + 0.5},
            **est("zone centre from the scenario's zone rule; which side of the line the man works "
                  "from is the side parameter (1 = faces flywheel positions 1-8, 2 = positions "
                  "9-16; D009 d, S001 photos pp.109-110); side 1 is drawn on the south side, the "
                  "compass assignment is not sourced")})
    if early:
        groups = grouping("magneto.B_early.stations.grouping_18")
    else:
        groups = grouping("magneto.B.stations.grouping_14")
    if len(groups) != len(sc["stations"]):
        sys.exit("grouping has %d groups for %d stations" % (len(groups), len(sc["stations"])))
    ops = []
    for st, grp in zip(sc["stations"], groups):
        ops.append((st["ops"][0], grp))
    chain = {"asset": "mach.magneto.chain.segment", "pitch": {"param": "magneto.B.work.pitch"},
             "speed": {"param": "magneto.B.conveyor.speed" if not early else "magneto.B_early.conveyor.speed"},
             "topStrand": "transport path at chain line (rail top - 0.75 in)",
             "returnStrand": "below, between the tail and drive sprockets, segment rotated 180 deg about X",
             **est("chain type and lug form not visible in the photos")}
    return {
        "schema": SCHEMA, "scenario": sc["id"], "state": "B",
        "building": BUILDING, "buildingNote": BUILDING_NOTE,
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
