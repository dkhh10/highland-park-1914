// What a diffusing pane of glass shows from the inside: the light arriving on its far side, from
// the geometry around it (light pass 7, goal 2). No three.js; the TSL twin is in lit.ts
// (Lighting.glassViewNode) and must stay a line-for-line mirror of paneEOverPi below.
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
//    faces (glassView.exteriorRadiance_rel), below the horizon the bake's ground radiance.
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
  elevSky: number;
  elevBlocked: number;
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
  quadrature: { azimuths: number; elevationSky: number; elevationBlocked: number };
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
    if (st?.eavesHeight) top = val(st.eavesHeight);
    else if (b.id.startsWith("bldg.craneway") && plant.structure["bldg.craneway1"]?.eavesHeight) top = val(plant.structure["bldg.craneway1"].eavesHeight);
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
    elevSky: d.quadrature.elevationSky,
    elevBlocked: d.quadrature.elevationBlocked,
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
    const an = aX * nX + aY * nY; // horizontal part of omega . n per cos(elevation)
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
    // sky above the horizon
    const ds = (Math.PI / 2 - h) / s.elevSky;
    for (let j = 0; j < s.elevSky; j++) {
      const el = h + (j + 0.5) * ds;
      const ce = Math.cos(el), se = Math.sin(el);
      const w = Math.max(0, ce * an + se * nZ) * ce * ds;
      e += w * Lz * (r + (1 - r) * se);
    }
    // building faces between the true horizon and the obstruction's top
    const db = h / s.elevBlocked;
    for (let j = 0; j < s.elevBlocked; j++) {
      const el = (j + 0.5) * db;
      const ce = Math.cos(el), se = Math.sin(el);
      e += Math.max(0, ce * an + se * nZ) * ce * db * s.exterior;
    }
  }
  e *= dphi / Math.PI;
  // ground below the horizon: uniform radiance, cosine-weighted share (1 - sin beta) / 2 of the
  // far hemisphere (beta = elevation of the normal)
  e += sky.groundRadiance * (1 - nZ) / 2;
  return { e, inside: false, saw: !!saw };
}
