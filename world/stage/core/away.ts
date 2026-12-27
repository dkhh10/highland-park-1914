// A plant is brought to a moment of its shift inside its own worker, choreography and all, and handed over as it stands: the page sets up
// none of its men itself. On the page this took one step of the choreography a picture, some 200 pictures for a scene of the ride, and when
// the scene before was shorter the picture stood still for one to two seconds (tools/stage_live.ts, 26 December).
//
// The state of the choreography is plain data, so it can be copied to the page; only the classes of its objects are lost on the way.

import { SimHost } from "../../../sim/worker/host";
import type { Outgoing, Request } from "../../../sim/worker/protocol";
import type { Layout, SimEvent, ViewState } from "../../../sim/src/index";
import type { Year } from "../contract";
import { Agent } from "./agent";
import { ChoreoA, type ParamLike } from "./choreoA";
import { ChoreoB } from "./choreoB";
import { Director } from "./director";
import { stepOf, type StepKey } from "./need";
import { Track } from "./track";
import { Way } from "./way";
import { WheelCrew } from "./wheels";
import { WheelCrewA } from "./wheelsA";

const CLASSES = [Director, ChoreoA, ChoreoB, Agent, Track, Way, WheelCrew, WheelCrewA] as const;
/** The state, and beside it the objects of each class; in one message the copies stay the same objects. */
export interface Frozen { director: Director; kinds: object[][] }

export function freeze(director: Director): Frozen {
  const kinds: object[][] = CLASSES.map(() => []), seen = new Set<object>(), todo: unknown[] = [director];
  while (todo.length) {
    const o = todo.pop();
    if (typeof o === "function") throw new Error("a function in the state of the choreography cannot be handed over");
    if (typeof o !== "object" || o === null || seen.has(o)) continue;
    seen.add(o);
    const P = Object.getPrototypeOf(o) as object | null;
    if (Array.isArray(o)) { for (const v of o) todo.push(v); continue; }
    if (o instanceof Map) { for (const [k, v] of o) todo.push(k, v); continue; }
    if (o instanceof Set) { for (const v of o) todo.push(v); continue; }
    if (ArrayBuffer.isView(o)) continue;
    if (P !== Object.prototype && P !== null) {
      const k = CLASSES.findIndex((c) => c.prototype === P);
      if (k < 0) throw new Error(`the choreography holds a ${(o as object).constructor?.name}: away.ts does not know it`);
      kinds[k].push(o);
    }
    for (const v of Object.values(o)) todo.push(v);
  }
  return { director, kinds };
}
/** Gives the objects of a copied state their classes back. */
export function thaw(f: Frozen): Director {
  f.kinds.forEach((l, k) => { for (const o of l) Object.setPrototypeOf(o, CLASSES[k].prototype as object); });
  return f.director;
}

export interface SeekAway { stage: "seek"; id: number; year: Year; origin: number; seconds: number; lead: number; step: number; /** Trucks go on being counted from here. */ trucks: number; /** Where the visitor stands: the men keep clear of him. */ guest?: { x: number; z: number; guided?: boolean } | null;
  /** Runs on until a car is `lead` seconds before hands are laid on the same step (need.ts), and not longer than `limit`; `seconds` is then not used. `own`: rather this car. (x, z): rather near here. */
  find?: Wanted }
export interface Wanted { step: StepKey; ahead: number; limit: number; own: number | null; x: number; z: number }
export type Sought = { stage: "sought"; id: number; t: number; viewT: number; state: Frozen; /** The car that was looked for, null when none came. */ unit?: number | null } | { stage: "sought"; id: number; error: string };

/** What runs in the worker (plant.worker.ts): the simulation as in sim/worker/worker.ts, and the seek of YearSim (simhost.ts) without the page. */
export class PlantHost {
  private readonly host: SimHost;
  /** While a seek runs the answers stay here. */
  private kept: Outgoing[] | null = null;
  private params: ParamLike[] = [];
  constructor(private readonly post: (m: Outgoing | Sought) => void) { this.host = new SimHost((m) => { if (this.kept) this.kept.push(m); else post(m); }); }

  handle(m: Request | SeekAway): void {
    if (!("stage" in m)) {
      if (m.op === "load") this.params = m.params as unknown as ParamLike[];
      return this.host.handle(m);
    }
    let r: Sought;
    try { r = m.find ? this.find(m, m.find) : this.seek(m); } catch (e) { r = { stage: "sought", id: m.id, error: (e as Error).message }; }
    this.post(r);
  }
  /** One request to the simulation: its answer, and what happened meanwhile. */
  private ask<T>(body: { op: string; [k: string]: unknown }): { result: T; events: SimEvent[] } {
    this.kept = [];
    try { this.host.handle({ ...body, id: 0 } as unknown as Request); } finally { /* the answer is in it */ }
    const all = this.kept; this.kept = null;
    const a = all[all.length - 1];
    if (a.kind !== "reply" || !a.ok) throw new Error(a.kind === "reply" && !a.ok ? a.error : "no answer from the simulation");
    return { result: a.result as T, events: all.flatMap((q) => (q.kind === "events" ? q.events : [])) };
  }
  /** The car at which a step comes, `ahead` seconds before the men's hands are on it: looked for in states of the plant ten seconds apart, then set up there as in any seek and asked again. */
  private find(m: SeekAway, w: Wanted): Sought {
    const layout = this.ask<{ layout: Layout }>({ op: "layout" }).result.layout; let t = this.ask<{ view: ViewState }>({ op: "view" }).result.view.t, unit: number | null = null, last: Sought | null = null; const end = t + w.limit * 1000;
    for (let n = 0; t < end; t += 10_000, n++) {
      const d = new Director(m.year, layout, this.params); d.setView(this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true }).result.view, []); d.frame(t, 1, false, 0);
      let least = Infinity; unit = null; let wait = 0;
      for (const c of d.choreo.cars) {
        const q = d.about(c.id, true); if (!q || stepOf(q.part) !== w.step) continue;
        const first = q.going && q.op === 3; // the first men of the line of 1914 have their hands on a car as soon as it is there
        if (!first && (q.going || q.soon === null || q.soon < w.ahead + (n || last ? 0 : 1))) continue;
        const cost = q.soon! + 0.6 * Math.hypot(q.x - w.x, q.z - w.z) - (c.id === w.own ? 130 : 0); if (cost < least) { least = cost; unit = c.id; wait = first ? w.ahead : q.soon!; }
      }
      if (unit === null) continue;
      last = this.seek({ ...m, seconds: (t - m.origin) / 1000 + wait - w.ahead, lead: 20 }); if ("error" in last) return last;
      const q = last.state.director.about(unit); if (q && stepOf(q.part) === w.step && (q.going || (q.soon !== null && Math.abs(q.soon - w.ahead) < 4))) return { ...last, unit };
      t = last.t;
    }
    return { ...this.seek({ ...m, seconds: (this.ask<{ view: ViewState }>({ op: "view" }).result.view.t - m.origin) / 1000 + 5 }), unit: null } as Sought;
  }
  private seek(m: SeekAway): Sought {
    const step = (t: number) => this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true });
    const now = this.ask<{ view: ViewState }>({ op: "view" }).result.view.t, end = m.origin + m.seconds * 1000, from = Math.max(m.origin, now, end - m.lead * 1000);
    if (end < now) throw new Error("the plant is past that moment");
    const d = new Director(m.year, this.ask<{ layout: Layout }>({ op: "layout" }).result.layout, this.params); if (d.choreo instanceof ChoreoA) d.choreo.truckNo = m.trucks; d.guest = m.guest ?? null;
    let v = step(from).result.view; d.setView(v, []);
    d.frame(from, 1, false, 0);
    for (let t = from; t < end - 1;) {
      t = Math.min(end, t + m.step * 1000);
      if (t > v.t || v.t === m.origin) { const r = step(Math.max(t, v.t)); v = r.result.view; d.setView(v, r.events); }
      d.frame(t, 1, false, 0);
    }
    d.settle();
    return { stage: "sought", id: m.id, t: end, viewT: v.t, state: freeze(d) };
  }
}
