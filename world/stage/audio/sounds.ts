// The vocabulary: every short sound, how loud it is one metre away, and how it may vary. Levels are
// estimates in dB (peak level of the event, fast weighting), chosen from everyday orders of
// magnitude: a hammer on steel about 100, a boot on concrete about 68. No 1913 measurement exists.

export type ShotId =
  | "hammer" | "tap" | "clink" | "wrench" | "brace" | "tighten" | "tool" | "light" | "medium" | "heavy"
  | "wheel" | "sheet" | "bin" | "axle" | "frame" | "press" | "hoist" | "step" | "link" | "linkdrop" | "slack"
  | "knock" | "squeak";
export type LoopId = "idleA" | "idleB" | "idleC" | "drive" | "truckA" | "truckB" | "truckC" | "murmurA" | "murmurB" | "murmurC" | "street" | "water" | "hum" | "shop";

export interface ShotSpec { level: number; /** Random spread of level (dB) and playback rate (share). */ spread: number; rate: number }
export const SHOTS: Record<ShotId, ShotSpec> = {
  hammer: { level: 98, spread: 5, rate: 0.07 },
  tap: { level: 86, spread: 4, rate: 0.1 },
  clink: { level: 76, spread: 5, rate: 0.12 },
  wrench: { level: 81, spread: 4, rate: 0.1 },
  brace: { level: 80, spread: 3, rate: 0.08 },
  tighten: { level: 87, spread: 3, rate: 0.08 },
  tool: { level: 85, spread: 4, rate: 0.1 },
  light: { level: 80, spread: 4, rate: 0.12 },
  medium: { level: 90, spread: 3, rate: 0.08 },
  heavy: { level: 98, spread: 3, rate: 0.06 },
  wheel: { level: 86, spread: 3, rate: 0.08 },
  sheet: { level: 88, spread: 3, rate: 0.1 },
  bin: { level: 87, spread: 3, rate: 0.08 },
  axle: { level: 98, spread: 3, rate: 0.06 },
  frame: { level: 99, spread: 3, rate: 0.05 },
  press: { level: 97, spread: 1, rate: 0.02 },
  hoist: { level: 84, spread: 3, rate: 0.06 },
  step: { level: 62, spread: 4, rate: 0.1 },
  link: { level: 91, spread: 2, rate: 0.06 },
  linkdrop: { level: 84, spread: 3, rate: 0.11 },
  slack: { level: 96, spread: 1, rate: 0.03 },
  knock: { level: 70, spread: 4, rate: 0.1 },
  squeak: { level: 68, spread: 4, rate: 0.1 },
};
/**
 * 1914: the chain leads and the small sounds around it step back (dB). They could be counted but told
 * nothing: a hoist rattling against the beat, fittings set down, tools far down the line. The mix, not physics.
 */
export const BESIDE_THE_CHAIN: Partial<Record<ShotId, number>> = { hoist: -6, clink: -4, wrench: -2, tighten: -2, linkdrop: -4 };
export const BESIDE_FAR = -4;
/** Continuous sounds: level at 1 m (estimate). */
export const LOOP_LEVEL = { idle: 79, drive: 86, truck: 57, murmur: 60, water: 68, hum: 84, street: 68, shop: 69 } as const;
