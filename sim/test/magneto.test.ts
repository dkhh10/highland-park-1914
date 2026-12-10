// Model checks on the REAL magneto scenarios (slice 1), before any calibration:
// they load, their structure matches the parameter tables, and they conserve units, parts and
// workers. The worker-performance parameters are replaced by fixed TEST values here (pace 1,
// spread 0.2, allowance 0.1), declared below; they are not fitted values and not outputs.

import { describe, expect, it } from "vitest";
import { compileScenario, createSimFromModel, LoadError, type Model, type ParamTable } from "../src/index";
import { loadScenarioFiles, PARAM_DIR, SCENARIO_DIR } from "../node/files";

const TEST_WORKER = { "worker.both.pace.factor": 1, "worker.both.variability.spread": 0.2, "worker.both.allowance.share": 0.1 } as Record<string, number>;

function files(id: string) {
  const f = loadScenarioFiles(id, SCENARIO_DIR, PARAM_DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return f;
}

function withTestWorker(tables: ParamTable[]): ParamTable[] {
  return tables.map((t) =>
    t.line !== "worker"
      ? t
      : { ...t, params: t.params.map((p) => (p.id in TEST_WORKER ? { ...p, value: TEST_WORKER[p.id], kind: "estimate" as const, source: "TEST" } : p)) },
  );
}

function model(id: string): Model {
  const f = files(id);
  return compileScenario(f.scenario, withTestWorker(f.tables));
}

function param(id: string, pid: string): unknown {
  for (const t of files(id).tables) {
    const p = t.params.find((x) => x.id === pid);
    if (p) return p.value;
    const op = (t.operations ?? []).find((o) => `${o.op_id}.time_s` === pid);
    if (op) return op.time_s?.value;
  }
  throw new Error(`no parameter ${pid}`);
}

const IN = 0.0254, FT = 0.3048;
const pad2 = (k: number) => String(k).padStart(2, "0");
// State A (D009 e): S001's 29 operations are kept by splitting op07-op09 into halves; the lock-wire
// (op25, op26) and gauge (op27) operations were dropped (D009 a, b).
const opsA = [
  ...Array.from({ length: 6 }, (_, k) => `op${pad2(k + 1)}`),
  "op07a", "op07b", "op08a", "op08b", "op09a", "op09b",
  ...Array.from({ length: 15 }, (_, k) => `op${pad2(k + 10)}`),
  "op28", "op29",
];
// State B: the 26 reconstructed operations taken whole (op01-op24, op28, op29).
const opsB = [...Array.from({ length: 24 }, (_, k) => `op${pad2(k + 1)}`), "op28", "op29"];

describe("magneto scenarios load", () => {
  for (const id of ["magneto_A", "magneto_B_early", "magneto_B"]) {
    it(`${id}: the only inputs it may still lack are the three worker-performance parameters`, () => {
      const f = files(id);
      try {
        compileScenario(f.scenario, f.tables);
      } catch (e) {
        expect(e).toBeInstanceOf(LoadError);
        for (const msg of (e as LoadError).errors) expect(msg).toMatch(/"worker\.both\.(pace\.factor|variability\.spread|allowance\.share)"/);
      }
      expect(() => model(id)).not.toThrow();
    });
  }
});

describe("magneto_A structure (1913 hand-slid line)", () => {
  const m = model("magneto_A");
  it("the State A operation list is the params table sorted by seq", () => {
    const ops = [...(files("magneto_A").tables.find((t) => t.line === "magneto")?.operations ?? [])].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
    expect(ops.map((o) => o.op_id)).toEqual(opsA.map((k) => `magneto.${k}`));
  });
  it("29 stations, one man each, = magneto.A.operations.count and magneto.A.crew.total", () => {
    const work = m.stations.filter((s) => s.role === "work");
    expect(work.length).toBe(29);
    expect(work.length).toBe(param("magneto_A", "magneto.A.operations.count"));
    expect(work.every((s) => s.workers === 1)).toBe(true);
    expect(work.reduce((a, s) => a + s.workers, 0)).toBe(param("magneto_A", "magneto.A.crew.total"));
  });
  it("one hand_slide line; operations in seq order (op01..op06, op07a..op09b, op10..op24, op28, op29), push after every station but the last", () => {
    expect(m.transports.map((t) => t.kind)).toEqual(["hand_slide"]);
    const t = m.transports[0];
    expect(t.pushOp).not.toBeNull();
    t.stations.forEach((si, k) => {
      const d = m.stations[si];
      expect(d.ops[0]).toBe(`magneto.${opsA[k]}`);
      expect(d.ops.slice(1)).toEqual(k < 28 ? [t.pushOp] : []);
    });
    expect(m.ops[t.pushOp as string].baseS).toBeCloseTo(param("magneto_A", "magneto.A.transfer.push_time_s") as number, 9);
    for (const k of opsA) expect(m.ops[`magneto.${k}`].baseS).toBe(param("magneto_A", `magneto.${k}.time_s`));
  });
  it("28 wip places of magneto.A.station.buffer_capacity, one between each pair of men; divisor cap 1", () => {
    const wip = m.buffers.filter((b) => b.kind === "wip");
    expect(wip.length).toBe(28);
    expect(wip.every((b) => b.capacity === param("magneto_A", "magneto.A.station.buffer_capacity"))).toBe(true);
    expect(m.stations.every((s) => s.maxMen === param("magneto_A", "magneto.A.station.max_effective_men"))).toBe(true);
  });
  it("work content = 29 operations + 28 pushes", () => {
    const sum = m.stations.reduce((a, s) => a + s.ops.reduce((b, o) => b + m.ops[o].baseS, 0), 0);
    const expected = opsA.reduce((a, k) => a + (param("magneto_A", `magneto.${k}.time_s`) as number), 0) + 28 * (param("magneto_A", "magneto.A.transfer.push_time_s") as number);
    expect(sum).toBeCloseTo(expected, 6);
  });
});

function groupingCovers(groups: string[][]) {
  expect(groups.flat()).toEqual(opsB);
}

describe("magneto_B structure (14-man chain line)", () => {
  const m = model("magneto_B");
  const t = m.transports[0];
  it("14 stations of one man = magneto.B.stations.count = magneto.B.crew.total", () => {
    expect(t.stations.length).toBe(14);
    expect(t.stations.length).toBe(param("magneto_B", "magneto.B.stations.count"));
    expect(t.stations.every((si) => m.stations[si].workers === 1)).toBe(true);
    expect(t.stations.reduce((a, si) => a + m.stations[si].workers, 0)).toBe(param("magneto_B", "magneto.B.crew.total"));
  });
  it("station operations magneto.B.st01..st14; grouping_14 covers the 26 B operations once, in order", () => {
    t.stations.forEach((si, k) => expect(m.stations[si].ops).toEqual([`magneto.B.st${String(k + 1).padStart(2, "0")}`]));
    const g = param("magneto_B", "magneto.B.stations.grouping_14") as string[][];
    expect(g.length).toBe(14);
    groupingCovers(g);
    const side = param("magneto_B", "magneto.B.stations.side_14") as number[];
    expect(side.length).toBe(14);
    expect(side.every((v) => v === 1 || v === 2)).toBe(true);
  });
  it("station times sum to the aggregate magneto.B.op_all (not simulated itself), up to 0.05 s rounding per station", () => {
    const sum = t.stations.reduce((a, si) => a + m.ops[m.stations[si].ops[0]].baseS, 0);
    expect(Math.abs(sum - (param("magneto_B", "magneto.B.op_all.time_s") as number))).toBeLessThanOrEqual(0.05 * 14 + 1e-9);
    expect(m.ops["magneto.B.op_all"]).toBeUndefined();
  });
  it("chain: 44 in/min, pitch, zones at magneto.B.station.zone_pitch from the entry length (D018), follow one pitch then line_stop (D007 c)", () => {
    expect(t.kind).toBe("paced_chain");
    expect(t.speedMps).toBeCloseTo((44 * IN) / 60, 12);
    expect(t.pitchM).toBeCloseTo((param("magneto_B", "magneto.B.work.pitch") as number) * IN, 12);
    expect(t.policy).toBe("follow");
    expect(t.fallback).toBe("line_stop");
    expect(t.toleranceM).toBeCloseTo(t.pitchM, 12);
    const zone = (param("magneto_B", "magneto.B.station.zone_length") as number) * IN;
    const zonePitch = (param("magneto_B", "magneto.B.station.zone_pitch") as number) * IN;
    const start = (param("magneto_B", "magneto.B.line.entry_length") as number) * FT;
    expect(zonePitch).toBeGreaterThanOrEqual(zone); // zones do not overlap
    t.stations.forEach((si, k) => {
      expect(m.stations[si].atM).toBeCloseTo(start + k * zonePitch, 9);
      expect(m.stations[si].zoneM).toBeCloseTo(zone, 9);
    });
    // the last zone plus the follow tolerance stays on the line
    const last = m.stations[t.stations[t.stations.length - 1]];
    expect(last.atM + last.zoneM + t.toleranceM).toBeLessThanOrEqual(t.lengthM + 1e-9);
  });
  it("zones.pitch: a pitch shorter than the zone (overlap) or one that pushes a zone off the line is a load error", () => {
    const f = files("magneto_B");
    const errs = (pitchParam: string): string[] => {
      const s = JSON.parse(JSON.stringify(f.scenario)) as { transport: { zones: Record<string, unknown> }[] };
      s.transport[0].zones.pitch = { param: pitchParam };
      try {
        compileScenario(s, withTestWorker(f.tables));
      } catch (e) {
        if (e instanceof LoadError) return e.errors;
        throw e;
      }
      return [];
    };
    expect(errs("magneto.B.work.pitch").some((e) => e.includes("zones.pitch") && e.includes("shorter than the zone length"))).toBe(true); // 18 in < 36 in
    expect(errs("magneto.B.line.length").some((e) => e.includes("beyond the line length"))).toBe(true); // 60 ft per zone
    expect(errs("magneto.B.station.zone_pitch")).toEqual([]);
  });
});

describe("magneto_B_early structure (18-man chain line, about 1 March 1914)", () => {
  const m = model("magneto_B_early");
  const t = m.transports[0];
  it("18 stations of one man = magneto.B_early.stations.count = magneto.B.crew.total_at_install", () => {
    expect(t.stations.length).toBe(18);
    expect(t.stations.length).toBe(param("magneto_B_early", "magneto.B_early.stations.count"));
    expect(t.stations.reduce((a, si) => a + m.stations[si].workers, 0)).toBe(param("magneto_B_early", "magneto.B.crew.total_at_install"));
    expect(t.stations.every((si) => m.stations[si].workers === 1)).toBe(true);
  });
  it("station times = magneto.B_early.station.sNN.time_s; their sum = magneto.B_early.work_content_total_s (rounding); grouping_18 covers the 26 B operations", () => {
    t.stations.forEach((si, k) => {
      const pid = `magneto.B_early.station.s${String(k + 1).padStart(2, "0")}`;
      expect(m.stations[si].ops).toEqual([pid]);
      expect(m.ops[pid].baseS).toBe(param("magneto_B_early", `${pid}.time_s`));
    });
    const sum = t.stations.reduce((a, si) => a + m.ops[m.stations[si].ops[0]].baseS, 0);
    // station times are rounded to 0.1 s in the table: allow 0.05 s per station
    expect(Math.abs(sum - (param("magneto_B_early", "magneto.B_early.work_content_total_s") as number))).toBeLessThanOrEqual(0.05 * 18 + 1e-9);
    const g = param("magneto_B_early", "magneto.B_early.stations.grouping_18") as string[][];
    expect(g.length).toBe(18);
    groupingCovers(g);
    const side = param("magneto_B_early", "magneto.B_early.stations.side_18") as number[];
    expect(side.length).toBe(18);
    expect(side.every((v) => v === 1 || v === 2)).toBe(true);
  });
  it("same chain as State B, speed from magneto.B_early.conveyor.speed", () => {
    expect(t.speedMps).toBeCloseTo(((param("magneto_B_early", "magneto.B_early.conveyor.speed") as number) * IN) / 60, 12);
    // 18 contiguous zones of magneto.B.station.zone_length from the entry length (no zone pitch, D018)
    const zone = (param("magneto_B_early", "magneto.B.station.zone_length") as number) * IN;
    const start = (param("magneto_B_early", "magneto.B.line.entry_length") as number) * FT;
    t.stations.forEach((si, k) => {
      expect(m.stations[si].atM).toBeCloseTo(start + k * zone, 9);
      expect(m.stations[si].zoneM).toBeCloseTo(zone, 9);
    });
    const last = m.stations[t.stations[17]];
    expect(last.atM + last.zoneM + t.toleranceM).toBeLessThanOrEqual(t.lengthM + 1e-9);
  });
});

describe("magneto scenarios run: conservation, Little's law over a long window, determinism (test worker values)", () => {
  for (const id of ["magneto_A", "magneto_B_early", "magneto_B"]) {
    it(id, () => {
      const m = model(id);
      for (const seed of [1, 2]) {
        const sim = createSimFromModel(m, { seed });
        for (const t of [7919, 3_600_000, sim.shiftMs + 12345]) {
          sim.step(t);
          const h = sim.stateHash();
          const v = sim.view(); // renderer view: read-only, places every unit in process once
          expect(sim.stateHash()).toBe(h);
          const c = sim.kpis().conservation;
          expect(v.units.length).toBe(c.unitsInProcess);
          expect(new Set(v.units.map((u) => u.id)).size).toBe(v.units.length);
          expect(v.workers.filter((w) => w.station !== null).length).toBe(c.workers.assigned);
          expect(c.unitsCreated).toBe(c.unitsCompleted + c.unitsInProcess);
          for (const p of c.parts) expect(p.arrived).toBe(p.consumed + p.returned + p.inBuffers);
          expect(c.workers.created).toBe(c.workers.assigned + c.workers.reserve);
        }
        const shifts = 6;
        sim.step((shifts + 1) * sim.shiftMs);
        const k = sim.kpis({ fromMs: sim.shiftMs, toMs: (shifts + 1) * sim.shiftMs });
        expect(k.throughput.units).toBeGreaterThan(0);
        const winMin = (k.windowMs[1] - k.windowMs[0]) / 60000;
        const lambdaW = (k.throughput.units / winMin) * (k.leadTimeMin.mean as number);
        expect(Math.abs(k.wip.mean - lambdaW) / k.wip.mean).toBeLessThan(0.02);
        // labour (D001 def. 1) = assigned men x window / units
        const men = m.stations.reduce((a, s) => a + s.workers, 0);
        expect(k.labourMinPerUnit).toBeCloseTo((men * winMin) / k.throughput.units, 6);
      }
      const a = createSimFromModel(m, { seed: 7 }), b = createSimFromModel(m, { seed: 7 });
      a.step(a.shiftMs);
      b.step(b.shiftMs);
      expect(a.stateHash()).toBe(b.stateHash());
      // Explicit timeout: about 14 simulated shifts take 2.6 to 4.7 s on a quiet machine and up to
      // about 10 s under load from other agents (20 runs, 2026-12-09); the 5 s default then timed
      // out. Every failure observed was a timeout, never an assertion (no nondeterminism).
    }, 60_000);
  }
});
