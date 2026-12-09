// Fails (exit 1) if any operation id of the magneto parameter tables or scenarios has no entry in
// world/layout/anim_map.json, or if a mapping names a clip, tool or part that does not exist.
//
//   node world/tools/check_anim_map.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), "utf8"));

const map = read("world/layout/anim_map.json");
const clips = read(map.clipCatalogue).clips;
const assets = new Set(read("assets/manifest.json").assets.map((a) => a.id));
const errors = [];

const ids = new Map(); // op id -> where found
const add = (id, where) => { if (!ids.has(id)) ids.set(id, where); };
for (const f of fs.readdirSync(path.join(REPO, "sim", "params")).filter((f) => /^magneto_.*\.json$/.test(f))) {
  for (const o of read(`sim/params/${f}`).operations || []) add(o.op_id, `sim/params/${f}`);
}
for (const f of fs.readdirSync(path.join(REPO, "sim", "scenarios")).filter((f) => /^magneto_.*\.json$/.test(f))) {
  const sc = read(`sim/scenarios/${f}`);
  for (const st of sc.stations || []) for (const op of st.ops || []) add(op, `sim/scenarios/${f}`);
  for (const t of sc.transport || []) if (t.push) add(`${t.id}.push`, `sim/scenarios/${f} (push)`);
}

for (const [id, where] of ids) if (!map.ops[id]) errors.push(`unmapped operation ${id} (${where})`);

function checkEntry(id, m) {
  if (!clips[m.clip]) errors.push(`${id}: clip ${m.clip} not in ${map.clipCatalogue}`);
  else if (clips[m.clip].set !== m.set) errors.push(`${id}: clip ${m.clip} belongs to set ${clips[m.clip].set}, not ${m.set}`);
  for (const k of ["tool", "prop", "secondaryTool"]) {
    const a = m[k];
    if (a && a !== "unit" && !assets.has(a)) errors.push(`${id}: ${k} ${a} not in assets/manifest.json`);
  }
  if (m.hand && !["right", "left", "both"].includes(m.hand)) errors.push(`${id}: bad hand ${m.hand}`);
}
for (const [id, m] of Object.entries(map.ops)) {
  checkEntry(id, m);
  for (const s of m.segments || []) checkEntry(`${id}/${s.op}`, s);
  if (m.segments) {
    const w = m.segments.reduce((a, s) => a + s.weight, 0);
    if (Math.abs(w - 1) > 0.01) errors.push(`${id}: segment weights sum to ${w}`);
  }
  if (!ids.has(id)) console.log(`note: ${id} is mapped but no longer in sim/params or sim/scenarios`);
}
for (const [state, clip] of Object.entries(map.stateClips)) {
  if (clip && !clip.includes("<") && !clip.startsWith("by ") && !clips[clip]) errors.push(`stateClips.${state}: ${clip} missing`);
}
for (const line of Object.keys(map.lines)) if (!clips[`wait.${line}`] || !clips[`work.generic.${line}`]) errors.push(`wait/work.generic clip missing for ${line}`);

if (errors.length) {
  console.error(`anim_map check FAILED (${errors.length}):\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log(`anim_map check OK: ${ids.size} operation ids mapped, ${Object.keys(clips).length} clips in the catalogue`);
