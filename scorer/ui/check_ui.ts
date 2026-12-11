// Check 5 (interaction): a Playwright script that exercises every capability of CLAUDE.md §1
// through the real controls (data-testid elements, keyboard, real clicks on the canvas) and
// reports pass or fail per capability. A capability passes only if its assertions hold in this
// run; an exception, a timeout or a refusal by the simulation is a failure with the reason.
//
// Usage: npm run check:ui [-- --json <file>] [--skip-build] [--headed] [--run-id <id> --commit <sha>]
// (--run-id and --commit are set by the scorer, which runs this script itself and accepts only a
// result carrying the run id it generated; allPass and passed here are informative, the scorer
// recomputes every capability from its checks.)
// Exit code 0 when every capability passes, 1 otherwise.
//
// The page is opened with ?t0=cold (D021): the viewer opens after the warm-up shift by default;
// this script's times (WHATIF.t0Ms, "time restarts at 0", "reset returns to t = 0") are
// absolute simulated times from the empty line, so it asks for the empty-line start explicitly.
// The default open itself is tested once, first: a page opened without t0 must stand at or past
// the warm-up length (computed here in Node from the scenario, not read from the page) with
// units in progress on the line (check "default open is warm" in C1a).
// D024 item 1: the five warm-start behaviours (state switch reruns the warm-up, reset and "Start of
// shift" targets, scrub minimum, what-if changes filtered by the origin, KPI long column from the
// origin) are asserted on a second default open, before the cold-start runs (warmStartPhase), and
// reported as checks "warm start: ..." of C2, C5 and C6. The cold-start runs are unchanged.

// Browser globals inside page.evaluate callbacks (this file is type-checked without the DOM library).
declare const window: any;
declare const document: any;

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Page } from "playwright-core";
import { buildAndServe, launchChrome, REPO } from "./harness";
import { FLOW_ROWS, WHATIF, runProtocol } from "../lib/flow_noise";
import { loadModel } from "../lib/runner";
import { createSimFromModel } from "../../sim/src/index";
import { warmupMs } from "../../sim/src/protocol";

/** v0.5: the panel's flow rows before and after (raw data-attribute strings) and the protocol facts the scorer replays for seed noise. */
async function flowInfo(page: Page, r: { changed: string[]; baseline: Record<string, string>; after: Record<string, string>; hashBase: string; hashAfter: string }, t0Ms: number): Promise<Record<string, unknown>> {
  const sc = (await hp(page, (h) => h.getState().scenario)) as { scenarioId: string; seed: number };
  return {
    kpiRowsChanged: r.changed,
    flowValues: Object.fromEntries(FLOW_ROWS.map((row) => [row, [r.baseline[row] ?? null, r.after[row] ?? null]])),
    t0Ms, compareAtMs: t0Ms + WHATIF.spanMs, scenarioId: sc.scenarioId, seed: sc.seed, hashBase: r.hashBase, hashAfter: r.hashAfter,
  };
}

interface CapResult {
  id: string;
  capability: string;
  pass: boolean;
  checks: { name: string; pass: boolean; detail: string }[];
  error?: string;
  info?: Record<string, unknown>;
}

const args = process.argv.slice(2);
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
// Set by the scorer (scorer/checks/check5_interaction.ts): binds the result file to its invocation.
const runId = args.includes("--run-id") ? args[args.indexOf("--run-id") + 1] : null;
const commitArg = args.includes("--commit") ? args[args.indexOf("--commit") + 1] : null;
if (args.includes("--headed")) process.env.HP_HEADED = "1";

type Hp = {
  getState(): any;
  whenIdle(t?: number): Promise<void>;
  simNow(): number;
  kpis(): { report: any; window: any };
  pick(kind: string, id: string): void;
  teleport(p: [number, number, number], yaw: number, pitch: number): void;
  frameTimes(): number[];
  stateHash(): Promise<string>;
  health(): { consoleErrors: string[]; longFrames: number; longFramesAll?: number; maxFrameMsAll?: number; frames: number };
  screenOf(kind: string, id: string): [number, number] | null;
  scene(): any;
  pointerLocked(): boolean;
};

const hp = <R>(page: Page, f: (hp: Hp, a: any) => R | Promise<R>, arg?: unknown): Promise<R> =>
  page.evaluate(([src, a]) => {
    const fn = new Function("hp", "a", `return (${src})(hp, a);`) as (hp: unknown, a: unknown) => unknown;
    return fn((window as unknown as { __hp: unknown }).__hp, a) as R;
  }, [f.toString(), arg] as const);

async function idle(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as any).__hp?.getState().load.phase === "ready", null, { timeout: 60000 });
  await hp(page, (h) => h.whenIdle(60000));
  await page.waitForTimeout(80); // let the panels re-render from the store
}

async function blur(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as any)?.blur?.());
}

async function setSpeed(page: Page, x: number): Promise<void> {
  await page.selectOption('[data-testid="time-speed"]', String(x));
}

async function pause(page: Page): Promise<void> {
  if (await hp(page, (h) => h.getState().time.running)) await page.click('[data-testid="time-play"]');
  await idle(page);
}

/** Plays at 1000x until simulated time >= ms, then pauses. */
async function runTo(page: Page, ms: number): Promise<void> {
  if ((await hp(page, (h) => h.simNow())) >= ms) return;
  await setSpeed(page, 1000);
  if (!(await hp(page, (h) => h.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.waitForFunction((t) => (window as any).__hp.simNow() >= t, ms, { timeout: 120000, polling: 20 });
  await pause(page);
}

async function scrub(page: Page, ms: number): Promise<void> {
  await page.$eval('[data-testid="time-scrub"]', (el, v) => {
    const i = el as any;
    i.value = String(v);
    i.dispatchEvent(new Event("input", { bubbles: true }));
    i.dispatchEvent(new Event("change", { bubbles: true }));
  }, ms);
  await idle(page);
}

async function stepMinutes(page: Page, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await page.click('[data-testid="time-step"]');
    await idle(page);
  }
}

/** All values the KPI panel shows (data attributes carry the unformatted sim values). */
async function panel(page: Page): Promise<Record<string, string>> {
  return page.$$eval('[data-testid="kpi-panel"] [data-testid^="kpi-"]', (els) => {
    const o: Record<string, string> = {};
    for (const e of els) {
      const id = e.getAttribute("data-testid")!;
      if (e.hasAttribute("data-window")) o[`${id}.window`] = e.getAttribute("data-window")!;
      if (e.hasAttribute("data-total")) o[`${id}.total`] = e.getAttribute("data-total")!;
      if (e.hasAttribute("data-value")) o[id] = e.getAttribute("data-value")!;
    }
    return o;
  });
}

/** The panel's rolling-window figures equal the sim's own KpiReport (nothing computed in the UI). */
async function panelMatchesSim(page: Page): Promise<{ pass: boolean; detail: string }> {
  const p = await panel(page);
  const k = await hp(page, (h) => h.kpis());
  if (!k.window) return { pass: false, detail: "no window report" };
  const pairs: [string, unknown][] = [
    ["kpi-throughput-hour.window", k.window.throughput.perHour],
    ["kpi-labour.window", k.window.labourMinPerUnit],
    ["kpi-wip.window", k.window.wip.mean],
    ["kpi-units.window", k.window.throughput.units],
    ["kpi-throughput-hour.total", k.report.throughput.perHour],
  ];
  for (const s of k.window.stations) pairs.push([`kpi-station-${s.id}`, s.utilisation]);
  for (const p of k.window.conservation.parts) {
    pairs.push([`kpi-parts-stock-${p.buffer}.window`, p.inBuffers], [`kpi-parts-arrived-${p.buffer}.window`, p.arrived]);
  }
  for (const p of k.report.conservation.parts) {
    pairs.push([`kpi-parts-stock-${p.buffer}.total`, p.inBuffers], [`kpi-parts-arrived-${p.buffer}.total`, p.arrived]);
  }
  const bad = pairs.filter(([key, v]) => p[key] !== (v === null || v === undefined ? "" : String(v)));
  return { pass: bad.length === 0, detail: bad.length ? `mismatch: ${bad.map(([k2, v]) => `${k2} panel=${p[k2]} sim=${v}`).join("; ")}` : `${pairs.length} panel figures equal the sim's KpiReport` };
}

function diff(a: Record<string, string>, b: Record<string, string>): string[] {
  return Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]);
}

/**
 * Counterfactual test of a what-if change: from the same restored state at t0, run 2 simulated
 * minutes without and with the change; the KPI panel must differ (determinism makes the
 * difference causal), and the with-change panel must equal the sim's report.
 */
async function whatIfWithin2Min(page: Page, t0: number, apply: () => Promise<void>): Promise<{ changed: string[]; baseline: Record<string, string>; after: Record<string, string>; match: { pass: boolean; detail: string }; commands: number; error: string | null; hashBase: string; hashAfter: string }> {
  await scrub(page, t0);
  await stepMinutes(page, 2);
  const baseline = await panel(page);
  const hashBase = await hp(page, (h) => h.stateHash());
  await scrub(page, t0);
  const before = (await hp(page, (h) => h.getState().whatIf.commands.length)) as number;
  await apply();
  await idle(page);
  const st = await hp(page, (h) => h.getState().whatIf);
  await stepMinutes(page, 2);
  const after = await panel(page);
  const hashAfter = await hp(page, (h) => h.stateHash());
  const match = await panelMatchesSim(page);
  return { changed: diff(baseline, after), baseline, after, match, commands: st.commands.length - before, error: st.lastError, hashBase, hashAfter };
}

async function setCtl(page: Page, id: string, target: string, value: number): Promise<void> {
  await page.selectOption(`[data-testid="${id}-target"]`, target);
  await page.fill(`[data-testid="${id}-value"]`, String(value));
  await page.click(`[data-testid="${id}-apply"]`);
}

async function clearWhatIf(page: Page): Promise<void> {
  if (await page.isEnabled('[data-testid="whatif-clear"]')) await page.click('[data-testid="whatif-clear"]');
  await idle(page);
}

// ---------------------------------------------------------------------------------- the run

const results: CapResult[] = [];
async function cap(id: string, capability: string, f: (c: CapResult) => Promise<void>): Promise<void> {
  const c: CapResult = { id, capability, pass: false, checks: [] };
  const t0 = Date.now();
  try {
    await f(c);
    c.pass = c.checks.length > 0 && c.checks.every((x) => x.pass);
  } catch (e) {
    c.error = String((e as Error).message ?? e).split("\n")[0];
    c.pass = false;
  }
  c.info = { ...(c.info ?? {}), seconds: +((Date.now() - t0) / 1000).toFixed(1) };
  results.push(c);
  console.log(`${c.pass ? "PASS" : "FAIL"}  ${id}  ${capability}${c.error ? `  (error: ${c.error})` : ""}`);
  for (const x of c.checks) console.log(`      ${x.pass ? "ok  " : "FAIL"} ${x.name}: ${x.detail}`);
}
const check = (c: CapResult, name: string, pass: boolean, detail: string) => c.checks.push({ name, pass, detail });

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const pageErrors: string[] = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
const tStart = Date.now();
let backend = "unknown";
let healthBeforeReload: { consoleErrors: string[]; longFrames: number; longFramesAll?: number; maxFrameMsAll?: number; frames: number } | null = null;
let maxFrameBeforeReload = 0;

// D021: the default open (no t0) is the line after the warm-up shift. The expected warm-up length
// comes from the scenario in Node (same protocol constant the scorer uses), not from the page.
let warmOpen: { simMs: number; expectedWarmMs: number; startMode: unknown; unitsDrawn: number; unitsInProcess: number | null } | null = null;
let warmOpenError: string | null = null;

// D024 item 1: the five warm-start behaviours of ui_state.md §4, §4a and §5 (v0.3), asserted on the
// default (warm) open in a phase of their own, before the cold-start runs and on a page that is
// reloaded cold afterwards, so every cold-start capability runs exactly as before. Expected values
// (warm-up length per state, units completed since the origin) are computed here in Node from the
// scenarios with the scorer's protocol constant, never read from the page. Each result is added to
// the capability it belongs to (C2 state switch; C5 reset, scrub and what-if replay; C6 KPI panel),
// so a failing warm-start assertion fails that capability.
type WarmCap = "C2" | "C5" | "C6";
const WARM_NAMES = {
  switch: "warm start: a state switch reruns the warm-up (clock at one shift, units on the line, in the new state)",
  reset: "warm start: reset returns to the warm start point (end of the warm-up, same state as the open)",
  empty: "warm start: \"Start of shift (empty line)\" returns to t = 0 (origin 0)",
  scrub: "warm start: the scrub minimum is the warm start point (scrubbing does not go before it)",
  whatIf: "warm start: what-if changes made before the new origin are dropped with a notice, later ones kept",
  kpi: "warm start: the KPI long column starts at the end of the warm-up (\"measuring…\" at open, then a window from the origin)",
} as const;
const WARM_CAP: Record<keyof typeof WARM_NAMES, WarmCap> = { switch: "C2", reset: "C5", empty: "C5", scrub: "C5", whatIf: "C5", kpi: "C6" };
const warmChecks: Record<WarmCap, { name: string; pass: boolean; detail: string }[]> = { C2: [], C5: [], C6: [] };
let warmPhaseHealth: unknown = null;
const warmCheck = (k: keyof typeof WARM_NAMES, pass: boolean, detail: string) => warmChecks[WARM_CAP[k]].push({ name: WARM_NAMES[k], pass, detail });
const warmDone = (k: keyof typeof WARM_NAMES) => warmChecks[WARM_CAP[k]].some((x) => x.name === WARM_NAMES[k]);
/** Runs one warm-start step; an exception fails the step's checks that are not recorded yet, with the reason. */
async function warmStep(keys: (keyof typeof WARM_NAMES)[], f: () => Promise<void>): Promise<void> {
  try {
    await f();
  } catch (e) {
    const why = String((e as Error).message ?? e).split("\n")[0];
    for (const k of keys) if (!warmDone(k)) warmCheck(k, false, `not measured: ${why}`);
  }
}
/** Adds the warm-start checks of one capability (C2, C5, C6) to its result. */
function addWarmChecks(c: CapResult, id: WarmCap): void {
  for (const x of warmChecks[id]) check(c, x.name, x.pass, x.detail);
}

async function warmStartPhase(): Promise<void> {
  const ALL = Object.keys(WARM_NAMES) as (keyof typeof WARM_NAMES)[];
  await warmStep(ALL, async () => {
    const mB = loadModel("magneto_B", resolve(REPO, "sim", "scenarios"), resolve(REPO, "sim", "params"));
    const mA = loadModel("magneto_A", resolve(REPO, "sim", "scenarios"), resolve(REPO, "sim", "params"));
    if (!mB.ok) throw new Error(`magneto_B does not load: ${mB.errors.slice(0, 2).join("; ")}`);
    if (!mA.ok) throw new Error(`magneto_A does not load: ${mA.errors.slice(0, 2).join("; ")}`);
    const warmB = warmupMs(createSimFromModel(mB.model, { seed: 1 }).shiftMs);
    const warmA = warmupMs(createSimFromModel(mA.model, { seed: 1 }).shiftMs);
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1&paused=1`); // v0.6: the determinism assertions run on the explicitly paused open (ui_state v0.4: the plain open runs)
    await idle(page);
    const st = () => hp(page, (h) => { const s = h.getState(); return { simMs: h.simNow(), start: s.time.start, scrub: s.time.scrub, scenario: s.scenario, commands: s.whatIf.commands.map((x: any) => x.type) as string[] }; });
    const notices = () => page.$$eval('[data-testid="notices"] [data-testid^="notice-"]', (els) => els.map((e) => e.textContent ?? ""));

    // At the open, paused at the origin: KPI long column, scrub range, state hash of the warm start point.
    const open = await st();
    const h0 = await hp(page, (h) => h.stateHash());
    const head0 = await page.$eval('[data-testid="kpi-total-head"]', (e) => ({ measuring: e.getAttribute("data-measuring"), text: e.textContent ?? "" }));
    const row0 = await page.$eval('[data-testid="kpi-panel"] [data-testid="kpi-throughput-hour"]', (e) => ({ total: e.getAttribute("data-total"), cells: Array.from(e.querySelectorAll("td")).map((td: any) => td.textContent ?? "") }));
    const report0 = await hp(page, (h) => { const r = h.getState().kpi.report; return r ? r.windowMs : null; });
    const scrubAttr0 = Number(await page.getAttribute('[data-testid="time-scrub"]', "min"));

    // (5) KPI windows start at the end of the warm-up.
    await warmStep(["kpi"], async () => {
      await runTo(page, warmB + 3 * 60000);
      const a = (await hp(page, (h) => { const s = h.getState(); const r = s.kpi.report; return { simMs: h.simNow(), originMs: s.time.start.originMs, win: r ? r.windowMs : null, units: r ? r.throughput.units : null }; })) as { simMs: number; originMs: number; win: [number, number] | null; units: number | null };
      const head1 = await page.$eval('[data-testid="kpi-total-head"]', (e) => e.getAttribute("data-measuring"));
      const hs = createSimFromModel(mB.model, { seed: 1 });
      hs.step(a.simMs);
      const unitsFromOrigin = hs.kpis({ fromMs: warmB, toMs: a.simMs }).throughput.units;
      const unitsFrom0 = hs.kpis({ fromMs: 0, toMs: a.simMs }).throughput.units;
      const totalCell = row0.cells[row0.cells.length - 1] ?? "";
      const atOpen = open.start.mode === "warm" && open.start.originMs === warmB && open.simMs === warmB && Number(head0.measuring) > 0 && /measuring/.test(totalCell) && (report0 === null || report0[0] >= warmB);
      const later = !!a.win && a.win[0] === warmB && a.units === unitsFromOrigin && head1 === "";
      warmCheck("kpi", atOpen && later,
        `at open: t = ${open.simMs}, start ${open.start.mode} origin ${open.start.originMs} (warm-up ${warmB} ms from the scenario), kpi-total-head data-measuring "${head0.measuring}", long-column cell "${totalCell.trim().slice(0, 40)}", data-total "${row0.total}", report window ${report0 ? report0.join("-") : "none"}; ` +
        `at t = ${a.simMs}: report window ${a.win ? a.win.join("-") : "none"}, units ${a.units} (headless seed 1: ${unitsFromOrigin} since the origin, ${unitsFrom0} since t = 0), data-measuring "${head1}"`);
    });

    // (3) Scrub minimum = warm start point; a scrub request before it stays at or after it.
    await warmStep(["scrub"], async () => {
      const a = await st();
      const attr = Number(await page.getAttribute('[data-testid="time-scrub"]', "min"));
      await scrub(page, warmB - 10 * 60000);
      const b = await st();
      const hb = await hp(page, (h) => h.stateHash());
      warmCheck("scrub", open.scrub.minMs === warmB && scrubAttr0 === warmB && a.scrub.minMs === warmB && attr === warmB && b.simMs >= warmB,
        `at open: scrub.minMs ${open.scrub.minMs}, slider min ${scrubAttr0}; at t = ${a.simMs}: scrub.minMs ${a.scrub.minMs}, slider min ${attr}; scrub to ${warmB - 10 * 60000} ms gave t = ${b.simMs} (warm start ${warmB} ms; state ${hb === h0 ? "equals" : "differs from"} the open)`);
    });

    // (2a) Reset returns to the warm start point.
    await warmStep(["reset"], async () => {
      await runTo(page, warmB + 5 * 60000);
      const t1 = await hp(page, (h) => h.simNow());
      await page.click('[data-testid="time-reset"]');
      await idle(page);
      const a = await st();
      const ha = await hp(page, (h) => h.stateHash());
      warmCheck("reset", a.simMs === warmB && a.start.mode === "warm" && a.start.originMs === warmB && ha === h0,
        `reset from t = ${t1}: t = ${a.simMs}, start ${a.start.mode} origin ${a.start.originMs} (warm start ${warmB} ms); state hash ${ha} / open ${h0}`);
    });

    // (1) A state switch reruns the warm-up in the new state.
    await warmStep(["switch"], async () => {
      await pause(page);
      await page.click('[data-testid="state-switch"]');
      await idle(page);
      const a = await st();
      const sc = (await hp(page, (h) => { const s = h.scene(); return { units: s.units, workers: s.workers, chainDogs: s.chainDogs }; })) as { units: number; workers: number; chainDogs: number };
      const win = (await hp(page, (h) => { const w = h.kpis().window; return w ? { inProcess: w.conservation.unitsInProcess, to: w.windowMs[1], workers: w.workersAssigned } : null; })) as { inProcess: number; to: number; workers: number } | null;
      await page.click('[data-testid="state-switch"]');
      await idle(page);
      const back = await st();
      warmCheck("switch",
        a.scenario.state === "A" && a.scenario.scenarioId === "magneto_A" && a.start.mode === "warm" && a.start.originMs === warmA && a.simMs === warmA &&
          sc.units > 0 && sc.chainDogs === 0 && sc.workers >= 29 && (win === null || (win.inProcess === sc.units && win.to === warmA)),
        `after the switch: ${a.scenario.state} ${a.scenario.scenarioId}, t = ${a.simMs}, start ${a.start.mode} origin ${a.start.originMs} (State A warm-up ${warmA} ms from the scenario); ` +
        `units drawn ${sc.units}, sim window ${win ? `in process ${win.inProcess} at t = ${win.to}, ${win.workers} men` : "none"}, chain dogs ${sc.chainDogs}, workers drawn ${sc.workers}; back to ${back.scenario.scenarioId} at t = ${back.simMs}`);
    });

    // (2b) "Start of shift (empty line)" returns to t = 0; (4) what-if changes filtered by the origin.
    await warmStep(["empty", "whatIf"], async () => {
      await page.click('[data-testid="time-reset-empty"]');
      await idle(page);
      const c0 = await st();
      const units0 = (await hp(page, (h) => h.scene().units)) as number;
      warmCheck("empty", c0.simMs === 0 && c0.start.mode === "cold" && c0.start.originMs === 0 && units0 === 0,
        `t = ${c0.simMs}, start ${c0.start.mode} origin ${c0.start.originMs}, units drawn ${units0}`);
      // A change made at 1 min (before the warm origin) is dropped, with a notice, when the warm start is chosen again.
      await stepMinutes(page, 1);
      await setCtl(page, "whatif-optime", "magneto.B.st03", 2.5);
      await idle(page);
      const x1 = await st();
      const before = await notices();
      await page.click('[data-testid="time-reset-empty"]');
      await idle(page);
      const w1 = await st();
      const fresh = (await notices()).filter((t) => !before.includes(t));
      // A change made after the warm origin is kept through both changes of the start.
      await stepMinutes(page, 1);
      await setCtl(page, "whatif-workers", "magneto.B.s05", 2);
      await idle(page);
      const y1 = await st();
      await page.click('[data-testid="time-reset-empty"]');
      await idle(page);
      const c1 = await st();
      await page.click('[data-testid="time-reset-empty"]');
      await idle(page);
      const w2 = await st();
      const only = (l: string[], type: string) => l.length === 1 && l[0] === type;
      warmCheck("whatIf",
        only(x1.commands, "setOpTimeFactor") && w1.start.mode === "warm" && w1.start.originMs === warmB && w1.commands.length === 0 && fresh.length > 0 &&
          only(y1.commands, "setWorkers") && c1.start.mode === "cold" && only(c1.commands, "setWorkers") && w2.start.mode === "warm" && only(w2.commands, "setWorkers"),
        `change at t = ${x1.simMs} [${x1.commands.join(",")}] -> warm start (origin ${w1.start.originMs}): [${w1.commands.join(",")}], new notice "${(fresh[0] ?? "none").slice(0, 120)}"; ` +
        `change at t = ${y1.simMs} [${y1.commands.join(",")}] -> empty line: [${c1.commands.join(",")}] -> warm start: [${w2.commands.join(",")}]`);
    });
    warmPhaseHealth = await hp(page, (h) => h.health());
  });
}

// v0.6 (D037 item 5, ui_state v0.4): the plain default open (no URL parameters at all) RUNS: once
// the first view is up the viewer plays at 1x without any input. Asserted on a page load of its
// own, before every other phase, with no click, key or hook that changes state: only reads. A
// paused default open fails this phase. The determinism assertions of the warm-start phase run on
// the explicitly paused open (&paused=1) and keep their exact form.
const RUN_OPEN = {
  /** Wall time from the first view (sim ready, world built, first frame) to running at 1x. */
  playWithinWallMs: 5000,
  /** Sampled window for the rate at 1x; tolerance as the C5 line "1x runs at about real time". */
  rateWallMs: 1500, rateMin: 0.7, rateMax: 1.3,
  /** Extra wall time beyond (measuring window / rateMin) for the long KPI column to resolve. */
  measuringSlackWallMs: 15000,
  /** Crowd and disc samples while the phase runs. */
  sampleEveryWallMs: 1000,
} as const;
const RUN_NAMES = {
  plays: `running open: the plain default open (no parameters) plays at 1x within ${RUN_OPEN.playWithinWallMs / 1000} s (wall) of its first view, without any input`,
  rate: "running open: sim time advances at about real time (1x) over a sampled window, without any input",
  measuring: "running open: the KPI long column leaves \"measuring…\" on its own after its window",
  proxies: "running open: no man is drawn as a placeholder (crowd proxies 0 in every sample; held and fading reported)",
  discs: "running open: no worker-state floor discs with labels and heatmap off (every sample)",
} as const;
const RUN_CAP: Record<keyof typeof RUN_NAMES, "C1a" | "C6"> = { plays: "C1a", rate: "C1a", measuring: "C6", proxies: "C1a", discs: "C1a" };
const runChecks: Record<"C1a" | "C6", { name: string; pass: boolean; detail: string }[]> = { C1a: [], C6: [] };
let runPhaseInfo: Record<string, unknown> = {};
const runCheck = (k: keyof typeof RUN_NAMES, pass: boolean, detail: string) => runChecks[RUN_CAP[k]].push({ name: RUN_NAMES[k], pass, detail });
function addRunChecks(c: CapResult, id: "C1a" | "C6"): void {
  for (const x of runChecks[id]) check(c, x.name, x.pass, x.detail);
}

async function runningOpenPhase(): Promise<void> {
  const ALL = Object.keys(RUN_NAMES) as (keyof typeof RUN_NAMES)[];
  const samples: { wall: number; simMs: number; running: boolean; proxies: number; held: number; fading: number; discsVisible: boolean | null; discInstances: number | null; labels: boolean; heatmap: string }[] = [];
  const sample = async () => {
    const s = (await hp(page, (h) => {
      const st = h.getState();
      const sc = h.scene();
      return { simMs: h.simNow(), running: !!st.time.running, proxies: sc.crowd?.proxies ?? -1, held: sc.crowd?.held ?? -1, fading: sc.crowd?.fading ?? -1, discsVisible: sc.workerDiscs ? !!sc.workerDiscs.visible : null, discInstances: sc.workerDiscs ? sc.workerDiscs.instances : null, labels: !!st.overlays.labels, heatmap: String(st.overlays.heatmap) };
    })) as Omit<(typeof samples)[number], "wall">;
    samples.push({ wall: Date.now(), ...s });
  };
  try {
    await page.goto(served.url);
    // First view, as the viewer defines it for its autoplay (ui/src/main.tsx): sim ready, world built, a frame drawn.
    await page.waitForFunction(() => { const t = (window as any).__hp?.timing(); return !!t && t.navToReadyMs !== null && t.navToWorldBuiltMs !== null && t.navToFirstFrameMs !== null; }, null, { timeout: 60000, polling: 20 });
    // Wall time (page clock) from the first view to the first poll that sees time running at 1x.
    const played = (await page.evaluate(async (limit: number) => {
      const h = (window as any).__hp;
      const t = h.timing();
      const firstView = Math.max(t.navToReadyMs, t.navToWorldBuiltMs, t.navToFirstFrameMs);
      for (;;) {
        const s = h.getState().time;
        if (s.running && s.speed === 1) return { firstViewMs: firstView, afterMs: performance.now() - firstView, speed: s.speed, running: true };
        if (performance.now() - firstView > limit) return { firstViewMs: firstView, afterMs: performance.now() - firstView, speed: s.speed, running: !!s.running };
        await new Promise((r) => setTimeout(r, 20));
      }
    }, RUN_OPEN.playWithinWallMs)) as { firstViewMs: number; afterMs: number; speed: number; running: boolean };
    runCheck("plays", played.running && played.speed === 1 && played.afterMs <= RUN_OPEN.playWithinWallMs,
      played.running && played.speed === 1 ? `running at ${played.speed}x ${Math.round(played.afterMs)} ms after the first view (first view ${Math.round(played.firstViewMs)} ms after navigation)` : `not running at 1x ${Math.round(played.afterMs)} ms after the first view (running ${played.running}, speed ${played.speed})`);
    await sample();
    // Rate at 1x over a sampled window, read only (no click).
    const s0 = (await hp(page, (h) => h.simNow())) as number;
    const w0 = Date.now();
    await page.waitForTimeout(RUN_OPEN.rateWallMs);
    const s1 = (await hp(page, (h) => h.simNow())) as number;
    const r1 = (s1 - s0) / (Date.now() - w0);
    runCheck("rate", r1 > RUN_OPEN.rateMin && r1 < RUN_OPEN.rateMax, `${r1.toFixed(3)} sim ms per wall ms over ${RUN_OPEN.rateWallMs} ms (wall)`);
    // The long KPI column resolves on its own: wait for its window (simulated) at no less than the rate floor.
    const head0 = await page.$eval('[data-testid="kpi-total-head"]', (e) => e.getAttribute("data-measuring") ?? "");
    const leftMs = Number(head0) || 0;
    const limit = leftMs / RUN_OPEN.rateMin + RUN_OPEN.measuringSlackWallMs;
    const wStart = Date.now();
    let resolved = head0 === "";
    while (!resolved && Date.now() - wStart < limit) {
      await page.waitForTimeout(RUN_OPEN.sampleEveryWallMs);
      await sample();
      resolved = (await page.$eval('[data-testid="kpi-total-head"]', (e) => e.getAttribute("data-measuring") ?? "")) === "";
    }
    const row = await page.$eval('[data-testid="kpi-panel"] [data-testid="kpi-throughput-hour"]', (e) => ({ total: e.getAttribute("data-total") ?? "", cell: (e.querySelectorAll("td")[1]?.textContent ?? "").trim() }));
    runCheck("measuring", resolved && row.total !== "" && !/measuring/.test(row.cell),
      `data-measuring "${head0}" ms left after the play check; ${resolved ? `resolved after ${((Date.now() - wStart) / 1000).toFixed(1)} s (wall)` : `still measuring after ${(limit / 1000).toFixed(1)} s (wall)`}; throughput row data-total "${row.total}", long cell "${row.cell.slice(0, 40)}"`);
    await sample();
    const maxOf = (k: "proxies" | "held" | "fading") => Math.max(...samples.map((x) => x[k]));
    const badCrowd = samples.filter((x) => x.proxies !== 0);
    runCheck("proxies", samples.length > 0 && badCrowd.length === 0,
      `${samples.length} samples over ${((samples[samples.length - 1].wall - samples[0].wall) / 1000).toFixed(1)} s (wall): proxies max ${maxOf("proxies")}, held max ${maxOf("held")} (last ${samples[samples.length - 1].held}), fading max ${maxOf("fading")} (last ${samples[samples.length - 1].fading})`);
    const badDisc = samples.filter((x) => x.labels || x.heatmap !== "off" || x.discsVisible !== false || x.discInstances !== 0);
    runCheck("discs", samples.length > 0 && badDisc.length === 0,
      badDisc.length ? `${badDisc.length} of ${samples.length} samples fail: first ${JSON.stringify(badDisc[0])}` : `${samples.length} samples: labels off, heatmap off, discs not visible, 0 disc instances`);
    runPhaseInfo = { played, rate: r1, samples: samples.length, simMsAtEnd: samples[samples.length - 1]?.simMs ?? null, health: await hp(page, (h) => h.health()) };
  } catch (e) {
    const why = String((e as Error).message ?? e).split("\n")[0];
    for (const k of ALL) if (!runChecks[RUN_CAP[k]].some((x) => x.name === RUN_NAMES[k])) runCheck(k, false, `not measured: ${why}`);
  }
}

try {
  await runningOpenPhase();
  try {
    const m = loadModel("magneto_B", resolve(REPO, "sim", "scenarios"), resolve(REPO, "sim", "params"));
    if (!m.ok) throw new Error(`magneto_B does not load: ${m.errors.slice(0, 2).join("; ")}`);
    const expectedWarmMs = warmupMs(createSimFromModel(m.model, { seed: 1 }).shiftMs);
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1&paused=1`); // v0.6: explicitly paused (the plain open runs; see runningOpenPhase)
    await idle(page);
    // The KPI report is published only once time runs (paused open: null); the drawn units come from the sim's view.
    await page.waitForFunction(() => (window as any).__hp.getState().kpi.report !== null, null, { timeout: 5000 }).catch(() => undefined);
    const w = (await hp(page, (h) => ({ simMs: h.simNow(), start: h.getState().time.start?.mode ?? null, units: h.scene().units, inProcess: h.getState().kpi.report?.conservation.unitsInProcess ?? null }))) as { simMs: number; start: unknown; units: number; inProcess: number | null };
    warmOpen = { simMs: w.simMs, expectedWarmMs, startMode: w.start, unitsDrawn: w.units, unitsInProcess: w.inProcess };
  } catch (e) {
    warmOpenError = String((e as Error).message ?? e).split("\n")[0];
  }
  await warmStartPhase();
  await page.goto(`${served.url}?state=B&slice=magneto&seed=1&t0=cold`);
  await idle(page);
  backend = await hp(page, (h) => h.getState().quality.renderer);
  const B = "magneto_B";

  await cap("C1a", "Watch production (units and men drawn from the sim, moving)", async (c) => {
    addRunChecks(c, "C1a"); // measured in the running-open phase (v0.6)
    // D021: a visitor who opens the viewer (no t0) sees a running line, not an empty one.
    const wo = warmOpen as typeof warmOpen;
    check(
      c,
      "default open (no t0) is warm: clock at or past the warm-up length, units in progress on the line",
      !!wo && wo.simMs >= wo.expectedWarmMs && wo.unitsDrawn > 0 && (wo.unitsInProcess === null || wo.unitsInProcess === wo.unitsDrawn),
      wo ? `t = ${wo.simMs} ms (warm-up ${wo.expectedWarmMs} ms from the scenario), start ${String(wo.startMode)}, units drawn from the sim view ${wo.unitsDrawn}, KPI ledger in process ${wo.unitsInProcess ?? "not published while paused"}` : `not measured: ${warmOpenError ?? "unknown"}`,
    );
    await runTo(page, 6 * 60000);
    const s1 = await hp(page, (h) => h.scene());
    const v1 = await hp(page, (h) => ({ units: h.getState().kpi.report?.conservation.unitsInProcess }));
    check(c, "units drawn = units in process (sim ledger)", s1.units === v1.units && s1.units > 0, `drawn ${s1.units}, sim in process ${v1.units}`);
    check(c, "workers drawn", s1.workers >= 14, `${s1.workers} workers drawn`);
    await stepMinutes(page, 1);
    const s2 = await hp(page, (h) => h.scene());
    const id = s1.unitIds.find((u: number) => s2.unitIds.includes(u));
    const p1 = s1.unitPositions[s1.unitIds.indexOf(id)];
    const p2 = s2.unitPositions[s2.unitIds.indexOf(id)];
    const moved = p1 && p2 ? Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) : 0;
    check(c, "a unit moved along the line in 1 simulated minute", moved > 0.1, `unit ${id} moved ${moved.toFixed(3)} m`);
    check(c, "chain dogs drawn from the sim odometer", s2.chainDogs > 0, `${s2.chainDogs} dogs`);
    // Real assets (world_scene.md §5, §12): build stages from the layout's stage table, sprockets turned by the chain.
    const stages = Object.entries((s2.unitStages ?? {}) as Record<string, number>);
    const staged = stages.reduce((a, [, n]) => a + n, 0);
    check(c, "units drawn at their build stage (stage table, op.end events)", stages.length >= 3 && staged === s2.units, `${stages.length} stages for ${staged} of ${s2.units} units`);
    const a1 = (s1.sprocketAngles ?? []) as number[];
    const a2 = (s2.sprocketAngles ?? []) as number[];
    check(c, "sprockets turn with the simulated chain", a1.length > 0 && a1.some((x, i) => Math.abs(x - a2[i]) > 1e-3), `angles ${a1.map((x) => x.toFixed(2)).join(",")} -> ${a2.map((x) => x.toFixed(2)).join(",")}`);
    // Stock on the skids equals the sim's parts-buffer level (read from the inspector, i.e. from view()), up to the 40 skid places.
    await hp(page, (h) => h.pick("buffer", "magneto.B.buf.flywheel"));
    await page.waitForSelector('[data-testid="inspector"][data-kind="buffer"]');
    await page.waitForTimeout(150);
    const level = Number(await page.$eval('[data-testid="inspector-live-level"] td', (e) => e.textContent ?? "NaN"));
    const s3 = await hp(page, (h) => h.scene());
    check(c, "flywheel stock drawn on the skids = sim buffer level", Number.isFinite(level) && s3.stock === Math.min(level, 40) && s3.stock > 0, `${s3.stock} drawn, buffer level ${level}`);
    await page.click('[data-testid="inspector-close"]');
  });

  await cap("C1b", "Walk in first person (keys, eye height, collision)", async (c) => {
    await page.selectOption('[data-testid="camera-mode"]', "walk");
    await blur(page);
    const sc = await hp(page, (h) => h.scene());
    const t = sc.transports[0];
    // Stand 2.5 m from the line axis on the men's side, facing the line.
    const p: [number, number, number] = [t.start[0] + t.dir[0] * t.lengthM * 0.5 + t.side[0] * 2.5, 1.65, t.start[2] + t.dir[2] * t.lengthM * 0.5 + t.side[2] * 2.5];
    const yaw = Math.atan2(t.side[0], t.side[2]);
    await hp(page, (h, a) => h.teleport(a.p, a.yaw, 0), { p, yaw });
    await page.waitForTimeout(200);
    const c0 = (await hp(page, (h) => h.getState().camera)) as any;
    check(c, "mode is walk", c0.mode === "walk", c0.mode);
    await page.keyboard.down("w");
    await page.waitForTimeout(2500);
    await page.keyboard.up("w");
    await page.waitForTimeout(250);
    const c1 = (await hp(page, (h) => h.getState().camera)) as any;
    const along = (q: number[]) => (q[0] - t.start[0]) * t.side[0] + (q[2] - t.start[2]) * t.side[2];
    const moved = Math.hypot(c1.position[0] - c0.position[0], c1.position[2] - c0.position[2]);
    check(c, "W moves the walker", moved > 0.5, `moved ${moved.toFixed(2)} m in 2.5 s`);
    check(c, "eye height 1.65 m", Math.abs(c1.position[1] - 1.65) < 1e-3, `y = ${c1.position[1]}`);
    check(c, "collision: the walker stops at the line", along(c1.position) > t.gaugeM / 2, `distance from line axis ${along(c1.position).toFixed(2)} m (half gauge ${(t.gaugeM / 2).toFixed(2)} m)`);
    await page.keyboard.down("a");
    await page.waitForTimeout(1000);
    await page.keyboard.up("a");
    await page.waitForTimeout(200);
    const c2 = (await hp(page, (h) => h.getState().camera)) as any;
    check(c, "A strafes", Math.hypot(c2.position[0] - c1.position[0], c2.position[2] - c1.position[2]) > 0.3, "strafe distance > 0.3 m");
    // Pointer lock (mouse look) needs a user gesture; headless Chrome may refuse it: reported, not scored.
    await page.mouse.click(800, 600);
    await page.waitForTimeout(300);
    c.info = { pointerLockAfterClick: await hp(page, (h) => h.pointerLocked()) };
    await page.keyboard.press("Escape");
  });

  await cap("C1c", "Fly over the plant (free camera, Q/E height, no collision)", async (c) => {
    await page.keyboard.press("Escape");
    await page.selectOption('[data-testid="camera-mode"]', "fly");
    await blur(page);
    const c0 = (await hp(page, (h) => h.getState().camera)) as any;
    check(c, "mode is fly", c0.mode === "fly", c0.mode);
    await page.keyboard.down("e");
    await page.waitForTimeout(1500);
    await page.keyboard.up("e");
    await page.waitForTimeout(200);
    const c1 = (await hp(page, (h) => h.getState().camera)) as any;
    check(c, "E raises the camera", c1.position[1] > c0.position[1] + 2, `y ${c0.position[1]} -> ${c1.position[1]}`);
    // Mouse drag looks around.
    await page.mouse.move(800, 500);
    await page.mouse.down();
    await page.mouse.move(900, 520, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const c2 = (await hp(page, (h) => h.getState().camera)) as any;
    check(c, "drag turns the view", Math.abs(c2.yaw - c1.yaw) > 0.05, `yaw ${c1.yaw} -> ${c2.yaw}`);
    // F toggles walk/fly.
    await page.keyboard.press("f");
    await page.waitForTimeout(250);
    const m = (await hp(page, (h) => h.getState().camera.mode)) as string;
    check(c, "F toggles to walk", m === "walk", m);
    await page.keyboard.press("Escape");
    await page.selectOption('[data-testid="camera-mode"]', "fly");
    await blur(page);
  });

  let bLabour: number | null = null;
  let aLabour: number | null = null;
  await cap("C2", "Switch State A / B (sim reloads; KPIs come from the new state)", async (c) => {
    addWarmChecks(c, "C2"); // measured in the warm-start phase (D024 item 1)
    await runTo(page, 60 * 60000);
    const kb = await hp(page, (h) => h.kpis());
    bLabour = kb.report.labourMinPerUnit;
    await page.click('[data-testid="state-switch"]');
    await idle(page);
    const s = await hp(page, (h) => h.getState());
    check(c, "state is A, scenario magneto_A", s.scenario.state === "A" && s.scenario.scenarioId === "magneto_A", `${s.scenario.state} ${s.scenario.scenarioId}`);
    check(c, "time restarts at 0", s.time.simMs === 0, `t = ${s.time.simMs}`);
    await runTo(page, 60 * 60000);
    const ka = await hp(page, (h) => h.kpis());
    aLabour = ka.report.labourMinPerUnit;
    check(c, "State A KPIs computed by the sim (29 men echoed, units completed)", ka.report.workersAssigned === 29 && ka.report.throughput.units > 0, `workers ${ka.report.workersAssigned}, units ${ka.report.throughput.units}`);
    const m = await panelMatchesSim(page);
    check(c, "panel shows the State A report", m.pass, m.detail);
    const sc = await hp(page, (h) => h.scene());
    check(c, "world rebuilt for the hand-pushed line (no chain dogs)", sc.chainDogs === 0 && sc.workers >= 29, `dogs ${sc.chainDogs}, workers ${sc.workers}`);
    c.info = { labourMinPerUnit_A_first_hour: aLabour, labourMinPerUnit_B_first_hour: bLabour, jumpVisible: aLabour !== null && bLabour !== null && aLabour > bLabour };
    await page.click('[data-testid="state-switch"]');
    await idle(page);
    const s2 = await hp(page, (h) => h.getState());
    check(c, "switch back to B", s2.scenario.state === "B" && s2.scenario.scenarioId === B, s2.scenario.scenarioId);
  });

  await cap("C3", "Click a station and a worker: operation, time, kind, citation, live stats", async (c) => {
    await runTo(page, 15 * 60000);
    const sc = await hp(page, (h) => h.scene());
    const t = sc.transports[0];
    const st = "magneto.B.s05";
    // Camera abeam the station (5 m to the side, 3.2 m up), so the click point is mid-canvas, not under a panel.
    const along = (sc.stationAlong?.[st] as number | undefined) ?? t.lengthM * 0.5;
    const mid: [number, number, number] = [t.start[0] + t.dir[0] * along + t.side[0] * 5, 3.2, t.start[2] + t.dir[2] * along + t.side[2] * 5];
    await hp(page, (h, a) => h.teleport(a.p, a.yaw, -0.45), { p: mid, yaw: Math.atan2(t.side[0], t.side[2]) });
    await page.waitForTimeout(300);
    const xy = await hp(page, (h, id) => h.screenOf("station", id), st);
    if (!xy) throw new Error("station not on screen");
    await page.mouse.click(xy[0], xy[1]);
    await page.waitForTimeout(200);
    const sel = await hp(page, (h) => h.getState().selection);
    // The click must reach that station: the station itself, or one of its men (the inspector then names the station).
    const insText = sel?.kind === "worker" ? await page.$eval('[data-testid="inspector"]', (el) => el.textContent ?? "").catch(() => "") : "";
    check(c, "real click selects that station or one of its men", !!sel && ((sel.kind === "station" && sel.id === st) || (sel.kind === "worker" && insText.includes(st))), JSON.stringify(sel));
    await hp(page, (h, id) => h.pick("station", id), st);
    await page.waitForSelector('[data-testid="inspector"][data-kind="station"]');
    await page.waitForTimeout(150);
    const ins = await page.$eval('[data-testid="inspector"]', (el) => ({
      ops: [...el.querySelectorAll('[data-testid="inspector-op"]')].map((o) => o.textContent ?? ""),
      params: [...el.querySelectorAll('[data-testid="inspector-param"]')].map((p) => ({ id: p.getAttribute("data-param"), kind: p.getAttribute("data-kind"), text: p.textContent ?? "" })),
      cites: [...el.querySelectorAll('[data-testid="inspector-citation"]')].map((x) => ({ src: x.getAttribute("data-source"), resolved: x.getAttribute("data-resolved"), text: x.textContent ?? "" })),
      live: Object.fromEntries([...el.querySelectorAll('[data-testid^="inspector-live-"]')].map((r) => [r.getAttribute("data-testid"), r.querySelector("td")?.textContent ?? ""])),
    }));
    const timeP = ins.params.find((p) => p.id === "magneto.B.st05.time_s");
    check(c, "operation shown", ins.ops.length > 0 && ins.ops[0].includes("magneto.B.st05"), ins.ops[0]?.slice(0, 80) ?? "none");
    check(c, "operation time with kind", !!timeP && /\d/.test(timeP.text) && !!timeP.kind && timeP.kind !== "missing", timeP ? `${timeP.kind}: ${timeP.text.slice(0, 60)}` : "no time parameter");
    const allResolved = ins.cites.length > 0 && ins.cites.every((x) => x.resolved === "true");
    check(c, "every citation resolves in docs/sources.md", allResolved, `${ins.cites.length} citations; unresolved: ${ins.cites.filter((x) => x.resolved !== "true").map((x) => x.src).join(", ") || "none"}`);
    check(c, "estimated and fitted values marked", ins.params.some((p) => p.kind === "estimate") && ins.params.some((p) => p.kind === "fitted"), ins.params.map((p) => p.kind).join(","));
    const util = ins.live["inspector-live-utilisation"] ?? "";
    check(c, "live stats from the sim", /\d/.test(util) && /\d/.test(ins.live["inspector-live-done"] ?? ""), `utilisation ${util}; operations completed ${ins.live["inspector-live-done"]}`);
    // Worker: a real click on a drawn man.
    const ids = ((await hp(page, (h) => h.scene())) as { workerIds: string[] }).workerIds;
    let clicked: string | null = null;
    for (const id of ids) {
      const wxy = await hp(page, (h, a) => h.screenOf("worker", a), id);
      if (!wxy || wxy[0] < 360 || wxy[0] > 1200 || wxy[1] < 60 || wxy[1] > 840) continue;
      await page.mouse.click(wxy[0], wxy[1]);
      await page.waitForTimeout(150);
      const s2 = await hp(page, (h) => h.getState().selection);
      if (s2?.kind === "worker") {
        clicked = s2.id;
        break;
      }
    }
    check(c, "real click on a man selects a worker", clicked !== null, clicked ?? "no worker selected by clicking");
    if (!clicked) await hp(page, (h, a) => h.pick("worker", a), ids[4]);
    await page.waitForSelector('[data-testid="inspector"][data-kind="worker"]');
    const wins = await page.$eval('[data-testid="inspector"]', (el) => ({
      state: el.querySelector('[data-testid="inspector-live-state"] td')?.textContent ?? "",
      station: el.querySelector('[data-testid="inspector-live-station"] td')?.textContent ?? "",
      cites: el.querySelectorAll('[data-testid="inspector-citation"]').length,
      op: el.querySelectorAll('[data-testid="inspector-op"]').length,
    }));
    check(c, "worker inspector: station, state, operation, citations", !!wins.station && !!wins.state && wins.op > 0 && wins.cites > 0, JSON.stringify(wins));
  });

  const T0 = 30 * 60000;
  await cap("C4a", "What-if: staffing per station (KPI panel reflects it within 2 simulated minutes)", async (c) => {
    await clearWhatIf(page);
    await runTo(page, T0 + 3 * 60000);
    const bn = ((await hp(page, (h) => h.kpis().window?.bottleneck.stationId)) as string | null) ?? "magneto.B.s07";
    const r = await whatIfWithin2Min(page, T0, () => setCtl(page, "whatif-workers", bn, 2));
    check(c, "sim accepted the command", r.commands === 1 && !r.error, r.error ?? `${r.commands} command recorded`);
    check(c, "KPI panel differs from the no-change run after 2 min", r.changed.length > 0, `changed: ${r.changed.slice(0, 6).join(", ")}${r.changed.length > 6 ? " …" : ""}`);
    check(c, "panel equals the sim's KpiReport", r.match.pass, r.match.detail);
    c.info = { station: bn, utilisationBefore: r.baseline[`kpi-station-${bn}`], utilisationAfter: r.after[`kpi-station-${bn}`], kpiRowsChanged: r.changed };
  });

  await cap("C4b", "What-if: operation time factor", async (c) => {
    await clearWhatIf(page);
    const r = await whatIfWithin2Min(page, T0, () => setCtl(page, "whatif-optime", "magneto.B.st03", 2.5));
    check(c, "sim accepted the command", r.commands === 1 && !r.error, r.error ?? "ok");
    check(c, "KPI panel differs after 2 min", r.changed.length > 0, `changed: ${r.changed.slice(0, 6).join(", ")}`);
    check(c, "panel equals the sim's KpiReport", r.match.pass, r.match.detail);
    c.info = { kpiRowsChanged: r.changed };
  });

  await cap("C4c", "What-if: line speed", async (c) => {
    await clearWhatIf(page);
    const r = await whatIfWithin2Min(page, T0, () => setCtl(page, "whatif-speed", "magneto.B.line", 60));
    check(c, "sim accepted the command", r.commands === 1 && !r.error, r.error ?? "ok");
    check(c, "KPI panel differs after 2 min", r.changed.length > 0, `changed: ${r.changed.slice(0, 6).join(", ")}`);
    check(c, "panel equals the sim's KpiReport", r.match.pass, r.match.detail);
    c.info = { kpiRowsChanged: r.changed };
  });

  await cap("C4d", "What-if: buffer size", async (c) => {
    await clearWhatIf(page);
    // Sim v0.5 line-side stock: a trough of capacity 0 holds no bolts, so station s01 waits for parts (flow KPIs move, not only ledger rows).
    // Protocol constants shared with the scorer's seed-noise replay (scorer/lib/flow_noise.ts, v0.5).
    const r = await whatIfWithin2Min(page, WHATIF.t0Ms, () => setCtl(page, "whatif-buffer", WHATIF.C4d.bufferId, WHATIF.C4d.n));
    check(c, "sim accepted the command", r.commands === 1 && !r.error, r.error ?? "ok");
    check(c, "simulation state diverges from the no-change run", r.hashBase !== r.hashAfter, `${r.hashBase} vs ${r.hashAfter}`);
    // Checklist 5: the KPI panel reflects the change within 2 simulated minutes (QA round 04, C3 of the critic's notes).
    check(c, "KPI panel differs from the no-change run after 2 min", r.changed.length > 0, r.changed.length ? `changed: ${r.changed.slice(0, 6).join(", ")}` : "no panel figure changed within 2 simulated minutes");
    check(c, "panel equals the sim's KpiReport", r.match.pass, r.match.detail);
    c.info = await flowInfo(page, r, WHATIF.t0Ms);
  });

  await cap("C4e", "What-if: parts delivery", async (c) => {
    await clearWhatIf(page);
    // Sim v0.5 reorder supply: the delivery delay only bites while a stock is empty and on order.
    // Set-up (in both runs, before t0): the s01 magnet tray reorders only when empty (reorder point 0);
    // run until the tray is nearly empty; then t0 = now and the change is the delivery delay (30 s).
    const E = WHATIF.C4e;
    const TRAY = E.tray;
    const SUP = E.supplyId;
    const setSupply = async (field: string, v: number) => {
      await page.selectOption('[data-testid="whatif-supply-target"]', SUP);
      await page.selectOption('[data-testid="whatif-supply-field"]', field);
      await page.fill('[data-testid="whatif-supply-value"]', String(v));
      await page.click('[data-testid="whatif-supply-apply"]');
    };
    await scrub(page, WHATIF.t0Ms);
    await setSupply("reorderPoint", E.setupReorderPoint);
    await idle(page);
    const trayLevel = async () => ((await hp(page, (h, tray) => h.kpis().report?.stocks?.find((s: any) => s.buffer === tray)?.level ?? -1, TRAY)) as number);
    // v0.6: the coarse drain also goes by exact steps (the step button, 1 simulated minute each), as the
    // headless protocol does (scorer/lib/flow_noise.ts runProtocol). Before v0.6 the coarse steps ran at
    // 1000x and stopped by wall-clock polling; an overshoot past the moment the tray empties left the
    // reorder already placed under the old lead time, so the delay change could not act within the window.
    for (let i = 0; i < E.coarse.max && (await trayLevel()) > E.coarse.above; i++) await stepMinutes(page, E.coarse.stepMs / 60000);
    for (let i = 0; i < E.fine.max && (await trayLevel()) > E.fine.above; i++) await stepMinutes(page, E.fine.stepMs / 60000);
    const t0e = (await hp(page, (h) => h.simNow())) as number;
    const lvl0 = await trayLevel();
    const onOrder0 = (await hp(page, (h, tray) => { const s = h.kpis().report?.stocks?.find((x: any) => x.buffer === tray); return s?.supply ? s.supply.onOrder : -1; }, TRAY)) as number;
    const mE = loadModel(WHATIF.scenarioId, resolve(REPO, "sim", "scenarios"), resolve(REPO, "sim", "params"));
    const nodeT0 = mE.ok ? runProtocol(mE.model, "C4e", WHATIF.seed).t0Ms : null;
    const r = await whatIfWithin2Min(page, t0e, () => setSupply("deliveryDelayS", E.deliveryDelayS));
    check(c, "set-up: tray nearly empty at t0", lvl0 >= 0 && lvl0 <= E.fine.above,`tray level ${lvl0} at t0 = ${(t0e / 60000).toFixed(1)} min`);
    check(c, "set-up: no order on the way at t0 (the delivery change acts on the next order)", onOrder0 === 0, `${onOrder0} on order at t0`);
    check(c, "set-up: t0 equals the headless protocol's t0 (exact steps, seed 1)", nodeT0 !== null && t0e === nodeT0, `browser t0 ${t0e} ms, headless ${nodeT0 ?? "model did not load"} ms`);
    check(c, "sim accepted the command", r.commands === 1 && !r.error, r.error ?? "ok");
    check(c, "simulation state diverges from the no-change run", r.hashBase !== r.hashAfter, `${r.hashBase} vs ${r.hashAfter}`);
    check(c, "KPI panel differs from the no-change run after 2 min", r.changed.length > 0, r.changed.length ? `changed: ${r.changed.slice(0, 6).join(", ")}` : "no panel figure changed within 2 simulated minutes");
    check(c, "panel equals the sim's KpiReport", r.match.pass, r.match.detail);
    c.info = { ...(await flowInfo(page, r, t0e)), trayLevelAtT0: lvl0 };
  });

  await cap("C4f", "What-if: add and remove a conveyor segment (world redrawn from the new layout)", async (c) => {
    await clearWhatIf(page);
    const LINE = "magneto.B.line";
    const AFTER = "magneto.B.s07";
    const FT = 0.3048;
    const sc0 = await hp(page, (h) => h.scene());
    const L0 = (sc0.transports.find((t: { id: string }) => t.id === LINE)?.lengthM ?? NaN) as number;
    // Through the visitor's controls: 3 ft of chain after station 7, with a new work position
    // that takes station 7's last operation, staffed by 1 man.
    const r = await whatIfWithin2Min(page, T0, async () => {
      await page.selectOption('[data-testid="whatif-add-segment-transport"]', LINE);
      await page.selectOption('[data-testid="whatif-add-segment-after"]', AFTER);
      await page.fill('[data-testid="whatif-add-segment-length"]', "3");
      await page.selectOption('[data-testid="whatif-add-segment-unit"]', "ft");
      await page.check('[data-testid="whatif-add-segment-position"]');
      await page.selectOption('[data-testid="whatif-add-segment-from"]', AFTER);
      await page.fill('[data-testid="whatif-add-segment-workers"]', "1");
      await page.click('[data-testid="whatif-add-segment-apply"]');
    });
    check(c, "addSegment accepted by the sim", r.commands === 1 && !r.error, r.error ?? "1 command recorded");
    await page.waitForTimeout(300); // the world rebuild after geometryVersion changed
    const sc1 = await hp(page, (h) => h.scene());
    const L1 = (sc1.transports.find((t: { id: string }) => t.id === LINE)?.lengthM ?? NaN) as number;
    const added = (sc1.added ?? []) as { segment: string; startM: number; endM: number; status: string }[];
    check(c, "layout geometry version advanced and the world rebuilt from it", sc1.geometryVersion > sc0.geometryVersion && sc1.built, `geometryVersion ${sc0.geometryVersion} -> ${sc1.geometryVersion}`);
    check(c, "transport drawn 3 ft longer", Math.abs(L1 - L0 - 3 * FT) < 1e-3, `length ${L0.toFixed(4)} -> ${L1.toFixed(4)} m (expected +${(3 * FT).toFixed(4)})`);
    check(c, "added stretch drawn at its place", added.length === 1 && Math.abs(added[0].endM - added[0].startM - 3 * FT) < 1e-3, JSON.stringify(added));
    const newPos = Object.keys(sc1.stationAlong).filter((k) => !(k in sc0.stationAlong));
    check(c, "new work position drawn", newPos.length === 1 && sc1.stations === sc0.stations + 1, `new: ${newPos.join(", ") || "none"}; stations ${sc0.stations} -> ${sc1.stations}`);
    check(c, "its man drawn", sc1.workers === sc0.workers + 1, `workers drawn ${sc0.workers} -> ${sc1.workers}`);
    check(c, "KPI panel differs from the no-change run after 2 min", r.changed.length > 0, `changed: ${r.changed.slice(0, 6).join(", ")}`);
    check(c, "panel equals the sim's KpiReport", r.match.pass, r.match.detail);
    // A refusal is shown to the visitor and not recorded: an original zone carries operations
    // and cannot go without a station taking them over.
    const nCmd = (await hp(page, (h) => h.getState().whatIf.commands.length)) as number;
    await page.fill('[data-testid="whatif-remove-segment-id"]', "magneto.B.s03.seg");
    await page.selectOption('[data-testid="whatif-remove-segment-takeover"]', "");
    await page.click('[data-testid="whatif-remove-segment-apply"]');
    await idle(page);
    const ref = await hp(page, (h) => h.getState().whatIf);
    const errText = (await page.isVisible('[data-testid="whatif-error"]')) ? await page.$eval('[data-testid="whatif-error"]', (e) => e.textContent ?? "") : "";
    check(c, "sim refusal shown and not recorded", ref.commands.length === nCmd && !!ref.lastError && errText.length > 0, `error shown: "${errText.slice(0, 120)}"`);
    // Remove the added stretch: closing first, then removed once the units on it have passed.
    const segId = await page.$eval('[data-testid="whatif-segment-row"][data-origin="added"]', (e) => e.getAttribute("data-id") ?? "");
    await page.click(`[data-testid="whatif-segment-remove"][data-id="${segId}"]`);
    await idle(page);
    const status1 = await page.$eval(`[data-testid="whatif-segment-row"][data-id="${segId}"]`, (e) => e.getAttribute("data-status") ?? "").catch(() => "gone");
    check(c, "removeSegment accepted; the stretch is closing", status1 === "closing" && !(await hp(page, (h) => h.getState().whatIf.lastError)), `status ${status1}`);
    let status2 = status1;
    for (let i = 0; i < 30 && status2 !== "removed" && status2 !== "gone"; i++) {
      await stepMinutes(page, 2);
      status2 = await page.$eval(`[data-testid="whatif-segment-row"][data-id="${segId}"]`, (e) => e.getAttribute("data-status") ?? "").catch(() => "gone");
    }
    await page.waitForTimeout(300);
    const sc2 = await hp(page, (h) => h.scene());
    const L2 = (sc2.transports.find((t: { id: string }) => t.id === LINE)?.lengthM ?? NaN) as number;
    check(c, "stretch removed after closing; the line is redrawn at its old length", (status2 === "removed" || status2 === "gone") && Math.abs(L2 - L0) < 1e-3, `status ${status2}; length ${L2.toFixed(4)} m (was ${L0.toFixed(4)})`);
    c.info = { segment: segId, newPosition: newPos[0] ?? null, refusal: ref.lastError, kpiRowsChanged: r.changed };
  });

  await cap("C5", "Time controls: pause, 1x to 1000x, scrub, reset", async (c) => {
    addWarmChecks(c, "C5"); // measured in the warm-start phase (D024 item 1)
    await clearWhatIf(page);
    // Pause holds time.
    const a0 = await hp(page, (h) => h.simNow());
    await page.waitForTimeout(400);
    check(c, "paused: time holds", (await hp(page, (h) => h.simNow())) === a0, `t = ${a0}`);
    // Rates at 1x and 1000x.
    const rate = async (x: number, wallMs: number) => {
      await setSpeed(page, x);
      const s0 = await hp(page, (h) => h.simNow());
      const w0 = Date.now();
      await page.click('[data-testid="time-play"]');
      await page.waitForTimeout(wallMs);
      await page.click('[data-testid="time-play"]');
      const w1 = Date.now();
      await idle(page);
      return ((await hp(page, (h) => h.simNow())) - s0) / (w1 - w0);
    };
    const r1 = await rate(1, 1500);
    const r1000 = await rate(1000, 1500);
    check(c, "1x runs at about real time", r1 > 0.7 && r1 < 1.3, `${r1.toFixed(3)} sim ms per wall ms`);
    check(c, "1000x runs at about 1000x", r1000 > 700 && r1000 < 1300, `${r1000.toFixed(0)} sim ms per wall ms`);
    // Scrub back: identical state to the first pass (deterministic replay with snapshots).
    const now = await hp(page, (h) => h.simNow());
    const hEnd = await hp(page, (h) => h.stateHash());
    const tBack = Math.floor((now - 17 * 60000) / 1000) * 1000;
    await scrub(page, tBack);
    const hBack = await hp(page, (h) => h.stateHash());
    check(c, "scrub moves time back", (await hp(page, (h) => h.simNow())) === tBack, `t = ${tBack}`);
    await scrub(page, now);
    const hFwd = await hp(page, (h) => h.stateHash());
    check(c, "scrub forward to the end restores the identical end state", (await hp(page, (h) => h.simNow())) === now && hFwd === hEnd, `${hEnd} / ${hFwd}`);
    await scrub(page, tBack);
    const hBack2 = await hp(page, (h) => h.stateHash());
    check(c, "scrubbing back twice gives the identical state", hBack === hBack2, `${hBack} / ${hBack2}`);
    // Speed presets by key.
    await blur(page);
    await page.keyboard.press("5");
    check(c, "key 5 sets 1000x", (await hp(page, (h) => h.getState().time.speed)) === 1000, "speed preset");
    // Reset.
    await page.click('[data-testid="time-reset"]');
    await idle(page);
    const h0 = await hp(page, (h) => h.stateHash());
    check(c, "reset returns to t = 0", (await hp(page, (h) => h.simNow())) === 0, "t = 0");
    healthBeforeReload = await hp(page, (h) => h.health());
    maxFrameBeforeReload = Math.max(0, ...((await hp(page, (h) => h.frameTimes())) as number[]));
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1&t0=cold`);
    await idle(page);
    const hFresh = await hp(page, (h) => h.stateHash());
    check(c, "reset state equals a fresh load", h0 === hFresh, `${h0} / ${hFresh}`);
  });

  await cap("C6", "KPI panel: live figures, D001 tooltips, utilisation and bottleneck heatmap", async (c) => {
    addWarmChecks(c, "C6"); // measured in the warm-start phase (D024 item 1)
    addRunChecks(c, "C6"); // measured in the running-open phase (v0.6)
    await runTo(page, 20 * 60000);
    const p1 = await panel(page);
    await runTo(page, 35 * 60000);
    const p2 = await panel(page);
    check(c, "figures update as time runs", diff(p1, p2).length > 0, `${diff(p1, p2).length} figures changed`);
    const m = await panelMatchesSim(page);
    check(c, "panel equals the sim's KpiReport", m.pass, m.detail);
    const tips = await page.$$eval('[data-testid="kpi-panel"] tr[data-testid^="kpi-"]', (els) => els.map((e) => ({ id: e.getAttribute("data-testid"), tip: e.querySelector(".tip")?.textContent ?? "" })));
    const need = ["kpi-throughput-hour", "kpi-labour", "kpi-wip", "kpi-lead-mean", "kpi-bottleneck"];
    check(c, "each KPI has a D001 definition tooltip", need.every((n) => (tips.find((t) => t.id === n)?.tip.length ?? 0) > 40) && tips.some((t) => t.tip.includes("D001")), `${tips.length} rows with tooltips`);
    const nSt = (await page.$$('[data-testid^="kpi-station-"]')).length;
    check(c, "utilisation per station", nSt === 14, `${nSt} station bars`);
    const bn = await page.$$eval(".bar.bottleneck", (e) => e.length);
    // sim_api v0.3: a station bottleneck is outlined; a chain bottleneck (kind "transport") outlines no station bar and is named in the row.
    const bk = (await hp(page, (h) => { const w = h.kpis().window; return w ? { kind: w.bottleneck.kind, t: w.bottleneck.transportId } : null; })) as { kind: string; t: string | null } | null;
    const bnRow = await page.$eval('[data-testid="kpi-bottleneck"]', (e) => e.textContent ?? "");
    check(c, "bottleneck marked", bk?.kind === "station" ? bn === 1 : bn === 0 && (bk?.kind !== "transport" || bnRow.includes(bk.t ?? "?")), `${bn} station bar(s) marked, kind ${bk?.kind}`);
    await page.selectOption('[data-testid="overlay-heatmap"]', "utilisation");
    await page.waitForTimeout(200);
    const ov = await hp(page, (h) => h.getState().overlays.heatmap);
    check(c, "3D heatmap overlay on", ov === "utilisation", ov);
    await blur(page);
    await page.keyboard.press("h");
    check(c, "H cycles the heatmap", (await hp(page, (h) => h.getState().overlays.heatmap)) === "blocked", "utilisation -> blocked");
  });
} finally {
  const health = await page.evaluate(() => (window as any).__hp?.health()).catch(() => null);
  const ft = await page.evaluate(() => (window as any).__hp?.frameTimes()).catch(() => []);
  await browser.close();
  await served.close();
  const hb = healthBeforeReload as { consoleErrors: string[]; longFrames: number; longFramesAll?: number; maxFrameMsAll?: number; frames: number } | null;
  const passed = results.filter((r) => r.pass).length;
  const summary = {
    schema: "hp-check5-ui/1",
    check: 5,
    runId,
    commit: commitArg,
    measuredAt: new Date().toISOString(),
    browser: how,
    backend,
    url: served.url,
    capabilities: results,
    passed,
    total: results.length,
    allPass: results.length > 0 && passed === results.length,
    excellent: {
      consoleErrors: [...(hb?.consoleErrors ?? []), ...(health?.consoleErrors ?? [])],
      pageErrors,
      // Whole script, loads and scenario rebuilds included (scorer v0.3 request): every frame of both page loads.
      longFramesOver100ms: (hb?.longFramesAll ?? hb?.longFrames ?? 0) + (health?.longFramesAll ?? health?.longFrames ?? 0),
      longFramesOver100msExcludingLoads: (hb?.longFrames ?? 0) + (health?.longFrames ?? 0),
      framesSeen: (hb?.frames ?? 0) + (health?.frames ?? 0),
      maxFrameMsAll: Math.max(hb?.maxFrameMsAll ?? 0, health?.maxFrameMsAll ?? 0),
      maxFrameMsLast600: Math.max(maxFrameBeforeReload, ...(ft.length ? ft : [0])),
      note: "frames > 100 ms counted by the page over the whole life of both page loads of the script, loading and scenario rebuilds INCLUDED (longFramesOver100ms, maxFrameMsAll); the ui_state §7 figure that excludes 500 ms after a load or rebuild is longFramesOver100msExcludingLoads; maxFrameMsLast600 is the largest of the last 600 frames per page load",
      // Reported only: the warm-start phase's page load (D024 item 1) is not part of the counts above, which keep their earlier meaning (page errors of every load are in pageErrors).
      warmStartPhaseHealth: warmPhaseHealth,
      // Reported only (v0.6): the running-open phase (play time after first view, 1x rate, samples, page health).
      runningOpenPhase: runPhaseInfo,
    },
    seconds: Math.round((Date.now() - tStart) / 1000),
  };
  console.log(`\ncheck 5: ${passed}/${results.length} capabilities pass (${summary.seconds} s, ${how}, renderer ${backend})`);
  console.log(`console errors: ${summary.excellent.consoleErrors?.length ?? "n/a"}, page errors: ${pageErrors.length}, frames > 100 ms: ${summary.excellent.longFramesOver100ms} of ${summary.excellent.framesSeen} incl. loads (${summary.excellent.longFramesOver100msExcludingLoads} excl.), max frame ${summary.excellent.maxFrameMsAll.toFixed(1)} ms over all frames, ${summary.excellent.maxFrameMsLast600?.toFixed(1)} ms over the last 600 per page load`);
  // Machine-readable result for the scorer: always scorer/out/check5_ui.json; --json <file> and --round NN
  // (docs/qa/round-NN.ui.json) in addition. Schema hp-check5-ui/1: { schema, check: 5, runId, commit, measuredAt, browser,
  // backend, url, capabilities: [{ id, capability, pass, checks: [{ name, pass, detail }], error?, info? }],
  // passed, total, allPass, excellent: { consoleErrors, pageErrors, longFramesOver100ms (whole script, loads included), longFramesOver100msExcludingLoads, framesSeen, maxFrameMsAll, maxFrameMsLast600 }, seconds }.
  const text = JSON.stringify(summary, null, 2) + "\n";
  const roundArg = args.includes("--round") ? args[args.indexOf("--round") + 1] : null;
  for (const f of [resolve(REPO, "scorer", "out", "check5_ui.json"), ...(jsonOut ? [resolve(jsonOut)] : []), ...(roundArg ? [resolve(REPO, "docs", "qa", `round-${String(roundArg).padStart(2, "0")}.ui.json`)] : [])]) {
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
  process.exitCode = summary.allPass ? 0 : 1;
}
