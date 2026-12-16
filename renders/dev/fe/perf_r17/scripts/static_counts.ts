// Static counts per tier (diagnosis only): after ready and the same 60x tour as check_perf, reads
// three's renderer.info.memory (textures, texturesSize, programs, programsSize), the compiled
// programs (count, code bytes, texture sample calls in vertex and fragment code), and the maximum
// draw calls and triangles seen by __hp.render() / scene().cameraPass during the tour.
// Usage: tsx static_counts.ts <baseUrl> <out.json> [secs=20]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [base, out, secsArg = "20"] = process.argv.slice(2);
const secs = Number(secsArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f);" });
const page = await ctx.newPage();
const res: any = { base, browser: browser.version(), runs: [] };
for (const [tier, rend] of [["high", ""], ["medium", ""], ["low", ""], ["medium", "&renderer=webgl2"]] as const) {
  await page.goto(`${base}?state=B&slice=magneto&seed=1&tier=${tier}${rend}&diag=perf`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', "60");
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  let maxDraw = 0, maxTri = 0, maxCpDraw = 0, maxCpTri = 0;
  const end = Date.now() + (2 + secs) * 1000;
  while (Date.now() < end) {
    await page.waitForTimeout(1000);
    const s = await page.evaluate(() => ({ r: window.__hp.render(), cp: window.__hp.scene().cameraPass }));
    maxDraw = Math.max(maxDraw, s.r.drawCalls); maxTri = Math.max(maxTri, s.r.triangles); maxCpDraw = Math.max(maxCpDraw, s.cp.drawCalls); maxCpTri = Math.max(maxCpTri, s.cp.triangles);
  }
  const st = await page.evaluate(() => {
    const r = window.__hpDiagRenderer;
    const mem = { ...r.info.memory };
    const progs = r._pipelines?.programs ?? {};
    const wgsl = /\btextureSample\w*\s*\(|\btextureLoad\s*\(/g;
    const glsl = /\btexture(?:Lod|Grad|Offset|Proj|ProjLod|LodOffset|GradOffset)?\s*\(|\btexelFetch(?:Offset)?\s*\(/g;
    const count = (m: Map<string, any> | undefined) => {
      let n = 0, bytes = 0, samples = 0, maxSamples = 0;
      for (const [, stage] of m ?? new Map()) {
        const code: string = stage.code ?? "";
        const k = (code.match(wgsl)?.length ?? 0) + (code.match(glsl)?.length ?? 0);
        n++; bytes += code.length; samples += k; maxSamples = Math.max(maxSamples, k);
      }
      return { programs: n, codeBytes: bytes, textureSamples: samples, maxSamplesInOne: maxSamples };
    };
    return { mem, vertex: count(progs.vertex), fragment: count(progs.fragment), render: window.__hp.render(), warm: window.__hp.scene().warm, loadStage: window.__hp.lighting().loadStage };
  });
  await page.click('[data-testid="time-play"]');
  res.runs.push({ tier, backend: st.render.backend, maxDrawCallsInfo: maxDraw, maxTrianglesInfo: maxTri, maxDrawCallsCameraPass: maxCpDraw, maxTrianglesCameraPass: maxCpTri, ...st });
  console.log(tier, st.render.backend, maxDraw, maxTri, JSON.stringify(st.mem), JSON.stringify(st.vertex), JSON.stringify(st.fragment));
}
await browser.close();
writeFileSync(out, JSON.stringify(res, null, 1));
