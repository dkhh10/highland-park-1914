// What each man's hands do. The start and end of every operation come from the simulation; inside it the movements follow one another in the
// shares of their standard times (docs/research/magneto_estimates.md section 3, thousandths of a minute-hour unit TMU), stretched to the length
// the simulation gives this very operation. A part is in a tray, in a hand, on the wheel or on a tool in a hand: there is no other place for it.
import { FALL, FLAT, RIM, SIZE, WHEEL, add, dot, mix, mul, sub, unit, about, mv, mm, type HoldName, type M, type Side, type V } from "./hand";
import { ACROSS, BOLT, BRACE, DRIVER, PLAN, QUARTER, STEP, STOOP, type State } from "./plan";
import type { Op, Track } from "./timeline";

export interface Aim { p: V; f: V; n: V; hold: HoldName; /** Hold it comes from and how far it has changed. */ was: HoldName; k: number;
  /** A grip leaves this much play (rad, either way) about this axis: a hand rolls round a handle, or stands a little askew at a small part. The arm takes what bends the wrist least. */ turn: V; free: number;
  /** Top of the wheels (m): no forearm goes lower where they lie. */ low: number; /** How far the back is bent against the clip (rad), and how much he only waits (0..1), what he looks at then, which leg bears him (-1 right .. 1 left). */ back: number; wait: number; look: V; leg: number; /** Where his soles are while he steps aside: to the left of where they stand under him, and how high (m), left foot and right. */ feet: { L: [number, number]; R: [number, number] } }
/** How he stands from this moment on. */ interface Stand { t: number; back: number; wait: number }
interface Key { t: number; turn: (t: number) => V; free: number; p: (t: number) => V; f: (t: number) => V; n: (t: number) => V; hold: HoldName; /** How high the hand rises on the way here (m). */ arch: number; even: boolean }
export type Kind = "magnet" | "washer" | "bolt" | "spool";
/** A part in a hand, from the moment it is taken to the moment it is let go; `yaw`: how it is turned (rad about the vertical) at both ends. */
export interface Held { kind: Kind; unit: number; i: number; side: Side; t0: number; t1: number; yaw0: number; yaw1: (t: number) => number }
/** Tray of magnets: taken one after the other. */
export interface Tool { kind: "brace" | "driver"; p: V; q: M; /** Turn of the crank, and of the whole tool about its own upright axis (rad). */ crank: number; yaw: number }
export interface Job { L: Key[]; R: Key[]; stand: Stand[]; held: Held[]; taken: { slot: number; t: number }[]; /** Magnets gone from his tray before the picture begins. */ gone: number; tool: ((t: number) => Tool) | null }

const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * k * (10 - 15 * k + 6 * k * k); }, soft = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
/** Hand over a small part: `dir` the level way its fingers point, falling by `fall`. */
const over = (dir: V, fall = FALL): { f: V; n: V } => { const d = unit([dir[0], 0, dir[2]]); return { f: [d[0] * Math.cos(fall), -Math.sin(fall), d[2] * Math.cos(fall)], n: [-d[0] * Math.sin(fall), -Math.cos(fall), -d[2] * Math.sin(fall)] }; };
export const yaw = (a: number): M => about([0, 1, 0], a);
/** Middle of a magnet on the wheel, from the wheel's middle (m). */
const MID = 0.1214;
const UP: V = [0, 1, 0];
/** The back against the clip (rad, estimates): line_low bends a man 60 degrees, too low to turn a crank before him; with the tool he stands over it, waiting he stands up. */
const OVER: Record<State, { tool: number; lay: number; wait: number }> = { A: { tool: -0.5, lay: -0.12, wait: -0.88 }, B: { tool: -0.12, lay: -0.08, wait: -0.3 } };
/** The geared driver is turned so that its crank stands before his right shoulder and its T-handle lies across his left hand (rad, estimate). */
const ASKEW = 0.62;
/** How high the finger tips hang (m, estimate). */
const HANG: Record<State, number> = { A: 0.73, B: 0.77 };
/** Where the tool stands best: to his left, ahead (m, estimate). In 1913 beyond the middle of the wheel (D396), in 1914 a little to his right, for the crank stands out that way. */
const SPOT: Record<State, [number, number]> = { A: [0, 0.5], B: [0.02, 0.5] };
/** So far to either side a hand goes along with a wheel (m, estimate): one that is further off he lets go, or waits for with the hand held out. */
const REACH = 0.56;
/** Seconds of the plant that the room shows. In 1914 the simulation's men take up their wheels further and further down the chain: 0.85 m before the middle of their places at the start of the record, 0.85 m behind it at the end.
 *  In this stretch nearly all of them stay within a step, and tray, trough and tool lie where they are used (D418). */
export const SHOWN: Record<State, [number, number]> = { A: [0, 600], B: [120, 475] };
/** Going along with the work: at most so far from the middle of his place, no step shorter than this (m), and the time for one (s); estimates. */
const STEPS = { most: 0.25, /** With a tool he does not step to his right: else it would lie before his belly. */ tool: 0, least: 0.05, long: 0.9 };
/** Longer than this without work (s) and he lets his hands down. */
const PAUSE = 1.7;

/** What lies on the wheel when it comes to a station, and which four or eight are worked there. Stations of both lines by number. */
export interface Task { kind: "magnets" | "align" | "bolts" | "spools" | "both"; from: number; count: number; /** Quarter turns he gives it when the work is done. */ turns: number }
export const TASK: Record<State, Record<number, Task>> = {
  A: { 3: { kind: "magnets", from: 4, count: 4, turns: 1 }, 4: { kind: "magnets", from: 8, count: 4, turns: 1 }, 5: { kind: "magnets", from: 12, count: 4, turns: 1 }, 6: { kind: "align", from: 0, count: 0, turns: 4 }, 7: { kind: "bolts", from: 0, count: 2, turns: 0 }, 8: { kind: "bolts", from: 2, count: 2, turns: 1 }, 9: { kind: "bolts", from: 4, count: 2, turns: 0 } },
  B: { 2: { kind: "magnets", from: 4, count: 4, turns: 1 }, 3: { kind: "magnets", from: 8, count: 4, turns: 1 }, 4: { kind: "magnets", from: 12, count: 4, turns: 1 }, 5: { kind: "both", from: 0, count: 8, turns: 1 }, 6: { kind: "bolts", from: 8, count: 8, turns: 1 }, 7: { kind: "spools", from: 0, count: 8, turns: 1 }, 8: { kind: "spools", from: 8, count: 8, turns: 1 } },
};
interface Turn { t0: number; t1: number; a: number; b: number }
interface Shift { t0: number; t1: number; a: number; b: number }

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
    if (state === "B" && track.seconds > SHOWN.B[1]) track.ops.forEach((l, k) => { // he steps to the middle of the way his next wheel goes while he works at it
      const out: Shift[] = []; let at = 0; l.forEach((o, n) => { const m = track.chain.get(o.unit)! + (track.speed * (o.start + o.end)) / 2 - this.x[k], f = this.facing(k), kind = TASK.B[this.number[k]].kind, near = kind === "bolts" || kind === "both" ? STEPS.tool : STEPS.most, to = f * Math.max(-STEPS.most, Math.min(near, f * m)); if (!n) { at = to; out.push({ t0: -1e9, t1: -1e9 + 1, a: to, b: to }); return; } if (Math.abs(to - at) < STEPS.least) return; const free = o.start - l[n - 1].end, t0 = free > STEPS.long + 0.2 ? o.start - STEPS.long - 0.1 : l[n - 1].end; out.push({ t0, t1: t0 + STEPS.long, a: at, b: to }); at = to; }); this.steps[k] = out;
    });
    if (state === "A") this.slides();
    track.stations.forEach((_, k) => track.ops[k].forEach((o) => { if (o.push) return; const l = this.base.get(o.unit) ?? []; l.push({ t: o.start, task: TASK[state][this.number[k]] }); this.base.set(o.unit, l); }));
    track.stations.forEach((_, k) => this.jobs.push(this.man(k)));
  }
  private readonly steps: Shift[][] = [];
  private stepOf(k: number, t: number): Shift | null { const l = this.steps[k]; if (!l) return null; let s = l[0]; for (const q of l) { if (q.t0 > t) break; s = q; } return s; }
  /** Where man k stands along the line now (m): `x` is the middle of his place, there his tray, trough and tool lie. */
  place(k: number, t: number): number { const s = this.stepOf(k, t); return this.x[k] + (s ? s.a + (s.b - s.a) * ease((t - s.t0) / (s.t1 - s.t0)) : 0); }
  /** What lies at his place, in his own axes now. */
  kit(k: number, p: V, t: number): V { return [p[0] + (this.place(k, t) - this.x[k]) * this.facing(k), p[1], p[2]]; }
  /** Side of the line: -1 far from the visitor, facing him; 1 next to him. */
  facing(k: number): number { return this.state === "A" ? -1 : this.track.side[k] === 1 ? 1 : -1; }

  // ------------------------------------------------ wheels
  private at(place: number): number { return (place / 2 - (this.track.stations.length - 1) / 2) * this.plan.gap; }
  /** Wheels on the slide: the simulation lets a row of them move up in one moment; the picture gives that push 0.75 s out of the work that follows (estimate). A push that the simulation times is shown in its own time. */
  private slides(): void {
    const by = new Map<number, { place: number; t: number }[]>(); for (const s of this.track.steps) { const l = by.get(s.unit) ?? []; l.push(s); by.set(s.unit, l); }
    for (const [u, l] of by) { const out: Shift[] = [{ t0: -1e9, t1: -1e9, a: this.at(l[0].place), b: this.at(l[0].place) }]; for (let i = 1; i < l.length; i++) { const k = (l[i].place - 1) / 2, own = Number.isInteger(k) ? this.track.ops[k]?.find((o) => o.push && o.unit === u && Math.abs(o.end - l[i].t) < 0.05) : undefined; const t0 = own ? own.start + (own.end - own.start) * 0.36 : l[i].t; out.push({ t0, t1: own ? own.end : t0 + 0.75, a: this.at(l[i - 1].place), b: this.at(l[i].place) }); } this.shifts.set(u, out); }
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
    const at = this.on.get(`${unit}:${kind}:${i}`); if (at !== undefined) return t >= at; const list = this.base.get(unit), n = this.before(unit); void list; const m = kind === "spool" ? n.s : n.m; return i < m;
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
    const { track, plan } = this, job: Job = { L: [], R: [], stand: [], held: [], taken: [], gone: 0, tool: null }, ops = track.ops[k], task = TASK[this.state][this.number[k]], south = this.facing(k) > 0;
    type Dir = (t: number) => { f: V; n: V };
    const key = (side: Side, t: number, p: (t: number) => V, dir: Dir, hold: HoldName, arch = 0, even = false, turn: (t: number) => V = () => UP, free = /magnet/.test(hold) ? 0 : 0.5): void => { job[side].push({ t, p, f: (u) => dir(u).f, n: (u) => dir(u).n, hold, arch, even, turn, free }); };
    const stand = (t: number, back: number, wait = 0): void => { job.stand.push({ t, back, wait }); };
    const stay = (side: Side, t: number, hold?: HoldName): void => { const l = job[side][job[side].length - 1]; if (l) job[side].push({ ...l, t, hold: hold ?? l.hold, arch: 0 }); };
    // hand on the rim: psi from the point next to him towards his left; `from`: fixed to the wheel since that moment
    const rim = (side: Side, t: number, unit: number, psi: number, arch = 0.03, since?: number): void => {
      const w = (u: number): number => psi + (since === undefined ? 0 : this.wheelYaw(unit, since) - this.wheelYaw(unit, u)), inward = (u: number): V => [-Math.sin(w(u)), 0, Math.cos(w(u))];
      const r = WHEEL.r - (RIM.outer + RIM.inner) / 2; key(side, t, (u) => { const h = this.hub(k, unit, u), i = inward(u); const x = h[0] - i[0] * r, far = Math.abs(x) - REACH; return [far > 0 ? Math.sign(x) * REACH : x, h[1] + (RIM.top + RIM.side) / 2 + Math.max(0, Math.min(0.05, far * 0.5)), h[2] - i[2] * r]; }, (u) => over(add(inward(u), [0, 0, 1], 0.7), RIM.fall), "rim", arch);
    };
    const idle = (side: Side, t: number): void => { const s = side === "L" ? 1 : -1; key(side, t, () => [s * 0.27, plan.rail - 0.03, this.plan.stand - 0.24], () => over([-s * 0.35, 0, 1], 0.5), "open", 0.02); };
    // nothing to do: he straightens up and lets his arms hang until shortly before the next piece of work
    const calm = task.kind === "bolts" || task.kind === "both" ? OVER[this.state].tool : STOOP[this.state].set, first = task.kind === "both" ? STOOP[this.state].set : calm;
    const pause = (a: number, b: number): void => { const w = OVER[this.state].wait; const brief = b - a < 1.9, half = (a + b) / 2; if (brief) b += 0.25; stand(a, calm); if (brief) stand(half, w, 1); else { stand(a + 0.9, w, 1); stand(b - 1, w, 1); } stand(b + 0.1, first); for (const [side, s] of [["L", 1], ["R", -1]] as const) { const p = (): V => [s * 0.255, HANG[this.state], 0.13], d: Dir = () => ({ f: unit([-s * 0.05, -1, 0.22]), n: [-s, 0, 0] }), lag = side === "L" ? 0.1 : 0, up = (): V => [s * 0.21, plan.rail + 0.07, 0.36], level: Dir = () => over([-s * 0.2, 0, 1], 0.35); key(side, a + 0.3 + lag, up, level, "open"); if (brief) { key(side, half - 0.08 + lag / 2, p, d, "open"); key(side, half + 0.38 + lag / 2, p, d, "open"); } else { key(side, a + 0.95 + lag, p, d, "open"); key(side, b - 0.8 + lag, p, d, "open"); } key(side, b - 0.32 + lag, up, level, "open"); } };
    const turnBy = (unit: number, t0: number, t1: number, q: number): void => { const l = this.turns.get(unit) ?? [], a = l.length ? l[l.length - 1].b : 0; l.push({ t0, t1, a, b: a - q }); this.turns.set(unit, l); };

    /** A quarter turn with both hands on the rim, or with one; `dir` -1: the other way round. */
    const quarter = (unit: number, t0: number, t1: number, only?: Side, dir = 1): void => {
      const a = t0 + (t1 - t0) * 0.38, b = t0 + (t1 - t0) * 0.94, lean = Math.max(-0.5, Math.min(0.5, -2 * this.hub(k, unit, a)[0])), d = QUARTER;   // where the wheel lies to one side he takes hold nearer to himself
      turnBy(unit, a, b, dir * QUARTER);
      // the right hand alone: that quarter of the rim which stays nearest to where it works easily, a little to his right before him
      const near = (): number => { const [x, , z] = this.hub(k, unit, a); let best = 0, low = Infinity; for (let p = -2.6; p < 1; p += 0.05) { let c = 0; for (let j = 0; j <= 4; j++) { const w = p + (dir * d * j) / 4; c += (x + WHEEL.r * Math.sin(w) + 0.14) ** 2 + (z - WHEEL.r * Math.cos(w) - 0.42) ** 2; } if (c < low) { low = c; best = p; } } return best; };
      const A: Record<Side, number> = { L: 0.15, R: -1.75 }; for (const s of ["L", "R"] as const) { if (only && s !== only) continue; const from = only ? near() : lean + (dir > 0 ? A[s] : -A[s === "L" ? "R" : "L"]); rim(s, a, unit, from, 0.035, a); rim(s, b, unit, from, 0, a); }
    };
    const dirAt = (p: V): V => { const d: V = [p[0] * 0.35, 0, p[2]]; return unit(d); };

    /** One magnet: laid in, washer and bolt taken from the trough, the bolt put through and turned in twice by hand. */
    const magnet = (unit: number, i: number, slot: number, t0: number, t1: number): void => {
      const T = (x: number): number => t0 + (t1 - t0) * x, mid = MID, column = 7 - (slot % 8), row = slot >= 8 ? 1 : 0;
      const tray: V = [plan.tray[0] + (column - 3.5) * 0.0505 * 0.98, plan.tray[1] + 0.0127 + 0.009, plan.tray[2] + (row ? 0.062 : -0.062)], ahead: Dir = () => over([0, 0, 1], FLAT);
      const laid = (u: number): V => this.spot(k, unit, i, mid, WHEEL.seat + 0.009, u), inward: Dir = (u) => { const a = this.angle(k, unit, i, u); return over([-Math.cos(a), 0, Math.sin(a)], FLAT); };
      job.taken.push({ slot, t: T(0.14) });
      key("R", T(0.12), (u) => this.kit(k, tray, u), ahead, "magnetOpen", 0.05); key("R", T(0.14), (u) => this.kit(k, tray, u), ahead, "magnet");
      key("R", T(0.265), (u) => add(laid(u), UP, 0.035), inward, "magnet", 0.06); key("R", T(0.32), laid, inward, "magnet"); key("R", T(0.332), laid, inward, "magnetOpen");
      job.held.push({ kind: "magnet", unit, i, side: "R", t0: T(0.14), t1: T(0.32), yaw0: Math.PI / 2, yaw1: (u) => this.angle(k, unit, i, u) }); this.on.set(`${unit}:magnet:${i}`, T(0.32));
      // left hand on the rim, then for the washer
      rim("L", T(0.12), unit, 0.75); rim("L", T(0.31), unit, 0.75, 0);
      const box = (x: number): V => [plan.trough[0] + x, plan.heap + 0.012, plan.trough[2] - 0.04 + (((i * 7) % 5) - 2) * 0.012], bolts = box(-0.125 + (((i * 3) % 4) - 1.5) * 0.02), washers = box(0.03 + (((i * 5) % 4) - 1.5) * 0.02), far: Dir = () => over([0.12, 0, 1], FALL + 0.12);
      key("R", T(0.475), (u) => this.kit(k, bolts, u), far, "loose", 0.07); key("R", T(0.492), (u) => this.kit(k, bolts, u), far, "bolt"); key("L", T(0.47), (u) => this.kit(k, washers, u), far, "loose", 0.07); key("L", T(0.49), (u) => this.kit(k, washers, u), far, "washer");
      // washer onto the bolt, held before him
      const meet = (u: number): V => { const h = this.hub(k, unit, u); return [h[0] * 0.6 + 0.01, plan.rail + 0.115, this.plan.stand - 0.05]; }, fromRight: Dir = () => over([0.3, 0, 1], 0.85), fromLeft: Dir = () => over([-1, 0, 0.35], 0.12);
      key("L", T(0.605), meet, fromLeft, "washer", 0.06); key("R", T(0.61), (u) => add(meet(u), UP, BOLT.grip + 0.012), fromRight, "bolt", 0.07); key("R", T(0.655), (u) => add(meet(u), UP, 0.0055), fromRight, "bolt"); key("L", T(0.655), meet, fromLeft, "washer"); key("L", T(0.67), (u) => add(meet(u), [0.012, 0, 0]), fromLeft, "loose");
      job.held.push({ kind: "washer", unit, i, side: "L", t0: T(0.49), t1: T(0.655), yaw0: 0, yaw1: () => 0 }, { kind: "washer", unit, i, side: "R", t0: T(0.655), t1: T(0.79), yaw0: 0, yaw1: () => 0 });
      // into its hole, turned in: four half turns between thumb and fingers
      const high = BOLT.started + 2 * BOLT.turn, hole = (y: number) => (u: number): V => this.spot(k, unit, i, WHEEL.bolt, WHEEL.magnets + BOLT.washer + y + BOLT.grip - BOLT.shank, u), to: Dir = () => over(dirAt(hole(0)(T(0.8)))), twist = (a: number): Dir => () => over(mv(yaw(a), dirAt(hole(0)(T(0.8)))));
      key("R", T(0.745), hole(high + 0.02), to, "bolt", 0.02); key("R", T(0.79), hole(high), twist(0.3), "boltL");
      const a = 0.793, w = (0.975 - a) / 4, turnIn = (u: number): number => { let q = 0; for (let j = 0; j < 4; j++) q += soft((u - T(a + w * j)) / (T(w * 0.58) - T(0))); return -q * Math.PI; };
      for (let j = 0; j < 4; j++) { const s = a + w * j, y = high - ((j + 1) * (high - BOLT.started)) / 4; key("R", T(s), hole(y + (high - BOLT.started) / 4), twist(0.3), "boltL"); key("R", T(s + w * 0.58), hole(y), twist(-0.3), "boltR"); if (j < 3) key("R", T(s + w * 0.74), hole(y + 0.002), twist(0), "loose"); }
      key("R", T(0.985), hole(BOLT.started + 0.004), to, "loose");
      job.held.push({ kind: "bolt", unit, i, side: "R", t0: T(0.492), t1: T(a), yaw0: 0, yaw1: () => 0 }); this.on.set(`${unit}:washer:${i}`, T(0.79)); this.on.set(`${unit}:bolt:${i}`, T(a)); this.twirl.set(`${unit}:${i}`, { t0: T(a), t1: T(0.975), turn: turnIn, high });
      // the left hand keeps the magnet down meanwhile
      const poles = (u: number): V => this.spot(k, unit, i, 0.157, WHEEL.magnets, u), across: Dir = () => over([-0.7, 0, 1], 0.5); key("L", T(0.78), poles, across, "press", 0.03); key("L", T(0.985), poles, across, "press");
    };
    /** Do the magnets lie true: fingertips on the poles, a push here and there. */
    const feel = (unit: number, t0: number, t1: number): void => {
      const T = (x: number): number => t0 + (t1 - t0) * x; for (const [s, xs] of [["L", [0.34, 0.12]], ["R", [-0.34, -0.12]]] as [Side, number[]][]) { const sign = s === "L" ? 1 : -1; xs.forEach((x, j) => { const spot = (y: number, r: number) => (u: number): V => { const h = this.hub(k, unit, u); return [h[0] + r * Math.sin(x * 1.7), h[1] + WHEEL.magnets + y, h[2] - r * Math.cos(x * 1.7)]; }, d: Dir = () => over([-sign * 0.3, 0, 1], 0.55), a = j ? 0.58 : 0.18; key(s, T(a), spot(0, 0.16), d, "press", j ? 0.018 : 0.03); key(s, T(a + 0.1), spot(0, 0.153), d, "press"); key(s, T(a + 0.24), spot(0, 0.16), d, "press"); }); }
    };
    // ---- the tool, and both hands on it
    interface TK { t: number; p: (t: number) => V; /** Lying (1) or upright (0). */ flat: number; yaw: number; arch: number; /** How far it swings out ahead of him on the way here, clear of his face (m). */ out?: number } const tk: TK[] = [], cranks: { t0: number; t1: number; revs: number }[] = [], kind = this.state === "A" ? "brace" as const : "driver" as const, spec = kind === "brace" ? BRACE : DRIVER, askew = kind === "brace" ? 0 : ASKEW;
    const start = kind === "brace" ? Math.PI / 2 : 0.6, crankAt = (t: number): number => { let a = start; for (const c of cranks) if (t >= c.t0) a -= this.run(Math.min(1, (t - c.t0) / (c.t1 - c.t0))) * c.revs * 2 * Math.PI; return a; };
    const toolAt = (t: number): Tool => { let i = 0; while (i < tk.length - 1 && tk[i + 1].t <= t) i++; const a = tk[i], b = tk[Math.min(tk.length - 1, i + 1)], s = b.t > a.t ? ease((t - a.t) / (b.t - a.t)) : 0, yaw = a.yaw + (b.yaw - a.yaw) * s; return { kind, p: add(mix(a.p(t), b.p(t), s), [0, b.arch, b.out ?? 0], 4 * s * (1 - s)), q: mm(about(UP, yaw), about([0, 0, 1], (-Math.PI / 2) * (a.flat + (b.flat - a.flat) * s))), crank: crankAt(t), yaw }; };
    interface Grip { p: V; f: V; n: V; turn: V }
    /** Fingers round a bar that points along `bar`, as near as can be ahead of him and to `to`. */
    const round = (p: V, bar: V, to: V): Grip => { const f = unit(add(to, bar, -dot(to, bar))); return { p, f, n: [bar[1] * f[2] - bar[2] * f[1], bar[2] * f[0] - bar[0] * f[2], bar[0] * f[1] - bar[1] * f[0]], turn: bar }; };
    // the left hand on the head: over the knob of the brace, or round the T-handle, palm down
    const headAim = (t: number): Grip => { const o = toolAt(t), up = mv(o.q, UP); return kind === "brace" ? { p: add(o.p, up, BRACE.knob), f: mv(o.q, unit([-0.55, 0, 1])), n: mul(up, -1), turn: up } : { p: add(o.p, up, DRIVER.tee), f: [-Math.cos(o.yaw), 0, Math.sin(o.yaw)], n: [0, -1, 0], turn: [Math.sin(o.yaw), 0, Math.cos(o.yaw)] }; };
    const crankAim = (t: number): Grip => { const o = toolAt(t), c = Math.cos(o.crank), s = Math.sin(o.crank); return kind === "brace" ? round(add(o.p, mv(o.q, [BRACE.crank * c, BRACE.at, -BRACE.crank * s])), mv(o.q, UP), [0.68, 0, 0.73]) : round(add(o.p, mv(o.q, [-DRIVER.out, DRIVER.at + DRIVER.crank * s, -DRIVER.crank * c])), mv(o.q, [1, 0, 0]), [0, -0.25, 1]); };
    /** To lift the driver and lay it down he takes it by the spindle, below the gears. */
    const shankAim = (t: number): Grip => { const o = toolAt(t), up = mv(o.q, UP); return round(add(o.p, up, DRIVER.shank), up, [0.3, 0, 1]); };
    const onTool = (side: Side, t: number, arch = 0.03, hold?: HoldName, shank = false): void => { const g = side === "L" ? headAim : shank ? shankAim : crankAim; key(side, t, (u) => g(u).p, (u) => g(u), hold ?? (side === "R" ? "bar" : kind === "brace" ? "knob" : "bar"), arch, true, (u) => g(u).turn, 0.9); };
    /** Bolts run down one after the other; between two groups of four the wheel is turned on with the free hand. The right hand fetches the tool and lays it down; the left is on its head only while it stands upright. */
    const bolts = (unit: number, from: number, count: number, t0: number, t1: number, turns: number): void => {
      const by = kind === "driver", back = OVER[this.state], groups = Math.ceil(count / 4), wPick = 64, wLay = 66, wBolt = kind === "brace" ? 170 : 71.4, wTurn = 32, total = wPick + wLay + count * wBolt + (groups - 1) * wTurn + turns * wTurn; let t = t0; const u1 = (t1 - t0) / total, step = (w: number): number => (t += u1 * w);
      const rest = (u: number): V => this.kit(k, plan.rest, u), tip = (i: number, y: number) => (u: number): V => this.spot(k, unit, i, WHEEL.bolt, WHEEL.magnets + BOLT.washer + BOLT.head + (this.bolt(unit, i, u).rise) - 0.0058 + spec.tip + y, u);
      const free = (at: number, arch?: number): void => (by ? key("L", at, () => [0.37, plan.rail + 0.03, 0.4], () => over([-0.2, 0, 1], 0.45), "open", arch ?? 0.03) : rim("L", at, unit, at < t0 + u1 * 60 ? 0.8 : 0.45, arch)); const g = t + u1 * 34; stand(t, first); stand(g, back.lay); stand(g + u1 * 22, back.tool);
      tk.push({ t: t - 1e-3, p: rest, flat: 1, yaw: 0, arch: 0 }, { t: g, p: rest, flat: 1, yaw: 0, arch: 0 }); free(t + u1 * 20); onTool("R", g - 0.05, 0.05, "open", by); onTool("R", g, 0, undefined, by); free(g + u1 * 6, 0); step(wPick);
      const turnUnder = (last: number, dir: number): void => { const a = t, b = step(wTurn), away = tip(last, 0.03), up: TK = { t: a + (b - a) * 0.25, p: (u) => add(this.hold0(k, unit, u), UP, away(a)[1]), flat: 0, yaw: askew, arch: 0 }; tk.push(up); quarter(unit, a, b, "R", dir); onTool("L", a, 0); onTool("L", b, 0); tk.push({ ...up, t: b }); };
      // which bolts: the open ones that lie best; the wheel is turned the way that brings the next four there
      const mine = new Set<number>(), long = u1 * wBolt * 4; let lead = 0, i = 0;
      for (let j = 0; j < count; j++) {
        const n = Math.min(4, count - j); if (j && j % 4 === 0) { const s = t + u1 * wTurn, [p, q] = [1, -1].map((d) => this.lie(k, unit, n, s, s + long, -d * QUARTER, mine)), dir = q.cost < p.cost - 1e-6 ? -1 : 1; turnUnder(i, dir); lead = (dir > 0 ? p : q).first; } else if (!j) lead = this.lie(k, unit, n, t, t + long, 0, mine).first;
        i = (lead + (j % 4)) % 16; mine.add(i);
        const a = t, b = step(wBolt), s = a + (b - a) * (by ? 0.3 : 0.12), e = b - (b - a) * 0.03, over0 = s - (b - a) * (by && !j ? 0.24 : 0.05); this.down.set(`${unit}:${i}`, [s, e]); cranks.push({ t0: s, t1: e, revs: spec.revs });
        tk.push({ t: over0, p: tip(i, 0.028), flat: 0, yaw: askew, arch: j ? 0.02 : by ? 0.03 : 0.1 }, { t: s, p: tip(i, 0), flat: 0, yaw: askew, arch: 0 }, { t: b, p: tip(i, 0), flat: 0, yaw: askew, arch: 0 });
        if (by && !j) { onTool("L", over0, 0.05); onTool("R", over0 + u1 * 2, 0, undefined, true); onTool("R", s, 0.03); } else onTool("R", s - (b - a) * 0.05, 0.02); onTool("L", s, 0); onTool("R", b, 0); onTool("L", b, 0);
      }
      mine.forEach((b) => this.worked(unit).add(b)); for (let q = 0; q < turns; q++) turnUnder(i, this.onward(k, unit, t));
      const c = t, b = step(wLay), g2 = b - u1 * 20; let off = c; if (by) { off = c + u1 * 13; const o = tk[tk.length - 1]; tk.push({ ...o, t: off }); onTool("R", off, 0.03, undefined, true); onTool("L", off, 0); }
      tk.push({ t: g2, p: rest, flat: 1, yaw: 0, arch: by ? 0.03 : 0.1, out: by ? 0.07 : 0 }); onTool("R", g2, 0, undefined, by); onTool("R", g2 + 0.04, 0, "open", by); free(by ? off + u1 * 12 : off + u1 * 18); free(g2, 0); stand(off, back.tool); stand(g2 - u1 * 4, back.lay); stand(b, back.tool); job.tool = toolAt;
    };
    /** Supports of the magnets: small brass spools, one in each hand, set on the holes of the rim. */
    const spools = (unit: number, from: number, count: number, t0: number, t1: number, turns: number): void => {
      const pairs = count / 2, total = pairs * 2 * 55 + (1 + turns) * 27.5; let t = t0; const step = (w: number): number => (t += ((t1 - t0) * w) / total);
      for (let j = 0; j < pairs; j++) { if (j === pairs / 2) { const a = t; quarter(unit, a, step(27.5)); }
        const a = t, b = step(110), T = (x: number): number => a + (b - a) * x; for (const s of ["R", "L"] as const) { const i = from + j * 2 + (s === "L" ? 0 : 1), sg = s === "L" ? 1 : -1, lag = s === "L" ? 0 : 0.05, src: V = [plan.trough[0] - 0.05 + sg * 0.045 + ((j * 3) % 4) * 0.01, plan.heap + 0.012, plan.trough[2] + (j % 3) * 0.015], far: Dir = () => over([-sg * 0.15, 0, 1], FALL + 0.1), put = (y: number) => (u: number): V => this.spot(k, unit, i + 0.5, WHEEL.hole, WHEEL.rim + 0.009 + y, u), d: Dir = () => over([-sg * 0.45, 0, 1]);
          key(s, T(0.2 + lag), (u) => this.kit(k, add(src, UP, 0.08), u), far, "loose", 0.04); key(s, T(0.27 + lag), (u) => this.kit(k, src, u), far, "loose"); key(s, T(0.3 + lag), (u) => this.kit(k, src, u), far, "bolt"); key(s, T(0.36 + lag), (u) => this.kit(k, add(src, UP, 0.12), u), far, "bolt"); key(s, T(0.62 + lag), put(0.03), d, "bolt", 0.02); key(s, T(0.76 + lag), put(0), d, "bolt"); key(s, T(0.8 + lag), put(0), d, "loose"); key(s, T(0.86 + lag), put(0.03), d, "loose");
          job.held.push({ kind: "spool", unit, i, side: s, t0: T(0.3 + lag), t1: T(0.76 + lag), yaw0: 0, yaw1: () => 0 }); this.on.set(`${unit}:spool:${i}`, T(0.76 + lag)); } }
      for (let q = 0; q < turns; q++) { const a = t; quarter(unit, a, step(27.5), undefined, this.onward(k, unit, a)); }
    };

    const facingNow = (o: Op): void => { const l = this.turns.get(o.unit); const c = (task.from + 1.5) * STEP; if (!l && task.kind !== "align" && task.kind !== "both") this.turns.set(o.unit, [{ t0: -1e9, t1: -1e9 + 1, a: (south ? -1 : 1) * Math.PI / 2 - c, b: (south ? -1 : 1) * Math.PI / 2 - c }]); else if (!l) this.turns.set(o.unit, [{ t0: -1e9, t1: -1e9 + 1, a: (south ? -1 : 1) * Math.PI / 2 - 1.5 * STEP, b: (south ? -1 : 1) * Math.PI / 2 - 1.5 * STEP }]); };
    let slot = k % 3; job.gone = slot; stand(-1e3, OVER[this.state].wait, 1); for (const [side, s] of [["L", 1], ["R", -1]] as const) key(side, -1e3, () => [s * 0.255, HANG[this.state], 0.13], () => ({ f: unit([-s * 0.05, -1, 0.22]), n: [-s, 0, 0] }), "open");
    ops.forEach((o, n) => {
      const move = (unit: number, t: number): Shift | undefined => this.shifts.get(unit)?.find((s) => Math.abs(s.t0 - t) < 0.05 && s.t1 > s.t0);
      if (o.push) { // pushed on in his own time if there is room; if not he stands with his hands on it until there is
        const moved = this.shifts.get(o.unit)?.find((s) => s.t1 > o.start && s.t0 < o.end && s.t0 > o.start - 0.01); rim("R", o.start + (o.end - o.start) * 0.34, o.unit, -1.0, 0.04); rim("L", o.start + (o.end - o.start) * 0.34, o.unit, 0.3, 0.04); rim("R", o.end, o.unit, -1.0, 0); rim("L", o.end, o.unit, 0.3, 0);
        const next = ops[n + 1]; const gap = next ? next.start - o.end : 0;
        // the wheel is through, or there is no room for it yet: he waits, and has his hands on both wheels again when the next one comes
        if (next && gap > PAUSE) { pause(o.end, next.start - 0.5); if (!moved) rim("L", next.start - 0.03, o.unit, 0.3, 0.04); rim("R", next.start - 0.03, next.unit, -0.75, 0.04); } else if (!moved && next && gap > 1.2) { rim("R", next.start - 0.55, o.unit, -1.0, 0); rim("R", next.start - 0.02, next.unit, -0.75, 0.05); }
        return;
      }
      facingNow(o); let t0 = o.start; const s = move(o.unit, o.start);
      if (s) { // the wheel comes to him: the right hand draws it, the left sends the last one on
        const outUnit = [...this.shifts].find(([, l]) => l.some((x) => Math.abs(x.t0 - o.start) < 0.05 && Math.abs(x.a - this.at(2 * k)) < 1e-6))?.[0], out = outUnit !== undefined; if (!n) { rim("R", -900, o.unit, -0.75, 0); if (out) rim("L", -900, outUnit, 0.1, 0); } rim("R", s.t0, o.unit, -0.75, 0); rim("R", s.t1, o.unit, -0.75, 0); if (outUnit !== undefined) { rim("L", s.t0, outUnit, 0.1, 0); rim("L", s.t1, outUnit, 0.1, 0); } else { if (s.b - s.a < 0.45) rim("L", s.t0 + 0.02, o.unit, 0.2, 0.03); rim("L", s.t1, o.unit, 0.2, 0); } t0 = s.t1;
      } else if (!n) { stand(o.start - 0.75, OVER[this.state].wait, 1); stand(o.start, first); for (const [side, s] of [["L", 1], ["R", -1]] as const) { stay(side, o.start - 0.8); key(side, o.start - 0.3, () => [s * 0.21, plan.rail + 0.07, 0.36], () => over([-s * 0.2, 0, 1], 0.35), "open"); idle(side, o.start); } } else { stay("L", o.start); stay("R", o.start); }
      if (task.kind === "magnets") { const w = 151.1, total = 4 * w + 27.5, d = (o.end - t0) / total; for (let j = 0; j < 4; j++) magnet(o.unit, task.from + [1, 2, 0, 3][j], (slot++) % 16, t0 + j * w * d, t0 + (j + 1) * w * d); quarter(o.unit, o.end - 27.5 * d, o.end, undefined, this.onward(k, o.unit, o.end - 27.5 * d)); }
      else if (task.kind === "align") { const d = (o.end - t0) / (121 + 4 * 27.5); let t = t0; for (let q = 0; q < 4; q++) { feel(o.unit, t, t + 30.25 * d); t += 30.25 * d; quarter(o.unit, t, t + 27.5 * d); t += 27.5 * d; } }
      else if (task.kind === "bolts") bolts(o.unit, task.from, task.count, t0, o.end, task.turns);
      else if (task.kind === "both") { const a = 121 + 4 * 27.5, b = 60 + 8 * 71.4 + 2 * 27.5, d = (o.end - t0) / (a + b); let t = t0; for (let q = 0; q < 4; q++) { feel(o.unit, t, t + 30.25 * d); t += 30.25 * d; quarter(o.unit, t, t + 27.5 * d); t += 27.5 * d; } bolts(o.unit, 0, 8, t, o.end, 1); }
      else spools(o.unit, task.from, task.count, t0, o.end, task.turns);
      { const next = ops[n + 1]; if (this.state === "A" && next && !next.push && next.start - o.end > PAUSE) { pause(o.end + 0.1, next.start - 0.4); rim("R", next.start - 0.03, next.unit, -0.75, 0.04); } }
      if (this.state === "B") { const next = ops[n + 1]; if (!next || next.start - o.end > PAUSE) pause(o.end + 0.1, next?.start ?? 1e9); else { idle("L", Math.min(o.end + 0.6, (next?.start ?? 1e9) - 0.02)); idle("R", Math.min(o.end + 0.65, (next?.start ?? 1e9) - 0.02)); } }
    });
    for (const l of [job.L, job.R, job.stand]) l.sort((a, b) => a.t - b.t);
    if (!job.tool && (task.kind === "bolts" || task.kind === "both")) { tk.push({ t: 0, p: (u) => this.kit(k, plan.rest, u), flat: 1, yaw: 0, arch: 0 }); job.tool = toolAt; }
    return job;
  }
  /** Bolts still between thumb and fingers: turned in by hand. */
  readonly twirl = new Map<string, { t0: number; t1: number; turn: (t: number) => number; high: number }>();
  /** Where the tool is held while the wheel is turned under it. */
  private hold0(k: number, unit: number, t: number): V { const h = this.hub(k, unit, t); return [Math.max(0.05, Math.min(0.2, h[0] + 0.1)), 0, h[2] - 0.02]; }

  /** His back, and whether he only waits. Then he shifts his weight from leg to leg and looks along the line to where the next wheel comes from. */
  standing(k: number, t: number): Pick<Aim, "back" | "wait" | "look" | "leg" | "feet"> {
    const l = this.jobs[k].stand; let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].t <= t) a = m; else b = m - 1; } const K = l[a], N = l[Math.min(l.length - 1, a + 1)], s = N.t > K.t ? ease((t - K.t) / (N.t - K.t)) : 0, w = t * 0.55 + k * 2.4;
    const q = this.stepOf(k, t), feet: Aim["feet"] = { L: [0, 0], R: [0, 0] }; if (q && t < q.t1 && t > q.t0) { // first the foot on the side he goes to, then the other
      const u = (t - q.t0) / (q.t1 - q.t0), to = (q.b - q.a) * -this.facing(k); (["L", "R"] as const).forEach((s) => { const v = Math.max(0, Math.min(1, 2 * u - ((s === "L") === to > 0 ? 0 : 1))); feet[s] = [to * (ease(v) - ease(u)), 0.035 * Math.sin(Math.PI * v)]; }); }
    return { feet, back: K.back + (N.back - K.back) * s, wait: K.wait + (N.wait - K.wait) * s, leg: Math.tanh(2.6 * Math.sin(w)), look: [this.facing(k) * (1.15 + 0.35 * Math.sin(w * 0.73 + 1)), this.plan.rail + 0.12 + 0.1 * Math.sin(w * 0.41), this.plan.stand + 0.1] };
  }
  aim(k: number, side: Side, t: number): Aim {
    const l = this.jobs[k][side]; let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m].t <= t) a = m; else b = m - 1; } const K = l[a], N = l[Math.min(l.length - 1, a + 1)], u = N.t > K.t ? (t - K.t) / (N.t - K.t) : 0, s = soft(u);
    return { p: add(mix(K.p(t), N.p(t), s), UP, N.arch * 4 * s * (1 - s)), f: unit(mix(K.f(t), N.f(t), s)), n: unit(mix(K.n(t), N.n(t), s)), hold: N.hold, was: K.hold, k: K.hold === N.hold ? 1 : s, turn: s < 0.5 ? K.turn(t) : N.turn(t), free: s < 0.5 ? K.free * (1 - 2 * s) + Math.min(K.free, N.free) * 2 * s : N.free * (2 * s - 1) + Math.min(K.free, N.free) * (2 - 2 * s), low: this.plan.rail + WHEEL.magnets, ...this.standing(k, t) };
  }
}
export { SIZE, dot, sub, mm };
