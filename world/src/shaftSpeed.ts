/**
 * D243 conflict 2: the line-shaft speed, in one place. Animation and description only; nothing in sim/ reads it
 * (test/shaftSpeed.test.ts checks that), so it cannot move a KPI.
 *
 * Parameter id: shop.lineshaft.rpm = 175 rpm, range 120-240, `estimate` (docs/sources.md, "shop.lineshaft.rpm").
 * Period practice: S407 Kent 1910 p.1109 (machine shops 120-240), S408 Colvin & Stanley 1914 p.441 (group-drive
 * 2 1/2-3 in shafting 150-200). No Highland Park figure exists.
 *
 * Every other shaft, pulley and belt speed follows from this value and the modelled pulley diameters by
 * arithmetic (no further source): driven rpm = driver rpm x D_driver / D_driven; belt speed = pi x D x rpm.
 */
export const LINE_SHAFT_RPM = 175;
export const LINE_SHAFT_RPM_RANGE: readonly [number, number] = [120, 240];

/** Pulley diameters (in) as modelled, from assets/manifest.json (dressing_se.json dimensions; estimates). */
export const PULLEY_IN = {
  lineD14: 14, lineD24: 24, lineD36: 36,
  machineOnD24Drop: 12,   // mach.shafting.belt_drop: 24-in shaft pulley to a 12-in machine pulley
  machineOnD14Drop: 8,    // mach.shafting.belt_drop.d14: 14-in shaft pulley to an 8-in machine pulley
  countershaftTightLoose: 12, // mach.shafting.countershaft: 12-in tight-and-loose pair driven from the line shaft
  hungShaftDrive: 24,     // mach.bg.belt_jack: 24-in line pulley to a 24-in pulley on the hung shaft
  pressFlywheel: 44,      // C-frame press flywheel, belted from a 24-in line pulley
} as const;

/** Speed of a shaft driven by a belt from a shaft of `driverRpm` (open belt, no slip). */
export function drivenRpm(driverRpm: number, driverIn: number, drivenIn: number): number {
  return (driverRpm * driverIn) / drivenIn;
}

/** Belt surface speed in ft/min on a pulley of `diameterIn` turning at `rpm`. */
export function beltFtPerMin(diameterIn: number, rpm: number): number {
  return (Math.PI * diameterIn * rpm) / 12;
}

/** Spoke passes per second for a pulley with `spokes` spokes (strobe check: compare with half the frame rate). */
export function spokePassHz(spokes: number, rpm: number): number {
  return (spokes * rpm) / 60;
}

/** Turn per frame (degrees) at `fps`, against the spoke spacing 360/spokes; strobing starts above half the spacing. */
export function degPerFrame(rpm: number, fps: number): number {
  return (rpm * 360) / 60 / fps;
}
