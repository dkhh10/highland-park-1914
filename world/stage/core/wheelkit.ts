// Where the four wheels of a kit stand beside a car of 1913, before anybody has taken them (deliver.ts sets them down there, wheelsA.ts takes them up).
import { KIT_AT } from "./plan";

export const AT_CAR = ["fl", "fr", "rl", "rr"] as const;
export type Corner = (typeof AT_CAR)[number];
/** The wheels stand one beside the other, treads along the car, the last to go nearest to it (m from the middle of the kit to the left). */
const ROW: Record<Corner, number> = { rr: -0.2175, rl: -0.0725, fl: 0.0725, fr: 0.2175 };
/** Where each stands beside its car (chassis-local, ahead and left), and a little turned as men set them down (rad). */
export const wheelInKit = (at: Corner, seed = 0): { a: number; l: number; turn: number } => ({ a: KIT_AT.wheels[0] + 0.05 * Math.sin(seed * 7.3 + ROW[at] * 40), l: KIT_AT.wheels[1] + ROW[at], turn: 0.06 * Math.sin(seed * 3.1 + ROW[at] * 90) });
