// The parts of 1913 in the hands of the truck gangs: from the stock at the docks onto a hand truck, and from the truck to the floor beside a stand (F124, D277). A pure function of
// what the choreography says (Handling.load: which part, from where, to where; phase and u): core takes the men's places from spot(), men, cars and tests read part and palms through
// holding() in handling.ts. Where a part lies on its truck stands here too (onTruck), so that what is drawn on the deck and what comes into the hands are one thing.
// Sources: S143 p.443 (dashes come on the big truck, one left beside each stand), S142 p.761 (gangs of truckers), S001 p.135 (axles laid on the floor). Who takes which end, every way,
// hold and second here: estimate.
import { hyp, hyp3 } from "./core/hyp";
import * as THREE from "three/webgpu";
import type { Carried, Deck, Handling } from "./contract";
import { AT_CAR, wheelInKit } from "./core/wheelkit";
import { KIT_AT, standAt, standHeading } from "./core/plan";
import { inKit as crewKit, kitOf, type CrewPart } from "./crew";
import { FETCH, fetched, slip } from "./fetch";
import type { Grip, Held, Palm, Spot } from "./handling";
import { HEFT } from "./heft";
import { EDGE, lying, TOP } from "./kit";
import { KIT_TURN } from "./muffle";

type V3 = [number, number, number]; type M4 = THREE.Matrix4;
const IN = 0.0254, RAD = Math.PI / 180, ONE = new THREE.Vector3(1, 1, 1);
const T = (x: number, y: number, z: number): M4 => new THREE.Matrix4().makeTranslation(x, y, z), RY = (a: number): M4 => new THREE.Matrix4().makeRotationY(a), RX = (a: number): M4 => new THREE.Matrix4().makeRotationX(a);
const ease = (u: number): number => { const v = u < 0 ? 0 : u > 1 ? 1 : u; return v * v * (3 - 2 * v); }, wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export type Item = [part: string, m: M4];
/** Deck of a hand truck over the floor (m), and the skids under a stock. */
export const DECK = 17 * IN, SKID = 3.5 * IN;
/** Which way the load of a truck lies: the side on which the gang takes it off is to its left (row 0: west; row 1: east). `nose`: is the truck's nose ahead (+1) or behind (-1) in that frame? */
export const deckOf = (t: { x: number; z: number; heading: number }, row: number): Deck => ({ x: t.x, y: DECK, z: t.z, heading: wrap(t.heading + (row ? Math.PI : 0)), nose: row ? -1 : 1 });
export const deckMatrix = (d: Deck): M4 => RY(d.heading).setPosition(d.x, d.y, d.z);

/** Middle and lowest point of what lies on a truck, in the parts' own frames (left, up, ahead); deliver.test.ts holds them against the parts. */
const LOW: Record<string, V3> = {
  front_axle: [0, 0.3079, 0.94], rear_axle: [0, 0.2523, -0.62], frame: [0, 0.4069, -0.02], dash: [0, 0.6047, 0.33], radiator: [0, 0.6192, 1.2], tank: [0, 0.6045, -0.229], muffler: [-0.1933, 0.4331, -0.4476], pans: [0, 0.5001, 0.88], irons: [0.041, 0, 0.038], crate: [0, 0.0203, 0], can: [0, 0, 0], cradle: [0, 0, 0],
};
/** The motor stands on its cradle (cars/plant.ts). */
const ON_CRADLE = T(0, 2.6 * IN - 0.2388, -26 * IN);
/** A part whose middle is at (left, up, ahead), turned by `yaw` (degrees), before that leaned by `rx`. */
const lay = (part: string, l: number, y: number, a: number, yaw: number, rx = 0): M4 => { const [cx, cy, cz] = LOW[part]; return T(l, y, a).multiply(RY(yaw * RAD)).multiply(T(-cx, -cy, -cz)).multiply(RX(rx * RAD)); };
/** Of each pair of wheels the one that is farther from the man; and how wheel k of unit i is turned about its axle: always by whole spokes. */
const INNER: ReadonlySet<string> = new Set(["rr", "fl"]), spin = (i: number, k: number): number => (Math.floor(hash(i * 4 + k) * 12) * Math.PI) / 6;
/**
 * In which order the places on a deck are filled when n units go on it; they come off in the opposite order. Nobody reaches over what stands in front, and a short load stands next to the gang.
 */
export function slots(comp: string, n: number): number[] {
  const l = Array.from({ length: n }, (_, i) => i); if (comp === "wheels" && n % 2) l[n - 1] = n; // the last one alone stands on the near side
  return comp === "fluids" ? l.map((i) => n - 1 - i) : l;
}
/** Unit i of a component as it lies on a truck, or in the stock at the docks, in the frame of its Deck. The top one goes first. */
export function onTruck(comp: string, i: number, nose: 1 | -1 = 1): Item[] {
  const j = (k: number, a: number): number => (hash(i * 7.7 + k + comp.length) - 0.5) * 2 * a, all = (gs: string[], m: M4): Item[] => gs.map((g) => [g, m]);
  switch (comp) {
    case "front_axle": return all(["front_axle"], lay("front_axle", 0.42 + (i % 2 ? 0.07 : -0.07), i * 0.112, j(1, 0.03), -90 + j(2, 1.5))); // beam next to the men, rods over the side towards the stand
    case "rear_axle": return all(["rear_axle"], lay("rear_axle", j(2, 0.02), i * 0.163, (i % 2 ? 0.15 : -0.15), 0));
    case "frame": return all(["frame", "brackets", "springs"], lay("frame", j(1, 0.015), i * 0.183, nose * 0.5, 180));
    case "wheels": return AT_CAR.map((at, k) => [k < 2 ? "wheel_f" : "wheel_r", T((i % 2 ? 0.1385 : -0.1385) + (INNER.has(at) ? -0.0725 : 0.0725), 15.2 * IN + (i >> 1) * 0.767, at[0] === "f" ? 0.39 : -0.39).multiply(RX(spin(i, k)))]); // in pairs, two sets deep and two high
    case "motor": { const p = T(0.3, 0, i ? 0.39 : -0.39).multiply(RY(-Math.PI / 2)); return [["cradle", p.clone()], ["motor", p.multiply(ON_CRADLE)]]; } // set out to the side where it is drawn off
    case "dash": return all(["dash"], lay("dash", j(1, 0.015), 0, i * 0.142 - 0.78, 180 + j(2, 1.2), -10));
    case "radiator": return all(["radiator"], lay("radiator", j(1, 0.012), 0, (i - 3.5) * 0.157, 180 + j(2, 1.5), -3));
    case "tank": { const row = i < 5 ? 0 : i < 9 ? 1 : 2, n = row ? i - (row === 1 ? 5 : 9) : i; return all(["tank"], lay("tank", j(1, 0.025), row * 0.239, (n - (4 - row) / 2) * 0.28, 0)); }
    case "muffler": return all(["muffler"], lay("muffler", -0.24 + (i % 4) * 0.17, (i >> 2) * 0.168, j(1, 0.03), 0));
    case "small_parts": return [["crate", T(i % 2 ? 0.19 : -0.19, (i >> 1) * 0.235, 0.42).multiply(RY(Math.PI))], ["pans", lay("pans", 0, i * 0.062, -0.45, 90)], ["irons", lay("irons", 0, 0.945 + i * 0.026, -0.12, 0)]];
    case "fluids": return [0, 1].map((k) => ["can", T([0.26, -0.015, -0.29][Math.floor(i / 3)], 0, ((i % 3) * 2 + k) * 0.292 - 0.73).multiply(RY((k ? 0.5 : -0.4) + 0.3 * hash(i))) ] as Item);
  }
  return [["crate", T(0, 0, 0)]];
}

// ------------------------------------------------------------------ on the floor beside the stand
const car = (stand: number): { x: number; y: number; z: number; heading: number } => { const s = standAt(stand); return { x: s.x, y: 0, z: s.z, heading: standHeading(s.row) }; };
/** Where the kit of a stand has its middle, and how it is turned; nobody sets things down along a string. */
export function kitBase(comp: string, stand: number): M4 {
  const c = car(stand), k = KIT_AT[comp], s = Math.sin(c.heading), o = Math.cos(c.heading), x = c.x + k[0] * s + k[1] * o, z = c.z + k[0] * o - k[1] * s;
  return RY(c.heading + (comp === "wheels" || comp === "muffler" /* one man takes it up exactly so: muffle.ts */ ? 0 : (hash(x * 3 + z) - 0.5) * 0.1)).setPosition(x, 0, z);
}
/** What of the kits only this file knows, from kitBase. The heavy parts are in crew.ts, the dash in kit.ts, the wheels in core/wheelsA.ts. */
export function onFloor(comp: string): Item[] | null {
  switch (comp) {
    case "tank": return [["tank", lay("tank", 0, 0, 0, 80)]];
    case "radiator": return [["radiator", T(0, 0.0195, 0).multiply(lay("radiator", 0, 0, 0, 0, -4))]];
    case "muffler": return [["muffler", lay("muffler", 0, 0, 0, KIT_TURN)]];
    case "small_parts": return [["crate", T(0, 0, 0.1).multiply(RY(78 * RAD))], ["pans", lay("pans", 0.04, 0, -0.68, 70)], ["irons", lay("irons", 0.04, 0.5112, -0.68, 70)]];
    case "fluids": return [0, 1].map((k) => ["can", T(k ? -0.2 : 0.2, 0, 0.14).multiply(RY(k ? 0.9 : -0.5))]);
  }
  return null;
}
/** Everything of one unit on the floor, in the world, in the order of onTruck(). */
export function down(comp: string, stand: number, unit: number): M4[] {
  const c = car(stand);
  switch (comp) {
    case "front_axle": case "rear_axle": return [crewKit(comp as CrewPart, c)];
    case "frame": { const m = crewKit("frame", c); return [m, m, m]; }
    case "motor": { const m = crewKit("motor", c); return [m.clone().multiply(ON_CRADLE.clone().invert()), m]; }
    case "dash": return [lying(c)];
    case "wheels": { const b = kitBase("wheels", stand); return AT_CAR.map((at, k) => { const w = wheelInKit(at, stand), t = 0.05 * (hash(stand * 5.3 + k) - 0.5); return b.clone().multiply(T(w.l - KIT_AT.wheels[1], 0.381 * Math.cos(t), w.a - KIT_AT.wheels[0])).multiply(RY(w.turn)).multiply(new THREE.Matrix4().makeRotationZ(t)).multiply(RX(spin(unit, k))); }); }
  }
  const b = kitBase(comp, stand); return onFloor(comp)!.map(([, m]) => b.clone().multiply(m));
}

// ------------------------------------------------------------------ who holds what
interface Hand { /** Item of the unit. */ i: number; grip: Grip }
interface Man { /** His place in the frame of the group: ahead, left, and the way he faces (rad); a single man is the frame himself. */ at: [number, number, number]; left?: Hand; right?: Hand; /** How he faces while he takes it off the deck. */ takes?: number; /** He cannot get at it before it is drawn off the deck: he waits, and takes hold when it comes. */ after?: true }
interface Piece {
  /** Items of the unit that go together. */ items: number[]; men: Man[];
  /** Item 0 in the frame of the group while it is carried (left, up, ahead, turn rad); null: from the tables of tank, dash and radiator. The others keep their place to it, or lie as `own`. */
  hold: M4 | null;
  /** Place of the group from the load (load frame: ahead = along the truck, left = towards the gang) and heading there. */ deck: (i: number, nose: number) => [number, number, number];
  /** At the stand, in the car's frame (ahead, left, heading), and points of the way between. */ via: [number, number, number][]; stand: [number, number, number];
  /** So far it is drawn over the deck towards the gang before it is lifted (m). */ slide?: number;
  /** Seconds after the first piece that its men begin: they go in file and would stand in each other's place at the end. */ lag?: number;
}
export interface Load { pieces: Piece[]; /** The truck stands so far to the car's left of the stand's middle (m). */ level: number; /** Not the truck but the unit itself is level with that place: with two motors one behind the other its right man stood in the front wheel of the car (F140). Between the wheels of two neighbours there are 2.0 m, the gang is 1.6 m broad. */ each?: true; /** Name of the part for clips and tests: the parts that one man has in a table keep theirs. */ part: string; /** Clip at the deck and on the floor (men/timing.ts, `at`). */ takes: string; lays: string; /** Laid so low on the floor that he has to squat for it: the clip of the crews who lift an axle (men/timing.ts, `crew_floor`). */ low?: true; both?: true; /** Shown as a load before him on the way. */ arms?: true }
const g = (p: V3, out: V3, fingers: V3, thick = 0): Grip => ({ p, out, fingers, thick });
const UP: V3 = [0, 1, 0], HALF = Math.PI / 2;
/** Axle end: the hands under it one before the other, palms up, for the man who stands at the end `s` (+1 left). */
const end = (s: 1 | -1, y: [number, number], z: number, x: [number, number], thick: number): [Hand, Hand] => { const at = (k: 0 | 1): Hand => ({ i: 0, grip: g([s * x[k], y[k], z], UP, [-s, 0, 0], thick) }); return s > 0 ? [at(1), at(0)] : [at(0), at(1)]; };
const [FL, FR] = end(1, [0.307, 0.364], 1.27, [0.45, 0.68], 0.04), [GL, GR] = end(-1, [0.307, 0.364], 1.27, [0.45, 0.68], 0.04), [RL, RR] = end(1, [0.347, 0.367], -1.27, [0.44, 0.67], 0.05);
const axle = (x: number): Hand => ({ i: 0, grip: g([x, 0.346, -1.27], UP, [0, 0, 1], 0.066) });
const rail = (s: 1 | -1, z: number): Hand => ({ i: 0, grip: g([s * 0.208, 0.03, z], [-s, 0, 0], [0, -1, 0], 0.05) }), tail = (x: number): Hand => ({ i: 0, grip: g([x, 0.03, -0.4826], [0, 0, 1], [0, -1, 0], 0.05) });
const rear = (x: number): Hand => ({ i: 0, grip: g([x, 0.737, -1.341], [0, 0.7071, 0.7071], [0, -0.7071, 0.7071]) }), front = (x: number): Hand => ({ i: 0, grip: g([x, 0.521, 1.3], UP, [0, 0, -1]) });
/** Under the treads of both wheels of a pair, at the side. */
const rim = (i: number, s: 1 | -1): Hand => ({ i, grip: g([-0.05, -0.19, s * 0.33], [0, 0.5, -s * 0.866], [-1, 0, 0]) });
/** One who faces the load from the side of the gang, `d` from the middle of the deck. */
const beside = (d: number, a: (i: number) => number) => (i: number): [number, number, number] => [a(i), d, -HALF];
const M = (l: number, y: number, a: number, yaw: number, c: V3): M4 => T(l, y, a).multiply(RY(yaw)).multiply(T(-c[0], -c[1], -c[2]));
export const LOADS: Record<string, Load> = {
  dash: { part: "dash", takes: "l", lays: "kit", level: -1.75, pieces: [{ items: [0], hold: null, men: [{ at: [0, 0, 0], left: { i: 0, grip: TOP }, right: { i: 0, grip: EDGE } }], deck: beside(0.66, (i) => i * 0.142 - 0.96), via: [], stand: [1.25, -1.84, HALF] }] },
  tank: { part: "tank", takes: "l", lays: "kit", level: 1.75, pieces: [{ items: [0], hold: null, men: [{ at: [0, 0, 0] }], deck: beside(0.7, (i) => { const row = i < 5 ? 0 : i < 9 ? 1 : 2; return ((row ? i - (row === 1 ? 5 : 9) : i) - (4 - row) / 2) * 0.28; }), via: [[1.7, 1.95, Math.PI], [0.5, 1.95, Math.PI]], stand: [-0.22, 1.98, -HALF] }] },
  radiator: { part: "radiator", takes: "r", lays: "kit", low: true, level: -1.8, pieces: [{ items: [0], hold: null, men: [{ at: [0, 0, 0] }], deck: beside(0.68, (i) => (i - 3.5) * 0.157), via: [[1.7, -1.95, Math.PI], [0.6, -1.95, Math.PI]], stand: [0, -1.95, HALF] }] },
  muffler: { part: "muffler", takes: "", lays: "kit", level: -1.75, pieces: [{ items: [0], hold: M(-0.34, 0.76, 0.06, 0, [-0.183, 0.555, -0.72]), men: [{ at: [0, 0, 0], takes: 0, right: { i: 0, grip: g([-0.206, 0.555, -0.72], [1, 0, 0], [0, -1, 0], 0.046) } }], deck: (i) => [-0.33, 0.47, 0], via: [[2.0, -1.95, Math.PI], [0.8, -1.95, Math.PI]], stand: [-0.77, -1.86, Math.PI] }] },
  fluids: { part: "can", takes: "", lays: "kit", level: -1.2, pieces: [{ items: [0, 1], hold: null, men: [{ at: [0, 0, 0], left: { i: 1, grip: g([0.036, 0.405, 0], [-1, 0, 0], [0, 0, 1], 0.066) }, right: { i: 0, grip: g([-0.036, 0.405, 0], [1, 0, 0], [0, 0, 1], 0.066) } }], deck: (i) => [(i % 3) * 0.584 - 0.584, i < 3 ? 0.68 : 0.5, -HALF], via: [], stand: [2.05, -1.15, Math.PI] }] },
  small_parts: { part: "small", takes: "", lays: "kit", low: true, arms: true, level: 1.6, pieces: [
    { items: [0], hold: M(0, 0.98, 0.34, -HALF, [0, 0.137, 0]), men: [{ at: [0, 0, 0], left: { i: 0, grip: g([0, 0.137, -0.3125], UP, [1, 0, 0], 0.03) }, right: { i: 0, grip: g([0, 0.137, 0.3125], UP, [1, 0, 0], 0.03) } }], deck: (i) => [0.42, i % 2 ? 0.67 : 0.5, -HALF], via: [[1.7, 1.95, Math.PI], [-0.6, 1.85, Math.PI]], stand: [-1.4, 1.15, Math.PI] },
    { items: [1, 2], hold: M(0, 0.97, 0.38, Math.PI, [0, 0.53, 0.88]), men: [{ at: [0, 0, 0], left: { i: 1, grip: g([-0.2875, 0.53, 0.84], [1, 0, 0], [0, 0, -1]) }, right: { i: 1, grip: g([0.2875, 0.53, 0.84], [-1, 0, 0], [0, 0, -1]) } }], deck: (i) => [-0.45, 0.52, -HALF], via: [[1.75, 1.95, Math.PI], [-1.6, 1.9, Math.PI]], stand: [-2.68, 1.66, -HALF] }] },
  wheels: { part: "wheels", takes: "fl", lays: "kit", both: true, level: 1.75, pieces: (["rr", "fl"] as const).map((at, q): Piece => ({
    items: q ? [0, 1] : [2, 3], hold: null, lag: q ? 2.8 : 0, men: [{ at: [0, 0, 0], left: rim(q ? 1 : 2, 1), right: rim(q ? 1 : 2, -1) }], deck: (i) => [q ? 0.39 : -0.39, i % 2 ? 0.64 : 0.5, -HALF], via: [[1.6, 1.95, Math.PI]], stand: [KIT_AT.wheels[0], KIT_AT.wheels[1] + (q ? 0.145 : -0.145) + 0.5, -HALF] })) },
  front_axle: { part: "bring_axle", takes: "", lays: "kit", low: true, arms: true, level: 1.15, pieces: [{ items: [0], hold: M(0, 0.93, 0, 0, [0, 0.33, 1.27]), men: [{ at: [0, 1.0, -HALF], takes: -0.35, left: FL, right: FR }, { at: [0, -1.0, HALF], takes: 0.35, left: GL, right: GR }], deck: () => [0, 0.72, -HALF], via: [], stand: [1.482, 1.15, 0] }] },
  rear_axle: { part: "bring_axle", takes: "", lays: "kit", low: true, arms: true, level: 1.5, pieces: [{ items: [0], slide: 1.16, hold: M(0, 0.95, 0, 0, [0, 0.36, -1.27]), men: [{ at: [0, 1.0, -HALF], left: RL, right: RR }, { at: [-0.42, -0.45, 0], left: axle(-0.32), right: axle(-0.56), after: true }], deck: (i) => [(i % 2 ? 0.15 : -0.15) - 0.65, 1.16, 0], via: [[0.2, 1.4, HALF], [-1.4, 1.3, 0.8]], stand: [-2.7, 1.16, 0] }] },
  frame: { part: "bring_frame", takes: "", lays: "kit", low: true, arms: true, level: 0.5, pieces: [{ items: [0, 1, 2], hold: M(0, 0.98, 0, 0, [0, 0.63, -0.02]), men: [{ at: [1.72, 0, Math.PI], left: front(-0.15), right: front(0.15) }, { at: [-1.72, 0, 0], left: rear(0.14), right: rear(-0.14) }], deck: (_, nose) => [nose * 0.5, 0, Math.PI], via: [[1.6, 0.45, -1], [0.6, 1.35, -0.35]], stand: [-0.15, 1.5, 0] }] },
  motor: { part: "bring_motor", takes: "", lays: "kit", arms: true, level: 1.83, each: true, pieces: [{ items: [0, 1], slide: 0.8, hold: M(0, 0.76, 0, 0, [0, 0, 0]), men: [
    { at: [-0.82, 0, 0], left: tail(0.18), right: tail(-0.18) }, { at: [-0.12, 0.56, -HALF], left: rail(1, 0.0), right: rail(1, -0.26) }, { at: [-0.45, -0.56, HALF], left: rail(-1, -0.45), right: rail(-1, -0.22) }, { at: [0.42, 0.56, -HALF], left: rail(1, 0.5), right: rail(1, 0.28), after: true }], deck: (i) => [i ? 0.39 : -0.39, 1.1, -HALF], via: [[1.5, 1.72, 0.05]], stand: [KIT_AT.motor[0], KIT_AT.motor[1], 0.087] }] },
};
/** Seconds of the phases at the deck (reach, grip, lift) and on the floor (lower, release); the way between goes at PACE (m/s), and a radian of turning counts for TURN metres. Estimates; `brisk`: what is left of them when a man hurries. */
/** To go down to what lies low, and to let go and stand up again, takes a man so long (s, estimate): in 0.35 to 0.42 s the hips moved at 2.5 to 3.5 m/s. */
const RISE = 1.1;
export const STEPS = { reach: 0.6, grip: 0.25, lift: 1.1, lower: 1.3, release: 0.65 } as const, PACE = 1.15, TURN = 0.45;
const HEAVY: Record<string, number> = { rear_axle: 1.9, motor: 2.6, frame: 1.4, front_axle: 1.3 };

// ------------------------------------------------------------------ one unit from here to there
export interface Course {
  load: Load; /** ms at the usual pace. */ ms: { reach: number; grip: number; lift: number; move: number; lower: number; release: number };
  a: M4[]; b: M4[]; ways: { p: [number, number, number][]; d: number[] }[];
  /** Turn of the group against the load at the start (0 or half a turn when the group is taken the other way round). */ c: Carried;
}
const world = (f: { x: number; z: number; heading: number }, a: number, l: number, h: number): [number, number, number] => { const s = Math.sin(f.heading), o = Math.cos(f.heading); return [f.x + a * s + l * o, f.z + a * o - l * s, f.heading + h]; };
const courses = new Map<string, Course>(), known = new WeakMap<Carried, Course>(), downs = new WeakMap<Carried, Carried>(), held = new WeakMap<Load, { piece: number; man: number }[]>(); // every man of every gang asks in every step
/** The same load while it is put down: one object for each, not a new one in every step. */
export function asDown(c: Carried): Carried { let d = downs.get(c); if (!d) downs.set(c, (d = { ...c, down: true })); return d; }
const key = (c: Carried): string => { const d = (q: Deck): string => `${q.x.toFixed(2)},${q.z.toFixed(2)},${q.heading.toFixed(2)},${q.y.toFixed(2)}`; return `${c.comp}/${c.unit}/${d(c.from)}/${typeof c.to === "number" ? c.to : d(c.to)}/${c.to2 ?? ""}`; };
/** Chaikin: corners of a way cut off. */
function smooth(p: [number, number, number][]): [number, number, number][] {
  for (let r = 0; r < 3; r++) { const o = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const A = p[i], B = p[i + 1], at = (k: number): [number, number, number] => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; if (i) o.push(at(0.25)); if (i + 2 < p.length) o.push(at(0.75)); } o.push(p[p.length - 1]); p = o; } return p;
}
export function course(c: Carried): Course { let r = known.get(c); if (!r) known.set(c, (r = made(c))); return r; }
function made(c: Carried): Course {
  const k = key(c), had = courses.get(k); if (had) return had;
  const load = LOADS[c.comp], A = deckMatrix(c.from), a = onTruck(c.comp, c.unit, c.from.nose).map(([, m]) => A.clone().multiply(m)), b = typeof c.to === "number" ? down(c.comp, c.to, c.unit) : onTruck(c.comp, c.to2 ?? 0, c.to.nose).map(([, m]) => deckMatrix(c.to as Deck).multiply(m));
  let long = 0; const ways = load.pieces.map((q) => {
    const s = q.deck(c.unit, c.from.nose), p: [number, number, number][] = [world(c.from, s[0], s[1], s[2])];
    if (typeof c.to === "number") { const f = car(c.to); for (const v of [...q.via, q.stand]) p.push(world(f, v[0], v === q.stand && c.comp === "rear_axle" ? kitOf("rear_axle", f)[0] : v[1], v[2])); /* beside a column the axle lies farther along */ }
    else { const e = q.deck(c.to2 ?? 0, c.to.nose), z = world(c.to, e[0], e[1] + 0.02, e[2]); for (const v of c.over ?? []) p.push([v[0], v[1], Math.atan2(z[0] - p[0][0], z[1] - p[0][1])]); p.push(z); }
    for (let i = 1; i < p.length; i++) p[i][2] = p[i - 1][2] + wrap(p[i][2] - p[i - 1][2]);
    const w = smooth(p), d = [0], far = Math.max(0.3, ...q.men.map((m) => hyp(m.at[0], m.at[1]))); for (let i = 1; i < w.length; i++) d.push(d[i - 1] + hyp(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]) + Math.abs(w[i][2] - w[i - 1][2]) * Math.max(TURN * 0.9, far * 0.6));
    long = Math.max(long, d[d.length - 1]); return { p: w, d };
  });
  const r: Course = { load, c, a, b, ways, ms: { reach: (load.low || c.comp === "wheels" ? RISE : STEPS.reach) * 1000, grip: STEPS.grip * 1000, lift: 1000 * (HEAVY[c.comp] ?? STEPS.lift), move: (1000 * long) / PACE + 350, lower: STEPS.lower * 1000, release: ((load.low || c.comp === "wheels") && typeof c.to === "number" ? RISE : STEPS.release) * 1000 } };
  if (courses.size > 800) courses.clear(); courses.set(k, r); return r;
}
/** ms from the moment the first hand reaches out until the last piece is down. */
export const lagOf = (l: Load, slot: number): number => 1000 * (l.pieces[places(l)[slot].piece].lag ?? 0);
const lagMax = (l: Load): number => 1000 * Math.max(...l.pieces.map((q) => q.lag ?? 0));
/** ms before the last piece at which this man's is down. */
export const ahead = (l: Load, slot: number): number => lagMax(l) - lagOf(l, slot);
export const lasts = (c: Course): number => lagMax(c.load) + c.ms.reach + c.ms.grip + c.ms.lift + c.ms.move + c.ms.lower;
/** Which piece the man with this number has, and which place at it. */
export function places(load: Load): { piece: number; man: number }[] { let l = held.get(load); if (!l) held.set(load, (l = load.pieces.flatMap((p, piece) => p.men.map((_, man) => ({ piece, man }))))); return l; }
/** Share of the way that is gone at u: off and to a stand gently. */
const pace = (u: number): number => { const r = 0.22; return (u < r ? (u * u) / (2 * r) : u > 1 - r ? 1 - r - ((1 - u) * (1 - u)) / (2 * r) : u - r / 2) / (1 - r); };
function along(w: Course["ways"][number], u: number): [number, number, number] {
  const d = w.d[w.d.length - 1] * u; let i = 1; while (i < w.d.length - 1 && w.d[i] < d) i++;
  const p = w.p[i - 1], q = w.p[i], k = Math.min(1, Math.max(0, (d - w.d[i - 1]) / (w.d[i] - w.d[i - 1] || 1))); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
}
type Q = Pick<Handling, "phase" | "u"> & { load?: Carried; slot?: number };
/** Is it being put down (the clips of taking up then run back)? */
const lays = (q: Q): boolean => !!q.load?.down;
/** Where the group stands: at the deck until the part is up, on the way, at the place where it is laid down. */
function group(c: Course, piece: number, q: Q): Spot {
  const w = c.ways[piece], [x, z, heading] = along(w, q.phase === "move" ? pace(Math.min(1, Math.max(0, q.u))) : lays(q) ? 1 : 0); return { x, z, heading };
}
/** The deck at which the gang is now; null on the floor of a stand. */
const deckAt = (c: Course, q: Q): Deck | null => (!lays(q) ? c.c.from : typeof c.c.to === "number" ? null : c.c.to);
/** How far the part still has to be drawn over the deck towards the gang (m); pushed back onto a deck the same way. */
const drawn = (c: Course, P: Piece, q: Q): number => (P.slide && deckAt(c, q) && q.phase !== "move" ? P.slide * (q.phase === "lift" ? 1 - ease(q.u / 0.55) : 1) : 0);
/** So far beside his place he waits for it (m, estimate). */
const CLEAR = 0.5;
/** His place and the way he faces. */
export function spot(q: Q): Spot {
  const c = course(q.load!), s = places(c.load)[q.slot ?? 0], P = c.load.pieces[s.piece], m = P.men[s.man], f = group(c, s.piece, q), [x, z, h] = world(f, m.at[0], m.at[1], m.at[2]), out: Spot = { x, z, heading: wrap(h) };
  const D = deckAt(c, q), d = m.after ? 0 : drawn(c, P, q); if (d && D) { out.x -= d * Math.cos(D.heading); out.z += d * Math.sin(D.heading); } // he goes back with it as it comes
  // who cannot get at it yet keeps out of the way of the one who does, and steps up as it comes: they stood 0.26 m from middle to middle (F142)
  if (m.after && D && q.phase !== "move") { const k = CLEAR * Math.sign(m.at[1]) * (q.phase === "lift" ? 1 - ease((q.u - 0.2) / 0.32) : 1); out.x += k * Math.cos(f.heading); out.z -= k * Math.sin(f.heading); }
  if (m.takes !== undefined && D && q.phase !== "move") { const to = D.heading - HALF + m.takes; out.heading = wrap(h + wrap(to - h) * (q.phase === "lift" ? 1 - ease(q.u) : 1)); }
  return out;
}
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S = new THREE.Vector3();
/** From one place to another by the middle of the part. */
function mix(a: M4, b: M4, mid: THREE.Vector3, k: number, kq: number): M4 {
  a.decompose(P0, Q0, S); b.decompose(P1, Q1, S); P0.copy(mid).applyMatrix4(a); P1.copy(mid).applyMatrix4(b); P0.lerp(P1, k); Q0.slerp(Q1, kq); return new THREE.Matrix4().compose(P0, Q0, ONE).multiply(T(-mid.x, -mid.y, -mid.z));
}
const palm = (m: M4, q: Grip, w: number): Palm => { const f = (v: V3): V3 => new THREE.Vector3(...v).transformDirection(m).toArray() as V3; return { p: new THREE.Vector3(...q.p).applyMatrix4(m).toArray() as V3, out: f(q.out), fingers: f(q.fingers), thick: q.thick, w }; };
const ON_PANS = onFloor("small_parts")![1][1].clone().invert().multiply(onFloor("small_parts")![2][1]);
const DASH = { mid: new THREE.Vector3(0, 0.979, 0.512), up: 1.16, ahead: 0.67, right: 0.08, turn: (-118 * Math.PI) / 180 }, MID: Record<string, V3> = { front_axle: [0, 0.35, 1.27], rear_axle: [0, 0.38, -1.27], frame: [0, 0.63, -0.02], motor: [0, 0.03, 0], muffler: [-0.183, 0.555, -0.72] };
/** A wheel's place without the turn about its axle: the hands are at the sides of the tyre, whatever spoke is on top. */
const upright = (m: M4): M4 => { const x = new THREE.Vector3().setFromMatrixColumn(m, 0).normalize(), z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(0, 1, 0)).normalize(), y = new THREE.Vector3().crossVectors(z, x), o = new THREE.Vector3().setFromMatrixPosition(m); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(o); };
/** The dash between truck and floor (F201): both hands were at the end next to him, 0.3 m apart, and looked like folded arms. Its weight now lies on the right one, which slips round the lower corner and under it as
 *  the board leaves the ground; the left one is over the top edge, farther out. `k`: 0 as it stands there, 1 in his arms. Estimates. */
const flip = (v: V3): V3 => [-v[0], v[1], v[2]], turned = (h: Grip): Grip => ({ p: flip(h.p), out: flip(h.out), fingers: flip(h.fingers), thick: h.thick }), CORNER = { near: turned(EDGE), under: FETCH.dash.under, edge: FETCH.dash.edge }, OUT = 0.1;
const underDash = (k: number): Grip => turned(slip(CORNER, k)), overDash = (k: number): Grip => ({ ...TOP, p: [TOP.p[0] + OUT * k, TOP.p[1], TOP.p[2]] });
/** The drum between truck and floor (F199): it was carried by its near end alone, 0.7 m of it standing out into the air. On the truck it lies end-on to him. He raises that end while the other one still rests on the bed,
 *  draws the drum round before him, to the side on which its neighbour has gone already, and his left hand runs along the top of it to the far end. From there on it is held as from the kit to the car (heft.ts): by both
 *  ends, across his body, down to the floor. All figures: estimates. */
const DRUM = { half: 0.37, near: FETCH.tank.near, top: FETCH.tank.top }, END: V3 = [HEFT.tank.palm[0], LOW.tank[1] + 0.1905 + HEFT.tank.palm[1], LOW.tank[2]];
const unit = (v: V3): V3 => { const l = hyp3(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, between = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const blend = (a: Grip, b: Grip, k: number): Grip => ({ p: between(a.p as V3, b.p as V3, k), out: unit(between(a.out as V3, b.out as V3, k)), fingers: unit(between(a.fingers as V3, b.fingers as V3, k)), thick: 0 });
function drum(from: M4, man: Spot, u: number, floor: boolean, w: number): { m: M4; left: Palm; right: Palm } {
  const mid = new THREE.Vector3(0, LOW.tank[1] + 0.1905, LOW.tank[2]), H = HEFT.tank, s = Math.sin(man.heading), c = Math.cos(man.heading), a = mid.clone().applyMatrix4(from), e = from.elements, yaw0 = Math.atan2(e[8], e[10]);
  const near = ease((u - 0.05) / 0.7), far = floor ? near : ease((u - 0.35) / 0.6), k = ease((u - 0.1) / 0.85), kq = ease((u - 0.12) / (floor ? 0.7 : 0.8)), yaw = yaw0 + wrap(man.heading + Math.PI - yaw0) * kq, rise = H.up - a.y;
  const tip = Math.asin(Math.max(-0.5, Math.min(0.5, (rise * (near - far)) / (2 * DRUM.half)))), m = RY(yaw).multiply(new THREE.Matrix4().makeRotationZ(tip)).setPosition(a.x + (man.x + s * H.ahead - a.x) * k, a.y + (rise * (near + far)) / 2, a.z + (man.z + c * H.ahead - a.z) * k).multiply(T(-mid.x, -mid.y, -mid.z));
  // near the floor the fingers point down, as in heft.ts
  const dip = floor ? 0.5 * (1 - k) : 0, ahead: V3 = [0, -dip, -Math.sqrt(1 - dip * dip)], right: Grip = { p: END, out: [-1, 0, 0], fingers: ahead, thick: 0 }, left: Grip = { p: flip(END), out: [1, 0, 0], fingers: ahead, thick: 0 };
  if (floor) return { m, left: palm(m, left, w), right: palm(m, right, w) };
  const run = ease((u - 0.12) / 0.78), RIM: Grip = { p: [-0.33, DRUM.top.p[1], DRUM.top.p[2]], out: [0, -1, 0], fingers: [-0.3, 0, -0.954], thick: 0 };
  return { m, right: palm(m, blend(DRUM.near, right, ease((u - 0.1) / 0.5)), w), left: palm(m, run < 0.85 ? blend(DRUM.top, RIM, run / 0.85) : blend(RIM, left, (run - 0.85) / 0.15), w) };
}
/** Items of the unit and his palms, wherever he stands. */
export function carried(q: Q, man: Spot): Held & { items: M4[]; mine: number[] } {
  const c = course(q.load!), s = places(c.load)[q.slot ?? 0], P = c.load.pieces[s.piece], me = P.men[s.man], u = Math.min(1, Math.max(0, q.u)), comp = c.c.comp, lay_ = lays(q), end_ = lay_ ? c.b : c.a, f = P.men.length > 1 ? group(c, s.piece, q) : man;
  const still = q.phase === "reach" || q.phase === "grip", k = q.phase === "move" ? 1 : still ? 0 : u, w = q.phase === "reach" ? ease(u) : 1, items: M4[] = []; let on: Held["on"] = still ? (lay_ ? "floor" : "row") : "hands";
  const done = (l: Palm | null, r: Palm | null): Held & { items: M4[]; mine: number[] } => { const m = items[0], e = m.elements; return { x: e[12], y: e[13], z: e[14], yaw: Math.atan2(e[8], e[10]), on, left: l, right: r, m, items, mine: P.items }; };
  if (comp === "tank") { const d = drum(end_[P.items[0]], man, k, lay_ && typeof c.c.to === "number", w); items.push(d.m); return done(d.left, d.right); }
  if (comp === "radiator") {
    // the hold of 1914, from another place: one hand under the lower corner, one over the top, never let go
    const h = fetched({ part: comp, at: c.load.takes, phase: q.phase === "move" ? "move" : q.phase, u } as never, man, null, end_[P.items[0]]); items.push(h.m!); return done(h.left, h.right);
  }
  const F = RY(f.heading).setPosition(f.x, 0, f.z); let first: M4 | null = null;
  P.items.forEach((i, n) => {
    const from = end_[i]; let to: M4;
    if (comp === "dash") to = F.clone().multiply(T(-DASH.right, DASH.up, DASH.ahead)).multiply(RY(DASH.turn)).multiply(T(-DASH.mid.x, -DASH.mid.y, -DASH.mid.z));
    else if (comp === "wheels") to = F.clone().multiply(T(0, 1.1, 0.36 + (INNER.has(AT_CAR[i]) ? 0.0725 : -0.0725))).multiply(RY(HALF)).multiply(RX(spin(c.c.unit, i)));
    else if (comp === "fluids") to = F.clone().multiply(T(n ? 0.3 : -0.3, 0.47, 0.13)).multiply(RY(n ? 0.4 : -0.4));
    else if (n === 0 || comp === "motor" || comp === "frame") { to = F.clone().multiply(P.hold!); if (comp === "motor" && n) to.multiply(ON_CRADLE); }
    else to = first!.clone().multiply(ON_PANS); // the irons lie on the pans
    if (n === 0) first = to;
    if (q.phase === "move") { items.push(to); return; }
    // drawn over the deck first, then up; the weight is taken before it leaves the ground, and it is turned while it rises
    const mid = new THREE.Vector3(...(comp === "dash" ? (DASH.mid.toArray() as V3) : MID[comp] ?? [0, 0.1, 0])), D = deckAt(c, q), d = P.slide && D ? P.slide : 0; let base = from, v = k;
    if (d && D) { const g_ = d - drawn(c, P, q); base = T(g_ * Math.cos(D.heading), 0, -g_ * Math.sin(D.heading)).multiply(from); v = Math.min(1, Math.max(0, (k - 0.4) / 0.55)); }
    items.push(still ? base : mix(base, to, mid, ease((v - 0.08) / 0.92), ease((v - 0.12) / 0.8)));
  });
  const hold = (h: Hand | undefined): Palm | null => { if (!h) return null; const at = P.items.indexOf(h.i); let v = w; if (me.after && deckAt(c, q)) v = q.phase === "lift" ? ease((u - 0.52) / 0.2) : still ? 0 : 1; return palm(comp === "wheels" ? upright(items[at]) : items[at], h.grip, v); };
  if (comp === "dash") { const v = q.phase === "move" ? 1 : still ? 0 : ease((u - 0.1) / 0.4); return done(palm(items[0], overDash(v), w), palm(items[0], underDash(v), w)); }
  return done(hold(me.left), hold(me.right));
}
/** For the plant: where each item of the unit is now, by the men who have it; items nobody has yet stay where they lie. */
export const mineOf = (load: Load, slot: number): { piece: number; first: boolean } => { const s = places(load)[slot]; return { piece: s.piece, first: s.man === 0 }; };
/** Name and place by which the men module finds the clip (men/timing.ts): the way his body has to go is given by the height of the grip. On the floor he squats, at the deck he bends, at the upper wheels of a rack (grip above 1 m) he stands and takes them off as from a slide. */
export function clipFor(L: Load, q: Q, man: Spot, floor: boolean): { part: string; at: string } {
  if (q.phase === "move") return { part: L.part, at: L.takes }; if (floor) return L.low ? { part: "rear_axle", at: "" } : { part: L.part, at: L.lays };
  const c = course(q.load!); if (c.c.comp !== "wheels") return { part: L.part, at: L.lays };
  const h = carried({ ...q, phase: "reach", u: 0 } as Q, man), y = Math.max(h.left?.p[1] ?? 0, h.right?.p[1] ?? 0); return y > 1 ? { part: "radiator", at: "r" } : { part: L.part, at: L.lays };
}
