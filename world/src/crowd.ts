// Workers drawn from the real worker assets (world_scene.md §8; assets/char):
//
// - Far crowd: one InstancedMesh per body type (and a mirrored twin) with the skinned lod2 mesh
//   of char.worker.<b>.glb, skinned on the GPU from the bone-matrix texture
//   assets/char/vat/char.worker.<b>.bones.bin (RGBA16F, row = frame, 3 texels per joint: rows
//   0-2 of pose x inverse(bind)). The per-vertex .vat.bin files are not used (not in git).
// - Near camera: SkinnedMesh clones of the same glb (lod0) with the glTF clips on an
//   AnimationMixer, for the nearest workers within the tier's distance (default 12 m, 24 men).
// - Appearance: decodeWorker() (the hash rule of world/src/workerVariant.ts) writes each worker's
//   region colours and piece flags into one look texture; region = floor(uv.x * 16), piece =
//   uv1.y; a vertex of a piece the worker does not wear is moved out of the clip volume.
// - Clip and clip time: chooseClip() in workerAnim.ts (anim_map.json rules); mirroring of
//   flow-dependent clips by a negative X scale (near: the renderer flips the winding for a
//   negative determinant; far: a twin mesh with reversed triangle winding).
// - Tools and parts in the hand: the clip's `prop` joint carries the tool asset (near: a child of
//   the bone; far: instanced, prop joint matrix decoded on the CPU from the same bone texture).
//
// Loading is progressive: the bodies are fetched as soon as the line's men are known (beside the
// first view's assets), most-used first; until a body is ready its line men are drawn as the
// stand-in man (fe-held-standins, crowdStandIn.ts) and its background men are held back, then the
// real men fade in over FADE_MS (one screen-space dissolve, opaque pipeline: dissolveRank) as the
// stand-ins fade out, the stand-in taking exactly the pixels the real man does not.

import * as THREE from "three/webgpu";
import { If, attribute, float, fract, int, ivec2, max, mix, normalLocal, normalView, output, positionLocal, screenCoordinate, select, smoothstep, sqrt, texture, textureLoad, uniform, uv, vec2, vec3, vec4, vertexStage, instancedDynamicBufferAttribute } from "three/tsl";
// crowd r23 (D124 ruling 2): the eye's specular occluded by the lids (NearCrowdMaterial.setupSpecular)
import { specularColor, specularColorBlended, specularF90 } from "three/tsl";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import animCatRaw from "../../assets/char/char.worker.anim.json";
import variantsRaw from "../../assets/char/char.worker.variants.json";
import animMapRaw from "../layout/anim_map.json";
import clipExclRaw from "../layout/clip_exclusions.json";
import { carryBody, resolvePairing, resolvePosturePairing, type ClipExclusions, type PairingCatalogue } from "./clipPairing";
import { departmentOf, postureVariant, type PostureClass } from "./crowdPosture";
import { CAP_SHAPE, capShape, capSlumpCode, coatRegions, coatTone, decodeWorker, FLAT_CAP_PIECES, SKIN_LOOK_REGIONS, SKIN_VARY, skinVary, soilExponent, soilLevel, type VariantTables, type WorkerLook } from "./workerVariant";
import { capFrames, capWsPack, CROWN_RAMP, PEAK_RAMP, WIDTH_RAMP, type CapFrame } from "./capFrame";
import { chooseClip, flowToLeft, type AnimMap, type ClipCatalogue, type ClipChoice, type WorkerLike } from "./workerAnim";
import { gltfName, loadAsset, MANIFEST, piecesAt, type LoadedAsset } from "./assets";
import { clothingAlbedoMax } from "./lit/litConstants";
import { prof } from "./perf";
import { decodeBonesHalf, halfTable } from "./bonesPack";
import { garmentAtlasNodes, garmentDetailNodes, perturb, type TilingLoader } from "./garmentDetail";
import { swapTextureImage, type SwapImage } from "./lit/textureSwap";
import { splitByPiece, wornIndex, type PieceSplit } from "./coverMask";
import atlasMetaRaw from "../../assets/char/tex/tex.char.atlas.json";
import { bodySphereTemplates, type Occluders, type SphereTemplate } from "./lighting/occluders";
import { BODY_FAR_LAYOUT, standInGeometry, standInNearMan, standInManGeometry, standInPlacement, STANDIN_STATURE_M } from "./crowdStandIn";
import { STANDIN_CLIPS, STANDIN_PLACE, STANDIN_POSES } from "./crowdStandInPoses";
import { drawFarMan, farManInView } from "./crowdCull";
import { SkinWrapLightingModel } from "./skinLight";
import { relaxHandClips } from "./handPose";
import { relaxGeometryCloth, type RelaxStats } from "./clothNormals";
const STANDIN_TABLES = { clips: STANDIN_CLIPS, place: STANDIN_PLACE };
import { applyStance, GLTF_AXES, STANCE_PARENT, STANCE_SKIP, stanceParams, type Pose, type StanceParams } from "./stanceVary";

/** Linear albedo ceiling for clothing and every look colour (litConstants.ts clothingAlbedoMax). */
const ALBEDO_MAX = clothingAlbedoMax();
/** Palette colours clamped at load ("region #hex -> linear lum"), for the crowd builder; noted once on the console. */
export const CLAMPED_ALBEDO: string[] = [];

export const ANIM_MAP = animMapRaw as unknown as AnimMap;
export const CLIPS = animCatRaw as unknown as ClipCatalogue;
export const VARIANTS = variantsRaw as unknown as VariantTables;
/** Excluded (body, clip) pairs: hand or tool head before the face (crowd r07, clipPairing.ts). */
export const CLIP_EXCLUSIONS = clipExclRaw as unknown as ClipExclusions;

const nearUrls = import.meta.glob(["../../assets/char/char.worker.b*.glb", "!../../assets/char/*.far.glb"], { query: "?url", import: "default", eager: true }) as Record<string, string>;
const boneUrls = import.meta.glob("../../assets/char/vat/*.bones.bin", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const urlEnding = (urls: Record<string, string>, tail: string) => Object.entries(urls).find(([k]) => k.endsWith(tail))?.[1] ?? null;
const clothAtlasUrls = import.meta.glob("../../assets/char/tex/tex.char.atlas.normal.webp", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const faceUrls = import.meta.glob("../../assets/char/tex/tex.char.face.webp", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const skinUrls = import.meta.glob("../../assets/char/tex/tex.char.skin.*.webp", { query: "?url", import: "default", eager: true }) as Record<string, string>;

/**
 * crowd r13: the cloth atlas of the near men (gen_char_cloth.py; tex.char.atlas.json binding): linear data,
 * glTF orientation (no flip), clamped, mipmapped. Fetched once, from Crowd.load (whose promise the world's
 * "done" waits for, so the render harness sees it decoded); the material binds the texture at once and
 * the image arrives into it (lit/textureSwap.ts).
 */
let clothAtlasTex: THREE.Texture | null | undefined;
/**
 * fe-first-view: the near men's texture files are fetched once this settles (Crowd.load sets it to the
 * body gate): the textures exist and are bound at once, their images arrive with the bodies.
 */
let charFilesAfter: Promise<void> = Promise.resolve();
let clothAtlasLoad: Promise<void> = Promise.resolve();
function clothAtlas(): THREE.Texture | null {
  if (clothAtlasTex !== undefined) return clothAtlasTex;
  const url = urlEnding(clothAtlasUrls, "/tex.char.atlas.normal.webp");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const decode = (globalThis as any).createImageBitmap as ((b: unknown, o: object) => Promise<SwapImage>) | undefined;
  if (!url || !decode) return (clothAtlasTex = null);
  const t = new THREE.Texture();
  t.name = "tex.char.atlas.normal";
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  clothAtlasLoad = charFilesAfter.then(() => fetch(url))
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((b) => decode(b, { imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" }))
    .then((bmp) => swapTextureImage(t, bmp))
    .catch((e: Error) => console.warn(`crowd: cloth atlas ${e.message}`));
  return (clothAtlasTex = t);
}

/**
 * crowd r15 (Part A): the face texture of the near men (world/blender/gen_char_faces.py; tex.char.atlas.json
 * files.face and rule.face): RGB an albedo multiplier / 2, A a mix toward the man's hair colour (brows, stubble,
 * hairline), over the head chart rect of TEXCOORD_2, one stacked tile per face variant. Fetched like the cloth
 * atlas (Crowd.load waits for it); linear data, glTF orientation, clamped, mipmapped.
 */
interface FaceMeta { file: string; rect: [number, number, number, number]; variants: number; regions: string[]; px: [number, number]; faces?: number; moustacheTiles?: boolean }
const FACE_META = ((atlasMetaRaw as unknown as { files?: { face?: FaceMeta } }).files?.face) ?? null;
let faceTex: THREE.Texture | null | undefined;
const MOUSTACHE_BIT = FACE_META?.moustacheTiles && VARIANTS.pieces.includes("moustache") ? 1 << VARIANTS.pieces.indexOf("moustache") : 0;
let faceLoad: Promise<void> = Promise.resolve();
function faceTexture(): THREE.Texture | null {
  if (faceTex !== undefined) return faceTex;
  const url = urlEnding(faceUrls, "/tex.char.face.webp");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const decode = (globalThis as any).createImageBitmap as ((b: unknown, o: object) => Promise<SwapImage>) | undefined;
  if (!url || !decode || !FACE_META) return (faceTex = null);
  const t = new THREE.Texture();
  t.name = "tex.char.face";
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  faceLoad = charFilesAfter.then(() => fetch(url))
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((b) => decode(b, { imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" }))
    .then((bmp) => swapTextureImage(t, bmp))
    .catch((e: Error) => console.warn(`crowd: face texture ${e.message}`));
  return (faceTex = t);
}

/**
 * crowd r21 (D104, D117): the shared skin textures of the new head part (world/blender/char_head.py; tex.char.atlas.json
 * files.skin) at TEXCOORD_2 of the vertices flagged in TEXCOORD_0.x ((region + 0.75) / 16). Albedo: one tile per face
 * variant, stacked; RGB an albedo multiplier / 2 on the man's skin colour (absolute colour on the eyes), A a mix toward
 * his hair colour. Packed: tangent normal x, y, AO, roughness. Linear data, glTF orientation, clamped, mipmapped.
 */
interface SkinMeta { albedoEncoding?: string; albedo: string; packed: string; albedoPx: [number, number]; packedPx: [number, number]; tiles: number; faces: number; moustacheTiles?: boolean }
const SKIN_META = ((atlasMetaRaw as unknown as { files?: { skin?: SkinMeta } }).files?.skin) ?? null;
const skinTex: { albedo?: THREE.Texture | null; packed?: THREE.Texture | null } = {};
const skinLoads: Promise<void>[] = [];
function linearTexture(urls: Record<string, string>, file: string, srgb = false): THREE.Texture | null {
  const url = urlEnding(urls, "/" + file);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const decode = (globalThis as any).createImageBitmap as ((b: unknown, o: object) => Promise<SwapImage>) | undefined;
  if (!url || !decode) return null;
  const t = new THREE.Texture();
  t.name = file.replace(/\.webp$/, "");
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  skinLoads.push(charFilesAfter.then(() => fetch(url))
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((b) => decode(b, { imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" }))
    .then((bmp) => swapTextureImage(t, bmp))
    .catch((e: Error) => console.warn(`crowd: ${file} ${e.message}`)));
  return t;
}
function skinTextures(): { albedo: THREE.Texture; packed: THREE.Texture } | null {
  if (skinTex.albedo === undefined) {
    // crowd r21 fix round: the albedo's RGB is stored sRGB-encoded (tex.char.atlas.json files.skin.albedoEncoding)
    skinTex.albedo = SKIN_META ? linearTexture(skinUrls, "tex.char.skin.albedo.webp", SKIN_META.albedoEncoding?.startsWith("sRGB") ?? false) : null;
    skinTex.packed = SKIN_META ? linearTexture(skinUrls, "tex.char.skin.packed.webp") : null;
  }
  return skinTex.albedo && skinTex.packed ? { albedo: skinTex.albedo, packed: skinTex.packed } : null;
}

const MANIFEST_IDS = new Set(MANIFEST.map((e) => e.id));
const N_REGIONS = 16;
const LOOK_W = N_REGIONS + 24; // 16 region colours, then one flag texel per piece (up to 24; crowd r38: 20 pieces)
const LOOK_ROWS = 1024;

/** One worker to draw this frame, placed by world.ts. */
export interface CrowdWorker {
  w: WorkerLike;
  /** Feet position (world) and yaw (rotation about +Y; the asset faces +Z). */
  pos: [number, number, number];
  yaw: number;
  /** Flow direction of his line (world XZ), for mirroring flow-dependent clips. */
  flow: [number, number];
  /**
   * Background layer man (D014, not simulated): body given by the placement (not the id hash),
   * one looping idle-safe clip on the decorative clock with a phase offset. Near the camera he
   * takes a near rig under the same distance rule as the simulated men (D021); never a proxy.
   */
  /** posture: his class in the current state (background.ts, crowdPosture.ts backgroundPostureClasses); absent = his own draw. */
  fixed?: { clip: string; phaseS: number; body: string; posture?: PostureClass };
  /**
   * Posture variant (D015 depth stagger, world/layout/crowd_stagger.json): pattern[i mod 4] of his
   * station index on the line; absent = the hash rule of char.worker.anim.json `clipVariants`.
   */
  variant?: string;
}

function fnv1a32(s: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(s)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function fmix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Crowd r12 (QA round 10, W02: "the whole row in one identical stance"): a per-man stance offset that survives
 * instancing, because it is in the root transform, not in the clip. Each man standing at his work is turned by a
 * seeded STANCE_YAW_DEG (uniform in +-max) about a vertical axis through his hands' work point, STANCE_PIVOT_M in
 * front of his feet: the feet and hips swing round and turn, the hands stay on the work (a hand 15 cm to the side
 * of the pivot moves 15 cm x sin 4 deg = 1 cm). Walk and carry clips are not turned (they would crab). Estimates:
 * 0.42 m is the median work reach of the at-line clips (stand-off 16 to 18 in from the line centre less the hand's
 * reach beyond it); +-4 deg keeps the shoulder within 3 cm of its measured place (the neighbour tables, 21.2 in
 * spacing). u = fmix32(fnv1a32(id) ^ 0x5bd1e995) / 2^32, yaw = (2u - 1) * max.
 */
export const STANCE_YAW_DEG = 4.0;
export const STANCE_PIVOT_M = 0.42;
export function stanceYaw(workerId: string): number {
  const u = fmix32((fnv1a32(workerId) ^ 0x5bd1e995) >>> 0) / 4294967296;
  return ((2 * u - 1) * STANCE_YAW_DEG * Math.PI) / 180;
}
/** Root (feet) position and yaw after the stance turn about the work point (see STANCE_YAW_DEG). */
export function stanceRoot(pos: [number, number, number], yaw: number, workerId: string): { pos: [number, number, number]; yaw: number } {
  const d = stanceYaw(workerId);
  const px = pos[0] + Math.sin(yaw) * STANCE_PIVOT_M;
  const pz = pos[2] + Math.cos(yaw) * STANCE_PIVOT_M;
  const y2 = yaw + d;
  return { pos: [px - Math.sin(y2) * STANCE_PIVOT_M, pos[1], pz - Math.cos(y2) * STANCE_PIVOT_M], yaw: y2 };
}

const VARIANT_NAMES = ["v0", "v1", "v2"];
/** WorkerDraw.variant value: play the body's own posture variant (char.worker.anim.json bodies.<b>.postureVariant). */
export const OWN_VARIANT = "own";
/** char.worker.anim.json clipVariants rule for a man with no station index: v = [v0,v1,v2][floor(u*3)], u = fmix32(fnv1a32(id) ^ 0x7F4A7C15) / 2^32. */
export function hashVariant(workerId: string): string {
  const u = fmix32((fnv1a32(workerId) ^ 0x7f4a7c15) >>> 0) / 4294967296;
  return VARIANT_NAMES[Math.min(2, Math.floor(u * 3))];
}

/**
 * Crowd r08 (QA round 08, W02 and W03: neighbours at the same operation stood as clones). For men
 * who play their body's own posture variant (OWN_VARIANT, State A), in line order: when the man
 * before him on the same line plays the same base clip in the same variant, he takes another
 * variant, the one with the least depth change first (v0 <-> v2, v1 -> v0). Rows are in line order;
 * returns worker id -> variant for every row. Pure; the caller resolves exclusions afterwards.
 */
export const NEIGHBOUR_ALT: Record<string, string[]> = { v0: ["v2", "v1"], v1: ["v0", "v2"], v2: ["v0", "v1"] };
/**
 * Crowd r09 (QA round 09 R001: a forearm through the neighbour's arm). Measured share of pair-phases with an arm
 * in the neighbour, per clip, keyed "<variant of the man on the right>|<variant of the man on his left>"
 * (clip_exclusions.json neighbourCollision.clips, diag_arms_r09.py --pairs).
 */
export type NeighbourCollision = Record<string, Record<string, number>>;
/** The man's left (asset +X) in world XZ for a yaw about +Y: (cos yaw, -sin yaw). */
export function leftOf(pos: [number, number, number], yaw: number): number {
  return pos[0] * Math.cos(yaw) - pos[2] * Math.sin(yaw);
}
/**
 * Crowd r10 (QA round 09 R001: the arm through the neighbour came from two men on DIFFERENT clips, wait and
 * magnet). Measured share of pair-phases with an arm in the neighbour for two men on different clips,
 * keyed "<clip of the man on the right>|<clip of the man on his left>", then "<variant right>|<variant left>"
 * (clip_exclusions.json neighbourCollision.mixed, build/r10/neighbours_mixed.py).
 */
export type NeighbourCollisionMixed = Record<string, Record<string, number>>;
/**
 * Crowd r24 (D130 ruling 4, QA round 13: "every man in a row holds one posture"). A run of men on the same 27 in brace
 * clips takes the five brace stances (char_rig.py BRACE_ONLY_VARIANTS: v3 low on bent knees, v4 stooped on straight
 * legs; v0, v1, v2) in this cycle, listed from the man on the left to the man on his right, so no two neighbours share
 * one. The cycle is the one of least measured man-against-man overlap of the 24 (check_workers.py --crowding with
 * HP_RIG_EXPT, every ordered variant pair at the station pitch: 29 of 198 posed pairs against 46 of 198 for the
 * bodies' own variants). Bodies without a variant clip fall back to their own clip (variantClip).
 * Crowd r25 (D137 ruling 1: men through men at R108, W02, W05): the cycle is v0, v2 only. Measured in the rendered scenes
 * (world/blender/diag_brace_cycle.py on the who records of R108, W02 and W05 at t = 1800, 1802, 1805, 1807, 1810: 64
 * neighbouring brace pairs re-posed with every ordered stance pair at their own roots and times; left|right, vertices
 * inside a neighbour summed over the 64): v3 went into his neighbour on either side whatever the order (v1|v3 5436,
 * v4|v3 2153, v3|v1 882, v3|v0 744, v0|v3 635), and no five-stance order with v0 and v3 apart did better than the r24 one;
 * v1 on the left went into every neighbour (v1|v0 669, v1|v4 561, v1|v2 559); v4|v0 135, v4|v2 92; v0|v2 and v2|v0 0.
 * Then check_workers.py --scene over the same 15 records, branch against main (build/r25): with v0, v1, v4, v2 R108 at
 * t = 1800 read 2 pairs, 67 vertices, 41 mm (v1 left of v4); with v0, v4, v2 2 pairs, 9 vertices, 7 mm, 275 within
 * 30 mm; with v0, v2 1 pair, 8 vertices, 7 mm, 183 within 30 mm (the pre-r24 figures were 1, 8, 7 mm, 192), five-frame
 * means at R108 2.6 vertices against main's 32.4. The other stances' clips stay baked and unplayed in brace rows (the
 * first man of a run keeps his own variant, which can be v1). Measured with the r25 brace gaze (char_clips look).
 * Crowd r27 (QA round 15 N5: two stances read as one straight-legged stoop at W02): v3 and v4 re-made with v0's and
 * v2's arms and other legs and trunk (char_rig VARIANTS: v3 deep knees and upright, v4 a long step). Same scan on main's
 * 15 records (64 pairs; left|right vertices inside, within 30 mm): v0|v4 0 / 143, v4|v2 0 / 181, v2|v0 0 / 209: the
 * cycle v0, v4, v2 has no vertex inside on any step and 177.7 within 30 mm a step (211.0 for v0, v2). The four-stance
 * v0, v3, v4, v2 also had none inside but 299.8 within 30 mm, and the re-made v3 puts a hand before the face of b1, b3
 * and b5 on the bolt (renders/dev/crowd/r27/face_cover.json), so the pairing rule would take it from the W02 near men
 * anyway. A first man in v1 (outside the cycle) counts as v0 (BRACE_ROW_ENTRY): his right neighbour then takes v4
 * (v1|v4 104 vertices, against v1|v0 667 before), his left v2 (v2|v1 0).
 */
export const BRACE_ROW = ["v0", "v4", "v2"];
export const BRACE_ROW_ENTRY: Record<string, string> = { v1: "v0" };
export const BRACE_ROW_CLIP = /^fasten\.brace\.[a-z]+\.h27$/;
export function spreadNeighbourVariants(
  rows: { id: string; transport: string | null; clip: string | null; own: string; left?: number }[],
  collide: NeighbourCollision = {},
  mixed: NeighbourCollisionMixed = {},
): Map<string, string> {
  const out = new Map<string, string>();
  let prev: { transport: string | null; clip: string | null; v: string; left?: number } | null = null;
  for (const r of rows) {
    let v = r.own;
    const same = prev && r.clip && prev.clip === r.clip && prev.transport === r.transport;
    // crowd r24: a brace man beside a brace man takes the next stance of BRACE_ROW (the bolt and screw clips are one
    // family here); the first of a run keeps the rules below (his own variant, the measured tables)
    if (r.clip && BRACE_ROW_CLIP.test(r.clip) && prev && prev.clip && BRACE_ROW_CLIP.test(prev.clip) && prev.transport === r.transport) {
      // the cycle runs left to right: a man to the right of the one before him takes the next stance, a man to his
      // left the one before (leftOf; the measure's pairs are directed)
      const step = prev.left !== undefined && r.left !== undefined && r.left > prev.left ? BRACE_ROW.length - 1 : 1;
      v = BRACE_ROW[(Math.max(0, BRACE_ROW.indexOf(BRACE_ROW_ENTRY[prev.v] ?? prev.v)) + step) % BRACE_ROW.length];
      out.set(r.id, v);
      prev = { transport: r.transport, clip: r.clip, v, left: r.left };
      continue;
    }
    if (same && prev!.v === v) v = (NEIGHBOUR_ALT[v] ?? ["v0"]).find((a) => a !== prev!.v) ?? v;
    // crowd r09: on a clip with a measured neighbour table, the variant with the least share of arm-in-neighbour
    // pair-phases against the man before him (ties: the spread choice above, then one that differs from his)
    let tab = same && r.clip ? collide[r.clip] : undefined;
    // crowd r10: two men on different clips on the same line take the mixed table of their clip pair
    if (!tab && prev && r.clip && prev.clip && prev.clip !== r.clip && prev.transport === r.transport && prev.left !== undefined && r.left !== undefined) {
      tab = mixed[r.left > prev.left ? `${prev.clip}|${r.clip}` : `${r.clip}|${prev.clip}`];
    }
    if (tab && prev!.left !== undefined && r.left !== undefined) {
      const share = (a: string) => {
        const k = r.left! > prev!.left! ? `${prev!.v}|${a}` : `${a}|${prev!.v}`;
        return tab![k] ?? 1;
      };
      const cands = [v, ...(NEIGHBOUR_ALT[v] ?? [])].filter((a, i, l) => l.indexOf(a) === i);
      let best = v;
      for (const a of cands) {
        const d = share(a) - share(best);
        if (d < -1e-9 || (Math.abs(d) <= 1e-9 && best === prev!.v && a !== prev!.v)) best = a;
      }
      v = best;
    }
    out.set(r.id, v);
    prev = { transport: r.transport, clip: r.clip, v, left: r.left };
  }
  return out;
}

type BodyVariants = Record<string, Record<string, string>>;
/** The clip a body plays for `clip` in posture variant `v` (bodies.<b>.clipVariants), else the clip itself. */
export function variantClip(bodyId: string, clip: string, v: string): string {
  const cv = (CLIPS.bodies[bodyId] as unknown as { clipVariants?: BodyVariants } | undefined)?.clipVariants;
  const name = cv?.[clip]?.[v];
  return name && CLIPS.clips[name] && CLIPS.bodies[bodyId].bones.clips[name] ? name : clip;
}

/** Wall ms over which the men of a newly loaded body fade in (QA round 07 N7.3; 0 = at once). */
export const FADE_MS = 600;

interface Body {
  id: string;
  ready: boolean;
  /** performance.now() when the body became drawable (warm-up done); drives the fade-in. */
  readyAt: number;
  /** Fade-in of this body's far men (0..1), read by its far material. */
  appear: { value: number };
  failed: string | null;
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  bones: THREE.DataTexture;
  bonesH: Uint16Array; // CPU copy of the bone texture, RGBA16F halfs (prop joint for far tools, occluder spheres; read through HALF)
  width: number;
  propBind: THREE.Matrix4; // bind matrix of the prop joint (inverse of its inverse-bind)
  /** Light pass 14: the body's occluder spheres in the rest pose (lighting/occluders.ts). */
  spheres: SphereTemplate[];
  far: [FarSet, FarSet]; // normal, mirrored
  nearPool: NearMan[];
  bytes: number;
  ms: number;
}

interface FarSet {
  mesh: THREE.InstancedMesh;
  anim: THREE.InstancedBufferAttribute; // rowA, rowB, blend, look row
  count: number;
}

interface NearMan {
  root: THREE.Object3D;
  /** The man's lod0 meshes and their full (every alternative garment) geometry. */
  meshes: { mesh: THREE.SkinnedMesh; full: THREE.BufferGeometry }[];
  /** Piece mask his meshes are drawn with (-1: full geometry). */
  mask: number;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  current: string | null;
  lookRow: { value: number };
  propBone: THREE.Object3D | null;
  propHolder: THREE.Group;
  propId: string | null;
  inUse: boolean;
  mirrored: boolean;
  /** crowd r22: his bones by rig name (parent-first) and the armature node's frame, for the stance variation. */
  stance?: { bones: [string, THREE.Bone][]; frame: THREE.Matrix4; axes: typeof GLTF_AXES; base?: THREE.Quaternion[]; hipsPos?: THREE.Vector3 };
}

/**
 * Clip choice of a background-layer man (D014): his placement's looping clip on the decorative
 * clock (stops while paused) with his phase offset; the fixed pose of world_scene §7 above 200x.
 */
function fixedClip(f: { clip: string; phaseS: number }, mode: "clip" | "pooled" | "pose", wallS: number): ClipChoice {
  let name = f.clip;
  let clip = CLIPS.clips[name];
  let gap: string | null = null;
  if (!clip || !clip.loop) {
    gap = `background clip ${name} ${clip ? "does not loop" : "not in the catalogue"}: idle.stand`;
    name = "idle.stand";
    clip = CLIPS.clips[name];
  }
  const t = mode === "pose" ? clip.duration_s * 0.5 : (wallS + f.phaseS) % clip.duration_s;
  const prop = clip.prop && clip.prop !== "unit" && clip.prop !== "part" ? clip.prop : null;
  return { clip: name, t, prop, toolPart: null, propShown: !!prop && clip.propVisible.some(([a, b]) => t >= a && t <= b), flowDependent: false, rate: 1, clamped: false, op: null, gap };
}

/** Region colour and piece visibility for a look row; shared by the near and far materials. */
// The TSL type declarations do not cover swizzles of dynamic attributes and int indexing of
// textureLoad well; the node graph below is built through an untyped view of the same functions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const L: Record<string, (...a: any[]) => N> = { attribute, float, fract, int, ivec2, max, mix, select, smoothstep, sqrt, texture, textureLoad, uniform, uv, vec2, vec3, vec4, vertexStage, instancedDynamicBufferAttribute } as any;
const posL = positionLocal as N;
const norL = normalLocal as N;

function lookNodes(look: THREE.DataTexture, row: N, packedWear: boolean): { colour: N; shown: N; cap: N } {
  const r = L.int(row);
  // Per vertex, then interpolated: a per-fragment floor(uv.x * 16) across a triangle spanning two
  // regions (neck 12 -> skin_head 0) walks through every region in between (dark rings).
  const region = L.int(L.uv().x.mul(N_REGIONS).floor());
  // Wear and grime per vertex (crowd builder, char_mh_build.py _wear: COLOR_0.a, 1 = clean down
  // to 0.55) multiplies the region colour, near and far alike. The far crowd carries it in uv1.x
  // (makeFar): a ninth vertex buffer (colour + instance matrix + anim) exceeds the 8 that WebGPU
  // guarantees (mobile devices: pipeline creation fails).
  const wear = packedWear ? L.uv(1).x : L.attribute("color", "vec4").w;
  // crowd r38: the man's own soiling deepens the built wear, per region (workerVariant.ts SOIL: the exponent rides in the
  // region texel's alpha, 1 = as built)
  const rt = L.textureLoad(look, L.ivec2(region, r));
  const colour = L.vertexStage(rt.rgb.mul(L.max(wear, 0.001).pow(L.max(rt.a, 1))));
  const piece = L.int(L.uv(1).y.add(0.5));
  // crowd r31: one load of the piece texel; .r = shown, .gba = the man's cap shape on a flat-cap piece (capDeform)
  const texel = L.textureLoad(look, L.ivec2(piece.add(N_REGIONS), r)).toVar("pieceTexel");
  return { colour, shown: texel.r, cap: texel.gba };
}

/**
 * Crowd r31: the man's own flat cap (workerVariant.ts capShape; QA round 16 N4). The worn flat-cap piece's vertices,
 * in bind space before skinning (the cap is skinned to the head bone alone), are reshaped about the piece's band
 * frame (capFrame.ts capFrames, computed once per mesh at load): the upper crown raised by hs and its bulge outside
 * the band ellipse drawn in to ws, the peak beyond the band's front reach lengthened by pl. Same arithmetic as
 * capFrame.ts deformCapPoint (the reference the clearance check runs). ALU only: the shape comes from the piece texel
 * lookNodes already loads, the frame from uniforms. Normals are left as built. on: 1 on the worn flat cap's vertices.
 */
function capDeform(p: N, k: N, c4: N, n4: N, f4: N, t4: N, on: N, wsMin: number, shown: N, far = false): N {
  const c = c4.xyz, rf = c4.w, n = n4.xyz, rs = n4.w, f = f4.xyz, top = f4.w;
  // crowd r39: t4 = (tanS, hsMax, wsMax, plMax), the piece's fit limits (capFrame.ts capFit, fitShape)
  const tanS = t4.x;
  // the far meshes keep the r32 shape (capFrame.ts fitShape)
  // t4.z = 2 * round(1024 * wsLo) + wsMax (capFrame.ts capWsPack): wsLo, the head's floor under the narrowed crown
  const wsK = t4.z.mul(0.5).floor(), wsMaxU = t4.z.sub(wsK.mul(2)), wsLo = wsK.div(1024);
  const ws = far ? k.x.max(wsMin).max(wsLo) : k.x.max(wsMin).min(wsMaxU.max(wsMin)).max(wsLo), hs = far ? k.y : k.y.min(t4.y), pl = far ? k.z : k.z.min(t4.w);
  const WR = far ? CROWN_RAMP : WIDTH_RAMP;
  const d = p.sub(c);
  const h = d.dot(n);
  const r = d.sub(n.mul(h));
  const sd = n.cross(f);
  const h0 = top.mul(CROWN_RAMP[0]);
  const tC = L.smoothstep(h0, top.mul(CROWN_RAMP[1]), h);
  const kb = L.float(1).add(ws.sub(1).mul(L.smoothstep(top.mul(WR[0]), top.mul(WR[1]), h)));
  const fr = r.dot(f), sr = r.dot(sd);
  const rl = L.sqrt(fr.mul(fr).add(sr.mul(sr))).max(1e-6);
  const ef = fr.div(rf), es = sr.div(rs);
  const e = L.sqrt(ef.mul(ef).add(es.mul(es))).max(1e-6);
  const rb = rl.div(e);
  const kr = rl.sub(L.max(rl.sub(rb), 0).mul(L.float(1).sub(kb))).div(rl);
  const pk = L.float(1).sub(L.smoothstep(0.004, 0.02, h)).mul(L.smoothstep(rf.add(PEAK_RAMP[0]), rf.add(PEAK_RAMP[1]), fr));
  const ext = L.max(fr.sub(rf), 0).mul(pl.sub(1)).mul(pk);
  const hn = h.add(hs.sub(1).mul(L.max(h.sub(h0), 0)).mul(top.div(top.sub(h0).max(1e-4))).mul(tC)).sub(ext.mul(tanS));
  // crowd r32: the crown's slump (capFrame.ts deformCapPoint): fx forward, sx sideways, from the code in shown (.r)
  const code = shown.sub(1).mul(256).round().clamp(0, 255);
  const qs = code.div(16).floor();
  const fx = code.sub(qs.mul(16)).div(15).mul(CAP_SHAPE.slump.fx);
  const sx = qs.div(7.5).sub(1).mul(CAP_SHAPE.slump.sx);
  const q0 = r.mul(kr).add(f.mul(ext));
  const ql = L.sqrt(q0.dot(q0)).max(1e-6);
  const dn = q0.div(ql);
  const q = dn.mul(ql.add(L.max(dn.dot(f).mul(fx).add(dn.dot(sd).mul(sx)), 0).mul(tC)));
  const out = c.add(n.mul(hn)).add(q);
  // a piece the man does not wear: out of the clip volume (hidePieces; rehideSkinned after skinning)
  return L.select(shown.lessThan(0.5), L.vec3(0, -1.0e4, 0), L.select(on.greaterThan(0.5), out, p));
}

/** The flat-cap pieces' indices in the variant tables (capShape applies to them). */
const FLAT_CAP_IDX = FLAT_CAP_PIECES.map((p) => VARIANTS.pieces.indexOf(p));
/** Band frames of a mesh's flat-cap pieces, once per geometry (capFrame.ts). */
const capFrameCache = new WeakMap<THREE.BufferGeometry, Map<number, CapFrame>>();
function capFramesOf(g: THREE.BufferGeometry): Map<number, CapFrame> {
  let m = capFrameCache.get(g);
  if (m) return m;
  const pos = g.getAttribute("position"), u0 = g.getAttribute("uv"), u1 = g.getAttribute("uv1");
  if (!pos || !u0 || !u1) m = new Map();
  else {
    const xyz = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { xyz[i * 3] = pos.getX(i); xyz[i * 3 + 1] = pos.getY(i); xyz[i * 3 + 2] = pos.getZ(i); }
    const reg = (i: number) => Math.floor(u0.getX(i) * N_REGIONS), pc = (i: number) => Math.round(u1.getY(i));
    const hair = CLIPS.regions.indexOf("hair"), scalp = CLIPS.regions.indexOf("skin_head"), bodyPc = VARIANTS.pieces.indexOf("body");
    // crowd r39: with the head under it, for the fit limits (capFrame.ts capFit)
    m = capFrames(xyz, pos.count, reg, pc, FLAT_CAP_IDX.filter((i) => i >= 0), CLIPS.regions.indexOf("cap_band"), CLIPS.regions.indexOf("cap"), R39.capFit ? (i) => pc(i) === bodyPc && (reg(i) === hair || reg(i) === scalp) : undefined);
    if (!R39.capFloor) for (const fr of m.values()) { fr.wsLo = 0; fr.wsLoFar = 0; }
  }
  capFrameCache.set(g, m);
  return m;
}
/** A frame as the shader's four vec4 (c, rf | n, rs | f, top | tanS, hsMax, wsMax and wsLo packed, plMax). far: the far
 * meshes' head floor (wsLoFar, their crown ramp). */
function capFrameVec(fr: CapFrame | undefined, far = false): [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4] {
  if (!fr) return [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 1, 0, 1), new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(0, 1e3, 1, 1e3)];
  return [new THREE.Vector4(...fr.c, fr.rf), new THREE.Vector4(...fr.n, fr.rs), new THREE.Vector4(...fr.f, fr.top), new THREE.Vector4(fr.tanS, fr.hsMax ?? 1e3, capWsPack(fr.wsMax ?? 1, (far ? fr.wsLoFar : fr.wsLo) ?? 0), fr.plMax ?? 1e3)];
}
const NO_CAP = capFrameVec(undefined);

/**
 * Per-vertex ambient occlusion baked by the crowd builder into TEXCOORD_0.y (rest pose,
 * hemisphere rays; 1 = open; char_mh_build.py step 7). It occludes the indirect light (the probe
 * term) only, as material AO does; the key light's own shadow handles the direct part.
 */
function bakedAO(): N {
  return L.vertexStage(L.uv().y).clamp(0, 1);
}

/**
 * Light pass 14 (D075 ruling 1, replaces the crowd r11 FACE_CAVITY albedo factor): skin has one
 * ambient occlusion, on indirect light only. The baked per-vertex AO (with the eye-socket, lid,
 * nose and mouth cavity term of char_cavity.py) stays the aoNode (indirect light only); the albedo
 * is no longer darkened by it (that also darkened the key light and the flash), and the screen-
 * space GTAO of the post pass, which multiplies the whole colour, is kept off skin: the material
 * writes alpha 0 on skin regions and photo1914.ts weights the GTAO factor by the scene alpha.
 */
const SKIN_REGIONS = ["skin_head", "eyes", "skin_hands"];
function skinMask(): N {
  const region = L.int(L.uv().x.mul(N_REGIONS).floor());
  const ids = SKIN_REGIONS.map((n) => CLIPS.regions.indexOf(n)).filter((i) => i >= 0);
  // 1 on a skin region, 0 elsewhere (one select per region; no bool constructor in this TSL build)
  let skin: N = L.float(0);
  for (const i of ids) skin = L.select(region.equal(L.int(i)), L.float(1), skin);
  return skin;
}
/** Output with alpha 0 on skin: the post pass keeps GTAO off those pixels (photo1914.ts aoWeighted). */
function skinAlphaOutput(): N {
  return L.vec4((output as unknown as N).rgb, L.float(1).sub(skinMask()));
}

/**
 * Light pass 35a (K2), diagnosis only, read once from the URL (no uniform, no shader change without it):
 * ?crowddiag=albedo draws the men's final albedo (colorNode after wear, weave, cloth atlas tone, face and
 * skin), encoded albedo^(1/2.2), for World.lightTest({ albedo: true }) (raw post); ?crowddiag=white lights
 * the men with albedo 1, so a flash difference capture reads E/pi on them directly.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CROWD_DIAG = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "").get("crowddiag");
/** crowd r39b (D239 bisect): off switches of the r39 runtime features, ?clothrelax=0, ?handrelax=0, ?capfloor=0 (no head
 * floor under the narrowed crown), ?capfit=0 (no fit limits at all: the r32 cap shapes). Diagnostic only. */
const R39_OFF = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "");
const R39 = { clothRelax: R39_OFF.get("clothrelax") !== "0", handRelax: R39_OFF.get("handrelax") !== "0", capFloor: R39_OFF.get("capfloor") !== "0", capFit: R39_OFF.get("capfit") !== "0" };
function applyCrowdDiag(m: THREE.MeshStandardNodeMaterial): void {
  if (CROWD_DIAG === "white") m.colorNode = L.vec3(1, 1, 1);
  else if (CROWD_DIAG === "albedo") m.outputNode = L.vec4((L.max(m.colorNode as N, L.vec3(0, 0, 0)) as N).pow(L.vec3(1 / 2.2, 1 / 2.2, 1 / 2.2)), 1);
}

/**
 * crowd r15: the face texture on the head regions (FACE_META.regions): c = mix(c * 2 * T.rgb, hair, T.a), T sampled
 * at the man's variant tile (look row: G of the body piece's flag texel) of the head chart rect of uv2. Albedo
 * only: no lighting term changes.
 */
function faceNodes(tex: THREE.Texture, base: N, look: THREE.DataTexture, row: N, regionN: N): N {
  const m = FACE_META!;
  const [x0, y0, w, h] = m.rect;
  const r = L.int(row);
  const variant = L.textureLoad(look, L.ivec2(L.int(N_REGIONS + VARIANTS.pieces.indexOf("body")), r)).g;
  const uv2: N = L.uv(2);
  const tx = uv2.x.sub(x0).div(w);
  const halfTexel = 0.5 / (m.px[1] / m.variants);
  const ty = uv2.y.sub(1 - y0 - h).div(h).clamp(halfTexel, 1 - halfTexel);
  const s = L.texture(tex, L.vec2(tx, variant.add(ty).div(m.variants)));
  const hairIdx = CLIPS.regions.indexOf("hair");
  const hair = L.textureLoad(look, L.ivec2(L.int(hairIdx), r)).rgb;
  const faced = L.mix(base.mul(s.rgb.mul(2)), hair, s.a);
  return L.mix(base, faced, headVary(regionN).x);
}

/**
 * crowd r21: the per-vertex head switches in ONE interpolated vec3 (WebGPU allows 16 vertex outputs; one float
 * varying each for the face texture, the skin flag and the eye took the near material to 17): x = a face-texture
 * region (FACE_META.regions), y = a flagged skin vertex of the new head part (fract(16 uv0.x) > 0.625: 12-bit
 * TEXCOORD_0 puts the plain vertices at 0.5 +- 0.002, the flagged at 0.75), z = the eyes region.
 */
const headVaryCache = new WeakMap<object, N>();
function headVary(regionN: N): N {
  let v = headVaryCache.get(regionN);
  if (v) return v;
  const ids = (FACE_META?.regions ?? []).map((n) => CLIPS.regions.indexOf(n)).filter((i) => i >= 0);
  let on: N = L.float(0);
  for (const i of ids) on = L.select(regionN.equal(L.int(i)), L.float(1), on);
  const flag = L.select(L.fract(L.uv().x.mul(N_REGIONS)).greaterThan(0.625), L.float(1), L.float(0));
  const eye = L.select(regionN.equal(L.int(CLIPS.regions.indexOf("eyes"))), L.float(1), L.float(0));
  v = L.vertexStage(L.vec3(on, flag, eye));
  headVaryCache.set(regionN, v);
  return v;
}

/**
 * crowd r21: the shared skin textures on the flagged vertices of the new head part (char_head.py). Branches inside
 * the near material (no draw added): colour = eyes ? A.rgb : mix(c x 2 A.rgb, hair, A.a) with A the man's variant
 * tile (look row: G of the body piece's flag texel); normal from the packed tile's tangent normal in the cotangent
 * frame of uv2; roughness mix(packed.a, HAIR_ROUGHNESS, A.a); AO packed.b. Flag: fract(16 uv.x) > 0.625 (12-bit
 * TEXCOORD_0 puts the plain vertices at 0.5 +- 0.002, the flagged at 0.75).
 */
const EYE_AO_SHARE = 0.35; // char_mh_build.py EYE_AO_SHARE (crowd r16)
const HAIR_ROUGHNESS = 0.78; // char_head.py: the prototype's hair roughness (estimate)
interface SkinNodes { colour: N; normal: N; roughness: N; ao: N; specAO: N; wrapMask: N }
function skinNodes(tx: { albedo: THREE.Texture; packed: THREE.Texture }, base: N, other: N, normal: N, roughness: N, ao: N, look: THREE.DataTexture, row: N, regionN: N): SkinNodes {
  const m = SKIN_META!;
  const r = L.int(row);
  const hv = headVary(regionN);
  const flag = hv.y;
  // crowd r32: the body texel carries the face tile (.g) and the man's skin variation (.b relief, .a weathering;
  // workerVariant.ts skinVary): one load as before
  const bodyTexel = L.textureLoad(look, L.ivec2(L.int(N_REGIONS + VARIANTS.pieces.indexOf("body")), r));
  const tile = bodyTexel.g;
  const relief = bodyTexel.b.max(1);
  const weather = bodyTexel.a.clamp(0, 1);
  const uv2: N = L.uv(2);
  const half = 0.5 / m.albedoPx[0];
  const a = L.texture(tx.albedo, L.vec2(uv2.x, tile.add(uv2.y.clamp(half, 1 - half)).div(m.tiles)));
  const pk = L.texture(tx.packed, uv2);
  const hair = L.textureLoad(look, L.ivec2(L.int(CLIPS.regions.indexOf("hair")), r)).rgb;
  const eye = hv.z;
  // crowd r32: the tile's own modulation around 1 scaled by the weathering; the hair mix (brows, stubble) with it
  const modC = a.rgb.mul(2).sub(1).mul(L.float(1).add(weather.mul(SKIN_VARY.weather.contrast))).add(1).max(0);
  const hairMix = a.a.mul(L.float(SKIN_VARY.weather.hairLo).add(weather.mul(SKIN_VARY.weather.hairHi - SKIN_VARY.weather.hairLo))).clamp(0, 1);
  const skinC = L.mix(L.mix(base.mul(modC), hair, hairMix), a.rgb, eye);
  // crowd r32: the normal map's relief per man (xy scaled, kept inside the unit disc; the eyes as built)
  const xy0 = pk.rg.mul(2).sub(1);
  const xy1 = xy0.mul(relief);
  const xy = L.mix(xy1.mul(L.float(0.95).div(L.max(L.sqrt(xy1.dot(xy1)), 0.95))), xy0, eye);
  const z = L.sqrt(L.max(L.float(1).sub(xy.dot(xy)), 0.0));
  const nS: N = perturb(L.vec3(xy.x, xy.y, z), uv2, (normalView as N));
  const rS: N = L.mix(pk.a.add(L.float(SKIN_VARY.weather.roughLo).add(weather.mul(SKIN_VARY.weather.roughHi - SKIN_VARY.weather.roughLo))).clamp(0.3, 0.95), L.float(HAIR_ROUGHNESS), hairMix);
  // the lids' occlusion of the eyeball, applied once (no longer also baked into the eye albedo; chief architect's
  // ruling on r21 item 1) and at the eye share of the r16 rule (char_mh_build._face_ao EYE_AO_SHARE = 0.35)
  const aoS: N = L.mix(pk.b, L.float(1).sub(L.float(1).sub(pk.b).mul(EYE_AO_SHARE)), eye);
  // crowd r23 (D124 ruling 2): the lids also block what the wet eyeball reflects. The eye's specular (direct and
  // environment) is scaled by the lid occlusion at full strength (pk.b), apart from the diffuse share above (which
  // stays EYE_AO_SHARE); 1 off the eyes. Same texel, same sampler, no varying added.
  const specAO: N = L.mix(L.float(1), pk.b, eye.mul(flag));
  return {
    colour: L.mix(other, skinC, flag),
    normal: L.mix(normal, nS, flag).normalize(),
    roughness: L.mix(roughness, rS, flag),
    ao: L.mix(ao, aoS, flag),
    specAO,
    // crowd r39 (D235 ruling 3): the skin wrap term (skinLight.ts) on skin only: not on cloth, the eyes or the hair mix
    wrapMask: flag.mul(L.float(1).sub(eye)).mul(L.float(1).sub(hairMix)),
  };
}

/** Moves the vertices of a piece the worker does not wear out of the clip volume (variants.json `shader`). */
function hidePieces(shown: N): void {
  posL.assign(L.select(shown.lessThan(0.5), L.vec3(0, -1.0e4, 0), posL));
}

/**
 * Crowd r31: the crowd materials hide a piece before skinning, in the same expression as the cap shape (capDeform), so
 * the piece texel is loaded once. Skinning carries the hidden vertex, 10 km out in bind space, to about 10 km out in
 * any direction (rigid bones, weights summing to 1); this puts it back at the 10 km below the man the
 * hidden pieces have always gone to (ALU only).
 */
function rehideSkinned(): void {
  posL.assign(L.select(posL.dot(posL).greaterThan(2.5e7), L.vec3(0, -1.0e4, 0), posL));
}

type Builder = Parameters<THREE.MeshStandardNodeMaterial["setupPosition"]>[0];

/**
 * Near men draw only the pieces they wear. A worker glb carries every alternative garment in one
 * mesh (piece = uv1.y, one piece per triangle); the shader mask (hidePieces) moves a hidden
 * piece's vertices out of the clip volume, but its triangles are still fetched and its vertices
 * still skinned. For a near man the index is cut to the worn pieces instead: one geometry per
 * (source mesh, piece mask), sharing the source's vertex attributes (one GPU copy), with its own
 * index of the worn pieces' triangles. Same attribute layout, so the same pipeline; one draw call
 * as before. Built once per combination and cached.
 */
// crowd r15 (Part B): the index also leaves out the triangles covered by a worn piece (coverMask.ts; per-vertex
// `_cover` mask of the build, read once here and then dropped from the geometry, so no extra vertex buffer).
const pieceIndex = new WeakMap<THREE.BufferGeometry, { split: PieceSplit; subsets: Map<number, THREE.BufferGeometry> }>();
function wornGeometry(full: THREE.BufferGeometry, mask: number): THREE.BufferGeometry {
  let e = pieceIndex.get(full);
  if (!e) {
    const idx = full.index;
    const u1 = full.getAttribute("uv1");
    const cov = full.getAttribute("_cover");
    const split: PieceSplit = idx && u1
      ? splitByPiece(idx.array, (v) => Math.round(u1.getY(v)), cov ? (v) => Math.round(cov.getX(v)) : null)
      : { byPiece: [], coverBy: [] };
    if (cov) full.deleteAttribute("_cover");
    e = { split, subsets: new Map() };
    pieceIndex.set(full, e);
  }
  if (!full.index || e.split.byPiece.length === 0) return full;
  let g = e.subsets.get(mask);
  if (g) return g;
  const tris = wornIndex(e.split, mask);
  const Arr = full.index.array.constructor as new (n: number) => Uint16Array | Uint32Array;
  const out = new Arr(tris.length);
  out.set(tris);
  g = new THREE.BufferGeometry();
  g.name = `${full.name}.worn.${mask.toString(16)}`;
  for (const [k, a] of Object.entries(full.attributes)) g.setAttribute(k, a);
  g.setIndex(new THREE.BufferAttribute(out, 1));
  if (full.boundingSphere) g.boundingSphere = full.boundingSphere.clone();
  if (full.boundingBox) g.boundingBox = full.boundingBox.clone();
  e.subsets.set(mask, g);
  return g;
}

/**
 * fe-dissolve (D137 ruling 3): the fade's rank of this pixel, (Bayer 8 x 8 index) / 64, in [0, 1),
 * a function of the screen pixel only. A real man draws a pixel when appear > rank (alphaTestNode:
 * discarded at appear <= rank); his stand-in draws it when appear <= rank (maskNode). Same pixel,
 * same appear value (one float32 from one JS number), so where both cover a pixel exactly one of
 * them draws it: coverage never drops mid-fade. Integer arithmetic and an exact /64, so both
 * pipelines compute the same rank. Replaces three's alphaHash (a hash of each mesh's own local
 * position, so the two men's patterns were unrelated and many pixels showed neither).
 */
function dissolveRank(): N {
  const p = (screenCoordinate as N).floor();
  const x = L.int(p.x).bitAnd(7);
  const y = L.int(p.y).bitAnd(7);
  const v = x.bitXor(y);
  // bit-reversed interleave of (x ^ y, y): the 8 x 8 ordered-dither index, 0..63
  const m = v.bitAnd(1).shiftLeft(5).add(y.bitAnd(1).shiftLeft(4)).add(v.bitAnd(2).shiftLeft(2)).add(y.bitAnd(2).shiftLeft(1)).add(v.bitAnd(4).shiftRight(1)).add(y.bitAnd(4).shiftRight(2));
  return L.float(m).mul(1 / 64);
}

/** Far crowd material: GPU skinning from the bone texture, then the InstancedMesh transform. */
class FarCrowdMaterial extends THREE.MeshStandardNodeMaterial {
  private readonly animNode: N;
  private readonly shownNode: N;
  private readonly capNode: N;
  /** crowd r31: the band frames of the three flat-cap pieces of this set's geometry (setCapFrames; piece -1: none). */
  private readonly capU = FLAT_CAP_IDX.map(() => ({ piece: L.uniform(-1), c: L.uniform(new THREE.Vector4()), n: L.uniform(new THREE.Vector4()), f: L.uniform(new THREE.Vector4()), t: L.uniform(new THREE.Vector4()) }));
  setCapFrames(frames: Map<number, CapFrame>): void {
    FLAT_CAP_IDX.forEach((pc, i) => {
      const fr = frames.get(pc);
      const [c, n, f, t] = capFrameVec(fr, true);
      const u = this.capU[i];
      u.piece.value = fr ? pc : -1;
      u.c.value.copy(c);
      u.n.value.copy(n);
      u.f.value.copy(f);
      u.t.value.copy(t);
    });
  }
  constructor(private readonly bones: THREE.DataTexture, anim: THREE.InstancedBufferAttribute, look: THREE.DataTexture, appear: { value: number }) {
    super();
    this.roughness = 0.88;
    this.metalness = 0;
    // Fade-in after the body loads: a dissolve (dissolveRank; the material stays opaque, one
    // pipeline from the warm-up on). At appear = 1 no fragment is discarded.
    this.opacityNode = L.uniform(1).onRenderUpdate(() => appear.value);
    this.alphaTestNode = dissolveRank();
    this.animNode = L.instancedDynamicBufferAttribute(anim, "vec4");
    const { colour, shown, cap } = lookNodes(look, this.animNode.w, true);
    this.capNode = cap;
    this.colorNode = colour;
    this.aoNode = bakedAO();
    this.outputNode = skinAlphaOutput();
    this.shownNode = shown;
    // Light pass 14: the man's own occluder spheres are skipped (lit.ts occlusion).
    this.userData.hpOccSelf = this.animNode.w;
    if (CROWD_DIAG) applyCrowdDiag(this);
  }
  override setupPosition(builder: Builder) {
    // fe-crowd: a vertex of a piece the man does not wear (shown < 0.5) skips the cap shape and the skinning (24 bone
    // texel loads) and goes to FAR_HIDDEN (see there). The far mesh carries every alternative garment and a man wears
    // about half of its vertices. The worn pieces' vertices are skinned as before, apart from the zero-weight skip.
    // positionLocal and normalLocal are first read here, in the outer scope: three initialises them from the vertex
    // attributes where they are first read, and a first read inside the branch would re-initialise them after it.
    posL.assign(posL);
    norL.assign(norL);
    If(this.shownNode.greaterThanEqual(0.5), () => {
      // crowd r31: the man's cap shape, before skinning (bind space); the frame of the vertex's own piece
      const pieceN = L.float(L.int(L.uv(1).y.add(0.5)));
      const U = this.capU;
      const pick = (k: "c" | "n" | "f" | "t") => L.select(pieceN.equal(U[0].piece), U[0][k], L.select(pieceN.equal(U[1].piece), U[1][k], U[2][k]));
      const on = L.select(pieceN.equal(U[0].piece).or(pieceN.equal(U[1].piece)).or(pieceN.equal(U[2].piece)), L.float(1), L.float(0));
      posL.assign(capDeform(posL, this.capNode, pick("c"), pick("n"), pick("f"), pick("t"), on, CAP_SHAPE.wsFarMin, this.shownNode, true));
      const a = this.animNode;
      const rA = L.int(a.x);
      const rB = L.int(a.y);
      const bl = a.z;
      const si = L.attribute("skinIndex", "uvec4");
      const sw = L.attribute("skinWeight", "vec4");
      const p4 = L.vec4(posL, 1).toVar("farP4");
      const n3 = norL.toVar("farN3");
      const bonesTex = this.bones;
      const row = (j: N, k: number) => L.mix(L.textureLoad(bonesTex, L.ivec2(j.add(k), rA)), L.textureLoad(bonesTex, L.ivec2(j.add(k), rB)), bl);
      const pos = L.vec3(0, 0, 0).toVar("farPos");
      const nor = L.vec3(0, 0, 0).toVar("farNor");
      const comps = ["x", "y", "z", "w"];
      const bone = (i: number) => {
        const j = L.int(si[comps[i]]).mul(3);
        const w = sw[comps[i]];
        const r0 = row(j, 0);
        const r1 = row(j, 1);
        const r2 = row(j, 2);
        pos.addAssign(L.vec3(r0.dot(p4), r1.dot(p4), r2.dot(p4)).mul(w));
        nor.addAssign(L.vec3(r0.xyz.dot(n3), r1.xyz.dot(n3), r2.xyz.dot(n3)).mul(w));
      };
      // Bone 0 is always loaded (weights are sorted largest first; every lod2 vertex has one). Bones 1-3 are loaded
      // only where their weight is not 0: such a bone added 0 to the sums before, so the sums are the same.
      bone(0);
      for (let i = 1; i < 4; i++) If(sw[comps[i]].greaterThan(0), () => bone(i));
      posL.assign(pos);
      norL.assign(nor.normalize());
    }).Else(() => {
      posL.assign(FAR_HIDDEN);
    });
    return super.setupPosition(builder);
  }
}

/**
 * fe-crowd: where the far crowd puts the vertices of the pieces a man does not wear (bind space, before the instance
 * matrix). Every triangle of such a piece has all three vertices here, so it has no area and draws nothing, as at the
 * 10 km below the man used before. Placed 100 km out horizontally as well, the vertex is outside the probe-occluder
 * grid (lit.ts occlusion, 32 m about the camera), so the vertex stage also skips the probe and occluder loads there.
 */
const FAR_HIDDEN = L.vec3(1.0e5, -1.0e4, 1.0e5);

/** fe-crowd: float value of each half (the bone data on the CPU stays in its RGBA16F halfs, as the texture holds it). */
const HALF = halfTable();

/**
 * Near material: three's own skinning (SkinnedMesh), colours from the look row. One material for
 * every near man (row per object: mesh.userData.lookRow, read at draw time), so a man added to the
 * pool mid-tour needs no new pipeline (colour or shadow pass).
 */
const capObj = (o?: THREE.Object3D) => o?.userData.capFrame as [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4] | undefined;
class NearCrowdMaterial extends THREE.MeshStandardNodeMaterial {
  readonly row: N = L.uniform(0).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => (object?.userData.lookRow as number | undefined) ?? 0);
  private readonly shown: N;
  private readonly capNode: N;
  /** crowd r31: the band frame of the man's worn flat cap (mesh.userData.capFrame: [c, n, f, tanS] and capPiece; -1: none). */
  private readonly capU = {
    piece: L.uniform(-1).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => (object?.userData.capPiece as number | undefined) ?? -1),
    c: L.uniform(new THREE.Vector4()).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => capObj(object)?.[0] ?? NO_CAP[0]),
    n: L.uniform(new THREE.Vector4()).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => capObj(object)?.[1] ?? NO_CAP[1]),
    f: L.uniform(new THREE.Vector4()).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => capObj(object)?.[2] ?? NO_CAP[2]),
    t: L.uniform(new THREE.Vector4()).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => capObj(object)?.[3] ?? NO_CAP[3]),
  };
  constructor(look: THREE.DataTexture) {
    super();
    this.roughness = 0.85;
    this.metalness = 0;
    // Fade-in (see FarCrowdMaterial): per object, from mesh.userData.appear.
    this.opacityNode = L.uniform(1).onObjectUpdate(({ object }: { object?: THREE.Object3D }) => (object?.userData.appear as number | undefined) ?? 1);
    this.alphaTestNode = dissolveRank();
    const { colour, shown, cap } = lookNodes(look, this.row, false);
    this.capNode = cap;
    // crowd r13: cloth atlas (folds, construction lines, tone break; world/src/garmentDetail.ts) at uv2.
    const regionN = L.int(L.uv().x.mul(N_REGIONS).floor());
    const pieceN = L.int(L.uv(1).y.add(0.5));
    const atlasTex = NearCrowdMaterial.atlasOn ? clothAtlas() : null;
    const atlas = atlasTex ? garmentAtlasNodes(atlasTex, regionN, pieceN, VARIANTS.pieces, CLIPS.regions) : null;
    // Weave detail on the garments (world/src/garmentDetail.ts), laid on the atlas normal; plain colour when not shipped.
    const det = NearCrowdMaterial.detailOn && NearCrowdMaterial.detailLoader
      ? garmentDetailNodes(NearCrowdMaterial.detailLoader, regionN, pieceN, this.roughness, VARIANTS.pieces, CLIPS.regions, (m) => console.warn(m), atlas?.normal)
      : null;
    const cloth = det ? colour.mul(det.colourMul) : colour;
    const toned = atlas ? cloth.mul(atlas.tone) : cloth;
    // crowd r15: the face texture on the head regions (albedo only)
    const faceT = NearCrowdMaterial.faceOn ? faceTexture() : null;
    this.colorNode = faceT ? faceNodes(faceT, toned, look, this.row, regionN) : toned;
    this.outputNode = skinAlphaOutput();
    if (det) {
      this.roughnessNode = det.roughness;
      this.normalNode = det.normal;
    } else if (atlas) this.normalNode = atlas.normal;
    this.aoNode = bakedAO();
    // crowd r21: the shared skin textures on the new head part (in this material: no draw added)
    const skinT = NearCrowdMaterial.faceOn ? skinTextures() : null;
    if (skinT) {
      const sk = skinNodes(skinT, toned, this.colorNode as N, (this.normalNode as N | null) ?? (normalView as N), (this.roughnessNode as N | null) ?? L.float(this.roughness), this.aoNode as N, look, this.row, regionN);
      this.colorNode = sk.colour;
      this.normalNode = sk.normal;
      this.roughnessNode = sk.roughness;
      this.aoNode = sk.ao;
      this.eyeSpecAO = sk.specAO;
      this.skinWrapMask = sk.wrapMask;
    }
    this.shown = shown;
    // Light pass 14: the man's own occluder spheres are skipped (lit.ts occlusion).
    this.userData.hpOccSelf = this.row;
    if (CROWD_DIAG) applyCrowdDiag(this);
  }
  /** Garment weave detail on (diagnosis switch). */
  static detailOn = true;
  /** crowd r13: cloth atlas (fold and seam normals, tone) on (diagnosis switch; off with ?clothatlas=0). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static atlasOn = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "").get("clothatlas") !== "0";
  /** crowd r15: the face texture on (diagnosis switch; off with ?face=0). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static faceOn = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "").get("face") !== "0";
  /** Texture loader for the garment detail, set by the world (Crowd.setDetailLoader); none: plain garments. */
  static detailLoader: TilingLoader | null = null;
  override setupPosition(builder: Builder) {
    // crowd r31: the man's cap shape, before three's skinning (bind space)
    const U = this.capU;
    const pieceN = L.float(L.int(L.uv(1).y.add(0.5)));
    posL.assign(capDeform(posL, this.capNode, U.c, U.n, U.f, U.t, L.select(pieceN.equal(U.piece), L.float(1), L.float(0)), 0, this.shown));
    const p = super.setupPosition(builder);
    rehideSkinned();
    return p;
  }
  /** crowd r23: the eye's specular occlusion (skinNodes specAO); null without the skin textures. */
  private eyeSpecAO: N | null = null;
  /** crowd r39 (D235 ruling 3): skin mask of the wrap-lighting term (skinLight.ts); null without the skin textures. */
  private skinWrapMask: N | null = null;
  /** crowd r39: the skin wrap term on (diagnosis switch; off with ?skinwrap=0). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static skinWrapOn = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "").get("skinwrap") !== "0";
  override setupLightingModel() {
    return this.skinWrapMask && NearCrowdMaterial.skinWrapOn ? new SkinWrapLightingModel(this.skinWrapMask) : new THREE.PhysicalLightingModel();
  }
  override setupSpecular() {
    super.setupSpecular();
    if (this.eyeSpecAO) {
      (specularColor as N).mulAssign(this.eyeSpecAO);
      (specularColorBlended as N).mulAssign(this.eyeSpecAO);
      (specularF90 as N).mulAssign(this.eyeSpecAO);
    }
  }
}

/**
 * fe-held-standins (D133 ruling 1): the man-shaped stand-in (crowdStandIn.ts standInManGeometry)
 * of line men whose body has not arrived, instanced, unskinned. Colours and worn pieces from the
 * man's look row as the far body; per instance (look row, appear, pose): appear 0 while his body is
 * not ready, his body's appear while the real man dissolves in. fe-dissolve: he draws exactly the
 * pixels the real man does not (dissolveRank), in his pose only (crowdStandIn.ts standInPose).
 */
class StandInManMaterial extends THREE.MeshStandardNodeMaterial {
  private readonly shownNode: N;
  private readonly poseNode: N;
  constructor(anim: THREE.InstancedBufferAttribute, look: THREE.DataTexture) {
    super();
    this.name = "crowd.standin.man";
    this.roughness = 0.88;
    this.metalness = 0;
    const a = L.instancedDynamicBufferAttribute(anim, "vec4");
    this.maskNode = a.y.lessThanEqual(dissolveRank());
    const { colour, shown } = lookNodes(look, a.x, true);
    this.colorNode = colour;
    this.aoNode = bakedAO();
    this.outputNode = skinAlphaOutput();
    this.shownNode = shown;
    this.poseNode = a.z;
    this.userData.hpOccSelf = a.x;
  }
  override setupPosition(builder: Builder) {
    hidePieces(this.shownNode);
    // the other poses' vertices out of the clip volume, as a hidden piece's
    hidePieces(L.select(L.attribute("standInPose", "float").sub(this.poseNode).abs().lessThan(0.5), L.float(1), L.float(0)));
    return super.setupPosition(builder);
  }
}

/** Gives the near material its detail-texture loader (world.ts: lit.ts loadTilingTexture). */
export function setCrowdDetailLoader(l: TilingLoader | null): void {
  NearCrowdMaterial.detailLoader = l;
}

export interface CrowdStats {
  near: number;
  /** Triangles drawn per near man this frame (worn pieces only), min / mean / max; null with no near man. */
  nearTriangles: { min: number; mean: number; max: number } | null;
  far: number;
  /** crowd r39 (D234 r3): men not drawn this frame because their far body lies outside the view frustum (crowdCull.ts). */
  culled: number;
  mirrored: number;
  /** Capsule stand-ins drawn (none since QA round 07; kept for the check-6 schema). */
  proxies: number;
  /** Men held back this frame because their body has not loaded (not drawn; fade in when it does). */
  held: number;
  /** fe-held-standins: line men drawn this frame as the stand-in man (body not ready, or still fading in). */
  standIns: number;
  /** Men drawn this frame while their body still fades in. */
  fading: number;
  bodiesReady: string[];
  bodiesFailed: string[];
  clips: Record<string, number>;
  clamped: number;
  /** Background-layer men drawn this frame (near or far; backgroundNear of them as near rigs) and those waiting for their body. */
  background: number;
  backgroundNear: number;
  backgroundPending: number;
  /** Men playing a suffixed posture-variant clip this frame, by suffix (the unsuffixed clip is the body's own variant). */
  variants: Record<string, number>;
  /**
   * Diagnosis of the near/far choice (QA round 07): distance (m, camera to 1 m above the feet) of
   * the nearest man drawn with the far body, and of those far men how many stand inside the view
   * frustum within the tier's near distance; null with no far man.
   */
  nearestFarM: number | null;
  nearestFarInViewM: number | null;
  farInViewWithinNearM: number;
  /** crowd r07: men whose clip was replaced (no clean posture variant on their body), by "asked>played". */
  substituted: Record<string, number>;
  /** crowd r07: men playing another posture variant than asked, because the asked one is excluded on their body. */
  variantChanged: number;
  gaps: string[];
  loadLog: { body: string; ms: number; bytes: number }[];
  /**
   * Carried units (D021) as drawn this frame, per worker in `carry`: "near" (in a near man's hand),
   * "far" (far tool instance at the prop joint), "none" (not drawn: proxy man, capacity, clip not
   * holding it). The world counts each carried unit's draws from this (sceneInfo.carried).
   */
  carryDrawn: Record<string, "near" | "far" | "none">;
  /**
   * fe-first-view: draws outside the load-time warm-up of a stand-in (crowdStandIn.ts) or of a far
   * set whose bone texture is not filled yet, since load (must stay 0; tools/fe_checks/warm_hidden.ts).
   */
  hiddenDraws: { standIn: number; unfilled: number; warm: number };
}

export class Crowd {
  readonly group = new THREE.Group();
  private readonly look: THREE.DataTexture;
  private readonly lookData: Float32Array;
  private readonly rowOf = new Map<string, number>();
  /** crowd r07: body a carrying man is drawn with instead of his own (carryBody, clip_exclusions.json). */
  private readonly bodyOverride = new Map<string, string>();
  private readonly looks = new Map<string, WorkerLook>();
  private readonly bodies: Record<string, Body> = {};
  private loading: Promise<void> | null = null;
  private nearMat: NearCrowdMaterial | null = null;
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // worker glbs are Meshopt-packed (pack_char.ts)
  private tools: Record<string, { set: THREE.Group; asset: LoadedAsset | null; far: THREE.InstancedMesh[]; count: number; pieces: { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4 }[] }> = {};
  private toolErrors: string[] = [];
  /** Workers drawn as proxies this frame (their body is not loaded yet, or failed). */
  proxyIds: string[] = [];
  stats: CrowdStats = { held: 0, standIns: 0, fading: 0, nearestFarM: null, nearestFarInViewM: null, farInViewWithinNearM: 0, nearTriangles: null, near: 0, far: 0, culled: 0, mirrored: 0, proxies: 0, bodiesReady: [], bodiesFailed: [], clips: {}, clamped: 0, background: 0, backgroundNear: 0, backgroundPending: 0, variants: {}, substituted: {}, variantChanged: 0, gaps: [], loadLog: [], carryDrawn: {}, hiddenDraws: { standIn: 0, unfilled: 0, warm: 0 } };
  /** Set by the world: true while `o` is drawn by its load-time warm-up (fe-first-view draw audit). */
  isWarmDraw: (o: THREE.Object3D) => boolean = () => false;
  maxNear = 24;
  nearDistM = 12;
  /** crowd r39: the shirt normal relaxation per body mesh (clothNormals.ts RelaxStats), for diagnosis. */
  /** crowd r39 (D235 ruling 4): frames changed per relaxed-hand clip, per body (handPose.ts). */
  static readonly handRelax: Record<string, Record<string, number>> = {};
  static readonly clothRelax: Record<string, RelaxStats> = {};
  /** Tools in the hands of the far (instanced) men; off on the low tier (one draw call per tool piece). */
  farTools = true;
  castShadowNear = true;
  /** Resolves tool and part props (set by world.ts); null = not drawn. "unit" goes through `carry`. */
  propAssetFor: (prop: string, clip: string) => string | null = (p) => (p === "unit" || p === "part" ? null : p);
  /**
   * Carried units this frame (D021, world.ts updateCarry): worker id -> stage asset in his hands.
   * Drawn on every tier (also where farTools is off), because the unit is not drawn anywhere else
   * meanwhile.
   */
  readonly carry = new Map<string, string>();
  /** Starts loading a carried unit's asset (instanced set and near templates), ahead of the pick. */
  prepareCarry(assetId: string): void {
    this.toolSet(assetId);
  }
  /** True once the carried unit's asset can be drawn in a hand (else world.ts keeps it on the line). */
  carryReady(assetId: string): boolean {
    const t = this.tools[assetId];
    return !!t && !!t.asset && t.far.length > 0;
  }
  private readonly mtmp = new THREE.Matrix4();
  private readonly mtmp2 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly axisY = new THREE.Vector3(0, 1, 0);

  /**
   * Diagnosis (`?diag=who`, crowd r12): per drawn man, his id, body, clip, clip time, near or far,
   * mirrored, and the screen position (0..1, y down) of his feet, pelvis and head, read through
   * window.__hpCrowdWho() by world/tools/who.ts. Off (null) without the flag; nothing else changes.
   */
  private who: { id: string; bg: boolean; body: string; clip: string; t: number; near: boolean; mirror: boolean; pos: number[]; yaw: number; feet: number[]; pelvis: number[]; head: number[]; d: number }[] | null = null;


  /** crowd r20 diagnosis (`?diag=who` only): the near men drawn this frame, for __hpCrowdBones. */
  private whoNear: { id: string; body: string; headwear: string; man: NearMan }[] = [];
  private whoBones(): { id: string; body: string; headwear: string; head: number[] | null; hands: (number[] | null)[]; fwd: number[] }[] {
    const v = new THREE.Vector3();
    return this.whoNear.map(({ id, body, headwear, man }) => {
      man.root.updateMatrixWorld(true);
      const bones = man.meshes[0]?.mesh.skeleton.bones ?? [];
      const at = (n: string) => {
        const b = bones.find((x) => x.name.endsWith(n)); // glTF "char.worker.b1/head", sanitised by three to "charworkerb1head"
        return b ? b.getWorldPosition(v).toArray().map((q) => +q.toFixed(4)) : null;
      };
      // crowd r21 step (b): the man's facing (his root's +z in the world), for face-framed close views
      const fwd = man.root.getWorldDirection(new THREE.Vector3()).toArray().map((q) => +q.toFixed(4));
      return { id, body, headwear, head: at("head"), hands: [at("hand_L"), at("hand_R")], fwd };
    });
  }

  constructor(parent: THREE.Object3D) {
    const loc = (globalThis as unknown as { location?: { search: string } }).location;
    if (loc && new URLSearchParams(loc.search).get("diag") === "who") {
      this.who = [];
      (globalThis as unknown as { __hpCrowdWho: () => unknown }).__hpCrowdWho = () => this.who;
      // crowd r20: world positions of the head and hand joints of the near men drawn this frame (close-view renders)
      (globalThis as unknown as { __hpCrowdBones: () => unknown }).__hpCrowdBones = () => this.whoBones();
    }
    this.group.name = "crowd.workers";
    parent.add(this.group);
    this.lookData = new Float32Array(LOOK_W * LOOK_ROWS * 4);
    this.look = new THREE.DataTexture(this.lookData, LOOK_W, LOOK_ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.look.needsUpdate = true;
    this.look.magFilter = THREE.NearestFilter;
    this.look.minFilter = THREE.NearestFilter;
  }

  private plantState: string | undefined;
  /**
   * Plant state A or B (crowd r07, D037 item 1a): outfit and headwear weights follow it
   * (variants outfitWeightsByState, headwearByState; plate counts, appearance only). The body
   * does not depend on the state, so the loaded bodies stay valid.
   */
  setState(state: string): void {
    if (state === this.plantState) return;
    this.plantState = state;
    this.looks.clear();
    this.rowOf.clear();
  }

  /** Appearance of a worker (the hash rule; stable across runs; outfit and headwear by plant state). */
  lookOf(id: string): WorkerLook {
    let l = this.looks.get(id);
    if (!l) {
      // crowd r38: the census department splits (crowdPosture.ts departmentOf; the line men's transport is not known
      // here: the simulated men are the magneto line's, benches)
      l = decodeWorker(id, VARIANTS, this.plantState, departmentOf(id));
      this.looks.set(id, l);
    }
    return l;
  }

  private rowFor(id: string): number {
    let r = this.rowOf.get(id);
    if (r !== undefined) return r;
    r = this.rowOf.size % LOOK_ROWS;
    this.rowOf.set(id, r);
    const l = this.lookOf(id);
    const c = new THREE.Color();
    const base = r * LOOK_W * 4;
    // crowd r29: the man's own tone of his dark jacket (workerVariant.ts coatTone, plate range)
    const coat = coatRegions(l, VARIANTS.outfits);
    const tone = coat.length ? coatTone(id) : 1;
    // crowd r32: his own skin (workerVariant.ts skinVary): red channel of the skin regions here, relief and weathering
    // in the body piece's texel below (skinNodes)
    const sv = skinVary(id);
    // crowd r38: his soiling (workerVariant.ts soilLevel), as a wear exponent per region in the texel's alpha
    const soil = soilLevel(id, departmentOf(id));
    CLIPS.regions.forEach((name, i) => {
      const hex = l.colours[name] ?? "#808080";
      c.setStyle(hex, THREE.SRGBColorSpace); // stored linear (texelFetch, no conversion)
      if (tone !== 1 && coat.includes(name)) c.multiplyScalar(tone);
      if ((SKIN_LOOK_REGIONS as readonly string[]).includes(name)) c.r *= sv.ruddy;
      // Albedo above the whitewash of the library prints paper-white under the flash: scaled
      // down to ALBEDO_MAX (hue kept) and listed for the crowd builder's palette.
      const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      if (lum > ALBEDO_MAX) {
        c.multiplyScalar(ALBEDO_MAX / lum);
        const note = `${name} ${hex} (linear lum ${lum.toFixed(3)})`;
        if (!CLAMPED_ALBEDO.includes(note)) {
          CLAMPED_ALBEDO.push(note);
          console.info(`[crowd] clothing albedo ${note} above ${ALBEDO_MAX.toFixed(3)} (library whitewash): clamped at load; palette change request for the crowd builder`);
        }
      }
      this.lookData.set([c.r, c.g, c.b, soilExponent(name, soil)], base + i * 4);
    });
    // crowd r15: G of the body piece's texel = the face variant (faceNodes)
    // (with moustache tiles: face + faces when he wears the moustache, gen_char_faces.py)
    const tile = l.face + (FACE_META?.moustacheTiles && l.pieces.includes("moustache") ? (FACE_META.faces ?? 0) : 0);
    // crowd r31: a flat-cap piece's texel carries the man's cap shape in .gba (ws, hs, pl; capDeform)
    const cs = capShape(id);
    VARIANTS.pieces.forEach((p, i) => this.lookData.set(FLAT_CAP_IDX.includes(i) ? [l.pieces.includes(p) ? 1 + capSlumpCode(cs) / 256 : 0, cs.ws, cs.hs, cs.pl] : (p === "body" ? [l.pieces.includes(p) ? 1 : 0, tile, sv.relief, sv.weather] : [l.pieces.includes(p) ? 1 : 0, 0, 0, 1]), base + (N_REGIONS + i) * 4));
    this.look.needsUpdate = true;
    return r;
  }

  /** Starts loading the bodies the given workers use, most-used first (progressive; never throws). */
  load(workerIds: string[], bodiesAfter: Promise<void> = Promise.resolve()): Promise<void> {
    const need: Record<string, number> = {};
    for (const id of workerIds) need[this.lookOf(id).body] = (need[this.lookOf(id).body] ?? 0) + 1;
    for (const b of Object.keys(CLIPS.bodies)) need[b] ??= 0;
    const order = Object.keys(need).sort((a, b) => need[b] - need[a]);
    this.loading ??= (async () => {
      charFilesAfter = bodiesAfter; // fe-first-view: the near men's texture files come with the bodies
      this.preallocate(); // fe-first-view: the men's render states before their files (crowdStandIn.ts)
      if (NearCrowdMaterial.atlasOn) clothAtlas(); // crowd r13: fetch the cloth atlas beside the bodies
      if (NearCrowdMaterial.faceOn) faceTexture(); // crowd r15: and the face texture
      if (NearCrowdMaterial.faceOn) skinTextures(); // crowd r21: and the shared skin textures of the new head part
      // Tools first (small): their instanced and near-camera meshes join the load-time warm-up.
      for (const id of this.clipTools()) this.toolSet(id);
      await bodiesAfter; // fe-first-view: body files may wait for the first view (world.ts FIRST_VIEW_GATE "bodies")
      // fe-long-frames: one body's files at a time (the first is not slowed by the others); the
      // next body's are fetched, and its bones decoded in a worker, while this one is set up.
      let files = order.length ? this.fetchBody(order[0]) : null;
      for (const [i, b] of order.entries()) {
        const got = await files!;
        files = i + 1 < order.length ? this.fetchBody(order[i + 1]) : null;
        await this.loadBody(b, got);
        this.firstBodyDone();
      }
      this.firstBodyDone();
      await Promise.all([...Object.values(this.toolLoads), clothAtlasLoad, faceLoad, ...skinLoads]);
    })();
    return this.loading;
  }

  /** Tool assets any clip can hold (char.worker.anim.json clip props through propAssetFor). */
  private clipTools(): string[] {
    const out = new Set<string>();
    for (const [name, c] of Object.entries(CLIPS.clips)) {
      const prop = (c as { prop?: string | null }).prop;
      const id = prop ? this.propAssetFor(prop, name) : null;
      if (id) out.add(id);
    }
    // Tools and parts the operation rules put in the hand (anim_map.json `tool` / `prop`, e.g.
    // part.magnet.v): created at load so their meshes join the warm-up (else first use mid-tour
    // builds their pipelines).
    const walk = (o: unknown, clip: string): void => {
      if (Array.isArray(o)) for (const x of o) walk(x, clip);
      else if (o && typeof o === "object") {
        const r = o as Record<string, unknown>;
        const c = typeof r.clip === "string" ? r.clip : clip;
        for (const k of ["tool", "prop"]) {
          const v = r[k];
          const id = typeof v === "string" ? this.propAssetFor(v, c) : null;
          if (id && MANIFEST_IDS.has(id)) out.add(id);
        }
        for (const v of Object.values(r)) walk(v, c);
      }
    };
    walk(ANIM_MAP, "");
    return [...out];
  }

  /**
   * Meshes created since the last call that have never been drawn (far bodies, one near man per
   * body, tool sets and near-tool templates), for the world's load-time warm-up (check 6). A body's
   * entry carries a holder: the body is not used (`ready` false, its men drawn as proxies) until
   * the warm-up has drawn its meshes, so its first real frame builds no node material.
   */
  takeWarm(): { holder?: { held: boolean }; objs: THREE.Object3D[] }[] {
    return this.warmList.splice(0);
  }
  private readonly warmList: { holder?: { held: boolean }; objs: THREE.Object3D[] }[] = [];
  /** Near men cloned per frame at most (each clone's first draw builds its node materials). */
  maxNewNearPerFrame = 1;
  private newNearThisFrame = 0;
  private readonly toolLoads: Record<string, Promise<void>> = {};

  get ready(): boolean {
    return Object.values(this.bodies).some((b) => b.ready);
  }

  /** True when the body can be drawn (loaded and warmed); its men are held back until then. */
  bodyReady(id: string): boolean {
    return !!this.bodies[id]?.ready;
  }

  /** Fade-in length (wall ms) of a newly loaded body's men; 0 in render mode (frozen frames). */
  fadeMs = FADE_MS;

  // Declared before firstBody: a class field declared after it would be re-initialised to
  // undefined once the promise executor had set it (define semantics).
  private firstBodyDone: () => void = () => undefined;
  /** Resolves when the first body has loaded (or failed): later downloads wait for it (world.ts). */
  readonly firstBody: Promise<void> = new Promise<void>((ok) => (this.firstBodyDone = ok));

  /**
   * A body's bone texture: RGBA half float (fe-crowd: the bone file's own RGBA16F halfs, so the same values as the
   * 32-bit floats before, at half the bytes per load), nearest; without data it draws as three's 1x1 default until filled.
   */
  private static boneTexture(W: number, H: number): THREE.DataTexture {
    const t = new THREE.DataTexture(null, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    return t;
  }

  /** fe-first-view: per body, allocated before its files (preallocate); filled by loadBody. */
  private readonly preBodies: Record<string, { bones: THREE.DataTexture; far: [FarSet, FarSet]; appear: { value: number } }> = {};
  private preallocated = false;
  /** Near-man stand-ins (plain, mirrored): kept, never drawn but by the warm-up, so their node states stay cached. */
  private readonly nearStandIns: THREE.SkinnedMesh[] = [];

  /**
   * fe-first-view (D121 ruling 2): every body's bone texture (sizes from char.worker.anim.json, no
   * data yet), its two far sets and the shared near material, built on stand-in geometry of the
   * body files' layout (crowdStandIn.ts) and queued for the load-time warm-up. The body files can
   * then arrive after the first view: loadBody fills the texture and swaps in the geometry, and
   * its men's first frames build no node state.
   */
  preallocate(): void {
    if (this.preallocated) return;
    this.preallocated = true;
    const objs: THREE.Object3D[] = [];
    for (const [id, info] of Object.entries(CLIPS.bodies)) {
      const bones = Crowd.boneTexture(info.bones.width, info.bones.height);
      const appear = { value: this.fadeMs > 0 ? 0 : 1 };
      const src = standInGeometry(BODY_FAR_LAYOUT, `crowd.standin.${id}`);
      const far: [FarSet, FarSet] = [this.makeFar(id, this.farGeometry(src, false), bones, false, appear), this.makeFar(id, this.farGeometry(src, true), bones, true, appear)];
      this.preBodies[id] = { bones, far, appear };
      for (const fs of far) this.audit(fs.mesh, () => (bones.image.data ? null : "unfilled"));
      objs.push(far[0].mesh, far[1].mesh);
    }
    const mat = (this.nearMat ??= new NearCrowdMaterial(this.look));
    for (const mirrored of [false, true]) {
      const m = standInNearMan(mat, CLIPS.joints.length, mirrored, this.castShadowNear);
      this.audit(m, () => "standIn");
      this.group.add(m);
      this.nearStandIns.push(m);
      objs.push(m);
    }
    this.warmList.push({ objs });
    this.makeStandInMen();
  }

  /**
   * fe-held-standins (D133 ruling 1): the stand-in men, one instanced set, built here (code only, no
   * file) and warmed with the first view (a holder: not drawn until warmed, so its first visible
   * frame builds nothing). Drawn by update() for line men whose body is not ready or still fades in;
   * count 0 and hidden once every body is in and faded (no steady-state cost).
   */
  private standInMen: { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; count: number; holder: { held: boolean } } | null = null;
  private makeStandInMen(): void {
    const cap = 256;
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.InstancedMesh(standInManGeometry(CLIPS.regions, VARIANTS.pieces, N_REGIONS, STANDIN_POSES), new StandInManMaterial(anim, this.look), cap);
    mesh.name = "crowd.standin.men";
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    this.group.add(mesh);
    const holder = { held: true };
    this.standInMen = { mesh, anim, count: 0, holder };
    this.warmList.push({ holder, objs: [mesh] });
  }

  /** True when a line man of this body is drawn: his body is ready, or the stand-in men are (world.ts contact shadow). */
  drawsManOf(bodyId: string): boolean {
    return this.bodyReady(bodyId) || (!!this.standInMen && !this.standInMen.holder.held);
  }

  /**
   * Adds a stand-in man for the worker, `appear` being his real man's (0 while the body is not
   * ready); false when it cannot be drawn. fe-dissolve: `clip` is the clip his real man plays
   * (variant resolved); the stand-in takes the generic pose nearest to it and stands with his hips
   * where that clip's hips are (crowdStandInPoses.ts), mirrored as the real man is.
   */
  private pushStandIn(x: CrowdWorker, bodyId: string, clip: string | null, appear: number): boolean {
    const s = this.standInMen;
    if (!s || s.holder.held || s.count >= s.mesh.instanceMatrix.count) return false;
    const root = clip && /^(walk|carry)\./.test(clip) ? { pos: x.pos, yaw: x.yaw } : stanceRoot(x.pos, x.yaw, x.w.id);
    const k = ((CLIPS.bodies[bodyId] as unknown as { stature_m?: number } | undefined)?.stature_m ?? STANDIN_STATURE_M) / STANDIN_STATURE_M;
    const pl = standInPlacement(STANDIN_TABLES, bodyId, clip, STANDIN_POSES.length - 1);
    const mir = !!clip && !!CLIPS.clips[clip]?.flowDependent && flowToLeft(x.yaw, x.flow) ? -1 : 1;
    // root x (hips offset, turned by the clip's pelvis heading) x stature
    this.q.setFromAxisAngle(this.axisY, root.yaw);
    const c = Math.cos(root.yaw);
    const sn = Math.sin(root.yaw);
    const hx = mir * pl.x * k;
    const hz = pl.z * k;
    this.q.multiply(this.q2.setFromAxisAngle(this.axisY, mir * pl.yaw));
    this.mtmp2.compose(this.v.set(root.pos[0] + c * hx + sn * hz, root.pos[1], root.pos[2] - sn * hx + c * hz), this.q, this.s.set(k, k, k));
    const i = s.count++;
    s.mesh.setMatrixAt(i, this.mtmp2);
    s.anim.setXYZW(i, this.rowFor(x.w.id), appear, pl.pose, 0);
    return true;
  }
  private readonly q2 = new THREE.Quaternion();

  /** fe-dissolve: the clip a line man's real man plays (posture variant resolved against the exclusions), for his stand-in. */
  private lineClip(x: CrowdWorker, bodyId: string, clip: string, ownVariant: Map<string, string>): ReturnType<typeof resolvePairing> {
    return resolvePosturePairing(CLIP_EXCLUSIONS, CLIPS as unknown as PairingCatalogue, bodyId, clip, (c) => this.lineWant(x, bodyId, c, ownVariant));
  }

  /** The posture variant a line man asks for on the clip he plays (crowd r36: resolvePosturePairing calls this with the played clip). */
  private lineWant(x: CrowdWorker, bodyId: string, clip: string, ownVariant: Map<string, string>): string {
    return x.variant === OWN_VARIANT ? (ownVariant.get(x.w.id) ?? (CLIPS.bodies[bodyId] as unknown as { postureVariant?: string }).postureVariant ?? "v0") : (x.variant ?? postureVariant(x.w.id, bodyId, clip, departmentOf(x.w.id, x.w.transport ?? undefined)) ?? hashVariant(x.w.id));
  }

  /** Counts each draw of `o` (stats.hiddenDraws): by the warm-up, or outside it when `kind` names a fault. */
  private audit(o: THREE.Object3D, kind: () => "standIn" | "unfilled" | null): void {
    o.onBeforeRender = () => {
      if (this.isWarmDraw(o)) this.stats.hiddenDraws.warm++;
      else {
        const k = kind();
        if (k) this.stats.hiddenDraws[k]++;
      }
    };
  }

  /**
   * fe-long-frames: a body's files, and its bone file decoded in a worker (bonesPack.ts decodeBonesHalf; fe-crowd:
   * to its halfs, no longer to floats): off the main thread, where it took one long task per body.
   */
  private async fetchBody(id: string): Promise<{ glbBuf: ArrayBuffer; binBytes: number; bonesH: Promise<Uint16Array>; t0: number } | { error: string }> {
    const t0 = performance.now();
    const glbUrl = urlEnding(nearUrls, `/char.worker.${id}.glb`);
    const binUrl = urlEnding(boneUrls, `/char.worker.${id}.bones.bin`);
    if (!CLIPS.bodies[id] || !glbUrl || !binUrl) return { error: `asset missing (${!glbUrl ? "glb" : "bones.bin"})` };
    try {
      const [glbBuf, binBuf] = await Promise.all([fetch(glbUrl).then((r) => r.arrayBuffer()), fetch(binUrl).then((r) => r.arrayBuffer())]);
      const binBytes = binBuf.byteLength;
      const bonesH = decodeBonesHalf(binBuf, binUrl.endsWith(".hpz"));
      bonesH.catch(() => undefined); // read (and reported) by loadBody
      return { glbBuf, binBytes, bonesH, t0 };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }

  private async loadBody(id: string, files: Awaited<ReturnType<Crowd["fetchBody"]>>): Promise<void> {
    const info = CLIPS.bodies[id];
    const fail = (why: string) => {
      this.stats.bodiesFailed.push(`${id}: ${why}`);
    };
    if ("error" in files) return fail(files.error);
    const { glbBuf, binBytes, t0 } = files;
    try {
      const gltf = await this.loader.parseAsync(glbBuf, "");
      const scene = gltf.scene as unknown as THREE.Object3D;
      const W = info.bones.width;
      const H = info.bones.height;
      const bonesH = await files.bonesH;
      if (bonesH.length !== W * H * 4) throw new Error(`bones.bin has ${bonesH.length} halfs, expected ${W * H * 4}`);
      // fe-first-view: the body's texture was allocated (without data) and warmed before the files
      // arrived; filled here. Its node states do not change (keyed by the texture object).
      const pre = this.preBodies[id];
      const bones = pre?.bones ?? Crowd.boneTexture(W, H);
      if (bones.image.width !== W || bones.image.height !== H) throw new Error(`bones.bin is ${W}x${H}, the allocated texture ${bones.image.width}x${bones.image.height}`);
      bones.image = { data: bonesH, width: W, height: H };
      bones.needsUpdate = true;
      let lod2: THREE.SkinnedMesh | null = null;
      let skinned: THREE.SkinnedMesh | null = null;
      scene.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh) return;
        skinned ??= m;
        if (o.name.endsWith("_lod2")) lod2 = m;
      });
      const far = (lod2 ?? skinned) as THREE.SkinnedMesh | null;
      if (!far) throw new Error("no skinned mesh in the glb");
      // crowd r39 (D233 item 2): the shirts' and jacket's normals relaxed off the body's anatomy (clothNormals.ts), on
      // every LOD before the far sets copy the lod2 geometry
      const relaxed = new Set<THREE.BufferGeometry>();
      scene.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh || relaxed.has(m.geometry)) return;
        relaxed.add(m.geometry);
        const st = R39.clothRelax ? relaxGeometryCloth(m.geometry, VARIANTS.pieces, CLIPS.regions, N_REGIONS) : null;
        if (st) Crowd.clothRelax[`${id}:${o.name}`] = st;
      });
      // crowd r39 (D235 ruling 4): relaxed hands in the idle and wait clips (handPose.ts), near rig only. The rest
      // rotations are the bind-pose bones' as loaded, before any mixer has posed them.
      const restQ = new Map<string, THREE.Quaternion>();
      scene.traverse((o) => {
        const m = /(fingers2?_[LR])$/.exec(o.name);
        if ((o as THREE.Bone).isBone && m && !restQ.has(m[1])) restQ.set(m[1], o.quaternion.clone());
      });
      if (R39.handRelax) Crowd.handRelax[id] = relaxHandClips(gltf.animations as unknown as THREE.AnimationClip[], (b) => restQ.get(b) ?? null);
      const propIdx = CLIPS.joints.indexOf("prop");
      const propBind = new THREE.Matrix4();
      if (propIdx >= 0 && far.skeleton.boneInverses[propIdx]) propBind.copy(far.skeleton.boneInverses[propIdx]).invert();
      const body: Body = {
        id, ready: false, failed: null, scene, clips: gltf.animations as unknown as THREE.AnimationClip[], bones, bonesH, width: W, propBind,
        spheres: bodySphereTemplates(far.geometry, CLIPS.joints, N_REGIONS, CLIPS.regions),
        far: [] as unknown as [FarSet, FarSet], nearPool: [], readyAt: 0, appear: pre?.appear ?? { value: this.fadeMs > 0 ? 0 : 1 },
        bytes: glbBuf.byteLength + binBytes, ms: 0,
      };
      if (pre) {
        // The far sets built on the stand-in take the body's geometry (same layout: no rebuild).
        for (const [i, fs] of pre.far.entries()) fs.mesh.geometry = this.farGeometry(far.geometry, i === 1);
        body.far = pre.far;
      } else body.far = [this.makeFar(id, this.farGeometry(far.geometry, false), bones, false, body.appear), this.makeFar(id, this.farGeometry(far.geometry, true), bones, true, body.appear)];
      // crowd r31: the band frames of the far mesh's flat caps (capDeform)
      const farFrames = capFramesOf(far.geometry);
      for (const fs of body.far) (fs.mesh.material as FarCrowdMaterial).setCapFrames(farFrames);
      body.ms = performance.now() - t0;
      this.bodies[id] = body;
      // Warm-up: both far sets and two near men per body, one plain and one mirrored (a mirrored
      // mesh needs its own pipeline: front face clockwise).
      const group: THREE.Object3D[] = [body.far[0].mesh, body.far[1].mesh];
      for (const mirrored of [false, true]) {
        const man = this.nearMan(body, mirrored);
        // Drawn 1 km below the floor until update() first places him (an unused man is hidden).
        man.root.matrixAutoUpdate = false;
        man.root.matrix.makeTranslation(0, -1000, 0);
        if (mirrored) man.root.matrix.scale(this.s.set(-1, 1, 1));
        man.root.matrixWorldNeedsUpdate = true;
        man.root.visible = false;
        man.root.traverse((o) => {
          if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name.endsWith("_lod0")) group.push(o);
        });
      }
      const holder = {
        get held() {
          return !body.ready;
        },
        set held(v: boolean) {
          if (!v && !body.ready) body.readyAt = performance.now();
          body.ready = !v;
        },
      };
      this.warmList.push({ holder, objs: group });
      this.stats.loadLog.push({ body: id, ms: Math.round(body.ms), bytes: body.bytes });
    } catch (e) {
      fail((e as Error).message);
    }
  }

  /** The far sets' geometry from a body mesh (or its stand-in): skinning attributes, wear packed into uv1. */
  private farGeometry(src: THREE.BufferGeometry, mirrored: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.name = `${src.name}.far${mirrored ? ".mirrored" : ""}`;
    for (const k of ["position", "normal", "uv", "uv1", "skinIndex", "skinWeight"]) {
      const a = src.getAttribute(k);
      if (a) g.setAttribute(k, a);
    }
    // uv1 = (wear = COLOR_0.a, piece): the wear rides in uv1.x (unused by the look), keeping the far
    // crowd at 8 vertex buffers with the instance matrix and the anim attribute.
    const col = src.getAttribute("color");
    const u1 = src.getAttribute("uv1");
    if (u1) {
      const packed = new Float32Array(u1.count * 2);
      for (let i = 0; i < u1.count; i++) {
        packed[i * 2] = col && col.itemSize >= 4 ? col.getW(i) : 1;
        packed[i * 2 + 1] = u1.getY(i);
      }
      g.setAttribute("uv1", new THREE.BufferAttribute(packed, 2));
    }
    const idx = src.getIndex();
    if (idx) {
      const arr = idx.array.slice() as Uint16Array | Uint32Array;
      if (mirrored) for (let i = 0; i < arr.length; i += 3) [arr[i + 1], arr[i + 2]] = [arr[i + 2], arr[i + 1]];
      g.setIndex(new THREE.BufferAttribute(arr, 1));
    }
    if (src.boundingSphere) g.boundingSphere = src.boundingSphere.clone();
    return g;
  }

  private makeFar(id: string, g: THREE.BufferGeometry, bones: THREE.DataTexture, mirrored: boolean, appear: { value: number }): FarSet {
    const cap = 256;
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    const mat = new FarCrowdMaterial(bones, anim, this.look, appear);
    const mesh = new THREE.InstancedMesh(g, mat, cap);
    mesh.name = `crowd.far.${id}${mirrored ? ".mirrored" : ""}`;
    mesh.frustumCulled = false;
    mesh.castShadow = false; // far crowd: no shadow pass (budget); near men cast shadows
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    mesh.userData.crowdFar = true;
    this.group.add(mesh);
    return { mesh, anim, count: 0 };
  }

  /**
   * A near man from the body's pool. Plain and mirrored men are separate pools: a man never flips
   * between the two, because three keeps one pipeline per draw and a flip of the front face drops
   * the old pipeline (when no other draw uses it) and compiles a new one mid-frame (the mid-tour
   * pipelines of the performance block).
   */
  private nearMan(body: Body, mirrored: boolean): NearMan {
    const free = body.nearPool.find((n) => !n.inUse && n.mirrored === mirrored);
    if (free) return free;
    prof.add("new.nearMan", 1);
    this.newNearThisFrame++;
    const root = cloneSkinned(body.scene);
    root.name = `crowd.near.${body.id}.${body.nearPool.length}`;
    const mat = (this.nearMat ??= new NearCrowdMaterial(this.look));
    const lodMeshes: THREE.Object3D[] = [];
    const meshes: NearMan["meshes"] = [];
    let propBone: THREE.Object3D | null = null;
    const propName = gltfName(`char.worker.${body.id}/prop`);
    root.traverse((o) => {
      if (o.name === propName) propBone = o;
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const keep = o.name.endsWith("_lod0");
      m.visible = keep;
      if (keep) {
        lodMeshes.push(m);
        meshes.push({ mesh: m, full: m.geometry });
        m.userData.lookRow = 0;
        m.material = mat;
        m.castShadow = this.castShadowNear;
        m.receiveShadow = true;
        m.frustumCulled = false;
      }
    });
    const propHolder = new THREE.Group();
    propHolder.name = "prop";
    (propBone as THREE.Object3D | null)?.add(propHolder);
    const lookRow = {
      set value(r: number) {
        for (const m of lodMeshes) m.userData.lookRow = r;
      },
      get value() {
        return (lodMeshes[0]?.userData.lookRow as number | undefined) ?? 0;
      },
    };
    const man: NearMan = { root, meshes, mask: -1, mixer: new THREE.AnimationMixer(root), actions: {}, current: null, lookRow, propBone, propHolder, propId: null, inUse: false, mirrored };
    this.group.add(root);
    body.nearPool.push(man);
    return man;
  }

  /** crowd r22: per-man stance variation on/off (diagnosis switch; off with ?stance=0). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static stanceVaryOn = new URLSearchParams(((globalThis as any).location?.search as string | undefined) ?? "").get("stance") !== "0";
  private stanceCache = new Map<string, StanceParams>();
  /** Rewrites the near man's bone transforms after the clip sample: the pose in his armature node's frame, varied. */
  private varyStance(man: NearMan, bodyId: string, workerId: string, tS: number): void {
    if (!man.stance) {
      const bones = man.meshes[0]?.mesh.skeleton.bones ?? [];
      const byName = new Map<string, THREE.Bone>();
      for (const n of Object.keys(STANCE_PARENT)) {
        const want = gltfName(`char.worker.${bodyId}/${n}`);
        const b = bones.find((x) => x.name === want);
        if (b) byName.set(n, b);
      }
      if (byName.size !== Object.keys(STANCE_PARENT).length) {
        man.stance = { bones: [], frame: new THREE.Matrix4(), axes: GLTF_AXES };
        return;
      }
      // the frame of the root bone's parent relative to the man's root node (the glTF model frame: +X left, +Y up, +Z
      // forward); the axes are carried into it
      const frame = new THREE.Matrix4();
      for (let o = byName.get("root")!.parent; o && o !== man.root; o = o.parent) {
        o.updateMatrix();
        frame.premultiply(o.matrix);
      }
      const inv = new THREE.Matrix4().extractRotation(frame).transpose();
      const axes = { L: GLTF_AXES.L.clone().applyMatrix4(inv), U: GLTF_AXES.U.clone().applyMatrix4(inv), F: GLTF_AXES.F.clone().applyMatrix4(inv) };
      man.stance = { bones: [...byName], frame, axes };
    }
    const st = man.stance;
    if (!st.bones.length) return;
    let sp = this.stanceCache.get(workerId);
    if (!sp) this.stanceCache.set(workerId, (sp = stanceParams(workerId)));
    if (!st.base) st.base = st.bones.map(() => new THREE.Quaternion());
    for (const [i, [, b]] of st.bones.entries()) st.base[i].copy(b.quaternion);
    // crowd r23: and the clip's pelvis position (the stance moves the pelvis; stanceVary.ts step 0)
    const hipsBone = st.bones.find(([n]) => n === "hips")?.[1];
    if (hipsBone) (st.hipsPos ??= new THREE.Vector3()).copy(hipsBone.position);
    const P: Pose = {};
    for (const [n, b] of st.bones) {
      b.updateMatrix();
      const par = STANCE_PARENT[n];
      P[n] = par ? P[par].clone().multiply(b.matrix) : b.matrix.clone();
    }
    applyStance(P, sp, st.axes, tS); // crowd r32: tS (simulated s) drives the weight-shift sway
    // rotations only: every bone has a rotation track, so the mixer rewrites them each frame (no drift), and a bone's
    // local offset from its parent is unchanged by turns of its ancestors (positions and scales stay the clip's)
    const inv = new THREE.Matrix4(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
    for (const [n, b] of st.bones) {
      const par = STANCE_PARENT[n];
      if (!par) continue;
      inv.copy(P[par]).invert().multiply(P[n]).decompose(tp, b.quaternion, ts);
      if (n === "hips") b.position.copy(tp); // crowd r23: the pelvis move (its position track is the clip's, restored below)
    }
  }

  private toolSet(propId: string) {
    let t = this.tools[propId];
    if (t) return t;
    prof.add("new.toolSet", 1);
    t = this.tools[propId] = { set: new THREE.Group(), asset: null, far: [], count: 0, pieces: [] };
    t.set.name = `crowd.tool.${propId}`;
    this.group.add(t.set);
    this.toolLoads[propId] = loadAsset(propId, this.toolErrors).then((a) => {
      if (!a) return;
      t.asset = a;
      const group: THREE.Object3D[] = [];
      t.pieces = piecesAt(a, 1).map((p) => ({ geometry: p.geometry, material: p.material, local: p.local }));
      for (const p of t.pieces) {
        const m = new THREE.InstancedMesh(p.geometry, p.material, 64);
        m.frustumCulled = false;
        m.count = 0;
        m.castShadow = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        t.set.add(m);
        t.far.push(m);
        group.push(m);
      }
      // Near-camera tool meshes (setNearProp: plain meshes of lod0, casting): one hidden template
      // per piece, only for the warm-up, so a man picking up the tool costs no node build.
      // Plain and mirrored (a tool in a mirrored man's hand draws with the other front face).
      for (const p of piecesAt(a, 0)) {
        for (const sx of [1, -1]) {
          const m = new THREE.Mesh(p.geometry, p.material);
          m.name = `crowd.tool.${propId}.warm${sx < 0 ? ".mirrored" : ""}`;
          m.castShadow = true;
          m.visible = false;
          m.frustumCulled = false;
          m.position.y = -1000; // drawn only by the warm-up, below the floor
          m.scale.x = sx;
          t.set.add(m);
          group.push(m);
        }
      }
      this.warmList.push({ objs: group });
    });
    return t;
  }

  /** Prop joint matrix (relative to the worker root) for a far worker at bone rows a/b. */
  private propMatrix(body: Body, rowA: number, rowB: number, bl: number, out: THREE.Matrix4): THREE.Matrix4 {
    const j = CLIPS.joints.indexOf("prop");
    const e: number[] = [];
    for (let k = 0; k < 3; k++) {
      const ia = (rowA * body.width + j * 3 + k) * 4;
      const ib = (rowB * body.width + j * 3 + k) * 4;
      for (let c = 0; c < 4; c++) e.push(HALF[body.bonesH[ia + c]] * (1 - bl) + HALF[body.bonesH[ib + c]] * bl);
    }
    out.set(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], 0, 0, 0, 1);
    return out.multiply(body.propBind);
  }

  private bodyRows(body: Body, choice: ClipChoice): { a: number; b: number; bl: number } {
    const info = CLIPS.bodies[body.id].bones;
    const c = info.clips[choice.clip] ?? info.clips["idle.stand"];
    const clip = CLIPS.clips[choice.clip] ?? CLIPS.clips["idle.stand"];
    const f = Math.max(0, Math.min(c.frames - 1, (choice.t / Math.max(1e-6, clip.duration_s)) * (c.frames - 1)));
    const f0 = Math.floor(f);
    const f1 = clip.loop ? (f0 + 1) % c.frames : Math.min(c.frames - 1, f0 + 1);
    return { a: c.row + f0, b: c.row + f1, bl: f - f0 };
  }

  /**
   * Draws the workers for this frame. `mode` and `wallS` as in chooseClip; `T` simulated ms.
   * Returns the ids drawn as proxies (body not ready).
   */
  update(list: CrowdWorker[], T: number, mode: "clip" | "pooled" | "pose", wallS: number, camera: THREE.Camera): void {
    const nearTris: number[] = [];
    const st: CrowdStats = { ...this.stats, held: 0, standIns: 0, fading: 0, nearestFarM: null, nearestFarInViewM: null, farInViewWithinNearM: 0, nearTriangles: null, near: 0, far: 0, culled: 0, mirrored: 0, proxies: 0, clips: {}, clamped: 0, background: 0, backgroundNear: 0, backgroundPending: 0, variants: {}, substituted: {}, variantChanged: 0, gaps: [], carryDrawn: {}, bodiesReady: Object.keys(this.bodies).filter((k) => this.bodies[k].ready), bodiesFailed: this.stats.bodiesFailed };
    this.proxyIds = [];
    if (this.who) {
      this.who = [];
      this.whoNear = [];
    }
    this.newNearThisFrame = 0;
    const wallNow = performance.now();
    for (const b of Object.values(this.bodies)) {
      for (const f of b.far) f.count = 0;
      for (const n of b.nearPool) n.inUse = false;
      b.appear.value = !b.ready ? 0 : this.fadeMs > 0 ? Math.min(1, Math.max(0, (wallNow - b.readyAt) / this.fadeMs)) : 1;
    }
    for (const t of Object.values(this.tools)) t.count = 0;
    if (this.standInMen) this.standInMen.count = 0;
    camera.updateMatrixWorld();
    const cam = this.v.setFromMatrixPosition(camera.matrixWorld).clone();
    const occ = this.occluders;
    occ?.begin();
    this.frustum.setFromProjectionMatrix(this.mtmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), (camera as THREE.Camera & { coordinateSystem?: number }).coordinateSystem as never);
    // crowd r08: men on their body's own variant take another one where the man before them on the
    // line plays the same clip in the same variant (list order is line order)
    const ownRows: { id: string; transport: string | null; clip: string | null; own: string; left?: number }[] = [];
    for (const x of list) {
      if (x.fixed || x.variant !== OWN_VARIANT) continue;
      const bid = this.bodyOverride.get(x.w.id) ?? this.lookOf(x.w.id).body;
      const own = (CLIPS.bodies[bid] as unknown as { postureVariant?: string } | undefined)?.postureVariant ?? "v0";
      ownRows.push({ id: x.w.id, transport: x.w.transport, clip: chooseClip(x.w, T, mode, wallS, ANIM_MAP, CLIPS)?.clip ?? null, own, left: leftOf(x.pos, x.yaw) });
    }
    const nc = (CLIP_EXCLUSIONS as unknown as { neighbourCollision?: { clips?: NeighbourCollision; mixed?: NeighbourCollisionMixed } }).neighbourCollision;
    const ownVariant = spreadNeighbourVariants(ownRows, nc?.clips ?? {}, nc?.mixed ?? {});
    const ranked = list
      .map((x) => ({ x, d: Math.hypot(x.pos[0] - cam.x, x.pos[1] + 1.0 - cam.y, x.pos[2] - cam.z), inView: this.inView(x.pos) }))
      .sort((a, b) => a.d - b.d);
    let nNear = 0;
    const gaps = new Set<string>();
    for (const { x, d, inView } of ranked) {
      const farIn = inView; // crowd r39 (D235 ruling 1): one sphere for the near and far tests
      const look = this.lookOf(x.w.id);
      let choice = x.fixed ? fixedClip(x.fixed, mode, wallS) : chooseClip(x.w, T, mode, wallS, ANIM_MAP, CLIPS);
      // crowd r07: a carry clip excluded on his body (the wheel through him, diag_carry.py) is not
      // replaced; the man is drawn with a clean body from the first time he is seen carrying, and
      // keeps it (one change per session, at the load and unload stations only)
      if (!x.fixed && choice) {
        const cb = carryBody(CLIP_EXCLUSIONS, CLIPS as unknown as PairingCatalogue, this.bodyOverride.get(x.w.id) ?? look.body, choice.clip);
        if (cb) this.bodyOverride.set(x.w.id, cb);
      }
      const body = this.bodies[x.fixed?.body ?? this.bodyOverride.get(x.w.id) ?? look.body];
      if (!body?.ready) {
        // fe-held-standins: a line man is drawn as the stand-in man until his body is ready (held
        // only when the stand-in men are not warmed yet); a background man waits, then fades in.
        if (this.carry.has(x.w.id)) st.carryDrawn[x.w.id] = "none";
        if (x.fixed) st.backgroundPending++;
        else {
          const bid = this.bodyOverride.get(x.w.id) ?? look.body;
          if (this.pushStandIn(x, bid, choice ? this.lineClip(x, bid, choice.clip, ownVariant).clip : null, 0)) st.standIns++;
          else st.held++;
        }
        continue;
      }
      if (body.appear.value < 1) st.fading++;
      // fe-held-standins: the stand-in dissolves out as the real man dissolves in (fe-dissolve: on the complementary pixels).
      if (!x.fixed && body.appear.value < 1 && this.pushStandIn(x, body.id, choice ? this.lineClip(x, body.id, choice.clip, ownVariant).clip : null, body.appear.value)) st.standIns++;
      if (!choice) continue;
      if (x.fixed) {
        // crowd r07: a background man plays a seeded posture variant of his clip (stance variety),
        // never an excluded (body, clip) pair; when none is clean, an idle-safe substitute.
        // crowd r34 follow-up (D196 ruling 2): the variant of his posture class (department shares, crowdPosture.ts);
        // crowd r35: the upright class plays the upright variant v5 where his clip has it
        // crowd r36 (D204 ruling 4): the played clip first, then the variant from that clip's own posture row
        // crowd r37 (D205): his class is the layer's quota class for the state (fixed.posture)
        const pr = resolvePosturePairing(CLIP_EXCLUSIONS, CLIPS as unknown as PairingCatalogue, body.id, choice.clip, (c) => postureVariant(x.w.id, body.id, c, departmentOf(x.w.id), true, undefined, x.fixed?.posture) ?? hashVariant(x.w.id), true);
        if (pr.clip !== choice.clip) {
          if (pr.substitutedFrom) st.substituted[`${pr.substitutedFrom}>${pr.clip}`] = (st.substituted[`${pr.substitutedFrom}>${pr.clip}`] ?? 0) + 1;
          choice = fixedClip({ clip: pr.clip, phaseS: x.fixed.phaseS }, mode, wallS);
        }
      } else {
        // Posture variant: the offset and turn are in the clip; the root is not moved or turned.
        // crowd r07: the (body, clip) pairing is resolved against the face-cover exclusions.
        const pr = resolvePosturePairing(CLIP_EXCLUSIONS, CLIPS as unknown as PairingCatalogue, body.id, choice.clip, (c) => this.lineWant(x, body.id, c, ownVariant));
        const vc = pr.clip;
        if (vc !== choice.clip) {
          const dBase = CLIPS.clips[choice.clip].duration_s;
          const dVar = CLIPS.clips[vc].duration_s;
          const t = Math.abs(dBase - dVar) < 1e-6 ? choice.t : (choice.t / Math.max(1e-6, dBase)) * dVar;
          choice = { ...choice, clip: vc, t };
          if (pr.substitutedFrom) {
            // the substitute's own tool in the hands, shown in its own window
            const sc = CLIPS.clips[vc];
            const prop = sc.prop && sc.prop !== "unit" && sc.prop !== "part" ? sc.prop : null;
            choice = { ...choice, prop, propShown: !!prop && sc.propVisible.some(([a, b]) => t >= a && t <= b), flowDependent: sc.flowDependent };
            st.substituted[`${pr.substitutedFrom}>${vc}`] = (st.substituted[`${pr.substitutedFrom}>${vc}`] ?? 0) + 1;
          }
          if (pr.variantChanged) st.variantChanged++;
          if (/\.v[012]$/.test(vc)) st.variants[vc.slice(-2)] = (st.variants[vc.slice(-2)] ?? 0) + 1;
        }
      }
      if (choice.gap) gaps.add(choice.gap);
      st.clips[choice.clip] = (st.clips[choice.clip] ?? 0) + 1;
      if (choice.clamped) st.clamped++;
      const mirror = choice.flowDependent && flowToLeft(x.yaw, x.flow);
      if (mirror) st.mirrored++;
      const row = this.rowFor(x.w.id);
      if (this.who) {
        const scr = (dy: number) => {
          const p = new THREE.Vector3(x.pos[0], x.pos[1] + dy, x.pos[2]).project(camera);
          return [+((p.x + 1) / 2).toFixed(4), +((1 - p.y) / 2).toFixed(4), +p.z.toFixed(4)];
        };
        this.who.push({ id: x.w.id, bg: !!x.fixed, body: body.id, clip: choice.clip, t: +choice.t.toFixed(3), near: inView && d <= this.nearDistM, mirror, pos: x.pos.map((v) => +v.toFixed(3)), yaw: +x.yaw.toFixed(4), feet: scr(0), pelvis: scr(0.95), head: scr(1.6), d: +d.toFixed(2) });
      }
      // crowd r12: per-man stance turn about the work point (STANCE_YAW_DEG), not for walking or carrying
      const root = /^(walk|carry)\./.test(choice.clip) ? { pos: x.pos, yaw: x.yaw } : stanceRoot(x.pos, x.yaw, x.w.id);
      this.q.setFromAxisAngle(this.axisY, root.yaw);
      this.mtmp.compose(this.v.set(root.pos[0], root.pos[1], root.pos[2]), this.q, this.s.set(mirror ? -1 : 1, 1, 1));
      // A carried unit (D021, carry.ts): the stage asset world.ts put in `carry` for this man, only
      // while the clip holds it; any other prop through propAssetFor.
      const isCarry = choice.prop === "unit";
      const propAsset = !choice.propShown || !choice.prop ? null : isCarry ? this.carry.get(x.w.id) ?? null : this.propAssetFor(choice.prop, choice.clip);
      if (this.carry.has(x.w.id)) st.carryDrawn[x.w.id] = "none";
      // Near man: from the pool, or a new clone within this frame's allowance (else far this frame).
      // D021 / men audit finding 3: background men take the near rig under the same rule as the
      // simulated men (nearest first, within nearDistM, at most maxNear in all), so a man 1 m from
      // the camera is never the low-poly far mesh. QA round 07 (tour W03): only men in or at the
      // edge of the view take a near slot; men behind the camera used up the 24 slots and left far
      // bodies 5 m in front of it.
      if (inView && nNear < this.maxNear && d <= this.nearDistM && (this.newNearThisFrame < this.maxNewNearPerFrame || body.nearPool.some((n) => !n.inUse && n.mirrored === mirror))) {
        if (x.fixed) {
          st.background++;
          st.backgroundNear++;
        }
        nNear++;
        const man = this.nearMan(body, mirror);
        man.inUse = true;
        man.root.visible = true;
        man.root.matrixAutoUpdate = false;
        man.root.matrix.copy(this.mtmp);
        man.root.matrixWorldNeedsUpdate = true;
        man.lookRow.value = row;
        for (const { mesh } of man.meshes) mesh.userData.appear = body.appear.value;
        // crowd r15: with the face texture's moustache tiles the moustache card (a strip standing off the lip,
        // the "floating block" of the head diagnosis) is not drawn; the texture paints the moustache
        const mask = MOUSTACHE_BIT && faceTex ? this.lookOf(x.w.id).pieceMask & ~MOUSTACHE_BIT : this.lookOf(x.w.id).pieceMask;
        if (man.mask !== mask) {
          man.mask = mask;
          for (const { mesh, full } of man.meshes) mesh.geometry = wornGeometry(full, mask);
          // crowd r31: the band frame of his worn flat cap (capDeform); none: the cap is not deformed
          const capPiece = FLAT_CAP_IDX.find((i) => i >= 0 && (mask & (1 << i)) !== 0) ?? -1;
          for (const { mesh, full } of man.meshes) {
            const fr = capPiece >= 0 ? capFramesOf(full).get(capPiece) : undefined;
            mesh.userData.capPiece = fr ? capPiece : -1;
            mesh.userData.capFrame = fr ? capFrameVec(fr) : undefined;
          }
        }
        for (const { mesh } of man.meshes) nearTris.push((mesh.geometry.index?.count ?? 0) / 3);
        const clip = body.clips.find((c) => c.name === choice.clip) ?? body.clips.find((c) => c.name === "idle.stand");
        if (clip) {
          let act = man.actions[clip.name];
          if (!act) {
            prof.add("new.clipAction", 1);
            act = man.actions[clip.name] = man.mixer.clipAction(clip);
          }
          if (man.current !== clip.name) {
            if (man.current) man.actions[man.current]?.stop();
            act.play();
            man.current = clip.name;
          }
          act.time = Math.min(choice.t, clip.duration - 1e-4);
          // crowd r22: the clip's own rotations back first; three's PropertyMixer writes a bone only when the sampled
          // value changed since its last write, so at an unchanged clip time the varied rotations would stay and the
          // variation would be applied again on top of them, frame after frame
          if (man.stance?.base) for (const [i, [n, b]] of man.stance.bones.entries()) {
            b.quaternion.copy(man.stance.base[i]);
            if (n === "hips" && man.stance.hipsPos) b.position.copy(man.stance.hipsPos);
          }
          man.mixer.update(0);
          // crowd r22: the man's own stance on top of the clip (world/src/stanceVary.ts), hands kept on the work
          if (Crowd.stanceVaryOn && !STANCE_SKIP.test(clip.name)) this.varyStance(man, body.id, x.w.id, T / 1000);
          else if (man.stance) man.stance.base = undefined;
        }
        if (occ && d <= this.occluderM) this.addSpheres(occ, body, this.bodyRows(body, choice), this.mtmp, row);
        this.setNearProp(man, propAsset, choice.toolPart);
        if (isCarry && propAsset && man.propHolder.children.length > 0) st.carryDrawn[x.w.id] = "near";
        if (this.who) {
          const hw = this.lookOf(x.w.id).pieces.find((p) => /^(cap_|hat_)/.test(p)) ?? "none";
          this.whoNear.push({ id: x.w.id, body: body.id, headwear: hw, man });
        }
        st.near++;
        continue;
      }
      // crowd r39 (D234 r3): a far man whose bound (crowdCull.ts, measured reach plus a tool margin) misses the
      // view frustum is not drawn, nor is his far tool; his occluder spheres stay (he may shade what is in view).
      // A man holding a carried unit is always drawn (the unit's drawn-once check counts it in his hands).
      if (!drawFarMan(farIn, isCarry && !!propAsset)) {
        if (occ && d <= this.occluderM) this.addSpheres(occ, body, this.bodyRows(body, choice), this.mtmp, row);
        st.culled++;
        continue;
      }
      const set = body.far[mirror ? 1 : 0];
      if (set.count >= set.mesh.instanceMatrix.count) continue; // capacity (256 per body and side)
      const i = set.count++;
      set.mesh.setMatrixAt(i, this.mtmp);
      const r = this.bodyRows(body, choice);
      set.anim.setXYZW(i, r.a, r.b, r.bl, row);
      if (occ && d <= this.occluderM) this.addSpheres(occ, body, r, this.mtmp, row);
      st.far++;
      if (st.nearestFarM === null) st.nearestFarM = +d.toFixed(2);
      if (inView && st.nearestFarInViewM === null) st.nearestFarInViewM = +d.toFixed(2);
      if (inView && d <= this.nearDistM) st.farInViewWithinNearM++;
      if (x.fixed) st.background++;
      if (propAsset && (this.farTools || isCarry)) {
        const t = this.toolSet(propAsset);
        if (t.far.length && t.count < 64) {
          this.propMatrix(body, r.a, r.b, r.bl, this.mtmp2).premultiply(this.mtmp);
          const k = t.count++;
          for (let p = 0; p < t.far.length; p++) t.far[p].setMatrixAt(k, this.mtmp3.multiplyMatrices(this.mtmp2, t.pieces[p].local));
          if (isCarry) st.carryDrawn[x.w.id] = "far";
        }
      }
    }
    for (const b of Object.values(this.bodies)) {
      for (const f of b.far) {
        f.mesh.count = f.count;
        f.mesh.visible = f.count > 0;
        f.mesh.instanceMatrix.needsUpdate = true;
        f.anim.needsUpdate = true;
      }
      for (const n of b.nearPool) if (!n.inUse) n.root.visible = false;
    }
    for (const t of Object.values(this.tools)) for (const m of t.far) {
      m.count = t.count;
      m.visible = t.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
    const sm = this.standInMen;
    if (sm && !sm.holder.held) {
      sm.mesh.count = sm.count;
      sm.mesh.visible = sm.count > 0;
      if (sm.count > 0) {
        sm.mesh.instanceMatrix.needsUpdate = true;
        sm.anim.needsUpdate = true;
      }
    }
    st.proxies = this.proxyIds.length;
    st.gaps = [...gaps, ...this.toolErrors];
    if (nearTris.length) st.nearTriangles = { min: Math.min(...nearTris), mean: Math.round(nearTris.reduce((a, b) => a + b, 0) / nearTris.length), max: Math.max(...nearTris) };
    this.stats = st;
  }
  private readonly mtmp3 = new THREE.Matrix4();
  /** Light pass 14: occluders of the probe light (world.ts sets them; null = none). */
  occluders: Occluders | null = null;
  /** Men farther than this from the camera add no occluder spheres (m). */
  occluderM = 20;
  /**
   * The man's spheres posed as his far body is skinned (bone rows a, b blended by bl, then the
   * root matrix): centre = root x S_j x c_rest; radius as in the rest pose. Albedo: luminance of
   * his look colour of the sphere's region.
   */
  private addSpheres(occ: Occluders, body: Body, r: { a: number; b: number; bl: number }, root: THREE.Matrix4, row: number): void {
    const B = body.bonesH, T = HALF, W = body.width, e = root.elements, bl = r.bl;
    for (const sp of body.spheres) {
      // Headwear disc: only when he wears that piece (look row flag texel).
      if (sp.disc && !(this.lookData[(row * LOOK_W + N_REGIONS + sp.disc.piece) * 4] > 0.5)) continue;
      const [px, py, pz] = sp.c;
      const out = [0, 0, 0];
      const nrm = [0, 0, 0];
      const mm = sp.disc?.m;
      for (let k = 0; k < 3; k++) {
        const oa = (r.a * W + sp.joint * 3 + k) * 4, ob = (r.b * W + sp.joint * 3 + k) * 4;
        const a0 = T[B[oa]], a1 = T[B[oa + 1]], a2 = T[B[oa + 2]], a3 = T[B[oa + 3]];
        const m0 = a0 + (T[B[ob]] - a0) * bl, m1 = a1 + (T[B[ob + 1]] - a1) * bl, m2 = a2 + (T[B[ob + 2]] - a2) * bl, m3 = a3 + (T[B[ob + 3]] - a3) * bl;
        out[k] = m0 * px + m1 * py + m2 * pz + m3;
        if (mm) nrm[k] = m0 * mm[0] + m1 * mm[1] + m2 * mm[2];
      }
      const x = e[0] * out[0] + e[4] * out[1] + e[8] * out[2] + e[12];
      const y = e[1] * out[0] + e[5] * out[1] + e[9] * out[2] + e[13];
      const z = e[2] * out[0] + e[6] * out[1] + e[10] * out[2] + e[14];
      const o = (row * LOOK_W + sp.region) * 4;
      const alb = 0.2126 * this.lookData[o] + 0.7152 * this.lookData[o + 1] + 0.0722 * this.lookData[o + 2];
      if (mm) {
        const nx = e[0] * nrm[0] + e[4] * nrm[1] + e[8] * nrm[2];
        const ny = e[1] * nrm[0] + e[5] * nrm[1] + e[9] * nrm[2];
        const nz = e[2] * nrm[0] + e[6] * nrm[1] + e[10] * nrm[2];
        const len = Math.hypot(nx, ny, nz) || 1;
        // The disc shades his own face as well: no owner.
        occ.add(x, y, z, sp.r, alb, -1, [nx / len, ny / len, nz / len]);
      } else occ.add(x, y, z, sp.r, alb, row);
    }
  }
  private readonly frustum = new THREE.Frustum();
  /** A man's sphere touches the view frustum. Crowd r39 (D235 ruling 1): the near test uses the far cull's sphere
   * (crowdCull.ts: measured body reach 1.31 m plus 0.35 m tool margin, radius 1.7 m; was 1.2 m, smaller than the reach),
   * so a man whose hand or tool is in frame is never left out of the near set at the frame edge. */
  private inView(pos: [number, number, number]): boolean {
    return farManInView(this.frustum, pos);
  }

  private setNearProp(man: NearMan, propAsset: string | null, toolPart: string | null): void {
    const key = propAsset ? `${propAsset}|${toolPart ?? ""}` : null;
    if (man.propId === key) return;
    man.propId = key;
    man.propHolder.clear();
    prof.add("new.nearProp", 1);
    if (!propAsset) return;
    // Loaded already (every carried unit: world.ts waits for carryReady): built in this frame, so
    // the hand is never empty for the frame of the pick (defect pass 2026-12-10, item 3). Else
    // when the asset arrives.
    const loaded = this.tools[propAsset]?.asset;
    if (loaded) return this.fillNearProp(man, loaded, propAsset, toolPart);
    void loadAsset(propAsset, this.toolErrors).then((a) => {
      if (!a || man.propId !== key) return;
      this.fillNearProp(man, a, propAsset, toolPart);
    });
  }

  private fillNearProp(man: NearMan, a: LoadedAsset, propAsset: string, toolPart: string | null): void {
    {
      man.propHolder.clear();
      // A brace carries several bits as child parts: show the one the operation names (anim_map toolPart).
      const bits = a.lods[0]?.map((p) => p.part).filter((p) => p !== gltfName(propAsset)) ?? [];
      const wanted = toolPart ? gltfName(`${propAsset}/${toolPart}`) : null;
      for (const p of piecesAt(a, 0)) {
        if (wanted && bits.includes(p.part) && p.part !== wanted && /bit/.test(p.part)) continue;
        const m = new THREE.Mesh(p.geometry, p.material);
        m.matrixAutoUpdate = false;
        m.matrix.copy(p.local);
        m.castShadow = true;
        man.propHolder.add(m);
      }
    }
  }

  /** Every clip the binding chose this frame per worker (for tests and the QA gap list). */
  dispose(): void {
    this.group.removeFromParent();
  }
}
