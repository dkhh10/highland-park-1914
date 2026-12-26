// The ride with one car (D265, D266, D273): the way of the camera tells what changed. In 1913 the visitor goes on foot round the one
// standing car, as the men had to, and stands where each job is seen. In 1914 he sits still on the car and is carried past the men, so
// the hall goes by. Work is seen in real time; between it time runs LAPSE times as fast, the same
// in both years, with a sign. What does not fit is left out openly: a dissolve and the sign "later".
// Of 1914 the visitor takes the place on a bare frame just where he stood when the finished car of 1913 was pushed away: the hall empties, the line
// is there, the chain takes the car along to its motor. The clock of the plant only runs faster or slower: no time, crew, order or place is changed.

import type { CarPose, StageFrame, Year } from "../contract";
import { EAST, HALL, wx, wz } from "./plan";

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
type V3 = readonly [number, number, number];
/** A scene without a cut: from this moment of the plant (s after the opening state) on, in real time to the first of `to`, fast to the second, real to the third and so on. */
export interface Scene { from: number; to: number[]; /** How the choreography gets to its beginning: set up so long before (s), then on in such steps (s). When the men take hold depends on it by a second or two. */ lead?: [secs: number, step: number]; /** The mount in this scene, if not the usual one. */ mount?: Mount; /** The car, if not the one of the year. */ car?: number }
/** Eye and the point it looks at, chassis-local: ahead, to the left, above the tyre plane (m). */
export interface Mount { readonly eye: V3; readonly at: V3 }

/** Times as fast as life between the moments of work: one value for both years. */
export const LAPSE = 20;
/** Seconds in which the clock gathers and loses speed, fewer where there is no room for them; in which one scene dissolves into the next; for which "later" stands. */
const RAMP = 0.7;
export const DISSOLVE = 0.3;
const LATER = 1.7;
/** The mounts. The usual one, behind the driver's place; HIGH for the dash; for the long way of 1914 higher, so that the men who pass are seen with their hands and what they do, and no face or cap is level with the lens; for the last scene, with the driver on, a little back. */
export const MOUNT: Mount = { eye: [-1.0, 0, 1.66], at: [1.7, 0, 0.75] }, LOW: Mount = { eye: [-1.3, 0, 1.8], at: [1.9, 0, 0.65] }, HIGH: Mount = { eye: [-1.05, 0, 2.15], at: [1.9, 0, 0.7] }, BACK: Mount = { eye: [-2.3, 0.3, 1.8], at: [1.5, 0, 0.9] };
/** The finished car of 1913 is so far along the row when the hall begins to empty (z, m). */
const AWAY_Z = -88.3;
/** Cars of the simulation (seed 1) and their hours: found by looking through both years (test: they are still there). 1913: the stand of the window row where in 1914 the motor comes down. 1914: line 1, close along the windows, so that piers and men pass at arm's length. */
export const RIDE: Record<Year, { car: number; scenes: Scene[]; /** Men who must have hold of it before it goes. */ there: number; /** The year is over when it is so far on its way. */ gone(c: CarPose): boolean }> = {
  "1913": {
    car: 2219, there: 2, gone: (c) => c.z < AWAY_Z,
    scenes: [
      { from: 2103.2, to: [2114.7, 2141.5] }, // the hall; three men bring the frame, bolt it on
      { from: 2355.9, to: [2366.7, 2377], lead: [23.6, 0.1] }, // two men bring the front wheels, put them on and run the nuts down
      { from: 2697.2, to: [2704.7, 2803.6, 2811.5, 2830], lead: [9, 0.1] }, // the motor; the gang at work all round the car; dash and steering wheel: lifted, brought, set, held till it stands; and on
      { from: 3234, to: [3234.05, 3262.2, 3263.9], lead: [20, 0.1] }, // the last work; two men take it out
    ],
  },
  "1914": {
    car: 729, there: 1, gone: (c) => c.x > HALL.maxX + 1.4,
    scenes: [
      // the line is there, then the cars, then the men; the chain takes the bare frame along; the motor swings in on its hoist, hangs while the man takes the chain, goes down; the two gather their slings in the hand and let them go
      { from: 2146.9, to: [2150, 2170.6, 2171.9, 2178.8, 2183] },
      { from: 2703.8, to: [2710.3, 2714], mount: HIGH }, // dash and steering wheel, set on by hand
      { from: 3383, to: [3383.2, 3705.5, 3712.2], mount: LOW }, // the long way, without a cut, along the stretch where most is being done beside a car (found by a search over a day's cars); it ends in the front wheels
      // Off the chain: the driver walks up, gets on, and out under its own power. The choreography knows this car only while it is on the line, so it is set up there and runs on unseen.
      { from: 5039.8, to: [5041.6], lead: [342, 0.4], mount: BACK },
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
/** Seconds in which he is lifted to his place on the car of 1914, while the hall empties. */
const UP = 1.1;
const BOB = 0.012, STRIDE = 0.68;
export const WALK: readonly (readonly Step[])[] = [
  [[0, 2.45, -7.3, 0.2, 1.4, 0.85], [0.8, 2.45, -6.95, 0.15, 1.3, 0.83], [4.2, 2.45, -4.7, 0.05, 0.8, 0.72], [6.7, 2.3, -3.05, 0.05, 0.5, 0.65], [8.8, 1.7, -2.1, 0.1, 0.4, 0.6], [11.5, 1.1, -1.9, 0.1, 0.3, 0.65], [12.9, 0.75, -1.8, 0.2, 0.3, 0.6], [14, 0.75, -1.8, 0.2, 0.3, 0.6]],
  [[0, 0.75, -1.8, 0.2, 0.3, 0.6], [0.3, 0.75, -1.8, 0.2, 0.3, 0.6], [1.7, 0.55, -1.15, 0.5, 0.6, 0.8], [4, -0.2, -0.95, 1.1, 0.12, 0.74], [6, -0.85, -0.95, 1.05, 0, 0.62], [9, -1.1, -0.95, 0.9, 0.05, 0.6], [11.3, -1.75, -0.45, 0.7, 0.05, 0.6], [11.8, -1.75, -0.45, 0.7, 0.05, 0.6]],
  [[0, -1.75, -0.45, 0.7, 0.05, 0.6], [6, -1.75, -0.45, 0.7, 0.05, 0.65], [8, -1.93, 0.45, 0.6, 0, 0.65], [9.4, -1.97, 1.3, 0.6, 0, 0.65], [10.7, -1.78, 1.96, 0.6, -0.1, 0.65], [12.4, -0.95, 2.05, 0.6, -0.2, 0.7], [20.8, -0.95, 2, 0.5, -0.2, 0.7], [22.6, -1.7, 1.9, 0.3, 0, 0.7], [23, -1.7, 1.9, 0.3, 0, 0.7]],
  [[0, -1.7, 1.9, 0.3, 0, 0.7], [0.3, -1.7, 1.9, 0.3, 0, 0.7], [2.5, -1.25, 1.85, 0.4, 0, 0.7], [4.7, -1.4, 1.15, 0.4, 0, 0.7], [6, -0.8, 0.75, 0.3, 0.15, 0.7], [7, 0, 0.2, 0.3, 0.2, 0.75], [8, 1, -0.2, 0.2, 0.1, 0.8], [9, 2.05, -0.42, 0, 0, 0.8], [10.2, 3.2, -0.55, 0, 0, 0.8], [11, 3.56, -0.57, 0, 0, 0.8], [15, 3.56, -0.57, 0, 0, 0.8]],
];
/** Where he is so many seconds into a scene. From mark to mark without a jump in speed; he stands where two marks are the same. */
export function onFoot(scene: number, sec: number, car: { x: number; z: number } = STAND): Pose {
  const K = WALK[scene], s = Math.max(K[0][0], Math.min(K[K.length - 1][0], sec)), i = Math.max(0, Math.min(K.length - 2, K.findIndex((k) => k[0] > s) < 0 ? K.length - 2 : K.findIndex((k) => k[0] > s) - 1));
  const slope = (j: number, c: number) => { // never past a mark (Fritsch and Carlson)
    const d = (m: number) => (K[m + 1][c] - K[m][c]) / (K[m + 1][0] - K[m][0]);
    if (j === 0) return d(0); if (j === K.length - 1) return d(j - 1);
    const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = K[i + 1][0] - K[i][0], t = (s - K[i][0]) / h, [a, l, ta, tl, ty] = [1, 2, 3, 4, 5].map((c) => {
    const p = K[i][c], q = K[i + 1][c]; return (2 * t ** 3 - 3 * t * t + 1) * p + (t ** 3 - 2 * t * t + t) * h * slope(i, c) + (3 * t * t - 2 * t ** 3) * q + (t ** 3 - t * t) * h * slope(i + 1, c);
  });
  return mounted(STAND, { eye: [a, l, EYE], at: [ta + car.x - STAND.x, tl - car.z + STAND.z, ty] });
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
export interface Frame { x: number; y: number; z: number; heading: number }
/** Where the camera is for a car's frame and a mount: nothing but this decides it. */
export function mounted(c: Frame, m: { eye: V3; at: V3 }): Pose {
  const s = Math.sin(c.heading), k = Math.cos(c.heading), w = (v: V3) => [c.x + v[0] * s + v[1] * k, c.y + v[2], c.z + v[0] * k - v[1] * s];
  const e = w(m.eye), a = w(m.at);
  return [e[0], e[1], e[2], Math.atan2(-(a[0] - e[0]), -(a[2] - e[2])), Math.atan2(a[1] - e[1], Math.hypot(a[0] - e[0], a[2] - e[2]))];
}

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
const STAND: Frame = { x: wx(801.25), y: 0, z: wz(270), heading: EAST };
const SAY: Record<Year, { at: number; big: string; small: string; secs: number }[]> = {
  "1913": [
    { at: 0.4, big: "1913", small: "September. The cars stand. The men go to them.", secs: 5 },
    { at: 9, big: "", small: "We stay with this one.", secs: 3.4 },
  ],
  "1914": [
    { at: 1.2, big: "1914", small: "April. The men stand. The car goes to them.", secs: 5.2 },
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
  private last: Frame = STAND;
  /** On foot: where he was, the way he has gone, how briskly he goes. */
  private foot: [number, number] = [0, 0]; private way = 0; private pace = 0; private fresh1 = true; private dt = 0;
  constructor(private readonly hand: RideHand, readonly lapse = LAPSE) { this.warp = { "1913": new Warp(RIDE["1913"].scenes, lapse), "1914": new Warp(RIDE["1914"].scenes, lapse) }; }
  get running(): boolean { return this.w >= 0; }
  get scene(): number { return this.warp[this.year].at(this.w).scene; }
  /** The scene after this one, null in the last. */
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
  /** `car`: the car of 1914 where its year begins: there the visitor's place on it is at the end of 1913. */
  start(car: Frame): void { this.t = 0; this.year = "1913"; this.fresh(); this.last = { x: car.x, y: car.y, z: car.z, heading: car.heading }; }
  /** The car of the ride in the frame of a year. */
  static car(f: StageFrame, y: Year): CarPose { const c = f.cars.find((q) => q.id === carOf(y, 0)); if (!c) throw new Error(`the ride of ${y} has lost its car`); return c; }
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
      this.w = W.starts[this.cut]; this.open = true; this.left = this.shown; this.fresh1 = true;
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
    if (this.year === "1914") {
      if (c) this.last = { x: c.x, y: c.y, z: c.z, heading: c.heading };
      return mounted(this.last, R.scenes[this.cut].mount ?? MOUNT);
    }
    const at = onFoot(this.cut, this.shown - this.left, c);
    // the eye rises and falls with his steps, as much as he walks
    const gone = Math.min(0.1, Math.hypot(at[0] - this.foot[0], at[2] - this.foot[1])), v = this.fresh1 ? 0 : gone / Math.max(this.dt, 1e-3);
    this.fresh1 = false; this.foot = [at[0], at[2]]; this.way += v * this.dt; this.pace += (Math.min(1, v) - this.pace) * Math.min(1, this.dt / 0.4);
    at[1] += BOB * this.pace * Math.cos((2 * Math.PI * this.way) / STRIDE);
    // the hall empties: he is lifted from where he stands to his place on the car that will be there
    if (this.done >= 0) return between(at, mounted(this.last, RIDE["1914"].scenes[0].mount ?? MOUNT), ease(this.done / UP));
    return at;
  }
}
const between = (a: Pose, b: Pose, e: number): Pose => a.map((v, i) => v + (b[i] - v) * e) as unknown as Pose;
