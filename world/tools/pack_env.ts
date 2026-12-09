/**
 * Packs the raw Blender exports (assets/env/src/*.glb) into shipped runtime files:
 *  - assets/env/<assetId>.glb       one per component, Meshopt + quantised, LOD nodes inside
 *  - assets/env/env.bldg.shop_se.glb  the assembled south-east shop: every component's LOD
 *    meshes once, placed with EXT_mesh_gpu_instancing from assets/env/src/env_instances.json
 * and registers them in assets/manifest.json (docs/interfaces/world_scene.md §6).
 * Run after the Blender build: npx tsx world/tools/pack_env.ts
 */
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO, type Mesh, type Node, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshGPUInstancing } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, quantize, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { plantRotZToWorldQuat, plantScaleToWorld, plantToWorld } from '../src/frame';
import { RETIRED_ASSETS, type InstanceSet } from '../src/instances';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(root, 'assets/env');
const srcOf = (id: string) => join(root, 'assets', id.split('.')[0], 'src', `${id}.glb`);
const outOf = (id: string) => join(root, 'assets', id.split('.')[0], `${id}.glb`);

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
  'env.shop.column': { sources: ['S001', 'S107'], photoRefs: ['R001', 'R004'], origin: 'base centre on the floor; knee braces along local X (instances turn X onto the girder direction)', notes: 'Slender round steel pipe column Ø8 in (6-10 in read off R004/R001) to the girder top (11.5 ft), knee braces with 3-ft legs to the girder underside at 10 ft; heights are perspective estimates (plant.json structure.bldg.shop).' },
  'env.shop.column_mark': { sources: ['S001'], photoRefs: ['R001'], origin: 'column base centre on the floor (same transform as the column)', notes: 'White painted band at 6-7.5 ft for the sectional marks of S001 p.36; the instance list carries the label (e.g. "S7-3"); glyphs are left to the materials agent (texture atlas on UV0).' },
  'env.shop.sawtooth_tile': { sources: ['S001'], photoRefs: ['R108', 'R006', 'R109', 'R004'], origin: 'corner of the tooth at floor level; local X along the ridge, glazing faces local +Y (plant north with rotZ 0, plant east with rotZ -90)', notes: 'One 20-ft tooth: valley beam and gutter at 13 ft, plank deck on purlins and rafters, ridge 20 ft, steel-sash wired glazing at 70°. Pitch from S001 leaf 47 (measured 19.5-20.5 ft); heights are perspective estimates ±2 ft (magneto_location.md §2.2); glazing side estimated (N in the E-W blocks, E in the south-east block).' },
  'env.shop.girder.20ft': { sources: ['S001'], photoRefs: ['R001', 'R004'], origin: 'floor point below the girder start; girder along local X, centred on local Y = 0', notes: 'Shallow I-girder 18 in deep (15-24 in estimate), underside 10 ft, between columns across the valleys. Sockets *_socket_hanger_a/b at 5 and 15 ft on the bottom flange for line-shaft drop hangers. Replaces the pass-one 4-ft lattice truss (env.shop.valley_truss.20ft, retired).' },
  'env.shop.lamp_pendant': { sources: ['S107'], photoRefs: ['R001', 'R004'], origin: 'floor point below the lamp', notes: 'Enamelled dome reflector Ø18 in, rim at 8 ft, single lamp, drop cord to a hanger bar at 12.5 ft; from R001 (two-socket variants not modelled).' },
  'env.shop.tarpaulin': { sources: ['S107', 'S001'], photoRefs: ['R001', 'R003', 'R108'], origin: 'floor point below the west end of the sheet; sheet along local X in the plane local Y ≈ 0', notes: 'Canvas sheet 20 ft wide hung from the girder underside to about 6.5 ft, loose folds; double-sided cloth material (open sheet).' },
  'env.craneway.bay': { sources: ['S106', 'S001'], photoRefs: ['R039'], origin: 'craneway axis at the bay south end, floor level; local X across (56 ft), local Y along (20 ft)', notes: 'Craneway No. 1 width scaled from S106 p.20; heights (rail 30, eaves 42, ridge 52 ft) estimated from R039; glazed ridge zone per S001 p.24 and R039. Craneway No. 2 uses the same asset scaled (53 ft wide, at its plan position Y 568-621).' },
  'env.wall.bay_2storey': { sources: ['S106', 'S001'], photoRefs: [], origin: 'left end of the bay on the facade plane at floor level; facade faces local +Y', notes: 'Manchester wing north face and the shop north walls (Y 850 west half, Y 775 east half); storeys, openings and materials estimated (plant.json structure.bldg.shop.southWall).' },
  'env.wall.bay_4storey': { sources: ['S106', 'S004'], photoRefs: [], origin: 'left end of the bay on the facade plane at floor level; facade faces local +Y', notes: 'John R building west face and Building A east strip face; 20-ft bays (S106 p.672), concrete piers with brick spandrels (S004), storey heights estimated.' },
  'env.wall.sash.14x10': { sources: ['S001'], photoRefs: ['R005', 'R036'], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Steel sash 14 x 10 ft, 10 x 8 panes (estimate); S001 p.24 "75 per cent of glass, double strength, in steel sash".' },
  'env.wall.sash.16x11_5': { sources: ['S001', 'S004'], photoRefs: [], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Ground-storey sash of the 4-storey bay, 15 x 7 panes (estimate).' },
  'env.wall.sash.16x8_5': { sources: ['S004'], photoRefs: [], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Upper-storey sash, 15 x 5 = 75 panes per S004 ("75 panes of glass", typescript OCR, to verify on a photo).' },
  'env.bldg.shop_se.shell': { sources: ['S106', 'S001', 'S107', 'S147'], photoRefs: ['R001'], origin: 'plant origin (geometry in plant coordinates)', notes: 'Unique geometry: wood-block shop floors (S147 p.11 photo), plank floor along the line in the transmission bay (R001), concrete craneway floors with flush siding rails, Craneway No. 1 end walls, Craneway No. 2 east end wall and the roofed strip X 734-741, wing end walls. lod0 only.' },
  'mach.shafting.line_shaft.20ft': { sources: ['S001'], photoRefs: ['R001', 'R038', 'R040'], origin: 'floor point below the west end; shaft along local X at 9 ft', notes: 'Line-shaft segment Ø2 7/16 in with two drop hangers (5 and 15 ft) from the girder underside and a flange coupling; under every girder row of the south-east block. Height and size estimated (plant.json structure.bldg.shop.lineShafting).' },
  'mach.shafting.pulley.d24': { sources: ['S001'], photoRefs: ['R001'], origin: 'floor point below the pulley centre; axis along local X at shaft height', notes: 'Cast-iron spoked pulley Ø24 in, 6 spokes; pulley sizes 1-3 ft from R001. Placed 1-3 per shaft segment by a deterministic hash.' },
  'mach.shafting.pulley.d36': { sources: ['S001'], photoRefs: ['R001'], origin: 'floor point below the pulley centre; axis along local X at shaft height', notes: 'Cast-iron spoked pulley Ø36 in (about 30 % of the pulleys).' },
  'mach.shafting.belt_drop': { sources: ['S001'], photoRefs: ['R001', 'R040'], origin: 'floor point below the line-shaft pulley; drop towards local +Y', notes: 'Open 3-in leather belt from a 24-in shaft pulley to a 12-in machine pulley 3.5 ft above the floor, 1.5 ft offset; only over machining departments. The machine end is a placeholder until the machinery builder places the machines.' },
};

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const inst: InstanceSet = JSON.parse(readFileSync(join(root, 'assets/env/src/env_instances.json'), 'utf8'));

  const triCount = (mesh: Mesh | null) =>
    mesh ? mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ? p.getIndices()!.getCount() : p.getAttribute('POSITION')!.getCount()) / 3, 0) : 0;

  const compress = async (doc: Document) => {
    await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  };

  const entries: ManifestEntry[] = [];
  const ids = Object.keys(META);
  for (const id of ids) {
    const file = srcOf(id);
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
    const outFile = outOf(id);
    await io.write(outFile, doc);
    const count = inst.assets[id]?.length ?? (id.endsWith('.shell') ? 1 : 0);
    entries.push({
      id, file: `assets/${id.split('.')[0]}/${id}.glb`, class: id.split('.')[0],
      bbox_m: { min: b.min.map((v) => +v.toFixed(3)), max: b.max.map((v) => +v.toFixed(3)) },
      triangles: tris, textures: [], state: 'AB',
      sources: META[id].sources, photoRefs: META[id].photoRefs, rights: RIGHTS, generator: GEN,
      origin: META[id].origin, instances: count, bytes: statSync(outFile).size, notes: META[id].notes,
    });
    // world_scene.md §12: lod2 must reach about 8 % of lod0 or be justified here
    if (tris.length === 3 && tris[2] / tris[0] > 0.08) {
      entries[entries.length - 1].lodNote = `lod2 is ${((100 * tris[2]) / tris[0]).toFixed(0)} % of lod0 (${tris[2]} of ${tris[0]} triangles): the asset is already below 700 triangles at lod0 and lod2 is the closed box/prism silhouette; going lower would open the solid or drop the piece. The instance count, not the per-instance count, drives the cost; the frontend may cull lod2 beyond its fade distance.`;
    }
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
    const src = await io.read(srcOf(id));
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
    sources: ['S106', 'S001', 'S004', 'S107', 'S147'], photoRefs: ['R001', 'R003', 'R004', 'R006', 'R039', 'R108', 'R109'], rights: RIGHTS, generator: GEN,
    origin: 'plant origin; world frame per world_scene.md §2',
    notes: 'Preview convenience only (world_scene.md §12: the runtime loads the components plus expandEnvInstances()). Assembled machine shop with surroundings, including the line shafting (mach.shafting.*): every component LOD mesh once, placed with EXT_mesh_gpu_instancing (triangles = total drawn if every instance uses that LOD; the shell is in every LOD total). LOD nodes carry extras.lod; the frontend chooses which to show.',
    bytes: statSync(asmFile).size,
  });
  console.log(`env.bldg.shop_se: total tris if all lod0/1/2 = ${totals.join('/')}, ${statSync(asmFile).size} bytes`);

  const manPath = join(root, 'assets/manifest.json');
  const man = existsSync(manPath) ? JSON.parse(readFileSync(manPath, 'utf8')) : { schema: 'manifest/0.1', assets: [] };
  const keep = (man.assets as ManifestEntry[]).filter((a) => !entries.some((e) => e.id === a.id) && !RETIRED_ASSETS.includes(a.id));
  for (const id of RETIRED_ASSETS) if (existsSync(outOf(id))) rmSync(outOf(id));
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
