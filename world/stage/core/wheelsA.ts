// The third step of 1913, the wheels: who takes which wheel when, and by which way. S001 pp.135-136: everything was brought to the standing car and put on by
// hand; the simulation has the step, its two men and its length. Phases, feet and grips are those of 1914 (handling.ts): here they get their place inside the
// operation, which they never change (D108, D259). The four wheels stand on their treads beside the car. One man has its near side, the other rolls his wheels
// round its ends to the far side. Places, order and ways are estimates.
import { hyp } from "./hyp";
import { wayThrough, footing, holding, hubOf, rollWay, WHEEL, workPoint, CLEAR, NEAR, type Job, type Spot } from "../handling";
import type { CarPose, Handling, HandlingPhase } from "../contract";
import type { Goal } from "./agent";
import { COLUMN_X, COLUMN_Z, columnBox, KIT_AT, local, toLocal } from "./plan";
import { BACK, BACK_MAX, onSpot, type Piece, timetable, turned, turning } from "./wheels";

import { AT_CAR, wheelInKit, type Corner } from "./wheelkit";
export { AT_CAR, wheelInKit, type Corner };

type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
/** The man who carries a wheel round the front or the back of the car (m ahead of its middle), the wheel clear of the ends of the frame; and beside it on the far side (m). */
const FRONT = 2.3, REAR = -2.2, FAR = 1.62, /** Metres in which he turns from the row into his way. */ SWING = 0.6;
/** On the far side he has turned to the car so far (m of his way) before the hub, and takes so long for it: he goes the last bit sideways, the wheel between him and the car. Before, he went along the car with the wheel across his way and turned at the hub: it went through the man who waits at the motor of the next stand, 0.4 m on (F223, D509). Estimates. */
const TURNED = 0.55, TURNS = 0.75;
/** The man behind it needs the floor from here on (chassis-local, m): a column in it, and he takes the way round the front. */
const ROOM = { a0: -2.6, a1: -1.6, l0: -1.42, l1: 1.9 };
/** The near man lets the other go first, who takes the outer wheel: he sets out for the row only so long after that one has gone off with it (s). Before, he came up while the other still lifted, their heads 0.24 m apart. Meanwhile he waits here, chassis-local and turned from the car's heading. At the second wheels it is the other way round. */
const AFTER = 0.3, /** So much earlier the near man goes for his second wheel (s). */ EARLIER = -2.7, WAIT: readonly [number, number, number] = [-1, 1.32, 0.72] /* he faces the stack */;

type P = [number, number];
/** A way through these points with round corners, in steps of a few cm. */
export function rounded(p: readonly P[], r = 0.85): P[] {
  const out: P[] = [p[0]], add = (q: P): void => { const o = out[out.length - 1], n = Math.ceil(hyp(q[0] - o[0], q[1] - o[1]) / 0.06); for (let i = 1; i <= n; i++) out.push([o[0] + ((q[0] - o[0]) * i) / n, o[1] + ((q[1] - o[1]) * i) / n]); };
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = hyp(a[0] - b[0], a[1] - b[1]), lc = hyp(c[0] - b[0], c[1] - b[1]), q = Math.min(r, la * 0.5, lc * 0.5);
    const s: P = [b[0] + ((a[0] - b[0]) * q) / la, b[1] + ((a[1] - b[1]) * q) / la], e: P = [b[0] + ((c[0] - b[0]) * q) / lc, b[1] + ((c[1] - b[1]) * q) / lc]; add(s);
    for (let k = 1; k <= 12; k++) { const u = k / 12, v = 1 - u; out.push([v * v * s[0] + 2 * v * u * b[0] + u * u * e[0], v * v * s[1] + 2 * v * u * b[1] + u * u * e[1]]); }
  }
  add(p[p.length - 1]); return out;
}
/** Is the floor behind this car free for a man with a wheel? */
function behindFree(c: Car): boolean {
  for (let i = 0; i < COLUMN_X.length; i++) for (const z of COLUMN_Z) { const b = columnBox(i, z), p = toLocal(c.x, c.z, c.heading, b.x0, b.z0), q = toLocal(c.x, c.z, c.heading, b.x1, b.z1); if (Math.max(p[0], q[0]) > ROOM.a0 && Math.min(p[0], q[0]) < ROOM.a1 && Math.max(p[1], q[1]) > ROOM.l0 && Math.min(p[1], q[1]) < ROOM.l1) return false; }
  return true;
}
/** Where he stands at the hub (m to the side), and with the wheel still over the row. */
const HUB = WHEEL.track + CLEAR + NEAR;
/**
 * His way with the wheel in both hands from the kit to the hub, chassis-local: a step back from the row while he turns, or the wheel before him would brush the one beside it, along the car or round its front or
 * back, and the last steps straight in. He faces the way he goes; he begins and ends facing the car.
 */
function wayTo(at: Corner, seed: number, round: boolean, late = at[1] === "l"): [number, number, number][] {
  const k = wheelInKit(at, seed), s = k.l + NEAR, a = at[0] === "f" ? WHEEL.axle : -WHEEL.axle, side = at[1] === "l" ? 1 : -1, go = at === "rl" || (at === "rr" && !round) ? -1 : 1, out = s + 0.14, first: P[] = [[k.a, s], [k.a + 0.12 * go, out]];
  const way = at[1] === "l" ? rounded([...first, [a, out], [a, HUB]], 0.5) : rounded([...first, [go > 0 ? FRONT : REAR, out], [go > 0 ? FRONT : REAR, -FAR], [a, -FAR], [a, -HUB]], 0.5);
  const w = wayThrough(way.map(([x, z]) => ({ x: z, z: x }))), L = w[w.length - 1].d, to = side * (-Math.PI / 2), h0 = -Math.PI / 2; // headings from the car's, to its left
  return w.map((q) => { const turn = (n: number, h: number, k_: number): number => n + Math.atan2(Math.sin(h - n), Math.cos(h - n)) * k_, u = Math.min(1, q.d / SWING), v = Math.max(0, Math.min(1, late ? (L - q.d) / 0.3 : (L - q.d - TURNED) / TURNS)), e = u * u * (3 - 2 * u); return [q.z, q.x, turn(to, turn(h0, q.heading, e), v)]; });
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
  private plan(stand: number, unit: number, c: Car, i: 0 | 1, secs: number, free = false): Plan {
    const key = `${stand}:${unit}:${i}:${secs}:${free}`; let p = this.plans.get(key); if (p) return p;
    const world = (l: readonly P[]) => l.map(([a, b]) => { const [x, z] = local(c.x, c.z, c.heading, a, b); return { x, z }; }), round = !behindFree(c), side = i ? "r" : "l", on = (w: readonly [number, number, number][]): Spot[] => w.map(([a, l, t]) => spot(c, a, l, t));
    const jobs = (["f", "r"] as const).map((e): Job => { const at = `${e}${side}` as Corner, h = hubOf(c, at), hub = { x: h[0], z: h[2] }, k = wheelInKit(at, stand), fore = at === "fl" || (at === "rr" && !round); return { at, heading: c.heading, hub, nut: hub, row: world([[k.a, k.l]])[0], both: on(wayTo(at, stand, round)), /* the time he has for it stays that of turning at the hub, or every later moment of his work would move */ paid: rollWay({ both: on(wayTo(at, stand, round, true)) } as unknown as Job), ...(fore && { fore }) }; }) as [Job, Job];
    const end = footing(jobs[0], "tighten", 1), next = footing(jobs[1], "reach", 0), [ea, el] = toLocal(c.x, c.z, c.heading, end.x, end.z), [na, nl] = toLocal(c.x, c.z, c.heading, next.x, next.z);
    // back to the kit: the near man along the car, the other round its front as he came, and past the kit when his next wheel goes that way again
    const back = wayThrough(world(i ? rounded(round ? [[ea, el], [FRONT, el], [FRONT, nl + 0.45], [na, nl + 0.45], [na - 0.02, nl]] : [[ea, el], [FRONT, el], [FRONT, nl], [na, nl]]) : rounded([[ea, el], [na, nl]]))), walk = back[back.length - 1].d, turn = onSpot(end.heading, back[0].heading) + onSpot(back[back.length - 1].heading, next.heading);
    const first = footing(jobs[0], "reach", 0), wait: Spot = i ? first : spot(c, ...WAIT), far = hyp(first.x - wait.x, first.z - wait.z), off = (q: Plan, w: 0 | 1): number => q.pieces.find((e) => e.wheel === w && e.phase === "move")!.t0 + AFTER;
    const there = i ? 0 : far / BACK + 0.5 + off(this.plan(stand, unit, c, 1, secs, true), 0), table = (late: number) => timetable(secs, walk, rollWay(jobs[1]), false, late, there, turn, rollWay(jobs[0])); let T = table(i ? 0 : EARLIER);
    if (i && !free) { const wait_ = off(this.plan(stand, unit, c, 0, secs), 1) - T.pieces.find((e) => e.wheel === 1 && e.phase === "reach")!.t0; if (wait_ > 0) T = table(wait_); }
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
    const at = footing(j, e.phase, u), handling: Handling = { part: e.wheel ? "wheel_r" : "wheel_f", at: j.at, slot: 0, crew: 1, phase: e.phase as HandlingPhase, u, ms: (e.t1 - e.t0) * 1000, carId: unit, ...(j.fore && { fore: true as const }), ...(j.both && { both: true as const }) };
    return { ...at, handling, target: workPoint(holding(handling, at, c), e.phase as HandlingPhase) };
  }
  /** The wheels on the car while the step runs: each from the moment its man lets go of it. */
  fitted(stand: number, unit: number, c: Car, op: { startT: number; endT: number }, t: number, men: number): string[] {
    const s = (t - op.startT) / 1000; return ([0, 1] as const).slice(0, men).flatMap((i) => { const p = this.plan(stand, unit, c, i, (op.endT - op.startT) / 1000); return ([0, 1] as const).filter((w) => s >= p.pieces.find((e) => e.wheel === w && e.phase === "release")!.t0).map((w) => `wheel_${p.jobs[w].at}`); });
  }
}
