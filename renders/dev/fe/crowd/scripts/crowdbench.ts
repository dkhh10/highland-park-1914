// fe-crowd: fixed-pose GPU cost of the crowd by paired in-page toggles (renders/dev/fe/margin/scripts/posebench.ts,
// plus the toggles). State B, high tier, WebGPU, 2560x1440, live render scale, sim paused, the check_perf tour's six
// poses (haze_cost/scripts/poses6.json). Per pose and rep the variants run in rotating order; each is a
// __hpBench(n) wall ms per frame (= max(CPU submit, GPU)). Toggles move meshes to layer 30, which no camera draws
// (colour, shadow or flash shadow): all = crowd as is; nofar = far (instanced) men off; nonear = near men off;
// none = both off; nearnoshadow = near men cast no shadow. Usage: tsx crowdbench.ts <url> <out.json> [n=90] [reps=4] [variants=all,nofar,nonear,none]
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const WT = decodeURIComponent(new URL("../../../../../", import.meta.url).pathname);
const [url, out, nArg = "90", repsArg = "4", vArg = "all,nofar,nonear,none"] = process.argv.slice(2);
const variants = vArg.split(",");
const n = Number(nArg), reps = Number(repsArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high&diag=perf&passes=1`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
await page.selectOption('[data-testid="camera-mode"]', "tour");
if (await page.evaluate(() => window.__hp.getState().time.running)) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
// capture the scene from the renderer's own render calls
await page.evaluate(() => {
  const r = window.__hpDiagRenderer;
  const o = r.render.bind(r);
  r.render = function (s: any, c: any) { if (s && s.isScene && s.children.length > 3) window.__sc = s; return o(s, c); };
  window.__crowdMode = (m: string) => {
    const s = window.__sc;
    if (!s) return "noscene";
    const far: any[] = [], near: any[] = [];
    s.traverse((x: any) => { if (x.userData?.crowdFar) far.push(x); });
    const g = far[0]?.parent;
    if (g) g.traverse((x: any) => { if (x.isSkinnedMesh) near.push(x); });
    for (const x of far) x.layers.set(m === "nofar" || m === "none" ? 30 : 0);
    for (const x of near) x.layers.set(m === "nonear" || m === "none" ? 30 : 0);
    // nearnoshadow: near men drawn in the colour pass but not into the key light's shadow map
    for (const x of near) { if (x.userData.__cs === undefined) x.userData.__cs = x.castShadow; x.castShadow = m === "nearnoshadow" ? false : x.userData.__cs; }
    return `${far.length} far sets, ${near.length} near meshes`;
  };
});
await page.evaluate(() => window.__hpBench(5));
console.log(await page.evaluate(() => window.__crowdMode("all")));
const P = JSON.parse(readFileSync(`${WT}renders/dev/fe/haze_cost/scripts/poses6.json`, "utf8"));
const rows: any[] = [];
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (let i = 0; i < P.length; i++) {
  const p = P[i];
  await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg ?? 70), p);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__crowdMode("all"));
  await page.evaluate(() => window.__hpBench(30));
  const st = await page.evaluate(() => { const c = window.__hp.scene().crowd; return { near: c.near, far: c.far }; });
  const row: any = { pose: i, crowd: st, ms: {}, cpu: {} };
  for (const v of variants) { row.ms[v] = []; row.cpu[v] = []; }
  for (let r = 0; r < reps; r++) {
    for (let k = 0; k < variants.length; k++) {
      const v = variants[(k + r) % variants.length];
      await page.evaluate((m: string) => window.__crowdMode(m), v);
      await page.evaluate(() => window.__hpBench(10));
      const b = await page.evaluate((m: number) => window.__hpBench(m), n);
      row.ms[v].push(b.msPerFrame);
      row.cpu[v].push(b.cpuMsPerFrame);
    }
  }
  await page.evaluate(() => window.__crowdMode("all"));
  row.median = Object.fromEntries(variants.map((v) => [v, med(row.ms[v])]));
  row.cpuMedian = Object.fromEntries(variants.map((v) => [v, med(row.cpu[v])]));
  console.log(JSON.stringify({ pose: i, crowd: st, median: row.median, cpu: row.cpuMedian }));
  rows.push(row);
}
await browser.close();
const mean = Object.fromEntries(variants.map((v) => [v, +(rows.reduce((a, r) => a + r.median[v], 0) / rows.length).toFixed(3)]));
console.log(JSON.stringify({ meanOfPoseMedians: mean }));
writeFileSync(out, JSON.stringify({ url, n, reps, variants, rows, mean }, null, 1));
