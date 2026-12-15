// Scratch (machinery pass 29): every env, dressing, background and magneto-layout instance within R ft (plan) of a point.
//   npx tsx build/pass29/near.ts X Y R
import { readFileSync } from 'node:fs';
import * as I from '../../world/src/instances';
import * as D from '../../world/src/dressing';
import * as L from '../../world/src/layout';
const J = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const [X, Y, R] = process.argv.slice(2).map(Number);
const plant = L.loadPlant(J('world/layout/plant.json'));
const env = I.expandEnvInstances(plant);
const near = (i: any) => Math.hypot(i.X - X, i.Y - Y) <= R;
const out: string[] = [];
const fmt = (i: any) => `(${(+i.X).toFixed(3)}, ${(+i.Y).toFixed(3)}, Z ${(+(i.Z ?? 0)).toFixed(2)}) rotZ ${i.rotZ ?? 0} d ${Math.hypot(i.X - X, i.Y - Y).toFixed(2)}`;
for (const [id, l] of Object.entries(env.assets) as [string, any[]][]) for (const i of l) if (near(i)) out.push(`env ${id} ${fmt(i)}${I.isEnvDrawExcluded(id, i) ? ' (not drawn)' : ''}`);
const ds = D.expandDressing(plant, J('world/layout/dressing_se.json'));
for (const [tag, m] of Object.entries(ds.byState) as [string, any][]) for (const [id, l] of Object.entries(m) as [string, any[]][]) for (const i of l) if (near(i)) out.push(`dress.${tag} ${id} ${fmt(i)}`);
for (const p of J('world/layout/background_se.json').placements) if (near(p.at)) out.push(`bg ${p.id} ${p.asset} ${fmt({ ...p.at, rotZ: p.rotZ })}`);
for (const f of ['magneto_A', 'magneto_B', 'magneto_B_early']) {
  const j = J(`world/layout/${f}.json`);
  const walk = (o: any, path: string) => { if (o && typeof o === 'object') { if (typeof o.X === 'number' && typeof o.Y === 'number' && near(o)) out.push(`${f}${path} ${fmt(o)} ${o.asset ?? ''}`); for (const k in o) walk(o[k], `${path}.${k}`); } };
  walk(j, '');
}
console.log(out.join('\n'));
