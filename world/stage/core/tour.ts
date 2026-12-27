// The guided walk of about a minute and a half through both years, for whoever would rather be shown round, for the video and
// for the critics: one motor and one car in each year. Its order and its places are fixed; what happens there is the
// simulation's. Before each view the plant runs on unseen until that work is really being done (skipTo), and a man who waits
// is shown waiting (D253). Places in plant feet, compass degrees (0 = plant north, 90 = east, towards the windows).

import type { CarPose, ManPose, StageFrame, Year } from "../contract";
import { STORY } from "./overlay";
import { B, HALL, KIT_AT, local, wz, ZONES } from "./plan";

const FT = 0.3048, RAD = Math.PI / 180;
interface Key { t: number; X: number; Y: number; Z: number; yaw: number; pitch: number }
type Pose = [x: number, y: number, z: number, yaw: number, pitch: number];
type P3 = [x: number, y: number, z: number];
/** A stand of 1913 whose gang is about to fetch its motor: place and way the car faces, and the seconds until the men set out. */
export interface Lift { x: number; z: number; heading: number; wait: number }
export interface TourHand {
  /** 0 the picture, 1 dark. */
  dim(amount: number): void;
  turn(y: Year): void;
  trace(on: boolean): void;
  /** Lets 1914 run on, unseen, until in so many seconds a motor comes down to a car (untilDrop below). */
  ready(seconds: number): void;
  /** Lets the year shown run on under the picture that is held, until `test` holds, but not longer than so many seconds of its time. */
  skipTo(test: (f: StageFrame) => boolean, limit: number): void;
  /** 1913: the next motor carried to a car beside the window aisle. */
  lift(): Lift | null;
  /** Runs the plant on in the dark until the next lift is `ahead` seconds away, give or take `near`; no longer than so many seconds of its time. */
  toLift(ahead: number, near: number, limit: number): void;
  words(big: string, small: string, seconds: number): void;
  over(finished: boolean): void;
}
const EYE = 5.45;
/** Height for looking over the heads of the men, under the soffit: only for the lines, and for the change that follows from the same place. */
const HIGH = 10.1;
const k = (t: number, X: number, Y: number, yaw: number, pitch: number, Z = EYE): Key => ({ t, X, Y, Z, yaw, pitch });

/** Seconds of the walk before the men of 1913 set out for the motor; they need 14 to have it over the frame (core/ops.ts CARRY). */
export const LEAD = 4;
/** Seconds after the opening state at which each year is first seen: in 1913 men set out for a motor LEAD seconds later, at a stand of the window row where no truck comes between; in 1914 the guided walk picks its own moment. */
export const OPENING: Record<Year, number> = { "1913": 1211.5, "1914": 63 };
/** Where the lines of both years are looked at and the year changes: over the lane between two chains, the motor hoists right ahead. No head is nearer than 2.5 m (test). */
const ABOVE = { X: 806.5, Y: 287 };
/** From the car whose motor is carried: ahead and to its left (m): at the edge of the window aisle beside the next car, and where the visitor has walked up to when the men lift; nobody stands between (searched in the live state, test). */
const BY_LIFT: [number, number] = [2.2, -4.2], NEARER: [number, number] = [2.7, -2.75], WALK_UP = 4;
/** Where the visitor stands for the motor hoist: in the lane between two chains, south-west of the drop. From the north the man who waits there stands before the motor, from the window side the tank does. Seconds after the key at which he comes down to it. */
const BY_DROP = { X: 804.6, Y: 271 }, DOWN = 5.6;
/** Seconds of its own clock, which stands for most of the change, before a motor starts across to its car; and seconds after the key until it sits, is unhooked and the hoist has gone back. */
const DROP = 3, SITS = 21;
/** Seconds for the picture to go dark, and to come back. */
const DARK = 0.45;
/** Two places on line 3 where the car visibly grows. The wheels from the west side; the radiator from beyond its slide, 2.6 to 3.3 m from the man who takes it off, at his side, so that
 *  his hands are not behind his shoulder (searched with rays from eye to hand over the whole of his work). */
const GROW = [{ op: 33, X: 784.6, Y: 423.6 }, { op: 38, X: 776.5, Y: 465.4 }] as const;
/** Where the finished cars leave: they come towards the visitor, turn before him and go out through door D. */
const AT_DOOR: Record<Year, { X: number; Y: number }> = { "1913": { X: 803, Y: 636 }, "1914": { X: 800, Y: 623 } };
/** Further north than this only cars that have left the line or the rows (m, world z); and the stretch where one is close enough to begin with. */
const READY = B.southZ - B.starterM - 1.5, CLOSE = [wz(593), wz(606)];
/** Longest wait for a car at the end (s). */
const PATIENCE = 45;

const smooth = (a: Key, b: Key, m0: number[], m1: number[], t: number): number[] => {
  const h = b.t - a.t, s = (t - a.t) / h, s2 = s * s, s3 = s2 * s, A = vec(a), C = vec(b);
  return A.map((v, i) => (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * h * m0[i] + (3 * s2 - 2 * s3) * C[i] + (s3 - s2) * h * m1[i]);
};
const ease = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };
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
    if (c.stage === "driven_off" || v < 0.002 || way <= 0 || Math.abs(c.x - ABOVE.X * FT) > 3) continue;
    const seconds = way / v;
    // of two at the same moment the one on the window side
    if (seconds >= least && (!best || seconds < best.seconds - 2 || (seconds < best.seconds + 2 && c.x > ABOVE.X * FT))) best = { car: c.id, seconds };
  }
  return best;
}

/** Cars on their way out, the last of them first: with that one no other comes into the last picture. */
const going = (f: StageFrame): CarPose[] => f.cars.filter((q) => q.stage === "driven_off" && q.z < READY + 2 && q.x < HALL.maxX - 0.9).sort((a, b) => b.z - a.z);
const atDoor = (f: StageFrame): boolean => { const c = going(f)[0]; return !!c && c.z < CLOSE[0] && c.z > CLOSE[1]; };
/** Middle of a finished car on its lane along the window wall: 1.9 m from the wall's face, some cm more or less (way.ts). */
const IN_LANE = 2.2;
/** 1913: they come along the window aisle from both ends, one behind the other. The one that goes out next, with nobody before it. */
const pushed = (f: StageFrame): CarPose | undefined => {
  const way = (q: CarPose) => (q.x > HALL.maxX - 0.6 ? Math.max(0, HALL.maxX + 4 - q.x) : 2 + Math.abs(q.z - HALL.door.z)), c = f.cars.filter((q) => q.stage === "driven_off" && q.x > HALL.maxX - IN_LANE && way(q) > 0).sort((a, b) => way(a) - way(b));
  return c[0] && way(c[0]) > 8 && way(c[0]) < 13 ? c[0] : undefined;
};

/** The man on the window-less side of line 3 takes the first wheel of the next car from its row: from there to the nut nobody else has the part. */
const fetches = (f: StageFrame): ManPose | undefined => f.men.find((m) => m.handling?.at === "fl" && Math.abs(m.x - B.lineX[2]) < 3.4 && m.x < B.lineX[2]);

/** The man who takes the radiator for the car on line 3 from its slide (fetch.ts): rack, way and seating follow one another. */
const radiates = (f: StageFrame): ManPose | undefined => f.men.find((m) => m.handling?.part === "radiator" && Math.abs(m.x - B.lineX[2]) < 3);

interface Shot {
  year: Year;
  /** Seconds; a view of the door ends when its car has gone. */
  secs: number;
  /** What must be going on before it is shown, and how long the plant may run on for it (s of its time). */
  need?: { test: (f: StageFrame) => boolean; limit: number };
  /** Goes on from the view before, without a cut. */
  on?: boolean;
  beats?: [number, (h: TourHand) => void][];
  pose(t: number, dt: number, f: StageFrame | null): Pose | null;
}

export class Tour {
  /** Seconds since the beginning, -1 when nobody is shown round. */
  t = -1;
  private at = 0; private s = 0; private fired = 0;
  private lift: Lift | null = null;
  private yaw = 0; private pitch = 0; private fresh = true;
  private car: number | null = null;
  private gone = -1; // when the car had left through the door
  private away = -1; // since when this view ends
  constructor(private readonly hand: TourHand) {}
  get running(): boolean { return this.t >= 0; }
  /** Which view, for tests and captures. */
  get shot(): number { return this.running ? this.at : -1; }

  start(): void {
    this.t = this.at = this.s = this.fired = 0; this.fresh = true; this.car = null; this.gone = this.away = -1; this.hand.dim(1);
    this.lift = this.hand.lift();
    if (!this.lift || this.lift.wait < LEAD - 1.5 || this.lift.wait > LEAD + 1) { // begun at another moment than the opening
      this.lift = null; this.hand.toLift(LEAD, 0.5, 900);
    }
  }
  stop(finished = false): void { if (!this.running) return; this.t = -1; this.hand.dim(0); this.hand.over(finished); }

  private readonly shots: Shot[] = [
    { // men carry a motor to the car
      year: "1913", secs: LEAD + 15.4,
      beats: [[0, (h) => h.words("1913", "September. Each car is built where it stands. The men bring it the motor.", 8)]],
      pose: (t) => {
        const l = (this.lift ??= this.hand.lift()); if (!l) return null;
        const go = ease((t - LEAD - WALK_UP) / 4), [x, z] = local(l.x, l.z, l.heading, BY_LIFT[0] + (NEARER[0] - BY_LIFT[0]) * go, BY_LIFT[1] + (NEARER[1] - BY_LIFT[1]) * go);
        const part: P3 = [...local(l.x, l.z, l.heading, KIT_AT.motor[0], KIT_AT.motor[1]), 0.6] as unknown as P3, seat: P3 = [...local(l.x, l.z, l.heading, 0.9, 0), 0.8] as unknown as P3;
        const e = Math.max(0, Math.min(1, (t - LEAD - 7) / 5)), at: P3 = [part[0] + (seat[0] - part[0]) * e, part[2] + (seat[2] - part[2]) * e, part[1] + (seat[1] - part[1]) * e];
        return this.towards(x, EYE * FT, z, at, 2);
      },
    },
    { year: "1913", secs: PATIENCE, need: { test: (f) => !!pushed(f), limit: 400 }, beats: [[0.8, (h) => h.words("", "Finished. Two men push it out.", 5)]], pose: (t, dt, f) => this.door(t, dt, f) },
    { // the ways of that hall, from over the men's heads
      year: "1913", secs: STORY["1913"].end + 2.6,
      beats: [[0, (h) => h.ready(DROP)], [1, (h) => { h.trace(true); h.words("", "Every man draws a line where he walks.", 6); }], [STORY["1913"].end + 1.6, (h) => h.trace(false)]],
      pose: (t) => this.above(t),
    },
    { // the same place, seven months later: the hall empties, the line is there, the cars, the men; then down among them, where a motor comes down to a car that goes on
      year: "1914", on: true, secs: SITS,
      beats: [[0, (h) => h.turn("1914")], [2.4, (h) => h.words("1914", "April. The car moves to the men. The motor waits for it.", 8)]],
      pose: (t, dt, f) => {
        const p = this.above(t + STORY["1913"].end + 2.6), c = t > 6 && f?.year === "1914" ? this.motor(f) : undefined, back = ease((t - DOWN + 0.4) / 3.4), e = ease((t - DOWN - 1.4) / 2.8); // over the heads first, then down
        const x = p[0] + (BY_DROP.X * FT - p[0]) * back, y = p[1] + (EYE * FT - p[1]) * e, z = p[2] + (wz(BY_DROP.Y) - p[2]) * back;
        if (!c) { this.yaw = p[3]; this.pitch = p[4]; this.fresh = false; return [x, y, z, this.yaw, this.pitch]; }
        return this.towards(x, y, z, [c.x, 1.15, c.z - 0.6], 1.1, dt);
      },
    },
    { // its lines: up again to the same place, looking the same way
      year: "1914", on: true, secs: STORY["1914"].end + 4.2,
      beats: [[2.4, (h) => { h.trace(true); h.words("", "The same place, for as long. Now it is the cars that go.", 6); }], [STORY["1914"].end + 3.2, (h) => h.trace(false)]],
      pose: (t, dt) => {
        const p = this.above(t), up = ease(t / 2.4), r = ease((t - 0.9) / 3), e = t < 1.5 ? 0 : 1 - Math.exp(-dt * 2.4); // up first, then round: a man waits just behind him
        this.yaw += Math.atan2(Math.sin(p[3] - this.yaw), Math.cos(p[3] - this.yaw)) * e; this.pitch += (p[4] - this.pitch) * e;
        return [BY_DROP.X * FT + (p[0] - BY_DROP.X * FT) * r, EYE * FT + (p[1] - EYE * FT) * up, wz(BY_DROP.Y) + (p[2] - wz(BY_DROP.Y)) * r, this.yaw, this.pitch];
      },
    },
    ...GROW.map((g, i): Shot => ({
      year: "1914", secs: i ? 7.6 : 10.6, need: { test: (f) => (i ? radiates(f)?.handling?.phase === "grip" : fetches(f)?.handling?.phase === "reach"), limit: 300 },
      beats: [[0.6, (h) => h.words("", i ? "A few steps on: the radiator." : "Further down the line: the wheels.", 4.5)]],
      pose: (_t, dt, f) => {
        if (!i) { // the look goes with the wheel: from the row to the hub
          const m = f && fetches(f), at = m?.target ?? [B.lineX[2] - 0.9, 0.6, ZONES[g.op].z];
          return this.towards(g.X * FT, EYE * FT, wz(g.Y), [at[0], 0.62, at[2]], 1.6, dt);
        }
        const m = f && radiates(f), c = f?.cars.find((q) => q.id === (this.car ??= m?.handling?.carId ?? null)); // on the part in his hands, then on it at the car
        return this.towards(g.X * FT, EYE * FT, wz(g.Y), m ? [m.x + 0.4 * Math.sin(m.heading), 0.95, m.z + 0.4 * Math.cos(m.heading)] : c ? [c.x + 0.3, 0.85, c.z - 1.25] : [B.lineX[2] - 1, 0.95, ZONES[g.op].z], 2, dt);
      },
    })),
    { year: "1914", secs: PATIENCE, need: { test: atDoor, limit: 300 }, beats: [[0.8, (h) => h.words("", "And drives off.", 4)]], pose: (t, dt, f) => this.door(t, dt, f) },
  ];

  /** Moves on and says where the visitor is; null when the tour is over. `f` is the frame shown last. */
  advance(dt: number, f: StageFrame | null): Pose | null {
    if (!this.running) return null;
    this.t += dt; this.s += dt;
    let q = this.shots[this.at];
    const next = this.shots[this.at + 1];
    if (this.away < 0 && (this.s >= q.secs || this.gone >= 0)) this.away = next?.on ? DARK : 0;
    if (this.away >= 0) { // the eye closes on a view that goes on, and opens on the next
      this.away += dt;
      if (this.away >= DARK) {
        if (!next) { this.stop(true); return null; }
        this.at++; q = next;
        this.s = this.fired = 0; this.car = null; this.gone = this.away = -1;
        if (!q.on) { this.fresh = true; this.hand.dim(1); if (q.need) this.hand.skipTo(q.need.test, q.need.limit); }
      } else this.hand.dim(ease(this.away / DARK));
    } else if (this.s < DARK + 0.1 && !q.on) this.hand.dim(1 - ease((this.s - 0.05) / DARK));
    while (q.beats && this.fired < q.beats.length && this.s >= q.beats[this.fired][0]) q.beats[this.fired++][1](this.hand);
    return q.pose(this.s, dt, f);
  }

  /** The place over the lane, for the lines of both years: the same slow glide. */
  private above(t: number): Pose { return pose(along([k(0, ABOVE.X, ABOVE.Y, 180, -16, HIGH), k(10, ABOVE.X, ABOVE.Y - 2, 180, -16, HIGH)], Math.max(0, t))); }
  /** The look follows a thing; the first time in a view it is there at once. */
  private towards(x: number, y: number, z: number, at: P3, quick: number, dt = 1 / 60): Pose {
    const yaw = Math.atan2(-(at[0] - x), -(at[2] - z)), pitch = Math.atan2(at[1] - y, Math.hypot(at[0] - x, at[2] - z)), e = this.fresh ? 1 : 1 - Math.exp(-dt * quick);
    this.yaw = this.fresh ? yaw : this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * e;
    this.pitch = this.fresh ? pitch : this.pitch + (pitch - this.pitch) * e;
    this.fresh = false;
    return [x, y, z, this.yaw, this.pitch];
  }
  /** The car under a hoist, on whichever of the two lines the plant brings one. */
  private motor(f: StageFrame): CarPose | undefined {
    const s = (z: number) => B.southZ - z, near = f.cars.filter((c) => c.stage !== "driven_off" && Math.abs(c.x - ABOVE.X * FT) < 3 && s(c.z) > ZONES[10].startM - 0.4 && s(c.z) < ZONES[10].endM);
    const c = near.find((q) => q.id === this.car) ?? near.sort((a, b) => a.z - b.z || b.x - a.x)[0];
    if (c) this.car = c.id;
    return c;
  }
  private atEdge(c: { x: number; z: number }, x: number, z: number): boolean {
    const dx = c.x - x, dz = c.z - z, fwd = -Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz, side = Math.cos(this.yaw) * dx - Math.sin(this.yaw) * dz;
    if (fwd < 0.5 || fwd > 25) return false;
    const at = Math.abs(side / fwd), half = 2 / fwd; // 0.98: the edge of a picture 16:9 at 58 degrees
    return at + half > 0.98 && at - half < 0.98;
  }
  /** The eye follows a finished car until it is out in the daylight, in both years. */
  private door(t: number, dt: number, f: StageFrame | null): Pose {
    const at = AT_DOOR[this.shots[this.at].year], x = at.X * FT, z = wz(at.Y), cars = f?.cars ?? [];
    let c = cars.find((q) => q.id === this.car);
    if (this.car === null && f && t > 0) { c = f.year === "1913" ? pushed(f) : going(f)[0]; if (c) this.car = c.id; }
    // 1913: the eye stays on the two men and their hands as long as they push along the aisle, then on the car
    const men = f?.year === "1913" && c ? f.men.filter((m) => m.handling?.part === "car" && m.handling.carId === c.id) : [], n = men.length, by = c && c.x < HALL.maxX - 1.5 && n === 2;
    const look: P3 = !c ? [B.lineX[0] - 1, 0.75, wz(590)] : by ? [(c.x + men[0].x + men[1].x) / 3, 0.9, (c.z + men[0].z + men[1].z) / 3] : [c.x, 0.75, c.z - (c.x < HALL.maxX - 1.5 ? 0.6 : 0)];
    if (by && t < 0.2) this.fresh = true; // there from the first picture on
    const p = this.towards(x, EYE * FT, z, look, 2.4, dt);
    if (this.car !== null && (!c || c.x > HALL.maxX + (f!.year === "1913" ? 4 : 5.5))) this.gone = this.t; // in 1913 they push it on along the wall
    if (this.car !== null && c && c.x > HALL.maxX + 3 && this.at === this.shots.length - 1 && cars.some((q) => q.id !== this.car && this.atEdge(q, x, z))) this.gone = this.t; // the last picture: no other car cut off by the frame
    return p;
  }
}
