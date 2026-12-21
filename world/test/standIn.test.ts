// fe-first-view-5mb: the background and dressing stand-ins (world/src/standIn.ts) must ask three for
// the same render states as the files they stand for, or the real sets build theirs in visible frames
// after the first view (D102). For every asset the table describes, the stand-in and the file loaded
// through GLTFLoader + splitScene must agree per LOD level on: the pieces (name, part), each piece's
// material (name, side) and its geometry's vertex layout (attribute names, item size, normalisation,
// component type, interleaving and stride). The bounding box is the manifest's (CulledInstances' key
// shadow decision), and every asset the layer files place is in the table.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { describe, expect, it, vi } from "vitest";
import { idsInLayouts, standInTable } from "../../ui/build/standin_plugin";

const REPO = resolve(__dirname, "..", "..");
const LAYOUTS = [resolve(REPO, "world", "layout", "background_se.json"), resolve(REPO, "world", "layout", "dressing_se.json")];
const TABLE = standInTable(REPO, idsInLayouts(REPO, LAYOUTS));
vi.mock("virtual:hp-standins", () => ({ default: TABLE }));
vi.mock("virtual:hp-background-layout", () => ({ default: JSON.parse(readFileSync(LAYOUTS[0], "utf8")), lateUrl: "" }));

const { standInAsset, standInIds } = await import("../src/standIn");
const { splitScene, MANIFEST_BY_ID } = await import("../src/assets");
// background.ts and envBuild.ts reach lit.ts (DOM types, checked by ui/tsconfig.json, not by the root
// config that checks these tests): imported by a computed path, so only vitest resolves them.
const SRC = "../src/";
const { backgroundAssetIds } = (await import(/* @vite-ignore */ `${SRC}background`)) as { backgroundAssetIds: () => string[] };
const { dressingAssetIds } = (await import(/* @vite-ignore */ `${SRC}envBuild`)) as { dressingAssetIds: () => string[] };

type Layout = { name: string; itemSize: number; normalized: boolean; type: string; stride: number };
function layoutOf(g: THREE.BufferGeometry): Layout[] {
  return Object.entries(g.attributes)
    .map(([name, a]) => {
      const ia = a as THREE.InterleavedBufferAttribute;
      const arr = (ia.isInterleavedBufferAttribute ? ia.data.array : (a as THREE.BufferAttribute).array) as ArrayLike<number> & { constructor: { name: string } };
      return { name, itemSize: a.itemSize, normalized: a.normalized, type: arr.constructor.name, stride: ia.isInterleavedBufferAttribute ? ia.data.stride : a.itemSize };
    })
    .sort((x, y) => x.name.localeCompare(y.name));
}
function describeAsset(a: { lods: { name: string; part: string; material: THREE.Material; geometry: THREE.BufferGeometry }[][] }) {
  return a.lods.map((l) => l.map((p) => ({ name: p.name, part: p.part, material: p.material.name, side: p.material.side, layout: layoutOf(p.geometry) })));
}

async function loadReal(id: string) {
  const file = MANIFEST_BY_ID[id].file;
  const buf = readFileSync(resolve(REPO, file));
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const g = await loader.parseAsync(ab as ArrayBuffer, "");
  return splitScene(id, g.scene as unknown as THREE.Object3D, buf.byteLength);
}

describe("background and dressing stand-ins", () => {
  it("the table covers every asset the two layers place", () => {
    const have = new Set(standInIds());
    for (const id of [...backgroundAssetIds(), ...dressingAssetIds()]) expect(have.has(id), id).toBe(true);
  });

  it("every stand-in matches its file: pieces, materials and vertex layout per LOD", async () => {
    const ids = standInIds();
    expect(ids.length).toBeGreaterThan(30);
    for (const id of ids) {
      const real = await loadReal(id);
      const s = standInAsset(id)!;
      expect(describeAsset(s), id).toEqual(describeAsset(real));
    }
  });

  it("a mesh shared by several LOD nodes is built once and shared, as GLTFLoader does", async () => {
    // prop.bench.work and prop.bg.can_parts: lod0 and lod1 use one two-primitive glTF mesh (legitimate
    // glTF; the env pass's dado-UV2 re-export, 4a3d2060). GLTFLoader names the primitives once and
    // clones the mesh per node, so both levels carry the same piece names and share geometry.
    // The assets are found, not named: those the layers place whose glTF has one mesh on more than one node (the
    // r003 benches, prop.bench.work, leave the layers once the queued D230 r4 audit patch is applied).
    const shared = standInIds().filter((id) => {
      const buf = readFileSync(resolve(REPO, MANIFEST_BY_ID[id].file));
      const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString("utf8")) as { nodes?: { mesh?: number }[]; meshes?: { primitives: unknown[] }[] };
      // a mesh of more than one primitive on more than one node (GLTFLoader names a one-primitive mesh after its node)
      const meshes = (json.nodes ?? []).map((n) => n.mesh).filter((m): m is number => m !== undefined && (json.meshes?.[m]?.primitives.length ?? 0) > 1);
      return new Set(meshes).size < meshes.length;
    });
    console.log(`shared-mesh assets: ${shared.join(", ")}`);
    expect(shared.length).toBeGreaterThan(0);
    for (const id of shared) {
      const real = await loadReal(id);
      const s = standInAsset(id)!;
      const sharing = (a: { lods: { geometry: THREE.BufferGeometry }[][] }) => a.lods[1].map((p, i) => p.geometry === a.lods[0][i]?.geometry);
      expect(sharing(s), id).toEqual(sharing(real));
      expect(s.lods[1].map((p) => p.name), id).toEqual(s.lods[0].map((p) => p.name));
    }
  });

  it("a stand-in's bounding box is the manifest's", () => {
    const id = "prop.bg.bench_flat";
    const s = standInAsset(id)!;
    const b = MANIFEST_BY_ID[id].bbox_m as { min: number[]; max: number[] };
    const g = s.lods[0][0].geometry;
    expect(g.boundingBox!.min.toArray()).toEqual(b.min);
    expect(g.boundingBox!.max.toArray()).toEqual(b.max);
  });
});
