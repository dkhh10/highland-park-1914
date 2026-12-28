// What each man's hands do. The start and end of every operation come from the simulation. Inside it one movement follows another; a hand that goes somewhere
// gets the time its way needs (reach table of MTM-1), and what is left is shared by the work itself (D430). A part is in a tray, in a hand, on the wheel or on a
// tool in a hand: there is no other place for it.
import { FALL, FLAT, RIM, SIZE, WHEEL, add, dot, len, mix, mul, sub, unit, about, mv, mm, type HoldName, type M, type Side, type V } from "./hand";
import { ACROSS, BOLT, BRACE, DRIVER, PLAN, QUARTER, STEP, STOOP, type State } from "./plan";
import type { Op, Track } from "./timeline";

export interface Aim { p: V; f: V; n: V; hold: HoldName; /** Hold it comes from and how far it has changed. */ was: HoldName; k: number;
  /** A grip leaves this much play (rad, either way) about this axis: a hand rolls round a handle, or stands a little askew at a small part. The arm takes what bends the wrist least. */ turn: V; free: number;
  /** Top of the wheels (m): no forearm goes lower where they lie. */ low: number; /** How far the back is bent against the clip (rad), and how much he only waits (0..1), what he looks at then, which leg bears him (-1 right .. 1 left). */ back: number; wait: number; look: V; leg: number; /** Hips to his left (m) and trunk leaning there (rad), as when he puts his weight into a push. */ hip: number; roll: number; fore: number; /** Where his soles are while he steps: to the left of where they stand under him, how high and how far ahead (m), left foot and right. */ feet: { L: V; R: V } }
/** How he stands from this moment on; `fore`: hips so far ahead (m), as when he steps up to the slide to reach over it. */ interface Stand { t: number; back: number; wait: number; fore: number }
interface Key { t: number; turn: (t: number) => V; free: number; p: (t: number) => V; f: (t: number) => V; n: (t: number) => V; hold: HoldName; /** How high the hand rises on the way here (m). */ arch: number }
export type Kind = "magnet" | "washer" | "bolt" | "spool";
/** A part in a hand, from the moment it is taken to the moment it is let go; `yaw`: how it is turned (rad about the vertical) at both ends. */
export interface Held { kind: Kind; unit: number; i: number; side: Side; t0: number; t1: number; yaw0: number; yaw1: (t: number) => number; /** One of a few taken at once: its place in the palm until `ready`, when thumb and fingers have it. */ spare?: { n: number; ready: number } }
/** Tray of magnets: taken one after the other. */
export interface Tool { kind: "brace" | "driver"; p: V; q: M; /** Turn of the crank, and of the whole tool about its own upright axis (rad). */ crank: number; yaw: number }
export interface Job { L: Key[]; R: Key[]; stand: Stand[]; held: Held[]; taken: { slot: number; t: number }[]; /** Layer of his box that lies on top when the room is first shown; each holds one motor's sixteen. */ first: number; tool: ((t: number) => Tool) | null }

const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (10 - 15 * k + 6 * k * k); }, soft = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
/** Hand over a small part: `dir` the level way its fingers point, falling by `fall`. */
const over = (dir: V, fall = FALL): { f: V; n: V } => { const d = unit([dir[0], 0, dir[2]]); return { f: [d[0] * Math.cos(fall), -Math.sin(fall), d[2] * Math.cos(fall)], n: [-d[0] * Math.sin(fall), -Math.cos(fall), -d[2] * Math.sin(fall)] }; };
export const yaw = (a: number): M => about([0, 1, 0], a);
/** Middle of a magnet on the wheel, from the wheel's middle (m). */
const MID = 0.1214;
const UP: V = [0, 1, 0];
/** The back against the clip (rad, estimates): line_low bends a man 60 degrees, too low to turn a crank before him; with the tool he stands over it, waiting he stands up. */
const OVER: Record<State, { tool: number; lay: number; wait: number; /** Fingers at the near side of the wheel, before his belt. */ near: number }> = { A: { tool: -0.5, lay: -0.5, wait: -0.88, near: -0.5 }, B: { tool: -0.12, lay: -0.08, wait: -0.3, near: 0 } };
/** The geared driver is turned so that its crank stands before his right shoulder and its T-handle lies across his left hand (rad, estimate). */
const ASKEW = 0.62;
/** 1913: to reach over the slide he steps up to it: hips so far ahead (m), the left foot this many times as far; how steeply the fingers go down into the trough there (rad). Estimates; in R001 the man at the first trough reaches down with one arm, the other hand on a wheel (D438). */
const LUNGE = { hips: 0.065, foot: 2.4, fall: 1.15, /** Seconds more than the way of the hand alone takes: his back goes along. */ slow: 0.4, /** So much of the bend is planned, that he comes up at his own pace and not with a jerk when the arm needs it no more (rad). */ lean: 0.15 };
/** Magnets lie on each other in the box (m): their thickness. */
export const LAYER = 0.0185;
/** How high the finger tips hang (m, estimate). */
const HANG: Record<State, number> = { A: 0.7, B: 0.73 };
/** Where the tool stands best: to his left, ahead (m, estimate). In 1913 beyond the middle of the wheel (D396), in 1914 a little to his right, for the crank stands out that way. */
const SPOT: Record<State, [number, number]> = { A: [0, 0.5], B: [0.02, 0.5] };
/** So far to either side a hand goes along with a wheel (m, estimate): one that is further off he lets go, or waits for with the hand held out. */
const REACH = 0.56;
/** Seconds of the plant that the room shows. In 1914 the simulation's men take up their wheels further and further down the chain: 0.85 m before the middle of their places at the start of the record, 0.85 m behind it at the end.
 *  In this stretch nearly all of them stay within a step, and tray, trough and tool lie where they are used (D418). */
export const SHOWN: Record<State, [number, number]> = { A: [0, 600], B: [120, 475] };
/** Going along with the work: at most so far from the middle of his place, no step shorter than this (m), and the time for one (s); estimates. */
const STEPS = { most: 0.27, /** With a tool he steps hardly to his right (m): else it would lie before his belly. */ tool: 0.08, least: 0.05, long: 0.7, /** The wheel goes on while he works at it: so far behind (m) and he takes a small step of at most this length after it. */ go: 0.09, stride: 0.14 };
/** Longer than this without work (s) and he lets his hands down. */
const PAUSE = 1.7;
/** Time (s) of a hand on a way of d metres: the reach table of MTM-1 (reach B, 4 to 28 in, 1 TMU = 0.036 s), as a straight line. */
export const way = (d: number): number => 0.2 + 0.95 * d;
/** A stretch of an operation. `n`: its natural length (s); `go`: hands on their way, which a man does neither much faster nor much slower. */
interface Beat { n: number; go: boolean; f: (a: number, b: number) => void }
/** So much longer than natural a hand may take on its way when there is time (estimate). */
const EASY = 1.45;
/** With less time than this for four magnets (s) he takes them two at a time (estimate). */
const HURRY = 15;
/** Turns of a crank in a second, at most (estimate): brace, geared driver. */
const RATE = { brace: 2.6, driver: 3.2 };
/** How high the tool goes over the wheels on its way (m above the magnets): clear of the rim with its point. */
const LIFT: Record<State, number> = { A: 0.075, B: 0.075 };
/** Where the crank of the driver stands when nobody holds it: up and away from him, clear of arm and sleeve (rad). */
const PARK = 2.36;
/** The push of 1913: how long a wheel slides when the simulation gives no time for it (s), when in the simulated push it begins (share) and how far it goes on after it (s), and how far the man steps along with it (m). Estimates (D432). */
const TOUCH = 2 * WHEEL.r + 0.002;
const PUSH = { slide: 0.75, /** How he bends to it: a man with a tool stands straighter, which is too high for the rim (rad). */ bent: -0.15, /** Without a simulated push he sees that the place is free, reaches out and then pushes (s after it). */ late: 0.6, from: 0.42, over: 0.16, step: 0.18, back: 0.55, again: 0.55 };

/** What lies on the wheel when it comes to a station, and which four or eight are worked there. Stations of both lines by number. */
export interface Task { kind: "magnets" | "align" | "bolts" | "spools" | "both"; from: number; count: number; /** Quarter turns he gives it when the work is done. */ turns: number }
export const TASK: Record<State, Record<number, Task>> = {
  A: { 3: { kind: "magnets", from: 4, count: 4, turns: 1 }, 4: { kind: "magnets", from: 8, count: 4, turns: 1 }, 5: { kind: "magnets", from: 12, count: 4, turns: 1 }, 6: { kind: "align", from: 0, count: 0, turns: 4 }, 7: { kind: "bolts", from: 0, count: 2, turns: 0 }, 8: { kind: "bolts", from: 2, count: 2, turns: 1 }, 9: { kind: "bolts", from: 4, count: 2, turns: 0 } },
  B: { 2: { kind: "magnets", from: 4, count: 4, turns: 1 }, 3: { kind: "magnets", from: 8, count: 4, turns: 1 }, 4: { kind: "magnets", from: 12, count: 4, turns: 1 }, 5: { kind: "both", from: 0, count: 8, turns: 1 }, 6: { kind: "bolts", from: 8, count: 8, turns: 1 }, 7: { kind: "spools", from: 0, count: 8, turns: 1 }, 8: { kind: "spools", from: 8, count: 8, turns: 1 } },
};
interface Turn { t0: number; t1: number; a: number; b: number }
interface Shift { t0: number; t1: number; a: number; b: number }
/** A push of 1913: both wheels go in one movement, the finished one on to the next man and the waiting one before him. */
export interface Shove { t0: number; t1: number; out?: number; come?: number }
const hash = (a: number, b: number): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

/** One stretch of the line: the men's movements and every wheel, as functions of time only. */
export class Shop {
  readonly plan; readonly jobs: Job[] = []; readonly number: number[]; /** Where the men stand along the line. */ readonly x: number[] = [];
  private readonly turns = new Map<number, Turn[]>(); private readonly shifts = new Map<number, Shift[]>(); /** Moment (s) at which a part is on the wheel: unit:kind:i. */ private readonly on = new Map<string, number>(); private readonly down = new Map<string, [number, number]>(); private readonly base = new Map<number, { t: number; task: Task }[]>();
  constructor(readonly state: State, readonly track: Track) {
    this.plan = PLAN[state]; this.number = track.stations.map((s) => Number(s.slice(-2)));
    if (state === "A") track.stations.forEach((_, k) => this.x.push((k - (track.stations.length - 1) / 2) * this.plan.gap));
    else track.stations.forEach((_, k) => { const [a, b] = SHOWN.B, l = track.ops[k].filter((q) => q.end > a && q.start < b), o = l.length ? l : track.ops[k], m = o.map((q) => track.chain.get(q.unit)! + track.speed * (q.start + q.end) / 2); const x = m.reduce((p, q) => p + q, 0) / m.length, f = this.facing(k), T = TASK.B[this.number[k]].kind;
      // a man with a tool steps to his left only: his place is so far to the right that this is enough
      this.x.push(track.seconds > b && (T === "bolts" || T === "both") ? x + f * Math.min(0.15, Math.max(0, ...m.map((q) => f * (q - x)))) : x); });
    if (state === "A") this.slides();
    track.stations.forEach((_, k) => track.ops[k].forEach((o) => { if (o.push) return; const l = this.base.get(o.unit) ?? []; l.push({ t: o.start, task: TASK[state][this.number[k]] }); this.base.set(o.unit, l); }));
    track.stations.forEach((_, k) => this.jobs.push(this.man(k)));
  }
  private readonly steps: Shift[][] = []; /** Pushes of every man of 1913, in order. */ readonly shoves: Shove[][] = []; /** Operations that a man could not do in the time of the simulation without hurrying: how far his movements are pressed together. */ readonly pressed: { k: number; t: number; s: number }[] = [];
  /** From now on he stands so far along from the middle of his place (m). */
  private stepTo(k: number, t0: number, t1: number, to: number): void { const l = (this.steps[k] ??= []), at = l.length ? l[l.length - 1].b : 0; if (!l.length) l.push({ t0: -1e9, t1: -1e9 + 1, a: 0, b: 0 }); if (Math.abs(to - at) > 1e-4) l.push({ t0, t1, a: at, b: to }); }
  /** 1914: where he would stand best for this wheel now, within a step of the middle of his place. */
  private beside(k: number, unit: number, t: number): number { const f = this.facing(k), T = TASK.B[this.number[k]].kind, near = T === "bolts" || T === "both" ? STEPS.tool : STEPS.most; return f * Math.max(-STEPS.most, Math.min(near, f * (this.wheelX(unit, t) - this.x[k]))); }
  private stepOf(k: number, t: number): Shift | null { const l = this.steps[k]; if (!l) return null; let s = l[0]; for (const q of l) { if (q.t0 > t) break; s = q; } return s; }
  /** Where man k stands along the line now (m): `x` is the middle of his place, there his tray, trough and tool lie. */
  place(k: number, t: number): number { const s = this.stepOf(k, t); return this.x[k] + (s ? s.a + (s.b - s.a) * ease((t - s.t0) / (s.t1 - s.t0)) : 0); }
  /** What lies at his place, in his own axes now. */
  kit(k: number, p: V, t: number): V { return [p[0] + (this.place(k, t) - this.x[k]) * this.facing(k), p[1], p[2]]; }
  /** Side of the line: -1 far from the visitor, facing him; 1 next to him. */
  facing(k: number): number { return this.state === "A" ? -1 : this.track.side[k] === 1 ? 1 : -1; }

  // ------------------------------------------------ wheels
  at(place: number): number { const row = Math.max(0, place - 2 * this.track.stations.length + 1); if (row) return this.at(place - row) + row * TOUCH; return (place / 2 - (this.track.stations.length - 1) / 2) * this.plan.gap; }
  /** Wheels on the slide. The simulation times a man's push and lets the row move up in one moment at its end. In the picture the waiting wheel comes in the same movement as the finished one goes,
   *  during that push (D432); where the simulation has no push for it, the slide takes its time from the work that follows (D392). */
  private slides(): void {
    const { track } = this, n = track.stations.length, by = new Map<number, { place: number; t: number }[]>(); for (const s of track.steps) { const l = by.get(s.unit) ?? []; l.push(s); by.set(s.unit, l); }
    for (let k = 0; k < n; k++) this.shoves.push([]);
    const outs = Array.from({ length: n }, () => [] as { end: number; t0: number; t1: number }[]);
    for (const [u, l] of by) {
      // pushed and drawn on at once: it still comes through the place between two men
      for (let i = 1; i < l.length; i++) if (l[i].place - l[i - 1].place === 2 && l[i].place % 2 === 0 && l[i - 1].place >= 0) { l.splice(i, 0, { place: l[i].place - 1, t: l[i].t }); i++; }
      const out: Shift[] = [{ t0: -1e9, t1: -1e9, a: this.at(l[0].place), b: this.at(l[0].place) }];
      for (let i = 1; i < l.length; i++) {
        const k = (l[i].place - 1) / 2, own = Number.isInteger(k) && k >= 0 ? track.ops[k]?.find((o) => o.push && o.unit === u && Math.abs(o.end - l[i].t) < 0.05) : undefined, t0 = own ? own.start + (own.end - own.start) * PUSH.from : l[i].t + PUSH.late, t1 = own ? own.end + PUSH.over : t0 + PUSH.slide;
        out.push({ t0, t1, a: this.at(l[i - 1].place), b: this.at(l[i].place) }); if (own) outs[k].push({ end: own.end, t0, t1 });
      }
      this.shifts.set(u, out);
    }
    for (const [u, l] of by) { const out = this.shifts.get(u)!; for (let i = 1; i < l.length; i++) { const k = l[i].place / 2; if (!Number.isInteger(k) || k < 0 || k >= n) continue; const own = outs[k].find((o) => Math.abs(o.end - l[i].t) < 0.05); if (own && out[i - 1].t1 <= own.t0) { out[i].t0 = own.t0; out[i].t1 = own.t1; } else if (out[i].t0 < out[i - 1].t1) { const d = out[i - 1].t1 - out[i].t0; out[i].t0 += d; out[i].t1 += d; } } }
    // whose push it is; one movement if both wheels can go together
    interface Go { s: Shift; u: number; out: boolean; own: boolean; at: number } interface Both { l: Go[] }
    const men = Array.from({ length: n }, () => [] as Both[]), all = new Map<string, Both>();
    { const mine = men.map(() => [] as Go[]); for (const [u, l] of by) { const out = this.shifts.get(u)!; for (let i = 1; i < l.length; i++) { const p = l[i].place, k = Math.floor(p / 2); if (k >= 0 && k < n && out[i].t1 > -1e5) mine[k].push({ s: out[i], u, at: l[i].t, out: p % 2 !== 0, own: p % 2 !== 0 && outs[k].some((o) => o.t0 === out[i].t0) }); } }
      mine.forEach((l, k) => { l.sort((a, b) => a.s.t0 - b.s.t0); for (const q of l) { const m = men[k][men[k].length - 1], w = m?.l.length === 1 ? m.l[0] : null, d = w ? q.s.t0 - w.s.t0 : 9; if (w && w.out !== q.out && (d < 0.05 || (w.out && !w.own && d < 1.2))) m.l.push(q); else men[k].push({ l: [q] }); } for (const m of men[k]) for (const q of m.l) all.set(`${k}:${q.out}:${q.u}`, m); }); }
    const from = (m: Both): number => m.l[0].s.t0, later = (m: Both, t: number): boolean => { const d = t - from(m); if (d < 1e-6) return false; for (const q of m.l) { q.s.t0 += d; q.s.t1 += d; } return true; };
    for (const l of men) for (const m of l) if (m.l.length === 2) { const [a, b] = m.l; a.s.t0 = b.s.t0 = Math.max(a.s.t0, b.s.t0); a.s.t1 = b.s.t1 = Math.max(a.s.t1, b.s.t1); }
    // nothing starts before the wheel has come, before the place is free, or before his hands are back
    for (let again = true, pass = 0; again && pass < 60; pass++) { again = false; for (let k = n - 1; k >= 0; k--) men[k].forEach((m, i) => {
      let t = from(m); const w = men[k][i - 1]; if (w) t = Math.max(t, w.l[0].s.t1 + PUSH.again);
      for (const q of m.l) if (q.out) { const next = men[k + 1]; if (next) for (let j = next.length - 1; j >= 0; j--) { const c = next[j].l.find((x) => !x.out); if (c && c.at < q.at + 0.03 && c.u !== q.u) { t = Math.max(t, c.s.t0, c.s.t1 - (q.s.t1 - q.s.t0)); break; } } } else { const a = all.get(`${k - 1}:true:${q.u}`)?.l.find((x) => x.u === q.u && x.out); if (a) t = Math.max(t, a.s.t1); }
      if (later(m, t)) again = true; }); }
    // behind the last man the wheels touch: his push moves the whole row
    { const end = men[n - 1].flatMap((m) => m.l.filter((q) => q.out).map((q) => ({ at: q.at, s: q.s }))); for (const [u, l] of by) { const o = this.shifts.get(u)!; for (let i = 1; i < l.length; i++) if (l[i].place >= 2 * n) { const e = end.reduce((p, q) => (Math.abs(q.at - l[i].t) < Math.abs(p.at - l[i].t) ? q : p)); o[i].t0 = e.s.t0; o[i].t1 = e.s.t1; } } }
    men.forEach((l, k) => { for (const m of l) { const e: Shove = { t0: from(m), t1: m.l[0].s.t1 }; for (const q of m.l) e[q.out ? "out" : "come"] = q.u; this.shoves[k].push(e); } });
    for (const l of this.shoves) l.sort((a, b) => a.t0 - b.t0);
  }
  wheelX(unit: number, t: number): number {
    if (this.state === "B") return (this.track.chain.get(unit) ?? NaN) + this.track.speed * t;
    const l = this.shifts.get(unit); if (!l) return NaN; let x = l[0].b; for (const s of l) if (t >= s.t0) x = s.a + (s.b - s.a) * ease((t - s.t0) / (s.t1 - s.t0 || 1)); return x;
  }
  /** Way the wheel is turned (rad about the vertical), so that the magnets in work lie next to the man. */
  wheelYaw(unit: number, t: number): number { const l = this.turns.get(unit); if (!l?.length) return 0; let a = l[0].a; for (const s of l) if (t >= s.t0) a = s.a + (s.b - s.a) * ease((t - s.t0) / (s.t1 - s.t0)); return a; }
  get units(): number[] { return [...(this.state === "A" ? this.shifts.keys() : this.track.chain.keys())]; }
  /** Is part i on the wheel at t: only what a hand has let go there, or what it had when it came. */
  has(unit: number, kind: Kind, i: number, t: number): boolean {
    const at = this.on.get(`${unit}:${kind}:${i}`); if (at !== undefined) return t >= at; const n = this.before(unit), m = kind === "spool" ? n.s : n.m; return i < m;
  }
  private before(unit: number): { m: number; b: number; s: number } {
    const l = this.base.get(unit); let q: Task | undefined = l?.[0]?.task; if (!q) { const x = this.wheelX(unit, 0), ks = this.x.map((v, k) => [v, k]).filter(([v]) => v <= x + 0.02).map(([, k]) => k), k = ks.length ? Math.max(...ks) : -1, n = this.number[0] + k, T = TASK[this.state][n + (this.state === "A" ? 1 : 1)]; q = T ?? (k < 0 ? { kind: "magnets", from: 4, count: 0, turns: 0 } : { kind: "spools", from: this.state === "B" ? 16 : 0, count: 0, turns: 0 }); if (!T && k >= 0 && this.state === "A") return { m: 16, b: 6, s: 0 }; }
    return q.kind === "magnets" ? { m: q.from, b: 0, s: 0 } : q.kind === "align" || q.kind === "both" ? { m: 16, b: 0, s: 0 } : q.kind === "bolts" ? { m: 16, b: q.from, s: 0 } : { m: 16, b: 16, s: q.from };
  }
  /** How far the head of bolt i stands off its washer (m), and how far it is turned (rad). */
  bolt(unit: number, i: number, t: number): { rise: number; turn: number } {
    const d = this.down.get(`${unit}:${i}`), full = this.tight(unit).has(i) ? 0 : BOLT.started; if (d && t >= d[0]) { const k = this.run(Math.min(1, (t - d[0]) / (d[1] - d[0]))); return { rise: BOLT.started * (1 - k), turn: -(BOLT.started / BOLT.turn) * 2 * Math.PI * k }; } return { rise: full, turn: 0 };
  }
  /** Bolts that were down when the wheel was first seen. */
  private readonly came = new Map<number, Set<number>>(); private tight(unit: number): Set<number> { let s = this.came.get(unit); if (!s) { const b = this.before(unit).b; this.came.set(unit, (s = new Set(Array.from({ length: Math.min(16, b) }, (_, j) => (j + ACROSS[this.state]) % 16)))); } return s; }
  /** Bolts that are down by the work of the men so far, while the movements are worked out from station to station. */
  private readonly ran = new Map<number, Set<number>>(); private worked(unit: number): Set<number> { let s = this.ran.get(unit); if (!s) this.ran.set(unit, (s = new Set(this.tight(unit)))); return s; }
  /** Which `n` neighbouring bolts lie best for the tool of man k from t0 to t1 if the wheel is turned by `more` before: open ones as long as there are any, next to those that are down so that no gap is left, else those not in `not`. The tool stands before him, clear of coat and face (estimate). */
  private lie(k: number, unit: number, n: number, t0: number, t1: number, more: number, not: Set<number>): { first: number; cost: number } {
    const done = new Set([...this.worked(unit), ...not]), open = done.size + n <= 16, [X, Z] = SPOT[this.state], best = { first: 0, cost: Infinity };
    for (let f = 0; f < 16; f++) { if (open && done.size && !done.has((f + 15) % 16) && !done.has((f + n) % 16)) continue; let c = 0; for (let j = 0; j < n; j++) { const i = (f + j) % 16; if (not.has(i) || (open && done.has(i))) { c = Infinity; break; } const h = this.hub(k, unit, t0 + ((t1 - t0) * (j + 0.5)) / n), a = this.angle(k, unit, i, t0) + more; c += Math.hypot(h[0] + WHEEL.bolt * Math.cos(a) - X, h[2] - WHEEL.bolt * Math.sin(a) - Z) / n; } if (c < best.cost - 1e-6) { best.cost = c; best.first = f; } }
    return best;
  }
  /** Which way (1 or -1) man k turns the wheel at the end, so that the next man finds his work on his own side. */
  private onward(k: number, unit: number, t: number): number {
    const T = TASK[this.state][this.number[k + 1]], o = this.track.ops[k + 1]?.find((x) => x.unit === unit && !x.push); if (!T || !o) return 1;
    const cost = (dir: number): number => { if (T.kind === "bolts") return this.lie(k + 1, unit, Math.min(4, T.count), o.start, o.end, -dir * QUARTER, new Set()).cost; const a = this.angle(k + 1, unit, T.from + 1.5, t) - dir * QUARTER - Math.PI / 2; return 1 - Math.cos(a); };
    return cost(-1) < cost(1) - 1e-6 ? -1 : 1;
  }
  private run(k: number): number { const e = 0.06; return k < e ? (k * k) / (2 * e) / (1 - e) : k > 1 - e ? 1 - ((1 - k) ** 2) / (2 * e) / (1 - e) : (k - e / 2) / (1 - e); }

  // ------------------------------------------------ a man's own axes: to his left, up, ahead
  /** The line seen by man k: middle of the wheel (underside). */
  private hub(k: number, unit: number, t: number): V { return [(this.wheelX(unit, t) - this.place(k, t)) * -this.facing(k), this.plan.rail, this.plan.stand]; }
  /** Place i on the wheel, r from its middle. */
  spot(k: number, unit: number, i: number, r: number, y: number, t: number): V { const h = this.hub(k, unit, t), a = i * STEP + this.wheelYaw(unit, t) + (this.facing(k) > 0 ? Math.PI : 0); return [h[0] + r * Math.cos(a), h[1] + y, h[2] - r * Math.sin(a)]; }
  /** Wheel angle (rad, in his axes) of place i. */
  angle(k: number, unit: number, i: number, t: number): number { return i * STEP + this.wheelYaw(unit, t) + (this.facing(k) > 0 ? Math.PI : 0); }

  private man(k: number): Job {
    const { track, plan, state } = this, job: Job = { L: [], R: [], stand: [], held: [], taken: [], first: 0, tool: null }, ops = track.ops[k], task = TASK[state][this.number[k]], south = this.facing(k) > 0, both = ["L", "R"] as const;
    type Dir = (t: number) => { f: V; n: V };
    interface Goal { side: Side; p: (t: number) => V; dir: Dir; hold: HoldName; arch?: number; turn?: (t: number) => V; free?: number }
    const put = (g: Goal, t: number, arch = g.arch ?? 0): void => { job[g.side].push({ t, p: g.p, f: (u) => g.dir(u).f, n: (u) => g.dir(u).n, hold: g.hold, arch, turn: g.turn ?? (() => UP), free: g.free ?? (/magnet/.test(g.hold) ? 0 : 0.5) }); };
    const last = (side: Side): Key => job[side][job[side].length - 1];
    /** The hand stays where it is until t. */
    const stay = (side: Side, t: number): void => { const l = last(side); if (l && t > l.t + 1e-3) job[side].push({ ...l, t, arch: 0 }); };
    const stand = (t: number, back: number, wait = 0, fore = 0): void => { const l = job.stand[job.stand.length - 1]; if (l && t < l.t + 1e-3) { l.back = back; l.wait = wait; l.fore = fore; } else job.stand.push({ t, back, wait, fore }); }, keep = (t: number): void => { const l = job.stand[job.stand.length - 1]; if (l && t > l.t + 1e-3) job.stand.push({ ...l, t }); };

    // ---- movements one after the other, and how they share the time
    /** Where the hands are and what time it is while an operation is planned. */
    const plan0 = { t: 0, L: [0, 0, 0] as V, R: [0, 0, 0] as V }, from = (t: number): void => { plan0.t = t; for (const s of both) plan0[s] = last(s).p(t); };
    /** Hands go to their goals together, in the time the longer way needs; `d` (m): when the way cannot be known yet, `more`: seconds on top. */
    const go = (goals: Goal[], o: { d?: number; more?: number; also?: (a: number, b: number) => void } = {}): Beat => {
      let d = o.d ?? 0; if (o.d === undefined) for (const g of goals) { const p = g.p(plan0.t); d = Math.max(d, len(sub(p, plan0[g.side]))); plan0[g.side] = p; } const n = way(d) + (o.more ?? 0); plan0.t += n;
      return { n, go: true, f: (a, b) => { for (const s of both) stay(s, a); for (const g of goals) put(g, b); o.also?.(a, b); } };
    };
    const act = (n: number, f: (a: number, b: number) => void): Beat => { plan0.t += n; return { n, go: false, f: (a, b) => { for (const s of both) stay(s, a); f(a, b); } }; };
    const play = (l: Beat[], t0: number, t1: number): void => {
      const T = t1 - t0, N = l.reduce((a, b) => a + b.n, 0), G = l.reduce((a, b) => a + (b.go ? b.n : 0), 0), W = N - G; if (T < N && l.length) this.pressed.push({ k, t: t0, s: T / N });
      const g = T <= N || W < 0.05 ? T / N : Math.min(EASY, T / N), w = T <= N || W < 0.05 ? T / N : (T - G * g) / W; let t = t0; for (const b of l) { const e = t + b.n * (b.go ? g : w); b.f(t, e); t = e; }
    };

    // ---- places
    /** Hand on the rim: psi from the point next to him towards his left; `since`: fixed to the wheel since that moment. */
    const rim = (side: Side, unit: number, psi: number, arch = 0.03, since?: number): Goal => {
      const w = (u: number): number => psi + (since === undefined ? 0 : this.wheelYaw(unit, since) - this.wheelYaw(unit, u)), inward = (u: number): V => [-Math.sin(w(u)), 0, Math.cos(w(u))], r = WHEEL.r - (RIM.outer + RIM.inner) / 2;
      return { side, hold: "rim", arch, dir: (u) => over(add(inward(u), [0, 0, 1], 0.7), RIM.fall), p: (u) => { const h = this.hub(k, unit, u), i = inward(u), x = h[0] - i[0] * r, far = Math.abs(x) - REACH; return [far > 0 ? Math.sign(x) * REACH : x, h[1] + (RIM.top + RIM.side) / 2 + Math.max(0, Math.min(0.05, far * 0.5)), h[2] - i[2] * r]; } };
    };
    const calm = task.kind === "bolts" || task.kind === "both" ? OVER[state].tool : STOOP[state].set, first = task.kind === "both" ? STOOP[state].set : calm;
    /** Arms hanging; they go with his weight and his breath. */
    const hang = (side: Side): Goal => { const s = side === "L" ? 1 : -1; return { side, hold: "open", p: (t) => { const g = this.legs(k, t).leg, b = this.breath(k, t); return [s * 0.24 + 0.045 * g, HANG[state] + 0.004 * b, 0.13 + 0.01 * Math.sin(t * 0.9 + k + s)]; }, dir: () => ({ f: unit([-s * 0.05, -1, 0.22]), n: [-s, 0, 0] }) }; };
    const ready = (side: Side): Goal => { const s = side === "L" ? 1 : -1; return { side, hold: "open", p: () => [s * (state === "B" && job.tool ? 0.31 : 0.21) /* round the crank of the driver that lies there */, plan.rail + 0.07, 0.36], dir: () => over([-s * 0.2, 0, 1], 0.35) }; };
    /** Nothing to do from a to b: he straightens up and lets his arms hang until shortly before the next piece of work. */
    const pause = (a: number, b: number): void => {
      if (b - a < PAUSE) return; const T = b - a, down = Math.min(1.4, T * 0.42), up = Math.min(1.3, T * 0.3), deep = Math.min(1, T / 3.6), w = calm + (OVER[state].wait - calm) * deep; keep(a); stand(a + down + 0.05, w, 1); stand(b - up - 0.05, first + (OVER[state].wait - first) * deep, 1); stand(b + 0.05, first);
      for (const s of both) { const lag = s === "L" ? 0.07 : 0; stay(s, a + lag); put(ready(s), a + down * 0.38 + lag); put(hang(s), a + down * 0.9 + lag); put(hang(s), b - up * 0.9 + lag * 0.5); put(ready(s), b - up * 0.25 + lag * 0.5); }
    };
    const turnBy = (unit: number, t0: number, t1: number, q: number): void => { const l = this.turns.get(unit) ?? [], a = l.length ? l[l.length - 1].b : 0; l.push({ t0, t1, a, b: a - q }); this.turns.set(unit, l); };
    /** A quarter turn with both hands on the rim; `dir` -1: the other way round. */
    const quarter = (unit: number, dir: (t: number) => number = () => 1, far = 0.2): Beat[] => {
      const at: Record<Side, number> = { L: 0, R: 0 }; let d = 1, since = 0;
      return [go([], { d: far, also: (_, b) => { d = dir(b); since = b; const lean = Math.max(-0.5, Math.min(0.5, -2 * this.hub(k, unit, b)[0])); at.L = lean + (d > 0 ? 0.15 : 1.75); at.R = lean + (d > 0 ? -1.75 : -0.15); for (const s of both) put(rim(s, unit, at[s], 0.035, b), b); } }),
        act(0.5, (a, b) => { turnBy(unit, a, b, d * QUARTER); for (const s of both) { put(rim(s, unit, at[s], 0, since), b); plan0[s] = last(s).p(b); } })];
    };
    const settle = (unit: number): void => { for (const s of both) plan0[s] = rim(s, unit, s === "L" ? 0.9 : -0.9).p(plan0.t); };   // where a quarter turn leaves his hands, for the planning
    const dirAt = (p: V): V => unit([p[0] * 0.35, 0, p[2]]);
    const step = state === "B" ? (unit: number): Beat => ({ n: 0, go: true, f: (a) => { const l = this.steps[k], at = l?.length ? l[l.length - 1] : { b: 0, t1: -1e9 }, to = this.beside(k, unit, a + 1.5); if (a > at.t1 + 0.4 && Math.abs(to - at.b) > (Math.abs(this.wheelX(unit, a + 1.5) - this.x[k] - at.b) > 0.4 ? 0.02 : STEPS.go)) this.stepTo(k, a, a + STEPS.long, at.b + Math.sign(to - at.b) * Math.min(STEPS.stride, Math.abs(to - at.b))); } }) : (): Beat => ({ n: 0, go: true, f: () => undefined });

    /** Four magnets, one after the other from the tray; then one handful of bolts and washers from the trough for all four: washer on its hole, bolt through it and turned in by hand. */
    const magnets = (unit: number, list: number[], two = false): Beat[] => {
      const out: Beat[] = [], ahead: Dir = () => over([0, 0, 1], FLAT), n = list.length; let t0 = 0, a1 = 0, tray2 = (_: number): V => [0, 0, 0];
      const poles = (i: number): Goal => ({ side: "L", p: (u) => this.spot(k, unit, i, 0.157, WHEEL.magnets, u), dir: () => over([-0.7, 0, 1], 0.5), hold: "press", arch: 0.03 });
      list.forEach((i, j) => {
        const no = slot++, s = no % 16, layer = Math.floor(no / 16), tray: V = [plan.tray[0] + (3.5 - (s % 8)) * plan.each, plan.tray[1] + 0.0127 + 0.009, plan.tray[2] + (s >= 8 ? plan.row : -plan.row)], at = (u: number): V => this.kit(k, add(tray, UP, -LAYER * Math.max(0, layer - job.first)), u), laid = (u: number): V => this.spot(k, unit, i, MID, WHEEL.seat + 0.009, u), inward: Dir = (u) => { const a = this.angle(k, unit, i, u); return over([-Math.cos(a), 0, Math.sin(a)], FLAT); }; const second = two && j % 2 === 1, first2 = two && j % 2 === 0; if (!second) tray2 = at; const tray1 = tray2;
        const R = (p: (u: number) => V, dir: Dir, hold: HoldName, arch = 0): Goal => ({ side: "R", p, dir, hold, arch });
        if (j) out.push(step(unit));
        // from the tray, one or, when time is short, two lying on each other
        if (!second) out.push(go([R(at, ahead, "magnetOpen", 0.05), j ? poles(list[j - 1]) : rim("L", unit, 0.75)], { also: (a, b) => { if (!j) { keep(a); stand(Math.max(b, a + 0.7), STOOP[state].set); } } }), act(0.12, (_, b) => { put(R(tray1, ahead, "magnet"), b); t0 = b; job.taken.push({ slot: s, t: b }); if (first2) job.taken.push({ slot: (s + 1) % 16, t: b }); }));
        out.push(go([R((u) => add(laid(u), UP, 0.035), inward, "magnet", 0.06), ...(j ? [rim("L", unit, 0.75)] : [])], { also: (a) => { a1 = a; } }),
          act(0.32, (_, b) => { put(R(laid, inward, "magnet"), b); job.held.push({ kind: "magnet", unit, i, side: "R", t0, t1: b, yaw0: Math.PI / 2, yaw1: (u) => this.angle(k, unit, i, u), spare: second ? { n: 0, ready: a1 + 0.25 } : undefined }); this.on.set(`${unit}:magnet:${i}`, b); }), act(0.1, (_, b) => put(R(laid, inward, "magnetOpen"), b)));
      });
      out.push(step(unit));
      const one = state === "A", box = (x: number): V => [plan.trough[0] + x, plan.heap + 0.012, plan.trough[2] + (state === "B" ? 0.03 : -0.04) + (((list[0] * 7) % 5) - 2) * 0.01], bolts = box(-0.1), washers = box(0.06), far: Dir = () => over([0.12, 0, 1], one ? LUNGE.fall : FALL + 0.12), T0 = { L: 0, R: 0 };
      const dip = (hold: Record<Side, HoldName>, y = 0): Goal[] => [{ side: "R", p: (u) => this.kit(k, add(bolts, UP, y), u), dir: far, hold: hold.R, arch: 0.05 }, { side: "L", p: (u) => this.kit(k, add(washers, UP, y), u), dir: far, hold: hold.L, arch: 0.05 }];
      if (!one) out.push(go(dip({ R: "looseF", L: "looseF" })), act(0.4, (_, b) => { T0.L = T0.R = b; for (const g of dip({ R: "boltF", L: "washerF" })) put(g, b, 0); keep(b); stand(b + 0.7, OVER[state].near); }));
      else { // over the slide with one arm and a shoulder after the other, the other hand at the wheel
        const [bR, wL] = dip({ R: "boltF", L: "washerF" }), back1: Goal = { side: "R", p: (u) => add(this.spot(k, unit, list[0], WHEEL.bolt, WHEEL.magnets + 0.07, u), [-0.075, 0, -0.02]), dir: ahead, hold: "boltF", arch: 0.05 };
        out.push(go([{ ...bR, hold: "looseF" }, rim("L", unit, 0.75)], { more: LUNGE.slow, also: (a, b) => { keep(a); stand(b, STOOP[state].set + LUNGE.lean, 0, LUNGE.hips); } }), act(0.3, (_, b) => { T0.R = b; put(bR, b, 0); }),
          go([{ ...wL, hold: "looseF" }, back1], { more: LUNGE.slow }), act(0.3, (_, b) => { T0.L = b; put(wL, b, 0); keep(b); stand(b + 1, OVER[state].near); })); }
      list.forEach((i, j) => {
        const more = j < n - 1, F = more ? "F" : "", to: Dir = () => over(dirAt(this.spot(k, unit, i, WHEEL.bolt, 0, plan0.t))), spare = (b: number) => (j ? { n: j - 1, ready: b } : undefined);
        const hole = (y: number) => (u: number): V => this.spot(k, unit, i, WHEEL.bolt, WHEEL.magnets + BOLT.washer + y + BOLT.grip - BOLT.shank, u), seat = (y: number) => (u: number): V => this.spot(k, unit, i, WHEEL.bolt, WHEEL.magnets + y, u), fromLeft: Dir = () => over([-0.55, 0, 1], FALL);
        const wash = (y: number, hold: HoldName, arch = 0): Goal => ({ side: "L", p: seat(y), dir: fromLeft, hold, arch }), bolt = (y: number, hold: string, twist = 0, arch = 0): Goal => ({ side: "R", p: hole(y), dir: (u) => { const d = to(u); return { f: mv(yaw(twist), d.f), n: mv(yaw(twist), d.n) }; }, hold: hold as HoldName, arch });
        const waits: Goal = { side: "R", p: (u) => add(hole(0.06)(u), [-0.075, 0, -0.02]), dir: to, hold: `bolt${F}` as HoldName, arch: 0.03 }; let a0 = 0;
        out.push(go([wash(0.02, `washer${F}` as HoldName, 0.04), waits], { more: one && !j ? LUNGE.slow : 0, also: (a) => { a0 = a; } }), act(0.22, (_, b) => { put(wash(0.001, `washer${F}` as HoldName), b); this.on.set(`${unit}:washer:${i}`, b); job.held.push({ kind: "washer", unit, i, side: "L", t0: T0.L, t1: b, yaw0: 0, yaw1: () => 0, spare: spare(a0 + 0.2) }); }));
        const deep = { v: BOLT.started + 2 * BOLT.turn }; out.push(go([bolt(BOLT.started + 0.04, `bolt${F}`, 0, 0.01), { ...poles(i), hold: more ? "looseF" : "press" }]));
        out.push(act(0.6, (a, b) => { // through the washer, then half turn after half turn between thumb and fingers
          const s = a + (b - a) * 0.22, m = Math.max(3, Math.min(8, Math.round((b - s) / 0.34))), w = (b - s) / m, high = (deep.v = BOLT.started + (m / 2) * BOLT.turn), y = (j2: number): number => high - (j2 * (high - BOLT.started)) / m; put(bolt(high, `boltL${F}`, 0.3), s);
          for (let q = 0; q < m; q++) { const c = s + w * q; if (q) put(bolt(y(q), `boltL${F}`, 0.3), c); put(bolt(y(q + 1), `boltR${F}`, -0.3), c + w * 0.6); if (q < m - 1) put(bolt(y(q + 1) + 0.002, `loose${F}`), c + w * 0.78); } put(bolt(BOLT.started + 0.004, `loose${F}`), b);
          const turn = (u: number): number => { let r = 0; for (let q = 0; q < m; q++) r += soft((u - s - w * q) / (w * 0.6)); return -r * Math.PI; }; this.twirl.set(`${unit}:${i}`, { t0: s, t1: b - w * 0.39, turn, high, all: m * Math.PI }); this.on.set(`${unit}:bolt:${i}`, s);
          job.held.push({ kind: "bolt", unit, i, side: "R", t0: T0.R, t1: s, yaw0: 0, yaw1: () => 0, spare: spare(a0 + 0.25) });
        }));
      });
      return out;
    };
    /** Do the magnets lie true: fingertips on the poles, a push here and there. */
    const feel = (unit: number): Beat[] => { const at = (y: number, j: number): Goal[] => both.map((s) => { const g = s === "L" ? 1 : -1, x = g * (j ? 0.12 : 0.34); return { side: s, p: (u: number): V => { const h = this.hub(k, unit, u); return [h[0] + 0.157 * Math.sin(x * 1.7), h[1] + WHEEL.magnets + y, h[2] - 0.157 * Math.cos(x * 1.7)]; }, dir: () => over([-g * 0.3, 0, 1], 0.55), hold: "press", arch: j ? 0.02 : 0.03 }; }); const press = (j: number): Beat => act(0.3, (_, b) => at(0, j).forEach((g) => put(g, b))); settle(unit); return [go(at(0.004, 0)), press(0), go(at(0.004, 1)), press(1)]; };
    /** He turns the wheel and feels it over, as often as there is time for. */
    const align = (unit: number, T: number): Beat[] => { const one = [...feel(unit), ...quarter(unit)], N = one.reduce((a, b) => a + b.n, 0), out: Beat[] = []; for (let q = 0; q < Math.max(1, Math.min(4, Math.round(T / N))); q++) out.push(step(unit), ...(q ? [...feel(unit), ...quarter(unit)] : one)); return out; };

    // ---- the tool, and both hands on it
    interface TK { t: number; p: (t: number) => V; /** Lying (1) or upright (0). */ flat: number; yaw: number; arch: number }
    const tk: TK[] = [], cranks: { t0: number; t1: number; revs: number }[] = [], kind = state === "A" ? "brace" as const : "driver" as const, spec = kind === "brace" ? BRACE : DRIVER, by = kind === "driver", askew = by ? ASKEW : 0, back = OVER[state];
    const start = by ? PARK : Math.PI / 2, crankAt = (t: number): number => { let a = start; for (const c of cranks) if (t >= c.t0) a -= this.run(Math.min(1, (t - c.t0) / (c.t1 - c.t0))) * c.revs * 2 * Math.PI; return a; };
    /** Lying, the driver is turned about itself so that the handle of its crank points to him and nothing of it stands up where his hands go. */
    const lay = (yaw: number, flat: number): M => { const q = mm(about(UP, yaw), about([0, 0, 1], (-Math.PI / 2) * flat)); return by && flat ? mm(q, about(UP, (-Math.PI / 2) * flat)) : q; };
    const toolAt = (t: number): Tool => { let i = 0, j = tk.length - 1; while (i < j) { const m = (i + j + 1) >> 1; if (tk[m].t <= t) i = m; else j = m - 1; } const a = tk[i], b = tk[Math.min(tk.length - 1, i + 1)], s = b.t > a.t ? ease((t - a.t) / (b.t - a.t)) : 0, yaw = a.yaw + (b.yaw - a.yaw) * s; return { kind, p: add(mix(a.p(t), b.p(t), s), [0, b.arch, 0], 4 * s * (1 - s)), q: lay(yaw, a.flat + (b.flat - a.flat) * s), crank: crankAt(t), yaw }; };
    interface Grip { p: V; f: V; n: V; turn: V }
    /** Fingers round a bar that points along `bar`, as near as can be ahead of him and to `to`. */
    const round = (p: V, bar: V, to: V): Grip => { const f = unit(add(to, bar, -dot(to, bar))); return { p, f, n: [bar[1] * f[2] - bar[2] * f[1], bar[2] * f[0] - bar[0] * f[2], bar[0] * f[1] - bar[1] * f[0]], turn: bar }; };
    // the left hand on the head: over the knob of the brace, or round the T-handle, palm down
    const headAim = (t: number): Grip => { const o = toolAt(t), up = mv(o.q, UP); if (!by) return { p: add(o.p, up, BRACE.knob), f: mv(o.q, unit([-0.55, 0, 1])), n: mul(up, -1), turn: up };
      const e = Math.max(0, Math.min(1, 1 - up[1])), g = round(add(o.p, up, DRIVER.tee), mv(o.q, [0, 0, 1]), [-Math.cos(o.yaw), 0, Math.sin(o.yaw) + 0.9 * e]); return { ...g, f: unit(add(g.f, UP, -0.35 * e)) }; };   // where it lies the T-handle stands up: the fist goes round it a little aslant, ahead and down, as the forearm comes
    const crankAim = (t: number): Grip => { const o = toolAt(t), c = Math.cos(o.crank), s = Math.sin(o.crank), up = mv(o.q, UP), e = Math.max(0, Math.min(1, 1 - up[1])); return by ? round(add(o.p, mv(o.q, [-DRIVER.out, DRIVER.at + DRIVER.crank * s, -DRIVER.crank * c])), mv(o.q, [1, 0, 0]), /* fingers ahead over it; as the driver tips over they turn up along its shaft */ add(mul([0, -0.25, 1], 1 - e), up, e)) : round(add(o.p, mv(o.q, [BRACE.crank * c, BRACE.at, -BRACE.crank * s])), mv(o.q, UP), [0.68, 0, 0.73]); };
    const on = (side: Side, g: (t: number) => Grip, hold: HoldName, arch = 0): Goal => ({ side, p: (u) => g(u).p, dir: (u) => g(u), hold, arch, turn: (u) => g(u).turn, free: 0.9 });
    const HEAD = on("L", headAim, by ? "bar" : "knob"), CRANK = on("R", crankAim, by ? "crank" : "bar");
    /** Bolts run down one after the other; between two groups of four the wheel is turned on with the free hand. Both hands take the tool where it lies, the left by its head and the right by the handle of its crank, and neither lets go before it lies there again: no tool is ever in the air by itself, and no handle turns without its fist (D439). */
    const bolts = (unit: number, count: number, turns: number): Beat[] => {
      const out: Beat[] = [], rest = (u: number): V => this.kit(k, plan.rest, u), tip = (i: number, y: number) => (u: number): V => this.spot(k, unit, i, WHEEL.bolt, WHEEL.magnets + BOLT.washer + BOLT.head + this.bolt(unit, i, u).rise - 0.0058 + spec.tip + y, u);
      /** Straight above where it lies, higher than the wheels. */
      const above = (u: number): V => { const r = rest(u); return [r[0] + 0.02, plan.rail + WHEEL.magnets + LIFT[state], r[2] + (by ? 0.14 : -0.03)]; }, tool = (t: number, p: (t: number) => V, flat = 0, arch = 0): void => { tk.push({ t, p, flat, yaw: flat ? 0 : askew, arch }); };
      const mine = new Set<number>(), flat = lay(0, 1), lying = (p: V) => (u: number): V => add(rest(u), mv(flat, p)), both2 = (b: number, open = false, arch = 0): void => { for (const g of [HEAD, CRANK]) put(open ? { ...g, hold: "open", arch } : g, b); }, c0 = Math.cos(start), s0 = Math.sin(start); let i = 0, lead = 0;
      out.push(step(unit), go([{ ...HEAD, hold: "open", p: lying([0, by ? DRIVER.tee : BRACE.knob, 0]) }, { ...CRANK, hold: "open", p: lying(by ? [-DRIVER.out, DRIVER.at + DRIVER.crank * s0, -DRIVER.crank * c0] : [BRACE.crank * c0, BRACE.at, -BRACE.crank * s0]) }], { also: (a, b) => { job.L.pop(); job.R.pop(); both2(b, true, 0.05); tool(a, rest, 1); tool(b, rest, 1); keep(a); stand(b, back.lay); } }), act(0.18, (_, b) => both2(b)));
      out.push(go([], { d: 0.45, more: by ? 0.45 : 0.85, also: (a, b) => { const w = b - a; lead = this.lie(k, unit, Math.min(4, count), b, b + 4, 0, mine).first; i = lead; tool(a, rest, 1); tool(a + w * (by ? 0.3 : 0.42), above, 1); tool(a + w * 0.78, tip(i, by ? 0.035 : 0.07)); tool(b, tip(i, 0.012)); both2(b); keep(a); stand(b, back.tool); } }));
      for (let j = 0; j < count; j++) {
        if (by && j && j % 4 === 0) { // the wheel goes on by a quarter with the tool, which stands on the bolt just run down: both hands stay on it
          const n = Math.min(4, count - j); out.push(step(unit), act(0.55, (a, b) => { const [p, q] = [1, -1].map((d) => this.lie(k, unit, n, b + 1, b + 4, -d * QUARTER, mine)), h = this.hub(k, unit, b), a0 = this.angle(k, unit, i, a), away = (d: number): number => Math.max(...[0.25, 0.5, 0.75, 1].map((s) => Math.max(0, h[2] - WHEEL.bolt * Math.sin(a0 - d * QUARTER * s) - 0.66))), /* not round the far side, where his arm would be up */ dir = q.cost + 3 * away(-1) < p.cost + 3 * away(1) - 1e-6 ? -1 : 1; lead = (dir > 0 ? p : q).first; turnBy(unit, a, b, dir * QUARTER); this.led.push({ unit, t0: a, t1: b, k }); tool(b, tip(i, 0)); both2(b); })); }
        else if (j && j % 4 === 0) { let dir = 1, best = 0, psi = 0, since = 0; const n = Math.min(4, count - j), high = (u: number): V => add(this.hold0(k, unit, u), UP, tip(i, 0.035)(u)[1]);
          out.push(step(unit), go([], { d: 0.38, also: (a, b) => { // off the crank and down to the rim; the left hand keeps the brace, which is one stiff piece
            const [p, q] = [1, -1].map((d) => this.lie(k, unit, n, b + 1, b + 4, -d * QUARTER, mine)); dir = q.cost < p.cost - 1e-6 ? -1 : 1; best = (dir > 0 ? p : q).first; const w = b - a; since = b; psi = this.near(k, unit, b, dir); put(rim("R", unit, psi, 0, b), b); tool(a + w * 0.6, high); tool(b, high); put(HEAD, b); } }),
            act(0.5, (a, b) => { turnBy(unit, a, b, dir * QUARTER); put(rim("R", unit, psi, 0, since), b); put(HEAD, b); tool(b, high); }),
            go([], { d: 0.38, also: (a, b) => { const w = b - a; lead = best; i = lead % 16; put(CRANK, b); put(HEAD, b); tool(a + w * 0.2, high); tool(b, tip(i, 0.012)); } })); }
        else if (j) out.push(step(unit));
        out.push(act(j % 4 || (by && j) ? 0.3 : 0.12, (a, b) => { i = (lead + (j % 4)) % 16; mine.add(i); tool(b, tip(i, 0), 0, j % 4 || (by && j) ? 0.02 : 0); put(CRANK, b); put(HEAD, b); }),
          act(by ? 0.62 : 1.35, (a, b) => { const most = by ? 3 : 8, revs = Math.max(2, Math.min(most, Math.floor((b - a) * RATE[kind]))); this.down.set(`${unit}:${i}`, [a, b]); cranks.push({ t0: a, t1: b, revs }); tool(b, tip(i, 0)); put(CRANK, b); put(HEAD, b); }));
      }
      out.push(go([], { d: 0.45, more: by ? 0.45 : 1.1, also: (a, b) => { const w = b - a; mine.forEach((q) => this.worked(unit).add(q)); tool(a + w * (by ? 0.24 : 0.16), tip(i, by ? 0.035 : 0.07)); tool(a + w * (by ? 0.72 : 0.58), above, 1); tool(b, rest, 1); both2(b); keep(a); stand(b, back.lay); } }), act(0.06, (_, b) => both2(b, true)));
      out.push(go([], { d: 0, also: (_, b) => { for (const s of both) plan0[s] = last(s).p(b); } }));
      for (let q = 0; q < turns; q++) { out.push(...quarter(unit, (t) => this.onward(k, unit, t), by || q ? 0.2 : 0.9)); settle(unit); }
      out.push({ n: 0, go: true, f: (a) => { keep(a); stand(a + 0.6, back.tool); } }); return out;
    };
    /** Supports of the magnets: small brass spools set on the holes of the rim, two at a time in each hand. */
    const spools = (unit: number, first0: number, count: number, turns: number): Beat[] => {
      const out: Beat[] = [], each = 2, trips = Math.max(0, Math.ceil(count / (2 * each)));
      for (let j = 0; j < trips; j++) {
        if (j) { out.push(...quarter(unit)); settle(unit); } out.push(step(unit)); const T0 = { L: 0, R: 0 };
        const src = (s: Side, y: number): Goal => { const g = s === "L" ? 1 : -1, p: V = [plan.trough[0] - 0.05 + g * 0.055 + ((j * 3) % 4) * 0.01, plan.heap + 0.012 + y, plan.trough[2] + (state === "B" ? 0.03 : 0) + (j % 3) * 0.01]; return { side: s, p: (u) => this.kit(k, p, u), dir: () => over([-g * 0.15, 0, 1], state === "A" ? LUNGE.fall : FALL + 0.1), hold: "looseF", arch: 0.05 }; };
        if (state === "B") out.push(go(both.map((s) => src(s, 0))), act(0.35, (_, b) => { T0.L = T0.R = b; both.forEach((s) => put({ ...src(s, 0), hold: "boltF" }, b, 0)); }));
        else { const g1 = rim("R", unit, -0.7), back1: Goal = { side: "L", p: (u) => add(this.hub(k, unit, u), [0.1, WHEEL.magnets + 0.08, -0.06]), dir: () => over([-0.3, 0, 1]), hold: "boltF", arch: 0.05 };
          out.push(go([src("L", 0), g1], { more: LUNGE.slow, also: (a, b) => { keep(a); stand(b, STOOP[state].set + LUNGE.lean, 0, LUNGE.hips); } }), act(0.3, (_, b) => { T0.L = b; put({ ...src("L", 0), hold: "boltF" }, b, 0); }), go([src("R", 0), back1], { more: LUNGE.slow }), act(0.3, (_, b) => { T0.R = b; put({ ...src("R", 0), hold: "boltF" }, b, 0); keep(b); stand(b + 1.5, STOOP[state].set); })); }
        for (let e = 0; e < each; e++) { if (e) out.push(step(unit)); const F = e ? "" : "F", put1 = (s: Side, y: number, hold: string, arch = 0): Goal => { const g = s === "L" ? 1 : -1, i = first0 + j * 2 * each + (s === "L" ? e : 2 + e); return { side: s, p: (u) => this.spot(k, unit, i + 0.5, WHEEL.hole, WHEEL.rim + 0.009 + y, u), dir: () => over([-g * 0.45, 0, 1]), hold: hold as HoldName, arch }; }; let a0 = 0;
          out.push(go(both.map((s) => put1(s, 0.025, `bolt${F}`, 0.03)), { more: state === "A" && !e ? 2 * LUNGE.slow : 0, also: (a) => { a0 = a; } }), act(0.32, (_, b) => { both.forEach((s) => { put(put1(s, 0, `bolt${F}`), b); const i = first0 + j * 2 * each + (s === "L" ? e : 2 + e); job.held.push({ kind: "spool", unit, i, side: s, t0: T0[s], t1: b, yaw0: 0, yaw1: () => 0, spare: e ? { n: e - 1, ready: a0 + 0.2 } : undefined }); this.on.set(`${unit}:spool:${i}`, b); }); }), act(0.12, (_, b) => both.forEach((s) => put(put1(s, 0.02, `loose${F}`), b)))); }
      }
      for (let q = 0; q < turns; q++) { out.push(...quarter(unit, (t) => this.onward(k, unit, t))); settle(unit); }
      if (!count) out.push(...feel(unit)); return out;
    };

    const facingNow = (o: Op): void => { if (this.turns.get(o.unit)) return; const c = task.kind === "align" || task.kind === "both" ? 1.5 * STEP : (task.from + 1.5) * STEP, a = (south ? -1 : 1) * Math.PI / 2 - c; this.turns.set(o.unit, [{ t0: -1e9, t1: -1e9 + 1, a, b: a }]); };
    const work = (o: Op, t0: number, t1: number): void => {
      facingNow(o); from(t0); const T = t1 - t0, turnOn = (t: number): number => this.onward(k, o.unit, t); keep(t0);
      if (task.kind === "magnets") play([step(o.unit), ...magnets(o.unit, [1, 2, 0, 3].map((q) => task.from + q), T < HURRY), ...quarter(o.unit, turnOn)], t0, t1);
      else if (task.kind === "align") play(align(o.unit, T), t0, t1);
      else if (task.kind === "bolts") play(bolts(o.unit, task.count, task.turns), t0, t1);
      else if (task.kind === "both") play([...align(o.unit, T * 0.3), ...bolts(o.unit, task.count, task.turns)], t0, t1);
      else play([step(o.unit), ...spools(o.unit, task.from, task.count, task.turns)], t0, t1);
    };
    let slot = 0; const tooled = task.kind === "bolts" || task.kind === "both"; if (tooled) { tk.push({ t: -1e6, p: (u) => this.kit(k, plan.rest, u), flat: 1, yaw: 0, arch: 0 }); job.tool = toolAt; }
    job.stand.push({ t: -1e6, back: back.wait, wait: 1, fore: 0 }); for (const s of both) put(hang(s), -1e6);
    if (state === "B" && ops.length) { this.steps[k] = [{ t0: -1e9, t1: -1e9 + 1, a: 0, b: this.beside(k, ops[0].unit, ops[0].start + 2) }]; }

    // ---- the day, one piece after the other. `free`: he has nothing to do since then
    let free = -1e5;
    if (state === "B") ops.forEach((o) => {
      if (this.steps[k] && o.start - free > PAUSE) { const to = this.beside(k, o.unit, o.start + 2.5), at = this.steps[k][this.steps[k].length - 1].b; if (Math.abs(to - at) > STEPS.least) this.stepTo(k, o.start - STEPS.long - 0.35, o.start - 0.35, to); }   // he goes to meet the next wheel
      pause(free, o.start); work(o, o.start, o.end); free = o.end;
    });
    else {
      const l = ([...ops.filter((o) => !o.push).map((o) => ({ t0: Math.max(o.start, this.shoves[k].find((x) => x.come === o.unit)?.t1 ?? o.start), t1: o.end, op: o })), ...this.shoves[k].map((s) => ({ t0: s.t0, t1: s.t1, push: s }))] as { t0: number; t1: number; op?: Op; push?: Shove }[]).sort((a, b) => a.t0 - b.t0);
      l.forEach((q, n) => {
        if (q.op) { const t0 = Math.max(q.t0, free), nx = l[n + 1]; let t1 = q.t1; if (nx?.push && nx.t0 - q.t1 < 0.55) t1 = nx.t0 - 0.55; pause(free, t0); work(q.op, t0, Math.max(t0 + 1, t1)); free = Math.max(t0 + 1, t1); return; }
        const s = q.push!, L = s.out === undefined ? ready("L") : s.come !== undefined ? rim("L", s.out, 0.1, 0.04) : rim("L", s.out, 0.15, 0.04), R = s.come !== undefined ? rim("R", s.come, s.out !== undefined ? -0.6 : -0.75, 0.04) : rim("R", s.out!, -0.85, 0.04);   // a wheel that only comes is drawn in by the right hand alone
        const need = way(0.4) + 0.35; if (s.t0 - need - free > PAUSE) { pause(free, s.t0 - need); free = s.t0 - need; } else { const wait = free; free = Math.max(wait, s.t0 - 1.2); }
        for (const g of [L, R]) { stay(g.side, free); put(g, s.t0 - 0.03); put(g, s.t0, 0); put(g, s.t1, 0); }   // the wheels start and stop with his hands
        keep(free); stand(s.t0, Math.max(first, PUSH.bent)); keep(s.t1); if (!job.tool && l[n + 1] && l[n + 1].t0 - s.t1 < PAUSE) stand(s.t1 + 0.6, first); this.stepTo(k, s.t0, s.t1, -this.facing(k) * PUSH.step); this.stepTo(k, s.t1 + 0.05, s.t1 + PUSH.back, 0); free = s.t1;
      });
    }
    pause(free, 1e6); job.first = Math.floor(job.taken.filter((q) => q.t < SHOWN[state][0]).length / 16); return job;
  }
  /** That quarter of the rim which stays nearest to where the right hand works easily, a little to his right before him. */
  private near(k: number, unit: number, t: number, dir: number): number { const [x, , z] = this.hub(k, unit, t); let best = 0, low = Infinity; for (let p = -2.6; p < 1; p += 0.05) { let c = 0; for (let j = 0; j <= 4; j++) { const w = p + (dir * QUARTER * j) / 4; c += (x + WHEEL.r * Math.sin(w) + 0.14) ** 2 + (z - WHEEL.r * Math.cos(w) - 0.42) ** 2; } if (c < low) { low = c; best = p; } } return best; }
  /** Wheels turned with the driver: it stands on a bolt, both hands on it. */
  readonly led: { unit: number; t0: number; t1: number; k: number }[] = [];
  /** Bolts still between thumb and fingers: turned in by hand. */
  readonly twirl = new Map<string, { t0: number; t1: number; turn: (t: number) => number; high: number; /** How far he turns it in all (rad). */ all: number }>();
  /** Where the tool is held while the wheel is turned under it. */
  private hold0(k: number, unit: number, t: number): V { const h = this.hub(k, unit, t); return [Math.max(0.05, Math.min(0.2, h[0] + 0.1)), 0, h[2] - 0.02]; }

  /** Which leg bears him (-1 right .. 1 left): he changes over every five to seven seconds, in about a second. `lift`: how far the change has come, for the foot that eases off. */
  private legs(k: number, t: number): { leg: number; u: number; to: number } { const c = 5 + 2 * hash(k, 3), x = t / c + hash(k, 1), i = Math.floor(x), start = 0.5 * hash(k, i), u = Math.max(0, Math.min(1, ((x - i - start) * c) / 1.1)), to = i % 2 ? 1 : -1; return { leg: to * (2 * ease(u) - 1), u, to }; }
  /** What he looks at while he waits: the wheel that comes next, the face of the man nearest to him, or up the line to where the wheels come from; up for three to four seconds, and in between two seconds at the wheel, so that he never looks at one thing twice running. In his own axes. */
  private glance(k: number, t: number): V {
    const c = 5.6, low = 1.9, y = t / c + hash(k, 5), m0 = Math.floor(y), v = (y - m0) * c, i = 2 * m0 + (v < low ? 0 : 1), since = v < low ? v : v - low, f = this.facing(k), Z = this.plan.stand, mate = this.x.reduce((m, X, j) => (j !== k && (m < 0 || Math.abs(X - this.x[k]) < Math.abs(this.x[m] - this.x[k])) ? j : m), -1), next = (): number => { if (this.state === "A") return this.x[k] - this.plan.gap / 2; const o = this.track.ops[k].find((q) => q.start > t); return o ? Math.max(this.x[k] - 1.3, Math.min(this.x[k] + 1.3, this.wheelX(o.unit, t))) : this.x[k] - 0.8; };
    const at = (j: number): V => { const n = (((j + (k & 1 ? 0 : 2)) % 4) + 4) % 4, own = (X: number, y: number, z: number): V => { const l = (X - this.place(k, t)) * -f; return [l, y, Math.max(z, 0.75 * Math.abs(l))]; }; return n % 2 === 0 ? own(next(), this.plan.rail + 0.03, Z) : n === 1 ? own(this.x[mate], 1.52, this.facing(mate) === f ? 0.05 : 2 * Z) : own(this.x[k] - 3.2, this.plan.rail + 0.35, Z); };
    return mix(at(i - 1), at(i), ease(since / (0.55 + 0.35 * hash(k, i))));
  }
  /** His breath (-1..1). */
  breath(k: number, t: number): number { return Math.sin((2 * Math.PI * t) / (3.6 + 0.6 * hash(k, 9)) + 6 * hash(k, 2)); }
  /** How much of his weight is in a push now (-0.4: he sets himself for it .. 1). */
  private weight(k: number, t: number): number { for (const s of this.shoves[k] ?? []) { if (s.t0 - 0.35 > t) break; if (t > s.t1 + PUSH.back) continue; const d = s.t1 - s.t0; return t < s.t0 ? -0.4 * ease((t - s.t0 + 0.35) / 0.35) : t < s.t0 + 0.55 * d ? -0.4 + 1.4 * ease((t - s.t0) / (0.55 * d)) : 1 - ease((t - s.t0 - 0.55 * d) / (0.45 * d + PUSH.back)); } return 0; }
  /** His back, and whether he only waits. Then he shifts his weight from leg to leg, breathes, and looks along the line to where the next wheel comes from. */
  standing(k: number, t: number): Pick<Aim, "back" | "wait" | "look" | "leg" | "feet" | "hip" | "roll" | "fore"> {
    const l = this.jobs[k].stand; let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].t <= t) a = m; else b = m - 1; } const K = l[a], N = l[Math.min(l.length - 1, a + 1)], s = N.t > K.t ? ease((t - K.t) / (N.t - K.t)) : 0, wait = K.wait + (N.wait - K.wait) * s;
    const { leg, u, to } = this.legs(k, t), feet: Aim["feet"] = { L: [0, 0, 0], R: [0, 0, 0] }, free = to > 0 ? "R" : "L", out = to > 0 ? -1 : 1;
    // the leg that eases off is set a little further out, the other comes back under him
    if (wait > 0) { const e = ease(u); feet[free] = [0.045 * out * e * wait, 0.018 * Math.sin(Math.PI * u) * wait, 0]; feet[to > 0 ? "L" : "R"] = [-0.045 * out * (1 - e) * wait, 0, 0]; }
    const q = this.stepOf(k, t); if (q && t < q.t1 && t > q.t0) { // first the foot on the side he goes to, then the other
      const v0 = (t - q.t0) / (q.t1 - q.t0), way = (q.b - q.a) * -this.facing(k); (["L", "R"] as const).forEach((s) => { const v = Math.max(0, Math.min(1, 2 * v0 - ((s === "L") === way > 0 ? 0 : 1))); feet[s] = [feet[s][0] + way * (ease(v) - ease(v0)), feet[s][1] + 0.035 * Math.sin(Math.PI * v), 0]; }); }
    const fore = K.fore + (N.fore - K.fore) * s; if (fore) feet.L = [feet.L[0], feet.L[1] + (K.fore === N.fore ? 0 : 0.03 * Math.sin(Math.PI * s)), LUNGE.foot * fore];   // the left foot goes ahead under the slide
    const w = this.weight(k, t); return { feet, fore, back: K.back + (N.back - K.back) * s - (0.006 + 0.012 * wait) * this.breath(k, t) + 0.08 * Math.max(0, w), wait, leg, hip: 0.04 * w, roll: 0.13 * w, look: wait > 0 ? this.glance(k, t) : [0, this.plan.rail, this.plan.stand] };
  }
  aim(k: number, side: Side, t: number): Aim {
    const l = this.jobs[k][side]; let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].t <= t) a = m; else b = m - 1; } const K = l[a], N = l[Math.min(l.length - 1, a + 1)], u = N.t > K.t ? (t - K.t) / (N.t - K.t) : 0, s = soft(u);
    return { p: add(mix(K.p(t), N.p(t), s), UP, N.arch * 4 * s * (1 - s)), f: unit(mix(K.f(t), N.f(t), s)), n: unit(mix(K.n(t), N.n(t), s)), hold: N.hold, was: K.hold, k: K.hold === N.hold ? 1 : s, turn: s < 0.5 ? K.turn(t) : N.turn(t), free: s < 0.5 ? K.free * (1 - 2 * s) + Math.min(K.free, N.free) * 2 * s : N.free * (2 * s - 1) + Math.min(K.free, N.free) * (2 - 2 * s), low: this.plan.rail + WHEEL.magnets, ...this.standing(k, t) };
  }
}
export { SIZE, dot, sub, mm };
