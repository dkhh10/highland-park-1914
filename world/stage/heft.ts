// One man takes a radiator or a tank of 1913 from the kit on the floor (F187). Until 28 December he stood upright, his hands empty at carrying height, and the part rose into them by
// itself: it ran on a clock of its own (cars/carry.ts), and his clip changed to `hold_load` in the moment it left the floor. Now one number drives all three: the clip in which he goes
// down and comes up with something low (`crew_floor`, which ends where `hold_load` begins), the part, and his palms on it. Imports nothing: men, core and cars read it.
export type Hefted = "radiator" | "tank";
export const isHefted = (part: string | null | undefined): part is Hefted => part === "radiator" || part === "tank";
/** Seconds before the lift in which he is down with his hands on it (estimate). */
export const DOWN = 0.9;
/** Height of a palm (m) in `crew_floor` from phase 0.58 on in steps of 0.02, as measured on the rig; how far it is to his side and ahead. */
const RISE = [0.028, 0.031, 0.042, 0.065, 0.099, 0.141, 0.192, 0.249, 0.311, 0.378, 0.446, 0.515, 0.583, 0.65, 0.712, 0.77, 0.822, 0.866, 0.901, 0.926, 0.939], CLIP = { side: 0.179, ahead: 0.342 } as const, FIRST = 0.58, LAST = 0.98;
/** Where in the clip he has hold of it on the floor, and where his palms are then: to the side, up, ahead (m): at the edges of the radiator, under the drum. */
const LOW: Record<Hefted, { phase: number; palm: readonly [number, number, number] }> = { radiator: { phase: 0.695, palm: [0.27, 0.18, 0.39] }, tank: { phase: 0.62, palm: [0.2, 0.05, 0.42] } };
/** And upright, as `hold_load` has them. */
const HIGH = [0.25, 1.01, 0.36] as const;
const clamp = (u: number): number => Math.max(0, Math.min(1, u)), risen = (phase: number): number => { const q = Math.max(0, Math.min(RISE.length - 1, (phase - FIRST) / 0.02)), i = Math.min(RISE.length - 2, Math.floor(q)); return RISE[i] + (RISE[i + 1] - RISE[i]) * (q - i); };
/** Phase of `crew_floor` at `u`: below 0 he is down with his hands on it, 1 = upright. */
export const heftPhase = (part: Hefted, u: number): number => LOW[part].phase + (LAST - LOW[part].phase) * clamp(u);
/** How far the part has come from the floor to his hold, 0..1: as far as the palms of the clip have. */
export const hefted = (part: Hefted, u: number): number => { const a = risen(LOW[part].phase); return (risen(heftPhase(part, u)) - a) / (RISE[RISE.length - 1] - a); };
/** How far his left palm has to be from where the clip has it, in his own axes (left, up, ahead, m), for a man of this size; the right one mirrored. */
export function heftShift(part: Hefted, u: number, size: number): [number, number, number] {
  const k = hefted(part, u), P = LOW[part].palm, to = (i: 0 | 1 | 2): number => P[i] + (HIGH[i] * size - P[i]) * k; return [to(0) - CLIP.side * size, to(1) - risen(heftPhase(part, u)) * size, to(2) - CLIP.ahead * size];
}
