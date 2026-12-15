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
// arrived yet. Built in code (no bytes loaded), in one generic bench-work pose (standing, a slight
// forward lean, forearms forward to hands at ~1.0 m), facing +Z like the body files, 1.75 m tall
// (scaled per body by stature). Same region / piece convention as the body files: uv.x = region
// (floor(uv.x * 16)), uv.y = baked AO, uv1 = (wear, piece), so the man's own look row colours it
// (shirt, trousers, cap, skin) and hides the pieces he does not wear. Coarse on purpose: it shows
// for the 1 to 5 s until the body arrives and dissolves into the real man.

/** Stature the stand-in is modelled at (m); scaled per body by stature_m / STANDIN_STATURE_M. */
export const STANDIN_STATURE_M = 1.75;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A tapered cylinder (closed) from a to b, radii ra at a and rb at b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, seg = 8): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(rb, ra, d.length(), seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** An ellipsoid at c with radii r. */
function blob(c: THREE.Vector3, r: THREE.Vector3, w = 10, h = 8): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, w, h);
  g.scale(r.x, r.y, r.z);
  g.translate(c.x, c.y, c.z);
  return g;
}

/**
 * The stand-in man: position, normal, uv (region, AO), uv1 (wear, piece); indexed (Uint16).
 * `regions` and `pieces` are the body files' tables (char.worker.anim.json regions, variants pieces).
 */
export function standInManGeometry(regions: readonly string[], pieces: readonly string[], nRegions = 16): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; region: string; piece: string; ao: number }[] = [];
  const add = (g: THREE.BufferGeometry, region: string, piece = "body", ao = 1) => parts.push({ g, region, piece, ao });
  // Lean of the upper body about the hip pivot (forward, toward +Z).
  const HIP = V(0, 0.93, 0);
  const lean = new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(34));
  const up = (p: THREE.Vector3) => p.clone().sub(HIP).applyMatrix4(lean).add(HIP);
  const upG = (g: THREE.BufferGeometry) => g.translate(-HIP.x, -HIP.y, -HIP.z).applyMatrix4(lean).translate(HIP.x, HIP.y, HIP.z);
  for (const s of [-1, 1]) {
    // boots, legs (feet a little apart)
    const boot = new THREE.BoxGeometry(0.11, 0.09, 0.27);
    boot.translate(s * 0.11, 0.045, 0.045);
    add(boot, "boots", "body", 0.8);
    const knee = V(s * 0.105, 0.5, 0.03);
    add(limb(V(s * 0.11, 0.08, 0), knee, 0.06, 0.07), "trousers", "body", 0.85);
    add(limb(knee, V(s * 0.095, 0.93, -0.01), 0.07, 0.095), "trousers", "body", 0.9);
  }
  add(blob(V(0, 0.95, -0.01), V(0.18, 0.11, 0.12)), "trousers");
  // torso, neck, head (leaning)
  add(upG(blob(V(0, 1.2, 0), V(0.185, 0.27, 0.12), 12, 10)), "torso_upper");
  add(upG(limb(V(0, 1.43, 0), V(0, 1.53, 0.005), 0.055, 0.05)), "neck");
  // The head and headwear: modelled upright, tilted down about the neck (looking at the work), then leaned.
  const NECK = V(0, 1.52, 0);
  const tilt = new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(30));
  const headG = (g: THREE.BufferGeometry) => upG(g.translate(-NECK.x, -NECK.y, -NECK.z).applyMatrix4(tilt).translate(NECK.x, NECK.y, NECK.z));
  add(headG(blob(V(0, 1.63, 0.015), V(0.08, 0.106, 0.095), 12, 10)), "skin_head");
  // waistcoat, aprons (long, half) and overall bib: shells shown only when he wears them
  add(upG(blob(V(0, 1.2, 0), V(0.192, 0.22, 0.127), 12, 8).translate(0, -0.02, 0)), "waistcoat", "waistcoat");
  const apronLong = new THREE.BoxGeometry(0.36, 0.62, 0.012);
  apronLong.translate(0, 0.66, 0.13);
  add(apronLong, "apron", "apron_long");
  const apronHalf = new THREE.BoxGeometry(0.36, 0.36, 0.012);
  apronHalf.translate(0, 0.78, 0.135);
  add(apronHalf, "apron", "apron_half");
  const bib = new THREE.BoxGeometry(0.26, 0.26, 0.012);
  bib.translate(0, 1.2, 0.125);
  add(upG(bib), "overall_bib", "overalls");
  // headwear: flat caps (three wearings), knit cap, bowler
  const top = V(0, 1.72, 0.015);
  for (const p of ["cap_flat", "cap_flat_low", "cap_flat_back"]) {
    const brim = new THREE.BoxGeometry(0.16, 0.012, 0.08);
    brim.translate(top.x, top.y - 0.025, top.z + (p === "cap_flat_back" ? -0.13 : 0.13));
    add(headG(blob(top, V(0.1, 0.045, 0.115), 12, 6)), "cap", p, 0.9);
    add(headG(brim), "cap", p, 0.9);
  }
  add(headG(blob(top.clone().add(V(0, -0.005, 0)), V(0.094, 0.06, 0.104), 12, 6)), "cap", "cap_knit", 0.9);
  add(headG(limb(top.clone().add(V(0, -0.02, 0)), top.clone().add(V(0, 0.07, 0)), 0.1, 0.085, 12)), "cap", "hat_bowler", 0.9);
  add(headG(limb(top.clone().add(V(0, -0.03, 0)), top.clone().add(V(0, -0.02, 0)), 0.15, 0.15, 14)), "cap", "hat_bowler", 0.9);
  // arms: shoulder -> elbow (sleeve), elbow -> wrist (forearm region: rolled sleeve or cuff), hand
  for (const s of [-1, 1]) {
    const sh = up(V(s * 0.185, 1.37, 0));
    const el = V(s * 0.22, 0.98, 0.33);
    const wr = V(s * 0.13, 0.86, 0.52);
    add(blob(sh, V(0.055, 0.055, 0.055), 8, 6), "sleeve_upper");
    add(limb(sh, el, 0.05, 0.042), "sleeve_upper");
    add(limb(el, wr, 0.04, 0.032), "forearm_lower");
    add(blob(wr.clone().add(V(-s * 0.01, -0.01, 0.06)), V(0.042, 0.03, 0.07), 8, 6), "skin_hands");
  }
  // Attributes per part, merged by hand.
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
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
