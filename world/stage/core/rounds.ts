// 1913: the timetable of a truck round (F124, D277). The simulation names the men of a round, its part, its stands and the moment each part is down; from that everything is worked out
// backwards when the round begins: when the men take hold, when the truck stands level with the stand, when it has to leave the dock, how the time before that is shared out over the
// loading piece by piece. Before 26 December the truck set off when loading and way just filled the time to the first stand and was then held up by others: at 295 of 429 deliveries in
// ten minutes it did not stand at the stand. Now trucks are fitted into the traffic beforehand: each keeps clear of those planned before it.
// Plain data only (away.ts hands it from worker to page). Ways, paces and places: estimates.
import type { Carried, Deck } from "../contract";
import type { FloorView } from "../../../sim/src/index";
import { course, deckOf, lasts, LOADS, places, SKID, slots, spot, type Course } from "../deliver";
import { A, EAST, NORTH, standAt, TRUCK_OPENINGS_Z, wx, wz } from "./plan";
import { even, gaitAt, pacing, work, type Gait } from "./pace";
import { BOX, inCar, NONE, TICK, W } from "./passage";
import type { P2 } from "./route";
import { Track } from "./track";

export type Round = FloorView["rounds"][number];
/** A piece in the hands of its men: ms at which the first hand reaches out, share of the usual seconds, ms at which it is down. */
export interface Job { t: number; f: number; down: number; carried: Carried; /** Stop it is for; -1: loading. */ stop: number; /** The men by their places in the table of the part. */ men: string[]; /** Ms it has waited for them. */ late?: number; /** Its first time and pace, before anything held it up. */ own?: [number, number] }
/** The truck goes along a track between these ms. */
export interface Leg { t0: number; t1: number; track: Track; home?: true; /** Its first times. */ own?: [number, number]; /** Where it goes slower or waits for another: its way in time (pace.ts). */ gait?: Gait }
/** A finished car that two men push out through the aisle: what the trucks see of it. */
export interface Rolling { /** The car of the opening, which goes first. */ near: boolean; /** Its middle so many ms from now. */ at: (ms: number) => { x: number; z: number; heading: number } }
/** So far ahead it is known where such a car will be (ms, estimate). */
const AHEAD = 60_000; /** So much longer than for another truck one that goes home waits for it (ms, estimate). One with a load waits so long only for the car of the opening: for every car it brought almost a third of the parts late. */
const PASSES = 15_000;
/** The cars that roll now, as things on the ground, each as broad as two trucks; into whose way they come looks for another (F149). */
export function rollers(F: Fleet, cars: readonly Rolling[], t: number, own: Plan | null = null): void {
  F.box = own ?? undefined; if (own) asked_(F, own, t); F.cars = cars.flatMap((c) => [0.45, -0.45].map((side) => { const first = Math.floor(t / TICK), n = Math.ceil(AHEAD / TICK) + 2, w = new Float32Array(n * W); for (let k = 0; k < n; k++) { const q = c.at(Math.max(0, (first + k) * TICK - t)), S = Math.sin(q.heading), C = Math.cos(q.heading), i = k * W, put = (j: number, l: number, a: number): void => { w[i + j] = q.x + l * C + a * S; w[i + j + 1] = q.z - l * S + a * C; }; put(0, side, 0.6); w[i + 2] = S; w[i + 3] = C; put(4, 0.8, -0.25); put(6, 0, -2.03); } return { key: "", first, way: w, legs: [], jobs: [], stops: [], round: {}, near: c.near } as unknown as Plan; }));
  if (F.cars.length) for (const p of F.plans) if (p.held_ === undefined && p.way.length && !(!cars[0].near && p.gave && t - p.gave[0] < 15_000 && p.gave[1] >= 4) && p.legs.some((l, k) => l.t1 > t && l.t0 < t + AHEAD && rubs(p, k, t, F.cars!))) { if (!p.gave || t - p.gave[0] > 15_000) p.gave = [t, 0]; p.gave[1]++; p.held_ = t - 401; }
}
/** Whoever comes into the visitor's own car looks for another way. */
function asked_(F: Fleet, own: Plan, t: number): void { for (const p of F.plans) if (p.held_ === undefined && p.way.length && !(p.gave && t - p.gave[0] < 15_000 && p.gave[1] >= 4) && p.legs.some((l, k) => l.t1 > t && rubs(p, k, t, [own]))) { if (!p.gave || t - p.gave[0] > 15_000) p.gave = [t, 0]; p.gave[1]++; p.held_ = t - 401; } }
export interface Plan {
  /** The car of the opening. */ near?: boolean; key: string; /** Of its pieces so many, the lowest on the deck, are loaded by nobody whom one sees: there was no time for them. */ rest: number; round: Round; truck: string; dock: number; /** Dock it comes home to, once it is on its way. */ to: number;
  legs: Leg[]; /** From when it can go home (ms). */ leave: number; jobs: Job[]; /** Where it stands at each stop (z). */ stops: number[]; /** From when its men are there for this round (ms). */ from: number; /** Home again (ms). */ end: number; /** Ms its men have waited at the stock. */ held: number; /** Units meant to be loaded by hand that were not. */ lost: number[]; /** Up to here it has been seen to that everybody was in his place (ms). */ seen: number;
  /** Every TICK ms from `first`: x, z, sine and cosine of the heading, and where the first and the last of the men who walk behind it are (NONE: nobody walks); 1 where it only waits for its next stand and could go on. */ first: number; way: Float32Array;
  /** Something held it up: its ways have to be looked at again (ms of the last time). */ held_?: number; /** How often that was: a way that was looked for before the last time is thrown away. */ rev?: number; /** So often it had to look for a new way for another (within YIELDS ms). */ gave?: [number, number];
}
export interface Truck { id: string; rack: boolean; dock: number; heading: number }

/** So long before its moment a part is down if there is time for it (s, estimate): what holds a truck up on its way is made good by that. */
const SPARE = 5;
const FASTEST = 2.5, EMPTY = 2.5, /** One pace for all, out and home: who had time went at 1.3 m/s before, and those who had not went through him. */ EVEN = 2.1, HOMEWARD = 2.4, RAMP = 1.5;
/** Seconds between the last hand on a part and the first push, and what the walk back to the bar takes besides the way. */
const TURN = 0.5, STEP = 1.6;
/** How far men may hurry: share of the usual seconds. */
const BRISK = 0.75, HURRY = 0.7, /** From coming home to setting off with a loaded truck (ms). */ SETOFF = 2500;

export function dockAt(k: number): P2 {
  const cols = A.dockCols, X = A.dockX[0] + ((k % cols) + 0.5) * ((A.dockX[1] - A.dockX[0]) / cols);
  return [wx(X), wz(A.dockY)];
}
/** Trucks come home beside the columns of the middle: there nothing stands in their way. */
const IN_WAY = (k: number): boolean => Math.abs(dockAt(k)[0] - wx(A.rows[1].back)) < 0.85;
/** The stock of a component at the docks. */
export const stockAt = (i: number, n: number): Deck => ({ x: wx(A.dockX[0] + ((i + 0.5) / n) * (A.dockX[1] - A.dockX[0])), y: SKID, z: wz(A.dockStockY), heading: EAST, nose: 1 });

/** The moment for which the plant is planned now (ms, advance and traffic). */
const clock = { now: 0 };
/** Way gone at time x of a leg that takes T seconds for D metres: gently off and to a stand. */
const gone = (x: number, T: number, D: number): number => { if (x <= 0) return 0; if (x >= T) return D; const r = Math.min(RAMP, T / 2), v = D / (T - r); return x < r ? (v * x * x) / (2 * r) : x > T - r ? D - (v * (T - x) * (T - x)) / (2 * r) : v * (x - r / 2); };
/** Seconds for D metres at a pace. */
const takes = (D: number, v: number): number => (D <= 0.01 ? 0 : D < RAMP * v ? 2 * Math.sqrt((D * RAMP) / v) : D / v + RAMP);
/** In a tight bend the bar behind the truck swings out faster than a man can run: the trucks took such bends at full pace, and rolled on with nobody at the bar for a second (F172). So a bend counts for as much more way as the bar goes farther there than the truck. Every STRIDE m of a track: how much more, and the way so counted up to there. */
const STRIDE = 0.2, /** What the bar may go faster than the truck without a slower pace; estimate. */ SWING = 1.1, bends = new WeakMap<Track, { by: Float32Array; sum: Float32Array }>();
function bend(t: Track): { by: Float32Array; sum: Float32Array } {
  let b = bends.get(t); if (b) return b; const n = Math.max(1, Math.ceil(t.total / STRIDE)), back = -BODY[3], raw = new Float32Array(n + 1), by = new Float32Array(n + 1), sum = new Float32Array(n + 1); let px = 0, pz = 0;
  for (let i = 0; i <= n; i++) { const s = Math.min(t.total, i * STRIDE), h = t.heading(s, 0.55), [x, z] = t.point(s), bx = x - back * Math.sin(h), bz = z - back * Math.cos(h); raw[i] = i ? Math.max(1, Math.hypot(bx - px, bz - pz) / STRIDE / SWING) : 1; px = bx; pz = bz; }
  for (let i = 0; i <= n; i++) { let w = 0, c = 0; for (let k = -2; k <= 2; k++) { const q = raw[i + k]; if (q !== undefined) { w += q * (3 - Math.abs(k)); c += 3 - Math.abs(k); } } by[i] = Math.max(1, w / c); sum[i] = i ? sum[i - 1] + ((by[i - 1] + by[i]) / 2) * STRIDE : 0; }
  b = { by, sum }; bends.set(t, b); return b;
}
/** A track's length with its bends counted so, and the place on it after so much of that. */
const counted = (t: Track): number => { const { sum } = bend(t); return sum[sum.length - 1]; };
function placeAt(t: Track, e: number): number { const { sum } = bend(t), n = sum.length - 1; if (e <= 0) return 0; if (e >= sum[n]) return t.total; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= e) lo = m; else hi = m; } return Math.min(t.total, (lo + (e - sum[lo]) / (sum[hi] - sum[lo])) * STRIDE); }
const way = (l: Leg, t: number): number => (l.gait ? gaitAt(l.gait, t) : t >= l.t1 ? l.track.total : placeAt(l.track, gone((t - l.t0) / 1000, (l.t1 - l.t0) / 1000, counted(l.track))));
export function truckAt(p: Plan, t: number): { x: number; z: number; heading: number; v: number; /** Metres on this leg, metres since the dock. */ s: number; leg: number } {
  let k = -1; while (k + 1 < p.legs.length && t >= p.legs[k + 1].t0) k++;
  if (k < 0) { const [x, z] = dockAt(p.dock); return { x, z, heading: NORTH, v: 0, s: 0, leg: -1 }; }
  const l = p.legs[k], s = way(l, t), [x, z] = l.track.point(s), v = t > l.t0 && t < l.t1 ? (way(l, t + 50) - way(l, t - 50)) / 0.1 : 0;
  return { x, z, heading: facing(l, s, k), v, s, leg: k };
}
/** Where the truck's middle was `far` metres of way ago, for those who go after it; null: at the dock. */
export function trailAt(p: Plan, q: { s: number; leg: number }, far: number): P2 | null {
  const s = q.s - far, l = p.legs[q.leg]; if (s >= 0) return l.track.point(s); if (q.leg < 1) return null; const [x, z] = l.track.point(0); return [x, z - s]; // from a stand he sets out from the bar, and the truck stands there looking north
}
/** Set out from the dock and home again it looks north: it comes in from the south, by the way between the trucks and the stock. */
const facing = (l: Leg, s: number, k: number): number => (k === 0 && s < 0.02 ? NORTH : l.track.heading(s, 0.55));
/** Where trucks of other plans are at a tick; null: not on its way then (at a dock, or done). */
const at = (p: Plan, k: number): number => { const i = k - p.first; return i < 0 || i * W >= p.way.length ? -1 : i * W; };
/** A man who walks behind his truck, under another one: how far, or `w` if that is more. */
function under(px: number, pz: number, x: number, z: number, s: number, c: number, w: number): number { const ex = px - x, ez = pz - z; if (ex * ex + ez * ez > 6) return w; for (let a = 0; a < 4; a++) { const r = a === 3 ? 0.42 : MEN, d = Math.hypot(ex - BODY[a] * s, ez - BODY[a] * c); if (d < r - w) w = r - d; } return w; }
/** How near two trucks are: middles of three circles each, and one for the man at the bar; 0 = clear. Who walks behind one of them must not be under the other (`tail`: places of mine). */
export function clash(x: number, z: number, s: number, c: number, q: Float32Array, i: number, tail: readonly P2[] = ALONE): number {
  if (q[i + 8] === BOX) return boxed(x, z, s, c, q, i, tail); const dx = q[i] - x, dz = q[i + 1] - z; if (dx * dx + dz * dz > 30) return 0; let w = 0; const S = q[i + 2], C = q[i + 3];
  // his men, and those of the other
  for (const e of tail) w = under(e[0], e[1], q[i], q[i + 1], S, C, w);
  if (q[i + 4] < NONE) w = under(q[i + 4], q[i + 5], x, z, s, c, w); if (q[i + 6] < NONE) w = under(q[i + 6], q[i + 7], x, z, s, c, w);
  // the middles of the two rows of circles first: farther apart than both are long they cannot touch
  const mx = dx - 0.535 * (S - s), mz = dz - 0.535 * (C - c); if (mx * mx + mz * mz > 8.94) return w;
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const A_ = BODY[a], B_ = BODY[b], ex = dx + B_ * S - A_ * s, ez = dz + B_ * C - A_ * c, r = WIDE - (a === 3 ? 0.12 : 0) - (b === 3 ? 0.12 : 0), d = ex * ex + ez * ez; if (d < (r - w) * (r - w)) w = r - Math.sqrt(d); }
  return w;
}
/** The same for a truck and the visitor's own car (passage.ts). To go through it is worse than to wait for as long as it takes. */
const ME = new Float32Array(W), THROUGH = 1;
function boxed(x: number, z: number, s: number, c: number, q: Float32Array, i: number, tail: readonly P2[]): number {
  const [a, b] = [tail[0] ?? NOBODY, tail[1] ?? NOBODY]; ME[0] = x; ME[1] = z; ME[2] = s; ME[3] = c; ME[4] = a[0]; ME[5] = a[1]; ME[6] = b[0]; ME[7] = b[1]; const w = inCar(q[i], q[i + 1], q[i + 2], q[i + 3], ME, 0); return w > EASY / 2 ? w + THROUGH : 0;
}
/** Middle of a truck's circle to a man who walks behind another (m), and how far behind the middle of his truck the men go after the first one (m; choreoA.ts, FILE). Estimates. */
const MEN = 0.48, /** Two trucks, middle to middle (0.58 m wide each and a hand's breadth). */ WIDE = 0.66, FILE = (rank: number): number => 0.95 + 0.7 + 0.88 * rank;
/** How many men a truck has. */
const crewOf = (comp: string): number => (single(comp) ? 2 : places(LOADS[comp]).length), NOBODY: P2 = [NONE, NONE], ALONE: P2[] = [];
/** The men after the first while it rolls: the second and the last. */
function tailOf(p: { round: Round }, l: { track: Track }, s: number): P2[] { const n = crewOf(p.round.component), a = s - FILE(1), b = s - FILE(n - 1); return n < 2 || a <= 0 ? ALONE : n > 2 && b > 0 ? [l.track.point(a), l.track.point(b)] : [l.track.point(a)]; }
const BODY = [0.58, 0, -0.58, -1.65];

/** The unit's stop: where the truck's middle stands for this stand. */
export function stopZ(comp: string, stand: number, unit = 0): number { const s = standAt(stand), L = LOADS[comp]; return s.z - L.level * (s.dir === 1 ? 1 : -1) + (L.each ? L.pieces[0].deck(unit, 1)[0] : 0); } // the car's left is north in row 0 (heading east), south in row 1

export interface Made { plan: Plan; /** s by which each piece is down before its moment, for the test and the record. */ early: number[]; clash: number; load: number }
const jobMs = (c: Course, f: number): number => lasts(c) * f;
/** After the unit is off the truck and he is out of its way it may go on (one-man parts: another man is at the bar). */
const clearMs = (c: Course, f: number): number => (c.ms.reach + c.ms.grip + c.ms.lift) * f + 350;
/** Ms from a stand to the bar of the truck at the next stop. */
const toBar = (foot: { x: number; z: number }, x: number, z: number): number => 1000 * (TURN + 0.4 + Math.hypot(foot.x - x, foot.z - (z + 1.65)) / STEP);
/** Which of the round's men has the bar on this leg. */
export const barman = (p: Plan, leg: number): number => (single(p.round.component) ? leg % p.round.men.length : 0);
const single = (comp: string): boolean => LOADS[comp].pieces.length === 1 && LOADS[comp].pieces[0].men.length === 1;

/** Those of the others who come into this stretch of the aisle in that time. */
function about(l: readonly Plan[], x: number, z0: number, z1: number, t0: number, t1: number): Plan[] {
  return l.filter((o) => { for (let k = Math.max(o.first, Math.floor(t0 / TICK)), e = Math.min(o.first + o.way.length / W - 1, Math.ceil(t1 / TICK)); k <= e; k += 4) { const i = (k - o.first) * W; if (Math.abs(o.way[i] - x) < 3.5 && o.way[i + 1] < z0 + 3 && o.way[i + 1] > z1 - 3) return true; } return false; });
}
/** Lanes of a row's aisle and the ways between two stops in it: beside those who stand, or straight on. */
function between(r: 0 | 1 | number, z0: number, z1: number, lane: "P" | "L", /** Halts on the way in the stopping lane. */ halt?: number): Track | null {
  const P = wx(A.rows[r].pocket), L = wx(A.rows[r].lane); if (lane === "P") return new Track([[P, z0], [P, z1]], 1.1);
  if (halt !== undefined) return new Track([[P, z0], [P, z0 - 0.9], [L, z0 - 2.55], [L, halt + 2.55], [P, halt + 0.9], [P, halt - 0.9], [L, halt - 2.55], [L, z1 + 2.55], [P, z1 + 0.9], [P, z1]], 1.6);
  return z0 - z1 < 5.2 ? null : new Track([[P, z0], [P, z0 - 0.9], [L, z0 - 2.55], [L, z1 + 2.55], [P, z1 + 0.9], [P, z1]], 1.6);
}
/** Before the docks and behind them those who go east and those who go west have a line each, so far beside the middle (m): on one line they met head on, and neither could give way. Estimates. */
const ASIDE = 0.41, BEHIND = 0.4;
function outward(dock: number, r: number, z: number): Track {
  const P = wx(A.rows[r].pocket), L = wx(A.rows[r].lane), [xd, zd] = dockAt(dock), cross = wz(A.crossY) + (P > xd ? -1 : 1) * ASIDE, near = cross - z < 5.5;
  return new Track([[xd, zd], [xd, cross], ...(near ? [[P, cross]] : r ? [[P, cross], [P, cross - 2.2], [L, cross - 4.4]] : [[L, cross]]) as P2[], ...(near || z + 2.55 > cross - (r ? 4.6 : 1) ? [] : [[L, z + 2.55], [P, z + 0.9]]) as P2[], [P, z]], 1.1);
}
/** Cost of standing at a place, or going a way, while the others go theirs. */
function onWay(near: readonly Plan[], l: Leg, most: number, r: Round): number { let c = 0; const me = { round: r }; const k0 = l.home || l.track.total > 60 ? 1 : 0; for (let k = Math.ceil(l.t0 / TICK); k * TICK <= l.t1 && c < most; k++) { work.done += 2; const s = way(l, k * TICK), [x, z] = l.track.point(s), h = facing(l, s, k0 ? 0 : 1), sn = Math.sin(h), cs = Math.cos(h); let tail: P2[] | undefined; for (const o of near) { const i = at(o, k); if (i >= 0 && o.way[i + 8] !== 1) c += clash(x, z, sn, cs, o.way, i, tail ??= tailOf(me, l, s)); } } return c; }
function standing(near: readonly Plan[], x: number, z: number, t0: number, t1: number, most: number, known: Map<number, number>): number {
  let c = 0;
  for (let k = Math.ceil(t0 / TICK); k * TICK <= t1 && c < most; k++) { let w = known.get(k); if (w === undefined) { work.done++; w = 0; for (const o of near) { const i = at(o, k); if (i >= 0 && o.way[i + 8] !== 1) w += clash(x, z, 0, -1, o.way, i); } known.set(k, w); } c += w; }
  return c;
}

/** Plans a round, stop by stop: it halts after each, so that quick motion can spread the work over several pictures. */
function* planning(key: string, r: Round, truck: Truck, from: number, stock: Deck, /** Places in the stock, and how many units have been taken from it. */ stocked: number[], taken: number, others: readonly Plan[], hurry = false): Generator<void, Made> {
  const comp = r.component, n = r.locations.length, row = A.rows[r.row], P = wx(row.pocket), one = single(comp), H = places(LOADS[comp]).length, slot = slots(comp, n), all = others.filter((o) => o.key !== key && o.way.length && (!URGENT.has(comp) || presses(o)));
  // one-man parts: the two of the round take turns. Who has pushed the truck to a stand lifts there, the other comes from the stand before to the bar and pushes on (estimate; with one of them carrying everything the gang fell behind at every stand)
  const men = (j: number): string[] => (one ? [r.men[j % r.men.length]] : atStand(cs[j], j).map((i) => r.men[i % r.men.length]));
  const zs = new Array<number>(n), grab = new Array<number>(n), down = new Array<number>(n), off = new Array<number>(n), f = new Array<number>(n).fill(1), cs = new Array<Carried>(n), C = new Array<Course>(n), legs = new Array<Leg>(n); let clashes = 0;
  const pre = one ? 1900 : 2300; // who comes from the bar has to walk round to the side of the truck
  // from the last stand back to the first: each piece is down at its moment, earlier only when the men or the truck could not be at the next stand in time otherwise, or when another truck stands there then
  for (let j = n - 1; j >= 0; j--) {
    let best = Infinity, bad = 0; const nominal = stopZ(comp, r.locations[j], slot[n - 1 - j]), near = about(all, P, nominal + 6, (j < n - 1 ? zs[j + 1] : nominal) - 6, r.dropT[j] - 75_000, (j < n - 1 ? grab[j + 1] : r.dropT[j]) + 9000); let keep: (() => void) | null = null;
    // all that could be done, the cheapest first; what already costs more than the best found is not looked at
    for (const wide of [false, true]) { const tries: { q: number; test: (q: number) => void }[] = []; for (const o of wide ? [0, -0.8, 0.8, -1.6, 1.6, -2.4, 2.4] : [0]) {
      const z = nominal + o, known = new Map<number, number>(), c: Carried = { comp, unit: slot[n - 1 - j], from: deckOf({ x: P, z, heading: NORTH }, r.row), to: r.locations[j] }, K = course(c), foot = spot({ load: { ...c, down: true }, phase: "release", u: 1, slot: 0 }), bar = Math.hypot(foot.x - P, foot.z - (z + 1.65));
      for (const lane of (j < n - 1 ? ["P", "L"] : ["P"]) as ("P" | "L")[]) {
        const track = j < n - 1 ? between(r.row, z, zs[j + 1], lane) : null; if (j < n - 1 && !track) continue;
        for (const g of hurry ? [1, 0.8, HURRY] : wide ? [1, BRISK] : [1, 0.86, BRISK]) for (const w of wide ? [0, 1, 2, 3.5, 5, 7, 10, 14, 19] : hurry ? [0] : [0, 2.5, SPARE]) for (const late of j < n - 1 ? (wide ? [0, 1, 2, 3, 4.5, 6, 8, 11] : [0, 1.5, 3.5]) : [0]) {
          // when must this piece be down, so that the truck and the man are at the next one in time?
          let d = r.dropT[j], t1 = 0, t0 = 0; const own = K.ms.release * g;
          if (track) {
            const T = takes(counted(track), hurry ? FASTEST : 1.75) * 1000; t1 = grab[j + 1] - pre - late * 1000; t0 = t1 - T;
d = one ? Math.min(d, t0 - clearMs(K, g) + jobMs(K, g), j + 2 < n ? legs[j + 2].t0 - own - toBar(foot, P, zs[j + 1]) : Infinity) : Math.min(d, t0 - own - 1000 * (TURN + bar / STEP));
          }
          d -= w * 1000; const a = d - jobMs(K, g), b = one ? a + clearMs(K, g) : d + own + 1000 * (TURN + bar / STEP);
          const ahead_ = (r.dropT[j] - d) / 1000, q = (hurry ? 1.2 * ahead_ : ahead_ < SPARE ? 0.1 * (SPARE - ahead_) : 0.3 * (ahead_ - SPARE)) + (hurry ? 0.5 : 1.5) * (1 - g) + Math.abs(o) * 0.8 + late * 0.05 + (lane === "P" ? 0.05 : 0); if (q >= best) continue;
          tries.push({ q, test: (q) => {
          let leg: Leg | null = null; if (track) { const go = Math.max(b, t0 - 0); leg = { t0: go, t1, track }; }
          const hit = standing(near, P, z, a - 700, leg ? leg.t0 : b + 1500, (best - q) / 40, known) + (leg ? onWay(near, leg, (best - q) / 40, r) : 0); q += 40 * hit; if (q >= best) return;
          best = q; bad = hit; keep = () => { zs[j] = z; cs[j] = c; C[j] = K; f[j] = g; down[j] = d; grab[j] = a; off[j] = b; if (leg) legs[j + 1] = leg; };
          } });
        }
      }
    }
    tries.sort((a, b) => a.q - b.q); let left = 120; for (const k of tries) { if (k.q >= best || left-- <= 0) break; k.test(k.q); yield; }
    if (bad < 0.02 && best < 8) break; }
    keep!(); if (bad > 0.1) clashes++; yield;
  }
  // from the dock to the first stop: it may set off earlier and wait
  { const track = outward(truck.dock, r.row, zs[0]), D = counted(track), near = all, known = new Map<number, number>(); const tries: { q: number; w: number; leg: Leg }[] = []; for (const v of [EVEN, 1.6, 2.1, FASTEST]) for (const w of [0, 1, 2, 3, 4.5, 6, 8, 10, 13, 16, 20, 26, 33]) {
    const t1 = grab[0] - pre - w * 1000, leg: Leg = { t0: t1 - takes(D, v) * 1000, t1, track }; tries.push({ q: 0.06 * Math.abs(w - IN_HAND) + Math.max(EVEN - v, (v - EVEN) * 1.5) * 0.5 + 3 * Math.max(0, (from + SETOFF - leg.t0) / 1000), w, leg });
  } let best = Infinity, bad = 0; tries.sort((a, b) => a.q - b.q);
  for (const k of tries) { if (k.q >= best) break; yield; const hit = onWay(near, k.leg, (best - k.q) / 40, r) + (k.w ? standing(near, P, zs[0], k.leg.t1, grab[0], (best - k.q) / 40, known) : 0), q = k.q + 40 * hit; if (q < best) { best = q; bad = hit; legs[0] = k.leg; }
  } if (bad > 0.1) clashes++; }
  if (!hurry && legs[0].t0 < from + SETOFF) return yield* planning(key, r, truck, from, stock, stocked, taken, others, true);
  const plan: Plan = { key, rest: n, leave: 0, round: r, truck: truck.id, dock: truck.dock, to: -1, legs, jobs: [], stops: zs, from, end: Infinity, seen: from, held: 0, lost: [], first: 0, way: new Float32Array(0) };
  for (let j = 0; j < n; j++) plan.jobs.push({ t: grab[j], f: f[j], down: down[j], carried: cs[j], stop: j, men: men(j) });
  // men who come home too late for that set off as soon as they are there, hurry, and are behind until they have caught up: what they bring is then down a little after its moment
  if (legs[0].t0 < from + SETOFF) { delay(legs[0], from + SETOFF, FASTEST); follow(plan); }
  // its ways clear of the others first; the loading takes what time is left before it
  plan.leave = leaves(plan); sample(plan); yield* settling(plan, others, from);
  // --- loading: every piece from the stock onto the deck, one after the other, in the time that is left
  const [xd, zd] = dockAt(truck.dock), go = plan.legs[0].t0, dk = deckOf({ x: xd, z: zd, heading: NORTH }, r.row), T0 = Math.max(from + 2600, ...others.filter((o) => o.key !== key && o.round.component === comp).flatMap((o) => o.jobs.filter((q) => q.stop < 0).map((q) => q.down + 2500))), /* one gang at a stock at a time */ one2 = one && r.men.length > 1 ? 2 : 1, list: Job[] = [];
  const course_ = (i: number, unit: number): Carried => ({ comp, unit, from: stock, to: dk, to2: slot[i], over: over(stock, dk) }), each = slot.map((_, i) => { const c = course(course_(i, 0)); return lasts(c) + c.ms.release + c.ms.move; }), room = go - 1800 - T0;
  // as many as they can do if they hurry; the lowest lay there before
  let hand = 0, need = one2 > 1 ? each[n - 1] / 2 : 0; while (hand < n && (need + each[n - 1 - hand] / one2) * BRISK < room) need += each[n - 1 - hand++] / one2;
  const g = Math.min(1, room / Math.max(1, need)); let t = T0; plan.rest = n - hand;
  for (let i = n - hand; i < n; i++) { const c = course_(i, stocked[stocked.length - 1 - (taken++ % stocked.length)]); list.push({ t, f: g, down: t + jobMs(course(c), g), carried: c, stop: -1, men: one ? [r.men[one2 > 1 ? 1 - (i % 2) : 0]] : inOrder(c).map((k) => r.men[k % r.men.length]) }); t += (each[i] * g) / one2; }
  plan.jobs = [...list, ...plan.jobs]; plan.leave = leaves(plan); plan.seen = from;
  sample(plan);
  return { plan, early: plan.jobs.filter((q) => q.stop >= 0).map((q) => (r.dropT[q.stop] - q.down) / 1000), clash: clashes, load: hand / n };
}
/** What is being planned just now, kept out of the timetable (finish). */
const works = new WeakMap<Fleet, Generator<void, void>>();
/** So many seconds before its first part is due a truck likes to be at the stand: on the way it often waits for others (estimate). */
const IN_HAND = 8;
/** So long before a truck can go home its way is looked for (ms, estimate). */
const BEFORE = 3000;
/** A leg that cannot begin before `t0`. */
function delay(l: Leg, t0: number, v: number): void { if (t0 <= l.t0) return; delete l.gait; l.t0 = t0; l.t1 = Math.max(l.t1, t0 + takes(counted(l.track), v) * 1000); }
/** Everything that has not begun waits for what comes before it. */
function follow(p: Plan, now = 0): void {
  // what has not begun goes back to its own time first: a gang that was held up makes use of every pause and hurries until it has caught up
  if (now) {
    for (const j of p.jobs) if (j.stop >= 0 && j.t > p.seen) { const c = course(j.carried); j.own ??= [j.t, j.f]; const behind = j.down - p.round.dropT[j.stop] > 3000; j.f = behind ? Math.min(HURRY, j.own[1]) : j.f; j.t = Math.max(now, j.own[0]); j.down = j.t + jobMs(c, j.f); }
    for (const l of p.legs) if (l.t0 > p.seen && !l.home) { l.own ??= [l.t0, l.t1]; delete l.gait; l.t0 = Math.max(now, l.own[0]); l.t1 = Math.max(l.own[1], l.t0 + takes(counted(l.track), FASTEST) * 1000); }
  }
  const pre = single(p.round.component) ? 500 : 1500, load = p.jobs.filter((j) => j.stop < 0), last = load[load.length - 1];
  if (last) delay(p.legs[0], last.down + course(last.carried).ms.release * last.f + 1000, FASTEST);
  const l = p.jobs.filter((j) => j.stop >= 0);
  l.forEach((j, k) => {
    const a = Math.max(j.t, p.legs[k].t1 + pre);
    j.down += a - j.t; j.t = a; const next = p.legs[k + 1]; if (next && !next.home) delay(next, goes(p, k + 1), FASTEST);
  });
  p.leave = leaves(p); const h = p.legs[p.legs.length - 1]; if (h.home) { delay(h, p.leave, EMPTY); p.end = h.t1; }
}
/** Nobody lifts what he does not stand at, and no truck rolls without its man at the bar: what should begin between the last look and t waits until they are there, and all that follows waits with it. True: it had to wait. */
export function wait(p: Plan, t: number, there: (j: Job) => boolean, bar: (leg: number) => boolean): boolean {
  let held = false; const step = 120;
  for (const j of p.jobs) if (j.t > p.seen && j.t <= t && !there(j)) { const by = t + step - j.t; j.late = (j.late ?? 0) + by; for (const q of p.jobs) if (q.stop < 0 ? j.stop < 0 && q.t >= j.t : q === j) { q.t += by; q.down += by; } held = true; break; }
  // kept from the stock too long: what is not in anybody's hands by then goes up unseen like the rest, or the whole round would come late
  if (held && p.jobs.some((q) => q.stop < 0 && q.t > t)) { p.held += t - p.seen; if (p.held > 2500) { for (const q of p.jobs) if (q.stop < 0 && q.t > t) p.lost.push(q.carried.to2!); p.jobs = p.jobs.filter((q) => q.stop >= 0 || q.t <= t); } }
  if (!held) for (const l of p.legs) if (l.t0 > p.seen && l.t0 <= t && !bar(p.legs.indexOf(l))) { delay(l, t + step, l.home ? EMPTY : FASTEST); held = true; break; }
  if (held) { follow(p, t + step); sample(p); p.held_ = t; p.rev = (p.rev ?? 0) + 1; } p.seen = t; return held;
}
/** From when it can set out on this leg (ms): the part is off it, or down, and its man is at the bar. */
function goes(p: Plan, k: number): number {
  if (!k) { const l = p.jobs.filter((j) => j.stop < 0).pop(); return l ? l.down + course(l.carried).ms.release * l.f + 1000 : p.from + SETOFF; } if (p.legs[k]?.home || k > p.stops.length - 1) return p.leave;
  const l = p.jobs.filter((j) => j.stop >= 0), j = l[k - 1], o = l[k - 2], c = course(j.carried), P = wx(A.rows[p.round.row].pocket), foot = footOf(j);
  return single(p.round.component) ? Math.max(j.t + clearMs(c, j.f), o ? o.down + course(o.carried).ms.release * o.f + toBar(footOf(o), P, p.stops[k - 1]) : 0) : j.down + c.ms.release * j.f + 1000 * (TURN + Math.hypot(foot.x - P, foot.z - (p.stops[k - 1] + 1.65)) / STEP);
}
/** Where the man with the bar stands when the part is down. */
const footOf = (j: Job): { x: number; z: number } => { const c = j.carried, n = places(LOADS[c.comp]).length; return spot({ load: { ...c, down: true }, phase: "release", u: 1, slot: n > 1 ? atStand(c, j.stop).indexOf(0) : 0 }); };
/** They come up beside the truck from its bar, one behind the other: the first goes to the farthest place, the last to the nearest, so that nobody has to go past another who bends down there already (F142). For every place at the part the number of the man, counted from the bar. */
function inOrder(c: Carried): number[] {
  const at_ = places(LOADS[c.comp]).map((_, slot) => { const q = spot({ load: c, phase: "reach", u: 0, slot }); return { slot, z: q.z, x: Math.abs(q.x - c.from.x) }; }).sort((a, b) => (Math.abs(a.z - b.z) < 0.25 ? a.x - b.x : a.z - b.z)), out = new Array<number>(at_.length); at_.forEach((q, i) => (out[q.slot] = i)); return out;
}
/** At a stand the others go ahead while he who pushes stays at the bar until the truck stands: he comes last and takes the nearest place. He went past two who stood ready there already (critic, 27 December). */
const atStand = (c: Carried, stop: number): number[] => { const l = inOrder(c); return stop < 1 /* to the first they come behind him */ ? l : l.map((i) => (i + 1) % l.length); };
/** It stands at a stop, is done there and only waits until it is time for the next one. */
const idles = (p: Plan, k: number, t: number): boolean => k >= 0 && k < p.stops.length - 1 && t >= p.legs[k].t1 && t > goes(p, k + 1) && t < p.legs[k + 1].t0;
/** Until when it has to stand where this leg ends (ms). */
const stays = (p: Plan, k: number): number => (p.legs[k].home ? p.legs[k].t1 : goes(p, k + 1));
/** Does it, from `now` on, on this leg or at its end, come into others? */
function rubs(p: Plan, k: number, now: number, near: readonly Plan[], all = false): boolean {
  const l = p.legs[k]; for (let i = Math.ceil(Math.max(now, k ? Math.min(goes(p, k), l.t0) : l.t0) / TICK), e = stays(p, k); i * TICK <= e; i++) { work.done++; const q = truckAt(p, i * TICK), s = Math.sin(q.heading), c = Math.cos(q.heading); let tail: P2[] | undefined; for (const o of near) { const n = at(o, i); if (n >= 0 && far2(o.way, n, q.x, q.z) < 30 && counts(p, o, i, n, now, all) && clash(q.x, q.z, s, c, o.way, n, (tail ??= q.v > 0.02 ? tailOf(p, l, q.s) : ALONE)) > EASY) return true; } } return false;
}
const far2 = (q: Float32Array, i: number, x: number, z: number): number => { const a = q[i] - x, b = q[i + 1] - z; return a * a + b * b; };
/**
 * Who goes first: who is ahead on the ground, for in a lane nobody goes past another; who is on his way before one who is still at the dock. The other one looks for his way round him or waits. But nobody drives into
 * a truck that stands there, or through one that is just before him, whoever it is (NOW, ms).
 */
const NOW = 5000, SOON = 15_000;
/** Parts whose operation begins within seconds of their coming (half of them within 5 to 30 s; the others lie there for one to four minutes): their trucks go first, and the others look for their way round them. */
const URGENT: ReadonlySet<string> = new Set(["motor", "frame", "small_parts", "wheels"]), presses = (p: { round: Round }): boolean => URGENT.has(p.round.component);
function before(o: Plan, p: Plan, t: number): boolean {
  const a = o.legs[0].t0 <= t, b = p.legs[0].t0 <= t, older = o.from < p.from || (o.from === p.from && o.key < p.key); if (a !== b) return a; if (!a || o.round.row !== p.round.row) return presses(o) !== presses(p) ? presses(o) : older;
  const u = truckAt(o, t), v = truckAt(p, t), home_ = (q: Plan, e: { leg: number }): boolean => !!q.legs[e.leg].home, h = home_(o, u), g = home_(p, v); if (h !== g) return h; return Math.abs(u.z - v.z) < 0.05 ? older : h ? u.z > v.z : u.z < v.z;
}
/** The same for a whole search. */
let asked: { p: Plan; now: number; by: Map<Plan, boolean> } | null = null;
function first(p: Plan, o: Plan, now: number): boolean { if (asked?.p !== p || asked.now !== now) asked = { p, now, by: new Map() }; let r = asked.by.get(o); if (r === undefined) asked.by.set(o, (r = before(o, p, now))); return r; }
function counts(p: Plan, o: Plan, tick: number, n: number, now: number, all: boolean): boolean {
  if (!o.legs.length) return true; // the visitor, a car
  const t = tick * TICK; if (o.way[n + 8] && t > now + NOW) return false; /* it will go on when it is asked to */ if (t > now + SOON && presses(o) !== presses(p)) return presses(o); if (all || first(p, o, now) || t < now + NOW) return true; const k = o.legs.findIndex((l) => now < l.t0); return (k < 0 ? !o.legs[o.legs.length - 1].home : k > 0 && now >= o.legs[k - 1].t1) && (k < 0 || t <= o.legs[k].t0);
}
/** A search takes some pictures: what it moves begins no sooner than this after its beginning (ms), or it would begin in the past, and nobody would ask whether the men are there. */
const LEAD = 500, /** and one that rolls goes on so long as it was going (ms). */ ROLLS = 1000;
/** So near is no matter (m). */
const EASY = 0.04;
/** Goes slower on this leg, or waits, so that it comes into nobody (F141). Before that a round that began late, was held up on its way or went home was moved in time and never looked at again. */
function* tune(p: Plan, k: number, now: number, near: readonly Plan[], all: boolean): Generator<void, void> {
  const l = p.legs[k], under = now > l.t0 && way(l, now) > 0.02 /* one that has not moved yet sets off later: its men need not stand at the bar for so long */, start = under ? now + ROLLS : Math.max(now + (all ? 0 : LEAD), goes(p, k)), rev = p.rev; if (under && l.t1 <= start) return; let best = yield* search(p, k, l.track, start, near, all, under, now);
  // between two stands also the other lane, or a halt at a free place between them, out of the way of the others
  if (!under && k && !l.home) { const z0 = p.stops[k - 1], z1 = p.stops[k], r = p.round.row, tracks: (Track | null)[] = [between(r, z0, z1, "P"), between(r, z0, z1, "L")]; if (l.t1 - start > 12_000 + 1000 * takes(z0 - z1, EVEN)) for (let i = 0, room = z0 - z1 - 10.6; i < HALTS && room > 0; i++) tracks.push(between(r, z0, z1, "L", z0 - 5.3 - (room * i) / Math.max(1, HALTS - 1)));
    for (const track of tracks) { if (!track || (best && best.cost < 1)) continue; const q = yield* search(p, k, track, start, near, all, false, now); if (q && (!best || q.cost < best.cost - 0.2)) best = q; } }
  // out of the way of the visitor's own car: over into the lane in which trucks stop until it is past
  if (!best || best.cost > 1) for (const track of aside(p, l, under ? way(l, start) : 0, start, near)) { const q = yield* search(p, k, track, start, near, all, under, now); if (q && (!best || q.cost < best.cost - 0.2)) best = q; }
  if (!best || p.rev !== rev || (!all && clock.now > start)) { if (best) p.held_ ??= clock.now; return; } l.own ??= [l.t0, l.t1]; l.track = best.track; l.gait = best.gait; if (!under) l.t0 = best.gait.t0; l.t1 = best.gait.t0 + (best.gait.s.length - 1) * best.gait.dt;
}
/** Ways past the visitor's own car in the window aisle: steered over into the lane beside the stands before they meet, so many metres before and behind that place, and so long is the way over (m). Estimates. */
const MEET = [[9, 6], [4.5, 6], [16, 9], [6, 16]] as const, OVER = 3.4;
function aside(p: Plan, l: Leg, a: number, start: number, near: readonly Plan[]): Track[] {
  const box = near.find((o) => o.way[8] === BOX); if (!box || p.round.row !== 0) return []; const D = l.track.total, P = wx(A.rows[0].pocket), out: Track[] = []; let m = -1;
  for (let s = a; s <= D && m < 0; s += 0.5) { const i = at(box, Math.round((start + ((s - a) / EVEN) * 1000) / TICK)); if (i < 0) continue; const [x, z] = l.track.point(s), h = l.track.heading(s, 0.55); if (clash(x, z, Math.sin(h), Math.cos(h), box.way, i) > EASY) m = s; } if (m < 0) return [];
  for (const [b, e] of MEET) {
    const from = Math.max(a + 0.2, m - b), [x, z] = l.track.point(from); if (Math.abs(x - P) < 0.4 || Math.abs(x - P) > 2.2) continue; const straight = (s: number): boolean => Math.abs(l.track.point(s)[0] - x) < 0.1; let to = m + e; while (to > m + 1 && !(straight(Math.min(D, to + OVER)) && straight(to))) to -= 0.5;
    if (to <= m + 1 || !straight(m) || to + OVER > D) continue; const dir = Math.sign(l.track.point(m)[1] - z) || Math.sign(l.track.point(to)[1] - z); if (Math.abs(l.track.point(to)[1] - z) < OVER + 1) continue;
    const by = l.track.detour(from, to + OVER, [[P, z + dir * OVER], [P, l.track.point(to)[1]]], 1.6); let bent = false;
    for (let s = Math.max(0, from - 1), h = by.heading(s, 0.1); s < Math.min(by.total, to + OVER + 2) && !bent; s += 0.2) { const g = by.heading(s, 0.1); bent = Math.abs(Math.atan2(Math.sin(g - h), Math.cos(g - h))) > 0.5; h = g; } if (!bent) out.push(by);
  } return out;
}
/** Longest that a truck waits for others on one way, by what it brings, and in all once it is behind (ms, estimates). */
const WAITS = { home: 15_000, urgent: 2000, other: 4000, all: 4000 };
/** So many places between two stands are looked at. */
const HALTS = 5;
function* search(p: Plan, k: number, track: Track, start: number, near: readonly Plan[], all: boolean, under: boolean, since: number): Generator<void, { cost: number; track: Track; gait: Gait } | null> {
  const l = p.legs[k], D = track.total, long = D > 60 ? 2 : 1, dt = TICK * long, k0 = Math.ceil(start / dt), a = under ? way(l, k0 * dt) : 0, n = Math.round((D - a) / (0.25 * long)); if (n < 2) return null; const now = start, P = wx(A.rows[p.round.row].pocket);
  const cell = (D - a) / n, due = Math.max(k0 + 1, Math.floor((l.own?.[1] ?? l.t1) / dt)), bent = bend(track), soon = start + 1000 * takes(counted(track) - bent.sum[Math.min(bent.sum.length - 1, Math.round(a / STRIDE))], 2.1), fast = (i: number): number => Math.max(1, Math.min(5, Math.floor(0.15 + (FASTEST * dt) / 1000 / cell / bent.by[Math.min(bent.by.length - 1, Math.round((a + i * cell) / STRIDE))])));
  // it may come so much later for the sake of others, and the less the later it is already: without that every round waited for the next, and after ten minutes all were minutes behind
  const behind = soon - (l.home ? p.round.endT : (l.own?.[1] ?? l.t1)), until = Math.max(due, Math.ceil(soon / dt) + 2) + Math.ceil(Math.max(500, Math.min(WAITS[l.home ? "home" : presses(p) ? "urgent" : "other"], WAITS.all - behind)) / dt);
  // who is anywhere near this way at each moment: asked once, not for every place on it
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let s = a; ; s = Math.min(D, s + 1)) { const [x, z] = track.point(s); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); if (s >= D) break; }
  // for a car that comes he waits until it is past
  const cars = near.filter((o) => !o.legs.length && (o.way[8] === BOX ? Array.from({ length: Math.ceil(o.way.length / W / 4) }, (_, e) => e * 4 * W) : [0, o.way.length - W]).some((i) => o.way[i] > x0 - 2 && o.way[i] < x1 + 2 && o.way[i + 1] > z0 - 6 && o.way[i + 1] < z1 + 6)), boxes = cars.filter((o) => o.way[8] === BOX), past = boxes.reduce((e, o) => { for (let i = o.way.length - W; i >= 0; i -= W) if (o.way[i] > x0 - 2 && o.way[i] < x1 + 2 && o.way[i + 1] > z0 - 3 && o.way[i + 1] < z1 + 3) return Math.max(e, Math.ceil((o.first + i / W) / long) + Math.ceil(n / 3)); return e; }, 0), last = Math.max(until + (cars.length > boxes.length && (l.home || cars.some((o) => o.near)) ? Math.ceil(PASSES / dt) : 0), Math.min(past, k0 + 240 / long));
  const there: [Float32Array, number][][] = [], at_ = (t: number): [Float32Array, number][] => (there[t - k0] ??= near.flatMap((o) => Array.from({ length: long }, (_, u): [Float32Array, number] | null => { const m = t * long - u, j = at(o, m); return j >= 0 && o.way[j] > x0 - 3 && o.way[j] < x1 + 3 && o.way[j + 1] > z0 - 5.5 && o.way[j + 1] < z1 + 5.5 && counts(p, o, m, j, now, all) ? [o.way, j] : null; }).filter((e) => e !== null)));
  const spots = Array.from({ length: n + 1 }, (_, i) => { const s = a + i * cell, [x, z] = track.point(s), h = k === 0 && s < 0.02 ? NORTH : track.heading(s, 0.55); return { x, z, s: Math.sin(h), c: Math.cos(h), tail: i && i < n ? tailOf(p, { track }, s) : ALONE }; });
  work.done += 4 * n; yield; const r = yield* pacing({ n, at: 0, v: under ? Math.round(((way(l, k0 * dt) - way(l, k0 * dt - 100)) / 0.1) * (dt / 1000) / cell) : 0, from: k0, due, last, late: (presses(p) ? 1.6 : 0.4) * long, most: 5, like: Math.min(5, ((l.home ? HOMEWARD : EVEN) * dt) / 1000 / cell), first: k ? 0.03 * long : 0, early: 0.04 * long, rest: (i) => (k && Math.abs(spots[i].x - P) < 0.05 ? 0.02 : 0.15) * long, slow: fast, hit: (i, t) => {
    if (k === 0 && i === 0) return 0; const q = spots[i]; let w = 0; for (const [o, j] of at_(t)) if (far2(o, j, q.x, q.z) < 30) w = Math.max(w, clash(q.x, q.z, q.s, q.c, o, j, q.tail)); return w > EASY / 2 ? w : 0;
  } }); if (!r) return null;
  const was = under ? Array.from({ length: k0 - Math.floor(since / dt) + 1 }, (_, q) => way(l, (Math.floor(since / dt) - 1 + q) * dt)) : [], s = even([...was, ...r.cells.map((i) => a + i * cell)], was.length + 1); let t0 = (k0 - was.length) * dt;
  if (!under) { while (s.length > 2 && s[1] < 0.01) { s.shift(); t0 += dt; } s[0] = 0; } return { cost: r.cost, track, gait: { t0, dt, s } };
}
/** Its ways from now on, one after the other, clear of all others as far as that goes. Stops after each search.*/
function* settling(p: Plan, others: readonly Plan[], now: number, again = false): Generator<void, void> {
  const near = others.filter((o) => o !== p && o.key !== p.key && o.way.length); let some = false; if (again) { follow(p, now + LEAD); sample(p); }
  for (let k = 0; k < p.legs.length; k++) { if (stays(p, k) <= now || !rubs(p, k, now, near, !again) || p.legs[k].t1 <= now) { yield; continue; } yield* tune(p, k, now, near, !again); follow(p); some = true; yield; }
  if (some) { if (p.legs[p.legs.length - 1].home) p.end = p.legs[p.legs.length - 1].t1; sample(p); }
}
/** Those into whom it comes on its new ways look for theirs. */
function* heeding(F: Fleet, p: Plan): Generator<void, void> {
  for (const o of [...F.plans]) { const t = clock.now; yield; if (o !== p && o.way.length && o.held_ === undefined && o.legs.some((_, k) => o.legs[k].t1 > t && rubs(o, k, t, [p]))) { if (!o.gave || t - o.gave[0] > 15_000) o.gave = [t, 0]; if (o.gave[1]++ < 4) o.held_ = t - 401; } }
}
/** Who was held up looks for his way again, and those into whom he comes now because he stands there longer. One search in a picture. */
const looks = new WeakMap<Fleet, { p: Plan; g: Generator<void, void> }>();
/** The visitor stands in an aisle: the trucks look for a way past him as past one another. So long ahead he is taken to stay (ms, estimate). */
const STAYS = 12_000, /** and so much more room on either side he has than another man (m, estimate): the one at the bar went past his eyes at 0.74 m. */ ROOM = 0.35;
export function visitor(F: Fleet, g: { x: number; z: number } | null, t: number): void {
  if (!g) { delete F.eye; return; } const o = F.eye, first = Math.floor(t / TICK); if (o && Math.hypot(o.way[0] - g.x, o.way[1] - g.z) < 0.15 && first >= o.first && first < o.first + STAYS / TICK / 2) return;
  const n = STAYS / TICK, way = new Float32Array(n * W); for (let i = 0; i < n * W; i += W) { way[i] = g.x; way[i + 4] = g.x - ROOM; way[i + 6] = g.x + ROOM; way[i + 1] = way[i + 5] = way[i + 7] = g.z; }
  F.eye = { key: "", first, way, legs: [], jobs: [], stops: [], round: {} } as unknown as Plan;
  for (const p of F.plans) if (p.held_ === undefined && p.way.length && p.legs.some((l, k) => l.t1 > t && l.t0 < t + STAYS && rubs(p, k, t, [F.eye!]))) { if (!p.gave || t - p.gave[0] > 15_000) p.gave = [t, 0]; if (p.gave[1]++ < 4) p.held_ = t - 401; }
}
/** Runs a plan of work on until so much is done; true: it is at its end. */
function some<T>(g: Generator<void, T>, much: number): boolean { const end = work.done + much; while (work.done < end) if (g.next().done) return true; return false; }
/** So much is looked at for one moment of the plant (work, pace.ts): about 1.5 ms each for the ways and for the new rounds. */
const MUCH = 6000;
/** Who was held up looks for his way again, a piece of the search for each moment of the plant (`share` moments in one picture). */
export function traffic(F: Fleet, t: number, share = 1): void {
  clock.now = t; for (const end = work.done + MUCH * share; work.done < end;) {
    let w = looks.get(F); if (!w) {
      const l = F.plans.filter((p) => p.held_ !== undefined && (t - p.held_ > 400 || p.legs.some((q) => q.t0 > t && q.t0 < t + 700))).sort((a, b) => a.held_! - b.held_!), p = l[0]; if (!p) return;
      delete p.held_; looks.set(F, (w = { p, g: looking(F, p, t) }));
    }
    if (!F.plans.includes(w.p) || some(w.g, end - work.done)) looks.delete(F);
  }
}
function* looking(F: Fleet, p: Plan, t: number): Generator<void, void> { yield* settling(p, [...F.plans, ...(F.eye ? [F.eye] : []), ...(F.cars ?? []), ...(F.box ? [F.box] : [])], t, true); yield* heeding(F, p); }
/** Ends what is being looked for: it cannot be handed over from the worker to the page (away.ts), and both must go on alike. */
export function finish(F: Fleet, t: number): void { clock.now = t; const w = looks.get(F), c = works.get(F); looks.delete(F); works.delete(F); if (w && F.plans.includes(w.p)) some(w.g, Infinity); if (c) some(c, Infinity); }
/** From the stock round the tail of the truck to its gang's side. */
function over(stock: Deck, dk: Deck): [number, number][] { const side = dk.nose > 0 ? -1 : 1, z = Math.min(stock.z - 1.1, dk.z + 1.35); return [[dk.x + side * 0.7, z]]; }
/** The places at every tick, for those who are planned later. */
export function sample(p: Plan): void {
  p.first = Math.floor(Math.min(p.legs[0].t0, p.from) / TICK); /* at its dock too: who came home there drove into one that had been held up */ const last = Math.ceil((p.end < Infinity ? p.end : p.legs[p.legs.length - 1].t1 + 20_000) / TICK), w = new Float32Array(Math.max(0, last - p.first + 1) * W);
  for (let k = p.first, i = 0; k <= last; k++) { const q = truckAt(p, k * TICK); w[i++] = q.x; w[i++] = q.z; w[i++] = Math.sin(q.heading); w[i++] = Math.cos(q.heading); const n = crewOf(p.round.component), a = (q.v > 0.02 && n > 1 && trailAt(p, q, FILE(1))) || NOBODY, b = (q.v > 0.02 && n > 2 && trailAt(p, q, FILE(n - 1))) || NOBODY; w[i++] = a[0]; w[i++] = a[1]; w[i++] = b[0]; w[i++] = b[1]; w[i++] = q.v < 0.02 && idles(p, q.leg, k * TICK) ? 1 : 0; } p.way = w;
}
/** Ms at which the truck can go home: the last piece is down and its men are back at the bar. */
function leaves(p: Plan): number { const j = p.jobs[p.jobs.length - 1], c = course(j.carried), e = spot({ load: { ...j.carried, down: true }, phase: "release", u: 1, slot: 0 }); return single(p.round.component) ? Math.max(j.t + clearMs(c, j.f), j.down + c.ms.release * j.f + 1500) : j.down + c.ms.release * j.f + 1000 * (TURN + Math.hypot(e.x - wx(A.rows[p.round.row].pocket), 1.65) / STEP); }
/** The way home from the last stop to a free dock: up the aisle, round to the return lane and south. */
function* homing(p: Plan, dock: number, others: readonly Plan[], live: boolean): Generator<void, number> {
  const row = A.rows[p.round.row], lane = wx(row.lane), back = wx(row.back), P = wx(row.pocket), cross = (dockAt(0)[1] + 0.95 + wz(A.dockStockY) - 0.4) / 2, z = p.stops[p.stops.length - 1], [xd, zd] = dockAt(dock), line = cross + (xd > back ? -1 : 1) * BEHIND, near = others.filter((o) => o !== p && o.way.length), known = new Map<number, number>(), t0 = p.leave; p.to = dock;
  const turns = p.round.row === 0 ? [z - 1.8, z - 3.6, z - 6] : TRUCK_OPENINGS_Z.filter((q) => q < z - 1.7).sort((a, b) => b - a).slice(0, 2); if (!turns.length) turns.push(z - 3.6);
  let best = Infinity, leg: Leg | null = null, bad = 0;
  for (const turn of turns) {
    const track = new Track([[P, z], ...(z - turn > 3.4 ? [[P, z - 0.9], [lane, z - 2.6], [lane, turn]] : [[P, turn]]) as P2[], [back, turn], [back, line], [xd, line], [xd, zd]], 0.9), D = counted(track), T = Math.max(takes(D, EMPTY), Math.min(takes(D, HOMEWARD), (p.round.endT - t0) / 1000));
    for (const w of [0, 1, 2, 3, 4.5, 6, 8, 11, 14]) for (const g of [1, 0.9, 1.12]) {
      const q: Leg = { t0: t0 + w * 1000, t1: t0 + w * 1000 + 1000 * Math.max(takes(D, EMPTY), T * g), track, home: true }; let c = 0.6 * Math.max(0, (q.t1 - p.round.endT) / 1000) + 0.05 * w + (g === 1 ? 0 : 0.3); if (c >= best) continue; yield;
      const hit = onWay(near, q, (best - c) / 40, p.round) + (w ? standing(near, P, z, t0, q.t0, (best - c) / 40, known) : 0); c += 40 * hit; if (c < best) [best, leg, bad] = [c, q, hit];
    }
  }
  p.legs.push(leg!); /* it stood there longer meanwhile */ delay(leg!, p.leave, EMPTY); p.end = leg!.t1; sample(p); yield* settling(p, near, p.leave - 1); if (live && leg!.t0 < clock.now + 100) { delay(leg!, clock.now + 100, EMPTY); p.end = leg!.t1; sample(p); p.held_ = clock.now; } return bad;
}

// ------------------------------------------------------------------ all of them
/** The trucks of the hall: always the same ones; eight have a rack for wheels. More than are ever at work at once (46 counted), so nobody waits for one. The number is an estimate. */
const TRUCKS = 49, RACKS = 8;
export interface Fleet { /** Cars that are pushed out now (rollers). */ cars?: Plan[]; /** The visitor's own car on its way out (passage.ts). */ box?: Plan; /** The visitor, as a thing that stands (visitor). */ eye?: Plan; /** Units taken so far from the stock of each component. */ taken: Record<string, number>; plans: Plan[]; trucks: Truck[]; /** Until when each man is busy with his last round (ms). */ men: Map<string, number>; /** Rounds for which there is no truck at this moment. */ none?: string[]; /** Legs on which no way clear of all others was found, legs, homes without a free dock. */ tight: number; legs: number; full: number }
const usable: number[] = Array.from({ length: A.dockCols }, (_, k) => k).filter((k) => !IN_WAY(k));
export const fleet = (): Fleet => ({ taken: {}, plans: [], trucks: Array.from({ length: TRUCKS }, (_, i) => ({ id: `truck.${i + 1}`, rack: i < RACKS, dock: -1, heading: NORTH })), men: new Map(), tight: 0, legs: 0, full: 0 });
/** What stands at a dock at a moment: a truck without work, one that is still being loaded, one that comes home there. */
function taken(F: Fleet, t: number): Set<number> {
  const s = new Set<number>(), known = new Set(F.plans.map((p) => p.truck)); for (const q of F.trucks) if (q.dock >= 0 && !known.has(q.id)) s.add(q.dock);
  for (const p of F.plans) { if (p.legs[0].t0 > t - 2500) s.add(p.dock); if (p.to >= 0 && !F.plans.some((q) => q !== p && q.truck === p.truck && q.from >= p.from && q.legs[0].t0 <= t - 2500 && q.legs[0].t0 > p.legs[0].t0)) s.add(p.to); } return s;
}
function dockFor(F: Fleet, comp: number, comps: number, t: number): number {
  const home_ = Math.round(((comp + 0.5) / comps) * A.dockCols - 0.5), s = taken(F, t); let best = -1, cost = Infinity;
  for (const k of usable) { const q = Math.abs(k - home_) * 0.4 + (s.has(k - 1) ? 4 : 0) + (s.has(k + 1) ? 4 : 0); if (!s.has(k) && q < cost) [best, cost] = [k, q]; }
  if (best < 0) { F.full++; best = usable[(comp * 7 + F.full) % usable.length]; } return best;
}
/** Brings the timetable up to the moment t: rounds that have begun get their plan, trucks that are empty their way home. `jump`: everything is new, the trucks stand where they would. */
/** Those that go home soon, then the rounds that have begun and have no plan yet. */
const homes = (F: Fleet, t: number, jump: boolean): Plan[] => F.plans.filter((q) => q.to < 0 && q.leave < t + (jump ? 1500 : BEFORE)).sort((a, b) => a.leave - b.leave);
const begun = (F: Fleet, rounds: readonly Round[]): Round[] => { const have = new Set([...F.plans.map((p) => p.key), ...(F.none ?? [])]); return rounds.filter((q) => !have.has(`${q.id}@${q.startT}`)).sort((a, b) => a.startT - b.startT || a.id - b.id); };
const due = (F: Fleet, rounds: readonly Round[], t: number, jump: boolean): boolean => homes(F, t, jump).length > 0 || begun(F, rounds).length > 0;
/** One of them planned, a piece at a time. */
function* coming(F: Fleet, rounds: readonly Round[], comps: readonly { id: string; truckLoad: number }[], t: number, jump: boolean, made: Made[]): Generator<void, void> {
  const go = function* (p: Plan): Generator<void, void> { if (p.to >= 0) return; const bad = yield* homing(p, dockFor(F, comps.findIndex((c) => c.id === p.round.component), comps.length, p.leave + 1000 * takes(Math.abs(p.stops[p.stops.length - 1] - wz(A.crossBackY)) + 14, 1.7)), F.box ? [...F.plans, F.box] : F.plans, !jump); if (bad > 0.1) F.tight++; if (!jump) yield* heeding(F, p); for (const m of p.round.men) F.men.set(m, p.end); };
  const h = homes(F, t, jump)[0]; if (h) return yield* go(h); const r = begun(F, rounds)[0], key = `${r.id}@${r.startT}`;
  for (const p of F.plans) if (p.to < 0 && p.round.men.some((m) => r.men.includes(m))) yield* go(p);
  const i = comps.findIndex((c) => c.id === r.component), rack = r.component === "wheels", from = jump ? r.startT : Math.max(r.startT, ...r.men.map((m) => F.men.get(m) ?? 0));
  // the truck they came home with, else the nearest that stands there without work
  const busy = new Set(F.plans.filter((p) => p.end > from + 1).map((p) => p.truck)), own = F.plans.filter((p) => p.to >= 0 && p.round.men.includes(r.men[0]) && !busy.has(p.truck)).sort((a, b) => b.end - a.end)[0]; for (const q of F.plans) if (q !== own && q.from > (own?.from ?? 0) && q.truck === own?.truck) busy.add(q.truck);
  // it stands where it came home to, not where it set out from
  for (const q of F.trucks) if (!busy.has(q.id)) { const l = F.plans.filter((p) => p.truck === q.id && p.to >= 0).sort((a, b) => b.from - a.from)[0]; if (l) q.dock = l.to; }
  let truck = own ? F.trucks.find((q) => q.id === own.truck && q.rack === rack) : undefined; if (truck && own) truck.dock = own.to;
  if (!truck) { const st = stockAt(i, comps.length), l = F.trucks.filter((q) => q.rack === rack && !busy.has(q.id)); truck = l.sort((a, b) => far(a, st) - far(b, st))[0]; }
  if (!truck) { (F.none ??= []).push(key); return; } if (truck.dock < 0) truck.dock = dockFor(F, i, comps.length, from);
  const m = yield* planning(key, r, truck, from, stockAt(i, comps.length), slots(r.component, comps[i].truckLoad), F.taken[r.component] ?? 0, F.box ? [...F.plans, F.box] : F.plans);
  F.taken[r.component] = (F.taken[r.component] ?? 0) + m.plan.jobs.filter((q) => q.stop < 0).length; F.plans.push(m.plan); made.push(m); F.tight += m.clash; F.legs += r.locations.length; if (!jump) yield* heeding(F, m.plan);
}
export function advance(F: Fleet, rounds: readonly Round[], comps: readonly { id: string; truckLoad: number }[], t: number, jump: boolean, share = 1): Made[] {
  const made: Made[] = []; clock.now = t; F.none = [];
  if (jump) while (due(F, rounds, t, true)) some(coming(F, rounds, comps, t, true, made), Infinity);
  else for (const end = work.done + MUCH * share; work.done < end;) { let g = works.get(F); if (!g) { if (!due(F, rounds, t, false)) break; works.set(F, (g = coming(F, rounds, comps, t, false, made))); } if (some(g, end - work.done)) works.delete(F); }
  if (jump) { const s = taken(F, t), l = [...usable].reverse().concat(Array.from({ length: A.dockCols }, (_, k) => k).filter(IN_WAY)).filter((k) => !s.has(k)); for (const q of F.trucks) if (q.dock < 0) q.dock = l.shift() ?? 0; }
  for (const p of F.plans) if (p.to >= 0 && p.end <= t) { const q = F.trucks.find((e) => e.id === p.truck)!; if (!F.plans.some((o) => o !== p && o.truck === p.truck && o.from >= p.from)) q.dock = p.to; }
  F.plans = F.plans.filter((p) => Math.max(p.end, p.round.endT) > t - 1000); return made;
}
const far = (q: Truck, st: Deck): number => { if (q.dock < 0) return 50; const [x, z] = dockAt(q.dock); return Math.hypot(x - st.x, z - st.z); };
