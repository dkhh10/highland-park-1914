// One man takes a radiator or a tank of 1913 from the kit on the floor (F187) and brings it. One number drives his clip, the part and both palms. He squats before it (`crew_lift`, back up): until 28 December he went down in
// `crew_floor`, made for an axle that lies on the floor, which takes the head down to 0.6 m: the face lay on the radiator and on the end of the tank. His hands have one hold from the floor to the car: the sides of the
// radiator, the ends of the tank. Imports nothing: men, core and cars read it. All figures but RISE: estimates.
export type Hefted = "radiator" | "tank";
type V3 = [number, number, number];
export const isHefted = (part: string | null | undefined): part is Hefted => part === "radiator" || part === "tank";
/** Seconds before the lift in which he goes down and takes hold; of these, how long he is down with his hands on it; seconds of the lift itself (ops.ts: CARRY.up). */
export const DOWN = 1.4, HAS = 0.4, UP = 0.9;
/** Height of a palm (m) in `crew_lift` from phase 0.58 on in steps of 0.02, as measured on the rig. */
const RISE = [0.282, 0.284, 0.291, 0.307, 0.33, 0.36, 0.395, 0.434, 0.477, 0.522, 0.569, 0.617, 0.664, 0.709, 0.752, 0.792, 0.828, 0.858, 0.882, 0.899, 0.908], STEP = 0.02, FIRST = 0.58, LAST = 0.98, FLOOR = 0.36, OFF = 0.6;
/** The part: its middle on the floor (up, and ahead of him), and in his arms, for a man of size 1; where his left palm is from its middle (left, up); the right one mirrored. */
export const HEFT: Record<Hefted, { floor: number; before: number; up: number; ahead: number; palm: readonly [number, number] }> = {
  radiator: { floor: 0.3, before: 0.45, up: 0.95, ahead: 0.36, palm: [0.284, 0.07] }, tank: { floor: 0.185, before: 0.42, up: 0.92, ahead: 0.38, palm: [0.368, 0.1] },
};
const clamp = (u: number): number => Math.max(0, Math.min(1, u)), risen = (phase: number): number => { const q = Math.max(0, Math.min(RISE.length - 1, (phase - FIRST) / STEP)), i = Math.min(RISE.length - 2, Math.floor(q)); return RISE[i] + (RISE[i + 1] - RISE[i]) * (q - i); };
/** Phase of `crew_lift` at `u`, counted in lifts: below 0 he goes down and takes hold, 0..1 he comes up with it. */
export const heftPhase = (u: number): number => { const s = u * UP; return s < -HAS ? FLOOR * clamp((s + DOWN) / (DOWN - HAS)) : s < 0 ? FLOOR + (OFF - FLOOR) * (1 + s / HAS) : OFF + (LAST - OFF) * clamp(u); };
/** How far the part has come from the floor to his arms, 0..1: as far as the hands of the clip have. */
export const hefted = (u: number): number => { if (u <= 0) return 0; const a = risen(OFF); return (risen(heftPhase(u)) - a) / (risen(LAST) - a); };
/** His left palm in his own axes (left, up, ahead, m) and how much of it counts; `u` = 1 while he carries. The right one mirrored. */
export function heftPalm(part: Hefted, u: number, size: number): { p: V3; out: V3; fingers: V3; w: number } {
  const H = HEFT[part], k = hefted(u), q = clamp((u * UP + 2 * HAS) / HAS), up = H.floor + (H.up * size - H.floor) * k, ahead = H.before + (H.ahead * size - H.before) * k;
  return { p: [H.palm[0], up + H.palm[1], ahead], out: [-1, 0, 0], fingers: [0, -0.5 * (1 - k), Math.sqrt(1 - 0.25 * (1 - k) ** 2)], w: q * q * (3 - 2 * q) };
}
