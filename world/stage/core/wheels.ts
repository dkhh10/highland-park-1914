// Operation 33 of 1914, "Two men. Put on wheels, place wheel nuts" (S001 p.149): who takes which wheel when. The phases, the feet and
// the grips are handling.ts; here they get their place in time: inside the real operation of the simulation, which they never change
// (D108, D259). The first wheel is fetched while the man waits for the next car (as the man in R013 holds his ready), the second one inside
// the operation. Row places, order and turns are estimates.
import { hyp } from "./hyp";
import { footing, holding, hubOf, rollWay, ROLL, rowPlace, STAND, STEPS, WHEEL, workPoint, type Job, type Spot } from "../handling";
import type { Handling, HandlingPhase, PilePose } from "../contract";
import { hash01 } from "../../src/instances";
import type { Goal } from "./agent";
import { B, NORTH } from "./plan";
import { eyes } from "../eyes";

export interface WheelMan { m: string; line: 1 | 2 | 3; side: 1 | -1; /** Start of the zone, metres along the line. */ zone: number }
export interface WheelCar { id: number; x: number; y: number; z: number }
/** The operation of a man on a car (simulated ms). */
export interface WheelOp { startT: number; endT: number; car: WheelCar }

/**
 * South end of a row of 20 along the line (m), and the middle of each row: between lines 1 and 2, between 2 and 3, west of line 3. The way of a wheel begins 0.75 m or more north of the front
 * hub (62.5), clear of the man who waits there. The row beside the columns stands 0.45 m further south and holds 16: else who takes one of its last four from the west stands in the column.
 */
const ROW_S = [63.8, 63.35, 63.8, 63.8], MOST = [20, 16, 20, 20], ROW_X = [(B.lineX[0] + B.lineX[1]) / 2, (B.lineX[1] + B.lineX[2]) / 2, B.lineX[2] - 2.1] as const;
/** The wall leaves no room for a row east of line 1: that man's wheels stand at the car already (not shown honestly, facts_core.md). */
const HERE = 3;
/** His first wheel comes into being so far north of the hub (m, estimate) and he rolls it back to the car by hand, instead of standing there all at once (F105). */
const ALONG = 1.35;
/** So long his hand lies on it before it rolls (s, estimate): the arm needs that time to come down. */
const HOLD = 0.6;
export const rowOf = (line: number, side: number): number => (side === 1 ? line - 1 : line === 1 ? HERE : line - 2);
/** Two men of neighbouring lines share a row and its end: s from one man's `reach` to the other's. */
export const TURN = 4;
/** Where he waits, metres along the line into his zone: clear of the other man's way at the row. Walking back to the row (m/s), and at the briskest; the wait with the wheel standing at his hand before the car is there (s). */
const WAIT = 0.75, EARLY = 1.2; export const BACK = 1.2, BACK_MAX = 1.6;

/**
 * All three lines run in step, but six men do not squat in the same second: each begins a little later than the operation (s; seeded by man and car). The
 * two men of a car are always three places apart, which is 1.6 to 2.6 s. Estimate.
 */
const PLACE = [0, 3, 4, 1, 2, 5];
export const lag = (line: number, side: number, car: number): number => 0.7 * ((PLACE[(line - 1) * 2 + (side === 1 ? 0 : 1)] + Math.floor(6 * hash01(car, 33, 1))) % 6) + 0.5 * hash01(car, line, side + 5);

export type Piece = { wheel: 0 | 1; phase: HandlingPhase | "back"; t0: number; t1: number };
export interface Plan { unit: number; start: number; /** Start of `reach` of the first wheel (ms). */ from: number; pieces: Piece[]; jobs: [Job, Job]; row: number; taken: [boolean, boolean]; known: boolean; /** How far the first hub moved when the end became known (m), and when (ms). */ slip?: { x: number; z: number; t: number } }

const PUT: readonly HandlingPhase[] = ["regrip", "lift", "seat", "release", "start", "rundown", "tighten"], step = (p: HandlingPhase) => STEPS.wheel.find((q) => q.phase === p)!;
/** What gives way first when the operation is short, and grows when it is long. */
const NUT: readonly HandlingPhase[] = ["rundown", "start", "tighten"];

/** 1913: the wheel is taken up beside the car, carried in both hands, and let down to a hub that is no higher than the wheel on the floor: that takes longer than sliding it on (s; estimate). */
const TAKE: readonly HandlingPhase[] = ["reach", "grip", "regrip", "lift"], DOWN = { s: 1.6, min: 1.2 };

/**
 * The pieces from the start of the operation (s): the first wheel on, back to the row, the second one on. `late` moves the second fetch
 * back by so much (or forward), taken from the work on the other nut; `turn`: s on the spot before and after the way back; `lag`: s from the start of the operation to his first piece. `first`: metres the first wheel is carried after the operation has begun (1913: both wheels are, `roll` for the second). `short`: seconds missing even at the shortest times.
 */
export function timetable(whole: number, back: number, roll: number, here: boolean, late = 0, lag = 0, turn = 0, first?: number): { pieces: Piece[]; short: number; lag: number } {
  const both = first !== undefined, L: { wheel: 0 | 1; phase: Piece["phase"]; s: number; min: number }[] = [];
  const borne = (wheel: 0 | 1, m: number): void => { for (const p of TAKE) L.push({ wheel, ...step(p) }); L.push({ wheel, phase: "move", s: m / ROLL, min: m / 1.3 }); for (const p of PUT) if (!TAKE.includes(p)) L.push({ wheel, ...step(p), ...(p === "seat" && DOWN) }); };
  if (both) borne(0, first); else for (const p of PUT) L.push({ wheel: 0, ...step(p) });
  L.push({ wheel: 0, phase: "back", s: back / BACK + 0.3 + turn, min: back / BACK_MAX + 0.2 });
  if (both) borne(1, roll); else if (!here) L.push({ wheel: 1, ...step("reach") }, { wheel: 1, ...step("grip") }, { wheel: 1, phase: "roll", s: roll / ROLL, min: roll / 1.3 });
  if (!both) for (const p of PUT) L.push({ wheel: 1, ...step(p) });
  lag = Math.max(0, Math.min(lag, 0.8 * (whole - L.reduce((a, q) => a + q.min, 0)))); // a short operation leaves less room for it
  const D = whole - lag;
  let miss = L.reduce((a, q) => a + q.s, 0) - D;
  if (miss < 0) { const w = L.filter((q) => (NUT as readonly string[]).includes(q.phase)), k = 1 - miss / w.reduce((a, q) => a + q.s, 0); for (const q of w) q.s *= k; miss = 0; }
  else for (const some of [...NUT.map((p) => [p as string]), ["back", "reach", "grip", "roll", "move", "regrip", "release", "seat", "lift"]]) {
    const w = L.filter((q) => some.includes(q.phase)), can = w.reduce((a, q) => a + q.s - q.min, 0); if (miss <= 0 || can <= 0) continue;
    const k = Math.min(1, miss / can); miss -= k * can; for (const q of w) q.s -= k * (q.s - q.min);
  }
  if (late) { // all three pieces of work on a nut give or take
    const of = (w: 0 | 1) => L.filter((q) => q.wheel === w && (NUT as readonly string[]).includes(q.phase)), room = (l: typeof L) => l.reduce((a, q) => a + q.s - q.min, 0), give = of(late > 0 ? 1 : 0), take = of(late > 0 ? 0 : 1), r = room(give), d = Math.min(Math.abs(late), r);
    if (r > 0) { for (const q of give) q.s -= (d * (q.s - q.min)) / r; const n = take.reduce((a, q) => a + q.s, 0); for (const q of take) q.s += (d * q.s) / n; }
  }
  const k = miss > 1e-6 ? D / (D + miss) : 1; let t = lag;
  return { short: Math.max(0, miss), lag, pieces: L.map((q) => ({ wheel: q.wheel, phase: q.phase, t0: t, t1: (t += q.s * k) })) };
}
export const turned = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.max(0, Math.min(1, k));
const angle = (p: number, q: number): number => Math.abs(Math.atan2(Math.sin(q - p), Math.cos(q - p)));
/** A quarter turn takes him 0.74 s, so he never turns faster than 180 degrees a second (s; estimate). On the spot he turns until only OPEN (rad) is left of it: the rest he turns as he walks (F53). */
export const turning = (p: number, q: number): number => Math.max(0.35, 0.47 * angle(p, q)); const OPEN = 0.7, SIDE = 0.7; export const onSpot = (p: number, q: number): number => 0.47 * Math.max(0, angle(p, q) - OPEN);
const wayOf = (a: Spot, b: Spot): { far: number; way: number } => ({ far: hyp(b.x - a.x, b.z - a.z), way: Math.atan2(b.x - a.x, b.z - a.z) });
/** Seconds on the spot at both ends of a way; none on a way so short that he goes it in side steps. */
export const turns = (a: Spot, b: Spot): number => { const { far, way } = wayOf(a, b); return far < SIDE ? 0 : onSpot(a.heading, way) + onSpot(way, b.heading); };
/** Seconds he likes to have for the way. */
export const walkTime = (a: Spot, b: Spot): number => { const { far, way } = wayOf(a, b); return Math.max(far / BACK + 0.35 + turns(a, b), far < SIDE ? 0 : turning(a.heading, way) + turning(way, b.heading)); };
/** On foot from one place to another in T seconds: he turns to his way, walks, setting off and stopping within 0.35 s each, and turns to his work. A short way he goes in side steps, turning as he goes. */
export function walkTo(a: Spot, b: Spot, u: number, T: number): Spot {
  const { far, way } = wayOf(a, b), t = u * T, side = far < SIDE, w1 = side ? 0 : onSpot(a.heading, way), w2 = side ? 0 : onSpot(way, b.heading), k = w1 + w2 > 0 ? Math.min(1, Math.max(0, T - far / BACK_MAX - 0.35) / (w1 + w2)) : 0; // the time on the spot gives way when it is short
  const M = T - k * (w1 + w2), q = Math.max(0, Math.min(1, (t - k * w1) / M)), r = Math.min(0.45, 0.35 / M), d = (q < r ? (q * q) / (2 * r) : q > 1 - r ? 1 - r - ((1 - q) * (1 - q)) / (2 * r) : q - r / 2) / (1 - r), at = { x: a.x + (b.x - a.x) * d, z: a.z + (b.z - a.z) * d };
  const t1 = turning(a.heading, way), t2 = turning(way, b.heading);
  if (side || t1 + t2 > T + 1e-9) return { ...at, heading: turned(a.heading, b.heading, t / Math.min(T, Math.max(T * 0.6, turning(a.heading, b.heading)))) };
  return { ...at, heading: t < t1 ? turned(a.heading, way, t / t1) : turned(way, b.heading, 1 - (T - t) / t2) };
}
const reachOf = (p: { pieces: readonly Piece[] }, w: 0 | 1): number | null => p.pieces.find((q) => q.wheel === w && q.phase === "reach")?.t0 ?? null;

export class WheelCrew {
  readonly plans = new Map<string, Plan>();
  /** Wheels standing in each row, and those of the man without one. */
  readonly count = [0, 0, 0, 0];
  private fresh = true;
  /** Operations that are too short even at the shortest times, and turns at a row that could not be kept apart: for the test. */
  readonly tooShort = new Set<string>(); readonly crowded = new Set<string>();

  reset(): void { this.plans.clear(); this.count.fill(0); this.fresh = true; }

  /** The wheel at the south end of a row, or behind the `ahead` others that go before it. */
  private end(row: number, ahead = 0): { x: number; z: number } { return rowPlace(ROW_X[row], B.southZ - ROW_S[row], Math.max(1 + ahead, this.count[row]), ahead); }
  /** Wheels that the other man at this row takes before this man takes his wheel `w`. */
  private before(me: string, p: Plan, w: 0 | 1): number {
    const rolls = (q: Plan, v: 0 | 1): number => q.start + (q.pieces.find((e) => e.wheel === v && e.phase === "roll")?.t0 ?? Infinity) * 1000, mine = rolls(p, w); let n = 0;
    for (const [m, q] of this.plans) if (m !== me && q.row === p.row) for (const v of [0, 1] as const) if (!q.taken[v] && rolls(q, v) < mine) n++;
    return n;
  }
  private job(q: WheelMan, wheel: 0 | 1, row: { x: number; z: number } | null, c: WheelCar, t: number, v: number, hub: number, nut: number): Job {
    const at = (wheel ? "r" : "f") + (q.side === 1 ? "l" : "r"), then = (T: number) => hubOf({ x: c.x, y: c.y, z: c.z - (v * (T - t)) / 1000, heading: NORTH }, at), h = then(hub), n = then(nut);
    return { at, heading: NORTH, hub: { x: h[0], z: h[2] }, nut: { x: n[0], z: n[2] }, row: row ?? { x: h[0] - q.side * 0.12, z: h[2] - 0.01 }, ...(!row && !wheel && { path: [ALONG, 0.7 * ALONG, 0.3 * ALONG, 0.01].map((d) => ({ x: h[0] - q.side * 0.12, z: h[2] - d })) }) };
  }
  private plan(q: WheelMan, c: WheelCar, S: number, E: number | null, t: number, v: number, old: Plan | undefined): Plan {
    const row = rowOf(q.line, q.side), here = row === HERE, place = here ? null : this.end(row), D = E === null ? 40 : (E - S) / 1000;
    const seed = lag(q.line, q.side, c.id); let own = seed;
    let T = timetable(D, 1.5, 2.4, here, 0, own), late = 0, jobs!: [Job, Job];
    const mid = (w: 0 | 1, a: HandlingPhase, b: HandlingPhase) => S + 500 * (T.pieces.find((p) => p.wheel === w && p.phase === a)!.t0 + T.pieces.find((p) => p.wheel === w && p.phase === b)!.t1);
    const other = here || E === null ? undefined : [...this.plans].find(([m, p]) => m !== q.m && p.row === row && p.known && Math.abs(p.start - S) < 60000)?.[1], o = other ? (reachOf(other, 1) ?? 0) + (other.start - S) / 1000 : null;
    for (let i = 0; i < 4; i++) {
      jobs = [this.job(q, 0, old && !here ? old.jobs[0].row : place, c, t, v, mid(0, "seat", "release"), mid(0, "start", "tighten")), this.job(q, 1, place, c, t, v, mid(1, "seat", "release"), mid(1, "start", "tighten"))];
      const a = footing(jobs[0], "tighten", 1), b = footing(jobs[1], here ? "roll" : "reach", here ? 1 : 0), back = hyp(a.x - b.x, a.z - b.z), roll = here ? 0 : rollWay(jobs[1]), turn = turns(a, b);
      T = timetable(D, back, roll, here, late, own, turn);
      const gap = o === null ? 9 : reachOf(T, 1)! - o;
      if (Math.abs(gap) < TURN - 0.02) {
        // the work on the other nut gives way first; where that is not enough, his own beginning
        const tries = [seed, 0, 2.6].flatMap((l) => [TURN - gap, -TURN - gap].map((d) => ({ l, d: late + d, g: Math.min(TURN - 0.02, Math.abs(reachOf(timetable(D, back, roll, here, late + d, l, turn), 1)! - o!)) }))).sort((m, n) => n.g - m.g || Math.abs(m.l - seed) - Math.abs(n.l - seed) || Math.abs(m.d) - Math.abs(n.d));
        late = tries[0].d; own = tries[0].l; T = timetable(D, back, roll, here, late, own, turn);
      }
    }
    if (o !== null && Math.abs(reachOf(T, 1)! - o) < TURN - 0.1) this.crowded.add(`${c.id}/${q.m}`);
    if (T.short > 0.01 && E !== null) this.tooShort.add(`${c.id}/${q.m}`);
    // before the car is there: the first wheel. It stands at the car before the operation begins, however late he is (seed is 4 at most): else the first piece would cut the rest of its way off. At a shared row the man of the line further east goes first
    const early = !here && row < 2 && q.side === 1 ? EARLY + TURN + 0.4 * seed : EARLY - 0.28 * seed, r = rollWay(jobs[0]) / ROLL, pre: Piece[] = here ? [{ wheel: 0, phase: "grip", t0: -early - r - HOLD, t1: -early - r }, { wheel: 0, phase: "roll", t0: -early - r, t1: -early }] : [];
    if (!here) { let a = -(early + r + step("reach").s + step("grip").s); for (const [phase, s] of [["reach", step("reach").s], ["grip", step("grip").s], ["roll", r]] as const) pre.push({ wheel: 0, phase, t0: a, t1: (a += s) }); }
    return { unit: c.id, start: S, from: S + pre[0].t0 * 1000, pieces: [...pre, ...T.pieces], jobs, row, taken: old?.taken ?? [false, false], known: E !== null, slip: old && !here ? { x: old.jobs[0].hub.x - jobs[0].hub.x, z: old.jobs[0].hub.z - jobs[0].hub.z, t } : undefined };
  }

  /** The end of the operation is known only when it begins: the plan then moves by some centimetres, and he follows within 1.5 s. */
  jobNow(p: Plan, w: 0 | 1, t: number): Job {
    const j = p.jobs[w], s = w ? undefined : p.slip, k = s ? Math.max(0, 1 - (t - s.t) / 1500) : 0;
    return s && k ? { ...j, hub: { x: j.hub.x + s.x * k, z: j.hub.z + s.z * k } } : j;
  }

  /** What the man does now. `op`: his operation; `next`: the car that comes and how far it still has to its place (m). */
  goal(q: WheelMan, t: number, v: number, op: WheelOp | null, next: { car: WheelCar; way: number } | null): Spot & Pick<Goal, "handling" | "target"> & { fixed: boolean } {
    const row = rowOf(q.line, q.side), here = row === HERE, car = op?.car ?? next?.car ?? null, S = op ? op.startT : next && v > 0 ? t + (next.way / v) * 1000 : Infinity;
    let p = this.plans.get(q.m);
    if (p && p.unit !== car?.id) { this.plans.delete(q.m); p = undefined; }
    if (car && (!p || (op && !p.known)) && S < t + 16000) this.plans.set(q.m, (p = this.plan(q, car, S, op?.endT ?? null, t, v, p)));
    const wait: Spot = { x: B.lineX[q.line - 1] - q.side * STAND, z: B.southZ - q.zone - WAIT, heading: q.side * 0.9 };
    if (!p || !car) return { ...wait, fixed: false, target: null };
    if (!here && !p.taken[0] && t < p.start + p.pieces.find((e) => e.phase === "grip")!.t0 * 1000) {
      const was = p.jobs[0].row, now = this.end(row, this.before(q.m, p, 0)), roll = p.pieces.find((e) => e.phase === "roll")!;
      p.jobs[0].row = now;
      // new wheels came: the row now ends elsewhere. Before he sets off he plans anew; when he is on his way he rolls for as long as the way takes, out of the time he would have waited at the car
      if (hyp(now.x - was.x, now.z - was.z) > 0.12) { if (!p.known && t < p.from - 4500) this.plans.set(q.m, (p = this.plan(q, car, S, op?.endT ?? null, t, v, undefined))); else roll.t1 = Math.max(roll.t1, Math.min(-0.1, roll.t0 + rollWay(p.jobs[0]) / ROLL)); }
    }
    if (t < p.from) { const to = footing(p.jobs[0], here ? "grip" : "reach", 0), go = walkTime(wait, to), k = 1 - (p.from - t) / (go * 1000); return k < 0 ? { ...wait, fixed: false, target: null } : { ...walkTo(wait, to, k, go), fixed: true, target: null }; }
    const s = (t - p.start) / 1000, e = p.pieces.reduce((a, b) => (s >= b.t0 ? b : a)), w = e.wheel, j = this.jobNow(p, w, t), u = e.t1 > e.t0 ? Math.min(1, (s - e.t0) / (e.t1 - e.t0)) : 1;
    if (e.phase === "back") { const n = p.jobs[1]; if (!here) n.row = this.end(row, this.before(q.m, p, 1)); return { ...walkTo(footing(p.jobs[0], "tighten", 1), footing(n, here ? "roll" : "reach", here ? 1 : 0), u, e.t1 - e.t0), fixed: true, target: null }; }
    if (w) p.taken[0] = true;
    if (e.phase !== "reach" && e.phase !== "grip" && !p.taken[w]) { p.taken[w] = true; this.count[row]--; } // off the row as it begins to roll
    const spot = footing(j, e.phase, u), handling: Handling = { part: w ? "wheel_r" : "wheel_f", at: j.at, slot: 0, crew: 1, phase: e.phase, u, ms: (e.t1 - e.t0) * 1000, carId: car.id };
    return { ...spot, fixed: true, handling, target: workPoint(holding(handling, spot, { ...car, heading: NORTH }), e.phase) };
  }

  /** Wheels that hang on a car while the operation runs on it: each from the moment the man lets go of it. */
  *fitted(car: number, t: number): Generator<string> {
    for (const p of this.plans.values()) if (p.unit === car && p.known) for (const w of [0, 1] as const) if (t >= p.start + p.pieces.find((e) => e.wheel === w && e.phase === "release")!.t0 * 1000) yield `wheel_${p.jobs[w].at}`;
  }

  /**
   * Nobody in the simulation brings wheels to the rows; its one stock for all lines simply is higher again. Shown like that, sixty wheels stood there from one picture to the next (F116).
   * So the rows are full from the start and every wheel that is rolled away makes its row shorter. Full again they are only while the visitor does not see the place of any new wheel, and while no man is on his
   * way to that row, whose end he is walking to. A full row lasts for 8 minutes or more. `level` 0 (nothing left in the simulation): nothing comes.
   */
  stock(level: number, men: readonly { m: string; line: number; side: number; working: boolean }[]): void {
    if (this.fresh) { this.fresh = false; for (const i of [0, 1, 2, 3]) this.count[i] = MOST[i]; }
    const due = [0, 0, 0, 0], busy = [false, false, false, false]; // wheels that the men at work still have to fetch from each row
    for (const { m, line, side, working } of men) { const p = this.plans.get(m), n = p ? Number(p.taken[0]) + Number(p.taken[1]) : 0, r = rowOf(line, side); if (working) due[r] += 2 - n; if (p && n < 2) busy[r] = true; }
    // whole sets: front, front, rear, rear between two lines, front, rear for one man. So the wheel in turn is always of the right kind (cars/plant.ts draws them by their number)
    for (const i of [0, 1, 2, 3]) {
      const set = i < 2 ? 4 : 2, unseen = (n: number): boolean => !eyes.sees || Array.from({ length: n - this.count[i] }, (_, k) => rowPlace(i === HERE ? B.lineX[0] + STAND : ROW_X[i], B.southZ - ROW_S[i], n, k)).every((q) => !eyes.sees!(q.x, q.z));
      const more = Math.floor((MOST[i] - this.count[i]) / set) * set; if (more && level > 0 && !busy[i] && unseen(this.count[i] + more)) this.count[i] += more;
      while (this.count[i] < due[i]) { this.count[i] += set; this.stared++; } // he has looked at the row until the last wheel was gone
    }
  }
  /** Times that wheels had to come to an empty row, seen or not. */
  stared = 0;
  piles(id: string, part: string, capacity: number): PilePose[] {
    return this.count.map((n, i) => ({ id: `${id}.${["row12", "row23", "row3w", "east"][i]}`, x: i === HERE ? B.lineX[0] + STAND : ROW_X[i], y: 0, z: B.southZ - ROW_S[i], heading: NORTH, part, count: Math.max(0, n), capacity: capacity / 4 }));
  }
}
