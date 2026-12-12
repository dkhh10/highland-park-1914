// Light bake 14, item 2: where does mat.env.concrete carry low baked AO? For each camera a grid of
// screen points is ray-picked in the runtime (baked-only view); at every concrete hit the runtime's
// baked AO (lit.ts debug output 5) is read from the screen, and the alpha of the shipped instance
// atlas at the atlas UV the runtime samples (CPU decode). Hits are grouped by plant position
// (X, Z in ft; facade = X 740-742) and by atlas texel.
//   npx tsx build/bake14/pier_probe.ts [R001,R108] [--skip-build] [--out file.json]
declare const window: any;
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { openMatched } from "../../scorer/ui/fixed_points";

const args = process.argv.slice(2);
const cams = (args[0] && !args[0].startsWith("--") ? args[0] : "R001,R108").split(",");
const outF = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
const FT = 0.3048;
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const meta = JSON.parse(readFileSync(resolve(REPO, "assets/light/shop_se.lightmap.json"), "utf8"));
const atlas = await sharp(resolve(REPO, meta.atlases.inst.file ?? "assets/light/shop_se.inst.lm.webp")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const frames = () => "new Promise((ok) => { let n = 0; const f = () => (++n >= 8 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })";
const report: Record<string, unknown[]> = {};
try {
  for (const id of cams) {
    const { page } = await openMatched(browser, served.url, id, 1200);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, bakedAO: true }));
    await page.evaluate(frames());
    const aoPng = await page.locator("canvas#world").screenshot({ type: "png" });
    const ao = await sharp(aoPng).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const picks: [number, number][] = [];
    for (let j = 0; j < 80; j++) for (let i = 0; i < 120; i++) picks.push([(i + 0.5) / 120, (j + 0.5) / 80]);
    const hits = (await page.evaluate((q: [number, number][]) => window.__hp.lightPoints({ pick: q }), picks)) as { material: string | null; point?: [number, number, number] }[];
    const conc: { f: [number, number]; p: [number, number, number] }[] = [];
    hits.forEach((h, k) => { if (h.material === "mat.env.concrete" && h.point) conc.push({ f: picks[k], p: h.point }); });
    // pull the surface point 1 cm toward the camera so the visibility test of lightPoints passes
    const info = (await page.evaluate((p: [number, number, number][]) => window.__hp.lightPoints({ points: p }), conc.map((c) => c.p))) as { instAtlasUV: [number, number] | null }[];
    const rows = conc.map((c, k) => {
      const x = Math.min(ao.info.width - 1, Math.round(c.f[0] * ao.info.width - 0.5));
      const y = Math.min(ao.info.height - 1, Math.round(c.f[1] * ao.info.height - 0.5));
      const i = (y * ao.info.width + x) * 3;
      const rtAO = ao.data[i + 2] > 128 ? ao.data[i] / 255 : -1;
      const uv = info[k]?.instAtlasUV ?? null;
      let alpha: number | null = null, tx: [number, number] | null = null;
      if (uv) {
        tx = [Math.min(atlas.info.width - 1, Math.floor(uv[0] * atlas.info.width)), Math.min(atlas.info.height - 1, Math.floor(uv[1] * atlas.info.height))];
        alpha = atlas.data[(tx[1] * atlas.info.width + tx[0]) * 4 + 3] / 255;
      }
      return { X: +(c.p[0] / FT).toFixed(1), Y: +(-c.p[2] / FT).toFixed(1), Z: +(c.p[1] / FT).toFixed(1), rtAO: +rtAO.toFixed(3), atlasAlpha: alpha, texel: tx };
    });
    report[id] = rows;
    const groups: Record<string, number[]> = {};
    for (const r of rows) {
      const key = r.X > 739 && r.X < 743 ? `facade X~741, Z ${Math.floor(r.Z / 8) * 8}-${Math.floor(r.Z / 8) * 8 + 8} ft` : r.Z < 0.5 ? "floor (Z~0)" : `other X ${Math.floor(r.X / 20) * 20}s`;
      (groups[key] ??= []).push(r.rtAO);
    }
    const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
    console.log(`${id}: ${rows.length} concrete hits`);
    for (const [k, v] of Object.entries(groups).sort()) console.log(`  ${k.padEnd(34)} n ${String(v.length).padStart(4)}  runtime baked AO median ${med(v).toFixed(3)}  min ${Math.min(...v).toFixed(3)}  max ${Math.max(...v).toFixed(3)}`);
    const fac = rows.filter((r) => r.X > 739 && r.X < 743);
    for (const r of fac.filter((_, k) => k % Math.max(1, Math.floor(fac.length / 12)) === 0)) console.log("   ", JSON.stringify(r));
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
if (outF) writeFileSync(outF, JSON.stringify(report, null, 1) + "\n");
