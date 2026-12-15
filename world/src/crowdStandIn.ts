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
