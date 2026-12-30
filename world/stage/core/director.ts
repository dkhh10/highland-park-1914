// One year as the visitor sees it: simulation view in, StageFrame out (contract.ts). Both years
// keep their own director, so a year change is only a change of which one is asked.

import { hyp } from "./hyp";
import type { ManPose, StageEvent, StageFrame, Year } from "../contract";
import type { Beats } from "./beat";
import type { Layout, SimEvent, ViewState } from "../../../sim/src/index";
import { ChoreoA, type ParamLike } from "./choreoA";
import { ChoreoB } from "./choreoB";
import type { Need } from "./need";
import type { Focus } from "./overlay";
import { standAt, standHeading } from "./plan";
import type { Lift } from "./tour";

/** Events that make a sound or a small effect; everything else in the stream is bookkeeping. */
export const STAGE_EVENTS = ["op.start", "op.end", "kit.delivered", "truck.round", "unit.completed", "part.arrive", "transport.state", "gang.move"];

/** Most steps in one picture while time runs fast. Without a limit a slow picture asked for more steps in the next one, and that was slower still: up to 133 ms (D334). Four are what 60 pictures a second ask for at twenty times life. */
const MOST = 4, /** and the longest step (s) */ COARSE = 0.5;
/** ms */
const AFTER_JUMP = 33;
interface Place { x: number; z: number; heading: number; op?: string | null; progress?: number; handling?: ManPose["handling"] }
export class Director {
  readonly choreo: ChoreoA | ChoreoB;
  private pending: SimEvent[] = [];
  private last = -1;
  finished = 0;
  /** Longest step of the choreography (s) while time runs fast (core/ride.ts): men and cars then go their ways as they do at the speed of life; 0: one step a frame. */
  finest = 0;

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
  /** On beats (beat.ts) up to t: `state` brings the simulation up to a step before it is made. The picture lies between the last two steps. */
  onBeats(t: number, b: Beats, state: (t: number) => void, speed: number, paused: boolean, dtWall: number): StageFrame {
    const c = this.choreo; if (this.last < 0) { this.last = t; c.frame(t, 0, true, true); this.was = null; }
    const steps: number[] = []; for (let n = b.after(this.last, "step"); n <= t + 0.01; n = b.after(n, "step")) steps.push(n);
    steps.forEach((n, i) => { state(n); if (i === steps.length - 1) this.was = this.still(); c.frame(n, (n - this.last) / 1000, i >= steps.length - 2, true); this.last = n; });
    const f = this.picture(speed, paused, dtWall, this.heard(speed)), w = this.was; f.t = t; if (!w) return f;
    const next = b.after(this.last, "step"), k = Math.max(0, Math.min(1, (t - this.last) / (next - this.last))), mix = (p: number, q: number) => p + (q - p) * k, turn = (p: number, q: number) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
    const go = <T extends { x: number; z: number; heading: number }>(m: T, o: Place | undefined): T => (!o || hyp(m.x - o.x, m.z - o.z) > 0.9 ? { ...m } : { ...m, x: mix(o.x, m.x), z: mix(o.z, m.z), heading: turn(o.heading, m.heading) });
    f.men = f.men.map((m) => { const o = w.get(m.id), r: ManPose = go(m, o), h = m.handling, g = o?.handling; if (h && g && h.phase === g.phase && h.part === g.part && h.at === g.at && h.u >= g.u) r.handling = { ...h, u: mix(g.u, h.u) }; if (o && m.op === o.op && m.progress >= (o.progress ?? 0) && (o.progress ?? -1) >= 0) r.progress = mix(o.progress!, m.progress); return r; });
    f.trucks = f.trucks.map((m) => go(m, w.get(`truck ${m.id}`))); f.cars = f.cars.map((m) => go(m, w.get(`car ${m.id}`)));
    return f;
  }
  private was: Map<string, Place> | null = null;
  private still(): Map<string, Place> {
    const c = this.choreo, out = new Map<string, Place>(); for (const { pose: m } of c.men) out.set(m.id, { x: m.x, z: m.z, heading: m.heading, op: m.op, progress: m.progress, handling: m.handling && { ...m.handling } });
    for (const q of c.cars) out.set(`car ${q.id}`, { x: q.x, z: q.z, heading: q.heading }); if (c instanceof ChoreoA) for (const q of c.trucks) out.set(`truck ${q.id}`, { x: q.x, z: q.z, heading: q.heading });
    return out;
  }
  reset(): void {
    this.was = null;
    this.choreo.reset();
    this.pending = [];
    this.last = -1;
  }

  /** At the end of a seek, in the worker and on the page alike. */
  settle(): void { if (this.choreo instanceof ChoreoA) this.choreo.settle(); }
  set guest(p: { x: number; z: number; guided?: boolean } | null) { this.choreo.guest = p; }

  /**
   * Whom the drawn lines begin with, as seen from (x, z) looking along (dx, dz): in 1913 the man in view who sets out next for
   * a part, in 1914 the nearest car on a chain.
   */
  focus(x: number, z: number, dx: number, dz: number): Focus | null {
    const c = this.choreo, place = (px: number, pz: number) => { const ax = px - x, az = pz - z, d = hyp(ax, az); return { d, in: (ax * dx + az * dz) / Math.max(d, 0.01) > 0.8 }; };
    if (c instanceof ChoreoB) {
      const n = c.cars.filter((q) => q.stage !== "driven_off" && place(q.x, q.z).in).map((q) => ({ q, d: Math.abs(place(q.x, q.z).d - 6) })).sort((a, b) => a.d - b.d)[0];
      return n ? { one: n.q.id, gang: [] } : null;
    }
    let best: Focus | null = null, least = 1e9;
    for (const f of c.fetching(this.last, 9000)) {
      const p = place(f.x, f.z), cost = Math.abs(p.d - 6) + f.wait / 1000;
      if (p.in && p.d > 3 && p.d < 22 && cost < least) { least = cost; best = { one: f.man, gang: f.gang }; }
    }
    return best;
  }

  /** What stands in front of a car since the last frame (need.ts). */
  about(unit: number, fresh = false): Need | null { return this.last < 0 ? null : this.choreo.about(unit, this.last, fresh); }

  /** 1913: the next motor that men fetch for a car beside the window aisle, null when no such step has begun. */
  lift(): Lift | null {
    if (this.choreo instanceof ChoreoB) return null;
    let best: Lift | null = null;
    for (const f of this.choreo.fetching(this.last, 60_000)) {
      if (f.part !== "motor") continue;
      const s = standAt(f.stand);
      if (s.row === 0 && f.stand > 2 && f.stand < 41 && (!best || f.wait / 1000 < best.wait)) best = { x: s.x, z: s.z, heading: standHeading(0), wait: f.wait / 1000 };
    }
    return best;
  }

  /** One step on a beat, and nothing blended: for the reel (reel.ts), which gives the steps itself. */
  beat(t: number, seen: boolean): void { this.choreo.frame(t, this.last < 0 ? 0 : (t - this.last) / 1000, seen, true); this.last = t; }
  /** As it stands, with what happened since it was asked last. */
  taken(speed: number): StageFrame { return this.picture(speed, false, 0, this.heard(speed)); }
  /** `each`: called after every step of the choreography. */
  frame(t: number, speed: number, paused: boolean, dtWall: number, each?: () => void): StageFrame {
    const c = this.choreo;
    const dt = this.last < 0 ? 0 : Math.max(0, (t - this.last) / 1000);
    // after a jump of the clock men are put in their places; one small step more shows which of these places go along with a car
    if (this.last < 0 || dt > 20) { c.frame(t - AFTER_JUMP, dt); c.frame(t, AFTER_JUMP / 1000); each?.(); } else {
      const n = this.finest > 0 ? Math.max(1, Math.min(MOST, Math.ceil(dt / this.finest - 1e-6)), Math.ceil(dt / COARSE)) : 1;
      for (let i = 1; i <= n; i++) { c.frame(t - (dt * 1000 * (n - i)) / n, dt / n, i === n); each?.(); }
    }
    this.last = t;
    return this.picture(speed, paused, dtWall, this.heard(speed));
  }
  private heard(speed: number): StageEvent[] {
    const events: StageEvent[] = [];
    if (speed <= 20) for (const e of this.pending) {
      const p = this.locate(e);
      if (p) events.push({ t: e.t, type: e.type, op: (e.op as string) ?? null, part: (e.part as string) ?? (e.component as string) ?? null, x: p[0], y: p[1], z: p[2] });
    }
    this.pending = [];
    return events;
  }
  /** As everything stands since the last frame, without moving on. */
  picture(speed = 1, paused = false, dtWall = 0, events: StageEvent[] = []): StageFrame {
    const c = this.choreo, t = this.last;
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
