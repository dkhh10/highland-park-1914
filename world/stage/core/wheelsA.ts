// The third step of 1913, the wheels: who takes which wheel when, and by which way. S001 pp.135-136: everything was brought to the standing car and put on by
// hand; the simulation has the step, its two men and its length. Phases, feet and grips are those of 1914 (handling.ts): here they get their place inside the
// operation, which they never change (D108, D259). The four wheels stand on their treads beside the car. One man has its near side, the other rolls his wheels
// round its ends to the far side. Places, order and ways are estimates.
import { wayThrough, footing, holding, hubOf, rollWay, WHEEL, workPoint, CLEAR, type Job, type Spot } from "../handling";
import type { CarPose, Handling, HandlingPhase } from "../contract";
import type { Goal } from "./agent";
import { COLUMN_X, COLUMN_Z, columnBox, KIT_AT, local, toLocal } from "./plan";
import { BACK, BACK_MAX, onSpot, type Piece, timetable, turned, turning } from "./wheels";

type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
export const AT_CAR = ["fl", "fr", "rl", "rr"] as const;
export type Corner = (typeof AT_CAR)[number];
/** The wheels stand one beside the other, treads along the car, the last to go nearest to it (m from the middle of the kit to the left). */
const ROW: Record<Corner, number> = { rr: -0.2175, rl: -0.0725, fl: 0.0725, fr: 0.2175 };
/** Where each stands beside its car (chassis-local, ahead and left), and a little turned as men set them down (rad). */
export const wheelInKit = (at: Corner, seed = 0): { a: number; l: number; turn: number } => ({ a: KIT_AT.wheels[0] + 0.05 * Math.sin(seed * 7.3 + ROW[at] * 40), l: KIT_AT.wheels[1] + ROW[at], turn: 0.06 * Math.sin(seed * 3.1 + ROW[at] * 90) });
/** Middle of a wheel that is rolled round the front or the back of the car (m ahead of its middle), clear of the ends of the frame; past the front wheel on the way to the rear one (m to the side). */
const FRONT = 2, REAR = -1.86, PAST = -1.27;
/** The man behind it needs the floor from here on (chassis-local, m): a column in it, and he takes the way round the front. */
const ROOM = { a0: -2.6, a1: -1.6, l0: -1.42, l1: 1.9 };
/** The near man lets the other go first, who takes the outer wheel (s); meanwhile he waits here, chassis-local and turned from the car's heading. */
const AFTER = 0.7, WAIT: readonly [number, number, number] = [-1, 1.32, -0.5];

type P = [number, number];
/** A way through these points with round corners, in steps of a few cm. */
function rounded(p: readonly P[], r = 0.85): P[] {
  const out: P[] = [p[0]], add = (q: P): void => { const o = out[out.length - 1], n = Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 0.06); for (let i = 1; i <= n; i++) out.push([o[0] + ((q[0] - o[0]) * i) / n, o[1] + ((q[1] - o[1]) * i) / n]); };
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, la * 0.5, lc * 0.5);
    const s: P = [b[0] + ((a[0] - b[0]) * q) / la, b[1] + ((a[1] - b[1]) * q) / la], e: P = [b[0] + ((c[0] - b[0]) * q) / lc, b[1] + ((c[1] - b[1]) * q) / lc]; add(s);
    for (let k = 1; k <= 12; k++) { const u = k / 12, v = 1 - u; out.push([v * v * s[0] + 2 * v * u * b[0] + u * u * e[0], v * v * s[1] + 2 * v * u * b[1] + u * u * e[1]]); }
  }
  add(p[p.length - 1]); return out;
}
/** From one line to a parallel one, setting off and coming in along it. */
const bend = (a: P, b: P): P[] => Array.from({ length: 33 }, (_, i) => { const u = i / 32, v = 1 - u, k = (b[0] - a[0]) * 0.5; return [a[0] + 3 * v * v * u * k + 3 * v * u * u * (b[0] - a[0] - k) + u * u * u * (b[0] - a[0]), a[1] + (3 * v * u * u + u * u * u) * (b[1] - a[1])] as P; });

/** Is the floor behind this car free for a man with a wheel? */
function behindFree(c: Car): boolean {
  for (let i = 0; i < COLUMN_X.length; i++) for (const z of COLUMN_Z) { const b = columnBox(i, z), p = toLocal(c.x, c.z, c.heading, b.x0, b.z0), q = toLocal(c.x, c.z, c.heading, b.x1, b.z1); if (Math.max(p[0], q[0]) > ROOM.a0 && Math.min(p[0], q[0]) < ROOM.a1 && Math.max(p[1], q[1]) > ROOM.l0 && Math.min(p[1], q[1]) < ROOM.l1) return false; }
  return true;
}
const HUB = WHEEL.track + CLEAR;
/** The way of a wheel from the kit to where it stands before its hub, chassis-local. */
function wayTo(at: Corner, seed: number, round: boolean): P[] {
  const k = wheelInKit(at, seed), s: P = [k.a, k.l], a = at[0] === "f" ? WHEEL.axle : -WHEEL.axle;
  if (at[1] === "l") return bend(s, [a, HUB]);
  if (at === "fr") return rounded([s, [FRONT, s[1]], [FRONT, -HUB], [a, -HUB]]);
  return round ? rounded([s, [FRONT, s[1]], [FRONT, PAST], [0.6, PAST], [-0.35, -HUB], [a, -HUB]], 0.6) : rounded([s, [REAR, s[1]], [REAR, -HUB], [a, -HUB]]);
}
interface Plan { jobs: [Job, Job]; back: ReturnType<typeof wayThrough>; pieces: Piece[]; /** s from the start of the operation until he sets off from where he waits, and until he is at the wheel. */ from: number; there: number; wait: Spot; short: number }
const spot = (c: Car, a: number, l: number, turn: number): Spot => { const [x, z] = local(c.x, c.z, c.heading, a, l); return { x, z, heading: c.heading + turn }; };

/** Walks a way in T seconds: turns to it, sets off and stops, and turns to his work, as walkTo() does on a straight one. */
function walked(w: ReturnType<typeof wayThrough>, a: Spot, b: Spot, u: number, T: number): Spot {
  const L = w[w.length - 1].d, h0 = w[0].heading, h1 = w[w.length - 1].heading, t = u * T, w1 = onSpot(a.heading, h0), w2 = onSpot(h1, b.heading), k = w1 + w2 > 0 ? Math.min(1, Math.max(0, T - L / BACK_MAX - 0.35) / (w1 + w2)) : 0, M = T - k * (w1 + w2), q = Math.max(0, Math.min(1, (t - k * w1) / M)), r = Math.min(0.45, 0.35 / M);
  const d = (L * (q < r ? (q * q) / (2 * r) : q > 1 - r ? 1 - r - ((1 - q) * (1 - q)) / (2 * r) : q - r / 2)) / (1 - r); let i = 1; while (i < w.length - 1 && w[i].d < d) i++;
  const p = w[i - 1], n = w[i], v = Math.min(1, Math.max(0, (d - p.d) / (n.d - p.d || 1))), way = turned(p.heading, n.heading, v), t1 = turning(a.heading, h0), t2 = turning(h1, b.heading);
  return { x: p.x + (n.x - p.x) * v, z: p.z + (n.z - p.z) * v, heading: t < t1 ? turned(a.heading, way, t / t1) : T - t < t2 ? turned(way, b.heading, 1 - (T - t) / t2) : way };
}

export class WheelCrewA {
  private readonly plans = new Map<string, Plan>();
  /** Operations too short for their four wheels even at the shortest times: for the test. */
  readonly tooShort = new Set<string>();
  reset(): void { this.plans.clear(); }
  private plan(stand: number, unit: number, c: Car, i: 0 | 1, secs: number): Plan {
    const key = `${stand}:${unit}:${i}:${secs}`; let p = this.plans.get(key); if (p) return p;
    const world = (l: readonly P[]) => l.map(([a, b]) => { const [x, z] = local(c.x, c.z, c.heading, a, b); return { x, z }; }), round = !behindFree(c), side = i ? "r" : "l";
    const jobs = (["f", "r"] as const).map((e): Job => { const at = `${e}${side}` as Corner, h = hubOf(c, at), hub = { x: h[0], z: h[2] }, path = world(wayTo(at, stand, round)), fore = at === "fl" || (at === "rr" && !round); return { at, heading: c.heading, hub, nut: hub, row: path[0], path, ...(fore && { fore }) }; }) as [Job, Job];
    const end = footing(jobs[0], "tighten", 1), next = footing(jobs[1], "reach", 0), [ea, el] = toLocal(c.x, c.z, c.heading, end.x, end.z), [na, nl] = toLocal(c.x, c.z, c.heading, next.x, next.z);
    // back to the kit: the near man along the car, the other round its front as he came, and past the kit when his next wheel goes that way again
    const back = wayThrough(world(i ? rounded(round ? [[ea, el], [FRONT + 0.3, el], [FRONT + 0.3, nl + 0.45], [na, nl + 0.45], [na - 0.02, nl]] : [[ea, el], [FRONT + 0.3, el], [FRONT + 0.3, nl], [na, nl]]) : rounded([[ea, el], [na, nl]]))), walk = back[back.length - 1].d, turn = onSpot(end.heading, back[0].heading) + onSpot(back[back.length - 1].heading, next.heading);
    const first = footing(jobs[0], "reach", 0), wait: Spot = i ? first : spot(c, ...WAIT), far = Math.hypot(first.x - wait.x, first.z - wait.z), there = i ? 0 : AFTER + far / BACK + 0.5, T = timetable(secs, walk, rollWay(jobs[1]), false, 0, there, turn, rollWay(jobs[0]));
    if (T.short > 0.01) this.tooShort.add(key);
    if (this.plans.size > 400) this.plans.clear();
    this.plans.set(key, (p = { jobs, back, pieces: T.pieces, from: Math.max(0, T.lag - far / BACK - 0.5), there: T.lag, wait, short: T.short })); return p;
  }
  /** Where a man of the gang waits for the step to begin: the far man behind his first wheel, the near man clear of him. */
  waits(c: Car, stand: number, i: 0 | 1): Spot { return this.plan(stand, -1, c, i, 45).wait; }
  /** What he does now; `op`: the step (simulated ms). */
  goal(stand: number, unit: number, c: Car, i: 0 | 1, op: { startT: number; endT: number }, t: number): Spot & Pick<Goal, "handling" | "target"> {
    const p = this.plan(stand, unit, c, i, (op.endT - op.startT) / 1000), s = (t - op.startT) / 1000;
    if (s < p.there) { const to = footing(p.jobs[0], "reach", 0), k = (s - p.from) / Math.max(0.01, p.there - p.from); return { ...(k <= 0 ? p.wait : walked(wayThrough([p.wait, to]), p.wait, to, k, p.there - p.from)), target: null }; }
    const e = p.pieces.reduce((a, b) => (s >= b.t0 ? b : a)), u = e.t1 > e.t0 ? Math.min(1, (s - e.t0) / (e.t1 - e.t0)) : 1, j = p.jobs[e.wheel];
    if (e.phase === "back") return { ...walked(p.back, footing(p.jobs[0], "tighten", 1), footing(p.jobs[1], "reach", 0), u, e.t1 - e.t0), target: null };
    const at = footing(j, e.phase, u), handling: Handling = { part: e.wheel ? "wheel_r" : "wheel_f", at: j.at, slot: 0, crew: 1, phase: e.phase as HandlingPhase, u, ms: (e.t1 - e.t0) * 1000, carId: unit, ...(j.fore && { fore: true as const }) };
    return { ...at, handling, target: workPoint(holding(handling, at, c), e.phase as HandlingPhase) };
  }
  /** The wheels on the car while the step runs: each from the moment its man lets go of it. */
  fitted(stand: number, unit: number, c: Car, op: { startT: number; endT: number }, t: number, men: number): string[] {
    const s = (t - op.startT) / 1000; return ([0, 1] as const).slice(0, men).flatMap((i) => { const p = this.plan(stand, unit, c, i, (op.endT - op.startT) / 1000); return ([0, 1] as const).filter((w) => s >= p.pieces.find((e) => e.wheel === w && e.phase === "release")!.t0).map((w) => `wheel_${p.jobs[w].at}`); });
  }
}
