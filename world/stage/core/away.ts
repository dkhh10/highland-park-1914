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

export interface SeekAway { stage: "seek"; id: number; year: Year; origin: number; seconds: number; lead: number; step: number; /** Trucks go on being counted from here. */ trucks: number }
export type Sought = { stage: "sought"; id: number; t: number; viewT: number; state: Frozen } | { stage: "sought"; id: number; error: string };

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
    try { r = this.seek(m); } catch (e) { r = { stage: "sought", id: m.id, error: (e as Error).message }; }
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
  private seek(m: SeekAway): Sought {
    const step = (t: number) => this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true });
    const now = this.ask<{ view: ViewState }>({ op: "view" }).result.view.t, end = m.origin + m.seconds * 1000, from = Math.max(m.origin, now, end - m.lead * 1000);
    if (end < now) throw new Error("the plant is past that moment");
    const d = new Director(m.year, this.ask<{ layout: Layout }>({ op: "layout" }).result.layout, this.params); if (d.choreo instanceof ChoreoA) d.choreo.truckNo = m.trucks;
    let v = step(from).result.view; d.setView(v, []);
    d.frame(from, 1, false, 0);
    for (let t = from; t < end - 1;) {
      t = Math.min(end, t + m.step * 1000);
      if (t > v.t || v.t === m.origin) { const r = step(Math.max(t, v.t)); v = r.result.view; d.setView(v, r.events); }
      d.frame(t, 1, false, 0);
    }
    return { stage: "sought", id: m.id, t: end, viewT: v.t, state: freeze(d) };
  }
}
