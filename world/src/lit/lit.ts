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
//    Direction: the probes' dominant direction at the camera when the probe file carries one,
//    else shop_se.json keyLight when present, else KEY_DEFAULT (documented below).
//  - Probes: the ambient-cube grid (assets/light/shop_se.probes.json) as six 3D textures,
//    evaluated per fragment by a custom light (ProbeGridLight) that every lit material sees:
//    diffuse irradiance pi x cube(n) for everything not lightmapped, and a rough specular
//    radiance cube(reflect) for every material (lightmapped ones too, so metal is not black).
//  - Lamps: the enamel-dome lamp glass is emissive (shop_se.json lamps.bulbRadiance_rel); a few
//    real point lights at the lamps nearest the camera (high 3, medium 1, low 0) carry the lamp
//    flux (lamps.power_rel). Matched-camera renders add the photographer's flash
//    (shop_se.json flash.perCamera) and nothing else.
//  - Glazing: diffusing ribbed wired glass (sunPatchJudgement): an unlit panel whose radiance is
//    transmission x E/pi of the overcast sky on the pane (sky.ts). No sun, no environment map.
//  - Haze: height-dependent extinction of shop_se.json `haze` as a fog node (Simpson rule along
//    the view ray), in-scattered radiance from the probes at the camera.
//
// Units: everything is in the bake's relative radiance (overcast zenith = 1.0). The exposure is
// keyed on the rendered near field by the post pass (photo1914.ts), never a fixed constant.

import * as THREE from "three/webgpu";
import {
  Fn, abs, attribute, cameraPosition, clamp, exp, float, fog, length, max, mix, normalMap, normalWorld, positionWorld,
  pow, reflectVector, roughness as roughnessProp, select, smoothstep, texture, texture3D, uniform, uv, vec2, vec3, dot,
} from "three/tsl";
import libraryRaw from "../../materials/library.json";
import { MANIFEST } from "../assets";
import lightmapRaw from "../../../assets/light/shop_se.lightmap.json";
import probesRaw from "../../../assets/light/shop_se.probes.json";
import lightingRaw from "../../lighting/shop_se.json";
import { loadLibrary, resolveMaterial, srgbToLinear, type GrimeModel, type IndexedLibrary, type ResolvedMaterial, type RGB } from "../materials/library";
import { planarFloorUVTransform, validateLightmapMeta, type LightmapMeta } from "../lighting/lightmap";
import { sampleAmbientCube, validateProbeGrid, type AmbientCube, type ProbeGrid } from "../lighting/probes";
import { planeIrradianceOverPi, slopedNormal, type SkySpec } from "./sky";
import { checkBake, probeDirections, type BakeCheck } from "./bakeCheck";
import { plantToWorld } from "../frame";
import { KEY_CASTER_TOP_M, shadowRegion } from "../instancing";

type N = any; // TSL node (the typings of three/tsl are too narrow for chained swizzles here)

const FT = 0.3048;
export type LitMode = "probe" | "inst" | "floor";
export type LitTier = "high" | "medium" | "low";

const texUrls = import.meta.glob(["../../../assets/tex/*.webp", "../../../assets/light/*.webp"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
function urlOf(file: string): string | null {
  const norm = file.replace(/^\.?\/?/, "");
  for (const [k, v] of Object.entries(texUrls)) if (k.endsWith("/" + norm)) return v;
  return null;
}

export const LIBRARY: IndexedLibrary = loadLibrary(libraryRaw);
export const LIGHTMAP_META = lightmapRaw as unknown as LightmapMeta & { bake: { sky: SkySpec } };
export const PROBES = probesRaw as unknown as ProbeGrid;
export const LIGHTING = lightingRaw as unknown as {
  bakes?: { id: string }[];
  lamps: { asset: string; power_rel: number; bulbRadiance_rel: number; color_linear: RGB; on: boolean };
  haze: LightmapMeta["haze"];
  flash: { unitPower_rel: number; offset_m: [number, number, number]; perCamera: Record<string, { strength: number }>; default?: { strength: number } };
  /** Optional (read defensively): the near-field key light. */
  keyLight?: { direction_plant?: { X: number; Y: number; Z: number }; elevation_deg?: number; azimuthPlant_deg?: number; share?: number };
};

/**
 * Key light default while world/lighting/shop_se.json has no `keyLight` (estimate, frontend):
 * daylight reaches the floor through the east-facing sawtooth glazing (plant.json, south-east
 * block; glass sloping 70°, so its normal points 20° above the plant-east horizon) from the
 * overcast sky, whose radiance rises towards the zenith (CIE overcast: zenith 3x horizon); the
 * mean arrival direction is taken as 60° above plant east. share: the part of the probe
 * irradiance along that direction that the key light carries instead of the probes (0.35,
 * estimate: overcast light under sawtooth glazing is mostly diffuse; enough to ground the men
 * with a soft shadow, not enough to read as sun).
 */
/** Layer of shadow-only proxies (world.ts unit shadow discs): seen by the key light's shadow camera only. */
export const SHADOW_ONLY_LAYER = 5;

export const KEY_DEFAULT = { elevation_deg: 60, azimuthPlant_deg: 0, share: 0.35 };

/** Dominant light direction per probe (x, y, z, w; world frame, towards the light) if the probe file has one. */
const PROBE_DIRS = probeDirections(probesRaw, (probesRaw as unknown as ProbeGrid).dims.reduce((a, b) => a * b, 1));
let dirGrid: ProbeGrid | null = null;

/** Trilinear sample of a per-probe vec4 (x, y, z, w) at a world point, with the probe grid's own interpolation. */
function sampleProbeVec4(g: ProbeGrid, v: Float32Array, p: THREE.Vector3): THREE.Vector3 | null {
  if (!dirGrid) {
    const n = v.length / 4;
    const data = new Array(n * 18).fill(0);
    for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) data[i * 18 + c] = v[i * 4 + c];
    dirGrid = { ...g, data } as ProbeGrid;
  }
  const c = sampleAmbientCube(dirGrid, [p.x, p.y, p.z]);
  return new THREE.Vector3(c[0][0], c[0][1], c[0][2]);
}
/** Glass slope of the sawtooth glazing (shop_se.json sunPatchJudgement.geometry: "the glass sloping 70°"). */
export const SAWTOOTH_GLASS_SLOPE_DEG = 70;

/** Manifest entries that name the bake that lit them (`lightmapBakeId`, optional). */
const MANIFEST_BAKE_IDS: [string, string][] = MANIFEST.flatMap((e) => {
  const b = (e as unknown as { lightmapBakeId?: unknown }).lightmapBakeId;
  return typeof b === "string" ? [[e.id, b] as [string, string]] : [];
});

/** Errors found when validating the lighting data at load (shown as gaps, never thrown). */
export const LIT_DATA_ERRORS: string[] = [...validateLightmapMeta(LIGHTMAP_META), ...validateProbeGrid(PROBES)];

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

function loadBitmapTexture(url: string, o: BitmapOpts, onError: (m: string) => void, into?: THREE.Texture, onLoad?: () => void): THREE.Texture {
  const t = into ?? new THREE.Texture();
  t.flipY = false; // orientation is fixed at decode time (imageOrientation), the same on both backends
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = o.mipmaps;
  t.minFilter = o.mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = o.anisotropy ?? 1;
  pendingTextures.n++;
  fetch(url)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(async (blob) => {
      // premultiplyAlpha none: the lightmap alpha is baked AO, not coverage.
      const probe = await createImageBitmap(blob, { imageOrientation: o.flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
      if (!o.scale || o.scale === 1) return probe;
      const w = Math.max(1, Math.round(probe.width * o.scale));
      const h = Math.max(1, Math.round(probe.height * o.scale));
      probe.close();
      return createImageBitmap(blob, { imageOrientation: o.flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none", resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
    })
    .then((bmp) => {
      const old = t.image as ImageBitmap | null;
      t.image = bmp;
      t.needsUpdate = true;
      if (old && typeof (old as ImageBitmap).close === "function") (old as ImageBitmap).close();
      onLoad?.();
    })
    .catch((e: Error) => onError(`texture ${url}: ${e.message}`))
    .finally(() => pendingTextures.n--);
  return t;
}

function makeProbeTextures(g: ProbeGrid): THREE.Data3DTexture[] {
  const [nx, ny, nz] = g.dims;
  const out: THREE.Data3DTexture[] = [];
  for (let f = 0; f < 6; f++) {
    const data = new Uint16Array(nx * ny * nz * 4);
    for (let p = 0; p < nx * ny * nz; p++) {
      for (let c = 0; c < 3; c++) data[p * 4 + c] = THREE.DataUtils.toHalfFloat(g.data[p * 18 + f * 3 + c]);
      data[p * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
    const t = new THREE.Data3DTexture(data, nx, ny, nz);
    t.type = THREE.HalfFloatType;
    t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    out.push(t);
  }
  return out;
}

// ------------------------------------------------------------------ probe light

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
    const ud = builder.material.userData as { hpLightmapped?: boolean };
    // Rough specular: the cube along the reflection, widened towards the normal with roughness.
    const r: N = roughnessProp;
    const dir = mix(reflectVector, normalWorld, r.mul(r)).normalize();
    builder.context.radiance.addAssign(lit.probeCube(positionWorld, dir).mul(lit.uProbeGain));
    const irr = lit.probeCube(positionWorld, normalWorld).mul(Math.PI).mul(lit.uProbeGain);
    builder.context.iblIrradiance.addAssign(irr);
    // The key light carries part of this light (lit.ts header): its unshadowed share leaves the probe term.
    if (!ud.hpLightmapped) builder.context.irradiance.addAssign(max(irr.sub(lit.keyTerm(normalWorld)), vec3(0)));
  }
}
ProbeGridLight.registerNode(ProbeGridLightNode as never);

// ------------------------------------------------------------------ material

/** Standard node material whose baked irradiance comes in through the light-map slot. */
class BakedMaterial extends THREE.MeshStandardNodeMaterial {
  bakedIrradiance: N = null;
  /** Unshadowed key-light irradiance on this surface (subtracted: the key light carries it). */
  keyTerm: N = null;
  override setupLightMap(): N {
    if (!this.bakedIrradiance) return null;
    const e = this.keyTerm ? max(this.bakedIrradiance.sub(this.keyTerm), vec3(0)) : this.bakedIrradiance;
    return new THREE.IrradianceNode(e);
  }
  copyBaked(src: BakedMaterial): this {
    this.bakedIrradiance = src.bakedIrradiance;
    this.keyTerm = src.keyTerm;
    return this;
  }
}

export interface BindReport {
  bound: Record<string, string>;
  unbound: string[];
  /** Names bound through PENDING_ALIASES (change request to library.json). */
  pendingAliases: string[];
}

/**
 * Material names the machinery assets use that library.json has no alias for yet (found by
 * tools/inspect_glb_materials.mjs). Bound to the nearest existing alias here and reported as a
 * change request to the lighting agent, who owns library.json; remove an entry once the library
 * carries it.
 */
export const PENDING_ALIASES: Record<string, string> = {
  "mat.cast_iron": "mat.cast_iron_raw",
  "mat.steel_rolled": "mat.sheet_steel",
  "mat.magnet_steel_bright": "mat.magnet_steel",
};

export class Lighting {
  /** Debug override (URL ?lightmaps=unverified): use a bake that fails the check, with a warning. */
  static forceUnverified = false;
  readonly tex: Record<string, { albedo: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }> = {};
  readonly lm: { floor: THREE.Texture; inst: THREE.Texture; shell: THREE.Texture; floorMask: THREE.Texture; macro: THREE.Texture };
  /** 1 once an atlas's texture (low or full resolution) has arrived; until then its faces take the probes. */
  readonly uLm = { floor: uniform(0), inst: uniform(0), shell: uniform(0) };
  readonly probeTex: THREE.Data3DTexture[];
  readonly light: ProbeGridLight;
  readonly errors: string[] = [...LIT_DATA_ERRORS];
  readonly report: BindReport = { bound: {}, unbound: [], pendingAliases: [] };
  /** Multiplier on the probe light (1 = the bake); kept as a uniform for debugging only. */
  readonly uProbeGain = uniform(1);
  /** Haze in-scatter radiance (probes at the camera), updated per frame. */
  readonly uHazeL = uniform(new THREE.Color(0.1, 0.1, 0.1));
  readonly lampLights: THREE.PointLight[] = [];
  readonly flash: THREE.PointLight;
  /** Near-field key light (lit.ts header); off on low. */
  readonly key: THREE.DirectionalLight;
  /** Key irradiance (E, relative units) and unit direction towards the light, set per frame. */
  readonly uKeyE = uniform(new THREE.Color(0, 0, 0));
  readonly uKeyDir = uniform(new THREE.Vector3(0, 1, 0));
  /** Result of the bake check (null until the environment assets have loaded). */
  bake: BakeCheck | null = null;
  /** The shell atlas lights the shell's non-floor faces. */
  shellBaked = false;
  /** What each atlas currently draws: nothing (probes), the low-resolution file or the full one. */
  readonly lmState: Record<"floor" | "inst" | "shell", "none" | "low" | "full"> = { floor: "none", inst: "none", shell: "none" };
  keySource = "off";
  private keyHalfM = 0;
  private lampPositions: THREE.Vector3[] = [];
  private cache = new Map<string, THREE.Material>();
  private lmScale: number;
  private grime: GrimeModel;
  private lmSources: { tex: THREE.Texture; url: string; flip: boolean }[] = [];
  tier: LitTier;

  constructor(tier: LitTier, private readonly anisotropy = 4) {
    this.tier = tier;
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
    const maskUrl = urlOf(LIGHTMAP_META.floorMask.file);
    if (!maskUrl) err(`floor mask ${LIGHTMAP_META.floorMask.file} not shipped`);
    this.lm = {
      floor: blank(),
      inst: blank(),
      shell: blank(),
      floorMask: maskUrl ? loadBitmapTexture(maskUrl, { srgb: false, flip: true, mipmaps: false, repeat: false }, err) : blank(),
      macro: macroUrl ? loadBitmapTexture(macroUrl, { srgb: false, flip: false, mipmaps: true, repeat: true }, err) : new THREE.Texture(),
    };
    this.probeTex = makeProbeTextures(PROBES);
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
    this.key = new THREE.DirectionalLight(0xffffff, 0);
    this.key.name = "light.key";
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0005;
    // The shadow camera also sees SHADOW_ONLY_LAYER (shadow proxies the main camera never draws);
    // with a layer beyond 0 set, ShadowNode keeps this mask instead of copying the camera's.
    this.key.shadow.camera.layers.enable(SHADOW_ONLY_LAYER);
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.radius = 3;
    this.key.visible = false;
    this.setTier(tier);
  }

  /**
   * Decides whether the lightmap file belongs to the loaded assets (bakeCheck.ts). `loaded`: the
   * SHA-256 of each loaded environment asset; `shellHasUV2`: the shell geometry has TEXCOORD_1.
   * A rejected bake leaves every atlas off (probes) and warns once on the console.
   */
  verifyBake(loaded: Record<string, string | null>, shellHasUV2: boolean): BakeCheck {
    const shellAtlas = (LIGHTMAP_META.atlases as Partial<LightmapMeta["atlases"]>).shell as (LightmapMeta["atlases"]["shell"] & { stats?: { coverage?: number } }) | undefined;
    const cov = shellAtlas?.stats?.coverage;
    // The shell atlas is used when it exists, the shell has UV2 and the bake does not report a
    // token coverage (the first bake's shell atlas covered 0.4 %).
    const wantShell = !!shellAtlas?.file && shellHasUV2 && !(typeof cov === "number" && cov < 0.05);
    const knownBakeIds = (LIGHTING.bakes ?? []).map((b) => b.id).filter((x): x is string => typeof x === "string");
    const r = checkBake(LIGHTMAP_META, {
      knownBakeIds, loaded, shellAsset: wantShell ? shellAtlas?.asset ?? null : null, manifestBakeIds: Object.fromEntries(MANIFEST_BAKE_IDS), force: Lighting.forceUnverified,
    });
    this.bake = r;
    this.shellBaked = r.status !== "rejected" && wantShell;
    if (r.status === "rejected") console.warn(`[lighting] lightmaps not used, probes only: ${r.reasons.join("; ")}`);
    else if (r.status === "forced") console.warn(`[lighting] lightmaps used although the bake check failed (?lightmaps=unverified): ${r.reasons.join("; ")}`);
    return r;
  }

  /** True when the bake may be drawn (verified, or forced for debugging). */
  get bakeUsable(): boolean {
    return !!this.bake && this.bake.status !== "rejected";
  }

  /**
   * Streams the atlases of an accepted bake: "low" fetches the low-resolution files the bake
   * ships, if any (first view); "full" the full ones (after the first view). Each texture swaps in
   * when decoded; its faces take the probes until then.
   */
  loadLightmaps(stage: "low" | "full"): void {
    if (!this.bakeUsable) return;
    const A = LIGHTMAP_META.atlases as Partial<LightmapMeta["atlases"]>;
    const order: ["floor" | "inst" | "shell", boolean][] = [["floor", true], ["inst", false], ["shell", false]];
    for (const [k, flip] of order) {
      if (k === "shell" && !this.shellBaked) continue;
      if (this.lmState[k] === "full" || (stage === "low" && this.lmState[k] !== "none")) continue;
      const file = stage === "low" ? this.bake!.lowRes[k] : A[k]?.file;
      if (!file) continue;
      const u = urlOf(file);
      if (!u) {
        this.errors.push(`lightmap ${file} not shipped`);
        continue;
      }
      const scale = stage === "low" ? 1 : this.lmScale;
      loadBitmapTexture(u, { srgb: false, flip, scale, mipmaps: false, repeat: false }, (m) => this.errors.push(m), this.lm[k], () => {
        if (stage === "low" && this.lmState[k] === "full") return;
        this.lmState[k] = stage;
        this.uLm[k].value = 1;
      });
      if (stage === "full") this.lmSources.push({ tex: this.lm[k], url: u, flip });
    }
  }

  /** Real-time lamp lights per tier (high 3, medium 1, low 0). */
  static lampCount(tier: LitTier): number {
    return tier === "high" ? 3 : tier === "medium" ? 1 : 0;
  }

  /**
   * Tier switch: lamp light count, the key light and its shadow box (half-size m, 0 = off) and
   * map size, and the lightmaps re-decoded at full or half resolution.
   */
  setTier(tier: LitTier, keyShadowHalfM = tier === "low" ? 0 : tier === "medium" ? 7 : 9, shadowMapSize = tier === "high" ? 2048 : 1024): void {
    this.tier = tier;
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
    for (const s of this.lmSources) loadBitmapTexture(s.url, { srgb: false, flip: s.flip, scale, mipmaps: false, repeat: false }, (m) => this.errors.push(m), s.tex);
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
      return loadBitmapTexture(u, { srgb, flip: false, mipmaps: true, repeat: true, anisotropy: this.anisotropy }, err);
    };
    t = this.tex[slot] = { albedo: mk("albedo", true), normal: mk("normal", false), orm: mk("orm", false) };
    return t;
  }

  // -------------------------------------------------------------- TSL building blocks

  /** Ambient cube (E/pi per direction, same unit as the decoded lightmaps) at a world point. */
  probeCube(pos: N, dir: N): N {
    const g = PROBES;
    const [nx, ny, nz] = g.dims;
    const X = pos.x.div(FT);
    const Y = pos.z.negate().div(FT);
    const Z = pos.y.div(FT);
    const u = X.sub(g.origin_ft.X).div(g.step_ft).add(0.5).div(nx);
    const v = Y.sub(g.origin_ft.Y).div(g.step_ft).add(0.5).div(ny);
    // Height levels are not evenly spaced (Z_ft): piecewise-linear index.
    let idx: N = float(0);
    for (let k = 0; k + 1 < nz; k++) {
      const seg = clamp(Z.sub(g.Z_ft[k]).div(g.Z_ft[k + 1] - g.Z_ft[k]), 0, 1);
      idx = idx.add(seg);
    }
    const w = idx.add(0.5).div(nz);
    const uvw = vec3(u, v, w);
    const d = dir.normalize();
    const d2 = d.mul(d);
    const pick = (f: number) => texture3D(this.probeTex[f], uvw).rgb;
    const xs = select(d.x.greaterThan(0), pick(0), pick(1));
    const ys = select(d.y.greaterThan(0), pick(2), pick(3));
    const zs = select(d.z.greaterThan(0), pick(4), pick(5));
    return xs.mul(d2.x).add(ys.mul(d2.y)).add(zs.mul(d2.z));
  }

  /** Decoded lightmap texel: rgb = L (E/pi relative), a = baked AO. */
  private decode(tex: THREE.Texture, range: number, uvNode: N): { L: N; ao: N } {
    const t = texture(tex, uvNode);
    return { L: pow(t.rgb, vec3(2.2)).mul(range), ao: t.a };
  }

  private floorUV(): N {
    const [a, , c, , e, f] = planarFloorUVTransform(LIGHTMAP_META.atlases.floor.planar!);
    return vec2(positionWorld.x.mul(a).add(c), positionWorld.z.mul(e).add(f));
  }

  // -------------------------------------------------------------- binding

  /**
   * The runtime material for a glTF material, by name (library slot, alias or factor-only
   * entry), in a lighting mode: `probe` (dynamic and unbaked), `inst` (instanced env asset with
   * a per-instance lightmapST attribute) or `floor` (shell faces: planar floor map at floor
   * level, probes elsewhere). Unknown names keep their authored factors and are reported.
   */
  bind(src: THREE.Material, mode: LitMode): THREE.Material {
    const key = `${src.uuid}|${mode}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    let r = resolveMaterial(LIBRARY, src.name || "");
    const pending = PENDING_ALIASES[src.name];
    if (!r && pending) {
      r = resolveMaterial(LIBRARY, pending);
      if (r && !this.report.pendingAliases.includes(src.name)) this.report.pendingAliases.push(src.name);
    }
    let m: THREE.Material;
    if (!r) {
      if (!this.report.unbound.includes(src.name)) this.report.unbound.push(src.name);
      m = this.fromAuthored(src as THREE.MeshStandardMaterial);
    } else {
      this.report.bound[src.name] = r.kind === "slot" ? r.slot.id : r.name;
      m = r.kind === "factor" ? this.fromFactor(r) : this.fromSlot(r, mode, src);
    }
    m.name = src.name;
    this.cache.set(key, m);
    return m;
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
    if (f.emissive) {
      // Lamp glass: unlit, radiance = lamp colour x bulbRadiance_rel (shop_se.json lamps).
      const m = new THREE.MeshBasicNodeMaterial();
      const on = LIGHTING.lamps.on ? LIGHTING.lamps.bulbRadiance_rel * f.emissive.strength_rel : 0;
      m.colorNode = vec3(...LIGHTING.lamps.color_linear).mul(on);
      return m;
    }
    const m = new BakedMaterial();
    m.color.setRGB(col[0], col[1], col[2], THREE.LinearSRGBColorSpace);
    m.roughness = f.roughness ?? 1;
    m.metalness = f.metalness ?? 0;
    return m;
  }

  private glassMaterial(r: Extract<ResolvedMaterial, { kind: "slot" }>): THREE.Material {
    // Diffusing glass seen from inside: transmission x E/pi of the overcast sky on the pane.
    // Sawtooth glazing (mat.env.glass_wired) slopes 70°, wall sash (glass_window) is vertical.
    const sky = LIGHTMAP_META.bake.sky;
    const slope = r.slot.id === "mat.env.glass_wired" ? SAWTOOTH_GLASS_SLOPE_DEG : 90;
    const eOverPi = planeIrradianceOverPi(sky, slopedNormal(slope));
    const p = r.slot.params as { transmission?: number; tint?: RGB };
    const T = p.transmission ?? 0.6;
    const tint = srgbToLinear(p.tint ?? [1, 1, 1]);
    const tintLum = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2];
    const t = this.slotTextures(r.slot.id);
    const m = new THREE.MeshBasicNodeMaterial();
    // The albedo map carries tint, wire and dirt; normalised by the clean tint so its mean
    // transmission stays the slot's figure where the pane is clean.
    const map = texture(t.albedo, uv().mul(r.uvScale)).rgb.div(tintLum);
    m.colorNode = map.mul(vec3(...sky.color_linear)).mul(T * eOverPi);
    m.side = THREE.DoubleSide;
    m.userData.glass = true;
    return m;
  }

  private fromSlot(r: Extract<ResolvedMaterial, { kind: "slot" }>, mode: LitMode, src: THREE.Material): THREE.Material {
    if (r.slot.transmissive) return this.glassMaterial(r);
    const s = r.slot;
    const t = this.slotTextures(s.id);
    const G = this.grime;
    const m = new BakedMaterial();
    m.side = s.doubleSided ? THREE.DoubleSide : src.side;
    const uvT = uv().mul(r.uvScale);
    let albedo: N = texture(t.albedo, uvT).rgb.mul(vec3(...r.tint));
    const orm = texture(t.orm, uvT);
    let rough: N = orm.g.add(r.roughnessAdd);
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
    if (mode === "inst") {
      const st = attribute("lightmapST", "vec4");
      const lmUV = uv(1).mul(st.xy).add(st.zw);
      const d = this.decode(this.lm.inst, LIGHTMAP_META.atlases.inst.range, lmUV);
      const probe = this.probeCube(positionWorld, normalWorld).mul(this.uProbeGain);
      m.bakedIrradiance = mix(probe, d.L, this.uLm.inst).mul(Math.PI);
      bakedAO = mix(float(1), d.ao, this.uLm.inst);
      m.userData.hpLightmapped = true;
    } else if (mode === "floor") {
      const d = this.decode(this.lm.floor, LIGHTMAP_META.atlases.floor.range, this.floorUV());
      // Floor faces (horizontal, at floor level) take the planar floor map; the other shell faces
      // the shell atlas when the bake has a usable one, else the probes.
      isFloorFrag = select(normalWorld.y.greaterThan(0.7).and(abs(h).lessThan(0.15)), float(1), float(0));
      let other: N = this.probeCube(positionWorld, normalWorld).mul(this.uProbeGain);
      let otherAO: N = float(1);
      if (this.shellBaked) {
        const sh = this.decode(this.lm.shell, LIGHTMAP_META.atlases.shell.range, uv(1));
        other = mix(other, sh.L, this.uLm.shell);
        otherAO = mix(float(1), sh.ao, this.uLm.shell);
      }
      const onFloor = isFloorFrag.mul(this.uLm.floor);
      m.bakedIrradiance = mix(other, d.L, onFloor).mul(Math.PI);
      bakedAO = mix(otherAO, d.ao, onFloor);
      m.userData.hpLightmapped = true;
    }
    m.keyTerm = this.keyTerm(normalWorld);
    // Grime model (library.json grimeModel; GRIME_GLSL in library.ts is the same maths).
    const occ = pow(float(1).sub(bakedAO).clamp(0, 1), G.aoGrime.power);
    albedo = albedo.mul(float(1).sub(occ.mul(G.aoGrime.darken)));
    rough = rough.add(occ.mul(G.aoGrime.roughnessAdd));
    const splash = float(1).sub(smoothstep(0, G.heightGrime.floorSplash_m, h)).mul(G.heightGrime.floorSplashDarken).mul(float(1).sub(isFloorFrag));
    albedo = mix(albedo, albedo.mul(vec3(0.35, 0.3, 0.25)), splash);
    albedo = mix(albedo, albedo.mul(0.25), smoothstep(G.heightGrime.sootFrom_m, G.heightGrime.sootTo_m, h).mul(G.heightGrime.sootDarken));
    const macro = texture(this.lm.macro, vec2(positionWorld.x, positionWorld.z).div(G.macro.scale_m));
    albedo = albedo.mul(macro.r.mul(2).sub(1).mul(G.macro.amplitude).add(1));
    if (mode === "floor") {
      const mask = texture(this.lm.floorMask, this.floorUV());
      const oil = mask.r.mul(isFloorFrag);
      const wear = mask.g.mul(isFloorFrag);
      albedo = mix(albedo, albedo.mul(vec3(0.25, 0.22, 0.2)), oil.mul(G.floorMask.oilDarken));
      albedo = float(1).sub(float(1).sub(albedo).mul(float(1).sub(wear.mul(G.floorMask.wearLighten).mul(vec3(0.55, 0.5, 0.45)))));
      rough = rough.add(oil.mul(G.floorMask.oilRoughness)).add(wear.mul(G.floorMask.wearRoughness));
    }
    m.colorNode = albedo;
    m.roughnessNode = clamp(rough, 0.04, 1);
    m.metalnessNode = orm.b;
    m.aoNode = orm.r;
    m.normalNode = normalMap(texture(t.normal, uvT), vec2(nScale, nScale));
    m.userData.slot = s.id;
    return m;
  }

  // -------------------------------------------------------------- haze

  /** Fog node for scene.fogNode: height-dependent extinction (shop_se.json haze). */
  hazeFogNode(): N {
    const hz = LIGHTING.haze;
    const sFloor = hz.extinction_per_m.floor;
    const sRoof = hz.extinction_per_m.roof;
    const sigma = (y: N): N => {
      const yft = y.div(FT);
      const s = mix(float(sFloor), float(sRoof), smoothstep(hz.heightFalloff.from_ft, hz.heightFalloff.to_ft, yft));
      return select(yft.greaterThan(hz.top_ft), float(0), s);
    };
    const factor = Fn(() => {
      const p = positionWorld;
      const c = cameraPosition;
      const d = length(p.sub(c));
      const tau = d.mul(sigma(c.y).add(sigma(c.y.add(p.y).mul(0.5)).mul(4)).add(sigma(p.y))).div(6);
      return float(1).sub(exp(tau.negate()));
    })();
    // Forward-scattering dust (g): brighter looking up towards the glazing (light comes down).
    const g = hz.anisotropy_g;
    const view = positionWorld.sub(cameraPosition).normalize();
    const cosT = view.y; // looking up = small scattering angle for light travelling down
    const hg = float(1 - g * g).div(pow(max(float(1 + g * g).sub(cosT.mul(2 * g)), 1e-3), 1.5));
    const phase = hg.mul(0.5).add(0.5); // half isotropic, half from above (estimate)
    const col = vec3(...hz.color_linear).mul(hz.singleScatterAlbedo).mul(this.uHazeL).mul(phase);
    return fog(col, factor);
  }

  // -------------------------------------------------------------- per frame

  private readonly tmpV = new THREE.Vector3();

  /** Probe cube at a world point (CPU), for the haze colour, the flash and the exposure prior. */
  cubeAt(p: THREE.Vector3): AmbientCube {
    return sampleAmbientCube(PROBES, [p.x, p.y, p.z]);
  }

  update(camera: THREE.Camera): void {
    const cp = this.tmpV.setFromMatrixPosition(camera.matrixWorld);
    const cube = this.cubeAt(cp);
    const avg = [0, 1, 2].map((ch) => cube.reduce((a, f) => a + f[ch], 0) / 6);
    this.uHazeL.value.setRGB(avg[0], avg[1], avg[2], THREE.LinearSRGBColorSpace);
    // Lamp lights at the nearest lamps (flux power_rel, isotropic: I = Phi / 4 pi).
    if (this.lampLights.length && this.lampPositions.length) {
      const near = this.lampPositions
        .map((p) => [p, p.distanceToSquared(cp)] as const)
        .sort((a, b) => a[1] - b[1])
        .slice(0, Lighting.lampCount(this.tier));
      const I = LIGHTING.lamps.on ? LIGHTING.lamps.power_rel / (4 * Math.PI) : 0;
      this.lampLights.forEach((l, i) => {
        const n = near[i];
        if (n) l.position.copy(n[0]);
        l.intensity = n ? I : 0;
      });
    }
    if (this.key.visible) this.updateKey(camera, cp);
    else shadowRegion.on = false;
  }

  private readonly keyL = new THREE.Vector3();
  private readonly keyT = new THREE.Vector3();
  private readonly keyFwd = new THREE.Vector3();

  /** Direction towards the key light (world, unit) at a point, and where it came from. */
  keyDirectionAt(p: THREE.Vector3, out: THREE.Vector3): string {
    if (PROBE_DIRS) {
      const d = sampleProbeVec4(PROBES, PROBE_DIRS, p);
      if (d && d.lengthSq() > 1e-8) {
        out.copy(d).normalize();
        return "probe dominant direction";
      }
    }
    const k = LIGHTING.keyLight;
    if (k?.direction_plant) {
      const w = plantToWorld(k.direction_plant);
      out.set(w.x, w.y, w.z).normalize();
      return "shop_se.json keyLight";
    }
    const el = ((k?.elevation_deg ?? KEY_DEFAULT.elevation_deg) * Math.PI) / 180;
    const az = ((k?.azimuthPlant_deg ?? KEY_DEFAULT.azimuthPlant_deg) * Math.PI) / 180;
    // Plant (X east, Y north, Z up) to world (x = X, y = Z, z = -Y).
    out.set(Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)).normalize();
    return k ? "shop_se.json keyLight" : "default (KEY_DEFAULT, lit.ts)";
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
    const share = LIGHTING.keyLight?.share ?? KEY_DEFAULT.share;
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
   * Photographer's flash for a matched-camera render (shop_se.json flash): strength 1.0 lights a
   * subject 3 m away as strongly as the bay's daylight, taken as pi x the mean of the four
   * horizontal probe faces at the camera. Point source at the camera plus offset_m.
   */
  setFlash(cameraId: string | null, camera: THREE.Camera): number {
    const s = cameraId ? LIGHTING.flash.perCamera?.[cameraId]?.strength ?? LIGHTING.flash.default?.strength ?? 0 : 0;
    this.flash.visible = s > 0;
    if (s <= 0) {
      this.flash.intensity = 0;
      return 0;
    }
    camera.updateMatrixWorld();
    const cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const cube = this.cubeAt(cp);
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const eDay = (Math.PI * (lum(cube[0]) + lum(cube[1]) + lum(cube[4]) + lum(cube[5]))) / 4;
    const o = LIGHTING.flash.offset_m;
    this.flash.position.set(cp.x + o[0], cp.y + o[2], cp.z - o[1]);
    this.flash.intensity = s * eDay * 9;
    return this.flash.intensity;
  }

  /** Light-map resolution in use (low tier: half, world_scene.md §9). */
  get lightmapScale(): number {
    return this.lmScale;
  }
}
