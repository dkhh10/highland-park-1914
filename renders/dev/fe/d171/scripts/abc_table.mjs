// D171 D: table for a results folder of uncapped_abc.sh.  node abc_table.mjs <resDir> NAME [NAME ...]
// Per run: build, median / mean / p99 frame ms, frames, backend, machine at start and end of the reading.
// Per build: median of the per-run median frame ms, the per-run medians, the median of the per-run MEAN frame ms
// (perf_r17.md table 5, the 15.9 ms that D171's 13.5 ms limit was set against, is a mean) and of the mean of frames under 40 ms,
// and R110 draw calls and triangles per frame (all passes; camera pass) from the frozen render's sidecar.
// Writes <resDir>/summary.json as well. Exits 1 if a build has fewer than 3 runs or no R110 sidecar.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [dir, ...names] = process.argv.slice(2);
const med = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? +(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2).toFixed(2) : null; };
const m = (o) => (o ? `therm ${o.therm} free ${o.freeMB} MB swap ${o.swapMB} MB load ${o.load1}${o.pmset ? ` pmset [${o.pmset}]` : ''}` : '-');
const runs = readdirSync(dir).filter((f) => /^a\d+_\w+\.json$/.test(f)).map((f) => { const [, r, b] = f.match(/^a(\d+)_(\w+)\.json$/); return { r: +r, b, j: JSON.parse(readFileSync(join(dir, f), 'utf8')) }; }).sort((x, y) => x.r - y.r || names.indexOf(x.b) - names.indexOf(y.b));
console.log('\nPer run (uncapped, high, WebGPU, 2560x1440):');
console.log('round | build | median ms | mean ms | p99 ms | frames | backend | machine at start of reading | at end');
for (const { r, b, j } of runs) console.log(`${r} | ${b} | ${j.medianMs} | ${j.meanMs} | ${j.p99Ms} | ${j.frames} | ${j.backend} | ${m(j.start)} | ${m(j.end)}`);
const summary = {};
let bad = 0;
console.log('\nPer build:');
console.log('build | runs | median of run medians, ms | run medians, ms | median of run means, ms | run means, ms | median of run means <40 ms | R110 draw calls | R110 triangles | R110 camera pass draws / triangles');
for (const b of names) {
  const rs = runs.filter((x) => x.b === b);
  const meds = rs.map((x) => x.j.medianMs);
  const means = rs.map((x) => x.j.meanMs);
  const u40 = rs.map((x) => x.j.meanUnder40Ms);
  const sc = join(dir, `r110_${b}`, 'R110_B_t1800_photo1914.json');
  const s = existsSync(sc) ? JSON.parse(readFileSync(sc, 'utf8')) : null;
  if (rs.length < 3 || !s) bad = 1;
  summary[b] = { runs: rs.length, medianOfRunMediansMs: med(meds), runMediansMs: meds, medianOfRunMeansMs: med(means), runMeansMs: means, medianOfRunMeansUnder40Ms: med(u40), r110: s ? { drawCalls: s.renderer?.drawCalls, triangles: s.renderer?.triangles, cameraPass: s.cameraPass, backend: s.renderer?.backend, commit: s.commit } : null };
  console.log(`${b} | ${rs.length} | ${med(meds)} | ${meds.join(', ')} | ${med(means)} | ${means.join(', ')} | ${med(u40)} | ${s?.renderer?.drawCalls ?? '-'} | ${s?.renderer?.triangles ?? '-'} | ${s ? `${s.cameraPass?.drawCalls} / ${s.cameraPass?.triangles}` : '-'}`);
}
writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log('\nD171 limit: high-tier uncapped frame at or under 13.5 ms on a quiet machine (thermal 0, nothing else running).');
console.log('The 15.9 ms it was set against (perf_r17.md table 5) is a MEAN of frame intervals; compare means with it, medians with each other.');
process.exit(bad);
