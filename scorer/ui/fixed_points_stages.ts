// Stage table of the fixed-point comparison (scorer/ui/fixed_points.ts): where along the chain
// does the runtime's baked-only view part from the Blender baked preview?
//
//   npx tsx scorer/ui/fixed_points_stages.ts [--skip-build] [--json scorer/out/fixed_points_stages.json]
//
// Per matched camera (fixed_points.json) the baked-only view is drawn four ways at the camera's
// sensor aspect, 1600 px wide: the preview shading (albedo x decoded baked light: what is
// compared), the same with every albedo 1 (the decoded light itself through the same mapping),
// the decoded baked light (lit.ts debug output 2) and the baked AO the grime model reads (debug
// output 5). Per point:
//   L      decoded baked light the GPU used (debug 2), and the CPU decode of the atlas (decode check)
//   a_rt   runtime albedo after grime = (preview / exposure) / (white / exposure') at the point
//   ao     baked AO at the point; g_ao = 1 - darken (1 - ao)^power, the grime factor it gives
//   rt, bl the compared values (inverted colour mapping / the image's own near-field median)
//   a_bl'  Blender albedo up to one constant per camera: bl / L (the preview is albedo x L)
// and per image the near-field median in scene-linear units (runtime) and its composition.

declare const window: any;

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "./harness";
import { bakedLDecode, loadImg, nearMedian, openMatched, settle, type FixedPoint } from "./fixed_points";
import { NEAR_FIELD } from "../../world/src/photo1914.constants";
import library from "../../world/materials/library.json";

const G = (library as unknown as { grimeModel: { aoGrime: { darken: number; power: number } } }).grimeModel.aoGrime;
const BLOCK_R = 4;

function blockMean(im: { w: number; h: number; x: Float32Array }, f: [number, number]): number {
  const cx = Math.round(f[0] * im.w - 0.5), cy = Math.round(f[1] * im.h - 0.5);
  let s = 0, n = 0;
  for (let y = cy - BLOCK_R; y <= cy + BLOCK_R; y++)
    for (let x = cx - BLOCK_R; x <= cx + BLOCK_R; x++) {
      if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
      s += im.x[y * im.w + x];
      n++;
    }
  return n ? s / n : NaN;
}

async function raw(png: Buffer) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height, ch: info.channels };
}
function rawMedian(r: Awaited<ReturnType<typeof raw>>, f: [number, number], fn: (p: Buffer, i: number) => number | null): number | null {
  const cx = Math.round(f[0] * r.w - 0.5), cy = Math.round(f[1] * r.h - 0.5);
  const v: number[] = [];
  for (let y = cy - 2; y <= cy + 2; y++)
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (x < 0 || y < 0 || x >= r.w || y >= r.h) continue;
      const q = fn(r.d, (y * r.w + x) * r.ch);
      if (q !== null) v.push(q);
    }
  v.sort((a, b) => a - b);
  return v.length ? v[v.length >> 1] : null;
}
const med = (v: number[]) => {
  const s = v.filter(Number.isFinite).sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : NaN;
};

const args = process.argv.slice(2);
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const fixture = JSON.parse(readFileSync(resolve(REPO, "scorer", "ui", "fixed_points.json"), "utf8")) as { cameras: Record<string, FixedPoint[]> };
const out: Record<string, unknown> = {};
try {
  for (const [id, points] of Object.entries(fixture.cameras)) {
    const { page } = await openMatched(browser, served.url, id, 1600);
    const shot = async (o: Record<string, boolean>) => {
      await page.evaluate((x: Record<string, boolean>) => window.__hp.lightTest({ bakedOnly: true, ...x }), o);
      await settle(page);
      const png = await page.locator("canvas#world").screenshot({ type: "png" });
      const e = ((await page.evaluate(() => window.__hp.lighting())) as { exposure: number }).exposure;
      return { png, e };
    };
    const P = await shot({ preview: true });
    const W = await shot({ preview: true, white: true });
    const Lr = await raw((await shot({ bakedL: true })).png);
    const Ar = await raw((await shot({ bakedAO: true })).png);
    const info = (await page.evaluate((p: [number, number, number][]) => window.__hp.lightPoints({ points: p }), points.map((p) => p.world))) as { screen: [number, number]; material: string | null }[];
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
    await page.close();
    const pI = await loadImg(P.png), wI = await loadImg(W.png);
    const blFile = resolve(REPO, "renders", "dev", "light", `${id}_baked_color.png`);
    const bI = existsSync(blFile) ? await loadImg(blFile) : null;
    const nfP = nearMedian(pI), nfW = nearMedian(wI), nfB = bI ? nearMedian(bI) : NaN;
    // Near-field medians of the runtime's albedo, decoded light and AO (per-pixel ratios).
    const nfA: number[] = [], nfL: number[] = [], nfAO: number[] = [];
    for (let y = Math.floor(NEAR_FIELD.y[0] * pI.h); y < Math.floor(NEAR_FIELD.y[1] * pI.h); y += 2)
      for (let x = Math.floor(NEAR_FIELD.x[0] * pI.w); x < Math.floor(NEAR_FIELD.x[1] * pI.w); x += 2) {
        const i = y * pI.w + x;
        nfA.push(pI.x[i] / P.e / (wI.x[i] / W.e));
        const j = (y * Lr.w + x) * Lr.ch;
        const L = bakedLDecode(Lr.d[j], Lr.d[j + 1], Lr.d[j + 2]);
        if (L !== null) nfL.push(L);
        if (Ar.d[j + 2] > 128) nfAO.push(Ar.d[j] / 255);
      }
    const rows = points.map((p, k) => {
      const s = info[k].screen;
      const xP = blockMean(pI, s), xW = blockMean(wI, s);
      const aRt = xP / P.e / (xW / W.e);
      const L = rawMedian(Lr, s, (d, i) => bakedLDecode(d[i], d[i + 1], d[i + 2]));
      const ao = rawMedian(Ar, s, (d, i) => (d[i + 2] > 128 ? d[i] / 255 : null));
      const gAo = ao === null ? null : 1 - G.darken * Math.pow(1 - ao, G.power);
      const rt = xP / nfP;
      const bl = bI ? blockMean(bI, s) / nfB : NaN;
      return {
        id: p.id, material: info[k].material, L, aRt: +aRt.toPrecision(4), ao: ao === null ? null : +ao.toFixed(3), gAo: gAo === null ? null : +gAo.toFixed(3),
        rt: +rt.toFixed(4), bl: +bl.toFixed(4), ratio: +(rt / bl).toFixed(3),
        // Blender albedo up to a constant (bl / L) and the runtime's (rt / L): their ratio is the albedo part of `ratio`.
        aBlRel: L ? +(bl / L).toPrecision(4) : null, aRtRel: L ? +(rt / L).toPrecision(4) : null,
      };
    });
    out[id] = {
      exposure: { preview: P.e, white: W.e },
      nearField: { previewLin: +(nfP / P.e).toPrecision(4), whiteLin: +(nfW / W.e).toPrecision(4), albedo: +med(nfA).toPrecision(4), L: +med(nfL).toPrecision(4), ao: +med(nfAO).toFixed(3), blenderX: +nfB.toPrecision(4) },
      points: rows,
    };
    console.log(`${id}  near field: lin ${(nfP / P.e).toPrecision(4)}  albedo ${med(nfA).toPrecision(3)}  L ${med(nfL).toPrecision(3)}  ao ${med(nfAO).toFixed(3)}`);
    for (const r of rows) console.log(`  ${r.id.padEnd(16)} ${String(r.material).padEnd(20)} L ${r.L?.toPrecision(4)}  a_rt ${r.aRt}  ao ${r.ao} g_ao ${r.gAo}  rt ${r.rt} bl ${r.bl} ratio ${r.ratio}`);
  }
} finally {
  await browser.close();
  await served.close();
}
const jf = resolve(REPO, args.includes("--json") ? args[args.indexOf("--json") + 1] : "scorer/out/fixed_points_stages.json");
mkdirSync(dirname(jf), { recursive: true });
writeFileSync(jf, JSON.stringify({ schema: "hp-fixed-point-stages/1", measuredAt: new Date().toISOString(), cameras: out }, null, 2) + "\n");
