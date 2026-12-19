// fe-margin (D191): every WGSL module the page creates up to `ready` + lighting complete + a short tour, with its
// label, for diffing the shaders of two builds (deterministic; no timing). Usage: tsx shaderdump.ts <url> <out.json> [tourS=6]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
declare const GPUDevice: any;
const [url, out, tourArg = "6"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  const S: any[] = ((window as any).__shaders = []);
  const P: any[] = ((window as any).__pipes = []);
  const o = GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (d: any) {
    const m = o.call(this, d);
    m.__i = S.length;
    S.push({ label: d.label ?? "", code: d.code });
    return m;
  };
  for (const k of ["createRenderPipeline", "createRenderPipelineAsync"]) {
    const f = GPUDevice.prototype[k];
    GPUDevice.prototype[k] = function (d: any) {
      P.push({ label: d.label ?? "", vs: d.vertex?.module?.__i ?? -1, fs: d.fragment?.module?.__i ?? -1, buffers: (d.vertex?.buffers ?? []).length, t: performance.now() });
      return f.call(this, d);
    };
  }
});
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
const nReady = await page.evaluate(() => window.__pipes.length);
await page.selectOption('[data-testid="camera-mode"]', "tour");
await page.selectOption('[data-testid="time-speed"]', "60");
if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
await page.waitForTimeout(Number(tourArg) * 1000);
const d = await page.evaluate(() => ({ shaders: window.__shaders, pipes: window.__pipes }));
await browser.close();
writeFileSync(out, JSON.stringify({ url, nReady, ...d }));
console.log(JSON.stringify({ shaders: d.shaders.length, pipes: d.pipes.length, pipesAtReady: nReady }));
