// Slice 3 (motor assembly, States A and B; D211) on the network model (sim/src/net).
// Check-3-style tests extended to slice 3: conservation, Little's law, determinism (direct and
// through the worker host), snapshot replay, and perturbations (more men at the bottleneck raises
// output, more men elsewhere does not, slowing an operation moves the bottleneck).
// These tests assert model behaviour only; no slice-3 or chassis output figure appears here.

import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { loadScenarioFiles, SCENARIO_DIR } from "../node/files";
import { createSim, hashValue, NET_WARMUP_SHIFTS, NET_WINDOW_MS, type Command, type NetKpiReport, type Sim, type SimEvent } from "../src/index";
import { SimClient } from "../worker/client";
import { loopbackWorker } from "../worker/loopback";

const DIR = join(SCENARIO_DIR, "slice3");
const IDS = ["motor_B", "motor_B_op59_photo", "motor_B_chain", "motor_A", "motor_A_walk0"];

function files(id: string) {
  const f = loadScenarioFiles(id, DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return f;
}
function sim(id: string, seed = 1): Sim {
  const f = files(id);
  return createSim(f.scenario, f.tables, { seed });
}
/** D213 ruling 3: 3 warm-up shifts, then the 8-hour window (or `windows` of them), commands applied at t = 0. */
function run(id: string, seed: number, cmds: Command[] = [], windows = 1): NetKpiReport {
  const s = sim(id, seed);
  for (const c of cmds) s.apply(c);
  const from = NET_WARMUP_SHIFTS * s.shiftMs;
  s.step(from + windows * NET_WINDOW_MS);
  return s.kpis({ fromMs: from, toMs: from + windows * NET_WINDOW_MS }) as NetKpiReport;
}
function meanRate(id: string, cmds: Command[] = [], seeds = [1, 2, 3]): number {
  let x = 0;
  for (const sd of seeds) x += run(id, sd, cmds).throughput.perHour;
  return x / seeds.length;
}
const setW = (stationId: string, n: number): Command => ({ type: "setWorkers", stationId, n });
const slow = (opId: string, factor: number): Command => ({ type: "setOpTimeFactor", opId, factor });

describe("slice 3 scenarios load and run on the net model", () => {
  it.each(IDS)("%s loads, produces motors, and reports a station bottleneck", (id) => {
    const k = run(id, 1);
    expect(k.throughput.units).toBeGreaterThan(0);
    expect(k.labourMinPerUnit).not.toBeNull();
    expect(k.bottleneck.kind).toBe("station");
    expect(k.net.headcount).toBe(k.workersAssigned);
  });
});

describe("conservation", () => {
  it.each(IDS)("%s: every unit is created once and is either completed or somewhere; parts balance; men balance", (id) => {
    const s = sim(id, 3);
    s.step(2 * s.shiftMs);
    const k = s.kpis() as NetKpiReport;
    const c = k.conservation;
    expect(c.unitsCreated).toBe(c.unitsCompleted + c.unitsInProcess);
    for (const p of c.parts) expect(p.arrived - p.consumed).toBe(p.inBuffers);
    expect(c.workers.created).toBe(c.workers.assigned + c.workers.reserve);
    // every share sums to one for every manned station
    for (const st of k.stations) {
      if (st.workerMinutes <= 0) continue;
      const sum = st.utilisation + st.blockedShare + st.starvedShare + st.waitPartShare + st.allowanceShare;
      expect(Math.abs(sum - 1)).toBeLessThan(1e-9);
    }
  });
});

describe("Little's law (time-average WIP = throughput rate x mean lead time)", () => {
  it.each(IDS)("%s holds within 5 % over two 8-hour windows", (id) => {
    for (const seed of [1, 2]) {
      const k = run(id, seed, [], 2);
      const lambdaPerMin = k.throughput.units / ((k.windowMs[1] - k.windowMs[0]) / 60000);
      const L = lambdaPerMin * (k.leadTimeMin.mean as number);
      expect(Math.abs(L - k.wip.mean) / k.wip.mean).toBeLessThan(0.05);
    }
  });
});

describe("determinism", () => {
  const trace = (id: string, seed: number, until: number) => {
    const s = sim(id, seed);
    const ev: SimEvent[] = [];
    s.on((e) => ev.push(e));
    s.step(until);
    return { events: hashValue(ev), state: s.stateHash(), kpis: hashValue(s.kpis()), view: hashValue(s.view()), layout: hashValue(s.layout()) };
  };
  it.each(IDS)("%s: same seed gives the same events, state, KPIs and view; another seed differs", (id) => {
    const t = 3 * 3600000;
    const a = trace(id, 7, t), b = trace(id, 7, t), c = trace(id, 8, t);
    expect(b).toEqual(a);
    expect(c.events).not.toBe(a.events);
    expect(c.layout).toBe(a.layout);
  });
  it.each(["motor_B", "motor_A"])("%s: snapshot, restore and replay give the same state", (id) => {
    const s = sim(id, 5);
    s.step(2 * 3600000);
    const snap = s.snapshot();
    s.apply(setW(id === "motor_B" ? "motor.B.L1.op59" : "motor.A.cyl.op27", 2));
    s.step(4 * 3600000);
    const want = s.stateHash();
    const r = sim(id, 99);
    r.restore(snap);
    r.apply(setW(id === "motor_B" ? "motor.B.L1.op59" : "motor.A.cyl.op27", 2));
    r.step(4 * 3600000);
    expect(r.stateHash()).toBe(want);
  });
  it.each(["motor_B", "motor_B_chain", "motor_A"])("%s: the worker host code path gives the same hashes, KPIs and view as a direct run", async (id) => {
    const f = files(id);
    const direct = createSim(f.scenario, f.tables, { seed: 4 });
    const c = new SimClient(loopbackWorker());
    const loaded = await c.load(f.scenario, f.tables, 4);
    expect(loaded.hash).toBe(direct.stateHash());
    expect(loaded.layout).toEqual(direct.layout());
    const cmd = slow(id.startsWith("motor_B") ? "motor.B.op27" : "motor.A.op27", 1.2);
    direct.apply(cmd);
    await c.apply(cmd);
    for (const t of [3600000, 2 * direct.shiftMs]) {
      direct.step(t);
      await c.step(t);
      expect((await c.stateHash()).hash).toBe(direct.stateHash());
    }
    const win = { fromMs: direct.shiftMs, toMs: 2 * direct.shiftMs };
    expect(await c.kpis(win)).toEqual(direct.kpis(win));
    expect(await c.view()).toEqual(direct.view());
    c.terminate();
  });
});

describe("perturbations, State B", () => {
  const base = () => run("motor_B", 1);
  it("the baseline bottleneck is op 59 (the one-man timing bench) on both lines", () => {
    const k = base();
    expect(k.bottleneck.stations).toContain("motor.B.L1.op59");
    expect(k.bottleneck.stations).toContain("motor.B.L2.op59");
  });
  it("a second man at op 59 on each line raises output; the bottleneck moves off op 59", () => {
    const r0 = meanRate("motor_B");
    const cmds = [setW("motor.B.L1.op59", 2), setW("motor.B.L2.op59", 2)];
    const r1 = meanRate("motor_B", cmds);
    expect(r1).toBeGreaterThan(r0 * 1.2);
    const k = run("motor_B", 1, cmds);
    expect(k.bottleneck.stations.some((x) => x.endsWith(".op59"))).toBe(false);
  });
  it("motor_B_op59_photo (D214 sensitivity) differs from the baseline only in op 59's places, 2 per line", () => {
    const a = files("motor_B").scenario as { stations: { id: string; workers: unknown }[] };
    const b = files("motor_B_op59_photo").scenario as { stations: { id: string; workers: unknown }[] };
    expect(b.stations.map((x) => x.id)).toEqual(a.stations.map((x) => x.id));
    const diff = b.stations.filter((x, i) => JSON.stringify(x) !== JSON.stringify(a.stations[i])).map((x) => x.id);
    expect(diff).toEqual(["motor.B.L1.op59", "motor.B.L2.op59"]);
    const k = run("motor_B_op59_photo", 1);
    expect(k.stations.find((x) => x.id === "motor.B.L1.op59")!.workerMinutes).toBeCloseTo(2 * 8 * 60, 6);
    expect(k.bottleneck.stations.some((x) => x.endsWith(".op59"))).toBe(false);
  });
  it("a second man at a non-binding operation (op 27, printed two-man time) does not raise output", () => {
    const r0 = meanRate("motor_B");
    const r1 = meanRate("motor_B", [setW("motor.B.L1.op27", 2), setW("motor.B.L2.op27", 2)]);
    expect(Math.abs(r1 - r0) / r0).toBeLessThan(0.03);
  });
  it("more test blocks (non-binding) do not raise output", () => {
    const r0 = meanRate("motor_B");
    const r1 = meanRate("motor_B", [setW("motor.B.test", 30)]);
    expect(Math.abs(r1 - r0) / r0).toBeLessThan(0.03);
  });
  it("slowing op 27 threefold moves the bottleneck to op 27 and lowers output", () => {
    const r0 = meanRate("motor_B");
    const r1 = meanRate("motor_B", [slow("motor.B.op27", 3)]);
    expect(r1).toBeLessThan(r0 * 0.9);
    const k = run("motor_B", 1, [slow("motor.B.op27", 3)]);
    expect(k.bottleneck.stationId?.endsWith(".op27")).toBe(true);
  });
  it("without repair men, failed motors fill the repair queue and then hold test blocks: output falls", () => {
    const r0 = meanRate("motor_B");
    const r1 = meanRate("motor_B", [setW("motor.B.repair", 0)]);
    expect(r1).toBeLessThan(r0);
  });
});

describe("perturbations, State A", () => {
  it("the baseline binding set is op 27 at the cylinder machines and the benches (sized to balance)", () => {
    const k = run("motor_A", 1);
    expect(k.bottleneck.stations).toContain("motor.A.cyl.op27");
  });
  it("men at both binding stations raise output; men at a non-binding operation do not", () => {
    const r0 = meanRate("motor_A");
    const r1 = meanRate("motor_A", [setW("motor.A.cyl.op27", 2), setW("motor.A.bench", 60)]);
    expect(r1).toBeGreaterThan(r0 * 1.15);
    const r2 = meanRate("motor_A", [setW("motor.A.cyl.op01", 3), setW("motor.A.test", 30)]);
    expect(Math.abs(r2 - r0) / r0).toBeLessThan(0.03);
  });
  it("slowing op 14 (valve seating) to twice its time moves the bottleneck to op 14 and lowers output", () => {
    const r0 = meanRate("motor_A");
    const cmds = [slow("motor.A.op14", 2)];
    const r1 = meanRate("motor_A", cmds);
    expect(r1).toBeLessThan(r0 * 0.9);
    expect(run("motor_A", 1, cmds).bottleneck.stationId).toBe("motor.A.cyl.op14");
  });
  it("fewer bench men make the benches the bottleneck", () => {
    const k = run("motor_A", 1, [setW("motor.A.bench", 30)]);
    expect(k.bottleneck.stationId).toBe("motor.A.bench");
  });
});
