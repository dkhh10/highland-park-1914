// Slice 2 lighting (light-johnr): the data side of a room light set, a second, self-contained bake
// (lightmaps, probe grid, key direction, floor mask) for a streaming area such as the John R Final
// Assembly room. The shop's light set (shop_se.*) stays as it is; the room's materials are separate
// runtime materials (Lighting.bind with a room) that sample the room's textures, and while the
// camera is inside the room's box the CPU-side readers (meter, haze source, key light, flash) read
// the room's probes (Lighting.update). Baked by world/blender/light_johnr.py; settings in
// world/lighting/johnr_fa.json.

import type { LineProbeRecord } from "../lighting/lineProbes";
import { checkMaskRecord, roomMaskReadingParts } from "./bakeCheck";
import type { PlanarSpec } from "../lighting/lightmap";
import { baseMaterialName } from "../materials/library";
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
  /** Light pass 46: sha256 (file), pixelSha256 (decoded RGB) and bakedWith[part], as the shop's record. */
  floorMask: { file: string; planar: PlanarSpec; sha256?: string; pixelSha256?: string; bakedWith?: Record<string, string> };
}

export interface RoomSpec {
  /** Plant-feet plan box: inside it the room's probes feed the meter, haze, key light and flash. */
  box_ft: { X: [number, number]; Y: [number, number] };
  /** Above the building's top the meter blends to the open sky (incidentMeter of the room's file). */
  aboveTop_ft: number;
  aboveTopBlend_ft: number;
  /** John R materials pass: the key light's PCF radius (shadow-map texels) per tier while the camera is in the box (keyLight.tiers of the room's file); absent: the shop's. */
  keyPcfRadius_px?: Partial<Record<"high" | "medium" | "low", number>>;
  /** John R materials pass: the room's own slots (materials.overrides of the room's file). */
  overrides?: { from: string; to: string; assets: string[] }[];
}

export interface RoomLightData {
  id: string;
  meta: RoomLightmapMeta;
  spec: RoomSpec;
}

const jl = johnrLightingRaw as unknown as {
  room: { box_ft: RoomSpec["box_ft"] };
  incidentMeter: { aboveTop_ft: number; aboveTopBlend_ft: number };
  keyLight: { tiers?: Partial<Record<"high" | "medium" | "low", { pcfRadius_px?: number }>> };
  materials: { overrides?: { list: { from: string; to: string; assets: string[] }[] } };
};
const pcf = (t?: { pcfRadius_px?: number }) => t?.pcfRadius_px;

/** The John R Final Assembly room (State B). */
export const JOHNR_LIGHT: RoomLightData = {
  id: "johnR",
  meta: johnrLightmapRaw as unknown as RoomLightmapMeta,
  spec: {
    box_ft: jl.room.box_ft,
    aboveTop_ft: jl.incidentMeter.aboveTop_ft,
    aboveTopBlend_ft: jl.incidentMeter.aboveTopBlend_ft,
    keyPcfRadius_px: Object.fromEntries(Object.entries(jl.keyLight.tiers ?? {}).map(([k, v]) => [k, pcf(v)]).filter(([, v]) => v !== undefined)),
    overrides: (jl.materials.overrides?.list ?? []).map((o) => ({ from: o.from, to: o.to, assets: [...o.assets] })),
  },
};

/**
 * John R materials pass: the library name a room asset's glTF material resolves to (the room's own
 * slot from materials.overrides), or undefined to keep the material's own name.
 */
export function roomMaterialAs(spec: RoomSpec, assetId: string, material: string): string | undefined {
  const name = baseMaterialName(material);
  for (const o of spec.overrides ?? []) if (o.from === name && o.assets.includes(assetId)) return o.to;
  return undefined;
}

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
 * Light pass 27: `expected` lists the fabric assets the scene places (the room's lightmapped set);
 * one that the bake does not record was not in the bake, so the bake is refused as a whole (as the
 * shop's bake is refused for an asset without a recorded hash) instead of passing while that asset
 * is drawn on the probes alone.
 * Light pass 46: `floorMask` (the loaded mask file's SHA-256; null when not loaded) makes the room's floor
 * mask a bake input as the shop's (bakeCheck.ts checkMaskRecord over roomMaskReadingParts); omitted
 * (undefined), the mask is not checked.
 */
export function checkRoomBake(meta: RoomLightmapMeta, loaded: Record<string, string | null>, expected: readonly string[] = [], floorMask?: string | null): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (floorMask !== undefined) reasons.push(...checkMaskRecord(meta.floorMask, floorMask, roomMaskReadingParts(meta)).reasons.map((r) => `room ${r}`));
  const absent = [...new Set(expected)].filter((id) => !meta.assets?.[id]);
  if (absent.length) reasons.push(`no recorded hash for ${absent.length} of ${new Set([...expected, ...Object.keys(meta.assets ?? {})]).size} room assets (not in the bake): ${absent.join(", ")}`);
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
