// Asset loading by manifest id (world_scene.md §5, §6, §12). assets/manifest.json lists every
// shipped asset; the .glb files resolve to URLs at build time. An asset is split into what the
// runtime needs: per LOD the meshes with their transform relative to the asset root, the
// sockets (`<id>_socket_<what>` empties), the child parts tagged `spin` (turned with the
// simulated chain) and `fill` (scaled by a buffer level). Nothing here knows about the sim.
//
// The assembled preview building (env.bldg.shop_se.glb, EXT_mesh_gpu_instancing) is a
// Blender preview and is not loaded at runtime (§12); the runtime builds the shell from the
// component assets and expandEnvInstances().

import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export interface ManifestEntry {
  id: string;
  file: string;
  class: string;
  bbox_m?: { min: number[]; max: number[] } | number[];
  triangles?: number[];
  state?: "A" | "B" | "AB";
  childParts?: Record<string, number[]> | null;
  compression?: string;
  rights?: string;
}

const manifests = import.meta.glob("../../assets/manifest.json", { eager: true, import: "default" }) as Record<string, { assets?: ManifestEntry[] } | ManifestEntry[]>;
// Excluded: the assembled preview building (not loaded at runtime, §12) and the worker assets
// (assets/char, not bound yet: workers are capsule proxies), so they are not shipped in dist/.
const glbUrls = import.meta.glob(["../../assets/**/*.glb", "!../../assets/env/env.bldg.shop_se.glb", "!../../assets/char/**"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;

function entries(): ManifestEntry[] {
  const m = Object.values(manifests)[0];
  if (!m) return [];
  return Array.isArray(m) ? m : m.assets ?? [];
}

export const MANIFEST: ManifestEntry[] = entries();
export const MANIFEST_BY_ID: Record<string, ManifestEntry> = Object.fromEntries(MANIFEST.map((e) => [e.id, e]));

function urlFor(file: string): string | null {
  const norm = file.replace(/^\.?\/?(assets\/)?/, "");
  for (const [k, v] of Object.entries(glbUrls)) if (k.endsWith("/assets/" + norm)) return v;
  return null;
}

/**
 * The node name GLTFLoader gives a glTF node: PropertyBinding.sanitizeNodeName drops ".", "/",
 * ":", "[" and "]" and turns whitespace into "_" ("mach.magneto.line_b.drive/sprocket_lod0.geom"
 * arrives as "machmagnetoline_bdrivesprocket_lod0geom"). Every lookup of an asset id, child part,
 * socket or joint by its authored name goes through this one helper.
 */
export function gltfName(authored: string): string {
  return THREE.PropertyBinding.sanitizeNodeName(authored);
}

/** One drawable piece of an asset: geometry + material and its transform relative to the asset root. */
export interface Piece {
  name: string;
  /** Node name without the LOD suffix (as sanitised by GLTFLoader): body or child part. */
  part: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  local: THREE.Matrix4;
  /**
   * Machinery pass 2: a `spin` or `fill` child is a pivot node (`<part>_lodN`, the extras) with
   * the mesh in a `<part>_lodN.geom` child, so the pivot sits on the turning axis or the trough
   * floor. `pivot` = the pivot relative to the asset root, `inPivot` = the mesh relative to the
   * pivot (local = pivot x inPivot). Absent for meshes without a tagged pivot.
   */
  pivot?: THREE.Matrix4;
  inPivot?: THREE.Matrix4;
}

export interface SpinPart {
  /** Child node name without the LOD suffix, e.g. "mach.magneto.line_b.drive/sprocket". */
  part: string;
  axis: THREE.Vector3; // in the asset frame (glTF axes)
  radiansPerChainMetre: number;
}

export interface LoadedAsset {
  id: string;
  /** The glTF scene root (template); clone it for per-instance animated parts. */
  root: THREE.Object3D;
  /** Meshes per LOD level (index = level); child parts are included in every level they exist in. */
  lods: Piece[][];
  sockets: Record<string, THREE.Matrix4>;
  spins: SpinPart[];
  fillParts: string[];
  bytes: number;
  /** SHA-256 (hex) of the .glb bytes as loaded (lightmap bake check, lit/bakeCheck.ts); null if not hashable. */
  sha256: string | null;
  /**
   * The asset's own pick proxy (node "<asset id>_pick", extras.pick), as a box in the asset's frame;
   * the proxy is never drawn. Absent when the asset has none. Slice 2 picks chassis units by it
   * (world/src/unitPick.ts).
   */
  pickBox?: { min: [number, number, number]; max: [number, number, number] };
}

/**
 * Material binding (lit/lit.ts): every loaded material goes through this hook once, so assets,
 * machinery, props, parts and tools in hands get the library material bound by name. Set by
 * the World before the first load; null leaves the authored glTF materials.
 */
let materialBinder: ((m: THREE.Material) => THREE.Material) | null = null;
export function setMaterialBinder(fn: ((m: THREE.Material) => THREE.Material) | null): void {
  materialBinder = fn;
}

let loader: GLTFLoader | null = null;
const cache: Record<string, Promise<LoadedAsset | null>> = {};
export const assetLoadLog: { id: string; ms: number; bytes: number }[] = [];

/** Loads an asset by manifest id; resolves null (never throws) when absent or unloadable. */
export function loadAsset(id: string, errors: string[]): Promise<LoadedAsset | null> {
  if (id in cache) return cache[id];
  const e = MANIFEST_BY_ID[id];
  const url = e ? urlFor(e.file) : null;
  if (!e || !url) {
    errors.push(`asset ${id}: ${e ? "file not found" : "not in assets/manifest.json"}`);
    return (cache[id] = Promise.resolve(null));
  }
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const t0 = performance.now();
  cache[id] = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    })
    .then((buf) => Promise.all([loader!.parseAsync(buf, ""), sha256Hex(buf)]).then(([g, h]) => ({ g, bytes: buf.byteLength, h })))
    .then(({ g, bytes, h }) => {
      assetLoadLog.push({ id, ms: performance.now() - t0, bytes });
      const a = splitScene(id, g.scene as unknown as THREE.Object3D, bytes);
      a.sha256 = h;
      return a;
    })
    .catch((err: unknown) => {
      errors.push(`asset ${id}: ${(err as Error).message}`);
      return null;
    });
  return cache[id];
}

/** SHA-256 of a buffer as hex (WebCrypto; null where it is unavailable, e.g. an insecure origin). */
export async function sha256Hex(buf: ArrayBuffer): Promise<string | null> {
  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;
  if (!subtle) return null;
  try {
    const d = new Uint8Array(await subtle.digest("SHA-256", buf));
    let s = "";
    for (const b of d) s += b.toString(16).padStart(2, "0");
    return s;
  } catch {
    return null;
  }
}

const LOD_RE = /_lod(\d)$/;

/**
 * Socket key of a node (asset convention "<asset id>_socket_<key>", sanitised), else null. The
 * marker must follow the asset id directly: a child part whose own name contains "_socket_"
 * (prop.tool.brace/bit_socket_lod0, the socket bit of the brace) is a mesh, not a socket. The
 * old test `name.indexOf("_socket_") >= 0 && name.startsWith(sid)` took that bit for a socket,
 * so the near men's brace on the magnet bolts was drawn without its bit (about 9 cm short).
 */
export function socketKey(nodeName: string, sid: string): string | null {
  const pre = `${sid}_socket_`;
  return nodeName.startsWith(pre) ? nodeName.slice(pre.length) : null;
}

/**
 * A loaded glTF scene split into what the runtime draws (LOD levels, parts, sockets, spins, fill
 * parts, pick box); materials go through the binder. Also builds the background and dressing
 * stand-ins (standIn.ts) from a node tree made to the file's description.
 */
export function splitScene(id: string, scene: THREE.Object3D, bytes: number): LoadedAsset {
  scene.updateMatrixWorld(true);
  // GLTFLoader sanitises node names (PropertyBinding.sanitizeNodeName drops ".", "/", ":", "[", "]"),
  // so "prop.skid.flywheel_socket_slot_00" arrives as "propskidflywheel_socket_slot_00".
  const sid = gltfName(id);
  const root = scene.getObjectByName(sid) ?? scene;
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const lods: Piece[][] = [];
  const sockets: Record<string, THREE.Matrix4> = {};
  const spins: SpinPart[] = [];
  const fillParts: string[] = [];
  const seenSpin = new Set<string>();
  const found: { part: string; lvl: number; piece: Piece }[] = [];
  let pickBox: LoadedAsset["pickBox"];
  root.traverse((o) => {
    if (o === root) return;
    const name = o.name;
    const sock = socketKey(name, sid);
    if (sock !== null) {
      sockets[sock] = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      return;
    }
    const ud = o.userData as { spin?: { axis_gltf?: number[]; radiansPerChainMetre?: number }; fill?: unknown; pick?: boolean };
    const m = LOD_RE.exec(name);
    if (m && ud.spin && Array.isArray(ud.spin.axis_gltf)) {
      const part = name.replace(LOD_RE, "");
      if (!seenSpin.has(part)) {
        seenSpin.add(part);
        spins.push({ part, axis: new THREE.Vector3().fromArray(ud.spin.axis_gltf).normalize(), radiansPerChainMetre: ud.spin.radiansPerChainMetre ?? 0 });
      }
    }
    if (m && ud.fill) {
      const part = name.replace(LOD_RE, "");
      if (!fillParts.includes(part)) fillParts.push(part);
    }
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && name === `${sid}_pick`) {
      // the asset's pick proxy: kept as a box in the asset frame, never drawn
      mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld));
      pickBox = { min: b.min.toArray() as [number, number, number], max: b.max.toArray() as [number, number, number] };
      return;
    }
    if (!mesh.isMesh || name.endsWith("_pick") || ud.pick) return;
    // LOD level and part from the nearest ancestor (or self) named <part>_lodN; meshes outside any LOD node are level 0.
    let lvl = 0;
    let part = name;
    let pivotNode: THREE.Object3D | null = null;
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) {
      const k = LOD_RE.exec(p.name);
      if (k) {
        lvl = Number(k[1]);
        part = p.name.replace(LOD_RE, "");
        const pud = p.userData as { spin?: unknown; fill?: unknown };
        if (p !== o && (pud.spin || pud.fill)) pivotNode = p;
        break;
      }
      if (p.name.endsWith("_pick")) return;
    }
    const local = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const authored = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const material = materialBinder ? materialBinder(authored) : authored;
    if (material !== authored) mesh.material = material; // clones of the template root (near crowd tools) see the bound one
    const piece: Piece = { name, part, geometry: mesh.geometry, material, local };
    if (pivotNode) {
      piece.pivot = new THREE.Matrix4().multiplyMatrices(inv, pivotNode.matrixWorld);
      piece.inPivot = new THREE.Matrix4().copy(pivotNode.matrixWorld).invert().multiply(mesh.matrixWorld);
    }
    found.push({ part, lvl, piece });
  });
  // Level l holds every part at its best level <= l (a child part with fewer LODs than the body,
  // e.g. a trough's fill with lod0 only, stays visible at the coarser levels).
  const maxLvl = Math.max(0, ...found.map((f) => f.lvl));
  const parts = [...new Set(found.map((f) => f.part))];
  for (let l = 0; l <= maxLvl; l++) {
    lods[l] = [];
    for (const p of parts) {
      const mine = found.filter((f) => f.part === p);
      const best = Math.max(...mine.filter((f) => f.lvl <= l).map((f) => f.lvl), -1);
      const use = best >= 0 ? best : Math.min(...mine.map((f) => f.lvl));
      for (const f of mine) if (f.lvl === use) lods[l].push(f.piece);
    }
  }
  return { id, root, lods, sockets, spins, fillParts, bytes, sha256: null, ...(pickBox ? { pickBox } : {}) };
}

/** Pieces of the requested LOD level, or the nearest available lower-detail/higher-detail level. */
export function piecesAt(a: LoadedAsset, level: number): Piece[] {
  for (let l = Math.min(level, a.lods.length - 1); l >= 0; l--) if (a.lods[l]?.length) return a.lods[l];
  return [];
}

export function assetSummary(): { manifest: boolean; entries: number; glbFiles: number } {
  return { manifest: Object.keys(manifests).length > 0, entries: MANIFEST.length, glbFiles: Object.keys(glbUrls).length };
}
