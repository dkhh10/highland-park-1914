// Ceiling diagnosis: dumps what the viewer draws at a matched camera at t = 1800 s (men posed, flow parts, tools)
// for the Cycles scene (pt_render.py). Same URL, waits and seed as scorer/ui/render.ts, plus ?diag=who (the crowd's
// near-man record). The build is the working tree with expose.patch applied by the caller (window.__hpWorld under
// ?diag=who; nothing else), written to build/ceiling/dist so the clean dist/ui of the plates is not touched.
//
//   git apply renders/dev/ceiling/scripts/expose.patch
//   npx tsx renders/dev/ceiling/scripts/dump.ts --views R001:A,R002:B --out build/ceiling/dump [--skip-build]
//   git apply -R renders/dev/ceiling/scripts/expose.patch
//
// Writes <out>/<view>.json (men buffers base64, geometry library, instances, inventory) and <out>/<view>.png (the
// canvas at the dump frame, to check it is the plate's frame).

declare const window: any;

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launchChrome, REPO, UI_CONFIG } from "../../../../scorer/ui/harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}
const views = (arg("views", "R001:A") as string).split(",").map((s) => s.split(":") as [string, "A" | "B"]);
const outDir = resolve(REPO, arg("out", "build/ceiling/dump") as string);
const DIST = resolve(REPO, "build/ceiling/dist");
mkdirSync(outDir, { recursive: true });

const esbuild = await import("esbuild");
const bundle = await esbuild.build({ entryPoints: [resolve(REPO, "renders/dev/ceiling/scripts/page_dump.ts")], bundle: true, format: "iife", write: false, platform: "browser", target: "es2022", logLevel: "error" });
const code = bundle.outputFiles[0].text;

const vite = await import("vite");
if (!process.argv.includes("--skip-build")) await vite.build({ configFile: UI_CONFIG, logLevel: "error", build: { outDir: DIST, emptyOutDir: true } });
const server = await vite.preview({ configFile: UI_CONFIG, logLevel: "error", build: { outDir: DIST }, preview: { port: 0, host: "127.0.0.1", strictPort: false } });
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error("no preview url");
const { browser } = await launchChrome();
try {
  for (const [cam, state] of views) {
    const camFile = (await import(resolve(REPO, "world/cameras", `${cam}.json`), { with: { type: "json" } })).default as { sensorAspect?: number };
    const width = 1600, height = Math.round(width / (camFile.sensorAspect ?? 1.5));
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: cam, photo: "1", diag: "who" });
    const t0 = Date.now();
    await page.goto(`${url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction((t: number) => window.__hp.simNow() >= t, 1800 * 1000, { timeout: 180000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    await page.addScriptTag({ content: code });
    const info = await page.evaluate(() => ({ now: window.__hp.simNow(), hash: null, cam: window.__hp.cameraPose(), scene: window.__hp.scene() }));
    const hash = await page.evaluate(() => window.__hp.stateHash());
    const d = await page.evaluate(() => window.__ceilDump());
    const who = await page.evaluate(() => window.__hpCrowdWho());
    const shot = await page.locator("canvas#world").screenshot();
    writeFileSync(resolve(outDir, `${cam}.png`), shot);
    writeFileSync(resolve(outDir, `${cam}.json`), JSON.stringify({ view: cam, state, simNowMs: info.now, stateHash: hash, cameraPose: info.cam, crowdStats: (info.scene as { crowd?: unknown }).crowd, who, ...d }));
    const men = d as { men: { near: { nt: number; nv: number }; far: { nt: number; nv: number }; log: unknown[] }; insts: unknown[]; geos: Record<string, unknown> };
    console.log(`${cam} ${state}: hash ${hash} t ${info.now} men ${men.men.log.length} (near tris ${men.men.near.nt}, far tris ${men.men.far.nt}) geos ${Object.keys(men.geos).length} insts ${men.insts.length} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise<void>((ok) => server.httpServer.close(() => ok()));
}
