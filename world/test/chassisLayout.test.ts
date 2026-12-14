// Slice 2, State B (frontend): the pure placement rules of world/src/chassisLayout.ts against the
// layout contract (world/layout/chassis_B.json), the derived room numbers (johnR.ts), the asset
// manifest and the chassis simulation's own layout() and view(). Checks positions and mappings
// only; no simulation output figure is read or asserted.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadPlant } from "../src/layout";
import { johnRDerived, lineToPlant } from "../src/johnR";
import {
  CHASSIS_LAYOUT, FT, chainOffsetM, CHAIN_PITCH_M, lineHardware, lineOf, roomHardware, stageAssetId, stageAssetIds, stationBoxes, unitPlace, polylineAt,
  CASING_HALF_FT, DRIVE_PULLEY_EAST_FT, HOOD_EAST_FT, PULLEY_D24_CENTRE_FT, SHAFT_LEN_FT, SHAFT_Z_FT, SIDE_PRESS_BEYOND_FT, SIDE_SEAT_FT, SIDE_TRACK_FT,
  driveEndHardware, sideLineHardware, starterEndHardware,
} from "../src/chassisLayout";
import { createSim } from "../../sim/src/index";
import { loadScenarioFiles, SCENARIO_DIR } from "../../sim/node/files";

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const manifest: { assets: { id: string }[] } = JSON.parse(readFileSync(repo("assets/manifest.json"), "utf8"));
const ids = new Set(manifest.assets.map((a) => a.id));
const plant = loadPlant(JSON.parse(readFileSync(repo("world/layout/plant.json"), "utf8")));
const tables = [JSON.parse(readFileSync(repo("sim/params/chassis_B.json"), "utf8"))];
const d = johnRDerived(plant, tables);
const files = loadScenarioFiles("chassis_B", join(SCENARIO_DIR, "slice2"));
const scenario = files.scenario as unknown as { milestones: { id: string }[] };

describe("stage assets", () => {
  it("null stage is the bare frame; started and driven_off show the radiator stage", () => {
    expect(stageAssetId(null)).toBe("part.chassis.frame");
    expect(stageAssetId(undefined)).toBe("part.chassis.frame");
    expect(stageAssetId("brackets")).toBe("part.chassis.brackets");
    expect(stageAssetId("radiator")).toBe("part.chassis.radiator");
    expect(stageAssetId("started")).toBe("part.chassis.radiator");
    expect(stageAssetId("driven_off")).toBe("part.chassis.radiator");
  });
  it("every milestone id of chassis_B maps to an asset in the manifest", () => {
    expect(scenario.milestones.length).toBeGreaterThan(0);
    for (const m of scenario.milestones) expect(ids.has(stageAssetId(m.id)), `${m.id} -> ${stageAssetId(m.id)}`).toBe(true);
    for (const a of stageAssetIds(scenario.milestones)) expect(ids.has(a), a).toBe(true);
  });
});

describe("line hardware", () => {
  it("every piece of the room is a manifest asset", () => {
    for (const h of roomHardware(d)) expect(ids.has(h.asset), h.asset).toBe(true);
  });
  it("each line: idler at the south end, drive at the rails' end, rail bays between, all on the line axis", () => {
    for (const line of [1, 2, 3] as const) {
      const hw = lineHardware(d, line);
      const v = line === 2 ? "l2" : "l13";
      const idler = hw.find((h) => h.asset === `mach.chassis.idler.${v}`)!;
      const drive = hw.find((h) => h.asset === `mach.chassis.drive.${v}`)!;
      expect(idler.Y).toBeCloseTo(d.southEndY, 6);
      expect(drive.Y).toBeCloseTo(d.southEndY + CHASSIS_LAYOUT.rails.overall.ft, 6);
      const bays = hw.filter((h) => h.asset === `mach.chassis.rail_bay.${v}`);
      expect(bays.length).toBeGreaterThan(30);
      for (const b of bays) {
        expect(b.X).toBeCloseTo(d.lineX[line - 1], 6);
        expect(Math.abs((b.sx ?? 1) - 1)).toBeLessThan(0.01);
      }
      // bays cover idler rails end (s 4) to drive rails start (overall - 4) without gaps
      const len = 8 * (bays[0].sx ?? 1);
      const first = bays[0].Y - d.southEndY - len / 2;
      const last = bays[bays.length - 1].Y - d.southEndY + len / 2;
      expect(first).toBeCloseTo(4, 6);
      expect(last).toBeCloseTo(CHASSIS_LAYOUT.rails.overall.ft - 4, 6);
      // starter section: roller frames then the starter, turned so its incline faces the rollers
      const starter = hw.find((h) => h.asset === `mach.chassis.starter.${v}`)!;
      expect(starter.rotZ).toBe(270);
      const [s0, s1] = CHASSIS_LAYOUT.starterSection.s.ft;
      expect(starter.Y - d.southEndY).toBeGreaterThan(s0);
      expect(starter.Y - d.southEndY).toBeLessThanOrEqual(s1 + 1e-9);
      const rollers = hw.filter((h) => h.asset === `mach.chassis.roller_frame.${v}`);
      expect(rollers.length).toBe(3);
      for (const r of rollers) expect(Math.abs((r.sx ?? 1) - 1)).toBeLessThan(0.1);
    }
  });
  it("supply equipment stands inside the room", () => {
    for (const h of roomHardware(d)) {
      expect(h.X).toBeGreaterThan(d.builtExtent.X[0]);
      expect(h.X).toBeLessThan(d.builtExtent.X[1]);
      expect(h.Y).toBeGreaterThan(d.builtExtent.Y[0]);
      expect(h.Y).toBeLessThan(d.builtExtent.Y[1]);
    }
  });
});

describe("unit places from the sim", () => {
  const sim = createSim(files.scenario, files.tables, { seed: 1 });
  const L = sim.layout();
  sim.step(2 * 3600 * 1000);
  const v = sim.view();

  it("main-line transports map to lines 1-3, side lines to none", () => {
    expect(lineOf("chassis.B.line1")).toBe(1);
    expect(lineOf("chassis.B.line3")).toBe(3);
    expect(lineOf("chassis.B.side1")).toBeNull();
    for (const t of L.transports) if (t.kind === "paced_chain") expect(lineOf(t.id)).not.toBeNull();
  });

  it("a unit on a chain sits on its line axis at rail-top height, distance along the line north of the south end", () => {
    const u = { transport: "chassis.B.line2", place: { kind: "transport" as const, transport: "chassis.B.line2", distanceM: 30 } };
    const p = unitPlace(d, u, L, 0)!;
    const q = lineToPlant(d, 2, 30);
    expect(p.X).toBeCloseTo(d.lineX[1], 6);
    expect(p.Y).toBeCloseTo(d.southEndY + 30 / FT, 6);
    expect(p.Z).toBeCloseTo(q.Z, 6);
    expect(p.seat).toBe("rail");
    const ahead = unitPlace(d, u, L, 0, 0.5)!;
    expect(ahead.Y - p.Y).toBeCloseTo(0.5 / FT, 6);
  });

  it("every unit in the view gets a place inside the room", () => {
    expect(v.units.length).toBeGreaterThan(0);
    for (const u of v.units) {
      const p = unitPlace(d, u as never, L, v.t);
      expect(p, `unit ${u.id} ${JSON.stringify(u.place)}`).not.toBeNull();
      expect(p!.X).toBeGreaterThan(d.builtExtent.X[0]);
      expect(p!.X).toBeLessThan(d.builtExtent.X[1]);
      expect(p!.Y).toBeGreaterThan(d.builtExtent.Y[0]);
      expect(p!.Y).toBeLessThan(d.builtExtent.Y[1]);
      expect(ids.has(stageAssetId(u.stage))).toBe(true);
    }
  });

  it("side-line positions are spread along the side line's polyline", () => {
    const side = L.stations.filter((s) => s.transport === "chassis.B.side1").sort((a, b) => a.ordinal - b.ordinal);
    const tf = CHASSIS_LAYOUT.transports.find((t) => t.id === "chassis.B.side1")!;
    const ps = side.map((s) => unitPlace(d, { transport: s.transport, place: { kind: "station", station: s.id } }, L, 0)!);
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) expect(p.X).toBeCloseTo(tf.path[0].X, 6);
    for (let i = 1; i < ps.length; i++) expect(ps[i].Y).not.toBeCloseTo(ps[i - 1].Y, 3);
    const mid = polylineAt(tf.path, 0.5);
    expect(mid.Y).toBeCloseTo((tf.path[0].Y + tf.path[tf.path.length - 1].Y) / 2, 6);
  });

  it("each main-line station has a pick box on its own line, at its zone", () => {
    const boxes = stationBoxes(d, L);
    const main = L.stations.filter((s) => lineOf(s.transport) && s.zone);
    expect(boxes.filter((b) => b.line).length).toBe(main.length);
    for (const b of boxes) if (b.line) expect(b.X).toBeCloseTo(d.lineX[b.line - 1], 6);
  });
});

describe("chain offset", () => {
  it("is the odometer modulo one pitch", () => {
    expect(chainOffsetM(0)).toBe(0);
    expect(chainOffsetM(CHAIN_PITCH_M * 3 + 0.01)).toBeCloseTo(0.01, 9);
    expect(chainOffsetM(-0.01)).toBeCloseTo(CHAIN_PITCH_M - 0.01, 9);
  });
});

describe("side lines, drive end and starter end (mach-slice2b)", () => {
  type Dim = { name: string; value: unknown; unit?: string };
  const entry = (id: string) => (manifest.assets as { id: string; dimensions?: Dim[] }[]).find((a) => a.id === id);

  it("side-line track pieces cover each side line end to end at the frames' seat height", () => {
    const seat = entry("mach.chassis.side_track")?.dimensions?.find((x) => x.name === "rail top (frame seat)");
    expect(seat?.unit).toBe("in");
    expect(Number(seat?.value) / 12).toBeCloseTo(SIDE_SEAT_FT, 9);
    const hw = sideLineHardware();
    for (const t of CHASSIS_LAYOUT.transports.filter((x) => x.kind === "hand_slide")) {
      const pieces = hw.filter((h) => h.asset === "mach.chassis.side_track" && Math.abs(h.X - t.path[0].X) < 1e-6);
      const L = Math.abs(t.path[t.path.length - 1].Y - t.path[0].Y);
      expect(pieces.length).toBe(Math.round(L / SIDE_TRACK_FT));
      const covered = pieces.reduce((s, p) => s + SIDE_TRACK_FT * (p.sx ?? 1), 0);
      expect(covered).toBeCloseTo(L, 6);
      for (const p of pieces) expect(Math.abs((p.sx ?? 1) - 1)).toBeLessThan(0.1);
      const press = hw.find((h) => h.asset === "mach.chassis.side_press" && Math.abs(h.X - t.path[0].X) < 1e-6)!;
      expect(press.Y).toBeCloseTo(t.path[0].Y + SIDE_PRESS_BEYOND_FT, 6); // north of the entry end (work runs south)
      expect(press.rotZ).toBeCloseTo(-90, 6); // front towards the line
    }
    const pulleys = hw.filter((h) => h.asset === "mach.shafting.pulley.d24");
    expect(pulleys.length).toBe(2);
    for (const p of pulleys) expect(p.Z + PULLEY_D24_CENTRE_FT).toBeCloseTo(SHAFT_Z_FT, 9);
  });

  it("the drive-end shaft runs through every casing head, below the slab, hangers clear of the casings", () => {
    const hw = driveEndHardware(d);
    const shafts = hw.filter((h) => h.asset === "mach.chassis.line_shaft");
    const Y = d.southEndY + CHASSIS_LAYOUT.rails.overall.ft;
    const x0 = Math.min(...shafts.map((s) => s.X - (SHAFT_LEN_FT * (s.sx ?? 1)) / 2));
    const x1 = Math.max(...shafts.map((s) => s.X + (SHAFT_LEN_FT * (s.sx ?? 1)) / 2));
    for (const x of d.lineX) {
      expect(x + DRIVE_PULLEY_EAST_FT).toBeGreaterThan(x0);
      expect(x + DRIVE_PULLEY_EAST_FT).toBeLessThan(x1);
    }
    expect(x1).toBeLessThan(d.eastWallInner);
    expect(SHAFT_Z_FT).toBeLessThan(d.clearHeight);
    for (const s of shafts) expect(s.Y).toBeCloseTo(Y, 6);
    const hangers = hw.filter((h) => h.asset === "mach.chassis.shaft_hanger");
    expect(hangers.length).toBe(4);
    // hanger plate 5 in either side of its centre along the shaft
    for (const h of hangers) for (const x of d.lineX) expect(Math.abs(h.X - (x + DRIVE_PULLEY_EAST_FT))).toBeGreaterThan(CASING_HALF_FT + 5 / 12);
  });

  it("one exhaust hood and one drain box per line at the starter end, the hoods inside the east wall", () => {
    const hw = starterEndHardware(d);
    const hoods = hw.filter((h) => h.asset === "mach.chassis.exhaust_hood");
    const drains = hw.filter((h) => h.asset === "mach.chassis.drain_box");
    expect(hoods.map((h) => h.line)).toEqual([1, 2, 3]);
    expect(drains.map((h) => h.line)).toEqual([1, 2, 3]);
    for (const h of hoods) {
      expect(h.X - d.lineX[h.line! - 1]).toBeCloseTo(HOOD_EAST_FT, 9);
      expect(h.X + 9.75 / 12).toBeLessThanOrEqual(d.eastWallInner); // pipe frame corner
      expect(h.Y - d.southEndY).toBeGreaterThan(CHASSIS_LAYOUT.starterSection.s.ft[1]);
    }
    for (const h of drains) expect(h.X).toBeCloseTo(d.lineX[h.line! - 1], 9);
  });
});
