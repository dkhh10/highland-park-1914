// Scorer v0.4 (QA round 05 critic notes N4.1 to N4.10, N6): each change makes the scorer more
// correct or stricter. Real round-05 render sidecars are used where the bug was in reading them.

import { describe, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CRITERIA, expectedPose, INVALID_PAIRS_SCHEMAS, readTour, scoreVisual, sha256, tourReview, tourSha256, verifyTourSidecar, VISUAL_SCHEMA, type TourFile } from "../checks/check4_visual";
import { ledgerRowsOnly, REQUIRED_CAPABILITIES, scoreUiResult } from "../checks/check5_interaction";
import { hitchAnalysis } from "../checks/check6_perf";
import { check7 } from "../checks/check7_sourcing";
import { sampleSd } from "../checks/check3_causal";
import { assertRoundTree, modifiedTrackedFrom, SCORER_VERSION, summaryTable } from "../lib/round";
import { MIN_DOWNSCALE, PairRefused, planPair } from "../visual/pair_plan";
import { defaultContext } from "../run";
import type { CheckResult } from "../lib/types";

const REPO = join(__dirname, "..", "..");
const FX = join(__dirname, "fixtures");
const W01 = JSON.parse(readFileSync(join(FX, "round05_tour_W01_A_t1800_colour.json"), "utf8")) as Record<string, unknown>;
const TOUR05 = JSON.parse(readFileSync(join(FX, "round05_tour.json"), "utf8")) as TourFile;
const rub = (x: number) => Object.fromEntries(CRITERIA.map((k) => [k, x]));

/** A temp root with world/layout (real files), a tour.json and the real W01/W06 sidecars next to stand-in PNGs. */
function tourRoot(tour: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), "hp-tour-"));
  mkdirSync(join(root, "world", "cameras"), { recursive: true });
  mkdirSync(join(root, "world", "layout"), { recursive: true });
  for (const f of ["plant.json", "magneto_A.json", "magneto_B.json", "magneto_B_early.json"]) copyFileSync(join(REPO, "world", "layout", f), join(root, "world", "layout", f));
  writeFileSync(join(root, "world", "cameras", "tour.json"), JSON.stringify(tour));
  mkdirSync(join(root, "renders", "t"), { recursive: true });
  for (const f of ["W01_A_t1800_colour", "W06_B_t1800_colour"]) {
    const sc = JSON.parse(readFileSync(join(FX, `round05_tour_${f}.json`), "utf8"));
    // the 4K PNGs are not in git: a stand-in image, and only the sidecar's hash field rewritten to it
    const png = Buffer.from(`stand-in for ${f}`);
    writeFileSync(join(root, "renders", "t", `${f}.png`), png);
    writeFileSync(join(root, "renders", "t", `${f}.json`), JSON.stringify({ ...sc, pngSha256: sha256(png) }));
  }
  return root;
}

describe("check 4c: tour sidecars as render.ts writes them (QA round 05 N4.4)", () => {
  it("a real round-05 tour sidecar passes against the tour file it was rendered from", () => {
    expect(typeof W01.pose).toBe("object");
    expect(verifyTourSidecar(W01, "W01", TOUR05)).toEqual([]);
  });

  it("a string pose, a missing pose, a moved waypoint and a wrong state are refused", () => {
    expect(verifyTourSidecar({ ...W01, pose: "158,1.5,-44" }, "W01", TOUR05).join()).toMatch(/records no pose/);
    expect(verifyTourSidecar({ ...W01, pose: undefined }, "W01", TOUR05).join()).toMatch(/records no pose/);
    const moved = { ...TOUR05, waypoints: TOUR05.waypoints.map((w) => (w.id === "W01" ? { ...w, position: { ...w.position, X: w.position.X + 1 } } : w)) };
    expect(verifyTourSidecar(W01, "W01", moved).join()).toMatch(/pose differs from W01/);
    expect(verifyTourSidecar({ ...W01, state: "B" }, "W01", TOUR05).join()).toMatch(/waypoint is state A/);
    expect(verifyTourSidecar(W01, "W02", TOUR05).join()).toMatch(/sidecar waypoint "W01", expected W02/);
    // the recomputed pose is the one render.ts used (same formula)
    const want = expectedPose(TOUR05.waypoints[0]);
    expect((W01.pose as { position: number[] }).position[0]).toBeCloseTo(want.position[0], 6);
  });

  it("an approved tour is scored from the real sidecars; unapproved = 4c not run; same pose twice = invalid", () => {
    const visual = { schema: VISUAL_SCHEMA, photos: [], tour: [{ waypoint: "W01", render: "renders/t/W01_A_t1800_colour.png", rubric: rub(3) }] };
    const kept = { ...TOUR05, waypoints: TOUR05.waypoints.filter((w) => w.id !== "W06") };
    const ok = scoreVisual(tourRoot({ ...kept, approvedBy: "chief architect (test)", approvedSha256: tourSha256(kept) }), visual);
    expect(ok.problems).toEqual([]);
    expect(ok.tourReview.status).toBe("ok");
    expect(ok.tourAvg).toBe(3);
    // as committed: no approvedBy
    const none = scoreVisual(tourRoot(TOUR05 as unknown as Record<string, unknown>), { ...visual, tour: [{ ...visual.tour[0], rubric: rub(5) }] });
    expect(none.tourReview.status).toBe("not_run");
    expect(none.tourAvg).toBeNull(); // not counted anywhere
    expect(none.allAvg).toBeNull();
    expect(none.gates.find((g) => g.name.startsWith("tour"))!.detail).toMatch(/4c not run/);
    // a builder cannot approve its own choice
    expect(scoreVisual(tourRoot({ ...TOUR05, approvedBy: "frontend agent" }), visual).tourReview.status).toBe("not_run");
    // W01 and W06 of round 05 share a pose
    const dup = scoreVisual(tourRoot({ ...TOUR05, approvedBy: "QA critic (test)", approvedSha256: tourSha256(TOUR05) }), visual);
    expect(dup.tourReview.status).toBe("invalid");
    expect(dup.tourReview.duplicates.map((d) => `${d.a}=${d.b}`)).toEqual(["W01=W06"]);
    expect(dup.tourAvg).toBeNull();
  });

  it("reports the waypoint box and the share of the built slice it covers", () => {
    const r = tourReview(REPO, TOUR05);
    expect(r.sliceDepartments).toEqual(["bldg.shop.transmission_assembly"]);
    expect(r.sliceBox).toEqual({ X: [503, 627], Y: [133, 170] });
    expect(r.waypointBox).toEqual({ X: [520, 600], Y: [128, 190] });
    expect(r.sliceCoverage!).toBeCloseTo((80 * 37) / (124 * 37), 9);
    expect(readTour(REPO).ok).toBe(true);
  });
});

describe("blind pairs: plate crop and the same grain-free resize (QA round 05 N4.5)", () => {
  it("refuses a photograph without a crop rectangle and names it", () => {
    expect(() => planPair("R001", undefined, { w: 3916, h: 2826 }, { w: 1600, h: 1067 }, 900)).toThrow(PairRefused);
    expect(() => planPair("R001", undefined, { w: 3916, h: 2826 }, { w: 1600, h: 1067 }, 900)).toThrow(/R001: .*no photoCrop/);
    expect(() => planPair("R003", [140, 210, 690, 2000], { w: 943, h: 1458 }, { w: 1600, h: 858 }, 900)).toThrow(/does not lie inside/);
  });

  it("takes the photo from inside its plate, never enlarges either side, sizes both alike", () => {
    const crop = JSON.parse(readFileSync(join(REPO, "world", "cameras", "R003.json"), "utf8")).photoCrop;
    const p = planPair("R003", crop, { w: 943, h: 1458 }, { w: 1600, h: 858 }, 900);
    const [x, y, w, h] = p.photoRect;
    expect(x).toBeGreaterThanOrEqual(crop[0] - 1e-9);
    expect(y).toBeGreaterThanOrEqual(crop[1] - 1e-9);
    expect(x + w).toBeLessThanOrEqual(crop[0] + crop[2] + 1e-9);
    expect(y + h).toBeLessThanOrEqual(crop[1] + crop[3] + 1e-9);
    expect(p.photoDownscale).toBeGreaterThanOrEqual(MIN_DOWNSCALE);
    expect(p.renderDownscale).toBeGreaterThanOrEqual(MIN_DOWNSCALE);
    expect(Math.abs(p.photoRect[2] / p.photoRect[3] - p.renderRect[2] / p.renderRect[3])).toBeLessThan(1e-9);
    expect(p.outW / p.outH).toBeCloseTo(p.aspect, 2);
  });

  it("a pair set made before the fix (hp-blind-pairs/1) is marked invalid: no fool rate, its gates not met", () => {
    expect(Object.keys(INVALID_PAIRS_SCHEMAS)).toEqual(["hp-blind-pairs/1"]);
    const root = mkdtempSync(join(tmpdir(), "hp-b1-"));
    mkdirSync(join(root, "b"), { recursive: true });
    writeFileSync(join(root, "b", "pairs.json"), JSON.stringify({ schema: "hp-blind-pairs/1", pairs: [], keyFile: "k.json", keySha256: "x" }));
    const s = scoreVisual(root, { schema: VISUAL_SCHEMA, photos: [], blind: { pairs: "b/pairs.json", viewer: "v", viewerSawImagesBefore: false, picks: [{ pair: "P01", pick: "left", confidence: 0.5 }] } });
    expect(s.problems).toEqual([]);
    expect(s.blind!.valid).toBe(false);
    expect(s.blind!.foolRate).toBeNull();
    expect(s.gates.find((g) => g.name.startsWith("fool rate"))!.ok).toBe(false);
    expect(s.gates.find((g) => g.name === "blind test was blind")!.ok).toBe(false);
  });
});

describe("check 7: a failing leakage scan gates the check (ruling on QA round 05 N4.1)", () => {
  it("a stale allowlist entry fails check 7 and caps it at 0; the summary's overall says so", () => {
    const dir = mkdtempSync(join(tmpdir(), "hp-leak-"));
    copyFileSync(join(REPO, "scorer", "leakage_patterns.json"), join(dir, "leakage_patterns.json"));
    writeFileSync(join(dir, "leakage_allow.json"), JSON.stringify({ schema: "leakage_allow/0.1", entries: [{ file: "sim/src/index.ts", linePattern: "never matches", value: "1188", reason: "stale on purpose (test)" }] }));
    const ctx = { ...defaultContext(REPO, "slice1"), leakagePatternsPath: join(dir, "leakage_patterns.json") };
    const c = check7(ctx);
    const d = c.details as { itemScore: number; leakage: { pass: boolean; stale: unknown[] } };
    expect(d.leakage.pass).toBe(false);
    expect(d.leakage.stale).toHaveLength(1);
    expect([c.score, c.pass]).toEqual([0, false]);
    expect(d.itemScore).toBeGreaterThan(0);
    expect(c.reason).toMatch(/capped at 0/);
    const others: CheckResult[] = [1, 3].map((n) => ({ check: n, name: `c${n}`, score: 100, pass: true, status: "scored", failures: [], details: null }));
    const table = summaryTable([...others, c], d.leakage as never);
    expect(table).toMatch(/includes check 7 at 0: the leakage scan FAILED/);
    // the committed allowlist is clean: check 7 keeps its item score
    const clean = check7(defaultContext(REPO, "slice1"));
    expect((clean.details as { leakage: { pass: boolean } }).leakage.pass).toBe(true);
    expect(clean.score).toBe((clean.details as { itemScore: number }).itemScore);
  }, 120000);
});

describe("round hygiene (N4.6, N4.9, N4.10)", () => {
  it("--round refuses modified tracked files; untracked files are allowed", () => {
    const p = " M sim/src/model/sim.ts\nM  scorer/run.ts\n?? docs/qa/round-06.visual.json\n?? renders/round-06/\n";
    expect(modifiedTrackedFrom(p)).toEqual(["sim/src/model/sim.ts", "scorer/run.ts"]);
    expect(() => assertRoundTree({ commit: "abc", modifiedTracked: modifiedTrackedFrom(p) })).toThrow(/modified tracked files/);
    expect(() => assertRoundTree({ commit: "abc", modifiedTracked: modifiedTrackedFrom("?? x\n") })).not.toThrow();
  });
  it("the round header names the scorer version, and render.ts records the build commit", () => {
    expect(SCORER_VERSION).toBe("v0.5");
    expect(readFileSync(join(REPO, "scorer", "lib", "round.ts"), "utf8")).not.toMatch(/scorer v0\.2\)/);
    expect(readFileSync(join(REPO, "scorer", "ui", "render.ts"), "utf8")).toMatch(/commit: build\.commit, treeClean: build\.treeClean/);
  });
});

describe("check 3 causal arm: gain above run-to-run noise (N4.7)", () => {
  it("sample SD", () => {
    expect(sampleSd([1])).toBe(0);
    expect(sampleSd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(Math.sqrt(32 / 7), 12);
  });
});

describe("check 5: buffer size and parts delivery on ledger rows only are flagged (N4.3)", () => {
  const caps = (c4: string[] | null) => REQUIRED_CAPABILITIES.map((c) => ({
    id: c.id, capability: c.id, pass: true, checks: [{ name: "x", pass: true, detail: "ok" }],
    ...(c.id === "C4d" || c.id === "C4e" ? { info: { kpiRowsChanged: c4 } } : {}),
  }));
  const res = (c4: string[] | null) => ({ capabilities: caps(c4), excellent: { consoleErrors: [], pageErrors: [], longFramesOver100ms: 0, maxFrameMsLast600: 20 } });
  it("excellent is not reachable while the flag is set", () => {
    const ledger = scoreUiResult(res(["kpi-parts-stock-x.window", "kpi-parts-arrived-x.total"]));
    expect(ledger.pass).toBe(true);
    expect(ledger.ledgerOnly).toEqual(["C4d", "C4e"]);
    expect(ledger.excellent).toBe(false);
    expect(scoreUiResult(res(null)).excellent).toBe(false);
    const flow = scoreUiResult(res(["kpi-parts-stock-x.window", "kpi-throughput.window"]), { C4d: { flow: true }, C4e: { flow: true } });
    expect(flow.ledgerOnly).toEqual([]);
    expect(flow.excellent).toBe(true); // v0.5: needs the flow evaluation too (scorer_v05.test.ts)
    expect(ledgerRowsOnly([])).toBe(true);
  });
});

describe("check 6: hitch analysis in the raw report (N6)", () => {
  it("counts hitches over 25 ms, their period and the catch-up frames after them", () => {
    const f: number[] = [];
    for (let i = 0; i < 450; i++) f.push(i % 45 === 44 ? 30 : i % 45 === 0 && i > 0 ? 3 : 16.7);
    const h = hitchAnalysis(f);
    expect(h.count).toBe(10);
    expect(h.indices[0]).toBe(44);
    expect(h.periodFrames).toEqual({ min: 45, median: 45, max: 45 });
    expect(h.durationsMs!.max).toBe(30);
    expect(h.catchUpAfterHitch).toBe(9); // the last hitch is the last frame
    expect(h.fasterThanCapTotal).toBe(9);
  });
});
