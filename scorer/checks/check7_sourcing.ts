// Check 7, sourcing. Items, each pass/fail:
//   (a) every parameter id a scenario in scope references (explicit {"param"} plus the
//       time_s of every operation it uses) exists, is not a gap, and its source resolves;
//   (b) every non-gap entry of every table in sim/params names a source that resolves in
//       docs/sources.md; tables under sim/params/sensitivity/ (declared alternatives, D010 b)
//       are checked too, each on its own (they repeat baseline ids by design, so they are not
//       part of the baseline index and its duplicate-id rule);
//   (c) every D-entry in docs/decisions.md about a source conflict names at least two sources.
// Score = 100 x passing items / items; pass only at 100 %. The estimate and derived shares are
// reported separately, as is the leakage scan. v0.4 (chief architect's ruling on QA round 05
// N4.1): a failing leakage scan (any hit, a stale allowlist entry, an invalid allowlist) FAILS
// check 7 and caps its score at 0; the item score is kept in details.itemScore.
// v0.5 (QA round 06 N7, N9.6; guardrail 2): numbers in world/layout/*.json without an attribution
// that resolves (scorer/lib/layout_share.ts) are a failure line of check 7 above
// LAYOUT_UNATTRIBUTED_MAX; the line withholds the pass, the score (the checklist's sim-parameter
// measure) is unchanged. Shares over one fixed denominator: sourced, estimate, unattributed.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { collectOpRefs, collectParamRefs, indexTables, type ParamTable } from "../../sim/src/index";
import { listParamTables, listScenarioIds, loadScenarioFiles, readParamTable } from "../../sim/node/files";
import { inScope, type CheckResult, type ScorerContext } from "../lib/types";
import { leakageScan, type Allowlist, type LeakagePatterns } from "./leakage";
import { SENSITIVITY_DIR } from "../lib/sensitivity";
import { layoutShares, photoIdsOf } from "../lib/layout_share";

/**
 * Unattributed numbers allowed in world/layout/*.json before check 7 lists the failure (v0.5): 0.
 * Guardrail 2 has no tolerance for an input value without provenance; every unattributed number
 * found so far is cured by one attribution field in a generator or file (a "derived" note on
 * bookkeeping counts and mesh statistics, a "_src" on a plant value); and any positive allowance is
 * headroom that new numbers could fill unseen, which is how 694 unattributed numbers arrived in
 * round 06 without a failure (N7). The line withholds the pass only.
 */
export const LAYOUT_UNATTRIBUTED_MAX = 0;

/** The reviewed allowlist next to the patterns file (scorer/leakage_allow.json); absent = empty. */
export function readAllowlist(patternsPath: string): Allowlist {
  const p = join(patternsPath, "..", "leakage_allow.json");
  if (!existsSync(p)) return { schema: "leakage_allow/0.1", entries: [] };
  try {
    return JSON.parse(readFileSync(p, "utf8")) as Allowlist;
  } catch (e) {
    return { schema: `(does not parse: ${(e as Error).message})`, entries: [] };
  }
}
import { readTargets } from "./check1_fit";

export function parseSourceIds(md: string): string[] {
  const ids = new Set<string>();
  for (const m of md.matchAll(/\*\*(S\d{3})\b/g)) ids.add(m[1]);
  return [...ids].sort();
}

/** Calibration runs that have a report: "CAL-NN" for every docs/qa/calibration-NN.md. */
export function calibrationIds(qaDir: string): string[] {
  if (!existsSync(qaDir)) return [];
  return readdirSync(qaDir)
    .map((f) => /^calibration-(\d+)\.md$/.exec(f))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => `CAL-${m[1]}`)
    .sort();
}

export function splitSources(src: string | null | undefined): string[] {
  if (!src) return [];
  return src.split(/[^A-Za-z0-9_]+/).filter((x) => x.length > 0);
}

export interface DEntry {
  id: string;
  text: string;
  sources: string[];
  conflict: boolean;
}

const CONFLICT_RE = /conflict|disagree|contradict|misprint|inconsisten/i;

/**
 * D-entries that discuss a source conflict: some line of the entry has conflict wording AND a
 * source id (a heuristic; the classification is printed in the round file for the critic).
 * The sources the entry names are all source ids anywhere in the entry.
 */
export function parseDecisions(md: string): DEntry[] {
  const parts = md.split(/\n(?=- \*\*D\d{3})/);
  const out: DEntry[] = [];
  for (const p of parts) {
    const m = /^- \*\*(D\d{3})/.exec(p.trimStart());
    if (!m) continue;
    const sources = [...new Set([...p.matchAll(/\bS\d{3}\b/g)].map((x) => x[0]))].sort();
    const conflict = p.split("\n").some((ln) => CONFLICT_RE.test(ln) && /\bS\d{3}\b/.test(ln));
    out.push({ id: m[1], text: p, sources, conflict });
  }
  return out;
}

interface TableStats {
  entries: number;
  byKind: Record<string, number>;
  estimateShareOfAll: number;
  estimateShareOfValued: number;
  derivedShareOfValued: number;
}

function stats(entries: { kind: string }[]): TableStats {
  const byKind: Record<string, number> = {};
  for (const e of entries) byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
  const valued = entries.length - (byKind.gap ?? 0);
  return {
    entries: entries.length,
    byKind,
    estimateShareOfAll: entries.length ? (byKind.estimate ?? 0) / entries.length : 0,
    estimateShareOfValued: valued ? (byKind.estimate ?? 0) / valued : 0,
    derivedShareOfValued: valued ? (byKind.derived ?? 0) / valued : 0,
  };
}

export function check7(ctx: ScorerContext): CheckResult {
  const sourceIds = parseSourceIds(readFileSync(ctx.sourcesPath, "utf8"));
  // A fitted value cites its calibration run, "CAL-NN", which resolves iff the run's report
  // docs/qa/calibration-NN.md exists (D007 d). Every other source must be in docs/sources.md.
  const calIds = calibrationIds(ctx.qaDir);
  const resolves = (src: string | null) => {
    if (src !== null && /^CAL-\d+$/.test(src)) return calIds.includes(src);
    const parts = splitSources(src);
    return parts.length > 0 && parts.every((p) => sourceIds.includes(p));
  };
  const failures: string[] = [];

  // (b) all tables
  const tables: ParamTable[] = listParamTables(ctx.paramDir);
  const { index, errors: indexErrors } = indexTables(tables);
  for (const e of indexErrors) failures.push(`parameter tables: ${e}`);
  const all = Object.values(index);
  const tableItems = all.filter((p) => p.kind !== "gap").map((p) => ({ id: p.id, file: p.file, source: p.source, ok: resolves(p.source) }));
  // (b') sensitivity tables, each indexed on its own
  const sensDir = join(ctx.paramDir, SENSITIVITY_DIR);
  const sensitivityTables: { file: string; total: number; resolved: number }[] = [];
  if (existsSync(sensDir)) {
    for (const f of readdirSync(sensDir).filter((x) => x.endsWith(".json")).sort()) {
      const file = `${SENSITIVITY_DIR}/${f}`;
      let t: ParamTable;
      try {
        t = readParamTable(ctx.paramDir, file);
      } catch (e) {
        failures.push(`${file}: ${(e as Error).message}`);
        tableItems.push({ id: "(table)", file, source: null, ok: false });
        continue;
      }
      const own = indexTables([t]);
      for (const e of own.errors) failures.push(`${file}: ${e}`);
      const items = Object.values(own.index).filter((p) => p.kind !== "gap").map((p) => ({ id: p.id, file, source: p.source, ok: resolves(p.source) }));
      tableItems.push(...items);
      sensitivityTables.push({ file, total: items.length, resolved: items.filter((x) => x.ok).length });
    }
  }
  for (const t of tableItems) if (!t.ok) failures.push(`${t.file}: "${t.id}" source ${JSON.stringify(t.source)} does not resolve in docs/sources.md`);

  // (a) scenario references
  const scenarioRows: { scenario: string; id: string; status: string; ok: boolean }[] = [];
  const gapsUsed: Record<string, string[]> = {};
  const scenarioIds = listScenarioIds(ctx.scenarioDir).filter((id) => inScope(ctx, id));
  for (const sid of scenarioIds) {
    const f = loadScenarioFiles(sid, ctx.scenarioDir, ctx.paramDir);
    const own = indexTables(f.tables).index;
    const refs = [...new Set([...collectParamRefs(f.scenario), ...collectOpRefs(f.scenario).map((o) => `${o}.time_s`)])];
    for (const id of refs) {
      const p = own[id];
      let status: string;
      if (!p) status = index[id] ? `exists in ${index[id].file} but that table is not in the scenario's paramTables` : "unknown id (not in any table yet)";
      else if (p.kind === "gap") status = "gap";
      else if (!resolves(p.source)) status = `source ${JSON.stringify(p.source)} does not resolve`;
      else status = "ok";
      if (status === "gap") (gapsUsed[sid] ??= []).push(id);
      scenarioRows.push({ scenario: sid, id, status, ok: status === "ok" });
    }
  }
  const unresolvedRefs = scenarioRows.filter((r) => !r.ok);
  if (unresolvedRefs.length) failures.push(`${unresolvedRefs.length} of ${scenarioRows.length} parameter references in scenarios do not resolve to a sourced or estimated value (gaps or missing ids; listed in details)`);

  // (c) conflict entries
  const dEntries = parseDecisions(readFileSync(ctx.decisionsPath, "utf8"));
  const conflictItems = dEntries.filter((d) => d.conflict).map((d) => ({ id: d.id, sources: d.sources, ok: d.sources.length >= 2 }));
  for (const c of conflictItems) if (!c.ok) failures.push(`${c.id} discusses a source conflict but names only ${c.sources.join(", ")}`);

  // leakage (own line)
  const pat = JSON.parse(readFileSync(ctx.leakagePatternsPath, "utf8")) as LeakagePatterns;
  const targetValues = readTargets(ctx.targetsPath).map((t) => t.value);
  const allow = readAllowlist(ctx.leakagePatternsPath);
  const leak = leakageScan(ctx.root, pat, targetValues, allow);

  const items = [...scenarioRows.map((r) => r.ok), ...tableItems.map((t) => t.ok), ...conflictItems.map((c) => c.ok)];
  const passed = items.filter(Boolean).length;
  const itemScore = items.length ? (100 * passed) / items.length : 0;
  // Guardrail 1 gates check 7 (chief architect's ruling on QA round 05 N4.1): any leakage hit, a
  // stale allowlist entry or an invalid allowlist fails the check and caps its score at 0.
  const score = leak.pass ? itemScore : 0;
  let reason: string | undefined;
  if (!leak.pass) {
    const parts = [leak.hits.length ? `${leak.hits.length} hit(s)` : null, leak.stale.length ? `${leak.stale.length} stale allowlist entr${leak.stale.length === 1 ? "y" : "ies"}` : null, leak.allowErrors.length ? `${leak.allowErrors.length} allowlist error(s)` : null].filter(Boolean);
    reason = `FAIL, capped at 0: the leakage scan fails (${parts.join(", ")}); sourcing items alone would score ${itemScore.toFixed(1)}`;
    failures.unshift(`leakage scan fails (${parts.join(", ")}): check 7 is capped at 0 until it is clean (guardrail 1)`);
  }
  // world layout attribution (v0.5): a failure line above the threshold; the score is unchanged
  const layout = layoutShares(join(ctx.root, "world", "layout"), { sourceIds, photoIds: photoIdsOf(ctx.root) });
  const lt = layout.total;
  const layoutOk = lt.unattributed <= LAYOUT_UNATTRIBUTED_MAX;
  if (!layoutOk) {
    const per = layout.files.filter((f) => f.unattributed > 0).map((f) => `${f.file} ${f.unattributed}${f.unresolved ? ` (${f.unresolved} unresolved)` : ""}`).join(", ");
    failures.push(`world layout: ${lt.unattributed} of ${lt.numbers} numbers in world/layout/*.json carry no attribution that resolves (allowed: ${LAYOUT_UNATTRIBUTED_MAX}; guardrail 2): ${per}; e.g. ${layout.files.flatMap((f) => f.unattributedPaths.slice(0, 2)).join("; ")}`);
    reason = reason ?? `FAIL: ${lt.unattributed} unattributed number(s) in world/layout/ (allowed ${LAYOUT_UNATTRIBUTED_MAX}); sim-parameter items ${passed} of ${items.length}`;
  }
  const usedIds = new Set(scenarioRows.map((r) => r.id));
  return {
    check: 7,
    name: "Sourcing",
    score,
    pass: leak.pass && items.length > 0 && passed === items.length && layoutOk,
    status: "scored",
    reason,
    failures,
    details: {
      layout: { ...layout, threshold: LAYOUT_UNATTRIBUTED_MAX, pass: layoutOk },
      items: { total: items.length, passed },
      itemScore,
      leakageGate: { pass: leak.pass, capped: !leak.pass },
      scenarioRefs: { total: scenarioRows.length, resolved: scenarioRows.length - unresolvedRefs.length, rows: scenarioRows },
      tableSources: { total: tableItems.length, resolved: tableItems.filter((t) => t.ok).length },
      conflictEntries: conflictItems,
      decisionEntriesClassified: dEntries.map((d) => ({ id: d.id, conflict: d.conflict, sources: d.sources })),
      gapsUsedByScenarios: gapsUsed,
      shares: { allTables: stats(all), usedByScenarios: stats(all.filter((p) => usedIds.has(p.id))) },
      sourceIdsKnown: sourceIds.length,
      sensitivityTables,
      leakage: {
        pass: leak.pass, hits: leak.hits, calibrated: leak.calibrated, filesScanned: leak.filesScanned, valuePatterns: leak.valuePatterns, textPatterns: pat.textPatterns.length,
        scanDirs: pat.scanDirs, allowEntries: Array.isArray(allow.entries) ? allow.entries.length : 0, allowed: leak.allowed, stale: leak.stale, allowErrors: leak.allowErrors,
      },
      calibrationRuns: calIds,
    },
  };
}
