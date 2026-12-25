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

/** One year of the plant at whatever speed is asked for, without the page: what core/simhost.ts does through the worker. */
export class Plant {
  t = 0;
  private viewT = -1;
  private evs: SimEvent[] = [];
  private readonly sim; private readonly t0: number;
  readonly director: Director;
  constructor(year: Year) {
    const f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2")), tables = ofRecord(f.tables);
    this.sim = createSim(f.scenario, tables, { seed: 1 });
    this.sim.step(warmupMs(this.sim.shiftMs));
    this.sim.on((e) => this.evs.push(e));
    this.t0 = this.sim.now;
    this.director = new Director(year, this.sim.layout(), tables as never);
    this.director.setView(this.sim.view(), []);
  }
  /** Seconds on, in steps of not more than a tenth. */
  step(dt: number): StageFrame {
    let f: StageFrame;
    for (let left = dt; ;) {
      const d = Math.min(0.1, left);
      left -= d; this.t += d;
      if (this.t > this.viewT) { this.viewT = this.t + 0.05; this.sim.step(Math.round(this.t0 + this.viewT * 1000)); this.director.setView(this.sim.view(), this.evs); this.evs = []; }
      f = this.director.frame(this.t0 + this.t * 1000, 1, false, d);
      if (left < 1e-6) return f;
    }
  }
  /** At once, in one frame, as the page does while time runs fast. */
  to(t: number): StageFrame {
    const d = Math.max(1e-5, t - this.t);
    this.t += d;
    if (this.t > this.viewT) { this.viewT = this.t; this.sim.step(Math.round(this.t0 + this.viewT * 1000)); this.director.setView(this.sim.view(), this.evs); this.evs = []; }
    return this.director.frame(this.t0 + this.t * 1000, 1, false, d);
  }
  /** As the page does it: on to 20 s before, then in small steps. */
  seek(t: number): StageFrame {
    if (t - 20 > this.t) { this.t = this.viewT = t - 20; this.sim.step(Math.round(this.t0 + this.t * 1000)); this.director.reset(); this.director.setView(this.sim.view(), []); this.evs = []; }
    return this.step(t - this.t);
  }
}
