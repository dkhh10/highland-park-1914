// The choreography of the story runs ahead of the picture, in the worker of its plant (D522). On the page it took 5 to 25 ms of every picture, and up to 100 ms where
// time runs fast: that, and not the graphics, made the story jerky. The worker plays the plant along the story's clock and sends plates, thirty for each second of the
// story; the page only blends between two of them, so men and cars go evenly at any picture rate, and a film and the live page show the same men in the same places.
//
// A plate says of everybody what changes all the time in numbers, and everything else only when it has changed.
import { hyp } from "./hyp";
import { Beats, type Stretch } from "./beat";
import type { Director } from "./director";
import type { CarPose, ChainState, ManPose, PilePose, StageEvent, StageFrame, TruckPose, Year } from "../contract";
import type { Past } from "./away";

/** What is to be filmed, on the page's order: every moment of the plant (ms) at which a plate is made. */
export interface Takes {
  t: Float64Array; /** How many times as fast as life the plant runs there; longest step of the choreography (s). */ rate: Float32Array; finest: Float32Array;
  /** 1: seen. 0: only on the way, nobody sees it. 2: neither, and no way on the floor is drawn of it (hours of the shift between two pictures of the day). */ seen: Uint8Array; /** Second of the story at which it is wanted. */ told: Float32Array;
  /** The first ones, up to the end of these, are steps on fixed beats. */ beats: { stretches: readonly Stretch[]; origin: number } | null;
}
export interface Film extends Takes { stage: "reel"; id: number; year: Year }
/** The page is at this second of the story; or it needs no more, and wants the plant as it stands (answer: Sought, away.ts). */
export type Word = { stage: "told"; second: number } | { stage: "cut"; id: number }
  /** Where the plates of this story lie as files (plates.ts), and the states: fetched at once, long before the film is ordered. */ | { stage: "files"; plates: string; states: string };
/** Of a list: who is in it (when that has changed), all numbers one after the other, and who is otherwise than before. */
interface Strip { ids?: (string | number)[]; n: Float32Array; news: [number, object][] }
export interface Plate { stage: "plate"; t: number; men: Strip; cars: Strip; trucks: Strip; piles: Strip; chains: ChainState[]; events: StageEvent[]; finished: number; /** Of the time passed over at a cut: shown to nobody, but the ways on the floor are taken down from it. */ way?: boolean }

/** So far ahead the worker plays (s of the story). A choice: long enough for a minute of the plant that is passed over, short enough for the memory. Twelve were too few where the hours of the plant that a floor from above shows are gone through on fixed beats: there the story stood still for 8 to 19 s. And longer than the plant ever rests while a table or a gate is shown: over a rest there is one take, and the next one lies this far away. */
export const AHEAD = 32;
/** Of what is passed over every so many ms of the plant are told, for the ways: a man does not turn two corners in less. A choice. */
const WALKED = 900;
const N = { men: 12, cars: 7, trucks: 5, piles: 0 } as const;

// ------------------------------------------------------------------ in the worker

class Writer<T extends { id: string | number }> {
  private ids: string | null = null; private readonly was = new Map<string | number, string>();
  constructor(private readonly n: number, private readonly part: (q: T, out: Float32Array, at: number) => object) {}
  write(list: readonly T[]): Strip {
    const n = new Float32Array(list.length * this.n), news: [number, object][] = [], key = list.map((q) => q.id).join();
    list.forEach((q, i) => { const rest = this.part(q, n, i * this.n), k = JSON.stringify(rest); if (this.was.get(q.id) !== k) { this.was.set(q.id, k); news.push([i, rest]); } });
    if (key === this.ids) return { n, news };
    this.ids = key; const here = new Set(list.map((q) => q.id)); for (const id of this.was.keys()) if (!here.has(id)) this.was.delete(id);
    return { ids: list.map((q) => q.id), n, news };
  }
}
/** The way that wheels have rolled, added up: a plate may be passed over, and between two of them only a part of it is gone. */
class Rolled { private readonly m = new Map<string | number, number>(); add(l: readonly { id: string | number; rolled: number }[]): void { for (const q of l) if (q.rolled) this.m.set(q.id, (this.m.get(q.id) ?? 0) + q.rolled); } of(id: string | number): number { return this.m.get(id) ?? 0; } }

export class Filming {
  /** The take that comes next. */ k = 0; private walked = -Infinity; private until: number; private last: number; private readonly beats: Beats | null;
  private readonly cars_ = new Rolled(); private readonly trucks_ = new Rolled();
  private readonly men = new Writer<ManPose>(N.men, ({ x, y, z, heading, speed, progress, target, handling, heft, ...rest }, n, i) => {
    n.set([x, y, z, heading, speed, progress, target?.[0] ?? 0, target?.[1] ?? 0, target?.[2] ?? 0, handling?.u ?? 0, heft?.u ?? 0, heft?.phase ?? 0], i); const { u: _u, ...h } = handling ?? { u: 0 };
    return { ...rest, target: target && [0, 0, 0], handling: handling && h, ...(heft ? { heft: { part: heft.part } } : {}) };
  });
  private readonly cars = new Writer<CarPose>(N.cars, ({ x, y, z, heading, rolled: _r, steer, work, ...rest }, n, i) => { n.set([x, y, z, heading, this.cars_.of(rest.id), steer ?? 0, work?.progress ?? 0], i); return { ...rest, ...(steer === undefined ? {} : { steer: 0 }), work: work && { op: work.op } }; });
  private readonly trucks = new Writer<TruckPose>(N.trucks, ({ x, y, z, heading, rolled: _r, ...rest }, n, i) => { n.set([x, y, z, heading, this.trucks_.of(rest.id)], i); return rest; });
  private readonly piles = new Writer<PilePose>(N.piles, (q) => q);
  constructor(private readonly o: Film, readonly director: Director, public t: number, public viewT: number, private readonly go: (t: number) => Past) { this.last = t; this.until = o.told[0] + AHEAD; this.beats = o.beats && new Beats(o.beats.stretches, o.beats.origin); director.guest = null; }
  told(second: number): void { this.until = second + AHEAD; }
  get idle(): boolean { return this.k >= this.o.t.length || this.o.told[this.k] > this.until; }
  private state(t: number): void { const p = this.go(t); this.viewT = p.view.t; this.director.setView(p.view, p.events); }
  /** The next plate; null when nobody sees it. */
  next(): Plate | null {
    const k = this.k++, { o, director: d } = this, t = o.t[k], b = this.beats, seen = o.seen[k] === 1, sent = seen || (o.seen[k] !== 2 && t >= this.walked + WALKED), roll = () => { this.cars_.add(d.choreo.cars); if ("trucks" in d.choreo) this.trucks_.add(d.choreo.trucks); };
    if (t > this.last + 0.01) {
      if (b && t <= b.end + 0.01) { while (this.viewT < t - 0.6) this.state(b.after(this.viewT, "state")); d.beat(t, sent); roll(); }
      else { if (t > this.viewT) this.state(t); d.finest = o.finest[k]; d.frame(t, o.rate[k], false, 0, roll); }
      this.last = this.t = t;
    }
    const f = d.taken(o.rate[k]); if (!sent) return null; this.walked = t;
    return { stage: "plate", t, men: this.men.write(f.men), cars: this.cars.write(f.cars), trucks: this.trucks.write(f.trucks), piles: this.piles.write(f.piles), chains: f.chains.map((c) => ({ ...c })), events: seen ? [...f.events] : [], finished: f.finished, ...(seen ? {} : { way: true }) };
  }
}

// ------------------------------------------------------------------ on the page

type Item = { id: string | number; x: number; y: number; z: number; heading: number };
interface Row { ids: (string | number)[]; at: Map<string | number, number>; n: Float32Array; o: object[] }
interface Shown { t: number; men: Row; cars: Row; trucks: Row; piles: Row; chains: ChainState[]; events: StageEvent[]; finished: number; way?: boolean }
/** What comes out of a message has as many shapes as there are men, and the modules, which ask everybody the same in every picture, then took several times as long. So everybody is written down again in one shape. */
/** All fields, also those that may be absent: a new one in contract.ts must be named here too. */ type Every<T> = { [K in keyof Required<T>]: T[K] };
type Make = (id: string | number, q: any) => object;
const hold = (h: any): ManPose["handling"] => h && { part: h.part, at: h.at, slot: h.slot, crew: h.crew, phase: h.phase, u: 0, ms: h.ms, carId: h.carId, fore: h.fore, both: h.both, load: h.load };
const manOf: Make = (id, q) => ({ id: id as string, x: 0, y: 0, z: 0, heading: 0, action: q.action, reach: q.reach, op: q.op, progress: 0, speed: 0, target: q.target, carrying: q.carrying, handling: hold(q.handling) ?? null, way: q.way, posture: q.posture, place: q.place, brings: q.brings, quick: q.quick, heft: q.heft && { part: q.heft.part, u: 0, phase: 0 } } satisfies Every<ManPose>);
const carOf: Make = (id, q) => ({ id: id as number, x: 0, y: 0, z: 0, heading: 0, stage: q.stage, rolled: 0, steer: q.steer, fitted: q.fitted, work: q.work && { op: q.work.op, progress: 0 } } satisfies Every<CarPose>);
const asItIs: Make = (_id, q) => q;
const read = (s: Strip, was: Row | null, make: Make): Row => {
  const ids = s.ids ?? was!.ids, at = s.ids ? new Map(ids.map((id, i) => [id, i])) : was!.at; let o = was?.o ?? [];
  if (s.ids) { const old = was; o = ids.map((id) => { const j = old?.at.get(id); return j === undefined ? {} : old!.o[j]; }); } else if (s.news.length) o = o.slice();
  for (const [i, q] of s.news) o[i] = make(ids[i], q); return { ids, at, n: s.n, o };
};
const mix = (p: number, q: number, k: number): number => p + (q - p) * k, turn = (p: number, q: number, k: number): number => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
/** Nobody goes farther than this between two plates (m, and m for each second of the plant): he was put somewhere else, and is not drawn on the way. */
const PUT = 0.9, FASTEST = 4;

const ways = (n: Shown, year: Year): StageFrame => ({ year, t: n.t, speed: 1, paused: false, dt: 0.02, men: n.men.o.map((o, q) => { const i = q * N.men, M = n.men.n; return { ...o, id: n.men.ids[q], x: M[i], y: M[i + 1], z: M[i + 2] } as ManPose; }), cars: [], trucks: [], piles: [], chains: [], events: [], finished: n.finished });

export class Reel {
  private coming: Plate[] = []; private read_: Shown | null = null; private a: Shown | null = null; private b: Shown | null = null; private ready: Shown[] = [];
  private readonly rolled = new Map<string, number>(); private waiting: { t: number; ok: () => void }[] = []; private events: StageEvent[] = []; private said = -1;
  /** Time of the newest plate (ms). */ head = -Infinity;
  constructor(private readonly takes: Takes, private readonly tell: (second: number) => void) {}
  add(p: Plate): void { this.coming.push(p); this.head = p.t; this.waiting = this.waiting.filter((w) => { if (this.head < w.t - 0.5) return true; w.ok(); return false; }); }
  private get end(): number { return this.takes.t[this.takes.t.length - 1]; }
  /** The plate at or after this moment has come; and the worker hears that it is wanted. */
  has(t: number): boolean { this.want(t); return this.head >= Math.min(t, this.end) - 0.5; }
  /** There is a picture. */
  get begun(): boolean { return this.head > -Infinity; }
  /** Resolves when it has; tells the worker that it is wanted. */
  until(t: number): Promise<void> { return this.has(t) ? Promise.resolve() : new Promise((ok) => this.waiting.push({ t: Math.min(t, this.end), ok })); }
  /** Resolves when so many seconds of the story lie ready: before it begins, or a busy machine has it stand still for the plant in its first seconds. */
  ahead(seconds: number): Promise<void> { const T = this.takes, k = T.told.findIndex((x) => x >= T.told[0] + seconds), t = k < 0 ? this.end : T.t[k]; return this.head >= t - 0.5 ? Promise.resolve() : new Promise((ok) => this.waiting.push({ t, ok })); }
  private over: StageFrame[] = [];
  /** Where the men walked in the time that was passed over since this was asked last, for the lines on the floor only (D377). */
  passed(): StageFrame[] { if (!this.over.length) return this.over; const l = this.over; this.over = []; return l; }
  private i = 0;
  private want(t: number): void { const T = this.takes; while (this.i < T.t.length - 1 && T.t[this.i] < t - 0.5) this.i++; const s = T.told[this.i]; if (s >= this.said + 0.2) { this.said = s; this.tell(s); } }
  private step(): boolean {
    const p = this.coming.shift(); if (!p) return false; const w = this.read_; this.read_ = { t: p.t, men: read(p.men, w && w.men, manOf), cars: read(p.cars, w && w.cars, carOf), trucks: read(p.trucks, w && w.trucks, asItIs), piles: read(p.piles, w && w.piles, asItIs), chains: p.chains, events: p.events, finished: p.finished, way: p.way };
    this.ready.push(this.read_); return true;
  }
  /** Everybody at this moment of the plant (ms): between the plate before it and the one after it. */
  at(t: number, year: Year, speed: number, paused: boolean, dt: number): StageFrame {
    this.want(t); for (;;) { if (!this.ready.length && !this.step()) break; const n = this.ready[0]; if (n.way && n.t > t) break; if (n.way) { this.ready.shift(); this.over.push(ways(n, year)); continue; } if (this.b && this.b.t > t + 1e-3) break; this.ready.shift(); if (this.b) { this.a = this.b; for (const e of this.b.events) this.events.push(e); } this.b = n; if (!this.a) this.a = n; }
    const a = this.a!, b = this.b!, T = b.t - a.t, k = T > 0 ? Math.max(0, Math.min(1, (t - a.t) / T)) : 1, events = speed <= 20 && this.events.length < 400 ? this.events : []; this.events = [];
    const goes = (row: Row, old: Row, n: number, each: (o: any, p: Float32Array | null, i: number, j: number) => void): void => {
      const same = row.ids === old.ids, far = Math.max(PUT, (FASTEST * T) / 1000); for (let q = 0; q < row.ids.length; q++) {
        const o = row.o[q] as Item, i = q * n, j0 = same ? q : old.at.get(row.ids[q]), j = j0 === undefined ? -1 : j0 * n, N_ = row.n, P = old.n, put = j < 0 || hyp(N_[i] - P[j], N_[i + 2] - P[j + 2]) > far;
        o.id = row.ids[q]; if (put) { o.x = N_[i]; o.y = N_[i + 1]; o.z = N_[i + 2]; o.heading = N_[i + 3]; } else { o.x = mix(P[j], N_[i], k); o.y = mix(P[j + 1], N_[i + 1], k); o.z = mix(P[j + 2], N_[i + 2], k); o.heading = turn(P[j + 3], N_[i + 3], k); }
        each(o, put ? null : P, i, j);
      }
    };
    const M = b.men.n, C = b.cars.n, R = b.trucks.n, before = a.men;
    goes(b.men, a.men, N.men, (o: ManPose & { target: number[] | null }, P, i, j) => {
      const was = P ? (before.o[j / N.men] as ManPose) : null, own = was === (o as unknown); o.speed = P ? mix(P[j + 4], M[i + 4], k) : M[i + 4]; const go = (e: number): number => (P && was!.op === o.op && P[j + e] >= 0 && M[i + e] >= P[j + e] ? mix(P[j + e], M[i + e], k) : M[i + e]); o.progress = go(5);
      if (o.target) for (let e = 0; e < 3; e++) o.target[e] = P && was!.target ? mix(P[j + 6 + e], M[i + 6 + e], k) : M[i + 6 + e];
      if (o.handling) { const h = o.handling, g = was?.handling; h.u = P && (own || (g && g.phase === h.phase && g.part === h.part && g.at === h.at)) && M[i + 9] >= P[j + 9] ? mix(P[j + 9], M[i + 9], k) : M[i + 9]; }
      if (o.heft) { o.heft.u = P && (own || was?.heft) ? mix(P[j + 10], M[i + 10], k) : M[i + 10]; o.heft.phase = P && (own || was?.heft) && M[i + 11] >= P[j + 11] ? mix(P[j + 11], M[i + 11], k) : M[i + 11]; }
    });
    const way = (key: string, now: number): number => { const was = this.rolled.get(key) ?? now; this.rolled.set(key, now); return now - was; };
    goes(b.cars, a.cars, N.cars, (o: CarPose, P, i, j) => { o.rolled = way(`c${o.id}`, P ? mix(P[j + 4], C[i + 4], k) : C[i + 4]); if (o.steer !== undefined) o.steer = P ? mix(P[j + 5], C[i + 5], k) : C[i + 5]; if (o.work) o.work.progress = P && C[i + 6] >= P[j + 6] ? mix(P[j + 6], C[i + 6], k) : C[i + 6]; });
    goes(b.trucks, a.trucks, N.trucks, (o: TruckPose, P, i, j) => { o.rolled = way(`t${o.id}`, P ? mix(P[j + 4], R[i + 4], k) : R[i + 4]); });
    return { year, t, speed, paused, dt, men: b.men.o as ManPose[], cars: b.cars.o as CarPose[], trucks: b.trucks.o as TruckPose[], piles: b.piles.o as PilePose[], chains: b.chains.map((c, i) => ({ ...c, odometer: a.chains[i] ? mix(a.chains[i].odometer, c.odometer, k) : c.odometer })), events, finished: a.finished };
  }
}
