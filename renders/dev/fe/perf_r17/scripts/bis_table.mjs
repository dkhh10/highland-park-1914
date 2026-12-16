// Bisect table: one row per probe (WebGL2 medium, cold load, cool start), plus the earlier gl probe loads.
import { readFileSync, readdirSync } from "node:fs";
const R = "/Users/dk/Projects/First Ford Factory 3D/.claude/worktrees/agent-a53109bae242815f0/build/perf_r17/results";
const files = readdirSync(R).filter((f) => /^(bis|gl)\d+_\w+\.json$/.test(f)).sort((a, b) => (a[0] === b[0] ? +a.match(/\d+/)[0] - +b.match(/\d+/)[0] : a < b ? 1 : -1));
const rows = [];
for (const f of files) {
  const j = JSON.parse(readFileSync(`${R}/${f}`, "utf8"));
  for (const l of j.loads) {
    const t = l.tour; const sk = l.syncByKindInTour ?? {};
    const lf = l.longFrames; const rb = lf.filter((r) => r.syncMs > 5);
    rows.push({ probe: f.replace(".json", ""), load: l.load, build: f.match(/_(\w+)\.json/)[1], over25: t.over25, low1: t.low1Fps, max: t.maxMs, syncMs: t.syncMs, links: t.links, firstUse: t.firstUse, uploads: t.uploads, texFirst: t.texFirst,
      longSyncMedian: rb.length ? rb.map((r) => r.syncMs).sort((a, b) => a - b)[rb.length >> 1] : null, kinds: Object.entries(sk).map(([k, v]) => `${k} ${v.n}x ${v.ms.toFixed(0)}ms max ${v.max.toFixed(1)}`).join("; ") });
  }
}
for (const r of rows) console.log([r.probe.padEnd(9), "L" + r.load, r.build.padEnd(3), ">25", String(r.over25).padStart(3), "low1", String(r.low1).padStart(6), "max", String(r.max).padStart(6), "syncMs", String(r.syncMs).padStart(6), "longSyncMed", r.longSyncMedian, "| events", r.links, r.firstUse, r.uploads, r.texFirst, "|", r.kinds].join(" "));
const agg = {};
for (const r of rows) if (r.load === 1 || r.probe.startsWith("bis")) (agg[r.build] ??= []).push(r.syncMs);
console.log("\nsyncMs per build (cold loads):", Object.entries(agg).map(([b, v]) => `${b}: ${v.join(", ")}`).join(" | "));
