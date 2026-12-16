/**
 * Baked lightmaps for the static environment (world_scene.md §9, §12 `lightmapST`).
 * Self-contained: no three.js import; the frontend passes the returned arrays and strings to
 * its own materials. Data: assets/light/shop_se.lightmap.json, written by
 * world/blender/light_pass.py --bake.
 *
 * Three atlases:
 *  - `floor`: planar top-down map of the shop floors in plant feet. uv = planarFloorUV(...);
 *    load the texture with flipY = true (three.js TextureLoader default).
 *  - `inst`: per-instance atlas for the instanced env assets. Per instance a vec4
 *    lightmapST = (scaleU, scaleV, offsetU, offsetV); uvAtlas = TEXCOORD_1 * st.xy + st.zw in
 *    glTF UV convention; load with flipY = false. Index i = i-th instance of
 *    expandEnvInstances(plant).assets[assetId].
 *  - `shell`: TEXCOORD_1 of env.bldg.shop_se.shell (non-floor faces); flipY = false.
 * Encoding (all atlases): rgb = (L / range)^(1/2.2), a = baked AO. L is the outgoing radiance of
 * a white Lambertian surface (E/π) relative to the overcast zenith radiance 1.0, so the lit
 * colour is albedo × L. In a MeshStandardMaterial whose lightMap sampling is patched to decode
 * (LIGHTMAP_DECODE_GLSL) use lightMapIntensity = π (three multiplies irradiance by albedo/π).
 */

export interface PlanarSpec {
  X0_ft: number;
  Y0_ft: number;
  W_ft: number;
  H_ft: number;
}

export interface AtlasSpec {
  file: string;
  px: [number, number];
  range: number;
  planar?: PlanarSpec;
  asset?: string;
}

export interface LightmapMeta {
  schema: 'lightmap/0.1';
  atlases: Record<'floor' | 'inst' | 'shell', AtlasSpec>;
  instances: Record<string, { atlas: 'inst'; count: number; lightmapST: [number, number, number, number][] }>;
  probes: string;
  floorMask: { file: string; px: [number, number] };
}

/** Haze of world/lighting/shop_se.json (light pass 34: no longer copied into the bake record). */
export interface HazeSpec {
  extinction_per_m: { floor: number; roof: number };
  layerSplit_ft: number;
  heightFalloff: { type: 'smoothstep'; from_ft: number; to_ft: number };
  top_ft: number;
  singleScatterAlbedo: number;
  color_linear: [number, number, number];
  anisotropy_g: number;
}

export function validateLightmapMeta(raw: unknown): string[] {
  const e: string[] = [];
  const m = raw as LightmapMeta;
  if (!m || m.schema !== 'lightmap/0.1') return ['schema must be lightmap/0.1'];
  for (const k of ['floor', 'inst', 'shell'] as const) {
    const a = m.atlases?.[k];
    if (!a) e.push(`atlas ${k} missing`);
    else if (!(a.range > 0)) e.push(`atlas ${k}: range must be > 0`);
  }
  if (!m.atlases?.floor?.planar) e.push('floor atlas needs a planar spec');
  for (const [id, v] of Object.entries(m.instances ?? {})) {
    if (v.lightmapST.length !== v.count) e.push(`${id}: ${v.lightmapST.length} rects for ${v.count} instances`);
    for (const st of v.lightmapST) {
      const [su, sv, ou, ov] = st;
      if (!(su > 0 && sv > 0 && ou >= 0 && ov >= 0 && ou + su <= 1 + 1e-6 && ov + sv <= 1 + 1e-6)) {
        e.push(`${id}: rect outside the atlas ${JSON.stringify(st)}`);
        break;
      }
    }
  }
  return e;
}

/**
 * Per-instance attribute data (InstancedBufferAttribute, itemSize 4) for one asset. Throws when
 * the instance count differs from the bake (the layout changed since the bake: re-bake).
 */
export function lightmapSTArray(meta: LightmapMeta, assetId: string, instanceCount: number): Float32Array {
  const rec = meta.instances[assetId];
  if (!rec) throw new Error(`no lightmap for ${assetId}`);
  if (rec.count !== instanceCount) throw new Error(`${assetId}: baked for ${rec.count} instances, scene has ${instanceCount}; re-run the bake`);
  const out = new Float32Array(instanceCount * 4);
  rec.lightmapST.forEach((st, i) => out.set(st, i * 4));
  return out;
}

/** Floor lightmap / floor mask UV for a plant-frame point in feet (texture flipY = true). */
export function planarFloorUV(p: PlanarSpec, Xft: number, Yft: number): [number, number] {
  return [(Xft - p.X0_ft) / p.W_ft, (Yft - p.Y0_ft) / p.H_ft];
}

/**
 * The same mapping as a 2x3 affine transform from WORLD x, z (metres) to uv, for a shader:
 * uv = (a·x + b·z + c, d·x + e·z + f). World z = −Y ft × 0.3048.
 */
export function planarFloorUVTransform(p: PlanarSpec): [number, number, number, number, number, number] {
  const ft = 0.3048;
  return [1 / (p.W_ft * ft), 0, -p.X0_ft / p.W_ft, 0, -1 / (p.H_ft * ft), -p.Y0_ft / p.H_ft];
}

/** CPU decode of one texel (0-1 values as stored) to linear L. */
export function decodeLightmap(texel: [number, number, number], range: number): [number, number, number] {
  return texel.map((v) => Math.pow(v, 2.2) * range) as [number, number, number];
}

/**
 * GLSL for three.js onBeforeCompile on instanced env meshes (WebGL2):
 * vertex: declare the attribute and scale/offset the lightmap UV;
 * fragment: decode gamma and range (uniform lightmapRange).
 */
export const LIGHTMAP_ST_VERTEX_GLSL = /* glsl */ `
attribute vec4 lightmapST;
// after #include <uv_vertex>:
//   vLightMapUv = uv1 * lightmapST.xy + lightmapST.zw;
`;

export const LIGHTMAP_DECODE_GLSL = /* glsl */ `
uniform float lightmapRange;
// replaces the lightmap sample in <lights_fragment_maps>:
//   vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
//   vec3 lightMapIrradiance = pow( lightMapTexel.rgb, vec3( 2.2 ) ) * lightmapRange * lightMapIntensity;
//   float bakedAO = lightMapTexel.a;   // feeds the grime model (materials/library.ts)
`;
