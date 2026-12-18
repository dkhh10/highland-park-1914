// What a diffusing pane of glass shows from the inside: the light arriving on its far side, from
// the geometry around it (light pass 7, goal 2). No three.js; the TSL twin is in lit.ts
// (glassViewNode.ts) must stay a mirror of paneEOverPi below (test: world/test/glassView.test.ts).
//
// A ribbed or sooted pane passes on (diffusely) the irradiance on its outer face: its radiance seen
// from the room is T x E_far / pi, with E_far the irradiance on the side AWAY from the viewer. Until
// pass 6 every pane used the unobstructed overcast sky on its slope (sky.ts planeIrradianceOverPi),
// so a sash facing another building, or a pane seen from outside its building, glowed like open
// sky. Here E_far / pi is integrated over the far hemisphere with the plant's buildings in the way:
//
//  - Occluders are boxes over the footprints of world/layout/plant.json `buildings` (multi-storey
//    heights by the storey rule of shop_se.json glassView, craneways to their eaves), the shop's
//    roof blocks (structure.bldg.shop.blocks) to their sawtooth ridge, and, for a pane of the
//    sawtooth glazing itself, the next tooth's ridge (structure.bldg.shop.roof: pitch, valley,
//    ridge, glazing slope): its own block then counts only to the valley height.
//  - A pane whose far side lies inside a box (seen from outside its building, or a sash looking into
//    a neighbour) shows the interior radiance glassView.interiorRadiance_rel.
//  - Per azimuth sector the horizon is the highest box top (or ridge) along that direction; the
//    sky above it is CIE overcast (bake.sky), the band below it the radiance of sky-lit building
//    faces (glassView.exteriorRadiance_rel), below the horizon the bake's ground radiance. The
//    elevation integral per azimuth sector is closed-form (sectorIntegral); azimuths are summed.
//
// Frame: plant feet (X east, Y north, Z up). World: x = X * 0.3048, y = Z * 0.3048, z = -Y * 0.3048.

import type { SkySpec } from "./sky";

export interface GlassBox {
  id: string;
  X: [number, number];
  Y: [number, number];
  /** Top for an ordinary pane (ft). */
  top_ft: number;
  /** Shop roof block: for a pane of its own sawtooth glazing the box ends at the valley. */
  sawBlock?: { face: [number, number] };
}

export interface GlassViewSpec {
  boxes: GlassBox[];
  saw: { valley_ft: number; ridge_ft: number; pitch_ft: number; slope_deg: number; ridgeRun_ft: number };
  interior: number;
  exterior: number;
  offset_ft: number;
  azimuths: number;
  /** cos of the largest angle between the pane's far normal and its block's glazing direction for a sawtooth pane. */
  sawCos: number;
}

interface PlantLike {
  buildings: { id: string; footprint: { X: [number, number]; Y: [number, number] }; storeys: number; roof?: string }[];
  structure: Record<string, any>;
}

export interface GlassViewData {
  interiorRadiance_rel: number;
  exteriorRadiance_rel: number;
  offset_ft: number;
  quadrature: { azimuths: number };
  storeyRule: { groundStorey_ft: number; upperStorey_ft: number; parapet_ft: number };
  oneStoreyTop_ft: number;
  sawtoothCos: number;
}

const val = (x: unknown): number => (typeof x === "number" ? x : (x as { ft?: number; deg?: number })?.ft ?? (x as { deg?: number })?.deg ?? NaN);

/** Boxes and sawtooth profile from plant.json and the glassView data of shop_se.json. */
export function glassViewSpec(plant: PlantLike, d: GlassViewData): GlassViewSpec {
  const roof = plant.structure["bldg.shop"].roof;
  const valley = val(roof.valleyHeight), ridge = val(roof.ridgeHeight), pitch = val(roof.toothPitch), slope = val(roof.glazingSlope);
  const run = pitch - (ridge - valley) / Math.tan((slope * Math.PI) / 180);
  const boxes: GlassBox[] = [];
  const sr = d.storeyRule;
  for (const b of plant.buildings) {
    if (b.id === "bldg.shop") continue; // replaced by its roof blocks below
    if (!(b.storeys > 0)) continue; // tanks, bins and docks: below the roofs
    let top: number;
    const st = plant.structure[b.id];
    // Craneways: to the ridge, not the eaves; their glazed monitor stands between the two (pass 7b:
    // with the box at the eaves the monitor's panes seen from outside showed open sky).
    const cw = plant.structure["bldg.craneway1"];
    if (st?.ridgeHeight) top = val(st.ridgeHeight);
    else if (st?.eavesHeight) top = val(st.eavesHeight);
    else if (b.id.startsWith("bldg.craneway") && cw?.ridgeHeight) top = val(cw.ridgeHeight);
    else if (st?.storeyHeights) top = (st.storeyHeights.ft as number[]).reduce((a, c) => a + c, 0) + (st.storeyHeights.parapet ?? 0);
    else if (b.storeys === 1) top = d.oneStoreyTop_ft;
    else top = sr.groundStorey_ft + sr.upperStorey_ft * (b.storeys - 1) + sr.parapet_ft;
    boxes.push({ id: b.id, X: b.footprint.X, Y: b.footprint.Y, top_ft: top });
  }
  for (const k of plant.structure["bldg.shop"].blocks as { id: string; X: [number, number]; Y: [number, number]; glazingFaces: string }[]) {
    const face: [number, number] = k.glazingFaces === "E" ? [1, 0] : k.glazingFaces === "W" ? [-1, 0] : k.glazingFaces === "S" ? [0, -1] : [0, 1];
    boxes.push({ id: `bldg.shop.${k.id}`, X: k.X, Y: k.Y, top_ft: ridge, sawBlock: { face } });
  }
  return {
    boxes,
    saw: { valley_ft: valley, ridge_ft: ridge, pitch_ft: pitch, slope_deg: slope, ridgeRun_ft: run },
    interior: d.interiorRadiance_rel,
    exterior: d.exteriorRadiance_rel,
    offset_ft: d.offset_ft,
    azimuths: d.quadrature.azimuths,
    sawCos: d.sawtoothCos,
  };
}

/** Entry distance (ft, > 0) of the horizontal ray q + t a into a box footprint, or null. */
export function slabEntry(qX: number, qY: number, aX: number, aY: number, b: { X: [number, number]; Y: [number, number] }): number | null {
  const ix = Math.abs(aX) < 1e-9 ? 1e9 * Math.sign(aX || 1) : 1 / aX;
  const iy = Math.abs(aY) < 1e-9 ? 1e9 * Math.sign(aY || 1) : 1 / aY;
  const tx0 = (b.X[0] - qX) * ix, tx1 = (b.X[1] - qX) * ix;
  const ty0 = (b.Y[0] - qY) * iy, ty1 = (b.Y[1] - qY) * iy;
  const tin = Math.max(Math.min(tx0, tx1), Math.min(ty0, ty1));
  const tout = Math.min(Math.max(tx0, tx1), Math.max(ty0, ty1));
  return tout >= tin && tin > 0 ? tin : null;
}

/**
 * Elevation integral of one azimuth sector (per radian of azimuth, before the 1/pi):
 * integral of max(0, a cos el + b sin el) cos el L(el) d el over [h, pi/2] with the CIE overcast
 * L = c0 + c1 sin el, plus the same over [0, h] with the uniform exterior radiance. Closed form:
 * with g = a cos + b sin = R cos(el - delta) the integrand is positive on [delta - pi/2, delta + pi/2],
 * and F is the antiderivative of (a cos + b sin) cos (c0 + c1 sin).
 */
export function sectorIntegral(a: number, b: number, h: number, c0: number, c1: number, ext: number): number {
  const d = Math.atan2(b, a);
  const L0 = Math.max(0, d - Math.PI / 2), H0 = Math.min(Math.PI / 2, d + Math.PI / 2);
  const F = (el: number, k0: number, k1: number) => {
    const c = Math.cos(el), sn = Math.sin(el);
    return a * k0 * (el / 2 + Math.sin(2 * el) / 4) - (a * k1 * c * c * c) / 3 + (b * k0 * sn * sn) / 2 + (b * k1 * sn * sn * sn) / 3;
  };
  let out = 0;
  const lo1 = Math.max(h, L0), hi1 = H0;
  if (hi1 > lo1) out += F(hi1, c0, c1) - F(lo1, c0, c1);
  const lo2 = L0, hi2 = Math.min(h, H0);
  if (hi2 > lo2) out += F(hi2, ext, 0) - F(lo2, ext, 0);
  return out;
}

/**
 * E/pi on the far side of a pane (relative to the overcast zenith radiance, the bake's unit).
 * p: point on the pane (plant ft); nFar: unit normal pointing to the side AWAY from the viewer.
 */
export function paneEOverPi(sky: SkySpec, s: GlassViewSpec, p: [number, number, number], nFar: [number, number, number]): { e: number; inside: boolean; saw: boolean } {
  const [nX, nY, nZ] = nFar;
  const q = [p[0] + nX * s.offset_ft, p[1] + nY * s.offset_ft, p[2] + nZ * s.offset_ft];
  // A pane of the sawtooth glazing: inside a roof block, between valley and ridge, its far normal
  // along (outward) or against (inward: seen from outside, the interior shows) the block's glazing.
  let saw: [number, number] | null = null;
  for (const b of s.boxes) {
    if (!b.sawBlock) continue;
    if (q[0] < b.X[0] || q[0] > b.X[1] || q[1] < b.Y[0] || q[1] > b.Y[1]) continue;
    if (p[2] < s.saw.valley_ft - 1 || p[2] > s.saw.ridge_ft + 1) continue;
    const c = nX * b.sawBlock.face[0] + nY * b.sawBlock.face[1];
    if (c < -s.sawCos) return { e: s.interior, inside: true, saw: true };
    if (c > s.sawCos) saw = b.sawBlock.face;
  }
  const topOf = (b: GlassBox) => (b.sawBlock && saw ? s.saw.valley_ft : b.top_ft);
  for (const b of s.boxes) if (q[0] > b.X[0] && q[0] < b.X[1] && q[1] > b.Y[0] && q[1] < b.Y[1] && q[2] < topOf(b)) return { e: s.interior, inside: true, saw: !!saw };
  const K = s.azimuths, dphi = (2 * Math.PI) / K;
  const Lz = sky.zenithRadiance, r = sky.horizonRatio;
  let e = 0;
  for (let k = 0; k < K; k++) {
    const phi = (k + 0.5) * dphi;
    const aX = Math.cos(phi), aY = Math.sin(phi);
    let T = 0;
    for (const b of s.boxes) {
      const t = slabEntry(q[0], q[1], aX, aY, b);
      if (t !== null) T = Math.max(T, (topOf(b) - q[2]) / t);
    }
    if (saw) {
      const c = aX * saw[0] + aY * saw[1];
      if (c > 0) {
        const dPerp = s.saw.ridgeRun_ft + (p[2] - s.saw.valley_ft) / Math.tan((s.saw.slope_deg * Math.PI) / 180);
        T = Math.max(T, ((s.saw.ridge_ft - q[2]) * c) / dPerp);
      }
    }
    const h = Math.atan(Math.max(T, 0));
    e += sectorIntegral(aX * nX + aY * nY, nZ, h, r * Lz, (1 - r) * Lz, s.exterior);
  }
  e *= dphi / Math.PI;
  // below the horizon: uniform radiance, cosine-weighted share (1 - sin beta) / 2 of the far hemisphere
  // (beta = elevation of the normal). The ground for a sash; for a pane of the sawtooth glazing the
  // neighbouring tooth's roof, which rises from the valley at the pane's foot (light pass 37: the bake
  // scene's path trace gives these panes E/pi 0.365 on their far side, of which 0.005 comes from outside
  // surfaces; with the ground's 0.12 the model gave 0.43), so the sky-lit exterior radiance.
  e += (saw ? s.exterior : sky.groundRadiance) * (1 - nZ) / 2;
  return { e, inside: false, saw: !!saw };
}
