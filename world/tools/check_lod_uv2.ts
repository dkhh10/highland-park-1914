/** Lower-LOD lightmap UV against lod0 for every shipped asset with a TEXCOORD_1 (manifest
 * lightmapUV2), see world/tools/lod_uv2.ts. Prints one line per asset and LOD; exit 1 if any LOD
 * fails the gate (gateFailures: degenerate lightmap UV where lod0 has texels of its own, by group
 * share and triangle size). --strict fails on any such triangle and on any sample point whose UV
 * lies more than TOL_TEXELS from lod0's (a diagnostic: coarse LODs over several lod0 parts fail it).
 *   npx tsx world/tools/check_lod_uv2.ts [--all] [--strict] [--json out.json] [assetId ...] */
import { readFileSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { auditLods, gateFailures, lodNodes, nodeTris, type LodAudit, type Tri } from './lod_uv2';

const args = process.argv.slice(2);
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const showAll = args.includes('--all');
const strict = args.includes('--strict');
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--json');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const manifest: { assets: { id: string; file: string; lightmapUV2?: { atlasPx: number; texelsPerMetre: number } }[] } =
  JSON.parse(readFileSync('assets/manifest.json', 'utf8'));
const report: Record<string, LodAudit[]> = {};
let failed = 0;
for (const a of manifest.assets) {
  if (!a.lightmapUV2 || (only.length && !only.includes(a.id))) continue;
  const doc = await io.read(a.file);
  const lods = new Map<number, Tri[]>();
  for (const [k, n] of lodNodes(doc)) lods.set(k, nodeTris(n));
  const res = auditLods(lods, a.lightmapUV2.atlasPx, a.lightmapUV2.texelsPerMetre);
  report[a.id] = res;
  for (const r of res) {
    const gate = gateFailures(r);
    const fail = gate.length > 0 || (strict && (r.degenerateOwn > 0 || r.mismatches > 0));
    if (fail) failed++;
    if (!showAll && !r.mismatches && !r.degenerateTris) continue;
    console.log(`${fail ? 'FAIL' : 'ok  '} ${a.id} lod${r.lod}: real ${r.realTris} tris ${r.realArea_m2.toFixed(2)} m2; degenerate ${r.degenerateTris} tris ${r.degenerateArea_m2.toFixed(2)} m2, of which where lod0 has texels ${r.degenerateOwn} tris ${r.degenerateOwnArea_m2.toFixed(2)} m2, worst group ${(100 * r.worstGroupFraction).toFixed(1)} % ${r.worstGroup}; mismatch ${r.mismatches} tris ${r.mismatchArea_m2.toFixed(2)} m2; samples ${r.samples}, unmatched ${r.unmatched}; worst ${Number.isFinite(r.worstTexels) ? r.worstTexels.toFixed(2) : 'degenerate'} texels`);
    for (const g of gate) console.log('   gate: ' + g);
    for (const e of r.examples) console.log('      ' + e);
  }
}
console.log(`${Object.keys(report).length} assets checked; ${failed} asset LODs fail`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, (_k, v) => (v === Infinity ? 'degenerate' : v), 1));
process.exit(failed ? 1 : 0);
