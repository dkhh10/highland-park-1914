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
import { loadTilingTexture } from "./lit/lit";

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

/** Garment pieces (char.worker.variants.json pieces) by detail texture; others take none. */
export const PIECE_DETAIL: Record<string, string> = {
  shirt_rolled: "tex.cloth.woven",
  shirt_long: "tex.cloth.woven",
  waistcoat: "tex.cloth.woven",
  jacket: "tex.cloth.woven",
  trousers: "tex.cloth.woven",
  braces: "tex.cloth.woven",
  cap_flat: "tex.cloth.woven",
  cap_flat_low: "tex.cloth.woven",
  cap_flat_back: "tex.cloth.woven",
  apron_long: "tex.cloth.canvas",
  apron_half: "tex.cloth.canvas",
  overalls: "tex.cloth.canvas",
};
/** Regions that are never cloth even inside a garment piece (a rolled sleeve's forearm, a cap's band is cloth). */
export const BARE_REGIONS = new Set(["skin_head", "skin_hands", "forearm_lower", "hair", "moustache", "neck", "eyes", "boots"]);
/** Library id of a future head texture set (albedo, normal); bound only when shipped. */
export const HEAD_TEXTURE_ID = "tex.head.skin";

/**
 * Detail kind per piece (texel p) and per region (texel 16 + r): 0 none, 1 woven, 2 canvas.
 * Returned as plain numbers for the test and as a 32 x 1 lookup texture for the shader.
 */
export function detailKinds(pieces: string[], regions: string[]): { piece: number[]; region: number[] } {
  const kindOf = (id: string | undefined) => (id === "tex.cloth.woven" ? 1 : id === "tex.cloth.canvas" ? 2 : 0);
  return { piece: pieces.map((p) => kindOf(PIECE_DETAIL[p])), region: regions.map((r) => (BARE_REGIONS.has(r) ? 0 : 1)) };
}

function kindTexture(k: { piece: number[]; region: number[] }): THREE.DataTexture {
  const d = new Float32Array(32 * 4);
  k.piece.forEach((v, i) => (d[i * 4] = v));
  k.region.forEach((v, i) => (d[(16 + i) * 4] = v));
  const t = new THREE.DataTexture(d, 32, 1, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** Cotangent-frame perturbation of the view normal by a tangent-space normal m sampled at coordinates uvc. */
function perturb(m: N, uvc: N, nV: N): N {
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
export function garmentDetailNodes(regionNode: N, pieceNode: N, baseRoughness: number, pieces: string[], regions: string[], onError: (m: string) => void): GarmentDetailNodes | null {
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
  const nV: N = TSL.normalView;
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
  return {
    colourMul: wv.cavity.mul(wWoven).add(cv.cavity.mul(wCanvas)).add(T.float(1).sub(wSum)),
    roughness: T.float(baseRoughness).mul(T.float(1).sub(wSum)).add(wv.rough.mul(wWoven)).add(cv.rough.mul(wCanvas)),
    normal: nV.mul(T.float(1).sub(wSum)).add(wv.n.mul(wWoven)).add(cv.n.mul(wCanvas)).normalize(),
  };
}
