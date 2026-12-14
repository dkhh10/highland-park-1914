// Slice 2 (chassis) causal and integrity checks on the real chassis scenarios
// (sim/scenarios/slice2). The tests assert relations between runs (more, less, same, stopped),
// never a chassis output value: no KPI target or expected output appears here (guardrail 1).

import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { loadScenarioFiles, SCENARIO_DIR } from "../node/files";
import { compileScenario, createSimFromModel, hashValue, type KpiReport, type Model, type ParamTable, type Sim, type SimEvent } from "../src/index";

const DIR = join(SCENARIO_DIR, "slice2");

function files(id: string): { scenario: unknown; tables: ParamTable[] } {
  const f = loadScenarioFiles(id, DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return { scenario: f.scenario, tables: f.tables };
}

function model(id: string, change?: Record<string, number>): Model {
  const f = files(id);
  let tables = f.tables;
  if (change) {
    tables = JSON.parse(JSON.stringify(f.tables)) as ParamTable[];
    for (const t of tables) for (const p of t.params ?? []) if (Object.prototype.hasOwnProperty.call(change, p.id)) p.value = change[p.id];
  }
  return compileScenario(f.scenario, tables);
}

/** Warm-up shift, then `n` measured shifts. */
function run(m: Model, seed = 1, n = 1, setup?: (sim: Sim) => void): { sim: Sim; k: KpiReport } {
  const sim = createSimFromModel(m, { seed });
  if (setup) setup(sim);
  sim.step((1 + n) * sim.shiftMs);
  return { sim, k: sim.kpis({ fromMs: sim.shiftMs, toMs: (1 + n) * sim.shiftMs }) };
}

const B = model("chassis_B");
const A = model("chassis_A");
const LINES = ["chassis.B.line1", "chassis.B.line2", "chassis.B.line3"];

describe("slice 2: scenarios load", () => {
  it("State A, its September preset and State B compile from the committed tables", () => {
    expect(A.transports.map((t) => t.kind)).toEqual(["stationary_gang"]);
    expect(model("chassis_A_sep1913").transports[0].floor?.rows).toBe(A.transports[0].floor?.rows);
    expect(B.transports.map((t) => t.kind)).toEqual(["hand_slide", "hand_slide", "paced_chain", "paced_chain", "paced_chain"]);
    expect(B.milestones?.length).toBeGreaterThan(0);
  });
});

describe.each([["chassis_A", A], ["chassis_B", B]] as const)("slice 2 integrity: %s", (id, m) => {
  it("same seed gives the same event stream and state; another seed does not", () => {
    const stream = (seed: number) => {
      const sim = createSimFromModel(m, { seed });
      let h = "", n = 0;
      sim.on((e) => {
        n++;
        if (n % 499 === 0) h = hashValue([h, e]);
      });
      sim.step(sim.shiftMs);
      return { h: hashValue([h, n]), s: sim.stateHash() };
    };
    const a = stream(7), b = stream(7), c = stream(8);
    expect(b).toEqual(a);
    expect(c.s).not.toBe(a.s);
  });

  it("conserves units and parts", () => {
    const { k } = run(m);
    const c = k.conservation;
    expect(c.unitsCompleted).toBeGreaterThan(0);
    expect(c.unitsCreated).toBe(c.unitsCompleted + c.unitsInProcess);
    for (const p of c.parts) expect(p.arrived).toBe(p.consumed + p.inBuffers + p.returned);
    expect(c.workers.assigned).toBe(m.stations.reduce((x, d) => x + d.workers, 0));
  });

  it("Little's law: time-average WIP = completion rate x mean lead time (two measured shifts)", () => {
    const { k } = run(m, 3, 2);
    const lambdaPerMin = k.throughput.units / ((k.windowMs[1] - k.windowMs[0]) / 60000);
    const L = lambdaPerMin * (k.leadTimeMin.mean as number);
    expect(Math.abs(k.wip.mean - L) / k.wip.mean).toBeLessThan(0.05);
  });

  it("snapshot and restore continue exactly", () => {
    const sim = createSimFromModel(m, { seed: 2 });
    sim.step(Math.round(sim.shiftMs / 3));
    const snap = sim.snapshot();
    sim.step(Math.round(sim.shiftMs / 2));
    const h = sim.stateHash();
    sim.restore(snap);
    sim.step(Math.round(sim.shiftMs / 2));
    expect(sim.stateHash()).toBe(h);
  });

  it("the last worker.state event of every man equals view(); view() does not change the state", () => {
    const sim = createSimFromModel(m, { seed: 4 });
    const last: Record<string, string> = {};
    sim.on((e: SimEvent) => {
      if (e.type === "worker.state") last[e.worker as string] = e.state as string;
    });
    sim.step(Math.round(sim.shiftMs / 4));
    const h = sim.stateHash();
    const v = sim.view();
    sim.layout();
    expect(sim.stateHash()).toBe(h);
    for (const w of v.workers) expect([w.id, last[w.id]]).toEqual([w.id, w.state]);
    expect(v.units.length).toBe(sim.kpis().conservation.unitsInProcess);
    for (const u of v.units) expect(u.stage === null || typeof u.stage === "string").toBe(true);
  });
});

describe("slice 2, State B (moving lines)", () => {
  it("frames keep their identity from the side line to the exit: lead time runs from op 1", () => {
    const sim = createSimFromModel(B, { seed: 1 });
    const created: Record<number, string> = {}, done: Record<number, string> = {};
    sim.on((e) => {
      if (e.type === "unit.created") created[e.unit as number] = e.at as string;
      if (e.type === "unit.completed") done[e.unit as number] = e.line as string;
    });
    sim.step(sim.shiftMs);
    const ids = Object.keys(done).map(Number);
    expect(ids.length).toBeGreaterThan(0);
    for (const u of ids) {
      expect(created[u]).toMatch(/^chassis\.B\.side[12]$/);
      expect(LINES).toContain(done[u]);
    }
  });

  it("a slower chain lowers output", () => {
    const base = run(B).k.throughput.units;
    const slow = run(B, 1, 1, (sim) => {
      for (const t of LINES) sim.apply({ type: "setSpeed", transportId: t, value: 54, unit: "in/min" });
    }).k.throughput.units;
    expect(slow).toBeLessThan(base);
  });

  it("starving a sub-assembly stock stops the line: no motors delivered to line 1", () => {
    const { k } = run(B, 1, 1, (sim) => sim.apply({ type: "setSupply", supplyId: "chassis.B.L1.stock.motors.supply", batch: 0 }));
    const base = run(B).k;
    const l1 = k.transports.find((t) => t.id === "chassis.B.line1")!;
    expect(l1.stoppedShare).toBeGreaterThan(0.9);
    expect(k.stations.find((s) => s.id === "chassis.B.L1.op10")!.waitPartShare).toBeGreaterThan(0);
    expect(k.intervalPerLineS[B.transports.findIndex((t) => t.id === "chassis.B.line1")]).toBeNull(); // nothing completed on line 1
    expect(k.throughput.units).toBeLessThan(base.throughput.units);
  });

  it("starving a shared stock stops all three lines: no wheels delivered", () => {
    const { k } = run(B, 1, 1, (sim) => sim.apply({ type: "setSupply", supplyId: "chassis.B.stock.wheels.supply", batch: 0 }));
    for (const t of LINES) expect(k.transports.find((x) => x.id === t)!.stoppedShare).toBeGreaterThan(0.9);
    expect(k.throughput.units).toBe(0);
  });

  it("more men at the bottleneck raise output and move the bottleneck", () => {
    // Make op 38 (radiator, one man) the bottleneck by tripling its work content, then give it three men.
    const slowed = (sim: Sim) => sim.apply({ type: "setOpTimeFactor", opId: "chassis.B.op38.work", factor: 3 });
    const a = run(B, 1, 1, slowed).k;
    expect(a.bottleneck.stationId).toMatch(/^chassis\.B\.L[123]\.op38$/);
    const b = run(B, 1, 1, (sim) => {
      slowed(sim);
      for (const L of [1, 2, 3]) sim.apply({ type: "setWorkers", stationId: `chassis.B.L${L}.op38`, n: 3 });
    }).k;
    expect(b.throughput.units).toBeGreaterThan(a.throughput.units);
    expect(b.bottleneck.stationId ?? "").not.toMatch(/op38$/);
  });

  it("three men in a zone where one worked do not raise the chain-paced base output", () => {
    const base = run(B).k.throughput.units;
    const more = run(B, 1, 1, (sim) => sim.apply({ type: "setWorkers", stationId: "chassis.B.L1.op20", n: 3 })).k.throughput.units;
    expect(more).toBe(base);
  });
});

describe("slice 2, State A (stationary floor)", () => {
  it("more carriers raise output while the carriers bind; the bottleneck moves off them", () => {
    const a = run(A).k;
    expect(a.bottleneck.stations).toContain("chassis.A.carriers");
    const b = run(model("chassis_A", { "chassis.A.component_carriers_aug1913": 240 })).k;
    expect(b.throughput.units).toBeGreaterThan(a.throughput.units);
    expect(b.bottleneck.stations).not.toContain("chassis.A.carriers");
  });

  it("stock places nearer the locations shorten the trips and raise output", () => {
    const a = run(A).k.throughput.units;
    const b = run(model("chassis_A", { "chassis.A.stock.points_per_row": 6 })).k.throughput.units;
    expect(b).toBeGreaterThan(a);
  });

  it("slower work at a step lowers output once the carriers are not binding", () => {
    const m = model("chassis_A", { "chassis.A.component_carriers_aug1913": 240 });
    const a = run(m).k.throughput.units;
    const b = run(m, 1, 1, (sim) => sim.apply({ type: "setOpTimeFactor", opId: "chassis.A.op04.work", factor: 1.5 })).k.throughput.units;
    expect(b).toBeLessThan(a);
  });

  it("gangs walk, carriers carry, and every unit is at a location of the floor", () => {
    const { sim, k } = run(A);
    expect(k.stations.filter((s) => s.walkShare !== undefined).length).toBe(5);
    expect(k.stations.some((s) => (s.walkShare ?? 0) > 0)).toBe(true);
    const v = sim.view();
    expect(v.floor?.gangs.length).toBeGreaterThan(0);
    for (const u of v.units) {
      expect(u.place.kind).toBe("transport");
      expect(u.location?.atM).toBe(u.place.kind === "transport" ? u.place.distanceM : NaN);
    }
    const lay = sim.layout();
    expect(lay.transports[0].floor?.steps.length).toBe(5);
    expect(() => sim.apply({ type: "setWorkers", stationId: "chassis.A.gang.op04", n: 10 })).toThrow(/not implemented/);
  });
});
