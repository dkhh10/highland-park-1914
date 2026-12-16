/** Lightmap texels shared by faces of different facing, for every shipped asset with a TEXCOORD_1
 * (manifest lightmapUV2), borrowers included; see world/tools/uv2_facing.ts. One line per asset
 * and LOD with a finding (all with --all); exit 1 if any lod0 texel is shared by triangles whose
 * normals differ by more than FACING_DEG. Lower-LOD triangles that read a lod0 texel of another
 * facing are printed as 'note' and fail only with --lods (build_env.lightmap_transfer maps a coarse
 * LOD face over several lod0 facets, e.g. a 4-sided lod2 pipe over a 12-sided lod0 one; that is a
 * separate, older fault class from the borrowing one of D169).
 * Floor faces of env.bldg.shop_se.shell (planar floor atlas, build_env.is_floor_face) are left out.
 * --strict also fails on full-density slivers reading a neighbour's texel across a fold.
 *   npx tsx world/tools/check_uv2_facing.ts [--all] [--strict] [--json out.json] [assetId ...] */
import { readFileSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { lodNodes, nodeTris, type Tri } from './lod_uv2';
import { auditFacing, FACING_DEG, type FacingAudit } from './uv2_facing';

const args = process.argv.slice(2);
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const showAll = args.includes('--all');
const strict = args.includes('--strict');
const gateLods = args.includes('--lods');
// = build_env.py FLOOR_MATS; only the shop shell's floor uses a separate (planar) atlas
const FLOOR_MATS = new Set(['mat.env.wood_block', 'mat.env.wood_plank', 'mat.env.concrete']);
const FLOOR_ATLAS_ASSETS = new Set(['env.bldg.shop_se.shell']);
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const manifest: { assets: { id: string; file: string; lightmapUV2?: { atlasPx: number; texelsPerMetre: number; sharedTexelFaces?: number } }[] } =
  JSON.parse(readFileSync('assets/manifest.json', 'utf8'));
const report: Record<string, { atlasPx: number; borrowingFaces: number | null; lods: FacingAudit[] }> = {};
let failed = 0, assets = 0;
for (const a of manifest.assets) {
  if (!a.lightmapUV2 || (only.length && !only.includes(a.id))) continue;
  assets++;
  const doc = await io.read(a.file);
  const lods = new Map<number, Tri[]>();
  for (const [k, n] of lodNodes(doc)) lods.set(k, nodeTris(n));
  if (!lods.size) {
    // single-node assets (no _lodN name): the whole mesh is lod0
    const tris: Tri[] = [];
    for (const n of doc.getRoot().listNodes()) if (n.getMesh()) tris.push(...nodeTris(n));
    lods.set(0, tris);
  }
  if (FLOOR_ATLAS_ASSETS.has(a.id)) {
    const t0 = lods.get(0) ?? [];
    // glTF is Y up: floor = floor material, facing up, at floor level
    lods.set(0, t0.filter((t) => !(FLOOR_MATS.has(t.mat) && t.n[1] > 0.99 && t.p.every((q) => Math.abs(q[1]) < 0.01))));
  }
  const res = auditFacing(lods, a.lightmapUV2.atlasPx, a.lightmapUV2.texelsPerMetre, strict);
  report[a.id] = { atlasPx: a.lightmapUV2.atlasPx, borrowingFaces: a.lightmapUV2.sharedTexelFaces ?? null, lods: res };
  for (const r of res) {
    const fail = r.sharedTexels > 0 && (r.lod === 0 || gateLods);
    if (fail) failed++;
    if (!showAll && !r.sharedTexels) continue;
    console.log(`${fail ? 'FAIL' : r.sharedTexels ? 'note' : 'ok  '} ${a.id} lod${r.lod}: ${r.tris} tris, ${r.texelsClaimed} texels claimed at ${a.lightmapUV2.atlasPx} px, ${r.sharedTexels} shared across facings (> ${FACING_DEG} deg) by ${r.trisInvolved} tris; ${r.sliverTexels} sliver-only (not gated); borrowing faces (manifest) ${a.lightmapUV2.sharedTexelFaces ?? '?'}`);
    for (const e of r.examples) console.log('      ' + e);
  }
}
console.log(`${assets} assets checked; ${failed} asset LODs share texels across facings`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
process.exit(failed ? 1 : 0);
