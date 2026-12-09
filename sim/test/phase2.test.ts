// Phase 2 engine features on the SYNTHETIC fixtures: explicit team divisor cap, push time on a
// hand slide, contiguous chain zones, chain stop/follow accounting, log retention, and the
// "fitted" kind restriction.

import { describe, expect, it } from "vitest";
import { compileScenario, createSimFromModel, indexTables, LoadError, type ParamTable, type SimEvent } from "../src/index";
import { fixtureFiles, fixtureModel, rawFixtureTable } from "./helpers";

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

describe("team divisor cap (maxEffectiveMen)", () => {
  function firstOpDuration(maxMen: number, men: number): { dur: number; util: number } {
    const m = clone(fixtureModel("synthetic_slide"));
    for (const s of m.stations) s.maxMen = maxMen;
    const sim = createSimFromModel(m, { seed: 3 });
    sim.apply({ type: "setWorkers", stationId: "syn.slide.st1", n: men });
    let dur = -1;
    sim.on((e: SimEvent) => {
      if (dur < 0 && e.type === "op.start" && e.station === "syn.slide.st1") dur = (e.endsAt as number) - e.t;
    });
    sim.step(3_600_000);
    const st = sim.kpis().stations.find((s) => s.id === "syn.slide.st1")!;
    return { dur, util: st.utilisation };
  }
  it("men beyond the cap add no speed and are counted idle", () => {
    const one = firstOpDuration(1, 1);
    const twoCapped = firstOpDuration(1, 2);
    const twoFree = firstOpDuration(3, 2);
    expect(twoCapped.dur).toBe(one.dur);
    expect(Math.abs(twoFree.dur - one.dur / 2)).toBeLessThanOrEqual(1);
    expect(twoCapped.util).toBeLessThanOrEqual(0.5 + 1e-9); // the second man never works
    expect(twoFree.util).toBeGreaterThan(0);
  });
  it("a team station without a cap on the station or its line does not load", () => {
    const f = fixtureFiles("synthetic_slide");
    const scn = clone(f.scenario) as Record<string, unknown>;
    delete (scn.transport as Record<string, unknown>[])[0].maxEffectiveMen;
    expect(() => compileScenario(scn, f.tables)).toThrow(/needs maxEffectiveMen/);
  });
});

describe("hand_slide push time", () => {
  const f = fixtureFiles("synthetic_slide");
  const scn = clone(f.scenario) as Record<string, unknown>;
  (scn.transport as Record<string, unknown>[])[0].push = { param: "synthetic.both.push" };
  const m = compileScenario(scn, f.tables);
  it("is an operation after every station but the last", () => {
    const t = m.transports[0];
    expect(t.pushOp).toBe("syn.slide.push");
    expect(m.ops["syn.slide.push"].baseS).toBe(2);
    expect(t.stations.map((si) => m.stations[si].ops.at(-1))).toEqual(["syn.slide.push", "syn.slide.push", "synthetic.op3"]);
  });
  it("is worked time: the unit moves on only after the push", () => {
    const sim = createSimFromModel(m, { seed: 1 });
    const ev: SimEvent[] = [];
    sim.on((e) => ev.push(e));
    sim.step(600_000);
    const push = ev.find((e) => e.type === "op.start" && e.op === "syn.slide.push" && e.station === "syn.slide.st1")!;
    const move = ev.find((e) => e.type === "unit.move" && e.unit === push.unit && e.from === "syn.slide.st1")!;
    expect(move.t).toBeGreaterThanOrEqual(push.endsAt as number);
  });
  it("push is refused on other line kinds", () => {
    const g = fixtureFiles("synthetic_chain_stop");
    const s2 = clone(g.scenario) as Record<string, unknown>;
    (s2.transport as Record<string, unknown>[])[0].push = { param: "synthetic.both.push" };
    expect(() => compileScenario(s2, g.tables)).toThrow(/push: only for hand_slide/);
  });
});

describe("paced_chain zones layout", () => {
  const g = fixtureFiles("synthetic_chain_stop");
  function zoned(keepAt: boolean) {
    const s = clone(g.scenario) as Record<string, unknown>;
    (s.transport as Record<string, unknown>[])[0].zones = { start: { param: "synthetic.both.chain.at1" }, length: { param: "synthetic.both.chain.zone" } };
    if (!keepAt) for (const st of s.stations as Record<string, Record<string, unknown>>[]) st.position = { line: "syn.chain" };
    return s;
  }
  it("places the stations contiguously in listed order", () => {
    const m = compileScenario(zoned(false), g.tables);
    const z = 48 * 0.0254;
    m.transports[0].stations.forEach((si, k) => {
      expect(m.stations[si].atM).toBeCloseTo(k * z, 12);
      expect(m.stations[si].zoneM).toBeCloseTo(z, 12);
    });
  });
  it("refuses stations that also give at/zone", () => {
    expect(() => compileScenario(zoned(true), g.tables)).toThrow(/set by the line's "zones" layout/);
  });
});

describe("chain stop and follow accounting (KpiReport.transports)", () => {
  it("line_stop: stops counted, stopped share equals the transport.state event integral", () => {
    const sim = createSimFromModel(fixtureModel("synthetic_chain_stop"), { seed: 2 });
    sim.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2 }); // slower than one pitch: forces stops
    const ev: SimEvent[] = [];
    sim.on((e) => {
      if (e.type === "transport.state") ev.push(e);
    });
    sim.step(2 * sim.shiftMs);
    const from = sim.shiftMs, to = 2 * sim.shiftMs;
    const k = sim.kpis({ fromMs: from, toMs: to });
    const tk = k.transports[0];
    let stopped = 0, stops = 0, state = "running", since = 0;
    for (const e of ev) {
      if (state === "stopped") stopped += Math.max(0, Math.min(e.t, to) - Math.max(since, from));
      if (e.state === "stopped" && state === "running" && e.t >= from && e.t < to) stops++;
      state = e.state as string;
      since = e.t;
    }
    if (state === "stopped") stopped += Math.max(0, to - Math.max(since, from));
    expect(tk.stops).toBeGreaterThan(0);
    expect(tk.stops).toBe(stops);
    expect(tk.stoppedShare).toBeCloseTo(stopped / (to - from), 9);
    expect(tk.incompletes).toBeGreaterThanOrEqual(tk.stops);
  });
  it("follow: follow events are counted in the window", () => {
    const sim = createSimFromModel(fixtureModel("synthetic_chain_follow"), { seed: 2 });
    sim.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 2 });
    let follows = 0;
    sim.on((e) => {
      if (e.type === "op.follow" && e.t >= sim.shiftMs) follows++;
    });
    sim.step(2 * sim.shiftMs);
    expect(follows).toBeGreaterThan(0);
    expect(sim.kpis({ fromMs: sim.shiftMs, toMs: 2 * sim.shiftMs }).transports[0].follows).toBe(follows);
  });
});

describe("log retention option (logRetainMs)", () => {
  for (const id of ["synthetic_slide", "synthetic_chain_stop"]) {
    it(`${id}: KPIs inside the retained span are identical; older spans are refused; logs stay bounded`, () => {
      const m = fixtureModel(id);
      const full = createSimFromModel(m, { seed: 5 });
      const ring = createSimFromModel(m, { seed: 5, logRetainMs: m.shiftMs });
      const end = 6 * m.shiftMs;
      full.step(end);
      ring.step(end);
      const win = { fromMs: end - m.shiftMs, toMs: end };
      expect(JSON.stringify(ring.kpis(win))).toBe(JSON.stringify(full.kpis(win)));
      expect(() => ring.kpis({ fromMs: 1, toMs: end })).toThrow(/retained log history/);
      // since start is always exact (cumulative logs; unit records are kept)
      expect(JSON.stringify(ring.kpis())).toBe(JSON.stringify(full.kpis()));
      const len = (sim: typeof full) => JSON.stringify((sim.snapshot().state as { st: { log: number[] }[] }).st.map((s) => s.log.length));
      expect(len(ring) < len(full) || JSON.stringify(ring.snapshot()).length < JSON.stringify(full.snapshot()).length).toBe(true);
    });
  }
  it("bounds snapshot growth over a long live session: only unit records grow (frontend report, v0.4)", () => {
    for (const id of ["synthetic_slide", "synthetic_chain_stop"]) {
      const m = fixtureModel(id);
      const ring = createSimFromModel(m, { seed: 5, logRetainMs: 2 * 3_600_000 });
      const sizes = (t: number) => {
        ring.step(t);
        const st = ring.snapshot().state as Record<string, unknown>;
        const units = JSON.stringify(st.units).length;
        return { rest: JSON.stringify(st).length - units, units };
      };
      const a = sizes(4 * m.shiftMs), b = sizes(12 * m.shiftMs);
      expect(b.rest, id).toBeLessThan(1.2 * a.rest);
      expect(b.units, id).toBeLessThan(4 * a.units); // about linear in units made (3x the time)
    }
  });
  it("rejects a bad option", () => {
    expect(() => createSimFromModel(fixtureModel("synthetic_slide"), { seed: 1, logRetainMs: -1 })).toThrow();
  });
});

describe('kind "fitted" (schema v0.2, D007 d)', () => {
  it("is accepted only in the worker table", () => {
    const t = rawFixtureTable();
    const bad: ParamTable = { ...t, params: [{ ...t.params[0], kind: "fitted", source: "CAL-99" }, ...t.params.slice(1)] };
    expect(indexTables([bad]).errors.join("\n")).toMatch(/allowed only in the worker table/);
    const good: ParamTable = { schema: "params/0.2", line: "worker", state: "both", params: [{ id: "w.x", value: 1, unit: "factor", kind: "fitted", source: "CAL-99" }], file: "w.json" };
    expect(indexTables([good]).errors).toEqual([]);
  });
  it("a scenario does not load with an unknown kind", () => {
    const f = fixtureFiles("synthetic_bench");
    const tables = f.tables.map((t) => ({ ...t, params: t.params.map((p, i) => (i === 0 ? { ...p, kind: "guess" as never } : p)) }));
    expect(() => compileScenario(f.scenario, tables)).toThrow(LoadError);
  });
});
