// Scorer v0.2 hygiene: the leakage scan over assets/ (.glb JSON chunk), the reviewed allowlist
// (allowlisted hits reported, stale entries fail, never a loosened pattern), declared
// sensitivities (unscored, run next to the baseline), sensitivity tables in check 7 without the
// duplicate-id rule, the estimated share of world layout values, and scratch versus round
// output. SYNTHETIC data only.

import { describe, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { glbJson, leakageScan, type Allowlist, type LeakagePatterns } from "../checks/leakage";
import { check7 } from "../checks/check7_sourcing";
import { sensitivity, renderSensitivity } from "../lib/sensitivity";
import { layoutShareOf } from "../lib/layout_share";
import { renderRound, writeScratch } from "../lib/round";
import type { CheckResult, ScorerContext } from "../lib/types";
import { FIXTURES, FIXTURE_SCENARIOS } from "../../sim/test/helpers";

const REPO = join(__dirname, "..", "..");
const pat: LeakagePatterns = JSON.parse(readFileSync(join(REPO, "scorer", "leakage_patterns.json"), "utf8"));

function glb(json: unknown): Buffer {
  let j = Buffer.from(JSON.stringify(json), "utf8");
  const padJ = (4 - (j.length % 4)) % 4;
  j = Buffer.concat([j, Buffer.alloc(padJ, 0x20)]);
  const bin = Buffer.alloc(8, 0);
  const h = Buffer.alloc(20);
  h.write("glTF", 0, "latin1");
  h.writeUInt32LE(2, 4);
  h.writeUInt32LE(20 + j.length + bin.length + 8, 8);
  h.writeUInt32LE(j.length, 12);
  h.writeUInt32LE(0x4e4f534a, 16);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(bin.length, 0);
  bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, j, bh, bin]);
}

function tree(): string {
  const root = mkdtempSync(join(tmpdir(), "hp-hyg-"));
  mkdirSync(join(root, "assets", "prop"), { recursive: true });
  mkdirSync(join(root, "sim", "params"), { recursive: true });
  return root;
}

describe("leakage scan: assets/ and .glb", () => {
  it("scans assets/ JSON and the JSON chunk of a .glb (not its binary chunk)", () => {
    expect(pat.scanDirs).toContain("assets");
    expect(pat.textPatterns).toEqual(expect.arrayContaining(["160 in excess", "35 to 40"]));
    const root = tree();
    writeFileSync(join(root, "assets", "manifest.json"), JSON.stringify({ assets: [{ id: "a", note: "made 1,188 a day" }] }, null, 1));
    writeFileSync(join(root, "assets", "prop", "x.glb"), glb({ asset: { version: "2.0" }, nodes: [{ name: "rack", extras: { note: "35 to 40 per day" } }] }));
    const r = leakageScan(root, pat, []);
    expect(r.hits.map((h) => [h.file, h.pattern])).toEqual([
      [join("assets", "manifest.json"), "1,188"],
      [join("assets", "prop", "x.glb"), "35 to 40"],
    ]);
    expect(r.pass).toBe(false);
    expect(glbJson(Buffer.from("not a glb at all, really"))).toBeNull();
    writeFileSync(join(root, "assets", "prop", "bad.glb"), "garbage garbage garbage");
    expect(leakageScan(root, pat, []).hits.some((h) => h.pattern === "(unreadable .glb)")).toBe(true);
  });

  it("fails on a glTF extension outside the reviewed structural list (QA round 04, C4)", () => {
    const root = tree();
    writeFileSync(join(root, "assets", "prop", "ok.glb"), glb({
      asset: { version: "2.0" }, extensionsUsed: ["EXT_meshopt_compression", "KHR_mesh_quantization", "EXT_mesh_gpu_instancing"],
      bufferViews: [{ buffer: 0, byteLength: 4, extensions: { EXT_meshopt_compression: { buffer: 0, byteLength: 4, byteStride: 4, count: 1, mode: "ATTRIBUTES" } } }],
      nodes: [{ name: "n", extensions: { EXT_mesh_gpu_instancing: { attributes: { TRANSLATION: 0 } } } }],
    }));
    expect(leakageScan(root, pat, []).hits).toEqual([]);
    // an authored number in a non-structural extension object is invisible to the JSON-chunk scan: the file fails
    writeFileSync(join(root, "assets", "prop", "mat.glb"), glb({
      asset: { version: "2.0" }, materials: [{ name: "m", extensions: { KHR_materials_emissive_strength: { emissiveStrength: 1175 } } }],
    }));
    const r = leakageScan(root, pat, []);
    expect(r.hits.map((h) => [h.file, h.kind, h.excerpt.split(":")[0]])).toEqual([[join("assets", "prop", "mat.glb"), "glb_extension", "KHR_materials_emissive_strength"]]);
    expect(r.pass).toBe(false);
    // also when only declared in extensionsUsed
    writeFileSync(join(root, "assets", "prop", "mat.glb"), glb({ asset: { version: "2.0" }, extensionsUsed: ["MY_vendor_data"] }));
    expect(leakageScan(root, pat, []).hits.map((h) => h.excerpt.split(":")[0])).toEqual(["MY_vendor_data"]);
  });
});

describe("leakage allowlist", () => {
  const setup = () => {
    const root = tree();
    writeFileSync(join(root, "sim", "params", "t.json"), JSON.stringify({ params: [{ id: "p", value: 1, quote: "turning out from 35 to 40 completed" }] }, null, 2));
    return root;
  };
  const entry = { file: join("sim", "params", "t.json"), jsonPath: "$.params[0].quote", value: "35 to 40", reason: "reviewed: a source quote kept for the record (test)" };

  it("the repository allowlist is valid: no entry under sim/, every entry carries a dated review reason", () => {
    const a = JSON.parse(readFileSync(join(REPO, "scorer", "leakage_allow.json"), "utf8")) as Allowlist;
    expect(a.schema).toBe("leakage_allow/0.1");
    for (const e of a.entries) {
      expect(e.file.startsWith("sim")).toBe(false); // nothing under sim/ is ever allowlisted
      expect(e.reason).toMatch(/reviewed by the chief architect on \d{4}-\d{2}-\d{2}/);
      expect((e.jsonPath === undefined) !== (e.linePattern === undefined)).toBe(true);
    }
  });

  it("an entry moves exactly its hit to the allowlisted list; the scan then passes", () => {
    const root = setup();
    expect(leakageScan(root, pat, []).hits).toHaveLength(1);
    const r = leakageScan(root, pat, [], { schema: "leakage_allow/0.1", entries: [entry] });
    expect(r.hits).toEqual([]);
    expect(r.allowed).toHaveLength(1);
    expect(r.allowed[0].reason).toMatch(/reviewed/);
    expect(r.pass).toBe(true);
    // line-pattern form
    const r2 = leakageScan(root, pat, [], { schema: "leakage_allow/0.1", entries: [{ file: entry.file, linePattern: '"quote": "turning out', value: "35 to 40", reason: "reviewed: same quote, by line (test)" }] });
    expect(r2.pass).toBe(true);
  });

  it("does not cover another value, file or path; a stale entry fails the scan", () => {
    const root = setup();
    for (const e of [{ ...entry, value: "1188" }, { ...entry, file: "sim/params/other.json" }, { ...entry, jsonPath: "$.params[0].id" }]) {
      const r = leakageScan(root, pat, [], { schema: "leakage_allow/0.1", entries: [e] });
      expect(r.hits).toHaveLength(1);
      expect(r.stale).toHaveLength(1);
      expect(r.pass).toBe(false);
    }
  });

  it("an invalid allowlist fails the scan and allowlists nothing", () => {
    const root = setup();
    const bad = [{ ...entry, reason: "" }, { ...entry, linePattern: "x" }, { file: entry.file, value: "35 to 40", reason: "reviewed reason here" }];
    for (const e of bad) {
      const r = leakageScan(root, pat, [], { schema: "leakage_allow/0.1", entries: [e as typeof entry] });
      expect(r.allowErrors.length).toBeGreaterThan(0);
      expect(r.hits).toHaveLength(1);
      expect(r.pass).toBe(false);
    }
  });

  it("a misplaced fitted value is never allowlisted", () => {
    const root = tree();
    writeFileSync(join(root, "sim", "params", "t.json"), JSON.stringify({ line: "x", params: [{ id: "f", value: 2, kind: "fitted", source: "CAL-01" }] }, null, 2));
    const r = leakageScan(root, pat, [], { schema: "leakage_allow/0.1", entries: [{ file: join("sim", "params", "t.json"), linePattern: ".*", value: "fitted value outside sim/params/worker_performance.json", reason: "trying to hide a fitted value (test)" }] });
    expect(r.hits.some((h) => h.kind === "fitted")).toBe(true);
    expect(r.pass).toBe(false);
  });
});

function ctxWithSensitivity(alt: (t: Record<string, unknown>) => void, decl?: unknown): ScorerContext {
  const dir = mkdtempSync(join(tmpdir(), "hp-sens-"));
  const scen = join(dir, "scenarios"), params = join(dir, "params");
  mkdirSync(scen);
  mkdirSync(join(params, "sensitivity"), { recursive: true });
  copyFileSync(join(FIXTURES, "synthetic_params.json"), join(params, "synthetic_params.json"));
  const s = JSON.parse(readFileSync(join(FIXTURE_SCENARIOS, "synthetic_slide.json"), "utf8"));
  s.sensitivity = decl ?? [{ id: "slow_op2", basis: "test", replace: { "synthetic_params.json": "sensitivity/synthetic_alt.json" } }];
  writeFileSync(join(scen, "synthetic_slide.json"), JSON.stringify(s));
  const t = JSON.parse(readFileSync(join(FIXTURES, "synthetic_params.json"), "utf8"));
  alt(t);
  writeFileSync(join(params, "sensitivity", "synthetic_alt.json"), JSON.stringify(t, null, 2));
  const targetsPath = join(dir, "targets.json");
  writeFileSync(targetsPath, JSON.stringify({ schema: "targets/0.1", targets: [{ id: "x", scenario: "synthetic_slide", kpi: "throughput.perShift", value: 500, unit: "units" }] }));
  return {
    root: REPO, scenarioDir: scen, paramDir: params, targetsPath,
    sourcesPath: join(REPO, "docs", "sources.md"), decisionsPath: join(REPO, "docs", "decisions.md"),
    leakagePatternsPath: join(REPO, "scorer", "leakage_patterns.json"), qaDir: join(dir, "qa"), scope: "all", seeds: [1, 2], round: 1,
  };
}

describe("declared sensitivities (D010 b)", () => {
  it("run with the alternative table and are reported next to the baseline", () => {
    const ctx = ctxWithSensitivity((t) => {
      const op = (t.operations as { op_id: string; time_s: { value: number } }[]).find((o) => o.op_id === "synthetic.op2")!;
      op.time_s.value = 60;
    });
    const [r] = sensitivity(ctx);
    expect(r.ran).toBe(true);
    expect(r.changed).toEqual([{ id: "synthetic.op2.time_s", base: 30, alt: 60 }]);
    expect(r.idDiff).toEqual({ missing: [], extra: [] });
    const tp = r.kpis.find((k) => k.kpi === "throughput.perShift")!;
    expect(tp.alt.mean as number).toBeLessThan(tp.base.mean as number);
    expect(tp.target).toBe(500);
    const md = renderSensitivity([r], ctx.seeds).join("\n");
    expect(md).toMatch(/information only, not scored/);
    expect(md).toMatch(/synthetic.op2.time_s/);
  });

  it("a missing alternative table is reported as not run, never an error of the round", () => {
    const ctx = ctxWithSensitivity(() => undefined, [{ id: "nope", replace: { "synthetic_params.json": "sensitivity/missing.json" } }]);
    const [r] = sensitivity(ctx);
    expect(r.ran).toBe(false);
    expect(r.reason).toMatch(/does not exist/);
    const outside = ctxWithSensitivity(() => undefined, [{ id: "x", replace: { "synthetic_params.json": "synthetic_params.json" } }]);
    expect(sensitivity(outside)[0].reason).toMatch(/must lie under sim\/params\/sensitivity/);
  });

  it("check 7 covers sensitivity tables (sources) without the duplicate-id rule", () => {
    const ok = ctxWithSensitivity(() => undefined);
    const d = check7(ok).details as { sensitivityTables: { file: string; total: number; resolved: number }[] };
    expect(d.sensitivityTables).toHaveLength(1);
    expect(check7(ok).failures.filter((f) => /duplicate/i.test(f))).toEqual([]);
    const bad = ctxWithSensitivity((t) => {
      (t.params as { id: string; source: string }[])[0].source = "S999";
    });
    expect(check7(bad).failures.some((f) => f.startsWith("sensitivity/synthetic_alt.json") && /S999/.test(f))).toBe(true);
  });
});

describe("estimated share of world layout values", () => {
  it("counts each number under its nearest attribution", () => {
    const j = {
      provenance: { a: { source: "S001" }, e: { source: "estimate" } },
      x: { source: "estimate", n: 1, inner: { source: "S106", m: [2, 3] } },
      y: { src: "#a", n: 4, k: 5, k_src: { source: "estimate" } },
      z: { src: { source: "estimate" }, n: 6 },
      w: 7,
      p: { param: "some.id" },
    };
    expect(layoutShareOf(j, "t.json")).toMatchObject({ numbers: 7, estimate: 3, sourced: 3, unattributed: 1 });
  });
});

describe("scratch versus round output", () => {
  const checks: CheckResult[] = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    check: n, name: `c${n}`, score: n === 2 ? null : 0, pass: false, status: n === 2 ? "judge_only" : "scored", failures: [],
    details: n === 1 ? { rows: [], scenarios: {}, untargetedScenarios: [] } : n === 3 ? { scenarios: [], perScenario: {} } : n === 7 ? {
      items: { passed: 0, total: 0 }, scenarioRefs: { resolved: 0, total: 0, rows: [] }, tableSources: { resolved: 0, total: 0 }, conflictEntries: [],
      shares: { allTables: { entries: 0, byKind: {}, estimateShareOfValued: 0, derivedShareOfValued: 0 }, usedByScenarios: { entries: 0, byKind: {}, estimateShareOfValued: 0, derivedShareOfValued: 0 } },
      leakage: { pass: true, hits: [], filesScanned: 0, valuePatterns: [], textPatterns: 0, allowed: [], stale: [], allowErrors: [], scanDirs: ["sim"] },
    } : {},
  }));
  it("a scratch report says it is not a QA round and goes to its own directory", () => {
    const ctx = { round: 7, seeds: [1] } as ScorerContext;
    const md = renderRound(ctx, { commit: "c", dirty: false }, "d", checks, undefined, "scratch");
    expect(md).toMatch(/^# Scratch scorer run \(not a QA round\)/);
    expect(renderRound(ctx, { commit: "c", dirty: false }, "d", checks, undefined, "round")).toMatch(/^# QA round 07/);
    const dir = mkdtempSync(join(tmpdir(), "hp-out-"));
    writeScratch(dir, md, {});
    writeScratch(dir, md, {}); // overwritten, never numbered
    expect(readdirSync(dir).sort()).toEqual(["score.md", "score.scores.json"]);
  });
  it("only --round writes into docs/qa (source of run.ts)", () => {
    const src = readFileSync(join(REPO, "scorer", "run.ts"), "utf8");
    expect(src).toMatch(/else if \(round\) \{\s*const p = writeRound/);
    expect(readFileSync(join(REPO, ".gitignore"), "utf8")).toMatch(/^scorer\/out\/$/m);
  });
});
