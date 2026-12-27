// 1913: the way of the visitor's own car out of the hall (F149, F169, D311). It is one car, and it is known a minute before when it will be finished. So its way in time is looked for beforehand (pace.ts), past the
// trucks as they are planned; the trucks then see it as a thing on the ground with a timetable and look for their ways round it (rounds.ts), and it sets off and goes by that timetable. All values: estimates.
import { CAR, HALL } from "./plan";
import { even, gaitAt, pacing, type Gait } from "./pace";
import type { Plan } from "./rounds";
import type { Way } from "./way";

/** Numbers of one moment in the way of a plan (rounds.ts, sample), and the moments' distance (ms). */
export const W = 9, TICK = 500, NONE = 1e6;
/** Mark of such a car in the last of them. */
export const BOX = 2;
/** Circles of a truck's deck: ahead of its middle, and their size; a man of it (m). */
const DECK = [0.66, 0.33, 0, -0.33, -0.66], ROUND = 0.35, MAN = 0.2, BAR = -1.65;
const MID = (CAR.front - CAR.rear) / 2, LONG = (CAR.front + CAR.rear) / 2;
/** How deep a circle lies in the outline of the car (m). */
function dip(px: number, pz: number, r: number, x: number, z: number, s: number, c: number): number {
  const dx = px - x, dz = pz - z, a = Math.max(0, Math.abs(dx * s + dz * c - MID) - LONG), l = Math.max(0, Math.abs(dx * c - dz * s) - CAR.hub); return r - Math.hypot(a, l);
}
/** How deep a truck and its men (their places in q from i on) lie in the car whose middle is at (x, z); 0: clear. */
export function inCar(x: number, z: number, s: number, c: number, q: Float32Array, i: number): number {
  const dx = q[i] - x, dz = q[i + 1] - z; if (dx * dx + dz * dz > 25) return 0; let w = 0; const S = q[i + 2], C = q[i + 3];
  for (const a of DECK) w = Math.max(w, dip(q[i] + a * S, q[i + 1] + a * C, ROUND, x, z, s, c)); w = Math.max(w, dip(q[i] + BAR * S, q[i + 1] + BAR * C, MAN, x, z, s, c));
  for (const k of [4, 6]) if (q[i + k] < NONE) w = Math.max(w, dip(q[i + k], q[i + k + 1], MAN, x, z, s, c)); return w;
}
/** The car as the trucks see it: where it is at each moment from t on, until it is outside. */
export function asBox(at: (t: number) => { x: number; z: number; heading: number }, t: number, ms: number): Plan {
  const first = Math.floor(t / TICK), way: number[] = []; for (let k = 0; k * TICK < ms; k++) { const q = at(Math.max(t, (first + k) * TICK)); if (q.x > HALL.door.x + 2.5) break; way.push(q.x, q.z, Math.sin(q.heading), Math.cos(q.heading), NONE, NONE, NONE, NONE, BOX); }
  return { key: "", first, way: new Float32Array(way), legs: [], jobs: [], stops: [], round: {}, near: true } as unknown as Plan;
}

/** Another car on the floor: its middle and heading at a moment. */
export type Other = (t: number) => { x: number; z: number; heading: number } | null;
/** Metres of a step, and the most it makes in a moment: 1.26 m/s, the pace of two men who push. While it is shifted to and fro it goes a third as fast. */
const CELL = 0.21, MOST = 3, /** So much later than without anybody in its way it may be at the door (moments). */ LATER = 130, /** What a moment costs by which it is later. */ LATE = 0.12;
/** For so many moments the trucks are taken as they are planned; those later on have time to look for another way, and count for so little. */
/** Two men bring a standing car to their pace over its first metres: so many steps at a third and at two thirds of it (as moveLeaving draws it). */
const START = [4, 9] as const;
const SOON = 24, LATE_ON = 0.06;
const others = (l: readonly Other[], t: number): { x: number; z: number }[] => l.flatMap((o) => { const q = o(t); return q ? [-1.1, 0.1, 1.3].map((a) => ({ x: q.x + a * Math.sin(q.heading), z: q.z + a * Math.cos(q.heading) })) : []; });
/** Its way in time from s0 on, from this moment on (ms), at v m/s; null: none found. Gives way to nobody without need: it waits at its stand rather than in the aisle. */
export function* passage(way: Way, s0: number, v: number, from: number, trucks: readonly Plan[], cars: readonly Other[], /** Less, the longer it has stood; what is later then counts for more, or it and a truck that waits for it put off their going together for ever. */ care = 1): Generator<void, { gait: Gait; into: number } | null> {
  let end = way.total; for (let s = s0; s < way.total; s += 0.5) if (way.at(s).x > HALL.door.x + 3) { end = Math.min(way.total, s + 3); break; }
  const n = Math.round((end - s0) / CELL); if (n < 4) return null; const k0 = Math.ceil(from / TICK), near = trucks.filter((o) => o.legs.length && o.way.length);
  const spots = Array.from({ length: n + 1 }, (_, i) => { const s = s0 + i * CELL, q = way.at(s), slow = q.back || way.at(s + 0.1).back || way.stops.some((e) => e > s && e - s < 0.6); return { x: q.x, z: q.z, s: Math.sin(q.heading), c: Math.cos(q.heading), slow }; }); yield;
  const there: { q: [Float32Array, number][]; c: { x: number; z: number }[] }[] = [], at = (t: number): (typeof there)[number] => (there[t - k0] ??= { q: near.flatMap((o) => { const i = (t - o.first) * W; return i >= 0 && i < o.way.length ? [[o.way, i] as [Float32Array, number]] : []; }), c: others(cars, t * TICK) });
  const slow = spots.reduce((c, q) => c + (q.slow ? 2 / MOST : 0), 0), due = k0 + Math.ceil(n / MOST + slow);
  const r = yield* pacing({ n, at: 0, v: Math.min(MOST, Math.round((v * TICK) / 1000 / CELL)), from: k0, due, last: due + LATER, late: LATE / care, most: MOST, like: MOST, first: 0, early: 0, rest: () => 0.05, care: (t) => care * (t < k0 + SOON ? 1 : LATE_ON), slow: (i) => (spots[i].slow || (v < 0.3 && i < START[0]) ? 1 : v < 0.3 && i < START[1] ? 2 : MOST), hit: (i, t) => {
    const p = spots[i], a = at(t); let w = 0; for (const [q, j] of a.q) { const d = inCar(p.x, p.z, p.s, p.c, q, j); if (d > w) w = d; } if (i) for (const q of a.c) { const d = dip(q.x, q.z, 1.1, p.x, p.z, p.s, p.c); if (d > w) w = d; } return w > 0.03 ? w : 0;
  } }); if (!r) return null;
  const s = even(r.cells.map((i) => s0 + i * CELL), 1); return { gait: { t0: k0 * TICK, dt: TICK, s }, into: r.into };
}
/** The moment at which it is at s by this timetable (ms). */
export function momentOf(g: Gait, s: number): number { const S = g.s; let i = 0; while (i + 1 < S.length && S[i + 1] <= s + 1e-4) i++; if (i + 1 >= S.length) return g.t0 + i * g.dt; return g.t0 + (i + (s - S[i]) / Math.max(1e-6, S[i + 1] - S[i])) * g.dt; }
export { gaitAt };
