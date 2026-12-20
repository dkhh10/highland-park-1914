// Light pass 7d part 2: ship gate of the lightmap files against the bake's lossless pngs.
// The decode check of scorer/ui/fixed_points.ts compares the runtime with a CPU decode of the SAME
// shipped file, so it cannot see an encoding error. This test reads the error light_finalize.py
// recorded (shipped file against build/light/shop_se.<atlas>.lm.png) and holds it to
// world/lighting/shop_se.json bakeSettings.fileEncoding.maxError; when the png of that bake is on
// disk (same sha256 as recorded) it recomputes the error from the two files itself.
// Light pass 47 (D206 ruling 3): the lossless atlases (shell, inst, bg) need no png in CI. light_finalize.py records
// encodingError.pngPixelSha256, the SHA-256 of the png's RGBA as it encoded it (uint8, rows top first); the shipped
// lossless file decoded with sharp must give the same bytes, which is exactly "the shipped file is the bake". The
// lossy atlases (floor, floorLine_A/B) still need the png (a hash cannot stand in for the error recompute).
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";

const REPO = resolve(__dirname, "../..");
const meta = JSON.parse(readFileSync(resolve(REPO, "assets/light/shop_se.lightmap.json"), "utf8")) as {
  atlases: Record<string, { file: string; encoding?: string; px?: number[]; encodingError?: { block4Log2LumP99?: number; pngSha256?: string; fileSha256?: string; pngPixelSha256?: string } }>;
};
const lighting = JSON.parse(readFileSync(resolve(REPO, "world/lighting/shop_se.json"), "utf8"));
const LIMIT: number = lighting.bakeSettings.fileEncoding.maxError.block4Log2LumP99;
const sha = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");
const Y = [0.2126, 0.7152, 0.0722];
// world/lighting/shop_se.json bakeSettings.fileEncoding.perAtlas.<name>.lossless (light pass 7d)
const LOSSLESS = new Set(Object.entries<{ lossless?: boolean }>(lighting.bakeSettings.fileEncoding.perAtlas ?? {}).filter(([, v]) => v.lossless).map(([k]) => k));

/** p99 |log2| luminance error over the means of fully covered 4 x 4 texel blocks (light_finalize.py decode_err). */
async function block4P99(png: string, webp: string): Promise<number> {
  const a = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(webp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = a.info;
  const L = (d: Buffer, i: number) => Y[0] * Math.pow(d[i] / 255, 2.2) + Y[1] * Math.pow(d[i + 1] / 255, 2.2) + Y[2] * Math.pow(d[i + 2] / 255, 2.2);
  const errs: number[] = [];
  for (let by = 0; by < Math.floor(H / 4); by++)
    for (let bx = 0; bx < Math.floor(W / 4); bx++) {
      let sa = 0, sb = 0, full = true;
      for (let y = by * 4; y < by * 4 + 4 && full; y++)
        for (let x = bx * 4; x < bx * 4 + 4; x++) {
          const i = (y * W + x) * 4;
          if (Math.max(a.data[i], a.data[i + 1], a.data[i + 2]) <= 2) { full = false; break; }
          sa += L(a.data, i);
          sb += L(b.data, i);
        }
      if (!full || sa / 16 <= 1e-4) continue;
      errs.push(Math.abs(Math.log2(Math.max(sb / 16, 1e-6) / (sa / 16))));
    }
  errs.sort((x, y) => x - y);
  return errs.length ? errs[Math.floor(0.99 * (errs.length - 1))] : 0;
}

describe("lightmap files against the bake (ship gate, light pass 7d)", () => {
  for (const [name, a] of Object.entries(meta.atlases)) {
    it(`${name}: recorded encoding error within maxError`, () => {
      expect(a.encodingError?.block4Log2LumP99, `${name}: no block error recorded (re-run light_finalize.py)`).toBeTypeOf("number");
      expect(a.encodingError!.block4Log2LumP99!).toBeLessThanOrEqual(LIMIT);
      expect(a.encodingError!.fileSha256, `${name}: shipped file is not the one the error was measured on`).toBe(sha(resolve(REPO, a.file)));
    });
    const png = resolve(REPO, `build/light/shop_se.${name}.lm.png`);
    const same = existsSync(png) && a.encodingError?.pngSha256 === sha(png);
    if (LOSSLESS.has(name)) {
      const want = a.encodingError?.pngPixelSha256;
      it.skipIf(!want)(`${name}: shipped lossless file decodes to the bake's pixels (pngPixelSha256)${want ? "" : " - SKIPPED: no pngPixelSha256 recorded, re-run light_finalize.py with the bake's png"}`, async () => {
        expect(a.encoding, `${name}: record does not say lossless`).toMatch(/^lossless webp/);
        const head = readFileSync(resolve(REPO, a.file)).subarray(0, 16);
        expect(head.subarray(12, 16).toString("latin1"), `${name}: not a lossless (VP8L) WebP`).toBe("VP8L");
        const { data, info } = await sharp(resolve(REPO, a.file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        expect([info.width, info.height]).toEqual(a.px);
        expect(createHash("sha256").update(data).digest("hex"), `${name}: shipped file is not the bake's pixels`).toBe(want);
        // the png itself, when on disk: its RGBA as finalize encoded it is the recorded digest
        if (same) {
          const p = await sharp(png).ensureAlpha().raw().toBuffer();
          expect(createHash("sha256").update(p).digest("hex"), `${name}: the bake's png against pngPixelSha256`).toBe(want);
        }
      }, 120_000);
      continue;
    }
    it.skipIf(!same)(`${name}: shipped file against the bake's png (recomputed)${same ? "" : " - SKIPPED: lossy atlas, needs build/light png of this bake"}`, async () => {
      const e = await block4P99(png, resolve(REPO, a.file));
      expect(e).toBeLessThanOrEqual(LIMIT);
    }, 120_000);
  }
});
