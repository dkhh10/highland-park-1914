// The whole line of each year: what every man of it does with his hands, and the ends of the line, where wheels come from and go to.
// Order of the operations: sim/scenarios/magneto_[AB].json (docs/sources.md S001 p. 112). jobs.ts has movements for magnets, for bolts run down with a tool,
// for small parts set on the rim and for turning and feeling the wheel. Clamps are set like supports, brass screws and tightening are shown as work with the
// same tool, loading and unloading as hands on the rim: the nearest movement stands in (estimate, D410).
import { Shop, TASK, type Task } from "./jobs";
import type { State } from "./plan";
import type { Track } from "./timeline";

const bolts = (from: number, count: number, turns: number): Task => ({ kind: "bolts", from, count, turns }), set = (from: number, count: number, turns = 1): Task => ({ kind: "spools", from, count, turns }), magnets = (from: number): Task => ({ kind: "magnets", from, count: 4, turns: 1 }), feel: Task = { kind: "align", from: 0, count: 0, turns: 4 };
/** Small parts from number 16 on are clamps: set at the same places, over the supports. */
export const CLAMP = 16;
Object.assign(TASK.A, { 1: set(0, 0), 2: magnets(0), 10: bolts(6, 2, 1), 11: bolts(8, 2, 0), 12: bolts(10, 2, 1), 13: bolts(12, 4, 1), 14: set(0, 8), 15: set(8, 8), 16: set(16, 4), 17: set(20, 4), 18: set(24, 4), 19: set(28, 4), 20: bolts(0, 4, 1), 21: bolts(4, 4, 1), 22: bolts(8, 4, 1), 23: bolts(12, 4, 1), 24: bolts(0, 3, 1), 25: bolts(8, 3, 1), 26: bolts(4, 3, 1), 27: bolts(12, 3, 1), 28: feel, 29: set(0, 0) });
Object.assign(TASK.B, { 1: magnets(0), 9: set(16, 8), 10: set(24, 8), 11: bolts(0, 8, 1), 12: bolts(8, 8, 1), 13: bolts(0, 8, 1), 14: feel });

const upTo = (v: number, most: number): number => Math.max(0, Math.min(most, v));
/** What lies on a wheel when it comes to station n: magnets, bolts that are down, supports and after them clamps. */
export const had = (s: State, n: number): { m: number; b: number; s: number } => s === "A"
  ? { m: upTo((n - 2) * 4, 16), b: n <= 12 ? upTo((n - 7) * 2, 12) : n === 13 ? 12 : 16, s: n <= 15 ? upTo((n - 14) * 8, 16) : 16 + upTo((n - 16) * 4, 16) }
  : { m: upTo((n - 1) * 4, 16), b: n <= 5 ? 0 : n === 6 ? 8 : 16, s: n <= 7 ? 0 : n <= 9 ? (n - 7) * 8 : n === 10 ? 24 : 32 };
/** From here on a man's tool works on bolts and screws that are down already: nothing rises again under it. */
const AGAIN: Record<State, number> = { A: 20, B: 11 };

/** Wheels on the finished side of the slide push one another along it; before the first man they lie in a crate as high as the slide, out of which he draws the next one himself. */
export const FEED = 1, OUT = 5;
/** The simulation's wheels begin at the first man and end at the last: the way to the one and from the other is added here (estimate). `track` is changed. */
export function ends(track: Track): Track {
  if (track.state !== "A") return track; const last = track.stations.length - 1, come = new Map<number, number>(), first = new Set<number>();
  for (const s of track.steps) if (!first.has(s.unit)) { first.add(s.unit); if (s.place === 0) come.set(s.unit, s.t); }
  const queue = [...come].sort((a, b) => a[1] - b[1]), extra: Track["steps"] = []; queue.forEach(([unit, t], j) => { for (let q = FEED; q >= 1; q--) { const at = j - q >= 0 ? queue[j - q][1] + 1.1 : -1e6 + (FEED - q); if (at < t - 0.8) extra.push({ unit, place: -q, t: at }); } if (!extra.some((e) => e.unit === unit)) extra.push({ unit, place: -1, t: -1e6 }); });
  const off = track.ops[last].filter((o) => !o.push); off.forEach((o, j) => { for (let q = 0; q < OUT; q++) { const n = off[j + 1 + q]; if (n) track.steps.push({ unit: o.unit, place: 2 * last + 1 + q, t: n.start }); } });
  track.steps.unshift(...extra); track.steps.sort((a, b) => a.t - b.t); return track;
}

// jobs.ts was written for wheels of the middle of the line and is left as it is: these two of its answers are widened for the rest
interface Inside { state: State; number: number[]; x: number[]; base: Map<number, { t: number; task: Task }[]>; down: Map<string, [number, number]>; wheelX(u: number, t: number): number; before(u: number): { m: number; b: number; s: number }; man(k: number): unknown; from?: Map<number, number>; track: Track; plan: { gap: number } }
const P = Shop.prototype as unknown as Inside, man = P.man;
P.man = function (this: Inside, k: number) { if (this.number[k] < AGAIN[this.state]) return man.call(this, k); const real = this.down; this.down = new Map(); try { return man.call(this, k); } finally { this.down = real; } };
P.before = function (this: Inside, unit: number) {
  if (!this.from) { this.from = new Map(); this.track.ops.forEach((l, k) => l.forEach((o) => { if (!o.push && !this.from!.has(o.unit)) this.from!.set(o.unit, -1); if (!o.push) { const was = this.from!.get(o.unit)!; if (was < 0 || this.number[k] < was) this.from!.set(o.unit, this.number[k]); } })); }
  let n = this.from.get(unit); if (n === undefined) { const x = this.wheelX(unit, 0); n = this.number[0] + this.x.filter((v) => v <= x + 0.02).length; } return had(this.state, n);
};
