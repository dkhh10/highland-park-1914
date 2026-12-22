// A walk of about a minute and a half through both years, for whoever would rather be shown round, for the video and for
// the critics. The way is fixed; what happens along it is the simulation's. Places in plant feet, compass degrees (0 = plant
// north, 90 = east, towards the windows), like core/cameras.ts. The last beat waits for a finished car.

import type { StageFrame, Year } from "../contract";
import { B, HALL, wz } from "./plan";

const FT = 0.3048, RAD = Math.PI / 180;
interface Key { t: number; X: number; Y: number; Z: number; yaw: number; pitch: number }
type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
export interface TourHand {
  /** Dissolve from the picture shown to what comes next, over so many seconds. */
  dissolve(seconds: number): void;
  turn(y: Year): void;
  trace(on: boolean): void;
  words(big: string, small: string, seconds: number): void;
  over(finished: boolean): void;
}
const EYE = 5.45;
/** Height for looking over the heads of the men, under the soffit. */
const HIGH = 9.6;
const k = (t: number, X: number, Y: number, yaw: number, pitch: number, Z = EYE): Key => ({ t, X, Y, Z, yaw, pitch });

/** Seconds after the opening state at which each year is first seen: in 1913 men bring a motor to the car right ahead ten seconds later, in 1914 a finished car goes off when the guided walk gets to the door. */
export const OPENING: Record<Year, number> = { "1913": 292, "1914": 60 };
/** Seconds of the tour at which the key for 1914 is pressed. */
export const TURN = 41;
const PATH_1913: Key[] = [
  k(0, 806.5, 286.5, 12, -7), k(6.5, 806.3, 288, 6, -10),
  k(10, 801, 288.2, -40, -9), k(14, 791.4, 288.6, -28, -6),
  k(16, 790.1, 294, 2, -6), k(20.5, 790.1, 311.5, 0, -6), k(21.6, 790.1, 313, 1, -8, 6.4), k(24.2, 790.1, 314, 4, -13, HIGH), k(33, 790.1, 316, 1, -13, HIGH),
  k(35.4, 790.4, 312.6, 30, -9, 6.6), k(37, 793.6, 312, 62, -6), k(40, 804.6, 311.8, 24, -6), k(TURN, 806.5, 311.6, 14, -6),
];
const PATH_1914: Key[] = [
  k(TURN, 806.5, 311.6, 14, -6), k(TURN + 6, 806.5, 311.6, 10, -7), k(TURN + 9, 806.4, 314, 24, -13),
  k(TURN + 14, 806.4, 326, 16, -11), k(TURN + 18.5, 806.4, 341, -10, -10), k(TURN + 21, 806.5, 346, -3, -9, 6.6), k(TURN + 23.6, 806.6, 349, 0, -14, HIGH), k(TURN + 34.5, 806.6, 355, 0, -14, HIGH),
];
/** Where the finished cars leave: they come towards the visitor, turn before him and go out through door D. */
const CUT = TURN + 34.5;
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

export class Tour {
  t = -1;
  private fired = 0;
  private gone = -1; // when the last car had left through the door
  private yaw = 0; private pitch = 0;
  private car: number | null = null;
  constructor(private readonly hand: TourHand) {}
  get running(): boolean { return this.t >= 0; }

  start(): void { this.t = 0; this.fired = 0; this.gone = -1; this.car = null; }
  stop(finished = false): void { if (!this.running) return; this.t = -1; this.hand.over(finished); }

  /** Moves on and says where the visitor is; null when the tour is over. `f` is the frame shown last. */
  advance(dt: number, f: StageFrame | null): Pose | null {
    if (!this.running) return null;
    this.t += dt;
    const H = this.hand, beats: [number, () => void][] = [
      [0, () => H.words("1913", "September. Each car is built where it stands.", 6)],
      [23, () => { H.trace(true); H.words("", "Ten minutes of the shift, drawn in light: the men go to the cars.", 9.5); }],
      [33.2, () => H.trace(false)],
      [TURN, () => H.turn("1914")],
      [TURN + 2.2, () => H.words("1914", "April. The car moves to the men.", 7)],
      [TURN + 23.8, () => { H.trace(true); H.words("", "Ten minutes now: the cars go to the men.", 9); }],
      [CUT, () => { H.dissolve(1.1); H.trace(false); }],
    ];
    while (this.fired < beats.length && this.t >= beats[this.fired][0]) beats[this.fired++][1]();
    if (this.t < TURN) return pose(along(PATH_1913, this.t));
    if (this.t < CUT) return pose(along(PATH_1914, this.t));
    return this.door(dt, f);
  }

  /** The eye follows the car that is being fetched, until it has gone. */
  private door(dt: number, f: StageFrame | null): Pose | null {
    const s = this.t - CUT, x = AT_DOOR.X * FT, z = wz(AT_DOOR.Y), cars = f?.cars ?? [];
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
    if ((this.gone >= 0 && this.t > this.gone + 3.5) || s > PATIENCE) { this.stop(true); return null; }
    return [x, AT_DOOR.Z * FT, z, this.yaw, this.pitch];
  }
}
