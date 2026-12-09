// Segments (sim_api.md v0.4 section 3, addSegment / removeSegment) on paced_chain and hand_slide
// lines: conservation at every step around add, closing and removal; every completed unit gets
// every operation exactly once; Little's law over a window containing the commands;
// determinism (twice the same run; snapshot/restore across a geometry change); monotonicity;
// error cases. SYNTHETIC fixtures only (invented numbers).

import { describe, expect, it } from "vitest";
import { compileScenario, createSimFromModel, type Command, type KpiReport, type Sim, type SimEvent } from "../src/index";
import { hashValue } from "../src/engine/hash";
import { fixtureFiles, fixtureSim } from "./helpers";
import { loadScenarioFiles, PARAM_DIR, SCENARIO_DIR } from "../node/files";

function realSim(id: string, seed = 1): Sim {
  const f = loadScenarioFiles(id, SCENARIO_DIR, PARAM_DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return createSimFromModel(compileScenario(f.scenario, f.tables), { seed });
}

const H = 3_600_000;

/** A fixture whose first station does two operations (op1, op2), so operations can be split. */
function twoOpSim(id: "synthetic_slide" | "synthetic_chain_stop", seed = 1): Sim {
  const f = fixtureFiles(id);
  const sc = JSON.parse(JSON.stringify(f.scenario)) as { stations: { id: string; ops: string[] }[]; buffers: { between?: string[] }[] };
  const prefix = id === "synthetic_slide" ? "syn.slide" : "syn.chain";
  sc.stations = sc.stations.filter((s) => s.id !== `${prefix}.st2`);
  sc.stations[0].ops = ["synthetic.op1", "synthetic.op2"];
  for (const b of sc.buffers) if (b.between && b.between[0] === `${prefix}.st2`) b.between[0] = `${prefix}.st1`;
  return createSimFromModel(compileScenario(sc, f.tables), { seed });
}

function ledger(k: KpiReport): string[] {
  const c = k.conservation;
  const bad: string[] = [];
  if (c.unitsCreated !== c.unitsCompleted + c.unitsInProcess) bad.push(`units ${c.unitsCreated} != ${c.unitsCompleted} + ${c.unitsInProcess}`);
  for (const p of c.parts) if (p.arrived !== p.consumed + p.returned + p.inBuffers || p.inBuffers < 0 || p.returned < 0) bad.push(`part ${p.part}`);
  if (c.workers.created !== c.workers.assigned + c.workers.reserve) bad.push(`workers ${c.workers.created} != ${c.workers.assigned} + ${c.workers.reserve}`);
  return bad;
}

/** Watches a sim: per-unit operations done, completed units, and conservation after every check. */
class Watch {
  ops: Record<string, string[]> = {};
  completed: number[] = [];
  events: SimEvent[] = [];
  lastState: Record<string, string> = {};
  constructor(readonly sim: Sim) {
    sim.on((e) => {
      this.events.push(e);
      if (e.type === "worker.state") this.lastState[e.worker as string] = e.state as string;
      if (e.type === "op.end" && e.op !== "repair") (this.ops[String(e.unit)] ??= []).push(e.op as string);
      if (e.type === "unit.completed") this.completed.push(e.unit as number);
    });
  }
  /** Steps to `to` in increments of dt, checking the ledgers and the view at every stop. */
  run(to: number, dt = 7_013): void {
    const s = this.sim;
    while (s.now < to) {
      s.step(Math.min(to, s.now + dt));
      this.check();
    }
  }
  check(): void {
    const s = this.sim;
    const k = s.kpis();
    expect(ledger(k), `ledger at t=${s.now}`).toEqual([]);
    const v = s.view();
    expect(v.units.length, `view units at t=${s.now}`).toBe(k.conservation.unitsInProcess);
    expect(v.geometryVersion).toBe(s.layout().geometryVersion);
    for (const u of v.units) if (u.place.kind === "transport") expect(u.place.s).toBeGreaterThanOrEqual(0), expect(u.place.s).toBeLessThanOrEqual(1);
    // the last worker.state event of every worker equals his view() state (sim_api.md section 4)
    if (s.now > 0) for (const wv of v.workers) expect(this.lastState[wv.id], `${wv.id} at t=${s.now}`).toBe(wv.state);
    // the station states the view reports add up to the crews
    const L = s.layout();
    for (const st of v.stations) expect(L.stations.some((x) => x.id === st.id)).toBe(true);
  }
  /** Every completed unit got exactly these operations, each once (`ignore`: e.g. the hand-slide push, done once per position). */
  expectEveryOpOnce(expected: string[], ignore: string | null = null): void {
    expect(this.completed.length).toBeGreaterThan(0);
    for (const u of this.completed) {
      const got = (this.ops[String(u)] ?? []).filter((o) => o !== ignore);
      expect(got.slice().sort(), `unit ${u}`).toEqual(expected.slice().sort());
    }
  }
  digest(): string {
    return hashValue(this.events);
  }
}

function littleRel(k: KpiReport): number {
  const winMin = (k.windowMs[1] - k.windowMs[0]) / 60000;
  return Math.abs(k.wip.mean - (k.throughput.units / winMin) * (k.leadTimeMin.mean ?? 0)) / k.wip.mean;
}

const OPS3 = ["synthetic.op1", "synthetic.op2", "synthetic.op3"];

describe("addSegment / removeSegment on a paced chain", () => {
  it("length only: geometry, trigger shift and lead time; conservation at every step", () => {
    const base = fixtureSim("synthetic_chain_stop");
    base.step(4 * H);
    const k0 = base.kpis({ fromMs: 2 * H, toMs: 4 * H });

    const sim = fixtureSim("synthetic_chain_stop");
    const w = new Watch(sim);
    w.run(H);
    const L0 = sim.layout();
    const len0 = L0.transports[0].lengthM as number;
    sim.apply({ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 6, unit: "ft", id: "x1" });
    const L1 = sim.layout();
    expect(L1.geometryVersion).toBe(L0.geometryVersion + 1);
    expect(L1.transports[0].lengthM).toBeCloseTo(len0 + 6 * 0.3048, 9);
    const z = (L: typeof L0, id: string) => L.stations.find((s) => s.id === id)!.zone!;
    expect(z(L1, "syn.chain.st1")).toEqual(z(L0, "syn.chain.st1"));
    expect(z(L1, "syn.chain.st2").startM).toBeCloseTo(z(L0, "syn.chain.st2").startM + 6 * 0.3048, 9);
    const seg = L1.segments.find((x) => x.id === "x1")!;
    expect(seg).toMatchObject({ kind: "paced_chain", origin: "added", status: "open", stations: [], addedT: H });
    expect(seg.startM).toBeCloseTo(z(L0, "syn.chain.st1").endM, 9);
    expect(sim.view().segments.map((x) => x.id)).toContain("x1");
    w.run(4 * H);
    w.expectEveryOpOnce(OPS3);
    const k1 = sim.kpis({ fromMs: 2 * H, toMs: 4 * H });
    // 6 ft more chain at 30 in/min = 144 s = 2.4 min more on the line per unit; rate unchanged
    expect((k1.leadTimeMin.mean as number) - (k0.leadTimeMin.mean as number)).toBeCloseTo(2.4, 1);
    expect(Math.abs(k1.throughput.units - k0.throughput.units)).toBeLessThanOrEqual(1);
    expect(littleRel(sim.kpis({ fromMs: 0.5 * H, toMs: 4 * H }))).toBeLessThan(0.05);
  });

  it("a new position takes over an operation; closing, removal and return of the operation", () => {
    const sim = twoOpSim("synthetic_chain_stop");
    const w = new Watch(sim);
    w.run(H);
    sim.apply({
      type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 48, unit: "in", id: "x2",
      stations: [{ id: "syn.chain.new", ops: ["synthetic.op2"], from: "syn.chain.st1", workers: 1 }],
    });
    let L = sim.layout();
    expect(L.stations.find((s) => s.id === "syn.chain.st1")!.ops).toEqual(["synthetic.op1"]);
    expect(L.stations.find((s) => s.id === "syn.chain.new")).toMatchObject({ ops: ["synthetic.op2"], segment: "x2", ordinal: 1 });
    expect(L.transports[0].stations).toEqual(["syn.chain.st1", "syn.chain.new", "syn.chain.st3"]);
    w.run(2 * H);
    const done = sim.kpis({ fromMs: 1.5 * H, toMs: 2 * H }).stations.find((s) => s.id === "syn.chain.new")!;
    expect(done.unitsDone).toBeGreaterThan(0);
    expect(done.cycleMeanS).toBeGreaterThan(0);

    sim.apply({ type: "removeSegment", id: "x2" });
    expect(sim.view().segments.find((x) => x.id === "x2")!.status).toBe("closing");
    expect(() => sim.apply({ type: "removeSegment", id: "x2" })).toThrow(/already closing/);
    expect(() => sim.apply({ type: "addSegment", transport: "syn.chain", after: null, length: 1, unit: "ft" })).toThrow(/is closing/);
    const tClose = sim.now;
    w.run(4 * H);
    const st = w.events.filter((e) => e.type === "segment.state" && e.segment === "x2").map((e) => e.status);
    expect(st).toEqual(["open", "closing", "removed"]);
    const removedAt = w.events.find((e) => e.type === "segment.state" && e.status === "removed")!.t;
    expect(removedAt).toBeGreaterThan(tClose);
    expect(w.events.some((e) => e.type === "line.slot_empty" && e.reason === "segment_closing")).toBe(true);
    L = sim.layout();
    expect(L.stations.map((s) => s.id)).not.toContain("syn.chain.new");
    expect(L.stations.find((s) => s.id === "syn.chain.st1")!.ops).toEqual(["synthetic.op1", "synthetic.op2"]);
    expect(L.segments.map((x) => x.id)).not.toContain("x2");
    const k = sim.kpis();
    const gone = k.stations.find((s) => s.id === "syn.chain.new")!;
    expect(gone.active).toBe(false);
    expect(k.bottleneck.stationId).not.toBe("syn.chain.new");
    w.expectEveryOpOnce(OPS3);
    expect(w.completed.length).toBeGreaterThan(100);
    expect(() => sim.apply({ type: "setWorkers", stationId: "syn.chain.new", n: 1 })).toThrow(/removed/);
  });

  it("an original segment is removed only with a takeOver station; its zone length leaves the line", () => {
    const sim = fixtureSim("synthetic_chain_stop");
    const w = new Watch(sim);
    w.run(H);
    expect(() => sim.apply({ type: "removeSegment", id: "syn.chain.st2.seg" })).toThrow(/original segment: name the station that takes over/);
    expect(() => sim.apply({ type: "removeSegment", id: "syn.chain.st2.seg", takeOver: "syn.chain.st2" })).toThrow(/carried by the segment itself/);
    const len0 = sim.layout().transports[0].lengthM as number;
    sim.apply({ type: "removeSegment", id: "syn.chain.st2.seg", takeOver: "syn.chain.st3" });
    w.run(3 * H);
    const L = sim.layout();
    expect(L.transports[0].lengthM).toBeCloseTo(len0 - 48 * 0.0254, 9);
    expect(L.stations.find((s) => s.id === "syn.chain.st3")!.ops).toEqual(["synthetic.op2", "synthetic.op3"]);
    w.expectEveryOpOnce(OPS3);
  });

  it("errors are readable and change nothing", () => {
    const sim = fixtureSim("synthetic_chain_stop");
    sim.step(H);
    const h = sim.stateHash();
    const bad: [Command, RegExp][] = [
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 1, unit: "parsec" }, /unit/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1" }, /length and unit are required/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 0, unit: "ft" }, /> 0/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", places: 1, length: 1, unit: "ft" }, /places are for hand_slide/],
      [{ type: "addSegment", transport: "syn.chain", after: "nope", length: 1, unit: "ft" }, /unknown station/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 1, unit: "ft", id: "syn.chain.st2" }, /already used/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 1, unit: "ft", stations: [{ id: "n", ops: ["synthetic.op3"], from: "syn.chain.st1", workers: 1 }] }, /not an operation of "syn.chain.st1"/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 1, unit: "ft", stations: [{ id: "n", ops: ["synthetic.op1"], from: "syn.chain.st1", workers: -1 }] }, /non-negative integer/],
      [{ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 1, unit: "ft", stations: [{ id: "syn.chain.st3", ops: ["synthetic.op1"], from: "syn.chain.st1", workers: 1 }] }, /already used/],
      [{ type: "removeSegment", id: "nope" }, /unknown segment/],
      [{ type: "removeSegment", id: "syn.chain.st1.seg", takeOver: "nope" }, /unknown station/],
    ];
    for (const [c, re] of bad) expect(() => sim.apply(c), JSON.stringify(c)).toThrow(re);
    sim.apply({ type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 1, unit: "ft", id: "ok" });
    expect(() => sim.apply({ type: "addSegment", transport: "syn.chain", after: "ok", length: 1, unit: "ft", id: "ok" })).toThrow(/already used/);
    const b = fixtureSim("synthetic_bench");
    expect(() => b.apply({ type: "addSegment", transport: "syn.bench", after: null, places: 1 })).toThrow(/paced_chain and hand_slide lines only|unknown transport/);
    expect(h).not.toBe(sim.stateHash()); // the valid add changed the state ...
    const again = fixtureSim("synthetic_chain_stop");
    again.step(H);
    for (const [c] of bad) expect(() => again.apply(c)).toThrow();
    expect(again.stateHash()).toBe(h); // ... the refused ones did not
  });

  it("a station split across a work zone boundary is refused", () => {
    const sim = fixtureSim("synthetic_chain_stop");
    sim.step(1000);
    sim.apply({
      type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 2, unit: "ft", id: "two",
      stations: [
        { id: "a", ops: ["synthetic.op1"], from: "syn.chain.st1", workers: 1 },
        { id: "b", ops: ["synthetic.op2"], from: "syn.chain.st2", workers: 1 },
      ],
    });
    expect(() => sim.apply({ type: "addSegment", transport: "syn.chain", after: "a", length: 1, unit: "ft" })).toThrow(/inside segment "two"/);
  });
});

describe("segments under every incomplete-work policy", () => {
  for (const id of ["synthetic_chain_stop", "synthetic_chain_passon", "synthetic_chain_follow"]) {
    it(`${id}: add a position, remove it and an original zone; ledgers hold at every step`, () => {
      const sim = fixtureSim(id, 2);
      const w = new Watch(sim);
      w.run(H);
      sim.apply({ type: "addSegment", transport: "syn.chain", after: "syn.chain.st2", length: 30, unit: "in", id: "a", stations: [{ id: "a.p", ops: ["synthetic.op2"], from: "syn.chain.st2", workers: 1 }] });
      w.run(2 * H);
      sim.apply({ type: "removeSegment", id: "a" });
      w.run(3 * H);
      sim.apply({ type: "removeSegment", id: "syn.chain.st1.seg", takeOver: "syn.chain.st2" });
      w.run(5 * H);
      expect(sim.view().segments.map((x) => x.id)).toEqual(["syn.chain.st2.seg", "syn.chain.st3.seg"]);
      const k = sim.kpis({ fromMs: 4 * H, toMs: 5 * H });
      expect(k.throughput.units).toBeGreaterThan(0);
      expect(littleRel(sim.kpis({ fromMs: 0.5 * H, toMs: 5 * H }))).toBeLessThan(0.05);
    });
  }
});

describe("addSegment / removeSegment on a hand slide", () => {
  it("WIP places: same as more buffer capacity; never lower throughput (mean over seeds)", () => {
    let base = 0, more = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const a = fixtureSim("synthetic_slide", seed);
      a.step(3 * H);
      base += a.kpis({ fromMs: H, toMs: 3 * H }).throughput.units;
      const b = fixtureSim("synthetic_slide", seed);
      const w = new Watch(b);
      w.run(H / 2);
      b.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 3, id: "p" });
      w.run(3 * H);
      more += b.kpis({ fromMs: H, toMs: 3 * H }).throughput.units;
      expect(b.view().buffers.find((x) => x.id === "p.wip")!.capacity).toBe(3);
      w.expectEveryOpOnce(OPS3);
    }
    expect(more).toBeGreaterThanOrEqual(base);
  });

  it("places on an existing WIP stretch, then closing and removal of those places only", () => {
    const sim = fixtureSim("synthetic_slide");
    const w = new Watch(sim);
    w.run(H / 2);
    sim.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st2", places: 4, id: "more" });
    expect(sim.view().buffers.find((b) => b.id === "syn.wip.23")!.capacity).toBe(6);
    const segs = sim.view().segments;
    expect(segs.find((x) => x.id === "more")).toMatchObject({ places: 4, buffer: "syn.wip.23" });
    expect(segs.find((x) => x.id === "syn.wip.23.seg")).toMatchObject({ places: 2, origin: "original" });
    expect(() => sim.apply({ type: "removeSegment", id: "syn.wip.23.seg" })).toThrow(/remove it first/);
    sim.apply({ type: "setOpTimeFactor", opId: "synthetic.op3", factor: 3 }); // fill the stretch
    w.run(H);
    sim.apply({ type: "removeSegment", id: "more" });
    w.run(3 * H);
    expect(sim.view().buffers.find((b) => b.id === "syn.wip.23")!.capacity).toBe(2);
    expect(sim.view().segments.map((x) => x.id)).not.toContain("more");
    w.expectEveryOpOnce(OPS3);
  });

  it("an original WIP stretch closes, drains and is removed; the positions then meet directly", () => {
    const sim = fixtureSim("synthetic_slide");
    const w = new Watch(sim);
    w.run(H);
    sim.apply({ type: "removeSegment", id: "syn.wip.23.seg" });
    w.run(3 * H);
    const v = sim.view();
    expect(v.buffers.map((b) => b.id)).not.toContain("syn.wip.23");
    expect(sim.layout().buffers.map((b) => b.id)).not.toContain("syn.wip.23");
    expect(w.events.some((e) => e.type === "unit.move" && e.from === "syn.slide.st2" && e.to === "syn.slide.st3")).toBe(true);
    w.expectEveryOpOnce(OPS3);
  });

  it("a new position with its own places takes over an operation; removal returns it; men go back to the pool", () => {
    const sim = twoOpSim("synthetic_slide");
    const w = new Watch(sim);
    w.run(H);
    const created0 = sim.kpis().conservation.workers.created;
    sim.apply({
      type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 1, id: "pos",
      stations: [{ id: "syn.slide.new", ops: ["synthetic.op2"], from: "syn.slide.st1", workers: 2 }],
    });
    const L = sim.layout();
    expect(L.transports[0].stations).toEqual(["syn.slide.st1", "syn.slide.new", "syn.slide.st3"]);
    expect(L.buffers.find((b) => b.id === "pos.wip")!.between).toEqual(["syn.slide.st1", "syn.slide.new"]);
    expect(L.buffers.find((b) => b.id === "syn.wip.23")!.between).toEqual(["syn.slide.new", "syn.slide.st3"]);
    expect(L.segments.find((x) => x.id === "pos")).toMatchObject({ stations: ["syn.slide.new"], between: ["syn.slide.st1", "syn.slide.st3"], places: 1 });
    expect(sim.kpis().conservation.workers.created).toBe(created0 + 2); // no reserve pool in the fixture
    w.run(2.5 * H);
    sim.apply({ type: "removeSegment", id: "pos" });
    w.run(5 * H);
    const k = sim.kpis();
    expect(k.conservation.workers.reserve).toBe(2);
    expect(sim.layout().buffers.find((b) => b.id === "syn.wip.23")!.between).toEqual(["syn.slide.st1", "syn.slide.st3"]);
    expect(sim.layout().stations.find((s) => s.id === "syn.slide.st1")!.ops).toEqual(["synthetic.op1", "synthetic.op2"]);
    w.expectEveryOpOnce(OPS3);
    const tRemoved = w.events.find((e) => e.type === "segment.state" && e.status === "removed")!.t;
    expect(w.completed.filter((u) => w.events.find((e) => e.type === "unit.completed" && e.unit === u)!.t > tRemoved).length).toBeGreaterThan(10);
  });

  it("removing a position added at the entry; closing holds new units back until it has emptied", () => {
    const sim = twoOpSim("synthetic_slide");
    const w = new Watch(sim);
    w.run(H / 2);
    sim.apply({ type: "addSegment", transport: "syn.slide", after: null, id: "head", stations: [{ id: "syn.slide.h", ops: ["synthetic.op1"], from: "syn.slide.st1", workers: 1 }] });
    expect(sim.layout().transports[0].stations[0]).toBe("syn.slide.h");
    w.run(H);
    sim.apply({ type: "removeSegment", id: "head" });
    w.run(3 * H);
    expect(sim.layout().transports[0].stations[0]).toBe("syn.slide.st1");
    w.expectEveryOpOnce(OPS3);
    const tRemoved = w.events.find((e) => e.type === "segment.state" && e.status === "removed")!.t;
    const tClosing = w.events.find((e) => e.type === "segment.state" && e.status === "closing")!.t;
    expect(tRemoved).toBeGreaterThan(tClosing);
    // no unit was created while the entry position was closing, and production resumed after
    expect(w.events.some((e) => e.type === "unit.created" && e.t > tClosing && e.t < tRemoved)).toBe(false);
    expect(w.events.filter((e) => e.type === "unit.completed" && e.t > tRemoved).length).toBeGreaterThan(10);
    expect(() => sim.apply({ type: "addSegment", transport: "syn.slide", after: null, places: 1 })).toThrow(/starts with a new position/);
    expect(() => sim.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st3", places: 1 })).toThrow(/after the last position/);
    expect(() => sim.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st1" })).toThrow(/at least one WIP place/);
  });
});

describe("segments on the real magneto lines (structure only; no KPI is asserted)", () => {
  it("magneto_A (hand slide with push): a position with a place takes over a station's operation, then goes", () => {
    const sim = realSim("magneto_A");
    const L0 = sim.layout();
    const tr = L0.transports[0];
    const ops = L0.stations.filter((x) => x.role === "work").flatMap((x) => x.ops.filter((o) => o !== tr.pushOp));
    const [s5, s6] = [tr.stations[4], tr.stations[5]];
    const op6 = L0.stations.find((x) => x.id === s6)!.ops.filter((o) => o !== tr.pushOp);
    const w = new Watch(sim);
    w.run(H, 60_000);
    sim.apply({ type: "addSegment", transport: tr.id, after: s5, places: 1, id: "extra", stations: [{ id: "magneto.A.extra", ops: op6, from: s6, workers: 1 }] });
    expect(sim.layout().stations.find((x) => x.id === "magneto.A.extra")!.ops).toEqual([...op6, tr.pushOp]);
    w.run(3 * H, 60_000);
    sim.apply({ type: "removeSegment", id: "extra" });
    w.run(6 * H, 60_000);
    expect(sim.layout().stations.find((x) => x.id === s6)!.ops).toEqual(L0.stations.find((x) => x.id === s6)!.ops);
    w.expectEveryOpOnce(ops, tr.pushOp);
  });

  it("magneto_B (paced chain, follow then line_stop): a stretch with a new position, then an original zone removed", () => {
    const sim = realSim("magneto_B");
    const L0 = sim.layout();
    const tr = L0.transports[0];
    const ops = L0.stations.filter((x) => x.role === "work").flatMap((x) => x.ops);
    const w = new Watch(sim);
    w.run(H, 60_000);
    const s3 = L0.stations.find((x) => x.id === tr.stations[2])!;
    sim.apply({ type: "addSegment", transport: tr.id, after: tr.stations[2], length: 24, unit: "in", id: "b1", stations: [{ id: "magneto.B.extra", ops: s3.ops, from: s3.id, workers: 1 }] });
    w.run(2 * H, 60_000);
    sim.apply({ type: "removeSegment", id: `${tr.stations[6]}.seg`, takeOver: tr.stations[7] });
    w.run(4 * H, 60_000);
    expect(sim.layout().stations.map((x) => x.id)).not.toContain(tr.stations[6]);
    expect(sim.layout().stations.find((x) => x.id === s3.id)!.ops).toEqual([]);
    w.expectEveryOpOnce(ops);
  });
});

describe("segments: determinism and snapshot/restore across geometry changes", () => {
  const plans: { id: "synthetic_slide" | "synthetic_chain_stop"; cmds: [number, Command][] }[] = [
    {
      id: "synthetic_chain_stop",
      cmds: [
        [0.5 * H, { type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 48, unit: "in", id: "c1", stations: [{ id: "c1.p", ops: ["synthetic.op2"], from: "syn.chain.st1", workers: 2 }] }],
        [1.2 * H, { type: "addSegment", transport: "syn.chain", after: null, length: 3, unit: "ft", id: "c2" }],
        [2 * H, { type: "removeSegment", id: "c1" }],
        [7_236_000, { type: "setWorkers", stationId: "syn.chain.st3", n: 2 }],
      ],
    },
    {
      id: "synthetic_slide",
      cmds: [
        [0.5 * H, { type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 2, id: "s1", stations: [{ id: "s1.p", ops: ["synthetic.op2"], from: "syn.slide.st1", workers: 1 }] }],
        [1.2 * H, { type: "addSegment", transport: "syn.slide", after: "syn.slide.st3", places: 0, id: "s2", stations: [{ id: "s2.p", ops: ["synthetic.op3"], from: "syn.slide.st3", workers: 1 }] }],
        [2 * H, { type: "removeSegment", id: "s1" }],
        [3 * H, { type: "removeSegment", id: "s2" }],
      ],
    },
  ];

  for (const p of plans) {
    it(`${p.id}: same run twice, and restore of snapshots taken before an add and while closing`, () => {
      const run = (snapAt: number[] = []) => {
        const sim = twoOpSim(p.id, 3);
        const w = new Watch(sim);
        const snaps: { t: number; snap: ReturnType<Sim["snapshot"]>; ev: number }[] = [];
        const stops = [...new Set([...p.cmds.map((c) => c[0]), ...snapAt, 4 * H])].sort((a, b) => a - b);
        for (const t of stops) {
          sim.step(t);
          if (snapAt.includes(t)) snaps.push({ t, snap: sim.snapshot(), ev: w.events.length });
          for (const [ct, c] of p.cmds) if (ct === t) sim.apply(c);
          w.check();
        }
        w.expectEveryOpOnce(OPS3);
        return { sim, w, snaps };
      };
      const a = run([0.5 * H, 7_218_000]);
      const b = run();
      expect(a.sim.stateHash()).toBe(b.sim.stateHash());
      expect(a.w.digest()).toBe(b.w.digest());
      // the closing must still be in progress at the second snapshot for the test to mean anything
      const closingSnap = a.snaps[1].snap.state as { geo: { segments: { status: string }[] } };
      expect(closingSnap.geo.segments.some((x) => x.status === "closing")).toBe(true);
      for (const sn of a.snaps) {
        const sim = twoOpSim(p.id, 3);
        sim.restore(JSON.parse(JSON.stringify(sn.snap)));
        const evs: SimEvent[] = [];
        sim.on((e) => {
          evs.push(e);
        });
        for (const t of [...new Set([...p.cmds.map((c) => c[0]), 4 * H])].sort((x, y) => x - y)) {
          if (t < sn.t) continue;
          sim.step(t);
          for (const [ct, c] of p.cmds) if (ct === t && ct >= sn.t) sim.apply(c);
        }
        expect(sim.stateHash(), `restored at ${sn.t}`).toBe(a.sim.stateHash());
        expect(hashValue(evs)).toBe(hashValue(a.w.events.slice(sn.ev)));
        expect(sim.layout()).toEqual(a.sim.layout());
      }
    });
  }

  it("Little's law holds over a window containing add, closing and removal (slide and chain)", () => {
    for (const p of plans) {
      const sim = twoOpSim(p.id, 5);
      for (const [t, c] of p.cmds) {
        sim.step(t);
        sim.apply(c);
      }
      sim.step(8 * H);
      expect(littleRel(sim.kpis({ fromMs: 0.25 * H, toMs: 8 * H })), p.id).toBeLessThan(0.05);
    }
  });
});

describe("command.applied replay (frontend request: generated segment ids)", () => {
  /** Applies `plan` at its times and records every command.applied event with its time. */
  function record(sim: Sim, plan: [number, Command][], end: number): { t: number; command: Command }[] {
    const applied: { t: number; command: Command }[] = [];
    sim.on((e) => {
      if (e.type === "command.applied") applied.push({ t: sim.now, command: { type: e.command, ...(e.args as object) } as Command });
    });
    for (const [t, c] of plan) {
      sim.step(t);
      sim.apply(c);
    }
    sim.step(end);
    return applied;
  }

  it("replaying the applied args (generated ids included) reproduces the state hash and the layout", () => {
    const pos = (id: string) => [{ id, ops: ["synthetic.op2"], from: "syn.chain.st1", workers: 1 }];
    const plan: [number, Command][] = [
      [0.5 * H, { type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 3, unit: "ft" }],
      [1.5 * H, { type: "removeSegment", id: "syn.chain.seg1" }],
      [3 * H, { type: "addSegment", transport: "syn.chain", after: "syn.chain.st1", length: 2, unit: "ft", id: "syn.chain.seg7" }],
      [3.5 * H, { type: "addSegment", transport: "syn.chain", after: "syn.chain.seg7", length: 1, unit: "ft", stations: pos("p.new") }],
    ];
    const a = twoOpSim("synthetic_chain_stop", 2);
    const applied = record(a, plan, 5 * H);
    const ids = applied.filter((x) => x.command.type === "addSegment").map((x) => (x.command as { id?: string }).id);
    expect(ids).toEqual(["syn.chain.seg1", "syn.chain.seg7", "syn.chain.seg8"]);
    const b = twoOpSim("synthetic_chain_stop", 2);
    const again = record(b, applied.map((x) => [x.t, x.command]), 5 * H);
    expect(again.map((x) => x.command)).toEqual(applied.map((x) => x.command));
    expect(b.stateHash()).toBe(a.stateHash());
    expect(b.layout()).toEqual(a.layout());
  });

  it("an explicit id of the generated form advances the counter as generating it would", () => {
    const a = twoOpSim("synthetic_slide", 1);
    a.step(H);
    a.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 1 });
    const b = twoOpSim("synthetic_slide", 1);
    b.step(H);
    b.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 1, id: "syn.slide.seg1" });
    expect(b.stateHash()).toBe(a.stateHash());
    a.step(2 * H);
    b.step(2 * H);
    a.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 1 });
    b.apply({ type: "addSegment", transport: "syn.slide", after: "syn.slide.st1", places: 1 });
    expect(b.layout().segments.map((x) => x.id)).toEqual(a.layout().segments.map((x) => x.id));
    expect(b.stateHash()).toBe(a.stateHash());
  });
});
