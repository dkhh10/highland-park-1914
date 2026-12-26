// Steering of the Model T: how the front wheels and the steering wheel stand for a turn of the front wheels (CarPose.steer, rad, positive to the car's left).
// Car's frame: x to its left, y up, z ahead. King bolts 48 in apart, column 40 degrees to the floor: world/blender/stage/cars/car.py (S131 Fig. 4, Fig. 32).
type V3 = [number, number, number];
const IN = 0.0254;
/** From the car's middle to a king bolt (m). */
export const KING = 24 * IN;
/** Middle of the steering wheel, and the column's axis, up towards the driver. */
export const HUB: V3 = [8.3 * IN, 54 * IN, -0.4 * IN], AXIS: V3 = [0, Math.sin((40 * Math.PI) / 180), -Math.cos((40 * Math.PI) / 180)];
/** Turns of the steering wheel for one of the front wheels: the planet gears under the wheel (S131 pp.127-128, Fig. 35: same direction, slower, no figure given; 4 to 1 is an estimate). */
export const RATIO = 4;
/** A hand goes along with the rim so far (rad); beyond it the rim slips through it (estimate). */
export const HAND = 0.6;
export const steerOf = (car: object | null): number => (car as { steer?: number } | null)?.steer ?? 0;
/** Turn of the steering wheel about AXIS: seen from the driver's seat it goes anticlockwise for a turn to the left. */
export const wheelTurn = (steer: number): number => steer * RATIO;
/** v turned about the column by a (rad). */
export function about(v: V3, a: number): V3 {
  const [x, y, z] = AXIS, c = Math.cos(a), s = Math.sin(a), d = (v[0] * x + v[1] * y + v[2] * z) * (1 - c);
  return [v[0] * c + (y * v[2] - z * v[1]) * s + x * d, v[1] * c + (z * v[0] - x * v[2]) * s + y * d, v[2] * c + (x * v[1] - y * v[0]) * s + z * d];
}
/** A grip on the rim when the wheel stands otherwise than straight ahead. */
export function onRim<G extends { p: V3; out: V3; fingers: V3 }>(g: G, steer: number): G {
  const a = Math.max(-HAND, Math.min(HAND, wheelTurn(steer))), q = about([g.p[0] - HUB[0], g.p[1] - HUB[1], g.p[2] - HUB[2]], a); return { ...g, p: [q[0] + HUB[0], q[1] + HUB[1], q[2] + HUB[2]], out: about(g.out, a), fingers: about(g.fingers, a) };
}
