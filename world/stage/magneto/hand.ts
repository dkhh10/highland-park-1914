// Hands on small parts. A hold is worked out once per body in the axes of his own rest hand (across: index to little finger, along the fingers,
// out of the palm; origin: skin in the middle of the palm), against the real size of what is held. What comes out is the bend of every finger
// joint and the point of the hand that lies on the part, so the choreography only says where that point is and which way the hand faces.
import { ARM_BONES, ARMS, type Arm } from "../men/palm";
import { JOINTS, TIPS } from "./joints";
import table from "./holds.json";

export type V = [number, number, number]; export type M = number[];   // 3 x 3, row by row
export type Side = "L" | "R";
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V): number => Math.hypot(a[0], a[1], a[2]), unit = (a: V): V => mul(a, 1 / (len(a) || 1)), mix = (a: V, b: V, k: number): V => add(mul(a, 1 - k), b, k);
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mv = (m: M, v: V): V => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const mm = (a: M, b: M): M => { const o: M = []; for (let i = 0; i < 9; i += 3) for (let j = 0; j < 3; j++) o.push(a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6]); return o; };
export const about = (n: V, a: number): M => { const c = Math.cos(a), s = Math.sin(a), e = 1 - c, [x, y, z] = n; return [c + x * x * e, x * y * e - z * s, x * z * e + y * s, y * x * e + z * s, c + y * y * e, y * z * e - x * s, z * x * e - y * s, z * y * e + x * s, c + z * z * e]; };
const ONE: M = [1, 0, 0, 0, 1, 0, 0, 0, 1], RAD = Math.PI / 180;

/** Bends (degrees): index to little finger three joints each, thumb (base across, middle, tip, base down), spread of the four fingers. */
export type Bends = number[];
export const N = 20;
/** Flesh from the middle of the last bone to the pad (m), and half the thickness of a finger per joint (crowdclips.py). */
const PAD = 0.0085, THICK = [0.0098, 0.0088, 0.0078];

interface Rest { arm: Arm; k: V; f: V; n: V; q: V[][]; first: number }
const rests = new Map<string, Rest>();
function rest(body: string, side: Side): Rest {
  const id = body + side, have = rests.get(id); if (have) return have;
  const arm = ARMS[body][side], first = ARM_BONES[side].fingers[0], q: V[][] = []; for (let i = 0; i < 5; i++) q.push([0, 1, 2].map((j) => [...JOINTS[body][first + i * 3 + j]] as V).concat([[...TIPS[body][side][i]] as V]));
  const f = unit([...arm.fingers] as V), n0 = [...arm.out] as V, n = unit(add(n0, f, -dot(n0, f))); let k = cross(n, f); if (dot(k, [...arm.across] as V) < 0) k = mul(k, -1);
  const r = { arm, k, f, n, q, first }; rests.set(id, r); return r;
}
/** From the hand's own axes to its rest pose, and a direction there. */
const place = (r: Rest, p: V): V => add(add(add([...r.arm.palm] as V, r.k, p[0]), r.f, p[1]), r.n, p[2]);
const own = (r: Rest, p: V): V => { const d = sub(p, [...r.arm.palm] as V); return [dot(d, r.k), dot(d, r.f), dot(d, r.n)]; };
const dirOwn = (r: Rest, d: V): V => [dot(d, r.k), dot(d, r.f), dot(d, r.n)];

interface Chain { p: V[]; acc: M[]; pad: V; /** The way the pad faces, the way the last bone points. */ face: V; tip: V }
/** One finger (0 thumb, 1 index .. 4 little) bent, in the rest pose of the hand. */
function chain(r: Rest, i: number, b: Bends): Chain {
  const q = r.q[i], p: V[] = [q[0]], acc: M[] = []; let a: M = ONE;
  if (i) a = about(r.n, b[15 + i] * RAD);
  const td = unit(sub(q[1], q[0])), bend = unit(cross(td, r.n)), opp = unit(cross(td, r.k));
  for (let j = 0; j < 3; j++) {
    const d = unit(sub(q[j + 1], q[j]));
    if (i) a = mm(a, about(unit(cross(d, r.n)), b[(i - 1) * 3 + j] * RAD)); else a = j ? mm(a, about(opp, b[12 + j] * RAD)) : mm(about(bend, b[15] * RAD), about(opp, b[12] * RAD));
    acc.push(a); p.push(add(p[j], mv(a, sub(q[j + 1], q[j]))));
  }
  const d3 = sub(q[3], q[2]), towards = i ? r.n : r.k, face = mv(a, unit(add(towards, unit(d3), -dot(towards, unit(d3))))), tip = unit(mv(a, d3)); return { p, acc, pad: add(add(p[2], sub(p[3], p[2]), 0.72), face, PAD), face, tip };
}

/** Finds the least of a function (Nelder and Mead). */
function least(cost: (x: number[]) => number, x0: number[], step: number, turns = 700): number[] {
  const n = x0.length; let s = [x0, ...x0.map((_, i) => x0.map((v, j) => v + (i === j ? step : 0)))].map((x) => ({ x, c: cost(x) }));
  for (let t = 0; t < turns; t++) {
    s.sort((a, b) => a.c - b.c); const c = x0.map((_, j) => s.slice(0, n).reduce((a, q) => a + q.x[j], 0) / n), w = s[n], go = (k: number) => { const x = c.map((v, j) => v + k * (w.x[j] - v)); return { x, c: cost(x) }; };
    const r = go(-1); if (r.c < s[0].c) { const e = go(-2); s[n] = e.c < r.c ? e : r; } else if (r.c < s[n - 1].c) s[n] = r; else { const q = go(r.c < w.c ? -0.5 : 0.5); if (q.c < Math.min(r.c, w.c)) s[n] = q; else s = s.map((v, i) => { if (!i) return v; const x = v.x.map((a, j) => (a + s[0].x[j]) / 2); return { x, c: cost(x) }; }); }
  }
  return s.sort((a, b) => a.c - b.c)[0].x;
}
const below = (x: number, lo: number, hi: number): number => (x < lo ? lo - x : x > hi ? x - hi : 0);

/** How a hand holds: bends, the point of the hand that lies on the part (in the hand's own axes), what is left over (m). */
export interface Hold { b: Bends; at: V; miss: number }
export const HOLDS = ["open", "bolt", "boltL", "boltR", "loose", "washer", "magnet", "magnetOpen", "press", "bar", "crank", "spindle", "knob", "rim", "boltF", "boltLF", "boltRF", "looseF", "washerF"] as const;
export type HoldName = (typeof HOLDS)[number];

/** Thumb against index and middle finger, `gap` metres between the pads. `down`: the way the held part points out of the hand (across, along, out). `deep`: how far the thumb reaches down past the fingers (m). `roll`: the pads shifted against each other (m), as when a bolt is twirled. */
function pinch(r: Rest, gap: number, down: V, roll: number, bent: [number, number], deep = 0): Hold {
  const D = unit(down), u: V = unit([0, D[2], -D[1]]);   // from the thumb to the fingers, square to the part
  const make = (x: number[]): Bends => { const b = new Array(N).fill(0); b[0] = x[0]; b[1] = x[1]; b[2] = x[1] * 0.55; b[3] = x[2]; b[4] = x[3]; b[5] = x[3] * 0.55; b[6] = x[2] + 13; b[7] = x[3] + 10; b[8] = x[3] * 0.55 + 6; b[9] = x[2] + 20; b[10] = x[3] + 14; b[11] = x[3] * 0.55 + 8; for (let i = 0; i < 4; i++) b[12 + i] = x[4 + i]; b[16] = x[8]; b[17] = x[9]; b[18] = x[9] * 0.6; b[19] = 0; return b; };
  const pads = (b: Bends) => [0, 1, 2].map((i) => { const c = chain(r, i, b); return { p: own(r, c.pad), f: dirOwn(r, c.face), t: dirOwn(r, c.tip) }; });
  const cost = (x: number[]): number => {
    const [t, i, m] = pads(make(x)), mid = mix(i.p, m.p, 0.5), g = sub(mid, t.p), s = sub(m.p, i.p); let c = 0;
    c += ((dot(g, u) - gap) / 0.0015) ** 2 + ((dot(g, D) + deep) / 0.002) ** 2 + ((g[0] - 2 * roll) / 0.002) ** 2 + (dot(s, u) / 0.002) ** 2 + (dot(s, D) / 0.003) ** 2 + ((s[0] - 0.0175) / 0.002) ** 2;
    c += (1 - dot(i.f, mul(u, -1))) * 5 + (1 - dot(m.f, mul(u, -1))) * 5 + (1 - dot(t.f, u)) * 6;
    c += ((x[0] - bent[0]) / 25) ** 2 + ((x[1] - bent[1]) / 25) ** 2 + ((x[2] - bent[0]) / 25) ** 2 + ((x[3] - bent[1]) / 25) ** 2 + (x[4] / 45) ** 2 + ((x[5] - 15) / 30) ** 2 + ((x[6] - 20) / 30) ** 2 + ((x[7] - 20) / 40) ** 2 + (x[8] / 10) ** 2 + (x[9] / 10) ** 2;
    c += (below(x[1], 5, 95) ** 2 + below(x[3], 5, 95) ** 2 + below(x[0], -10, 85) ** 2 + below(x[2], -10, 85) ** 2 + below(x[5], -8, 50) ** 2 + below(x[6], -12, 60) ** 2 + below(x[4], -45, 50) ** 2 + below(x[7], -30, 60) ** 2) / 4; return c;
  };
  const tries = [[bent[0], bent[1], bent[0], bent[1], 0, 15, 20, 20, 0, 0], [bent[0], bent[1], bent[0], bent[1], 25, 25, 25, 45, 0, 0], [bent[0], bent[1], bent[0], bent[1], -25, 25, 30, 0, 0, 0]].map((x) => least(cost, least(cost, x, 9), 4)), x = tries.sort((a, b) => cost(a) - cost(b))[0], b = make(x), [t, i, m] = pads(b), mid = mix(i.p, m.p, 0.5), g = sub(mid, t.p);
  return { b, at: mix(t.p, mid, 0.5), miss: Math.hypot(dot(g, u) - gap, dot(g, D) + deep, g[0] - 2 * roll) };
}

/** Distance (m) of a point in the hand's own axes from the surface of what is held; below 0 inside. */
type Solid = (p: V) => number;
/** Four fingers close until they touch, the thumb goes where `thumb` says or as near as it can without going in. */
function close(r: Rest, solid: Solid, at: V, start: number[], most: V, thumb: { to: V; face?: V }): Hold {
  const b: Bends = new Array(N).fill(0); let miss = 0;
  for (let i = 1; i < 5; i++) {
    const o = (i - 1) * 3; for (let j = 0; j < 3; j++) b[o + j] = start[j];
    for (let j = 0; j < 3; j++) for (let g = 0; g <= most[j]; g += 1.5) {   // joint after joint, each until its own bone touches
      b[o + j] = start[j] + g; const c = chain(r, i, b); let near = Infinity; for (let t = j ? 0.15 : 0.45; t <= 1.01; t += 0.12) near = Math.min(near, solid(own(r, mix(c.p[j], c.p[j + 1], t))) - THICK[j]);
      if (near < 0) { b[o + j] = Math.max(start[j], start[j] + g - 1.5); break; }
    }
    const c = chain(r, i, b); miss = Math.max(miss, solid(own(r, c.pad)));
  }
  const cost = (x: number[]): number => { for (let i = 0; i < 4; i++) b[12 + i] = x[i]; const c = chain(r, 0, b), p = own(r, c.pad); let v = (len(sub(p, thumb.to)) / 0.004) ** 2; if (thumb.face) v += (1 - dot(dirOwn(r, c.face), thumb.face)) * 6;
    for (let s = 1; s < 3; s++) for (let t = 0.2; t <= 1; t += 0.4) v += (Math.min(0, solid(own(r, mix(c.p[s], c.p[s + 1], t))) - THICK[1]) / 0.0015) ** 2; v += (x[0] / 45) ** 2 * 0.3 + ((x[1] - 15) / 40) ** 2 * 0.3 + ((x[2] - 20) / 40) ** 2 * 0.3 + ((x[3] - 15) / 45) ** 2 * 0.3; return v + (below(x[1], -8, 55) ** 2 + below(x[2], -12, 65) ** 2 + below(x[0], -45, 55) ** 2 + below(x[3], -30, 65) ** 2) / 4; };
  const x = [[0, 15, 20, 20], [30, 25, 25, 45], [-25, 15, 20, 0], [0, 10, 10, -20]].map((q) => least(cost, least(cost, q, 9, 400), 4, 300)).sort((a, c) => cost(a) - cost(c))[0]; for (let i = 0; i < 4; i++) b[12 + i] = x[i];
  return { b, at, miss };
}
/** Fingers and thumb round a bar of this radius; `y`, `z`: where its skin lies in the palm (along the fingers, out of the palm). */
function fist(r: Rest, radius: number, y: number, z: number): Hold { const c: V = [0, y, z + radius], s = rod(c, [1, 0, 0], radius), go = (to: V, face?: V): Hold => close(r, s, c, [10, 12, 6], [90, 100, 72], { to, face }), p = own(r, chain(r, 1, go(add(c, unit([0, 0.75, 0.65]), radius + 0.001)).b).p[1]); return go([p[0] + 0.004, c[1] + radius * 0.55, c[2] + radius * 0.9], unit([0, -0.55, -0.8])); }
const rod = (c: V, d: V, radius: number): Solid => (p) => { const q = sub(p, c); return len(sub(q, mul(d, dot(q, d)))) - radius; };

/** Sizes of what is held (m): head of the magnet bolt 9/16 in, washer 7/8 in, magnet lengthwise, crank sleeve and head of the brace, handle of the geared driver (world/blender/build_magneto.py). */
export const SIZE = { bolt: 0.0152, washer: 0.0222, magnet: 0.096, crank: 0.014, /** Side crank and spindle of the driver. */ handle: 0.0114, spindle: 0.0064, knob: 0.0305, knobTall: 0.03, tee: 0.014 };
/** How steeply the fingers fall towards a small part (rad), the hand being level at 0. */
export const FALL = 0.62;
/** The same for the wide grip along a magnet. */
export const FLAT = 0.42;
const holds = new Map<string, Hold>();
/** Every hold of every body, worked out beforehand (holds.build.ts): in the page it took seconds of the main thread, in the first scenes of the story (D522). hands.test.ts compares it with solve(). */
const TABLE = table as unknown as Record<string, { b: Bends; at: V; miss: number }>;
export function hold(body: string, side: Side, name: HoldName): Hold { return TABLE[body + side + name] ?? solve(body, side, name); }
/** The same, worked out. */
export function solve(body: string, side: Side, name: HoldName): Hold {
  const id = body + side + name, have = holds.get(id); if (have) return have; const r = rest(body, side), slant: V = [0, Math.sin(FALL), Math.cos(FALL)], wide: V = [0, Math.sin(FLAT), Math.cos(FLAT)]; let h: Hold;
  const small: [number, number] = [38, 42];
  if (name.endsWith("F")) { const g = solve(body, side, name.slice(0, -1) as HoldName); h = { ...g, b: g.b.map((v, i) => (i >= 6 && i < 12 ? [66, 84, 48, 74, 88, 50][i - 6] : v)) }; holds.set(id, h); return h; }   // the same with more of it under ring and little finger
  switch (name) {
    case "bolt": h = pinch(r, SIZE.bolt, slant, 0, small); break;
    case "boltL": h = pinch(r, SIZE.bolt, slant, -0.007, small); break;
    case "boltR": h = pinch(r, SIZE.bolt, slant, 0.007, small); break;
    case "loose": h = pinch(r, SIZE.bolt + 0.016, slant, 0, small); break;
    case "washer": h = pinch(r, SIZE.washer, slant, 0, small); break;
    case "magnet": h = pinch(r, SIZE.magnet, wide, 0, [18, 26]); break;
    case "magnetOpen": h = pinch(r, SIZE.magnet + 0.016, wide, 0, [14, 22]); break;
    case "press": { h = pinch(r, 0.034, slant, 0, [30, 30]); const i = own(r, chain(r, 1, h.b).pad), m = own(r, chain(r, 2, h.b).pad); h = { ...h, at: mix(i, m, 0.5) }; break; }
    // a fist: the bar lies behind the roots of the fingers. With it right under them the first bones cannot bend, and the hand stays open (D431)
    case "bar": h = fist(r, SIZE.crank, -0.018, 0.008); break;
    case "crank": h = fist(r, SIZE.handle, -0.012, 0.009); break;
    case "spindle": h = fist(r, SIZE.spindle, -0.013, 0.007); break;
    case "knob": { const top: V = [0, -0.03, 0.005], s: Solid = (p) => { const q = sub(p, top), a = Math.hypot(q[0], q[1]) - SIZE.knob, z = Math.max(-q[2], q[2] - SIZE.knobTall); return Math.hypot(Math.max(a, 0), Math.max(z, 0)) + Math.min(0, Math.max(a, z)); }; h = close(r, s, top, [4, 8, 4], [80, 80, 50], { to: [top[0] - SIZE.knob * 0.8, top[1] + SIZE.knob * 0.45, top[2] + 0.012] }); break; }
    case "rim": h = pinch(r, RIM.inner - RIM.outer, slant, 0, small, RIM.top - RIM.side); break;   // fingers on the ends of the magnets, thumb outside against the edge
    default: h = { b: [14, 20, 11, 18, 25, 14, 23, 30, 16, 28, 34, 18, 4, 12, 14, 18, 0, 0, 0, 0], at: [0, 0.06, 0.03], miss: 0 };
  }
  holds.set(id, h); return h;
}
/** Flywheel (m): radius, top of the rim, top of the magnets above its underside (build_magneto.py: S311 diameter and rim, the rest read off R001, estimates). */
export const WHEEL = { r: 0.1858, rim: 0.0269, magnets: 0.0427, seat: 0.0268, bolt: 0.09402, apex: 0.08241, hole: 0.1778 };
/** The hand on the rim: fingertips inside on the magnets, thumb outside against the edge (m inward from the edge, m above the underside), and how steeply the fingers fall. */
export const RIM = { outer: 0, inner: 0.032, top: 0.0427, side: 0.016, fall: 0.8 };

/** The point of the hand in its rest pose, for the rows of the hand bone. */
export const restPoint = (body: string, side: Side, at: V): V => place(rest(body, side), at);
/** The wrist in the hand's own axes. */
export const wristAt = (body: string, side: Side): V => own(rest(body, side), [...ARMS[body][side].wrist] as V);
export const palmPoint = (body: string, side: Side): V => [...ARMS[body][side].palm] as V;
/** Where the palm lies when the point `at` of a hand facing `f`, `n` is at `p`. */
export function palmFor(side: Side, at: V, p: V, f: V, n: V): V { const k = mul(cross(n, f), side === "L" ? handed.L : handed.R); return add(add(add(p, k, -at[0]), f, -at[1]), n, -at[2]); }
/** +1 where across = out x along, -1 where it is the other way round. */
const handed = { L: Math.sign(dot(cross(rest("A", "L").n, rest("A", "L").f), rest("A", "L").k)), R: Math.sign(dot(cross(rest("A", "R").n, rest("A", "R").f), rest("A", "R").k)) };
export const pads = (body: string, side: Side, b: Bends): V[] => [0, 1, 2, 3, 4].map((i) => chain(rest(body, side), i, b).pad);

/** Writes the fifteen finger bones: the rows of the hand bone, times the turn of each joint. */
export function bendFingers(D: Float32Array, rows: number, body: string, side: Side, b: Bends): void {
  const r = rest(body, side), h = rows + ARM_BONES[side].hand * 12, H: M = [D[h], D[h + 1], D[h + 2], D[h + 4], D[h + 5], D[h + 6], D[h + 8], D[h + 9], D[h + 10]], T: V = [D[h + 3], D[h + 7], D[h + 11]];
  for (let i = 0; i < 5; i++) { const c = chain(r, i, b); for (let j = 0; j < 3; j++) { const o = rows + (r.first + i * 3 + j) * 12, R = mm(H, c.acc[j]), t = add(add(T, mv(H, c.p[j])), mv(R, r.q[i][j]), -1); for (let a = 0; a < 3; a++) { D[o + a * 4] = R[a * 3]; D[o + a * 4 + 1] = R[a * 3 + 1]; D[o + a * 4 + 2] = R[a * 3 + 2]; D[o + a * 4 + 3] = t[a]; } } }
}

/** How far (m) the pads of the four fingers are from the skin of the bar they hold, and how far each finger is bent in all (degrees). */
export function gripOf(body: string, side: Side, name: "bar" | "crank" | "spindle"): { gap: number[]; bent: number[] } { const r = rest(body, side), h = hold(body, side, name), R = name === "bar" ? SIZE.crank : name === "crank" ? SIZE.handle : SIZE.spindle, s = rod(h.at, [1, 0, 0], R), l = [1, 2, 3, 4]; return { gap: l.map((i) => s(own(r, chain(r, i, h.b).pad))), bent: l.map((i) => h.b[i * 3 - 3] + h.b[i * 3 - 2] + h.b[i * 3 - 1]) }; }
/** From the forefinger to the little finger, for a hand that faces `f`, `n`. */
export const acrossOf = (side: Side, f: V, n: V): V => mul(cross(n, f), handed[side]);
