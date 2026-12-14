/**
 * Slice 2 (frontend): picking chassis units by their stage asset's pick box (pure, no three.js).
 *
 * The stage assets part.chassis.* carry a tight pick proxy (node "<id>_pick": the lod0 bounding
 * box plus 1 in, manifest notes, mach-slice2b) and a socket 'pick' on solid geometry at every
 * stage. The runtime drops the proxy from the drawn pieces (assets.ts keeps it as
 * LoadedAsset.pickBox); a click is tested against each placed unit's box in the unit's frame
 * (the instance matrix), so a bare frame is as pickable as a finished chassis and the hit does
 * not depend on which LOD or which drawn triangles happen to be under the cursor.
 */

export type V3 = [number, number, number];
export interface PickBox {
  min: V3;
  max: V3;
}

/** Ray parameter of the entry into an axis-aligned box (slab test); 0 when the origin is inside; null on a miss. */
export function rayBox(o: V3, d: V3, b: PickBox): number | null {
  let t0 = 0;
  let t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) {
      if (o[k] < b.min[k] || o[k] > b.max[k]) return null;
      continue;
    }
    let a = (b.min[k] - o[k]) / d[k];
    let c = (b.max[k] - o[k]) / d[k];
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  return t0;
}

/**
 * Ray against a box given in a unit's frame; m = the unit's 4x4 world matrix, column-major
 * (three.js Matrix4.elements), affine. The ray is taken into the unit's frame without normalising
 * its direction, so the returned parameter is the same along the world ray (a world distance when
 * `d` is a unit vector).
 */
export function rayUnitBox(o: V3, d: V3, m: ArrayLike<number>, b: PickBox): number | null {
  // A = upper 3x3, c = translation; local = A^-1 (p - c)
  const a00 = m[0], a10 = m[1], a20 = m[2];
  const a01 = m[4], a11 = m[5], a21 = m[6];
  const a02 = m[8], a12 = m[9], a22 = m[10];
  const det = a00 * (a11 * a22 - a12 * a21) - a01 * (a10 * a22 - a12 * a20) + a02 * (a10 * a21 - a11 * a20);
  if (Math.abs(det) < 1e-12) return null;
  const id = 1 / det;
  const i00 = (a11 * a22 - a12 * a21) * id, i01 = (a02 * a21 - a01 * a22) * id, i02 = (a01 * a12 - a02 * a11) * id;
  const i10 = (a12 * a20 - a10 * a22) * id, i11 = (a00 * a22 - a02 * a20) * id, i12 = (a02 * a10 - a00 * a12) * id;
  const i20 = (a10 * a21 - a11 * a20) * id, i21 = (a01 * a20 - a00 * a21) * id, i22 = (a00 * a11 - a01 * a10) * id;
  const px = o[0] - m[12], py = o[1] - m[13], pz = o[2] - m[14];
  const lo: V3 = [i00 * px + i01 * py + i02 * pz, i10 * px + i11 * py + i12 * pz, i20 * px + i21 * py + i22 * pz];
  const ld: V3 = [i00 * d[0] + i01 * d[1] + i02 * d[2], i10 * d[0] + i11 * d[1] + i12 * d[2], i20 * d[0] + i21 * d[1] + i22 * d[2]];
  return rayBox(lo, ld, b);
}

export interface PickableUnit {
  id: number;
  /** World matrix of the unit (column-major). */
  m: ArrayLike<number>;
  box: PickBox;
}

/** Nearest unit whose pick box the ray enters, with the ray parameter; null when none. */
export function nearestUnit(o: V3, d: V3, units: Iterable<PickableUnit>, maxT = Infinity): { id: number; distance: number } | null {
  let best: { id: number; distance: number } | null = null;
  for (const u of units) {
    const t = rayUnitBox(o, d, u.m, u.box);
    if (t !== null && t <= maxT && (!best || t < best.distance)) best = { id: u.id, distance: t };
  }
  return best;
}

/** A point given in the unit's frame, in world coordinates (the 'pick' socket for test clicks). */
export function unitPoint(m: ArrayLike<number>, p: V3): V3 {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

/**
 * World matrix (column-major) of a unit placed at plant feet (X, Y, Z) turned rotZ degrees about
 * plant up, with the asset socket that sits at Z `seatM` above the asset origin (frame_seat, 0 for
 * the rail seat): the same as envPlace.instanceMatrix at unit scale with its height replaced by
 * Z - seat (world/test/unitPick.test.ts checks the two agree). Plant to world as frame.ts:
 * x = X, y = Z, z = -Y (feet to metres).
 */
export function unitMatrix(pl: { X: number; Y: number; Z: number; rotZ: number }, seatM: number, out: number[] | Float64Array = new Float64Array(16)): number[] | Float64Array {
  const FT_M = 0.3048;
  const r = (pl.rotZ * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  out.fill(0);
  out[0] = c;
  out[2] = -s;
  out[5] = 1;
  out[8] = s;
  out[10] = c;
  out[12] = pl.X * FT_M;
  out[13] = pl.Z * FT_M - seatM;
  out[14] = -pl.Y * FT_M;
  out[15] = 1;
  return out;
}

/**
 * Fallback box when a stage asset has no proxy: the manifest's lod0 box of the frame stage, plus
 * 1 in as the proxies are built (part.chassis.frame bbox_m). Asset frame, metres, y up.
 */
export const FRAME_PICK_FALLBACK: PickBox = { min: [-1.8288 - 0.0254, 0.1524 - 0.0254, -0.4064 - 0.0254], max: [1.524 + 0.0254, 0.2921 + 0.0254, 0.4064 + 0.0254] };
