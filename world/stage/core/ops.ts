// What the men of an operation visibly do: work point on the chassis, side, reach. The operations
// and men per operation are sourced (S001, sim scenario): operations 3 to 8 on p.144, the end of 8 and 9 to 11
// p.145, 12 to 28 p.147, 29 to 35 p.149 (the end of 35 p.150), 36 to 45 p.150. S001 names the part, the work
// point is where that part sits on our model. ESTIMATES: the exact spot, the side where the text does not name
// one, the posture, and how the men of one operation share it. facts_core.md section 3.

import type { Posture, WorkReach } from "../contract";

/** One man's work point: a = metres ahead of mid wheelbase, h = height above the floor plane of the tyres, side +1 left / -1 right / 0 alternate by line position. */
export interface Anchor { a: number; h: number; side: 1 | -1 | 0; reach: WorkReach; /** How far the point lies from the car's axis, and how much nearer than the others he steps to it (m). */ l: number; near: number; /** Where he stands, metres ahead, if not opposite his work: at the front axle a wheel is in the way of his trunk once the wheels are on. */ stand?: number; /** From the table of places: how he stands, and that the place is his exactly. */ posture?: Posture }
const w = (a: number, side: 1 | -1 | 0, reach: WorkReach = "over_frame", h = 0.62, l = 0.3, near = 0, stand?: number): Anchor => ({ a, h, side, reach, l, near, stand });
/** With the wheels on (operation 34 and later) a man works at the front axle from ahead of the wheel, turned back to it, or at the steering rod from behind it. Estimates. */
const BEFORE = 1.92, BEHIND = 0.52;

/** Main line, State B, operation number to work points (one per man; more men repeat the list shifted). */
export const LINE_OPS: Record<number, Anchor[]> = {
  3: [w(-1.27, 1, "low", 0.45), w(-1.27, -1, "low", 0.45), w(1.27, 1, "low", 0.45)], // axles under the frame
  4: [w(1.2, 1, "waist"), w(1.2, -1, "waist")], // front axle, lamp brackets, guards
  5: [w(0.6, 1, "low", 0.45), w(0.6, -1, "low", 0.45)], // truss rods, rock shaft
  6: [w(1.27, 0, "waist", 0.45, 0.38)], // front spring
  7: [w(-0.9, 1), w(-0.9, -1)], // fender irons
  8: [w(-0.3, 1, "waist", 0.76, 0.36), w(-0.3, -1, "waist", 0.76, 0.36)], // gasoline tank and feed pipe
  9: [w(-1.24, 0, "low", 0.4)], // grease differential
  10: [w(0.9, 1, "over_frame", 0.65, 0.29), w(0.9, -1, "over_frame", 0.65, 0.29)], // place motor
  11: [w(-1.27, 1, "over_frame", 0.5, 0.58), w(-1.27, -1, "over_frame", 0.5, 0.58)], // rear-spring perch nuts
  12: [w(0.8, 0, "over_frame", 0.92, 0.1, 0.15)], // spark plugs, on top of the motor
  13: [w(1.28, 0, "over_frame", 0.6, 0.29)], // front support of the motor
  14: [w(0.12, 1, "over_frame", 0.6, 0.28), w(0.12, -1, "over_frame", 0.6, 0.28)], 15: [w(0.41, 0, "low", 0.42, 0.25)], // globe housing at the tail of the transmission case, its pins and wires
  16: [w(0.45, 1, "over_frame", 0.62, 0.31), w(0.45, -1, "over_frame", 0.62, 0.31)], // rear crank-case brackets on the frame
  17: [w(-1.03, 0, "low", 0.4, 0.52)], // grease cups
  18: [w(0.55, 1, "waist", 0.72, 0.4), w(0.55, -1, "waist", 0.72, 0.4)], // dash assembly
  19: [w(-0.9, -1, "low", 0.52, 0.31)], // muffler, at the right of the car
  20: [w(0.5, 0, "waist", 1.0)], 21: [w(0.1, 0, "low", 0.5)], 22: [w(0.95, 1, "over_frame", 0.6, 0.28)], // name plate on the dash; pedals; steering column to the frame
  23: [w(1.18, 0, "over_frame", 0.77, 0.19, 0.06)], 24: [w(0.6, 0)], 25: [w(1.27, 1, "over_frame", 0.61, 0.32), w(0.55, -1, "over_frame", 0.66, 0.4)], // commutator; gas pipe; pins at lamp brackets and dash
  26: [w(0.5, 1, "waist", 0.95), w(0.5, -1, "waist", 0.95)], 27: [w(1.27, 0, "over_frame", 0.64)], 28: [w(-0.6, -1, "low", 0.56, 0.27)], // hood blocks; radiator studs; muffler bolts
  29: [w(-0.1, 0, "low", 0.5)], 30: [w(0.8, 1, "low", 0.56), w(0.8, -1, "low", 0.56)], // motor pans under the frame
  31: [w(1.0, 1, "low", 0.4), w(0.4, 1, "low", 0.4), w(1.0, -1, "low", 0.4), w(0.4, -1, "low", 0.4)],
  32: [w(0.92, 1, "over_frame", 0.66)], // steering-gear bracket
  33: [w(1.27, 1, "low", 0.4), w(1.27, -1, "low", 0.4)], // wheels
  34: [w(0.7, 0)], 35: [w(0.9, 1, "over_frame", 0.8), w(-0.8, 1, "waist", 0.8), w(0.2, -1, "waist", 0.9)], // checkers
  36: [w(1.08, 0, "low", 0.45, 0.42, 0.1, BEHIND)], 37: [w(0.7, -1, "over_frame", 0.74, 0.24)], // steering rod; magneto wire and the bolts of the right side
  38: [w(1.5, 0, "waist", 0.95, 0.3, 0.14, BEFORE)], 39: [w(1.35, 0, "waist", 0.9, 0.28, 0.2, BEFORE)], 40: [w(1.34, 0, "low", 0.58, 0.28, 0.2, BEFORE)], // radiator, its water connection, nuts of its studs
  41: [w(0.1, 0, "low", 0.4)], 42: [w(0.92, 1, "over_frame", 0.66)], 43: [w(0.55, 0, "waist", 0.95, 0.38)], // bolts of the left side; final inspection
  44: [w(1.35, 1, "waist", 0.9, 0.28, 0.2, BEFORE), w(-0.6, -1, "low", 0.5)], 45: [w(0.43, 0, "waist", 0.93, 0.15, 0.1)],
};
/** What a man of this operation has in his hands when the next car comes near (parts: S001 pp.142-150; that he holds it ready: estimate). */
export const HELD: Readonly<Record<number, string>> = {
  4: "lamp_bracket", 5: "truss_rod", 7: "fender_iron", 12: "spark_plugs", 17: "grease_cups", 19: "exhaust_pipe", 20: "name_plate",
  23: "commutator", 24: "gas_pipe", 26: "hood_block", 30: "motor_pan", 33: "wheel",
};
export const opNumber = (op: string | null | undefined): number => Number(/op(\d+)/.exec(op ?? "")?.[1] ?? 0);

/** Side line (ops 1 and 2): men round a frame on the track, chassis-local [a, l]. */
export const SIDE_SLOTS: Record<number, [number, number][]> = {
  1: [[0.9, 0.78], [0.9, -0.78], [-0.6, 0.78]],
  2: [[1.35, 0.78], [1.35, -0.78], [-1.35, 0.78], [-1.35, -0.78], [0.1, 0.78], [0.1, -0.78]],
};

/** A work place round a crosswise chassis of 1913, chassis-local. `at` = [a, l, h] the hands' work point. */
export interface Place { a: number; l: number; at: [number, number, number]; reach: WorkReach }
const pl = (a: number, l: number, at: [number, number, number], reach: WorkReach): Place => ({ a, l, at, reach });
export const PLACES = {
  S1: pl(0.42, 0.66, [0.6, 0.25, 0.68], "over_frame"), S2: pl(-0.42, 0.66, [-0.35, 0.27, 0.68], "over_frame"),
  S3: pl(0.42, -0.66, [0.6, -0.25, 0.68], "over_frame"), S4: pl(-0.42, -0.66, [-0.35, -0.33, 0.58], "low"),
  F: pl(2.08, 0, [1.31, 0, 0.58], "waist"), R: pl(-1.98, 0, [-1.35, 0, 0.45], "low"),
  WFL: pl(1.27, 1.14, [1.27, 0.75, 0.38], "low"), WFR: pl(1.27, -1.14, [1.27, -0.75, 0.38], "low"),
  WRL: pl(-1.27, 1.14, [-1.27, 0.75, 0.38], "low"), WRR: pl(-1.27, -1.14, [-1.27, -0.75, 0.38], "low"),
} as const satisfies Record<string, Place>;
export type PlaceId = keyof typeof PLACES;

/**
 * Work places of a 1913 gang through its step: rows = equal parts of the operation, columns = man.
 * No place twice in a row, so two men never share one. Five steps in S001's order; places are estimates.
 */
export const GANG_PLACES: Record<number, PlaceId[][]> = {
  1: [["WFL", "WRL", "WFR", "WRR", "R"]],
  2: [["F", "WRL", "WRR", "WFL"], ["S1", "S2", "S4", "S3"]],
  3: [["WFL", "WFR", "R"], ["WRL", "WRR", "F"]],
  4: [
    ["F", "S1", "S2", "S3", "S4"], // each where he has just let go of the motor (crew.ts), so that nobody walks round the car first
    ["F", "S1", "S4", "S2", "WFR"],
    ["S3", "WFL", "S2", "R", "S4"],
    ["S2", "S1", "F", "S3", "S4"],
    ["WFR", "S4", "S1", "S2", "S3"],
    ["S1", "F", "S3", "S4", "WRL"],
  ],
  5: [["F", "S4", "S1"], ["S2", "F", "S3"]],
};
/** Where a gang waits beside a stand for its kit: chassis-local, turned to the aisle. */
export const WAIT_PLACES: [number, number][] = [[0.42, 0.84], [2.08, -0.4], [-0.42, -0.84], [2.05, 0.4], [-0.42, 0.84], [0.42, -0.84]];

/** Share of op04 after which a component has left the floor beside the stand (order S142 p.761, S143 p.443; shares are estimates). */
export const KIT_USED_AT: Record<string, number> = { front_axle: 0.62, rear_axle: 0.8, frame: 0.4, motor: 0.08, dash: 0.28, tank: 0.42, muffler: 0.58, radiator: 0.72, small_parts: 0.9 };

/**
 * Who brings a part from its kit to the car in 1913: men of the gang (index) and where each stands while it goes on
 * (chassis-local [a, l]). S001 pp.135-136: everything was carried by hand; who and how is an estimate.
 */
export const CREW: Record<string, { men: number[]; at: [number, number][] }> = {
  front_axle: { men: [0], at: [[1.64, 0]] }, rear_axle: { men: [1, 2], at: [[-1.27, 1.14], [-1.27, -1.14]] },
  frame: { men: [0, 1, 2], at: [[2.1, 0], [-1.98, 0.3], [-1.98, -0.3]] },
  motor: { men: [1, 2, 3], at: [[0.42, 0.66], [2.1, 0], [0.42, -0.66]] },
  dash: { men: [0], at: [[0.42, -0.66]] }, tank: { men: [1], at: [[-0.42, 0.66]] }, muffler: { men: [2], at: [[-0.42, -0.66]] }, radiator: { men: [3], at: [[2.1, 0]] },
};
/**
 * Heavy parts of 1913 that several men carry as one group: [a, l, facing (a, l)] of each man when the part is over its place
 * on the car (chassis-local, m). On the way from the kit every man keeps his place at the part. Men in the order in which a gang
 * fills the places, so a gang of two takes the first two; `ready` waits at the car and helps to set it down. Places are estimates;
 * they are the reach of a man's hands (0.36 m) from the ends and arms of the part.
 */
/** Places and turns are chosen so that the hands of the men's clips (0.36 m ahead, 0.24 m to each side) lie on the part: world/stage/cars/test/haul.test.ts. */
export const HAUL: Record<string, { home: [number, number]; men: { i: number; at: [number, number]; face: [number, number] }[]; ready?: { i: number; at: [number, number]; face: [number, number] } }> = {
  // one man for the front axle, two for the rear axle: the note on the crew of step 1 (chassis.A.gang.op01.crew)
  front_axle: { home: [1.27, 0], men: [{ i: 0, at: [1.64, 0], face: [-1, 0] }] },
  rear_axle: { home: [-1.27, 0], men: [{ i: 1, at: [-0.9, 0.98], face: [-0.42, -0.91] }, { i: 2, at: [-0.9, -0.98], face: [-0.42, 0.91] }] },
  frame: { home: [0, 0], men: [{ i: 0, at: [1.68, 0], face: [-1, 0] }, { i: 1, at: [-1.7, 0.27], face: [1, 0] }, { i: 2, at: [-1.7, -0.27], face: [1, 0] }] },
  motor: { home: [0.66, 0], men: [{ i: 1, at: [0.7, 0.5], face: [-0.3, -0.95] }, { i: 0, at: [1.8, 0.22], face: [-1, 0] }, { i: 2, at: [0.16, 0.46], face: [0.4, -0.92] }], ready: { i: 3, at: [0.42, -0.68], face: [0, 1] } },
};
/** Walking pace of a group with a heavy part (m/s, estimate). */
export const HAUL_PACE = 0.45;
/** And no faster than this on the average when the operation is short: beyond it side steps slide (m/s, estimate). */
export const HAUL_TOP = 0.7;
/** The carrier's timetable (ms before the part goes on): sets out for the kit, leaves with it, having spent `up` raising it; and how long his hands stay on it afterwards. Estimates. */
export const CARRY = { go: 14000, lift: 7000, up: 900, hold: 2000 } as const;
/** 1914: parts that a man takes from the stock beside the line when his operation begins, and puts on straight away (that he does it, and then: estimate). */
export const FETCHED: Readonly<Record<number, "tank" | "dash" | "radiator">> = { 8: "tank", 18: "dash", 38: "radiator" };

/** Side of the man who fetches: towards the stock between lines 1 and 2. */
export const fetchSide = (line: number): 1 | -1 => (line === 2 ? -1 : 1);

/** Operations that put a part on the car; shown first when several run on one car (contract CarPose.work). */
export const FITTING_OPS = new Set([1, 2, 3, 8, 10, 18, 19, 33, 38]);
