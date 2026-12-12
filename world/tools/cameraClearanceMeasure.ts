/**
 * The camera-clearance measure, pure (no sim, no import.meta.glob), shared by world/tools/cameraClearance.ts (the
 * crowd r11 check and its test) and world/tools/make_background.ts (the generator refuses a background man that
 * fails it). Machinery pass 13 moved it here from cameraClearance.ts unchanged so that there is one rule.
 * Estimates and their reasons: see the header of cameraClearance.ts.
 */
import { BG_ROW_JITTER_M } from '../src/bgJitter';

export const CLEAR = { CLEAR_FT: 2.0, BODY_R_FT: 1.5, BODY_TOP_FT: 6.25 };
const FT = 0.3048;
export const JITTER_FT = BG_ROW_JITTER_M / FT;

export type P2 = [number, number];
export type P3 = [number, number, number];

/** Distance (ft) from a point to a vertical capsule axis swept along the plan segment a-b, z 0..BODY_TOP_FT. */
export function axisDist(p: P3, a: P2, b: P2): number {
  const ab = [b[0] - a[0], b[1] - a[1]], ap = [p[0] - a[0], p[1] - a[1]];
  const L2 = ab[0] * ab[0] + ab[1] * ab[1];
  const u = L2 > 1e-12 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / L2)) : 0;
  const dxy = Math.hypot(ap[0] - u * ab[0], ap[1] - u * ab[1]);
  const dz = p[2] > CLEAR.BODY_TOP_FT ? p[2] - CLEAR.BODY_TOP_FT : p[2] < 0 ? -p[2] : 0;
  return Math.hypot(dxy, dz);
}

/** Plan segment a background man's root may take: the runtime's row jitter along his row (across his facing), both ways. */
export function bgManSegment(X: number, Y: number, rotZ: number): { a: P2; b: P2 } {
  const r = (rotZ * Math.PI) / 180;
  const ux = Math.cos(r), uy = Math.sin(r);
  return { a: [X - ux * JITTER_FT, Y - uy * JITTER_FT], b: [X + ux * JITTER_FT, Y + uy * JITTER_FT] };
}

/** Body clearance (ft) of a man on segment a-b from a camera at p: distance to the capsule axis minus the body radius. */
export const bodyClearance = (p: P3, a: P2, b: P2) => axisDist(p, a, b) - CLEAR.BODY_R_FT;
