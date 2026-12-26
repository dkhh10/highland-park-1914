// How well the visitor sees his car from where he stands (F127): what share of it is hidden by men, other cars, trucks, columns and the timber of 1914, whether somebody
// stands right before his eyes, and how far it is from the middle of the picture. Pure geometry on the frame, no picture is read; every size is an estimate.
import type { StageFrame, Year } from "../contract";
import { Supply } from "../cars/supply";
import type { P2, P3 } from "./journey";
import { COLUMN_HALF, COLUMN_X, COLUMN_Z, local, SLIDE_FOOT } from "./plan";

/** Something upright on a rectangle of floor, as high as `top` (m). */
export interface Block { x0: number; x1: number; z0: number; z1: number; top: number }
const FIXED = Supply.fixed();
/** Posts of the three platforms of 1914, a pair 0.86 m either side of the middle (cars/supply.ts, cars/plant.py bridge_post). */
export const POSTS: readonly P2[] = FIXED.filter(([id]) => id === "bridge_post").flatMap(([, m]) => [-0.86, 0.86].map((d): P2 => [m.elements[12], m.elements[14] + d]));
/** The slides of 1914 run from the platform down to the table, their timber on both sides. */
const SLIDES: readonly Block[] = FIXED.filter(([id]) => id === "slide" || id === "skid").map(([, m]) => ({ x0: m.elements[12] - 0.55, x1: m.elements[12] + 0.55, z0: m.elements[14] - 0.2, z1: m.elements[14] + SLIDE_FOOT, top: 2.3 }));
const COLUMNS: readonly Block[] = COLUMN_X.flatMap((x) => COLUMN_Z.map((z): Block => ({ x0: x - COLUMN_HALF, x1: x + COLUMN_HALF, z0: z - COLUMN_HALF, z1: z + COLUMN_HALF, top: 9 })));
export const TIMBER: Record<Year, readonly Block[]> = { "1913": COLUMNS, "1914": [...COLUMNS, ...SLIDES, ...POSTS.map(([x, z]): Block => ({ x0: x - 0.11, x1: x + 0.11, z0: z - 0.11, z1: z + 0.11, top: 2.3 }))] };
/** Half a man's width; how high he is, and at low work; how near to the eye he stands right before it (m), and within which angle of the way to the car. */
const MAN = 0.25, TALL = 1.74, BENT = 1.15, FACE = 1.35, WIDE = 0.6;
/** Points of a car that he should see: ahead, to the left, up (m). */
const POINTS: readonly P3[] = [-1.25, -0.45, 0.4, 1.25].flatMap((a): P3[] => [[a, 0.3, 0.5], [a, -0.3, 0.8]]);

const crosses = (b: Block, e: P3, p: P3): boolean => {
  let t0 = 0, t1 = 1; const dx = p[0] - e[0], dz = p[2] - e[2];
  for (const [o, d, lo, hi] of [[e[0], dx, b.x0, b.x1], [e[2], dz, b.z0, b.z1]] as const) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; } const a = (lo - o) / d, c = (hi - o) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
  return t0 < t1 && Math.min(e[1] + (p[1] - e[1]) * t0, e[1] + (p[1] - e[1]) * t1) < b.top;
};
export interface Sight { /** Share of the car that is hidden, 0 to 1. */ hidden: number; /** Somebody stands right before his eyes. */ face: boolean; /** Angle between the middle of the picture and the car (rad), and how far away it is (m). */ off: number; far: number }
type Thing = { x: number; y: number; z: number; heading: number };
/** `yaw`: where he looks; absent: at the car. Men with their hands on the car hide it like others when they stand near the eye, else they are what there is to see. */
export function sight(eye: P3, car: Thing, id: number, f: Pick<StageFrame, "year" | "men" | "cars" | "trucks">, yaw?: number): Sight {
  const dx = car.x - eye[0], dz = car.z - eye[2], far = Math.hypot(dx, dz), reach = far + 2;
  const things: Block[] = TIMBER[f.year].filter((b) => Math.abs((b.x0 + b.x1) / 2 - eye[0]) < reach && Math.abs((b.z0 + b.z1) / 2 - eye[2]) < reach + 2);
  for (const c of f.cars) if (c.id !== id && Math.hypot(c.x - eye[0], c.z - eye[2]) < reach) { const s = Math.abs(Math.sin(c.heading)) > 0.7, a = 1.5, l = 0.45; things.push({ x0: c.x - (s ? a : l), x1: c.x + (s ? a : l), z0: c.z - (s ? l : a), z1: c.z + (s ? l : a), top: c.y + 1.02 }); }
  for (const c of f.trucks) if (Math.hypot(c.x - eye[0], c.z - eye[2]) < reach) things.push({ x0: c.x - 0.5, x1: c.x + 0.5, z0: c.z - 0.8, z1: c.z + 0.8, top: c.load ? 1.2 : 0.5 });
  let face = false;
  for (const m of f.men) {
    const mx = m.x - eye[0], mz = m.z - eye[2], D = Math.hypot(mx, mz); if (D > reach) continue;
    const near = D < FACE; if (near && D < far && Math.acos(Math.max(-1, Math.min(1, (mx * dx + mz * dz) / Math.max(1e-6, D * far)))) < WIDE) face = true;
    if (!near && (m.action === "work" || m.action === "push_truck" || m.handling) && Math.hypot(m.x - car.x, m.z - car.z) < 2.3) continue;
    const top = m.y + (m.posture === "kneel" || m.posture === "bend_low" ? BENT : TALL); things.push({ x0: m.x - MAN, x1: m.x + MAN, z0: m.z - MAN, z1: m.z + MAN, top });
  }
  let n = 0; for (const [a, l, h] of POINTS) { const [x, z] = local(car.x, car.z, car.heading, a, l), p: P3 = [x, car.y + h, z]; if (things.some((b) => crosses(b, eye, p))) n++; }
  const w = Math.atan2(-dx, -dz), off = yaw === undefined ? 0 : Math.abs(Math.atan2(Math.sin(w - yaw), Math.cos(w - yaw)));
  return { hidden: n / POINTS.length, face, off, far };
}
/** Is the car plain to see, large and not at the edge? */
export const plain = (s: Sight): boolean => !s.face && s.hidden <= 0.38 && s.off < 0.52 && s.far < 6.8;
