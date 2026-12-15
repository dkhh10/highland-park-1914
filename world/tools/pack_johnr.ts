/**
 * Slice 2: packs the raw Blender exports of world/blender/build_johnr.py (build/assets/env/*.glb)
 * into assets/env/<assetId>.glb (Meshopt + quantised, LOD nodes inside) and registers them in
 * assets/manifest.json (docs/interfaces/world_scene.md §6), merging by id like pack_env.ts.
 * Unique assets in plant coordinates (the room shell, the exterior) keep float positions (D100,
 * light pass 21: 14-bit positions over a 140-m extent are a ~9 mm grid). No assembled preview file:
 * the runtime places the components from build/assets/env/johnr_instances.json (expand_johnr.ts).
 * It also writes the area summary (triangles, draw calls, bytes) to build/assets/env/johnr_build.json.
 * Run: npx tsx world/tools/pack_johnr.ts [--only id,id]
 *   --only: pack and re-register only these assets; every other asset of the area is read from its
 *   shipped file and manifest entry unchanged (for the area summary), so its bytes and hash stay.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Document, NodeIO, type Mesh, type Node, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import type { JohnRInstanceSet } from '../src/johnR';
import { JOHNR_BUILD, JOHNR_INSTANCES, rawGlb } from './build_paths';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outOf = (id: string) => join(root, 'assets', id.split('.')[0], `${id}.glb`);
const RIGHTS = 'Procedural geometry and flat PBR factors generated from code; no image from any source (restricted or not) is embedded. CC BY 4.0 (repository licence).';
const GEN = 'world/blender/build_johnr.py + world/tools/pack_johnr.ts';
const AREA = 'area.johnR.final_assembly';

const META: Record<string, { sources: string[]; photoRefs: string[]; origin: string; notes: string; exact?: boolean; state?: string }> = {
  'env.johnR.column': { sources: ['S106', 'estimate'], photoRefs: ['R008', 'R011', 'R013', 'R016', 'R017'], origin: 'base centre on the floor', notes: 'Slice 2, John R building ground storey: reinforced-concrete column, 20-in square shaft with 2-in chamfers (estimate, 16-24 in), dark band to 3.5 ft, straight flare 9.25-11.25 ft to a 5-ft square capital block under the soffit at 12 ft (estimates read from R016/R017; plant.json bldg.johnR.finalAssembly.column). Grid: 20 ft along (S106 p.672), rows X 792.917 and 767.917 (derived from the p.672 dimension strings), phase Y 243.3 + 20k (read off p.672).' },
  'env.johnR.bay.east': { sources: ['S106', 'S001', 'S004', 'estimate'], photoRefs: ['R023', 'R024'], origin: 'north end of the bay on the facade plane (plant X 819.25) at floor level; local X along the wall (instances rotZ -90: local X runs south), facade faces local +Y = plant east (John R Street)', notes: 'One 20-ft bay of the John R facade, four 13-ft storeys plus a 4-ft parapet and coping (D103: 13 ft floor to floor, estimate 12-15), concrete piers 2 ft and floor bands, brick panels, 16 x 8.5-ft openings from a 3-ft sill (sash separate). Ground storey seen from the room: painted lining over a 3-ft dark dado; upper storeys have a dark interior slab 12 ft inside. Wall 1.25 ft thick (estimate).' },
  'env.johnR.bay.east_door': { sources: ['S106', 'estimate'], photoRefs: [], origin: 'as env.johnR.bay.east', notes: 'Facade bay with door D (S106 p.672 position; 14 x 10-ft opening, steel lintel: size estimated) in place of the ground-storey sash; upper storeys as env.johnR.bay.east.' },
  'env.johnR.bay.east_closed': { sources: ['S106', 'estimate'], photoRefs: ['R023'], origin: 'as env.johnR.bay.east', notes: 'Facade bay outside the modelled room (north and south of the built extent, Y 3.3-203.3 and 643.3-763.3): the same facade with a dark interior slab 12 ft inside behind every storey, so the street view (R023) reads but nothing behind it is built.' },
  'env.johnR.sash.16x8_5_vent': { sources: ['S001', 'S004', 'estimate'], photoRefs: ['R023', 'R024'], origin: 'bottom-left corner of the opening on the facade plane (as env.wall.sash.16x8_5)', notes: 'The 16 x 8.5-ft, 15 x 5-pane steel sash with one pivoted ventilator of 3 x 2 panes opened 25 degrees, top in (R023, R024 show ventilators open at an angle; panel size and angle estimated). About 40 % of the John R sash (deterministic hash, plant.json eastWall.ventShare); the rest use slice 1\'s env.wall.sash.16x8_5 unchanged.' },
  'env.johnR.platforms_B': { sources: ['S106', 'S001', 'estimate'], photoRefs: ['R007', 'R011', 'R013'], origin: 'plant origin (geometry in plant coordinates)', state: 'B', notes: 'State B only. Building fabric of the crosswise supply platforms over the three chassis lines: tank platform (s 50.7-54.9 ft), dash platform (s 171-175) and the two radiator bars (s 273-275.2, 277.2-279.4) with side landings, positions read off S106 p.672; timber decks 6 in on 6-in posts (never within 2.7 ft of a line axis), ladders at the west ends; deck undersides 6.5 / 7 / 7.5 ft are estimates (gap G13). The tanks, pump, radiator slide, chutes and conveyors on them are the machinery builder\'s.' },
  'env.bldg.johnR_fa.shell': { sources: ['S106', 'S001', 'estimate'], photoRefs: ['R007', 'R008', 'R017'], origin: 'plant origin (geometry in plant coordinates)', exact: true, notes: 'Unique geometry of the Final Assembly room, John R building ground storey (State A and B fabric; D103: State A not built): concrete floor X 742.5-818, Y 203.3-643.3 (S001 p.23), three starter pits 3.5 x 3.5 x 20 ft at s 329-349 with steps (estimate), slab soffit at 12 ft (estimate 11-14) with wheel and dash chute openings (placeholders, gap G12), west wall lining with dado, dark end slabs at the built extent. lod0 only; float positions.' },
  'env.bldg.johnR_fa.shafts': { sources: ['S106', 'S001', 'estimate'], photoRefs: [], origin: 'plant origin (geometry in plant coordinates)', exact: true, notes: 'D128: the two shafts against the inside of the John R west wall that lie in the built room, X 742.5-762.5 at Y 389-410 and 588-611 (S106 v.47 p.20 ground plan and S001 leaf 47 second floor plan, both dated 20 Feb 1914; +-5 ft; plant.json finalAssembly.westShafts). Floor to the 12-ft soffit. Estimates: whitewashed brick faced as the west lining (dark dado to 3 ft), one 6 x 8-ft opening on the east face at the centre of the south cell, closed by a plain timber door 0.5 ft into the reveal. What they are (elevator, stair, chute) is not stated in any source: no elevator, stair or machinery is modelled. No plate shows them. lod0 only; float positions.' },
  'env.bldg.johnR.exterior': { sources: ['S106', 'estimate'], photoRefs: ['R023'], origin: 'plant origin (geometry in plant coordinates)', exact: true, notes: 'John R Street surface from the facade plane to the street\'s east line (plant.json lots street.john_r; concrete as a stand-in for the brick paving of R023) and the roof slab of the four storeys at 52 ft over X 741.5-818 along the whole facade. lod0 only; float positions. Does not match slice 1\'s env.wall.bay_4storey roof at 59 ft (reported).' },
};

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const inst: JohnRInstanceSet = JSON.parse(readFileSync(join(root, JOHNR_INSTANCES), 'utf8'));
  const buildPath = join(root, JOHNR_BUILD);
  const build = JSON.parse(readFileSync(buildPath, 'utf8'));
  const uv2: Record<string, Record<string, number | boolean>> = build.uv2;
  const triCount = (mesh: Mesh | null) =>
    mesh ? mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ? p.getIndices()!.getCount() : p.getAttribute('POSITION')!.getCount()) / 3, 0) : 0;
  const compress = async (doc: Document, exact: boolean) => {
    if (exact) {
      await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }),
        quantize({ pattern: /^(NORMAL|TEXCOORD_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12 }));
      doc.createExtension(KHRMeshQuantization).setRequired(true);
      doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
      return;
    }
    await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  };
  const onlyArg = process.argv.indexOf('--only');
  const ONLY = onlyArg >= 0 ? process.argv[onlyArg + 1].split(',') : null;
  const manPath = join(root, 'assets/manifest.json');
  const man = JSON.parse(readFileSync(manPath, 'utf8'));
  const entries: Record<string, unknown>[] = [];
  const summary: { id: string; instances: number; tris: number[]; primitives: number; bytes: number }[] = [];
  for (const [id, m] of Object.entries(META)) {
    if (ONLY && !ONLY.includes(id)) {
      // not repacked: summary from the shipped file, manifest entry kept as it is
      const e = man.assets.find((a: { id: string }) => a.id === id);
      if (!e) throw new Error(`${id} is not in the manifest; pack it with --only ${id}`);
      const doc = await io.read(join(root, e.file));
      const nodes = doc.getRoot().listNodes();
      const lodN = [0, 1, 2].map((l) => nodes.find((n) => n.getName() === `${id}_lod${l}`)).filter((n): n is Node => !!n);
      summary.push({ id, instances: inst.assets[id]?.length ?? 0, tris: lodN.map((n) => triCount(n.getMesh())), primitives: lodN[0].getMesh()!.listPrimitives().length, bytes: statSync(join(root, e.file)).size });
      continue;
    }
    const file = rawGlb(root, id);
    if (!existsSync(file)) throw new Error(`missing ${file}: run world/blender/build_johnr.py first`);
    const doc = await io.read(file);
    const nodes = doc.getRoot().listNodes();
    const lodN = [0, 1, 2].map((l) => nodes.find((n) => n.getName() === `${id}_lod${l}`)).filter((n): n is Node => !!n);
    const tris = lodN.map((n) => triCount(n.getMesh()));
    const prims = lodN[0].getMesh()!.listPrimitives().length;
    const b = getBounds(lodN[0]);
    await compress(doc, !!m.exact);
    const outFile = outOf(id);
    await io.write(outFile, doc);
    const count = inst.assets[id]?.length ?? 0;
    const u = uv2[id];
    const e: Record<string, unknown> = {
      id, file: `assets/env/${id}.glb`, class: 'env',
      bbox_m: { min: b.min.map((v) => +v.toFixed(3)), max: b.max.map((v) => +v.toFixed(3)) },
      triangles: tris, textures: [], state: m.state ?? 'AB', area: AREA,
      sources: m.sources, photoRefs: m.photoRefs, rights: RIGHTS, generator: GEN,
      origin: m.origin, instances: count, bytes: statSync(outFile).size, notes: m.notes,
      ...(u ? { lightmapUV2: { atlasPx: u.px, islands: u.islands, texelsPerMetre: u.texelsPerMetre, uvCoverage: u.uvCoverage, minPadPx: u.minPadPx, borderPx: u.borderPx, overlapTexels: u.overlapTexels, sharedTexelFaces: u.borrowingFaces, pass: u.pass, baked: false } } : {}),
    };
    if (tris.length === 3 && tris[2] / tris[0] > 0.08) {
      e.lodNote = `lod2 is ${((100 * tris[2]) / tris[0]).toFixed(0)} % of lod0 (${tris[2]} of ${tris[0]} triangles): the asset is below 1000 triangles at lod0 and lod2 keeps the closed solids of its silhouette; the instance count drives the cost.`;
    }
    entries.push(e);
    summary.push({ id, instances: count, tris, primitives: prims, bytes: statSync(outFile).size });
    console.log(`${id}: tris ${tris.join('/')} x ${count} instances, ${prims} primitives, ${statSync(outFile).size} bytes`);
  }
  // slice 1's sash, reused (not repacked here): count its instances and triangles from the manifest
  const reuse = man.assets.find((a: { id: string }) => a.id === 'env.wall.sash.16x8_5');
  summary.push({ id: 'env.wall.sash.16x8_5 (slice 1, reused)', instances: inst.assets['env.wall.sash.16x8_5']?.length ?? 0, tris: reuse.triangles, primitives: 2, bytes: reuse.bytes });
  const tot = [0, 1, 2].map((l) => summary.reduce((s, r) => s + (r.tris[Math.min(l, r.tris.length - 1)] ?? 0) * Math.max(r.instances, 1), 0));
  const area = {
    id: AREA,
    trianglesIfAllLod: tot,
    drawCallsInstanced: summary.reduce((s, r) => s + r.primitives, 0),
    bytesNew: summary.filter((r) => !r.id.includes('reused')).reduce((s, r) => s + r.bytes, 0),
    bytesReused: reuse.bytes,
    assets: summary,
    note: 'drawCallsInstanced: one draw per material primitive of each asset when all its instances are drawn with InstancedMesh at one LOD (unique assets count once). Triangles count every instance at the given LOD (unique assets at lod0).',
  };
  build.area = area;
  writeFileSync(buildPath, JSON.stringify(build, null, 1));
  console.log(`${AREA}: triangles if all lod0/1/2 = ${tot.join('/')}; draw calls (instanced, one LOD) ${area.drawCallsInstanced}; bytes new ${area.bytesNew}, reused ${area.bytesReused}`);
  if (ONLY) {
    // keep the manifest's order: replace in place, or insert a new entry after the area's last entry
    for (const e of entries) {
      const i = man.assets.findIndex((a: { id: string }) => a.id === e.id);
      if (i >= 0) man.assets[i] = e;
      else {
        const last = man.assets.map((a: { area?: string }) => a.area).lastIndexOf(AREA);
        man.assets.splice(last + 1, 0, e);
      }
    }
  } else {
    const keep = man.assets.filter((a: { id: string }) => !entries.some((e) => e.id === a.id));
    man.assets = [...keep, ...entries].sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id));
  }
  writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
  console.log(`manifest: ${man.assets.length} assets`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
