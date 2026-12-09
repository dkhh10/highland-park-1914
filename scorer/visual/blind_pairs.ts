// Blind "which is real" pairs for check 4b (docs/quality_checklist.md section 4), generated so
// that the QA critic never has to render, place or name the images itself.
//
//   npm run blind:pairs -- --round 05 [--renders renders/round-05] [--photos R001,R003] [--mode photo1914]
//
// For each matched photo: the period photo (world/cameras/<id>.json photoFile) and its render
// (the sidecar in --renders with that camera, the camera's state and --mode) are re-encoded in
// the system Chrome: both centre-cropped to the render's aspect, scaled to the same height and
// drawn side by side on one neutral canvas, exported as a fresh PNG (no file names, no format
// difference, no metadata). The side of the real photo is a fair coin per pair and the pair order
// is shuffled (crypto RNG). Writes:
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

interface Item { photo: string; photoFile: string; render: string }
const items: Item[] = [];
const skipped: string[] = [];
for (const id of photos) {
  const cam = JSON.parse(readFileSync(join(REPO, "world", "cameras", `${id}.json`), "utf8")) as { state: string; photoFile?: string };
  const hits = sidecars.filter((s) => s.j.camera === id && s.j.state === cam.state && s.j.mode === mode && s.j.cameraPoseVerified === true);
  if (!cam.photoFile || !existsSync(join(REPO, cam.photoFile))) { skipped.push(`${id}: no photo file`); continue; }
  if (hits.length !== 1) { skipped.push(`${id}: ${hits.length} verified ${mode} renders of state ${cam.state} in ${rel(renderDir)} (need exactly one)`); continue; }
  items.push({ photo: id, photoFile: cam.photoFile, render: rel(join(renderDir, hits[0].f.replace(/\.json$/, ".png"))) });
}
if (items.length === 0) throw new Error(`no pair can be made: ${skipped.join("; ")}`);
// shuffle (Fisher-Yates, crypto RNG): pair numbers say nothing about the photo
for (let i = items.length - 1; i > 0; i--) {
  const j = randomInt(i + 1);
  [items[i], items[j]] = [items[j], items[i]];
}

// Runs in the page; a string, so tsx cannot inject helpers into it (see scorer/ui/render.ts).
const COMPOSE = `async ({ a, b, h }) => {
  const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  const A = await load(a), B = await load(b);
  // common aspect: the narrower of the two, both centre-cropped to it
  const asp = Math.min(A.width / A.height, B.width / B.height);
  const w = Math.round(h * asp), gap = Math.round(h * 0.03);
  const c = document.createElement("canvas");
  c.width = 2 * w + gap;
  c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = "#808080";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  for (const [im, x] of [[A, 0], [B, w + gap]]) {
    const sw = Math.min(im.width, im.height * asp), sh = sw / asp;
    g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, 0, w, h);
  }
  return c.toDataURL("image/png");
}`;
const dataUrl = (p: string) => `data:${extname(p).toLowerCase() === ".png" ? "image/png" : "image/jpeg"};base64,${readFileSync(join(REPO, p)).toString("base64")}`;
mkdirSync(outDir, { recursive: true });
const { browser } = await launchChrome();
const manifest: { pair: string; image: string; sha256: string }[] = [];
const key: { pair: string; real: "left" | "right"; photo: string; photoFile: string; photoSha256: string; render: string; renderSha256: string }[] = [];
try {
  const page = await browser.newPage();
  for (const [i, it] of items.entries()) {
    const pair = `P${String(i + 1).padStart(2, "0")}`;
    const real: "left" | "right" = randomInt(2) === 0 ? "left" : "right";
    const [l, r] = real === "left" ? [it.photoFile, it.render] : [it.render, it.photoFile];
    const png = (await page.evaluate(`(${COMPOSE})(${JSON.stringify({ a: dataUrl(l), b: dataUrl(r), h: HEIGHT })})`)) as string;
    const buf = Buffer.from(png.split(",")[1], "base64");
    const out = join(outDir, `${pair}.png`);
    writeFileSync(out, buf);
    manifest.push({ pair, image: rel(out), sha256: sha256(buf) });
    key.push({ pair, real, photo: it.photo, photoFile: it.photoFile, photoSha256: sha256(readFileSync(join(REPO, it.photoFile))), render: it.render, renderSha256: sha256(readFileSync(join(REPO, it.render))) });
  }
} finally {
  await browser.close();
}
const keyText = JSON.stringify({ schema: KEY_SCHEMA, round: Number(NN), note: "The answer key of the blind test. The viewer must not open this file before the picks are written into round-NN.visual.json.", pairs: key }, null, 2) + "\n";
mkdirSync(join(REPO, "docs", "qa"), { recursive: true });
writeFileSync(keyPath, keyText);
writeFileSync(join(outDir, "pairs.json"), JSON.stringify({
  schema: PAIRS_SCHEMA, round: Number(NN), createdAt: new Date().toISOString(), mode,
  note: "Each image shows a period photograph and a render side by side, in random order, unlabeled. Name the real one (left or right) with a confidence from 0.5 to 1 in blind.picks of docs/qa/round-NN.visual.json. Do not open the key file.",
  pairs: manifest, keyFile: rel(keyPath), keySha256: sha256(Buffer.from(keyText)),
}, null, 2) + "\n");
console.log(`${manifest.length} pairs in ${rel(outDir)}/ (manifest pairs.json); key ${rel(keyPath)} (do not open before the picks are written).`);
if (skipped.length) console.log(`Not paired: ${skipped.join("; ")}`);
