// Where and how a man stands at his work: the result of a search (test/search.ts), computed once with the bodies the men are drawn with and written here
// by test/search.cli.ts --write; nothing in it is set by hand. The work point itself stays on the part (ops.ts), on the side rail of the frame, its front cross member and the rear axle it may slide along them (1913); crews, times and the order of the work come from the
// simulation. Place and posture are ESTIMATES: the sources name the part, not how a man stood at it. An operation that is not in the table keeps the rule of ops.ts.
import type { Posture } from "../contract";

/** Chassis-local, m: `ahead` of mid wheelbase; `out` from the car's axis, to the side he works at (1914), or to the left (1913). */
export interface WorkPlace { ahead: number; out: number; posture: Posture; /** 1914: +1 left of the car, -1 right. */ side?: 1 | -1; /** 1913, work on the frame or an axle: where on it, ahead of mid wheelbase and to the left. */ at?: [number, number] }
/** 1914: operation.man.line. */
export const PLACES_1914: Readonly<Record<string, WorkPlace>> = {
};
/** 1913: step.stretch of the operation.man of the gang. */
export const PLACES_1913: Readonly<Record<string, WorkPlace>> = {
};
