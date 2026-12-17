// Light pass 35b: indices of env instances of one asset within R metres (horizontal) of a world point.
// npx tsx inst_near.ts <assetId> <x> <z> <R>
import { readFileSync } from 'node:fs';
import { expandEnvInstances } from '../../../../../world/src/instances';
const [aid, xs, zs, rs] = process.argv.slice(2);
const plant = JSON.parse(readFileSync('world/layout/plant.json', 'utf8'));
const e = expandEnvInstances(plant) as any;
const list = e.assets[aid];
const out: number[] = [];
list.forEach((m: any, i: number) => {
  const p = [m.X * 0.3048, 0, -m.Y * 0.3048];
  if (i === 0) console.error(JSON.stringify(m).slice(0, 300));
  if (p && Math.hypot(p[0] - +xs, p[2] - +zs) < +rs) out.push(i);
});
console.log(JSON.stringify(out));
