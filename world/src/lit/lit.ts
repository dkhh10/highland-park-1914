// Runtime lighting and materials (world_scene.md §9, §12; lighting agent's first pass):
//
//  - Materials: every glTF material is bound BY NAME to the shared library
//    (world/materials/library.json via materials/library.ts): PBR textures from assets/tex, tile
//    size from the slot (UV0 is metres for env, mach, part and prop assets), packed ORM, and the
//    geometry-driven grime model (AO darkening, floor splash and soot by height, floor oil and
//    wear mask, macro tone noise) written in TSL here, because the runtime uses the WebGPU node
//    materials (the GLSL snippets of library.ts and lightmap.ts are documentation of the maths).
//  - Baked light: decoded lightmaps (rgb = (L / range)^(1/2.2), a = AO) enter the material as
//    irradiance pi x L through NodeMaterial.setupLightMap, so three's Lambert term gives
//    albedo x L, the lighting agent's preview. Three atlases: the planar floor map (plant feet,
//    image rows north-up: loaded with a vertical flip), the per-instance atlas (lightmapST per
//    instance, glTF v-down, no flip) and the optional shell atlas (TEXCOORD_1 of the shell's
//    non-floor faces; used when the bake ships one with real coverage).
//  - A bake is used only when it is shown to belong to the loaded assets (bakeCheck.ts: bake id
//    and per-asset SHA-256 of the .glb). Otherwise everything is lit by the probes, the console
//    warns once and lighting().bake says why: a stale bake never silently lights wrong texels.
//    Accepted bakes stream in after the first view (an optional low-resolution atlas first);
//    until a texture has arrived its faces take the probes (one uniform per atlas, no recompile).
//  - Key light (high, medium): one shadow-casting directional light over the near field. Its
//    unshadowed irradiance is subtracted from the probe and baked irradiance of the same
//    surfaces, so it adds no energy: it only moves part of the existing light into a direction
//    and lets near objects (men, units, the line, floor props) shadow the floor and each other.
//    Diffuse only (DiffuseKeyLight, light pass 22): the probe specular already carries its light.
//    Direction and share: shop_se.json keyLight (the glazing band seen from the line, 49° up,
//    4° south of plant east; pass 2). Shadow map size, PCF radius and normal bias per tier from
//    keyLight.tiers. The probes' per-probe dominant direction is no longer used for it.
//  - Probes: the ambient-cube grid (assets/light/shop_se.probes.json) as one 3D texture (the six
//    faces stacked along its depth, bake 17), and over the magneto line the active state's dense
//    line grid (lightmap.json lineProbes, baked with the line, its furniture and proxy men present;
//    lighting/lineProbes.ts), blended in over blend_ft inside the rect's edge;
//    evaluated per fragment by a custom light (ProbeGridLight) that every lit material sees:
//    diffuse irradiance pi x cube(n) for everything not lightmapped, and a rough specular
//    radiance cube(reflect) for every material (lightmapped ones too, so metal is not black).
//    The diffuse part enters ONCE, through iblIrradiance (three's PhysicalLightingModel turns
//    iblIrradiance into diffuse as well as multi-scatter specular; adding it to `irradiance` too
//    counted the probe light twice on men and machines, and added it on top of the lightmap on
//    baked surfaces: frontend pass 3, fixed-point comparison).
//  - Lamps (light pass 33: off by day, shop_se.json lamps.on false; the glass is then a probe-lit
//    surface and nothing below applies until the switch is set): the enamel-dome lamp glass is emissive (shop_se.json lamps.bulbRadiance_rel). The lamp
//    flux (lamps.power_rel) is in the bake: lightmaps and probes carry it, shadowed by everything
//    baked (light_pass.py add_lamps lights every bake part). Bake 17 (D077 item 2): the runtime's
//    point lights at the nearest lamps (high 3, medium 1) added the same flux a second time,
//    unshadowed; lampCount() is now 0 on every tier, so lamp light comes from one place, the bake.
//    The globes' exposed radiance is capped at lamps.globeCap_midIn x
//    midIn (they bloomed into soft balls). Matched-camera renders add the photographer's flash
//    (shop_se.json flash.perCamera); the visitor's 1914 photo mode has a flash toggle
//    (flash.photoMode default and strength).
//  - Glazing: diffusing ribbed wired glass (sunPatchJudgement): an unlit panel whose radiance is
//    transmission x E/pi of the overcast sky on the pane (sky.ts). No sun, no environment map.
//  - Haze: height-dependent extinction of shop_se.json `haze` over the whole shop, integrated
//    along the view ray in a few steps (analytic single scattering, all tiers). The source at
//    each step is the probe light at that height (light pass 12, hazeSourceOfCube): the cube's
//    sphere-mean radiance, scattered with the Henyey-Greenstein phase convolved with the probe
//    field's own spread about its own mean direction, so looking towards the glazing the haze
//    lifts and looking away it stays dark. The flash does not light the haze.
//
// Units: everything is in the bake's relative radiance (overcast zenith = 1.0). The exposure is
// keyed by the post pass (photo1914.ts): in colour mode on incident light at the camera
// (meterAt, light pass 22), in the 1914 mode by its own chain; never a fixed constant.

import * as THREE from "three/webgpu";
import {
  Fn, If, Loop, Break, vertexStage, abs, acos, atan, attribute, cameraPosition, clamp, exp, float, floor, fog, fract, fwidth, int, ivec2, log2, length, max, min, mix, mod, normalMap, normalWorld, normalWorldGeometry, output, positionWorld,
  pow, reflectVector, round, roughness as roughnessProp, select, smoothstep, sqrt, texture, texture3D, textureLoad, uniform, uv, vec2, vec3, vec4, dot,
} from "three/tsl";
import type { Occluders } from "../lighting/occluders";
import { FlashPCFShadowFilter } from "./flashShadowFilter";
import libraryRaw from "../../materials/library.json";
import { MANIFEST, sha256Hex } from "../assets";
import lightmapRaw from "../../../assets/light/shop_se.lightmap.json";
import probesRaw from "../../../assets/light/shop_se.probes.json";
import hazeFarRaw from "../../../assets/light/shop_se.hazeFar.json";
import lightingRaw from "../../lighting/shop_se.json";
import { bindSharedImage, swapTextureImage } from "./textureSwap";
import { texGate, texStandInColour, texWaits } from "./texGate";
import { grimeFlattenBound, grimeFlattenK, loadLibrary, resolveMaterial, srgbToLinear, tiledUVTransform, type GrimeModel, type IndexedLibrary, type ResolvedMaterial, type RGB } from "../materials/library";
import { planarFloorUVTransform, validateLightmapMeta, type HazeSpec, type LightmapMeta } from "../lighting/lightmap";
import { decodeProbeSHHalfs, packSH, sampleAmbientCube, SH_IRRADIANCE_BAND, validateProbeGrid, type AmbientCube, type ProbeGrid } from "../lighting/probes";
import { decodeLineProbes, packFaces, sampleLineProbes, type LineProbeGrid, type LineProbeRecord } from "../lighting/lineProbes";
import { inRoomBox, roomSkyWeight, type RoomLightData } from "./roomLight";
import { HAZE_GS_MAX, hazeSourceOfCube } from "../lighting/hazeSource";
import { planeIrradianceOverPi, slopedNormal, type SkySpec } from "./sky";
import { glassViewSpec, type GlassViewData } from "./glassView";
import { glassFarENode, glassStraightNode } from "./glassViewNode";
import plantRaw from "../../layout/plant.json";
import { bakeAssetsText, checkBake, checkFloorReflInputs, recordedHashIn, specWindowKey, type BakeCheck, type FloorReflCheck } from "./bakeCheck";
import { textSha } from "./placedLayout";
import { KEY_CASTER_TOP_M, shadowRegion } from "../instancing";
import { floorLinePlan, type FloorLineHave } from "./floorLine";
import { edgeWearConstants, flashClearRule, flashConstants, floorLineConstants, keyLightConstants, lampConstants, lineAOConstants, macroConstants } from "./litConstants";
import { COLOUR_ADAPT_LIMIT, REC709 as REC709_W, limitedMeter, photoConstants } from "../photo1914.constants";
import { meterAnchor } from "./adaptLimit";
import { EYE_HEIGHT } from "../eyeHeight";
import { lightUrls as lightUrlsOf } from "./lightUrls";
import { gatherTriangles, lampPoint, placeLamp, type LampFrame, type PlaceResult, type TriSet } from "./flashClear";

type N = any; // TSL node (the typings of three/tsl are too narrow for chained swizzles here)

const FT = 0.3048;
/** Ridge height of the shop (plant.json bldg.shop.roof.ridgeHeight): above it the meter reads the open sky. */
const SHOP_RIDGE_FT = (plantRaw as unknown as { structure: Record<string, { roof?: { ridgeHeight?: { ft: number } } }> }).structure["bldg.shop"]?.roof?.ridgeHeight?.ft ?? 20;

/**
 * Threshold on the macro texture's B channel (tex.macro.noise, fBm) above which a share `cover`
 * of texels lies: t = a - b sqrt(cover), a and b fitted to the shipped texture's quantiles
 * (library.json macroTextures[].bQuantileFit, materials pass 1). A property of the noise texture,
 * not of any photograph.
 */
const B_FIT = (libraryRaw as unknown as { macroTextures?: { bQuantileFit?: { a: number; b: number } }[] }).macroTextures?.[0]?.bQuantileFit ?? { a: 1, b: 0 };
export function macroBThreshold(cover: number): number {
  return B_FIT.a - B_FIT.b * Math.sqrt(Math.max(0, cover));
}
function macroBThresholdNode(cover: N): N {
  return float(B_FIT.a).sub(sqrt(max(cover, 0)).mul(B_FIT.b));
}

/** UV of a tiled slot texture, aligned with the Blender material (library.ts tiledUVTransform). */
function tiledUV(uvScale: number, uvScaleV = uvScale): N {
  const [su, sv, ou, ov] = tiledUVTransform(uvScale, uvScaleV);
  return uv().mul(vec2(su, sv)).add(vec2(ou, ov));
}
export type LitMode = "probe" | "inst" | "floor" | "bg";
export type LitTier = "high" | "medium" | "low";

const texUrls = import.meta.glob(["../../../assets/tex/*.webp", "../../../assets/light/*.webp", "../../../assets/light/*.avif", "../../../assets/light/*.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
function urlOf(file: string): string | null {
  const norm = file.replace(/^\.?\/?/, "");
  for (const [k, v] of Object.entries(texUrls)) if (k.endsWith("/" + norm)) return v;
  return null;
}

/** URLs to try for a file of assets/light, AVIF twin first (see lightUrls.ts). */
function lightUrls(file: string): string[] {
  return lightUrlsOf(file, urlOf, !avifFailed.value);
}
/** Set once an AVIF lightmap failed to decode: later loads go straight to WebP. */
const avifFailed = { value: false };

export const LIBRARY: IndexedLibrary = loadLibrary(libraryRaw);
export const LIGHTMAP_META = lightmapRaw as unknown as LightmapMeta & { bake: { sky: SkySpec } };
/**
 * Light pass 22: the incident meter in the open, facing up, under the bake's CIE overcast sky:
 * E/pi = Lz (r + (1 - r) 2/3) (horizonRatio r), as Rec. 709 luminance of the sky colour.
 */
/** Open-sky blend of the incident meter outside the probe grid (shop_se.json incidentMeter). */
const METER = (lightingRaw as unknown as { incidentMeter: { outsideBlend_ft: number; aboveRidgeBlend_ft: number } }).incidentMeter;
const SKY_UP_LUM = (() => {
  const s = LIGHTMAP_META.bake.sky;
  const c = s.color_linear;
  return s.zenithRadiance * (s.horizonRatio + ((1 - s.horizonRatio) * 2) / 3) * (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
})();

/** Background-layer bake (lightmap.json `background`, light pass 3): per-placement rects in the `bg` atlas. */
export interface BackgroundBake {
  atlas: string;
  placements: Record<string, { asset: string; state: string; lightmapST: [number, number, number, number] }>;
  assets: Record<string, { file?: string; sha256: string }>;
}
export const BG_BAKE: BackgroundBake | null = (() => {
  const b = (lightmapRaw as unknown as { background?: BackgroundBake }).background;
  const a = (lightmapRaw as unknown as { atlases: Record<string, unknown> }).atlases;
  return b && b.placements && b.assets && a[b.atlas] ? b : null;
})();
/** The atlas spec of the background bake (file, px, range, low-resolution file). */
const BG_ATLAS = BG_BAKE ? (lightmapRaw as unknown as { atlases: Record<string, { file: string; px: [number, number]; range: number; fileLow?: string }> }).atlases[BG_BAKE.atlas] : null;
export const PROBES = probesRaw as unknown as ProbeGrid;
/**
 * Light pass 39: haze source of the shop's regions west of the coarse probe grid (assets/light/shop_se.hazeFar.json,
 * hazefar39.py: path-traced panoramas in Craneway No. 1 and the west half), per probe level: sphere-mean radiance c0
 * and the vertical band-1 moment bUp. gridFrom_ft: the grid's source applies east of it (the south-east block).
 */
export const HAZE_FAR = hazeFarRaw as unknown as { levels_ft: number[]; gridFrom_ft: number; regions: { id: string; X_ft: [number, number]; c0: [number, number, number][]; bUp: number[] }[] };
/** Light pass 39: one colour for the far regions' in-scatter (one varying, D171): the mean of the regions' c0 / lum at
 * the 5 ft level (craneway 1.018 1.003 0.920, west half 1.134 0.985 0.755). */
export const HAZE_FAR_TINT: [number, number, number] = (() => {
  const k = 1;
  const t = HAZE_FAR.regions.map((r) => { const c = r.c0[k]; const l = REC709_W[0] * c[0] + REC709_W[1] * c[1] + REC709_W[2] * c[2]; return c.map((x) => x / l); });
  return [0, 1, 2].map((i) => t.reduce((a, v) => a + v[i], 0) / t.length) as [number, number, number];
})();
/**
 * Light pass 32: the coarse grid's radiance SH L2 (half-float bits, 27 per probe; probes.ts
 * decodeProbeSHHalfs), null when the bake has none (the six-face cube then lights as before).
 */
const PROBE_SH = decodeProbeSHHalfs(PROBES);
/** Hanning window of the probe specular per band (light_finalize.py finish_probe_sh; 1, 1, 1 = none). */
const SH_SPEC_WINDOW: [number, number, number] = PROBES.sh?.specWindow?.sigma ?? [1, 1, 1];
/** Per-state line probes of the bake (lightmap.json lineProbes; bake 17), null when the bake has none or they disagree. */
export const LINE_PROBES: { A: LineProbeRecord; B: LineProbeRecord } | null = (() => {
  const lp = (lightmapRaw as unknown as { lineProbes?: Record<string, LineProbeRecord> }).lineProbes;
  if (!lp?.A || !lp?.B) return null;
  const same = lp.A.dims.every((d, i) => d === lp.B.dims[i]) && lp.A.step_ft === lp.B.step_ft && lp.A.origin_ft.X === lp.B.origin_ft.X && lp.A.origin_ft.Y === lp.B.origin_ft.Y && lp.A.Z_ft.join() === lp.B.Z_ft.join();
  return same ? { A: lp.A, B: lp.B } : null;
})();
/**
 * Light pass 38: the floor reflection table (lightmap.json floorRefl; renders/dev/light/pass38/scripts/frefl38.py), null
 * when the bake has none or its grid is not the coarse grid's floor level. Per floor-level coarse probe, reflection
 * azimuth, roughness and N.V: the luminance D = T - M, T the exact GGX reflection of a horizontal floor at the probe
 * (path-traced panorama), M the SH zonal probe specular this shader draws there. The SH L2 grid cannot hold the
 * reflection at grazing view: the light it sees is a band 10 to 40 deg above the horizon (the roof glazing) over a dark
 * floor-level horizon, which L2 spreads over the whole sphere (docs/research/light_pass38.md).
 */
interface FloorReflRecord { file: string; states: string[]; dims: [number, number]; azimuths: number; roughness: number[]; nv: number[]; bytes: number; sha256: string }
export const FLOOR_REFL: FloorReflRecord | null = (() => {
  const r = (lightmapRaw as unknown as { floorRefl?: FloorReflRecord }).floorRefl;
  const P = probesRaw as unknown as { dims: number[]; sh?: unknown };
  if (!r || !P.sh || r.dims[0] !== P.dims[0] || r.dims[1] !== P.dims[1] || r.nv.length !== 4 || r.roughness.length !== 2) return null;
  return r;
})();
/** Blend widths of the line grid (shop_se.json bakeSettings.lineProbes). */
const LINE_PROBE_BLEND = (() => {
  const b = (lightingRaw as unknown as { bakeSettings?: { lineProbes?: { blend_ft?: number; topBlend_ft?: number; normalOffset_m?: number } } }).bakeSettings?.lineProbes;
  return { xy: b?.blend_ft ?? 2, top: b?.topBlend_ft ?? 2, normalOffsetM: b?.normalOffset_m ?? 0 };
})();
export const LIGHTING = lightingRaw as unknown as {
  bakes?: { id: string }[];
  lamps: { asset: string; power_rel: number; bulbRadiance_rel: number; color_linear: RGB; on: boolean };
  haze: HazeSpec & { perCamera?: Record<string, { densityScale: number }> };
  flash: { unitPower_rel: number; offset_m: [number, number, number]; perCamera: Record<string, { flash: boolean }>; rule: { charge: number }; default?: { strength: number } };
  /** Optional (read defensively): the near-field key light. */
  glassView: GlassViewData;
  keyLight?: { direction_plant?: { X: number; Y: number; Z: number }; elevation_deg?: number; azimuthPlant_deg?: number; share?: number };
};

/** Layer of shadow-only proxies (world.ts unit shadow discs): seen by the key light's shadow camera only. */
export const SHADOW_ONLY_LAYER = 5;

/** Key light, flash, lamps, line AO, macro and edge wear: data numbers (litConstants.ts). */
export const KEY = keyLightConstants();
export const FLASH = flashConstants();
/** fe-flash-clear (D178): the pan rule's clearance constraint; null = none (data missing). */
export const FLASH_CLEAR = flashClearRule();
const LAMP = lampConstants();
const LINE_AO = lineAOConstants();
/** Light pass 35e (D180 ruling 2): per-state floor atlas inside the line rect; when present it replaces the line AO. */
const FLOOR_LINE = floorLineConstants();
const MACRO = macroConstants();
const EDGE = edgeWearConstants();
const ORTHO = photoConstants().ortho;

/** Occluders and constants of the glass view (shop_se.json glassView, plant.json buildings). */
export const GLASS_VIEW = glassViewSpec(plantRaw as never, LIGHTING.glassView);
/**
 * Light pass 38: radiance of the next tooth's roof seen through a sawtooth pane's straight share (glassStraightNode):
 * the roofing's albedo (library mat.env.roofing params.color, linear luminance) x E/pi of the overcast sky on the roof
 * slope (rise ridge - valley over the roof's run, GLASS_VIEW.saw). The neighbouring teeth's shading of it is left out.
 */
const ROOF_L: number = (() => {
  const rf = (libraryRaw as unknown as { slots: { id: string; params?: { color?: RGB } }[] }).slots.find((x) => x.id === "mat.env.roofing");
  const c = srgbToLinear(rf?.params?.color ?? [0.075, 0.072, 0.07]);
  const alb = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const tilt = (Math.atan2(GLASS_VIEW.saw.ridge_ft - GLASS_VIEW.saw.valley_ft, GLASS_VIEW.saw.ridgeRun_ft) * 180) / Math.PI;
  return alb * planeIrradianceOverPi(LIGHTMAP_META.bake.sky, slopedNormal(tilt));
})();
/** Glass slope of the sawtooth glazing (shop_se.json sunPatchJudgement.geometry: "the glass sloping 70°"). */
export const SAWTOOTH_GLASS_SLOPE_DEG = 70;

/** Manifest entries that name the bake that lit them (`lightmapBakeId`, optional). */
const MANIFEST_BAKE_IDS: [string, string][] = MANIFEST.flatMap((e) => {
  const b = (e as unknown as { lightmapBakeId?: unknown }).lightmapBakeId;
  return typeof b === "string" ? [[e.id, b] as [string, string]] : [];
});

/** Errors found when validating the lighting data at load (shown as gaps, never thrown). */
export const LIT_DATA_ERRORS: string[] = [...validateLightmapMeta(LIGHTMAP_META), ...validateProbeGrid(PROBES), ...(PROBES.sh && !PROBE_SH ? ["probes sh: does not decode to 27 half floats per probe"] : [])];

// ------------------------------------------------------------------ textures

interface BitmapOpts {
  srgb: boolean;
  flip: boolean;
  scale?: number;
  mipmaps: boolean;
  repeat: boolean;
  anisotropy?: number;
}

/** Textures still being fetched and decoded (the render entry waits for 0). */
export const pendingTextures = { n: 0 };

export { swapTextureImage } from "./textureSwap";

/**
 * A tiling linear-data texture of assets/tex (`<id>.<kind>.webp`: normal, orm), mipmapped and
 * repeating, or null when it is not shipped (detail textures of the crowd, world/src/garmentDetail.ts).
 */
export function loadTilingTexture(id: string, kind: string, onError: (m: string) => void, anisotropy = 4): THREE.Texture | null {
  const u = urlOf(`assets/tex/${id}.${kind}.webp`);
  return u ? loadTiling(u, `${id}.${kind}`, kind, { srgb: kind === "albedo", flip: false, mipmaps: true, repeat: true, anisotropy }, onError) : null;
}

/**
 * A tiling texture of assets/tex, now or after the first view (texGate.ts): a texture that waits is
 * drawn with a 4 x 4 image of its file's mean colour and counted pending (the load is not "complete"
 * before it arrives); its download starts when the gate opens.
 */
function loadTiling(url: string, key: string, kind: string, o: BitmapOpts, onError: (m: string) => void): THREE.Texture {
  if (!texWaits(kind)) return loadBitmapTexture(url, o, onError);
  const t = new THREE.Texture();
  setBitmapOpts(t, o);
  const img = standInImage(texStandInColour(key, kind));
  if (img) {
    t.image = img;
    t.needsUpdate = true;
  }
  pendingTextures.n++;
  texGate.queue.push(() => {
    loadBitmapTexture(url, o, onError, t);
    pendingTextures.n--; // loadBitmapTexture counts its own fetch
  });
  return t;
}

/** A 4 x 4 image of one colour (0-255 RGBA), or null without a canvas (unit tests). */
function standInImage(c: readonly number[]): OffscreenCanvas | HTMLCanvasElement | null {
  const cv = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(4, 4) : typeof document !== "undefined" ? document.createElement("canvas") : null;
  if (!cv) return null;
  cv.width = cv.height = 4;
  const g = cv.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!g) return null;
  const d = g.createImageData(4, 4);
  for (let i = 0; i < 16; i++) d.data.set([c[0], c[1], c[2], c[3]], i * 4);
  g.putImageData(d, 0, 0);
  return cv;
}

function setBitmapOpts(t: THREE.Texture, o: BitmapOpts): void {
  t.flipY = false; // orientation is fixed at decode time (imageOrientation), the same on both backends
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = o.mipmaps;
  t.minFilter = o.mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = o.anisotropy ?? 1;
}

function loadBitmapTexture(urls: string | readonly string[], o: BitmapOpts, onError: (m: string) => void, into?: THREE.Texture, onLoad?: () => void, onBlob?: (b: Blob, url: string) => void): THREE.Texture {
  const t = into ?? new THREE.Texture();
  setBitmapOpts(t, o);
  pendingTextures.n++;
  const list = typeof urls === "string" ? [urls] : [...urls];
  const decode = (url: string) =>
    fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(async (blob) => {
        onBlob?.(blob, url);
        // premultiplyAlpha none: the lightmap alpha is baked AO, not coverage.
        const probe = await createImageBitmap(blob, { imageOrientation: o.flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
        if (!o.scale || o.scale === 1) return probe;
        const w = Math.max(1, Math.round(probe.width * o.scale));
        const h = Math.max(1, Math.round(probe.height * o.scale));
        probe.close();
        return createImageBitmap(blob, { imageOrientation: o.flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none", resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
      });
  // Each URL in turn: an AVIF that does not decode here falls back to the WebP (and marks AVIF
  // as failed for the rest of the session); only when all fail is it an error.
  const fails: string[] = [];
  const attempt = (k: number): Promise<ImageBitmap> =>
    decode(list[k]).catch((e: Error) => {
      fails.push(`${list[k]}: ${e.message}`);
      if (/\.avif(\?|$)/i.test(list[k])) avifFailed.value = true;
      if (k + 1 < list.length) return attempt(k + 1);
      throw new Error(fails.join("; "));
    });
  (list.length ? attempt(0) : Promise.reject(new Error("no URL")))
    .then((bmp) => {
      swapTextureImage(t, bmp);
      onLoad?.();
    })
    .catch((e: Error) => onError(`texture ${e.message}`))
    .finally(() => pendingTextures.n--);
  return t;
}

/**
 * One 3D texture per probe grid, the six faces stacked along the depth (lighting/lineProbes.ts
 * packFaces). Bake 17: was six textures; the shell material is at WebGPU's 16-texture limit and the
 * line grid needs its own texture, so both grids together now take two bindings.
 */
function makePackedProbeTexture(dims: [number, number, number], data: ArrayLike<number> | null): THREE.Data3DTexture {
  const [nx, ny, nz] = dims;
  const packed = data ? packFaces(dims, data, (v) => THREE.DataUtils.toHalfFloat(v)) : new Uint16Array(nx * ny * nz * 6 * 4);
  const t = new THREE.Data3DTexture(packed, nx, ny, nz * 6);
  t.type = THREE.HalfFloatType;
  t.format = THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/**
 * Light pass 32: the coarse grid's radiance SH as one 3D texture, seven RGBA half texels per probe
 * stacked along the depth (probes.ts packSH). Replaces the six-face texture: same binding.
 */
function makeSHTexture(dims: [number, number, number], halfs: Uint16Array): THREE.Data3DTexture {
  const [nx, ny, nz] = dims;
  const t = new THREE.Data3DTexture(packSHHaze(dims, halfs), nx, ny, nz * SH_TEXELS);
  t.type = THREE.HalfFloatType;
  t.format = THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/**
 * Texels per probe in makeSHTexture: the seven of packSH (27 SH floats), then two haze-source
 * texels (fe-haze-cost) read by Lighting.hazeSourceSH: texel 7 = (Y0 L00 rgb, Y1 l11), texel 8 =
 * (Y1 l1-1, Y1 l10, 0, 0), l = the band-1 coefficient's REC709 luminance. Both are linear in the
 * SH, so the hardware's trilinear filter gives what the shader computed from texels 0 to 2 (to half
 * precision), in two fetches instead of three and without the per-sample dot products.
 */
const SH_TEXELS = 9;
/** Light pass 38: N.V over which the floor reflection table fades out (smoothstep). */
const FR_FADE: [number, number] = [0.15, 0.3];
/**
 * Light pass 42 (patch floor_table_open_fade.diff) / 44: the table's fade on open floor. Pass 38 ended the table at N.V 0.3
 * because above it the near floor of R001 overshot; that overshoot was the reflection under the magneto line. Open floor
 * keeps the L2 deficit the table corrects up to its top node (N.V 0.4): R111 and W02 open near floor read 0.50-0.68 of the
 * path-trace glossy at N.V 0.3-0.5. Bounds: pass 38's measured variant (0.4 to 0.6). Between the two fades a per-fragment
 * openness chooses (1 open floor, low under the line).
 */
const FR_FADE_OPEN: [number, number] = [0.4, 0.6];

function packSHHaze(dims: [number, number, number], halfs: Uint16Array): Uint16Array {
  const [nx, ny, nz] = dims;
  const n = nx * ny * nz;
  const out = new Uint16Array(n * SH_TEXELS * 4);
  out.set(packSH(dims, halfs)); // blocks 0 to 6 (block t holds texel t of every probe, probe order k, j, i)
  const h = (i: number) => THREE.DataUtils.fromHalfFloat(halfs[i]);
  const H = (v: number) => THREE.DataUtils.toHalfFloat(v);
  const [wr, wg, wb] = REC709_W;
  for (let p = 0; p < n; p++) {
    const b = p * 27;
    const lum = (o: number) => wr * h(b + o) + wg * h(b + o + 1) + wb * h(b + o + 2);
    const o7 = (7 * n + p) * 4;
    const o8 = (8 * n + p) * 4;
    out[o7] = H(0.282095 * h(b));
    out[o7 + 1] = H(0.282095 * h(b + 1));
    out[o7 + 2] = H(0.282095 * h(b + 2));
    out[o7 + 3] = H(0.488603 * lum(9)); // L11 (x)
    out[o8] = H(0.488603 * lum(3)); // L1-1 (y)
    out[o8 + 1] = H(0.488603 * lum(6)); // L10 (z)
  }
  return out;
}

// three.js SH basis constants (probes.ts basis)
const Y0 = 0.282095, Y1 = 0.488603, Y2A = 1.092548, Y2B = 0.315392, Y2C = 0.546274;

/** sum_lm h_l c_lm Y_lm(d) for nine vec3 coefficients (three.js order), d unit. */
function shEval(c: N[], d: N, h1: N | number, h2: N | number): N {
  const x = d.x, y = d.y, z = d.z;
  const b1 = c[1].mul(y).add(c[2].mul(z)).add(c[3].mul(x)).mul(Y1);
  const b2 = c[4].mul(x.mul(y)).add(c[5].mul(y.mul(z))).add(c[7].mul(x.mul(z))).mul(Y2A)
    .add(c[6].mul(z.mul(z).mul(3).sub(1)).mul(Y2B)).add(c[8].mul(x.mul(x).sub(y.mul(y))).mul(Y2C));
  return c[0].mul(Y0).add(b1.mul(h1)).add(b2.mul(h2));
}

/** E/pi of the SH radiance at the six axes, world order +x, -x, +y, -y, +z, -z (arithmetic only). */
function shAxisFaces(c: N[]): N[] {
  const [, a1, a2] = SH_IRRADIANCE_BAND;
  const e0 = c[0].mul(Y0);
  const k = Y1 * a1;
  // band 2 at the axes: Y20 = Y2B (3z^2 - 1), Y22 = Y2C (x^2 - y^2); the mixed terms vanish
  const bx = c[6].mul(-Y2B).add(c[8].mul(Y2C)).mul(a2);
  const by = c[6].mul(-Y2B).sub(c[8].mul(Y2C)).mul(a2);
  const bz = c[6].mul(2 * Y2B).mul(a2);
  return [e0.add(c[3].mul(k)).add(bx), e0.sub(c[3].mul(k)).add(bx), e0.add(c[1].mul(k)).add(by), e0.sub(c[1].mul(k)).add(by), e0.add(c[2].mul(k)).add(bz), e0.sub(c[2].mul(k)).add(bz)];
}

/**
 * Light pass 32: zonal coefficients (bands 1, 2) of the probe specular lobe for GGX alpha = a
 * (probes.ts specularLobeBands, the TSL twin): s = 0.5 / a^2 - 0.5, g1 = (s + 1) / (s + 2),
 * g2 = s / (s + 3), times the bake's Hanning window.
 */
function shSpecBands(a: N): [N, N] {
  const s = max(float(0.5).div(max(a.mul(a), 1e-8)).sub(0.5), 0);
  return [s.add(1).div(s.add(2)).mul(SH_SPEC_WINDOW[1]), s.div(s.add(3)).mul(SH_SPEC_WINDOW[2])];
}

// ------------------------------------------------------------------ probe light

/** Ambient cube (six faces +x, -x, +y, -y, +z, -z) evaluated along a direction: sum of d_k^2 f_k. */
function cubeAlong(f: N[], dir: N): N {
  const d = dir.normalize();
  const d2 = d.mul(d);
  const xs = select(d.x.greaterThan(0), f[0], f[1]);
  const ys = select(d.y.greaterThan(0), f[2], f[3]);
  const zs = select(d.z.greaterThan(0), f[4], f[5]);
  return xs.mul(d2.x).add(ys.mul(d2.y)).add(zs.mul(d2.z));
}

/**
 * Runtime state of a room light set (roomLight.ts; light-johnr): its probe grid as a packed 3D
 * texture (zeros until the file has arrived), its lightmaps and floor mask (blank until loaded;
 * one uniform per atlas as the shop's), the key direction of its bake.
 */
export interface RoomLight {
  readonly data: RoomLightData;
  readonly probeTex: THREE.Data3DTexture;
  grid: LineProbeGrid | null;
  readonly lm: { floor: THREE.Texture; inst: THREE.Texture; shell: THREE.Texture; floorMask: THREE.Texture };
  readonly uLm: { floor: N; inst: N; shell: N };
  readonly keyDir: THREE.Vector3;
  /** The bake belongs to the loaded assets (checkRoomBake): its lightmaps may be drawn. */
  baked: boolean;
  /**
   * Light pass 46: SHA-256 of the room's floor mask file as fetched (a bake input of every room part, as the
   * shop's mask); null when not shipped, not loaded or not hashable. The mask is fetched when the room is added.
   */
  readonly floorMaskSha: Promise<string | null>;
  /** John R materials pass: adaptation anchor of the room (Lighting.anchorOf), 0 until its grid arrives (no limit). */
  anchor: number;
}

/** Ambient-cube probe grid as a light every lit material sees (lit.ts header). */
export class ProbeGridLight extends THREE.Light {
  readonly isProbeGridLight = true;
  constructor(readonly lit: Lighting) {
    super(0xffffff, 1);
    this.name = "light.probes";
  }
}

class ProbeGridLightNode extends (THREE.AnalyticLightNode as unknown as new (light: THREE.Light | null) => { light: THREE.Light }) {
  static get type(): string {
    return "ProbeGridLightNode";
  }
  setup(builder: { material: THREE.Material; context: { irradiance: N; radiance: N; iblIrradiance: N } }): void {
    const lit = (this.light as unknown as ProbeGridLight).lit;
    const ud = builder.material.userData as { hpLightmapped?: boolean; hpOccSelf?: N; hpSpecOcc?: { L: N; on: N; P: N; line?: { ao: N; w: N; on?: N } }; hpRoom?: RoomLight; hpFloorRefl?: N };
    // light-johnr: materials of a room light set read that room's grid only (no shop grid, no line grid).
    const room = ud.hpRoom;
    // The six cube faces once per fragment (light pass 14): diffuse, specular and the men's
    // occlusion (lighting/occluders.ts) all evaluate them.
    // Bake 17: diffuse (and the occlusion weights) take the line grid where it applies. Specular:
    // probe-lit surfaces (men, moving parts, line furniture) take the same blended faces;
    // lightmapped surfaces (floor, env instances) the coarse far-field grid (probeFaces note).
    // Light pass 32: the shop's coarse grid is radiance SH L2 (lit.coarseSH; null in a room or
    // without SH data). Its six "faces" here are the SH irradiance at the axes, for the occlusion
    // weights and the line-grid blend of probeFaces.
    const sh = room ? null : lit.coarseSH(positionWorld);
    const coarse = room ? lit.roomFaces(room, positionWorld) : lit.coarseFaces(positionWorld);
    const faces = room ? coarse : lit.probeFaces(positionWorld, normalWorld, coarse);
    // Occlusion of the probe light by the men (light pass 14, D075 ruling 1); a man's own spheres
    // are skipped (userData.hpOccSelf: his look row).
    // Lightmapped surfaces take none: their diffuse light is the bake, and the floor material is at
    // the 16-texture limit of WebGPU's default device (two more textures failed its pipeline).
    // Evaluated per vertex (its own probe lookup) and interpolated: the occluders are 0.1 m and
    // larger, and per fragment the sphere loop cost 2 to 4 x the frame interval (light pass 14).
    const V = ud.hpLightmapped ? float(1) : (vertexStage as (n: N) => N)(lit.occlusion(positionWorld, normalWorld, room ? lit.roomFaces(room, positionWorld) : lit.probeFaces(positionWorld, normalWorld), ud.hpOccSelf ?? float(-2)));
    // Rough specular along the reflection, its dominant direction moved towards the normal with
    // roughness. Light pass 32: the SH radiance convolved with the roughness lobe (shSpecBands;
    // pass 31 measured the cube, an irradiance read as radiance, at 0.45 to 2.4 x the path trace,
    // by direction). max(0) is a clamp: the physical floor (radiance cannot be negative) against
    // the L2 ringing below the overhead light (unwindowed radiance negative in 32 % of directions,
    // probes.json sh.negativeLobes; the applied Hanning window is the best fit to the bake, w 25.6,
    // effectively none). Accepted provisionally (light pass 32 ruling 1): the path trace and the
    // crops decide. Probe-lit surfaces over the line still blend in the
    // line grid's cube (bake 17), as before; the cube path stays for rooms and SH-less bakes.
    const r: N = roughnessProp;
    const alpha = r.mul(r);
    // Light pass 37: the lobe's dominant direction by Lagarde & de Rousiers 2014 ("Moving Frostbite to PBR",
    // getSpecularDominantDir): toward the normal by 1 - (1 - a)(sqrt(1 - a) + a), not by a. The BRDF x cos weighted
    // mean direction of GGX (Smith, Schlick F0 0.04), integrated numerically (docs/research/light_pass37.md), lies
    // 5 to 22 deg nearer the mirror direction than mix(R, N, a) at grazing view (N.V 0.1 to 0.25, a 0.25 to 0.64):
    // the floor beyond 6 m read the hall's upper half where its reflection sees the far end.
    const tN = float(1).sub(float(1).sub(alpha).mul(sqrt(float(1).sub(alpha)).add(alpha)));
    const dir = mix(reflectVector, normalWorld, tN).normalize();
    let specL: N;
    if (sh) {
      const [h1, h2] = shSpecBands(alpha);
      const rawSpec = shEval(sh, dir, h1, h2);
      const far = max(rawSpec, vec3(0));
      // Diagnosis only (light pass 32, `?floorterms=1`, World.diag shClamp): fragments where the
      // clamp acts on the specular (any channel < 0) or on the diffuse SH irradiance turn white.
      if (Lighting.diagTerms) {
        const n0 = normalWorld.normalize();
        const rawIrr = shEval(sh, n0, SH_IRRADIANCE_BAND[1], SH_IRRADIANCE_BAND[2]);
        const neg = (v: N): N => select(min(min(v.x, v.y), v.z).lessThan(0), float(1), float(0));
        const act = ud.hpLightmapped ? neg(rawSpec) : max(neg(rawSpec), neg(rawIrr));
        builder.context.radiance.addAssign(vec3(act.mul(lit.uDiagSHClamp).mul(1e4)));
      }
      const lg = ud.hpLightmapped ? null : lit.lineGrid(positionWorld, normalWorld);
      specL = lg ? mix(far, cubeAlong(lg.fine, dir), lg.w) : far;
    } else specL = cubeAlong(ud.hpLightmapped ? coarse : faces, dir);
    let spec: N = specL.mul(lit.uProbeGain).mul(V);
    // Light pass 22: specular occlusion of lightmapped surfaces from the bake. The coarse cube is
    // the far field, not occluded by the machines, the line and the men; the bake is. The ratio of
    // the baked irradiance (BakedMaterial.bakedIrradiance = pi x L, line AO included; the probe
    // cube until the atlas has arrived) to the cube's irradiance on the same surface (geometric
    // normal) scales the reflection, clamped to [0, 1]. Arithmetic on values the fragment already
    // evaluates (no new fetch): userData.hpSpecOcc carries the decoded lightmap value L (E/pi), its
    // weight `on` (1 once the atlas has arrived; 0 leaves the reflection as it was) and P, the probe
    // irradiance along the normal (E/pi) that the material already computes as its fallback until
    // the atlas arrives (probeCube). A fresh cubeAlong of the coarse faces here would emit its face
    // samples again inside its own branches (+6 sample calls in the shader, 3 executed).
    const so = ud.hpLightmapped ? ud.hpSpecOcc : undefined;
    if (so) {
      const w = vec3(...REC709_W);
      const eProbe = dot(so.P, w);
      const occ = mix(float(1), clamp(dot(so.L, w).div(max(eProbe, 1e-6)), 0, 1), so.on);
      // Diagnosis only (light pass 31, `?floorterms=1`, World.diag specOcc): 0 draws the reflection unoccluded.
      spec = spec.mul(Lighting.diagTerms ? mix(float(1), occ, lit.uDiagSpecOcc) : occ);
    }
    // Light pass 38: floor fragments add the floor reflection table's correction (Lighting.floorReflTerm), after the
    // specular occlusion: the panorama it comes from already sees the occluders around the probe.
    const frW = (ud as { hpFloorRefl?: N }).hpFloorRefl;
    // Light pass 44, DIAGNOSIS ONLY (`?floorterms=1`, World.diag openSet / openVal): the table's fade choice forced
    // (openSet 1: openVal, 0 = pass 38's fade as in use, 1 = the open-floor fade) or taken from the floor-line
    // occlusion factor (openSet 0: pass 42's patch). Production shaders do not contain it.
    let openD: N | null = null;
    if (Lighting.diagTerms) {
      const lo0 = so?.line;
      const lf0: N = lo0 ? mix(float(1), lo0.ao, lo0.w) : float(1);
      openD = mix(lf0, lit.uDiagOpenVal, lit.uDiagOpenSet);
    }
    if (frW && sh && FLOOR_REFL) spec = max(spec.add(lit.floorReflTerm(positionWorld, reflectVector, r, sh, frW, openD)), vec3(0));
    // Light pass 41: fine-scale reflection occlusion of the floor under the line (troughs, slides, benches,
    // conveyors) from the floor-line atlas's baked AO (0.6 m), which the floor material has already fetched (alpha of
    // the same texel; no fetch). Inside the floor-line rect the pass-22 ratio above is about 1 under the line, because
    // its denominator blends in the line grid, baked with the line and as dark as the floor there (light pass 39 item
    // 2); the floor table's occlusion is at the 20 ft probe scale. Specular occlusion from AO by Lagarde & de Rousiers
    // 2014 ("Moving Frostbite to PBR", computeSpecOcclusion): saturate((N.V + ao)^(2^(-16 a - 1)) - 1 + ao), a = GGX
    // alpha. The floor's roughness is 0.55 to 0.85 (library.json mat.env.wood_block, grime adds), a >= 0.30, so the
    // exponent is <= 0.018 and the form equals ao within 1.2 % for any N.V: taken as ao (one mix, one multiply).
    // Weight: the floor-line weight (0 outside the rect and before the atlas is bound). Applied to the whole
    // probe-scale reflection (SH specular and the table).
    const lo = so?.line;
    if (lo) {
      let f: N = mix(float(1), lo.ao, lo.w);
      if (Lighting.diagTerms) f = mix(float(1), f, lit.uDiagLineOcc);
      // Light pass 42, item 1: DIAGNOSIS ONLY (`?floorterms=1`, World.diag lineDir, default 0 = off; lineDirMode 0-4,
      // lineDirMin): five forms of a directional reflection occlusion of the floor by the line, measured against the
      // path trace and not adopted (docs/research/light_pass42.md section 7). Mode 0: the line grid's irradiance
      // along the lobe's dominant direction over the coarse grid's (cubes already evaluated, no fetch); 1: its excess
      // over the same ratio along the normal; 2: the floor bake over the coarse grid along the normal x mode 1;
      // 3 / 4: mean / min of the floor-line atlas AO at the plan points where the dominant direction crosses 1.0 and
      // 2.5 ft (two more fetches of the bound atlas). Production shaders do not contain it.
      const lgF = Lighting.diagTerms ? lit.lineGrid(positionWorld, normalWorld) : null;
      if (lgF && lo.on) {
        const w709 = vec3(...REC709_W);
        const rD = dot(cubeAlong(lgF.fine, dir), w709).div(max(dot(cubeAlong(coarse, dir), w709), 1e-6));
        const rN = dot(cubeAlong(lgF.fine, normalWorld), w709).div(max(dot(cubeAlong(coarse, normalWorld), w709), 1e-6));
        const ex = clamp(rD.div(max(rN, 1e-6)), 0, 1);
        const lFar = clamp(dot(so!.L, w709).div(max(dot(cubeAlong(coarse, normalWorldGeometry), w709), 1e-6)), 0, 1);
        const hl = max(length(vec2(dir.x, dir.z)), 1e-4);
        const hd = vec3(dir.x, 0, dir.z).div(hl);
        const run = (zft: number): N => min(float(zft * FT).mul(hl).div(max(dir.y, 1e-3)), 3.0);
        const a1 = lit.floorLineAOAt(positionWorld.add(hd.mul(run(1.0))));
        const a2 = lit.floorLineAOAt(positionWorld.add(hd.mul(run(2.5))));
        const md = lit.uDiagLineDirMode;
        const occR = select(md.equal(1), ex, select(md.equal(2), lFar.mul(ex), select(md.equal(3), a1.add(a2).mul(0.5), select(md.equal(4), min(a1, a2), clamp(rD, 0, 1)))));
        const fR = mix(float(1), mix(float(1), occR, lgF.w.mul(lo.on)), lit.uDiagLineDir);
        f = mix(f.mul(fR), min(f, fR), lit.uDiagLineDirMin);
      }
      spec = spec.mul(f);
    }
    // Light pass 42: diagnosis only (`?floorterms=1`, World.diag specProbe): the probe specular of probe-lit surfaces.
    builder.context.radiance.addAssign(Lighting.diagTerms ? spec.mul(ud.hpLightmapped ? lit.uDiagSpecLm : lit.uDiagSpecProbe) : spec);
    // Diffuse probe light once, through iblIrradiance (lit.ts header); none on lightmapped
    // surfaces, whose diffuse light is the bake (setupLightMap -> irradiance). The key light
    // carries part of this light: its unshadowed share leaves the probe term.
    if (!ud.hpLightmapped) {
      // Light pass 32: from the SH by the cosine convolution (probeIrr), the line grid blended in.
      const irr = (sh ? lit.probeIrr(positionWorld, normalWorld) : cubeAlong(faces, normalWorld)).mul(Math.PI).mul(lit.uProbeGain);
      builder.context.iblIrradiance.addAssign(max(irr.sub(lit.keyTerm(normalWorld)), vec3(0)).mul(V));
    }
  }
}
ProbeGridLight.registerNode(ProbeGridLightNode as never);

/**
 * Key light that adds diffuse light only (light pass 22, lead's item 2). The key carries part of
 * the probe light, moved into one direction (lit.ts header): its unshadowed irradiance leaves the
 * diffuse terms (bake and probe irradiance, keyTerm). The probe specular, however, evaluates the
 * whole cube along the reflection for every material, the key's share included, so a GGX lobe of
 * the key on top of it counted that light twice. Measured on the floor (docs/research/
 * light_pass22.md section 7): the key's lobe added a reflectance of 0.005 to 0.036, as much as the
 * floor's whole baked diffuse at W01. The lobe is computed by three's lighting model as before and
 * written to a variable that is never added (arithmetic only; no fetch, no pass).
 */
export class DiffuseKeyLight extends THREE.DirectionalLight {
  readonly isDiffuseKeyLight = true;
}
class DiffuseKeyLightNode extends (THREE.DirectionalLightNode as unknown as new (light: THREE.Light | null) => { setup(builder: unknown): void }) {
  static get type(): string {
    return "DiffuseKeyLightNode";
  }
  /** Light pass 40 key share of the material being built (BakedMaterial.keyScale), read by setupDirect. */
  private ks: N = null;
  override setup(builder: { context: { reflectedLight: Record<string, N> } }): void {
    const ctx = builder.context;
    const real = ctx.reflectedLight;
    // Light pass 40: a lightmapped material may limit the key to its share of the local bake (BakedMaterial.keyScale).
    // fe-margin (D191): the share scales the key's colour (setupDirect) instead of a separately gathered diffuse term
    // added scaled afterwards; the key's diffuse is linear in its colour, so the sum is the same, without the extra
    // accumulator kept live through the shadow-map taps.
    this.ks = (builder as unknown as { material?: { keyScale?: N } }).material?.keyScale ?? null;
    ctx.reflectedLight = { ...real, directSpecular: vec3(0).toVar() };
    try {
      super.setup(builder);
    } finally {
      ctx.reflectedLight = real;
      this.ks = null;
    }
  }
  setupDirect(): { lightDirection: N; lightColor: N } {
    const d = (THREE.DirectionalLightNode.prototype as unknown as { setupDirect(this: unknown): { lightDirection: N; lightColor: N } }).setupDirect.call(this);
    return this.ks ? { ...d, lightColor: d.lightColor.mul(this.ks) } : d;
  }
}
DiffuseKeyLight.registerNode(DiffuseKeyLightNode as never);

// ------------------------------------------------------------------ material

/** Standard node material whose baked irradiance comes in through the light-map slot. */
class BakedMaterial extends THREE.MeshStandardNodeMaterial {
  bakedIrradiance: N = null;
  /** Unshadowed key-light irradiance on this surface (subtracted: the key light carries it). */
  keyTerm: N = null;
  /**
   * Light pass 40: the share of the key this fragment takes, min(1, KEY.share x bake / key) in luminance. The key is
   * one irradiance from the unoccluded probe ahead of the camera (updateKey); where the bake is darker than that
   * (under the line: the floor-line atlas holds the line's occlusion), subtracting the whole key and adding it back
   * through the shadow map took the bake to 0 in every shadow-map shade (QA round 18: near-black speck clusters at
   * W07, the shadow-map fringes of legs and stands). Now the key carries at most its share of the local bake, so a
   * shadow at most takes that share; on open floor the factor is 1 and nothing changes. ALU only.
   */
  keyScale: N = null;
  override setupLightMap(): N {
    if (!this.bakedIrradiance) return null;
    const e = this.keyTerm ? max(this.bakedIrradiance.sub(this.keyScale ? this.keyTerm.mul(this.keyScale) : this.keyTerm), vec3(0)) : this.bakedIrradiance;
    return new THREE.IrradianceNode(e);
  }
  copyBaked(src: BakedMaterial): this {
    this.bakedIrradiance = src.bakedIrradiance;
    this.keyTerm = src.keyTerm;
    this.keyScale = src.keyScale;
    return this;
  }
}

export interface BindReport {
  bound: Record<string, string>;
  unbound: string[];
}

export class Lighting {
  /** Diagnosis (`?matshare=0`, A/B pixel runs): one runtime material per glTF material, as before frontend r09. */
  static shareOff = false;
  /** Diagnosis only (`?diag=perf&shadowpx=N`, fe-hitch-ab): key-light shadow map size instead of the tier's; null = the tier's. */
  static diagShadowPx: number | null = null;
  /**
   * Light pass 30: the flash shadow's filter: "fixed" (flashShadowFilter.ts, no per-pixel rotation)
   * or, for diagnosis only (`?flashfilter=ign`), three's IGN-rotated 5-tap PCF as before this pass.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static flashFilter: "fixed" | "ign" = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "").get("flashfilter") === "ign" ? "ign" : "fixed";
  /** Debug override (URL ?lightmaps=unverified): use a bake that fails the check, with a warning. */
  static forceUnverified = false;
  readonly tex: Record<string, { albedo: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }> = {};
  readonly lm: { floor: THREE.Texture; inst: THREE.Texture; shell: THREE.Texture; bg: THREE.Texture; floorMask: THREE.Texture; macro: THREE.Texture; lineAO: Record<string, THREE.Texture>; lineAOActive: THREE.Texture };
  /** 1 once the active state's line AO has arrived. */
  readonly uLineAO = uniform(0);
  /** Light pass 35e: 1 once the active state's floor-line atlas is bound (lineAOActive holds it), and its decode range. */
  readonly uFloorLine = uniform(0);
  /** Diagnosis only (light pass 35e, World.diag floorLineDebug): the floor debug L shows 1 the floor-line texture, 2 its weight x 0.01. */
  readonly uDiagFloorLine = uniform(0);
  readonly uFloorLineRange = uniform(1);
  /** Floor-line atlases fetched, per state and stage; "full" is wanted once the full lightmaps stream. */
  private readonly floorLineTex: Record<string, { low?: THREE.Texture; full?: THREE.Texture }> = {};
  private floorLineWant: "low" | "full" = "low";
  /** Light pass 35e: the floor-line atlas drawn now (state, stage, file), null while the floor atlas alone is drawn there. */
  floorLineBound: { state: string; stage: "low" | "full"; file: string } | null = null;
  private lineState: "A" | "B" = "B";
  /** Exposure of the post pass (set per frame by world.ts): caps the lamp globes' exposed radiance. */
  readonly uExposure = uniform(1);
  /** Haze source per probe level (Z_ft), set per frame (hazeSourceOfCube): sphere-mean radiance c0 (rgb), mean light direction (world) and g x gs. */
  // One entry per probe level of the shipped grid (bake 13: 1, 5, 11, 15 ft; was three levels).
  readonly uHazeC0 = PROBES.Z_ft.map(() => uniform(new THREE.Color()));
  readonly uHazeDir = PROBES.Z_ft.map(() => uniform(new THREE.Vector3(0, 1, 0)));
  readonly uHazeG = PROBES.Z_ft.map(() => uniform(0));
  /** Haze density multiplier of a matched photograph (shop_se.json haze.perCamera, light pass 7d); 1 elsewhere. */
  readonly uHazeScale = uniform(1);
  /** Diagnosis only (World.diag hazeScale): overrides the per-camera multiplier (null = shop_se.json). */
  diagHazeScale: number | null = null;
  /** Diagnosis only (World.diag glassScale, lampGlobeScale; light pass 11 zone split): multipliers on the glazing's and the lamp globes' unlit radiance. 1 in every scored or visitor view. */
  readonly uDiagGlass = uniform(1);
  readonly uDiagLampGlobe = uniform(1);
  /**
   * Diagnosis only (light pass 21, floor terms; URL `?floorterms=1` with `diag=perf`, World.diag
   * specLm): multiplier on the probe specular of lightmapped surfaces (floor, env instances). The
   * node exists only when the flag is in the URL at load, so a normal view builds the same shaders.
   */
  static readonly diagTerms = typeof location !== "undefined" && new URLSearchParams(location.search).get("floorterms") === "1";
  readonly uDiagSpecLm = uniform(1);
  /** Diagnosis only (light pass 42, World.diag specProbe; `?floorterms=1`): multiplier on the probe specular of probe-lit surfaces. */
  readonly uDiagSpecProbe = uniform(1);
  /** Diagnosis only (light pass 31, World.diag specOcc; `?floorterms=1`): weight of the bake-ratio specular occlusion (1 as in use, 0 unoccluded). */
  readonly uDiagSpecOcc = uniform(1);
  /** Diagnosis only (light pass 41, World.diag lineOcc; `?floorterms=1`): weight of the floor's line reflection occlusion (1 as in use, 0 off). */
  readonly uDiagLineOcc = uniform(1);
  /** Diagnosis only (light pass 42, World.diag lineDir / lineDirMin; `?floorterms=1`): weight of the directional line occlusion of the floor reflection, and 1 = combine it with the AO term by min instead of product. */
  readonly uDiagLineDir = uniform(0);
  readonly uDiagLineDirMin = uniform(0);
  readonly uDiagLineDirMode = uniform(0);
  /** Diagnosis only (light pass 32): 1 marks fragments where the SH clamp acts (needs `?floorterms=1`). */
  readonly uDiagSHClamp = uniform(0);
  /** Diagnosis only (light pass 44, World.diag openSet / openVal; `?floorterms=1`): the floor table's fade choice (openSet 1: forced to openVal; 0: the floor-line occlusion factor). */
  readonly uDiagOpenSet = uniform(1);
  readonly uDiagOpenVal = uniform(0);
  /** Test: the Blender baked-preview configuration (no lamp lights, key light or flash). */
  debugBakedOnly = false;
  /** Test: 1 = every library slot drawn with albedo 1 (the picture is then the decoded light itself). */
  readonly uDebugWhite = uniform(0);
  /**
   * Test (World.lightTest rectIds): 1 = every bound material outputs the instance-atlas rect it
   * samples instead of its colour: rgb = (x mod 256, y mod 256, x / 256 + 16 (y / 256)) / 255 with
   * (x, y) the rect's top-left texel (lightmapST.zw x atlas px); black on surfaces without a
   * per-instance rect. Decoded by rectCodeDecode() (scorer/ui/rect_debug.ts).
   */
  readonly uDebugRect = uniform(0);
  /** Decoded baked light per material (debug output 2). */
  private readonly debugL = new WeakMap<THREE.Material, N>();
  /** Instance-atlas UV per material (debug output 3). */
  private readonly debugUV = new WeakMap<THREE.Material, N>();
  /** Baked AO the grime model reads, per material (debug output 5). */
  private readonly debugAO = new WeakMap<THREE.Material, N>();
  /** Slot-texture UV per material (debug output 6; light pass 7d colour diagnosis). */
  private readonly debugTexUV = new WeakMap<THREE.Material, N>();
  /** Diagnosis only (World.diag): flash strength multiplier and height above the lens (m, null = shop_se.json). */
  readonly diagFlash: { scale: number; up: number | null; height?: number | null; fore?: number | null; side?: number | null; cutoff?: number | null; soft?: number | null; charge?: number | null; noShadow?: boolean; noClear?: boolean } = { scale: 1, up: null, side: null, cutoff: null, soft: null, charge: null };
  /** Occluder-to-receiver gap the flash shadow softness is set for (m, estimate: a cap brim over the face 0.1 m, a man over the floor 1 m; 0.5 m between). */
  static readonly FLASH_GAP_M = 0.5;
  private readonly glassMats: { m: THREE.MeshBasicNodeMaterial; view: THREE.MeshBasicNodeMaterial["colorNode"]; flat: THREE.MeshBasicNodeMaterial["colorNode"] }[] = [];
  /** Diagnosis only (World.diag glassView): the geometry-driven glass view on, or the open-sky constant per slope (frame-cost comparison). */
  setGlassView(on: boolean): void {
    for (const g of this.glassMats) {
      g.m.colorNode = on ? g.view : g.flat;
      g.m.needsUpdate = true;
    }
  }
  /** Visitor's flash toggle in the 1914 photo mode (shop_se.json flash.photoMode.default). */
  photoFlash = FLASH.photoModeOn;
  /**
   * fe-flash-clear (D178): the static scene the flash lamp must clear (World sets the env and mach
   * roots) and a cheap signature of it, so the placement is recomputed when the camera moves or the
   * static scene changes (dressing, background, a scenario rebuild), not every frame.
   */
  flashClearRoots: THREE.Object3D[] = [];
  flashClearSignature: () => string = () => "";
  /** Last placement of the lamp (setFlash) with its clearances; null until the flash first fires. */
  flashLamp: (PlaceResult & { world: [number, number, number]; nominalWorld: [number, number, number]; triangles: number; ms: number }) | null = null;
  private flashLampKey = "";
  private flashLampCoarse = "";
  private flashPrevKey = "";
  /** Gather margin beyond the search volume, m: clearances up to this are exact (reporting). */
  static readonly FLASH_CLEAR_REPORT_M = 1;
  /** 1 once an atlas's texture (low or full resolution) has arrived; until then its faces take the probes. */
  readonly uLm = { floor: uniform(0), inst: uniform(0), shell: uniform(0), bg: uniform(0) };
  /**
   * Coarse probe grid: light pass 32 radiance SH (makeSHTexture, seven texels per probe) when the
   * bake has it, else the six faces stacked along the depth (makePackedProbeTexture). One binding.
   */
  readonly probeTex: THREE.Data3DTexture;
  /** The coarse grid is radiance SH (probeTex holds makeSHTexture's packing). */
  readonly probeSH = PROBE_SH !== null;
  /** Active state's line probe grid (LINE_PROBES), same packing; weight uLineProbes. */
  readonly lineProbeTex: THREE.Data3DTexture | null;
  /** 1 once the active state's line probes have arrived (0: coarse grid only). */
  readonly uLineProbes = uniform(0);
  /** Diagnosis (World.diag glassStraight): 1 = the sawtooth glazing's straight share shows the line of sight (light pass 38), 0 = E/pi as before. */
  readonly uGlassStraight = uniform(1);
  /** Light pass 38: 1 once the active state's floor reflection table is in its texture (applyFloorRefl); 0 in the baked-only test view. */
  readonly uFloorRefl = uniform(0);
  /** Diagnosis (World.diag floorRefl): weight of the floor reflection table (1 as in use). */
  readonly uDiagFloorRefl = uniform(1);
  private floorReflData: Uint16Array | null = null;
  /**
   * Light pass 38: the floor reflection table's own texture (probe grid x, y; depth = azimuth x 2 + roughness), one
   * binding on floor materials. Packed into probeTex (73 blocks instead of 9) it cost about 0.5 ms per frame at
   * 2560 x 1440 on every probe and haze fetch (D171 attribution, light_pass38.md); in its own texture it costs only
   * where it is read.
   */
  private floorReflTex: THREE.Data3DTexture | null = null;
  private floorReflFetch = false;
  private floorReflAllowed = false;
  private floorReflState: "A" | "B" | null = null;
  /** Decoded line probe data per state, once fetched. */
  private readonly lineProbeData: Partial<Record<"A" | "B", Uint16Array>> = {};
  private readonly lineProbeFetch = new Set<string>();
  readonly light: ProbeGridLight;
  readonly errors: string[] = [...LIT_DATA_ERRORS];
  readonly report: BindReport = { bound: {}, unbound: [] };
  /** Multiplier on the probe light (1 = the bake); kept as a uniform for debugging only. */
  readonly uProbeGain = uniform(1);
  readonly lampLights: THREE.PointLight[] = [];
  readonly flash: THREE.PointLight;
  /**
   * The flash with the pan's lower cutoff (light pass 9b): a spot of half-angle 90 degrees lights
   * the half-space above a plane through the source; the plane's normal is tilted from vertical
   * towards the camera's horizontal forward by cutoff_deg, so directions more than cutoff_deg
   * below the horizontal (forward) are shaded. Used instead of `flash` when a cutoff is set.
   */
  readonly flashSpot: THREE.SpotLight;
  /** The bare flash with a shadow map (high and medium tiers; setFlash). */
  readonly flashShadow: THREE.SpotLight;
  /** Tier allows the flash shadow (shadow maps on). */
  flashShadowOn = true;
  /** Flash source (tray flame) diameter, m (shop_se.json flash.source_m when present). */
  flashSourceM = FLASH.source_m;
  /** Distance to the main subject, m (camera flash block subject_m when present), for the shadow softness. */
  flashSubjectM: number | null = null;
  /**
   * Light pass 15: flash illuminance at the main subject (relative unit; a white Lambertian surface
   * there has luminance E / pi), 0 without flash. Under the dose rule (charge = k d^2) the subject
   * sits at d = sqrt(s / k), so E = I / d^2 = I k / s; without k, at subject_m or the 3 m reference.
   * Read by the 1914 photo mode's flash exposure (photo1914.params.json exposure.flash).
   */
  flashSubjectE = 0;
  /** Near-field key light (lit.ts header); off on low. */
  readonly key: THREE.DirectionalLight;
  /** Key irradiance (E, relative units) and unit direction towards the light, set per frame. */
  readonly uKeyE = uniform(new THREE.Color(0, 0, 0));
  readonly uKeyDir = uniform(new THREE.Vector3(0, 1, 0));
  /** Result of the bake check (null until the environment assets have loaded). */
  bake: BakeCheck | null = null;
  /**
   * Light pass 45 (D198 gap): SHA-256 of the floor mask file as fetched, for the bake check (the mask
   * is a bake input). Resolves to null when the mask is not shipped, fails to load or cannot be hashed.
   */
  readonly floorMaskSha: Promise<string | null>;
  /** The shell atlas lights the shell's non-floor faces. */
  shellBaked = false;
  /**
   * Background-layer bake check (verifyBackground): the bg atlas lights the listed placements
   * only when the env bake is usable and every background asset's hash matches the loaded .glb.
   */
  bgBake: BakeCheck | null = null;
  /** True when the bg atlas may be drawn. */
  get bgBaked(): boolean {
    return !!this.bgBake && this.bgBake.status !== "rejected";
  }
  /** What each atlas currently draws: nothing (probes), the low-resolution file or the full one. */
  readonly lmState: Record<"floor" | "inst" | "shell" | "bg", "none" | "low" | "full"> = { floor: "none", inst: "none", shell: "none", bg: "none" };
  /** Atlas files requested ("<atlas>:<stage>"), so a second request while one is in flight fetches nothing. */
  private readonly lmRequested = new Set<string>();
  keySource = "off";
  private keyHalfM = 0;
  private lampPositions: THREE.Vector3[] = [];
  private cache = new Map<string, THREE.Material>();
  private lmScale: number;
  private grime: GrimeModel;
  /** Full-resolution lightmaps loaded (file as named in lightmap.json), reloaded at a tier's scale. */
  private lmSources: { tex: THREE.Texture; file: string; flip: boolean; mipmaps: boolean }[] = [];
  tier: LitTier;

  constructor(tier: LitTier, private readonly anisotropy = 4) {
    this.tier = tier;
    this.shopAnchor = Lighting.anchorOf(PROBES); // John R materials pass: once, before the first frame (a few ms)
    this.grime = LIBRARY.raw.grimeModel;
    const err = (m: string) => this.errors.push(m);
    this.lmScale = tier === "low" ? 0.5 : 1;
    // Lightmaps are not fetched here: verifyBake() decides whether the bake belongs to the loaded
    // assets and loadLightmaps() streams them. The floor mask is plant-frame data (no UV2):
    // loaded now. Planar maps: image rows run north-up, so they are decoded with a vertical flip.
    const blank = () => {
      const t = new THREE.Texture();
      t.flipY = false;
      t.colorSpace = THREE.NoColorSpace;
      return t;
    };
    const macroUrl = urlOf(`assets/tex/${this.grime.macro.texture}.webp`);
    const maskUrl = lightUrls(LIGHTMAP_META.floorMask.file);
    if (!maskUrl.length) err(`floor mask ${LIGHTMAP_META.floorMask.file} not shipped`);
    let maskSha!: (h: string | null) => void;
    this.floorMaskSha = new Promise((res) => (maskSha = res));
    if (!maskUrl.length) maskSha(null);
    this.lm = {
      floor: blank(),
      inst: blank(),
      shell: blank(),
      bg: blank(),
      floorMask: maskUrl.length
        ? loadBitmapTexture(maskUrl, { srgb: false, flip: true, mipmaps: true, repeat: false }, (m) => (err(m), maskSha(null)), undefined, undefined,
            // the bytes of the file decoded (the shipped lossless webp; no AVIF twin is made for the mask)
            (b) => void b.arrayBuffer().then(sha256Hex).then(maskSha, () => maskSha(null)))
        : blank(),
      macro: macroUrl ? loadBitmapTexture(macroUrl, { srgb: false, flip: false, mipmaps: true, repeat: true }, err) : new THREE.Texture(),
      lineAO: {},
      lineAOActive: blank(),
    };
    // Per-state line AO (planar, rows north-up like the floor atlas: decoded with a vertical flip).
    // Light pass 35e: with per-state floor-line atlases the line AO files are not fetched (the bake holds the line).
    for (const [st, file] of Object.entries(FLOOR_LINE ? {} : (LINE_AO?.files ?? {}))) {
      const u = lightUrls(file);
      if (!u.length) {
        err(`line AO ${file} not shipped`);
        continue;
      }
      this.lm.lineAO[st] = loadBitmapTexture(u, { srgb: false, flip: true, mipmaps: true, repeat: false }, err, undefined, () => this.applyLineAO());
    }
    this.probeTex = PROBE_SH ? makeSHTexture(PROBES.dims, PROBE_SH) : makePackedProbeTexture(PROBES.dims, PROBES.data);
    this.lineProbeTex = LINE_PROBES ? makePackedProbeTexture(LINE_PROBES.A.dims, null) : null;
    this.light = new ProbeGridLight(this);
    const lampCol = new THREE.Color(...LIGHTING.lamps.color_linear);
    for (let i = 0; i < 3; i++) {
      const p = new THREE.PointLight(lampCol, 0, 30, 2);
      p.name = `light.lamp.${i}`;
      p.castShadow = false;
      this.lampLights.push(p);
    }
    this.flash = new THREE.PointLight(0xffffff, 0, 0, 2);
    this.flash.name = "light.flash";
    this.flash.visible = false;
    this.flashSpot = new THREE.SpotLight(0xffffff, 0, 0, Math.PI / 2, 0, 2);
    this.flashSpot.name = "light.flash.pan";
    this.flashSpot.visible = false;
    // Light pass 14 (D075 ruling 1 item 3): the bare flash with a shadow: a spot from the flash
    // position along the lens axis, its cone wider than the view (within the cone a spot of decay 2
    // is the point source), one shadow map, drawn only while the flash fires (setFlash).
    this.flashShadow = new THREE.SpotLight(0xffffff, 0, 0, Math.PI / 3, 0, 2);
    this.flashShadow.name = "light.flash.shadowed";
    this.flashShadow.visible = false;
    this.flashShadow.castShadow = true;
    this.flashShadow.shadow.mapSize.set(2048, 2048);
    this.flashShadow.shadow.bias = -0.0004;
    this.flashShadow.shadow.normalBias = 0.02;
    this.flashShadow.shadow.camera.near = 0.3;
    this.flashShadow.shadow.camera.far = 40;
    this.flashShadow.shadow.camera.layers.enable(SHADOW_ONLY_LAYER);
    if (Lighting.flashFilter === "fixed") (this.flashShadow.shadow as unknown as { filterNode: unknown }).filterNode = FlashPCFShadowFilter;
    // Diagnosis only (`?diag=perf`): this object for page scripts (light pass 30 shadow numbers).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = globalThis as any;
    if (new URLSearchParams((g.location?.search as string | undefined) ?? "").get("diag") === "perf") g.__hpLit = this;
    this.key = new DiffuseKeyLight(0xffffff, 0);
    this.key.name = "light.key";
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0005;
    // The shadow camera also sees SHADOW_ONLY_LAYER (shadow proxies the main camera never draws);
    // with a layer beyond 0 set, ShadowNode keeps this mask instead of copying the camera's.
    this.key.shadow.camera.layers.enable(SHADOW_ONLY_LAYER);

    this.key.visible = false;
    this.setTier(tier);
  }

  /**
   * Decides whether the lightmap file belongs to the loaded assets (bakeCheck.ts). `loaded`: the
   * SHA-256 of each loaded environment asset; `shellHasUV2`: the shell geometry has TEXCOORD_1.
   * A rejected bake leaves every atlas off (probes) and warns once on the console.
   */
  verifyBake(loaded: Record<string, string | null>, shellHasUV2: boolean, floorMask?: string | null, layout?: string | null): BakeCheck {
    const shellAtlas = (LIGHTMAP_META.atlases as Partial<LightmapMeta["atlases"]>).shell as (LightmapMeta["atlases"]["shell"] & { stats?: { coverage?: number } }) | undefined;
    const cov = shellAtlas?.stats?.coverage;
    // The shell atlas is used when it exists, the shell has UV2 and the bake does not report a
    // token coverage (the first bake's shell atlas covered 0.4 %).
    const wantShell = !!shellAtlas?.file && shellHasUV2 && !(typeof cov === "number" && cov < 0.05);
    const knownBakeIds = (LIGHTING.bakes ?? []).map((b) => b.id).filter((x): x is string => typeof x === "string");
    const r = checkBake(LIGHTMAP_META, {
      knownBakeIds, loaded, shellAsset: wantShell ? shellAtlas?.asset ?? null : null, manifestBakeIds: Object.fromEntries(MANIFEST_BAKE_IDS), force: Lighting.forceUnverified, floorMask, layout,
    });
    this.bake = r;
    this.shellBaked = r.status !== "rejected" && wantShell;
    if (r.status === "rejected") console.warn(`[lighting] lightmaps not used, probes only: ${r.reasons.join("; ")}`);
    else if (r.status === "forced") console.warn(`[lighting] lightmaps used although the bake check failed (?lightmaps=unverified): ${r.reasons.join("; ")}`);
    return r;
  }

  /** Light pass 46: the floor reflection table against the inputs it records (null until verifyFloorRefl). */
  floorReflCheck: FloorReflCheck | null = null;

  /**
   * Light pass 46: is the floor reflection table (a derived output of the bake, light pass 38) built from the shipped
   * probes, SH window, floor mask, layout (`layout`: the placed layout's digest, as given to verifyBake) and baked
   * assets? A stale table stays off (the floor keeps the plain SH probe specular) and is reported.
   */
  async verifyFloorRefl(layout: string | null): Promise<FloorReflCheck> {
    const P = probesRaw as unknown as { sh?: { sha256?: string; specWindow?: { sigma?: number[] } } };
    const meta = LIGHTMAP_META as unknown as { probesSH?: { sha256?: string }; floorMask?: { pixelSha256?: string } };
    // the SH the runtime draws (probes.json) and the bake record's copy must agree before either is compared
    const sh = P.sh?.sha256 && P.sh.sha256 === meta.probesSH?.sha256 ? P.sh.sha256 : null;
    const r = checkFloorReflInputs(LIGHTMAP_META, {
      probesSH: sh, specWindow: specWindowKey(P.sh?.specWindow?.sigma), floorMask: meta.floorMask?.pixelSha256 ?? null, layout, bakeAssets: await textSha(bakeAssetsText(LIGHTMAP_META)),
    });
    this.floorReflCheck = r;
    if (!r.ok && FLOOR_REFL) console.warn(`[lighting] floor reflection table not used: ${r.reasons.join("; ")}`);
    return r;
  }

  /** True when the bake may be drawn (verified, or forced for debugging). */
  get bakeUsable(): boolean {
    return !!this.bake && this.bake.status !== "rejected";
  }

  /**
   * Does the bg atlas belong to the loaded background assets? `loaded`: SHA-256 of each loaded
   * background asset's .glb. All or nothing, as the env check (the atlases are baked together):
   * any missing, unhashed or different asset leaves every background placement on the probes and
   * warns once. Needs the env bake to be usable (both come from the same bake run).
   */
  verifyBackground(loaded: Record<string, string | null>): BakeCheck {
    const reasons: string[] = [];
    const assets: BakeCheck["assets"] = {};
    if (!BG_BAKE || !BG_ATLAS) reasons.push("the lightmap file has no background bake");
    else {
      if (!this.bakeUsable) reasons.push("the environment bake is not used (lighting().bake)");
      for (const id of Object.keys(BG_BAKE.assets)) {
        const want = recordedHashIn(BG_BAKE.assets[id]);
        const have = loaded[id] ?? null;
        assets[id] = !want ? "no-hash" : !have ? "not-loaded" : want === have ? "match" : "mismatch";
      }
      const bad = (v: string) => Object.entries(assets).filter(([, x]) => x === v).map(([k]) => k);
      if (bad("no-hash").length) reasons.push(`no recorded hash for ${bad("no-hash").join(", ")}`);
      if (bad("mismatch").length) reasons.push(`baked for other files than the loaded ones: ${bad("mismatch").join(", ")}`);
      if (bad("not-loaded").length) reasons.push(`not loaded or not hashable: ${bad("not-loaded").join(", ")}`);
    }
    const ok = reasons.length === 0;
    const r: BakeCheck = { status: ok ? "verified" : Lighting.forceUnverified && BG_BAKE ? "forced" : "rejected", bakeId: this.bake?.bakeId ?? null, reasons, assets, lowRes: BG_ATLAS?.fileLow ? { bg: BG_ATLAS.fileLow } : {} };
    this.bgBake = r;
    if (r.status === "rejected" && BG_BAKE) console.warn(`[lighting] background lightmaps not used, probes only: ${reasons.join("; ")}`);
    return r;
  }

  /**
   * The low tier draws the quarter-resolution lossy atlases only and never fetches the full set
   * (D037 item 6; QA round 07 N6: the phone downloaded the 12.6 MB lossless set it cannot use).
   * A request for "full" on low takes the low file instead; a tier change re-requests the full set
   * (World.applyTier).
   */
  get lowLightmapsOnly(): boolean {
    return this.tier === "low";
  }

  /** Streams the bg atlas once verifyBackground accepted it ("low" first, then "full"). */
  loadBackgroundLightmap(stage: "low" | "full"): void {
    if (!this.bgBaked || !BG_ATLAS) return;
    if (stage === "full" && this.lowLightmapsOnly) stage = "low";
    if (this.lmState.bg === "full" || (stage === "low" && this.lmState.bg !== "none")) return;
    // One request per atlas and stage: the background layer and the post-first-body stream may
    // both ask for the full bg atlas before the first answer is decoded (2.26 MB fetched twice).
    if (this.lmRequested.has(`bg:${stage}`)) return;
    this.lmRequested.add(`bg:${stage}`);
    const file = stage === "low" ? BG_ATLAS.fileLow : BG_ATLAS.file;
    if (!file) return;
    const u = lightUrls(file);
    if (!u.length) {
      this.errors.push(`lightmap ${file} not shipped`);
      return;
    }
    const scale = stage === "low" ? 1 : this.lmScale;
    loadBitmapTexture(u, { srgb: false, flip: false, scale, mipmaps: false, repeat: false }, (m) => this.errors.push(m), this.lm.bg, () => {
      if (stage === "low" && this.lmState.bg === "full") return;
      this.lmState.bg = stage;
      this.uLm.bg.value = 1;
    });
    if (stage === "full") this.lmSources.push({ tex: this.lm.bg, file, flip: false, mipmaps: false });
  }

  /**
   * Streams the atlases of an accepted bake: "low" fetches the low-resolution files the bake
   * ships, if any (first view); "full" the full ones (after the first view). Each texture swaps in
   * when decoded; its faces take the probes until then.
   */
  loadLightmaps(stage: "low" | "full"): void {
    if (!this.bakeUsable) return;
    if (stage === "full" && !this.floorReflAllowed) {
      // light pass 38: the floor reflection table streams after the first view, with the full atlases
      this.floorReflAllowed = true;
      this.applyFloorRefl();
    }
    if (stage === "full" && this.lowLightmapsOnly) stage = "low";
    const A = LIGHTMAP_META.atlases as Partial<LightmapMeta["atlases"]>;
    const order: ["floor" | "inst" | "shell", boolean][] = [["floor", true], ["inst", false], ["shell", false]];
    for (const [k, flip] of order) {
      if (k === "shell" && !this.shellBaked) continue;
      if (this.lmState[k] === "full" || (stage === "low" && this.lmState[k] !== "none")) continue;
      if (this.lmRequested.has(`${k}:${stage}`)) continue;
      this.lmRequested.add(`${k}:${stage}`);
      const file = stage === "low" ? this.bake!.lowRes[k] : A[k]?.file;
      if (!file) continue;
      const u = lightUrls(file);
      if (!u.length) {
        this.errors.push(`lightmap ${file} not shipped`);
        continue;
      }
      const scale = stage === "low" ? 1 : this.lmScale;
      // Mipmaps (trilinear) only on the floor: one continuous plan-view atlas, where the grazing
      // floor far away shimmered. The packed atlases (inst, bg, shell) keep a single level: a mip
      // chain would bleed between packed islands and three exposes no sampler LOD clamp (QA round 06).
      const mipmaps = Lighting.MIP_KEYS.has(k);
      loadBitmapTexture(u, { srgb: false, flip, scale, mipmaps, repeat: false }, (m) => this.errors.push(m), this.lm[k], () => {
        if (stage === "low" && this.lmState[k] === "full") return;
        this.lmState[k] = stage;
        this.uLm[k].value = 1;
      });
      if (stage === "full") this.lmSources.push({ tex: this.lm[k], file, flip, mipmaps });
    }
    if (FLOOR_LINE) {
      if (stage === "full") this.floorLineWant = "full";
      this.applyFloorLine();
    }
  }

  /** Lightmaps sampled with a mip chain (see loadLightmaps). */
  static readonly MIP_KEYS: ReadonlySet<string> = new Set(["floor"]);

  /**
   * Real-time lamp lights per tier: none (bake 17, D077 item 2). The lamp flux is in the bake
   * (lightmaps and probes, shadowed); the point lights (high 3, medium 1 until bake 16) added it a
   * second time, unshadowed: 22 % of the face light at R001 against 10 % in the path trace.
   */
  static lampCount(_tier: LitTier): number {
    return 0;
  }

  /**
   * Tier switch: lamp light count, the key light and its shadow box (half-size m, 0 = off) and
   * map size, and the lightmaps re-decoded at full or half resolution.
   */
  setTier(tier: LitTier, keyShadowHalfM = tier === "low" ? 0 : tier === "medium" ? 7 : 9, shadowMapSize?: number): void {
    this.tier = tier;
    // Flash shadow: where shadow maps are on (high 2048, medium 1024); low keeps the unshadowed point.
    this.flashShadowOn = tier !== "low";
    const fs = tier === "high" ? 2048 : 1024;
    if (this.flashShadow.shadow.mapSize.x !== fs) {
      this.flashShadow.shadow.mapSize.set(fs, fs);
      if (this.flashShadow.shadow.map) {
        this.flashShadow.shadow.map.dispose();
        (this.flashShadow.shadow as { map: unknown }).map = null;
      }
    }
    // Shadow map size, PCF radius and normal bias: shop_se.json keyLight.tiers; off where the data says so.
    const kt = KEY.tiers[tier];
    if (!kt.on) keyShadowHalfM = 0;
    shadowMapSize = Lighting.diagShadowPx ?? (kt.shadowMapPx || shadowMapSize || 1024);
    this.key.shadow.radius = kt.pcfRadius_px;
    this.key.shadow.normalBias = kt.normalBias;
    const n = Lighting.lampCount(tier);
    this.lampLights.forEach((l, i) => (l.visible = i < n));
    this.keyHalfM = keyShadowHalfM;
    this.key.visible = keyShadowHalfM > 0;
    if (!this.key.visible) {
      this.uKeyE.value.setRGB(0, 0, 0);
      this.key.intensity = 0;
      this.keySource = "off";
    }
    if (this.key.shadow.mapSize.x !== shadowMapSize) {
      this.key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      if (this.key.shadow.map) {
        this.key.shadow.map.dispose();
        (this.key.shadow as { map: unknown }).map = null;
      }
    }
    const cam = this.key.shadow.camera;
    cam.left = cam.bottom = -Math.max(1, keyShadowHalfM);
    cam.right = cam.top = Math.max(1, keyShadowHalfM);
    cam.near = 0.5;
    cam.far = 60;
    cam.updateProjectionMatrix();
    const scale = tier === "low" ? 0.5 : 1;
    if (scale === this.lmScale) return;
    this.lmScale = scale;
    for (const s of this.lmSources) loadBitmapTexture(lightUrls(s.file), { srgb: false, flip: s.flip, scale, mipmaps: s.mipmaps, repeat: false }, (m) => this.errors.push(m), s.tex);
  }

  /** Unshadowed key-light irradiance on a surface of world normal n (subtracted from the ambient terms). */
  keyTerm(n: N): N {
    return (this.uKeyE as N).mul(max(dot(n, this.uKeyDir), 0));
  }

  /** World positions of the pendant lamps (bulb centre), from the env instance expansion. */
  setLampPositions(p: THREE.Vector3[]): void {
    this.lampPositions = p;
  }

  private slotTextures(slot: string) {
    let t = this.tex[slot];
    if (t) return t;
    const err = (m: string) => this.errors.push(m);
    const mk = (kind: string, srgb: boolean) => {
      const u = urlOf(`assets/tex/${slot}.${kind}.webp`);
      if (!u) {
        err(`texture ${slot}.${kind} not shipped`);
        return new THREE.Texture();
      }
      return loadTiling(u, `${slot}.${kind}`, kind, { srgb, flip: false, mipmaps: true, repeat: true, anisotropy: this.anisotropy }, err);
    };
    t = this.tex[slot] = { albedo: mk("albedo", true), normal: mk("normal", false), orm: mk("orm", false) };
    return t;
  }

  // -------------------------------------------------------------- TSL building blocks

  /** Ambient cube (E/pi per direction, same unit as the decoded lightmaps) at a world point. */
  probeCube(pos: N, dir: N): N {
    // Light pass 32: the SH irradiance (with the line grid blended in) when the coarse grid is SH.
    return this.probeSH ? this.probeIrr(pos, dir) : cubeAlong(this.probeFaces(pos, dir), dir);
  }

  /**
   * The coarse grid's six faces at a world point (the far field). Light pass 32: with SH data, the
   * SH irradiance at the six axes (arithmetic on coarseSH, no fetch of its own).
   */
  coarseFaces(pos: N): N[] {
    const sh = this.coarseSH(pos);
    if (sh) return shAxisFaces(sh);
    return this.gridFaces(this.probeTex, PROBES, pos.x.div(FT), pos.z.negate().div(FT), pos.y.div(FT));
  }

  private shMemo = new Map<N, N[]>();
  /**
   * Light pass 32: the coarse grid's nine radiance SH coefficients (vec3, E/pi units) at a world
   * point, trilinear (seven fetches), or null without SH data. The nodes are shared per position
   * node, so every use in one shader stage (diffuse, specular, the pass-22 ratio's P) reads them once.
   */
  coarseSH(pos: N): N[] | null {
    if (!this.probeSH) return null;
    let c = this.shMemo.get(pos);
    if (!c) {
      const [nx, ny, nz] = PROBES.dims;
      const g = PROBES;
      const u = pos.x.div(FT).sub(g.origin_ft.X).div(g.step_ft).add(0.5).div(nx);
      const v = pos.z.negate().div(FT).sub(g.origin_ft.Y).div(g.step_ft).add(0.5).div(ny);
      const Z = pos.y.div(FT);
      let idx: N = float(0);
      for (let k = 0; k + 1 < nz; k++) idx = idx.add(clamp(Z.sub(g.Z_ft[k]).div(g.Z_ft[k + 1] - g.Z_ft[k]), 0, 1));
      const t = [0, 1, 2, 3, 4, 5, 6].map((s) => texture3D(this.probeTex, vec3(u, v, idx.add(s * nz + 0.5).div(SH_TEXELS * nz))));
      const f = (i: number): N => (t[i >> 2] as N)[["x", "y", "z", "w"][i & 3]];
      c = Array.from({ length: 9 }, (_, i) => vec3(f(3 * i), f(3 * i + 1), f(3 * i + 2)));
      this.shMemo.set(pos, c);
    }
    return c;
  }

  /**
   * Light pass 32: E/pi along a normal from the coarse SH (cosine convolution: band factors 1, 2/3,
   * 1/4), with the active state's line grid blended in where it applies (lineGrid).
   */
  probeIrr(pos: N, n: N): N {
    const sh = this.coarseSH(pos) as N[];
    const d = n.normalize();
    // max(0), a clamp: the physical floor (irradiance cannot be negative); L2 rings below the strong
    // overhead light (light_finalize.py reconstruction: 675 of 33696 baked directions, mostly facing
    // down, where the bake has 2-5 % of the probe's mean). Provisional (light pass 32 ruling 1).
    const far = max(shEval(sh, d, SH_IRRADIANCE_BAND[1], SH_IRRADIANCE_BAND[2]), vec3(0));
    const lg = this.lineGrid(pos, n);
    return lg ? mix(far, cubeAlong(lg.fine, d), lg.w) : far;
  }

  // -------------------------------------------------------------- room light sets (light-johnr)

  /** Room light sets registered by streaming areas (addRoom); empty until such an area loads. */
  readonly rooms: RoomLight[] = [];
  /** The room whose box holds the camera at the last update() (null: the shop's light set). */
  private camRoom: RoomLight | null = null;

  /**
   * Registers a room light set (once per id) and fetches its probe grid (a few tens of kB). Its
   * lightmaps are fetched by loadRoomLightmaps once the area has checked the bake against its assets.
   */
  addRoom(data: RoomLightData): RoomLight {
    const have = this.rooms.find((r) => r.data.id === data.id);
    if (have) return have;
    const blank = () => {
      const t = new THREE.Texture();
      t.flipY = false;
      t.colorSpace = THREE.NoColorSpace;
      return t;
    };
    const P = data.meta.probes;
    const kd = data.meta.keyLight?.direction_world ?? KEY.dirWorld;
    const room: RoomLight = {
      data,
      probeTex: makePackedProbeTexture(P.dims, null),
      grid: null,
      lm: { floor: blank(), inst: blank(), shell: blank(), floorMask: blank() },
      uLm: { floor: uniform(0), inst: uniform(0), shell: uniform(0) },
      keyDir: new THREE.Vector3(kd[0], kd[1], kd[2]).normalize(),
      baked: false,
      anchor: 0,
      floorMaskSha: Promise.resolve(null),
    };
    // light pass 46: the room's floor mask is a bake input, so it is fetched now and hashed for the room's bake
    // check (chassisArea.ts checkRoomBake), as the shop's mask at construction; 80 kB, on demand with the room
    const maskFile = data.meta.floorMask?.file;
    const mu = maskFile ? lightUrls(maskFile) : [];
    if (!mu.length) this.errors.push(`room ${data.id}: floor mask ${maskFile ?? "(none)"} not shipped`);
    else
      (room as { floorMaskSha: Promise<string | null> }).floorMaskSha = new Promise((res) => {
        loadBitmapTexture(mu, { srgb: false, flip: true, mipmaps: true, repeat: false }, (m) => (this.errors.push(m), res(null)), room.lm.floorMask, undefined, (b) => void b.arrayBuffer().then(sha256Hex).then(res, () => res(null)));
      });
    this.rooms.push(room);
    const u = urlOf(P.file);
    if (!u) this.errors.push(`room ${data.id}: probes ${P.file} not shipped`);
    else {
      pendingTextures.n++;
      fetch(u)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${P.file}: HTTP ${r.status}`))))
        .then((buf) => {
          const g = decodeLineProbes(P, buf);
          (room.probeTex.image as { data: Uint16Array }).data = packFaces(g.dims, g.data, (v) => THREE.DataUtils.toHalfFloat(v));
          room.probeTex.needsUpdate = true;
          room.grid = g;
          room.anchor = Lighting.anchorOf(g); // John R materials pass: adaptation anchor (adaptLimit.ts)
        })
        .catch((e: Error) => this.errors.push(`room ${data.id} probes: ${e.message}`))
        .finally(() => pendingTextures.n--);
    }
    return room;
  }

  /** Streams a room's lightmaps (full resolution; the tier's scale applies). The floor mask comes with addRoom. */
  loadRoomLightmaps(room: RoomLight): void {
    if (!room.baked || this.lmRequested.has(`room:${room.data.id}`)) return;
    this.lmRequested.add(`room:${room.data.id}`);
    const M = room.data.meta;
    const list: [THREE.Texture, string, boolean, boolean, N | null][] = [
      [room.lm.floor, M.atlases.floor.file, true, true, room.uLm.floor],
      [room.lm.inst, M.atlases.inst.file, false, false, room.uLm.inst],
      [room.lm.shell, M.atlases.shell.file, false, false, room.uLm.shell],
      // light pass 46: the floor mask is fetched (and hashed) by addRoom
    ];
    for (const [tex, file, flip, mipmaps, on] of list) {
      const u = lightUrls(file);
      if (!u.length) {
        this.errors.push(`room ${room.data.id}: ${file} not shipped`);
        continue;
      }
      loadBitmapTexture(u, { srgb: false, flip, scale: on ? this.lmScale : 1, mipmaps, repeat: false }, (m) => this.errors.push(m), tex, () => {
        if (on) on.value = 1;
      });
      if (on) this.lmSources.push({ tex, file, flip, mipmaps });
    }
  }

  /** A room's six probe faces at a world point. */
  roomFaces(room: RoomLight, pos: N): N[] {
    return this.gridFaces(room.probeTex, room.data.meta.probes, pos.x.div(FT), pos.z.negate().div(FT), pos.y.div(FT));
  }

  /** The loaded room whose plan box holds a world point, or null. */
  roomAt(p: THREE.Vector3): RoomLight | null {
    for (const r of this.rooms) if (r.grid && inRoomBox(r.data.spec, p.x / FT, -p.z / FT)) return r;
    return null;
  }

  /** Six faces of a packed grid texture (makePackedProbeTexture) at plant feet X, Y, Z. */
  private gridFaces(tex: THREE.Data3DTexture, g: { origin_ft: { X: number; Y: number }; step_ft: number; Z_ft: number[]; dims: [number, number, number] }, X: N, Y: N, Z: N): N[] {
    const [nx, ny, nz] = g.dims;
    const u = X.sub(g.origin_ft.X).div(g.step_ft).add(0.5).div(nx);
    const v = Y.sub(g.origin_ft.Y).div(g.step_ft).add(0.5).div(ny);
    // Height levels are not evenly spaced (Z_ft): piecewise-linear index, clamped to [0, nz - 1]
    // so the depth filter stays inside one face's slices.
    let idx: N = float(0);
    for (let k = 0; k + 1 < nz; k++) idx = idx.add(clamp(Z.sub(g.Z_ft[k]).div(g.Z_ft[k + 1] - g.Z_ft[k]), 0, 1));
    return [0, 1, 2, 3, 4, 5].map((f) => texture3D(tex, vec3(u, v, idx.add(f * nz + 0.5).div(6 * nz))).rgb);
  }

  /**
   * The six ambient-cube faces (vec3, E/pi) for diffuse light at a world point: the coarse grid,
   * and over the magneto line the active state's line grid (bake 17), weighted by lineProbes.ts
   * lineProbeWeight. With a normal `n` the line grid is read at pos + n x normalOffset_m
   * (shop_se.json bakeSettings.lineProbes): a bench top lies between a level under the top and one
   * above it, and without the offset it took half its light from under the bench.
   * The specular of lightmapped surfaces does not use the line grid (light node): its cubes are
   * cosine-weighted irradiance at points among the furniture, and a glossy lobe at grazing view
   * (the floor beside the line: about 70 % of its radiance is probe specular, albedo 0.05) leaves
   * that zone; read as radiance they put the floor at 0.64 of the path trace (bake 17 R001,
   * measured). Probe-lit surfaces (men, flywheels, line furniture) sit in that zone and keep it.
   */
  probeFaces(pos: N, n: N | null = null, coarseIn: N[] | null = null): N[] {
    const coarse = coarseIn ?? this.coarseFaces(pos);
    const lg = this.lineGrid(pos, n);
    if (!lg) return coarse;
    return coarse.map((c, f) => mix(c, lg.fine[f], lg.w));
  }

  private lineMemo = new Map<N, Map<N | null, { fine: N[]; w: N }>>();
  /**
   * The active state's line grid at a world point (read at pos + n x normalOffset_m, see
   * probeFaces) and its blend weight, or null without line probes. Shared per (position, normal)
   * node pair so probeFaces and probeIrr read it once (light pass 32).
   */
  lineGrid(pos: N, n: N | null): { fine: N[]; w: N } | null {
    const lp = LINE_PROBES?.A;
    if (!lp || !this.lineProbeTex) return null;
    let byN = this.lineMemo.get(pos);
    if (!byN) this.lineMemo.set(pos, (byN = new Map()));
    let r = byN.get(n);
    if (!r) {
      const q = n ? pos.add(n.mul(LINE_PROBE_BLEND.normalOffsetM)) : pos;
      const X = q.x.div(FT);
      const Y = q.z.negate().div(FT);
      const Z = q.y.div(FT);
      const fine = this.gridFaces(this.lineProbeTex, lp, X, Y, Z);
      const [nx, ny, nz] = lp.dims;
      const x0 = lp.origin_ft.X, x1 = x0 + (nx - 1) * lp.step_ft, y0 = lp.origin_ft.Y, y1 = y0 + (ny - 1) * lp.step_ft;
      const d = min(min(X.sub(x0), float(x1).sub(X)), min(Y.sub(y0), float(y1).sub(Y)));
      const w = clamp(d.div(LINE_PROBE_BLEND.xy), 0, 1).mul(clamp(float(lp.Z_ft[nz - 1] + LINE_PROBE_BLEND.top).sub(Z).div(LINE_PROBE_BLEND.top), 0, 1)).mul(this.uLineProbes);
      r = { fine, w };
      byN.set(n, r);
    }
    return r;
  }

  /** Men as occluders of the probe light (lighting/occluders.ts); null on the low tier. */
  occ: Occluders | null = null;
  readonly uOccOrigin = uniform(new THREE.Vector2());
  /** 1 = the occlusion term is applied (World.diag occluders: false for A/B captures). */
  readonly uOccOn = uniform(1);
  /** A man's own spheres: 0 skipped, 1 counted where the fragment is more than uOccSelfMargin off them. */
  readonly uOccSelfMode = uniform(1);
  // 0.22 m: the reach of the baked per-vertex AO rays (char_mh_build.py _ao dist), so the two do not count the same body twice.
  readonly uOccSelfMargin = uniform(0.22);
  /** Creates the occluder data for a tier (once; the textures are shared by every material). */
  setOccluders(o: Occluders | null): void {
    this.occ = o;
  }

  /**
   * Visibility of the probe light at a fragment (header of lighting/occluders.ts): the product
   * over the listed spheres of (1 - a_i), a_i = F_i (L(l_i) - rho_i L(-l_i)) / L(n), on
   * Rec.709 luminance of the cube faces. 1 where no sphere is listed or without occluders.
   */
  occlusion(pos: N, n: N, faces: N[], self: N): N {
    const occ = this.occ;
    if (!occ) return float(1);
    const { cells: NC, cellM: S, perCell: K } = occ.opt;
    // Light pass 32 review: the six face luminances are made shader variables once per vertex
    // (inside the occluder cell test, below) and every cubeL reads those. As plain nodes they were
    // re-emitted at each use inside the unrolled sphere loop: 72 copies of the face lookups per
    // vertex program (144 samples on the cube faces; 432 once each face became an SH evaluation).
    const lumOf = faces.map((f) => dot(f, vec3(0.2126, 0.7152, 0.0722)));
    let lum: N[] = lumOf;
    const cubeL = (d: N): N => {
      const d2 = d.mul(d);
      return select(d.x.greaterThan(0), lum[0], lum[1]).mul(d2.x).add(select(d.y.greaterThan(0), lum[2], lum[3]).mul(d2.y)).add(select(d.z.greaterThan(0), lum[4], lum[5]).mul(d2.z));
    };
    const sphTex = occ.sph, cellTex = occ.cellTex;
    const fn = Fn(() => {
      const V = float(1).toVar();
      const g = pos.xz.sub(this.uOccOrigin).div(S).floor();
      const inside = g.x.greaterThanEqual(0).and(g.y.greaterThanEqual(0)).and(g.x.lessThan(NC)).and(g.y.lessThan(NC)).and(this.uOccOn.greaterThan(0.5));
      If(inside, () => {
        const cid = int(g.y).mul(NC).add(int(g.x));
        const nn = n.normalize();
        lum = lumOf.map((l) => l.toVar());
        const Ln = max(cubeL(nn), 1e-7);
        Loop(K / 4, ({ i }: { i: N }) => {
          const t = textureLoad(cellTex, ivec2(i, cid));
          for (const c of ["x", "y", "z", "w"]) {
            const id = (t as N)[c];
            If(id.lessThan(0), () => {
              Break();
            });
            const s = textureLoad(sphTex, ivec2(int(id), 0));
            const m = textureLoad(sphTex, ivec2(int(id), 1));
            const md = textureLoad(sphTex, ivec2(int(id), 2)).xyz;
            const di = s.xyz.sub(pos);
            const l = length(di);
            const r = s.w;
            const isDisc = m.z.greaterThan(0.5);
            // A man's own spheres: skipped (selfMode 0) or kept where the fragment is not on them
            // (selfMode 1: l > r + selfMargin). Discs have no owner; one counts for fragments
            // below its plane only (not the headwear's own surface).
            const other = abs(m.y.sub(self)).greaterThan(0.5);
            const own = this.uOccSelfMode.greaterThan(0.5).and(l.greaterThan(r.add(this.uOccSelfMargin)));
            const below = dot(di, md).greaterThan(0.02);
            const live = select(isDisc, below, other.or(own).and(l.greaterThan(r.mul(1.02))));
            If(live, () => {
              const dir = di.div(l);
              const nl = dot(nn, dir);
              // Disc: the sphere of the same solid angle seen from here, with the apparent radius
              // r sqrt|m.l| (exact on the axis: F = r^2 / (r^2 + h^2), the parallel-disc form factor).
              const re2 = r.mul(r).mul(max(abs(dot(md, dir)), 0.05));
              const h2 = select(isDisc, l.mul(l).div(re2).add(1), l.mul(l).div(r.mul(r)));
              const k2 = float(1).sub(h2.mul(nl).mul(nl));
              // Quilez (sphere fully above the horizon) and Lagarde / de Rousiers (crossing it).
              const above = max(nl, 0).div(h2);
              const sq = sqrt(max(h2.sub(1), 1e-6));
              const cross = nl.mul(acos(clamp(nl.negate().mul(sq).div(sqrt(max(float(1).sub(nl.mul(nl)), 1e-6))), -1, 1))).sub(sqrt(max(k2, 0)).mul(sq)).div(h2).add(atan(sqrt(max(k2, 0)).div(sq))).div(Math.PI);
              const F = select(k2.greaterThan(0), cross, above);
              const a = F.mul(cubeL(dir).sub(m.x.mul(cubeL(dir.negate())))).div(Ln);
              V.mulAssign(float(1).sub(clamp(a, 0, 1)));
            });
          }
        });
      });
      return V;
    });
    return fn();
  }

  /** Decoded lightmap texel: rgb = L (E/pi relative), a = baked AO. */
  private decode(tex: THREE.Texture, range: number, uvNode: N): { L: N; ao: N } {
    const t = texture(tex, uvNode);
    return { L: pow(t.rgb, vec3(2.2)).mul(range), ao: t.a };
  }

  private floorUV(room?: RoomLight): N {
    const [a, , c, , e, f] = planarFloorUVTransform(room ? room.data.meta.atlases.floor.planar : LIGHTMAP_META.atlases.floor.planar!);
    return vec2(positionWorld.x.mul(a).add(c), positionWorld.z.mul(e).add(f));
  }

  // -------------------------------------------------------------- binding

  /**
   * The runtime material for a glTF material, by name (library slot, alias or factor-only
   * entry), in a lighting mode: `probe` (dynamic and unbaked), `inst` (instanced env asset with
   * a per-instance lightmapST attribute) or `floor` (shell faces: planar floor map at floor
   * level, probes elsewhere). Unknown names keep their authored factors and are reported.
   */
  bind(src: THREE.Material, mode: LitMode, room?: RoomLight, as?: string): THREE.Material {
    // John R materials pass: `as` (a room's own slot, roomLight.ts roomMaterialAs) replaces the
    // glTF name for resolving and caching; only room-bound assets pass it.
    const name = as ?? (src.name || "");
    const r = resolveMaterial(LIBRARY, name);
    // A resolved material depends only on its name, the mode and the authored side (fromSlot,
    // fromFactor, glassMaterial read nothing else of src), so every glTF copy of a library
    // material shares one runtime material, and with it one node build per pass. Keyed by the
    // source uuid, each asset's copy was its own node graph: three keys node builds by node ids,
    // so `?diag=pipes` counted 37 builds of mat.mach.iron_cast and 191 shadow-pass builds (their
    // shadow colour reads the material's colorNode) for the magneto scene, each 5 to 35 ms inside
    // a frame on WebGL2 (frontend r09). Unbound materials keep their authored values: by uuid.
    // light-johnr: a room's materials are their own runtime materials (its probes, lightmaps, mask).
    const rk = room ? `|room:${room.data.id}` : "";
    const key = (r && !Lighting.shareOff ? `name:${name}|${mode}|${src.side}` : `${src.uuid}|${mode}`) + rk;
    const hit = this.cache.get(key);
    if (hit) return hit;
    let m: THREE.Material;
    if (!r) {
      if (!this.report.unbound.includes(name)) this.report.unbound.push(name);
      m = this.fromAuthored(src as THREE.MeshStandardMaterial);
    } else {
      this.report.bound[name] = r.kind === "slot" ? r.slot.id : r.name;
      m = r.kind === "factor" ? this.fromFactor(r) : this.fromSlot(r, mode, src, room);
    }
    // Not enumerable: Material.copy deep-copies userData through JSON, which must not walk the room's textures.
    if (room) Object.defineProperty(m.userData, "hpRoom", { value: room, enumerable: false, configurable: true });
    this.rectDebugOutput(m, mode === "inst" && m.userData.hpLightmapped === true);
    m.name = name;
    this.cache.set(key, m);
    return m;
  }

  /**
   * As bind, for a lamp that is not lit (layout `lit: false`, envBuild.ts lampPlacement): an
   * emissive factor (the lamp glass) becomes a plain surface of the factor's colour, no glow.
   * Null for a material that does not glow (the caller keeps its usual binding).
   */
  bindLampOff(src: THREE.Material): THREE.Material | null {
    const r = resolveMaterial(LIBRARY, src.name || "");
    if (!r || r.kind !== "factor" || !r.factor.emissive) return null;
    const key = Lighting.shareOff ? `${src.uuid}|off` : `name:${src.name}|off`; // depends on the name only, as bind
    let m = this.cache.get(key);
    if (!m) {
      m = this.fromFactor({ ...r, factor: { ...r.factor, emissive: undefined } } as typeof r);
      m.name = `${src.name}.off`;
      this.cache.set(key, m);
    }
    return m;
  }

  /**
   * Debug outputs (uDebugRect): 1 = the rect code of the per-instance lightmapST (black without
   * one); 2 = the decoded baked light L of the fragment (rgb = (L / range)^2.2 x range of the atlas
   * it samples, before any shading) as Rec.709 luminance, log-encoded in 16 bits:
   * t = (log2 Y + 20) / 24, r = floor(255 t) / 255, g = floor(255 fract(255 t)) / 255, b = 1
   * (b = 0: no baked light). Decoded by bakedLDecode() (scorer/ui/fixed_points.ts). 3 = the
   * instance-atlas texel (x, y) the fragment samples, coded as in 1. 4 = the Blender baked
   * preview's shading (light_pass.py preview_baked), drawn through the normal post chain. 5 = the
   * baked AO the grime model reads (rgb = AO, 0..1, unmapped; black without baked AO, b = 1 marks
   * baked AO present: rgb = (AO, AO, 1)).
   */
  private rectDebugOutput(m: THREE.Material, inst: boolean): void {
    const nm = m as THREE.NodeMaterial;
    if (!nm.isNodeMaterial) return;
    let code: N = vec3(0);
    if (inst) {
      const st = attribute("lightmapST", "vec4");
      const [W, H] = LIGHTMAP_META.atlases.inst.px;
      const x = round(st.z.mul(W));
      const y = round(st.w.mul(H));
      code = vec3(mod(x, 256), mod(y, 256), floor(x.div(256)).add(floor(y.div(256)).mul(16))).div(255);
    }
    const L = this.debugL.get(m);
    let lcode: N = vec3(0);
    if (L) {
      const t = clamp(log2(max(dot(L, vec3(0.2126, 0.7152, 0.0722)), 1e-6)).add(20).div(24), 0, 1).mul(255);
      lcode = vec3(floor(t).div(255), floor(fract(t).mul(255)).div(255), 1);
    }
    const auv = this.debugUV.get(m);
    let ucode: N = vec3(0);
    if (auv) {
      const [W, H] = LIGHTMAP_META.atlases.inst.px;
      const x = clamp(floor(auv.x.mul(W)), 0, W - 1);
      const y = clamp(floor(auv.y.mul(H)), 0, H - 1);
      ucode = vec3(mod(x, 256), mod(y, 256), floor(x.div(256)).add(floor(y.div(256)).mul(16))).div(255);
    }
    // 4: light_pass.py preview_baked: emission = final albedo x decoded baked light (no specular,
    // metalness ignored); surfaces without baked light take the probe cube along the normal.
    const std = nm as THREE.MeshStandardNodeMaterial;
    const albedo: N = std.isMeshStandardNodeMaterial ? (std.colorNode ?? vec3(std.color.r, std.color.g, std.color.b)) : null;
    let prev: N = output;
    if (albedo) {
      const E = L ?? this.probeCube(positionWorld, normalWorld).mul(this.uProbeGain);
      prev = vec4(vec3(albedo).mul(E), 1);
    }
    const ao = this.debugAO.get(m);
    const acode: N = ao ? vec3(ao, ao, 1) : vec3(0);
    // 6: the slot-texture UV the fragment samples, fract(u), fract(v) (three's convention, rows
    // top-down), b = 1; black for materials without a slot texture. 7: the final albedo
    // (colorNode, after grime), encoded albedo^(1/2.2), unmapped. Light pass 7d diagnosis.
    const tuv = this.debugTexUV.get(m);
    const tcode: N = tuv ? vec3(fract(tuv.x), fract(tuv.y), 1) : vec3(0);
    const acol: N = albedo ? pow(max(vec3(albedo), vec3(0)), vec3(1 / 2.2)) : vec3(0);
    nm.outputNode = select(this.uDebugRect.equal(1), vec4(code, 1), select(this.uDebugRect.equal(2), vec4(lcode, 1), select(this.uDebugRect.equal(3), vec4(ucode, 1), select(this.uDebugRect.equal(4), prev, select(this.uDebugRect.equal(5), vec4(acode, 1), select(this.uDebugRect.equal(6), vec4(tcode, 1), select(this.uDebugRect.equal(7), vec4(acol, 1), output)))))));
  }

  private fromAuthored(s: THREE.MeshStandardMaterial): THREE.Material {
    const m = new BakedMaterial();
    if (s.color) m.color.copy(s.color);
    m.roughness = s.roughness ?? 1;
    m.metalness = s.metalness ?? 0;
    if (s.map) m.map = s.map;
    m.side = s.side;
    return m;
  }

  private fromFactor(r: Extract<ResolvedMaterial, { kind: "factor" }>): THREE.Material {
    const f = r.factor;
    if (f.hidden) {
      const m = new THREE.MeshBasicNodeMaterial();
      m.visible = false;
      return m;
    }
    const col = srgbToLinear(f.color ?? [1, 1, 1]);
    // Light pass 33 (D165 ruling 2): with the lamps off (shop_se.json lamps.on false) the glass is
    // its own surface, factor colour and roughness, probe-lit like the cord and the enamel dome: an
    // unlit bulb is glass lit by the room (R001 prints the bulbs mid-grey, docs/research/
    // air_and_lamps.md), not an emitter of radiance 0 (black). light_pass.py build_factor matches.
    if (f.emissive && LAMP.radiance > 0) {
      // Lamp glass: unlit, radiance = lamp colour x bulbRadiance_rel (shop_se.json lamps).
      const m = new THREE.MeshBasicNodeMaterial();
      // Exposed orthochromatic radiance capped at lamps.globeCap_midIn x midIn (litConstants.ts).
      const col = LAMP.color_linear;
      const on = LAMP.radiance * f.emissive.strength_rel;
      const yCol = col[0] * ORTHO[0] + col[1] * ORTHO[1] + col[2] * ORTHO[2];
      const capL = float(LAMP.capExposed / Math.max(yCol, 1e-6)).div(max(this.uExposure, 1e-6));
      m.colorNode = vec3(...col).mul(min(float(on), capL)).mul(this.uDiagLampGlobe);
      return m;
    }
    const m = new BakedMaterial();
    m.color.setRGB(col[0], col[1], col[2], THREE.LinearSRGBColorSpace);
    m.roughness = f.roughness ?? 1;
    m.metalness = f.metalness ?? 0;
    return m;
  }

  private glassMaterial(r: Extract<ResolvedMaterial, { kind: "slot" }>): THREE.Material {
    // Diffusing glass: transmission x E/pi on the pane's far side (the side away from the camera),
    // from the overcast sky with the plant's buildings in the way (light pass 7, glassView.ts):
    // sky-facing sash bright, sash facing a building or seen from outside a dark hall dark.
    const sky = LIGHTMAP_META.bake.sky;
    const eOverPi = glassFarENode(sky, GLASS_VIEW);
    const p = r.slot.params as { transmission?: number; tint?: RGB };
    const T = p.transmission ?? 0.6;
    const tint = srgbToLinear(p.tint ?? [1, 1, 1]);
    const tintLum = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2];
    const t = this.slotTextures(r.slot.id);
    const m = new THREE.MeshBasicNodeMaterial();
    // The albedo map carries tint, wire and dirt; normalised by the clean tint so its mean
    // transmission stays the slot's figure where the pane is clean.
    const albS = texture(t.albedo, tiledUV(r.uvScale, r.uvScaleV)); // one fetch for the map and (pass 38) its alpha
    const map = albS.rgb.div(tintLum);
    // Specular reflection on the camera's side (pass 7b): Fresnel (Schlick, F0 = 0.04 for glass of
    // index 1.5, ((n-1)/(n+1))^2) times the CIE overcast radiance in the mirror direction, the bake's
    // ground radiance below the horizon. Buildings in the mirror direction are not tested (the sky is
    // assumed open there). Negligible from inside (the mirror direction points down into the hall,
    // 0.04 x 0.12 against T x E/pi of about 0.15); it is what a pane seen from outside mostly shows.
    const V = cameraPosition.sub(positionWorld).normalize();
    const nG = normalWorldGeometry.mul(select(dot(normalWorldGeometry, V).greaterThan(0), 1, -1));
    const cosV = max(dot(nG, V), 0);
    const Rd = nG.mul(cosV.mul(2)).sub(V);
    const Lr = select(Rd.y.greaterThan(0), Rd.y.mul((1 - sky.horizonRatio) * sky.zenithRadiance).add(sky.horizonRatio * sky.zenithRadiance), float(sky.groundRadiance));
    const fres = pow(float(1).sub(cosV), 5).mul(0.96).add(0.04);
    const refl = vec3(...sky.color_linear).mul(Lr.mul(fres));
    // Light pass 38: the map's alpha splits the transmitted light into a diffuse share (E/pi on the far side) and a
    // straight share (1 - alpha: broken panes, the clear gaps of a dirty one); on the sawtooth glazing the straight
    // share shows the line of sight (glassStraightNode), as the path trace's Transparent share does.
    let eT: N = eOverPi;
    if (r.slot.id === "mat.env.glass_wired") {
      const ls = glassStraightNode(sky, GLASS_VIEW, ROOF_L);
      // diag glassStraight 2: every pane taken as open (alpha 0), 3: the straight term's on-mask shown as E = 1 (tests)
      const a = select(this.uGlassStraight.greaterThan(1.5), float(0), albS.a);
      eT = select(this.uGlassStraight.greaterThan(2.5), ls.x, mix(eOverPi, mix(ls.y, eOverPi, a), ls.x.mul(min(this.uGlassStraight, 1))));
    }
    m.colorNode = map.mul(vec3(...sky.color_linear)).mul(eT.mul(T)).add(refl).mul(this.uDiagGlass);
    m.side = THREE.DoubleSide;
    m.userData.glass = true;
    // Diagnosis (World.diag glassView: false): the pass-6 constant, open sky on the pane's slope.
    const slope = r.slot.id === "mat.env.glass_wired" ? SAWTOOTH_GLASS_SLOPE_DEG : 90;
    const flat = map.mul(vec3(...sky.color_linear)).mul(T * planeIrradianceOverPi(sky, slopedNormal(slope))).add(refl).mul(this.uDiagGlass);
    this.glassMats.push({ m, view: m.colorNode, flat });
    return m;
  }

  private fromSlot(r: Extract<ResolvedMaterial, { kind: "slot" }>, mode: LitMode, src: THREE.Material, room?: RoomLight): THREE.Material {
    if (r.slot.transmissive) return this.glassMaterial(r);
    const s = r.slot;
    const t = this.slotTextures(s.id);
    const G = this.grime;
    const m = new BakedMaterial();
    m.side = s.doubleSided ? THREE.DoubleSide : src.side;
    const uvT = tiledUV(r.uvScale, r.uvScaleV);
    this.debugTexUV.set(m, uvT);
    let albedo: N = texture(t.albedo, uvT).rgb.mul(vec3(...r.tint));
    const albedoTex: N = albedo; // materials pass 24: the texture's own value (floor soak flattens it)
    // Materials pass 24: a floor slot's albedo scale (slot floorTerms.albedoScale) holds the room's
    // mean floor albedo (D097 ruling 2) without re-encoding the texture.
    if (s.floorTerms?.albedoScale) albedo = albedo.mul(s.floorTerms.albedoScale);
    const orm = texture(t.orm, uvT);
    let rough: N = orm.g.add(r.roughnessAdd);
    let metalN: N = orm.b; // materials pass 24: paint worn to metal at edges (handWear.edges)
    const h = positionWorld.y;
    // Painted brick: dado below, whitewash above (library heightMask), the brick showing through
    // only in the normal map (keepNormal).
    let nScale: N = float(1);
    if (s.heightMask) {
      const hm = s.heightMask;
      const below = hm.below.color.map((c) => srgbToLinear([c, c, c])[0]) as RGB;
      const above = hm.above.color.map((c) => srgbToLinear([c, c, c])[0]) as RGB;
      const isBelow = h.lessThan(hm.dadoTop_m);
      const detail = albedo.dot(vec3(0.2126, 0.7152, 0.0722)).div(0.08).clamp(0.6, 1.4).mul(0.15).add(0.85);
      albedo = select(isBelow, vec3(...below), vec3(...above)).mul(detail);
      rough = select(isBelow, float(hm.below.roughness), float(hm.above.roughness));
      nScale = float(hm.above.keepNormal ?? 1);
    }
    // Baked irradiance and AO by mode.
    let bakedAO: N = float(1);
    let isFloorFrag: N = float(0);
    // Until an atlas has arrived (uLm = 0) its faces take the probes: same irradiance as the
    // probe light would give, AO 1.
    if (mode === "inst" || mode === "bg") {
      // Per-instance rect (lightmapST) in the instance atlas, or in the bg atlas for the
      // background layer's placements (lightmap.json background.placements).
      const st = attribute("lightmapST", "vec4");
      const lmUV = uv(1).mul(st.xy).add(st.zw);
      const on = room ? room.uLm.inst : mode === "bg" ? this.uLm.bg : this.uLm.inst;
      const d = room ? this.decode(room.lm.inst, room.data.meta.atlases.inst.range, lmUV)
        : mode === "bg" ? this.decode(this.lm.bg, BG_ATLAS?.range ?? 1, lmUV) : this.decode(this.lm.inst, LIGHTMAP_META.atlases.inst.range, lmUV);
      const probe = (room ? cubeAlong(this.roomFaces(room, positionWorld), normalWorld) : this.probeCube(positionWorld, normalWorld)).mul(this.uProbeGain);
      m.bakedIrradiance = mix(probe, d.L, on).mul(Math.PI);
      this.debugL.set(m, d.L);
      if (mode === "inst") this.debugUV.set(m, lmUV);
      bakedAO = mix(float(1), d.ao, on);
      m.userData.hpLightmapped = true;
      m.userData.hpSpecOcc = { L: d.L, on, P: probe }; // light pass 22: specular occlusion (ProbeGridLightNode)
    } else if (mode === "floor") {
      const d = room ? this.decode(room.lm.floor, room.data.meta.atlases.floor.range, this.floorUV(room)) : this.decode(this.lm.floor, LIGHTMAP_META.atlases.floor.range, this.floorUV());
      // Floor faces (horizontal, at floor level) take the planar floor map; the other shell faces
      // the shell atlas when the bake has a usable one, else the probes.
      // Geometric normal: inside a material three's normalWorld is the normal-mapped one, and at
      // plank gaps it tips below 0.7, so those fragments lost the floor map (a dotted seam).
      isFloorFrag = select(normalWorldGeometry.y.greaterThan(0.7).and(abs(h).lessThan(0.15)), float(1), float(0));
      const probeN: N = (room ? cubeAlong(this.roomFaces(room, positionWorld), normalWorld) : this.probeCube(positionWorld, normalWorld)).mul(this.uProbeGain);
      let other: N = probeN;
      let otherAO: N = float(1);
      let shL: N = null;
      const uShell = room ? room.uLm.shell : this.uLm.shell;
      if (room || this.shellBaked) {
        const sh = room ? this.decode(room.lm.shell, room.data.meta.atlases.shell.range, uv(1)) : this.decode(this.lm.shell, LIGHTMAP_META.atlases.shell.range, uv(1));
        shL = sh.L;
        other = mix(other, sh.L, uShell);
        otherAO = mix(float(1), sh.ao, uShell);
      }
      const onFloor = isFloorFrag.mul(room ? room.uLm.floor : this.uLm.floor);
      // Light pass 35e (D180 ruling 2): inside the line rect the active state's floor-line atlas
      // (baked with that state's line present) replaces the floor atlas, light and AO, and the
      // line AO is not applied (the bake holds the line's occlusion).
      let fL: N = d.L;
      let fAO: N = d.ao;
      let dbgL: N = d.L;
      let lineOcc: { ao: N; w: N } | null = null;
      if (!room && FLOOR_LINE) {
        const fl = this.floorLineTerm();
        fL = mix(d.L, fl.L, fl.w);
        lineOcc = { ao: fl.ao, w: fl.w };
        fAO = mix(d.ao, fl.ao, fl.w);
        // diagnosis (World.diag floorLineDebug): 1 the floor-line texture's decoded light, 2 its weight x 0.01
        dbgL = select(this.uDiagFloorLine.equal(1), fl.L, select(this.uDiagFloorLine.equal(2), fl.w.mul(0.01), fL));
      } else dbgL = fL;
      // Per-state line AO (lightmap.json lineAO `use`): floor fragments inside the rect take
      // baked irradiance x lineAO and AO grime from min(bakedAO, lineAO); 1 outside. A room has
      // none (its line hardware is in its bake), nor a bake with floor-line atlases.
      const la = room || FLOOR_LINE ? float(1) : this.lineAOTerm().mul(onFloor).add(float(1).sub(onFloor));
      m.bakedIrradiance = mix(other, fL, onFloor).mul(la).mul(Math.PI);
      this.debugL.set(m, mix(other, dbgL, onFloor));
      bakedAO = min(mix(otherAO, fAO, onFloor), la);
      m.userData.hpLightmapped = true;
      // Light pass 22: specular occlusion (ProbeGridLightNode): the floor map (with the line AO) on
      // floor fragments, the shell atlas on the shell's other faces when it is drawn.
      // Light pass 41: the floor-line AO and weight for the floor's fine-scale reflection occlusion (ProbeGridLightNode).
      const line: { ao: N; w: N; on?: N } | undefined = !room && FLOOR_LINE && lineOcc ? { ao: lineOcc.ao, w: lineOcc.w.mul(onFloor), on: onFloor } : undefined;
      m.userData.hpSpecOcc = shL
        ? { L: mix(shL, fL.mul(la), isFloorFrag), on: mix(uShell, room ? room.uLm.floor : this.uLm.floor, isFloorFrag), P: probeN, line }
        : { L: fL.mul(la), on: onFloor, P: probeN, line };
      if (!room && FLOOR_REFL) m.userData.hpFloorRefl = isFloorFrag; // light pass 38
    }
    if (m.userData.hpLightmapped) this.debugAO.set(m, bakedAO);
    m.keyTerm = this.keyTerm(normalWorld);
    if (m.bakedIrradiance) {
      // light pass 40 (BakedMaterial.keyScale): the key takes at most KEY.share of the local bake
      const w709 = vec3(...REC709_W);
      m.keyScale = clamp(dot(m.bakedIrradiance, w709).mul(KEY.share).div(max(dot(m.keyTerm, w709), 1e-9)), 0, 1);
    }
    // Grime model (library.json grimeModel; GRIME_GLSL in library.ts is the same maths).
    const occ = pow(float(1).sub(bakedAO).clamp(0, 1), G.aoGrime.power);
    albedo = albedo.mul(float(1).sub(occ.mul(G.aoGrime.darken)));
    rough = rough.add(occ.mul(G.aoGrime.roughnessAdd));
    // Materials pass 1: the splash top is ragged (splashJitter_m), from the macro texture's R
    // channel across the vertical surface (horizontal position along x + z, height along y).
    const mVert = texture(this.lm.macro, vec2(positionWorld.x.add(positionWorld.z), h).div(G.heightGrime.splashJitterScale_m ?? 1));
    const hSplash = h.add(mVert.r.sub(0.5).mul(G.heightGrime.splashJitter_m ?? 0));
    const splash = float(1).sub(smoothstep(0, G.heightGrime.floorSplash_m, hSplash)).mul(G.heightGrime.floorSplashDarken).mul(float(1).sub(isFloorFrag));
    albedo = mix(albedo, albedo.mul(vec3(0.35, 0.3, 0.25)), splash);
    const isTop = smoothstep(0.65, 0.85, normalWorldGeometry.y).mul(float(1).sub(isFloorFrag));
    const TG = G.topGrime;
    if (TG) {
      // Oil rings and grease on horizontal faces within reach (library.json grimeModel.topGrime).
      const band = smoothstep(TG.from_m - 0.1, TG.from_m, h).mul(float(1).sub(smoothstep(TG.to_m, TG.to_m + 0.2, h)));
      const blot = texture(this.lm.macro, vec2(positionWorld.x, positionWorld.z).div(TG.scale_m)).g;
      albedo = albedo.mul(float(1).sub(isTop.mul(band).mul(blot).mul(TG.darken)));
      // Materials pass 24: the oil film on the same blotches is smoother.
      if (TG.roughnessAdd) rough = rough.add(isTop.mul(band).mul(blot).mul(TG.roughnessAdd));
    }
    const HW = G.handWear;
    if (HW && s.recipe === "paint") {
      // Paint rubbed at hand height (library.json grimeModel.handWear): a sheen, and small patches
      // worn through to dark bare iron.
      const band = smoothstep(HW.from_m[0], HW.from_m[1], h).mul(float(1).sub(smoothstep(HW.to_m[0], HW.to_m[1], h))).mul(float(1).sub(isTop));
      const n = texture(this.lm.macro, vec2(positionWorld.x.add(positionWorld.z), h).div(HW.scale_m)).b;
      const t = macroBThreshold(HW.chipCover);
      const HWE = HW.edge ?? 0.02; // materials pass 3: soft chip rim in noise units (0.02 before)
      // Materials pass 24: a cover of 0 draws no random chip at all (not a threshold at the top of the noise).
      let chip: N = HW.chipCover > 0 ? smoothstep(t + 0.01 - HWE / 2, t + 0.01 + HWE / 2, n).mul(band) : float(0);
      if (HW.boot && HW.boot.chipCover > 0) {
        // Materials pass 3: boot and truck scuffs at the foot (0 to about 1 ft); same noise sample.
        const bBand = float(1).sub(smoothstep(HW.boot.to_m[0], HW.boot.to_m[1], h)).mul(float(1).sub(isTop));
        const tb = macroBThreshold(HW.boot.chipCover);
        chip = max(chip, smoothstep(tb + 0.01 - HWE / 2, tb + 0.01 + HWE / 2, n).mul(bBand));
      }
      albedo = mix(albedo, vec3(...HW.bare), chip);
      rough = rough.add(band.mul(HW.roughnessAdd));
      const HE = HW.edges;
      if (HE) {
        // Materials pass 24 (QA round 13: random chips read as camouflage): wear follows use. The
        // paint goes through to metal on edges and corners (geometric normal change per metre x
        // a bevel radius, as edgeWear) where hands, boots, trucks and boxes reach it: full below
        // the boot band, `hand` up to the top of the hand band, none above; broken along the edge
        // by the same noise sample (low + amp x n). Rubbed metal: lighter, smoother, metallic.
        const curv = length(fwidth(normalWorldGeometry)).div(max(length(fwidth(positionWorld)), 1e-5));
        const edge = smoothstep(HE.edgeFrom, HE.edgeTo, curv.mul(HE.bevelRadius_m));
        const reachHand = float(1).sub(smoothstep(HW.to_m[0], HW.to_m[1], h)).mul(HE.hand);
        const reachBoot = HW.boot ? float(1).sub(smoothstep(HW.boot.to_m[0], HW.boot.to_m[1], h)).mul(HE.boot) : float(0);
        const wearE = edge.mul(max(reachHand, reachBoot)).mul(n.mul(HE.amp).add(HE.low).clamp(0, 1));
        const ET = EDGE?.target.metal ?? [0.5, 0.5, 0.48];
        albedo = mix(albedo, vec3(...(ET as [number, number, number])), wearE.mul(EDGE?.lighten.metal ?? 0.45));
        rough = rough.add(wearE.mul(HE.roughnessAdd));
        metalN = mix(metalN, float(HE.metal), wearE);
      }
    }
    if (r.variation) {
      // Piece-to-piece tone (alias variation): world-space macro B, so neighbouring pieces differ.
      const v = texture(this.lm.macro, vec2(positionWorld.x.add(positionWorld.y.mul(0.7)), positionWorld.z.sub(positionWorld.y.mul(0.4))).div(r.variation.scale_m)).b;
      albedo = albedo.mul(v.sub(0.5).mul(2 * r.variation.amplitude * 2.5).clamp(-r.variation.amplitude, r.variation.amplitude).add(1));
    }
    const SO = s.soiling;
    if (SO) {
      // Bake 18 (D086 item 3): soiling layer of the roof underside (library.json slot soiling):
      // heavier on horizontal faces (deck, ledges, soffits) than on the vertical faces of members.
      const horiz = smoothstep(SO.horizontalFrom, SO.horizontalTo, abs(normalWorldGeometry.y));
      albedo = albedo.mul(vec3(...SO.tint)).mul(mix(float(SO.factorVertical), float(SO.factorHorizontal), horiz));
    }
    if (!SO?.replacesHeightSoot) albedo = mix(albedo, albedo.mul(0.25), smoothstep(G.heightGrime.sootFrom_m, G.heightGrime.sootTo_m, h).mul(G.heightGrime.sootDarken));
    const macro =texture(this.lm.macro, vec2(positionWorld.x, positionWorld.z).div(MACRO.scale_m));
    albedo = albedo.mul(macro.r.mul(2).sub(1).mul(MACRO.amplitude).add(1));
    if (MACRO.large) {
      // Second, larger octave (library.json grimeModel.macro.large): another channel of the same texture.
      const big = texture(this.lm.macro, vec2(positionWorld.x, positionWorld.z).div(MACRO.large.scale_m));
      const ch = [big.r, big.g, big.b, big.a][MACRO.large.channel];
      albedo = albedo.mul(ch.mul(2).sub(1).mul(MACRO.large.amplitude).add(1));
    }
    // Cavity from the packed AO channel on the albedo, 0.5 + 0.5 x ORM.r, as the Blender
    // reference (light_pass.py build_slot_material); not three's aoNode, which took the full
    // ORM.r off all indirect light (6-13 % darker than the reference on the main slots).
    const cavF = orm.r.mul(0.5).add(0.5);
    albedo = albedo.mul(cavF);
    // Materials pass 24: paint slots take their edge wear from grimeModel.handWear.edges (below:
    // within reach, broken along the edge, worn to metal) instead of this term.
    const paintEdges = s.recipe === "paint" && !!G.handWear?.edges;
    if (EDGE && mode === "probe" && !paintEdges && (s.id.startsWith("mat.mach.") || r.name !== s.id)) {
      // Edge wear (library.json grimeModel.edgeWear): the bevel-normal distance of the Blender
      // reference approximated from screen-space derivatives: normal change per metre x the
      // bevel radius. Cavity darkening is left to GTAO (high tier).
      // Geometric normal (the Blender bevel measures the mesh): the normal-mapped normalWorld turned
      // texture grain into "edges" (white stipple on oiled wood and cast iron).
      const curv = length(fwidth(normalWorldGeometry)).div(max(length(fwidth(positionWorld)), 1e-5));
      const edge = smoothstep(EDGE.edgeFrom, EDGE.edgeTo, curv.mul(EDGE.bevelRadius_m));
      const metal = s.recipe === "metal" || s.recipe === "castIron";
      albedo = mix(albedo, vec3(...(metal ? EDGE.target.metal : EDGE.target.other)), edge.mul(metal ? EDGE.lighten.metal : EDGE.lighten.other));
      rough = rough.add(edge.mul(EDGE.edgeRoughnessAdd));
    }
    if (mode === "floor") {
      const mask = room ? texture(room.lm.floorMask, this.floorUV(room)) : texture(this.lm.floorMask, this.floorUV());
      const FM = G.floorMask;
      const p2 = vec2(positionWorld.x, positionWorld.z);
      let oilT: N = mask.r;
      let mf: N | null = null;
      if (FM.film) {
        // General film (materials pass 1), mottled at board-to-yard scale.
        mf = texture(this.lm.macro, p2.div(FM.film.scale_m)).r;
        const film = mf.sub(0.5).mul(2 * FM.film.mottle).add(1).mul(FM.film.base).clamp(0, 1);
        oilT = float(1).sub(float(1).sub(oilT).mul(float(1).sub(film)));
      }
      let stainT: N = float(0); // materials pass 24: the stain patches, where a fresh film stands (soak gloss)
      if (FM.stain) {
        // Irregular stains: two octaves of the macro texture's 'stain patches' channel, denser
        // where the plan mask shows work (oil or litter).
        const sA = texture(this.lm.macro, p2.div(FM.stain.scale_m)).g;
        const sB = texture(this.lm.macro, p2.div(FM.stain.scale_m * 0.37).add(vec2(0.31, 0.17))).g;
        const work = mask.r.add(mask.b).mul(2).clamp(0, 1);
        const st = smoothstep(FM.stain.threshold, FM.stain.threshold + FM.stain.edge, sA.mul(0.6).add(sB.mul(0.4)))
          .mul(mix(float(FM.stain.away), float(FM.stain.near), work)).mul(FM.stain.strength);
        oilT = float(1).sub(float(1).sub(oilT).mul(float(1).sub(st)));
        stainT = st;
      }
      let wearT: N = mask.g;
      let snAlong: N | null = null; // materials pass 24: the strands sample, reused for the soak's edge
      if (FM.strands) {
        // Strands along the direction of travel (plant X): macro B stretched along x.
        // A room's lines run along plant Y (world z): its strands are turned with them.
        const sn = room
          ? texture(this.lm.macro, vec2(positionWorld.z.div(FM.strands.along_m), positionWorld.x.div(FM.strands.across_m))).b
          : texture(this.lm.macro, vec2(positionWorld.x.div(FM.strands.along_m), positionWorld.z.div(FM.strands.across_m))).b;
        wearT = wearT.mul(sn.mul(FM.strands.amp).add(FM.strands.low)).clamp(0, 1);
        snAlong = sn;
      }
      const oil = oilT.mul(isFloorFrag);
      const wear = wearT.mul(isFloorFrag);
      // Materials pass 23: a floor slot may carry its own strengths (slot floorTerms; constants, no cost).
      const oilD = s.floorTerms?.oilDarken ?? FM.oilDarken;
      const wearL = s.floorTerms?.wearLighten ?? FM.wearLighten;
      albedo = mix(albedo, albedo.mul(vec3(0.25, 0.22, 0.2)), oil.mul(oilD));
      albedo = float(1).sub(float(1).sub(albedo).mul(float(1).sub(wear.mul(wearL).mul(vec3(0.55, 0.5, 0.45)))));
      rough = rough.add(oil.mul(FM.oilRoughness)).add(wear.mul(FM.wearRoughness));
      // The litter noise (macro B at litter scale), sampled once here: the soak's edge and the
      // litter specks read the same sample.
      const litN: N | null = FM.litter ? texture(this.lm.macro, p2.div(FM.litter.scale_m)).b : null;
      const SK = s.floorTerms?.soak;
      let soakV: N = float(0); // the soak, for the grit bound in it (litter below)
      if (SK) {
        // Materials pass 24 (library.ts FloorSoak): saturated boards under a paste of oil and fines,
        // ragged along the boards and at chip scale, smoother where a fresh film stands.
        const en = float(0.5).mul(snAlong ?? float(0.5)).add(float(0.5).mul(litN ?? float(0.5)));
        const soak = smoothstep(SK.from, SK.to, oil.add(en.sub(0.5).mul(SK.rag))).mul(isFloorFrag);
        // The board-to-board tone is replaced by the texture's mean (every other factor kept):
        // albedo x mean / (texture x cavity), per channel.
        // Saturated boards are darker than oiled ones by the wet factor (pores filled with oil).
        const flat = albedo.mul(vec3(...SK.flatten.map((c) => c * SK.wet) as [number, number, number])).div(max(albedoTex.mul(cavF), vec3(1e-3)));
        // Light pass 44 (D197, library.ts GrimeFlatten): below the soak a dirt film bound by the oil covers a share
        // 1 - exp(-k oil) of the boards and evens out their tone (texture value -> its mean, no wet factor). The soak's
        // flat above is taken from the albedo before it, so a complete soak gives what it gave before.
        // The correction is bounded by the board palette's tone ratio (grimeFlattenBound): seams and gaps packed with
        // dirt stay dark.
        if (s.floorTerms?.grimeFlatten) {
          const gc = float(1).sub(exp(oil.mul(-grimeFlattenK(SK))));
          const q = grimeFlattenBound(s.params);
          const rF = clamp(vec3(...SK.flatten).div(max(albedoTex.mul(cavF), vec3(1e-3))), vec3(...q.map((v) => 1 / v) as RGB), vec3(...q));
          albedo = mix(albedo, albedo.mul(rF), gc);
        }
        albedo = mix(albedo, flat, soak.mul(SK.cover));
        soakV = soak;
        rough = rough.add(soak.mul(stainT.mul(SK.wetRoughness).add(SK.roughnessAdd)));
      }
      if (FM.dust) {
        // Materials pass 3: dust and swarf film where the plan mask's B (litter density) is high,
        // mottled by the film's macro sample (no extra texture read), bound into the oil where the
        // boards are soaked (1 - oilBind x oil). Mirrored in light_pass.py.
        const D = FM.dust;
        const mott = mf ? mf.sub(0.5).mul(2 * D.mottle).add(1) : float(1);
        const dAmt = mask.b.mul(isFloorFrag).mul(D.strength).mul(mott).mul(float(1).sub(oil.mul(D.oilBind))).clamp(0, 1);
        albedo = mix(albedo, vec3(...D.color), dAmt);
      }
      if (FM.litter) {
        // Chips, turnings, screws, sand where the plan mask's B (litter density) is high: speckle
        // from the macro texture's B channel above a threshold set by the wanted cover.
        const LT = FM.litter;
        const dens = mask.b.mul(isFloorFrag);
        const n = litN!;
        const n2 = texture(this.lm.macro, p2.div(LT.scale_m * 0.53).add(vec2(0.43, 0.71))).r;
        const cover = dens.mul(LT.cover);
        const t = macroBThresholdNode(cover);
        // Materials pass 2 (D057 item 5: hard black pixel specks at R001): the threshold edge is at
        // least LT.edge wide in noise units and never narrower than the noise's own change across
        // the pixel (fwidth), so a speck has a soft rim instead of a texel staircase; once a pixel
        // spans more than fadeFrom_m of floor the specks are below the pixel and the mip-averaged
        // noise no longer resolves them, so speck and halo fade to their expected cover (the tone
        // a sharp image would average to), not to nothing. No extra texture sample.
        const w = max(float(LT.edge ?? 0.015), fwidth(n).mul(1.5));
        const live = smoothstep(0.02, 0.08, dens);
        const fp = length(fwidth(p2));
        const fade = smoothstep(LT.fadeFrom_m ?? 1e3, LT.fadeTo_m ?? 2e3, fp);
        const speck = mix(smoothstep(t.sub(w.mul(0.5)), t.add(w.mul(0.5)), n), cover, fade).mul(live);
        const tH = t.sub(0.07);
        // Expected halo share: texels above the ramp's midpoint t - 0.035 (bQuantileFit inverted).
        const hq = max(float(B_FIT.a).sub(t).add(0.035), 0).div(B_FIT.b);
        const haloMean = min(hq.mul(hq), 1);
        const halo = mix(smoothstep(tH.sub(w.mul(0.5)), t, n), haloMean, fade).mul(dens).mul(LT.gritHalo);
        albedo = albedo.mul(float(1).sub(halo));
        const isSteel = smoothstep(0.47, 0.49, n2);
        // Materials pass 24: grit and chips lying in a soak are coated and bound into the paste
        // (their tone goes to the floor's by soak x dust.oilBind, the dust film's binding); the
        // steel chips keep their low roughness, so they still glint in the specular.
        // Light pass 40: grit is wetted (LT.grit) only on oiled boards; dry (LT.gritDry) at the general film's level.
        const gritC: N = LT.gritDry && LT.gritWetOil
          ? mix(vec3(...LT.gritDry), vec3(...LT.grit), smoothstep(LT.gritWetOil[0], LT.gritWetOil[1], oil))
          : vec3(...LT.grit);
        let chipCol: N = mix(gritC, vec3(...LT.steel), isSteel);
        if (SK && FM.dust) chipCol = mix(chipCol, albedo, soakV.mul(FM.dust.oilBind));
        albedo = mix(albedo, chipCol, speck);
        rough = mix(rough, mix(float(0.9), float(LT.steelRoughness), isSteel), speck);
      }
    }
    m.colorNode = mix(albedo, vec3(1), this.uDebugWhite); // uDebugWhite: test hook (World.lightTest white), 0 in use
    m.roughnessNode = clamp(rough, 0.04, 1);
    m.metalnessNode = metalN;
    m.normalNode = normalMap(texture(t.normal, uvT), vec2(nScale, nScale));
    m.userData.slot = s.id;
    return m;
  }

  // -------------------------------------------------------------- haze

  /** Haze integration steps along the view ray (midpoint rule; the source varies with height). */
  static readonly HAZE_STEPS = 6;

  /**
   * Light pass 35a (D172 item 3): haze source samples taken ALONG the view ray from the coarse SH
   * grid (three fetches each: bands 0 and 1), at fractions (j + 0.5) / K of the ray; the
   * integration steps take the source linearly between them (clamped outside). The single knob of
   * the haze's GPU cost: 0 restores the pass 12 source taken at the lens for every ray.
   */
  static readonly HAZE_SRC_SAMPLES = 2;

  /**
   * Light pass 35a: single-scattering source towards the camera at world point q (vec3 node), from
   * the coarse SH grid's bands 0 and 1 at q, the same model as hazeSourceOfCube (the lens source):
   * sphere-mean radiance c0 = L00 Y0, mean light direction along the band-1 vector Y1 (L11, L1-1,
   * L10) (luminance), asymmetry gs = |band 1| / (3 c0) capped at HAZE_GS_MAX, phase HG(g gs). The
   * cube's band 1 is (3/2) of its odd half-difference, which is Y1 L1m of the SH (A_1 / pi = 2/3),
   * so both give the same source where the cube and the SH agree. Fetches: 2 (fe-haze-cost:
   * texels 7 and 8 of makeSHTexture's packing, precomputed from floats 0 to 11 = L00, L1-1, L10,
   * L11 by packSHHaze; pass 35a fetched texels 0 to 2 and formed them here, about 2 ms more GPU
   * per frame on high, docs/research/fe_haze_cost.md).
   */
  private hazeSourceSH(q: N, view: N, g: number): N {
    const [nx, ny, nz] = PROBES.dims;
    const P = PROBES;
    const u = q.x.div(FT).sub(P.origin_ft.X).div(P.step_ft).add(0.5).div(nx);
    const v = q.z.negate().div(FT).sub(P.origin_ft.Y).div(P.step_ft).add(0.5).div(ny);
    const Z = q.y.div(FT);
    let idx: N = float(0);
    for (let k = 0; k + 1 < nz; k++) idx = idx.add(clamp(Z.sub(P.Z_ft[k]).div(P.Z_ft[k + 1] - P.Z_ft[k]), 0, 1));
    // fe-haze-cost: texels 7 and 8 (packSHHaze) hold Y0 L00 and Y1 x the band-1 luminances.
    const t7 = texture3D(this.probeTex, vec3(u, v, idx.add(7 * nz + 0.5).div(SH_TEXELS * nz))) as N;
    const t8 = texture3D(this.probeTex, vec3(u, v, idx.add(8 * nz + 0.5).div(SH_TEXELS * nz))) as N;
    const w = vec3(...REC709_W);
    const m0 = max(vec3(t7.x, t7.y, t7.z), vec3(0));
    const b = vec3(t7.w, t8.x, t8.y);
    const bl = length(b);
    const gs = min(bl.div(max(dot(m0, w), 1e-6).mul(3)), HAZE_GS_MAX);
    const G = gs.mul(g);
    const cosT = dot(b.div(max(bl, 1e-6)), view);
    const hg = float(1).sub(G.mul(G)).div(pow(max(float(1).add(G.mul(G)).sub(cosT.mul(G).mul(2)), 1e-4), 1.5));
    return m0.mul(hg);
  }

  /**
   * Fog node for scene.fogNode (lit.ts header): single scattering in the height haze of
   * shop_se.json `haze`, integrated along the view ray. Extinction sigma(y) rises from the floor
   * to the roof value (heightFalloff) and stops above top_ft; scattering = singleScatterAlbedo x
   * sigma. Source radiance at height y (light pass 12, haze.source): per probe level k,
   * S_k = c0_k x HG(g gs_k, d_k . view) (hazeSourceOfCube: the probe field's own sphere-mean
   * radiance, mean direction and spread), interpolated over the probe levels (clamped above the
   * top level). Until pass 11 the source was iso + Ld HG(g, keyLight . view) / 4: the same mean
   * level, but the light treated as a collimated beam from the 5-ft key direction (48 deg up) at
   * every height, where the 15-ft probes inside the sawtooth see their light 15 deg above the
   * horizontal. Returned as fog(colour, 1 - T): three blends surface x T + colour x (1 - T), so
   * colour = L_in / (1 - T).
   */
  hazeFogNode(): N {
    const hz = LIGHTING.haze;
    const sFloor = hz.extinction_per_m.floor;
    const sRoof = hz.extinction_per_m.roof;
    const sigma = (y: N): N => {
      const yft = y.div(FT);
      const s = mix(float(sFloor), float(sRoof), smoothstep(hz.heightFalloff.from_ft, hz.heightFalloff.to_ft, yft));
      return select(yft.greaterThan(hz.top_ft), float(0), s.mul(this.uHazeScale));
    };
    const Z = PROBES.Z_ft;
    const level = (u: N[], yft: N): N => {
      // Piecewise-linear over the probe levels, clamped at both ends.
      let v: N = u[0];
      for (let k = 0; k + 1 < Z.length; k++) v = mix(v, u[k + 1], clamp(yft.sub(Z[k]).div(Z[k + 1] - Z[k]), 0, 1));
      return v;
    };
    const n = Lighting.HAZE_STEPS;
    const K = Lighting.HAZE_SRC_SAMPLES;
    const node = Fn((builder: { material?: THREE.Material | null }) => {
      const p = positionWorld;
      const c = cameraPosition;
      const ray = p.sub(c);
      const d = length(ray);
      const view = ray.div(max(d, 1e-4));
      // Light pass 35a: the source sampled along the ray from the coarse SH grid (hazeSourceSH), on
      // shop materials when the grid is SH; a room's materials (userData.hpRoom) keep the source at
      // the lens, which update() takes from the room's grid while the camera is in it.
      const along = K > 0 && this.probeSH && !(builder.material?.userData as { hpRoom?: unknown } | undefined)?.hpRoom;
      const dt = d.div(n);
      let tau: N = float(0);
      // Per step i: scattered fraction towards the camera, w_i = sigma_i albedo dt exp(-(tau_i + half_i)),
      // a scalar; the source multiplies it.
      const wStep: N[] = [];
      for (let i = 0; i < n; i++) {
        const y = c.y.add(ray.y.mul((i + 0.5) / n));
        const sg = sigma(y);
        const half = sg.mul(dt).mul(0.5);
        wStep.push(sg.mul(hz.singleScatterAlbedo).mul(dt).mul(exp(tau.add(half).negate())));
        tau = tau.add(sg.mul(dt));
      }
      // Light pass 39: the coarse grid's source holds only east of HAZE_FAR.gridFrom_ft (the south-east block; west of it
      // the texture clamps to the grid's edge). Rays that reach west of that line take the grid's source only on their
      // part east of it and each region's own source on their part in it (below, in a branch: most rays never get there).
      const far = along && HAZE_FAR.regions.length > 0;
      let Lin: N;
      if (along) {
        // fe-haze-cost: the step source is linear in the K samples A_j with constant weights a_ij
        // (step fraction (i + 0.5) / n against sample fractions (j + 0.5) / K, clamped), so
        // sum_i w_i src_i = sum_j A_j (sum_i a_ij w_i): the per-step sums are scalars, and each
        // sample's three fetches and its phase are taken once, after the loop, one sample live at a
        // time (pass 35a held both vec3 samples live through the loop and mixed them per step:
        // about 2 ms more GPU per frame on high, docs/research/fe_haze_cost.md). Same result.
        const a: number[][] = Array.from({ length: n }, () => new Array<number>(K).fill(0));
        for (let i = 0; i < n; i++) {
          const x = Math.min(Math.max(((i + 0.5) / n) * K - 0.5, 0), K - 1);
          const j0 = Math.min(Math.floor(x), K - 1);
          const f = x - j0;
          if (f > 1e-6 && j0 + 1 < K) {
            a[i][j0] += 1 - f;
            a[i][j0 + 1] += f;
          } else a[i][j0] += 1;
        }
        Lin = vec3(0);
        for (let j = 0; j < K; j++) {
          let Wj: N | null = null;
          for (let i = 0; i < n; i++) if (a[i][j] > 0) Wj = Wj ? Wj.add(wStep[i].mul(a[i][j])) : wStep[i].mul(a[i][j]);
          if (Wj) Lin = Lin.add(this.hazeSourceSH(c.add(ray.mul((j + 0.5) / K)), view, hz.anisotropy_g).mul(Wj));
        }
      } else {
        // Light arriving from d_k travels along -d_k; towards the camera is -view: cos = d_k . view.
        // HG (normalised to 4 pi) with the level's G = g x gs; constant along the ray.
        const S = this.uHazeC0.map((c0, k) => {
          const G = this.uHazeG[k] as N;
          const cosT = dot(this.uHazeDir[k] as N, view);
          const hg = float(1).sub(G.mul(G)).div(pow(max(float(1).add(G.mul(G)).sub(cosT.mul(G).mul(2)), 1e-4), 1.5));
          return (c0 as N).mul(hg);
        });
        Lin = vec3(0);
        for (let i = 0; i < n; i++) {
          const yft = c.y.add(ray.y.mul((i + 0.5) / n)).div(FT);
          Lin = Lin.add(level(S, yft).mul(wStep[i]));
        }
      }
      if (far) {
        // Light pass 39: west of HAZE_FAR.gridFrom_ft (the south-east block's west wall) the coarse grid's texture
        // clamps to its edge. The grid's term keeps only its optical weight east of that line, and each region west of
        // it (Craneway No. 1 under its glazed roof, the west half) adds single scattering over the ray's exact segment in
        // its X slab, at the segment's midpoint: sigma(y_m) albedo length T(s_m) S(y_m), S = c0 HG(g gs, up . view),
        // c0 and bUp interpolated over the probe levels (gs = bUp / (3 c0); the field's mean direction taken as
        // vertical: 0.93-1.0 of the craneway's band-1 moment points up). Optical depths along the ray are taken as
        // uniform (tau s): exact for level rays, and a branch-free, register-light form (frame time, D171).
        const cx = c.x.div(FT);
        // The regions' sum is taken per vertex (a varying; frame time, D171: per fragment it cost 0.7-2 ms on the
        // high tier). It is piecewise linear in the end point, so interpolation across a triangle errs only where the
        // triangle straddles a slab edge. The grid's share east of the line is taken there too, as for a uniform haze.
        const regionSum = (): N => {
          const pv = positionWorld;
          const rv = pv.sub(c);
          const dv = length(rv);
          const vv = rv.div(max(dv, 1e-4));
          let tv: N = float(0);
          for (let i = 0; i < n; i++) tv = tv.add(sigma(c.y.add(rv.y.mul((i + 0.5) / n))));
          const tauV = max(tv.mul(dv.div(n)), 1e-5);
          const rxv = rv.x.div(FT);
          const rxs = select(rxv.lessThan(0), min(rxv, -1e-6), max(rxv, 1e-6));
          const sAtV = (X: number): N => float(X).sub(cx).div(rxs);
          // share of the grid's sum_i w_i east of the line: [0, s_g] when the ray runs west, [s_g, 1] when it runs east
          const eT = exp(tauV.negate());
          const eG = exp(tauV.mul(clamp(sAtV(HAZE_FAR.gridFrom_ft), 0, 1)).negate());
          const wEast = select(rxs.lessThan(0), float(1).sub(eG), eG.sub(eT)).div(float(1).sub(eT));
          const Zl = HAZE_FAR.levels_ft;
          const lv = (vals: N[], zft: N): N => {
            let v: N = vals[0];
            for (let k = 0; k + 1 < Zl.length; k++) v = mix(v, vals[k + 1], clamp(zft.sub(Zl[k]).div(Zl[k + 1] - Zl[k]), 0, 1));
            return v;
          };
          const G0 = float(hz.anisotropy_g);
          let acc: N = float(0);
          for (const rg of HAZE_FAR.regions) {
            const sa = sAtV(rg.X_ft[0]), sb = sAtV(rg.X_ft[1]);
            const lo = clamp(min(sa, sb), 0, 1), hi = clamp(max(sa, sb), 0, 1);
            const sm = lo.add(hi).mul(0.5);
            const ym = c.y.add(rv.y.mul(sm));
            const zft = ym.div(FT);
            const lum = rg.c0.map((v) => REC709_W[0] * v[0] + REC709_W[1] * v[1] + REC709_W[2] * v[2]);
            const c0 = lv(lum.map((l) => float(l)), zft);
            const gsL = rg.bUp.map((b, k) => Math.min(b / Math.max(3 * lum[k], 1e-6), HAZE_GS_MAX));
            const G = lv(gsL.map((g) => float(g)), zft).mul(G0);
            const hg = float(1).sub(G.mul(G)).div(pow(max(float(1).add(G.mul(G)).sub(vv.y.mul(G).mul(2)), 1e-4), 1.5));
            const amt = sigma(ym).mul(hz.singleScatterAlbedo).mul(max(hi.sub(lo), 0).mul(dv)).mul(exp(tauV.mul(sm).negate()));
            acc = acc.add(c0.mul(hg.mul(amt)));
          }
          return vec2(acc, wEast);
        };
        // Zero unless the ray reaches west of the line, which needs the vertex or the camera west of it: the branch is
        // coherent per object, so the vertices of everything east of the line (nearly all of the scene from the south-
        // east block) skip the sum.
        const gated = Fn(() => {
          const acc = vec2(0, 1).toVar();
          If(min(positionWorld.x, c.x).div(FT).lessThan(HAZE_FAR.gridFrom_ft), () => {
            acc.assign(regionSum());
          });
          return acc;
        })();
        // One vec2 varying (frame time, D171): the regions' luminance and the grid's share east of the line; the
        // regions' colour is the mean of their tints at 5 ft (HAZE_FAR_TINT).
        const vf = vertexStage(gated);
        Lin = Lin.mul(vf.y).add(vec3(...HAZE_FAR_TINT).mul(vf.x));
      }
      const T = exp(tau.negate());
      const f = float(1).sub(T);
      return vec4(Lin.mul(vec3(...hz.color_linear)).div(max(f, 1e-5)), f);
    })();
    return fog(node.rgb, node.a);
  }

  /** Per-state line AO factor at the fragment (1 outside the lineAO rect or without data). */
  lineAOTerm(): N {
    const la = LINE_AO;
    if (!la) return float(1);
    const X = positionWorld.x.div(FT);
    const Y = positionWorld.z.negate().div(FT);
    const inside = X.greaterThan(la.rect_ft.X[0]).and(X.lessThan(la.rect_ft.X[1])).and(Y.greaterThan(la.rect_ft.Y[0])).and(Y.lessThan(la.rect_ft.Y[1]));
    // Rows north-up decoded with a vertical flip: texture v = (Y - Y0) / H.
    const st = vec2(positionWorld.x.mul(la.uv.ax).add(la.uv.cx), positionWorld.z.mul(la.uv.az).add(la.uv.cz));
    // One bound texture whose image is the active state's (the floor material is at the
    // 16-sampled-texture limit of WebGPU's default device; two bindings went over it).
    const v = mix(float(1), texture(this.lm.lineAOActive, st).r, this.uLineAO);
    return select(inside, v, float(1));
  }

  /**
   * Light pass 35e: the active state's floor-line atlas at the fragment: weight (1 inside the rect once
   * the atlas is bound, else 0), decoded light and AO. Shares the line AO's binding (lineAOActive).
   */
  floorLineTerm(): { w: N; L: N; ao: N } {
    const fl = FLOOR_LINE!;
    const X = positionWorld.x.div(FT);
    const Y = positionWorld.z.negate().div(FT);
    const inside = X.greaterThan(fl.rect_ft.X[0]).and(X.lessThan(fl.rect_ft.X[1])).and(Y.greaterThan(fl.rect_ft.Y[0])).and(Y.lessThan(fl.rect_ft.Y[1]));
    const st = vec2(positionWorld.x.mul(fl.uv.ax).add(fl.uv.cx), positionWorld.z.mul(fl.uv.az).add(fl.uv.cz));
    const t = texture(this.lm.lineAOActive, st);
    // fades in from the rect edge over edgeBlend_ft (shop_se.json): the bake with the line meets the floor atlas there
    const edge = min(min(X.sub(fl.rect_ft.X[0]), X.sub(fl.rect_ft.X[1]).negate()), min(Y.sub(fl.rect_ft.Y[0]), Y.sub(fl.rect_ft.Y[1]).negate()));
    const fade = fl.edgeBlend_ft > 0 ? edge.div(fl.edgeBlend_ft).clamp(0, 1) : float(1);
    return { w: select(inside, fade.mul(this.uFloorLine), float(0)), L: pow(t.rgb, vec3(2.2)).mul(this.uFloorLineRange), ao: t.a };
  }

  /**
   * Light pass 42 (diagnosis): the active floor-line atlas's AO (alpha) at world point q (its plan position; 1 outside
   * the rect). A coverage proxy of the line hardware above q: the same texture as floorLineTerm (one binding).
   */
  floorLineAOAt(q: N): N {
    const fl = FLOOR_LINE!;
    const X = q.x.div(FT);
    const Y = q.z.negate().div(FT);
    const inside = X.greaterThan(fl.rect_ft.X[0]).and(X.lessThan(fl.rect_ft.X[1])).and(Y.greaterThan(fl.rect_ft.Y[0])).and(Y.lessThan(fl.rect_ft.Y[1]));
    const st = vec2(q.x.mul(fl.uv.ax).add(fl.uv.cx), q.z.mul(fl.uv.az).add(fl.uv.cz));
    return select(inside, texture(this.lm.lineAOActive, st).a, float(1));
  }

  /** Active state for the per-state line AO, floor-line atlas and line probes. */
  setLineState(state: "A" | "B"): void {
    this.lineState = state;
    this.applyLineAO();
    this.applyFloorLine();
    this.applyLineProbes();
    this.applyFloorRefl();
  }

  /**
   * Light pass 38: writes the active state's floor reflection table into its own texture (floorReflTexture;
   * a Data3DTexture) and fetches the file (one or two states, 166 kB each) once the full lightmaps are requested (after the
   * first view, loadLightmaps); off in the baked-only test view.
   */
  private applyFloorRefl(): void {
    const fr = FLOOR_REFL;
    if (!fr || !this.probeSH) return;
    // light pass 46: a table built from other inputs than the shipped ones stays off (verifyFloorRefl)
    if (!this.floorReflCheck?.ok) {
      this.uFloorRefl.value = 0;
      return;
    }
    if (this.debugBakedOnly) {
      this.uFloorRefl.value = 0;
      return;
    }
    const data = this.floorReflData;
    if (!data) {
      this.uFloorRefl.value = 0;
      if (this.floorReflFetch || !this.floorReflAllowed) return;
      this.floorReflFetch = true;
      const u = urlOf(fr.file);
      if (!u) {
        this.errors.push(`floor reflection table ${fr.file} not shipped`);
        return;
      }
      // requested only with the full atlases (after the first view); counted in pendingTextures like them, so tests
      // that wait for the textures see the table in place
      pendingTextures.n++;
      fetch(u)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${fr.file}: HTTP ${r.status}`))))
        .then((buf) => {
          if (buf.byteLength !== fr.bytes) throw new Error(`${fr.file}: ${buf.byteLength} bytes, record ${fr.bytes}`);
          this.floorReflData = new Uint16Array(buf);
          this.applyFloorRefl();
        })
        .catch((e: Error) => this.errors.push(`floor reflection table: ${e.message}`))
        .finally(() => pendingTextures.n--);
      return;
    }
    const st = this.lineState;
    if (this.floorReflState !== st) {
      const [nx, ny] = PROBES.dims;
      const si = Math.max(0, fr.states.indexOf(st));
      const naz = fr.azimuths;
      const tex = this.floorReflTexture();
      const out = (tex.image as { data: Uint16Array }).data;
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++)
          for (let k = 0; k < naz; k++)
            for (let ri = 0; ri < 2; ri++) {
              const src = ((((si * ny + j) * nx + i) * naz + k) * 2 + ri) * 4;
              const o = (((k * 2 + ri) * ny + j) * nx + i) * 4;
              for (let c = 0; c < 4; c++) out[o + c] = data[src + c];
            }
      tex.needsUpdate = true;
      this.floorReflState = st;
    }
    this.uFloorRefl.value = 1;
  }

  /**
   * Light pass 38: the floor reflection table's correction at a floor fragment, radiance (E/pi units, the probe gain
   * applied): azimuth of the reflected direction (linear between the table's azimuths), roughness (linear between its
   * two), N.V (= R.y on a horizontal floor; linear between the four nodes, faded out over N.V FR_FADE (0.15 to 0.3): the L2 error is a grazing-angle error, and above it the table overshot the near floor of R001 in the measurements), the
   * coarse grid's bilinear weights in plan (hardware filter, level 0). Coloured by the probe's L00 chroma.
   */
  private floorReflTexture(): THREE.Data3DTexture {
    if (!this.floorReflTex) {
      const [nx, ny] = PROBES.dims;
      const d = FLOOR_REFL!.azimuths * 2;
      const t = new THREE.Data3DTexture(new Uint16Array(nx * ny * d * 4), nx, ny, d);
      t.type = THREE.HalfFloatType;
      t.format = THREE.RGBAFormat;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
      this.floorReflTex = t;
    }
    return this.floorReflTex;
  }

  floorReflTerm(pos: N, R: N, rough: N, sh: N[], on: N, open: N | null = null): N {
    // Light pass 38 (cost cut): a real branch. Floor fragments outside the table's N.V range (most of the near floor on
    // screen) and every non-floor fragment skip the 4 fetches; the fetches use an explicit level (no derivatives in
    // non-uniform control flow; probeTex has no mips).
    return Fn(() => {
      const out = vec3(0).toVar();
      const Rn0 = R.normalize();
      // light pass 44: with an openness (1 open floor, 0 under the line) the table fades out between FR_FADE and FR_FADE_OPEN
      const hi: N = open ? mix(float(FR_FADE[1]), float(FR_FADE_OPEN[1]), open) : float(FR_FADE[1]);
      If(on.greaterThan(0.5).and(Rn0.y.lessThan(hi)).and(this.uFloorRefl.greaterThan(0.5)), () => {
        out.assign(this.floorReflEval(pos, Rn0, rough, sh, open));
      });
      return out;
    })();
  }

  private floorReflEval(pos: N, Rn: N, rough: N, sh: N[], open: N | null = null): N {
    const fr = FLOOR_REFL!;
    const [nx, ny] = PROBES.dims;
    const g = PROBES;
    const D = fr.azimuths * 2;
    const tex = this.floorReflTexture();
    const u = pos.x.div(FT).sub(g.origin_ft.X).div(g.step_ft).add(0.5).div(nx);
    const v = pos.z.negate().div(FT).sub(g.origin_ft.Y).div(g.step_ft).add(0.5).div(ny);
    const naz = fr.azimuths;
    const a = fract(atan(Rn.z, Rn.x).div(2 * Math.PI)).mul(naz);
    const k0 = floor(a);
    const t = a.sub(k0);
    const k1 = mod(k0.add(1), naz);
    const [r0, r1] = fr.roughness;
    const wr = clamp(rough.sub(r0).div(r1 - r0), 0, 1);
    // roughness r0 and r1 of one azimuth are adjacent depth layers: the hardware's linear filter across depth does the
    // roughness interpolation, one fetch per azimuth (2 instead of 4)
    const at = (k: N): N => (texture3D as N)(tex, vec3(u, v, k.mul(2).add(wr).add(0.5).div(D))).level(0);
    const T = mix(at(k0), at(k1), t);
    const [n0, n1, n2, n3] = fr.nv;
    const x = clamp(Rn.y, 0, 1);
    const up = (lo: number, hi: number): N => clamp(x.sub(lo).div(hi - lo), 0, 1);
    const dn = (lo: number, hi: number): N => clamp(float(hi).sub(x).div(hi - lo), 0, 1);
    const w: N = vec4(dn(n0, n1), min(up(n0, n1), dn(n1, n2)), min(up(n1, n2), dn(n2, n3)), up(n2, n3));
    const fade: N = open ? mix(smoothstep(FR_FADE[0], FR_FADE[1], x), smoothstep(FR_FADE_OPEN[0], FR_FADE_OPEN[1], x), open) : smoothstep(FR_FADE[0], FR_FADE[1], x);
    const d: N = dot(T as N, w).mul(float(1).sub(fade));
    const c0 = sh[0];
    const chroma = c0.div(max(dot(c0, vec3(...REC709_W)), 1e-6));
    return chroma.mul(d).mul(this.uProbeGain).mul(this.uDiagFloorRefl);
  }

  /**
   * Light pass 35e: binds the active state's best arrived floor-line atlas and fetches what is missing
   * (floorLine.ts floorLinePlan: the active state's low file first; once the full set streams its full
   * file and the other states' low files). Off in the baked-preview configuration, as the line AO.
   */
  private applyFloorLine(): void {
    if (!FLOOR_LINE) return;
    if (!this.bakeUsable) {
      this.uFloorLine.value = 0; // fetched with the other atlases once the bake check accepts the bake (loadLightmaps)
      this.floorLineBound = null;
      return;
    }
    const have: FloorLineHave = {};
    for (const [st, t] of Object.entries(this.floorLineTex)) {
      const r = (x?: THREE.Texture) => (x ? ((((x.image as ImageBitmap | undefined)?.width ?? 0) > 0 ? "ready" : "requested") as "ready" | "requested") : undefined);
      have[st] = { low: r(t.low), full: r(t.full) };
    }
    const plan = floorLinePlan({ state: this.lineState, states: Object.keys(FLOOR_LINE.states), have, want: this.floorLineWant, lowOnly: this.lowLightmapsOnly, bakedOnly: this.debugBakedOnly });
    for (const f of plan.fetch) {
      const rec = FLOOR_LINE.states[f.state];
      const file = f.stage === "low" ? (rec.fileLow ?? rec.file) : rec.file;
      const u = lightUrls(file);
      if (!u.length) {
        this.errors.push(`floor-line atlas ${file} not shipped`);
        continue;
      }
      (this.floorLineTex[f.state] ??= {})[f.stage] = loadBitmapTexture(u, { srgb: false, flip: true, scale: f.stage === "low" ? 1 : this.lmScale, mipmaps: true, repeat: false }, (m) => this.errors.push(m), undefined, () => this.applyFloorLine());
    }
    const src = plan.bind ? this.floorLineTex[this.lineState]?.[plan.bind] : undefined;
    if (!src) {
      this.uFloorLine.value = 0;
      this.floorLineBound = null;
      return;
    }
    const t = this.lm.lineAOActive;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    bindSharedImage(t, src.image as ImageBitmap); // disposes the GPU texture on a size change (low -> full)
    const rec = FLOOR_LINE.states[this.lineState];
    this.uFloorLineRange.value = rec.range;
    this.uFloorLine.value = 1;
    this.floorLineBound = { state: this.lineState, stage: plan.bind!, file: plan.bind === "low" ? (rec.fileLow ?? rec.file) : rec.file };
  }

  /**
   * Line probes of the active state (bake 17): fetched when a state first becomes active (158 kB;
   * the other state's file is not fetched ahead, so the first view carries one), decoded and
   * packed; until they have arrived the coarse grid lights the line.
   */
  private applyLineProbes(): void {
    const tex = this.lineProbeTex;
    if (!tex || !LINE_PROBES) return;
    const st = this.lineState;
    const have = this.lineProbeData[st];
    if (have) {
      if ((tex.image as { data: Uint16Array }).data !== have) {
        (tex.image as { data: Uint16Array }).data = have;
        tex.needsUpdate = true;
      }
      this.uLineProbes.value = 1;
      return;
    }
    this.uLineProbes.value = 0;
    this.fetchLineProbes(st);
  }

  private fetchLineProbes(st: "A" | "B"): void {
    if (this.lineProbeFetch.has(st) || !LINE_PROBES) return;
    this.lineProbeFetch.add(st);
    const rec = LINE_PROBES[st];
    const u = urlOf(rec.file);
    if (!u) {
      this.errors.push(`line probes ${rec.file} not shipped`);
      return;
    }
    pendingTextures.n++;
    fetch(u)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${rec.file}: HTTP ${r.status}`))))
      .then((buf) => {
        const g = decodeLineProbes(rec, buf);
        this.lineProbeData[st] = packFaces(g.dims, g.data, (v) => THREE.DataUtils.toHalfFloat(v));
        this.applyLineProbes();
      })
      .catch((e: Error) => this.errors.push(`line probes ${rec.file}: ${e.message}`))
      .finally(() => pendingTextures.n--);
  }

  /** Test: the Blender baked-preview configuration (lamps, key, flash and the line AO off). */
  setDebugBakedOnly(on: boolean): void {
    this.debugBakedOnly = on;
    this.applyLineAO();
    this.applyFloorLine();
    this.applyFloorRefl();
  }

  private applyLineAO(): void {
    if (this.debugBakedOnly) {
      this.uLineAO.value = 0;
      return;
    }
    const src = this.lm.lineAO[this.lineState];
    const img = src?.image as ImageBitmap | undefined;
    const t = this.lm.lineAOActive;
    if (!src || !img || !(img.width > 0)) {
      this.uLineAO.value = 0;
      return;
    }
    if (t.image !== img) {
      t.image = img;
      t.needsUpdate = true;
    }
    this.uLineAO.value = 1;
  }

  // -------------------------------------------------------------- per frame

  /** Camera position of the last update() (world.ts reads it for the incident meter). */
  readonly tmpV = new THREE.Vector3();

  /** Probe cube at a world point (CPU), for the haze colour, the flash and the exposure prior. */
  cubeAt(p: THREE.Vector3): AmbientCube {
    // light-johnr: while the camera is in a room, its grid (clamped at the grid's edges).
    const room = this.camRoom;
    if (room?.grid) return sampleLineProbes(room.grid, [p.x, p.y, p.z]);
    return sampleAmbientCube(PROBES, [p.x, p.y, p.z]);
  }

  /**
   * Light pass 22: incident-light meter at a world point (photo1914.params.json colourPreview):
   * Watkins's actinometer (S336 pp.45-46) held there facing the source = the E/pi (Rec. 709
   * luminance) of the brightest of the six faces of the coarse probe cube; outside the grid's
   * plan box or above the shop's ridge it blends to the open overcast sky facing up.
   */
  meterAt(p: THREE.Vector3): number {
    // light-johnr: inside a room's box the room's grid; above the room's building the open sky.
    const room = this.roomAt(p);
    if (room?.grid) {
      let mr = 0;
      for (const f of sampleLineProbes(room.grid, [p.x, p.y, p.z])) mr = Math.max(mr, f[0] * REC709_W[0] + f[1] * REC709_W[1] + f[2] * REC709_W[2]);
      return mr + (SKY_UP_LUM - mr) * roomSkyWeight(room.data.spec, p.y / FT);
    }
    const c = sampleAmbientCube(PROBES, [p.x, p.y, p.z]);
    let m = 0;
    for (const f of c) m = Math.max(m, f[0] * REC709_W[0] + f[1] * REC709_W[1] + f[2] * REC709_W[2]);
    const X = p.x / FT, Y = -p.z / FT, Z = p.y / FT;
    const [nx, ny] = PROBES.dims;
    const x0 = PROBES.origin_ft.X, y0 = PROBES.origin_ft.Y;
    const out = Math.max(x0 - X, X - (x0 + (nx - 1) * PROBES.step_ft), y0 - Y, Y - (y0 + (ny - 1) * PROBES.step_ft), 0);
    const w = Math.max(Math.min(out / METER.outsideBlend_ft, 1), Math.min(Math.max((Z - SHOP_RIDGE_FT) / METER.aboveRidgeBlend_ft, 0), 1));
    return m + (SKY_UP_LUM - m) * w;
  }

  /** John R materials pass: the shop grid's adaptation anchor (adaptLimit.ts), computed once at construction. */
  private shopAnchor = -1;

  /**
   * The adaptation anchor of a light set: the rangeLimit percentile of the brightest-face meter
   * (no open-sky blend) at standing eye height (eyeHeight.ts EYE_HEIGHT) over the set's probe grid
   * (adaptLimit.ts). The shop's at construction, a room's when its grid arrives (addRoom).
   */
  static anchorOf(g: ProbeGrid | LineProbeGrid): number {
    const lum = (c: AmbientCube) => {
      let m = 0;
      for (const f of c) m = Math.max(m, f[0] * REC709_W[0] + f[1] * REC709_W[1] + f[2] * REC709_W[2]);
      return m;
    };
    const [nx, ny] = g.dims;
    const X: [number, number] = [g.origin_ft.X, g.origin_ft.X + (nx - 1) * g.step_ft];
    const Y: [number, number] = [g.origin_ft.Y, g.origin_ft.Y + (ny - 1) * g.step_ft];
    const sample = "schema" in g
      ? (x: number, y: number, z: number) => lum(sampleAmbientCube(g, [x * FT, z * FT, -y * FT]))
      : (x: number, y: number, z: number) => lum(sampleLineProbes(g, [x * FT, z * FT, -y * FT]));
    return meterAnchor(sample, X, Y, EYE_HEIGHT / FT, COLOUR_ADAPT_LIMIT.anchorPercentile, g.step_ft);
  }

  /** The adaptation anchor of the light set holding p (a loaded room's, else the shop's); 0 = no limit yet. */
  adaptAnchorAt(p: THREE.Vector3): number {
    const room = this.roomAt(p);
    if (room) return room.anchor;
    if (this.shopAnchor < 0) this.shopAnchor = Lighting.anchorOf(PROBES);
    return this.shopAnchor;
  }

  /**
   * John R materials pass (D112 ruling 3): the meter reading the colour exposure uses at p:
   * meterAt(p), never below the light set's anchor / rangeLimit.maxRatio (photo1914.params.json
   * colourPreview.adaptation.rangeLimit). meterAt stays the raw reading (diagnosis).
   */
  exposureMeterAt(p: THREE.Vector3): number {
    return limitedMeter(this.meterAt(p), this.adaptAnchorAt(p));
  }

  update(camera: THREE.Camera): void {
    const cp = this.tmpV.setFromMatrixPosition(camera.matrixWorld);
    this.camRoom = this.rooms.length ? this.roomAt(cp) : null;
    // John R materials pass: the key's PCF radius of the room holding the camera (its file's
    // keyLight.tiers), else the shop's (setTier). A uniform: no recompile, no new fetch.
    const kt = KEY.tiers[this.tier];
    if (kt?.pcfRadius_px !== undefined) this.key.shadow.radius = this.camRoom?.data.spec.keyPcfRadius_px?.[this.tier] ?? kt.pcfRadius_px;
    this.updateHaze(cp);
    // Lamp lights at the nearest lamps (flux power_rel, isotropic: I = Phi / 4 pi).
    if (this.lampLights.length && this.lampPositions.length) {
      const near = this.lampPositions
        .map((p) => [p, p.distanceToSquared(cp)] as const)
        .sort((a, b) => a[1] - b[1])
        .slice(0, Lighting.lampCount(this.tier));
      const I = LIGHTING.lamps.on && !this.debugBakedOnly ? LIGHTING.lamps.power_rel / (4 * Math.PI) : 0;
      this.lampLights.forEach((l, i) => {
        const n = near[i];
        if (n) l.position.copy(n[0]);
        l.intensity = n ? I : 0;
      });
    }
    if (this.key.visible && !this.debugBakedOnly) this.updateKey(camera, cp);
    else {
      shadowRegion.on = false;
      this.uKeyE.value.setRGB(0, 0, 0);
      this.key.intensity = 0;
    }
  }

  private readonly keyL = new THREE.Vector3();
  private readonly keyT = new THREE.Vector3();
  private readonly keyFwd = new THREE.Vector3();

  /** Direction towards the key light (world, unit): shop_se.json keyLight (litConstants.ts). */
  keyDirectionAt(_p: THREE.Vector3, out: THREE.Vector3): string {
    if (this.camRoom) {
      out.copy(this.camRoom.keyDir);
      return `${this.camRoom.data.id} probes (bake keyLight)`;
    }
    out.set(...KEY.dirWorld).normalize();
    return "shop_se.json keyLight";
  }

  /**
   * Haze source per probe level at the camera's plan position (hazeSourceOfCube): sphere-mean
   * radiance, mean light direction and g x the field's asymmetry.
   */
  private updateHaze(cp: THREE.Vector3): void {
    const Z = PROBES.Z_ft;
    const g = LIGHTING.haze.anisotropy_g;
    for (let k = 0; k < Z.length && k < this.uHazeC0.length; k++) {
      const s = hazeSourceOfCube(this.camRoom?.grid ? sampleLineProbes(this.camRoom.grid, [cp.x, Z[k] * FT, cp.z]) : sampleAmbientCube(PROBES, [cp.x, Z[k] * FT, cp.z]));
      this.uHazeC0[k].value.setRGB(s.c0[0], s.c0[1], s.c0[2], THREE.LinearSRGBColorSpace);
      this.uHazeDir[k].value.set(s.dir[0], s.dir[1], s.dir[2]);
      this.uHazeG[k].value = g * s.gs;
    }
  }

  /**
   * Key light over the near field: its box centred a little ahead of the camera on the floor,
   * snapped to shadow texels; its irradiance = share x pi x the probe cube towards the light at
   * that point (the same light the probes carry, moved into one direction).
   */
  private updateKey(camera: THREE.Camera, cp: THREE.Vector3): void {
    const half = this.keyHalfM;
    const fwd = this.keyFwd.set(0, 0, -1).transformDirection(camera.matrixWorld).setY(0);
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    const texel = (2 * half) / this.key.shadow.mapSize.x;
    const t = this.keyT.copy(cp).addScaledVector(fwd, half * 0.55).setY(0);
    t.x = Math.round(t.x / texel) * texel;
    t.z = Math.round(t.z / texel) * texel;
    this.keySource = this.keyDirectionAt(this.tmpV2.copy(t).setY(1), this.keyL);
    const share = KEY.share;
    const cube = this.cubeAt(this.tmpV2.copy(t).setY(1));
    const L = this.keyL;
    const w = [L.x > 0 ? 0 : 1, L.y > 0 ? 2 : 3, L.z > 0 ? 4 : 5];
    const c = [0, 1, 2].map((ch) => cube[w[0]][ch] * L.x * L.x + cube[w[1]][ch] * L.y * L.y + cube[w[2]][ch] * L.z * L.z);
    const k = share * Math.PI * this.uProbeGain.value;
    this.uKeyE.value.setRGB(c[0] * k, c[1] * k, c[2] * k, THREE.LinearSRGBColorSpace);
    this.uKeyDir.value.copy(L);
    this.key.color.copy(this.uKeyE.value);
    this.key.intensity = 1;
    this.key.target.position.copy(t);
    this.key.position.copy(t).addScaledVector(L, 30);
    // Casters that can reach the map: inside the box (half-diagonal) or up to KEY_CASTER_TOP_M
    // tall just outside it, whose shadow falls in along the light's horizontal direction.
    const reach = (KEY_CASTER_TOP_M * Math.hypot(L.x, L.z)) / Math.max(L.y, 0.2);
    Object.assign(shadowRegion, { x: t.x, z: t.z, r: half * Math.SQRT2 + reach, on: true });
    this.key.target.updateMatrixWorld();
    this.key.updateMatrixWorld();
  }

  private readonly tmpV2 = new THREE.Vector3();

  /**
   * Photographer's flash (shop_se.json flash): strength s lights a surface facing the camera
   * 3 m away with s x eDay, eDay = pi x the mean luminance of the four horizontal probe faces at
   * the camera. Point source at the camera plus offset_m, inverse-square falloff (decay 2, no
   * cutoff): at 1.5 m a subject gets four times the 3 m value, as in the photographs where the
   * near men are several times brighter than those 6-8 m off. Strength: `matched` (a matched
   * render) takes that photograph's strength (bake 16: rule.charge if perCamera.flash, else 0); otherwise, in the 1914 photo mode, the
   * visitor's toggle (photoFlash, default flash.photoMode.default) gives the matched camera's
   * strength or flash.photoMode.strength; never in the colour view. Position and lower cutoff
   * come from the one shared pan geometry (shop_se.json flash.pan, light pass 10, D043 item 1);
   * a null cutoff is the plain point source described above.
   */
  setFlash(o: { matched: string | null; photo: boolean; view: string | null }, camera: THREE.Camera): number {
    let s = 0;
    if (this.debugBakedOnly) s = 0;
    else if (o.matched) s = FLASH.perCamera[o.matched] ?? FLASH.defaultStrength;
    else if (o.photo && this.photoFlash) s = o.view ? FLASH.perCamera[o.view] ?? FLASH.photoModeStrengthFor(this.lineState) : FLASH.photoModeStrengthFor(this.lineState);
    // light-season54 (D236 r1): the dose rule's k follows the date of the view: a dated plate its own
    // (shop_se.json flash.rule.season54.perCamera), every other view its plant state's (A Sept 1913, B April 1914).
    const doseK = FLASH.doseKFor(o.matched ?? o.view, this.lineState);
    // Diagnosis (World.diag flashCharge, archived archive/plate_fits/tools/flash_fit.ts, D223): an absolute charge, so a camera whose strength is 0 can be scanned.
    if (o.matched && !this.debugBakedOnly && this.diagFlash.charge != null) s = this.diagFlash.charge;
    const pan = FLASH.pan;
    // diag cutoff: null = shop_se.json, negative = no cutoff (plain point source)
    const dc = this.diagFlash.cutoff ?? null;
    const cutoff = dc === null ? pan.cutoff_deg ?? null : dc < 0 ? null : dc;
    const shadowed = cutoff === null && this.flashShadowOn && !this.diagFlash.noShadow;
    const L = cutoff !== null ? this.flashSpot : shadowed ? this.flashShadow : this.flash;
    for (const o2 of [this.flash, this.flashSpot, this.flashShadow]) {
      if (o2 === L) continue;
      o2.visible = false;
      o2.intensity = 0;
    }
    L.visible = s > 0;
    if (s <= 0) {
      L.intensity = 0;
      this.flashSubjectE = 0;
      return 0;
    }
    camera.updateMatrixWorld();
    const cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const cube = this.cubeAt(cp);
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const eDay = (Math.PI * (lum(cube[0]) + lum(cube[1]) + lum(cube[4]) + lum(cube[5]))) / 4;
    const off = FLASH.offset_m;
    // Light pass 18 (D092 item 2): pan.height_m is the flash's height above the floor (world y = 0),
    // the sourced rule; up_m (above the lens) is used only without it or under the diagnosis override.
    const height = this.diagFlash.height ?? (this.diagFlash.up == null ? pan.height_m ?? null : null);
    const up = this.diagFlash.up ?? (height != null ? height - cp.y : pan.up_m ?? off[2]);
    const view = o.matched ?? o.view;
    const side = this.diagFlash.side ?? (view ? FLASH.perCameraSide[view] : undefined) ?? pan.side_m ?? 0;
    const fore = this.diagFlash.fore ?? pan.fore_m ?? 0;
    this.flashSubjectM = (view ? FLASH.perCameraSubject[view] : undefined) ?? null;
    // camera axes: right (local +x) and horizontal forward (local -z projected on the floor plane)
    const e = camera.matrixWorld.elements;
    const right = new THREE.Vector3(e[0], 0, e[2]).normalize();
    const fwd = new THREE.Vector3(-e[8], 0, -e[10]).normalize();
    L.position.set(cp.x + off[0] + right.x * side + fwd.x * fore, cp.y + up, cp.z - off[1] + right.z * side + fwd.z * fore);
    // fe-flash-clear (D178): a photographer cannot hold the pan inside a pipe. When the static scene
    // comes nearer the nominal lamp than flash_lamp.json rule.clearance_m, the lamp moves to the
    // nearest clear position inside the rule's own ranges (flashClear.ts header). diag flashNoClear
    // keeps the nominal (diagnosis only).
    if (FLASH_CLEAR && this.flashClearRoots.length && !this.diagFlash.noClear) {
      const frame: LampFrame = { cp, right, fwd, off: new THREE.Vector3(off[0], 0, -off[1]) };
      // Recomputed (about 1 to 3 ms) when the camera crosses a 5 cm cell while moving, and once more,
      // exactly, on the first frame it stands still at a pose not yet computed; a matched render's
      // still camera therefore always gets the exact placement for its pose.
      const sig = this.flashClearSignature();
      const q5 = (v: number) => Math.round(v / 0.05);
      const exactKey = `${L.position.x.toFixed(4)},${L.position.y.toFixed(4)},${L.position.z.toFixed(4)},${right.x.toFixed(4)},${right.z.toFixed(4)},${side},${fore},${up}|${sig}`;
      const coarseKey = `${q5(L.position.x)},${q5(L.position.y)},${q5(L.position.z)},${right.x.toFixed(2)},${right.z.toFixed(2)},${side},${fore}|${sig}`;
      const still = exactKey === this.flashPrevKey;
      this.flashPrevKey = exactKey;
      if (!this.flashLamp || (still ? exactKey !== this.flashLampKey : coarseKey !== this.flashLampCoarse)) {
        const t0 = performance.now();
        const R = FLASH_CLEAR, M = Math.max(R.clearance_m, Lighting.FLASH_CLEAR_REPORT_M);
        const sg = Math.sign(side) || 1;
        const box = new THREE.Box3();
        const q = new THREE.Vector3();
        for (const sd of side === 0 ? [-R.side_m[1], R.side_m[1], 0] : [side, sg * R.side_m[0], sg * R.side_m[1]])
          for (const fo of [fore, R.fore_m[0], R.fore_m[1]])
            for (const u of [up, Math.min(up, R.heightMin_m - cp.y)]) box.expandByPoint(lampPoint(frame, { side: sd, fore: fo, up: u }, q));
        box.expandByScalar(M);
        const tris: TriSet = gatherTriangles(this.flashClearRoots, box);
        const res = placeLamp(frame, { side, fore, up }, R, (p) => tris.nearest(p));
        this.flashLamp = { ...res, world: [0, 0, 0], nominalWorld: [0, 0, 0], triangles: tris.count, ms: performance.now() - t0 };
        this.flashLampKey = exactKey;
        this.flashLampCoarse = coarseKey;
      }
      this.flashLamp.nominalWorld = [L.position.x, L.position.y, L.position.z];
      const w = lampPoint(frame, this.flashLamp.moved ? this.flashLamp.placed : { side, fore, up }, new THREE.Vector3());
      this.flashLamp.world = [w.x, w.y, w.z];
      L.position.set(this.flashLamp.world[0], this.flashLamp.world[1], this.flashLamp.world[2]);
    }
    // Light pass 18 (D092 items 1, 2): the charge stays reckoned for the working row (subject_m) but
    // from the lamp: s = k d_L^2, d_L = lamp to the subject point (subject_m along the horizontal
    // forward line, rule.subjectHeight_m above the floor). Not under the diagnosis charge override.
    let dLamp: number | null = null;
    if (FLASH.chargeFromLamp && doseK && this.flashSubjectM !== null && !(o.matched && this.diagFlash.charge != null)) {
      const sp = this.tmpV2.set(cp.x + fwd.x * this.flashSubjectM, FLASH.subjectHeight_m, cp.z + fwd.z * this.flashSubjectM);
      dLamp = L.position.distanceTo(sp);
      s = doseK * dLamp * dLamp;
    }
    if (L === this.flashSpot) {
      const a = THREE.MathUtils.degToRad(cutoff as number);
      const soft = this.diagFlash.soft ?? pan.cutoffSoft_deg ?? 0;
      const n = new THREE.Vector3(0, Math.cos(a), 0).addScaledVector(fwd, Math.sin(a));
      this.flashSpot.target.position.copy(L.position).add(n);
      this.flashSpot.target.updateMatrixWorld();
      // three's penumbra: fraction of the cone angle over which the edge fades
      this.flashSpot.penumbra = Math.min(1, Math.max(0, soft / 90));
    }
    if (L === this.flashShadow) {
      // Aimed along the lens axis; cone half-angle = the view's half diagonal + 20 deg (the source
      // sits 0.5 m off the lens), at most 80 deg.
      const pc = camera as THREE.PerspectiveCamera;
      const vh = THREE.MathUtils.degToRad(pc.fov ?? 60) / 2;
      const hd = Math.atan(Math.tan(vh) * Math.hypot(1, pc.aspect ?? 1.5));
      // Light pass 18: the lamp may sit well above and beside the lens (pan.height_m, side_m), so the
      // spot is aimed from the lamp at the lens-axis point at the main subject's distance and its
      // cone is widened by the angle between that aim and the lens axis (the frame stays inside it).
      const ax = new THREE.Vector3(-e[8], -e[9], -e[10]).normalize();
      const aim = cp.clone().addScaledVector(ax, Math.max(1, this.flashSubjectM ?? 4));
      const tilt = Math.acos(Math.min(1, Math.max(-1, aim.clone().sub(L.position).normalize().dot(ax))));
      this.flashShadow.angle = Math.min(THREE.MathUtils.degToRad(80), hd + THREE.MathUtils.degToRad(20) + tilt);
      this.flashShadow.target.position.copy(aim);
      this.flashShadow.target.updateMatrixWorld();
      // Soft edge from the source size: the penumbra a source of diameter S throws at the main
      // subject (distance D) from an occluder GAP_M in front of it is S GAP / (D - GAP); as PCF
      // radius in shadow-map texels (texel at D: 2 D tan(angle) / mapSize).
      const S = this.flashSourceM, D = Math.max(1, this.flashSubjectM ?? 4), GAP = Lighting.FLASH_GAP_M;
      const pen = (S * GAP) / Math.max(D - GAP, 0.3);
      const texel = (2 * D * Math.tan(this.flashShadow.angle)) / this.flashShadow.shadow.mapSize.x;
      this.flashShadow.shadow.radius = Math.min(12, Math.max(1, pen / 2 / texel));
    }
    L.intensity = s * this.diagFlash.scale * eDay * FLASH.referenceDistance_m * FLASH.referenceDistance_m;
    const dSubj = dLamp ?? (doseK ? Math.sqrt(s / doseK) : this.flashSubjectM ?? FLASH.referenceDistance_m);
    this.flashSubjectE = L.intensity / (dSubj * dSubj);
    return L.intensity;
  }

  /**
   * Haze density of the photograph a matched view is compared with (shop_se.json haze.perCamera
   * densityScale: the air on that plate's day, fitted per plate like the flash); 1 for every other
   * view, the visitor's walk included.
   */
  setPhotoHaze(matched: string | null): void {
    const pc = LIGHTING.haze.perCamera ?? {};
    this.uHazeScale.value = this.diagHazeScale ?? (matched ? pc[matched]?.densityScale ?? 1 : 1);
  }

  /** Light-map resolution in use (low tier: half, world_scene.md §9). */
  get lightmapScale(): number {
    return this.lmScale;
  }
}
