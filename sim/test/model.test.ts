// Behaviour of the three slice-1 line kinds on the SYNTHETIC fixtures: conservation,
// Little's law, determinism, monotonicity, bottleneck movement, incomplete-work policies.

import { describe, expect, it } from "vitest";
import type { KpiReport, SimEvent } from "../src/index";
import { FIXTURE_IDS, fixtureModel, fixtureSim, shiftKpis } from "./helpers";
import { createSimFromModel } from "../src/index";

function ledgerOk(k: KpiReport): boolean {
  const c = k.conservation;
  return (
    c.unitsCreated === c.unitsCompleted + c.unitsInProcess &&
    c.parts.every((p) => p.arrived === p.consumed + p.returned + p.inBuffers && p.inBuffers >= 0 && p.returned >= 0) &&
    c.workers.created === c.workers.assigned + c.workers.reserve
  );
}

function littleRel(k: KpiReport): number {
  const winMin = (k.windowMs[1] - k.windowMs[0]) / 60000;
  return Math.abs(k.wip.mean - (k.throughput.units / winMin) * (k.leadTimeMin.mean ?? 0)) / k.wip.mean;
}

describe("conservation and Little's law (all fixtures, seeds 1-5)", () => {
  for (const id of FIXTURE_IDS) {
    it(id, () => {
      for (let seed = 1; seed <= 5; seed++) {
        const sim = fixtureSim(id, seed);
        for (const t of [1, 7919, 3_600_000, sim.shiftMs + 12345]) {
          sim.step(t);
          expect(ledgerOk(sim.kpis())).toBe(true);
        }
        const k = shiftKpis(sim);
        expect(ledgerOk(k)).toBe(true);
        expect(k.throughput.units).toBeGreaterThan(0);
        expect(littleRel(k)).toBeLessThan(0.05);
      }
    });
  }
});

describe("D001 labour definition", () => {
  it("labour min per unit = assigned worker-minutes in the window / units (idle included)", () => {
    const k = shiftKpis(fixtureSim("synthetic_chain_stop"));
    // 3 men assigned all shift (480 min); chain stations are idle much of the time
    expect(k.labourMinPerUnit).toBeCloseTo((3 * 480) / k.throughput.units, 9);
    expect(k.stations.every((s) => s.utilisation < 1)).toBe(true);
    expect(k.throughput.perShift).toBe(k.throughput.units);
    expect(k.intervalS).toBeCloseTo((480 * 60) / k.throughput.units, 9);
  });
});

describe("determinism", () => {
  for (const id of FIXTURE_IDS) {
    it(`${id}: same seed, same hash, KPIs and event stream; snapshot/restore exact`, () => {
      const run = () => {
        const sim = fixtureSim(id, 42);
        const ev: string[] = [];
        sim.on((e: SimEvent) => {
          if (ev.length < 5000) ev.push(JSON.stringify(e));
        });
        sim.step(sim.shiftMs);
        return { h: sim.stateHash(), k: JSON.stringify(sim.kpis()), ev: ev.join("\n") };
      };
      const a = run(), b = run();
      expect(a.h).toBe(b.h);
      expect(a.k).toBe(b.k);
      expect(a.ev).toBe(b.ev);

      const c = fixtureSim(id, 42);
      c.step(Math.floor(c.shiftMs / 3));
      const snap = c.snapshot();
      const d = fixtureSim(id, 42);
      d.restore(snap);
      d.step(d.shiftMs);
      expect(d.stateHash()).toBe(a.h);
      // reading KPIs never changes the state
      const before = d.stateHash();
      d.kpis();
      expect(d.stateHash()).toBe(before);
    });
  }

  it("listeners never change the state", () => {
    const a = fixtureSim("synthetic_chain_passon", 5), b = fixtureSim("synthetic_chain_passon", 5);
    a.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2.2 });
    b.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2.2 });
    let n = 0;
    a.on(() => {
      n++;
    });
    a.step(a.shiftMs);
    b.step(b.shiftMs);
    expect(n).toBeGreaterThan(1000);
    expect(a.stateHash()).toBe(b.stateHash());
  });

  it("different seeds give different runs when there is variability", () => {
    const a = fixtureSim("synthetic_slide", 1), b = fixtureSim("synthetic_slide", 2);
    a.step(3_600_000);
    b.step(3_600_000);
    expect(a.stateHash()).not.toBe(b.stateHash());
  });

  it("commands are part of the determinism input", () => {
    const run = () => {
      const s = fixtureSim("synthetic_slide", 3);
      s.step(1_000_000);
      s.apply({ type: "setWorkers", stationId: "syn.slide.st2", n: 2 });
      s.step(2_000_000);
      return s.stateHash();
    };
    expect(run()).toBe(run());
  });
});

describe("monotonicity", () => {
  it("adding a worker at the bottleneck never lowers throughput (seeds 1-10)", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const base = shiftKpis(fixtureSim("synthetic_slide", seed));
      expect(base.bottleneck.stationId).toBe("syn.slide.st2");
      const s = fixtureSim("synthetic_slide", seed);
      s.apply({ type: "setWorkers", stationId: "syn.slide.st2", n: 2 });
      const plus = shiftKpis(s);
      expect(plus.throughput.units).toBeGreaterThanOrEqual(base.throughput.units);
    }
  });

  it("bench: more benches, more output; fewer, less", () => {
    const base = shiftKpis(fixtureSim("synthetic_bench")).throughput.units;
    const more = fixtureSim("synthetic_bench");
    more.apply({ type: "setWorkers", stationId: "syn.bench.st", n: 4 });
    const less = fixtureSim("synthetic_bench");
    less.apply({ type: "setWorkers", stationId: "syn.bench.st", n: 2 });
    expect(shiftKpis(more).throughput.units).toBeGreaterThan(base);
    expect(shiftKpis(less).throughput.units).toBeLessThan(base);
  });

  it("cutting the parts supply starves the line", () => {
    for (const id of ["synthetic_bench", "synthetic_slide", "synthetic_chain_stop"]) {
      const sim = fixtureSim(id);
      sim.step(sim.shiftMs);
      for (const sp of fixtureModel(id).supplies) sim.apply({ type: "setSupply", supplyId: sp.id, batch: 0 });
      sim.step(3 * sim.shiftMs);
      const last = sim.kpis({ fromMs: 3 * sim.shiftMs - 3_600_000, toMs: 3 * sim.shiftMs });
      expect(last.throughput.units).toBe(0);
      expect(ledgerOk(last)).toBe(true);
    }
  });

  it("a faster chain raises throughput while the stations can keep up", () => {
    const base = shiftKpis(fixtureSim("synthetic_chain_stop")).throughput.units;
    const s = fixtureSim("synthetic_chain_stop");
    s.apply({ type: "setSpeed", transportId: "syn.chain", value: 33, unit: "in/min" });
    expect(shiftKpis(s).throughput.units).toBeGreaterThan(base);
  });
});

describe("bottleneck detector", () => {
  it("moves to a station that is slowed beyond the old bottleneck", () => {
    expect(shiftKpis(fixtureSim("synthetic_slide")).bottleneck.stationId).toBe("syn.slide.st2");
    const s = fixtureSim("synthetic_slide");
    s.apply({ type: "setOpTimeFactor", opId: "synthetic.op3", factor: 1.5 }); // 37.5 s > 30 s
    expect(shiftKpis(s).bottleneck.stationId).toBe("syn.slide.st3");
    const t = fixtureSim("synthetic_slide");
    t.apply({ type: "setOpTimeFactor", opId: "synthetic.op1", factor: 1.2 }); // 24 s < 30 s
    expect(shiftKpis(t).bottleneck.stationId).toBe("syn.slide.st2");
  });

  it("rule v0.2: two tied stations on a stopping chain form the binding set; one relief alone barely helps, both together do", () => {
    const tie = (factors: [string, number][]) => {
      const s = fixtureSim("synthetic_chain_stop");
      for (const [op, f] of factors) s.apply({ type: "setOpTimeFactor", opId: op, factor: f });
      return shiftKpis(s);
    };
    // op2 30 s x 2.2 = 66 s, op3 25 s x 2.64 = 66 s, slot 48 s: both hold the chain at the same rate
    const both = tie([["synthetic.op2", 2.2], ["synthetic.op3", 2.64]]);
    expect(both.bottleneck.kind).toBe("station");
    expect(both.bottleneck.stations).toEqual(["syn.chain.st2", "syn.chain.st3"]);
    expect(both.bottleneck.stations).toContain(both.bottleneck.stationId);
    expect(both.bottleneck.rule.startsWith("v0.2:")).toBe(true);
    // the next resource: station 1 (20 s) is far above; the chain's slot rate (480 min / 48 s = 600) is tighter
    expect(both.bottleneck.nextCapacityPerShift).toBeCloseTo(600, 6);
    const oneRelieved = tie([["synthetic.op2", 1], ["synthetic.op3", 2.64]]).throughput.units;
    const twoRelieved = tie([["synthetic.op2", 1], ["synthetic.op3", 1]]).throughput.units;
    expect(oneRelieved - both.throughput.units).toBeLessThan(0.1 * both.throughput.units);
    expect(twoRelieved - both.throughput.units).toBeGreaterThan(0.25 * both.throughput.units);
    // a single slow station is a set of one, and the set's members never include a starved station
    const one = tie([["synthetic.op2", 2.2]]);
    expect(one.bottleneck.stations).toEqual(["syn.chain.st2"]);
    expect(one.bottleneck.nextCapacityPerShift).toBeGreaterThan(one.throughput.units);
  });

  it("names the chain when every station is starved more than it works", () => {
    const s = fixtureSim("synthetic_chain_stop");
    for (const op of ["synthetic.op1", "synthetic.op2", "synthetic.op3"]) s.apply({ type: "setOpTimeFactor", opId: op, factor: 0.5 });
    const b = shiftKpis(s).bottleneck;
    expect(b.kind).toBe("transport");
    expect(b.transportId).toBe("syn.chain");
    expect(b.stationId).toBeNull();
  });
});

describe("paced chain: incomplete work", () => {
  it("line_stop: the chain stops and waits; nothing is passed on unfinished", () => {
    const s = fixtureSim("synthetic_chain_stop");
    s.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2.2 }); // 66 s per 48 s pitch
    let stops = 0;
    s.on((e) => {
      if (e.type === "transport.state" && e.state === "stopped") stops++;
    });
    const k = shiftKpis(s);
    expect(stops).toBeGreaterThan(0);
    expect(k.incomplete.events).toBeGreaterThan(0);
    expect(k.incomplete.unitsRepaired).toBe(0);
    expect(k.bottleneck.stationId).toBe("syn.chain.st2");
    // capacity of station 2 now limits: about 480*60/66 units at most
    expect(k.throughput.units).toBeLessThanOrEqual(Math.ceil((480 * 60) / (66 * 0.8)));
    expect(ledgerOk(k)).toBe(true);
  });

  it("pass_on: units leave unfinished and are repaired after the line", () => {
    const s = fixtureSim("synthetic_chain_passon");
    s.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2.2 });
    const k = shiftKpis(s);
    expect(k.incomplete.events).toBeGreaterThan(0);
    expect(k.incomplete.unitsRepaired).toBeGreaterThan(0);
    expect(k.stations.find((x) => x.id === "syn.chain.repair")!.utilisation).toBeGreaterThan(0);
    expect(k.throughput.units).toBeGreaterThan(500); // the chain keeps its pace
    expect(ledgerOk(k)).toBe(true);
  });

  it("follow: the worker follows into the tolerance zone before the fallback applies", () => {
    const s = fixtureSim("synthetic_chain_follow");
    s.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2.2 });
    const types = new Set<string>();
    s.on((e) => {
      types.add(e.type);
    });
    shiftKpis(s);
    expect(types.has("op.follow")).toBe(true);
    expect(types.has("op.incomplete")).toBe(true);
  });
});

describe("commands and events", () => {
  it("setBufferCapacity: a larger WIP buffer does not lower throughput", () => {
    const base = shiftKpis(fixtureSim("synthetic_slide")).throughput.units;
    const s = fixtureSim("synthetic_slide");
    s.apply({ type: "setBufferCapacity", bufferId: "syn.wip.23", n: 10 });
    expect(shiftKpis(s).throughput.units).toBeGreaterThanOrEqual(base);
  });

  it("removing every worker from a station stops the line; workers return to the pool", () => {
    const s = fixtureSim("synthetic_slide");
    s.step(3_600_000);
    s.apply({ type: "setWorkers", stationId: "syn.slide.st2", n: 0 });
    s.step(3 * 3_600_000);
    const k = s.kpis({ fromMs: 2 * 3_600_000, toMs: 3 * 3_600_000 });
    expect(k.throughput.units).toBe(0);
    expect(k.conservation.workers.reserve).toBe(1);
    expect(ledgerOk(k)).toBe(true);
  });

  it("bad commands throw readable errors (segments: sim/test/segments.test.ts)", () => {
    const s = fixtureSim("synthetic_slide");
    expect(() => s.apply({ type: "addSegment", transport: "nope", after: null })).toThrow(/unknown transport/);
    expect(() => s.apply({ type: "removeSegment", id: "x" })).toThrow(/unknown segment/);
    expect(() => s.apply({ type: "setWorkers", stationId: "nope", n: 1 })).toThrow(/unknown station/);
  });

  it("event stream: ordered, complete, consistent with the KPIs", () => {
    const s = fixtureSim("synthetic_slide");
    const ev: SimEvent[] = [];
    s.on((e) => {
      ev.push(e);
    });
    s.step(s.shiftMs);
    for (let i = 1; i < ev.length; i++) {
      expect(ev[i].seq).toBeGreaterThan(ev[i - 1].seq);
      expect(ev[i].t).toBeGreaterThanOrEqual(ev[i - 1].t);
    }
    const k = s.kpis();
    expect(ev.filter((e) => e.type === "unit.completed").length).toBe(k.conservation.unitsCompleted);
    expect(ev.filter((e) => e.type === "unit.created").length).toBe(k.conservation.unitsCreated);
    const types = new Set(ev.map((e) => e.type));
    for (const t of ["shift.start", "unit.boundary.start", "unit.boundary.end", "unit.move", "op.start", "op.end", "worker.state", "part.arrive", "part.consume", "buffer.level"]) {
      expect(types.has(t)).toBe(true);
    }
  });

  it("a model compiled once can drive many independent sims", () => {
    const m = fixtureModel("synthetic_bench");
    const a = createSimFromModel(m, { seed: 1 }), b = createSimFromModel(m, { seed: 1 });
    a.step(1_000_000);
    b.step(1_000_000);
    expect(a.stateHash()).toBe(b.stateHash());
  });
});
