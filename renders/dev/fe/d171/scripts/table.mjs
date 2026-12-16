// D171: tables from a results directory of chain_main.sh. Usage: node table.mjs <resultsDir>
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
const files = readdirSync(dir).filter((f) => /^[abcd]\d+_\w+\.json$/.test(f)).sort((x, y) => x[0].localeCompare(y[0]) || parseInt(x.slice(1)) - parseInt(y.slice(1)));
const m = (o) => (o ? `${o.therm} / ${o.freeMB} / ${o.swapMB} / ${o.load1}${o.chromeGpu !== undefined ? ` / ${o.chromeGpu - 1}` : ''}${o.blender !== undefined ? ` / blender ${o.blender}` : ''}` : '');
for (const f of files) {
  const j = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const [, part, n, build] = f.match(/^([abcd])(\d+)_(\w+)\.json$/);
  if (part === 'a') console.log(`a | ${n} | ${build} | ${j.meanMs} | ${j.meanUnder40Ms} | ${j.medianMs} | ${j.p99Ms} | ${j.frames} | start ${m(j.start)} | end ${m(j.end)}`);
  else if (part === 'b' || part === 'c') {
    const L = j.loads[0];
    const s = L.syncByKindInTour?.getBufferSubData ?? { n: 0, ms: 0, max: 0 };
    console.log(`${part} | ${n} | ${build} | sync ${L.tour.syncMs} ms | getBufferSubData n=${s.n} ms=${s.ms} max=${s.max} | >25ms ${L.tour.over25} | >100ms ${L.tour.over100} | 1% low ${L.tour.low1Fps} | max ${L.tour.maxMs} | frames ${L.tour.frames}`);
  } else if (part === 'd') {
    console.log(`d | ${n} | ${build} | bytes ${j.transferredBytesAtBuilt} | req ${j.requestsAtBuilt} | late in list ${j.lateInListAtBuilt.map((x) => x.url.split('/').pop()).join(',') || '-'} | gate ${j.gateOpenedMs} | ${j.lateResources.map((r) => `${r.file.split('-')[0]}@${r.startMs} ${r.vsGate}`).join('; ')} | bgBake ${j.bgBake?.status} ${JSON.stringify(j.bgBake?.placements)}`);
  }
}
// Machine state lines of the chain log (start/end per probe), if present beside the results.
const log = join(dir, '..', '..', `${process.argv[3] ?? ''}`);
if (process.argv[3] && existsSync(log)) console.log(readFileSync(log, 'utf8'));
