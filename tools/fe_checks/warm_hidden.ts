// Frontend check (defect pass 2026-12-10, item 1): the load-time warm-up (World.drawWarm) must
// never present content a caller hid. While the world is still "streaming" (warm-up frames are
// drawn), every scene root is hidden through the check:photo hook (photoTest with a uniform field,
// grain off), and the presented canvas is sampled repeatedly. Each sample is compared pixel by
// pixel with a reference taken once the load is complete: the field is uniform and the photo pass
// is deterministic without grain, so any drawn object shows as a large difference.
//
//   npx tsx tools/fe_checks/warm_hidden.ts [--skip-build] [--renderer webgl2] [--samples 40] [--out <dir>]
//
// Prints JSON; exit 1 when a sample taken during warm-up frames differs, or when no warm-up frame
// happened while sampling (the check would prove nothing).

declare const window: any;
declare const document: any;
declare const Image: any;

import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const renderer = opt("--renderer");
const samples = Number(opt("--samples") ?? 40);
const outDir = opt("--out");
const W = 640;
const H = 400;
/** Largest per-channel difference (0..255) allowed between a sample and the reference. */
const TOL = 6;
const FIELD: [number, number, number] = [0.18, 0.18, 0.18];

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
let result: Record<string, unknown> = {};
let ok = false;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const decoder = await browser.newPage();
  // fe-first-draws: since pre-show the first view is warmed behind the loading screen and the load
  // stage is usually "complete" at ready, so no warm-up frame would be presented while sampling.
  // preshow=0 keeps the warm-up after ready: the same World.drawWarm code path (pre-show only
  // changes batch size and the build cap), so what this check proves is unchanged.
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", render: "1", photo: "1", preshow: "0" });
  if (renderer) q.set("renderer", renderer);
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000, polling: 50 });
  await page.evaluate((col: number[]) => window.__hp.photoTest({ exposure: 1, grain: false, field: col }), FIELD);
  const stageAtStart = await page.evaluate(() => ({ stage: window.__hp.lighting().loadStage, warm: window.__hp.scene().warm }));
  const shots: { png: Buffer; stage: string; warmFrames: number }[] = [];
  let prevFrames = stageAtStart.warm.frames as number;
  for (let i = 0; i < samples; i++) {
    const png = await page.locator("canvas#world").screenshot({ type: "png" });
    const s = await page.evaluate(() => ({ stage: window.__hp.lighting().loadStage, warm: window.__hp.scene().warm }));
    shots.push({ png, stage: s.stage, warmFrames: s.warm.frames - prevFrames });
    prevFrames = s.warm.frames;
    if (s.stage === "complete") break;
  }
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  const ref = await page.locator("canvas#world").screenshot({ type: "png" });
  const diff = async (a: Buffer, b: Buffer) =>
    (await decoder.evaluate(
      async ([da, db]: [string, string]) => {
        // No named inner functions: tsx wraps them in __name, which the page does not define.
        const [pa, pb] = (await Promise.all(
          [da, db].map(async (d) => {
            const img = new Image();
            img.src = `data:image/png;base64,${d}`;
            await img.decode();
            const cv = document.createElement("canvas");
            cv.width = img.width;
            cv.height = img.height;
            const ctx = cv.getContext("2d");
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(0, 0, img.width, img.height).data;
          }),
        )) as Uint8ClampedArray[];
        let max = 0;
        let over = 0;
        for (let i = 0; i < pa.length; i += 4) {
          const d = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2]));
          if (d > max) max = d;
          if (d > 6) over++;
        }
        return { max, over };
      },
      [a.toString("base64"), b.toString("base64")] as [string, string],
    )) as { max: number; over: number };
  const rows: { i: number; stage: string; warmFramesSincePrev: number; maxDiff: number; pixelsOver: number }[] = [];
  for (let i = 0; i < shots.length; i++) {
    const d = await diff(shots[i].png, ref);
    rows.push({ i, stage: shots[i].stage, warmFramesSincePrev: shots[i].warmFrames, maxDiff: d.max, pixelsOver: d.over });
    if (outDir && d.max > TOL) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(resolve(outDir, `warm_hidden_sample_${String(i).padStart(2, "0")}.png`), shots[i].png);
    }
  }
  if (outDir) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(resolve(outDir, "warm_hidden_reference.png"), ref);
  }
  const streaming = rows.filter((r) => r.stage === "streaming");
  const warmDuring = streaming.reduce((a, r) => a + r.warmFramesSincePrev, 0);
  const bad = rows.filter((r) => r.maxDiff > TOL);
  ok = bad.length === 0 && warmDuring > 0;
  const backend = (await page.evaluate(() => window.__hp.render().backend)) as string;
  result = { check: "warm_hidden", browser: how, backend, repo: REPO, stageAtStart: stageAtStart.stage, samples: rows.length, streamingSamples: streaming.length, warmFramesWhileSampling: warmDuring, tolerance: TOL, failingSamples: bad.length, pass: ok, rows };
} finally {
  await browser.close();
  await served.close();
}
console.log(JSON.stringify(result, null, 1));
process.exit(ok ? 0 : 1);
