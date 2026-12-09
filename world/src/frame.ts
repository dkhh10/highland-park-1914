/**
 * Plant frame (HP-1914, feet, Z up) to world frame (metres, +Y up, right-handed).
 * docs/interfaces/world_scene.md §2: x = X·0.3048, y = Z·0.3048, z = −Y·0.3048.
 * This is the only place where the conversion is written down.
 */

export const FT_TO_M = 0.3048;
export const IN_TO_FT = 1 / 12;

/** Plant north is about 15° west of true north (architecture.md §1.2, S106 p.20 north arrow, ±3°). */
export const PLANT_NORTH_WEST_OF_TRUE_DEG = 15;

export interface PlantPoint {
  X: number;
  Y: number;
  Z?: number;
}

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}

export function plantToWorld(p: PlantPoint): WorldPoint {
  return { x: p.X * FT_TO_M, y: (p.Z ?? 0) * FT_TO_M, z: -p.Y * FT_TO_M };
}

export function worldToPlant(w: WorldPoint): Required<PlantPoint> {
  return { X: w.x / FT_TO_M, Y: -w.z / FT_TO_M, Z: w.y / FT_TO_M };
}

/**
 * A rotation about plant +Z (counter-clockwise seen from above, +X towards +Y) by `deg`
 * is the rotation about world +Y by the same angle. Returns a unit quaternion [x, y, z, w].
 */
export function plantRotZToWorldQuat(deg: number): [number, number, number, number] {
  const h = (deg * Math.PI) / 360;
  return [0, Math.sin(h), 0, Math.cos(h)];
}

/** Plant-frame scale (along X, Y, Z) to world-frame scale (along x, y, z). */
export function plantScaleToWorld(s: { sx?: number; sy?: number; sz?: number }): [number, number, number] {
  return [s.sx ?? 1, s.sz ?? 1, s.sy ?? 1];
}

/**
 * Bearing of plant +Y measured clockwise from true north, in degrees (negative = west of north).
 * Used to rotate the sun direction into the plant frame.
 */
export function plantNorthBearingDeg(): number {
  return -PLANT_NORTH_WEST_OF_TRUE_DEG;
}

/** Converts a true-north azimuth (clockwise from true north) to a plant-frame azimuth (clockwise from plant north). */
export function trueAzimuthToPlant(azDeg: number): number {
  const a = azDeg - plantNorthBearingDeg();
  return ((a % 360) + 360) % 360;
}

/** A length as written in layout files: decimal feet, {ft, in}, or {in}. */
export type Length = number | { ft?: number; in?: number };

export function lengthToFeet(v: Length): number {
  if (typeof v === 'number') return v;
  if (v === null || typeof v !== 'object') throw new Error(`not a length: ${JSON.stringify(v)}`);
  const ft = v.ft ?? 0;
  const inch = v.in ?? 0;
  if (typeof ft !== 'number' || typeof inch !== 'number' || (v.ft === undefined && v.in === undefined)) {
    throw new Error(`not a length: ${JSON.stringify(v)}`);
  }
  return ft + inch * IN_TO_FT;
}

export function lengthToMetres(v: Length): number {
  return lengthToFeet(v) * FT_TO_M;
}
