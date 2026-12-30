import type { Beats } from "../beat";
import { join } from "node:path";
import { createSim, warmupMs, type SimEvent } from "../../../../sim/src/index";
import { loadScenarioFiles, SCENARIO_DIR } from "../../../../sim/node/files";
import type { StageFrame, Year } from "../../contract";
import { Director } from "../director";
import { ofRecord } from "../record";
import { freeze, outside, thaw } from "../away";

export function run(year: Year, seconds: number, onFrame: (f: StageFrame, i: number, d: Director) => void, o: { dtMs?: number; viewMs?: number; warm?: number; /** Seconds after the opening state at which it begins. */ start?: number; fitted?: boolean } = {}): Director {
  const f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2"));
  const tables = o.fitted ? f.tables : ofRecord(f.tables); // fitted: only to compare with what was shown before D253
  const sim = createSim(f.scenario, tables, { seed: 1 });
  sim.step((o.warm ?? warmupMs(sim.shiftMs)) + (o.start ?? 0) * 1000);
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
  director: Director;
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
  get origin(): number { return this.t0; }
  private beat: Beats | null = null;
  /** From now on everybody moves on fixed beats (beat.ts), as in YearSim. */
  beats(b: Beats): void { this.beat = b; }
  toBeat(t: number): StageFrame {
    const b = this.beat!, d = Math.max(1e-5, t - this.t); this.t = t;
    return this.director.onBeats(this.t0 + t * 1000, b, (n) => { while (this.t0 + this.viewT * 1000 < n - 0.6) { const v = b.after(this.t0 + this.viewT * 1000, "state"); this.viewT = (v - this.t0) / 1000; this.sim.step(Math.round(v)); this.director.setView(this.sim.view(), this.evs); this.evs = []; } }, 1, false, d);
  }
  /** A pushed car of 1913 on to the door, as YearSim.leave does it in its worker. */
  leave(unit: number): ReturnType<typeof outside> {
    const r = outside(thaw(structuredClone(freeze(this.director))), this.t0 + this.t * 1000, unit, 900, { go: (t) => { if (t > this.sim.now) this.sim.step(Math.round(t)); const events = this.evs; this.evs = []; return { view: this.sim.view(), events }; }, keep: () => { const s = this.sim.snapshot(); return () => { this.sim.restore(s); this.evs = []; }; } });
    r.d.finest = this.director.finest; this.director = r.d; this.t = (r.t - this.t0) / 1000; this.viewT = (this.sim.now - this.t0) / 1000; return r;
  }
  /** Exactly as YearSim.seek does it, to the millisecond: a hair's difference in one step, and a minute later some men walk elsewhere. */
  seekPage(seconds: number, lead: number, every: number): void {
    const end = this.t0 + seconds * 1000, from = end - lead * 1000, d = this.director, fine = d.finest, look = (t: number): void => { this.sim.step(Math.round(t)); const v = this.sim.view(); d.setView(v, this.evs); this.evs = []; this.viewT = (v.t - this.t0) / 1000; };
    this.sim.step(Math.round(from)); this.evs = []; d.reset(); look(from); d.finest = 0; d.frame(from, 1, false, 0);
    for (let t = from; t < end - 1;) { t = Math.min(end, t + every * 1000); if (t > this.t0 + this.viewT * 1000) look(t); d.frame(t, 1, false, 0); }
    d.settle(); d.finest = fine; this.t = seconds; // settled at the end, as the page and the worker do it: without it the men at the trucks went other ways, and later others with them
  }
  /** On to 20 s before, then in small steps; or on to `lead` seconds before, then in steps of `every` seconds. */
  seek(t: number, lead = 20, every = 0): StageFrame {
    if (t - lead > this.t) { this.t = this.viewT = t - lead; this.sim.step(Math.round(this.t0 + this.t * 1000)); this.director.reset(); this.director.setView(this.sim.view(), []); this.evs = []; }
    if (!every) return this.step(t - this.t);
    const fine = this.director.finest; this.director.finest = 0;
    while (this.t < t - every) this.to(this.t + every);
    const f = this.to(t); this.director.finest = fine;
    return f;
  }
}
