/**
 * Shared PBR material library, bound to glTF materials BY NAME (world/materials/library.json).
 * No three.js import: resolveMaterial() returns a plain description and
 * standardMaterialOptions() the options object for `new THREE.MeshStandardMaterial(opts)` once
 * the frontend has loaded the textures. Machinery, part and prop assets keep their own glTF
 * material names; the alias table maps them onto library slots.
 *
 * API
 *   loadLibrary(raw)                      validate + index library.json
 *   resolveMaterial(lib, gltfName)        -> ResolvedMaterial | null (null: leave as authored)
 *   textureUrls(resolved)                 -> { albedo, normal, orm } shipped files
 *   standardMaterialOptions(resolved, tex) -> MeshStandardMaterial options (side: 0 front, 2 double)
 *   GRIME_GLSL                            fragment snippet of the geometry-driven grime model
 */

import plantRaw from '../../layout/plant.json';

export type RGB = [number, number, number];

export interface SlotDef {
  id: string;
  recipe: string;
  tile_m: number;
  px: number;
  shipPx: number;
  params: Record<string, unknown>;
  alphaMode?: 'OPAQUE' | 'BLEND' | 'MASK';
  doubleSided?: boolean;
  transmissive?: boolean;
  heightMask?: { dadoTop_m: number; below: { color: RGB; roughness: number }; above: { color: RGB; roughness: number; keepNormal?: number } };
  /**
   * Bake 18 (D086 item 3): a soiling layer over the sourced paint. albedo x tint x factor, the
   * factor going from factorVertical to factorHorizontal as |n.up| of the geometric normal runs
   * over [horizontalFrom, horizontalTo]; tint has luminance 1 (hue only). replacesHeightSoot: the
   * generic height soot of grimeModel is not applied on top (the factor is the whole soiling).
   * Mirrored in world/blender/light_pass.py build_slot_material.
   */
  soiling?: { factorVertical: number; factorHorizontal: number; horizontalFrom: number; horizontalTo: number; tint: RGB; replacesHeightSoot?: boolean; src?: unknown };
  /**
   * Light pass 20: extra repeat of the texture along UV0 v only (1 = none). The plank texture's
   * boards run along u (plant X on the floor), so this narrows the boards without a new texture.
   * Not stored: derived at load from `boardWidthFrom` (boardScaleAcross). Mirrored in
   * world/blender/light_pass.py build_slot_material.
   */
  uvScaleAcross?: number;
  /** Light pass 20: 'plant.lineFinish.plankWidth' = the board width shown is plant.json's (single source). */
  boardWidthFrom?: string;
  /** Materials pass 23: per-slot strengths of the floor mask's oil and wear (default grimeModel.floorMask). */
  floorTerms?: { oilDarken?: number; wearLighten?: number; soak?: FloorSoak; grimeFlatten?: GrimeFlatten; albedoScale?: number; src?: unknown };
  src: unknown;
}

export interface FactorDef {
  id: string;
  color?: RGB;
  roughness?: number;
  metalness?: number;
  emissive?: { color: RGB; strength_rel: number };
  hidden?: boolean;
  src: unknown;
}

export interface AliasDef {
  slot: string;
  tint?: RGB;
  roughnessAdd?: number;
  /** Texture repeat in metres for this alias (default: the slot's tile_m), e.g. a finer grain on small parts. */
  tile_m?: number;
  /** World-space tone variation (materials pass 1): albedo x (1 + amplitude (2 n - 1)), n = macro B at scale_m. */
  variation?: { scale_m: number; amplitude: number };
}

export interface MaterialLibrary {
  schema: 'materials/0.1';
  slots: SlotDef[];
  factorOnly: FactorDef[];
  aliases: Record<string, AliasDef>;
  grimeModel: GrimeModel;
}

/**
 * Materials pass 24: where the floor's oil (mask R after film and stains) passes a threshold the
 * boards are saturated: a paste of oil and fines hides the board-to-board tone (the texture's own
 * value is replaced by its mean `flatten`, linear RGB of texture x cavity, times `wet`, the
 * darkening of a saturated board, by soak x cover; every other factor kept), the soak edge is ragged along the boards (the strands sample)
 * and at chip scale (the litter sample, both already fetched), and the soak is smoother where a
 * fresh film stands (the stain patches): roughness + soak x (roughnessAdd + stain x wetRoughness).
 * soak = smoothstep(from, to, oil + (0.5 sn + 0.5 n - 0.5) x rag). Mirrored in light_pass.py
 * build_slot_material and world/tools/floor_albedo.ts.
 */
/**
 * Light pass 44 (D197): below the soak, a dirt film bound by the oil covers part of the boards and evens out their
 * board-to-board tone. Cover c = 1 - exp(-k x oil) (random deposition), k = -ln(1 - soak.cover) / soak.to, so the film
 * reaches the soak's own cover where the soak is complete; the texture's value is replaced by its mean (soak.flatten) by c,
 * without the soak's wet darkening. No constant of its own. Mirrored in light_pass.py and world/tools/floor_albedo.ts.
 */
export interface GrimeFlatten { form: string; src?: unknown }
export function grimeFlattenK(sk: FloorSoak): number {
  return -Math.log(1 - sk.cover) / sk.to;
}
/**
 * Light pass 44: bound of the film's tone correction (mean / texture), per channel: the square root of the ratio of the
 * slot's lightest to darkest board colour (params.colors, sRGB -> linear), i.e. the correction that brings the lightest or
 * the darkest board to the palette's geometric middle. The film evens board tones; a larger correction would be a seam,
 * a gap packed with dirt or a drip, which the film does not lift (it fills them). Without two colours: 1.
 */
export function grimeFlattenBound(params: Record<string, unknown>): RGB {
  const c = params.colors as RGB[] | undefined;
  if (!c || c.length < 2) return [1, 1, 1];
  const a = srgbToLinear(c[0]), b = srgbToLinear(c[1]);
  return [0, 1, 2].map((i) => Math.sqrt(Math.max(a[i], b[i]) / Math.max(Math.min(a[i], b[i]), 1e-6))) as RGB;
}

export interface FloorSoak { from: number; to: number; rag: number; flatten: RGB; wet: number; cover: number; roughnessAdd: number; wetRoughness: number }

/** Materials pass 24 (grimeModel.handWear.edges): paint worn through at edges and corners within reach. */
export interface PaintEdgeWear { bevelRadius_m: number; edgeFrom: number; edgeTo: number; hand: number; boot: number; low: number; amp: number; metal: number; roughnessAdd: number }

export interface GrimeModel {
  aoGrime: { darken: number; roughnessAdd: number; power: number };
  heightGrime: { floorSplash_m: number; floorSplashDarken: number; splashJitter_m?: number; splashJitterScale_m?: number; sootFrom_m: number; sootTo_m: number; sootDarken: number };
  floorMask: {
    oilDarken: number; oilRoughness: number; wearLighten: number; wearRoughness: number;
    /** Materials pass 1: layout-independent floor grime drawn from the macro texture (library.json). */
    film?: { base: number; mottle: number; scale_m: number };
    stain?: { scale_m: number; threshold: number; edge: number; away: number; near: number; strength: number };
    strands?: { along_m: number; across_m: number; low: number; amp: number };
    /** Materials pass 3: dust and swarf film from the plan mask's B channel (library.json). */
    dust?: { color: RGB; strength: number; mottle: number; oilBind: number };
    /** edge: minimum width of the speck threshold in noise units; fadeFrom_m / fadeTo_m: pixel footprint on the floor over which the specks fade to their mean cover (materials pass 2). */
    litter?: { scale_m: number; cover: number; steel: RGB; steelRoughness: number; grit: RGB; gritDry?: RGB; gritWetOil?: [number, number]; gritHalo: number; edge?: number; fadeFrom_m?: number; fadeTo_m?: number };
  };
  /** roughnessAdd (materials pass 24): the oil film on the same blotches is smoother. */
  topGrime?: { darken: number; scale_m: number; from_m: number; to_m: number; roughnessAdd?: number };
  /** Materials pass 24: chipCover 0 and boot.chipCover 0 retire the random chips; `edges` puts the wear on edges and corners. */
  handWear?: { from_m: [number, number]; to_m: [number, number]; roughnessAdd: number; chipCover: number; bare: RGB; scale_m: number; edge?: number; boot?: { to_m: [number, number]; chipCover: number }; edges?: PaintEdgeWear };
  macro: { texture: string; scale_m: number; amplitude: number };
}

export interface IndexedLibrary {
  raw: MaterialLibrary;
  slots: Map<string, SlotDef>;
  factors: Map<string, FactorDef>;
}

export type ResolvedMaterial =
  | { kind: 'slot'; name: string; slot: SlotDef; tint: RGB; roughnessAdd: number; uvScale: number; uvScaleV: number; isFloor: boolean; variation?: { scale_m: number; amplitude: number } }
  | { kind: 'factor'; name: string; factor: FactorDef };

export const FLOOR_SLOTS = new Set(['mat.env.wood_block', 'mat.env.wood_plank', 'mat.env.concrete']);

/** plant.json structure.bldg.shop.floor.lineFinish.plankWidth in inches (light pass 20: the single source of the board width). */
export function plantPlankWidthIn(plant: unknown = plantRaw): number {
  const w = (plant as { structure: { 'bldg.shop': { floor: { lineFinish: { plankWidth: { in: number } } } } } }).structure['bldg.shop'].floor.lineFinish.plankWidth;
  return w.in;
}

/**
 * Repeat across the boards that shows boards of `width_in` with the texture as generated
 * (gen_textures.py woodPlank: round(tile / plankWidth_m) boards per tile).
 */
export function boardScaleAcross(s: SlotDef, width_in: number): number {
  const wm = Number((s.params as { plankWidth_m: number }).plankWidth_m);
  const texBoard_m = s.tile_m / Math.round(s.tile_m / wm);
  return texBoard_m / (width_in * 0.0254);
}

export function loadLibrary(raw: unknown): IndexedLibrary {
  const lib = raw as MaterialLibrary;
  const errors = validateLibrary(lib);
  if (errors.length) throw new Error(`materials library invalid:\n${errors.join('\n')}`);
  // derived, never stored (light pass 20): the board width shown is plant.json's
  const derive = (s: SlotDef): SlotDef => (s.boardWidthFrom === 'plant.lineFinish.plankWidth' ? { ...s, uvScaleAcross: boardScaleAcross(s, plantPlankWidthIn()) } : s);
  return { raw: lib, slots: new Map(lib.slots.map((s) => [s.id, derive(s)])), factors: new Map(lib.factorOnly.map((f) => [f.id, f])) };
}

export function validateLibrary(lib: MaterialLibrary): string[] {
  const e: string[] = [];
  if (!lib || lib.schema !== 'materials/0.1') return ['schema must be materials/0.1'];
  const ids = new Set<string>();
  for (const s of lib.slots) {
    if (ids.has(s.id)) e.push(`duplicate slot ${s.id}`);
    ids.add(s.id);
    if (!(s.tile_m > 0)) e.push(`${s.id}: tile_m must be > 0`);
    if (s.shipPx > s.px) e.push(`${s.id}: shipPx > px`);
    if ((s.px & (s.px - 1)) !== 0 || (s.shipPx & (s.shipPx - 1)) !== 0) e.push(`${s.id}: sizes must be powers of two`);
    if (!s.src) e.push(`${s.id}: missing src`);
    if (s.boardWidthFrom !== undefined && s.boardWidthFrom !== 'plant.lineFinish.plankWidth') e.push(`${s.id}: unknown boardWidthFrom ${s.boardWidthFrom}`);
    if (s.boardWidthFrom !== undefined && 'uvScaleAcross' in s) e.push(`${s.id}: uvScaleAcross is derived from boardWidthFrom, not stored`);
  }
  for (const f of lib.factorOnly) {
    if (ids.has(f.id)) e.push(`duplicate id ${f.id}`);
    ids.add(f.id);
    if (!f.src) e.push(`${f.id}: missing src`);
  }
  for (const [name, a] of Object.entries(lib.aliases)) {
    if (!lib.slots.some((s) => s.id === a.slot)) e.push(`alias ${name} -> unknown slot ${a.slot}`);
    if (ids.has(name)) e.push(`alias ${name} shadows a slot`);
    if (a.tile_m !== undefined && !(a.tile_m > 0)) e.push(`alias ${name}: tile_m must be > 0`);
    if (a.variation && !(a.variation.scale_m > 0 && a.variation.amplitude >= 0 && a.variation.amplitude < 1)) e.push(`alias ${name}: variation needs scale_m > 0 and 0 <= amplitude < 1`);
  }
  return e;
}

/** Blender/glTF duplicate suffixes (".001") are ignored. */
export function baseMaterialName(name: string): string {
  return name.replace(/\.\d{3}$/, '');
}

export function resolveMaterial(lib: IndexedLibrary, gltfName: string): ResolvedMaterial | null {
  const name = baseMaterialName(gltfName);
  const f = lib.factors.get(name);
  if (f) return { kind: 'factor', name, factor: f };
  const alias = lib.raw.aliases[name];
  const slot = lib.slots.get(alias ? alias.slot : name);
  if (!slot) return null;
  return {
    kind: 'slot', name, slot,
    tint: alias?.tint ?? [1, 1, 1],
    roughnessAdd: alias?.roughnessAdd ?? 0,
    uvScale: 1 / (alias?.tile_m ?? slot.tile_m),
    uvScaleV: (slot.uvScaleAcross ?? 1) / (alias?.tile_m ?? slot.tile_m),
    isFloor: FLOOR_SLOTS.has(slot.id),
    ...(alias?.variation ? { variation: alias.variation } : {}),
  };
}

export function textureUrls(r: ResolvedMaterial, base = ''): { albedo: string; normal: string; orm: string } | null {
  if (r.kind !== 'slot') return null;
  const s = r.slot.id;
  return { albedo: `${base}assets/tex/${s}.albedo.webp`, normal: `${base}assets/tex/${s}.normal.webp`, orm: `${base}assets/tex/${s}.orm.webp` };
}

/**
 * Options for THREE.MeshStandardMaterial. `tex` holds loaded textures (albedo in sRGB, the
 * others linear; RepeatWrapping; repeat = uvScale because UV0 is in metres). The ORM map feeds
 * aoMap (R), roughnessMap (G) and metalnessMap (B), as in glTF.
 */
export function standardMaterialOptions<T>(r: ResolvedMaterial, tex?: { albedo: T; normal: T; orm: T }): Record<string, unknown> {
  if (r.kind === 'factor') {
    const f = r.factor;
    if (f.hidden) return { visible: false };
    const o: Record<string, unknown> = { color: srgbToLinear(f.color ?? [1, 1, 1]), roughness: f.roughness ?? 1, metalness: f.metalness ?? 0 };
    if (f.emissive) Object.assign(o, { emissive: f.emissive.color, emissiveIntensity: f.emissive.strength_rel });
    return o;
  }
  const s = r.slot;
  const o: Record<string, unknown> = {
    color: r.tint,
    roughness: 1,
    metalness: 1,
    side: s.doubleSided ? 2 : 0,
    transparent: s.alphaMode === 'BLEND',
    depthWrite: s.alphaMode !== 'BLEND',
    userData: { slot: s.id, uvScale: r.uvScale, uvScaleV: r.uvScaleV, roughnessAdd: r.roughnessAdd, isFloor: r.isFloor, heightMask: s.heightMask ?? null, transmissive: !!s.transmissive },
  };
  if (tex) Object.assign(o, { map: tex.albedo, normalMap: tex.normal, roughnessMap: tex.orm, metalnessMap: tex.orm, aoMap: tex.orm });
  return o;
}

/**
 * Texture coordinate of a tiled slot texture from glTF UV0 (in metres), matching the Blender
 * material (world/blender/light_pass.py build_slot_material: Mapping node scale 1 / tile_m on
 * the Blender UV, image rows bottom-up). glTF stores v' = 1 - v and three samples with rows
 * top-down (flipY false), so Blender's image row v/t reads, top-down, 1 - v/t = v' x s + (1 - s)
 * with s = 1 / tile_m. Scaling v' alone (v' x s) shifts the texture by (1 - s) of a tile in v,
 * 3 m for the 4 m floor tiles; only slots with an integer 1 / tile_m were unaffected.
 * Returns [scaleU, scaleV, offsetU, offsetV]: uv = (u' s, v' s + 1 - s). uvScaleV (light pass 20,
 * slot uvScaleAcross): a different repeat along v; the same parity holds with s_v in v.
 */
export function tiledUVTransform(uvScale: number, uvScaleV = uvScale): [number, number, number, number] {
  return [uvScale, uvScaleV, 0, 1 - uvScaleV];
}

export function srgbToLinear(c: RGB): RGB {
  return c.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))) as RGB;
}

/**
 * Geometry-driven grime (library.json grimeModel), as a fragment snippet to splice after
 * <map_fragment> with onBeforeCompile. Inputs: bakedAO (lightmap alpha, 1 for unbaked
 * meshes), vWorldPos (metres), floorMask (texture sampled with the planar floor UV, floors
 * only), macro (tex.macro.noise sampled at vWorldPos.xz / scale_m). Uniform names are the
 * contract; values come from grimeModel.
 */
export const GRIME_GLSL = /* glsl */ `
// uniforms: uAoDarken, uAoPower, uSplashM, uSplashDarken, uSootFrom, uSootTo, uSootDarken,
//           uOilDarken, uWearLighten, uMacroAmp, uIsFloor
float occ = pow(1.0 - bakedAO, uAoPower);
diffuseColor.rgb *= 1.0 - uAoDarken * occ;
float h = vWorldPos.y;
if (uIsFloor < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.35, 0.3, 0.25), uSplashDarken * (1.0 - smoothstep(0.0, uSplashM, h)));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.25, uSootDarken * smoothstep(uSootFrom, uSootTo, h));
diffuseColor.rgb *= 1.0 + uMacroAmp * (2.0 * macro.r - 1.0);
if (uIsFloor > 0.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.25, 0.22, 0.2), uOilDarken * floorMask.r);
  diffuseColor.rgb = 1.0 - (1.0 - diffuseColor.rgb) * (1.0 - uWearLighten * floorMask.g * vec3(0.55, 0.5, 0.45));
}
// Materials pass 1 (floor film, stains, strands and litter; splash jitter; top grime; hand wear):
// world/src/lit/lit.ts fromSlot; the four floor terms are mirrored in the Blender material
// (world/blender/light_pass.py build_slot_material), the other three are not; none is in this snippet.
`;
