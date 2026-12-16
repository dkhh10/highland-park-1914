// Scratch (machinery pass 30): built files of main (e2f80af6) against the branch, by name with the content hash
// stripped: which files differ in size, which exist on one side only. index.html's entry files are the ones the page
// loads before any asset fetch.
//   node build/pass30/distdiff.mjs
import { readdirSync, statSync, readFileSync } from "node:fs";
import { join } from "node:path";
const key = (f) => f.replace(/-[A-Za-z0-9_-]{8}(\.\w+)$/, "$1");
function list(dir) {
  const out = new Map();
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else out.set(key(p.slice(dir.length)), statSync(p).size); } };
  walk(dir);
  return out;
}
const A = list("build/pass30/dist_main"), B = list("build/pass30/dist_branch");
let ta = 0, tb = 0;
for (const v of A.values()) ta += v;
for (const v of B.values()) tb += v;
for (const k of new Set([...A.keys(), ...B.keys()])) if (A.get(k) !== B.get(k)) console.log(`${k}: main ${A.get(k) ?? "-"} branch ${B.get(k) ?? "-"} diff ${(B.get(k) ?? 0) - (A.get(k) ?? 0)}`);
console.log(`files main ${A.size} branch ${B.size}; bytes main ${ta} branch ${tb} diff ${tb - ta}`);
const html = readFileSync("build/pass30/dist_branch/index.html", "utf8");
console.log("branch index.html loads:", [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).join(", "));
