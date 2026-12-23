// A walk of about a minute and a half through both years, for whoever would rather be shown round, for the video and for
// the critics. The way is fixed; what happens along it is the simulation's. Places in plant feet, compass degrees (0 = plant
// north, 90 = east, towards the windows), like core/cameras.ts. The last beat waits for a finished car.

import type { StageFrame, Year } from "../contract";
import { B, HALL, wz, ZONES } from "./plan";

const FT = 0.3048, RAD = Math.PI / 180;
interface Key { t: number; X: number; Y: number; Z: number; yaw: number; pitch: number }
type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
export interface TourHand {
  /** Dissolve from the picture shown to what comes next, over so many seconds. */
  dissolve(seconds: number): void;
  turn(y: Year): void;
  trace(on: boolean): void;
  /** Lets 1914 run on, unseen, until in so many seconds a motor comes down to a car (untilDrop below). */
  ready(seconds: number): void;
  words(big: string, small: string, seconds: number): void;
  over(finished: boolean): void;
}
const EYE = 5.45;
/** Height for looking over the heads of the men, under the soffit. */
const HIGH = 9.6;
const k = (t: number, X: number, Y: number, yaw: number, pitch: number, Z = EYE): Key => ({ t, X, Y, Z, yaw, pitch });

/** Seconds after the opening state at which each year is first seen: in 1913 men bring a motor to the car right ahead ten seconds later, in 1914 the guided walk picks its own moment. */
export const OPENING: Record<Year, number> = { "1913": 703, "1914": 63 };
/** Seconds of the tour at which the key for 1914 is pressed. */
export const TURN = 37;
/** Where the visitor stands when the year changes: the motor hoists of the two nearest lines are two paces away on either side. */
const HOIST = { X: 806.2, Y: 270 };
/** Seconds of the tour: the cut from the row to that place; how long after the key a motor starts across to its car; the look at it; the end of 1914's paths. */
const STAND = 33.2, DROP = 6.5, LOOK_UP = TURN + 5, RISE = TURN + 19.5, TRACE = RISE + 2.6;
/** The paths of 1914 are looked at for so long, then until a finished car is driven off, but not longer than so much more. */
const SHOWN = 10.6, MORE = 5;
const PATH_1913: Key[] = [
  // between two cars into the free strip beside the row: in the row itself men with parts pass within arm's length
  k(0, 806.5, 285.5, 12, -7), k(7.6, 806.3, 286.5, 6, -10),
  k(12, 802, 288.8, -34, -9), k(16, 796.2, 289.2, -26, -7),
  k(20.3, 795.6, 296, -8, -7), k(22.8, 795.6, 298.5, -2, -13, HIGH), k(STAND, 795.2, 303, 0, -13, HIGH),
];
const PATH_1914: Key[] = [
  k(STAND, HOIST.X, HOIST.Y, 10, -5), k(TURN, HOIST.X, HOIST.Y, 14, -5), k(LOOK_UP, HOIST.X, HOIST.Y, 22, -5), k(RISE, HOIST.X, HOIST.Y, 22, -5),
  k(RISE + 2.6, 805, 274, 8, -12, HIGH), k(TRACE + SHOWN + 2, 805, 292, 0, -14, HIGH),
];
/** Where the finished cars leave: they come towards the visitor, turn before him and go out through door D. */
const AT_DOOR = { X: 796.5, Y: 629, Z: EYE };
/** Further north than this only cars that a driver has taken off the line (m, world z). */
const READY = B.southZ - B.starterM - 1.5;
/** Longest wait for a car at the end (s). */
const PATIENCE = 45;

const smooth = (a: Key, b: Key, m0: number[], m1: number[], t: number): number[] => {
  const h = b.t - a.t, s = (t - a.t) / h, s2 = s * s, s3 = s2 * s, A = vec(a), C = vec(b);
  return A.map((v, i) => (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * h * m0[i] + (3 * s2 - 2 * s3) * C[i] + (s3 - s2) * h * m1[i]);
};
const vec = (q: Key) => [q.X, q.Y, q.Z, q.yaw, q.pitch];
/** Through all keys without a jump in speed; at rest at both ends; never past a key (Fritsch and Carlson). */
export function along(K: Key[], t: number): Key {
  if (t <= K[0].t) return K[0];
  const n = K.length - 1;
  if (t >= K[n].t) return K[n];
  let i = 0;
  while (t > K[i + 1].t) i++;
  const slope = (j: number) => (j <= 0 || j >= n ? K[0] && vec(K[0]).map(() => 0) : vec(K[j]).map((v, c) => {
    const d0 = (v - vec(K[j - 1])[c]) / (K[j].t - K[j - 1].t), d1 = (vec(K[j + 1])[c] - v) / (K[j + 1].t - K[j].t);
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
  }));
  const [X, Y, Z, yaw, pitch] = smooth(K[i], K[i + 1], slope(i), slope(i + 1), t);
  return { t, X, Y, Z, yaw, pitch };
}
const pose = (q: { X: number; Y: number; Z: number; yaw: number; pitch: number }): Pose => [q.X * FT, q.Z * FT, -q.Y * FT, -q.yaw * RAD, q.pitch * RAD];

/** The car that gets its motor next, not sooner than `least` seconds from now, on one of the lines beside the visitor; from two states of the plant `gap` seconds apart. */
export function untilDrop(a: StageFrame, b: StageFrame, gap: number, least: number): { car: number; seconds: number } | null {
  let best: { car: number; seconds: number } | null = null;
  for (const c of b.cars) {
    const was = a.cars.find((q) => q.id === c.id), v = was ? (was.z - c.z) / gap : 0, way = ZONES[10].startM - (B.southZ - c.z);
    if (c.stage === "driven_off" || v < 0.002 || way <= 0 || Math.abs(c.x - HOIST.X * FT) > 3) continue;
    const seconds = way / v;
    // of two at the same moment the one on the window side
    if (seconds >= least && (!best || seconds < best.seconds - 2 || (seconds < best.seconds + 2 && c.x > HOIST.X * FT))) best = { car: c.id, seconds };
  }
  return best;
}

export class Tour {
  t = -1;
  private fired = 0;
  private cut = -1; // when the view changed to the door
  private gone = -1; // when the last car had left through the door
  private yaw = 0; private pitch = 0;
  private car: number | null = null;
  /** Share of the look that follows the motor. */
  private held = 0;
  constructor(private readonly hand: TourHand) {}
  get running(): boolean { return this.t >= 0; }
  /** The paths of 1914 are drawn; the plant's clock goes on fast until a finished car is driven off. */
  get waits(): boolean { return this.cut < 0 && this.t >= TRACE + SHOWN; }

  start(): void { this.t = 0; this.fired = 0; this.cut = -1; this.gone = -1; this.car = null; this.held = 0; }
  stop(finished = false): void { if (!this.running) return; this.t = -1; this.hand.over(finished); }

  /** Moves on and says where the visitor is; null when the tour is over. `f` is the frame shown last. */
  advance(dt: number, f: StageFrame | null): Pose | null {
    if (!this.running) return null;
    this.t += dt;
    const H = this.hand, beats: [number, () => void][] = [
      [0, () => H.words("1913", "September. Each car is built where it stands.", 6)],
      [12, () => H.ready(DROP)],
      [22, () => { H.trace(true); H.words("", "Ten minutes of the shift, drawn in light: the men go to the cars.", 9.5); }],
      [STAND - 0.6, () => { H.dissolve(1.1); H.trace(false); }],
      [TURN, () => H.turn("1914")],
      [TURN + 2.2, () => H.words("1914", "April. The car moves to the men.", 7)],
      [TRACE, () => { H.trace(true); H.words("", "Ten minutes now: the cars go to the men.", 9); }],
    ];
    while (this.fired < beats.length && this.t >= beats[this.fired][0]) beats[this.fired++][1]();
    if (this.t < STAND - 0.6) return pose(along(PATH_1913, this.t));
    if (this.waits) {
      const c = f?.year === "1914" ? f.cars.filter((q) => q.stage === "driven_off" && q.x < HALL.maxX - 1 && q.z < READY + 1.8 && q.z > READY - 7).sort((a, b) => a.z - b.z)[0] : undefined; // off the line, and the way to the door still before it
      if (c || this.t > TRACE + SHOWN + MORE) { this.cut = this.t; this.held = 0; this.car = c?.id ?? null; H.dissolve(1.1); H.trace(false); }
    }
    if (this.cut < 0) return this.hoist(dt, pose(along(PATH_1914, Math.max(STAND, this.t))), f);
    return this.door(dt, f);
  }

  /** The look goes to the motor that comes down, on whichever line the plant brings one. */
  private hoist(dt: number, p: Pose, f: StageFrame | null): Pose {
    const at = this.t >= LOOK_UP && this.t < RISE && f?.year === "1914" ? f : null;
    if (at) {
      const s = (z: number) => B.southZ - z, near = at.cars.filter((c) => c.stage !== "driven_off" && Math.abs(c.x - p[0]) < 3 && s(c.z) > ZONES[10].startM - 0.2 && s(c.z) < ZONES[10].endM);
      const c = near.find((q) => q.id === this.car) ?? near.sort((a, b) => a.z - b.z || b.x - a.x)[0];
      if (c) {
        this.car = c.id;
        const x = c.x - p[0];
        this.yaw = Math.atan2(-x, -(c.z - 0.6 - p[2])); this.pitch = Math.atan2(1.15 - p[1], Math.hypot(x, c.z - 0.6 - p[2]));
      }
    }
    this.held += ((at && this.car !== null ? 0.8 : 0) - this.held) * (1 - Math.exp(-dt * 1.3));
    if (this.t >= RISE && this.held < 0.02) this.car = null;
    const e = this.held;
    return [p[0], p[1], p[2], p[3] + Math.atan2(Math.sin(this.yaw - p[3]), Math.cos(this.yaw - p[3])) * e, p[4] + (this.pitch - p[4]) * e];
  }

  private atEdge(c: { x: number; z: number }, x: number, z: number): boolean {
    const dx = c.x - x, dz = c.z - z, fwd = -Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz, side = Math.cos(this.yaw) * dx - Math.sin(this.yaw) * dz;
    if (fwd < 0.5 || fwd > 25) return false;
    const at = Math.abs(side / fwd), half = 2 / fwd; // 0.98: the edge of a picture 16:9 at 58 degrees
    return at + half > 0.98 && at - half < 0.98;
  }

  /** The eye follows the car that is being fetched, until it has gone. */
  private door(dt: number, f: StageFrame | null): Pose | null {
    const s = this.t - this.cut, x = AT_DOOR.X * FT, z = wz(AT_DOOR.Y), cars = f?.cars ?? [];
    const leaving = cars.filter((c) => c.stage === "driven_off" && c.z < READY);
    let c = cars.find((q) => q.id === this.car);
    if (this.car === null) { // the first that has not reached the bend yet, on one of the two nearer lines
      const n = leaving.filter((q) => q.x < HALL.maxX - 2.5).sort((a, b) => b.z - a.z)[0];
      if (n) { this.car = n.id; c = n; }
    }
    const [wx0, wz0] = c ? [c.x, c.z - 0.6] : [B.lineX[0] - 1, wz(552)];
    const yaw = Math.atan2(-(wx0 - x), -(wz0 - z)), pitch = -Math.atan2(AT_DOOR.Z * FT - 0.75, Math.max(3.5, Math.hypot(wx0 - x, wz0 - z)));
    const e = s <= dt + 1e-6 ? 1 : 1 - Math.exp(-dt * (c ? 2.4 : 1.2));
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * e; this.pitch += (pitch - this.pitch) * e;
    if (this.car !== null && this.gone < 0 && (!c || c.x > HALL.maxX + 3)) this.gone = this.t;
    // the last picture: the car in daylight, and no other cut off by the edge of the frame
    const after = this.gone >= 0 ? this.t - this.gone : 0;
    if (after > 4 || (after > 1.2 && !cars.some((q) => q.id !== this.car && this.atEdge(q, x, z))) || s > PATIENCE) { this.stop(true); return null; }
    return [x, AT_DOOR.Z * FT, z, this.yaw, this.pitch];
  }
}
