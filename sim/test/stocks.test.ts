// Line-side stocks (sim v0.5, magneto_stocks.json, D013): trough compartments and magnet-tray
// stocks with reorder supplies, the finished rack with its removal. Tests first for
// conservation, determinism, the compartment rule and the direction of every what-if.

import { describe, expect, it } from "vitest";
import { compileScenario, createSimFromModel, LoadError, type Command, type KpiReport, type Model, type ParamTable } from "../src/index";
import { loadScenarioFiles, PARAM_DIR, SCENARIO_DIR } from "../node/files";

const SCEN = ["magneto_A", "magneto_B", "magneto_B_early"] as const;

function files(id: string) {
  const f = loadScenarioFiles(id, SCENARIO_DIR, PARAM_DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return f;
}
const model = (id: string): Model => {
  const f = files(id);
  return compileScenario(f.scenario, f.tables);
};
const param = (tables: ParamTable[], id: string): unknown => {
  for (const t of tables) for (const p of t.params) if (p.id === id) return p.value;
  throw new Error(`no ${id}`);
};

/** The scenario with every stock element taken out (the pre-v0.5 wiring), for the with/without comparison. */
function withoutStocks(id: string): Model {
  const f = files(id);
  const s = JSON.parse(JSON.stringify(f.scenario)) as Record<string, any>;
  const keep = (b: { id: string }) => !/\.(trough|tray|rack)\./.test(b.id);
  s.buffers = s.buffers.filter(keep);
  s.supply = s.supply.filter((x: { buffer: string }) => keep({ id: x.buffer }));
  for (const st of s.stations) delete st.consumes;
  for (const t of s.transport) delete t.exit;
  s.paramTables = s.paramTables.filter((x: string) => x !== "magneto_stocks.json");
  return compileScenario(s, f.tables.filter((t) => t.file !== "magneto_stocks.json"));
}

function ledger(k: KpiReport): string[] {
  const c = k.conservation, bad: string[] = [];
  if (c.unitsCreated !== c.unitsCompleted + c.unitsInProcess) bad.push(`units ${c.unitsCreated} != ${c.unitsCompleted} + ${c.unitsInProcess}`);
  for (const p of c.parts) if (p.arrived !== p.consumed + p.returned + p.inBuffers || p.inBuffers < 0 || p.returned < 0) bad.push(`${p.buffer}: ${p.arrived} != ${p.consumed} + ${p.returned} + ${p.inBuffers}`);
  return bad;
}

function run(m: Model, seed: number, cmds: Command[] = [], shifts = 1) {
  const sim = createSimFromModel(m, { seed });
  for (const c of cmds) sim.apply(c);
  sim.step((1 + shifts) * sim.shiftMs);
  return { sim, k: sim.kpis({ fromMs: sim.shiftMs, toMs: (1 + shifts) * sim.shiftMs }) };
}

describe("stock wiring follows the compartment rule (magneto.both.stock.compartments.rule)", () => {
  it("one compartment per loose part type per consuming station; counts equal the parameter tables", () => {
    const rule: [string, string[]][] = [["magnet_bolt", ["op02", "op03", "op04", "op05"]], ["magnet_bolt_washer", ["op02", "op03", "op04", "op05"]], ["magnet_support", ["op11", "op12"]], ["magnet_clamp", ["op13", "op14", "op15", "op16"]], ["clamp_screw", ["op13", "op14", "op15", "op16"]]];
    for (const id of SCEN) {
      const f = files(id), m = model(id);
      const grouping = id === "magneto_A" ? null : (param(f.tables, id === "magneto_B" ? "magneto.B.stations.grouping_14" : "magneto.B_early.stations.grouping_18") as string[][]);
      const work = m.stations.filter((d) => d.role === "work");
      const opsOf = (k: number) => (grouping ? grouping[k] : work[k].ops.filter((o) => !o.endsWith(".push")).map((o) => o.split(".")[1]));
      let expected = 0;
      work.forEach((d, k) => {
        const ops = opsOf(k);
        const want = rule.filter(([, r]) => r.some((o) => ops.includes(o))).map(([p]) => `${d.id}.trough.${p}`);
        if (ops.includes("op02")) want.unshift(`${d.id}.tray.magnets`);
        expected += want.filter((x) => x.includes(".trough.")).length;
        expect(d.consumes.map((c) => m.buffers[c.buf].id), `${id} ${d.id}`).toEqual(want);
        for (const c of d.consumes) expect(c.qty).toBe(1); // one set per flywheel; one tray holds one set
      });
      const compartments = m.buffers.filter((b) => b.id.includes(".trough."));
      expect(compartments.length).toBe(expected);
      if (id !== "magneto_B_early") expect(compartments.length).toBe(param(f.tables, `magneto.${id.slice(-1)}.stock.compartments.count`));
      else expect(compartments.length).toBe(18);
      for (const b of compartments) {
        expect(b.role).toBe("station_stock");
        expect(b.capacity).toBe(param(f.tables, `magneto.${id === "magneto_A" ? "A" : "B"}.parts.bin_capacity_sets`));
        expect(b.initial).toBe(b.capacity); // magneto.both.stock.initial_fill: full at shift start
      }
      const rack = m.buffers.find((b) => b.role === "line_exit")!;
      expect(rack.initial).toBe(0);
      expect(m.transports[0].exitBuf).toBe(rack.idx);
      const sup = m.supplies.find((x) => x.kind === "removal")!;
      expect([sup.buf, sup.batch, sup.intervalMs]).toEqual([rack.idx, 10, 3 * 60000]);
      for (const x of m.supplies.filter((y) => y.kind === "reorder")) expect([x.batch, x.reorderPoint, x.delayMs]).toEqual([50, 50, 15 * 60000]);
    }
  });
});

describe("loader rules for stocks", () => {
  const base = () => {
    const f = files("magneto_B");
    return { s: JSON.parse(JSON.stringify(f.scenario)) as Record<string, any>, t: f.tables };
  };
  const errs = (mut: (s: Record<string, any>) => void): string => {
    const { s, t } = base();
    mut(s);
    try {
      compileScenario(s, t);
      return "";
    } catch (e) {
      expect(e).toBeInstanceOf(LoadError);
      return (e as LoadError).errors.join("\n");
    }
  };
  it("refuses an initial on a line-exit buffer, a removal on a stock, a delivery on a rack, an unimplemented whenFull", () => {
    expect(errs(() => undefined)).toBe("");
    expect(errs((s) => { s.buffers.find((b: { fill?: string }) => b.fill).initial = { param: "magneto.B.stock.finished.rack_capacity" }; })).toMatch(/starts empty/);
    expect(errs((s) => { s.supply.find((x: { kind?: string }) => x.kind === "removal").buffer = "magneto.B.s01.trough.magnet_bolt"; })).toMatch(/removal empties a line-exit buffer|already has a supply/);
    expect(errs((s) => { s.supply.find((x: { kind?: string }) => x.kind === "reorder").buffer = "magneto.B.rack.finished"; })).toMatch(/only a "removal" may serve it|already has a supply/);
    expect(errs((s) => { s.transport[0].exit.whenFull = { param: "magneto.both.stock.replenish.by" }; })).toMatch(/only "yes"/);
  });
  it('"one set" needs a buffer counted in sets; a reorder supply takes no interval; no numeric literal anywhere', () => {
    expect(errs((s) => { s.stations[0].consumes.push({ buffer: "magneto.B.buf.flywheel", qty: "one set" }); })).toMatch(/not counted in sets/);
    expect(errs((s) => { s.supply.find((x: { kind?: string }) => x.kind === "reorder").interval = { param: "magneto.B.flywheel_supply.interval" }; })).toMatch(/not used by a reorder supply/);
    expect(errs((s) => { s.buffers[1].capacity = 200; })).toMatch(/numeric literal/);
    expect(errs((s) => { s.buffers[1].basis.push({ param: "no.such.param" }); })).toMatch(/unknown parameter id "no.such.param"/);
  });
});

describe("conservation and determinism with stocks", () => {
  const perturbations: Record<string, (m: Model) => Command[]> = {
    none: () => [],
    troughSmaller: (m) => [{ type: "setBufferCapacity", bufferId: m.buffers.find((b) => b.role === "station_stock")!.id, n: 30 }],
    slowRemoval: (m) => [{ type: "setSupply", supplyId: m.supplies.find((x) => x.kind === "removal")!.id, intervalS: 1800 }],
    longDelay: (m) => m.supplies.filter((x) => x.kind === "reorder").map((x) => ({ type: "setSupply" as const, supplyId: x.id, deliveryDelayS: 3600 })),
  };
  for (const id of SCEN) {
    it(`${id}: ledgers balance (parts returned counted), seeds 1-2, every perturbation`, () => {
      const m = model(id);
      for (const [name, p] of Object.entries(perturbations)) {
        for (const seed of [1, 2]) {
          const { sim, k } = run(m, seed, p(m));
          expect(ledger(k), `${name} seed ${seed}`).toEqual([]);
          const v = sim.view();
          expect(v.units.length, `${name}: units in view = in process`).toBe(k.conservation.unitsInProcess);
          for (const s of k.stocks) {
            expect(s.levelMin).toBeLessThanOrEqual(s.levelMean + 1e-9);
            expect(s.levelMean).toBeLessThanOrEqual(s.levelMax + 1e-9);
            expect(s.level).toBeLessThanOrEqual(Math.max(s.capacity, s.levelMax));
          }
        }
      }
    }, 300_000);
    it(`${id}: a capacity lowered mid-run sends the surplus back (ledger: returned) and the stock refills to the new capacity only`, () => {
      const m = model(id);
      const trough = m.buffers.find((b) => b.role === "station_stock")!;
      const sim = createSimFromModel(m, { seed: 1 });
      sim.step(600000);
      const before = sim.view().buffers.find((b) => b.id === trough.id)!.level;
      sim.apply({ type: "setBufferCapacity", bufferId: trough.id, n: 30 });
      sim.step(2 * sim.shiftMs);
      const k = sim.kpis();
      const p = k.conservation.parts.find((x) => x.buffer === trough.id)!;
      expect(before).toBeGreaterThan(30);
      expect(p.returned).toBe(before - 30);
      expect(ledger(k)).toEqual([]);
      const s = sim.kpis({ fromMs: sim.shiftMs, toMs: 2 * sim.shiftMs }).stocks.find((x) => x.buffer === trough.id)!;
      expect(s.levelMax).toBeLessThanOrEqual(30);
    }, 120_000);
    it(`${id}: same seed same hash; snapshot/restore mid-run (a held exit included) reproduces the run`, () => {
      const m = model(id);
      const cmds = perturbations.slowRemoval(m);
      const a = createSimFromModel(m, { seed: 3 });
      const b = createSimFromModel(m, { seed: 3 });
      for (const c of cmds) { a.apply(c); b.apply(c); }
      b.step(Math.floor(a.shiftMs * 0.7));
      const snap = b.snapshot();
      const c2 = createSimFromModel(m, { seed: 3 });
      c2.restore(snap);
      a.step(2 * a.shiftMs);
      c2.step(2 * a.shiftMs);
      expect(c2.stateHash()).toBe(a.stateHash());
      expect(JSON.stringify(c2.kpis())).toBe(JSON.stringify(a.kpis()));
      const view = JSON.stringify(a.view());
      a.kpis();
      a.layout();
      expect(JSON.stringify(a.view())).toBe(view); // read-only
    }, 300_000);
  }
  it("KPIs from t = 0 are exact with log retention (stock logs trimmed)", () => {
    const m = model("magneto_A");
    const full = createSimFromModel(m, { seed: 1 });
    const ring = createSimFromModel(m, { seed: 1, logRetainMs: 3600000 });
    full.step(3 * full.shiftMs);
    ring.step(3 * full.shiftMs);
    expect(JSON.stringify(ring.kpis().stocks)).toBe(JSON.stringify(full.kpis().stocks));
    const w = { fromMs: 3 * full.shiftMs - 1800000, toMs: 3 * full.shiftMs };
    expect(JSON.stringify(ring.kpis(w).stocks)).toBe(JSON.stringify(full.kpis(w).stocks));
  }, 120_000);
});

describe("base case: the stocks do not bind (the table's input-only claim, magneto_stocks.json summary)", () => {
  for (const id of SCEN) {
    it(`${id}: KPIs with and without stocks are identical, seeds 1-3; no wait for parts, no full rack`, () => {
      const m = model(id), m0 = withoutStocks(id);
      for (const seed of [1, 2, 3]) {
        const k = run(m, seed).k, k0 = run(m0, seed).k;
        expect([k.throughput.units, k.labourMinPerUnit, k.leadTimeMin.mean, k.wip.mean]).toEqual([k0.throughput.units, k0.labourMinPerUnit, k0.leadTimeMin.mean, k0.wip.mean]);
        expect(k.waitPartMin).toBe(0);
        const rack = k.stocks.find((s) => s.role === "line_exit")!;
        expect([rack.fullShare, rack.waitMin]).toEqual([0, 0]);
        for (const s of k.stocks.filter((x) => x.role === "station_stock")) expect(s.emptyShare).toBe(0);
      }
    }, 300_000);
  }
});

describe("what-ifs on stocks move flow KPIs in the predicted direction (C4d, C4e)", () => {
  it("magneto_A (hand slide): an empty trough starves its station; a slow carrier blocks the last man", () => {
    const m = model("magneto_A");
    const base = run(m, 1).k;
    const trough = "magneto.A.st16.trough.magnet_clamp";
    const starve = run(m, 1, [{ type: "setBufferCapacity", bufferId: trough, n: 0 }]);
    expect(starve.k.throughput.units).toBeLessThan(base.throughput.units);
    expect(starve.k.waitPartMin).toBeGreaterThan(base.waitPartMin);
    expect(starve.k.stations.find((s) => s.id === "magneto.A.st16")!.waitPartShare).toBeGreaterThan(0.9);
    const v = starve.sim.view();
    expect(v.workers.find((w) => w.station === "magneto.A.st16")!.state).toBe("waiting_part");
    expect(v.buffers.find((b) => b.id === trough)!).toMatchObject({ role: "station_stock", level: 0, capacity: 0, fill: 0, waiting: 1 });
    const slow = run(m, 1, [{ type: "setSupply", supplyId: "magneto.A.rack.finished.removal", intervalS: 1800 }]);
    expect(slow.k.throughput.units).toBeLessThan(base.throughput.units);
    const rack = slow.k.stocks.find((s) => s.buffer === "magneto.A.rack.finished")!;
    expect(rack.fullShare).toBeGreaterThan(0.5);
    expect(rack.waitMin).toBeGreaterThan(0);
    expect(slow.k.stations.find((s) => s.id === "magneto.A.st29")!.blockedShare).toBeGreaterThan(0.5);
  }, 120_000);

  it("magneto_B (chain): a full rack stops the chain (exit_full in view), a long delivery delay starves the line", () => {
    const m = model("magneto_B");
    const base = run(m, 1).k;
    const slow = run(m, 1, [{ type: "setSupply", supplyId: "magneto.B.rack.finished.removal", intervalS: 1800 }]);
    expect(slow.k.throughput.units).toBeLessThan(base.throughput.units);
    expect(slow.k.transports[0].stoppedShare).toBeGreaterThan(base.transports[0].stoppedShare);
    // find a moment with a held unit
    const sim = createSimFromModel(m, { seed: 1 });
    sim.apply({ type: "setSupply", supplyId: "magneto.B.rack.finished.removal", intervalS: 1800 });
    let seen = false;
    for (let t = 60000; t <= sim.shiftMs && !seen; t += 60000) {
      sim.step(t);
      const tv = sim.view().transports[0];
      if (tv.stoppedBy.some((x) => x.reason === "exit_full" && x.station === null)) seen = true;
    }
    expect(seen).toBe(true);
    const late = run(m, 1, m.supplies.filter((x) => x.kind === "reorder").map((x) => ({ type: "setSupply" as const, supplyId: x.id, deliveryDelayS: 3600 })));
    expect(late.k.throughput.units).toBeLessThan(base.throughput.units);
    expect(late.k.waitPartMin).toBeGreaterThan(0);
  }, 120_000);

  it("setSupply refuses fields of another supply kind", () => {
    const sim = createSimFromModel(model("magneto_B"), { seed: 1 });
    expect(() => sim.apply({ type: "setSupply", supplyId: "magneto.B.s01.trough.magnet_bolt.replenish", intervalS: 60 })).toThrow(/reorder supply/);
    expect(() => sim.apply({ type: "setSupply", supplyId: "magneto.B.supply.flywheel", reorderPoint: 3 })).toThrow(/apply to reorder supplies/);
    expect(() => sim.apply({ type: "setSupply", supplyId: "magneto.B.s01.trough.magnet_bolt.replenish", deliveryDelayS: -1 })).toThrow(/>= 0/);
  });

  it("monotone in the delivery delay (seed fixed): a longer delay never raises throughput", () => {
    const m = model("magneto_A");
    let prev = Infinity;
    for (const d of [900, 1800, 2700, 3600]) {
      const k = run(m, 2, m.supplies.filter((x) => x.kind === "reorder").map((x) => ({ type: "setSupply" as const, supplyId: x.id, deliveryDelayS: d }))).k;
      expect(k.throughput.units, `delay ${d} s`).toBeLessThanOrEqual(prev);
      prev = k.throughput.units;
    }
  }, 300_000);
});
