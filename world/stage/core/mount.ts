// The visitor stays with his car (D292). In both years he stands over the rear end of its frame and looks forward along it: in 1914 the chain carries him with the car, and the men and racks come to him one after
// another; in 1913 the same picture stands still, and the men come and go. The place is reckoned from the car alone, in every picture anew: nothing leads from place to place, so there is nothing to fly through and no
// car to be lost. He leans a little forward or steps back for two of the parts, bends down where the line of 1914 goes under something, and his eyes follow the hands a little way. Chosen from pictures of all jobs of
// both years from seven places; every figure: staging, estimate.

import type { StageFrame, WalkBlocker } from "../contract";
import type { Need } from "./need";
import { B, COLUMN_HALF, COLUMN_X, COLUMN_Z, HALL, local, SLIDE_FOOT, START, toLocal, ZONES } from "./plan";
import type { Pose } from "./ride";

export type P2 = readonly [x: number, z: number];
export type P3 = readonly [x: number, y: number, z: number];
export const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Yaw and pitch from an eye to a point. */
export const towards = (x: number, y: number, z: number, at: P3): [number, number] => [Math.atan2(-(at[0] - x), -(at[2] - z)), Math.atan2(at[1] - y, Math.hypot(at[0] - x, at[2] - z))];
const ease = (q: number): number => { const v = Math.max(0, Math.min(1, q)); return v * v * (3 - 2 * v); };

/** Of the car: ahead, to the left, height of the eye; and the point he looks at: ahead, to the left, height (m). */
export type Place = readonly [number, number, number, number, number, number];
/** The same for both years. */
export const PLACE: Readonly<Record<"base" | "wheels" | "radiator" | "out", Place>> = {
  base: [-1.6, 0, 2.25, 1.2, 0, 0.8], /** a step back: the rear wheels and the muffler go on below him */ wheels: [-2.9, 0, 2.3, -0.3, 0, 0.6], /** he leans over tank and dash */ radiator: [-0.9, -0.35, 2.4, 1.5, 0, 1.0], /** behind the men who push it, or behind its driver */ out: [-3.4, 0, 2.35, -0.2, 0, 0.7],
};
const placeOf = (n: Need): Place => PLACE[n.part === "wheels" || (n.part === "muffler" && n.going) ? "wheels" : n.part === "radiator" && (n.going || (n.soon !== null && n.soon < SOON)) ? "radiator" : n.part === "out" && n.out !== "line" && n.out !== "waits" ? "out" : "base"];
/** So long before the hands (s of the plant) he leans forward for the radiator; how soon he is at another of these places, and his eyes at the hands (s of his own time). */
const SOON = 14, SHIFT = 1.1, EYES = 0.9;
/** Of the way from the middle of the picture to the hands his eyes go so much, and not farther than so far (m); hands farther than this from the car are not followed. */
const TURN = 0.4, MOST = 0.5, REACH = 2.4;

/** 1914: where the line goes under a platform, and under the hood over the starter: world z of the middle; how far before it he bends, so that he looks in under it and not at its boards; and how far behind it he stands up again (m). Sizes: cars/plant.py `bridge` (78 in wide, beams from 73.5 in), `hood` (54 in long, frame at 80 in). */
const UNDER: readonly (readonly [z: number, before: number, after: number])[] = [...[8, 18, 38].map((op) => [B.southZ - (ZONES[op].mid + 0.5 - SLIDE_FOOT), 2.3, 1.1] as const), [B.southZ - ZONES[44].mid + 0.35, 3.2, 0.85]];
/** Height of his eye there (m), and in how many metres he bends and rises. */
const LOW = 1.68, COMES = 1.1, SLOPE = 0.45;
/** How far he is bent at this place of the line, 0 to 1. A function of the place alone, so that he is never late, however fast time runs. */
export const bent = (year: string, x: number, z: number): number => (year !== "1914" || x > HALL.maxX - 3 ? 0 : Math.max(...UNDER.map(([m, b, a]) => 1 - ease(z > m ? (z - m - b) / COMES : (m - z - a) / SLOPE))));

/** 1913: a car can stand with its rear end beside a column; while he waits behind it for the men who push it he stands so far to the other side (m). Estimate. */
const ASIDE = 0.9;
const aside = (n: Need, a: number): number => { const [x, z] = local(n.x, n.z, n.heading, a, 0); for (const X of COLUMN_X) for (const Z of COLUMN_Z) if (Math.hypot(X - x, Z - z) < COLUMN_HALF + 1.1) return toLocal(n.x, n.z, n.heading, X, Z)[1] > 0 ? -ASIDE : ASIDE; return 0; };

export class Mount {
  private at: number[] | null = null; private eyes: [number, number] = [0, 0]; private unit = -1;
  /** Where he is and looks; `dt`: his own time; 0 or another car: he is there at once. */
  pose(n: Need, dt: number, rate: number, f: StageFrame): Pose {
    const to = [...placeOf(n)], fresh = !this.at || this.unit !== n.unit, k = fresh ? 1 : 1 - Math.exp(-dt / SHIFT); this.unit = n.unit; if (n.out === "comes" || n.out === "hands") to[1] = aside(n, to[0]);
    this.at = to.map((v, i) => (this.at && !fresh ? this.at[i] + (v - this.at[i]) * k : v));
    const hands = n.place === "hands" && n.part !== "out" && rate < 4 ? toLocal(n.x, n.z, n.heading, n.at[0], n.at[2]) : null, [a, l, y, ta, tl, ty] = this.at, turn = hands && Math.hypot(...hands) < REACH ? [hands[0] - ta, hands[1] - tl].map((v) => Math.max(-MOST, Math.min(MOST, v * TURN))) : [0, 0], q = fresh ? 1 : 1 - Math.exp(-dt / EYES);
    this.eyes = [this.eyes[0] + (turn[0] - this.eyes[0]) * q, this.eyes[1] + (turn[1] - this.eyes[1]) * q];
    const [x, z] = local(n.x, n.z, n.heading, a, l), [px, pz] = local(n.x, n.z, n.heading, ta + this.eyes[0], tl + this.eyes[1]), up = n.y + y + (LOW - n.y - y) * bent(f.year, x, z); return [x, up, z, ...towards(x, up, z, [px, n.y + ty, pz])];
  }
}

/** From the car down to the floor beside it, when he wants to walk himself; or, at the end, out of the way and on foot to a place from which he looks after it. */
export class Down {
  private t = 0; private yaw: number; private pitch: number;
  private after: P3 | null = null;
  /** `stays`: there he stands and his eyes stay on the car, until he walks. */
  constructor(private readonly from: Pose, private readonly to: P2, private readonly secs: number, readonly stays = false) { [, , , this.yaw, this.pitch] = from; }
  get done(): boolean { return !this.stays && this.t >= this.secs; }
  advance(dt: number, car: P3 | null): Pose {
    this.t = Math.min(this.secs, this.t + dt); const e = ease(this.t / this.secs), x = this.from[0] + (this.to[0] - this.from[0]) * e, z = this.from[2] + (this.to[1] - this.from[2]) * e, y = this.from[1] + (START.eye - this.from[1]) * ease(this.t / Math.min(this.secs, 1.4));
    if (this.stays) this.after = car ?? this.after; const after = this.after; if (after) { const [w, p] = towards(x, y, z, after), k = 1 - Math.exp(-dt * 2.2); this.yaw += near(w - this.yaw) * k; this.pitch += (p - this.pitch) * k; } else this.pitch += (-0.15 - this.pitch) * (1 - Math.exp(-dt * 4)); return [x, y, z, this.yaw, this.pitch];
  }
}
/** Free floor beside the car, for him to step down to: nobody there, nothing in the way. */
export function beside(n: Need, from: Pose, men: readonly { x: number; z: number }[], blockers: readonly WalkBlocker[]): P2 {
  const R = 0.32, free = (x: number, z: number): boolean => !blockers.some((b) => x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R) && (x < HALL.maxX - 0.6 ? x > HALL.minX + 0.6 : x > HALL.maxX + 0.6); let best: P2 = [from[0], from[2]], least = Infinity;
  for (const a of [-1.9, -2.6, -1.2, -3.3, -0.5]) for (const l of [1.25, -1.25, 1.7, -1.7, 2.2, -2.2]) { const p = local(n.x, n.z, n.heading, a, l); if (!free(...p)) continue; const c = Math.hypot(p[0] - from[0], p[1] - from[2]) + men.reduce((q, m) => q + 3 * Math.max(0, 0.8 - Math.hypot(m.x - p[0], m.z - p[1])), 0); if (c < least) { least = c; best = p; } }
  return best;
}
