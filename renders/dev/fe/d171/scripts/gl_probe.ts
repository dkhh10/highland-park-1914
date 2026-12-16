// Part 2 probe (diagnosis only): on a served build, counts per rAF frame the WebGL2 programs linked,
// programs used for the first time, shaders compiled, texture uploads (and bytes) and textures bound
// for the first time, and the ms spent in synchronous GL queries; plus the frame's own time. Runs the
// same tour steps as scorer/ui/check_perf.ts (tour camera, 60x, play, 2 s warm-up, then `secs`).
// Usage: tsx gl_probe.ts <baseUrl> <out.json> [renderer=webgl2|webgpu] [loads=2] [secs=20] [extraQuery] (D171 copy: extraQuery added)
// Each invocation launches one fresh Chrome (as check_perf does) and loads the page `loads` times in it.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;

const [base, out, renderer = "webgl2", loadsArg = "2", secsArg = "20", extra = ""] = process.argv.slice(2);
const loads = Number(loadsArg), secs = Number(secsArg);

const INIT = readFileSync(new URL("./init_gl.js", import.meta.url), "utf8");

async function waitReady(page: any) {
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
}

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: INIT });
const page = await ctx.newPage();
const result: any = { base, renderer, browser: browser.version(), loads: [] };
for (let L = 0; L < loads; L++) {
  const url = `${base}?state=B&slice=magneto&seed=1&tier=medium${renderer === "webgl2" ? "&renderer=webgl2" : ""}${extra}`;
  await page.goto(url);
  await waitReady(page);
  const atReady = await page.evaluate(() => ({ frame: window.__pf.frame, ev: window.__pf.ev.length, t: performance.now(), timing: window.__hp.timing(), render: window.__hp.render(), warm: window.__hp.scene().warm, loadStage: window.__hp.lighting().loadStage }));
  // Same steps as check_perf tour().
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', "60");
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  await page.waitForTimeout(2000);
  const atTour = await page.evaluate(() => ({ frame: window.__pf.frame, t: performance.now(), warm: window.__hp.scene().warm, loadStage: window.__hp.lighting().loadStage }));
  await page.waitForTimeout(secs * 1000);
  const end = await page.evaluate(() => ({ frame: window.__pf.frame, frameT: window.__pf.frameT, ev: window.__pf.ev, nProg: window.__pf.nProg, nTex: window.__pf.nTex, warm: window.__hp.scene().warm, loadStage: window.__hp.lighting().loadStage, render: window.__hp.render() }));
  await page.click('[data-testid="time-play"]');
  // Per-frame table from ready to the end: frame i's time = frameT[i] - frameT[i-1] (rAF callback spacing).
  const ft = end.frameT as number[];
  const perFrame: any[] = [];
  const byF = new Map<number, any[]>();
  for (const e of end.ev) if (e.f >= atReady.frame) (byF.get(e.f) ?? byF.set(e.f, []).get(e.f)!).push(e);
  for (let f = atReady.frame; f < end.frame; f++) {
    const evs = byF.get(f) ?? [];
    const c = (p: string) => evs.filter((e) => e.k.startsWith(p));
    const ms = f >= 1 && ft[f] !== undefined && ft[f - 1] !== undefined ? +(ft[f] - ft[f - 1]).toFixed(2) : null;
    // f counts rAF callbacks; the GL calls made inside callback number f carry frame f. Its time is
    // the spacing to the next callback (ft[f] - ft[f-1] in 0-based arrays: callback f is ft[f-1]).
    const frameMs = ft[f] !== undefined && ft[f - 1] !== undefined ? +(ft[f] - ft[f - 1]).toFixed(2) : null;
    perFrame.push({ f, sinceReady: f - atReady.frame, tourIdx: f - atTour.frame, frameMs, links: c("link").length, compiles: c("compile").length, firstUse: c("useFirst").length, uploads: c("upload").length, uploadBytes: c("upload").reduce((s, e) => s + (e.x ?? 0), 0), allocs: c("alloc").length, texFirst: c("texFirst").length, syncMs: +c("sync:").reduce((s, e) => s + e.ms, 0).toFixed(2), linkMs: +c("link").reduce((s, e) => s + e.ms, 0).toFixed(2), useFirstMs: +c("useFirst").reduce((s, e) => s + e.ms, 0).toFixed(2), uploadMs: +c("upload").reduce((s, e) => s + e.ms, 0).toFixed(2) });
    void ms;
  }
  const inTour = perFrame.filter((r) => r.tourIdx >= 0);
  const sum = (rows: any[], k: string) => rows.reduce((s, r) => s + (r[k] ?? 0), 0);
  const long = inTour.filter((r) => (r.frameMs ?? 0) > 25);
  const sortedMs = inTour.map((r) => r.frameMs ?? 0).filter((x) => x > 0).sort((a, b) => a - b);
  const slow = sortedMs.slice(Math.floor(sortedMs.length * 0.99));
  result.loads.push({
    load: L + 1, atReady, atTour: { frame: atTour.frame, warm: atTour.warm, loadStage: atTour.loadStage }, endWarm: end.warm, endLoadStage: end.loadStage, render: end.render,
    totals: { programsLinkedWholePage: end.nProg, texturesBoundWholePage: end.nTex },
    readyToTour: { frames: atTour.frame - atReady.frame, links: sum(perFrame.filter((r) => r.tourIdx < 0), "links"), firstUse: sum(perFrame.filter((r) => r.tourIdx < 0), "firstUse"), uploads: sum(perFrame.filter((r) => r.tourIdx < 0), "uploads"), texFirst: sum(perFrame.filter((r) => r.tourIdx < 0), "texFirst") },
    tour: { frames: inTour.length, links: sum(inTour, "links"), compiles: sum(inTour, "compiles"), firstUse: sum(inTour, "firstUse"), uploads: sum(inTour, "uploads"), uploadBytes: sum(inTour, "uploadBytes"), texFirst: sum(inTour, "texFirst"), syncMs: +sum(inTour, "syncMs").toFixed(1),
      first250: { links: sum(inTour.slice(0, 250), "links"), firstUse: sum(inTour.slice(0, 250), "firstUse"), uploads: sum(inTour.slice(0, 250), "uploads"), texFirst: sum(inTour.slice(0, 250), "texFirst") },
      maxMs: sortedMs[sortedMs.length - 1], low1Fps: slow.length ? +(1000 / (slow.reduce((s, x) => s + x, 0) / slow.length)).toFixed(2) : null, over25: long.length, over100: inTour.filter((r) => (r.frameMs ?? 0) > 100).length,
      longWithFirstUse: long.filter((r) => r.firstUse > 0 || r.links > 0).length, longWithUpload: long.filter((r) => r.uploads > 0 || r.texFirst > 0).length, longWithNeither: long.filter((r) => !(r.firstUse > 0 || r.links > 0 || r.uploads > 0 || r.texFirst > 0)).length },
    syncByKindInTour: (() => { const o: Record<string, { n: number; ms: number; max: number }> = {}; for (const e of end.ev) if (e.f >= atTour.frame && e.k.startsWith("sync:")) { const x = (o[e.k.slice(5)] ??= { n: 0, ms: 0, max: 0 }); x.n++; x.ms = +(x.ms + e.ms).toFixed(2); x.max = Math.max(x.max, e.ms); } return o; })(),
    longFrames: long.map((r) => ({ tourIdx: r.tourIdx, ms: r.frameMs, links: r.links, firstUse: r.firstUse, uploads: r.uploads, texFirst: r.texFirst, syncMs: r.syncMs })),
    perFrameEvents: perFrame.filter((r) => r.links || r.firstUse || r.uploads || r.texFirst || r.compiles || r.allocs || (r.frameMs ?? 0) > 25),
  });
  await page.goto("about:blank");
  // New rAF/GL wrappers come with the next document (addInitScript); counters restart per load.
}
await browser.close();
writeFileSync(out, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result.loads.map((l: any) => ({ load: l.load, readyToTour: l.readyToTour, tour: l.tour, warmAtReady: l.atReady.warm.preShow, buildCap: l.atTour.warm.buildCap, loadStageAtTour: l.atTour.loadStage })), null, 1));
