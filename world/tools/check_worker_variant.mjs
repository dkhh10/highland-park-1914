// Checks world/src/workerVariant.ts against the Python decode() in world/blender/char_style.py
// on 500 worker ids (needs python3 on PATH and Node >= 23 for TypeScript type stripping).
// Crowd r09 (QA round 09 R112, a bald mannequin head): also checks that no decoded man has a bare scalp that
// prints as skin. Over 5000 ids per plant state (pooled, A, B): every look has a cap/hat piece or a hair
// colour, and every bareheaded look's hair differs from his skin by at least 2x in plate tone
// (orthochromatic weights of world/src/photo1914.params.json; the variants' bareHeadHair rule must exist and
// may not ask for less than 2).
//
//   node world/tools/check_worker_variant.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const { decodeWorker, plateTone } = await import(path.join(REPO, "world", "src", "workerVariant.ts"));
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

// bare scalp that prints as skin (R112)
const MIN_RATIO = 2;
const plateW = JSON.parse(fs.readFileSync(path.join(REPO, "world", "src", "photo1914.params.json"), "utf8")).orthochromaticResponse.weights_linearRGB;
const rule = tables.bareHeadHair;
let scalp = 0, bare = 0;
const fails = [];
if (!rule || !(rule.minRatio >= MIN_RATIO) || JSON.stringify(rule.plateWeights) !== JSON.stringify(plateW)) {
  fails.push(`variants bareHeadHair rule missing, below ${MIN_RATIO} or off the photo1914 weights: ${JSON.stringify(rule)}`);
}
const heads = new Set(tables.headwear.map(([h]) => h).filter((h) => h !== "none"));
const many = Array.from({ length: 5000 }, (_, i) => `magneto.${i % 2 ? "A" : "B"}.w${i}`);
// shirt that prints as skin (R003): a visible shirt at least SHIRT_MIN apart from the skin in plate tone
const SHIRT_MIN = 1.8;   // crowd r11: raised from 1.5 to the generator's rule (char_style.SHIRT_SKIN, crowd r10; D061 item 6)
if (!tables.shirtSkin || !(tables.shirtSkin.minRatio >= SHIRT_MIN)) fails.push(`variants shirtSkin rule missing or below ${SHIRT_MIN}: ${JSON.stringify(tables.shirtSkin)}`);
let shirtBad = 0, shirtN = 0;
const outfitShirt = Object.fromEntries(tables.outfits.map((o) => [o.id, o.shirt]));
for (const state of [undefined, "A", "B"]) {
  for (const id of many) {
    const g = decodeWorker(id, tables, state);
    if (outfitShirt[g.outfit] !== "jacket") {
      shirtN++;
      const ts = plateTone(g.colours.skin_head, plateW), tc = plateTone(g.colours.torso_upper, plateW);
      if (Math.max(ts / tc, tc / ts) < SHIRT_MIN) { shirtBad++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): shirt ${g.colours.torso_upper} on skin ${g.colours.skin_head}, plate ratio ${(Math.max(ts / tc, tc / ts)).toFixed(2)}`); }
    }
    const capped = g.pieces.some((p) => heads.has(p));
    if (!capped && !/^#[0-9a-f]{6}$/i.test(g.colours.hair ?? "")) { scalp++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): no headwear and no hair colour`); continue; }
    if (capped) continue;
    bare++;
    const ts = plateTone(g.colours.skin_head, plateW), th = plateTone(g.colours.hair, plateW);
    if (Math.max(ts / th, th / ts) < MIN_RATIO) { scalp++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): bare head, hair ${g.colours.hair} on skin ${g.colours.skin_head}, plate ratio ${(Math.max(ts / th, th / ts)).toFixed(2)}`); }
  }
}
if (fails.length || scalp || shirtBad) { console.error(`bare-scalp / shirt-skin check FAILED: ${scalp} of ${bare} bareheaded looks, ${shirtBad} of ${shirtN} shirts\n  ` + fails.join("\n  ")); process.exit(1); }
console.log(`bare-scalp check OK: ${bare} bareheaded looks of ${many.length * 3}, every hair at least ${MIN_RATIO}x apart from the skin in plate tone`);
console.log(`shirt-skin check OK: ${shirtN} visible shirts, every one at least ${SHIRT_MIN}x apart from the skin in plate tone`);
