// Frontend check (defect pass 2026-12-10, item 1): the load-time warm-up (World.drawWarm) must
// never present content a caller hid. While warm-up frames are drawn, every scene root is hidden
// through the check:photo hook (photoTest with a uniform field, grain off), and the presented
// canvas is sampled repeatedly. Each sample is compared pixel by pixel with a reference taken once
// the load is complete: the field is uniform and the photo pass is deterministic without grain, so
// any drawn object shows as a large difference.
//
// Two cases (fe-first-draws):
// - "after-ready" (`preshow=0`): the warm-up runs after ready, capped, as before pre-show. Sampled
//   from ready until the load is complete.
// - "preshow" (default path, pre-show on): the first view is warmed before ready behind the
//   loading box, and the canvas is visible around that box, so pre-show frames are visitor
//   frames too. The hook is applied as soon as the world is built (before ready). Pre-show is
//   held open (`preshowhold=1`, diagnosis only) until HOLD_SAMPLES samples have been taken, so
//   samples before ready do not depend on machine load (fe-warm-case: on a busy machine pre-show
//   ended before the first sample). Then the hold is released and pre-show ends by its real rule:
//   the deadline (`preshowms`, set so short that it has always passed at release) or, if the
//   queue settled during the hold, queue empty. Sampling runs on until the load is complete.
//   The case requires HOLD_SAMPLES samples before ready with warm-up frames among them, and,
//   when pre-show ended by its deadline (work left over), warm-up frames after ready as well.
//
// - "standins" (fe-first-view, D121 ruling 2; default path, no photo hook): the men's render states
//   are built during pre-show on stand-ins (crowd.ts preallocate) and their bone textures filled when
//   the body files arrive. The crowd's draw audit (scene().crowd.hiddenDraws) counts every draw of a
//   stand-in, and of a far set whose bone texture is not filled, outside the warm-up, from load to
//   the end of the case: both must stay 0, with warm-up draws of them seen (the audit is live) and
//   every body ready at the end.
//
//   npx tsx tools/fe_checks/warm_hidden.ts [--skip-build] [--renderer webgl2] [--samples 40] [--out <dir>] [--cases after-ready,preshow,standins]
//
// Prints JSON; exit 1 when any sample differs, or when a case saw no warm-up frame in a phase it
// must cover (the check would prove nothing there).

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
const cases = (opt("--cases") ?? "after-ready,preshow,standins").split(",");
const W = 640;
const H = 400;
/** Largest per-channel difference (0..255) allowed between a sample and the reference. */
const TOL = 6;
const FIELD: [number, number, number] = [0.18, 0.18, 0.18];
/** Pre-show deadline for the "preshow" case (ms after navigation): passed by the time the hold is released. */
const PRESHOW_MS = 1;
/** Samples taken while pre-show is held open (all before ready by construction). */
const HOLD_SAMPLES = 6;

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const results: Record<string, unknown>[] = [];
let ok = true;
try {
  const decoder = await browser.newPage();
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

  for (const name of cases) {
    if (name === "standins") {
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1" });
      if (renderer) q.set("renderer", renderer);
      await page.goto(`${served.url}?${q}`);
      await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000, polling: 50 });
      await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
      // The men drawn for a while (bodies fade in), then the audit is read.
      await page.waitForFunction(() => (window.__hp.scene().crowd?.bodiesReady?.length ?? 0) >= 5, null, { timeout: 300000, polling: 250 }).catch(() => null);
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 60 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const r = (await page.evaluate(() => {
        const c = window.__hp.scene().crowd;
        return { hiddenDraws: c.hiddenDraws ?? null, bodiesReady: c.bodiesReady, bodiesFailed: c.bodiesFailed, far: c.far, near: c.near, gate: window.__hp.scene().warm.gate ?? null, preShow: window.__hp.scene().warm.preShow };
      })) as { hiddenDraws: { standIn: number; unfilled: number; warm: number } | null; bodiesReady: string[]; bodiesFailed: string[]; far: number; near: number; gate: unknown; preShow: unknown };
      const h = r.hiddenDraws;
      const caseOk = !!h && h.standIn === 0 && h.unfilled === 0 && h.warm > 0 && r.bodiesReady.length >= 5 && r.far + r.near > 0;
      if (!caseOk) ok = false;
      const backend = (await page.evaluate(() => window.__hp.render().backend)) as string;
      results.push({ case: name, backend, ...r, pass: caseOk });
      await page.close();
      continue;
    }
    const pre = name === "preshow";
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", render: "1", photo: "1" });
    if (pre) {
      q.set("preshowms", String(PRESHOW_MS));
      q.set("preshowhold", "1");
    }
    else q.set("preshow", "0");
    if (renderer) q.set("renderer", renderer);
    await page.goto(`${served.url}?${q}`);
    // The hook needs the world's geometry; in the preshow case this is before ready.
    if (pre) await page.waitForFunction(() => window.__hp?.scene().built, null, { timeout: 180000, polling: 20 });
    else await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000, polling: 50 });
    await page.evaluate((col: number[]) => window.__hp.photoTest({ exposure: 1, grain: false, field: col }), FIELD);
    const read = () => page.evaluate(() => ({ stage: window.__hp.lighting().loadStage, ready: window.__hp.getState().load.phase === "ready", warm: window.__hp.scene().warm }));
    const start = await read();
    const shots: { png: Buffer; stage: string; ready: boolean; warmFrames: number }[] = [];
    let prevFrames = start.warm.frames as number;
    for (let i = 0; i < samples; i++) {
      const png = await page.locator("canvas#world").screenshot({ type: "png" });
      const s = await read();
      shots.push({ png, stage: s.stage, ready: s.ready, warmFrames: s.warm.frames - prevFrames });
      prevFrames = s.warm.frames;
      if (pre && i === HOLD_SAMPLES - 1) await page.evaluate(() => window.__hpReleasePreShow());
      if (s.stage === "complete" && s.ready && (!pre || i >= HOLD_SAMPLES - 1)) break;
    }
    if (pre) await page.evaluate(() => window.__hpReleasePreShow?.()); // --samples below HOLD_SAMPLES
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const ref = await page.locator("canvas#world").screenshot({ type: "png" });
    const preShow = (await page.evaluate(() => window.__hp.scene().warm.preShow)) as unknown;
    const rows: { i: number; stage: string; ready: boolean; warmFramesSincePrev: number; maxDiff: number; pixelsOver: number }[] = [];
    for (let i = 0; i < shots.length; i++) {
      const d = await diff(shots[i].png, ref);
      rows.push({ i, stage: shots[i].stage, ready: shots[i].ready, warmFramesSincePrev: shots[i].warmFrames, maxDiff: d.max, pixelsOver: d.over });
      if (outDir && d.max > TOL) {
        mkdirSync(outDir, { recursive: true });
        writeFileSync(resolve(outDir, `warm_hidden_${name}_sample_${String(i).padStart(2, "0")}.png`), shots[i].png);
      }
    }
    if (outDir) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(resolve(outDir, `warm_hidden_${name}_reference.png`), ref);
    }
    // A sample's warm frames happened between the previous sample and this one; attributed to the
    // phase of this sample (a sample straddling ready counts as ready: conservative for "before").
    const warmBefore = rows.filter((r) => !r.ready).reduce((a, r) => a + r.warmFramesSincePrev, 0);
    const warmAfter = rows.filter((r) => r.ready && r.stage === "streaming").reduce((a, r) => a + r.warmFramesSincePrev, 0);
    const bad = rows.filter((r) => r.maxDiff > TOL);
    const before = rows.filter((r) => !r.ready).length;
    const timedOut = !!(preShow as { timedOut?: boolean } | null)?.timedOut;
    const caseOk = pre ? bad.length === 0 && before >= HOLD_SAMPLES && warmBefore > 0 && (!timedOut || warmAfter > 0) : bad.length === 0 && warmAfter > 0;
    if (!caseOk) ok = false;
    const backend = (await page.evaluate(() => window.__hp.render().backend)) as string;
    results.push({ case: name, backend, stageAtStart: start.stage, readyAtStart: start.ready, samples: rows.length, samplesBeforeReady: before, ...(pre ? { holdSamples: HOLD_SAMPLES } : {}), warmFramesBeforeReady: warmBefore, warmFramesAfterReadyWhileStreaming: warmAfter, preShow, tolerance: TOL, failingSamples: bad.length, pass: caseOk, rows });
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
console.log(JSON.stringify({ check: "warm_hidden", browser: how, repo: REPO, pass: ok, cases: results }, null, 1));
process.exit(ok ? 0 : 1);
