// Heavy parts of 1913 that several men carry as one group (D259): front axle, rear axle, frame, motor. From the floor beside the car to their
// place on it, without a machine: S001 pp.135-136 (everything was brought to the standing car and put on by hand). Who holds what, the way and
// every figure here: estimate. The place of the part is a pure function of the car, the phase and `u`, never of a single man, so all men of a
// group see the same part. Core takes the men's places from crewSpot(), men and cars take part and palms from holding() in handling.ts.
import * as THREE from "three/webgpu";
import type { CarPose, Handling } from "./contract";
import { COLUMN_HALF, COLUMN_X, COLUMN_Z, KIT_AT } from "./core/plan";
import type { Grip, Held, Palm, Spot } from "./handling";

type V3 = [number, number, number];
export type CrewPart = "front_axle" | "rear_axle" | "frame" | "motor";
interface Hand { /** His place when the part is over its own, car's frame: ahead, left; and the way he faces (ahead, left). */ at: [number, number]; face: [number, number]; left: Grip; right: Grip; /** Helps to set it down only; he waits at the car. */ ready?: true }
interface Crewed {
  /** Point of the part it turns about, in the car's frame; where that point lies on the floor beside the car, from its place on the car: left, up, ahead (m); turn there (rad). */
  mid: V3; kit: V3; turn: number;
  /** How far above its place on the car it is carried (m): clear of what the car already has, and the hands at the hips. */
  up: number; kg: number; men: Hand[];
}
const under = (x: number, y: number, z: number, fingers: V3, thick = 0, out: V3 = [0, 1, 0]): Grip => ({ p: [x, y, z], out, fingers, thick });
/** Rear cross member of the frame from below and behind, the fingers under it. */
const rear = (x: number, y: number): Grip => ({ p: [x, y, -1.341], out: [0, 0.7071, 0.7071], fingers: [0, -0.7071, 0.7071], thick: 0 });
const BACK: V3 = [0, 0, -1], AHEAD: V3 = [0, 0, 1];
export const CREWED: Record<CrewPart, Crewed> = {
  front_axle: { mid: [0, 0.38, 0.94], kit: [1.1501, -0.3079, 0.2106], turn: 0.1047, up: 0.62, kg: 32, men: [
    { at: [1.61, 0], face: [-1, 0], left: under(-0.18, 0.321, 1.27, BACK, 0.044), right: under(0.18, 0.321, 1.27, BACK, 0.044) }] },
  rear_axle: { mid: [0, 0.4, -0.62], kit: [1.1618, -0.2523, -1.4326], turn: -0.0698, up: 0.6, kg: 60, men: [
    // both stand behind it: the tall horse for the rear end of the frame stands before it
    { at: [-1.61, 0.45], face: [1, 0], left: under(0.56, 0.348, -1.27, AHEAD, 0.066), right: under(0.32, 0.346, -1.27, AHEAD, 0.066) },
    { at: [-1.61, -0.45], face: [1, 0], left: under(-0.32, 0.346, -1.27, AHEAD, 0.066), right: under(-0.56, 0.348, -1.27, AHEAD, 0.066) }] },
  frame: { mid: [0, 0.63, -0.02], kit: [1.4993, -0.4069, -0.129], turn: 0.0125, up: 0.3, kg: 45, men: [
    { at: [1.68, 0], face: [-1, 0], left: under(-0.15, 0.521, 1.3, BACK), right: under(0.15, 0.521, 1.3, BACK) },
    { at: [-1.7, 0.28], face: [1, 0], left: rear(0.41, 0.629), right: rear(0.14, 0.737) },
    { at: [-1.7, -0.28], face: [1, 0], left: rear(-0.14, 0.737), right: rear(-0.41, 0.629) }] },
  motor: { mid: [0, 0.6, 0.78], kit: [1.4304, -0.1727, 0.2391], turn: 0.0873, up: 0.47, kg: 190, men: [
    // two at its left: under the lower edge of the crank case, and under the flywheel and the end of the gear case; one at the front with both hands under it. On the car there is room for the
    // two between the near front wheel (from 0.87 m ahead of the car's middle, 0.63 to 0.8 m out) and the running-board bracket (0.04 to 0.09 m ahead, knee-high, out to 0.8 m): the one behind
    // stands with a leg on either side of the bracket. Each has his two holds before his chest, a hand's breadth to either side: further to one side, an arm went across his body and disappeared
    // in his jacket, up to half of it (F96). The man who guides it stands behind the other front wheel. All estimates
    { at: [0.57, 0.59], face: [0.14, -1], left: under(0.1, 0.45, 0.75, [-0.8, -0.6, 0], 0, [-0.6, 0.8, 0]), right: under(0.1, 0.45, 0.57, [-0.8, -0.6, 0], 0, [-0.6, 0.8, 0]) },
    { at: [1.7, 0], face: [-1, 0], left: under(-0.05, 0.467, 1.21, BACK), right: under(0.05, 0.467, 1.21, BACK) },
    { at: [0.07, 0.63], face: [0.22, -1], left: under(0.11, 0.41, 0.28, [-0.8, -0.6, 0], 0, [-0.6, 0.8, 0]), right: under(0.05, 0.469, 0.115, [-0.8, -0.6, 0], 0, [-0.6, 0.8, 0]) },
    { at: [0.66, -0.62], face: [0, 1], left: under(-0.05, 0.853, 0.59, [1, 0, 0], 0, [0, -1, 0]), right: under(-0.05, 0.868, 0.8, [1, 0, 0], 0, [0, -1, 0]), ready: true }] },
};
export const isCrewed = (part: string | undefined): part is CrewPart => part !== undefined && part in CREWED;
/** Seconds of the phases, shrunk together when the operation is short; `move` is the way, u = the share of it that is done. Estimates; `reach` is what going down into the crouch takes without falling (F73). */
export const CREW_STEPS = { reach: 1, grip: 0.4, lift: 1.6, seat: 1.6, release: 0.5 } as const;
/** The ready man's hands come to it from so long before it goes down (share of `seat`, estimate) and are on it as it does; he has no other phases. Until 27 December they came as it already sank, and a palm hung 3 cm off it. */
const MEETS = 0.2;
const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;

/** Half the length of the rear axle, and what must be free between its end and a column (m). */
const AXLE = 0.75, FREE = 0.05;
/** The two men stand 0.34 m behind the axle, and need 0.2 m more behind them (m). To the side they are narrower than the axle is long. */
const BEHIND = 0.54;
const kits = new Map<string, V3>();
/**
 * Where the part lies beside this car (as `kit`). The rear axle or its men would meet a column at some stands of both rows: there it lies
 * farther along the row, as little as it takes, so that it and both men are clear.
 */
export function kitOf(part: CrewPart, car: Car): V3 {
  const C = CREWED[part]; if (part !== "rear_axle") return C.kit;
  const key = `${car.x.toFixed(1)}/${car.z.toFixed(1)}`, had = kits.get(key); if (had) return had;
  const s = Math.sin(car.heading), c = Math.cos(car.heading), a0 = C.kit[2] - 1.27; let l0 = C.kit[0];
  for (const x of COLUMN_X) for (const z of COLUMN_Z) {
    const dx = x - car.x, dz = z - car.z, a = dx * s + dz * c, l = dx * c - dz * s; if (a > a0 + COLUMN_HALF + 0.1 || a < a0 - BEHIND - COLUMN_HALF || Math.abs(l - C.kit[0]) >= AXLE + COLUMN_HALF + FREE) continue;
    l0 = l < C.kit[0] ? l + AXLE + COLUMN_HALF + FREE : l - AXLE - COLUMN_HALF - FREE;
  }
  const r: V3 = [l0, C.kit[1], C.kit[2]]; if (kits.size > 500) kits.clear(); kits.set(key, r); return r;
}
/** The pile of the kit in plan [ahead, left], as KIT_AT has it for a stand without a column. */
export const pileAt = (part: string, car: Car): [number, number] => (isCrewed(part) ? [KIT_AT[part][0], KIT_AT[part][1] + kitOf(part, car)[0] - CREWED[part].kit[0]] : [KIT_AT[part][0], KIT_AT[part][1]]);
/** What is left of the way [left, ahead], 1 to 0. The rear axle goes ahead first, past the columns, and then sideways to the car. */
const left = (part: CrewPart, way: number): [number, number] => (part === "rear_axle" ? [1 - ease((way - 0.3) / 0.7), 1 - ease(way / 0.7)] : [1 - way, part === "motor" ? 1 - ease((way - 0.45) / 0.43) : 1 - way]);
/** 0 until `a`, 1 from `b` to `c`, 0 again from `d` on. */
const between = (w: number, a: number, b: number, c: number, d: number): number => ease((w - a) / (b - a)) * (1 - ease((w - c) / (d - c)));
/**
 * The wheels are on the car already when the motor comes. So it is carried in 0.24 m farther ahead than it will lie, until the man at its front has gone past ahead of the near front wheel (0.87 to 1.65 m),
 * and then back to its place while the two at its side come in behind that wheel, the last of them astride the running-board bracket. What is still missing for their legs, each makes up with a step
 * to his side. At the kit, where neither wheel nor bracket is in their way, the two squat 0.14 m farther apart than at the car: their hips and knees were 17 cm in one another (F223). [ahead, left] (m) from where the motor has him; at the car only the last man stands 4 cm farther out. Estimates (F50, F96).
 */
export const aside = (part: CrewPart, slot: number, way: number): [number, number] => {
  if (part !== "motor") return [0, 0];
  if (slot === 1) return [0.17 * between(way, 0.28, 0.5, 0.75, 0.97), 0];
  return slot === 0 || slot === 2 ? [(slot ? -0.11 : 0.03) * (1 - ease((way - 0.02) / 0.18)) + 0.15 * between(way, 0.08, 0.3, 0.44, 0.56) - CREWED.motor.kit[2] * left(part, way)[1] * ease((way - 0.48) / 0.2), slot ? 0.04 * ease((way - 0.9) / 0.1) : 0] : [0, 0]; // from the wheel and the bracket on they go straight in to their places, the last one a little farther out, and he stays so while it is seated: his thigh was in the frame rail. Not before the end: the bracket passes along the inside of his right leg, and every centimetre out pushed that thigh onto it. Before that a little ahead, past the tank of the kit
};
/** Where a man stands. `way` 0 at the kit, 1 at the car: 0 in reach, grip and lift, `u` in move, 1 in seat and release. */
export function crewSpot(part: CrewPart, slot: number, car: Car, way: number): Spot {
  const C = CREWED[part], m = C.men[slot], K = kitOf(part, car), [dl, da] = m.ready ? [0, 0] : left(part, way), [xa, xl] = aside(part, slot, way), a = m.at[0] + K[2] * da + xa, l = m.at[1] + K[0] * dl + xl, s = Math.sin(car.heading), c = Math.cos(car.heading);
  return { x: car.x + a * s + l * c, z: car.z + a * c - l * s, heading: wrap(car.heading + Math.atan2(m.face[1], m.face[0])) };
}
const M = new THREE.Matrix4(), O = new THREE.Matrix4();
/** Frame of the part: at home on the car, moved by (left, up, ahead) and turned about its middle. */
function moved(C: Crewed, car: Car, x: number, y: number, z: number, turn: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(car.heading).setPosition(car.x, car.y, car.z).multiply(M.makeTranslation(C.mid[0] + x, C.mid[1] + y, C.mid[2] + z)).multiply(O.makeRotationY(turn)).multiply(M.makeTranslation(-C.mid[0], -C.mid[1], -C.mid[2]));
}
/** The part on the floor beside its car, for the pile of the kit and for the first grip. */
export const inKit = (part: CrewPart, car: Car): THREE.Matrix4 => { const C = CREWED[part]; const K = kitOf(part, car); return moved(C, { ...car, y: 0 }, K[0], K[1], K[2], C.turn); };

/** Part and palms. */
export function crewed(q: Pick<Handling, "phase" | "u"> & { part?: string; slot?: number }, man: Spot, car: Car | null): Held {
  const part = q.part as CrewPart, C = CREWED[part], me = C.men[q.slot ?? 0], u = Math.min(1, Math.max(0, q.u));
  if (!car) return { x: man.x, y: 0, z: man.z, yaw: man.heading, on: "floor", left: null, right: null };
  const [kx, ky, kz] = kitOf(part, car), [dl, da] = left(part, u); let m: THREE.Matrix4, on: Held["on"] = "hands", w = 1;
  if (q.phase === "reach" || q.phase === "grip") { m = moved(C, car, kx, ky - car.y, kz, C.turn); on = "floor"; w = q.phase === "reach" ? ease(u) : 1; }
  // a finger's breadth first, there the load is taken, then up from the knees; it comes straight with the car on the way
  else if (q.phase === "lift") { const y = u < 0.25 ? 0.015 * ease(u / 0.2) : 0.015 + (C.up - ky + car.y - 0.015) * ease((u - 0.25) / 0.75); m = moved(C, car, kx, ky - car.y + y, kz, C.turn); }
  else if (q.phase === "move") m = moved(C, car, kx * dl, C.up, kz * da, C.turn * (1 - ease(u * 1.4)));
  else if (q.phase === "seat") { m = moved(C, car, 0, C.up * (1 - ease((u - 0.12) / 0.82)), 0, 0); if (me.ready) w = ease((q.u + MEETS) / (MEETS + 0.14)); }
  else { m = moved(C, car, 0, 0, 0, 0); on = "car"; w = q.phase === "release" ? 1 - ease(u) : 0; }
  const palm = (g: Grip): Palm => { const f = (v: V3): V3 => new THREE.Vector3(...v).transformDirection(m).toArray() as V3; return { p: new THREE.Vector3(...g.p).applyMatrix4(m).toArray() as V3, out: f(g.out), fingers: f(g.fingers), thick: g.thick, w }; };
  const e = m.elements; return { x: e[12], y: e[13], z: e[14], yaw: wrap(Math.atan2(e[8], e[10])), on, left: palm(me.left), right: palm(me.right), m };
}
