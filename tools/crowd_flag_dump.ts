/**
 * crowd r21 item 5: the skin flag of the shared head part, read back from the PACKED glbs. The runtime flag is
 * fract(16 TEXCOORD_0.x) > 0.625 (world/src/crowd.ts headVary). For every near glb and every primitive: the flag's
 * range on flagged and plain vertices, the margin to the threshold, and the regions of the flagged vertices (only
 * skin_head and eyes may carry it).
 *
 *   npx tsx tools/crowd_flag_dump.ts [--out <json>]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'renders/dev/crowd/r21/flag_dump.json');
const REGIONS: string[] = JSON.parse(readFileSync(join(root, 'assets/char/char.worker.anim.json'), 'utf8')).regions;
const ALLOWED = new Set(['skin_head', 'eyes']);
const T = 0.625;

async function main() {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const rep: Record<string, unknown> = { tool: 'tools/crowd_flag_dump.ts', threshold: T, rule: 'flag = fract(16 * TEXCOORD_0.x) > 0.625' };
  let bad = 0, flaggedTotal = 0, plainMax = 0, flagMin = 1;
  for (const b of ['b1', 'b2', 'b3', 'b4', 'b5']) {
    for (const suf of ['', '.far']) {
      const id = `char.worker.${b}${suf}`;
      const doc = await io.read(join(root, 'assets/char', `${id}.glb`));
      for (const m of doc.getRoot().listMeshes()) m.listPrimitives().forEach((p, k) => {
        const a = p.getAttribute('TEXCOORD_0');
        if (!a) return;
        const e = [0, 0];
        const byReg: Record<string, number> = {};
        let pMax = 0, fMin = 1, nf = 0, outside = 0;
        for (let i = 0; i < a.getCount(); i++) {
          a.getElement(i, e);
          const f = (e[0] * 16) % 1;
          const reg = REGIONS[Math.floor(e[0] * 16)];
          if (f > T) {
            nf++; fMin = Math.min(fMin, f); byReg[reg] = (byReg[reg] ?? 0) + 1;
            if (!ALLOWED.has(reg)) outside++;
          } else pMax = Math.max(pMax, f);
        }
        bad += outside; flaggedTotal += nf; plainMax = Math.max(plainMax, pMax); if (nf) flagMin = Math.min(flagMin, fMin);
        rep[`${id}/${m.getName()}#${k}`] = { vertices: a.getCount(), normalized: a.getNormalized(), componentType: a.getComponentType(),
          flagged: nf, flaggedByRegion: byReg, flaggedOutsideHeadRegions: outside,
          plainFractMax: +pMax.toFixed(5), flaggedFractMin: nf ? +fMin.toFixed(5) : null };
      });
    }
  }
  Object.assign(rep, { flaggedTotal, flaggedOutsideHeadRegions: bad, plainFractMax: plainMax, flaggedFractMin: flagMin });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(rep, null, 1) + '\n');
  console.log(`flag dump: ${flaggedTotal} flagged vertices, ${bad} outside skin_head/eyes; plain vertices fract(16x) at most ${plainMax.toFixed(4)}, flagged at least ${flagMin.toFixed(4)} (threshold ${T}) (${out})`);
  process.exit(bad ? 1 : 0);
}
main();
