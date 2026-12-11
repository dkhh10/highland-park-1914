// Check 6 diagnosis (not a check, never scored): GPU cost of each render pass by difference.
// Flies the check-6 camera tour at 60x on one tier and, for each named toggle, alternates the
// toggle off and on in short phases (interleaved A/B, so both halves see the same mix of tour
// positions), collecting the frame intervals of each phase. With --uncapped Chrome runs without
// vsync and the frame-rate limit, so a frame interval is the frame's real cost (GPU-bound here)
// instead of a multiple of the 60 Hz period.
//
// Usage: npx tsx scorer/ui/perf_passes.ts [--skip-build] [--tier high] [--uncapped]
//        [--toggles gtao,shadow,haze,crowd,crowdNear,bg,env,mach,flow] [--cycles 8] [--phase 1.5]
//        [--msaa] [--json <file>] [--viewport 2560x1440] [--url-extra "&x=y"]
// --msaa adds one reload of the page with ?msaa=0 and compares a plain tour run with the same tier.
// Output: JSON on stdout: per toggle the median and mean frame ms with the pass on and off.

import { writeFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { buildAndServe, launchChrome } from "./harness";

declare const window: any;
declare const document: any;

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const tier = opt("--tier") ?? "high";
const cycles = Number(opt("--cycles") ?? 8);
const phaseS = Number(opt("--phase") ?? 1.5);
const toggles = (opt("--toggles") ?? "gtao,shadow,haze,crowd,crowdNear,bg,env,mach,flow").split(",").filter(Boolean);
const [vw, vh] = (opt("--viewport") ?? "2560x1440").split("x").map(Number);
const extra = opt("--url-extra") ?? "";
if (args.includes("--uncapped")) process.env.HP_CHROME_EXTRA_ARGS = `${process.env.HP_CHROME_EXTRA_ARGS ?? ""} --disable-gpu-vsync --disable-frame-rate-limit`;

const stats = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return { n: 0, medianMs: 0, meanMs: 0, p95Ms: 0, p99Ms: 0 };
  // p99Ms: where the 1 % slowest frames start (1 % low = 1000 / p99Ms fps)
  return { n: s.length, medianMs: +s[Math.floor(s.length / 2)].toFixed(2), meanMs: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2), p95Ms: +s[Math.floor(s.length * 0.95)].toFixed(2), p99Ms: +s[Math.floor(s.length * 0.99)].toFixed(2) };
};

async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', "60");
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  await page.waitForTimeout(2000);
}

/** Frame intervals collected in the page over `ms`. */
async function collect(page: Page, ms: number): Promise<number[]> {
  // A source string: tsx would wrap a named inner function in __name(), unknown in the page.
  return page.evaluate(`new Promise((done) => {
    const out = []; let last = -1; const end = performance.now() + ${ms};
    function step(now) { if (last >= 0) out.push(now - last); last = now; if (now < end) requestAnimationFrame(step); else done(out); }
    requestAnimationFrame(step);
  })`) as Promise<number[]>;
}

/** `name` toggles a pass (on = true, off = false); `name=a:b` compares the value a ("on") with b ("off"). */
async function abToggle(page: Page, spec: string) {
  const [name, vals] = spec.split("=");
  const [va, vb]: unknown[] = vals ? vals.split(":").map(Number) : [true, false];
  const on: number[] = [];
  const off: number[] = [];
  for (let c = 0; c < cycles; c++) {
    for (const state of c % 2 === 0 ? [false, true] : [true, false]) {
      await page.evaluate(([n, v]: [string, unknown]) => window.__hpDiag({ [n]: v }), [name, state ? va : vb] as [string, unknown]);
      await collect(page, 250); // settle (material rebuilds after a haze switch, pipeline changes)
      (state ? on : off).push(...(await collect(page, phaseS * 1000)));
    }
  }
  await page.evaluate(([n, v]: [string, unknown]) => window.__hpDiag({ [n]: v }), [name, va] as [string, unknown]);
  const a = stats(on);
  const b = stats(off);
  return { toggle: spec, on: a, off: b, savedMedianMs: +(a.medianMs - b.medianMs).toFixed(2), savedMeanMs: +(a.meanMs - b.meanMs).toFixed(2) };
}

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const out: Record<string, unknown> = { tool: "perf_passes", browser: how, tier, viewport: `${vw}x${vh}`, uncapped: args.includes("--uncapped"), cycles, phaseS };
try {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const base = `${served.url}?state=B&slice=magneto&seed=1&tier=${tier}&diag=perf${extra}`;
  await open(page, base);
  out.render = await page.evaluate(() => window.__hp.render());
  out.baseline = stats(await collect(page, 8000));
  const res: unknown[] = [];
  for (const t of toggles) res.push(await abToggle(page, t));
  out.toggles = res;
  // --compare "&a=1|&b=2": page variants (URL extras), alternated A B A B, 8 s each.
  if (opt("--compare")) {
    const variants = opt("--compare")!.split("|");
    const acc: Record<string, number[]> = {};
    for (let rep = 0; rep < 2; rep++) {
      for (const v of variants) {
        await open(page, `${base}${v}`);
        (acc[v || "(none)"] ??= []).push(...(await collect(page, 8000)));
      }
    }
    out.compare = Object.fromEntries(Object.entries(acc).map(([k, xs]) => [k, stats(xs)]));
  }
  if (args.includes("--msaa")) {
    out.withMsaa = stats(await collect(page, 8000));
    await open(page, `${base}&msaa=0`);
    out.withoutMsaa = stats(await collect(page, 8000));
  }
  await ctx.close();
} finally {
  await browser.close();
  await served.close();
}
const s = JSON.stringify(out, null, 1);
if (opt("--json")) writeFileSync(opt("--json")!, s);
console.log(s);
