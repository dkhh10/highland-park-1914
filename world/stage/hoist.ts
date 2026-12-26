// The motor of 1914 on its hoist (D259, D263): two men of operation 10. The one at the car's left leads the hanging motor over the line by its front end, sets one foot on
// the rail and stays at that end until it is down; the one on the low platform at its right takes the tail when it reaches him. Each lowers his own chain block with the
// right hand. Sources: S001 p.144 = S147 p.23, plate "Lowering Motor to Place on Chassis": two chain blocks side by side, slings round both ends, runways across the lines,
// one man on a raised platform beside the rear end with his hands on the tail, one ahead of the motor with a foot on the rail and his hands on the front end. Estimate: that
// the foot is on the left rail (ours come from the west; the plate shows the right one), who works which hand chain, platform height, times and speeds. Nobody leads at the
// tail: between brackets, guard irons and tank there is no room for a man (up to 16 cm deep, measured 24 December).
// The clock is the way the car has gone since it came into the zone (m), so the motor's place is a pure function of the car: men, cars, core and test share it.
import * as THREE from "three/webgpu";
import type { CarPose, HandlingPhase } from "./contract";
import { carMatrix } from "./cars/car";
import { B, NORTH, ZONES } from "./core/plan";
import type { Grip, Held, Palm, Spot } from "./handling";

type V3 = [number, number, number];
type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
/** Metres of the car's way (0.03 m = 1 s). `take`: the man on the platform reaches for the tail; `across`: it is over the line; `front`: the first man's right hand goes to the chain; `lower`: down to the frame, when the guard iron of the car has passed the chain; `align`: from the runway over to the car's own place; then down on it until `down`; at `loose` each has his sling in his right hand, at `unhook` it is off the hook and drawn up, at `free` the first man has let go. */
export const DROP = { reach: 0.02, across: 0.11, take: 0.09, front: 0.2, lower: 0.215, hold: 0.265, align: 0.17, seat: 0.265, middle: 0.3, down: 0.365, loose: 0.385, unhook: 0.415, free: 0.44, hover: 0.42, lift: 0.62, /** From the line to the place where the next motor hangs ready (m, to the car's left). */ from: 1.62 } as const;
/** Middle between the two blocks, in the motor's own frame (m ahead), and their hand chains: ahead of the middle (front block, rear block), to either side of the trolley, height of the wheel. */
export const HOOK = 26.7 * 0.0254, CHAIN = { ahead: [(13.7 + 4.85) * 0.0254, (-13.7 + 4.85) * 0.0254], half: 4.6 * 0.0254, /** With a motor in the slings the loops hang down beside it, not through it (front, rear). */ beside: [0.22, 0.33], /** The rear one, when the motor is down and his hand has let go of it: over the gear case now, not beside it. There it fell through the man bent over his sling (F97, 9 cm deep; estimate). */ loose: 0.14, wheel: 120 * 0.0254, length: 4.4 } as const;
/** How far a free hand chain hangs from the middle of the trolley at the way a of the car (m). */
export const besideAt = (slot: number, a: number): number => (slot ? CHAIN.beside[1] - (CHAIN.beside[1] - CHAIN.loose) * ease((a - DROP.down) / 0.02) : CHAIN.beside[0]);
/** The middle runway, metres from the south end: over the middle of the way on which the motor is seated. */
export const RUNWAY = ZONES[10].startM + DROP.middle + HOOK;
const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
export const isHoisted = (part: string | undefined): boolean => part === "hoist_motor";
/** The motor comes down so far ahead of its place (m) and slides back over the last 5 cm, so that its rear end goes on the joint of the drive shaft and not through it. Estimate. */
const JOINT = 0.05;
/** Way the car has gone in the zone of operation 10 (m). */
export const dropAt = (car: Pick<CarPose, "z">): number => B.southZ - car.z - ZONES[10].startM;
/** What the man of a slot does at the way a, null while he has no hand on anything: 0 leads the front end over and stays at it, in `regrip` his foot goes up on the rail and his right hand to the chain; 1 takes the tail on the platform (`at` gear); when the motor is down each takes his left hand off it and straightens, and while the empty chains go up (`start`) the second stands upright and steps back before the guard iron of the car reaches his legs (F97; estimate). */
export function dropPhase(a: number, slot: number): { phase: HandlingPhase; at: "front" | "gear"; u: number; m: number } | null {
  const s: [HandlingPhase, number, number][] = slot ? [["grip", DROP.take, DROP.across], ["seat", DROP.across, DROP.down], ["release", DROP.down, DROP.unhook], ["start", DROP.unhook, CLEAR_OF_HOIST]]
    : [["reach", 0, DROP.reach], ["move", DROP.reach, DROP.across], ["regrip", DROP.across, DROP.lower], ["seat", DROP.lower, DROP.down], ["release", DROP.down, DROP.free]];
  for (const [phase, p, q] of s) if (a >= p && a < q) return { phase, at: slot ? "gear" : "front", u: (a - p) / (q - p), m: q - p };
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
/** Holds on the motor, in its own frame, on the nose of the crankcase between fan and crank, where the plate has the hands of the man ahead of the motor: FRONT his left hand from above, all the way;
 * LEAD his right hand from below while he leads the motor over (then it goes to the chain). Their fingers are the man's, not the motor's: he turns by 97 degrees round it. GEAR: the left hand of the man on the platform. */
export const FRONT: Grip = { p: [0, 0.538, 1.285], out: [0, -1, 0], fingers: [-0.95, 0, -0.31], thick: 0 };
export const LEAD: Grip = { p: [0, 0.46, 1.22], out: [0, 1, 0], fingers: [-0.98, 0, -0.2], thick: 0 };
export const GEAR: Grip = { p: [-0.065, 0.672, 0.247], out: [0, -0.89, 0.45], fingers: [1, 0, 0], thick: 0 };
/** The platform beside each line (hall part `hoist_plank`): from the car's axis to its right, from the south end, height (m). */
export const PLANK = { near: 0.5, far: 0.95, from: ZONES[10].startM - 0.4, to: ZONES[10].startM + 1.4, top: 0.2 } as const;
/** Feet of the man at the front end: the left one on the left rail, the right one on the floor beside it (m to the car's left, from the south end of the zone). At 0.87 he leaned 25 degrees over, the leg and the back in one line, to reach the motor (estimate). */
export const FEET = { rail: [0.4, 1.8], floor: [0.75, 1.96] } as const;
/** Way of the car in the zone (m) from which on the empty hoist has gone up and back and is out of the way of the man on the platform. */
export const CLEAR_OF_HOIST = 0.51;
/** Height of what a man of 1914 stands on at (x, z): the platforms, with the step up to them. */
export function plankAt(x: number, z: number): number {
  const s = B.southZ - z; if (s < PLANK.from - STEP || s > PLANK.to + STEP) return 0;
  for (const l of B.lineX) { const q = x - l, out = Math.max(PLANK.near - q, q - PLANK.far, PLANK.from - s, s - PLANK.to, 0); if (out < STEP) return PLANK.top * ease(1 - out / STEP); }
  return 0;
}
const STEP = 0.25;
/** The platform itself, with its edge: its top if (x, z) is on it or nearer than `within` to it, else the floor. For a single foot (men/feet.ts); plankAt is for the body, which goes up and down smoothly. */
export function underFoot(x: number, z: number, within = 0): number {
  const s = B.southZ - z; if (s < PLANK.from - within || s > PLANK.to + within) return 0;
  for (const l of B.lineX) { const q = x - l; if (q > PLANK.near - within && q < PLANK.far + within) return PLANK.top; }
  return 0;
}
/** Where the two men stand. */
export function hoistSpot(slot: number, car: Car, a = dropAt(car)): Spot {
  const z0 = B.southZ - ZONES[10].startM; // until the motor comes he waits a step back from the rail: standing upright at it he had his shins in it (8 cm)
  // upright he can reach his sling from where he stands; with it off the hook he steps back 16 cm and as much along the car, for its guard iron and running-board bracket come by where his thigh was (F97, 6 cm deep; estimate)
  if (slot) { const off = (from: number): number => 0.16 * ease((a - from) / 0.03); return { x: car.x + 0.72 + 0.06 * (1 - ease((a - 0.04) / 0.04)) + off(0.424), z: z0 - 0.75 - off(0.44), heading: -Math.PI / 2 }; }
  const k = ease((a - DROP.reach) / (DROP.across - DROP.reach)); return { x: car.x - 1.06 + 0.36 * k, /* clear of the motors on the floor, which reach to 1.31 */ z: z0 - 1.97 + 0.07 * k - 0.56 * k * (1 - k) - 0.05 * ease((a - 0.27) / 0.06), /* at last ahead, away from the guard iron that comes along with the car (F97); a bow, or the nose comes to 36 cm before his chest */ heading: -0.95 + 1.7 * k };
}
/** Metres of hand chain that have run through a hand: only while the motor goes down. A stroke is 0.35 m, then the hand goes up the chain again. */
const RUN = 13, CYCLE = 0.5, STROKE = 0.7;
const run = (a: number): number => RUN * (Math.max(0, Math.min(a, DROP.hold) - DROP.lower) + Math.max(0, Math.min(a, DROP.down) - DROP.seat));
/** Where each man draws his chain to: beside the motor, before his outer shoulder (m to the car's left, from the start of the zone). */
const DRAWN: [number, number][] = [[0.63, 1.45], [-0.33, 1.07]];
/** Where a pull begins (m above the floor): before the man's chest, no higher than his chin. From 1.56 m the man on the floor had his elbow level with his shoulder (F84); the other one stands on the planks. Estimate. */
const HIGH = [1.35, 1.56] as const;
/** Corners of a hand chain whose wheel is over (x, z): straight down while nobody holds it (k = 0), or drawn over to a hand at (hx, hz). The loop keeps its length. `lower`: the stretch in his hand lies so much lower (m). */
export function chainPath(x: number, z: number, side: 1 | -1 = 1, hx = x + side * CHAIN.half, hz = z, k = 0, lower = 0): V3[] {
  const top: V3 = [x + side * CHAIN.half, CHAIN.wheel, z], back: V3 = [x - side * CHAIN.half, CHAIN.wheel, z], u: V3 = [hx, 1.6 - lower, hz], l: V3 = [hx, 1.12 - lower, hz], to = Math.hypot(back[0] - hx, z - hz), f = Math.min(1, (0.234 * (1 - k) + 0.05 * k) / to), bx = hx + (back[0] - hx) * f, bz = hz + (z - hz) * f;
  // what is left of the loop hangs between his hand and the other side of the wheel: its lowest point is found by halving
  const low = Math.hypot(bx - hx, bz - hz), up = Math.hypot(bx - back[0], bz - z), rest = CHAIN.length - Math.hypot(top[0] - u[0], top[1] - u[1], z - hz) - 0.48; let p = -1, q = l[1]; 
  for (let i = 0; i < 24; i++) { const c = (p + q) / 2; if (Math.hypot(low, l[1] - c) + Math.hypot(up, back[1] - c) > rest) p = c; else q = c; }
  return [top, u, l, [bx, (p + q) / 2, bz], back];
}
/** The hand chain of the man in this slot (0: front block, 1: rear block): from the wheel through his hand and back, corner by corner in the world, and how far it has run. */
export function handChain(car: Car, slot: number): { path: V3[]; run: number; hand: V3 } {
  const { x, a } = hung(car), side = slot ? 1 : -1, z = B.southZ - (RUNWAY + CHAIN.ahead[slot]), r = run(a), from = slot ? DROP.across : DROP.lower - 0.005, k = ease((a - from) / (slot ? 0.03 : 0.02)) * (1 - ease((a - DROP.down - (slot ? 0.015 : 0)) / 0.01)); // let go, the rear one hangs beside him for half a second until he stands upright: at once it fell through his neck
  const free = x + side * besideAt(slot, a), hx = free + (car.x - DRAWN[slot][0] - free) * k, hz = z + (B.southZ - ZONES[10].startM - DRAWN[slot][1] - z) * k; // drawn over to him
  const q = r / CYCLE + slot * 0.4, f = q - Math.floor(q); return { path: chainPath(x, z, side, hx, hz, k, slot ? 0 : (HIGH[1] - HIGH[0]) * k), run: r, hand: [hx, HIGH[slot] - CYCLE * STROKE * (f < STROKE ? f / STROKE : 1 - ease((f - STROKE) / (1 - STROKE))), hz] };
}
/** The two slings (F91: until 26 December both were off the motor from one picture to the next and went up, and no hand was near). Each man goes from his hand chain to his sling a hand's breadth under the hook,
 * takes its legs together, slips it off and draws it up in his fist; when the hoist has it he lets go. `at`: metres ahead in the motor's frame, `side`: which leg he has, `top`: where it hangs, `hold`: height of his fist. Estimate: no source shows the unhooking. */
export const SLING = { at: [1.075, 0.3], side: [1, -1], top: 1.05, hold: 0.95, leg: 0.075, narrow: 0.42, short: 0.28 } as const;
/** How far the slings have been drawn together (0..1) at the way a of the car. */
export const gathered = (a: number): number => ease((a - DROP.loose) / (DROP.unhook - DROP.loose));
/** How far the empty hoist has gone up `sec` seconds after the unhooking (0..1), and by how many metres. */
export const rising = (sec: number): number => ease((sec - 0.3) / 1.8);
export const risen = (sec: number): number => (sec <= 0 ? 0 : 0.02 * ease(sec / 0.3) + (DROP.lift + 0.018) * rising(sec));
/** The sling as drawn, in the motor's frame: narrower and shorter as it is gathered, its full length again as it goes up. */
export function slingShape(k: number, up: number): THREE.Matrix4 { return new THREE.Matrix4().makeTranslation(0, SLING.top, 0).multiply(new THREE.Matrix4().makeScale(1 - (1 - SLING.narrow) * k, 1 - (1 - SLING.short) * k * (1 - up), 1)).multiply(new THREE.Matrix4().makeTranslation(0, -SLING.top, 0)); }
/** Speed of the line of 1914 (m/s) by which the seconds after the unhooking are told from the car's way. */
const PACE = 0.0305;
/** The motor sits in the frame: over this much of the way (m) the left hands leave it. With them on it both men unhooked bent double, head and chest in chain, hook and guard iron (F97). The man at the front takes longer: his arm would pass through his bent side. Estimate. */
const OFF = [0.05, 0.022];
/** From here on his right hand lets go of the nose. */
const LET = 0.16;
/** Part and palms for the two men. */
export function hoisted(q: { phase: HandlingPhase; u: number; slot?: number }, man: Spot, car: Car | null): Held {
  if (!car) return { x: man.x, y: 0, z: man.z, yaw: man.heading, on: "hands", left: null, right: null };
  const { m, a } = hung(car), slot = q.slot ? 1 : 0, u = Math.min(1, Math.max(0, q.u)), w = q.phase === "reach" || q.phase === "grip" ? ease(u) : q.phase === "release" ? 1 - ease(u) : 1, e = m.elements, yaw = Math.atan2(e[8], e[10]);
  const palm = (g: Grip): Palm => { const f = (v: V3): V3 => new THREE.Vector3(...v).transformDirection(m).toArray() as V3; return { p: new THREE.Vector3(...g.p).applyMatrix4(m).toArray() as V3, out: f(g.out), fingers: f(g.fingers), thick: g.thick, w }; };
  // his left hand on the motor, the right one round the chain
  // the fist goes round the chain with the thumb up; the higher it is, the more it points up with the forearm (a level fist would need a wrist bent by 100 degrees)
  const s = Math.sin(man.heading), c = Math.cos(man.heading), p = handChain(car, slot).hand, up = Math.max(0, Math.min(1, (p[1] - (slot ? PLANK.top : 0) - 0.95) / 0.45)) * 0.75, f = Math.cos(up), fist: Palm = { p, out: [c - 0.15 * s, 0, -s - 0.15 * c], fingers: [(s + 0.15 * c) * f, Math.sin(up), (c - 0.15 * s) * f], thick: 0.02, w };
  if (a > DROP.down) { // from the chain to the sling, and with it until the hoist has it
    const k = ease((a - DROP.down) / (DROP.loose - DROP.down)), q = new THREE.Vector3(SLING.side[slot] * SLING.leg * (1 - (1 - SLING.narrow) * gathered(a)), SLING.hold, SLING.at[slot]).applyMatrix4(m), end = slot ? CLEAR_OF_HOIST : DROP.free, off = slot ? DROP.free - 0.008 : DROP.unhook + 0.01;
    q.y += risen((Math.min(a, off) - DROP.unhook) / PACE); /* he opens his hand, it does not go up with the hook */ const out = 6.75 * k * (1 - k) ** 2 * (slot ? 0.18 : 0.06); // in a bow before him: straight across it passed his bent shoulder and the arm flicked over
    fist.p = [p[0] + (q.x - p[0]) * k + s * out, p[1] + (q.y - p[1]) * k, p[2] + (q.z - p[2]) * k + c * out]; fist.w = 1 - ease((a - off) / Math.min(slot ? 0.03 : 0.015, end - off));
  }
  if (slot) return { x: e[12], y: e[13], z: e[14], yaw, on: "hands", left: { ...palm(GEAR), w: a > DROP.down ? 1 - ease((a - DROP.down) / OFF[1]) : w }, right: a > DROP.down ? fist : { ...fist, w }, m };
  const flat = (g: Grip, l: number, n: number, k: number): Palm => ({ ...palm(g), fingers: [l * c + n * s, 0, -l * s + n * c], w: k }), under = q.phase === "regrip" ? 1 - ease((a - LET) / (DROP.front - LET)) : w; // never both at once
  return { x: e[12], y: e[13], z: e[14], yaw, on: "hands", left: flat(FRONT, 0.39, 0.92, a > DROP.down ? 1 - ease((a - DROP.down) / OFF[0]) : w), right: a > DROP.down ? fist : a < DROP.front ? flat(LEAD, 0.2, 0.98, under) : { ...fist, w: q.phase === "regrip" ? ease((a - DROP.front) / (DROP.lower - DROP.front)) : w }, m };
}
