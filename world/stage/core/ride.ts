// The ride with one car (D265, D266): one camera mount behind the driver's place, the same in both years. 1913 begins with the whole
// hall and settles on one stand: there the car stands, so the hall stands, and men and parts come and go. In 1914 the mount is on the
// car, the car goes with its chain, so the hall goes by. Work is seen in real time; between it time runs LAPSE times as fast, the same
// in both years, with a sign. What does not fit is left out openly: a dissolve on the same mount and the sign "later". The clock of
// the plant only runs faster or slower: no time, crew, order or place is changed.

import type { CarPose, StageFrame, Year } from "../contract";
import { EAST, HALL, wx, wz } from "./plan";

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
type V3 = readonly [number, number, number];
/** A scene without a cut: from this moment of the plant (s after the opening state) on, in real time to the first of `to`, fast to the second, real to the third and so on. */
export interface Scene { from: number; to: number[]; /** How the choreography gets to its beginning: set up so long before (s), then on in such steps (s). When the men take hold depends on it by a second or two. */ lead?: [secs: number, step: number]; /** The mount in this scene, if not the usual one. */ mount?: Mount }
/** Eye and the point it looks at, chassis-local: ahead, to the left, above the tyre plane (m). */
export interface Mount { readonly eye: V3; readonly at: V3 }

/** Times as fast as life between the moments of work: one value for both years. */
export const LAPSE = 20;
/** Seconds in which the clock gathers and loses speed, fewer where there is no room for them; in which one scene dissolves into the next; for which "later" stands. */
const RAMP = 0.7;
export const DISSOLVE = 0.3;
const LATER = 1.7;
/** The mounts. The usual one, behind the driver's place; for the long way of 1914 higher, so that the men who pass are seen with their hands and what they do, and no face or cap is level with the lens; for the last scene, with the driver on, a little back. */
export const MOUNT: Mount = { eye: [-1.0, 0, 1.66], at: [1.7, 0, 0.75] }, HIGH: Mount = { eye: [-1.05, 0, 2.15], at: [1.9, 0, 0.7] }, BACK: Mount = { eye: [-2.3, 0.3, 1.8], at: [1.5, 0, 0.9] };
/** Cars of the simulation (seed 1) and their hours: found by looking through both years (test: they are still there). 1913: the stand of the window row where in 1914 the motor comes down. 1914: line 1, close along the windows, so that piers and men pass at arm's length. */
export const RIDE: Record<Year, { car: number; scenes: Scene[]; /** Men who must have hold of it before it goes. */ there: number; /** The year is over when it is so far on its way. */ gone(c: CarPose): boolean }> = {
  "1913": {
    car: 2219, there: 2, gone: (c) => c.x > wx(801.25) + 1.6,
    scenes: [
      { from: 2101.2, to: [2114.9] }, // the hall; three men bring the frame
      { from: 2355.8, to: [2363.1], lead: [23.6, 0.1] }, // two men bring the front wheels and put them on
      { from: 2697.4, to: [2704, 2804.2, 2805.9, 2810.9, 2813, 2886.5, 2888.9], lead: [9, 0.1] }, // the motor; the gang at work all round the car; dash and steering wheel: brought, held till there is room, set; on, and the tank is laid across the frame
      { from: 3042.9, to: [3050.9], lead: [20, 0.1] }, // the radiator: one man fetches it, goes round and sets it on, two others are at work
      { from: 3262, to: [3263], lead: [20, 0.1] }, // two men take it out
    ],
  },
  "1914": {
    car: 700, there: 1, gone: (c) => c.x > HALL.maxX + 1.4,
    scenes: [
      { from: 1029, to: [1029.1, 1044.5, 1047.5, 1053, 1055.3] }, // the hall starts to move; the motor swings in on its hoist, hangs while the man takes the chain, goes down
      { from: 1578.8, to: [1585, 1920], mount: HIGH }, // dash and steering wheel, set on by hand; and from there the long way without a cut, past man after man, each at his one job
      { from: 2580.7, to: [2588.5], mount: HIGH }, // the front wheels
      // Off the chain: the driver walks up, gets on, and out under its own power. The choreography knows this car only while it is on the line, so it is set up there and runs on unseen.
      { from: 3912.3, to: [3914.6], lead: [342, 0.4], mount: BACK },
    ],
  },
};
/** Longest step of the choreography while time runs fast (s). */
export const FINEST = 0.1;
/** Whoever takes the car out comes when he is free, not by the clock: longest wait for him, and longest last scene (s of the plant). */
const PATIENCE = 240, LAST = 24;

/** 1913 begins here, over the row; after so many seconds the eye goes to the stand, in so many. */
const OPEN = { eye: [wx(800.3), 2.45, wz(237)] as V3, yaw: -0.08, pitch: -0.12, still: 3.1, go: 5.2 };
/** The end of 1913: seconds of the turn along the row, to where the mount of 1914 will be, and of standing there. */
const ROUND = { go: 3.2, still: 0.8 };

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
    { at: 7.8, big: "", small: "We stay with this one.", secs: 3.4 },
  ],
  "1914": [{ at: 0.6, big: "1914", small: "April. The men stand. The car goes to them.", secs: 6 }],
};

export class Ride {
  year: Year = "1913";
  /** Seconds in this year, -1 when nobody rides; and since the beginning. */
  w = -1; t = 0;
  readonly warp: Record<Year, Warp>;
  /** After the last scene's clock: plant seconds since, the rate now, seconds since the car has gone, -1 before. */
  private more = 0; private past = 0; private tail = 1; private there = false; private done = -1;
  /** Seconds since the last dissolve began, and since this year is shown. */
  private since = 99; private shown = 0; private cut = 0; private said = 0; private asked = false; private open = false;
  private last: Frame = STAND;
  constructor(private readonly hand: RideHand, readonly lapse = LAPSE) { this.warp = { "1913": new Warp(RIDE["1913"].scenes, lapse), "1914": new Warp(RIDE["1914"].scenes, lapse) }; }
  get running(): boolean { return this.w >= 0; }
  get scene(): number { return this.warp[this.year].at(this.w).scene; }
  /** The scene after this one, null in the last. */
  get next(): Scene | null { return RIDE[this.year].scenes[this.cut + 1] ?? null; }
  get plant(): number { return this.warp[this.year].at(this.w).p + this.more; }
  get rate(): number { return this.w < this.warp[this.year].end ? this.warp[this.year].at(this.w).rate : this.tail; }
  /** Seconds by which a man's hands, which keep the pace of life, are behind the plant's clock since the scene began: nought in its first moment of work, and without a jump whenever the speed changes. */
  get behind(): number { const W = this.warp[this.year], i = this.scene; return this.plant - W.scenes[i].from - (this.w - W.starts[i]) - this.past; }
  /** One scene goes over into the next. */
  get dissolving(): boolean { return this.since < DISSOLVE; }
  private fresh(): void { this.w = this.more = this.past = this.shown = this.cut = this.said = 0; this.tail = 1; this.done = -1; this.there = this.asked = this.open = false; this.since = 99; }
  /** `car`: the car of 1914 where its year begins: there the mount goes at the end of 1913. */
  start(car: Frame): void { this.t = 0; this.year = "1913"; this.fresh(); this.last = { x: car.x, y: car.y, z: car.z, heading: car.heading }; }
  stop(finished = false): void { if (!this.running) return; this.w = -1; this.hand.reveal(1); this.hand.sign(""); this.hand.over(finished); }
  /** Straight to a moment of a year (captures of single pictures). */
  jump(y: Year, p: number): void { this.year = y; this.fresh(); this.w = this.warp[y].when(p); this.cut = this.scene; this.shown = this.w; this.said = SAY[y].length; }
  /** Moves on before the frame is made; `pace` is what the change of year leaves of the clock. */
  advance(dt: number, pace: number, year: Year): void {
    if (!this.running) return;
    this.t += dt;
    if (year !== this.year) { this.year = year; this.fresh(); }
    this.shown += dt; this.since += dt;
    const W = this.warp[this.year];
    if (this.open) { // the plant is there: from now on the new scene comes through
      this.open = false; this.since = 0; this.hand.reveal(0);
    } else if (this.cut + 1 < W.starts.length && this.w + dt * pace >= W.starts[this.cut + 1] - 1e-6 /* as `at` rounds, and more: else the clock is in the scene before the plant is set up for it */) {
      const s = RIDE[this.year].scenes[++this.cut];
      this.w = W.starts[this.cut]; this.open = true;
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
    else if (this.done >= ROUND.go + ROUND.still && !this.asked) { this.asked = true; this.hand.turn("1914"); }
  }
  /** The camera for the frame that is about to be drawn. */
  pose(f: StageFrame): Pose {
    const R = RIDE[this.year], c = f.cars.find((q) => q.id === R.car);
    if (this.cut === R.scenes.length - 1) { // asked before the clock of the scenes has run out, or fast time and its sign flash up for a moment though he is there
      if (f.men.filter((m) => (m.handling?.part === "car" || m.handling?.part === "driver") && m.handling.carId === R.car).length >= R.there) this.there = true;
      if (this.w >= this.warp[this.year].end && this.done < 0 && (!c || R.gone(c))) this.done = 0;
    }
    if (this.year === "1914") {
      if (c) this.last = { x: c.x, y: c.y, z: c.z, heading: c.heading };
      return mounted(this.last, R.scenes[this.cut].mount ?? MOUNT);
    }
    const m = mounted(STAND, MOUNT), a = this.shown - OPEN.still;
    if (this.done >= 0) return between(m, mounted(this.last, MOUNT), ease(this.done / ROUND.go));
    if (a >= OPEN.go || this.cut > 0) return m;
    // along the row above the men, down and round only when it is there
    const e = ease(a / OPEN.go), late = ease((a / OPEN.go - 0.25) / 0.75);
    return [OPEN.eye[0] + (m[0] - OPEN.eye[0]) * late, OPEN.eye[1] + (m[1] - OPEN.eye[1]) * late, OPEN.eye[2] + (m[2] - OPEN.eye[2]) * e, OPEN.yaw + (m[3] - OPEN.yaw) * late, OPEN.pitch + (m[4] - OPEN.pitch) * late];
  }
  /** Is the mount where it belongs: in 1913 after it has settled and before it turns, in 1914 always. */
  get settled(): boolean { return this.year === "1914" || (this.done < 0 && (this.cut > 0 || this.shown >= OPEN.still + OPEN.go)); }
  /** The car of a year in a frame. */
  static car(f: StageFrame, y: Year): CarPose { const c = f.cars.find((q) => q.id === RIDE[y].car); if (!c) throw new Error(`the ride of ${y} has lost its car`); return c; }
}
const between = (a: Pose, b: Pose, e: number): Pose => a.map((v, i) => v + (b[i] - v) * e) as unknown as Pose;
