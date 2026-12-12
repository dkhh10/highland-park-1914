/**
 * Packs the background-layer assets (decision D014) built by world/blender/build_background.py
 * (build/assets/<class>/<id>.glb, git-ignored; world/tools/build_paths.ts) into shipped files assets/<class>/<id>.glb
 * (Meshopt + quantised, LOD nodes inside) and registers them in assets/manifest.json. Only the
 * ids listed in META are touched; every other manifest entry is kept as it is.
 * Run after the Blender build: npx tsx world/tools/pack_background.ts [--only <id-prefix>[,<id-prefix>...]]
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, type Mesh, type Node, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { BACKGROUND_BUILD, rawGlb } from './build_paths';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const srcOf = (id: string) => rawGlb(root, id);
const outOf = (id: string) => join(root, 'assets', id.split('.')[0], `${id}.glb`);

const RIGHTS = 'Procedural geometry and flat PBR factors generated from code; no image from any source (restricted or not) is embedded. CC BY 4.0 (repository licence).';
const GEN = 'world/blender/build_background.py + world/tools/pack_background.ts';
const LAYER_NOTE = 'Background layer (D014): not simulated; placed only by world/layout/background_se.json; no station id or simulation link.';

/** Asset metadata: sources for the dimensions, photographs used for the form, notes. */
export const BACKGROUND_META: Record<string, { sources: string[]; photoRefs: string[]; origin: string; notes: string }> = {
  'mach.bg.lathe': { sources: ['estimate'], photoRefs: ['R001', 'R113', 'R040'], origin: 'floor point below the bed centre; bed along local X, operator side local -Y (glTF +Z)', notes: 'Generic engine lathe, about 18-in swing and 8-ft bed (estimate; not an identified make): cabinet legs, box-way bed, headstock with a three-step cone on the spindle at 4 ft, faceplate, work between centres, tailstock, carriage with apron and tool post, lead screw. Socket "belt" = the cone, placed on the end of a dressing belt drop (mach.shafting.belt_drop.d14, 8-in pulley at 4 ft); socket "operator" = feet of a background man.' },
  'mach.bg.drill_press': { sources: ['estimate'], photoRefs: ['R001', 'R113', 'R118'], origin: 'floor point below the column; operator side local -Y', notes: 'Generic upright drill press about 6.4 ft high (estimate): box base, round column, round table, head with spindle and quill, feed handwheel; drive by a horizontal shaft at the back at 4 ft with a three-step cone (socket "belt") and a vertical shaft to the head.' },
  'mach.bg.miller': { sources: ['estimate'], photoRefs: ['R001', 'R040'], origin: 'floor point below the column front; operator side local -Y', notes: 'Generic plain column-and-knee milling machine (estimate): plinth, box column 5.3 ft, round overarm and arbor support, knee, saddle and 4.8-ft table (top 2.78 ft, lowered in pass four so the work is at the operator\'s hands) with handwheels, arbor and cutter; drive cone at the back of the column at 4 ft (socket "belt"); socket "work" = base of the work on the table under the cutter.' },
  'mach.bg.chain_elevator': { sources: ['S001', 'estimate'], photoRefs: ['R006'], origin: 'floor point at the elevator boot; elevator rises and the chutes run towards local +Y', notes: 'State B tag, but the photograph is post-B (mid/late 1914, S001 p.285): inclined chain elevator of the combined transmission-and-magneto line with the upper 18 ft of its two gravity chutes and the switch pedal. Head at 11.9 ft so the chutes pass above the next girder row and under the roof-frame chords; the chute delivery end (R006 lower) is not modelled (position unknown, conflict C1). All sizes estimated.' },
  'prop.bg.bench_flat': { sources: ['S001'], photoRefs: ['R110', 'R111', 'R112'], origin: 'floor point below the bench centre; bench along local X', notes: 'Flat-top sheet-metal covered bench 14 x 4 ft (S001 p.106, leaf 129, OCR) with vises 60 in apart (S001 p.109, page image) along both long edges; top at 35 in (estimate: S001 p.120 caption, the bench is of the line height); iron leg frames, low shelf with parts boxes; nothing on the top. Machinery pass 11: the two regular rows of standing assemblies and the two fixed parts boxes are no longer part of the bench (QA round 10: "a grid of identical cylinders"); the load is placed by world/tools/make_background.ts (groups bench_load, bench_stock).' },
  'prop.bg.bench_motor': { sources: ['S001'], photoRefs: ['R113', 'R114'], origin: 'floor point below the bench centre; bench along local X', notes: 'The same 14 x 4 ft flat-top bench without vises as a motor bench (R113, R114); cylinder blocks are separate instances (prop.bg.wip.cylinder_block).' },
  'prop.bg.wip.cylinder_block': { sources: ['S001', 'estimate'], photoRefs: ['R113', 'R114', 'R116'], origin: 'centre of the deck face resting on the bench; machined pan-rail face up', notes: 'Pass five: Model T cylinder casting upside down with the crankshaft laid in its three babbitted main bearings (S001 p.118-119, leaves 141-142: cylinders babbitted, bearings and liners fitted on the motor line; crank radius 2 in, S001 p.197). Raw gray iron, machined pan rail, babbitt seats, forged crankshaft with machined journals. Casting about 23 x 11 x 10.5 in: estimate from the men in R113, confidence low.' },
  'prop.bg.rack_stock': { sources: ['estimate'], photoRefs: ['R114', 'R118', 'R002'], origin: 'floor point below the rack centre; rack along local X', notes: 'Open pipe-frame shelf rack 8 x 2 x 6.5 ft (estimate), four plank shelves with rough castings and boxes of parts (R114, R118, R002).' },
  'prop.bg.rack_flywheel': { sources: ['estimate'], photoRefs: ['R004'], origin: 'floor point below the rack centre; rack along local X', notes: 'State B. Tall rack with finished flywheel magnetos stacked flat (R004 right), 7 x 1.75 x 6.75 ft, three shelves, four stacks of six per shelf; flywheel Ø14.63 in (S311, D023). Static stock placed beyond the simulated finished racks (prop.rack.magneto_finished); it does not show any simulated quantity.' },
  'prop.bg.pile_castings': { sources: ['estimate'], photoRefs: ['R041', 'R006'], origin: 'floor point below the pile centre', notes: 'Floor pile of rough castings, about 5 x 4 ft and up to 1.6 ft high (R041 piled stock, R006 heaps); seeded random layout.' },
  'prop.bg.wip.piston_rod': { sources: ['S001', 'estimate'], photoRefs: ['R110', 'R111', 'R112'], origin: 'bench top under the wrist pin of the piston lying across the bench; the man stands on local +Y; socket "work" on the pin boss', notes: 'Pass five: piston and connecting rod assembled, lying on the bench. Piston 3 3/4 in diameter, gray-iron casting finished outside with three ring grooves (S001 p.18 and p.197); rod a steel drop forging with the pin clamped in its top eye, big end babbitted and capped with two bolts and brass liners (S001 p.197); 7.5 in centres and the piston length 4.1 in are estimates (crank radius 2 in, S001 p.197; proportions of the 1913 motor). Top 0.095 m above the bench.' },
  'prop.bg.wip.rod_parts': { sources: ['S001', 'estimate'], photoRefs: ['R110', 'R112'], origin: 'bench top under the big end of a connecting rod lying flat; the man stands on local +Y; socket "work" on the big end', notes: 'Pass five: a forged connecting rod lying flat with its babbitted big end, cap, brass liners and bolts, and a loose machined piston pin beside it (S001 p.197). Eye and shank sizes are estimates. Top 0.05 m above the bench.' },
  'prop.bg.wip.drill_jig': { sources: ['estimate'], photoRefs: ['R118', 'R040'], origin: 'base centre under the drill spindle (socket "work" of mach.bg.drill_press)', notes: 'Pass five: a cast-iron box jig with a machined bushing plate holding a connecting rod for drilling, bushing and clamp screws in steel; 0.27 ft high. Generic, illustrative, confidence low.' },
  'prop.bg.wip.piston_rod_block': { sources: ['S001', 'estimate'], photoRefs: ['R110', 'R111', 'R112'], origin: 'bench top under the cluster centre; cluster along local X', notes: 'Machinery pass 11 (QA round 10 N9 machinery item 1): a packed, irregular cluster of about thirteen piston-and-rod assemblies standing on their crowns in three staggered rows of unequal length (5, 6, 4, with seeded gaps), rods up and leaning 3-26 deg every way, one lying across each end with its rod swung out, three loose pins (R110 bench centre). Piston 3.75 in (S001 p.18), rod as the P table of build_background.py (estimates). Placed seeded (turn, shift) by make_background.ts; lod0 = lod1 (the layer draws lod1 nearest); lod2 two boxes. Pass 7 group of eight kept in the script as wip_piston_rod_block_p7 (not built).' },
  'prop.bg.wip.pr_pile': { sources: ['S001', 'estimate'], photoRefs: ['R110', 'R112'], origin: 'surface (bench top or shelf) under the pile centre', notes: 'Machinery pass 11: ten piston-and-rod assemblies lying every way in two layers of unequal height (seven, three across them), two loose rods, three pins and a bit brace left on top (R112 near end: assemblies lying in a jumble among loose parts; R110). Brace 0.36 m with an 8 in sweep as prop.tool.brace (D046). Counts and poses estimates; one forging material for rods and the brace.' },
  'prop.bg.wip.rod_heap': { sources: ['S001', 'estimate'], photoRefs: ['R110', 'R112'], origin: 'surface (bench top, shelf or floor) under the heap centre', notes: 'Machinery pass 11: nine loose connecting rods (S001 p.106: "the rods come to the bench by themselves"; drop forgings capped and babbitted, S001 p.197) lying every way, three resting across the others, two pistons lying among them, an open wrench and two pins. Used on bench tops, on the low shelves and on the floor against the bench legs. Counts and poses estimates.' },
  'prop.bg.tote_assemblies': { sources: ['S001', 'estimate'], photoRefs: ['R109', 'R114', 'R110'], origin: 'floor contact centre of the box', notes: 'Machinery pass 11: a wooden tote box (outer 2.01 x 1.33 x 0.67 ft, as prop.box.tote so the two stack) holding about eleven finished piston-and-rod assemblies standing on their crowns, rods up and leaning (finished work at the bench end waiting for motor assembly; R109 and R114 show boxes of parts on the floor of the motor-assembling department). Count and leans estimates.' },
  'prop.bg.wip.mill_work': { sources: ['estimate'], photoRefs: ['R040'], origin: 'base centre under the cutter (socket "work" of mach.bg.miller)', notes: 'Pass five: a rough gray-iron casting with a milled top face held in a machine vise with steel jaws, 0.29 ft high (machinery pass 10, before 0.35 ft: the milled face at the operator\'s fingers, work.generic.h35 3.071 ft on the 2.78 ft table; estimate). Generic, illustrative, confidence low.' },
  'prop.bg.wip.main_caps': { sources: ['S001', 'estimate'], photoRefs: ['R113'], origin: 'bench top under the middle cap; the man stands on local +Y; socket "work" on the middle cap', notes: 'Pass five: the three main-bearing caps of a Model T motor laid out for fitting, babbitted half bores, brass liners and two bolts each (S001 p.118-119, ops 22-26: front, centre and rear bearings fitted with liners and bolts on the motor line). Cap lengths 1.4, 1.8 and 2.0 in are estimates. Top 0.048 m above the bench.' },
  'mach.bg.motor_test_block': { sources: ['S001', 'estimate'], photoRefs: ['R033', 'R080'], origin: 'floor point below the stand centre; motor axis along local X, the direct-current motor at local -X, the attendant on local -Y (socket "operator")', notes: 'Pass five: motor-testing block after S001 p.132 (leaf 155) and its plate p.130 (leaf 153, R033): a direct-current shunt-wound electric motor on its own pedestal, coupled direct to the transmission shaft of a Model T motor held in line on a stand, with Weston instruments on an upright board. No belt drive (the text names an electric motor driving the motor under test). Frame diameter, stand height and board position are estimates read against the men in R033. State A use is not confirmed by a 1913 source.' },
  'prop.bg.line_pipe_27': { sources: ['S107', 'S001', 'estimate'], photoRefs: ['R001'], origin: 'floor point at the west end of the line axis; line along local X, near side local -Y', notes: 'State A. 20 ft of the second pipe line seen in R001 at the photographed height (D022 item 4): the lengths of the dressing pipe line (read against a 35 in rail) rescaled by 27/35: rails at 26.2 in, deck flush at 27 in, 15.4 in wide; legs every 6.67 ft. Unidentified line (possibly transmission work).' },
  'mach.bg.shaft_hung.20ft': { sources: ['estimate'], photoRefs: ['R004', 'R110', 'R111', 'R112'], origin: 'floor point below the west end of the segment (a valley line of the south-east block); shaft along local X', notes: 'Machinery pass 8 (overhead density, QA round 09; D048 item 7): one tooth-width segment (19.846 ft) of the lighter shaft hung from the roof-frame bottom chords next to each girder-row line shaft over the motor-assembly bays (dressing_se.json dimensions.jackShaft: 10.25 ft, 1 15/16 in, two drop hangers at 5 and 15 ft from the valley, clamp plates on the chord at 12.73 ft). Pulleys are separate instances (mach.shafting.pulley.d14 / .d24 raised to 10.25 ft); the drive from the line shaft is mach.bg.belt_jack. Static, as the existing shafting. Placed by world/tools/make_background.ts (group far_hung_shafting) as dressing_se.json far.* placements: probe-lit, far LOD bands.' },
  'mach.bg.belt_drop_hung': { sources: ['estimate'], photoRefs: ['R113', 'R001'], origin: 'floor point below the 14-in pulley on the hung shaft; the belt drops towards local +Y', notes: 'Machinery pass 8: open flat leather belt (2 1/2 in, as beltSmall) from a 14-in pulley on the hung shaft at 10.25 ft down to an 8-in machine pulley at 4 ft, 2 ft towards local +Y (dimensions.jackShaft beltEnd, beltOffset). Placed only where a machine (mach.bg.drill_press, .lathe, .miller) stands with its "belt" socket on the lower pulley; every belt ends on a modelled machine.' },
  'mach.bg.belt_jack': { sources: ['estimate'], photoRefs: ['R004', 'R112'], origin: 'floor point below the 24-in pulley on the hung shaft; the line shaft lies 1.8 ft towards local +Y', notes: 'Machinery pass 8: the drive of a hung shaft run, an open 3-in belt from a 24-in pulley on the girder-row line shaft (8.25 ft, 1.8 ft towards local +Y) up to a 24-in pulley on the hung shaft (10.25 ft); both pulleys are instances of mach.shafting.pulley.d24. driveSpan 1.8 ft is the mean of 1.68-1.91 ft (frame lines vs girder rows): the strands meet the pulleys within 0.12 ft.' },
  'mach.bg.duct_run': { sources: ['estimate'], photoRefs: ['R112'], origin: 'floor point below the west end of the duct; duct along local X', notes: 'Machinery pass 8: the large horizontal duct across the top of R112 (photo index R112; dressing_se.json dimensions.duct): 14-in sheet-metal duct at 10.6 ft from X 594 to 634 on Y 136 with girth seams every 5 ft, a capped west end, a bend and a riser to the roof deck at the east end (to a roof ventilator, not modelled), strap hangers to stringers under the neighbouring roof-frame chords. Function unknown (heating or ventilating assumed); every size an estimate, confidence low.' },
  'mach.bg.belt_jack_8ft': { sources: ['estimate'], photoRefs: ['R001', 'R112'], origin: 'floor point below the 24-in pulley on the hung shaft; the line shaft lies 8.056 ft towards local +Y', notes: 'Machinery pass 9: the drive of a hung shaft over the magneto line bay on the roof-frame line Y 149.556 from the line shaft of girder row 141.5 (placed with rotZ 180): an open 3-in belt from a 24-in pulley on the line shaft (8.25 ft) up to a 24-in pulley on the hung shaft (10.25 ft), span 8.056 ft (dressing_se.json dimensions.lineBayShaft.driveSpans.long, plant-grid geometry); both pulleys are instances of mach.shafting.pulley.d24. Placed by world/tools/make_background.ts (group far_line_bay_shafting).' },
  'mach.bg.belt_jack_2ft': { sources: ['estimate'], photoRefs: ['R001', 'R112'], origin: 'floor point below the 24-in pulley on the hung shaft; the line shaft lies 1.981 ft towards local +Y', notes: 'Machinery pass 9: as mach.bg.belt_jack with the exact span 1.981 ft of the roof-frame line Y 159.519 from the line shaft of girder row 161.5 (dressing_se.json dimensions.lineBayShaft.driveSpans.short); both pulleys are instances of mach.shafting.pulley.d24. Placed by world/tools/make_background.ts (group far_line_bay_shafting).' },
  'prop.bg.trough_27': { sources: ['estimate'], photoRefs: ['R001'], origin: 'floor point on the line axis at the trough centre; trough on local -Y', notes: 'State A. 3-ft sheet-steel trough of small parts on the near side of the second line (R001), top 21.6 in (rescaled by 27/35), placed between the men.' },
};

interface BuildEntry { triangles: number[]; uv2: Record<string, unknown>; footprint_ft: number[]; height_ft: number; sockets_ft: Record<string, number[]>; state: string; photoRefs: string[] }

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const build: Record<string, BuildEntry> = JSON.parse(readFileSync(join(root, BACKGROUND_BUILD), 'utf8'));
  const triCount = (mesh: Mesh | null) =>
    mesh ? mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ? p.getIndices()!.getCount() : p.getAttribute('POSITION')!.getCount()) / 3, 0) : 0;
  const entries: ({ id: string } & Record<string, unknown>)[] = [];
  // machinery pass 8: --only <id-prefix>[,<id-prefix>...] packs the matching assets only (the others keep their shipped files and manifest entries)
  const oi = process.argv.indexOf('--only');
  const only = oi >= 0 ? process.argv[oi + 1].split(',') : null;
  for (const id of Object.keys(BACKGROUND_META)) {
    if (only && !only.some((p) => id.startsWith(p))) continue;
    const file = srcOf(id);
    if (!existsSync(file)) throw new Error(`missing ${file}: run world/blender/build_background.py first`);
    const b = build[id];
    if (!b) throw new Error(`${id} missing in background_build.json`);
    if (!b.uv2.pass) throw new Error(`${id}: UV2 or winding check failed`);
    const doc = await io.read(file);
    const nodes = doc.getRoot().listNodes();
    const tris = [0, 1, 2].map((l) => nodes.find((n) => n.getName() === `${id}_lod${l}`)).filter((n): n is Node => !!n).map((n) => triCount(n.getMesh()));
    const bb = getBounds(nodes.find((n) => n.getName() === `${id}_lod0`)!);
    const mats = [...new Set(doc.getRoot().listMaterials().map((m) => m.getName()))].sort();
    await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    await io.write(outOf(id), doc);
    const u = b.uv2;
    const e: { id: string } & Record<string, unknown> = {
      id, file: `assets/${id.split('.')[0]}/${id}.glb`, class: id.split('.')[0],
      bbox_m: { min: bb.min.map((v) => +v.toFixed(3)), max: bb.max.map((v) => +v.toFixed(3)) },
      triangles: tris, textures: [], state: b.state, sources: BACKGROUND_META[id].sources, photoRefs: BACKGROUND_META[id].photoRefs,
      rights: RIGHTS, generator: GEN, origin: BACKGROUND_META[id].origin, simulated: false, layer: 'background',
      materials: mats, footprint_ft: b.footprint_ft, height_ft: b.height_ft,
      ...(Object.keys(b.sockets_ft).length ? { sockets_ft: b.sockets_ft } : {}),
      bytes: statSync(outOf(id)).size, notes: `${BACKGROUND_META[id].notes} ${LAYER_NOTE}`,
      lightmapUV2: { atlasPx: u.px, islands: u.islands, texelsPerMetre: u.texelsPerMetre, uvCoverage: u.uvCoverage, minPadPx: u.minPadPx, borderPx: u.borderPx, overlapTexels: u.overlapTexels, sharedTexelFaces: u.borrowingFaces, signedVolume_ft3: u.signedVolume_ft3, pass: u.pass },
    };
    if (tris[2] / tris[0] > 0.08) e.lodNote = `lod2 is ${((100 * tris[2]) / tris[0]).toFixed(0)} % of lod0 (${tris[2]} of ${tris[0]}): lod0 is already under 1000 triangles and lod2 is the closed box silhouette; going lower would open the solid.`;
    entries.push(e);
    console.log(`${id}: tris ${tris.join('/')}, ${statSync(outOf(id)).size} bytes, materials ${mats.length}`);
  }
  const manPath = join(root, 'assets/manifest.json');
  const man = JSON.parse(readFileSync(manPath, 'utf8'));
  const keep = (man.assets as { id: string }[]).filter((a) => !entries.some((e) => e.id === a.id));
  man.assets = [...keep, ...entries].sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id));
  writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
  console.log(`manifest: ${man.assets.length} assets (${entries.length} background)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
