// Optional asset loading (world_scene.md §6). When assets/manifest.json and the .glb files exist
// (built by the environment, machinery and crowd agents on their branches), entries are loaded
// by id; when they do not, callers fall back to proxy geometry sized from the parameters. The
// glob patterns resolve at build time, so a missing assets/ directory simply yields nothing.

import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export interface ManifestEntry {
  id: string;
  file: string;
  class: string;
  bbox_m?: number[];
  triangles?: number[];
  state?: "A" | "B" | "AB";
  sources?: string[];
  rights?: string;
}

const manifests = import.meta.glob("../../../assets/manifest.json", { eager: true, import: "default" }) as Record<string, { assets?: ManifestEntry[] } | ManifestEntry[]>;
const glbUrls = import.meta.glob("../../../assets/**/*.glb", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

function entries(): ManifestEntry[] {
  const m = Object.values(manifests)[0];
  if (!m) return [];
  return Array.isArray(m) ? m : m.assets ?? [];
}

export const MANIFEST: ManifestEntry[] = entries();

function urlFor(file: string): string | null {
  const norm = file.replace(/^\.?\/?(assets\/)?/, "");
  for (const [k, v] of Object.entries(glbUrls)) if (k.endsWith("/assets/" + norm)) return v;
  return null;
}

let loader: GLTFLoader | null = null;
const cache: Record<string, Promise<THREE.Object3D | null>> = {};

/** Loads an asset by manifest id; resolves null (never throws) when absent or unloadable. */
export function loadAsset(id: string, errors: string[]): Promise<THREE.Object3D | null> {
  if (id in cache) return cache[id].then((o) => (o ? o.clone(true) : null));
  const e = MANIFEST.find((x) => x.id === id);
  const url = e ? urlFor(e.file) : null;
  if (!e || !url) return (cache[id] = Promise.resolve(null));
  loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  cache[id] = loader
    .loadAsync(url)
    .then((g) => g.scene as unknown as THREE.Object3D)
    .catch((err: unknown) => {
      errors.push(`asset ${id}: ${(err as Error).message}`);
      return null;
    });
  return cache[id].then((o) => (o ? o.clone(true) : null));
}

/** First mesh of an asset, for instancing (geometry and material shared). */
export async function loadInstanceSource(id: string, errors: string[]): Promise<{ geometry: THREE.BufferGeometry; material: THREE.Material } | null> {
  const o = await loadAsset(id, errors);
  if (!o) return null;
  let found: THREE.Mesh | null = null;
  o.traverse((c) => {
    if (!found && (c as THREE.Mesh).isMesh && !c.name.endsWith("_pick")) found = c as THREE.Mesh;
  });
  if (!found) return null;
  const m = found as THREE.Mesh;
  return { geometry: m.geometry, material: Array.isArray(m.material) ? m.material[0] : m.material };
}

export function assetSummary(): { manifest: boolean; entries: number; glbFiles: number } {
  return { manifest: Object.keys(manifests).length > 0, entries: MANIFEST.length, glbFiles: Object.keys(glbUrls).length };
}
