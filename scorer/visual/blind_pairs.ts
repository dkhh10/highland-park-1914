// Blind "which is real" pairs for check 4b (docs/quality_checklist.md section 4), generated so
// that the QA critic never has to render, place or name the images itself.
//
//   npm run blind:pairs -- --round 05 [--renders renders/round-05] [--photos R001,R003] [--mode photo1914]
//
// For each matched photo: the period photograph's PLATE (world/cameras/<id>.json photoFile cut to
// its photoCrop [x, y, w, h]; a camera file without photoCrop is refused and named, so a book
// page with printed text is never paired, QA round 05 N4.5) and its render (the sidecar in
// --renders with that camera, the camera's state and --mode) are re-encoded in the system Chrome:
// both centre-cropped to the common aspect and given the same grain-free resize
// (scorer/visual/pair_plan.ts: output at most half the smaller source height, the same
// box-halving resampler on both sides), drawn side by side on one neutral canvas and exported as
// a fresh PNG (no file names, no format difference, no metadata). The side of the real photo is a
// fair coin per pair and the pair order is shuffled (crypto RNG). Manifest hp-blind-pairs/2; the
// scorer marks sets of the older schema invalid. Writes:
//   renders/round-NN/blind/Pkk.png        the pairs, unlabeled
//   renders/round-NN/blind/pairs.json     manifest for the critic: pair ids, image SHA-256, and the
//                                         SHA-256 of the key (commitment; no answers)
//   docs/qa/round-NN.blindkey.json        the key (which side is real); for the scorer only:
//                                         the viewer must not open it before the picks are written
// Refuses to overwrite an existing pair set. The scorer (check 4) checks the commitment, the
// images and that each pair's render is the one scored in the rubric.

import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { KEY_SCHEMA, PAIRS_SCHEMA, sha256 } from "../checks/check4_visual";
import { launchChrome, REPO } from "../ui/harness";
import { MIN_DOWNSCALE, PairRefused, planPair, RESAMPLE_JS, type PairPlan } from "./pair_plan";

const argv = process.argv.slice(2);
const opt = (k: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
const roundArg = opt("--round");
if (!roundArg || !/^\d+$/.test(roundArg)) throw new Error("--round NN is required");
const NN = roundArg.padStart(2, "0");
const renderDir = resolve(REPO, opt("--renders") ?? `renders/round-${NN}`);
const mode = opt("--mode") ?? "photo1914";
const HEIGHT = Number(opt("--height") ?? 900);
const outDir = join(renderDir, "blind");
const keyPath = join(REPO, "docs", "qa", `round-${NN}.blindkey.json`);
if (existsSync(join(outDir, "pairs.json")) || existsSync(keyPath)) throw new Error(`a pair set for round ${NN} exists already (${relative(REPO, outDir)}/pairs.json or ${relative(REPO, keyPath)}); refusing to overwrite`);

const rel = (p: string) => relative(REPO, p);
const cams = readdirSync(join(REPO, "world", "cameras")).filter((f) => /^R\d+\.json$/.test(f)).map((f) => f.slice(0, -5));
const photos = opt("--photos")?.split(",") ?? cams;
const sidecars = existsSync(renderDir) ? readdirSync(renderDir).filter((f) => f.endsWith(".json")).map((f) => ({ f, j: JSON.parse(readFileSync(join(renderDir, f), "utf8")) as Record<string, unknown> })) : [];

interface Item { photo: string; photoFile: string; photoCrop: unknown; render: string }
const items: Item[] = [];
const skipped: string[] = [];
for (const id of photos) {
  const cam = JSON.parse(readFileSync(join(REPO, "world", "cameras", `${id}.json`), "utf8")) as { state: string; photoFile?: string; photoCrop?: unknown };
  const hits = sidecars.filter((s) => s.j.camera === id && s.j.state === cam.state && s.j.mode === mode && s.j.cameraPoseVerified === true);
  if (!cam.photoFile || !existsSync(join(REPO, cam.photoFile))) { skipped.push(`${id}: no photo file`); continue; }
  if (cam.photoCrop === undefined) { skipped.push(`${id}: REFUSED, world/cameras/${id}.json records no photoCrop (plate rectangle); a whole scan is never paired`); continue; }
  if (hits.length !== 1) { skipped.push(`${id}: ${hits.length} verified ${mode} renders of state ${cam.state} in ${rel(renderDir)} (need exactly one)`); continue; }
  items.push({ photo: id, photoFile: cam.photoFile, photoCrop: cam.photoCrop, render: rel(join(renderDir, hits[0].f.replace(/\.json$/, ".png"))) });
}
if (items.length === 0) throw new Error(`no pair can be made: ${skipped.join("; ")}`);
// shuffle (Fisher-Yates, crypto RNG): pair numbers say nothing about the photo
for (let i = items.length - 1; i > 0; i--) {
  const j = randomInt(i + 1);
  [items[i], items[j]] = [items[j], items[i]];
}

// Run in the page; strings, so tsx cannot inject helpers into them (see scorer/ui/render.ts).
const SIZES = `async ({ a, b }) => {
  const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  const A = await load(a), B = await load(b);
  return { photo: { w: A.width, h: A.height }, render: { w: B.width, h: B.height } };
}`;
// a = photo, b = render; the plan (pair_plan.ts) gives both rects and the common output size; the
// same RESAMPLE_JS is applied to both sides; realLeft puts the photo on the left.
const COMPOSE = `async ({ a, b, plan, realLeft }) => {
  const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  const resample = ${RESAMPLE_JS};
  const A = await load(a), B = await load(b);
  const w = plan.outW, h = plan.outH, gap = Math.round(h * 0.03);
  const P = resample(A, plan.photoRect, w, h), R = resample(B, plan.renderRect, w, h);
  const c = document.createElement("canvas");
  c.width = 2 * w + gap;
  c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = "#808080";
  g.fillRect(0, 0, c.width, c.height);
  const [L, Rt] = realLeft ? [P, R] : [R, P];
  g.drawImage(L, 0, 0);
  g.drawImage(Rt, w + gap, 0);
  return c.toDataURL("image/png");
}`;
const dataUrl = (p: string) => `data:${extname(p).toLowerCase() === ".png" ? "image/png" : "image/jpeg"};base64,${readFileSync(join(REPO, p)).toString("base64")}`;
mkdirSync(outDir, { recursive: true });
const { browser } = await launchChrome();
const manifest: { pair: string; image: string; sha256: string }[] = [];
const key: { pair: string; real: "left" | "right"; photo: string; photoFile: string; photoSha256: string; photoCrop: number[]; plan: PairPlan; render: string; renderSha256: string }[] = [];
try {
  const page = await browser.newPage();
  let k = 0;
  for (const it of items) {
    const a = dataUrl(it.photoFile), b = dataUrl(it.render);
    const size = (await page.evaluate(`(${SIZES})(${JSON.stringify({ a, b })})`)) as { photo: { w: number; h: number }; render: { w: number; h: number } };
    let plan: PairPlan;
    try {
      plan = planPair(it.photo, it.photoCrop, size.photo, size.render, HEIGHT);
    } catch (e) {
      if (e instanceof PairRefused) { skipped.push(`REFUSED ${e.message}`); continue; }
      throw e;
    }
    const pair = `P${String(++k).padStart(2, "0")}`;
    const real: "left" | "right" = randomInt(2) === 0 ? "left" : "right";
    const png = (await page.evaluate(`(${COMPOSE})(${JSON.stringify({ a, b, plan, realLeft: real === "left" })})`)) as string;
    const buf = Buffer.from(png.split(",")[1], "base64");
    const out = join(outDir, `${pair}.png`);
    writeFileSync(out, buf);
    manifest.push({ pair, image: rel(out), sha256: sha256(buf) });
    key.push({ pair, real, photo: it.photo, photoFile: it.photoFile, photoSha256: sha256(readFileSync(join(REPO, it.photoFile))), photoCrop: plan.photoCrop, plan, render: it.render, renderSha256: sha256(readFileSync(join(REPO, it.render))) });
  }
} finally {
  await browser.close();
}
if (manifest.length === 0) throw new Error(`no pair can be made: ${skipped.join("; ")}`);
const keyText = JSON.stringify({ schema: KEY_SCHEMA, round: Number(NN), note: "The answer key of the blind test. The viewer must not open this file before the picks are written into round-NN.visual.json.", pairs: key }, null, 2) + "\n";
mkdirSync(join(REPO, "docs", "qa"), { recursive: true });
writeFileSync(keyPath, keyText);
writeFileSync(join(outDir, "pairs.json"), JSON.stringify({
  schema: PAIRS_SCHEMA, round: Number(NN), createdAt: new Date().toISOString(), mode, minDownscale: MIN_DOWNSCALE, notPaired: skipped,
  note: "Each image shows a period photograph and a render side by side, in random order, unlabeled. Name the real one (left or right) with a confidence from 0.5 to 1 in blind.picks of docs/qa/round-NN.visual.json. Do not open the key file.",
  pairs: manifest, keyFile: rel(keyPath), keySha256: sha256(Buffer.from(keyText)),
}, null, 2) + "\n");
console.log(`${manifest.length} pairs in ${rel(outDir)}/ (manifest pairs.json); key ${rel(keyPath)} (do not open before the picks are written).`);
if (skipped.length) console.log(`Not paired: ${skipped.join("; ")}`);
