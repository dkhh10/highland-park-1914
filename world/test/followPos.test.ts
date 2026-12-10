// D021 / men audit "State B position pops": a State B man's drawn position along the line must
// be continuous: no jump at a pickup or after finishing a unit. Measured on the real sim (seed 1,
// after the warm-up shift), sampled every 50 ms of simulated time.

import { describe, expect, it } from "vitest";
import { createSim, warmupMs, type ViewState } from "../../sim/src/index";
import { loadScenarioFiles } from "../../sim/node/files";
import { followAlong } from "../src/followPos";

function measure(minutes: number) {
  const f = loadScenarioFiles("magneto_B", "sim/scenarios", "sim/params");
  const sim = createSim(f.scenario, f.tables, { seed: 1 });
  const lastEnd: Record<string, { t: number; unit: number }> = {};
  sim.on((e) => {
    if (e.type === "op.end") lastEnd[String(e.station)] = { t: e.t, unit: e.unit as number };
  });
  const warm = warmupMs(sim.shiftMs);
  sim.step(warm);
  const layout = sim.layout();
  const zones = new Map(layout.stations.filter((s) => s.zone).map((s) => [s.id, s.zone!]));
  const prevNew = new Map<string, number>();
  const prevOld = new Map<string, number>();
  let maxNew = 0;
  let maxOld = 0;
  let jumpsOld = 0;
  let jumpsNew = 0;
  const DT = 50;
  for (let T = warm; T <= warm + minutes * 60000; T += DT) {
    sim.step(T);
    const v: ViewState = sim.view();
    const tv = v.transports[0];
    const along = new Map<number, number>();
    for (const u of v.units) if (u.place.kind === "transport") along.set(u.id, u.place.distanceM);
    for (const w of v.workers) {
      const z = w.station ? zones.get(w.station) : undefined;
      if (!z) continue;
      const r = followAlong({ zone: z, T, unit: w.unit, opStartT: w.op?.startT ?? null, unitAlong: (id) => along.get(id) ?? null, speedMps: tv.speedMps ?? 0, lastEnd: lastEnd[w.station!] ?? null });
      // The rule before D021 (world.ts): zone centre while not with a unit, the unit's along when with one.
      const old = w.unit !== null && along.has(w.unit) ? along.get(w.unit)! : (z.startM + z.endM) / 2;
      const pn = prevNew.get(w.id);
      const po = prevOld.get(w.id);
      if (pn !== undefined) {
        const d = Math.abs(r.along - pn);
        maxNew = Math.max(maxNew, d);
        if (d > 0.2) jumpsNew++;
      }
      if (po !== undefined) {
        const d = Math.abs(old - po);
        maxOld = Math.max(maxOld, d);
        if (d > 0.2) jumpsOld++;
      }
      prevNew.set(w.id, r.along);
      prevOld.set(w.id, old);
    }
  }
  return { maxNewMps: maxNew / (DT / 1000), maxOldM: maxOld, jumpsOld, jumpsNew };
}

describe("followAlong (State B)", () => {
  it("no jump: the drawn position moves at most at a walking pace", () => {
    const r = measure(20);
    // Before: jumps of about a zone half-length at every pickup.
    expect(r.jumpsOld).toBeGreaterThan(100);
    expect(r.maxOldM).toBeGreaterThan(0.4);
    // After: no change over 0.2 m within 50 ms, and the fastest drawn speed is a step (< 1.5 m/s).
    expect(r.jumpsNew).toBe(0);
    expect(r.maxNewMps).toBeLessThan(1.5);
    console.info(`[followPos] 20 min after warm-up, 50 ms sampling: before ${r.jumpsOld} jumps > 0.2 m (max ${r.maxOldM.toFixed(3)} m); after ${r.jumpsNew} jumps, fastest ${r.maxNewMps.toFixed(2)} m/s`);
  }, 120000);
});
