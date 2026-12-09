// Rect-id debug view of the instance lightmap atlas (frontend, lighting debugging).
//
//   npx tsx scorer/ui/rect_debug.ts [--skip-build] [--cams R001,R003] [--grid 120x75] [--out renders/dev/ui]
//
// For each matched camera, in the baked-only view (World.lightTest bakedOnly):
//  - GPU: every instanced env surface is drawn with the code of the atlas rect its fragment
//    samples (lit.ts uDebugRect: rgb = (x mod 256, y mod 256, x / 256 + 16 (y / 256)) / 255,
//    (x, y) = rect top-left texel), the post chain bypassed, so each pixel names a rect exactly;
//  - CPU: a grid of rays (World.rectProbe) gives, for the surface each ray hits, `attr` (the
//    lightmapST the runtime holds for that drawn instance) and `bake` (the rect the bake wrote for
//    the same object, matched by transform in expandEnvInstances(), independent of any ordering).
// Agreement GPU = attr tests the upload and indexing of the per-instance attribute; attr = bake
// tests the instance-to-rect mapping. Writes <cam>_rectid_{gpu,bake,diff}.png (hash colours,
// diff: green agree, red disagree, blue no rect) and prints the counts.

declare const window: any;

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "./harness";
import { openMatched, settle } from "./fixed_points";

interface Probe {
  screen: [number, number];
  asset: string | null;
  lod: number | null;
  attr: [number, number] | null;
  bake: [number, number] | null;
  bakeIndex: number | null;
  matchErr: number | null;
}

/** Inverse of the lit.ts rect code; null for black (no per-instance rect). */
export function rectCodeDecode(r: number, g: number, b: number): [number, number] | null {
  if (r === 0 && g === 0 && b === 0) return null;
  return [r + 256 * (b & 15), g + 256 * (b >> 4)];
}

/** Stable, well-spread colour for a rect (picture only). */
function hashColour(x: number, y: number): [number, number, number] {
  let h = Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0;
  const c: number[] = [];
  for (let k = 0; k < 3; k++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    c.push(60 + (h % 196));
  }
  return c as [number, number, number];
}

export async function rectDebug(cams: string[], grid: [number, number], outDir: string, url: string, browser: Awaited<ReturnType<typeof launchChrome>>["browser"]) {
  const meta = JSON.parse(readFileSync(resolve(REPO, "assets", "light", "shop_se.lightmap.json"), "utf8")) as { atlases: { inst: { px: [number, number] } }; instances: Record<string, { lightmapST: number[][] }> };
  const [W, H] = meta.atlases.inst.px;
  const known = new Map<string, string>();
  for (const [a, r] of Object.entries(meta.instances)) r.lightmapST.forEach((st, i) => known.set(`${Math.round(st[2] * W)},${Math.round(st[3] * H)}`, `${a}#${i}`));
  const summary: Record<string, unknown> = {};
  for (const id of cams) {
    const { page } = await openMatched(browser, url, id, 1600);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, rectIds: true }));
    await settle(page);
    const png = await page.locator("canvas#world").screenshot({ type: "png" });
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const probes = (await page.evaluate((g: [number, number]) => window.__hp.rectProbe({ grid: g }), grid)) as Probe[];
    const state = (await page.evaluate(() => window.__hp.lighting())) as { lightmaps: unknown; lightmapScale: number };
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
    await page.close();
    const w = info.width, h = info.height, ch = info.channels;
    const gpuAt = (px: number, py: number) => {
      const i = (py * w + px) * ch;
      const c = rectCodeDecode(data[i], data[i + 1], data[i + 2]);
      return c && known.has(`${c[0]},${c[1]}`) ? c : c ? ([-1, -1] as [number, number]) : null;
    };
    // Full-resolution GPU picture.
    const gpu = Buffer.alloc(w * h * 3);
    let gpuRect = 0, gpuUnknown = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = gpuAt(x, y);
        const o = (y * w + x) * 3;
        if (!c) continue;
        if (c[0] < 0) {
          gpu.set([255, 0, 255], o);
          gpuUnknown++;
          continue;
        }
        gpu.set(hashColour(c[0], c[1]), o);
        gpuRect++;
      }
    // Grid comparison.
    const [gx, gy] = grid;
    const bw = Math.floor(w / gx), bh = Math.floor(h / gy);
    const bake = Buffer.alloc(gx * bw * gy * bh * 3);
    const diff = Buffer.alloc(gx * bw * gy * bh * 3);
    const n = { hits: 0, gpuEqAttr: 0, attrEqBake: 0, gpuEqBake: 0, gpuNone: 0, byAsset: {} as Record<string, { hits: number; gpuEqBake: number; attrEqBake: number; gpuEqAttr: number }> };
    const fill = (buf: Buffer, i: number, j: number, c: [number, number, number]) => {
      for (let y = j * bh; y < (j + 1) * bh; y++) for (let x = i * bw; x < (i + 1) * bw; x++) buf.set(c, (y * gx * bw + x) * 3);
    };
    probes.forEach((p, k) => {
      const i = k % gx, j = Math.floor(k / gx);
      if (!p.attr || !p.bake || !p.asset) return;
      const px = Math.min(w - 1, Math.floor(p.screen[0] * w)), py = Math.min(h - 1, Math.floor(p.screen[1] * h));
      const g = gpuAt(px, py);
      const eq = (a: [number, number] | null, b: [number, number] | null) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
      n.hits++;
      const s = (n.byAsset[p.asset] ??= { hits: 0, gpuEqBake: 0, attrEqBake: 0, gpuEqAttr: 0 });
      s.hits++;
      if (!g) n.gpuNone++;
      if (eq(g, p.attr)) (n.gpuEqAttr++, s.gpuEqAttr++);
      if (eq(p.attr, p.bake)) (n.attrEqBake++, s.attrEqBake++);
      if (eq(g, p.bake)) (n.gpuEqBake++, s.gpuEqBake++);
      fill(bake, i, j, hashColour(p.bake[0], p.bake[1]));
      fill(diff, i, j, !g ? [0, 0, 255] : eq(g, p.bake) ? [0, 170, 0] : [230, 0, 0]);
    });
    mkdirSync(outDir, { recursive: true });
    await sharp(gpu, { raw: { width: w, height: h, channels: 3 } }).png().toFile(resolve(outDir, `${id}_rectid_gpu.png`));
    await sharp(bake, { raw: { width: gx * bw, height: gy * bh, channels: 3 } }).png().toFile(resolve(outDir, `${id}_rectid_bake.png`));
    await sharp(diff, { raw: { width: gx * bw, height: gy * bh, channels: 3 } }).png().toFile(resolve(outDir, `${id}_rectid_diff.png`));
    summary[id] = { grid, gpuRectPixels: gpuRect, gpuUnknownCodePixels: gpuUnknown, lightmaps: state.lightmaps, lightmapScale: state.lightmapScale, ...n };
    console.log(`${id}: grid hits ${n.hits}; GPU = runtime attr ${n.gpuEqAttr}; runtime attr = bake ${n.attrEqBake}; GPU = bake ${n.gpuEqBake}; GPU no rect ${n.gpuNone}; unknown-code pixels ${gpuUnknown} of ${gpuRect + gpuUnknown}`);
    for (const [a, s] of Object.entries(n.byAsset)) console.log(`   ${a.padEnd(24)} hits ${String(s.hits).padStart(5)}  gpu=attr ${s.gpuEqAttr}  attr=bake ${s.attrEqBake}  gpu=bake ${s.gpuEqBake}`);
  }
  return summary;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(REPO, "scorer", "ui", "rect_debug.ts");
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const cams = opt("--cams", "R001,R003").split(",");
  const grid = opt("--grid", "120x75").split("x").map(Number) as [number, number];
  const outDir = resolve(REPO, opt("--out", "renders/dev/ui"));
  const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
  const { browser } = await launchChrome();
  try {
    const s = await rectDebug(cams, grid, outDir, served.url, browser);
    writeFileSync(resolve(outDir, "rectid_summary.json"), JSON.stringify(s, null, 1) + "\n");
  } finally {
    await browser.close();
    await served.close();
  }
}
