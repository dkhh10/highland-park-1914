// fe-margin: draw order of one frame at a matched camera (backend.draw hooked): pass (render context label),
// object, material, renderOrder, instance count, triangles. Usage: tsx draworder.ts <url> <view R004:B> <out.json>
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
const [url, view, out] = process.argv.slice(2);
const [cam, st] = view.split(":");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 2560, height: 1440 } })).newPage();
await page.goto(`${url}?state=${st}&slice=magneto&seed=1&tier=high&t=1800&matched=${cam}&diag=perf&passes=1`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
await page.waitForTimeout(1000);
const r = await page.evaluate(async () => {
  const R = window.__hpDiagRenderer;
  const be = R.backend;
  const rows: any[] = [];
  const d0 = be.draw.bind(be);
  be.draw = (ro: any, info: any) => {
    const o = ro.object, m = ro.material, c = ro.context;
    const g = ro.geometry;
    const idx = g.index ? g.index.count : g.attributes.position?.count ?? 0;
    rows.push({ rt: c?.renderTarget ? `${c.width}x${c.height}${c.depthTexture && !c.textures?.length ? ":d" : ""}` : "canvas", ctx: c?.id, obj: o?.name ?? "", type: o?.type, mat: m?.name ?? m?.type, ro: o?.renderOrder ?? 0, inst: o?.count ?? 1, tris: Math.round(idx / 3), transparent: !!m?.transparent, depthWrite: m?.depthWrite, side: m?.side });
    return d0(ro, info);
  };
  await window.__hpBench(1);
  be.draw = d0;
  return rows;
});
writeFileSync(out, JSON.stringify(r));
await browser.close();
console.log(r.length);
