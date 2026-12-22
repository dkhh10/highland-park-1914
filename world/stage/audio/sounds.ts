// The vocabulary: every short sound, how loud it is one metre away, and how it may vary. Levels are
// estimates in dB (peak level of the event, fast weighting), chosen from everyday orders of
// magnitude: a hammer on steel about 100, a boot on concrete about 68. No 1913 measurement exists.

export type ShotId =
  | "hammer" | "tap" | "clink" | "wrench" | "brace" | "tighten" | "tool" | "light" | "medium" | "heavy"
  | "wheel" | "sheet" | "bin" | "axle" | "frame" | "press" | "hoist" | "step" | "link" | "linkdrop" | "slack"
  | "knock" | "call" | "squeak" | "crank";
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
  step: { level: 69, spread: 4, rate: 0.1 },
  link: { level: 85, spread: 1.2, rate: 0.03 },
  linkdrop: { level: 78, spread: 1.2, rate: 0.04 },
  slack: { level: 96, spread: 1, rate: 0.03 },
  knock: { level: 88, spread: 4, rate: 0.1 },
  call: { level: 88, spread: 3, rate: 0.05 },
  squeak: { level: 76, spread: 4, rate: 0.1 },
  crank: { level: 84, spread: 2, rate: 0.05 },
};
/** Continuous sounds: level at 1 m (estimate). */
export const LOOP_LEVEL = { idle: 79, drive: 86, truck: 84, murmur: 68, water: 70, hum: 76, street: 74, shop: 78 } as const;
