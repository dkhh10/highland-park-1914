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
import { hyp } from "./core/hyp";
import type { Matrix4 } from "three/webgpu";
import { carried } from "./deliver";
import { stand, standOn } from "./cars/car";
import { onRim, steerOf } from "./steer";
import { isBoarding, onBoard } from "./board";
import { crewed, isCrewed } from "./crew";
import { fetched, isFetched } from "./fetch";
import { fromKit, inKit } from "./kit";
import { isMuffler, muffled } from "./muffle";
import { hoisted, isHoisted } from "./hoist";
import type { CarPose, Handling, HandlingPhase } from "./contract";

export type V3 = [number, number, number];
export interface Spot { x: number; z: number; heading: number }
/** A place for a palm, in the part's frame: the point under the middle of the palm, the way the palm faces, the way the straight fingers point. */
export interface Grip { p: V3; out: V3; fingers: V3; /** What the hand closes round (m); 0 = flat. */ thick: number; /** So far (m) behind that point, towards the wrist, the part lies in the palm; 0 if left out. */ back?: number }
/** One palm in the world; `w` 0..1: how far the hand has come from his clip to this place. */
export interface Palm { p: V3; out: V3; fingers: V3; thick: number; w: number; /** Work on a nut: the clip's own hand, only moved by this (m), because the car drifts past a man who stands. */ shift?: V3; /** This hand has let go and takes a new hold while the other one carries (lead, 24 December: at most 0.5 s and 5 cm off the part). The table marks exactly that stretch; the test (contact.ts) reads it here. */ regrip?: true }
export interface Held {
  /** Middle of the part, and the turn about the vertical that takes the part's frame to the world. */
  x: number; y: number; z: number; yaw: number;
  /** Is it in his hands (or under them), or does it still stand in the row or already hang on the car? */
  on: "row" | "floor" | "hands" | "car";
  left: Palm | null; right: Palm | null;
  /** The whole frame, where a turn about the vertical is not enough. */
  m?: Matrix4;
}

export const WHEEL = { r: 0.381, tyre: 0.077, /** Half track; hubs ahead of and behind the middle of the car. */ track: 0.7112, axle: 1.27 } as const;
/** kg. 25 lb with tyre: the figure the work content of op 33 already uses (chassis.B.op33.work, "about 25 lb each"), itself an `estimate`. */
export const MASS = { wheel_f: 11.3, wheel_r: 11.3 } as const;
const DRAPE = (35 * Math.PI) / 180;
/**
 * 1914: he lifts it by the tyre, his hands at ten and two (D487): 45 degrees above the hub (SIDE), the palm a little over the top of the tread to the far side (OVER), the fingers round the
 * tyre and down behind it, the thumbs on his side. There the fingers go straight across the tyre and can close round it, and forearm and hand are nearly in one line; lower down they would lie along the tyre, flat (D483). BACK: the tyre lies so far inside the roots of the fingers, or they touch it before they bend. No source for the hold: estimate.
 */
const SIDE = Math.PI / 4, OVER = (25 * Math.PI) / 180, BACK = 0.04;
/** The hand at the side z (+1, -1 in the wheel's frame; the man is at +x). */
const rim = (z: 1 | -1): Grip => {
  const c = Math.cos(OVER), s = Math.sin(OVER), up = Math.sin(SIDE), wide = z * Math.cos(SIDE), t = WHEEL.tyre / 2, R = WHEEL.r - t;
  const out: V3 = [s, -c * up, -c * wide], f: V3 = [-c, -s * up, -s * wide]; // fingers: away from him and in towards the hub
  return { p: [-out[0] * t + f[0] * BACK, R * up - out[1] * t + f[1] * BACK, R * wide - out[2] * t + f[2] * BACK], out, fingers: f, thick: WHEEL.tyre, back: BACK };
};
/**
 * 1913: he lifts it and carries it before him by two of its wooden spokes, those that rise 30 degrees from the hub to either side, 20 cm out, from below: the fingers go down and away from him, under the spoke and up behind it.
 * At ten and two his arms hung over the top of the wheel he carried, the elbows out like wings (D487). The wheel stands with a spoke level (cars). Estimate.
 */
const SPOKE = Math.PI / 6, OUT = 0.2, HALF = 0.015, HANG = (50 * Math.PI) / 180;
const spoke = (z: 1 | -1): Grip => {
  const n = [Math.cos(SPOKE), -z * Math.sin(SPOKE)], c = Math.cos(HANG), s = Math.sin(HANG), out: V3 = [-s, n[0] * c, n[1] * c];
  return { p: [-out[0] * HALF, OUT * Math.sin(SPOKE) - out[1] * HALF, z * OUT * Math.cos(SPOKE) - out[2] * HALF], out, fingers: [-c, -n[0] * s, -n[1] * s], thick: 2 * HALF };
};
export const GRIPS: Record<"wheel_top" | "wheel_left" | "wheel_right" | "spoke_left" | "spoke_right", Grip> = {
  /** The hand lies over the crown of the tyre, a little to the far side, the wrist above it: flat on top of it his arm was 6 cm too short and he hung over the wheel with one shoulder up (F44). */
  wheel_top: { p: [-0.5 * WHEEL.tyre * Math.sin(DRAPE), WHEEL.r - 0.5 * WHEEL.tyre * (1 - Math.cos(DRAPE)), 0], out: [Math.sin(DRAPE), -Math.cos(DRAPE), 0], fingers: [-Math.cos(DRAPE), -Math.sin(DRAPE), 0], thick: WHEEL.tyre },
  wheel_left: rim(1),
  wheel_right: rim(-1),
  spoke_left: spoke(1),
  spoke_right: spoke(-1),
};

export interface Step { phase: HandlingPhase; /** Seconds at the usual pace, and the shortest a man can do it in. */ s: number; min: number }
/**
 * One wheel of op 33. The seconds add up to what the operation is already made of (sim/params/chassis_estimates.json, elements medium 5.14 less its
 * four paces 2.16, align 1.72, start 3.11 (0.55 of it spent on taking hold: a quarter turn and a squat take a man two seconds: at 1.25 s he dropped into it; the 0.75 s are taken from the run-down), rundown 6.13, tighten 1.73); the walk back to the row is the return walk and the four paces.
 * They are shares of the operation's real length, never a time of their own (D108).
 */
export const STEPS: Record<"wheel", readonly Step[]> = {
  wheel: [
    { phase: "reach", s: 0.4, min: 0.35 }, { phase: "grip", s: 0.25, min: 0.2 }, { phase: "roll", s: 1.35, min: 1.1 }, { phase: "regrip", s: 2, min: 1.5 },
    { phase: "lift", s: 1.3, min: 1.2 }, { phase: "seat", s: 0.8, min: 0.6 }, { phase: "release", s: 0.3, min: 0.25 },
    { phase: "start", s: 2.56, min: 1.6 }, { phase: "rundown", s: 5.38, min: 3 }, { phase: "tighten", s: 1.73, min: 1 },
  ],
};

/** Middle of his body to the wheel's while he lifts it, facing it; the wheel's way out from the hub before it is slid on. */
export const NEAR = 0.38, CLEAR = 0.12;
/** While he rolls it, the wheel runs this far ahead of his body and beside it (men, tried on the body: with the wheel at his hip his wrist would break). */
export const AHEAD = 0.5, BESIDE = 0.33;
/** Height of the hub where `lift` ends when he lifts a wheel to carry it (m, as in the clip), and height and distance before him in which he then carries it: before his chest, the elbows bent. At 0.8 and 0.32 m his thighs went 8.5 cm deep through it with every step (F87). Estimate. */
/** ... and the time in which he brings it up to there as he sets off (ms): later his thighs went through the rim. Estimate. */
const RISE = 600;
export const BORNE = { up: 0.657, y: 1.06, z: 0.44 } as const;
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
/** Share of `regrip` in which he steps up to the wheel and turns to it. */
const stepUp = (u: number): number => part(u, 0, 0.75);

/** Where the hub is that a wheel goes on: car.ts, carMatrix and wheelMatrix, written out (cars/test/handling.test.ts holds them together). */
export function hubOf(c: Pick<CarPose, "x" | "y" | "z" | "heading">, at: string): V3 {
  const k = c.y > 0.02 ? Math.min(1, c.y / 0.27) : 0, q = -0.0106 * k, a0 = endOf(at) * WHEEL.axle, l = sideOf(at) * WHEEL.track, a = a0 * Math.cos(q) + WHEEL.r * Math.sin(q), s = Math.sin(c.heading), o = Math.cos(c.heading);
  return [c.x + a * s + l * o, c.y + 0.0175 * k + WHEEL.r * Math.cos(q) - a0 * Math.sin(q), c.z + a * o - l * s];
}

/**
 * What footing() needs: the wheel's place on the car, the hub's place half way through seat and release (`hub`; until he lifts it, the wheel stands on the floor) and half way through start to tighten
 * (`nut`), and the wheel he takes: the row's end that is nearer to the tail of the car. `heading` is the car's.
 */
export interface Job { at: string; heading: number; hub: { x: number; z: number }; nut: { x: number; z: number }; row: { x: number; z: number }; /** Metres of carrying his time is reckoned for, when not those of `both`. */ paid?: number; /** Way of the wheel's middle instead of the one bend from the row (1913: from the kit beside the car, round its front or back), and whether it comes to the hub going forward along the car. */ path?: readonly { x: number; z: number }[]; fore?: boolean; /** He lifts it at the row, facing the car from its left, and carries it before him: his own way from there to the hub, with the way he faces. */ both?: readonly Spot[] }
/** Side on which the car is of the man who rolls the wheel: left +1, right -1. */
const hand = (at: string, fore?: boolean): 1 | -1 => (fore ? (-sideOf(at) as 1 | -1) : sideOf(at));
const dir = (h: number): [number, number] => [Math.sin(h), Math.cos(h)];
/** Way he faces when he looks at the car from the side of `at`. */
export const facing = (at: string, heading = NORTH): number => wrap(heading - sideOf(at) * (Math.PI / 2));

/** The wheel's way over the floor from the row to its place before the hub: towards the car at first, then along it to its tail. `heading` is the way it rolls. */
function way(j: Job): { x: number; z: number; heading: number; d: number }[] {
  if (j.path) { // in a bend the man goes farther than the wheel beside him: the pace is that of the one who has the longer way
    const w = wayThrough(j.path), side = hand(j.at, j.fore); let d = 0, a = behind(side, w[0].x, w[0].z, w[0].heading);
    return w.map((q, i) => { const b = behind(side, q.x, q.z, q.heading); if (i) d += Math.max(q.d - w[i - 1].d, hyp(b.x - a.x, b.z - a.z)); a = b; return { ...q, d }; });
  }
  const to = facing(j.at, j.heading), [fx, fz] = dir(to), [bx, bz] = dir(j.heading + Math.PI);
  const across = (j.hub.x - j.row.x) * fx + (j.hub.z - j.row.z) * fz - CLEAR, along = (j.hub.x - j.row.x) * bx + (j.hub.z - j.row.z) * bz;
  const res: { x: number; z: number; heading: number; d: number }[] = [], n = 48, p = across * 0.7, q0 = along * 0.65; // one bend: it leaves the row towards the car and comes to the hub along it
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u, a = 3 * v * v * u * p + 3 * v * u * u * across + u * u * u * across, b = 3 * v * u * u * (along - q0) + u * u * u * along;
    const x = j.row.x + fx * a + bx * b, z = j.row.z + fz * a + bz * b, q = res[i - 1];
    res.push({ x, z, heading: 0, d: q ? q.d + hyp(x - q.x, z - q.z) : 0 });
  }
  for (let i = 0; i <= n; i++) { const a = res[Math.max(0, i - 1)], b = res[Math.min(n, i + 1)]; res[i].heading = i === 0 ? to : i === n ? wrap(j.heading + Math.PI) : Math.atan2(b.x - a.x, b.z - a.z); }
  return res;
}
/** A way through these points, with the way it goes and the metres gone at each. */
export function wayThrough(p: readonly { x: number; z: number }[]): { x: number; z: number; heading: number; d: number }[] {
  let d = 0; return p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; if (i) d += hyp(q.x - a.x, q.z - a.z); return { x: q.x, z: q.z, heading: Math.atan2(b.x - a.x, b.z - a.z), d }; });
}
/** The man behind and beside a wheel that rolls towards `heading`. */
function behind(side: 1 | -1, x: number, z: number, heading: number): Spot {
  const [ax, az] = dir(heading), [cx, cz] = dir(heading + side * (Math.PI / 2)); // c: from him to the wheel
  return { x: x - ax * AHEAD - cx * BESIDE, z: z - az * AHEAD - cz * BESIDE, heading };
}
/** Metres a second he rolls it on the average, starting and stopping (1.4 at most; a brisk walk; estimate). */
export const ROLL = 1;
/** The carrier's way with the metres gone at each point: his own or the wheel's before him, whichever has farther to go, so that he takes time for a turn. */
function borne(p: readonly Spot[]): { x: number; z: number; heading: number; d: number }[] {
  let d = 0; const w = (q: Spot): [number, number] => [q.x + Math.sin(q.heading) * NEAR, q.z + Math.cos(q.heading) * NEAR];
  return p.map((q, i) => { if (i) { const a = p[i - 1], u = w(a), v = w(q); d += Math.max(hyp(q.x - a.x, q.z - a.z), hyp(v[0] - u[0], v[1] - u[1])); } return { ...q, d }; });
}
/** Metres the wheel rolls or is carried: `roll` takes rollWay / ROLL seconds, the figure in STEPS is for the nearest wheel. */
export const rollWay = (j: Job): number => { if (j.paid !== undefined) return j.paid; if (j.both) { const b = borne(j.both); return b[b.length - 1].d; } const w = way(j); return w[w.length - 1].d; };

/** Where the man's feet are and which way he faces. From regrip to release, and again from start to tighten, they do not move. */
export function footing(j: Job, phase: HandlingPhase, u: number): Spot {
  const to = facing(j.at, j.heading), side = hand(j.at, j.fore), pace = (l: number): number => { const r = 0.25, v = u < r ? (u * u) / (2 * r) : u > 1 - r ? 1 - r - ((1 - u) * (1 - u)) / (2 * r) : u - r / 2; return (l * v) / (1 - r); }; // starts and stops within a quarter of the time
  if (j.both && !["seat", "release", "start", "rundown", "tighten"].includes(phase)) {
    const b = j.both, h0 = side < 0 ? j.heading : wrap(j.heading + Math.PI), s = behind(side, j.row.x, j.row.z, h0);
    if (phase === "reach" || phase === "grip") return s;
    if (phase === "regrip") { const k = stepUp(u); return { x: mix(s.x, b[0].x, k), z: mix(s.z, b[0].z, k), heading: wrap(h0 + wrap(b[0].heading - h0) * k) }; }
    if (phase === "lift") return { ...b[0] };
    const w = borne(b), d = pace(w[w.length - 1].d); let i = 1; while (i < w.length - 1 && w[i].d < d) i++;
    const p = w[i - 1], q = w[i], k = Math.min(1, Math.max(0, (d - p.d) / (q.d - p.d || 1))); return { x: mix(p.x, q.x, k), z: mix(p.z, q.z, k), heading: wrap(p.heading + wrap(q.heading - p.heading) * k) };
  }
  const w = way(j);
  if (phase === "reach" || phase === "grip") return behind(side, w[0].x, w[0].z, w[0].heading);
  if (phase === "roll" || phase === "move") {
    const d = pace(w[w.length - 1].d);
    let i = 1; while (i < w.length - 1 && w[i].d < d) i++;
    const a = w[i - 1], b = w[i], k = Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d || 1)));
    return behind(side, mix(a.x, b.x, k), mix(a.z, b.z, k), wrap(a.heading + wrap(b.heading - a.heading) * k));
  }
  const q = w[w.length - 1], [fx, fz] = dir(to), e = j.both ? j.both[j.both.length - 1] : { x: q.x - fx * NEAR, z: q.z - fz * NEAR };
  if (phase === "regrip") { const k = stepUp(u), s = behind(side, q.x, q.z, q.heading); return { x: mix(s.x, e.x, k), z: mix(s.z, e.z, k), heading: wrap(q.heading + wrap(to - q.heading) * k) }; }
  if (phase === "lift" || phase === "seat" || phase === "release") return { x: e.x, z: e.z, heading: to };
  // a step along with the car, then he stands again
  const out = STAND - WHEEL.track, k = phase === "start" ? part(u, 0, 0.3) : 1;
  return { x: mix(e.x, j.nut.x - fx * out, k), z: mix(e.z, j.nut.z - fz * out, k), heading: to };
}

/** Middle of the axle nut in the wheel's frame (cars: the hub ends there), and how far before his body it is in the clips wheel_nut and wheel_wrench. */
export const NUT: V3 = [0.086, 0, 0]; const NUT_AHEAD = 0.4;
/** The part's frame in the world. */
const world = (h: Held, q: readonly number[]): V3 => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return [h.x + q[0] * c + q[2] * s, h.y + q[1], h.z - q[0] * s + q[2] * c]; };
const turned = (h: Held, q: readonly number[]): V3 => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c]; };
const palm = (h: Held, g: Grip, w: number): Palm => ({ p: world(h, g.p), out: turned(h, g.out), fingers: turned(h, g.fingers), thick: g.thick, w });
/**
 * The part and the palms in this phase, for the man where he stands. The wheel goes with him while it rolls, stands while he takes hold of both
 * sides, comes up with a short stop where the weight is taken, and slides on. After `release` it belongs to the car.
 */
export function holding(q: Pick<Handling, "phase" | "u" | "at"> & Partial<Pick<Handling, "part" | "slot" | "fore" | "both" | "ms" | "load">>, man: Spot, car: Pick<CarPose, "x" | "y" | "z" | "heading"> | null): Held {
  if (q.load) return carried(q, man);
  if (inKit(q) && car) return fromKit(q, man, car);
  if (isMuffler(q.part)) return muffled(q, man, car);
  if (isFetched(q.part)) return fetched(q, man, car);
  if (isBoarding(q.part)) return onBoard(q, man, car);
  if (isHoisted(q.part)) return hoisted(q, man, car);
  if (isCrewed(q.part)) return crewed(q, man, car);
  if (q.part === "car") return pushing(q.phase, q.u, q.slot ?? 0, man, car);
  const side = hand(q.at, q.fore), u = Math.min(1, Math.max(0, q.u)), at = !!q.both && (q.phase === "regrip" || q.phase === "lift"), to = facing(at ? "fl" : q.at, car?.heading ?? NORTH), done = q.phase === "release" || q.phase === "start" || q.phase === "rundown" || q.phase === "tighten";
  // the wheel is at the hand next to the car: his right on the right side of the car, his left on the left; when he steps up and turns to it, it stays where it is
  const rolls = q.phase === "reach" || q.phase === "grip" || q.phase === "roll" || q.phase === "move" && !q.both, across = rolls ? wrap(man.heading + side * (Math.PI / 2)) : to, [ax, az] = dir(across), [wx, wz] = dir(across - side * (Math.PI / 2));
  const s = rolls ? 0 : q.phase === "regrip" ? stepUp(u) : 1, by = mix(BESIDE, NEAR, s), on = AHEAD * (1 - s); // beside him, ahead of him
  const h: Held = { x: man.x + ax * by + wx * on, y: WHEEL.r, z: man.z + az * by + wz * on, yaw: wrap(across + Math.PI / 2), on: q.phase === "reach" ? "row" : "floor", left: null, right: null };
  const G = GRIPS, top = (w: number): Palm => { // the fingers lie across the tyre, turned a little into his way while he walks
    const p = palm(h, G.wheel_top, w), t = wrap(across - man.heading), f = man.heading + t * 0.8, a = Math.sin(f), c = Math.cos(f), d = a * p.out[0] + c * p.out[2], v: V3 = [a - d * p.out[0], -d * p.out[1], c - d * p.out[2]], l = Math.hypot(...v); p.fingers = [v[0] / l, v[1] / l, v[2] / l]; return p;
  };
  const near = (p: Palm): void => { if (side > 0) h.left = p; else h.right = p; }, far = (p: Palm): void => { if (side > 0) h.right = p; else h.left = p; };
  const L = q.both ? G.spoke_left : G.wheel_left, R = q.both ? G.spoke_right : G.wheel_right, mine = side > 0 ? L : R, other = side > 0 ? R : L;
  if (q.phase === "reach") near(top(ease(u)));
  else if (q.both && (q.phase === "lift" || q.phase === "move" || q.phase === "seat")) {
    // 1913: up from the floor as in 1914, carried before him, let down to the hub, which is no higher than when it stood on the floor, and slid on
    const [fx, fz] = dir(man.heading), hub = car ? hubOf(car, q.at) : null, k = q.phase === "lift" ? 0 : q.phase === "move" || !hub ? 0 : 1, on_ = part(u, 0.62, 1) * k, near_ = q.phase === "move" ? part(u, 0, q.ms ? Math.min(0.3, RISE / q.ms) : 0.2) : k ? 1 - part(u, 0, 0.3) : 0; // it stays up until he bends: let down while he still walked, it was 6 cm beyond his arms
    h.on = "hands"; h.yaw = wrap(man.heading + Math.PI / 2); h.y = q.phase === "lift" ? mix(WHEEL.r + 0.04 * part(u, 0, 0.22), BORNE.up, part(u, 0.47, 1)) : k ? mix(BORNE.y, hub![1], part(u, 0, 0.7)) : mix(BORNE.up, BORNE.y, near_);
    const far_ = mix(NEAR, BORNE.z, near_); h.x = man.x + fx * far_; h.z = man.z + fz * far_; if (k) { h.x = mix(h.x, hub![0], on_); h.z = mix(h.z, hub![2], on_); }
    h.left = palm(h, L, 1); h.right = palm(h, R, 1);
  }
  else if (q.phase === "grip" || q.phase === "roll" || q.phase === "move") near(top(1));
  else if (q.phase === "regrip") {
    const [a, b, c, d] = q.both ? [0.45, 0.82, 0.82, 0.88] : [0.42, 0.76, 0.76, 0.84];
    // he turns with his hand on the tread and goes down when he faces the wheel; one hand holds the wheel before the other lets go of it to take it from above
    far(palm(h, other, part(u, a, b)));
    near(u < d ? top(1 - part(u, c, d)) : palm(h, mine, part(u, d, 1)));
  } else if (car) {
    const hub = hubOf(car, q.at), yaw = wrap(car.heading + (sideOf(q.at) > 0 ? 0 : Math.PI));
    if (done) { h.x = hub[0]; h.y = hub[1]; h.z = hub[2]; h.yaw = yaw; h.on = "car"; }
    else {
      // 0-0.22 up by 4 cm; -0.47 the load is taken; then up to the hub and over to it, clear of the car; `seat` slides it on
      const [fx, fz] = dir(to), up = 0.04 * part(u, 0, 0.22), k = q.phase === "lift" ? part(u, 0.47, 1) : 1, c = q.phase === "lift" ? CLEAR : CLEAR * (1 - ease(u));
      h.on = "hands"; h.y = mix(WHEEL.r + (q.phase === "lift" ? up : 0.04), hub[1], k); h.x = mix(h.x, hub[0] - fx * c, k); h.z = mix(h.z, hub[2] - fz * c, k); h.yaw = yaw;
    }
    if (q.phase === "lift" || q.phase === "seat") { h.left = palm(h, L, 1); h.right = palm(h, R, 1); }
    else if (q.phase === "release") { h.left = palm(h, L, 1); h.right = palm(h, R, 1 - ease(u)); } // one hand holds it on the axle until the nut is fast (D488)
    else { // the nut: 0.40 m before him in the clip; the car takes it past him and his right hand, or the tool in it, goes along
      const w = q.phase === "tighten" ? 1 - part(u, 0.85, 1) : 1, n = world(h, NUT), [fx, fz] = dir(to), dx = n[0] - man.x, dz = n[2] - man.z, a = dx * fx + dz * fz - NUT_AHEAD, l = dx * fz - dz * fx;
      // 1913: his left hand lets go of the spoke and goes, as the clips do, to the tyre above it; the wheel is on the axle. The right one goes to the pocket as the clip has it, and is led to the nut when he is down
      const from = q.both && q.phase === "start" ? u : 1; h.left = from < 0.1 ? palm(h, L, 1 - part(u, 0, 0.1)) : palm(h, G.wheel_left, w * part(from, 0.1, 0.3)); h.right = { ...h.left, p: n, w: w * part(from, 0.2, 0.42), shift: [a * fx + l * fz, 0, a * fz - l * fx] };
    }
  }
  return h;
}

/** The bar of a hand truck: middle, half its thickness and where the hands lie, in the truck's frame (world/blender/stage/cars/plant.py); the palms on top, fingers ahead. Place and way of holding: estimate. */
export const BAR = { y: 0.937, z: -0.974, half: 0.018, x: 0.22, /** Farther than this from the bar he has not reached it (m). */ far: 1 } as const;
/**
 * The man who pushes a truck: both palms on its bar. The clip's hands lie 0.71 m ahead of a man of the figure's own size, but the choreography puts every man at the same distance:
 * a small one ended up to 4 cm short of the bar, a big one 6 cm beyond it. null: no truck within reach.
 */
export function pushedTruck(man: Spot, trucks: readonly Spot[]): Held | null {
  let t: Spot | null = null, near: number = BAR.far;
  for (const q of trucks) { const d = hyp(q.x + BAR.z * Math.sin(q.heading) - man.x, q.z + BAR.z * Math.cos(q.heading) - man.z); if (d < near) { near = d; t = q; } }
  if (!t || Math.cos(t.heading - man.heading) < 0.5) return null;
  const h: Held = { x: t.x, y: 0, z: t.z, yaw: t.heading, on: "car", left: null, right: null }, out: V3 = [0, -0.966, 0.259], fingers: V3 = [0, 0.259, 0.966];
  const on = (x: number): Palm => palm(h, { p: [x, BAR.y - out[1] * BAR.half, BAR.z - out[2] * BAR.half], out, fingers, thick: 2 * BAR.half }, 1);
  h.left = on(BAR.x); h.right = on(-BAR.x); return h;
}
const ROAD = stand();
/** A whole car that men push: `reach` (hands to the grips), `grip` (weight against it, it stands still), `move` (it rolls), `release`. The palms belong to the car, wherever his feet are. */
function pushing(phase: HandlingPhase, u: number, slot: number, man: Spot, car: Pick<CarPose, "x" | "y" | "z" | "heading"> | null): Held {
  const c = car ?? { x: man.x, y: 0, z: man.z, heading: man.heading }, h: Held = { x: c.x, y: c.y, z: c.z, yaw: c.heading, on: "car", left: null, right: null }, g = PUSH[slot], w = phase === "reach" ? ease(u) : phase === "release" ? 1 - ease(u) : 1;
  // the sill and the street lie lower than the floor and each axle stands on its own ground: the grips go with the car as it is drawn
  const e = car ? standOn(car as CarPose, (car as CarPose).stage === "started" ? "1914" : "1913", true, ROAD).m.elements : null, palm = (_: Held, q: Grip, k: number): Palm => ({ p: [0, 1, 2].map((i) => e![i] * q.p[0] + e![4 + i] * q.p[1] + e![8 + i] * q.p[2] + e![12 + i]) as V3, out: turned(h, q.out), fingers: turned(h, q.fingers), thick: q.thick, w: k });
  if (car && g) { const s = steerOf(car); h.left = g.left && palm(h, g.on.left === "steering" ? onRim(g.left, s) : g.left, w); h.right = palm(h, g.on.right === "steering" ? onRim(g.right, s) : g.right, w); }
  return h;
}
/** Phases in which the part is on the car and he works on it as on any other part: his feet follow the drifting car in steps of their own (men/stance.ts). */
export const FREE: ReadonlySet<HandlingPhase> = new Set<HandlingPhase>(["start", "rundown", "tighten"]);
/** Point his hands work at, for the clips that still go by one point (ManPose.target). */
export function workPoint(h: Held, phase: HandlingPhase): V3 {
  if (phase === "start" || phase === "rundown" || phase === "tighten") return world(h, NUT);
  if (h.left && h.right && h.left.w > 0.5 && h.right.w > 0.5) return [(h.left.p[0] + h.right.p[0]) / 2, (h.left.p[1] + h.right.p[1]) / 2, (h.left.p[2] + h.right.p[2]) / 2];
  return (h.left ?? h.right)?.p.slice() as V3 ?? [h.x, h.y + WHEEL.r, h.z];
}
/** Wheels stand in the row with their hubs one behind the other: hub length 14.2 cm in the model. A full row has 20: with 72 in stock nobody needs those lying behind it. */
export const ROW_PITCH = 0.145, ROW_FULL = 20;
/** Wheel i (0 = the southernmost, which goes next) of a row of `count` whose full south end is at z; nobody sets them up along a string. */
export function rowPlace(x: number, z: number, count: number, i: number): { x: number; z: number } {
  const k = Math.min(count, ROW_FULL) - 1 - i, q = Math.sin(k * 91.7 + x * 3.1) * 437.5; return { x: x + 0.1 * (q - Math.floor(q) - 0.5), z: z - (ROW_FULL - 1 - k) * ROW_PITCH };
}

/** The finished chassis of 1913 is pushed out by two men (S001 p.136: "pushed along by hand"; who steers, and where they take hold: estimate).
 *  Places and grips in the car's frame: x to its left, y up, z ahead, origin on the floor under its middle. Slot 0 walks at the left between the wheels, level with the
 *  steering wheel (behind it his foot would come under the rear wheel, F38): the right hand steers on its rim, the left arm swings; slot 1 is behind, the heels of both hands against the upper edge of the rear cross member.
 *  Where columns leave no room at its side, 2 and 3 push behind it next to each other and nobody steers. */
export const PUSH: readonly { x: number; z: number; /** Turned from the car's heading, towards the car (rad). */ turn: number; /** null: this hand is free. */ left: Grip | null; right: Grip; on: { left: string; right: string } }[] = [
  { x: 0.8, z: -0.25, turn: -0.2, on: { left: "", right: "steering" },
    left: null,   // the dash board is 0.9 m from that shoulder, his arm 0.6 m (men)
    right: { p: [0.3665, 1.3107, -0.077], out: [0, -0.6428, 0.766], fingers: [-0.8693, 0.3785, 0.3176], thick: 0.025 } },
  { x: 0, z: -2.03, turn: 0, on: { left: "frame", right: "frame" },
    // on the upper rear edge, the fingers over the top: flat against the member the wrist would have to bend past 110 degrees (men, tried on the body)
    left: { p: [0.16, 0.728, -1.341], out: [0, -0.7071, 0.7071], fingers: [-0.1, 0.7036, 0.7036], thick: 0 },
    right: { p: [-0.16, 0.728, -1.341], out: [0, -0.7071, 0.7071], fingers: [0.1, 0.7036, 0.7036], thick: 0 } },
  ...([1, -1] as const).map((m) => {
    const edge = (x: number, y: number, f: number): Grip => ({ p: [m * x, y, -1.341], out: [0, -0.7071, 0.7071], fingers: [f, 0.7036, 0.7036], thick: 0 }), inner = edge(0.14, 0.741, m * 0.1), outer = edge(0.41, 0.637, m * -0.1);
    return { x: m * 0.3, z: -2.03, turn: 0, on: { left: "frame", right: "frame" }, left: m > 0 ? outer : inner, right: m > 0 ? inner : outer };
  }),
];
