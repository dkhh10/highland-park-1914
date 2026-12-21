// crowd r37, reused in r38 (D142 who-check): main against branch, per view. A who fault: a man drawn in one and not the other, moved
// (> 1 mm), turned (> 1e-4 rad) or drawn with another body. Clip changes are listed (by design, D205).
//   node whocheck.mjs <main dir> <branch dir> <out.txt>     (dirs of tools/who.ts <name>.who.json files)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [A, B, out] = process.argv.slice(2);
const lines = [];
let faults = 0, clips = 0;
for (const f of readdirSync(A).filter((x) => x.endsWith('.who.json')).sort()) {
  const a = JSON.parse(readFileSync(join(A, f), 'utf8')).men, b = JSON.parse(readFileSync(join(B, f), 'utf8')).men;
  const mb = new Map(b.map((m) => [m.id, m])), ma = new Map(a.map((m) => [m.id, m]));
  const fl = [], cl = [];
  for (const m of a) {
    const n = mb.get(m.id);
    if (!n) { fl.push(`${m.id}: drawn on main only`); continue; }
    const d = Math.hypot(...m.pos.map((v, i) => v - n.pos[i]));
    if (d > 0.001) fl.push(`${m.id}: moved ${d.toFixed(4)} m`);
    if (Math.abs(m.yaw - n.yaw) > 1e-4) fl.push(`${m.id}: turned ${(m.yaw - n.yaw).toFixed(4)} rad`);
    if (m.body !== n.body) fl.push(`${m.id}: body ${m.body} -> ${n.body}`);
    if (m.clip !== n.clip) cl.push(`   ${m.id} (${m.body}${m.near ? ', near' : ''}): ${m.clip} -> ${n.clip}`);
  }
  for (const m of b) if (!ma.has(m.id)) fl.push(`${m.id}: drawn on branch only`);
  faults += fl.length; clips += cl.length;
  lines.push(`== ${f}: ${a.length} men main, ${b.length} branch; ${fl.length} who faults; ${cl.length} clip changes`);
  for (const x of fl) lines.push(`   FAULT ${x}`);
  lines.push(...cl);
}
lines.push(`total: ${faults} who faults, ${clips} clip changes (man-views)`);
writeFileSync(out, lines.join('\n') + '\n');
console.log(lines.filter((l) => l.startsWith('==') || l.startsWith('total')).join('\n'));
