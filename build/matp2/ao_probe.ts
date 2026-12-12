// Item 4 diagnosis: runtime baked AO (debug 5) at world points against the alpha of the shipped
// instance atlas (assets/light/shop_se.inst.lm.webp) at the atlas UV the runtime samples.
//   npx tsx build/matp2/ao_probe.ts R001 x,y,z [x,y,z ...]
declare const window: any;
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { openMatched } from "../../scorer/ui/fixed_points";

const id = process.argv[2];
const pts = process.argv.slice(3).filter((a) => a.includes(",")).map((s) => s.split(",").map(Number) as [number, number, number]);
const served = await buildAndServe({ skipBuild: true });
const { browser } = await launchChrome();
try {
  const { page } = await openMatched(browser, served.url, id, 1200);
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, bakedL: true }));
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  const info = (await page.evaluate((p: [number, number, number][]) => window.__hp.lightPoints({ points: p }), pts)) as { screen: [number, number]; visible: boolean; material: string | null; instAtlasUV: [number, number] | null }[];
  const meta = JSON.parse(readFileSync(resolve(REPO, "assets/light/shop_se.lightmap.json"), "utf8"));
  const f = resolve(REPO, meta.atlases.inst.file ?? "assets/light/shop_se.inst.lm.webp");
  const { data, info: im } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let k = 0; k < pts.length; k++) {
    const r = info[k];
    let alpha: number | null = null;
    if (r.instAtlasUV) {
      const x = Math.min(im.width - 1, Math.floor(r.instAtlasUV[0] * im.width));
      const y = Math.min(im.height - 1, Math.floor(r.instAtlasUV[1] * im.height));
      alpha = data[(y * im.width + x) * 4 + 3] / 255;
    }
    console.log(pts[k].join(","), r.material, "visible", r.visible, "atlasUV", r.instAtlasUV?.map((v) => +v.toFixed(5)), "webp alpha", alpha);
  }
  console.log("atlas file", f, im.width, im.height);
} finally {
  await browser.close();
  await served.close();
}
