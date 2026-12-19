// Cloth detail on the near workers' garments: the tiling weave textures of world/materials/
// library.json detailTextures (tex.cloth.woven for coats, vests, shirts, trousers and cloth caps;
// tex.cloth.canvas for aprons and overalls; the knitted cap, the felt bowler, skin, hair and boots
// take none), with each texture's tile size, roughness range and normal strength from the library.
//
// The worker meshes carry no texture coordinates for this (TEXCOORD_0 = region / 16 and baked AO,
// TEXCOORD_1 = wear and piece), so the textures are projected triplanar on the REST-POSE position
// (positionGeometry: the attribute before skinning, so the weave stays on the cloth as the limbs
// move), blended by the rest-pose normal. Each projection's tangent-space normal is put into view
// space with a cotangent frame from screen derivatives of its projected coordinates (Schuler 2013),
// so it follows the skinned surface; the three are blended with the same weights. ORM: R cavity
// darkens the garment colour, G roughness maps onto the texture's roughness range.
//
// Head textures (albedo, normal) have the same data path: a detailTextures entry with id
// HEAD_TEXTURE_ID is bound on the skin_head region once its files are shipped; none exist yet.

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import libraryRaw from "../materials/library.json";
import { atlasKinds, detailKinds, HEAD_REGION, HEAD_TEXTURE_ID } from "./garmentKinds";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T = TSL as unknown as Record<string, (...a: any[]) => N>;

interface DetailEntry {
  id: string;
  tile_m: number;
  params: { roughness: [number, number]; normalStrength: number };
}
const ENTRIES = ((libraryRaw as unknown as { detailTextures?: DetailEntry[] }).detailTextures ?? []) as DetailEntry[];

export { ATLAS_BARE_REGIONS, ATLAS_NO_PIECES, atlasKinds, BARE_REGIONS, detailKinds, HEAD_TEXTURE_ID, PIECE_DETAIL } from "./garmentKinds";

function kindTexture(k: { piece: number[]; region: number[] }): THREE.DataTexture {
  const d = new Float32Array(32 * 4);
  k.piece.forEach((v, i) => (d[i * 4] = v));
  k.region.forEach((v, i) => (d[(16 + i) * 4] = v));
  const t = new THREE.DataTexture(d, 32, 1, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** Cotangent-frame perturbation of the view normal by a tangent-space normal m sampled at coordinates uvc. */
export function perturb(m: N, uvc: N, nV: N): N {
  const p: N = TSL.positionView;
  const dp1 = T.dFdx(p);
  const dp2 = T.dFdy(p);
  const du1 = T.dFdx(uvc);
  const du2 = T.dFdy(uvc);
  const dp2perp = T.cross(dp2, nV);
  const dp1perp = T.cross(nV, dp1);
  const t = dp2perp.mul(du1.x).add(dp1perp.mul(du2.x));
  const b = dp2perp.mul(du1.y).add(dp1perp.mul(du2.y));
  const inv = T.inverseSqrt(T.max(T.max(t.dot(t), b.dot(b)), 1e-20));
  return t.mul(inv).mul(m.x).add(b.mul(inv).mul(m.y)).add(nV.mul(m.z));
}

/**
 * crowd r34 follow-up 2 (coordinator, R111 near man: a black speck on the upper back of his shirt_long). Nothing
 * passes through the shirt there (the shipped b2 and b4 meshes have no torso skin). The speck needs the matched-view
 * flash and the cloth atlas normal (?clothatlas=0 removes it; the atlas tone alone does not make it; the weave, the
 * flash shadow's normal bias, NaN and a collapsed uv2 frame were each ruled out by a render): at the end of an atlas
 * fold the atlas normal is tilted away from the camera so far that the flash, which sits by the lens, lights it with
 * n.v near 0, though the surface itself faces the camera. In flash exposure that pixel prints black. Measured at the
 * speck (R111, photo mode, darkest pixel / plain shirt 124): atlas as shipped 24, geometric normal only 119. Rule: the
 * atlas may lower the facing ratio n.v to no less than VIEW_KEEP of the geometric one; below that n is lifted towards
 * the view vector. Pixels where the atlas tilts the normal towards the camera, or less than that away, are untouched.
 * VIEW_KEEP is an estimate (a shading rule, no source): 0.5 left the speck at 69, a floor of n.v = 0.3 at 32.
 */
export const VIEW_KEEP = 0.75;
export function viewClamp(n: N, nGeo: N): N {
  const v: N = T.normalize(T.negate(TSL.positionView));
  const nn: N = T.normalize(n);
  const floor: N = T.max(nGeo.dot(v), 0).mul(VIEW_KEEP);
  return T.normalize(nn.add(v.mul(T.max(floor.sub(nn.dot(v)), 0).mul(2))));
}

export interface GarmentDetailNodes {
  /** Multiplier on the garment colour (cavity). */
  colourMul: N;
  roughness: N;
  normal: N;
}

/**
 * Detail nodes for the near material, or null when the textures are not in the library or not
 * shipped. `regionNode` and `pieceNode` are the per-vertex region and piece indices.
 */
/** Loader of a tiling texture `<id>.<kind>` (lit.ts loadTilingTexture, injected by the world: this module stays free of DOM imports). */
export type TilingLoader = (id: string, kind: string, onError: (m: string) => void) => THREE.Texture | null;

export function garmentDetailNodes(loadTilingTexture: TilingLoader, regionNode: N, pieceNode: N, baseRoughness: number, pieces: string[], regions: string[], onError: (m: string) => void, baseNormal?: N): GarmentDetailNodes | null {
  const sets = ["tex.cloth.woven", "tex.cloth.canvas"].map((id) => {
    const e = ENTRIES.find((x) => x.id === id);
    if (!e) return null;
    const normal = loadTilingTexture(id, "normal", onError);
    const orm = loadTilingTexture(id, "orm", onError);
    return normal && orm ? { e, normal, orm } : null;
  });
  if (!sets[0] || !sets[1]) return null;
  const kt = kindTexture(detailKinds(pieces, regions));
  const kind = T.vertexStage(T.textureLoad(kt, T.ivec2(pieceNode, 0)).r.mul(T.textureLoad(kt, T.ivec2(regionNode.add(16), 0)).r));
  const wWoven = T.clamp(T.float(1).sub(kind.sub(1).abs()), 0, 1);
  const wCanvas = T.clamp(kind.sub(1), 0, 1);
  const pos: N = TSL.positionGeometry;
  let bf: N = (TSL.normalGeometry as N).abs().normalize();
  bf = bf.pow(4);
  bf = bf.div(bf.x.add(bf.y).add(bf.z));
  // crowd r13: the weave perturbs the cloth atlas's normal (folds, seams) when one is given
  const nV: N = baseNormal ?? TSL.normalView;
  const out = sets.map((s) => {
    const sc = 1 / s!.e.tile_m;
    const uvs = [pos.yz.mul(sc), pos.zx.mul(sc), pos.xy.mul(sc)];
    const w = [bf.x, bf.y, bf.z];
    let orm: N = T.vec3(0, 0, 0);
    let n: N = T.vec3(0, 0, 0);
    uvs.forEach((uvc, i) => {
      orm = orm.add(T.texture(s!.orm, uvc).rgb.mul(w[i]));
      const m = T.texture(s!.normal, uvc).rgb.mul(2).sub(1);
      const ms = T.vec3(m.xy.mul(s!.e.params.normalStrength), m.z);
      n = n.add(perturb(ms, uvc, nV).mul(w[i]));
    });
    const [r0, r1] = s!.e.params.roughness;
    // Cavity relative to the texture's own mean (its last mip level): the weave modulates the
    // garment colour without darkening it overall (the palette is calibrated without it).
    const mean = T.texture(s!.orm, T.vec2(0.5, 0.5)).level(16).x;
    return { cavity: orm.x.div(T.max(mean, 0.05)), rough: T.mix(T.float(r0), T.float(r1), orm.y), n: n.normalize() };
  });
  const [wv, cv] = out;
  const wSum = wWoven.add(wCanvas);
  // Head textures: bound only when the library lists HEAD_TEXTURE_ID (none shipped yet). Albedo
  // relative to its own mean multiplies the region colour, so the palette keeps the skin tone.
  let head: N = T.float(1);
  const headEntry = ENTRIES.find((x) => x.id === HEAD_TEXTURE_ID);
  const headIdx = regions.indexOf(HEAD_REGION);
  const headAlb = headEntry && headIdx >= 0 ? loadTilingTexture(HEAD_TEXTURE_ID, "albedo", onError) : null;
  if (headEntry && headAlb) {
    const sc = 1 / headEntry.tile_m;
    const a = T.texture(headAlb, pos.yz.mul(sc)).rgb.mul(bf.x).add(T.texture(headAlb, pos.zx.mul(sc)).rgb.mul(bf.y)).add(T.texture(headAlb, pos.xy.mul(sc)).rgb.mul(bf.z));
    const m = T.texture(headAlb, T.vec2(0.5, 0.5)).level(16).rgb;
    const onHead = T.vertexStage(T.select(regionNode.equal(headIdx), T.float(1), T.float(0)));
    head = T.mix(T.vec3(1, 1, 1), a.div(T.max(m, T.vec3(0.02, 0.02, 0.02))), onHead);
  }
  return {
    colourMul: wv.cavity.mul(wWoven).add(cv.cavity.mul(wCanvas)).add(T.float(1).sub(wSum)).mul(head),
    roughness: T.float(baseRoughness).mul(T.float(1).sub(wSum)).add(wv.rough.mul(wWoven)).add(cv.rough.mul(wCanvas)),
    normal: nV.mul(T.float(1).sub(wSum)).add(wv.n.mul(wWoven)).add(cv.n.mul(wCanvas)).normalize(),
  };
}

/** Tone of the cloth atlas is stored as tone / ATLAS_TONE_MAX in its B channel (gen_char_cloth.py TONE_MAX). */
export const ATLAS_TONE_MAX = 1.25;

export interface GarmentAtlasNodes {
  /** View-space normal with the atlas's folds and construction lines (the geometric normal where unbound). */
  normal: N;
  /** Albedo multiplier (seam, fold and collar shadow; mottle), 1 where unbound. */
  tone: N;
}

/**
 * crowd r13: the cloth atlas (assets/char/tex/tex.char.atlas.normal.webp; world/blender/gen_char_cloth.py)
 * sampled at TEXCOORD_2 ('uv2'): R, G the tangent-space normal (x along +u, y along +v of the glTF uv,
 * z rebuilt), B the tone. One texture sample per fragment; the tangent frame is the cotangent frame of
 * uv2's screen derivatives (perturb), so no TANGENT attribute is needed. Bound on cloth only
 * (atlasKinds): skin, hair, eyes, the braces and the felt and knitted hats keep the plain normal and tone.
 * `strength` scales the normal's x and y (1 = as generated).
 */
export function garmentAtlasNodes(tex: THREE.Texture, regionNode: N, pieceNode: N, pieces: string[], regions: string[], strength = 1): GarmentAtlasNodes {
  const kt = kindTexture(atlasKinds(pieces, regions));
  const w = T.vertexStage(T.textureLoad(kt, T.ivec2(pieceNode, 0)).r.mul(T.textureLoad(kt, T.ivec2(regionNode.add(16), 0)).r));
  const uv2: N = T.uv(2);
  const s = T.texture(tex, uv2);
  const xy = s.rg.mul(2).sub(1).mul(strength);
  const z = T.sqrt(T.max(T.float(1).sub(xy.dot(xy)), 0.0));
  const nV: N = TSL.normalView;
  const nA = perturb(T.vec3(xy.x, xy.y, z), uv2, nV);
  return {
    normal: viewClamp(T.mix(nV, nA, w), nV),
    tone: T.mix(T.float(1), s.b.mul(ATLAS_TONE_MAX), w),
  };
}
