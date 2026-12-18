// Environment pass sawtooth-lod: camera-pass draw calls and triangles at R004 (high tier, State B, t 1800,
// crowd and flow off), total and for the sawtooth tile sets, at the tier's LOD bands and at diag envLod 0/1/2.
//   HP_URL=http://127.0.0.1:<port>/ npx tsx renders/dev/env/sawtooth_lod/scripts/draws.ts <tag>
declare const window: any;
import { launchChrome } from "../../../../../scorer/ui/harness";
const tag = process.argv[2];
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 676 }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf", matched: "R004" });
  await page.goto(`${process.env.HP_URL}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  for (const envLod of [null, 0, 1, 2]) {
    await page.evaluate((l) => window.__hpDiag({ crowd: false, flow: false, envLod: l }), envLod);
    await page.evaluate(frames(10));
    const r = await page.evaluate(() => ({ render: window.__hp.render(), list: window.__hp.drawList() }));
    const tile = Object.entries(r.list as Record<string, { calls: number; triangles: number }>).filter(([k]) => k.includes("sawtooth"));
    console.log(JSON.stringify({ tag, envLod, drawCalls: r.render.drawCalls, triangles: r.render.triangles, tile }));
  }
} finally {
  await browser.close();
}
