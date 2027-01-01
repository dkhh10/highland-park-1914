// The rope trial of summer 1913: where everything is at second s. Pure functions of s, no three.js, so that the test reads the same numbers as the picture.
// Known (S001 p. 136, quoted in docs/research/chassis_open.md): rope and windlass, a car on the floor, the assemblers travelled with it. Everything else here is imagined or an estimate: D550 to D553.
import type { CarPose, ManPose, StageFrame } from "../contract";
import { local } from "../core/plan";
import { atCar, type FetchPart } from "../fetch";
import { PUSH } from "../handling";

export type V3 = [number, number, number];
/** Length of the scene as it is composed (s); afterwards everything goes on for REST seconds. */
export const SECONDS = 7, REST = 3;
/** So long before second 0 the men are already on their way: each picture of theirs follows from the one before (s). */
export const WARM = 3;
/** Pace of the pull (m/s). "Slowly" is all that is known; estimate (D551). */
export const PACE = 0.28;
/** Line of the rope and of the middle of the car (world x, m): between the window wall and the middle columns, where the morning sun reaches the floor. Imagined. */
export const LINE = 246.35;
/** The car goes north. */
export const NORTH = Math.PI;
/** Middle of the car at second 0, and the shaft of the drum (world z, m). */
export const START = -102.8, DRUM = -108.0;
/** Front axle before the middle of the car; height of the rope: it goes level from the middle of the axle beam to the underside of the drum. */
export const AXLE = 1.27, ROPE_Y = 0.345, ROPE_R = 0.018;
/** Drum: radius to the middle of the rope on it, height of its shaft. */
export const BARREL = 0.125, WOUND = BARREL + ROPE_R, SHAFT = ROPE_Y + WOUND;
/** The crank: its shaft above that of the drum and nearer to the man, teeth of wheel and pinion, length of the arm (m). */
export const CRANK = { up: 0.4, back: 0.1, wheel: 44, pinion: 22, arm: 0.26, side: 0.52, grip: 0.36 } as const;

export const way = (s: number): number => PACE * s;
export const carZ = (s: number): number => START - way(s);
/** Angle of the drum (rad); the rope comes in below and goes up behind. */
export const drumTurn = (s: number): number => way(s) / WOUND;
export const crankTurn = (s: number): number => (-drumTurn(s) * CRANK.wheel) / CRANK.pinion;

/** A hold on the car in its own frame (left, up, ahead; m): under the middle of the palm, and the ways palm and fingers point. */
export interface Hold { side: "L" | "R"; p: V3; out: V3; fingers: V3 }
/** Men who travel with the car: left of it and ahead of its middle (m), turned towards it. Looks go with the number. Who does what is imagined; that they travelled with it and worked at it is not (S001 p. 136). */
export interface Walker { id: string; left: number; ahead: number; turn: number; does: "steer" | "walk" | "fit"; hold?: Hold; fit?: Fit }
/** A part that he has taken from the stock beside the way (`from`: world x, z) and puts on while the car goes on: he is at the car at `at`, lets go at `off` (s). */
export interface Fit { part: FetchPart; from: readonly [x: number, z: number]; sets: number; at: number; home: number; off: number; /** He stands so much farther off than at the line of 1914 (m). */ clear: number }
export const WALKERS: Walker[] = [
  { id: "w101", left: PUSH[0].x, ahead: PUSH[0].z, turn: PUSH[0].turn, does: "steer" },
  { id: "w14", left: -0.98, ahead: 0.62, turn: 0.12, does: "walk", hold: { side: "L", p: [-0.36, 1.173, 0.559], out: [0.1, -0.99, 0.05], fingers: [0.85, 0.1, 0.5] } },
  { id: "w27", left: 0, ahead: 0, turn: 0, does: "fit", fit: { part: "tank", from: [248.0, -103.6], sets: -3, at: 0.9, home: 3.3, off: 3.8, clear: 0.06 } },
  { id: "w71", left: 0, ahead: 0, turn: 0, does: "fit", fit: { part: "radiator", from: [248.05, -106.5], sets: 0.1, at: 3.1, home: 5.52, off: 6, clear: -0.02 } },
  { id: "w33", left: -0.45, ahead: -2.3, turn: 0, does: "walk" },
  { id: "w52", left: 0.5, ahead: -2.7, turn: 0, does: "walk" },
];
export const CRANKER = "w46";
/** What sits on the car when the picture begins; the rest comes from the men's hands. */
export const FITTED = ["motor", "dash"];
/** Stock beside the way, on the side of the windows: "components being piled at suitable locations" (S001 p. 136, of October; of this trial only that parts were taken from places along the way). Where and how much: imagined. */
export const STOCK = [{ id: "dock.rope.tank", x: 248.45, y: 0, z: -103.6, heading: NORTH, part: "tank", count: 12, capacity: 24 }, { id: "dock.rope.radiator", x: 248.85, y: 0, z: -106.7, heading: NORTH, part: "radiator", count: 7, capacity: 8 }];
const ease = (u: number): number => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); }, turnTo = (a: number, b: number, k: number): number => a + (b - a - 2 * Math.PI * Math.round((b - a) / (2 * Math.PI))) * k;
/** The man with a part at second s: from the stock to his place at the car, and then with the car. */
function fitter(w: Walker, s: number, car: CarPose): ManPose {
  const f = w.fit!, there = (q: number) => { const t = atCar(f.part, { x: LINE, z: carZ(q), heading: NORTH }, -1); return { ...t, x: t.x + f.clear }; }, go = (q: number): [number, number, number] => { const t = there(Math.max(q, f.sets)), k = ease((q - f.sets) / (f.at - f.sets)); return [f.from[0] + (t.x - f.from[0]) * k, f.from[1] + (t.z - f.from[1]) * k, t.heading]; };
  const [x, z, to] = go(s), [x1, z1] = go(s + 0.1), v = Math.hypot(x1 - x, z1 - z) / 0.1, walk = Math.atan2(x1 - x, z1 - z), phase = s < f.at ? "move" : s < f.home ? "seat" : s < f.off ? "release" : null;
  const heading = s < f.at ? turnTo(walk, to, ease((s - f.at + 1.4) / 1.4)) : turnTo(to, NORTH, ease((s - f.off) / 0.7)), base = { id: w.id, x, y: 0, z, heading, reach: "waist", progress: -1, speed: v, way: [1, 2, 3].map((k): [number, number] => { const q = go(s + k * 0.8); return [q[0], q[1]]; }), target: null, carrying: null } as const;
  if (!phase) return { ...base, op: null, action: "walk" }; const [a, b] = phase === "move" ? [f.sets, f.at] : phase === "seat" ? [f.at, f.home] : [f.home, f.off];
  return { ...base, op: `chassis.B.${f.part}.work`, action: phase === "move" ? "carry" : "work", handling: { part: f.part, at: "r", slot: 0, crew: 1, phase, u: Math.min(1, Math.max(0, (s - a) / (b - a))), ms: (b - a) * 1000, carId: car.id } };
}

const still = { trucks: [], piles: [], chains: [], events: [], finished: 0, paused: false, speed: 1, year: "1913", bare: true } as const;
/** The picture of the plant that the modules of the hall are given: this car and these men, nothing else. */
export function frameAt(s: number, dt: number): StageFrame {
  const z = carZ(s), car: CarPose = { id: 1, x: LINE, y: 0, z, heading: NORTH, stage: "wheels", rolled: way(dt), fitted: [...FITTED, ...WALKERS.flatMap((w) => (w.fit && s >= w.fit.home ? [w.fit.part] : []))] };
  const men: ManPose[] = WALKERS.map((w) => {
    if (w.fit) return fitter(w, s, car);
    const [x, mz] = local(LINE, z, NORTH, w.ahead, w.left), ahead = [1, 2, 3].map((k): [number, number] => [x, mz - k]);
    const base = { id: w.id, x, y: 0, z: mz, heading: NORTH + w.turn, reach: "waist", op: null, progress: -1, speed: PACE, way: ahead, target: null, carrying: null } as const;
    if (w.does === "steer") return { ...base, action: "push_truck", op: "chassis.A.op05.work", handling: { part: "car", at: "", slot: 0, crew: 1, phase: "move", u: 0.5, ms: 20000, carId: 1 } };
    return { ...base, action: "walk" };
  });
  const c = crankAt(s);
  men.push({ id: CRANKER, x: c.man[0], y: 0, z: c.man[1], heading: 0, action: "push_truck", reach: "waist", op: null, progress: -1, speed: 0, target: null, carrying: null });
  return { ...still, t: 600000 + s * 1000, dt, men, cars: [car], piles: STOCK };
}
/** Middle of the crank's grip in the world, its angle, and where the man at it stands. */
export function crankAt(s: number): { grip: V3; turn: number; man: [number, number] } {
  const a = crankTurn(s), y = SHAFT + CRANK.up, z = DRUM - CRANK.back;
  return { turn: a, grip: [LINE + CRANK.side + CRANK.grip / 2, y + CRANK.arm * Math.cos(a), z + CRANK.arm * Math.sin(a)], man: [LINE + CRANK.side + CRANK.grip / 2, z - 0.62] };
}
