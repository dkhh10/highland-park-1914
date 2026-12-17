/**
 * First-view stand-in colours of the tiling textures (fe-first-view-5mb, D120 ruling 3): the mean of
 * each shipped assets/tex/<id>.<kind>.webp, written to world/materials/tex_means.json with the file's
 * SHA-256. lit.ts draws a texture whose download waits for the first view (the normal and ORM maps,
 * and every map of a material first bound by a background or dressing stand-in) with a 4 x 4 image of
 * this colour until the file arrives: the colour its mip chain converges to, so a distant surface
 * looks as it will, only without its detail. Nothing is resampled or re-encoded; no file is written
 * under assets/.
 *
 * Albedo (sRGB): averaged in linear light, encoded back to sRGB bytes. normal, orm and the rest:
 * averaged as stored (linear data). Alpha: averaged as stored.
 * world/test/texMeans.test.ts fails when a shipped file's hash no longer matches its entry.
 *
 * Run: npx tsx world/tools/tex_means.ts
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";

const ROOT = resolve(import.meta.dirname, "..", "..");
const DIR = resolve(ROOT, "assets", "tex");
const OUT = resolve(ROOT, "world", "materials", "tex_means.json");

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const enc = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

const means: Record<string, [number, number, number, number]> = {};
const sha256: Record<string, string> = {};
for (const f of readdirSync(DIR).filter((n) => n.endsWith(".webp")).sort()) {
  const buf = readFileSync(resolve(DIR, f));
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const srgb = f.endsWith(".albedo.webp");
  const sum = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) sum[c] += c < 3 && srgb ? lin(data[i * 4 + c] / 255) : data[i * 4 + c] / 255;
  const mean = sum.map((s, c) => Math.round(255 * Math.min(1, Math.max(0, c < 3 && srgb ? enc(s / n) : s / n)))) as [number, number, number, number];
  const id = f.replace(/\.webp$/, "");
  means[id] = mean;
  sha256[id] = createHash("sha256").update(buf).digest("hex");
}
const out = { schema: "tex-means/0.1", generator: "world/tools/tex_means.ts", note: "Mean colour (0-255 RGBA) of each shipped assets/tex/*.webp; albedo averaged in linear light. First-view stand-in of a texture whose file loads after the first view (world/src/lit/lit.ts). The runtime imports only means; sha256 is the file each mean was taken from (world/test/texMeans.test.ts).", means, sha256 };
// One entry per line: a readable diff when a texture is regenerated.
const block = (o: Record<string, unknown>) => "{\n" + Object.entries(o).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n }";
writeFileSync(OUT, `{\n "schema": ${JSON.stringify(out.schema)},\n "generator": ${JSON.stringify(out.generator)},\n "note": ${JSON.stringify(out.note)},\n "means": ${block(out.means)},\n "sha256": ${block(out.sha256)}\n}\n`);
console.log(`[tex_means] ${Object.keys(means).length} files -> ${OUT}`);
