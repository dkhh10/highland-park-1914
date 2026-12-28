// Where things stand on the short piece of the magneto line (m; along the line, up, from its middle to the visitor's side). Sources: docs/showpiece/facts_magneto.md.
import { WHEEL } from "./hand";
export type State = "A" | "B";
const IN = 0.0254;
/** The ledge of 1914 with tray and trough hangs so much higher than the asset has it (m): rim of the trough level with the rails, or a man folds up over it (estimate, D430). */
export const UPPER = 0.062;
export interface Plan { /** Underside of the wheels: top of the rails. */ rail: number; /** From one man to the next on the slide (estimate). */ gap: number; /** A man's distance from the middle of the line. */ stand: number;
  /** In a man's own axes (to his left, up, ahead): middle of the tray of magnets and of his trough, rims. */ tray: [number, number, number]; trough: [number, number, number]; /** Magnets in the tray: from one to the next along the line, half the way between the two rows (m). */ each: number; row: number; /** Top of the parts lying in it. */ heap: number; /** Where he lays his tool. */ rest: [number, number, number]; body: string }
/** 1913: how far a man stands from the middle of the slide (m, estimate): his apron at the rail, as in R001. */
const STAND_A = 0.4;
export const PLAN: Record<State, Plan> = {
  A: { rail: 27 * IN, gap: 31 * IN, stand: STAND_A, tray: [-0.2, 0.642, STAND_A + 0.345], trough: [0.2, 0.593, STAND_A + 0.34], each: 0.0425, row: 0.052, heap: 0.572, rest: [-0.31, 0.685, STAND_A + 0.32], body: "line_low" },
  B: { rail: 35 * IN, gap: 0, stand: 0.61, tray: [-0.226, 0.8128 + UPPER, 0.272], trough: [0.226, 0.8154 + UPPER, 0.272], each: 0.0495, row: 0.062, heap: 0.777 + UPPER, rest: [-0.235, 0.84 + UPPER, 0.38], body: "line_fit" },
};
/** Sixteen magnets round the wheel; the four next to him are worked, then he turns it on by a quarter. */
export const STEP = Math.PI / 8, QUARTER = Math.PI / 2;
/** Bolt: from its point to the middle of its head, head height; how far it stands out when it is only started by hand, and per turn (3/8-24). */
export const BOLT = { grip: 0.0222, head: 0.00635, shank: 0.01905, turn: IN / 24, started: (8 * IN) / 24, washer: 0.00165 };
/** Tools: from the origin to the point, the head, the crank (radius, height). build_magneto.py. */
export const BRACE = { tip: 0.1016, knob: 0.2591, crank: 0.1016, at: 0.1143, revs: 10 }, DRIVER = { tip: 0.0697, tee: 0.3832, crank: 0.0762, at: 0.2555, out: 0.1016, revs: 10 / 3 };
/** The asset has the crank of the driver twice as long: 6 in of the MTM element is the width of the circle, not its radius (D416). So much of its arm is taken off (m). */
export const SHORTER = 0.0762;
export const TOP = WHEEL.magnets;
/** The heap of the trough asset lies lower: it is raised to a trough two thirds full (m, estimate). */
export const RAISE: Record<State, number> = { A: 0.072, B: 0.055 };
/** The stretch shown: first station (from 0), men, seconds of the simulation written down. */
export const FIRST: Record<State, number> = { A: 2, B: 1 }, MEN = 7, SECONDS = 48;
/** With the brace a man works the bolts across the middle of the wheel from him: there the crank clears his coat (places on from the nearest, estimate). */
export const ACROSS: Record<State, number> = { A: 8, B: 0 };
/** How far the back is bent beyond the clip's own posture while nothing asks for more (rad, estimates): setting parts, cranking a tool. */
export const STOOP: Record<State, { set: number; tool: number }> = { A: { set: -0.45, tool: 0.1 }, B: { set: 0.12, tool: 0 } };
