// A plant is brought to a moment of its shift inside its own worker, choreography and all, and handed over as it stands: the page sets up
// none of its men itself. On the page this took one step of the choreography a picture, some 200 pictures for a scene of the ride, and when
// the scene before was shorter the picture stood still for one to two seconds (tools/stage_live.ts, 26 December).
//
// The state of the choreography is plain data, so it can be copied to the page; only the classes of its objects are lost on the way.

import { hyp } from "./hyp";
import { SimHost } from "../../../sim/worker/host";
import type { Outgoing, Request } from "../../../sim/worker/protocol";
import type { Layout, SimEvent, Snapshot, ViewState } from "../../../sim/src/index";
import type { Year } from "../contract";
import { Agent } from "./agent";
import { ChoreoA, type ParamLike } from "./choreoA";
import { ChoreoB, OFF } from "./choreoB";
import { Director } from "./director";
import { SHADE, stepOf, sunny, unseen, type Need, type StepKey } from "./need";
import { B, HALL } from "./plan";
import { foul } from "./clean";
import { COARSE, DEEP, FINE, LEFT, NEAR_DOOR, OUT, toDoor } from "./out";
import { Filming, type Film, type Plate, type Word } from "./reel";
import { Baked, keyOf, Stands, type Stand } from "./plates";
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

/** So far inside the door the picture goes on (m). Estimate. */
const AT_DOOR = 1.5;
export interface SeekAway { stage: "seek"; id: number; year: Year; origin: number; seconds: number; lead: number; step: number; /** Trucks go on being counted from here. */ trucks: number; /** Where the visitor stands: the men keep clear of him. */ guest?: { x: number; z: number; guided?: boolean } | null;
  /** Runs on until a car is `lead` seconds before hands are laid on the same step (need.ts), and not longer than `limit`; `seconds` is then not used. `own`: rather this car. (x, z): rather near here. */
  find?: Wanted;
  /** Goes on from the plant as it stands on the page, until somebody comes to this finished car to take it out, or until it is at the door when it is already pushed, and not longer than `limit` seconds. Set up anew, a car that has left the chain would be gone. */
  on?: { state: Frozen; t: number; unit: number; limit: number; /** 1913: a car that is pushed, to a moment near the door from which nothing is inside it or its men any more (D305). */ door?: true } }
export interface Wanted { step: StepKey; ahead: number; limit: number; own: number | null; x: number; z: number; /** Only `own`, however long it takes (up to `limit`): he comes back to the car he left (F135). */ only?: boolean }
export type Sought = { stage: "sought"; id: number; t: number; viewT: number; state: Frozen; /** The car that was looked for, null when none came. */ unit?: number | null } | { stage: "sought"; id: number; error: string };

/** A state of the simulation, and what happened on the way to it. */
export interface Past { view: ViewState; events: SimEvent[] }
/** From a pushed car of 1913 on its way to the moment at which it is to be seen again: the way out is played to the street once, and the last NEAR_DOOR metres before the door are begun where nothing is inside the car or its two men from there on; when there is no such moment, where that is so for the
 *  shortest time. `go`: the simulation on to a time. Until 27 December the picture showed all of the aisle, for minutes of the plant with trucks and men in the car (F149). */
export interface Clock { /** The simulation on to a time (ms). */ go(t: number): Past; /** It as it stands now; calling the result puts it back to that. */ keep(): () => void }
export function outside(d0: Director, from: number, unit: number, limit: number, sim: Clock): { d: Director; t: number; /** Seconds of the plant after it with something inside, and the depth of the deepest (m). */ foul: number; deep: number; what: string } {
  let d = d0, t = from; const end = from + limit * 1000, on = (q: Director, step: number): void => { t += step * 1000; const p = sim.go(t); q.setView(p.view, p.events); q.frame(t, 1, false, 0); };
  for (let n = d.about(unit); n && t < end && toDoor(n) > NEAR_DOOR; n = d.about(unit)) on(d, COARSE);
  const copy = structuredClone(freeze(d)), back = sim.keep(), start = t, looks: { t: number; deep: number; what: string; left: number }[] = [];
  for (let n = d.about(unit); n && t < end && n.x < HALL.door.x + OUT; n = d.about(unit)) { looks.push({ t, left: HALL.door.x - n.x, ...foul(d.picture(), unit) }); on(d, FINE); }
  let best = 0, least = Infinity, sum = 0; for (let i = looks.length - 1; i >= 0; i--) { if (looks[i].deep > DEEP) sum++; if (looks[i].left >= LEFT && sum <= least) { least = sum; best = i; } }
  back(); d = thaw(copy); t = start; const to = looks[best]?.t ?? start; while (t < to - 1) on(d, FINE);
  const rest = looks.slice(best).reduce((a, q) => (q.deep > a.deep ? q : a), { t: 0, deep: -Infinity, what: "", left: 0 }); return { d, t, foul: least === Infinity ? 0 : least * FINE, deep: rest.deep, what: rest.what };
}

/** So many states of the plant, ten seconds apart, are looked through for a car in the light before another one is taken. Estimate. */
const PASSES = 12;
/** The steps in the order in which a car of each year gets them. */
const ORDER: Record<Year, readonly StepKey[]> = { "1913": ["axles", "wheels", "motor", "dash", "tank", "muffler", "radiator", "small", "water", "out"], "1914": ["axles", "tank", "motor", "dash", "muffler", "wheels", "radiator", "water", "out"] };
/** Has a car that stands before step `a` got step `b` already? */
export const later = (y: Year, a: StepKey, b: StepKey): boolean => ORDER[y].indexOf(a) > ORDER[y].indexOf(b);
/** Whoever takes a finished car out is so near that he is seen coming (m), or has his hands on it. */
const COMES = 4.5;
export function takenSoon(n: Need, d: Pick<Director, "choreo">): boolean { return n.part === "out" && (n.out === "hands" || n.out === "rolls" || n.out === "parked" || n.year === "1914" && n.out === "pushed" || (n.out === "comes" && !(n.year === "1914" && n.z - (B.southZ - B.chainEndM) > OFF) && n.fit.length > 0 && n.fit.every((m) => { const a = d.choreo.agents.get(m); return !!a && hyp(a.x - n.x, a.z - n.z) < COMES; }))); }

/** Where the plates of the story come from: read from the file, or played here. */
export interface From { stage: "from"; file: boolean }
/** So long the free walk waits for the state that is still on its way (ms). A choice. */
const PATIENCE = 2000;
/** What runs in the worker (plant.worker.ts): the simulation as in sim/worker/worker.ts, and the seek of YearSim (simhost.ts) without the page. */
export class PlantHost {
  private readonly host: SimHost;
  /** While a seek runs the answers stay here. */
  private kept: Outgoing[] | null = null;
  private params: ParamLike[] = [];
  constructor(private readonly post: (m: Outgoing | Sought | Plate | From) => void, /** Lets the messages in that have come meanwhile. */ private readonly rest: (f: () => void) => void = (f) => setTimeout(f, 0)) { this.host = new SimHost((m) => { if (this.kept) this.kept.push(m); else post(m); }); }

  /** The choreography as the last seek left it: the reel goes on from there. */
  private stands: { d: Director; t: number; viewT: number } | null = null; filming: Filming | Baked | null = null; private rolls = false;
  /** How the plant was last brought to a moment: the plates hang on it (plates.ts, keyOf). */
  private brought: readonly unknown[] = []; key = "";
  /** The files of the story, on their way; and the film that waits for them. The second of the story told last. */
  private files: { plates: Promise<Uint8Array | null>; states: Promise<Uint8Array | null>; stands?: Promise<Stands | null> } | null = null; private opening: Promise<void> | null = null; private second = 0;
  private read(m: { plates: string; states: string }): void {
    const get = async (url: string) => { const r = await fetch(url); return r.ok && !/html/.test(r.headers.get("content-type") ?? "") /* a server that answers everything with its page */ ? new Uint8Array(await r.arrayBuffer()) : null; }, plates = get(m.plates).catch(() => null);
    this.files = { plates, states: plates.then((p) => p && get(m.states)).catch(() => null) }; // the states are for the end: they come after
  }
  /** Reads the plates from the file; when there is none, or it is of another story, plays them. */
  private async open(m: Film): Promise<void> { const file = await this.files!.plates; let b: Baked | null = null; try { b = file && Baked.open(file, this.key, m, () => this.film()); } catch (e) { console.warn(e); } if (!b) { this.files = null; this.play(m); } else { this.files!.stands = this.files!.states.then((s) => s && Stands.open(s, this.key)).catch(() => null); this.filming = b; b.told(this.second); this.film(); } this.post({ stage: "from", file: !!b }); }
  private play(m: Film): void { const s = this.stands, f = (this.filming = s && new Filming(m, s.d, s.t, s.viewT, (t) => { const r = this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true }); return { view: r.result.view, events: r.events }; })); f?.told(this.second); this.film(); }
  /** The page wants the plant as it stands. After a film from the file: the state that lies beside it; if that has not come, the plant is brought there anew, and the men stand a little otherwise. */
  private async cut(id: number): Promise<void> {
    await this.opening; const f = this.filming, o = this.ordered; this.filming = null; let r: Sought;
    try {
      if (f instanceof Baked && o) {
        const at: Stand | null = await Promise.race([this.files!.stands!.then((s) => s && s.at(this.second)), new Promise<null>((ok) => setTimeout(ok, PATIENCE, null))]).catch(() => null);
        if (at) { this.ask({ op: "restore", snapshot: at.snapshot }); r = { stage: "sought", id, t: at.t, viewT: at.viewT, state: at.state as Frozen }; }
        else { let k = 0; while (k < o.t.length - 1 && o.told[k + 1] <= this.second) k++; const origin = this.sought!.origin; r = this.seek({ ...this.sought!, id, seconds: (Math.max(o.t[k], this.now) - origin) / 1000, lead: 8 }); }
      } else r = f instanceof Filming ? { stage: "sought", id, t: f.t, viewT: f.viewT, state: freeze(f.director) } : { stage: "sought", id, error: "nothing was filmed" };
    } catch (e) { r = { stage: "sought", id, error: (e as Error).message }; }
    this.stands = null; this.post(r);
  }
  /** For tools/stage_bake.ts: what cut() hands over, without ending the film. */
  stand(f: Filming): Stand { return { t: f.t, viewT: f.viewT, state: freeze(f.director), snapshot: this.ask<{ snapshot: Snapshot }>({ op: "snapshot" }).result.snapshot }; }
  /** How the plant was brought to the beginning of the film, for the head of the file. */ get how(): readonly unknown[] { return this.brought; }
  private ordered: Film | null = null; private sought: SeekAway | null = null;
  private film(): void {
    if (this.rolls) return; this.rolls = true;
    const on = (): void => { let f = this.filming; for (const t0 = performance.now(); f && !f.idle && performance.now() - t0 < 20; ) { const p = f.next(); if (p) this.post(p); } f = this.filming; this.rolls = !!f && !f.idle; if (this.rolls) this.rest(on); }; on();
  }
  handle(m: Request | SeekAway | Film | Word): void {
    if ("stage" in m && m.stage !== "seek") {
      if (m.stage === "files") return this.read(m);
      if (m.stage === "told") { this.second = m.second; this.filming?.told(m.second); return this.film(); }
      if (m.stage === "reel") { this.ordered = m; this.second = m.told[0]; this.key = keyOf(m, this.brought); if (this.files) this.opening = this.open(m); else this.play(m); return; }
      return void this.cut(m.id);
    }
    if (!("stage" in m)) {
      if (m.op === "load") this.params = m.params as unknown as ParamLike[];
      return this.host.handle(m);
    }
    let r: Sought;
    try { r = m.on ? this.goOn(m, m.on) : m.find ? (m.find.step === "out" ? this.findOut(m, m.find) : this.find(m, m.find)) : this.seek(m); } catch (e) { r = { stage: "sought", id: m.id, error: (e as Error).message }; }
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
      const d = this.look(m, layout, t);
      let least = Infinity; unit = null; let wait = 0, lit = false;
      if (w.only) { const q = w.own === null ? null : d.about(w.own, true); if (!q || later(m.year, stepOf(q.part), w.step)) return this.asItIs(m, t, q ? w.own : null); } // farther than that already, or gone
      for (const c of d.choreo.cars) {
        if (w.only && c.id !== w.own) continue; const q = d.about(c.id, true); if (!q || stepOf(q.part) !== w.step) continue;
        if (w.only && q.finish) return { ...this.seek({ ...m, seconds: (t - m.origin) / 1000 + 1 }), unit: c.id } as Sought; /* his own car, and its last men are at it: until 27 December it was passed over, and ten seconds later it had left the stand (F135) */ if (q.finish) continue; const first = q.year === "1914" && q.part === "axles" && q.soon === 0; // the first men of the line of 1914 have their hands on a car as soon as it is there
        if (w.only && (q.going || q.soon === 0)) return { ...this.seek({ ...m, seconds: (t - m.origin) / 1000 + 1 }), unit: c.id } as Sought; // his own car, and hands are on the part
        if (!first && (q.going || q.soon === null || q.soon < w.ahead + (n || last ? 0 : 1))) continue;
        const cost = q.soon! + 0.6 * hyp(q.x - w.x, q.z - w.z) - (c.id === w.own ? 130 : 0) + (unseen(q) ? 60 : 0) + (sunny(m.year, q.x) ? 0 : SHADE); if (cost < least) { least = cost; unit = c.id; lit = sunny(m.year, q.x); wait = first ? w.ahead : q.soon!; }
      }
      if (unit === null || (!lit && !w.only && n < PASSES)) continue;
      last = this.seek({ ...m, seconds: (t - m.origin) / 1000 + wait - w.ahead, lead: 20 }); if ("error" in last) return last;
      const q = last.state.director.about(unit); if (q && stepOf(q.part) === w.step && (q.going || q.soon === 0 || (q.soon !== null && Math.abs(q.soon - w.ahead) < 4))) return { ...last, unit };
      t = last.t;
    }
    return this.asItIs(m, this.ask<{ view: ViewState }>({ op: "view" }).result.view.t, w.only ? w.own : null);
  }
  /** The plant a few seconds on, with this car as it then stands. */
  private asItIs(m: SeekAway, t: number, unit: number | null): Sought { const r = this.seek({ ...m, seconds: (t - m.origin) / 1000 + 5 }); return "error" in r ? r : { ...r, unit: unit !== null && r.state.director.about(unit) ? unit : null }; }
  /** A finished car as it is taken out: two men come to push it in 1913, its driver comes in 1914. The one car is followed all the way by one choreography, for off the stand or the chain it is no longer in the simulation. */
  private findOut(m: SeekAway, w: Wanted): Sought {
    const layout = this.ask<{ layout: Layout }>({ op: "layout" }).result.layout, end = this.now + w.limit * 1000;
    for (let t = this.now; t < end; t = this.now + 10_000) {
      const l = this.look(m, layout, t); let least = Infinity, unit: number | null = null;
      for (const c of l.choreo.cars) {
        if (w.only && c.id !== w.own) continue; const q = l.about(c.id, true); if (!q) { if (w.only) return this.asItIs(m, t, null); continue; }
        const last = m.year === "1914" ? q.part === "out" && q.out === "line" : (q.part === "out" && q.out !== "parked") || (stepOf(q.part) === "water" && q.crew === "works"); if (!last) continue;
        const cost = (q.soon ?? 60) + 0.6 * hyp(q.x - w.x, q.z - w.z) - (c.id === w.own ? 1e4 : 0); if (cost < least) { least = cost; unit = c.id; }
      }
      if (unit === null) { if (w.only && !l.choreo.cars.some((c) => c.id === w.own)) return this.asItIs(m, t, null); continue; }
      const d = this.anew(m, layout, t), at = this.untilTaken(d, t, unit, w.limit); if (d.about(unit)) return { stage: "sought", id: m.id, t: at.t, viewT: at.viewT, state: freeze(d), unit };
    }
    return this.asItIs(m, this.now, w.only ? w.own : null);
  }
  private goOn(m: SeekAway, o: NonNullable<SeekAway["on"]>): Sought { const d = thaw(o.state); if (o.door) { const r = outside(d, o.t, o.unit, o.limit, { go: (t) => { const q = this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(Math.max(t, this.now)), view: true }); return { view: q.result.view, events: q.events }; }, keep: () => { const { snapshot } = this.ask<{ snapshot: Snapshot }>({ op: "snapshot" }).result; return () => void this.ask({ op: "restore", snapshot }); } }); return { stage: "sought", id: m.id, t: r.t, viewT: this.now, state: freeze(r.d), unit: r.d.about(o.unit) ? o.unit : null }; } const at = this.untilTaken(d, o.t, o.unit, o.limit); return { stage: "sought", id: m.id, t: at.t, viewT: at.viewT, state: freeze(d), unit: d.about(o.unit) ? o.unit : null }; }
  private get now(): number { return this.ask<{ view: ViewState }>({ op: "view" }).result.view.t; }
  /** The cars and their work at that moment, without trucks: planning them took 0.6 s of every look, and a search takes many. */
  private look(m: SeekAway, layout: Layout, t: number): Director { const d = new Director(m.year, layout, this.params); if (d.choreo instanceof ChoreoA) d.choreo.scout = true; d.setView(this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true }).result.view, []); d.frame(t, 1, false, 0); return d; }
  private anew(m: SeekAway, layout: Layout, t: number): Director { const d = new Director(m.year, layout, this.params); d.guest = m.guest ?? null; if (d.choreo instanceof ChoreoA) d.choreo.truckNo = m.trucks; d.setView(this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true }).result.view, []); d.frame(t, 1, false, 0); return d; }
  /** Plays on until those who take the car out are nearly there; a car of 1913 that already rolls, until it is at the door. Coarse steps while it only rides on the chain. */
  private untilTaken(d: Director, from: number, unit: number, limit: number): { t: number; viewT: number } {
    let t = from, viewT = this.now; const end = from + limit * 1000;
    while (t < end) {
      const n = d.about(unit); if (!n || (n.out === "rolls" || n.halts ? n.x > HALL.door.x - AT_DOOR && Math.abs(n.z - HALL.door.z) < HALL.door.halfW : takenSoon(n, d))) break;
      t += n.part === "out" && n.out === "line" && (n.soon ?? 0) > 15 ? 500 : n.out === "comes" ? 100 : 200;
      if (t > viewT) { const r = this.ask<{ view: ViewState }>({ op: "step", untilMs: Math.round(t), view: true }); viewT = r.result.view.t; d.setView(r.result.view, r.events); }
      d.frame(t, 1, false, 0);
    }
    return { t, viewT };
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
    d.settle(); this.stands = { d, t: end, viewT: v.t }; this.sought = m; this.brought = [m.year, m.origin, m.seconds, m.lead, m.step, m.trucks, !!m.guest];
    return { stage: "sought", id: m.id, t: end, viewT: v.t, state: freeze(d) };
  }
}
