// fe-margin, QA round 18 N2 (30 fps state after an immediate re-measure): runs the check_perf tour sequence
// (vsync on, as the scorer: 2560x1440, state B, tours at 60x of SECS s on WebGPU high, medium, low, then WebGL2
// medium) in a fresh headless Chrome, then again after GAP1 s, then after GAP2 s. Per tour: frames, frames > 25 ms,
// CPU work median, and GPU utilisation (ioreg) sampled during the tour. Usage: tsx remeasure.ts <url> <out.json> [secs=20] [gap1=10] [gap2=90]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [url, out, secsArg = "20", g1 = "10", g2 = "90"] = process.argv.slice(2);
const secs = Number(secsArg);
const gpuUtil = () => { try { const s = execFileSync("ioreg", ["-r", "-d", "1", "-w", "0", "-c", "IOAccelerator"], { encoding: "utf8" }); return +(s.match(/"Device Utilization %"=(\d+)/)?.[1] ?? NaN); } catch { return NaN; } };
const therm = () => +execFileSync("notifyutil", ["-g", "com.apple.system.thermalpressurelevel"], { encoding: "utf8" }).trim().split(" ").pop()!;
async function session(label: string) {
  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
  const page = await (await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 })).newPage();
  await page.addInitScript({ content: "(() => { const P = (window.__tp = { t: [] }); let last = -1; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); }); })();" });
  const tours: any[] = [];
  for (const [tier, r] of [["high", ""], ["medium", ""], ["low", ""], ["medium", "&renderer=webgl2"]]) {
    await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=${tier}${r}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
    await page.selectOption('[data-testid="camera-mode"]', "tour");
    await page.selectOption('[data-testid="time-speed"]', "60");
    if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
    await page.evaluate(() => (document as any).activeElement?.blur?.());
    await page.waitForTimeout(2000);
    const n0 = await page.evaluate(() => window.__tp.t.length);
    const util: number[] = [];
    const t0 = Date.now();
    while (Date.now() - t0 < secs * 1000) { await page.waitForTimeout(2000); util.push(gpuUtil()); }
    const t = await page.evaluate((n: number) => window.__tp.t.slice(n - 1), n0);
    const ft: number[] = []; for (let i = 1; i < t.length; i++) ft.push(t[i] - t[i - 1]);
    const row = { tier, renderer: r ? "webgl2" : "webgpu", frames: ft.length, over25: ft.filter((x) => x > 25).length, gpuUtil: util, therm: therm() };
    console.log(label, JSON.stringify(row));
    tours.push(row);
  }
  await browser.close();
  return { label, at: new Date().toISOString(), tours };
}
const res = [await session("run1")];
await new Promise((r) => setTimeout(r, Number(g1) * 1000));
res.push(await session(`run2 (after ${g1} s)`));
await new Promise((r) => setTimeout(r, Number(g2) * 1000));
res.push(await session(`run3 (after ${g2} s)`));
writeFileSync(out, JSON.stringify(res, null, 1));
