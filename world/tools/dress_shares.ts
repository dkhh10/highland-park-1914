// crowd r32 (d): outfit distribution over every man of the magneto shop per plant state: the magneto line's simulated
// workers at t (seed 1, as the scored renders) plus the background men of that state. Categories as the plate counts of
// docs/research/flash_practice_r18.md section 3 (W1, W1b).
// crowd r36 (D203): also apron kind and printed tone (light / mid / dark of the APRON palette), moustache, skin tone, and
// rolled sleeves among the shirt-sleeved men (no jacket); "pop" repeats the shares over 20,000 synthetic ids per state.
//   npx tsx world/tools/dress_shares.ts [variants.json] [--t 1800]
import { readFileSync } from "node:fs";
import { loadScenarioFiles } from "../../sim/node/files";
import { createSim } from "../../sim/src/index";
import { decodeWorker, type VariantTables } from "../src/workerVariant";

const vpath = process.argv.slice(2).find((a) => a.endsWith(".json")) ?? "assets/char/char.worker.variants.json";
const ti = process.argv.indexOf("--t");
const tS = ti > 0 ? Number(process.argv[ti + 1]) : 1800;
const V = JSON.parse(readFileSync(vpath, "utf8")) as VariantTables;
const bg = JSON.parse(readFileSync("world/layout/background_se.json", "utf8")) as { men: { id: string; state: string }[] };
// outfit -> plate categories (an outfit may count in more than one)
const CAT: Record<string, string[]> = {
  shirt_braces: ["shirtSleeves"],
  shirt_apron: ["shirtSleeves", "apronLong"],
  stripe_bib_apron: ["shirtSleeves", "apronLong"],
  stripe_rolled: ["shirtSleeves", "apronLong"],
  overalls: ["other"],
  waistcoat_rolled: ["waistcoat"],
  waistcoat_apron: ["waistcoat"],
  jacket: ["darkTop"],
  jacket_apron: ["darkTop"],
  jacket_apron_long: ["darkTop", "apronLong"], // crowd r38 (the census mix: world/tools/costume_shares.ts)
  coat_light: ["other"],
};
const APRON_TONE: Record<string, string> = { "#bab4a6": "light", "#b0a895": "light", "#c9c6bc": "light", "#a0987f": "mid", "#8a826f": "mid", "#3e3630": "dark" };
const SKIN = (V.palettes.skin as [string, number][]).map(([c]) => c);
function more(ids: string[], st: string) {
  const n = ids.length;
  const c: Record<string, number> = {};
  const inc = (k: string) => { c[k] = (c[k] ?? 0) + 1; };
  let shirtSleeved = 0, rolled = 0, longN = 0;
  for (const id of ids) {
    const l = decodeWorker(id, V, st);
    if (l.moustache) inc("moustache");
    inc(`skin${SKIN.indexOf(l.colours.skin_head) + 1}`);
    if (l.pieces.includes("apron_long") || l.pieces.includes("apron_long_coat")) { inc("apronLong"); longN++; inc(`apronLong.${APRON_TONE[l.colours.apron] ?? "?"}`); }
    if (l.pieces.includes("apron_half")) inc("apronWaist");
    if (!["jacket", "jacket_apron"].includes(l.outfit)) { shirtSleeved++; if (l.colours.forearm_lower === l.colours.skin_head) rolled++; }
  }
  const sh: Record<string, number> = {};
  for (const [k, v] of Object.entries(c)) sh[k] = +(k.startsWith("apronLong.") ? v / Math.max(1, longN) : v / n).toFixed(3);
  return { n, shares: sh, rolledOfShirtSleeved: +(rolled / Math.max(1, shirtSleeved)).toFixed(3) };
}
const out: Record<string, unknown> = {};
for (const st of ["A", "B"]) {
  const f = loadScenarioFiles(`magneto_${st}`);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  const sim = createSim(f.scenario, f.tables, { seed: 1 });
  sim.step(tS * 1000);
  const simIds = sim.view().workers.map((w) => w.id);
  const bgIds = bg.men.filter((m) => m.state.includes(st)).map((m) => m.id);
  const ids = [...simIds, ...bgIds];
  const outfits: Record<string, number> = {};
  const cats: Record<string, number> = { shirtSleeves: 0, apronLong: 0, darkTop: 0, waistcoat: 0, other: 0 };
  const heads: Record<string, number> = {};
  for (const id of ids) {
    const l = decodeWorker(id, V, st);
    outfits[l.outfit] = (outfits[l.outfit] ?? 0) + 1;
    for (const c of CAT[l.outfit] ?? []) cats[c]++;
    heads[l.headwear] = (heads[l.headwear] ?? 0) + 1;
  }
  const n = ids.length;
  const pct = (x: number) => +(100 * x / n).toFixed(1);
  out[st] = { men: n, sim: simIds.length, background: bgIds.length, categoriesPct: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, pct(v)])), categories: cats, outfits, headwear: heads, more: more(ids, st) };
  out[`${st}.pop`] = more(Array.from({ length: 20000 }, (_, i) => `pop.${st}.w${i}`), st);
}
console.log(JSON.stringify(out, null, 1));
