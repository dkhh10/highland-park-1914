// Muffler and exhaust pipe in one man's hands, in both years (F136, F146): 1913 from the floor beside the stand, 1914 from the pile at his back, turned about and in under the frame from the car's right. Like fetch.ts and
// kit.ts a pure function of what the choreography says (Handling), of the man's place and of the car; core, men, cars and the tests read it through holding() in handling.ts.
// Until 27 December nobody had it in his hands: in 1914 it rose out of the floor to the car by itself (cars/car.ts, operation 19), in 1913 it hung before a man who had no hold for it. That one man puts it on: S001 p.147 ("One man.
// Places muffler and fixes exhaust pipe"); for 1913 that everything was carried by hand: S001 pp.135-136. How he held it, and every figure here: estimate.
import * as THREE from "three/webgpu";
import type { CarPose, Handling } from "./contract";
import { carMatrix, GIVE } from "./cars/car";
import { B, KIT_AT, local, ZONES } from "./core/plan";
import type { Held, Palm, Spot } from "./handling";
import { KIT_STEPS } from "./kit";

type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
type V3 = [number, number, number];
/** Seconds of the phases, those of the dash (kit.ts), for the men play the same clips: 0.2 s quicker each, he went down and up faster than men who lift (men/test/quick.test.ts). `move` is the turn and the wait until he stands. Estimates. */
export const MUFFLER_STEPS = KIT_STEPS;
export const isMuffler = (part: string | undefined): boolean => part === "muffler";
/** Its two round lengths in the frame of the car: the drum for his left hand, the pipe for his right one: middle (x, y, z) and radius. Measured on the part as drawn (cars/test/muffle.test.ts). */
const DRUM = { c: [-0.183, 0.545, -0.98], r: 0.064 } as const, PIPE = { c: [-0.183, 0.557, -0.42], r: 0.023 } as const;
/** Between his hands. */
const MID = new THREE.Vector3(-0.183, 0.551, -0.7);
/** Before his body: up, ahead (m). */
const HOLD = { up: 1.03, ahead: 0.4 } as const;
/** While he turns about he stands it up: the long end would sweep through his neighbours (rad). */
const TILT = (58 * Math.PI) / 180;
/** Where he stands to put it on (chassis-local: ahead, to the left, m). He faces the car. */
export const PUTS: [number, number] = [-0.56, -0.87];
/** 1913: where he takes it up, between car and part, his back to the car. */
export const TAKES: [number, number] = [-0.86, -1.02];
/** On its way in, from its place: outside the frame and under it; so far ahead, for with the wheels on its tail comes in before the rear wheel and is slid back. The bend at its front goes in lying flat. */
const UNDER = -0.13, OUTSIDE = -0.46, FORE = { "1913": 0.52, "1914": 0.12 } as const;

const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); }, wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const ONE = new THREE.Vector3(1, 1, 1), T = (x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z);
const back = (m: THREE.Matrix4): THREE.Matrix4 => m.multiply(T(-MID.x, -MID.y, -MID.z));
/** Turned about its own length by so much, the bend towards the middle of the car. */
const rolled = (a: number): THREE.Matrix4 => T(MID.x, MID.y, 0).multiply(new THREE.Matrix4().makeRotationZ(-a)).multiply(T(-MID.x, -MID.y, 0));

/** Middle of what is drawn of it, and its lowest point: so it lies on the floor and in the pile (cars/plant.ts, Loads.rest). */
const LIES = { x: -0.1928, y: 0.4322, z: -0.4465 } as const, IN = 0.0254;
/** 1913: as it lies beside the stand, the drum to the front of the car: he takes it up with his back to the car and has the drum at his left hand when he has turned. */
export const KIT_TURN = 184;
export function lyingMuffler(car: Car): THREE.Matrix4 {
  const [x, z] = local(car.x, car.z, car.heading, KIT_AT.muffler[0], KIT_AT.muffler[1]);
  return new THREE.Matrix4().makeRotationY(car.heading + KIT_AT.muffler[2] + (KIT_TURN * Math.PI) / 180).setPosition(x, 0, z).multiply(T(-LIES.x, -LIES.y, -LIES.z));
}
/** 1914: who takes one from the pile at his back: the man at the right of line 2 and of line 3; on line 1 he stands at the windows and has none behind him. World x of the pile. */
export const PILE_X = (line: number): number | null => (line === 2 ? (B.lineX[0] + B.lineX[1]) / 2 : line === 3 ? B.lineX[1] - 1.7 : null);
const pileS = (ZONES[19].startM + ZONES[19].endM) / 2;
/** Pieces of the pile: four beside each other, in layers; he takes from the row next to him, the top one first (`layer` 2, 1, 0). */
export const pieceOf = (layer: number): number => layer * 4 + 3;
/** Beside each other and one on the other (m; cars/plant.ts draws them by the same figures). */
export const PILED = { across: 7.4 * IN, up: 6.6 * IN, on: 3.5 * IN } as const;
export function piled(line: number, layer: number): THREE.Matrix4 {
  const i = pieceOf(layer); return new THREE.Matrix4().makeRotationY(Math.PI).setPosition(PILE_X(line)!, 0, B.southZ - pileS).multiply(T(((i % 4) - 1.5) * PILED.across, PILED.on + layer * PILED.up, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(T(-LIES.x, -LIES.y, -LIES.z));
}
const mid = (m: THREE.Matrix4): THREE.Vector3 => MID.clone().applyMatrix4(m);
/** 1914: where he stands at the pile, facing it. */
export function atPile(line: number): Spot { const p = mid(piled(line, 2)); return { x: p.x - 0.5, z: p.z, heading: Math.PI / 2 }; }
export function atStand(car: Car, at: readonly [number, number], away = false): Spot { const [x, z] = local(car.x, car.z, car.heading, at[0], at[1]); return { x, z, heading: wrap(car.heading + (away ? -Math.PI / 2 : Math.PI / 2)) }; }

/** From one place to another by the middle between his hands. */
function mix(a: THREE.Matrix4, b: THREE.Matrix4, k: number, kq = k, up = 0): THREE.Matrix4 {
  const p = mid(a).lerp(mid(b), k), q = new THREE.Quaternion().setFromRotationMatrix(a).slerp(new THREE.Quaternion().setFromRotationMatrix(b), kq); p.y += up;
  return back(new THREE.Matrix4().compose(p, q, ONE));
}
/** Handling.at is "kit" in both years: so the men play the clips of one who takes a part from the floor and puts it on from beside the frame (men/timing.ts). Handling.slot says where it comes from: 0 the floor of 1913, 1 to 3 the pile of 1914, layer slot - 1. */
export const SLOT = (layer: number): number => layer + 1;
/** Part and palms for the man where he stands. */
export function muffled(q: Pick<Handling, "phase" | "u"> & { slot?: number }, man: Spot, car: Car | null): Held {
  const kit = !q.slot, u = Math.min(1, Math.max(0, q.u)), s = Math.sin(man.heading), c = Math.cos(man.heading), h = car?.heading ?? Math.PI, tilt = TILT * ease(Math.abs(Math.cos(man.heading - h)) * 1.25);
  const before = (roll: number): THREE.Matrix4 => back(new THREE.Matrix4().makeRotationY(man.heading - Math.PI / 2).multiply(new THREE.Matrix4().makeRotationX(-tilt)).setPosition(man.x + s * HOLD.ahead, HOLD.up + 0.12 * Math.sin(tilt), man.z + c * HOLD.ahead)).multiply(rolled(roll));
  const row = (): THREE.Matrix4 => (kit && car ? lyingMuffler(car) : piled(man.x > (B.lineX[0] + B.lineX[1]) / 2 - 1.2 ? 2 : 3, q.slot! - 1));
  let m: THREE.Matrix4, on: Held["on"] = "hands", w = 1, /** How far round the pipe his palms are from below it: beside it on the floor, nearly under it when he carries it. */ low = 1;
  if (q.phase === "reach" || q.phase === "grip") { m = row(); on = "row"; w = q.phase === "reach" ? ease(u) : 1; low = 0; }
  else if (q.phase === "lift") { m = mix(row(), before(0), ease((u - 0.1) / 0.9), ease((u - 0.1) / 0.6)); low = ease(u / 0.35); }
  else if (q.phase === "move" || !car) m = before(0);
  else {
    const home = carMatrix(car as CarPose, new THREE.Matrix4()); if (kit) home.elements[13] -= GIVE; // as the car is drawn on its tyres (standOn)
    if (q.phase === "seat") {
      const f = FORE[kit ? "1913" : "1914"], out = home.clone().multiply(T(OUTSIDE, UNDER, f)).multiply(rolled(Math.PI / 2)), under = home.clone().multiply(T(0, UNDER, f)).multiply(rolled(Math.PI / 2)), there = home.clone().multiply(T(0, UNDER * 0.6, 0)).multiply(rolled(Math.PI / 3));
      m = u < 0.34 ? mix(before(0), out, ease(u / 0.34)) : u < 0.58 ? mix(out, under, ease((u - 0.34) / 0.24)) : u < 0.8 ? mix(under, there, ease((u - 0.58) / 0.22)) : mix(there, home, ease((u - 0.8) / 0.16));
    } else { m = home; on = "car"; w = q.phase === "release" ? 1 - ease(u) : 0; }
  }
  // the palms belong to the round of drum and pipe: rolled about its length it turns in them, they do not go round with it. Up as he sees it, square to the pipe; away: from him across the pipe
  const axis = new THREE.Vector3(0, 0, 1).transformDirection(m), up = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize(), away = new THREE.Vector3().crossVectors(up, axis); if (away.x * s + away.z * c < 0) away.negate();
  const phi = (78 - 56 * low) * (Math.PI / 180), palm = (g: { c: readonly [number, number, number]; r: number }): Palm => {
    const p = new THREE.Vector3(...g.c).applyMatrix4(m).addScaledVector(up, -g.r * Math.cos(phi)).addScaledVector(away, -g.r * Math.sin(phi)), out = up.clone().multiplyScalar(Math.cos(phi)).addScaledVector(away, Math.sin(phi)), fingers = away.clone().multiplyScalar(Math.cos(phi)).addScaledVector(up, -Math.sin(phi));
    return { p: p.toArray() as V3, out: out.toArray() as V3, fingers: fingers.toArray() as V3, thick: g.r > 0.04 ? 0 : 2 * g.r, w };
  };
  const e = m.elements; return { x: e[12], y: e[13], z: e[14], yaw: Math.atan2(e[8], e[10]), on, left: palm(DRUM), right: palm(PIPE), m };
}
