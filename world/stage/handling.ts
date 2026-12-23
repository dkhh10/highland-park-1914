// Parts in a man's hands (D259): the one truth for the men, the parts, the choreography and the test.
// GRIPS says where a part can be held, STEPS how an operation runs, footing() where the man stands, holding() where the part is
// and where his palms lie on it. Pure sums, no three.js, no memory: the same input gives the same picture at any speed.
//
// Part frame of a wheel: x along the axle, away from the car (towards the man), y up, z = his left while he faces the wheel.
// This is the frame cars/car.ts hangs the wheels in. Metres, seconds, radians.
//
// Sources. S001 p.149, op 33: "Two men. Put on wheels, place wheel nuts." R013 (S001 p.146, leaf 169): wheels stand on their treads in a
// row beside the line, a man keeps two upright with a hand on each. S143: front wheels first. No source describes the way a wheel
// was taken up, so every grip, path and share below is an `estimate` (hand work on a part of this size and weight).
import type { CarPose, Handling, HandlingPhase } from "./contract";

export type V3 = [number, number, number];
export interface Spot { x: number; z: number; heading: number }
/** A place for a palm, in the part's frame: the point under the middle of the palm, the way the palm faces, the way the straight fingers point. */
export interface Grip { p: V3; out: V3; fingers: V3; /** What the hand closes round (m); 0 = flat. */ thick: number }
/** One palm in the world; `w` 0..1: how far the hand has come from his clip to this place. */
export interface Palm { p: V3; out: V3; fingers: V3; thick: number; w: number }
export interface Held {
  /** Middle of the part, and the turn about the vertical that takes the part's frame to the world. */
  x: number; y: number; z: number; yaw: number;
  /** Is it in his hands (or under them), or does it still stand in the row or already hang on the car? */
  on: "row" | "floor" | "hands" | "car";
  left: Palm | null; right: Palm | null;
}

export const WHEEL = { r: 0.381, tyre: 0.077, /** Half track; hubs ahead of and behind the middle of the car. */ track: 0.7112, axle: 1.27 } as const;
/** kg. 25 lb with tyre: the figure the work content of op 33 already uses (chassis.B.op33.work, "about 25 lb each"), itself an `estimate`. */
export const MASS = { wheel_f: 11.3, wheel_r: 11.3 } as const;
/** A little below the middle, so that the weight lies in the hands and is not held by friction alone (men, 25 degrees; estimate). */
const LOW = (25 * Math.PI) / 180, gy = -WHEEL.r * Math.sin(LOW), gz = WHEEL.r * Math.cos(LOW);
export const GRIPS: Record<"wheel_top" | "wheel_left" | "wheel_right" | "wheel_nut", Grip> = {
  wheel_top: { p: [0, WHEEL.r, 0], out: [0, -1, 0], fingers: [-1, 0, 0], thick: WHEEL.tyre },
  wheel_left: { p: [0, gy, gz], out: [0, Math.sin(LOW), -Math.cos(LOW)], fingers: [-1, 0, 0], thick: WHEEL.tyre },
  wheel_right: { p: [0, gy, -gz], out: [0, Math.sin(LOW), Math.cos(LOW)], fingers: [-1, 0, 0], thick: WHEEL.tyre },
  /** Fingertips on the axle nut, the palm a hand's length behind them. */
  wheel_nut: { p: [0.19, -0.03, 0], out: [-0.35, 0.94, 0], fingers: [-0.94, -0.35, 0], thick: 0.04 },
};

export interface Step { phase: HandlingPhase; /** Seconds at the usual pace, and the shortest a man can do it in. */ s: number; min: number }
/**
 * One wheel of op 33. The seconds add up to what the operation is already made of (sim/params/chassis_estimates.json, elements medium 5.14 less its
 * four paces 2.16, align 1.72, start 3.11, rundown 6.13, tighten 1.73); the walk back to the row is the return walk and the four paces.
 * They are shares of the operation's real length, never a time of their own (D108).
 */
export const STEPS: Record<"wheel", readonly Step[]> = {
  wheel: [
    { phase: "reach", s: 0.4, min: 0.35 }, { phase: "grip", s: 0.25, min: 0.2 }, { phase: "roll", s: 1.35, min: 1.1 }, { phase: "regrip", s: 0.7, min: 0.5 },
    { phase: "lift", s: 1.3, min: 1.2 }, { phase: "seat", s: 0.8, min: 0.6 }, { phase: "release", s: 0.3, min: 0.25 },
    { phase: "start", s: 3.11, min: 1.6 }, { phase: "rundown", s: 6.13, min: 3 }, { phase: "tighten", s: 1.73, min: 1 },
  ],
};

/** Middle of his body to the wheel's while it stands beside or before him; the wheel's way out from the hub before it is slid on. */
export const NEAR = 0.38, CLEAR = 0.12;
/** His distance from the line's axis at the hub, and at the nut. */
export const STAND = WHEEL.track + CLEAR + NEAR;
const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
const part = (u: number, a: number, b: number): number => ease((u - a) / (b - a));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Which side of the car: left +1, right -1; front axle +1, rear -1. */
export const sideOf = (at: string): 1 | -1 => (at[1] === "l" ? 1 : -1);
const endOf = (at: string): 1 | -1 => (at[0] === "f" ? 1 : -1);
const NORTH = Math.PI;

/** Where the hub is that a wheel goes on: car.ts, carMatrix and wheelMatrix, written out (cars/test/handling.test.ts holds them together). */
export function hubOf(c: Pick<CarPose, "x" | "y" | "z" | "heading">, at: string): V3 {
  const k = c.y > 0.02 ? Math.min(1, c.y / 0.27) : 0, q = -0.0106 * k, a0 = endOf(at) * WHEEL.axle, l = sideOf(at) * WHEEL.track, a = a0 * Math.cos(q) + WHEEL.r * Math.sin(q), s = Math.sin(c.heading), o = Math.cos(c.heading);
  return [c.x + a * s + l * o, c.y + 0.0175 * k + WHEEL.r * Math.cos(q) - a0 * Math.sin(q), c.z + a * o - l * s];
}

/**
 * What footing() needs: the wheel's place on the car, the hub's place half way through regrip to release (`hub`) and half way through start to tighten
 * (`nut`), and the wheel he takes: the row's end that is nearer to the tail of the car. `heading` is the car's.
 */
export interface Job { at: string; heading: number; hub: { x: number; z: number }; nut: { x: number; z: number }; row: { x: number; z: number } }
const dir = (h: number): [number, number] => [Math.sin(h), Math.cos(h)];
/** Way he faces when he looks at the car from the side of `at`. */
export const facing = (at: string, heading = NORTH): number => wrap(heading - sideOf(at) * (Math.PI / 2));

/** The way from the row to the hub: towards the car at first, then along it to its tail; the wheel keeps at his side next to the car. Sampled once per call. */
function way(j: Job): { x: number; z: number; heading: number; d: number }[] {
  const to = facing(j.at, j.heading), [fx, fz] = dir(to), [bx, bz] = dir(j.heading + Math.PI), out = STAND - WHEEL.track;
  const p0 = { x: j.row.x + bx * NEAR, z: j.row.z + bz * NEAR }, p1 = { x: j.hub.x - fx * out, z: j.hub.z - fz * out };
  const across = (p1.x - p0.x) * fx + (p1.z - p0.z) * fz, along = (p1.x - p0.x) * bx + (p1.z - p0.z) * bz, long = along > 0.9, c = long ? 0.35 : across, e = long ? 0.45 : along;
  const res: { x: number; z: number; heading: number; d: number }[] = [], n = 48;
  for (let i = 0; i <= n; i++) {
    let a: number, b: number; // across and along
    const u = i / n;
    if (!long) { a = c * (1 - (1 - u) * (1 - u)); b = e * u * u; }
    else if (u < 0.4) { const v = u / 0.4; a = c * (1 - (1 - v) * (1 - v)); b = e * v * v; }
    else { const v = (u - 0.4) / 0.6; a = mix(c, across, ease(v)); b = mix(e, along, v); }
    const x = p0.x + fx * a + bx * b, z = p0.z + fz * a + bz * b;
    res.push({ x, z, heading: 0, d: 0 });
  }
  for (let i = 0; i <= n; i++) { const a = res[Math.max(0, i - 1)], b = res[Math.min(n, i + 1)]; res[i].heading = i === 0 ? to : i === n ? wrap(j.heading + Math.PI) : Math.atan2(b.x - a.x, b.z - a.z); }
  // d is the way of the wheel, which runs on the outside of his turn
  const q = sideOf(j.at) * (Math.PI / 2), at = (i: number): [number, number] => { const [x, z] = dir(res[i].heading + q); return [res[i].x + x * NEAR, res[i].z + z * NEAR]; };
  for (let i = 1; i <= n; i++) { const a = at(i - 1), b = at(i); res[i].d = res[i - 1].d + Math.hypot(b[0] - a[0], b[1] - a[1]); }
  return res;
}
/** Metres a second he rolls it on the average, starting and stopping (1.4 at most; a brisk walk; estimate). */
export const ROLL = 1.05;
/** Metres the wheel rolls: `roll` takes rollWay / ROLL seconds, the figure in STEPS is for the nearest wheel. */
export const rollWay = (j: Job): number => { const w = way(j); return w[w.length - 1].d; };

/** Where the man's feet are and which way he faces. From regrip to release, and again from start to tighten, they do not move. */
export function footing(j: Job, phase: HandlingPhase, u: number): Spot {
  const w = way(j), to = facing(j.at, j.heading);
  if (phase === "reach" || phase === "grip") return { x: w[0].x, z: w[0].z, heading: to };
  if (phase === "roll" || phase === "move") {
    const L = w[w.length - 1].d, r = 0.25, v = u < r ? (u * u) / (2 * r) : u > 1 - r ? 1 - r - ((1 - u) * (1 - u)) / (2 * r) : u - r / 2, d = (L * v) / (1 - r); // starts and stops within a quarter of the time
    let i = 1; while (i < w.length - 1 && w[i].d < d) i++;
    const a = w[i - 1], b = w[i], k = Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d || 1)));
    return { x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), heading: wrap(a.heading + wrap(b.heading - a.heading) * k) };
  }
  const e = w[w.length - 1];
  if (phase === "regrip") return { x: e.x, z: e.z, heading: wrap(e.heading + wrap(to - e.heading) * part(u, 0, 0.55)) };
  if (phase === "lift" || phase === "seat" || phase === "release") return { x: e.x, z: e.z, heading: to };
  // a step along with the car, then he stands again
  const [fx, fz] = dir(to), out = STAND - WHEEL.track, k = phase === "start" ? part(u, 0, 0.3) : 1;
  return { x: mix(e.x, j.nut.x - fx * out, k), z: mix(e.z, j.nut.z - fz * out, k), heading: to };
}

/** The part's frame in the world. */
const world = (h: Held, q: readonly number[]): V3 => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return [h.x + q[0] * c + q[2] * s, h.y + q[1], h.z - q[0] * s + q[2] * c]; };
const turned = (h: Held, q: readonly number[]): V3 => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c]; };
const palm = (h: Held, g: Grip, w: number): Palm => ({ p: world(h, g.p), out: turned(h, g.out), fingers: turned(h, g.fingers), thick: g.thick, w });
/** A hand on its way from one grip to the next round the tyre, clear of it in the middle of the way. */
function between(h: Held, a: Grip, b: Grip, k: number, r: number): Palm {
  const A = Math.atan2(a.p[1], a.p[2]), t = A + wrap(Math.atan2(b.p[1], b.p[2]) - A) * k, R = r + 0.06 * Math.sin(Math.PI * k);
  return palm(h, { p: [0, R * Math.sin(t), R * Math.cos(t)], out: [0, -Math.sin(t), -Math.cos(t)], fingers: a.fingers, thick: a.thick }, 1);
}

/**
 * The part and the palms in this phase, for the man where he stands. The wheel goes with him while it rolls, stands while he takes hold of both
 * sides, comes up with a short stop where the weight is taken, and slides on. After `release` it belongs to the car.
 */
export function holding(q: Pick<Handling, "phase" | "u" | "at">, man: Spot, car: Pick<CarPose, "x" | "y" | "z" | "heading"> | null): Held {
  const side = sideOf(q.at), u = Math.min(1, Math.max(0, q.u)), to = facing(q.at, car?.heading ?? NORTH), done = q.phase === "release" || q.phase === "start" || q.phase === "rundown" || q.phase === "tighten";
  // the wheel is at the hand next to the car: his right on the right side of the car, his left on the left; when he turns to it, it stays where it is
  const across = q.phase === "reach" || q.phase === "grip" || q.phase === "roll" || q.phase === "move" ? wrap(man.heading + side * (Math.PI / 2)) : to, [ax, az] = dir(across);
  const h: Held = { x: man.x + ax * NEAR, y: WHEEL.r, z: man.z + az * NEAR, yaw: wrap(across + Math.PI / 2), on: q.phase === "reach" ? "row" : "floor", left: null, right: null };
  const G = GRIPS, top = (w: number): Palm => { // the fingers lie across the tyre, turned a little into his way while he walks
    const p = palm(h, G.wheel_top, w), t = wrap(across - man.heading), f = man.heading + t * 0.5; p.fingers = [Math.sin(f), 0, Math.cos(f)]; return p;
  };
  const near = (p: Palm): void => { if (side > 0) h.left = p; else h.right = p; }, far = (p: Palm): void => { if (side > 0) h.right = p; else h.left = p; };
  const mine = side > 0 ? G.wheel_left : G.wheel_right, other = side > 0 ? G.wheel_right : G.wheel_left;
  if (q.phase === "reach") near(top(ease(u)));
  else if (q.phase === "grip" || q.phase === "roll" || q.phase === "move") near(top(1));
  else if (q.phase === "regrip") {
    far(palm(h, other, part(u, 0.3, 0.62)));
    near(u < 0.62 ? top(1) : between(h, G.wheel_top, mine, part(u, 0.62, 0.97), WHEEL.r));
  } else if (car) {
    const hub = hubOf(car, q.at), yaw = wrap(car.heading + (side > 0 ? 0 : Math.PI));
    if (done) { h.x = hub[0]; h.y = hub[1]; h.z = hub[2]; h.yaw = yaw; h.on = "car"; }
    else {
      // 0-0.22 up by 4 cm; -0.47 the load is taken; then up to the hub and over to it, clear of the car; `seat` slides it on
      const [fx, fz] = dir(to), up = 0.04 * part(u, 0, 0.22), k = q.phase === "lift" ? part(u, 0.47, 1) : 1, c = q.phase === "lift" ? CLEAR : CLEAR * (1 - ease(u));
      h.on = "hands"; h.y = mix(WHEEL.r + (q.phase === "lift" ? up : 0.04), hub[1], k); h.x = mix(h.x, hub[0] - fx * c, k); h.z = mix(h.z, hub[2] - fz * c, k); h.yaw = yaw;
    }
    if (q.phase === "lift" || q.phase === "seat") { h.left = palm(h, G.wheel_left, 1); h.right = palm(h, G.wheel_right, 1); }
    else if (q.phase === "release") { h.left = palm(h, G.wheel_left, 1 - ease(u)); h.right = palm(h, G.wheel_right, 1 - ease(u)); }
    else if (q.phase === "start") { const w = part(u, 0, 0.2) * (1 - part(u, 0.9, 1)); h.right = palm(h, G.wheel_nut, w); h.left = palm(h, G.wheel_top, w); }
    // rundown and tighten: both hands are on the tool, which belongs to the men's clip
  }
  return h;
}

/** Point his hands work at, for the clips that still go by one point (ManPose.target). */
export function workPoint(h: Held, phase: HandlingPhase): V3 {
  if (phase === "start" || phase === "rundown" || phase === "tighten") return world(h, [0.1, 0, 0]);
  if (h.left && h.right && h.left.w > 0.5 && h.right.w > 0.5) return [(h.left.p[0] + h.right.p[0]) / 2, (h.left.p[1] + h.right.p[1]) / 2, (h.left.p[2] + h.right.p[2]) / 2];
  return (h.left ?? h.right)?.p.slice() as V3 ?? [h.x, h.y + WHEEL.r, h.z];
}
/** Wheels stand in the row with their hubs one behind the other: hub length 14.2 cm in the model. */
export const ROW_PITCH = 0.145;
