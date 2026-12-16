// Light pass 33: who.ts records by id and render sidecar state hashes, main against branch; draw
// calls and triangles from the sidecars where they carry them.
//   node build/p33/who_sidecars.mjs <mainOut> <branchOut> <out.json>
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
const [M, B, OUT] = process.argv.slice(2);
const res = { who: {}, sidecars: {} };
const whoDir = (r) => join(r, "rtb", "who");
if (existsSync(whoDir(M))) {
  for (const f of readdirSync(whoDir(M)).filter((x) => x.endsWith(".json"))) {
    const a = JSON.parse(readFileSync(join(whoDir(M), f), "utf8"));
    const bf = join(whoDir(B), f);
    if (!existsSync(bf)) { res.who[f] = "missing on branch"; continue; }
    const b = JSON.parse(readFileSync(bf, "utf8"));
    const list = (x) => x.men ?? x.records ?? x.workers ?? x;
    const la = list(a), lb = list(b);
    const byId = (l) => new Map((Array.isArray(l) ? l : []).map((r) => [r.id ?? r.workerId ?? JSON.stringify(r), JSON.stringify(r)]));
    const ma = byId(la), mb = byId(lb);
    const differ = [...ma.keys()].filter((k) => mb.has(k) && ma.get(k) !== mb.get(k));
    res.who[f] = { men: ma.size, identical: [...ma.keys()].filter((k) => mb.get(k) === ma.get(k)).length, differ, onlyMain: [...ma.keys()].filter((k) => !mb.has(k)), onlyBranch: [...mb.keys()].filter((k) => !ma.has(k)) };
  }
}
const walk = (root, rel = "") => {
  const out = [];
  const d = join(root, rel);
  if (!existsSync(d)) return out;
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) out.push(...walk(root, join(rel, f)));
    else if (f.endsWith(".json") && /_t1800_(photo1914|colour)\.json$/.test(f)) out.push(join(rel, f));
  }
  return out;
};
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, k.split(".").reduce((x, y) => (x == null ? x : x[y]), o)]));
for (const f of walk(join(M, "renders"))) {
  const a = JSON.parse(readFileSync(join(M, "renders", f), "utf8"));
  const bp = join(B, "renders", f);
  if (!existsSync(bp)) { res.sidecars[f] = "missing on branch"; continue; }
  const b = JSON.parse(readFileSync(bp, "utf8"));
  const find = (o, re, path = "") => {
    const hits = {};
    if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) {
      const p = path ? `${path}.${k}` : k;
      if (re.test(k) && (typeof v !== "object" || v === null)) hits[p] = v;
      else Object.assign(hits, find(v, re, p));
    }
    return hits;
  };
  const ha = find(a, /stateHash/i), hb = find(b, /stateHash/i);
  const ca = find(a, /^(calls|triangles|drawCalls)$/i), cb = find(b, /^(calls|triangles|drawCalls)$/i);
  res.sidecars[f] = { stateHash: Object.keys(ha).map((k) => (ha[k] === hb[k] ? `same ${ha[k]}` : `DIFFER ${ha[k]} ${hb[k]}`)).join("; "), main: ca, branch: cb };
}
writeFileSync(OUT, JSON.stringify(res, null, 1));
const bad = Object.values(res.who).filter((w) => typeof w !== "object" || w.differ.length || w.onlyMain.length || w.onlyBranch.length).length;
const badS = Object.values(res.sidecars).filter((s) => typeof s !== "object" || /DIFFER|^$/.test(s.stateHash)).length;
console.log(`who files ${Object.keys(res.who).length}, not identical ${bad}; sidecars ${Object.keys(res.sidecars).length}, hash differs/missing ${badS}`);
