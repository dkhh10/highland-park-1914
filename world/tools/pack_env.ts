/**
 * Packs the raw Blender exports (assets/env/src/*.glb) into shipped runtime files:
 *  - assets/env/<assetId>.glb       one per component, Meshopt + quantised, LOD nodes inside
 *  - assets/env/env.bldg.shop_se.glb  the assembled south-east shop: every component's LOD
 *    meshes once, placed with EXT_mesh_gpu_instancing from world/layout/generated/env_instances.json
 * and registers them in assets/manifest.json (docs/interfaces/world_scene.md §6).
 * Run after the Blender build: npx tsx world/tools/pack_env.ts
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO, type Mesh, type Node, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshGPUInstancing } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, quantize, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { plantRotZToWorldQuat, plantScaleToWorld, plantToWorld } from '../src/frame';
import type { InstanceSet } from '../src/instances';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(root, 'assets/env/src');
const OUT = join(root, 'assets/env');

interface ManifestEntry {
  id: string;
  file: string;
  class: string;
  bbox_m: { min: number[]; max: number[] };
  triangles: number[];
  textures: string[];
  state: string;
  sources: string[];
  photoRefs: string[];
  rights: string;
  generator: string;
  [k: string]: unknown;
}

const RIGHTS = 'Procedural geometry and flat PBR factors generated from code; no image from any source (restricted or not) is embedded. CC BY 4.0 (repository licence).';
const GEN = 'world/blender/build_env.py + world/tools/pack_env.ts';

const META: Record<string, { sources: string[]; photoRefs: string[]; origin: string; notes: string }> = {
  'env.shop.column': { sources: ['S001'], photoRefs: ['R004', 'R040'], origin: 'base centre on the floor', notes: 'Round steel column Ø10 in, 18 ft to the valley-truss top; type and diameter read off halftones, low confidence.' },
  'env.shop.sawtooth_tile': { sources: ['S001', 'S005'], photoRefs: ['R006', 'R040'], origin: 'south-west corner of the tooth at floor level; glazing faces local +Y (plant north)', notes: 'Sawtooth roof sourced (S001 p.23-24, leaf 47); ridge direction from the 1917 postcard (S005); pitch 20 ft, valley 18 ft, rise 9 ft, glazing 70° and north orientation are estimates (plant.json structure.bldg.shop.roof).' },
  'env.shop.valley_truss.20ft': { sources: ['S001'], photoRefs: ['R006'], origin: 'floor point below the west end; truss centred on local Y = 0', notes: '20-ft segment of the E-W valley truss (60-ft spans by analogy with the foundry plan, S001 leaf 361); depth 4 ft estimate. Sockets *_socket_hanger_a/b on the bottom chord for line-shaft drop hangers.' },
  'env.craneway.bay': { sources: ['S106', 'S001'], photoRefs: ['R039'], origin: 'craneway axis at the bay south end, floor level; local X across (56 ft), local Y along (20 ft)', notes: 'Craneway No. 1 width scaled from S106 p.20; heights (rail 30, eaves 42, ridge 52 ft) estimated from R039; glazed ridge zone per S001 p.24 and R039. Craneway No. 2 uses the same asset scaled.' },
  'env.wall.bay_2storey': { sources: ['S106', 'S001'], photoRefs: [], origin: 'left end of the bay on the facade plane at floor level; facade faces local +Y', notes: 'Manchester wing north face and the shop north end wall; storeys, openings and materials estimated (plant.json structure.bldg.shop.southWall).' },
  'env.wall.bay_4storey': { sources: ['S106', 'S004'], photoRefs: [], origin: 'left end of the bay on the facade plane at floor level; facade faces local +Y', notes: 'John R building west face and Building A east strip face; 20-ft bays (S106 p.672), concrete piers with brick spandrels (S004), storey heights estimated.' },
  'env.wall.sash.14x10': { sources: ['S001'], photoRefs: ['R005', 'R036'], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Steel sash 14 x 10 ft, 10 x 8 panes (estimate); S001 p.24 "75 per cent of glass, double strength, in steel sash".' },
  'env.wall.sash.16x11_5': { sources: ['S001', 'S004'], photoRefs: [], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Ground-storey sash of the 4-storey bay, 15 x 7 panes (estimate).' },
  'env.wall.sash.16x8_5': { sources: ['S004'], photoRefs: [], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Upper-storey sash, 15 x 5 = 75 panes per S004 ("75 panes of glass", typescript OCR, to verify on a photo).' },
  'env.bldg.shop_se.shell': { sources: ['S106', 'S001'], photoRefs: ['R001'], origin: 'plant origin (geometry in plant coordinates)', notes: 'Unique geometry: wood plank floors (S001 p.23; planks per R001), concrete craneway floor with flush siding rails, craneway end walls, wing end walls. lod0 only.' },
};

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const inst: InstanceSet = JSON.parse(readFileSync(join(root, 'world/layout/generated/env_instances.json'), 'utf8'));

  const triCount = (mesh: Mesh | null) =>
    mesh ? mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ? p.getIndices()!.getCount() : p.getAttribute('POSITION')!.getCount()) / 3, 0) : 0;

  const compress = async (doc: Document) => {
    await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  };

  const entries: ManifestEntry[] = [];
  const ids = Object.keys(META);
  for (const id of ids) {
    const file = join(SRC, `${id}.glb`);
    if (!existsSync(file)) throw new Error(`missing ${file}: run the Blender build first`);
    const doc = await io.read(file);
    const nodes = doc.getRoot().listNodes();
    const tris = [0, 1, 2]
      .map((l) => nodes.find((n) => n.getName() === `${id}_lod${l}`))
      .filter((n): n is Node => !!n)
      .map((n) => triCount(n.getMesh()));
    const lod0 = nodes.find((n) => n.getName() === `${id}_lod0`)!;
    const b = getBounds(lod0);
    await compress(doc);
    const outFile = join(OUT, `${id}.glb`);
    await io.write(outFile, doc);
    const count = inst.assets[id]?.length ?? (id.endsWith('.shell') ? 1 : 0);
    entries.push({
      id, file: `assets/env/${id}.glb`, class: 'env',
      bbox_m: { min: b.min.map((v) => +v.toFixed(3)), max: b.max.map((v) => +v.toFixed(3)) },
      triangles: tris, textures: [], state: 'AB',
      sources: META[id].sources, photoRefs: META[id].photoRefs, rights: RIGHTS, generator: GEN,
      origin: META[id].origin, instances: count, bytes: statSync(outFile).size, notes: META[id].notes,
    });
    console.log(`${id}: tris ${tris.join('/')} x ${count} instances, ${statSync(outFile).size} bytes`);
  }

  // Assembled, instanced file.
  const asm = new Document();
  asm.createBuffer();
  const scene = asm.createScene('env.bldg.shop_se');
  const top = asm.createNode('env.bldg.shop_se').setExtras({ state: 'AB' });
  scene.addChild(top);
  const gpu = asm.createExtension(EXTMeshGPUInstancing).setRequired(true);
  const totals = [0, 0, 0];
  for (const id of ids) {
    const src = await io.read(join(SRC, `${id}.glb`));
    const before = new Set(asm.getRoot().listNodes());
    mergeDocuments(asm, src);
    const added = asm.getRoot().listNodes().filter((n) => !before.has(n));
    const lods = added.filter((n) => /_lod\d$/.test(n.getName()));
    const list = inst.assets[id];
    for (const n of lods) {
      const lod = Number(n.getName().slice(-1));
      n.setExtras({ ...(n.getExtras() as object), lod });
      top.addChild(n);
      if (!list) {
        totals[lod] += triCount(n.getMesh());
        continue;
      }
      const T = new Float32Array(list.length * 3);
      const R = new Float32Array(list.length * 4);
      const S = new Float32Array(list.length * 3);
      list.forEach((t, i) => {
        const p = plantToWorld(t);
        T.set([p.x, p.y, p.z], i * 3);
        R.set(plantRotZToWorldQuat(t.rotZ), i * 4);
        S.set(plantScaleToWorld(t), i * 3);
      });
      const buf = asm.getRoot().listBuffers()[0];
      const acc = (name: string, arr: Float32Array<ArrayBuffer>, type: 'VEC3' | 'VEC4') => asm.createAccessor(`${n.getName()}.${name}`).setArray(arr).setType(type).setBuffer(buf);
      const ext = gpu.createInstancedMesh()
        .setAttribute('TRANSLATION', acc('T', T, 'VEC3'))
        .setAttribute('ROTATION', acc('R', R, 'VEC4'))
        .setAttribute('SCALE', acc('S', S, 'VEC3'));
      n.setExtension('EXT_mesh_gpu_instancing', ext);
      totals[lod] += triCount(n.getMesh()) * list.length;
    }
  }
  for (const s of asm.getRoot().listScenes()) if (s !== scene) s.dispose();
  for (const n of asm.getRoot().listNodes()) {
    if (n !== top && !n.getParentNode() && !scene.listChildren().includes(n)) n.dispose();
  }
  await asm.transform(unpartition(), prune({ keepAttributes: true }));
  await compress(asm);
  const asmFile = join(OUT, 'env.bldg.shop_se.glb');
  await io.write(asmFile, asm);
  entries.push({
    id: 'env.bldg.shop_se', file: 'assets/env/env.bldg.shop_se.glb', class: 'env',
    bbox_m: (() => { const b = getBoundsOfInstances(inst); return b; })(),
    triangles: totals, textures: [], state: 'AB',
    sources: ['S106', 'S001', 'S004', 'S005'], photoRefs: ['R001', 'R004', 'R006', 'R039', 'R040'], rights: RIGHTS, generator: GEN,
    origin: 'plant origin; world frame per world_scene.md §2',
    notes: 'Assembled south-east machine-shop block with surroundings: every component LOD mesh once, placed with EXT_mesh_gpu_instancing (triangles = total drawn if every instance uses that LOD; the shell is in every LOD total). LOD nodes carry extras.lod; the frontend chooses which to show.',
    bytes: statSync(asmFile).size,
  });
  console.log(`env.bldg.shop_se: total tris if all lod0/1/2 = ${totals.join('/')}, ${statSync(asmFile).size} bytes`);

  const manPath = join(root, 'assets/manifest.json');
  const man = existsSync(manPath) ? JSON.parse(readFileSync(manPath, 'utf8')) : { schema: 'manifest/0.1', assets: [] };
  const keep = (man.assets as ManifestEntry[]).filter((a) => !entries.some((e) => e.id === a.id));
  man.assets = [...keep, ...entries].sort((a: ManifestEntry, b: ManifestEntry) => a.id.localeCompare(b.id));
  writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
  console.log(`manifest: ${man.assets.length} assets`);
}

/** Rough world-frame bounds of the assembled block from the instance origins plus roof height. */
function getBoundsOfInstances(inst: InstanceSet) {
  let min = [Infinity, 0, Infinity];
  let max = [-Infinity, 0, -Infinity];
  for (const list of Object.values(inst.assets)) for (const t of list) {
    const p = plantToWorld(t);
    min = [Math.min(min[0], p.x), 0, Math.min(min[2], p.z)];
    max = [Math.max(max[0], p.x), 0, Math.max(max[2], p.z)];
  }
  max[1] = 59.6 * 0.3048; // tallest element: 4-storey wall bay with roof slab (59 ft + 0.6)
  return { min: min.map((v) => +v.toFixed(3)), max: max.map((v) => +v.toFixed(3)) };
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
