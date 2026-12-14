// Slice 2 lighting (light-johnr): the data side of a room light set, a second, self-contained bake
// (lightmaps, probe grid, key direction, floor mask) for a streaming area such as the John R Final
// Assembly room. The shop's light set (shop_se.*) stays as it is; the room's materials are separate
// runtime materials (Lighting.bind with a room) that sample the room's textures, and while the
// camera is inside the room's box the CPU-side readers (meter, haze source, key light, flash) read
// the room's probes (Lighting.update). Baked by world/blender/light_johnr.py; settings in
// world/lighting/johnr_fa.json.

import type { LineProbeRecord } from "../lighting/lineProbes";
import type { PlanarSpec } from "../lighting/lightmap";
import johnrLightmapRaw from "../../../assets/light/johnr_fa.lightmap.json";
import johnrLightingRaw from "../../lighting/johnr_fa.json";

interface RoomAtlas {
  file: string;
  px: [number, number];
  range: number;
  fileLow?: string;
  sha256?: string;
}

export interface RoomLightmapMeta {
  room: string;
  bake: { id: string };
  atlases: { floor: RoomAtlas & { planar: PlanarSpec }; shell: RoomAtlas & { asset?: string }; inst: RoomAtlas };
  instances: Record<string, { atlas: "inst"; count: number; lightmapST: [number, number, number, number][] }>;
  assets: Record<string, { file: string; sha256: string }>;
  probes: LineProbeRecord & { bytes?: number };
  keyLight: { direction_world: [number, number, number]; share: number };
  floorMask: { file: string; planar: PlanarSpec };
}

export interface RoomSpec {
  /** Plant-feet plan box: inside it the room's probes feed the meter, haze, key light and flash. */
  box_ft: { X: [number, number]; Y: [number, number] };
  /** Above the building's top the meter blends to the open sky (incidentMeter of the room's file). */
  aboveTop_ft: number;
  aboveTopBlend_ft: number;
}

export interface RoomLightData {
  id: string;
  meta: RoomLightmapMeta;
  spec: RoomSpec;
}

const jl = johnrLightingRaw as unknown as { room: { box_ft: RoomSpec["box_ft"] }; incidentMeter: { aboveTop_ft: number; aboveTopBlend_ft: number } };

/** The John R Final Assembly room (State B). */
export const JOHNR_LIGHT: RoomLightData = {
  id: "johnR",
  meta: johnrLightmapRaw as unknown as RoomLightmapMeta,
  spec: { box_ft: jl.room.box_ft, aboveTop_ft: jl.incidentMeter.aboveTop_ft, aboveTopBlend_ft: jl.incidentMeter.aboveTopBlend_ft },
};

/** Is a plant point (ft) inside the room's plan box? */
export function inRoomBox(spec: RoomSpec, Xft: number, Yft: number): boolean {
  const b = spec.box_ft;
  return Xft >= b.X[0] && Xft <= b.X[1] && Yft >= b.Y[0] && Yft <= b.Y[1];
}

/** Weight of the open sky in the meter reading at height Z (ft): 0 under the building's top, 1 over the blend above it. */
export function roomSkyWeight(spec: RoomSpec, Zft: number): number {
  return Math.min(Math.max((Zft - spec.aboveTop_ft) / spec.aboveTopBlend_ft, 0), 1);
}

/**
 * Does the room bake belong to the loaded assets? Every fabric asset of the bake record must be
 * loaded with the SHA-256 the bake recorded (as bakeCheck.ts for the shop). `loaded`: id -> SHA-256.
 */
export function checkRoomBake(meta: RoomLightmapMeta, loaded: Record<string, string | null>): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const [id, rec] of Object.entries(meta.assets ?? {})) {
    const have = loaded[id];
    if (have === undefined) reasons.push(`${id} not loaded`);
    else if (!have) reasons.push(`${id} has no hash`);
    else if (have !== rec.sha256) reasons.push(`${id} changed since the bake`);
  }
  if (!meta.atlases?.floor || !meta.atlases?.inst || !meta.atlases?.shell) reasons.push("atlas missing in the bake record");
  return { ok: reasons.length === 0, reasons };
}

/** Per-instance lightmapST (vec4 each) of an asset, in placement order; throws when the count differs. */
export function roomLightmapST(meta: RoomLightmapMeta, assetId: string, count: number): Float32Array {
  const rec = meta.instances[assetId];
  if (!rec) throw new Error(`no room lightmap for ${assetId}`);
  if (rec.count !== count) throw new Error(`${assetId}: baked for ${rec.count} instances, scene has ${count}; re-run the room bake`);
  const out = new Float32Array(count * 4);
  rec.lightmapST.forEach((st, i) => out.set(st, i * 4));
  return out;
}
