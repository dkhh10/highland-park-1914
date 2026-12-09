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

/** One drawable piece of an asset: geometry + material and its transform relative to the asset root. */
export interface Piece {
  name: string;
  /** Node name without the LOD suffix (as sanitised by GLTFLoader): body or child part. */
  part: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  local: THREE.Matrix4;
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
    .then((buf) => loader!.parseAsync(buf, "").then((g) => ({ g, bytes: buf.byteLength })))
    .then(({ g, bytes }) => {
      assetLoadLog.push({ id, ms: performance.now() - t0, bytes });
      return split(id, g.scene as unknown as THREE.Object3D, bytes);
    })
    .catch((err: unknown) => {
      errors.push(`asset ${id}: ${(err as Error).message}`);
      return null;
    });
  return cache[id];
}

const LOD_RE = /_lod(\d)$/;

function split(id: string, scene: THREE.Object3D, bytes: number): LoadedAsset {
  scene.updateMatrixWorld(true);
  // GLTFLoader sanitises node names (PropertyBinding.sanitizeNodeName drops ".", "/", ":", "[", "]"),
  // so "prop.skid.flywheel_socket_slot_00" arrives as "propskidflywheel_socket_slot_00".
  const sid = THREE.PropertyBinding.sanitizeNodeName(id);
  const root = scene.getObjectByName(sid) ?? scene;
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const lods: Piece[][] = [];
  const sockets: Record<string, THREE.Matrix4> = {};
  const spins: SpinPart[] = [];
  const fillParts: string[] = [];
  const seenSpin = new Set<string>();
  const found: { part: string; lvl: number; piece: Piece }[] = [];
  root.traverse((o) => {
    if (o === root) return;
    const name = o.name;
    const sock = name.indexOf("_socket_");
    if (sock >= 0 && name.startsWith(sid)) {
      sockets[name.slice(sock + 8)] = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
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
    if (!mesh.isMesh || name.endsWith("_pick") || ud.pick) return;
    // LOD level and part from the nearest ancestor (or self) named <part>_lodN; meshes outside any LOD node are level 0.
    let lvl = 0;
    let part = name;
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) {
      const k = LOD_RE.exec(p.name);
      if (k) {
        lvl = Number(k[1]);
        part = p.name.replace(LOD_RE, "");
        break;
      }
      if (p.name.endsWith("_pick")) return;
    }
    found.push({ part, lvl, piece: { name, part, geometry: mesh.geometry, material: Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, local: new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld) } });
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
  return { id, root, lods, sockets, spins, fillParts, bytes };
}

/** Pieces of the requested LOD level, or the nearest available lower-detail/higher-detail level. */
export function piecesAt(a: LoadedAsset, level: number): Piece[] {
  for (let l = Math.min(level, a.lods.length - 1); l >= 0; l--) if (a.lods[l]?.length) return a.lods[l];
  return [];
}

export function assetSummary(): { manifest: boolean; entries: number; glbFiles: number } {
  return { manifest: Object.keys(manifests).length > 0, entries: MANIFEST.length, glbFiles: Object.keys(glbUrls).length };
}
