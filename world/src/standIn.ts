// Stand-in assets of the background layer and the dressing (fe-first-view-5mb, D121 ruling 2).
//
// Both layers follow the first view (World.FIRST_VIEW_GATE "bg", "dress"): their files are not among
// the first view's downloads. Their render states must still be built behind the loading screen
// (D102: no node builds in frames the visitor sees). A stand-in is a LoadedAsset made from the
// build-time table "virtual:hp-standins" (ui/build/standin_plugin.ts): the same node tree, names, LOD
// levels, parts, materials (bound by name through the same binder) and vertex layout (attribute
// names, item sizes, component types, normalisation and stride) as the file, with one triangle per
// primitive. three keys a node build by the material and the geometry's attribute names, item sizes
// and normalisation (RenderObject.getMaterialCacheKey), and a pipeline by the vertex layout as well,
// so the real set that arrives after the first view finds both built. The stand-in's bounding box is
// the manifest's, so a set decides to cast key shadows as the real one does (CulledInstances).
// Never drawn: the world warms the stand-in sets off screen and keeps them disabled.

import * as THREE from "three/webgpu";
import table from "virtual:hp-standins";
import { splitScene, type LoadedAsset } from "./assets";

interface Table {
  sigs: string[];
  assets: Record<string, {
    roots: number[];
    nodes: [string, number, number[], Record<string, unknown> | 0][];
    meshes: [string, Record<string, unknown> | 0, [number[], number, number][]][];
    mats: [string, boolean][];
    bbox: [number[], number[]] | null;
  }>;
}
const T = table as unknown as Table;

/** GLTFLoader's attribute names (GLTFLoader.js ATTRIBUTES); others are lower-cased, as there. */
const ATTRIBUTES: Record<string, string> = { POSITION: "position", NORMAL: "normal", TANGENT: "tangent", TEXCOORD_0: "uv", TEXCOORD_1: "uv1", TEXCOORD_2: "uv2", TEXCOORD_3: "uv3", COLOR_0: "color", WEIGHTS_0: "skinWeight", JOINTS_0: "skinIndex" };
const ARRAYS: Record<number, { new (n: number): ArrayLike<number>; BYTES_PER_ELEMENT: number }> = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

/** Asset ids the table describes. */
export function standInIds(): string[] {
  return Object.keys(T.assets);
}

/** One primitive's geometry: three vertices, the file's vertex layout, the manifest's bounding box. */
function primitiveGeometry(sigs: number[], box: THREE.Box3): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const k of sigs) {
    const [sem, item, ct, norm, stride] = T.sigs[k].split(",");
    const itemSize = Number(item);
    const Arr = ARRAYS[Number(ct)] ?? Float32Array;
    const bytes = Arr.BYTES_PER_ELEMENT;
    const st = Number(stride);
    const name = ATTRIBUTES[sem] ?? sem.toLowerCase();
    // GLTFLoader interleaves an attribute whose bufferView stride is not its own element size.
    if (st && st !== itemSize * bytes) {
      const ib = new THREE.InterleavedBuffer(new Arr((3 * st) / bytes) as unknown as THREE.TypedArray, st / bytes);
      g.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, itemSize, 0, norm === "1"));
    } else g.setAttribute(name, new THREE.BufferAttribute(new Arr(3 * itemSize) as unknown as THREE.TypedArray, itemSize, norm === "1"));
  }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  g.boundingBox = box.clone();
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return g;
}

/**
 * The stand-in of asset `id`, or null when the table does not have it. Materials go through the
 * asset binder (assets.ts setMaterialBinder) inside splitScene, as a loaded file's do.
 */
export function standInAsset(id: string): LoadedAsset | null {
  const e = T.assets[id];
  if (!e) return null;
  const box = e.bbox ? new THREE.Box3(new THREE.Vector3().fromArray(e.bbox[0]), new THREE.Vector3().fromArray(e.bbox[1])) : new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1));
  const mats = e.mats.map(([name, ds]) => {
    const m = new THREE.MeshStandardMaterial();
    m.name = name;
    m.side = ds ? THREE.DoubleSide : THREE.FrontSide;
    return m;
  });
  const fallback = new THREE.MeshStandardMaterial();
  // GLTFLoader's createUniqueName: sanitised, a repeat gets _1, _2, ...
  const used = new Map<string, number>();
  const unique = (raw: string) => {
    const s = THREE.PropertyBinding.sanitizeNodeName(raw);
    const n = used.get(s);
    if (n === undefined) {
      used.set(s, 0);
      return s;
    }
    used.set(s, n + 1);
    return `${s}_${n + 1}`;
  };
  // A glTF mesh may be shared by several nodes (e.g. lod0 and lod1 of prop.bench.work after the env
  // pass's re-export). GLTFLoader builds such a mesh once (its primitive names made unique once) and
  // gives every node that uses it a clone (_getNodeRef: shared geometry and material, top-level name
  // + "_instance_<n>"); a mesh used by one node is used as built. Mirrored here, so the names, and
  // with them the pieces splitScene keys, are the file's.
  const refs = new Map<number, number>();
  for (const [, mi] of e.nodes) if (mi >= 0 && e.meshes[mi]) refs.set(mi, (refs.get(mi) ?? 0) + 1);
  const built = new Map<number, THREE.Object3D>();
  const uses = new Map<number, number>();
  const meshObject = (meshIdx: number): THREE.Object3D => {
    let m = built.get(meshIdx);
    if (!m) {
      const [mname, mflags, prims] = e.meshes[meshIdx];
      const meshes = prims.map(([sigs, mi, mode]) => {
        const x = mode === 4 ? new THREE.Mesh(primitiveGeometry(sigs, box), mats[mi] ?? fallback) : new THREE.Object3D();
        x.name = unique(mname || `mesh_${meshIdx}`);
        if (mflags) Object.assign(x.userData, mflags);
        return x;
      });
      if (meshes.length === 1) m = meshes[0];
      else {
        m = new THREE.Group();
        for (const x of meshes) m.add(x);
      }
      built.set(meshIdx, m);
    }
    if ((refs.get(meshIdx) ?? 0) <= 1) return m;
    const u = uses.get(meshIdx) ?? 0;
    uses.set(meshIdx, u + 1);
    const ref = m.clone();
    ref.name += `_instance_${u}`;
    return ref;
  };
  const made = new Map<number, THREE.Object3D>();
  const node = (i: number): THREE.Object3D => {
    const have = made.get(i);
    if (have) return have;
    const [name, meshIdx, children, nflags] = e.nodes[i];
    const nodeName = name ? unique(name) : "";
    const o: THREE.Object3D = meshIdx >= 0 && e.meshes[meshIdx] ? meshObject(meshIdx) : new THREE.Object3D();
    if (name) o.name = nodeName;
    if (nflags) Object.assign(o.userData, nflags);
    made.set(i, o);
    for (const c of children) o.add(node(c));
    return o;
  };
  const scene = new THREE.Group();
  for (const r of e.roots) scene.add(node(r));
  return splitScene(id, scene, 0);
}
