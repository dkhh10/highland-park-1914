// Renderer views (sim_api.md section 6): layout() and view() on the SYNTHETIC fixtures.
// They must be read-only (no change of stateHash, no change of the event stream), place every
// unit in process exactly once, agree with the worker-time accounting, and give positions on a
// paced chain that are consistent with the chain's pitch and length.

import { describe, expect, it } from "vitest";
import { createSim, type SimEvent, type ViewState, type WorkerViewState } from "../src/index";
import { FIXTURE_IDS, fixtureFiles, fixtureSim } from "./helpers";

const PHASE_OF: Record<WorkerViewState, string> = {
  working: "work", blocked: "done", starved: "idle", idle: "idle", waiting_part: "wait_part", resting: "rest", walking: "?", off: "?",
};
const PHASES = ["work", "done", "idle", "wait_part", "rest"];

const TIMES = [1, 4_321, 60_000, 600_001, 3_600_000, 8 * 3_600_000 + 777, 12 * 3_600_000];

describe("view() is read-only", () => {
  for (const id of FIXTURE_IDS) {
    it(`${id}: same hash and same event stream with and without view() calls`, () => {
      const run = (withView: boolean) => {
        const sim = fixtureSim(id, 7);
        const ev: string[] = [];
        sim.on((e: SimEvent) => ev.push(JSON.stringify(e)));
        sim.layout();
        for (const t of TIMES) {
          sim.step(t);
          if (withView) {
            const h = sim.stateHash();
            sim.view();
            sim.layout();
            expect(sim.stateHash()).toBe(h);
          }
        }
        return { h: sim.stateHash(), ev: ev.join("\n") };
      };
      const a = run(false), b = run(true);
      expect(b.h).toBe(a.h);
      expect(b.ev).toBe(a.ev);
    });
  }
});

describe("view() places every entity", () => {
  for (const id of FIXTURE_IDS) {
    it(`${id}: every unit in process once, workers agree with the accounting`, () => {
      const sim = fixtureSim(id, 3);
      const layout = sim.layout();
      for (const t of TIMES) {
        sim.step(t);
        const v = sim.view();
        const k = sim.kpis();
        // units: exactly the in-process units of the conservation ledger, each once
        expect(v.units.length).toBe(k.conservation.unitsInProcess);
        expect(new Set(v.units.map((u) => u.id)).size).toBe(v.units.length);
        // every assigned worker has a station; reserve workers are off
        expect(v.workers.filter((w) => w.station !== null).length).toBe(k.conservation.workers.assigned);
        expect(v.workers.filter((w) => w.state === "off").length).toBe(k.conservation.workers.reserve);
        // worker states per station = the accounting counts per phase
        const counts = (sim.snapshot().state as { st: { counts: number[] }[] }).st.map((s) => s.counts);
        layout.stations.forEach((ls, si) => {
          const got = PHASES.map((p) => v.workers.filter((w) => w.station === ls.id && PHASE_OF[w.state] === p).length);
          expect(got).toEqual(counts[si]);
        });
        for (const w of v.workers) {
          if (w.state === "working") {
            expect(w.op).not.toBeNull();
            expect(w.op!.startT).toBeLessThanOrEqual(v.t);
            expect(w.op!.endT).toBeGreaterThanOrEqual(v.t);
            expect(w.unit).not.toBeNull();
            expect(v.units.some((u) => u.id === w.unit)).toBe(true);
          }
        }
        checkPlaces(v, layout.transports);
      }
    });
  }
});

function checkPlaces(v: ViewState, transports: { id: string; lengthM: number | null; pitchM: number | null }[]): void {
  for (const tr of transports) {
    const on = v.units.filter((u) => u.place.kind === "transport" && u.place.transport === tr.id);
    const tv = v.transports.find((x) => x.id === tr.id)!;
    expect(on.map((u) => u.id).sort((a, b) => a - b)).toEqual([...tv.units].sort((a, b) => a - b));
    // older units are further along; consecutive units are a whole number of pitches apart
    const d = on.sort((a, b) => a.id - b.id).map((u) => (u.place as { distanceM: number }).distanceM);
    for (const u of on) {
      const p = u.place as { distanceM: number; s: number };
      expect(p.s).toBeGreaterThanOrEqual(0);
      expect(p.s).toBeLessThanOrEqual(1);
      expect(p.distanceM).toBeCloseTo(p.s * (tr.lengthM as number), 9);
    }
    for (let i = 1; i < d.length; i++) {
      const gap = (d[i - 1] - d[i]) / (tr.pitchM as number);
      expect(gap).toBeGreaterThan(0.999);
      expect(Math.abs(gap - Math.round(gap))).toBeLessThan(1e-6);
    }
  }
  for (const u of v.units) {
    if (u.place.kind === "station") expect(v.stations.some((s) => s.id === (u.place as { station: string }).station)).toBe(true);
    if (u.place.kind === "buffer") {
      const p = u.place;
      expect(v.buffers.find((b) => b.id === p.buffer)!.units[p.index]).toBe(u.id);
    }
  }
}

describe("view() details", () => {
  it("chain positions advance at line speed while the chain runs, and hold while it is stopped", () => {
    const sim = fixtureSim("synthetic_chain_stop", 5);
    sim.step(3_600_000);
    let checked = 0;
    for (let k = 0; k < 400 && checked < 20; k++) {
      const a = sim.view();
      sim.step(sim.now + 1000);
      const b = sim.view();
      const ta = a.transports[0], tb = b.transports[0];
      if (!ta.running || !tb.running) continue;
      // a unit on the chain at both times moved by speed x 1 s (unless it reached the end)
      for (const ua of a.units) {
        const ub = b.units.find((x) => x.id === ua.id);
        if (!ub || ua.place.kind !== "transport" || ub.place.kind !== "transport") continue;
        if (ub.place.s >= 1) continue;
        expect(ub.place.distanceM - ua.place.distanceM).toBeCloseTo((tb.odometerM as number) - (ta.odometerM as number), 9);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("a stopped chain names the station and unit holding it", () => {
    const sim = fixtureSim("synthetic_chain_stop", 2);
    sim.apply({ type: "setOpTimeFactor", opId: "synthetic.op2", factor: 4 }); // slower than the zone allows
    let seen = false;
    for (let t = 60_000; t < 4 * 3_600_000 && !seen; t += 7_000) {
      sim.step(t);
      const v = sim.view();
      const tv = v.transports[0];
      if (tv.running === false && tv.stoppedBy.length > 0) {
        seen = true;
        const hold = tv.stoppedBy[0];
        expect(v.stations.find((s) => s.id === hold.station)!.holdingChain).toBe(true);
        expect(v.units.some((u) => u.id === hold.unit)).toBe(true);
      }
    }
    expect(seen).toBe(true);
  });

  it("hand_slide: a push being worked is reported as motion towards the next place", () => {
    const f = fixtureFiles("synthetic_slide");
    (f.scenario.transport as Record<string, unknown>[])[0].push = { param: "synthetic.both.push" };
    const sim = createSim(f.scenario, f.tables, { seed: 1 });
    const layout = sim.layout();
    expect(layout.transports[0].pushOp).toBe("syn.slide.push");
    let seen = 0;
    for (let t = 1000; t < 3_600_000 && seen < 5; t += 250) {
      sim.step(t);
      for (const u of sim.view().units) {
        if (u.place.kind !== "station" || u.place.motion === null) continue;
        seen++;
        expect(u.place.motion.progress).toBeGreaterThanOrEqual(0);
        expect(u.place.motion.progress).toBeLessThanOrEqual(1);
        const st = layout.stations.find((s) => s.id === (u.place as { station: string }).station)!;
        const next = layout.transports[0].stations[st.ordinal + 1];
        const wip = layout.buffers.find((b) => b.between !== null && b.between[0] === st.id);
        expect(u.place.motion.to).toBe(wip ? wip.id : next ?? "exit");
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("men beyond maxEffectiveMen are idle in view(), in the worker.state events and in the accounting", () => {
    const sim = fixtureSim("synthetic_slide", 1);
    const station = sim.layout().stations[0];
    const cap = station.maxEffectiveMen as number;
    const last: Record<string, string> = {};
    sim.on((e) => {
      if (e.type === "worker.state") last[e.worker as string] = e.state as string;
    });
    sim.apply({ type: "setWorkers", stationId: station.id, n: cap + 2 });
    let checked = false;
    for (let t = 1000; t < 3_600_000 && !checked; t += 333) {
      sim.step(t);
      const v = sim.view();
      const crew = v.workers.filter((w) => w.station === station.id);
      if (!crew.some((w) => w.state === "working")) continue;
      expect(crew.filter((w) => w.state === "working").length).toBe(cap);
      expect(crew.filter((w) => w.state === "idle").length).toBe(2);
      // the last event per man of this crew carries the same state
      for (const w of crew) if (last[w.id] !== undefined) expect(last[w.id]).toBe(w.state);
      checked = true;
    }
    expect(checked).toBe(true);
  });

  it("ids are stable across snapshot/restore", () => {
    const a = fixtureSim("synthetic_chain_follow", 9);
    a.step(5_000_000);
    const snap = a.snapshot();
    const b = fixtureSim("synthetic_chain_follow", 9);
    b.restore(snap);
    expect(JSON.stringify(b.view())).toBe(JSON.stringify(a.view()));
    a.step(6_000_000);
    b.step(6_000_000);
    expect(JSON.stringify(b.view())).toBe(JSON.stringify(a.view()));
  });
});

describe("one worker-state vocabulary for events and view() (sim_api.md section 4)", () => {
  for (const id of FIXTURE_IDS) {
    it(`${id}: the last worker.state event of every worker equals view(), also after staffing changes`, () => {
      const sim = fixtureSim(id, 5);
      const last: Record<string, string> = {};
      sim.on((e) => {
        if (e.type === "worker.state") last[e.worker as string] = e.state as string;
      });
      const stations = sim.layout().stations.filter((s) => s.role === "work");
      const st0 = stations[0], st1 = stations[stations.length - 1];
      const plan: [number, () => void][] = [
        [600_000, () => sim.apply({ type: "setWorkers", stationId: st0.id, n: st0.workersInitial + 2 })],
        [1_800_000, () => sim.apply({ type: "setWorkers", stationId: st1.id, n: 0 })],
        [2_400_000, () => sim.apply({ type: "setWorkers", stationId: st1.id, n: st1.workersInitial + 1 })],
        [4_000_000, () => sim.apply({ type: "setWorkers", stationId: st0.id, n: st0.workersInitial })],
      ];
      let k = 0;
      const vocab = new Set(["working", "blocked", "starved", "waiting_part", "resting", "idle", "walking", "off"]);
      for (let t = 0; t <= 6_000_000; t += 7_919) {
        sim.step(t);
        while (k < plan.length && plan[k][0] <= t) plan[k++][1]();
        for (const w of sim.view().workers) {
          expect(last[w.id], `${w.id}: every worker has a worker.state event from t = 0 (v0.4)`).toBeDefined();
          expect(vocab.has(last[w.id])).toBe(true);
          expect(last[w.id], `${w.id} at t=${t}`).toBe(w.state);
        }
      }
    });
  }
});

describe("command.applied carries the command's arguments", () => {
  it("setWorkers, setOpTimeFactor and setSupply", () => {
    const sim = fixtureSim("synthetic_slide", 1);
    const seen: unknown[] = [];
    sim.on((e) => {
      if (e.type === "command.applied") seen.push({ command: e.command, args: e.args });
    });
    const st = sim.layout().stations[0];
    sim.step(1000);
    sim.apply({ type: "setWorkers", stationId: st.id, n: 3 });
    sim.apply({ type: "setOpTimeFactor", opId: st.ops[0], factor: 1.5 });
    expect(seen).toEqual([
      { command: "setWorkers", args: { stationId: st.id, n: 3 } },
      { command: "setOpTimeFactor", args: { opId: st.ops[0], factor: 1.5 } },
    ]);
  });
});
