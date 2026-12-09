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
//    instance, glTF v-down, no flip) and the shell atlas, which is NOT used (0.4 % coverage: the
//    shell's non-floor faces take the probes until the environment builder repacks it).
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
  pow, reflectVector, roughness as roughnessProp, select, smoothstep, texture, texture3D, uniform, uv, vec2, vec3,
} from "three/tsl";
import libraryRaw from "../../materials/library.json";
import lightmapRaw from "../../../assets/light/shop_se.lightmap.json";
import probesRaw from "../../../assets/light/shop_se.probes.json";
import lightingRaw from "../../lighting/shop_se.json";
import { loadLibrary, resolveMaterial, srgbToLinear, type GrimeModel, type IndexedLibrary, type ResolvedMaterial, type RGB } from "../materials/library";
import { planarFloorUVTransform, validateLightmapMeta, type LightmapMeta } from "../lighting/lightmap";
import { sampleAmbientCube, validateProbeGrid, type AmbientCube, type ProbeGrid } from "../lighting/probes";
import { planeIrradianceOverPi, slopedNormal, type SkySpec } from "./sky";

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
  lamps: { asset: string; power_rel: number; bulbRadiance_rel: number; color_linear: RGB; on: boolean };
  haze: LightmapMeta["haze"];
  flash: { unitPower_rel: number; offset_m: [number, number, number]; perCamera: Record<string, { strength: number }> };
};
/** Glass slope of the sawtooth glazing (shop_se.json sunPatchJudgement.geometry: "the glass sloping 70°"). */
export const SAWTOOTH_GLASS_SLOPE_DEG = 70;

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

function loadBitmapTexture(url: string, o: BitmapOpts, onError: (m: string) => void, into?: THREE.Texture): THREE.Texture {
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
    if (!ud.hpLightmapped) builder.context.irradiance.addAssign(irr);
  }
}
ProbeGridLight.registerNode(ProbeGridLightNode as never);

// ------------------------------------------------------------------ material

/** Standard node material whose baked irradiance comes in through the light-map slot. */
class BakedMaterial extends THREE.MeshStandardNodeMaterial {
  bakedIrradiance: N = null;
  override setupLightMap(): N {
    return this.bakedIrradiance ? new THREE.IrradianceNode(this.bakedIrradiance) : null;
  }
  copyBaked(src: BakedMaterial): this {
    this.bakedIrradiance = src.bakedIrradiance;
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
  readonly tex: Record<string, { albedo: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }> = {};
  readonly lm: { floor: THREE.Texture; inst: THREE.Texture; floorMask: THREE.Texture; macro: THREE.Texture };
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
    const A = LIGHTMAP_META.atlases;
    const lmTex = (file: string, flip: boolean) => {
      const u = urlOf(file);
      if (!u) {
        err(`lightmap ${file} not shipped`);
        return new THREE.Texture();
      }
      const t = loadBitmapTexture(u, { srgb: false, flip, scale: this.lmScale, mipmaps: false, repeat: false }, err);
      this.lmSources.push({ tex: t, url: u, flip });
      return t;
    };
    // Planar floor map and floor mask: image rows run north-up, uv v runs north (flipY = true in
    // the bake's three.js convention), so they are decoded with a vertical flip.
    const macroUrl = urlOf(`assets/tex/${this.grime.macro.texture}.webp`);
    this.lm = {
      floor: lmTex(A.floor.file, true),
      inst: lmTex(A.inst.file, false),
      floorMask: lmTex(LIGHTMAP_META.floorMask.file, true),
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
    this.setTier(tier);
  }

  /** Real-time lamp lights per tier (high 3, medium 1, low 0). */
  static lampCount(tier: LitTier): number {
    return tier === "high" ? 3 : tier === "medium" ? 1 : 0;
  }

  /** Tier switch: lamp light count, and the lightmaps re-decoded at full or half resolution. */
  setTier(tier: LitTier): void {
    this.tier = tier;
    const n = Lighting.lampCount(tier);
    this.lampLights.forEach((l, i) => (l.visible = i < n));
    const scale = tier === "low" ? 0.5 : 1;
    if (scale === this.lmScale) return;
    this.lmScale = scale;
    for (const s of this.lmSources) loadBitmapTexture(s.url, { srgb: false, flip: s.flip, scale, mipmaps: false, repeat: false }, (m) => this.errors.push(m), s.tex);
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
    if (mode === "inst") {
      const st = attribute("lightmapST", "vec4");
      const lmUV = uv(1).mul(st.xy).add(st.zw);
      const d = this.decode(this.lm.inst, LIGHTMAP_META.atlases.inst.range, lmUV);
      m.bakedIrradiance = d.L.mul(Math.PI);
      bakedAO = d.ao;
      m.userData.hpLightmapped = true;
    } else if (mode === "floor") {
      const d = this.decode(this.lm.floor, LIGHTMAP_META.atlases.floor.range, this.floorUV());
      // Floor faces only (horizontal, at floor level); other shell faces take the probes.
      isFloorFrag = select(normalWorld.y.greaterThan(0.7).and(abs(h).lessThan(0.15)), float(1), float(0));
      const probe = this.probeCube(positionWorld, normalWorld);
      m.bakedIrradiance = mix(probe, d.L, isFloorFrag).mul(Math.PI);
      bakedAO = mix(float(1), d.ao, isFloorFrag);
      m.userData.hpLightmapped = true;
    }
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
  }

  /**
   * Photographer's flash for a matched-camera render (shop_se.json flash): strength 1.0 lights a
   * subject 3 m away as strongly as the bay's daylight, taken as pi x the mean of the four
   * horizontal probe faces at the camera. Point source at the camera plus offset_m.
   */
  setFlash(cameraId: string | null, camera: THREE.Camera): number {
    const s = cameraId ? LIGHTING.flash.perCamera[cameraId]?.strength ?? 0 : 0;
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
