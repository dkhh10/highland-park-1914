// Checks world/src/workerVariant.ts against the Python decode() in world/blender/char_style.py
// on 500 worker ids (needs python3 on PATH and Node >= 23 for TypeScript type stripping).
//
//   node world/tools/check_worker_variant.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const { decodeWorker } = await import(path.join(REPO, "world", "src", "workerVariant.ts"));
const tables = JSON.parse(fs.readFileSync(path.join(REPO, "assets", "char", "char.worker.variants.json"), "utf8"));
const ids = Array.from({ length: 500 }, (_, i) => (i % 3 ? `magneto.A.w${i}` : `worker-${i}-é`));
let bad = 0;
// crowd r07: no state (pooled weights) and each plant state (per-state outfit and headwear weights)
for (const state of [undefined, "A", "B"]) {
  const py = execFileSync("python3", ["-c",
    "import sys, json; sys.path.insert(0, sys.argv[1]); import char_style as cs; " +
    "st = json.loads(sys.argv[3]); print(json.dumps([cs.decode(i, st) for i in json.loads(sys.argv[2])]))",
    path.join(REPO, "world", "blender"), JSON.stringify(ids), JSON.stringify(state ?? null)], { encoding: "utf8", maxBuffer: 1 << 26 });
  const want = JSON.parse(py);
  want.forEach((w, k) => {
    const g = decodeWorker(ids[k], tables, state);
    for (const f of ["body", "outfit", "headwear", "moustache"]) if (g[f] !== w[f]) bad++;
    if (JSON.stringify(g.pieces) !== JSON.stringify(w.pieces) || JSON.stringify(g.colours) !== JSON.stringify(w.colours)) bad++;
  });
}
if (bad) { console.error(`workerVariant parity FAILED: ${bad} mismatches`); process.exit(1); }
console.log(`workerVariant parity OK on ${ids.length} ids x (pooled, A, B)`);
