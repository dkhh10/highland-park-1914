// One year as the visitor sees it: simulation view in, StageFrame out (contract.ts). Both years
// keep their own director, so a year change is only a change of which one is asked.

import type { StageEvent, StageFrame, Year } from "../contract";
import type { Layout, SimEvent, ViewState } from "../../../sim/src/index";
import { ChoreoA, type ParamLike } from "./choreoA";
import { ChoreoB } from "./choreoB";

/** Events that make a sound or a small effect; everything else in the stream is bookkeeping. */
export const STAGE_EVENTS = ["op.start", "op.end", "kit.delivered", "truck.round", "unit.completed", "part.arrive", "transport.state", "gang.move"];

export class Director {
  readonly choreo: ChoreoA | ChoreoB;
  private pending: SimEvent[] = [];
  private last = -1;
  finished = 0;

  constructor(readonly year: Year, layout: Layout, params: ParamLike[]) {
    this.choreo = year === "1913" ? new ChoreoA(layout, params) : new ChoreoB(layout);
  }

  setView(v: ViewState, events: readonly SimEvent[]): void {
    this.choreo.events(events);
    this.choreo.setView(v);
    for (const e of events) {
      if (e.type === "unit.completed") this.finished++;
      if (this.pending.length < 400 && STAGE_EVENTS.includes(e.type)) this.pending.push(e);
    }
  }
  reset(): void {
    this.choreo.reset();
    this.pending = [];
    this.last = -1;
  }

  set guest(p: { x: number; z: number } | null) { if (this.choreo instanceof ChoreoA) this.choreo.guest = p; }

  frame(t: number, speed: number, paused: boolean, dtWall: number): StageFrame {
    const c = this.choreo;
    const dt = this.last < 0 ? 0 : Math.max(0, (t - this.last) / 1000);
    this.last = t;
    c.frame(t, dt);
    const events: StageEvent[] = [];
    if (speed <= 20) for (const e of this.pending) {
      const p = this.locate(e);
      if (p) events.push({ t: e.t, type: e.type, op: (e.op as string) ?? null, part: (e.part as string) ?? (e.component as string) ?? null, x: p[0], y: p[1], z: p[2] });
    }
    this.pending = [];
    return {
      year: this.year, t, speed, paused, dt: dtWall,
      men: c.men.map((a) => a.pose), cars: c.cars, trucks: c instanceof ChoreoA ? c.trucks : [], piles: c.piles,
      chains: c instanceof ChoreoB ? c.chains : [], events, finished: this.finished,
    };
  }

  private locate(e: SimEvent): [number, number, number] | null {
    const w = (e.workers as string[] | undefined)?.[0];
    if (w) {
      const a = this.choreo.agents.get(w);
      if (a) return [a.x, 1, a.z];
    }
    if (e.unit !== undefined) {
      const c = this.choreo.cars.find((q) => q.id === e.unit);
      if (c) return [c.x, c.y + 0.6, c.z];
    }
    if (e.at !== undefined || e.location !== undefined) {
      const p = this.choreo.piles.find((q) => q.id === e.at || q.id === `kit.${String(e.location)}.${String(e.component)}`);
      if (p) return [p.x, 0.4, p.z];
    }
    return null;
  }
}
