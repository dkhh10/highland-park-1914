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
// crowd r38: + background ids of both departments (bg.man.<group>.<nn>), decoded with their department (the Python
// department_of, the rule of world/src/crowdPosture.ts departmentOf) and once more as chassis-line men
const BG = ["machines", "far_machines", "north_bench", "motor_bench", "far_block_test", "piston_bench"];
const ids = Array.from({ length: 500 }, (_, i) => (i % 5 === 4 ? `bg.man.${BG[i % BG.length]}.${String(i).padStart(2, "0")}` : i % 3 ? `magneto.A.w${i}` : `worker-${i}-é`));
let bad = 0;
// crowd r07: no state (pooled weights) and each plant state (per-state outfit and headwear weights)
for (const [state, chassis] of [[undefined, false], ["A", false], ["B", false], ["B", true]]) {
  const py = execFileSync("python3", ["-c",
    "import sys, json; sys.path.insert(0, sys.argv[1]); import char_style as cs; " +
    "st = json.loads(sys.argv[3]); ch = sys.argv[4] == '1'; " +
    "print(json.dumps([dict(cs.decode(i, st, 'chassisLine' if ch else cs.department_of(i)), dept='chassisLine' if ch else cs.department_of(i)) for i in json.loads(sys.argv[2])]))",
    path.join(REPO, "world", "blender"), JSON.stringify(ids), JSON.stringify(state ?? null), chassis ? "1" : "0"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const want = JSON.parse(py);
  want.forEach((w, k) => {
    const g = decodeWorker(ids[k], tables, state, w.dept);
    for (const f of ["body", "outfit", "headwear", "moustache", "face"]) if (g[f] !== w[f]) bad++;
    if (JSON.stringify(g.pieces) !== JSON.stringify(w.pieces) || JSON.stringify(g.colours) !== JSON.stringify(w.colours)) bad++;
  });
}
if (bad) { console.error(`workerVariant parity FAILED: ${bad} mismatches`); process.exit(1); }
console.log(`workerVariant parity OK on ${ids.length} ids x (pooled, A, B, B chassis line), departments as the Python department_of`);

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
let shirtBad = 0, shirtN = 0, shirtMid = 0;
// crowd r38 (D217 ruling 1: printed mid tones): the mid classes' entries may print within the cover band of the skin,
// at least MID_MIN apart (char_style.MID_SKIN; never on a rolled sleeve). The variants rule must exist and may not ask
// for less than MID_MIN.
const MID_MIN = 1.3;
const CP = tables.classPalettes ?? {};
const midOf = (kind) => new Set((tables.midClasses?.[kind] ?? []).flatMap((c) => (CP[kind]?.[c] ?? []).map(([e]) => e)));
const MID_SHIRTS = midOf("shirt");
if (tables.classPalettes && !(tables.midSkin?.minRatio >= MID_MIN)) fails.push(`variants midSkin rule missing or below ${MID_MIN}: ${JSON.stringify(tables.midSkin)}`);
// crowd r38 fix: the light-top floor, at least LIGHT_FLOOR x the palest skin of the palette (char_style.TOP_SKIN)
const LIGHT_FLOOR = 1.5;
const lightFloor = LIGHT_FLOOR * Math.max(...tables.palettes.skin.map(([c]) => plateTone(c, plateW)));
if (tables.classPalettes && !(tables.topSkin?.lightFloorTone >= lightFloor - 1e-6 && tables.topSkin?.midMinRatio >= 1.8)) fails.push(`variants topSkin rule missing or weaker than ${LIGHT_FLOOR}x palest skin / 1.8: ${JSON.stringify(tables.topSkin)}`);
const outfitShirt = Object.fromEntries(tables.outfits.map((o) => [o.id, o.shirt]));
for (const state of [undefined, "A", "B"]) {
  for (const id of many) {
    const g = decodeWorker(id, tables, state);
    if (outfitShirt[g.outfit] !== "jacket" && outfitShirt[g.outfit] !== "coat") {
      shirtN++;
      const ts = plateTone(g.colours.skin_head, plateW), tc = plateTone(g.colours.torso_upper, plateW);
      const rr = Math.max(ts / tc, tc / ts);
      // crowd r38 fix (D226 ruling 3, D221 tightened): a shirt is a body-covering top, so a mid-class shirt needs SHIRT_MIN
      // too (no MID_MIN exemption), and a light-class shirt prints at least LIGHT_FLOOR x the palest skin of the palette
      if (MID_SHIRTS.has(g.colours.torso_upper)) shirtMid++;
      if (tc >= 0.25 && tc < lightFloor) { shirtBad++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): light shirt ${g.colours.torso_upper} prints ${tc.toFixed(3)}, under the top floor ${lightFloor.toFixed(3)}`); }
      else if (rr < SHIRT_MIN) { shirtBad++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): shirt ${g.colours.torso_upper} on skin ${g.colours.skin_head}, plate ratio ${(Math.max(ts / tc, tc / ts)).toFixed(2)}`); }
    }
    const capped = g.pieces.some((p) => heads.has(p));
    if (!capped && !/^#[0-9a-f]{6}$/i.test(g.colours.hair ?? "")) { scalp++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): no headwear and no hair colour`); continue; }
    if (capped) continue;
    bare++;
    const ts = plateTone(g.colours.skin_head, plateW), th = plateTone(g.colours.hair, plateW);
    if (Math.max(ts / th, th / ts) < MIN_RATIO) { scalp++; if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): bare head, hair ${g.colours.hair} on skin ${g.colours.skin_head}, plate ratio ${(Math.max(ts / th, th / ts)).toFixed(2)}`); }
  }
}
// crowd r12 (R112 B: "reads as naked from neck to ankle"): every visible body-covering piece (shirt or jacket,
// waistcoat, apron, trousers or overalls) prints clear of the skin: lighter by COVER_LIGHTER or darker by
// COVER_DARKER in plate tone. A piece under the rule passes only as the generator's fallback (no entry of its
// palette passes for that skin) and then at least COVER_FLOOR apart.
const COVER_LIGHTER = 1.8, COVER_DARKER = 2.5, COVER_FLOOR = 1.5;
const cov = tables.coverSkin;
if (!cov || !(cov.lighter >= COVER_LIGHTER) || !(cov.darker >= COVER_DARKER)) fails.push(`variants coverSkin rule missing or below ${COVER_LIGHTER}/${COVER_DARKER}: ${JSON.stringify(cov)}`);
const P = tables.palettes;
const clear = (ts, tc) => tc >= ts * COVER_LIGHTER || tc <= ts / COVER_DARKER;
let coverBad = 0, coverN = 0, coverFallback = 0, coverMid = 0;
const outfitOf = Object.fromEntries(tables.outfits.map((o) => [o.id, o]));
for (const state of [undefined, "A", "B"]) {
  for (const id of many) {
    const g = decodeWorker(id, tables, state);
    const o = outfitOf[g.outfit];
    const ts = plateTone(g.colours.skin_head, plateW);
    // crowd r38: the class palettes (tone classes), the pale coat; a mid-class entry passes at MID_MIN (torso: sleeves down)
    const all = (kind, cls) => (CP[kind] ? Object.entries(CP[kind]).filter(([k]) => !cls || cls.includes(k)).flatMap(([, v]) => v) : null);
    const shirtPal = all("shirt") ?? P.shirtLight;
    const shown = [["torso_upper", o.shirt === "jacket" ? P.jacket : o.shirt === "coat" ? P.coatLight : o.shirt === "stripe" ? [...P.shirtStripe, ...P.shirtLightWhites] : shirtPal, "shirt"]];
    if (g.pieces.includes("overalls")) shown.push(["overall_bib", all("overall") ?? P.denim, "overall"]); else shown.push(["trousers", all("trouser") ?? P.trousers, "trouser"]);
    if (g.pieces.includes("waistcoat")) shown.push(["waistcoat", P.waistcoat, ""]);
    if (g.pieces.some((p) => p.startsWith("apron"))) shown.push(["apron", all("apron") ?? P.apron, "apron"]);
    for (const [region, pal, kind] of shown) {
      coverN++;
      const c = g.colours[region], tc = plateTone(c, plateW);
      if (clear(ts, tc)) continue;
      const rolledTorso = region === "torso_upper" && g.colours.forearm_lower === g.colours.skin_head;
      // a mid-class top on the torso needs the shirt rule (SHIRT_MIN, D226), the other mid pieces MID_MIN
      if (kind && midOf(kind).has(c) && !rolledTorso && Math.max(ts / tc, tc / ts) >= (region === "torso_upper" ? SHIRT_MIN : MID_MIN)) { coverMid++; continue; }
      const anyClear = pal.some(([e]) => clear(ts, plateTone(e, plateW)));
      const r = Math.max(ts / tc, tc / ts);
      if (!anyClear && r >= COVER_FLOOR) { coverFallback++; continue; }
      coverBad++;
      if (fails.length < 10) fails.push(`${id} (${state ?? "pooled"}): ${region} ${c} on skin ${g.colours.skin_head}, plate ratio ${r.toFixed(2)}${anyClear ? " (a clear entry existed)" : ""}`);
    }
  }
}
if (fails.length || scalp || shirtBad || coverBad) { console.error(`bare-scalp / shirt-skin / cover-skin check FAILED: ${scalp} of ${bare} bareheaded looks, ${shirtBad} of ${shirtN} shirts, ${coverBad} of ${coverN} body-covering pieces\n  ` + fails.join("\n  ")); process.exit(1); }
console.log(`bare-scalp check OK: ${bare} bareheaded looks of ${many.length * 3}, every hair at least ${MIN_RATIO}x apart from the skin in plate tone`);
console.log(`shirt-skin check OK: ${shirtN} visible shirts, every one at least ${SHIRT_MIN}x apart from the skin in plate tone, light ones at least ${lightFloor.toFixed(3)} (${LIGHT_FLOOR}x the palest skin); mid-class shirts ${shirtMid}`);
console.log(`cover-skin check OK: ${coverN} visible body-covering pieces, each ${COVER_LIGHTER}x lighter or ${COVER_DARKER}x darker than the skin in plate tone, or the farthest entry of its palette (${coverFallback}, every one at least ${COVER_FLOOR}x apart), or a mid-class entry at least ${MID_MIN}x apart (${coverMid})`);
