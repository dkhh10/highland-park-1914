// The dash of 1913 in a man's hands (F88): from the floor beside the stand, over the frame and down on it. Like fetch.ts a pure function of what the choreography
// says (Handling, `at` "kit"), of the man's place and of the car; core, men, cars and the tests read it through holding() in handling.ts.
// Until 26 December this carry had no table: the board hung at his fists, and when the operation had it on the car it turned half round and settled by itself in 2.2 s.
// Now his left hand is on its top edge and his right one behind the edge next to him from the floor to the car, and never lets go. S001 pp.135-136: everything was carried
// by hand; how, and every figure here: estimate.
import * as THREE from "three/webgpu";
import type { CarPose, Handling } from "./contract";
import { carMatrix, GIVE } from "./cars/car";
import { KIT_AT, local } from "./core/plan";
import { FETCH } from "./fetch";
import type { Grip, Held, Palm, Spot } from "./handling";

type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
/** Seconds of the phases. `move` is the way and a short wait until the operation has the dash on. Estimates. */
export const KIT_STEPS = { reach: 0.8, grip: 0.4, lift: 1.8, move: 2.6, seat: 2.6, release: 0.7 } as const;
export const inKit = (q: { part?: string; at?: string } | null | undefined): boolean => q?.part === "dash" && q.at === "kit";
/** Middle of the board as the kit lies (cars/plant.ts: on its lower edge and the wheel): from KIT_AT to the left, up, ahead (m), and how it leans and is turned (rad). kit.test.ts holds it against what is drawn. */
const LIES = { mid: [-0.001, 0.261, -0.077], lean: (-43 * Math.PI) / 180, turn: Math.PI / 180 } as const;
/** Where he stands to take it up, beside the end of the board, and to put it on (chassis-local: ahead, to the left, m). He faces the car. */
export const TAKES: [number, number] = [1.25, -1.84], PUTS: [number, number] = [0.56, -0.87];
/** Before his body: middle of the board up, ahead, to his right (m), and turned to his body (rad): the column passes outside his left arm. */
const HOLD = { up: 1.16, ahead: 0.67, right: 0.08, turn: (-118 * Math.PI) / 180 } as const;
/** Over its place before it goes down: to the car's left, up (m). */
const OVER = [-0.04, 0.16, 0] as const;
/** His hold, in the car's frame: TOP the left hand over the top edge, EDGE the right one from behind round the upright edge next to him. */
export const TOP: Grip = { p: [-0.28, 1.181, 0.559], out: [0, -1, 0], fingers: [0.6, 0, 0.8], thick: 0 }, EDGE: Grip = { p: [-0.34, 0.88, 0.549], out: [0, 0, 1], fingers: [0.94, -0.34, 0], thick: 0 };

const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
const MID = new THREE.Vector3(...FETCH.dash.mid), ONE = new THREE.Vector3(1, 1, 1);
const back = (m: THREE.Matrix4): THREE.Matrix4 => m.multiply(new THREE.Matrix4().makeTranslation(-MID.x, -MID.y, -MID.z));
/** The dash as it lies in the kit of this stand. */
export function lying(car: Car): THREE.Matrix4 {
  const [x, z] = local(car.x, car.z, car.heading, KIT_AT.dash[0] + LIES.mid[2], KIT_AT.dash[1] + LIES.mid[0]);
  return back(new THREE.Matrix4().makeRotationY(car.heading + KIT_AT.dash[2] + LIES.turn).multiply(new THREE.Matrix4().makeRotationX(LIES.lean)).setPosition(x, LIES.mid[1], z));
}
export function atKit(car: Car, at: readonly [number, number]): Spot { const [x, z] = local(car.x, car.z, car.heading, at[0], at[1]); return { x, z, heading: car.heading + Math.PI / 2 }; }
function mix(a: THREE.Matrix4, b: THREE.Matrix4, k: number, kq: number, up = 0): THREE.Matrix4 {
  const p = MID.clone().applyMatrix4(a).lerp(MID.clone().applyMatrix4(b), k), q = new THREE.Quaternion().setFromRotationMatrix(a).slerp(new THREE.Quaternion().setFromRotationMatrix(b), kq); p.y += up;
  return back(new THREE.Matrix4().compose(p, q, ONE));
}
/** Part and palms for the man where he stands. */
export function fromKit(q: Pick<Handling, "phase" | "u">, man: Spot, car: Car): Held {
  const u = Math.min(1, Math.max(0, q.u)), s = Math.sin(man.heading), c = Math.cos(man.heading), home = carMatrix(car as CarPose, new THREE.Matrix4()); home.elements[13] -= GIVE; // as the car is drawn on its tyres (standOn)
  const carry = back(new THREE.Matrix4().makeRotationY(man.heading + HOLD.turn).setPosition(man.x + s * HOLD.ahead - c * HOLD.right, HOLD.up, man.z + c * HOLD.ahead + s * HOLD.right));
  let m = home, on: Held["on"] = "hands", w = 1;
  if (q.phase === "reach" || q.phase === "grip") { m = lying(car); on = "row"; w = q.phase === "reach" ? ease(u) : 1; }
  else if (q.phase === "lift") m = mix(lying(car), carry, ease((u - 0.08) / 0.92), ease((u - 0.12) / 0.8)); // the weight first, then up; it stands up straight while it rises
  else if (q.phase === "move") m = carry;
  else if (q.phase === "seat") { const over = home.clone().multiply(new THREE.Matrix4().makeTranslation(...OVER)); m = u < 0.6 ? mix(carry, over, ease(u / 0.5), ease((u - 0.12) / 0.45)) : mix(over, home, ease((u - 0.6) / 0.34), 1); } // down and held a moment
  else { on = "car"; w = q.phase === "release" ? 1 - ease(u) : 0; }
  const palm = (g: Grip): Palm => { const f = (v: readonly number[]): [number, number, number] => new THREE.Vector3(v[0], v[1], v[2]).transformDirection(m).toArray() as [number, number, number]; return { p: new THREE.Vector3(...g.p).applyMatrix4(m).toArray() as [number, number, number], out: f(g.out), fingers: f(g.fingers), thick: g.thick, w }; };
  const e = m.elements; return { x: e[12], y: e[13], z: e[14], yaw: Math.atan2(e[8], e[10]), on, left: palm(TOP), right: palm(EDGE), m };
}
