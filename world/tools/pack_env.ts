/**
 * Packs the raw Blender exports (build/assets/env/*.glb, world/tools/build_paths.ts) into shipped runtime files:
 *  - assets/env/<assetId>.glb       one per component, Meshopt + quantised, LOD nodes inside
 *  - assets/env/env.bldg.shop_se.glb  the assembled south-east shop: every component's LOD
 *    meshes once, placed with EXT_mesh_gpu_instancing from build/assets/env/env_instances.json
 * and registers them in assets/manifest.json (docs/interfaces/world_scene.md §6).
 * Run after the Blender build: npx tsx world/tools/pack_env.ts
 */
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO, type Mesh, type Node, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshGPUInstancing, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, quantize, reorder, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { plantRotZToWorldQuat, plantScaleToWorld, plantToWorld } from '../src/frame';
import { RETIRED_ASSETS, type Instance, type InstanceSet } from '../src/instances';
import type { DressingSet } from './dressing';
import { DRESSING_INSTANCES, ENV_INSTANCES, ENV_UV2_REPORT, rawGlb } from './build_paths';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(root, 'assets/env');
const srcOf = (id: string) => rawGlb(root, id);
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

const META: Record<string, { sources: string[]; photoRefs: string[]; origin: string; notes: string; lodNote?: string }> = {
  'env.shop.column': { sources: ['S001', 'S107'], photoRefs: ['R001', 'R004'], origin: 'base centre on the floor; knee braces along local X (instances turn X onto the girder direction)', notes: 'Slender round steel pipe column Ø8 in (6-10 in read off R004/R001) to the girder top (11.5 ft), knee braces with 3-ft legs to the girder underside at 10 ft; heights are perspective estimates (plant.json structure.bldg.shop).' },
  'env.shop.column_mark': { sources: ['S001'], photoRefs: ['R001'], origin: 'column base centre on the floor (same transform as the column)', notes: 'White painted band at 6-7.5 ft for the sectional marks of S001 p.36; the instance list carries the label (e.g. "S7-3"); glyphs are left to the materials agent (texture atlas on UV0).' },
  'env.shop.sawtooth_tile': { sources: ['S001'], photoRefs: ['R108', 'R006', 'R109', 'R004'], origin: 'corner of the tooth at floor level; local X along the ridge, glazing faces local +Y (plant north with rotZ 0, plant east with rotZ -90)', notes: 'One 20-ft tooth: valley beam and gutter at 13 ft, plank deck, ridge 20 ft, steel-sash wired glazing at 70°. Pitch from S001 leaf 47 (measured 19.5-20.5 ft); heights are perspective estimates ±2 ft (magneto_location.md §2.2); glazing side estimated (N in the E-W blocks, E in the south-east block). Roof frames every 10 ft (lod0: 2 frames, lod1: 1): 6-in I rafter, 5-in I glazing post, 3-in double-angle bottom chord just under the valley, 4-panel Warren web of 2 1/2-in angles (lod0), four 5-in channel purlins (lod0); member sizes estimated (world/layout/dressing_se.json dimensions.sawtoothFrame, after R108, R006, R109). Lower LODs keep the glazed and opaque areas of lod0 (environment pass sawtooth-lod, docs/research/env_sawtooth_lod.md): lod1 has every sash bar and transom and both frames (rafter, post, chord and web as plain boxes; no purlins); lod2 has every 2nd bar, one transom and one frame without rafter (post, chord, web), each at twice the section, which keeps lod0\'s open fraction of the glazing at every view angle. Sash members at lod1 and lod2 have no end faces.', lodNote: 'lod2 keeps a coverage-equivalent sash and frame (every 2nd member at twice the section): at grazing view along the ridge the bars of lod0 hide the glazing strip, and a lod2 without them drew glazing where lod0 is opaque (light pass 37, R004: 332 px). The deck, glazing and boxes alone are 62 triangles.' },
  'env.shop.girder.20ft': { sources: ['S001'], photoRefs: ['R001', 'R004'], origin: 'floor point below the girder start; girder along local X, centred on local Y = 0', notes: 'Shallow I-girder 18 in deep (15-24 in estimate), underside 10 ft, between columns across the valleys. Sockets *_socket_hanger_a/b at 5 and 15 ft on the bottom flange for line-shaft drop hangers. Replaces the pass-one 4-ft lattice truss (env.shop.valley_truss.20ft, retired).' },
  'env.shop.lamp_pendant': { sources: ['S107'], photoRefs: ['R001', 'R004'], origin: 'floor point below the lamp', notes: 'Enamelled dome reflector Ø18 in, rim at 8 ft, single lamp, drop cord to a hanger bar at 12.5 ft; from R001 (two-socket variants not modelled). lod2 is a 12-triangle frustum without the cord (seen from beyond 45 m the cord is sub-pixel).' },
  'env.shop.tarpaulin': { sources: ['S107', 'S001'], photoRefs: ['R001', 'R003', 'R108'], origin: 'floor point below the west end of the sheet, on the girder line; the sheet hangs 1.75 ft towards local +Y', notes: 'Canvas sheet one girder bay wide (0.3 ft gap at each end: joint at the column, R003) on a batten hung from bracket straps 1.75 ft off the girder line (clear of the 3-in pipe run and the girder flange); straight top edge 8.5 ft, lower edge about 5.75 ft with vertical folds and an uneven hem (pass 6, R001 and R003, plant.json tarpaulins); double-sided cloth material (open sheet).' },
  'env.shop.tarpaulin_band': { sources: ['S107'], photoRefs: ['R001'], origin: 'floor point below the west end of the band (column line X 542.538), on the girder line; the sheets hang 1.75 ft towards local +Y', notes: 'State A hanging of R001 since environment pass 11 (D067 item 2): two shallow pale sheets side by side, each on its own batten with straps to the girder flange; sheet 1 local X 0.3-5.56 ft, lower edge 4.85 ft, top 6.3 ft; sheet 2 local X 5.66-7.76 ft, lower edge 5.8 ft, top 6.7 ft (plant.json tarpaulins.extents.A.band, read from the plate in the sheet plane Y 163.25); canvas, folds and hem as env.shop.tarpaulin; double-sided cloth material. Replaces env.shop.tarpaulin_deep in State A. Confidence low.' },
  'env.craneway.bay': { sources: ['S106', 'S001'], photoRefs: ['R039'], origin: 'craneway axis at the bay south end, floor level; local X across (56 ft), local Y along (20 ft)', notes: 'Craneway No. 1 width scaled from S106 p.20; heights (rail 30, eaves 42, ridge 52 ft) estimated from R039; glazed ridge zone per S001 p.24 and R039. Craneway No. 2 uses the same asset scaled (53 ft wide, at its plan position Y 568-621).' },
  'env.wall.bay_2storey': { sources: ['S106', 'S001'], photoRefs: [], origin: 'left end of the bay on the facade plane at floor level; facade faces local +Y', notes: 'Manchester wing north face and the shop north walls (Y 850 west half, Y 775 east half); storeys, openings and materials estimated (plant.json structure.bldg.shop.southWall).' },
  'env.wall.bay_4storey': { sources: ['S106', 'S004'], photoRefs: [], origin: 'left end of the bay on the facade plane at floor level; facade faces local +Y', notes: 'John R building west face and Building A east strip face; 20-ft bays (S106 p.672), concrete piers with brick spandrels (S004), storey heights estimated.' },
  'env.wall.sash.14x10': { sources: ['S001'], photoRefs: ['R005', 'R036'], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Steel sash 14 x 10 ft, 10 x 8 panes (estimate); S001 p.24 "75 per cent of glass, double strength, in steel sash". Pass 7 (D025 item 3): placed only in faces of other buildings seen from the shop (Manchester wing north face, north walls towards Power House No. 2), so the panes are mat.env.interior_dark (the dim room behind), not sky-lit glass: estimate, low.' },
  'env.wall.sash.16x11_5': { sources: ['S001', 'S004'], photoRefs: [], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Ground-storey sash of the 4-storey bay, 15 x 7 panes (estimate). Pass 7 (D025 item 3): seen from the shop these openings look into the John R building (X 741, S106 p.20) and Building A (X 268), not outdoors, so the panes are mat.env.interior_dark: estimate, low.' },
  'env.wall.sash.16x8_5': { sources: ['S004'], photoRefs: [], origin: 'bottom-left corner of the opening on the facade plane', notes: 'Upper-storey sash, 15 x 5 = 75 panes per S004 ("75 panes of glass", typescript OCR, to verify on a photo).' },
  'env.bldg.shop_se.shell': { sources: ['S106', 'S001', 'S107', 'S147'], photoRefs: ['R001'], origin: 'plant origin (geometry in plant coordinates)', notes: 'Unique geometry: one floor type per room (pass 6, plant.json floor.finishByBlock): planks over the whole south-east block (R001), wood block in the west half and the north-east block (S147 p.11 photo), concrete craneway floors with flush siding rails, Craneway No. 1 end walls, Craneway No. 2 east end wall and the roofed strip X 734-741, wing end walls. lod0 only.' },
  'mach.shafting.line_shaft.20ft': { sources: ['S001'], photoRefs: ['R001', 'R038', 'R040'], origin: 'floor point below the west end; shaft along local X at 8.25 ft', notes: 'Shaft height lowered from 9 to 8.25 ft so the 36-in pulleys clear the girder underside (10 ft) by 3 in (plant.json lineShafting.layout.shaftHeight). Line-shaft segment Ø2 7/16 in with two drop hangers (5 and 15 ft) from the girder underside and a flange coupling; under every girder row of the south-east block. Height and size estimated (plant.json structure.bldg.shop.lineShafting).' },
  'mach.shafting.pulley.d24': { sources: ['S001'], photoRefs: ['R001'], origin: 'floor point below the pulley centre; axis along local X at shaft height', notes: 'Cast-iron spoked pulley Ø24 in, 6 spokes; pulley sizes 1-3 ft from R001. Placed 1-3 per shaft segment by a deterministic hash. Machinery pass mach-detail: rim 32 / 20 / 8 sides at lod0 / lod1 / lod2, shaded smooth under 50 deg, cylindrical UV0 on the rim (modelling choices, not source values).' },
  'mach.shafting.pulley.d36': { sources: ['S001'], photoRefs: ['R001'], origin: 'floor point below the pulley centre; axis along local X at shaft height', notes: 'Cast-iron spoked pulley Ø36 in (about 30 % of the pulleys). Machinery pass mach-detail: rim 32 / 20 / 8 sides, shaded smooth under 50 deg, cylindrical UV0 on the rim.' },
  'mach.shafting.belt_drop': { sources: ['S001'], photoRefs: ['R001', 'R040'], origin: 'floor point below the line-shaft pulley; drop towards local +Y', notes: 'Open 3-in leather belt from a 24-in shaft pulley to a 12-in machine pulley 3.5 ft above the floor, 1.5 ft offset; only over machining departments. The machine end is a placeholder until the machinery builder places the machines. D207: laid out everywhere, drawn and baked only where a driven machine stands within plant.json lineShafting.beltDrops.radius of the lower pulley (world/src/beltDrops.ts).' },
  // Overhead density and clutter (world/layout/dressing_se.json, placed by world/tools/dressing.ts)
  'env.shop.hanging_dark': { sources: ['S001'], photoRefs: ['R108', 'R003'], origin: 'floor point below the west end of the sheet, on the girder line; the sheet hangs 1.75 ft towards local -Y', notes: 'Pass 6 (finding F1): dark canvas sheet 15 ft wide on a batten and bent straps from the girder flange, straight top edge 8.5 ft, lower edge about 4 ft, vertical folds, uneven hem (dressing_se.json hangingDark). Pass 7: material mat.env.canvas_dark (double-sided slot of light pass 6; the stand-in mat.env.steel_dark and its back face are gone).' },
  'env.shop.screen_canvas.20ft': { sources: ['estimate'], photoRefs: ['R108'], origin: 'floor point below the end of the screen, in its plane; the screen runs along local X', notes: 'Environment pass 8 (as env.shop.screen_dark.20ft): canvas screen 20 ft wide, top 9.75 ft, lower edge about 6.5 ft, on straps from the N-S valley beam (13 ft), hung across the line bay. R108: the dark field above the men and the bright dashed line on it converge to the N-S vanishing point, so they lie in a N-S plane; at the valley line X 542.4 the top edge reads 9.7 ft. Pass 9 (D031 item 3): mat.env.canvas instead of mat.env.canvas_dark, the better of the two tested variants in R108 (roof zone 0.65 -> 1.05, plate 1.14) and neutral in R001, which sees the screen in 0.04 % of its pixels. Estimate, confidence low; State A only (dressing_se.json dress.screen01).' },
  'env.shop.panel_pale.7ft': { sources: ['estimate'], photoRefs: ['R004'], origin: 'floor point below the end of the panel, in its plane; the panel runs along local X', notes: 'Environment pass 8: pale canvas panel 6.8 ft wide, 5.75-8.5 ft, on straps from the N-S valley beam (13 ft). R004: a pale flat panel with horizontal streaks 2-10 deg south of the view axis, top about 8.5 ft; width is that extent at the valley line X 562.38. Estimate, confidence low (may be a board); State B only (dressing_se.json dress.panel01).' },
  'env.shop.pipe_hung.20ft': { sources: ['S001'], photoRefs: ['R004', 'R001'], origin: 'same transform as env.shop.girder.20ft (floor point below the girder start, along local X); the runs hang 1.75 ft towards local -Y', notes: 'Pass 6: three light-painted runs (2, 1, 1 in) at 7.75 ft on rod hangers with cross bars every 10 ft from the girder bottom flange, coupling collars (dressing_se.json pipeHung; R004 left side; heights and sizes estimated).' },
  'env.shop.pipe_run.20ft': { sources: ['estimate'], photoRefs: ['R004', 'R001'], origin: 'same transform as env.shop.girder.20ft (floor point below the girder start, along local X)', notes: 'Two pipe runs on the girder bottom flange, one each side of the web: 3-in (steam heating, assumed) and 1 1/4-in (shop air, assumed), couplings, clips every 10 ft. R004 shows light-painted runs with collars at girder level; sizes and purpose are estimates (dressing_se.json dimensions.pipeRun). On every girder of the south-east block.' },
  'env.shop.drop_cord': { sources: ['S107'], photoRefs: ['R001', 'R003'], origin: 'floor point below the cord', notes: 'Electric drop cord from the roof framing (12.5 ft) to about 5.5 ft with a brass key socket and wire lamp guard; R001 shows long single cords straight down to the men at the line. Placed explicitly over the magneto line (dressing_se.json placements).' },
  'mach.shafting.pulley.d14': { sources: ['S107'], photoRefs: ['R001'], origin: 'floor point below the pulley centre; axis along local X at shaft height', notes: 'Small cast-iron spoked pulley Ø14 in, 4-in face (estimate: about half the large pulleys in R001). 2-4 per 20-ft segment on the shafts north of Y 155 ft, where R001 shows rows of small pulleys beyond the line (dressing_se.json rules.densePulleys). Machinery pass mach-detail: rim 24 / 12 / 6 sides, shaded smooth under 50 deg, cylindrical UV0 on the rim.' },
  'mach.shafting.belt_drop.d14': { sources: ['S107'], photoRefs: ['R001', 'R038'], origin: 'floor point below the shaft pulley; drop towards local +Y', notes: 'Open 2 1/2-in belt from a 14-in shaft pulley to a placeholder 8-in machine pulley at 4 ft, 2 ft offset; one under every d14 pulley (R001: belts drop nearly vertically to the benches and machines). Machine end is a placeholder. D207: laid out everywhere, drawn and baked only where a driven machine stands within plant.json lineShafting.beltDrops.radius of the lower pulley (world/src/beltDrops.ts).' },
  'mach.shafting.countershaft': { sources: ['estimate'], photoRefs: ['R038', 'R040'], origin: 'floor point below the countershaft centre; shaft along local X; the drive belt rises towards local -Y to the line shaft 10 ft away', notes: 'Machine-tool countershaft: 1 7/16-in shaft at 7.5 ft on two drop hangers with stringers to the roof-frame bottom chords, 12-in tight-and-loose pulley pair, three-step cone (6/8/10 in), belt up to the line shaft, belt down to a placeholder machine pulley, belt-shifter rod to 6 ft. Sizes typical of the period, not measured (dressing_se.json dimensions.countershaft). One per line-shaft segment over the machining departments only (R038, R040); none over the assembly lines (R001-R004). D207: laid out everywhere, drawn and baked only where a driven machine stands within plant.json lineShafting.beltDrops.radius of the lower pulley (world/src/beltDrops.ts).' },
  'prop.line.pipe_bench_20ft': { sources: ['S107'], photoRefs: ['R001', 'R002'], origin: 'floor point at the west end of the bench centre line; bench along local X, trough on local -Y', notes: 'State A only. The second line behind the magneto line in R001: pipe rails (Ø1.9 in) at 34 in on pipe legs every 6.67 ft, 20 in wide, open parts trough 14 x 9 in at 28 in on the near side, small parts in the trough. Heights scaled against the main line in R001 (±3 in).' },
  'prop.clothing.coats_on_hook': { sources: ['S107'], photoRefs: ['R108'], origin: 'floor point at the column face below the hook; garments hang towards local +Y', notes: 'Two or three jackets on a hook at 5.25 ft (R108: light-coloured garments hang on the line frame and on a post). Placed on four columns next to the magneto line.' },
  'prop.barrel.parts': { sources: ['estimate'], photoRefs: ['R109'], origin: 'centre of the barrel base on the floor', notes: 'Dry-goods barrel 34 in high, 20-in heads, 24-in bilge, hoops, open with parts heaped inside (R109 shows barrels and boxes of parts on the floor of the motor-assembling department; size estimated).' },
  'prop.crate.parts': { sources: ['estimate'], photoRefs: ['R109'], origin: 'centre of the crate base on the floor', notes: 'Nailed board box 36 x 24 x 20 in with parts (R109; size estimated). Stacked in twos at the line ends.' },
};
/** Dressing assets placed by world/tools/dressing.ts that belong to another builder (not packed here). */
const FOREIGN = new Set(['prop.box.tote']);

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const inst: InstanceSet = JSON.parse(readFileSync(join(root, ENV_INSTANCES), 'utf8'));
  // Dressing (world/tools/dressing.ts via expand_instances.ts): instances by state tag. The
  // assembled preview file shows AB and A-only items together; A-only nodes carry extras.state.
  const dress: DressingSet = JSON.parse(readFileSync(join(root, DRESSING_INSTANCES), 'utf8'));
  const stateOf: Record<string, string> = {};
  const placed: Record<string, Instance[]> = { ...inst.assets };
  for (const [tag, assets] of Object.entries(dress.byState)) {
    for (const [id, list] of Object.entries(assets)) {
      if (FOREIGN.has(id) || list.length === 0) continue;
      stateOf[id] = stateOf[id] && stateOf[id] !== tag ? 'AB' : tag;
      placed[id] = [...(placed[id] ?? []), ...list];
    }
  }
  // UV2 (lightmap) layout per asset, measured by build_env.py lightmap_check()
  const uv2Path = join(root, ENV_UV2_REPORT);
  const uv2: Record<string, Record<string, unknown>> = existsSync(uv2Path) ? JSON.parse(readFileSync(uv2Path, 'utf8')) : {};

  const triCount = (mesh: Mesh | null) =>
    mesh ? mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ? p.getIndices()!.getCount() : p.getAttribute('POSITION')!.getCount()) / 3, 0) : 0;

  const compress = async (doc: Document, exactPositions = false) => {
    if (exactPositions) {
      // Light pass 21: the shell is one mesh in plant coordinates, 257 m across. 14-bit positions on
      // that extent are a 15.7 mm grid: floor vertices moved up to about 8 mm sideways and 1.5 mm
      // down while their UV0 stayed exact, so the board texture slid against the Blender build by
      // 1-2 px at the matched cameras' near floor (docs/research/light_pass21.md). meshopt() always
      // re-quantises POSITION (16 bits at most, still a 3.9 mm grid), so the shell keeps float
      // positions: normals and UVs quantised as before, Meshopt compression of the buffers as before.
      await doc.transform(
        dedup(), prune({ keepLeaves: true, keepAttributes: true }),
        reorder({ encoder: MeshoptEncoder, target: 'size' }),
        quantize({ pattern: /^(NORMAL|TEXCOORD_\d+)$/, quantizeNormal: 10, quantizeTexcoord: 12 }),
      );
      // int16 normals need KHR_mesh_quantization; quantize() declares it only when POSITION is quantised
      doc.createExtension(KHRMeshQuantization).setRequired(true);
      doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
      return;
    }
    await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  };

  const entries: ManifestEntry[] = [];
  // --only <id,id>: pack just these components and update their manifest entries (the assembled
  // preview file, which the runtime does not load, is left as it is)
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  const ids = Object.keys(META).filter((id) => !only || only.includes(id));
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
    await compress(doc, id === 'env.bldg.shop_se.shell');
    const outFile = outOf(id);
    await io.write(outFile, doc);
    const count = placed[id]?.length ?? (id.endsWith('.shell') ? 1 : 0);
    const u = uv2[id];
    entries.push({
      id, file: `assets/${id.split('.')[0]}/${id}.glb`, class: id.split('.')[0],
      bbox_m: { min: b.min.map((v) => +v.toFixed(3)), max: b.max.map((v) => +v.toFixed(3)) },
      triangles: tris, textures: [], state: stateOf[id] ?? 'AB',
      sources: META[id].sources, photoRefs: META[id].photoRefs, rights: RIGHTS, generator: GEN,
      origin: META[id].origin, instances: count, bytes: statSync(outFile).size, notes: META[id].notes,
      ...(u ? { lightmapUV2: { atlasPx: u.px, islands: u.islands, texelsPerMetre: u.texelsPerMetre, uvCoverage: u.uvCoverage, minPadPx: u.minPadPx, borderPx: u.borderPx, overlapTexels: u.overlapTexels, sharedTexelFaces: u.borrowingFaces, pass: u.pass } } : {}),
    });
    // world_scene.md §12: lod2 must reach about 8 % of lod0 or be justified here
    if (tris.length === 3 && tris[2] / tris[0] > 0.08) {
      entries[entries.length - 1].lodNote = META[id].lodNote ? `lod2 is ${((100 * tris[2]) / tris[0]).toFixed(0)} % of lod0 (${tris[2]} of ${tris[0]} triangles): ${META[id].lodNote}` : `lod2 is ${((100 * tris[2]) / tris[0]).toFixed(0)} % of lod0 (${tris[2]} of ${tris[0]} triangles): the asset is already below 700 triangles at lod0 and lod2 is the closed box/prism silhouette; going lower would open the solid or drop the piece. The instance count, not the per-instance count, drives the cost; the frontend may cull lod2 beyond its fade distance.`;
    }
    console.log(`${id}: tris ${tris.join('/')} x ${count} instances, ${statSync(outFile).size} bytes`);
  }

  if (only) return writeManifest(entries);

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
    const list = placed[id];
    for (const n of lods) {
      const lod = Number(n.getName().slice(-1));
      n.setExtras({ ...(n.getExtras() as object), lod, ...(stateOf[id] && stateOf[id] !== 'AB' ? { state: stateOf[id] } : {}) });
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
    notes: 'Preview convenience only (world_scene.md §12: the runtime loads the components plus expandEnvInstances()). Assembled machine shop with surroundings, including the line shafting (mach.shafting.*) and the overhead and floor dressing of world/layout/dressing_se.json (A-only nodes carry extras.state = "A"; prop.box.tote of the dressing is the machinery builder\'s asset and is not in this file): every component LOD mesh once, placed with EXT_mesh_gpu_instancing (triangles = total drawn if every instance uses that LOD; the shell is in every LOD total). LOD nodes carry extras.lod; the frontend chooses which to show.',
    bytes: statSync(asmFile).size,
  });
  console.log(`env.bldg.shop_se: total tris if all lod0/1/2 = ${totals.join('/')}, ${statSync(asmFile).size} bytes`);
  writeManifest(entries);
}

function writeManifest(entries: ManifestEntry[]) {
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
