// Scratch (machinery pass 29): bytes before the first view from check:perf's request list (requestListAtBuilt), main
// against branch, per tier; URLs that differ; where the new assets appear.
import { readFileSync } from "node:fs";
const m = JSON.parse(readFileSync("build/pass29/perf_main.json", "utf8")), b = JSON.parse(readFileSync("build/pass29/perf_branch.json", "utf8"));
const key = (u) => u.replace(/-[A-Za-z0-9_-]{8}(\.\w+)$/, "$1");
for (const t of Object.keys(m.loadByTier)) {
  const A = m.loadByTier[t], B = b.loadByTier[t];
  const sum = (l) => l.reduce((s, x) => s + x.bytes, 0);
  console.log(`${t}: atBuilt main ${A.transferredBytesAtBuilt} (${A.requestsAtBuilt} req, list ${sum(A.requestListAtBuilt)}) branch ${B.transferredBytesAtBuilt} (${B.requestsAtBuilt} req, list ${sum(B.requestListAtBuilt)}) diff ${B.transferredBytesAtBuilt - A.transferredBytesAtBuilt}; complete main ${A.transferredBytesAtComplete} branch ${B.transferredBytesAtComplete}`);
  const ma = new Map(), mb = new Map();
  for (const x of A.requestListAtBuilt) ma.set(key(x.url), (ma.get(key(x.url)) ?? 0) + x.bytes);
  for (const x of B.requestListAtBuilt) mb.set(key(x.url), (mb.get(key(x.url)) ?? 0) + x.bytes);
  for (const k of new Set([...ma.keys(), ...mb.keys()])) if (ma.get(k) !== mb.get(k)) console.log(`   ${k}: main ${ma.get(k) ?? "-"} branch ${mb.get(k) ?? "-"}`);
  console.log(`   new assets in the list at built: ${B.requestListAtBuilt.filter((x) => /pipe_r112_(drop|cap)/.test(x.url)).map((x) => x.url).join(", ") || "none"}`);
}
