// fe-first-view (D121 ruling 2): stand-in geometry for the worker bodies' render states.
//
// A body's far sets and the shared near material are built against a three-vertex geometry with
// the same vertex attribute layout as the body files (names, component types, item sizes,
// normalisation), so their node builds and pipelines are made during pre-show, before the files
// arrive. three keys a render object's node state on the material and on this layout only
// (RenderObject.getGeometryCacheKey: attribute names, item sizes, normalised flags), so swapping
// in the real geometry later builds nothing. world/test/crowdStandIn.test.ts checks the layout
// against every shipped body glb; a body file with another layout fails that test, not the view.
//
// A stand-in is never drawn as a man: far sets stay at count 0 and hidden until their body is
// filled and warmed; the near stand-ins are hidden meshes 1 km below the floor that only the
// load-time warm-up draws (from its warm root).

import * as THREE from "three/webgpu";

type Arr = Float32Array | Uint8Array | Int8Array | Uint16Array;
type Ctor = new (n: number) => Arr;

/** One vertex attribute as GLTFLoader creates it from the body glb (accessor type -> typed array). */
export interface StandInAttr {
  /** three's attribute name (GLTFLoader: TEXCOORD_n -> uv / uv1 / uv2, COLOR_0 -> color, JOINTS_0 -> skinIndex, WEIGHTS_0 -> skinWeight). */
  name: string;
  /** glTF accessor component type (5126 float, 5121 ubyte, 5120 byte, 5123 ushort). */
  componentType: 5126 | 5121 | 5120 | 5123;
  itemSize: number;
  normalized: boolean;
}

/** glTF attribute name -> three's name, as GLTFLoader maps them. */
export const GLTF_TO_THREE: Record<string, string> = {
  POSITION: "position",
  NORMAL: "normal",
  TEXCOORD_0: "uv",
  TEXCOORD_1: "uv1",
  TEXCOORD_2: "uv2",
  COLOR_0: "color",
  JOINTS_0: "skinIndex",
  WEIGHTS_0: "skinWeight",
};

/** Attributes of the far LOD (lod2) of every body file, as shipped (pack_char.ts). */
export const BODY_FAR_LAYOUT: readonly StandInAttr[] = [
  { name: "position", componentType: 5126, itemSize: 3, normalized: false },
  { name: "normal", componentType: 5120, itemSize: 3, normalized: true },
  { name: "uv", componentType: 5123, itemSize: 2, normalized: true },
  { name: "uv1", componentType: 5126, itemSize: 2, normalized: false },
  { name: "color", componentType: 5121, itemSize: 4, normalized: true },
  { name: "skinIndex", componentType: 5121, itemSize: 4, normalized: false },
  { name: "skinWeight", componentType: 5121, itemSize: 4, normalized: true },
];

/** Attributes of the near LOD (lod0): the far set plus the head chart (TEXCOORD_2). */
export const BODY_NEAR_LAYOUT: readonly StandInAttr[] = [...BODY_FAR_LAYOUT, { name: "uv2", componentType: 5126, itemSize: 2, normalized: false }];

/** glTF index component type of the body meshes (5123: Uint16). */
export const BODY_INDEX_TYPE = 5123;

const CTOR: Record<StandInAttr["componentType"], Ctor> = { 5126: Float32Array, 5121: Uint8Array, 5120: Int8Array, 5123: Uint16Array };

/** A three-vertex, one-triangle geometry with the given layout (all values 0). */
export function standInGeometry(layout: readonly StandInAttr[], name: string): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.name = name;
  for (const a of layout) g.setAttribute(a.name, new THREE.BufferAttribute(new CTOR[a.componentType](3 * a.itemSize), a.itemSize, a.normalized));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  return g;
}

/**
 * A hidden near-man stand-in: a skinned mesh with `bones` joints on the near layout, the given
 * material, 1 km below the floor; mirrored (x scale -1) for the other front face.
 */
export function standInNearMan(material: THREE.Material, bones: number, mirrored: boolean, castShadow: boolean): THREE.SkinnedMesh {
  const m = new THREE.SkinnedMesh(standInGeometry(BODY_NEAR_LAYOUT, "crowd.standin.near"), material);
  const list = Array.from({ length: bones }, () => new THREE.Bone());
  for (const b of list.slice(1)) list[0].add(b);
  m.add(list[0]);
  m.bind(new THREE.Skeleton(list));
  m.name = `crowd.standin.near${mirrored ? ".mirrored" : ""}`;
  m.userData.lookRow = 0;
  m.userData.standIn = true;
  m.castShadow = castShadow;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.visible = false;
  m.position.y = -1000;
  if (mirrored) m.scale.x = -1;
  return m;
}

// fe-held-standins (D133 ruling 1): a man-shaped stand-in for line men whose body file has not
// arrived yet. Built in code (no bytes loaded), facing +Z like the body files, 1.75 m tall (scaled
// per body by stature). Same region / piece convention as the body files: uv.x = region
// (floor(uv.x * 16)), uv.y = baked AO, uv1 = (wear, piece), so the man's own look row colours it
// (shirt, trousers, cap, skin) and hides the pieces he does not wear. Coarse on purpose: it shows
// for the 1 to 5 s until the body arrives and dissolves into the real man.
//
// fe-dissolve (D137 ruling 3): three generic poses instead of one (bench work, brace, upright),
// each built on the mean posed joints of its clips (crowdStandInPoses.ts, generated from the shipped
// clips by world/tools/gen_standin_poses.ts). All three are in one geometry; the vertex attribute
// `standInPose` names a vertex's pose, and the material draws only the instance's own pose (one
// draw, one pipeline, as before). Each pose has its hips at x = z = 0, pelvis facing +Z; the crowd
// places it where the man's clip has its hips (standInPlacement).

/** Stature the stand-in is modelled at (m); scaled per body by stature_m / STANDIN_STATURE_M. */
export const STANDIN_STATURE_M = 1.75;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const v3 = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);

/** A tapered cylinder (closed) from a to b, radii ra at a and rb at b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, seg = 8): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(rb, ra, Math.max(1e-3, d.length()), seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** An ellipsoid at the origin with radii r. */
function blob(r: THREE.Vector3, w = 10, h = 8): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, w, h);
  g.scale(r.x, r.y, r.z);
  return g;
}

/** A frame at `o` whose +Y is `up` and +Z is `fwd` (made orthogonal to up); +X = up x fwd (his left). */
function frame(o: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3): THREE.Matrix4 {
  const y = up.clone().normalize();
  const z = fwd.clone().sub(y.clone().multiplyScalar(fwd.dot(y))).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(o);
}

/** Geometry modelled about the frame's origin, moved by `local` in the frame, then carried by it. */
const inFrame = (g: THREE.BufferGeometry, f: THREE.Matrix4, local: THREE.Vector3) => g.translate(local.x, local.y, local.z).applyMatrix4(f);

/** One generic pose's joints (crowdStandInPoses.ts StandInPose). */
export interface PoseJoints {
  pos: Record<string, readonly number[]>;
  up: Record<"hips" | "chest" | "head", readonly number[]>;
  fwd: Record<"hips" | "chest" | "head", readonly number[]>;
}

type Part = { g: THREE.BufferGeometry; region: string; piece: string; ao: number };

/** The parts of one pose, built on its joints. */
function poseParts(p: PoseJoints): Part[] {
  const parts: Part[] = [];
  const add = (g: THREE.BufferGeometry, region: string, piece = "body", ao = 1) => parts.push({ g, region, piece, ao });
  const J = (n: string) => v3(p.pos[n]);
  const hips = J("hips");
  const neck = J("neck");
  const head = J("head");
  // Pelvis frame turned only about +Y (aprons hang plumb); torso along hips -> neck, facing as the chest; head as the head bone.
  const hipFwd = v3(p.fwd.hips).setY(0);
  const pelvis = frame(hips, V(0, 1, 0), hipFwd);
  const torsoUp = neck.clone().sub(hips);
  const L = torsoUp.length();
  const torso = frame(hips, torsoUp, v3(p.fwd.chest));
  const headF = frame(head, v3(p.up.head), v3(p.fwd.head));
  for (const s of ["L", "R"]) {
    // boots (pointing as the pelvis), shins and thighs
    const foot = J(`foot_${s}`);
    add(inFrame(new THREE.BoxGeometry(0.11, 0.09, 0.27), frame(V(foot.x, 0, foot.z), V(0, 1, 0), hipFwd), V(0, 0.045, 0.045)), "boots", "body", 0.8);
    add(limb(V(foot.x, 0.08, foot.z), J(`shin_${s}`), 0.06, 0.07), "trousers", "body", 0.85);
    add(limb(J(`shin_${s}`), J(`thigh_${s}`), 0.07, 0.095), "trousers", "body", 0.9);
  }
  add(inFrame(blob(V(0.18, 0.11, 0.12)), pelvis, V(0, 0.03, -0.01)), "trousers");
  // torso (one ellipsoid from the hips to the neck), neck, head
  add(inFrame(blob(V(0.185, L / 2 + 0.01, 0.12), 12, 10), torso, V(0, L / 2, 0)), "torso_upper");
  add(limb(neck, head.clone().add(v3(p.up.head).multiplyScalar(0.02)), 0.055, 0.05), "neck");
  add(inFrame(blob(V(0.08, 0.106, 0.095), 12, 10), headF, V(0, 0.07, 0.02)), "skin_head");
  // waistcoat, aprons (long, half) and overall bib: shells shown only when he wears them
  add(inFrame(blob(V(0.192, L / 2 - 0.04, 0.127), 12, 8), torso, V(0, L / 2 - 0.02, 0)), "waistcoat", "waistcoat");
  // Aprons hang from the waist in front of the thighs: down to the front of the knees, then plumb.
  const knee = J("shin_L").add(J("shin_R")).multiplyScalar(0.5).applyMatrix4(pelvis.clone().invert());
  const kneeZ = Math.max(0.13, knee.z + 0.08);
  const waistY = 0.05;
  const waistZ = 0.13;
  for (const [piece, len] of [["apron_long", 0.62], ["apron_half", 0.36]] as const) {
    const midY = Math.max(waistY - len, knee.y);
    const slope = new THREE.BoxGeometry(0.36, Math.hypot(waistY - midY, kneeZ - waistZ), 0.012);
    slope.rotateX(-Math.atan2(kneeZ - waistZ, waistY - midY));
    slope.translate(0, (waistY + midY) / 2, (waistZ + kneeZ) / 2);
    add(slope.applyMatrix4(pelvis), "apron", piece);
    const rest = midY - (waistY - len);
    if (rest > 0.01) {
      const plumb = new THREE.BoxGeometry(0.36, rest, 0.012);
      plumb.translate(0, midY - rest / 2, kneeZ);
      add(plumb.applyMatrix4(pelvis), "apron", piece);
    }
  }
  add(inFrame(new THREE.BoxGeometry(0.26, 0.26, 0.012), torso, V(0, L / 2, 0.125)), "overall_bib", "overalls");
  // headwear: flat caps (three wearings), knit cap, bowler, on the head frame
  const top = V(0, 0.15, 0.015);
  for (const pc of ["cap_flat", "cap_flat_low", "cap_flat_back"]) {
    add(inFrame(blob(V(0.1, 0.045, 0.115), 12, 6), headF, top), "cap", pc, 0.9);
    add(inFrame(new THREE.BoxGeometry(0.16, 0.012, 0.08), headF, top.clone().add(V(0, -0.025, pc === "cap_flat_back" ? -0.13 : 0.13))), "cap", pc, 0.9);
  }
  add(inFrame(blob(V(0.094, 0.06, 0.104), 12, 6), headF, top.clone().add(V(0, -0.005, 0))), "cap", "cap_knit", 0.9);
  // crowd r38: the soft felt hat (slot 10, named hat_bowler before) and the true bowler share the stand-in shape
  for (const pc of ["hat_felt", "hat_bowler"]) {
    add(limb(top.clone().add(V(0, -0.02, 0)), top.clone().add(V(0, 0.07, 0)), 0.1, 0.085, 12).applyMatrix4(headF), "cap", pc, 0.9);
    add(limb(top.clone().add(V(0, -0.03, 0)), top.clone().add(V(0, -0.02, 0)), 0.15, 0.15, 14).applyMatrix4(headF), "cap", pc, 0.9);
  }
  // arms: shoulder -> elbow (sleeve), elbow -> wrist (forearm region: rolled sleeve or cuff), hand
  for (const s of ["L", "R"]) {
    const sh = J(`upperarm_${s}`);
    const el = J(`forearm_${s}`);
    const wr = J(`hand_${s}`);
    add(blob(V(0.055, 0.055, 0.055), 8, 6).translate(sh.x, sh.y, sh.z), "sleeve_upper");
    add(limb(sh, el, 0.05, 0.042), "sleeve_upper");
    add(limb(el, wr, 0.04, 0.032), "forearm_lower");
    const hand = wr.clone().add(wr.clone().sub(el).normalize().multiplyScalar(0.06));
    add(blob(V(0.042, 0.042, 0.042), 8, 6).translate(hand.x, hand.y, hand.z), "skin_hands");
  }
  return parts;
}

/**
 * The stand-in man in every pose: position, normal, uv (region, AO), uv1 (wear, piece), standInPose
 * (the vertex's pose index); indexed (Uint16). `regions` and `pieces` are the body files' tables
 * (char.worker.anim.json regions, variants pieces); `poses` the generated poses (STANDIN_POSES).
 */
export function standInManGeometry(regions: readonly string[], pieces: readonly string[], nRegions: number, poses: readonly PoseJoints[]): THREE.BufferGeometry {
  const parts = poses.flatMap((p, i) => poseParts(p).map((q) => ({ ...q, pose: i })));
  let nV = 0;
  let nI = 0;
  for (const p of parts) {
    nV += p.g.getAttribute("position").count;
    nI += p.g.index!.count;
  }
  if (nV > 65535) throw new Error("stand-in man: too many vertices");
  const pos = new Float32Array(nV * 3);
  const nor = new Float32Array(nV * 3);
  const uv = new Float32Array(nV * 2);
  const uv1 = new Float32Array(nV * 2);
  const pose = new Float32Array(nV);
  const idx = new Uint16Array(nI);
  let v0 = 0;
  let i0 = 0;
  for (const p of parts) {
    const r = regions.indexOf(p.region);
    const pc = pieces.indexOf(p.piece);
    if (r < 0 || pc < 0) throw new Error(`stand-in man: unknown region ${p.region} or piece ${p.piece}`);
    const P = p.g.getAttribute("position");
    const Nn = p.g.getAttribute("normal");
    for (let i = 0; i < P.count; i++) {
      pos.set([P.getX(i), P.getY(i), P.getZ(i)], (v0 + i) * 3);
      nor.set([Nn.getX(i), Nn.getY(i), Nn.getZ(i)], (v0 + i) * 3);
      uv.set([(r + 0.5) / nRegions, p.ao], (v0 + i) * 2);
      uv1.set([1, pc], (v0 + i) * 2);
      pose[v0 + i] = p.pose;
    }
    const I = p.g.index!;
    for (let i = 0; i < I.count; i++) idx[i0 + i] = I.getX(i) + v0;
    v0 += P.count;
    i0 += I.count;
    p.g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.name = "crowd.standin.man";
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
  out.setAttribute("standInPose", new THREE.BufferAttribute(pose, 1));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

/** Placement tables (crowdStandInPoses.ts STANDIN_CLIPS, STANDIN_PLACE). */
export interface StandInPlaceTables {
  clips: readonly string[];
  place: Readonly<Record<string, readonly number[]>>;
}
const clipIndex = new WeakMap<readonly string[], Map<string, number>>();

/**
 * Where the stand-in of a man of body `bodyId` playing `clip` stands, relative to his root, at
 * 1.75 m stature (the caller scales by stature): pose index, hips (x, z, m) and pelvis heading
 * (rad). A clip missing from the table takes its base clip's entry (".vN" dropped); an unknown
 * clip or body, the fallback pose at the root.
 */
export function standInPlacement(t: StandInPlaceTables, bodyId: string, clip: string | null, fallbackPose: number): { pose: number; x: number; z: number; yaw: number } {
  let ix = clipIndex.get(t.clips);
  if (!ix) clipIndex.set(t.clips, (ix = new Map(t.clips.map((c, i) => [c, i]))));
  const i = clip === null ? undefined : ix.get(clip) ?? ix.get(clip.replace(/\.v\d$/, ""));
  const row = t.place[bodyId];
  if (i === undefined || !row) return { pose: fallbackPose, x: 0, z: 0, yaw: 0 };
  return { pose: row[i * 4], x: row[i * 4 + 1] / 100, z: row[i * 4 + 2] / 100, yaw: row[i * 4 + 3] / 100 };
}
