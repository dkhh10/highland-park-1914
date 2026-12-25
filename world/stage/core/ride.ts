// The ride with one car (D265): one camera mount, fixed to one car, the same in both years. In 1913 the car stands, so the hall
// stands and men and parts come and go; in 1914 the car goes with its chain, so the hall goes by. The mount takes the car's
// movement exactly; small eased offsets round the car are part of the mount. Work is seen in real time, what lies between runs
// faster, and a sign says so. The clock of the plant only runs faster or slower: no time, crew, order or place is changed.

import type { CarPose, StageFrame, Year } from "../contract";
import { EAST, HALL, NORTH, wx, wz } from "./plan";

export type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
/** A piece of the plant's time (s after the opening state) seen at `rate` times its speed. Between two pieces it runs at up to `then`. */
interface Beat { from: number; to: number; rate: number; then: number }
/** The mount at a moment of the plant's time: eye and the point it looks at, chassis-local: ahead, to the left, above the tyre plane (m). */
interface Hold { p: number; eye: V3; at: V3 }
type V3 = readonly [number, number, number];

/**
 * Whoever takes the finished car out comes when he is free, not by the clock (men find their ways anew in every run). So after the
 * last beat the plant runs at the first of these rates until he is there, at the second until the car goes, and then at the speed of life.
 */
const AWAIT = [20, 4, 1] as const;
/** Speed at which the rate changes there: from the first to the last within a third of a second. Longest wait for him, and longest last scene (s of the plant). */
const SLEW = Math.log(20) / 0.35, PATIENCE = 240, LAST = 22;
/** Cars of the simulation (seed 1) and their hours: found by looking through both years (test: they are still there). 1913: the stand of the window row where in 1914 the motor comes down. */
export const RIDE: Record<Year, { car: number; beats: Beat[]; text: string; /** Men who must have hold of it before it goes. */ there: number; /** From here on at the speed of life. */ goes(c: CarPose): boolean; /** The year is over when it is so far on its way. */ gone(c: CarPose): boolean }> = {
  "1913": {
    there: 2, goes: (c) => c.x > wx(801.25) + 0.03, gone: (c) => Math.hypot(c.x - wx(801.25), c.z - wz(270)) > 5,
    car: 2136, text: "September. The car stands. The men come to it.",
    beats: [
      { from: 626, to: 630, rate: 1, then: 60 },
      { from: 741.5, to: 745.5, rate: 1, then: 60 },
      { from: 1087, to: 1094.5, rate: 1, then: 60 },
      { from: 1470, to: 1474, rate: 20, then: 1 },
    ],
  },
  "1914": {
    there: 1, goes: () => true, gone: (c) => c.x > HALL.maxX + 5.5,
    car: 701, text: "April. The men stand. The car goes to them.",
    beats: [
      { from: 872, to: 873.2, rate: 1, then: 30 },
      { from: 920, to: 923, rate: 1, then: 5 },
      { from: 940.5, to: 943.5, rate: 1, then: 180 },
      { from: 2457, to: 2461, rate: 1, then: 150 },
      { from: 2797, to: 2799.5, rate: 1, then: 180 },
      { from: 3719, to: 3738, rate: 12, then: 1 }, // off the chain, over the rollers and down to the floor: ten times as fast as on the chain
    ],
  },
};
/**
 * Moment of 1914 at which the choreography is set up again from the state of the simulation, in the middle of the fastest stretch.
 * Over a long run it loses calls for the driver, finished cars pile up before the starting drive and this one would never go out
 * (choreoB.ts moveOut: a call that finds no car ready is dropped). The simulation itself goes on untouched.
 */
export const ANEW = 3415;
/** Longest step of the choreography during the time lapse (s). */
export const FINEST = 0.4;
/** Seconds in which the clock gathers and loses speed. */
const RAMP = 1.3;

/** Mounts that were tried; `driver` is the one shown. */
export const MOUNTS: Record<string, { eye: V3; at: V3 }> = {
  rear: { eye: [-2.7, 0.45, 1.75], at: [1.0, 0, 0.6] },
  wheel: { eye: [-0.1, 0.72, 0.78], at: [2.6, 0.45, 0.62] },
  driver: { eye: [-1.0, 0, 1.66], at: [1.7, 0, 0.75] },
};

interface Piece { w: number; p: number; secs: number; r0: number; r1: number }
/** The plant's time as a function of the time of whoever looks: goes on without a jump, and so does its speed. */
export class Warp {
  readonly pieces: Piece[] = [];
  readonly end: number;
  constructor(readonly beats: readonly Beat[]) {
    let w = 0, p = beats[0].from;
    const add = (secs: number, r0: number, r1: number) => { if (secs <= 0) return; this.pieces.push({ w, p, secs, r0, r1 }); w += secs; p += covered(secs, r0, r1); };
    beats.forEach((b, i) => {
      add((b.to - b.from) / b.rate, b.rate, b.rate);
      const n = beats[i + 1];
      if (!n) return;
      const way = n.from - b.to;
      let R = b.then;
      while (covered(RAMP, b.rate, R) + covered(RAMP, R, n.rate) > way) R *= 0.98; // too near for full speed
      const left = way - covered(RAMP, b.rate, R) - covered(RAMP, R, n.rate);
      add(RAMP, b.rate, R); add(left / R, R, R); add(RAMP, R, n.rate);
      p = n.from;
    });
    this.end = w;
  }
  at(w: number): { p: number; rate: number } {
    const q = this.pieces.filter((x) => w >= x.w).pop() ?? this.pieces[0], t = Math.max(0, Math.min(q.secs, w - q.w));
    return { p: q.p + covered(t, q.r0, q.r0 * (q.r1 / q.r0) ** (t / q.secs)), rate: q.r0 * (q.r1 / q.r0) ** (t / q.secs) };
  }
  /** When, for whoever looks, the plant's time is p. */
  when(p: number): number { let a = 0, b = this.end; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.at(m).p < p) a = m; else b = m; } return (a + b) / 2; }
}
/** Plant seconds covered in `t` seconds while the speed goes from r0 to r1 by equal factors. */
const covered = (t: number, r0: number, r1: number): number => (Math.abs(r1 / r0 - 1) < 1e-6 ? r0 * t : ((r1 - r0) * t) / Math.log(r1 / r0));

const ease = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };
const mix = (a: V3, b: V3, e: number): V3 => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
export interface Frame { x: number; y: number; z: number; heading: number }
/** Where the camera is for a car's frame and a mount: nothing but this decides it. */
export function mounted(c: Frame, m: { eye: V3; at: V3 }): Pose {
  const s = Math.sin(c.heading), k = Math.cos(c.heading), w = (v: V3) => [c.x + v[0] * s + v[1] * k, c.y + v[2], c.z + v[0] * k - v[1] * s];
  const e = w(m.eye), a = w(m.at);
  return [e[0], e[1], e[2], Math.atan2(-(a[0] - e[0]), -(a[2] - e[2])), Math.atan2(a[1] - e[1], Math.hypot(a[0] - e[0], a[2] - e[2]))];
}

export interface RideHand {
  turn(y: Year): void;
  /** Sets men and cars of 1914 in their places again (ANEW). */
  anew(): void;
  words(big: string, small: string, seconds: number): void;
  /** How many times faster than life the plant runs now. */
  sign(rate: number): void;
  over(finished: boolean): void;
}
const STAND: Frame = { x: wx(801.25), y: 0, z: wz(270), heading: EAST };

export class Ride {
  year: Year = "1913";
  /** Seconds in this year, -1 when nobody rides; and since the beginning. */
  w = -1; t = 0;
  readonly warp: Record<Year, Warp> = { "1913": new Warp(RIDE["1913"].beats), "1914": new Warp(RIDE["1914"].beats) };
  mount = MOUNTS.driver;
  /** Eased offsets of the mount, by the plant's time of each year. */
  holds: Record<Year, Hold[]> = { "1913": [], "1914": [{ p: 3300, ...MOUNTS.driver }, { p: 3750, eye: [-2.3, 0.3, 1.8], at: [1.5, 0, 0.9] }] };
  /** After the last beat: plant seconds since, the rate now (0: not yet there), what has happened (index in AWAIT), and since when the last scene runs. */
  private more = 0; private tail = 0; private act = 0; private scene = 0; private done = false;
  private asked = false; private said = false; private since = 0;
  private last: Frame = STAND;
  constructor(private readonly hand: RideHand) {}
  get running(): boolean { return this.w >= 0; }
  get plant(): number { return this.warp[this.year].at(this.w).p + this.more; }
  get rate(): number { return this.tail || this.warp[this.year].at(this.w).rate; }
  private fresh(): void { this.more = this.tail = this.act = this.scene = 0; this.done = false; this.said = false; this.since = 0; }
  /** `car`: the car of 1914 where its year begins; the mount goes over to it while that year still shows no car. */
  start(car: Frame): void { this.w = this.t = 0; this.year = "1913"; this.asked = false; this.fresh(); this.last = { ...car }; }
  stop(finished = false): void { if (!this.running) return; this.w = -1; this.hand.sign(1); this.hand.over(finished); }
  /** Straight to a moment of a year (captures of single pictures). */
  jump(y: Year, p: number): void { this.year = y; this.fresh(); this.w = this.warp[y].when(p); this.since = 99; this.said = true; }
  /** Moves on before the frame is made; `pace` is what the change of year leaves of the clock. */
  advance(dt: number, pace: number, year: Year): void {
    if (!this.running) return;
    this.t += dt;
    if (year !== this.year) { this.year = year; this.w = 0; this.fresh(); }
    this.since += dt;
    const before = this.plant;
    const W = this.warp[this.year], go = dt * pace, over = Math.max(0, this.w + go - W.end);
    this.w = Math.min(W.end, this.w + go);
    if (over > 0) {
      const to = AWAIT[this.act], was = this.rate;
      this.tail = to > was ? Math.min(to, was * Math.exp(SLEW * 0.3 * over)) : Math.max(to, was * Math.exp(-SLEW * over));
      this.more += this.tail * over;
      if (this.act === 2) this.scene += over;
    }
    if (this.year === "1914" && before < ANEW && this.plant >= ANEW) this.hand.anew();
    if (!this.said && this.since > (this.year === "1913" ? 0.3 : 2.6)) { this.said = true; this.hand.words(this.year, RIDE[this.year].text, 6.5); }
    this.hand.sign(this.rate);
    if (this.done || this.scene > LAST) {
      if (this.year === "1914") this.stop(true);
      else if (!this.asked) { this.asked = true; this.hand.turn("1914"); }
    }
  }
  /** The camera for the frame that is about to be drawn. */
  pose(f: StageFrame): Pose {
    if (this.w >= this.warp[this.year].end) this.watch(f);
    return mounted(this.frame(f), this.hold());
  }
  /** The last beat: has the man come, and has the car gone far enough. */
  private watch(f: StageFrame): void {
    const { car, there, goes, gone } = RIDE[this.year], c = f.cars.find((q) => q.id === car);
    const hands = f.men.filter((m) => (m.handling?.part === "car" || m.handling?.part === "driver") && m.handling.carId === car).length;
    if (this.act === 0 && (this.more > PATIENCE || hands >= there)) this.act = 1;
    if (this.act === 1 && (!c || goes(c))) this.act = 2;
    if (this.act === 2 && (!c || gone(c))) this.done = true;
  }
  /** The car of a year in a frame. */
  static car(f: StageFrame, y: Year): CarPose { const c = f.cars.find((q) => q.id === RIDE[y].car); if (!c) throw new Error(`the ride of ${y} has lost its car`); return c; }
  /** What the mount is fixed to: the car; in 1913 the stand, where the car is as long as it is being built. */
  frame(f: StageFrame): Frame {
    if (this.year === "1913") return STAND;
    const c: CarPose | undefined = f.cars.find((q) => q.id === RIDE["1914"].car);
    if (c) this.last = { x: c.x, y: c.y, z: c.z, heading: c.heading };
    // the mount goes round from the place where the car of 1913 stood into the line, once, while the hall is empty
    const e = ease((this.since - 1.6) / 3.2);
    if (e >= 1) return this.last;
    const n = this.last, h = NORTH;
    return { x: STAND.x + (n.x - STAND.x) * e, y: n.y * e, z: STAND.z + (n.z - STAND.z) * e, heading: EAST + (h - EAST) * e };
  }
  private hold(): { eye: V3; at: V3 } {
    const K = this.holds[this.year], p = this.plant;
    if (!K.length) return this.mount;
    const i = K.filter((k) => p >= k.p).length - 1;
    if (i < 0) return K[0];
    if (i === K.length - 1) return K[i];
    const W = this.warp[this.year], a = W.when(K[i].p), b = W.when(K[i + 1].p), e = ease((this.w - a) / (b - a));
    return { eye: mix(K[i].eye, K[i + 1].eye, e), at: mix(K[i].at, K[i + 1].at, e) };
  }
}
