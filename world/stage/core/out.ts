// 1913: numbers of the cut in the way out of his finished car (D306): the page (follow.ts) and the worker (away.ts) go by the same.
import type { Need } from "./need";
import { HALL } from "./plan";

/** The picture comes back when the car has at most so far to the door (m of its way, from outside at least OUT past it), and is looked at in such steps of the plant (s): coarse on the way that is left out, fine where the moment is chosen. Estimates. */
export const NEAR_DOOR = 6, OUT = 4.2, COARSE = 0.25, FINE = 0.1, /** and he sees it come through the door: at the latest it stands in it, its middle so far before the wall (m) */ LEFT = 0.3;
/** Deeper than this (m) something is inside the car. */
export const DEEP = 0.03;
export const toDoor = (n: Need): number => Math.hypot(HALL.door.x - n.x, HALL.door.z - n.z);
