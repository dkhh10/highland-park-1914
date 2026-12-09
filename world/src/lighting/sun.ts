/**
 * Sun position for the plant (world_scene.md §2: latitude 42.41° N, longitude 83.10° W, plant
 * north about 15° west of true north). Low-precision solar geometry (Cooper declination,
 * apparent solar time), good to about 0.5° — ample for daylight baking and the runtime sun.
 *
 * API
 *   sunPosition({ dayOfYear, solarHour, latitudeDeg? })  -> { altitudeDeg, azimuthTrueDeg }
 *   sunDirectionWorld(pos)                                -> unit vector towards the sun, world frame
 *   dayOfYear('1914-01-15')                               -> 15
 */
import { trueAzimuthToPlant } from '../frame';

export const SITE = { latitudeDeg: 42.41, longitudeDeg: -83.1 } as const;

export interface SunPosition {
  altitudeDeg: number;
  /** clockwise from TRUE north */
  azimuthTrueDeg: number;
}

const D = Math.PI / 180;

export function dayOfYear(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const t0 = Date.UTC(y, 0, 1);
  return Math.round((Date.UTC(y, m - 1, d) - t0) / 86400000) + 1;
}

/** solarHour: apparent solar time in hours (12 = solar noon). */
export function sunPosition(o: { dayOfYear: number; solarHour: number; latitudeDeg?: number }): SunPosition {
  const lat = (o.latitudeDeg ?? SITE.latitudeDeg) * D;
  const decl = 23.44 * D * Math.sin((2 * Math.PI * (284 + o.dayOfYear)) / 365);
  const H = 15 * (o.solarHour - 12) * D;
  const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) + Math.PI;
  return { altitudeDeg: alt / D, azimuthTrueDeg: (((az / D) % 360) + 360) % 360 };
}

/**
 * Unit vector pointing TO the sun in the world frame (metres, +Y up, x = plant X, z = −plant Y).
 * Plant azimuth = true azimuth rotated by the plant-north bearing (frame.ts).
 */
export function sunDirectionWorld(p: SunPosition): [number, number, number] {
  const azP = trueAzimuthToPlant(p.azimuthTrueDeg) * D;
  const alt = p.altitudeDeg * D;
  const X = Math.cos(alt) * Math.sin(azP);
  const Y = Math.cos(alt) * Math.cos(azP);
  return [X, Math.sin(alt), -Y];
}

/**
 * Whether direct sun reaches a sloped glazing face. faceAzimuthPlantDeg: the outward horizontal
 * direction the glass faces (plant frame, 90 = plant east); slopeDeg: glass slope from horizontal.
 */
export function sunOnGlazing(p: SunPosition, faceAzimuthPlantDeg: number, slopeDeg: number): boolean {
  if (p.altitudeDeg <= 0) return false;
  const s = sunDirectionWorld(p);
  const a = faceAzimuthPlantDeg * D;
  const tilt = slopeDeg * D; // outward normal: horizontal part sin(slope), up part cos(slope)
  const n: [number, number, number] = [Math.sin(tilt) * Math.sin(a), Math.cos(tilt), -Math.sin(tilt) * Math.cos(a)];
  return s[0] * n[0] + s[1] * n[1] + s[2] * n[2] > 0;
}
