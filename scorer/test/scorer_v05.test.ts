// Scorer v0.5 (QA round 06 critic notes N6, N7, N9): each change makes the scorer more correct or
// stricter. The phone path has its own file (phone.test.ts).

import { describe, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { canonicalWaypoints, compareRenderTiers, readTour, renderTierOf, tourReview, tourSha256, type TourFile } from "../checks/check4_visual";
import { flowEvaluations, hashesFromCheckText, REQUIRED_CAPABILITIES, scoreUiResult } from "../checks/check5_interaction";
import { classifyFlow, FLOW_ROWS, isFlowRow, type Figures, type ProtocolRun } from "../lib/flow_noise";
import { defaultContext } from "../run";
import { check7, LAYOUT_UNATTRIBUTED_MAX } from "../checks/check7_sourcing";
import { layoutShareOf } from "../lib/layout_share";
import { lnGamma, pairedT, studentTUpper } from "../lib/paired";
import { gpuBetween, parseIoregGpu } from "../lib/proc_load";
import { gpuSummary } from "../checks/check6_perf";

const REPO = join(__dirname, "..", "..");
const FX = join(__dirname, "fixtures");
const TOUR05 = JSON.parse(readFileSync(join(FX, "round05_tour.json"), "utf8")) as TourFile;
// round 05's W01 and W06 share a pose (invalid as a set); the hash tests use the other nine
const NINE: TourFile = { ...TOUR05, waypoints: TOUR05.waypoints.filter((w) => w.id !== "W06") };

function layoutRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "hp-v05-"));
  mkdirSync(join(root, "world", "layout"), { recursive: true });
  for (const f of ["plant.json", "magneto_A.json", "magneto_B.json", "magneto_B_early.json"]) copyFileSync(join(REPO, "world", "layout", f), join(root, "world", "layout", f));
  return root;
}

describe("tour approval tied to the waypoint content (N9.3)", () => {
  it("the hash ignores notes, key order and waypoint order, and changes with any pose value", () => {
    const h = tourSha256(NINE);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    const reordered: TourFile = { ...NINE, waypoints: [...NINE.waypoints].reverse().map((w) => ({ notes: "other words", hfov_deg: w.hfov_deg, target: w.target, position: w.position, state: w.state, id: w.id }) as TourFile["waypoints"][number]) };
    expect(tourSha256(reordered)).toBe(h);
    const moved: TourFile = { ...NINE, waypoints: NINE.waypoints.map((w, i) => (i === 3 ? { ...w, target: { ...w.target, Z: w.target.Z + 0.1 } } : w)) };
    expect(tourSha256(moved)).not.toBe(h);
    const restated: TourFile = { ...NINE, waypoints: NINE.waypoints.map((w, i) => (i === 0 ? { ...w, state: "B" } : w)) };
    expect(tourSha256(restated)).not.toBe(h);
    expect(canonicalWaypoints(NINE)).not.toMatch(/notes/);
  });

  it("approvedBy alone is not enough; a wrong or stale hash lapses the approval; the matching hash approves", () => {
    const root = layoutRoot();
    const r0 = tourReview(root, { ...NINE, approvedBy: "chief architect (test)" });
    expect(r0.status).toBe("not_run");
    expect(r0.reason).toMatch(/not tied to content/);
    const r1 = tourReview(root, { ...NINE, approvedBy: "chief architect (test)", approvedSha256: "0".repeat(64) });
    expect(r1.status).toBe("not_run");
    expect(r1.reason).toMatch(/approval lapsed/);
    const r2 = tourReview(root, { ...NINE, approvedBy: "chief architect (test)", approvedSha256: tourSha256(NINE).toUpperCase() });
    expect(r2.status).toBe("ok");
    // a waypoint moved after approval
    const moved: TourFile = { ...NINE, approvedBy: "chief architect (test)", approvedSha256: tourSha256(NINE), waypoints: NINE.waypoints.map((w, i) => (i === 0 ? { ...w, position: { ...w.position, X: w.position.X + 1 } } : w)) };
    expect(tourReview(root, moved).status).toBe("not_run");
    // a builder's own approval still does not count, hash or not
    expect(tourReview(root, { ...NINE, approvedBy: "frontend agent", approvedSha256: tourSha256(NINE) }).status).toBe("not_run");
  });

  it("the committed tour.json's approval carries no hash, so 4c is not run until re-approved (intended)", () => {
    const t = readTour(REPO);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    const r = tourReview(REPO, t.tour);
    if (typeof t.tour.approvedSha256 !== "string") expect(r.reason).toMatch(/not tied to content/);
    else if (t.tour.approvedSha256 !== tourSha256(t.tour)) expect(r.status).toBe("not_run");
  });
});

describe("check 6: GPU figures beside the trust rule (N9.8, information only)", () => {
  const IOREG = [
    '+-o AGXAcceleratorG14G  <class AGXAcceleratorG14G, id 0x1, registered>',
    '  |   "PerformanceStatistics" = {"Tiler Utilization %"=12,"Renderer Utilization %"=80,"Device Utilization %"=90,"In use system memory"=1}',
    '  +-o AGXDeviceUserClient  <class AGXDeviceUserClient>',
    '  |     "IOUserClientCreator" = "pid 417, WindowServer"',
    '  +-o AGXDeviceUserClient  <class AGXDeviceUserClient>',
    '  |     "IOUserClientCreator" = "pid 417, WindowServer"',
    '  |     "IOUserClientCreator" = "pid 900, Blender"',
    '  |     "IOUserClientCreator" = "pid 50, Google Chrome He"',
    '  |     "IOUserClientCreator" = "pid 656, Finder"',
  ].join("\n");

  it("parses utilisation and GPU clients from ioreg", () => {
    const g = parseIoregGpu(IOREG);
    expect([g.deviceUtilPct, g.rendererUtilPct, g.tilerUtilPct]).toEqual([90, 80, 12]);
    expect(g.clients.map((c) => c.pid)).toEqual([50, 417, 656, 900]);
    expect(parseIoregGpu("").deviceUtilPct).toBeNull();
  });

  it("competing GPU clients are outside the own tree and used CPU in the interval", () => {
    const ps = (cpu: number[]) => [
      { pid: 10, ppid: 1, cpuS: 0, comm: "node" }, { pid: 50, ppid: 10, cpuS: cpu[0], comm: "Google Chrome He" },
      { pid: 417, ppid: 1, cpuS: cpu[1], comm: "WindowServer" }, { pid: 656, ppid: 1, cpuS: cpu[2], comm: "Finder" }, { pid: 900, ppid: 1, cpuS: cpu[3], comm: "Blender" },
    ];
    const s = gpuBetween(parseIoregGpu(IOREG), ps([0, 10, 5, 100]), ps([20, 11, 5, 120]), 5, 10);
    expect(s.clientsOutsideOwnTree).toBe(3);
    expect(s.busyCompetingGpuClients).toEqual([{ pid: 900, comm: "Blender", cores: 4 }, { pid: 417, comm: "WindowServer", cores: 0.2 }]);
    const sum = gpuSummary({ samples: [{ gpu: s }, { gpu: { ...s, deviceUtilPct: 30 } }, {}] })!;
    expect([sum.samples, sum.peakDeviceUtilPct, sum.meanDeviceUtilPct]).toEqual([2, 90, 60]);
    expect(sum.competingGpuClients[0]).toEqual({ comm: "Blender", pids: [900], maxCores: 4, intervals: 2 });
    expect(gpuSummary({ samples: [{}] })).toBeNull();
  });
});

describe("check 3: paired statistic beside the noise rule (N9.7)", () => {
  it("Student t tail matches table values", () => {
    expect(studentTUpper(2.262, 9)).toBeCloseTo(0.025, 3);
    expect(studentTUpper(1.833, 9)).toBeCloseTo(0.05, 3);
    expect(studentTUpper(0, 5)).toBeCloseTo(0.5, 10);
    expect(studentTUpper(-1.833, 9)).toBeCloseTo(0.95, 3);
    expect(studentTUpper(1.96, 1e6)).toBeCloseTo(0.025, 3);
    expect(Math.exp(lnGamma(5))).toBeCloseTo(24, 8);
  });

  it("paired t over per-seed differences, with degenerate cases named", () => {
    const p = pairedT([7, 11, 6, 2, 1, 9, 4, 3, 3, 9]); // round-06-era magneto_B arm
    expect(p.meanDiff).toBe(5.5);
    expect(p.df).toBe(9);
    expect(p.t!).toBeCloseTo(5.104, 3);
    expect(p.pOneSided!).toBeLessThan(0.001);
    expect(pairedT([2, 2, 2])).toMatchObject({ t: null, pOneSided: 0, degenerate: "every seed differs by exactly 2" });
    expect(pairedT([0, 0])).toMatchObject({ t: null, pOneSided: null, degenerate: "every difference is 0" });
    expect(pairedT([3]).degenerate).toBe("fewer than two seeds");
  });
});

describe("world layout attribution over a fixed denominator (N7, N9.6)", () => {
  const ctx = { sourceIds: ["S001", "S106"], photoIds: ["R001", "R004"] };

  it("three shares add up to 1; adding unattributed numbers never improves the not-sourced share", () => {
    const a = layoutShareOf({ x: { source: "S001", n: [1, 2] }, y: { source: "estimate", n: [3, 4] } }, "t.json", ctx);
    expect([a.sourcedShare, a.estimateShare, a.unattributedShare, a.notSourcedShare]).toEqual([0.5, 0.5, 0, 0.5]);
    const b = layoutShareOf({ x: { source: "S001", n: [1, 2] }, y: { source: "estimate", n: [3, 4] }, z: [5, 6, 7, 8] }, "t.json", ctx);
    expect(b.estimateShare).toBe(0.25); // the old headline would read this as better
    expect(b.unattributedShare).toBe(0.5);
    expect(b.notSourcedShare!).toBeGreaterThan(a.notSourcedShare!);
    expect(b.unattributedPaths).toEqual(["t.json $.z[0]", "t.json $.z[1]", "t.json $.z[2]", "t.json $.z[3]"]);
  });

  it("a source counts only if every id resolves; 'derived' is an estimate", () => {
    const r = layoutShareOf({ a: { source: "S999", n: 1 }, b: { source: "S001+S106", n: 2 }, c: { source: "derived: counted", n: 3 }, d: { source: "a photo", n: 4 } }, "t.json", ctx);
    expect(r).toMatchObject({ sourced: 1, estimate: 1, unattributed: 2, unresolved: 2 });
  });

  it("per-item photo provenance (resolving photo ids, confidence, a reason via the group) counts as an estimate, nothing less", () => {
    const j = {
      groups: [{ id: "g", photo: ["R001"], why: "R001 centre: benches" }, { id: "nowhy", photo: ["R001"], why: "" }],
      placements: [
        { id: "p1", at: { X: 1, Y: 2 }, photo: ["R001"], confidence: "low", group: "g" },
        { id: "p2", at: { X: 3, Y: 4 }, photo: ["R001"], confidence: "low", group: "nowhy" },
        { id: "p3", at: { X: 5, Y: 6 }, photo: ["R999"], confidence: "low", group: "g" },
        { id: "p4", at: { X: 7, Y: 8 }, photo: ["R004"], confidence: "low", why: "own reason" },
        { id: "p5", at: { X: 9, Y: 10 }, photo: ["R004"], group: "g" },
      ],
    };
    const r = layoutShareOf(j, "bg.json", ctx);
    expect(r).toMatchObject({ numbers: 10, sourced: 0, estimate: 4, photoEstimate: 4, unattributed: 6 });
  });

  it("check 7 lists unattributed layout numbers as a failure line and withholds the pass, score unchanged", () => {
    const root = mkdtempSync(join(tmpdir(), "hp-v05-l-"));
    mkdirSync(join(root, "world", "layout"), { recursive: true });
    mkdirSync(join(root, "docs", "reference"), { recursive: true });
    copyFileSync(join(REPO, "docs", "reference", "photo_index.md"), join(root, "docs", "reference", "photo_index.md"));
    const base = defaultContext(REPO, "slice1");
    writeFileSync(join(root, "world", "layout", "ok.json"), JSON.stringify({ source: "estimate", a: [1, 2, 3] }));
    const good = check7({ ...base, root });
    expect(good.failures.some((f) => f.startsWith("world layout"))).toBe(false);
    writeFileSync(join(root, "world", "layout", "bad.json"), JSON.stringify({ summary: { placements: 93 }, at: { X: 1 } }));
    const bad = check7({ ...base, root });
    expect(LAYOUT_UNATTRIBUTED_MAX).toBe(0);
    expect(bad.failures.find((f) => f.startsWith("world layout"))).toMatch(/2 of 5 numbers .* bad.json 2; e\.g\. bad.json \$\.summary\.placements/);
    expect(bad.pass).toBe(false);
    expect(bad.score).toBe(good.score);
  });
});

describe("check 4: render tier against the tier check 6 measured (N9.4, flag only)", () => {
  const R001 = JSON.parse(readFileSync(join(REPO, "renders", "round-06", "R001_A_t1800_photo1914.json"), "utf8")) as Record<string, unknown>;
  const vis = (sc: Record<string, unknown>[]) => ({ photos: sc.map((s, i) => ({ photo: `R00${i}`, render: `r${i}.png`, mean: 2, rubric: {} as never, commit: null, renderTier: renderTierOf(s) })), tour: [] });

  it("reads the page's tier and backend from the sidecar (round 06: high / webgpu)", () => {
    expect(renderTierOf(R001)).toEqual({ tier: "high", backend: "webgpu", requestedTier: "high" });
    expect(renderTierOf({ tier: "high" })).toEqual({ tier: "high", backend: null, requestedTier: "high" });
  });

  it("no flag when the renders match the measured desktop run; a flag when they differ or record nothing", () => {
    expect(compareRenderTiers(vis([R001]), { tier: "high", backend: "webgpu" }).flag).toBeNull();
    const diff = compareRenderTiers(vis([R001]), { tier: "medium", backend: "webgl2" });
    expect(diff.differing).toEqual(["r0.png (high/webgpu)"]);
    expect(diff.flag).toMatch(/not at the tier check 6 measured \(medium\/webgl2\)/);
    const none = compareRenderTiers(vis([{ tier: "high" }]), { tier: "high", backend: "webgpu" });
    expect(none.unrecorded).toEqual(["r0.png"]);
    expect(none.flag).toMatch(/record no tier or backend/);
    expect(compareRenderTiers(vis([R001]), null).flag).toMatch(/not compared/);
  });
});

describe("check 5: C4d/C4e count as flow only beyond seed noise (N9.5)", () => {
  it("flow rows are throughput, WIP, lead time, interval and labour per unit; the rest is supply", () => {
    for (const r of ["kpi-throughput-hour.window", "kpi-throughput-shift.total", "kpi-units.window", "kpi-wip.total", "kpi-lead-mean.window", "kpi-lead-p90.total", "kpi-interval.window", "kpi-labour.total"]) expect(isFlowRow(r)).toBe(true);
    for (const r of ["kpi-waitPartMin.window", "kpi-station-magneto.B.s01", "kpi-bottleneck.total", "kpi-parts-stock-x.window", "kpi-workers.total", "kpi-throughput.window"]) expect(isFlowRow(r)).toBe(false);
    expect(FLOW_ROWS).toHaveLength(16);
  });

  const figs = (o: Record<string, number>): Figures => Object.fromEntries(FLOW_ROWS.map((r) => [r, o[r] ?? 10]));
  const runs = (units: number[], wip: number[] = units.map(() => 40)): ProtocolRun[] => units.map((u, i) => ({ seed: i + 1, t0Ms: 0, base: figs({ "kpi-units.window": u, "kpi-wip.window": wip[i] }), changed: figs({ "kpi-units.window": u - 1, "kpi-wip.window": wip[i] }), hashBase: "a", hashChanged: "b" }));

  it("a change larger than the seed SD is flow; a smaller one, or none, is supply effect only", () => {
    const rs = runs([20, 21, 22, 21]); // SD 0.816
    const big = classifyFlow("C4d", { before: figs({ "kpi-units.window": 21 }), after: figs({ "kpi-units.window": 19 }) }, rs, ["kpi-units.window", "kpi-waitPartMin.window"], "recorded values", "");
    expect(big.flow).toBe(true);
    expect(big.supplyRows).toEqual(["kpi-waitPartMin.window"]);
    expect(big.rows.find((r) => r.row === "kpi-units.window")).toMatchObject({ delta: -2, beyondNoise: true, meanEffect: -1 });
    const small = classifyFlow("C4d", { before: figs({ "kpi-units.window": 21 }), after: figs({ "kpi-units.window": 20.5 }) }, rs, [], "recorded values", "");
    expect(small.flow).toBe(false);
    const none = classifyFlow("C4e", null, rs, ["kpi-waitPartMin.window"], "none", "no values");
    expect(none.flow).toBe(false);
  });

  it("a figure without seed variation counts only when the panel shows the change at its precision", () => {
    const rs = runs([20, 21, 22], [40, 40, 40]); // WIP window SD 0
    const tiny = classifyFlow("C4d", { before: figs({ "kpi-wip.window": 40 }), after: figs({ "kpi-wip.window": 39.999 }) }, rs, [], "recorded values", "");
    expect(tiny.flow).toBe(false); // 40.00 on the panel either way
    const seen = classifyFlow("C4d", { before: figs({ "kpi-wip.window": 40 }), after: figs({ "kpi-wip.window": 39.5 }) }, rs, [], "recorded values", "");
    expect(seen.flow).toBe(true);
  });

  it("supply effect only withholds excellent and is reported beside the ledger flag", () => {
    const caps = REQUIRED_CAPABILITIES.map((c) => ({ id: c.id, capability: c.id, pass: true, checks: [{ name: "x", pass: true, detail: "ok" }], ...(c.id === "C4d" || c.id === "C4e" ? { info: { kpiRowsChanged: ["kpi-waitPartMin.window", "kpi-station-s01"] } } : {}) }));
    const res = { capabilities: caps, excellent: { consoleErrors: [], pageErrors: [], longFramesOver100ms: 0, maxFrameMsLast600: 20 } };
    const s = scoreUiResult(res, { C4d: { flow: false }, C4e: { flow: true } });
    expect([s.pass, s.excellent]).toEqual([true, false]);
    expect(s.ledgerOnly).toEqual([]);
    expect(s.supplyOnly).toEqual(["C4d"]);
    expect(scoreUiResult(res, { C4d: { flow: true }, C4e: { flow: true } }).excellent).toBe(true);
  });

  it("round 06's C4d is replayed exactly in Node (same state hashes) and is a supply effect only", () => {
    expect(hashesFromCheckText([{ name: "simulation state diverges from the no-change run", detail: "351c090dd6bf429b vs 8aa2c2b15950d3a3" }])).toEqual({ base: "351c090dd6bf429b", after: "8aa2c2b15950d3a3" });
    const ui = JSON.parse(readFileSync(join(REPO, "docs", "qa", "round-06.ui.json"), "utf8"));
    // Round 06 ran magneto_B on the one-sided table (D010 b); since D022 that table is the declared
    // sensitivity. The replay uses the inputs of the run it replays, so the hashes must still match exactly:
    // the State B table is read from git at the commit round 06 recorded (since D023, 2026-12-10, the
    // current one-sided table carries the 16.63 in pitch, so it is no longer the table round 06 ran on).
    // The stocks table likewise (2026-12-10, D025 item 4: finished rack capacity 40 -> 45, which the
    // state hash covers): read from git at the same commit.
    const paramDir = mkdtempSync(join(tmpdir(), "hp-r06-params-"));
    for (const f of ["magneto_A.json", "worker_performance.json", "chassis_A.json", "chassis_B.json"]) copyFileSync(join(REPO, "sim", "params", f), join(paramDir, f));
    for (const f of ["magneto_B.json", "magneto_stocks.json"]) writeFileSync(join(paramDir, f), execFileSync("git", ["show", `${ui.commit}:sim/params/${f}`], { cwd: REPO, encoding: "utf8" }));
    const ctx = { ...defaultContext(REPO, "slice1"), seeds: [1, 2, 3], paramDir };
    const { evals, problems } = flowEvaluations(ctx, { capabilities: ui.capabilities.filter((c: { id: string }) => c.id === "C4d") });
    expect(problems).toEqual([]);
    expect(evals.C4d?.evidence).toBe("Node replay of the browser run (state hashes equal)");
    expect(evals.C4d?.flow).toBe(false);
    expect(evals.C4d?.rows.filter((r) => r.delta !== 0)).toEqual([]);
  });
});
