// Checks 4, 5 and 6 computed by the scorer (QA round 04, C5): the scorer recomputes every figure
// from raw results, never trusts a declared pass, binds browser results to its own run, and
// refuses a visual file whose renders do not prove matched-camera poses. SYNTHETIC data only.

import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check5FromRun, REQUIRED_CAPABILITIES, scoreUiResult } from "../checks/check5_interaction";
import { BUSY_COMPETING_CORES, check6FromRuns, frameStats, machineBusy, pendingChildren, scorePerfResult } from "../checks/check6_perf";
import { CRITERIA, expectedPose, KEY_SCHEMA, PAIRS_SCHEMA, scoreVisual, sha256, VISUAL_SCHEMA } from "../checks/check4_visual";
import type { ScriptRun } from "../lib/ui_runs";

// ------------------------------------------------------------------ check 5
const cap = (id: string, pass = true, extra: Record<string, unknown> = {}) => ({ id, capability: id, pass, checks: [{ name: "x", pass, detail: pass ? "ok" : "broken" }], ...extra });
const uiResult = (caps: unknown[], ex: Record<string, unknown> = {}) => ({
  schema: "hp-check5-ui/1", runId: "r", commit: "c", capabilities: caps,
  excellent: { consoleErrors: [], pageErrors: [], longFramesOver100ms: 0, framesSeen: 100, maxFrameMsLast600: 40, ...ex },
});
const run = (result: Record<string, unknown> | null, problem: string | null = null): ScriptRun => ({ runId: "r", commit: "c", file: "/x.json", exitCode: 0, startedAt: 0, seconds: 1, stdoutTail: "", stderrTail: "", result, problem });

describe("check 5: interaction scored by the scorer", () => {
  it("score = share of required capabilities; pass = 100 %; excellent needs no errors and no long frame", () => {
    // C4d/C4e must move a flow KPI row (not only parts-ledger rows) for excellent (scorer v0.4, N4.3)
    const flow = { info: { kpiRowsChanged: ["kpi-throughput.window", "kpi-parts-stock-x.window"] } };
    const all = REQUIRED_CAPABILITIES.map((c) => cap(c.id, true, c.id === "C4d" || c.id === "C4e" ? flow : {}));
    // v0.5 (N9.5): and the flow evaluation must show a flow row beyond seed noise
    const FLOW = { C4d: { flow: true }, C4e: { flow: true } };
    const s = scoreUiResult(uiResult(all), FLOW);
    expect([s.score, s.pass, s.excellent]).toEqual([100, true, true]);
    expect(scoreUiResult(uiResult(all)).excellent).toBe(false);
    const ledgerOnly = scoreUiResult(uiResult(REQUIRED_CAPABILITIES.map((c) => cap(c.id))));
    expect([ledgerOnly.score, ledgerOnly.pass, ledgerOnly.excellent]).toEqual([100, true, false]);
    expect(scoreUiResult(uiResult(all, { longFramesOver100ms: 1 }), FLOW).excellent).toBe(false);
    expect(scoreUiResult(uiResult(all, { consoleErrors: ["boom"] }), FLOW).excellent).toBe(false);
    expect(scoreUiResult(uiResult(all, { maxFrameMsLast600: 100.5 }), FLOW).excellent).toBe(false);
  });

  it("recomputes each capability from its checks and fails a missing one (a declared pass is not trusted)", () => {
    const caps = REQUIRED_CAPABILITIES.map((c) => cap(c.id));
    caps[3] = { ...cap(caps[3].id, false), pass: true }; // declares pass, a check failed
    caps.pop(); // C6 missing
    caps.push({ id: "C4c", capability: "dup", pass: true, checks: [], error: undefined } as never);
    const s = scoreUiResult(uiResult(caps));
    expect(s.pass).toBe(false);
    expect(s.score).toBeCloseTo((100 * 11) / 13, 6);
    expect(s.failures.join("\n")).toMatch(/C6 .*missing from the result/);
    expect(s.failures.join("\n")).toMatch(/declared pass=true, its own checks say false/);
    // a capability with no checks or an error fails
    const t = scoreUiResult(uiResult(REQUIRED_CAPABILITIES.map((c, i) => (i === 0 ? { id: c.id, capability: "x", pass: true, checks: [] } : i === 1 ? { ...cap(c.id), error: "timeout" } : cap(c.id)))));
    expect(t.rows.filter((r) => !r.pass).map((r) => r.id)).toEqual(["C1a", "C1b"]);
  });

  it("no result: 0 with the reason; no browser is named as such", () => {
    expect(check5FromRun(null, "not built: no ui/ directory").score).toBe(0);
    const r = check5FromRun({ ...run(null, "scorer/ui/check_ui.ts wrote no result (exit code 1): browserType.launch: Executable doesn't exist"), stderrTail: "" }, "");
    expect(r.score).toBe(0);
    expect(r.reason).toMatch(/^no browser could be launched/);
    const rejected = check5FromRun(run(null, "result run id \"old\" is not this invocation's (r)"), "");
    expect([rejected.score, rejected.pass]).toEqual([0, false]);
  });
});

// ------------------------------------------------------------------ check 6
const P = 1000 / 60;
const vsynced = (n: number, slow: number[] = []) => [...Array.from({ length: n }, (_, i) => P + (i % 2 ? 0.3 : -0.3)), ...slow];
const perf = (frames: number[], o: Record<string, unknown> = {}) => ({
  schema: "hp-check6-perf/2", runId: "r", commit: "c", viewport: "2560x1440 @1x",
  runs: [{ speed: 60, tier: "high", backend: "webgpu", frameTimesMs: frames }],
  load: [
    { throttleMbit: null, readyMs: 400, firstFrameMs: 450, worldBuiltMs: 700, transferredBytesAtBuilt: 5e6, transferredBytesAtCrowd: 7e6, physicallyConsistent: null, minTransferMsAtBuilt: null },
    { throttleMbit: 50, readyMs: 900, firstFrameMs: 950, worldBuiltMs: 1500, transferredBytesAtBuilt: 5e6, transferredBytesAtCrowd: 7e6, physicallyConsistent: true, minTransferMsAtBuilt: 800 },
  ],
  machineLoad: { samples: [{ competingCores: 0.2, load1PerCore: 0.9 }, { competingCores: 0.3, load1PerCore: 0.9 }] },
  ...o,
});

describe("check 6: performance budgets applied by the scorer", () => {
  it("1 % low is the mean of the slowest 1 %; the vsync cap is recognised from the distribution", () => {
    const st = frameStats(vsynced(990, Array(10).fill(30)))!;
    expect(st.low1Fps).toBeCloseTo(1000 / 30, 6);
    expect(st.capShown).toBe(true);
    expect(st.medianFps).toBeLessThan(60.01);
    // an uncapped renderer: many frames far faster than the period, no cap shown
    expect(frameStats([...Array(500).fill(10), ...Array(501).fill(16.9)])!.capShown).toBe(false);
  });

  it("desktop median 59.5..60 counts as 60 only when the cap is shown; phone not measured blocks pass and excellent", () => {
    const capped = scorePerfResult(perf(vsynced(1000)));
    const med = capped.budgets.find((b) => b.id === "desktop.median")!;
    expect(med.met).toBe(true);
    expect(capped.desktopMet).toBe(true);
    expect(capped.pass).toBe(false); // checklist: pass needs "phone loads"
    expect(capped.excellent).toBe(false);
    expect(capped.score).toBeCloseTo((100 * 4) / 6, 6);
    // 59.6 fps with no cap visible (broad distribution): applied as written, not met
    const broad = Array.from({ length: 1001 }, (_, i) => 1000 / 59.6 + ((i % 7) - 3) * 2);
    expect(scorePerfResult(perf(broad)).budgets.find((b) => b.id === "desktop.median")!.met).toBe(false);
    // wrong viewport: desktop not met
    expect(scorePerfResult(perf(vsynced(1000), { viewport: "1600x900 @1x" })).desktopMet).toBe(false);
  });

  it("1 % low below 45 fails the desktop budget; a physically impossible load is not accepted", () => {
    const s = scorePerfResult(perf(vsynced(980, Array(20).fill(40))));
    expect(s.budgets.find((b) => b.id === "desktop.low1")!.met).toBe(false);
    const p = perf(vsynced(1000)) as { load: { physicallyConsistent: boolean }[] };
    p.load[1].physicallyConsistent = false;
    expect(scorePerfResult(p).budgets.find((b) => b.id === "load.first")!.met).toBe(false);
  });

  it("a busy machine scores 0 with the numbers reported; busy is recomputed from the raw samples", () => {
    const busy = perf(vsynced(1000), { machineLoad: { samples: [{ competingCores: 0.2 }, { competingCores: BUSY_COMPETING_CORES + 0.01 }] }, trustworthy: true });
    expect(machineBusy(busy).busy).toBe(true);
    const r = check6FromRuns([run(busy)], "");
    expect([r.score, r.pass]).toEqual([0, false]);
    expect(r.reason).toMatch(/^untrustworthy/);
    expect((r.details as { budgets: unknown[] }).budgets.length).toBe(6);
    const ok = check6FromRuns([run(busy), run(perf(vsynced(1000)))], "", "waited 30 s");
    expect(ok.score).toBeCloseTo((100 * 4) / 6, 6);
    // a declared score or pass in the file is ignored
    expect(scorePerfResult(perf([], { score: 100, pass: true })).pass).toBe(false);
  });

  it("before the run the scorer waits for its children, except the ps probe and the resident esbuild service", () => {
    const row = (pid: number, ppid: number, comm: string) => ({ pid, ppid, cpuS: 0, comm });
    const kids = [row(11, 10, "/path/node_modules/@esbuild/darwin-arm64/bin/esbuild"), row(12, 10, "ps"), row(13, 10, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"), row(14, 13, "Google Chrome Helper (GPU)")];
    expect(pendingChildren(kids, 10).map((r) => r.pid)).toEqual([13, 14]);
    expect(pendingChildren(kids.slice(0, 2), 10)).toEqual([]);
    // an esbuild deeper in the tree (a build still running) is waited for
    expect(pendingChildren([row(20, 13, "esbuild")], 10).map((r) => r.pid)).toEqual([20]);
  });

  it("trust is judged on competing load (D012), not on the load average; no samples means trust cannot be shown", () => {
    // high load average from the run's own browser, little competing load: trusted
    expect(machineBusy(perf(vsynced(1000))).busy).toBe(false);
    // a /1-style result with only load-average samples: no competing-load samples, untrustworthy
    expect(machineBusy(perf(vsynced(1000), { machineLoad: { samples: [{ load1PerCore: 0.1 }] } })).busy).toBe(true);
    expect(machineBusy(perf(vsynced(1000), { machineLoad: undefined })).detail).toMatch(/trust cannot be shown/);
    // exactly at the threshold is not busy; the peak decides, not the mean
    expect(machineBusy(perf(vsynced(1000), { machineLoad: { samples: [{ competingCores: BUSY_COMPETING_CORES }] } })).busy).toBe(false);
    const spike = machineBusy(perf(vsynced(1000), { machineLoad: { samples: [...Array(20).fill({ competingCores: 0 }), { competingCores: BUSY_COMPETING_CORES + 0.5 }] } }));
    expect(spike.busy).toBe(true);
    expect(spike.mean!).toBeLessThan(BUSY_COMPETING_CORES);
  });
});

// ------------------------------------------------------------------ check 4
function visualTree(): { root: string; render: (photo: string, pose?: Partial<{ dx: number; verified: boolean; state: string }>) => string } {
  const root = mkdtempSync(join(tmpdir(), "hp-vis-"));
  mkdirSync(join(root, "world", "cameras"), { recursive: true });
  mkdirSync(join(root, "renders", "r"), { recursive: true });
  mkdirSync(join(root, "docs", "reference"), { recursive: true });
  const render = (photo: string, o: Partial<{ dx: number; verified: boolean; state: string }> = {}) => {
    const cam = { photo, state: "A", position: { X: 100, Y: 50, Z: 5 }, target: { X: 120, Y: 60, Z: 4 }, hfov_deg: 50, photoFile: `docs/reference/${photo}.jpg` };
    writeFileSync(join(root, "world", "cameras", `${photo}.json`), JSON.stringify(cam));
    writeFileSync(join(root, cam.photoFile), `photo ${photo}`);
    const want = expectedPose(cam);
    const png = Buffer.from(`png of ${photo}`);
    const rel = `renders/r/${photo}_A.png`;
    writeFileSync(join(root, rel), png);
    const pos: [number, number, number] = [want.position[0] + (o.dx ?? 0), want.position[1], want.position[2]];
    writeFileSync(join(root, rel.replace(/\.png$/, ".json")), JSON.stringify({
      camera: photo, state: o.state ?? "A", mode: "photo1914", cameraPoseVerified: o.verified ?? true, pngSha256: sha256(png), width: 1600,
      cameraPose: { mode: "matched", position: pos, yaw: want.yaw, pitch: want.pitch, hfovDeg: want.hfovDeg, matched: { id: photo, ...want } },
    }));
    return rel;
  };
  return { root, render };
}
const rub = (x: number) => Object.fromEntries(CRITERIA.map((k) => [k, x]));

function blindSet(root: string, items: { photo: string; render: string }[], real: ("left" | "right")[]) {
  const pairs = items.map((it, i) => {
    const img = `renders/r/blind/P0${i + 1}.png`;
    mkdirSync(join(root, "renders", "r", "blind"), { recursive: true });
    writeFileSync(join(root, img), `pair ${i}`);
    return { pair: `P0${i + 1}`, image: img, sha256: sha256(readFileSync(join(root, img))) };
  });
  const key = JSON.stringify({ schema: KEY_SCHEMA, pairs: items.map((it, i) => ({ pair: `P0${i + 1}`, real: real[i], photo: it.photo, photoCrop: [10, 10, 400, 300], render: it.render, renderSha256: sha256(readFileSync(join(root, it.render))) })) });
  writeFileSync(join(root, "docs", "key.json"), key);
  writeFileSync(join(root, "renders", "r", "blind", "pairs.json"), JSON.stringify({ schema: PAIRS_SCHEMA, pairs, keyFile: "docs/key.json", keySha256: sha256(Buffer.from(key)) }));
  return "renders/r/blind/pairs.json";
}

describe("check 4: visual file validated and scored by the scorer", () => {
  it("computes rubric averages and fool rate; pass withheld below 20 photos, without a tour, or when not blind", () => {
    const { root, render } = visualTree();
    const items = ["R001", "R002"].map((p) => ({ photo: p, render: render(p) }));
    const pairs = blindSet(root, items, ["left", "right"]);
    const v = {
      schema: VISUAL_SCHEMA, photos: items.map((x, i) => ({ photo: x.photo, render: x.render, rubric: rub(i === 0 ? 4 : 3) })),
      blind: { pairs, viewer: "fresh agent", viewerSawImagesBefore: false, picks: [{ pair: "P01", pick: "left", confidence: 0.55 }, { pair: "P02", pick: "right", confidence: 0.9 }] },
    };
    const s = scoreVisual(root, v);
    expect(s.problems).toEqual([]);
    expect(s.photoAvg).toBeCloseTo(3.5, 9);
    expect(s.blind!.foolRate).toBeCloseTo(0.5, 9); // right but under 60 % confident counts as fooled
    expect(s.score).toBeCloseTo((100 * 2.5) / 4 / 2 + 100 / 2, 6);
    expect(s.pass).toBe(false);
    expect(s.gates.find((g) => g.name.startsWith("tour"))!.ok).toBe(false);
    expect(s.gates.find((g) => g.name.startsWith("at least 20"))!.ok).toBe(false);
    expect(scoreVisual(root, { ...v, blind: { ...v.blind, viewerSawImagesBefore: true } }).gates.find((g) => g.name === "blind test was blind")!.ok).toBe(false);
  });

  it("refuses renders that do not prove the matched camera, changed images and a key edited after generation", () => {
    const { root, render } = visualTree();
    const bad = (o: Parameters<typeof render>[1]) => scoreVisual(root, { schema: VISUAL_SCHEMA, photos: [{ photo: "R001", render: render("R001", o), rubric: rub(5) }] });
    expect(bad({}).problems).toEqual([]);
    expect(bad({ verified: false }).problems.join()).toMatch(/cameraPoseVerified/);
    expect(bad({ dx: 0.05 }).problems.join()).toMatch(/final pose differs/);
    expect(bad({ state: "B" }).problems.join()).toMatch(/photo shows state A/);
    const rel = render("R001");
    writeFileSync(join(root, rel), "retouched");
    expect(scoreVisual(root, { schema: VISUAL_SCHEMA, photos: [{ photo: "R001", render: rel, rubric: rub(5) }] }).problems.join()).toMatch(/PNG SHA-256/);
    const r2 = render("R002");
    const pairs = blindSet(root, [{ photo: "R002", render: r2 }], ["left"]);
    writeFileSync(join(root, "docs", "key.json"), JSON.stringify({ schema: KEY_SCHEMA, pairs: [] }));
    const s = scoreVisual(root, { schema: VISUAL_SCHEMA, photos: [{ photo: "R002", render: r2, rubric: rub(5) }], blind: { pairs, viewer: "v", viewerSawImagesBefore: false, picks: [{ pair: "P01", pick: "left", confidence: 1 }] } });
    expect(s.problems.join()).toMatch(/does not match the SHA-256 committed/);
    expect(s.score).toBe(0);
    expect(scoreVisual(root, { schema: VISUAL_SCHEMA, photos: [{ photo: "R002", render: r2, rubric: { ...rub(5), people: 6 } }] }).problems.join()).toMatch(/rubric.people/);
  });
});
