// The driver of 1914 gets on the finished chassis (D259). There is no body yet: "The driver is sitting on the gasoline tank"
// (S001 p.148, caption of R016). He steps up on the iron that carries the running board, one hand on the rim of the steering wheel and one on the tank, brings the
// other leg over the frame and sits down looking ahead. No source describes how he got on: way, holds and times are an estimate.
// Car's frame: x to its left, y up, z ahead. From the car's right (line 2) the hands change places and he holds the dash instead of the wheel.
import type { CarPose, Handling, HandlingPhase } from "./contract";
import type { Grip, Held, Palm, Spot } from "./handling";

type V3 = [number, number, number];
type Car = Pick<CarPose, "x" | "y" | "z" | "heading">;
/** Seconds; the car waits for him anyway. */
export const BOARD_STEPS = { reach: 0.6, grip: 0.3, lift: 1.1, move: 1.4, seat: 0.8, release: 0.5 } as const;
/** Where he touches the seat, and where his foot stands on the iron. */
export const TANK_SEAT: V3 = [0.2, 0.92, -0.3], IRON: V3 = [0.6, 0.44, 0.075];
interface Way { /** Grips of the hand towards the front and of the hand towards the tail. */ fore: Grip & { on: string }; aft: Grip & { on: string }; /** The front hand once he sits, if it changes its grip. */ sat?: Grip & { on: string }; /** x sign of his side. */ side: 1 | -1 }
// The left hand takes the rim twice: from outside while he stands beside the car, and as a driver holds it when he sits. No wrist follows one grip through the turn of his body; he lets go as he swings over.
const rim: Way["fore"] = { on: "steering", p: [0.3574, 1.3123, -0.0465], out: [0.692, -0.721, 0.039], fingers: [0.52, 0.46, -0.72], thick: 0.025 }, drive: Way["fore"] = { on: "steering", p: [0.3512, 1.318, -0.0827], out: [0.439, -0.757, 0.483], fingers: [-0.731, 0.012, 0.683], thick: 0.025 };
const drum = (side: 1 | -1): Way["aft"] => ({ on: "tank", p: [side * 0.3, 0.927, -0.229], out: [0, -1, 0], fingers: [-side, 0, 0], thick: 0 });
const board: Way["fore"] = { on: "dash", p: [-0.3, 1.181, 0.56], out: [0, -1, 0], fingers: [0.5, 0, 0.866], thick: 0 };
export const WAYS: Record<"l" | "r", Way> = { l: { fore: rim, sat: drive, aft: drum(1), side: 1 }, r: { fore: board, aft: drum(-1), side: -1 } };
export const isBoarding = (part: string | undefined): boolean => part === "driver";
const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** One foot: the sole's middle, and whether it stands. */
export interface Foot { p: V3; down: boolean }
/**
 * His origin (soles while he stands, the seat while he sits), the turn from the car's heading, the middle of his hips and both soles, in the car's frame.
 * lift: the foot next to the front goes on the iron (0 to 0.4), then he pushes himself up on it. move: the other leg over the frame while he turns ahead.
 * seat: he lets himself down on the tank, and the first foot follows inside.
 */
export function boarding(at: "l" | "r", phase: HandlingPhase, u: number): { p: V3; turn: number; hips: V3; first: Foot; second: Foot } {
  const s = WAYS[at].side, m = (v: V3): V3 => [v[0] * s, v[1], v[2]], face = -s * Math.PI / 2;
  const floor: V3 = m([0.74, 0, 0.08]), up: V3 = m([0.56, 0.44, 0.05]), over: V3 = [0.2 + (s < 0 ? -0.22 : 0), 0.62, -0.34], high = 1.16; // his hips go behind the steering wheel, over the tank, before they go across: 12 cm behind the middle he stood with his trunk in the column (F77)
  const f0 = m([0.72, 0, 0.19]), iron = m(IRON), f1: V3 = [0.24, 0.6, 0.36], g0 = m([0.72, 0, -0.04]), g1: V3 = [0, 0.7, 0.32];
  const stand = (p: V3): V3 => [p[0], p[1] + 0.93, p[2]], sit: V3 = [TANK_SEAT[0], TANK_SEAT[1] + 0.1, TANK_SEAT[2]], arch = (a: V3, b: V3, k: number, h: number): V3 => { const q = mix(a, b, ease(k)); q[1] += h * Math.sin(Math.PI * Math.min(1, Math.max(0, k))); return q; };
  if (phase === "reach" || phase === "grip") return { p: floor, turn: face, hips: stand(floor), first: { p: f0, down: true }, second: { p: g0, down: true } };
  if (phase === "lift") { const k = ease((u - 0.38) / 0.62), p = mix(floor, up, k); return { p, turn: face, hips: stand(p), first: { p: arch(f0, iron, u / 0.4, 0.12), down: u >= 0.4 }, second: { p: arch(g0, m([0.66, 0.37, -0.04]), (u - 0.55) / 0.45, 0), down: u < 0.55 } }; }
  if (phase === "move") { const k = ease(u), back = ease(u / 0.6), way = (a: V3, b: V3): V3 => { const q = mix(a, b, k); q[2] = a[2] + (b[2] - a[2]) * back; return q; }, p = way(up, over); return { p, turn: face * (1 - ease((u - 0.1) / 0.9)), hips: way(stand(up), [over[0], high, over[2]]), first: { p: iron, down: true }, second: { p: arch(m([0.66, 0.37, -0.04]), g1, u / 0.85, 0.34), down: u >= 0.85 } }; }
  const k = phase === "seat" ? ease(u) : 1; return { p: mix(over, TANK_SEAT, k), turn: 0, hips: mix([over[0], high, over[2]], sit, k), first: { p: arch(iron, f1, phase === "seat" ? (u - 0.1) / 0.8 : 1, 0.3), down: phase !== "seat" || u >= 0.9 }, second: { p: g1, down: true } };
}
/** Origin and heading in the world. */
export function boardSpot(at: "l" | "r", car: Car, phase: HandlingPhase, u: number): Spot & { y: number } {
  const b = boarding(at, phase, u), s = Math.sin(car.heading), c = Math.cos(car.heading); return { x: car.x + b.p[2] * s + b.p[0] * c, y: car.y + b.p[1], z: car.z + b.p[2] * c - b.p[0] * s, heading: car.heading + b.turn };
}
/** His hands: both hold from grip on; the hand at the tail pushes off and lets go while he straightens up on the iron (the tank is then an arm and a half below his shoulder), the one at the front when he sits; the dash he lets go as he lets himself down, or his arm drew him into the steering column (F77). */
export function onBoard(q: Pick<Handling, "phase" | "u" | "at">, man: Spot, car: Car | null): Held {
  const h: Held = { x: man.x, y: 0, z: man.z, yaw: man.heading, on: "car", left: null, right: null }; if (!car) return h;
  const W = WAYS[q.at === "r" ? "r" : "l"], s = Math.sin(car.heading), c = Math.cos(car.heading), u = Math.min(1, Math.max(0, q.u)), on = q.phase === "reach" ? ease(u) : 1;
  const dir = (v: V3): V3 => [v[2] * s + v[0] * c, v[1], v[2] * c - v[0] * s], palm = (g: Grip, w: number): Palm => { const p = dir(g.p); return { p: [car.x + p[0], car.y + p[1], car.z + p[2]], out: dir(g.out), fingers: dir(g.fingers), thick: g.thick, w }; };
  const sits = q.phase === "seat" || q.phase === "release", hold = !W.sat ? (q.phase === "seat" ? 1 - ease(u / 0.45) : q.phase === "release" ? 0 : on) : q.phase === "release" ? 1 - ease(u) : q.phase === "move" ? 1 - ease((u - 0.02) / 0.42) : q.phase === "seat" ? ease((u - 0.1) / 0.5) : on;
  const fore = palm((sits && W.sat) || W.fore, hold), aft = palm(W.aft, q.phase === "lift" ? 1 - ease((u - 0.4) / 0.35) : q.phase === "move" || q.phase === "seat" || q.phase === "release" ? 0 : on);
  h.x = car.x; h.y = car.y; h.z = car.z; h.yaw = car.heading; if (W.side > 0) { h.left = fore; h.right = aft; } else { h.right = fore; h.left = aft; } return h;
}
