// Scratch (machinery pass 28): every pulley, shaft and belt instance (env layout, env as drawn, dressing,
// background layer) with its transform, on main (code and files extracted from main) and on the branch.
//   npx tsx build/pass28/shafting_dump.ts  -> build/pass28/shafting_{main,branch}.json and a diff summary
import { readFileSync, writeFileSync } from 'node:fs';
import * as M from './mainsrc/instances';
import * as MD from './mainsrc/dressing';
import * as ML from './mainsrc/layout';
import * as B from '../../world/src/instances';
import * as BD from '../../world/src/dressing';
import * as BL from '../../world/src/layout';
const J = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const RE = /^mach\.shafting\.|^mach\.bg\.(belt|shaft|duct|pipe_6in)/;
const key = (i: any) => `X ${i.X} Y ${i.Y} Z ${i.Z ?? 0} rotZ ${i.rotZ} sx ${i.sx ?? 1} sy ${i.sy ?? 1} sz ${i.sz ?? 1}${i.state ? ' state ' + i.state : ''}`;
function dump(I: any, D: any, L: any, bgFile: string, dressFile: string, drawn: (id: string, i: any) => boolean, dDrawn: (id: string, i: any) => boolean) {
  const plant = L.loadPlant(J('world/layout/plant.json'));
  const env = I.expandEnvInstances(plant);
  const out: Record<string, string> = {};
  for (const [id, l] of Object.entries(env.assets) as [string, any[]][]) if (RE.test(id)) l.forEach((i, k) => { out[`env.layout ${id}[${k}]`] = key(i); if (drawn(id, i)) out[`env.drawn ${id}[${k}]`] = key(i); });
  const ds = D.expandDressing(plant, J(dressFile));
  for (const [tag, m] of Object.entries(ds.byState) as [string, any][]) for (const [id, l] of Object.entries(m) as [string, any[]][]) if (RE.test(id)) l.forEach((i, k) => { out[`dress.${tag} ${id}[${k}]`] = key(i); if (dDrawn(id, i)) out[`drawn.dress.${tag} ${id}[${k}]`] = key(i); });
  for (const p of J(bgFile).placements) if (RE.test(p.asset)) out[`bg ${p.id} ${p.asset}`] = key({ ...p.at, rotZ: p.rotZ });
  return out;
}
const main = dump(M, MD, ML, 'build/pass28/mainsrc/background_se.json', 'build/pass28/mainsrc/dressing_se.json', () => true, () => true);
const branch = dump(B, BD, BL, 'world/layout/background_se.json', 'world/layout/dressing_se.json', (id, i) => !B.isEnvDrawExcluded(id, i), (id, i) => !B.isEnvDrawExcluded(id, i, 'dressing'));
writeFileSync('build/pass28/shafting_main.json', JSON.stringify(main, null, 1));
writeFileSync('build/pass28/shafting_branch.json', JSON.stringify(branch, null, 1));
const keys = new Set([...Object.keys(main), ...Object.keys(branch)]);
const diff = [...keys].filter((k) => main[k] !== branch[k]).map((k) => `${k}: main [${main[k] ?? '-'}] branch [${branch[k] ?? '-'}]`);
const count = (o: Record<string, string>, p: string) => Object.keys(o).filter((k) => k.startsWith(p)).length;
for (const p of ['env.layout', 'env.drawn', 'dress.', 'drawn.dress.', 'bg ']) console.log(`${p.padEnd(11)} main ${count(main, p)} branch ${count(branch, p)}`);
console.log(`differing entries: ${diff.length}`);
for (const d of diff) console.log('  ' + d);
