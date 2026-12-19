// fe-crowd: paired per-round deltas of D171 uncapped runs (uncapped_abc.sh result dirs): for each round r and build X,
// X - M of the run median and run mean frame interval, then the mean over rounds; per dir and the mean of the dirs.
// Usage: node paired.mjs <base=M> <dir> [dir ...]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const [base, ...dirs] = process.argv.slice(2);
const all = {};
for (const d of dirs) {
  const runs = {};
  for (const f of readdirSync(d)) {
    const m = f.match(/^a(\d+)_(\w+)\.json$/);
    if (!m) continue;
    const j = JSON.parse(readFileSync(join(d, f), 'utf8'));
    (runs[m[2]] ??= {})[m[1]] = { med: j.medianMs, mean: j.meanMs };
  }
  console.log(d.split('/').pop());
  for (const x of Object.keys(runs).filter((k) => k !== base)) {
    const rs = Object.keys(runs[base]).sort();
    const dm = rs.map((r) => +(runs[x][r].med - runs[base][r].med).toFixed(3));
    const dn = rs.map((r) => +(runs[x][r].mean - runs[base][r].mean).toFixed(3));
    const avg = (a) => +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(3);
    console.log(`  ${x} - ${base}: run medians ${JSON.stringify(dm)} mean ${avg(dm)} | run means ${JSON.stringify(dn)} mean ${avg(dn)}`);
    (all[x] ??= []).push({ med: avg(dm), mean: avg(dn) });
  }
}
for (const [x, v] of Object.entries(all)) console.log(`mean of dirs ${x} - ${base}: medians ${(v.reduce((s, a) => s + a.med, 0) / v.length).toFixed(3)} ms, means ${(v.reduce((s, a) => s + a.mean, 0) / v.length).toFixed(3)} ms`);
