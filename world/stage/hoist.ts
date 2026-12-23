// The motor of 1914 on its hoist (D259): two men of operation 10. One leads the hanging motor over the line by its tail; the other takes the hand
// chain of the front block when it comes to him, and lowers hand over hand. Sources: S001 p.144, plate "Lowering Motor to Place on Chassis" (two chain blocks
// side by side, slings round both ends, runways across the lines). Who does what, places, times and speeds: estimate.
// The clock is the way the car has gone since it came into the zone (m), so the motor's place is a pure function of the car: men, cars, core and test share it.
import * as THREE from "three/webgpu";
import type { CarPose, HandlingPhase } from "./contract";
import { carMatrix } from "./cars/car";
import { B, NORTH, ZONES } from "./core/plan";
import type { Grip, Held, Palm, Spot } from "./handling";

type V3 = [number, number, number];
type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
/** Metres of the car's way (0.03 m = 1 s). `cross`: over the line; `lower`: down to the frame; `align`: from the runway over to the car's own place; then down on it until `down`, slings off at `unhook`. */
export const DROP = { reach: 0.02, across: 0.11, lower: 0.1, hold: 0.215, align: 0.15, seat: 0.235, middle: 0.3, down: 0.365, unhook: 0.385, hover: 0.42, lift: 0.62, /** From the line to the place where the next motor hangs ready (m, to the car's left). */ from: 1.62 } as const;
/** Middle between the two blocks, in the motor's own frame (m ahead), and the hand chain of the front block: ahead of the middle, to either side of the trolley, height of its wheel. */
export const HOOK = 26.7 * 0.0254, CHAIN = { ahead: (13.7 + 4.85) * 0.0254, half: 4.6 * 0.0254, wheel: 120 * 0.0254, length: 4.25, low: 0.86 } as const;
/** The middle runway, metres from the south end: over the middle of the way on which the motor is seated. */
export const RUNWAY = ZONES[10].startM + DROP.middle + HOOK;
const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
export const isHoisted = (part: string | undefined): boolean => part === "hoist_motor";
/** The motor comes down so far ahead of its place (m) and slides back over the last 5 cm, so that its rear end goes on the joint of the drive shaft and not through it. Estimate. */
const JOINT = 0.05;
/** Way the car has gone in the zone of operation 10 (m). */
export const dropAt = (car: Pick<CarPose, "z">): number => B.southZ - car.z - ZONES[10].startM;
/** Phase for the way a, null before and after. */
export function dropPhase(a: number): { phase: HandlingPhase; u: number; m: number } | null {
  const s: [HandlingPhase, number, number][] = [["reach", 0, DROP.reach], ["move", DROP.reach, DROP.across], ["seat", DROP.across, DROP.down], ["release", DROP.down, DROP.unhook]];
  for (const [phase, p, q] of s) if (a >= p && a < q) return { phase, u: (a - p) / (q - p), m: q - p };
  return null;
}
/** The motor on the hoist for this car: its frame, the trolley's x and how high it hangs over its place (m). */
export function hung(car: Car): { m: THREE.Matrix4; x: number; h: number; a: number } {
  const a = dropAt(car), y0 = car.y, x = car.x - DROP.from * (1 - ease((a - DROP.reach) / (DROP.across - DROP.reach))); // the car's left is west, -x
  const h = a < DROP.seat ? DROP.lift + (DROP.hover - DROP.lift) * ease((a - DROP.lower) / (DROP.hold - DROP.lower)) : DROP.hover * (1 - ease((a - DROP.seat) / (DROP.down - DROP.seat)));
  if (a >= DROP.seat) { const m = carMatrix(car as CarPose, new THREE.Matrix4()); m.elements[13] += h; const on = JOINT * ease(h / 0.05) * (1 - ease((h - 0.12) / 0.2)); m.elements[12] += on * Math.sin(car.heading); m.elements[14] += on * Math.cos(car.heading); return { m, x, h, a }; }
  // plumb under the runway, then over to the place the car has by now
  const own = RUNWAY - HOOK + (B.southZ - car.z - (RUNWAY - HOOK)) * ease((a - DROP.align) / (DROP.seat - DROP.align)), tilt = carMatrix({ ...car, x, z: B.southZ - own } as CarPose, new THREE.Matrix4());
  tilt.elements[13] += h; return { m: tilt, x, h: h + car.y - y0, a };
}
/** Tail of the motor, in its own frame: left hand at its side, right hand on top of the gear case. */
export const TAIL: { left: Grip; right: Grip } = {
  left: { p: [0.106, 0.5, 0.19], out: [-1, 0, 0], fingers: [0, 0.8, 0.6], thick: 0 },
  right: { p: [-0.02, 0.638, 0.19], out: [0, -1, 0], fingers: [0.2, 0, 0.98], thick: 0 },
};
/** Where the two men stand: 0 leads the tail at the car's left, 1 is at the chain on its right. */
export function hoistSpot(slot: number, car: Car, a = dropAt(car)): Spot {
  const z = B.southZ - (RUNWAY - HOOK);
  if (slot === 0) { const k = ease((a - DROP.reach) / (DROP.across - DROP.reach)); return { x: car.x - (1.12 - 0.5 * k), z: z + 0.24 + 0.28 * k * (1 - k), heading: NORTH + (0.95 - 1.8 * k) }; }
  return { x: car.x + 0.77, z: z - HOOK - CHAIN.ahead, heading: -Math.PI / 2 };
}
/** Metres of hand chain that have run through his hands: only while the motor goes down. A stroke is 0.35 m, then the hand goes up again. */
const RUN = 30, CYCLE = 0.5, STROKE = 0.7;
const run = (a: number): number => RUN * (Math.max(0, Math.min(a, DROP.hold) - DROP.lower) + Math.max(0, Math.min(a, DROP.down) - DROP.seat));
/** Corners of a hand chain whose wheel is over (x, z): straight down while nobody holds it (k = 0), or drawn over to hands at hx. The loop keeps its length. */
export function chainPath(x: number, z: number, hx = x + CHAIN.half, k = 0): V3[] {
  const top: V3 = [x + CHAIN.half, CHAIN.wheel, z], back: V3 = [x - CHAIN.half, CHAIN.wheel, z], u: V3 = [hx, 1.6, z], l: V3 = [hx, 1.12, z], bx = hx - 0.23 * (1 - k) - 0.12 * k;
  // what is left of the loop hangs between his lower hand and the other side of the wheel: its lowest point is found by halving
  const rest = CHAIN.length - Math.hypot(top[0] - u[0], top[1] - u[1]) - 0.48; let p = -1, q = l[1];
  for (let i = 0; i < 24; i++) { const c = (p + q) / 2; if (Math.hypot(bx - hx, l[1] - c) + Math.hypot(bx - back[0], back[1] - c) > rest) p = c; else q = c; }
  return [top, u, l, [bx, (p + q) / 2, z], back];
}
/** The hand chain of the front block: from the wheel through both hands and back, corner by corner in the world, and how far it has run. */
export function handChain(car: Car): { path: V3[]; run: number; hands: [V3, V3] } {
  const { x, a } = hung(car), z = B.southZ - (RUNWAY + CHAIN.ahead), r = run(a), k = ease((a - 0.1) / 0.016) * (1 - ease((a - DROP.down) / 0.01)), hx = x + CHAIN.half + (car.x + 0.46 - x - CHAIN.half) * k; // drawn over to him
  const y = (j: number): number => { const q = r / CYCLE + j * 0.5, f = q - Math.floor(q); return 1.56 - CYCLE * STROKE * (f < STROKE ? f / STROKE : 1 - ease((f - STROKE) / (1 - STROKE))); };
  return { path: chainPath(x, z, hx, k), run: r, hands: [[hx, y(0), z], [hx, y(1), z]] };
}
/** Part and palms for the two men. */
export function hoisted(q: { phase: HandlingPhase; u: number; slot?: number }, man: Spot, car: Car | null): Held {
  if (!car) return { x: man.x, y: 0, z: man.z, yaw: man.heading, on: "hands", left: null, right: null };
  const { m, a } = hung(car), u = Math.min(1, Math.max(0, q.u)), w = q.slot ? ease((a - 0.08) / 0.02) * (1 - ease((a - DROP.down - 0.008) / 0.011)) : q.phase === "reach" ? ease(u) : q.phase === "release" ? 1 - ease(u) : 1, e = m.elements, yaw = Math.atan2(e[8], e[10]);
  if (q.slot) {
    const { hands } = handChain(car), s = Math.sin(man.heading), c = Math.cos(man.heading), fist = (p: V3, side: 1 | -1): Palm => ({ p, out: [side * -c * 0.8 + s * 0.6, 0, side * s * 0.8 + c * 0.6], fingers: [s * 0.8 + side * c * 0.6, 0, c * 0.8 - side * s * 0.6], thick: 0.02, w });
    return { x: e[12], y: e[13], z: e[14], yaw, on: "hands", left: fist(hands[0], 1), right: fist(hands[1], -1), m };
  }
  const palm = (g: Grip): Palm => { const f = (v: V3): V3 => new THREE.Vector3(...v).transformDirection(m).toArray() as V3; return { p: new THREE.Vector3(...g.p).applyMatrix4(m).toArray() as V3, out: f(g.out), fingers: f(g.fingers), thick: g.thick, w }; };
  return { x: e[12], y: e[13], z: e[14], yaw, on: "hands", left: palm(TAIL.left), right: palm(TAIL.right), m };
}
