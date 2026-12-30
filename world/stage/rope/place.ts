// The rope trial of summer 1913: where everything is at second s. Pure functions of s, no three.js, so that the test reads the same numbers as the picture.
// Known (S001 p. 136, quoted in docs/research/chassis_open.md): rope and windlass, a car on the floor, the assemblers travelled with it. Everything else here is imagined or an estimate: D550 to D553.
import type { CarPose, ManPose, StageFrame } from "../contract";
import { local } from "../core/plan";
import { PUSH } from "../handling";

export type V3 = [number, number, number];
/** Length of the scene as it is composed (s); afterwards everything goes on for REST seconds. */
export const SECONDS = 9.5, REST = 3;
/** So long before second 0 the men are already on their way: each picture of theirs follows from the one before (s). */
export const WARM = 3;
/** Pace of the pull (m/s). "Slowly" is all that is known; estimate (D551). */
export const PACE = 0.36;
/** Line of the rope and of the middle of the car (world x, m): between the window wall and the middle columns, where the morning sun reaches the floor. Imagined. */
export const LINE = 246.35;
/** The car goes north. */
export const NORTH = Math.PI;
/** Middle of the car at second 0, and the shaft of the drum (world z, m). */
export const START = -101.1, DRUM = -108.0;
/** Front axle before the middle of the car; height of the rope: it goes level from the middle of the axle beam to the underside of the drum. */
export const AXLE = 1.27, ROPE_Y = 0.345, ROPE_R = 0.0125;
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
export interface Walker { id: string; left: number; ahead: number; turn: number; does: "steer" | "walk" | "bring"; hold?: Hold }
export const WALKERS: Walker[] = [
  { id: "w101", left: PUSH[0].x, ahead: PUSH[0].z, turn: PUSH[0].turn, does: "steer" },
  { id: "w52", left: 0.82, ahead: 0.42, turn: -0.12, does: "walk", hold: { side: "R", p: [0.36, 1.173, 0.559], out: [-0.1, -0.99, 0.05], fingers: [-0.85, 0.1, 0.5] } },
  { id: "w14", left: -0.82, ahead: 0.4, turn: 0.12, does: "walk", hold: { side: "L", p: [-0.36, 1.173, 0.559], out: [0.1, -0.99, 0.05], fingers: [0.85, 0.1, 0.5] } },
  { id: "w27", left: -0.8, ahead: -0.33, turn: 0.1, does: "walk", hold: { side: "L", p: [-0.31, 0.957, -0.23], out: [0.1, -0.99, 0], fingers: [0.8, 0.05, 0.6] } },
  { id: "w33", left: 0.5, ahead: -2.15, turn: 0, does: "walk" },
  { id: "w71", left: 1.62, ahead: -0.8, turn: 0, does: "bring" },
];
export const CRANKER = "w46";
/** What sits on the car: a bare chassis on its wheels. */
export const FITTED = ["motor", "dash", "tank"];

const still = { trucks: [], piles: [], chains: [], events: [], finished: 0, paused: false, speed: 1, year: "1913", bare: true } as const;
/** The picture of the plant that the modules of the hall are given: this car and these men, nothing else. */
export function frameAt(s: number, dt: number): StageFrame {
  const z = carZ(s), car: CarPose = { id: 1, x: LINE, y: 0, z, heading: NORTH, stage: "wheels", rolled: way(dt), fitted: FITTED };
  const men: ManPose[] = WALKERS.map((w) => {
    const [x, mz] = local(LINE, z, NORTH, w.ahead, w.left), ahead = [1, 2, 3].map((k): [number, number] => [x, mz - k]);
    const base = { id: w.id, x, y: 0, z: mz, heading: NORTH + w.turn, reach: "waist", op: null, progress: -1, speed: PACE, way: ahead, target: null, carrying: null } as const;
    if (w.does === "steer") return { ...base, action: "push_truck", op: "chassis.A.op05.work", handling: { part: "car", at: "", slot: 0, crew: 1, phase: "move", u: 0.5, ms: 20000, carId: 1 } };
    if (w.does === "bring") return { ...base, action: "carry", op: "chassis.A.op04.work", carrying: "radiator" };
    return { ...base, action: "walk" };
  });
  const c = crankAt(s);
  men.push({ id: CRANKER, x: c.man[0], y: 0, z: c.man[1], heading: 0, action: "push_truck", reach: "waist", op: null, progress: -1, speed: 0, target: null, carrying: null });
  return { ...still, t: 600000 + s * 1000, dt, men, cars: [car] };
}
/** Middle of the crank's grip in the world, its angle, and where the man at it stands. */
export function crankAt(s: number): { grip: V3; turn: number; man: [number, number] } {
  const a = crankTurn(s), y = SHAFT + CRANK.up, z = DRUM - CRANK.back;
  return { turn: a, grip: [LINE + CRANK.side + CRANK.grip / 2, y + CRANK.arm * Math.cos(a), z + CRANK.arm * Math.sin(a)], man: [LINE + CRANK.side + CRANK.grip / 2, z - 0.62] };
}
