// Materials pass 2, item 4 diagnosis (runtime side only; no Blender run). For matched cameras:
// baked-only view, lit.ts debug output 7 (final albedo^(1/2.2)), materials picked on a grid of
// screen points (World.lightPoints pick). Per material: median 5x5 block albedo luminance, the
// median share of block pixels that are pure black (debug 7 draws transmissive glass and
// non-standard materials black), and the median ratio block-mean / block-mean-without-black.
//   npx tsx build/matp2/albedo_blocks.ts R001,R003,R108 [--skip-build] [--out file.json]
declare const window: any;
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";
import { openMatched, settle } from "../../scorer/ui/fixed_points";

const cams = (process.argv[2] ?? "R001,R003,R108").split(",");
const outF = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
const W = 1200;
const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
const result: Record<string, Record<string, { n: number; albedo: number; blackShare: number; blackFactor: number }>> = {};
try {
  for (const id of cams) {
    const { page, height } = await openMatched(browser, served.url, id, W);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, albedo: true }));
    await settle(page).catch(() => undefined);
    const png = await page.locator("canvas#world").screenshot({ type: "png" });
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const lum = (x: number, y: number) => {
      const i = (y * info.width + x) * 3;
      const lin = [0, 1, 2].map((k) => Math.pow(data[i + k] / 255, 2.2));
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    };
    const picks: [number, number][] = [];
    for (let gy = 0.02; gy < 0.99; gy += 0.012) for (let gx = 0.01; gx < 0.995; gx += 0.008) picks.push([gx, gy]);
    const hits = (await page.evaluate((q: [number, number][]) => window.__hp.lightPoints({ pick: q }), picks)) as { material: string | null; point?: [number, number, number] }[];
    // Baked AO the grime model reads (debug output 5: rgb = (AO, AO, 1), b = 1 when baked AO present).
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, bakedAO: true }));
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const aoPng = await page.locator("canvas#world").screenshot({ type: "png" });
    const ao = await sharp(aoPng).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, albedo: true }));
    const aoAt = (x: number, y: number) => {
      const i = (y * ao.info.width + x) * 3;
      return ao.data[i + 2] > 128 ? ao.data[i] / 255 : -1;
    };
    const aoPer: Record<string, number[]> = {};
    const hPer: Record<string, number[]> = {};
    const per: Record<string, { a: number[]; s: number[]; f: number[] }> = {};
    picks.forEach((p, k) => {
      const m = hits[k]?.material;
      if (!m) return;
      const cx = Math.round(p[0] * info.width - 0.5);
      const cy = Math.round(p[1] * info.height - 0.5);
      if (cx < 2 || cy < 2 || cx > info.width - 3 || cy > info.height - 3) return;
      let sum = 0, n = 0, sumNb = 0, nb = 0;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const v = lum(cx + dx, cy + dy);
          sum += v;
          n++;
          if (v > 0) {
            sumNb += v;
            nb++;
          }
        }
      (aoPer[m] ??= []).push(aoAt(cx, cy));
      if (process.env.SHOW && m === process.env.SHOW && Math.random() < 0.08) console.log(`   ${m} at`, hits[k]?.point?.map((v) => +v.toFixed(2)), "screen", p.map((v) => +v.toFixed(3)), "AO", aoAt(cx, cy).toFixed(3));
      if (hits[k]?.point) (hPer[m] ??= []).push(hits[k].point![1]);
      const e = (per[m] ??= { a: [], s: [], f: [] });
      e.a.push(sum / n);
      e.s.push(1 - nb / n);
      e.f.push(nb ? sum / n / (sumNb / nb) : 0);
    });
    const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
    result[id] = {};
    for (const [m, e] of Object.entries(per).sort((a, b) => b[1].a.length - a[1].a.length)) {
      const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
      result[id][m] = { n: e.a.length, albedo: +med(e.a).toFixed(4), blackShare: +mean(e.s).toFixed(3), blackFactor: +mean(e.f).toFixed(3), ao: +med(aoPer[m]).toFixed(3), height: hPer[m]?.length ? +med(hPer[m]).toFixed(2) : null } as never;
    }
    console.log(id, `(${W}x${height})`);
    for (const [m, r] of Object.entries(result[id]) as [string, any][]) console.log(`  ${m.padEnd(34)} n ${String(r.n).padStart(5)}  albedo ${r.albedo}  black share ${r.blackShare}  AO ${r.ao}  height ${r.height}`);
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
if (outF) writeFileSync(outF, JSON.stringify(result, null, 1) + "\n");
