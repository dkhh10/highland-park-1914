// Tank and radiator of 1914 in a man's hands (D259): from the table at the foot of the slide onto the car. A pure function of what the choreography
// says (Handling), of the man's place and of the car; core, men, cars and the contact test read it through holding() in handling.ts.
// Both parts stand end-on to him, on the table and over the car, and he keeps ONE hold on them all the way: one hand low at the end next to him,
// the other over the top. In between he draws the part to his body. Sources: slide with a level table, radiators standing on it one behind
// the other: R012 (S001 p.146). How a man held them, and every figure here: estimate.
import { hyp } from "./core/hyp";
import * as THREE from "three/webgpu";
import type { CarPose, Handling } from "./contract";
import { carMatrix } from "./cars/car";
import { B, ZONES } from "./core/plan";
import type { Grip, Held, Palm, Spot } from "./handling";

type V3 = [number, number, number];
export type FetchPart = "tank" | "dash" | "radiator";
const OP: Record<FetchPart, number> = { tank: 8, dash: 18, radiator: 38 };
export const isFetched = (part: string | undefined): part is FetchPart => part === "tank" || part === "dash" || part === "radiator";
/** World x of the two slides: between lines 1 and 2, and west of line 3. */
export const TABLE_X = [(B.lineX[0] + B.lineX[1]) / 2, B.lineX[2] - (B.lineX[0] - B.lineX[1]) / 2] as const;
/** End of the table, metres from the south end of the lines: half a metre past the middle of the zone. */
export const footS = (op: number): number => ZONES[op].mid + 0.5;

/** All in the car's frame, for a man on the car's left; for one on its right x is mirrored. */
interface Fetch {
  /** Middle of the part in the car, and how high that middle is where the slide ends, and how far from the table's end (m). */
  mid: V3; high: number; back: number; /** How far it leans down the slide there (rad). */ lean: number;
  near: Grip; top: Grip; /** Where the upper hand takes hold on the table, if it cannot reach `top` there. */ first?: Grip;
  /** Where the near hand carries the load: under the lower corner, palm up. On the table and on the car that edge is not free: it slips under while he tips the part up, and back to the side before it comes to rest. */
  under: Grip; /** Axis of the drum (y, z) round which the hand slips; without it the hand slips along a flat side. */ round?: [number, number]; /** Lower edge round which it slips. */ edge?: V3;
  /** Where he stands at the car: ahead of its middle, to its side; and at the table: from the table's middle. */
  at: { a: number; l: number }; table: number;
  /** Middle of the part before his body while he carries it: up, ahead (m). */
  hold: { up: number; ahead: number; /** Turned to his body by so many degrees (135 if not given): so that the end of the steering column passes outside his hip. */ turn?: number };
  /** Where it is held before it goes home, from home: to his side, up, ahead (m). */
  over: V3; kg: number;
}
export const FETCH: Record<FetchPart, Fetch> = {
  tank: {
    mid: [0, 0.795, -0.229], high: 1.1623, back: 0.87, lean: 0,
    // round the end of the drum from behind and below; over the top of it nearer to his end, so that he presses that end down against the hand below
    near: { p: [0.29, 0.77, -0.358], out: [0, 0.21, 0.98], fingers: [-1, 0, 0], thick: 0 },
    top: { p: [0.21, 0.927, -0.229], out: [0, -1, 0], fingers: [-0.38, 0, -0.925], thick: 0 },
    under: { p: [0.1, 0.663, -0.229], out: [0, 1, 0], fingers: [-1, 0, 0], thick: 0 }, round: [0.795, -0.229],
    at: { a: -0.27, l: 0.92 }, table: 0.68, hold: { up: 1.08, ahead: 0.57 }, over: [0.22, 0.06, 0], kg: 8,
  },
  // The board with coil box, steering column and wheel, held by the board alone: the column runs past his hip and the wheel lies before him.
  dash: {
    mid: [0, 0.979, 0.512], high: 1.4116, back: 0.8755, lean: -0.4731,
    near: { p: [0.34, 0.8, 0.549], out: [0, 0, 1], fingers: [-0.94, -0.34, 0], thick: 0 },
    // the slide brings the board up to 1.65 m: nobody of 1.63 m reaches over that without his face in it, so his upper hand first lies on the front face at the
    // upright edge before him, the thumb round it, and keeps the board from tipping. When the board has come down it goes over the top edge and stays there
    top: { p: [0.35, 1.181, 0.559], out: [0, -1, 0], fingers: [0, 0, -1], thick: 0 },
    first: { p: [0.34, 1.05, 0.571], out: [0, 0, -1], fingers: [-0.64, 0.77, 0], thick: 0 },
    under: { p: [0.26, 0.635, 0.56], out: [0, 1, 0], fingers: [-1, 0, 0], thick: 0 }, edge: [0.33, 0.635, 0.549],
    at: { a: 0.55, l: 0.87 }, table: 0.71, hold: { up: 1.16, ahead: 0.62, turn: 118 }, over: [0.04, 0.16, 0], kg: 14,
  },
  radiator: {
    mid: [0, 0.854, 1.242], high: 1.3857, back: 0.8442, lean: (-19 * Math.PI) / 180,
    near: { p: [0.22, 0.66, 1.194], out: [0, 0, 1], fingers: [-1, 0, 0], thick: 0 },
    top: { p: [0.13, 1.075, 1.24], out: [0, -1, 0], fingers: [0, 0, -1], thick: 0 },
    under: { p: [0.06, 0.557, 1.24], out: [0, 1, 0], fingers: [-1, 0, 0], thick: 0 }, edge: [0.22, 0.558, 1.194],
    at: { a: 1.87, l: 0.63 }, table: 0.6, hold: { up: 1.19, ahead: 0.41 }, over: [0.03, 0.12, 0.3], kg: 14,
  },
};
/** Seconds of the phases; `move` is the way and the wait. Estimates. */
export const FETCH_STEPS = { reach: 0.6, grip: 0.3, lift: 1.3, seat: 2.4, release: 0.5 } as const;

const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); };
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Which table serves a man at x, and on which side of it he stands (+1 east). */
const tableOf = (x: number): number => (Math.abs(x - TABLE_X[0]) < Math.abs(x - TABLE_X[1]) ? 0 : 1);

/** Where he stands at the table: beside the piece at its end, facing it. `line` 1 to 3, `side` +1 = the car's left (west). */
export function atTable(part: FetchPart, line: number, side: 1 | -1): Spot {
  const x = TABLE_X[line === 3 ? 1 : 0]; return { x: x + side * FETCH[part].table, z: B.southZ - footS(OP[part]) + FETCH[part].back, heading: -side * (Math.PI / 2) };
}
/** Where he stands to put it on, for the car as it is then, facing the part. */
export function atCar(part: FetchPart, car: Pick<CarPose, "x" | "z" | "heading">, side: 1 | -1): Spot {
  const F = FETCH[part], s = Math.sin(car.heading), c = Math.cos(car.heading), l = side * F.at.l, x = car.x + F.at.a * s + l * c, z = car.z + F.at.a * c - l * s, k = side * 0.12;
  const px = car.x + F.mid[2] * s + k * c, pz = car.z + F.mid[2] * c - k * s; return { x, z, heading: Math.atan2(px - x, pz - z) };
}

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
/** The part's frame when its middle is at (x, y, z) and its own ahead looks to `yaw`. */
const put = (F: Fetch, x: number, y: number, z: number, yaw: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z).multiply(M.makeTranslation(-F.mid[0], -F.mid[1], -F.mid[2]));
/** The piece that lies next at the end of the table: its front looks up the slide, so that it stands to him as it will stand over the car. */
export const onTable = (part: FetchPart, table: number): THREE.Matrix4 => { const F = FETCH[part]; return new THREE.Matrix4().makeRotationX(F.lean).setPosition(TABLE_X[table], F.high, B.southZ - footS(OP[part]) + F.back).multiply(M.makeTranslation(-F.mid[0], -F.mid[1], -F.mid[2])); }; // NORTH + half a turn = 0
/** Half way by the middle of the part; `kq`: how far it has turned. */
function mix(F: Fetch, a: THREE.Matrix4, b: THREE.Matrix4, k: number, arc = 0, kq = k): THREE.Matrix4 {
  a.decompose(P0, Q0, S); b.decompose(P1, Q1, S); P0.fromArray(F.mid).applyMatrix4(a); P1.fromArray(F.mid).applyMatrix4(b);
  P0.lerp(P1, k); P0.y += arc; Q0.slerp(Q1, kq); return new THREE.Matrix4().compose(P0, Q0, ONE).multiply(M.makeTranslation(-F.mid[0], -F.mid[1], -F.mid[2]));
}
const mirror = (v: readonly number[], side: number): V3 => [v[0] * side, v[1], v[2]];

/** 0 = the near hand at the side of the part, 1 = under its corner. */
const low = (phase: Handling["phase"], u: number): number => (phase === "lift" ? ease((u - 0.1) / 0.36) : phase === "move" ? 1 : phase === "seat" ? 1 - ease((u - 0.56) / 0.22) : 0);
export function slip(F: Pick<Fetch, "near" | "under" | "edge" | "round">, k: number): Grip {
  if (k <= 0) return F.near; if (k >= 1) return F.under;
  const A = F.near, B_ = F.under, m = (a: V3, b: V3): V3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as V3, n = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
  const p = m(A.p, B_.p); let out = n(m(A.out, B_.out)); if (F.edge) {
    const E = F.edge, a = k < 0.65 ? A.p : E, b = k < 0.65 ? E : B_.p, q = k < 0.65 ? k / 0.65 : (k - 0.65) / 0.35, w = ease((k - 0.45) / 0.4); for (let i = 0; i < 3; i++) { p[i] = a[i] + (b[i] - a[i]) * q; out[i] = A.out[i] + (B_.out[i] - A.out[i]) * w; } out = n(out);
  } else if (F.round) {
    const [cy, cz] = F.round, a = Math.atan2(A.p[1] - cy, A.p[2] - cz), b = Math.atan2(B_.p[1] - cy, B_.p[2] - cz), w = a + wrap(b - a) * k, r = hyp(A.p[1] - cy, A.p[2] - cz) * (1 - k) + hyp(B_.p[1] - cy, B_.p[2] - cz) * k; p[1] = cy + r * Math.sin(w); p[2] = cz + r * Math.cos(w);
  }
  return { p, out, fingers: n(m(A.fingers, B_.fingers)), thick: 0 };
}

/** 0 = the upper hand still where it took hold on the table, 1 = over the top edge. */
const high = (phase: Handling["phase"], u: number): number => (phase === "reach" || phase === "grip" ? 0 : phase === "lift" ? ease((u - 0.62) / 0.3) : 1);
/** The upper hand lets go for a moment and goes round the edge, a hand's thickness off the board; the other one carries. */
function over(F: Fetch, k: number): Grip {
  const A = F.first; if (!A || k >= 1) return F.top; if (k <= 0) return A; const B_ = F.top, n = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }, m = (a: V3, b: V3, q: number): V3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * q) as V3;
  const out = n(m(A.out, B_.out, k)), off = 0.05 * Math.sin(Math.PI * k), p = m(A.p, B_.p, k); for (let i = 0; i < 3; i++) p[i] -= out[i] * off; return { p, out, fingers: n(m(A.fingers, B_.fingers, k)), thick: 0 };
}

/** Part and palms for the man where he stands. */
export function fetched(q: Pick<Handling, "phase" | "u"> & { part?: string; at: string }, man: Spot, car: Pick<CarPose, "x" | "y" | "z" | "heading"> | null, /** Where it lies, when not on a table of 1914 (deliver.ts). */ from?: THREE.Matrix4): Held {
  const part = q.part as FetchPart, F = FETCH[part], side: 1 | -1 = q.at === "r" ? -1 : 1, u = Math.min(1, Math.max(0, q.u)), sh = Math.sin(man.heading), ch = Math.cos(man.heading);
  // drawn to the body it stands aslant before him, the near end at the same hand as on the table
  const carry = put(F, man.x + sh * F.hold.ahead, F.hold.up, man.z + ch * F.hold.ahead, man.heading + side * ((F.hold.turn ?? 135) * Math.PI) / 180);
  let m: THREE.Matrix4, on: Held["on"] = "hands", w = 1;
  if (q.phase === "reach" || q.phase === "grip") { m = from ?? onTable(part, tableOf(man.x)); on = "row"; w = q.phase === "reach" ? ease(u) : 1; }
  // off the table: a little up first, a short stop where the load is taken, then to the body
  else if (q.phase === "lift") { const k = from ? ease((u - 0.12) / 0.84) /* from a truck or the floor he comes up out of a bend, the part with him */ : ease((u - 0.45) / 0.55); m = mix(F, from ?? onTable(part, tableOf(man.x)), carry, k, 0.035 * ease(u / 0.22) * (1 - k), ease((u - (from ? 0.12 : 0.35)) / (from ? 0.7 : 0.5))); }   // turned first, then drawn in: its end does not go through his chest
  else if (q.phase === "move" || !car) m = carry;
  else {
    const home = carMatrix(car as CarPose, new THREE.Matrix4());
    if (q.phase === "seat") { const over = N.copy(home).multiply(M.makeTranslation(F.over[0] * side, F.over[1], F.over[2])).clone(); m = u < 0.6 ? mix(F, carry, over, ease(u / 0.45), 0, ease((u - (part === "dash" ? 0.18 : 0.1)) / (part === "dash" ? 0.42 : 0.5)))   /* the board goes out first, then it turns: the column would sweep his belt */ : mix(F, over, home, ease((u - 0.6) / 0.4)); }
    else { m = home; on = "car"; w = q.phase === "release" ? 1 - ease(u) : 0; }
  }
  const palm = (g: Grip): Palm => { const f = (v: readonly number[]): V3 => new THREE.Vector3(...mirror(v, side)).transformDirection(m).toArray() as V3; return { p: new THREE.Vector3(...mirror(g.p, side)).applyMatrix4(m).toArray() as V3, out: f(g.out), fingers: f(g.fingers), thick: g.thick, w }; };
  const near = palm(slip(F, low(q.phase, u))), hi = high(q.phase, u), top = palm(over(F, hi)), e = m.elements; if (F.first && hi > 0 && hi < 1) top.regrip = true;
  return { x: e[12], y: e[13], z: e[14], yaw: wrap(Math.atan2(e[8], e[10])), on, left: side > 0 ? top : near, right: side > 0 ? near : top, m };
}
