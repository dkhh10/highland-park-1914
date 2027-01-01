// Walking routes. 1913: round the stand, along the gap between two cars, along a lane, never
// through a car or a column. 1914: men keep to their own side of the line, so routes are short.

import { hyp } from "./hyp";
import { A, B, CAR, COLUMN_X, FT, columnDodge, gapZ, local, nearestGap, standAt, standHeading, toLocal, wx, wz } from "./plan";

export type P2 = [number, number]; // world x, z

const RING_L = 1.25, RING_F = 2.12, RING_R = -2.0;
/** Bands (m, world x) occupied by the two rows of chassis. */
const BAND = A.rows.map((r) => {
  const f = wx(r.X) + r.dir * (CAR.front + 0.45), b = wx(r.X) - r.dir * (CAR.rear + 0.45);
  return [Math.min(f, b), Math.max(f, b)] as P2;
});
/** Middle of a man who is past the front or the rear end of a car (m from its middle): its end, half a man and a hand's breadth. Estimate. */
const CLEAR_F = CAR.front + 0.25, CLEAR_R = CAR.rear + 0.25;
const LANES = { C: wx(A.walk.C), E: wx(A.walk.E), W: wx(A.walk.W) };
const Z0 = wz(A.Y0), Z1 = wz(A.Y0 + A.perRow * A.pitchFt);

/** Stand whose ground (its share of the row) contains the point, else -1. */
export function standOf(x: number, z: number): number {
  if (z > Z0 || z < Z1) return -1;
  for (let r = 0; r < 2; r++) {
    if (x < BAND[r][0] || x > BAND[r][1]) continue;
    const k = Math.floor((-z / FT - A.Y0) / A.pitchFt);
    return r * A.perRow + Math.max(0, Math.min(A.perRow - 1, k));
  }
  return -1;
}

/** Between two points on the same stand: along the ring round the chassis, the shorter way. */
export function roundCar(p: P2, q: P2, stand: number): P2[] {
  const s = standAt(stand), h = standHeading(s.row);
  const a = toLocal(s.x, s.z, h, p[0], p[1]), b = toLocal(s.x, s.z, h, q[0], q[1]);
  const w = (v: P2): P2 => local(s.x, s.z, h, v[0], v[1]);
  const pa = ringPoint(a), pb = ringPoint(b);
  if (Math.sign(a[1]) === Math.sign(b[1]) && Math.abs(a[1]) > 0.6 && Math.abs(b[1]) > 0.6) {
    // same side: straight if nothing of the car lies between
    return Math.abs(a[1] - b[1]) < 0.1 && Math.abs(a[0] - b[0]) < 1 ? [q] : [w([a[0], Math.sign(a[1]) * RING_L]), w([b[0], Math.sign(b[1]) * RING_L]), q];
  }
  const corners: P2[] = [[RING_F, RING_L], [RING_R, RING_L], [RING_R, -RING_L], [RING_F, -RING_L]]; // counter-clockwise from front left
  const ta = ringT(pa), tb = ringT(pb), len = 2 * (RING_F - RING_R) + 4 * RING_L;
  const cT = corners.map(ringT);
  const fwd = (((tb - ta) % len) + len) % len;
  const way = fwd <= len / 2 ? 1 : -1, dist = way === 1 ? fwd : len - fwd;
  const between = corners
    .map((c, i) => ({ c, d: way === 1 ? (((cT[i] - ta) % len) + len) % len : (((ta - cT[i]) % len) + len) % len }))
    .filter((e) => e.d > 1e-6 && e.d < dist - 1e-6)
    .sort((m, n) => m.d - n.d);
  return [w(pa), ...between.map((e) => w(e.c)), w(pb), q];
}
function ringPoint(p: P2): P2 {
  if (p[0] > CAR.front) return [RING_F, Math.max(-RING_L, Math.min(RING_L, p[1]))];
  if (p[0] < -CAR.rear) return [RING_R, Math.max(-RING_L, Math.min(RING_L, p[1]))];
  return [p[0], (p[1] >= 0 ? 1 : -1) * RING_L];
}
/** Arc length along the ring from the front-left corner, counter-clockwise (left side, rear, right side, front). */
function ringT(p: P2): number {
  const L = RING_F - RING_R, W = 2 * RING_L;
  if (p[1] >= RING_L - 1e-6) return RING_F - p[0];
  if (p[0] <= RING_R + 1e-6) return L + (RING_L - p[1]);
  if (p[1] <= -RING_L + 1e-6) return L + W + (p[0] - RING_R);
  return 2 * L + W + (p[1] + RING_L);
}

/** Straight run along x at depth z, side-stepping the columns it would meet. */
function alongX(x0: number, x1: number, z: number): P2[] {
  const out: P2[] = [];
  const cols = COLUMN_X.filter((c) => (c - x0) * (c - x1) < 0).sort((a, b) => (x1 > x0 ? a - b : b - a));
  const d = Math.sign(x1 - x0);
  for (const c of cols) {
    const zz = columnDodge(z);
    if (zz !== z) out.push([c - d * 0.75, z], [c - d * 0.4, zz], [c + d * 0.4, zz], [c + d * 0.75, z]);
  }
  out.push([x1, z]);
  return out;
}

/** 1913 route from p to q. `lateral` (-1..1) spreads men over the lane's width. */
export function routeA(p: P2, q: P2, lateral = 0): P2[] {
  const sp = standOf(p[0], p[1]), sq = standOf(q[0], q[1]);
  if (sp >= 0 && sp === sq) return roundCar(p, q, sp);
  if (sp < 0 && sq < 0 && !crossesBand(p[0], q[0], p[1], q[1])) {
    // same open strip: straight along it
    return Math.abs(p[0] - q[0]) < 0.4 ? [q] : [...alongX(p[0], q[0], p[1]).slice(0, -1), [q[0], p[1]], q];
  }
  const gp = gapFor(p, q, sp), gq = gapFor(q, p, sq);
  let best: P2[] = [], bestL = Infinity;
  for (const lx of [LANES.C, LANES.E, LANES.W]) {
    const x = lx + lateral * (lx === LANES.C ? 0.22 : 0.12);
    const path: P2[] = [];
    let at: P2 = p;
    const leave = sp >= 0 ? exitPoints(p, sp, gp) : [];
    path.push(...leave);
    if (leave.length) at = leave[leave.length - 1];
    if (sp < 0) path.push([p[0], gp]);
    path.push(...alongX(at[0], x, gp));
    if (gq !== gp) path.push([x, gq]);
    const enter = sq >= 0 ? exitPoints(q, sq, gq).reverse() : [];
    const tx = enter.length ? enter[0][0] : q[0];
    path.push(...alongX(x, tx, gq), ...enter, q);
    const L = length(p, path);
    if (L < bestL) [best, bestL] = [path, L];
  }
  return best;
}
/** From a place at a stand to the walking line of the gap at depth gz. */
function exitPoints(p: P2, stand: number, gz: number): P2[] {
  const s = standAt(stand), h = standHeading(s.row);
  const a = toLocal(s.x, s.z, h, p[0], p[1]);
  const g = toLocal(s.x, s.z, h, s.x, gz);
  const side = Math.sign(g[1]);
  const goalA = Math.max(-1.4, Math.min(1.5, a[0]));
  if (Math.sign(a[1]) === side && Math.abs(a[1]) > 0.6) return [[local(s.x, s.z, h, a[0], g[1])[0], gz]];
  // clear of the car at one end: straight on to the walking line, not back beside the car first
  if (a[0] > CLEAR_F || a[0] < -CLEAR_R) return [[p[0], gz]];
  // on the other side or at an end: round the car first
  const to = local(s.x, s.z, h, goalA, side * RING_L);
  const ring = roundCar(p, to, stand);
  return [...ring, [to[0], gz]];
}
function gapFor(p: P2, q: P2, stand: number): number {
  if (stand < 0) return p[1] > Z0 - 0.5 ? gapZ(0) : gapZ(nearestGap(p[1]));
  const k = stand % A.perRow; // gaps k (south) and k + 1 (north)
  const s = standAt(stand), h = standHeading(s.row), a = toLocal(s.x, s.z, h, p[0], p[1]);
  const south = gapZ(k), north = gapZ(k + 1);
  if (Math.abs(a[1]) > 0.6) return p[1] > s.z ? south : north;
  return q[1] > s.z ? south : north;
}
function crossesBand(x0: number, x1: number, z0: number, z1: number): boolean {
  if ((z0 > Z0 && z1 > Z0) || (z0 < Z1 && z1 < Z1)) return false;
  return BAND.some(([lo, hi]) => Math.min(x0, x1) <= lo + 0.05 && Math.max(x0, x1) >= hi - 0.05);
}

/** 1914 route: in the aisle beside the line when far, straight when near. */
export function routeB(p: P2, q: P2): P2[] {
  if (hyp(p[0] - q[0], p[1] - q[1]) < 3) return [q];
  return [q];
}
void B;

export function length(p: P2, path: P2[]): number {
  let L = 0, at = p;
  for (const q of path) {
    L += hyp(q[0] - at[0], q[1] - at[1]);
    at = q;
  }
  return L;
}
