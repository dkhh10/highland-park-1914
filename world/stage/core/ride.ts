// The ride with one car (D265, D266, D273, D278): the way of the camera tells what changed. In 1913 the visitor goes on foot round the one
// standing car, as the men had to, and stands where each job is seen. In 1914 he first stands above the line: the men stand, one car glides out
// under him to the first of them. Then he steps on to that very car and is carried past the men. Once he leaves it, at the front wheels, and
// sees them put on from outside; from the same place he sees the car finished, its driver get on, and it drives away from him through the door.
// Work is seen in real time; between it time runs LAPSE times as fast, the same in both years, with a sign. What does not fit is left out
// openly: a dissolve and the sign "later", and across it he keeps his place to the car. The hall empties where the finished car of 1913 was
// pushed away, the line is there, and the chain brings the car. The clock of the plant only runs faster or slower: no time, crew, order or
// place is changed.

import { hyp } from "./hyp";
import type { CarPose, StageFrame, Year } from "../contract";
import { B, EAST, HALL, local, wx, wz } from "./plan";

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
type V3 = readonly [number, number, number];
/** A scene without a cut: from this moment of the plant (s after the opening state) on, in real time to the first of `to`, fast to the second, real to the third and so on. */
/** Where the visitor stands on the floor; `guided`: the opening leads him, and the car before him leaves its stand on time. */
export interface Guest { x: number; z: number; guided?: boolean }
export interface Scene { from: number; to: number[]; /** How the choreography gets to its beginning: set up so long before (s), then on in such steps (s). When the men take hold depends on it by a second or two. */ lead?: [secs: number, step: number]; /** The car, if not the one of the year. */ car?: number }
/** Times as fast as life between the moments of work: one value for both years. */
export const LAPSE = 20;
/** Seconds in which the clock gathers and loses speed, fewer where there is no room for them; in which one scene dissolves into the next; for which "later" stands. */
const RAMP = 0.7;
export const DISSOLVE = 0.3;
const LATER = 1.7;
/** The finished car of 1913 is so far along the row when the hall begins to empty (z, m). */
const AWAY_Z = -88.3;
/** Cars of the simulation (seed 1) and their hours: found by looking through both years (test: they are still there). 1913: the stand of the window row where in 1914 the motor comes down. 1914: line 1, along the windows; of the cars with whole scenes in this hour the one that goes out alone: no other leaves within 10 s of it. */
export const RIDE: Record<Year, { car: number; scenes: Scene[]; /** Men who must have hold of it before it goes. */ there: number; /** The year is over when it is so far on its way. */ gone(c: CarPose): boolean }> = {
  "1913": {
    car: 2219, there: 2, gone: (c) => c.z < AWAY_Z,
    scenes: [
      { from: 2100, to: [2114.8, 2140.5] }, // the hall; three men bring the frame, bolt it on
      { from: 2358.7, to: [2367.2, 2375.5], lead: [26.4, 0.1] }, // two men bring the front wheels, put them on and run the nuts down
      { from: 2697.2, to: [2704.7, 2803.6, 2811.5, 2821], lead: [9, 0.1] }, // the motor; the gang at work all round the car; dash and steering wheel: lifted, brought, set, held till it stands; and on, until a truck stops where he stands
      { from: 3234, to: [3234.05, 3262.2, 3263.9], lead: [20, 0.1] }, // the last work; two men take it out
    ],
  },
  "1914": {
    car: 735, there: 1, gone: (c) => c.x > HALL.maxX + 3 && c.z > -175.7,
    scenes: [
      // the line is there with its men, the chain takes the bare frame along; the motor is led over on its hoist, guided down by two men
      { from: 2324, to: [2326.5, 2425.5, 2430.2] },
      { from: 2955, to: [2960.2] }, // dash and steering wheel: lifted, brought, set on
      { from: 3823, to: [3823.05, 3955.4, 3963.1] }, // the way with most work beside this car, without a cut into the front wheels: rolled up, lifted, put on by one man on each side, nuts started
      // Off the chain: its driver walks it down the last of the rollers with his hand on it, lets go, gets on, and out under its own power (D382). The choreography knows this car only while it is on the line, so it is set up there and runs on unseen.
      { from: 5233.6, to: [5237.5], lead: [299, 0.4] },
    ],
  },
};
/** The car the camera is with in a scene. */
export const carOf = (y: Year, scene: number): number => RIDE[y].scenes[scene].car ?? RIDE[y].car;
/** Longest step of the choreography while time runs fast (s). */
export const FINEST = 0.1;
/** Whoever takes the car out comes when he is free, not by the clock: longest wait for him, and longest last scene (s of the plant). */
const PATIENCE = 240, LAST = 24;

/** 1913 on foot. Seconds since the scene began; where he stands and the point he looks at, on the car's stand: ahead (to the windows), to the left (north), the point also above the floor (m); when the car rolls away, the point goes with it. Each scene begins where the one before it ends, and there he stands: time is left out, his place is not. All estimates. */
type Step = readonly [s: number, a: number, l: number, toA: number, toL: number, toY: number];
/** Eye above the floor (m), and by how much it rises and falls with his steps at walking pace; length of a step. */
export const EYE = 1.64;
/** Seconds in which he goes to his place above the line of 1914, while the hall empties. */
const UP = 1.1;
const BOB = 0.012, STRIDE = 0.68;
export const WALK: readonly (readonly Step[])[] = [
  [[0, 2.5, -5.8, 0.2, 1.6, 0.85], [2.5, 2.5, -5.35, 0.15, 1.4, 0.83], [7.4, 2.45, -4.05, 0.05, 0.8, 0.72], [10.2, 2.4, -3.2, 0.05, 0.5, 0.65], [12.7, 2.4, -2.75, 0.1, 0.4, 0.6], [14.4, 2.5, -2.6, 0.3, 0.3, 0.62], [16.3, 2.75, -2.4, 0.5, 0.2, 0.65], [18, 2.75, -2.4, 0.5, 0.2, 0.65]],
  [[0, 2.75, -2.4, 0.5, 0.2, 0.65], [0.3, 2.75, -2.4, 0.5, 0.2, 0.65], [2.7, 2.98, -1.4, 0.5, 0.1, 0.65], [5.6, 2.99, -0.25, 0.5, 0, 0.62], [6.4, 2.99, -0.25, 0.5, 0, 0.62], [9.6, 2.9, -1.2, 0.4, 0.3, 0.65], [11, 2.9, -1.2, 0.4, 0.3, 0.65]],
  [[0, 2.9, -1.2, 0.4, 0.3, 0.65], [0.8, 2.87, -1.23, 0.45, 0.4, 0.65], [5.2, 2.4, -1.95, 0.6, 0.2, 0.7], [7.4, 2.4, -1.95, 0.6, 0.1, 0.7], [10.4, 2.8, -1.1, 0.5, -0.1, 0.7], [13, 2.95, -0.55, 0.4, -0.5, 0.7], [18.4, 2.95, -0.62, 0.4, -0.45, 0.7], [20.3, 2.93, -1.65, 0.45, -0.2, 0.7], [22.2, 2.9, -2.6, 0.5, 0, 0.7], [23.2, 2.9, -2.6, 0.5, 0, 0.7]],
  [[0, 2.9, -2.6, 0.5, 0, 0.7], [3.2, 2.9, -2.6, 0.4, 0, 0.7], [5.2, 2.95, -2.35, 0.2, 0.2, 0.7], [7, 3.15, -1.75, 0, 0.4, 0.7], [8.8, 3.4, -0.95, 0, 0.2, 0.75], [10.8, 3.56, -0.5, 0, 0, 0.8], [15, 3.56, -0.5, 0, 0, 0.8]],
];
/** The values at `sec` between marks [second, ...values]: without a jump in speed, never past a mark (Fritsch and Carlson), and at rest where two marks are the same. */
function along(K: readonly (readonly number[])[], sec: number): number[] {
  if (K.length === 1) return K[0].slice(1);
  const s = Math.max(K[0][0], Math.min(K[K.length - 1][0], sec)), after = K.findIndex((k) => k[0] > s), i = after < 0 ? K.length - 2 : Math.max(0, after - 1);
  const slope = (j: number, c: number) => {
    const d = (m: number) => (K[m + 1][c] - K[m][c]) / (K[m + 1][0] - K[m][0]);
    if (j === 0) return d(0); if (j === K.length - 1) return d(j - 1);
    const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = K[i + 1][0] - K[i][0], t = (s - K[i][0]) / h;
  return K[i].slice(1).map((p, n) => { const c = n + 1, q = K[i + 1][c]; return (2 * t ** 3 - 3 * t * t + 1) * p + (t ** 3 - 2 * t * t + t) * h * slope(i, c) + (3 * t * t - 2 * t ** 3) * q + (t ** 3 - t * t) * h * slope(i + 1, c); });
}
const towards = (e: V3, a: V3): Pose => [e[0], e[1], e[2], Math.atan2(-(a[0] - e[0]), -(a[2] - e[2])), Math.atan2(a[1] - e[1], hyp(a[0] - e[0], a[2] - e[2]))];
/** Where he is so many seconds into a scene of 1913. */
export function onFoot(scene: number, sec: number, car: { x: number; z: number } = STAND): Pose {
  const [a, l, ta, tl, ty] = along(WALK[scene], sec), [x, z] = local(STAND.x, STAND.z, STAND.heading, a, l), [tx, tz] = local(car.x, car.z, STAND.heading, ta, tl);
  return towards([x, EYE, z], [tx, ty, tz]);
}
/** Axis of the line beside the windows. */
const L1 = B.lineX[0];

/** 1914. Seconds since the scene began; where the eye is and what it looks at, in the room (m), while the car is at the mark; `go`: by how much of the car's way from the mark both go along with it (0: he stands, 1: exactly with it). All estimates. */
interface Look { s: number; eye: V3; at: V3; go?: readonly [eye: number, at: number] }
/** The place on the car, over the tank: ahead of the car's middle, above the floor, and the point it looks at. High enough that the hands beside the car are seen, and no face or cap is level with the lens. */
export const MOUNT = { ahead: -1.05, up: 2.42, toAhead: 1.9, toLeft: 0.15, toUp: 0.97 } as const;
const on = (s: number, z: number): Look => ({ s, eye: [L1, MOUNT.up, z - MOUNT.ahead], at: [L1 - MOUNT.toLeft, MOUNT.toUp, z - MOUNT.toAhead], go: [1, 1] });
/** Off the car, ahead of it on the left: so he sees the wheels go on, and from there the finished car. */
const off = (s: number, z: number, low = 0): Look => ({ s, eye: [L1 - 0.6, 2.44 - low, z - 3], at: [L1 + 0.05, 0.65, z - 1], go: [1, 1] });
/** Seconds of each scene during which he is on the car. */
export const ABOARD: readonly (readonly [from: number, to: number])[] = [[12.6, 99], [0, 99], [0, 7.7], [99, 99]];
export const STANDS: readonly { mark: readonly [x: number, z: number]; way: readonly Look[] }[] = [
  { mark: [L1, -83.45], way: [{ s: 0, eye: [L1, 2.2, -80.6], at: [L1, 0.8, -84.6] }, { s: 10, eye: [L1, 2.2, -80.6], at: [L1, 0.8, -84.6] }, on(12.6, -83.45), on(30, -83.45)] },
  { mark: [L1, -99.8], way: [on(0, -99.8)] },
  { mark: [L1, -130.4], way: [
    on(0, -130.4), on(7.7, -130.4), { s: 9.8, eye: [246.3, 2.42, -129.9], at: [247.45, 0.8, -131.6], go: [1, 1] }, { s: 11.5, eye: [246.1, 2.45, -130.2], at: [247.4, 0.8, -131.65], go: [1, 1] }, // down on the left, behind the man at the wheel
    { s: 12.85, eye: [245.85, 2.48, -131.5], at: [247.55, 0.75, -131.65], go: [1, 1] }, { s: 14.2, eye: [246.25, 2.42, -132.85], at: [247.75, 0.7, -131.6], go: [1, 1] }, off(15.5, -130.4), off(30, -130.4), // round him, until both are seen from ahead
  ] },
  { mark: [L1, -176.33], way: [ // where the driver has left it
    off(0, -176.33, 0.27), off(0.8, -176.33, 0.27), // on with it, while he walks it down
    { s: 4.9, eye: [246.8, 1.95, -180.35], at: [L1 - 0.1, 0.95, -176.9], go: [0, 1] }, // back, until it is whole with the man who gets on
    { s: 6.9, eye: [246.6, 1.9, -180.35], at: [L1 - 0.05, 0.95, -176.8], go: [0, 1] }, { s: 9.5, eye: [245.6, 1.7, -180.1], at: [L1, 0.9, -176.8], go: [0, 1] }, // aside, to let it by
    { s: 12.5, eye: [246, EYE, -181.7], at: [L1, 0.85, -176.48], go: [0, 1] }, { s: 15.5, eye: [247.2, EYE, -183.7], at: [L1, 0.85, -176.48], go: [0, 1] }, { s: 19.1, eye: [249.8, EYE, -186], at: [L1, 0.85, -176.48], go: [0, 1] }, // after it, out of the door
    { s: 22, eye: [252.1, EYE, -185.2], at: [L1, 0.85, -176.48], go: [0, 1] }, { s: 31.5, eye: [252.1, EYE, -185.2], at: [L1, 0.85, -176.48], go: [0, 1] },
  ] },
];
export function stands(scene: number, sec: number, car: { x: number; z: number } | null): Pose {
  const { mark, way } = STANDS[scene], c = car ?? { x: mark[0], z: mark[1] }, v = along(way.map((k) => [k.s, ...k.eye, ...k.at, ...(k.go ?? [0, 0])]), sec), dx = c.x - mark[0], dz = c.z - mark[1];
  return towards([v[0] + v[6] * dx, v[1], v[2] + v[6] * dz], [v[3] + v[7] * dx, v[4], v[5] + v[7] * dz]);
}

interface Piece { w: number; p: number; secs: number; r0: number; r1: number; scene: number }
/** The plant's time as a function of the time of whoever looks: inside a scene it goes on without a jump, and so does its speed. */
export class Warp {
  readonly pieces: Piece[] = [];
  /** Where, for whoever looks, each scene begins. */
  readonly starts: number[] = [];
  readonly end: number;
  constructor(readonly scenes: readonly Scene[], lapse = LAPSE) {
    let w = 0;
    scenes.forEach((s, scene) => {
      let p = s.from;
      const add = (secs: number, r0: number, r1: number) => { this.pieces.push({ w, p, secs, r0, r1, scene }); w += secs; p += covered(secs, r0, r1); };
      this.starts.push(w);
      s.to.forEach((to, i) => {
        if (i % 2 === 0) return add(to - p, 1, 1);
        const last = i === s.to.length - 1, secs = Math.min(RAMP, (0.9 /* and a moment at full speed */ * (to - p)) / covered(1, 1, lapse) / (last ? 1 : 2)), ramp = covered(secs, 1, lapse);
        add(secs, 1, lapse); add(Math.max(0, to - p - (last ? 0 : ramp)) / lapse, lapse, lapse);
        if (!last) add(secs, lapse, 1);
      });
    });
    this.end = w;
  }
  at(w: number): { p: number; rate: number; scene: number } {
    const q = this.pieces.filter((x) => w >= x.w - 1e-9).pop() ?? this.pieces[0], t = Math.max(0, Math.min(q.secs, w - q.w));
    return { p: q.p + covered(t, q.r0, q.secs ? q.r0 * (q.r1 / q.r0) ** (t / q.secs) : q.r0), rate: q.secs ? q.r0 * (q.r1 / q.r0) ** (t / q.secs) : q.r0, scene: q.scene };
  }
  /** When, for whoever looks, the plant's time is p. */
  when(p: number): number { const i = this.scenes.filter((s) => s.from <= p).length - 1; let a = this.starts[i], b = (this.starts[i + 1] ?? this.end) - 1e-6; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (this.at(m).p < p) a = m; else b = m; } return (a + b) / 2; }
}
/** Plant seconds covered in `t` seconds while the speed goes from r0 to r1 by equal factors. */
const covered = (t: number, r0: number, r1: number): number => (Math.abs(r1 / r0 - 1) < 1e-6 ? r0 * t : ((r1 - r0) * t) / Math.log(r1 / r0));

const ease = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * q * (q * (6 * q - 15) + 10); };
export interface RideHand {
  turn(y: Year): void;
  /** Keeps the picture, and brings the plant of the year shown to `sec`; no frame is made until it is there. */
  skip(sec: number, lead?: [number, number]): void;
  /** Share of the new picture; 1: the old one is gone. */
  reveal(amount: number): void;
  words(big: string, small: string, seconds: number): void;
  /** What stands at the edge of the picture while time is not real; "" for nothing. */
  sign(text: string): void;
  over(finished: boolean): void;
}
const STAND = { x: wx(801.25), y: 0, z: wz(270), heading: EAST };
const SAY: Record<Year, { at: number; big: string; small: string; secs: number }[]> = {
  "1913": [
    { at: 0.4, big: "1913", small: "September. The cars stand. The men go to them.", secs: 5 },
    { at: 9, big: "", small: "We stay with this one.", secs: 3.4 },
  ],
  "1914": [
    { at: 1.2, big: "1914", small: "April. The men stand. The car goes to them.", secs: 5.2 },
    { at: 9.6, big: "", small: "We go with this one.", secs: 3 },
    { at: 35, big: "", small: "The same car, finished.", secs: 3 },
  ],
};

export class Ride {
  year: Year = "1913";
  /** Seconds in this year, -1 when nobody rides; and since the beginning. */
  w = -1; t = 0;
  readonly warp: Record<Year, Warp>;
  /** After the last scene's clock: plant seconds since, the rate now, seconds since the car has gone, -1 before. */
  private more = 0; private past = 0; private tail = 1; private there = false; private done = -1;
  /** Seconds since the last dissolve began, and since this year is shown. */
  private since = 99; private shown = 0; private left = 0; private cut = 0; private said = 0; private asked = false; private open = false;
  private last: { x: number; z: number } | null = null;
  /** On foot: where he was, the way he has gone, how briskly he goes. */
  private foot: [number, number] = [0, 0]; private way = 0; private pace = 0; private fresh1 = true; private dt = 0;
  constructor(private readonly hand: RideHand, readonly lapse = LAPSE) { this.warp = { "1913": new Warp(RIDE["1913"].scenes, lapse), "1914": new Warp(RIDE["1914"].scenes, lapse) }; }
  get running(): boolean { return this.w >= 0; }
  get scene(): number { return this.warp[this.year].at(this.w).scene; }
  /** The scene after this one, null in the last. */
  /** 1913 he goes on foot among the men, and they keep clear of him as of any visitor (main.ts: `guest`): where he stands now; null in 1914 and when he rises. */
  get walker(): Guest | null { return this.year === "1913" && this.running && this.done < 0 ? { x: this.foot[0], z: this.foot[1], guided: true } : null; }
  /** Where he stands at the beginning of the scene of 1913 that starts at that second of the plant: the men are there already when it is set up. */
  foothold(sec: number): Guest | null { const i = this.year === "1913" ? RIDE["1913"].scenes.findIndex((s) => s.from === sec) : -1; if (i < 0) return null; const p = onFoot(i, 0); return { x: p[0], z: p[2], guided: true }; }
  get next(): Scene | null { return RIDE[this.year].scenes[this.cut + 1] ?? null; }
  get plant(): number { return this.warp[this.year].at(this.w).p + this.more; }
  get rate(): number { return this.w < this.warp[this.year].end ? this.warp[this.year].at(this.w).rate : this.tail; }
  /** Seconds by which a man's hands, which keep the pace of life, are behind the plant's clock since the scene began: nought in its first moment of work, and without a jump whenever the speed changes. */
  get behind(): number { const W = this.warp[this.year], i = this.scene; return this.plant - W.scenes[i].from - (this.w - W.starts[i]) - this.past; }
  /** After the turn to 1914: seconds until the clock gathers speed and the car is seen to set off, then nought until the first scene is over; undefined at all other times. */
  get slack(): number | undefined { const s = RIDE["1914"].scenes[0]; return this.year === "1914" && this.running && this.cut === 0 ? Math.max(0, s.to[0] - s.from - this.w) : undefined; }
  /** One scene goes over into the next. */
  get dissolving(): boolean { return this.since < DISSOLVE; }
  private fresh(): void { this.w = this.more = this.past = this.shown = this.left = this.cut = this.said = 0; this.tail = 1; this.done = -1; this.there = this.asked = this.open = false; this.since = 99; }
  start(): void { this.t = 0; this.year = "1913"; this.fresh(); { const p = onFoot(0, 0); this.foot = [p[0], p[2]]; } this.last = null; }
  stop(finished = false): void { if (!this.running) return; this.w = -1; this.hand.reveal(1); this.hand.sign(""); this.hand.over(finished); }
  /** Straight to a moment of a year (captures of single pictures). */
  jump(y: Year, p: number): void { this.year = y; this.fresh(); this.w = this.warp[y].when(p); this.cut = this.scene; this.shown = this.w; this.left = this.warp[y].starts[this.cut]; this.said = SAY[y].length; }
  /** Moves on before the frame is made; `pace` is what the change of year leaves of the clock. */
  advance(dt: number, pace: number, year: Year): void {
    if (!this.running) return;
    this.t += dt; this.dt = dt;
    if (year !== this.year) { this.year = year; this.fresh(); }
    this.shown += dt; this.since += dt;
    const W = this.warp[this.year];
    if (this.open) { // the plant is there: from now on the new scene comes through
      this.open = false; this.since = 0; this.hand.reveal(0);
    } else if (this.cut + 1 < W.starts.length && this.w + dt * pace >= W.starts[this.cut + 1] - 1e-6 /* as `at` rounds, and more: else the clock is in the scene before the plant is set up for it */) {
      const s = RIDE[this.year].scenes[++this.cut];
      this.w = W.starts[this.cut]; this.open = true; this.left = this.shown; this.fresh1 = true; if (this.year === "1913") { const p = onFoot(this.cut, 0); this.foot = [p[0], p[2]]; }
      this.hand.skip(s.from, s.lead);
      this.hand.sign("later");
      return;
    } else {
      const go = dt * pace, over = Math.max(0, this.w + go - W.end);
      this.w = Math.min(W.end, this.w + go);
      if (over > 0) {
        const to = this.there || this.more > PATIENCE ? 1 : this.lapse, k = Math.log(this.lapse) / RAMP;
        this.tail = to > this.tail ? Math.min(to, this.tail * Math.exp(k * over)) : Math.max(to, this.tail * Math.exp(-k * over));
        this.more += this.tail * over; this.past += over;
      }
      if (this.since < 90) this.hand.reveal(Math.min(1, this.since / DISSOLVE));
    }
    const say = SAY[this.year][this.said];
    if (say && this.shown >= say.at) { this.said++; this.hand.words(say.big, say.small, say.secs); }
    this.hand.sign(this.dissolving ? "later" : this.rate > 1.001 ? `${this.lapse}x` : this.since < LATER ? "later" : "");
    if (this.done >= 0) this.done += dt;
    if (this.done < 0 && this.more > PATIENCE + LAST) this.done = 0;
    if (this.done >= 0 && this.year === "1914") this.stop(true);
    else if (this.done >= 0 && !this.asked) { this.asked = true; this.hand.turn("1914"); }
  }
  /** The camera for the frame that is about to be drawn. */
  pose(f: StageFrame): Pose {
    const R = RIDE[this.year], c = f.cars.find((q) => q.id === carOf(this.year, this.cut));
    if (this.cut === R.scenes.length - 1) { // asked before the clock of the scenes has run out, or fast time and its sign flash up for a moment though he is there
      if (f.men.filter((m) => (m.handling?.part === "car" || m.handling?.part === "driver") && m.handling.carId === R.car).length >= R.there) this.there = true;
      if (this.w >= this.warp[this.year].end && this.done < 0 && (!c || R.gone(c))) this.done = 0;
    }
    if (this.year === "1914" && c) this.last = { x: c.x, z: c.z };
    const at = this.year === "1914" ? stands(this.cut, this.shown - this.left, this.last) : onFoot(this.cut, this.shown - this.left, c);
    // the eye rises and falls with his steps, as much as he walks
    const gone = Math.min(0.1, hyp(at[0] - this.foot[0], at[2] - this.foot[1])), v = this.fresh1 ? 0 : gone / Math.max(this.dt, 1e-3);
    this.fresh1 = false; this.foot = [at[0], at[2]]; this.way += v * this.dt; this.pace += (Math.min(1, v) - this.pace) * Math.min(1, this.dt / 0.4);
    if (Math.abs(at[1] - EYE) < 0.1) at[1] += BOB * this.pace * Math.cos((2 * Math.PI * this.way) / STRIDE);
    // the hall empties: he goes from where he stands to the place from which he sees the line come
    if (this.year === "1913" && this.done >= 0) return between(at, stands(0, 0, null), ease(this.done / UP));
    return at;
  }
}
const between = (a: Pose, b: Pose, e: number): Pose => a.map((v, i) => v + (b[i] - v) * e) as unknown as Pose;
