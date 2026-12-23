import { join } from "node:path";
import { createSim, warmupMs, type SimEvent } from "../../../../sim/src/index";
import { loadScenarioFiles, SCENARIO_DIR } from "../../../../sim/node/files";
import type { StageFrame, Year } from "../../contract";
import { Director } from "../director";
import { ofRecord } from "../record";

export function run(year: Year, seconds: number, onFrame: (f: StageFrame, i: number, d: Director) => void, o: { dtMs?: number; viewMs?: number; warm?: number; fitted?: boolean } = {}): Director {
  const f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2"));
  const tables = o.fitted ? f.tables : ofRecord(f.tables); // fitted: only to compare with what was shown before D253
  const sim = createSim(f.scenario, tables, { seed: 1 });
  sim.step(o.warm ?? warmupMs(sim.shiftMs));
  const d = new Director(year, sim.layout(), tables as never);
  let evs: SimEvent[] = [];
  sim.on((e) => evs.push(e));
  d.setView(sim.view(), []);
  const dt = o.dtMs ?? 33, every = o.viewMs ?? 99, t0 = sim.now;
  let nextView = 0;
  for (let i = 0; i * dt < seconds * 1000; i++) {
    const t = t0 + i * dt;
    if (i * dt >= nextView) {
      sim.step(t);
      d.setView(sim.view(), evs);
      evs = [];
      nextView += every;
    }
    onFrame(d.frame(t, 1, false, dt / 1000), i, d);
  }
  return d;
}
