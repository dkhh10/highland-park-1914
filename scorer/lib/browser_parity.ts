// Check 3, subtest determinism_browser: the same scenario, seed and commands run headless in
// Node and inside a real browser Web Worker must give identical state hashes at every
// checkpoint, an identical final KPI report, an identical event stream (count and digest), and
// an exact snapshot/restore replay on both sides.
//
// How: Vite bundles scorer/browser/ (page + sim/worker/worker.ts, the same bundling path the
// frontend uses) into a temp directory; a local HTTP server serves it; Playwright drives a
// Chromium-family browser. If no browser can be launched the subtest scores 0 and says why;
// it is never replaced by a Node worker thread (that would not test a browser engine).
// WebKit (QA round 04, C7): when a WebKit build is on this machine for playwright-core (its own
// revision, or else the newest cached ms-playwright webkit-* build; never downloaded), the same
// plan also runs there and a scenario scores 100 only if both engines match Node. Without a
// WebKit build the subtest is the Chromium result and the report says "WebKit: not available".

import { createServer, type Server } from "node:http";
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createSim, type Command, type Model, type Sim } from "../../sim/src/index";
import { loadScenarioFiles } from "../../sim/node/files";
import { compareParity, runParityPlan, type ParityDriver, type ParityInput, type ParityOutput } from "./parity_plan";
import type { Subtest } from "../checks/check3_causal";
import { loadModel } from "./runner";

const HERE = dirname(fileURLToPath(import.meta.url));
const BROWSER_ROOT = resolve(HERE, "..", "browser");
const REPO = resolve(HERE, "..", "..");

export interface BrowserInfo {
  launched: boolean;
  how: string; // "playwright chromium" | "playwright channel chrome" | reason it failed
  version: string | null;
  userAgent: string | null;
}

export interface ParityRun {
  info: BrowserInfo;
  perScenario: Record<string, Subtest>;
  /** The WebKit run: launched (with its per-scenario results folded into perScenario) or why not. */
  webkit?: { available: boolean; how: string; version: string | null; userAgent: string | null; perScenario?: Record<string, Subtest> };
}

/** Plan for one scenario: checkpoints across warm-up and measured shift, two what-if commands. */
/**
 * One segment added at 3/4 of the first shift and removed at 7/4: on a paced chain a stretch of
 * one pitch after the middle station with a new position that takes over the operations of the
 * station after it; on a hand slide one WIP place and a new position likewise. Plan values, not
 * model inputs.
 */
function segmentCommands(model: Model, S: number): { atMs: number; command: Command }[] {
  const t = model.transports.find((x) => x.kind === "paced_chain" || x.kind === "hand_slide");
  if (!t || t.stations.length < 3) return [];
  const mid = model.stations[t.stations[Math.floor(t.stations.length / 2) - 1]];
  const next = model.stations[t.stations[Math.floor(t.stations.length / 2)]];
  const ops = next.ops.filter((o) => o !== t.pushOp);
  if (ops.length === 0) return [];
  const id = `${t.id}.parity_seg`;
  const pos = { id: `${t.id}.parity_pos`, ops, from: next.id, workers: 1 };
  const add: Command = t.kind === "paced_chain"
    ? { type: "addSegment", transport: t.id, after: mid.id, length: t.pitchM, unit: "m", id, stations: [pos] }
    : { type: "addSegment", transport: t.id, after: mid.id, places: 1, id, stations: [pos] };
  return [
    { atMs: Math.floor((3 * S) / 4), command: add },
    { atMs: Math.floor((7 * S) / 4), command: { type: "removeSegment", id } },
  ];
}

export function parityInput(model: Model, scenario: unknown, params: ParityInput["params"], seed: number): ParityInput {
  const S = model.shiftMs;
  const work = model.stations.filter((s) => s.role === "work" && s.ops.length > 0);
  const commands: { atMs: number; command: Command }[] = [];
  if (work.length > 0) {
    commands.push({ atMs: Math.floor(S / 2), command: { type: "setOpTimeFactor", opId: work[0].ops[0], factor: 1.25 } });
    const last = work[work.length - 1];
    commands.push({ atMs: Math.floor((5 * S) / 4), command: { type: "setWorkers", stationId: last.id, n: last.workers + 1 } });
  }
  // Segments (sim v0.4): added before the snapshot, removed after it, so the snapshot carries a
  // changed geometry and the replay crosses a closing and a removal.
  const seg = segmentCommands(model, S);
  commands.push(...seg);
  commands.sort((a, b) => a.atMs - b.atMs);
  return {
    scenario, params, seed,
    checkpoints: [Math.floor(S / 4), Math.floor(S / 2), S, Math.floor((3 * S) / 2), 2 * S],
    commands,
    window: { fromMs: S, toMs: 2 * S },
    snapshotAtMs: S,
  };
}

/** Node side: the sim called directly, as the headless scorer calls it. */
export function nodeDriver(): ParityDriver {
  let sim: Sim | null = null;
  let off: (() => void) | null = null;
  const need = () => {
    if (!sim) throw new Error("not loaded");
    return sim;
  };
  return {
    async load(input, onEvent) {
      sim = createSim(input.scenario, input.params, { seed: input.seed });
      off = sim.on(onEvent);
    },
    async step(t) { need().step(t); },
    async apply(c) { need().apply(c); },
    async hash() { return need().stateHash(); },
    async kpisJson(w) { return JSON.stringify(need().kpis(w)); },
    async snapshot() { return need().snapshot(); },
    async stopEvents() { if (off) off(); off = null; },
    async restore(s) { need().restore(s); },
  };
}

const MIME: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".map": "application/json", ".json": "application/json" };

function serve(dir: string): Promise<{ server: Server; url: string }> {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const file = normalize(join(root, path === "/" ? "index.html" : path));
    if (!file.startsWith(root) || !existsSync(file)) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => {
    const a = server.address();
    ok({ server, url: `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}/` });
  }));
}

/** Bundles the parity page and the sim worker with Vite into outDir. */
export async function buildParityBundle(outDir: string): Promise<void> {
  const { build } = await import("vite");
  await build({
    configFile: false,
    root: BROWSER_ROOT,
    base: "./",
    logLevel: "error",
    server: { fs: { allow: [REPO] } },
    worker: { format: "es" },
    build: { outDir, emptyOutDir: true, minify: false, target: "es2022", reportCompressedSize: false },
  });
}

type PwBrowser = { version(): string; newPage(): Promise<PwPage>; close(): Promise<void> };
type PwPage = {
  goto(url: string): Promise<unknown>;
  waitForFunction(fn: string, arg?: unknown, opts?: { timeout?: number }): Promise<unknown>;
  evaluate<R, A>(fn: (a: A) => R | Promise<R>, arg: A): Promise<R>;
  setDefaultTimeout(ms: number): void;
  on(ev: "console" | "pageerror", f: (x: { text?: () => string; message?: string }) => void): void;
  close(): Promise<void>;
};

/** WebKit through playwright-core: its own build, else the newest cached ms-playwright webkit-* build. Never downloads. */
async function launchWebKit(): Promise<{ browser: PwBrowser; how: string } | { error: string }> {
  let webkit: { launch(o: Record<string, unknown>): Promise<PwBrowser>; executablePath(): string };
  try {
    ({ webkit } = (await import("playwright-core")) as unknown as { webkit: typeof webkit });
  } catch (e) {
    return { error: `playwright-core is not installed (${(e as Error).message})` };
  }
  const own = (() => { try { return webkit.executablePath(); } catch { return ""; } })();
  if (own && existsSync(own)) {
    try {
      return { browser: await webkit.launch({ headless: true }), how: "playwright webkit" };
    } catch (e) {
      return { error: `playwright webkit: ${String((e as Error).message).split("\n")[0]}` };
    }
  }
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), "Library", "Caches", "ms-playwright");
  const builds = existsSync(cache) ? readdirSync(cache).filter((d) => /^webkit-\d+$/.test(d)).sort((a, b) => Number(b.slice(7)) - Number(a.slice(7))) : [];
  const exe = builds.map((d) => join(cache, d, "pw_run.sh")).find((f) => existsSync(f));
  if (!exe) return { error: `not available: no WebKit build for playwright-core (expected ${own || "?"}; none cached in ${cache}); not downloaded` };
  try {
    return { browser: await webkit.launch({ headless: true, executablePath: exe }), how: `playwright webkit (cached build ${exe.split("/").slice(-2, -1)[0]}; playwright-core expects ${own.split("/").find((x) => x.startsWith("webkit-")) ?? "?"})` };
  } catch (e) {
    return { error: `not available: cached WebKit ${exe} did not launch (${String((e as Error).message).split("\n")[0]})` };
  }
}

async function launch(): Promise<{ browser: PwBrowser; how: string } | { error: string }> {
  let chromium: { launch(o: Record<string, unknown>): Promise<PwBrowser> };
  try {
    ({ chromium } = (await import("playwright-core")) as unknown as { chromium: typeof chromium });
  } catch (e) {
    return { error: `playwright-core is not installed (${(e as Error).message})` };
  }
  const tries: [string, Record<string, unknown>][] = [];
  const forced = process.env.HP_PARITY_CHANNEL;
  if (forced) tries.push([`playwright channel ${forced}`, { channel: forced }]);
  else tries.push(["playwright chromium", {}], ["playwright channel chrome", { channel: "chrome" }]);
  const errors: string[] = [];
  for (const [how, opts] of tries) {
    try {
      return { browser: await chromium.launch({ headless: true, ...opts }), how };
    } catch (e) {
      errors.push(`${how}: ${String((e as Error).message).split("\n")[0]}`);
    }
  }
  return { error: `no browser could be launched (${errors.join("; ")})` };
}

/**
 * Runs the parity plan for every scenario id (seed = first scorer seed) in Node and in the
 * browser worker. Scenarios that do not load score 0 here as in the other subtests.
 */
/** Runs the plan for every id in one launched browser; the Node results are computed once by the caller. */
async function runEngine(browser: PwBrowser, how: string, url: string, ids: string[], inputs: Record<string, { input: ParityInput; node: ParityOutput } | { errors: string[] }>, seed: number): Promise<{ perScenario: Record<string, Subtest>; userAgent: string | null }> {
  const perScenario: Record<string, Subtest> = {};
  let userAgent: string | null = null;
  for (const id of ids) {
    const x = inputs[id];
    if ("errors" in x) {
      perScenario[id] = { score: 0, detail: { errors: x.errors }, failures: [`${id} does not load`] };
      continue;
    }
    const page = await browser.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e.message)));
    page.setDefaultTimeout(600_000);
    let br: (ParityOutput & { userAgent: string }) | null = null;
    let err: string | null = null;
    try {
      await page.goto(url);
      await page.waitForFunction("globalThis.parityReady === true", undefined, { timeout: 60_000 });
      br = await page.evaluate((inp: ParityInput) => (globalThis as unknown as { runParity(i: ParityInput): Promise<ParityOutput & { userAgent: string }> }).runParity(inp), x.input);
    } catch (e) {
      err = `${(e as Error).message.split("\n")[0]}${pageErrors.length ? `; page errors: ${pageErrors.join(" | ")}` : ""}`;
    } finally {
      await page.close();
    }
    if (!br) {
      perScenario[id] = { score: 0, detail: { seed, error: err }, failures: [`browser run failed (${how}): ${err}`] };
      continue;
    }
    userAgent = br.userAgent;
    const cmp = compareParity(x.node, br);
    perScenario[id] = {
      score: cmp.ok ? 100 : 0,
      detail: { seed, browser: `${how} ${browser.version()}`, plan: { checkpoints: x.input.checkpoints, commands: x.input.commands, window: x.input.window, snapshotAtMs: x.input.snapshotAtMs }, ...cmp, events: x.node.events, eventsBrowser: br.events, replayHashBrowser: br.replayHash },
      failures: cmp.problems.map((p) => `${how}: ${p}`),
    };
  }
  return { perScenario, userAgent };
}

/**
 * Runs the parity plan for every scenario id (seed = first scorer seed) in Node and in the
 * browser worker: Chromium (required), then WebKit when a build is available (see the header).
 * Scenarios that do not load score 0 here as in the other subtests.
 */
export async function browserParity(ids: string[], scenarioDir: string, paramDir: string, seed: number): Promise<ParityRun> {
  const perScenario: Record<string, Subtest> = {};
  const fail = (why: string): ParityRun => {
    for (const id of ids) perScenario[id] = { score: 0, detail: { seed, reason: why }, failures: [`browser parity not measured: ${why}`] };
    return { info: { launched: false, how: why, version: null, userAgent: null }, perScenario, webkit: { available: false, how: "not tried (no Chromium run)", version: null, userAgent: null } };
  };
  const out = mkdtempSync(join(tmpdir(), "hp-parity-"));
  let server: Server | null = null;
  const open: PwBrowser[] = [];
  try {
    try {
      await buildParityBundle(out);
    } catch (e) {
      return fail(`Vite could not bundle the worker: ${(e as Error).message.split("\n")[0]}`);
    }
    const l = await launch();
    if ("error" in l) return fail(l.error);
    open.push(l.browser);
    const s = await serve(out);
    server = s.server;
    const inputs: Record<string, { input: ParityInput; node: ParityOutput } | { errors: string[] }> = {};
    for (const id of ids) {
      const loaded = loadModel(id, scenarioDir, paramDir);
      if (!loaded.ok) {
        inputs[id] = { errors: loaded.errors };
        continue;
      }
      const f = loadScenarioFiles(id, scenarioDir, paramDir);
      const input = parityInput(loaded.model, f.scenario, f.tables, seed);
      inputs[id] = { input, node: await runParityPlan(nodeDriver(), input) };
    }
    const chrome = await runEngine(l.browser, l.how, s.url, ids, inputs, seed);
    const info: BrowserInfo = { launched: true, how: l.how, version: l.browser.version(), userAgent: chrome.userAgent };
    Object.assign(perScenario, chrome.perScenario);
    const wk = await launchWebKit();
    if ("error" in wk) return { info, perScenario, webkit: { available: false, how: wk.error, version: null, userAgent: null } };
    open.push(wk.browser);
    const safari = await runEngine(wk.browser, wk.how, s.url, ids, inputs, seed);
    for (const id of ids) {
      const a = perScenario[id], b = safari.perScenario[id];
      perScenario[id] = {
        score: Math.min(a.score, b.score),
        detail: { ...(a.detail as object), webkit: { score: b.score, detail: b.detail } },
        failures: [...a.failures, ...b.failures],
      };
    }
    return { info, perScenario, webkit: { available: true, how: wk.how, version: wk.browser.version(), userAgent: safari.userAgent, perScenario: safari.perScenario } };
  } finally {
    for (const b of open) await b.close().catch(() => undefined);
    if (server) await new Promise<void>((ok) => server!.close(() => ok()));
    rmSync(out, { recursive: true, force: true });
  }
}
