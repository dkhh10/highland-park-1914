// Declared sensitivities (D010 b), information only, never scored. A scenario may name
// alternative parameter tables:
//
//   "sensitivity": [{"id": "...", "basis": "D010 (b) ...",
//                    "replace": {"magneto_B.json": "sensitivity/magneto_B_bothsides.json"}}]
//
// The scorer runs the scenario with each replaced table under the check-1 protocol (same seeds,
// warm-up shift, one measured shift) and reports its KPIs next to the baseline's. Alternative
// tables live under sim/params/sensitivity/; they are never loaded as a baseline (the sim reads
// only the scenario's paramTables, and check 7's baseline index lists sim/params/*.json only), but
// they are covered by the sourcing check and the leakage scan.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { compileScenario, LoadError, type KpiReport, type ParamTable } from "../../sim/src/index";
import { listScenarioIds, loadScenarioFiles, readParamTable } from "../../sim/node/files";
import { readTargets } from "../checks/check1_fit";
import { getPath, mean, relDev } from "./formula";
import { runShift } from "./runner";
import { inScope, type ScorerContext } from "./types";

export const SENSITIVITY_DIR = "sensitivity";

/** KPIs reported for baseline and sensitivity (the check-1 KPIs plus lead time and WIP). */
export const SENSITIVITY_KPIS: { kpi: string; label: string }[] = [
  { kpi: "throughput.perShift", label: "units per shift" },
  { kpi: "labourMinPerUnit", label: "labour min per unit" },
  { kpi: "intervalS", label: "interval (s)" },
  { kpi: "leadTimeMin.mean", label: "lead time mean (min)" },
  { kpi: "wip.mean", label: "WIP mean" },
];

export interface KpiStat {
  mean: number | null;
  min: number | null;
  max: number | null;
}

export interface SensitivityRow {
  scenario: string;
  id: string;
  basis: string | null;
  replace: { from: string; to: string }[];
  ran: boolean;
  reason: string | null; // why it did not run
  idDiff: { missing: string[]; extra: string[] }; // ids of the replaced tables absent from / added by the alternatives
  changed: { id: string; base: unknown; alt: unknown }[]; // entries whose value differs
  kpis: { kpi: string; label: string; base: KpiStat; alt: KpiStat; target: number | null; unit: string | null; baseDev: number | null; altDev: number | null }[];
}

interface Decl {
  id?: unknown;
  basis?: unknown;
  replace?: unknown;
}

function entriesOf(t: ParamTable): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of t.params ?? []) out[p.id] = p.value;
  for (const o of t.operations ?? []) {
    out[`${o.op_id}.time_s`] = o.time_s?.value;
    if (o.workers !== undefined) out[`${o.op_id}.workers`] = o.workers.value;
  }
  return out;
}

function stat(xs: (number | null)[]): KpiStat {
  const v = xs.filter((x): x is number => x !== null);
  if (v.length !== xs.length || v.length === 0) return { mean: null, min: null, max: null };
  return { mean: mean(v), min: Math.min(...v), max: Math.max(...v) };
}

function runAll(scenario: unknown, tables: ParamTable[], seeds: number[]): { reports: KpiReport[] } | { error: string } {
  try {
    const model = compileScenario(scenario, tables);
    return { reports: seeds.map((s) => runShift(model, s).kpis) };
  } catch (e) {
    return { error: e instanceof LoadError ? e.errors.join("; ") : (e as Error).message };
  }
}

export function sensitivity(ctx: ScorerContext): SensitivityRow[] {
  const rows: SensitivityRow[] = [];
  const targets = existsSync(ctx.targetsPath) ? readTargets(ctx.targetsPath) : [];
  for (const sid of listScenarioIds(ctx.scenarioDir).filter((x) => inScope(ctx, x))) {
    const f = loadScenarioFiles(sid, ctx.scenarioDir, ctx.paramDir);
    const decls = (f.scenario as { sensitivity?: unknown } | null)?.sensitivity;
    if (decls === undefined) continue;
    const list: Decl[] = Array.isArray(decls) ? (decls as Decl[]) : [];
    if (!Array.isArray(decls)) rows.push(blank(sid, "(invalid)", null, [], "scenario field sensitivity must be an array"));
    let baseReports: KpiReport[] | null = null;
    let baseError: string | null = null;
    for (const d of list) {
      const id = typeof d.id === "string" ? d.id : "(no id)";
      const basis = typeof d.basis === "string" ? d.basis : null;
      const rep = d.replace && typeof d.replace === "object" && !Array.isArray(d.replace) ? (d.replace as Record<string, unknown>) : null;
      const replace = rep ? Object.keys(rep).map((from) => ({ from, to: String(rep[from]) })) : [];
      const problem =
        typeof d.id !== "string" ? "id is required" :
        !rep || replace.length === 0 ? "replace must map at least one table of paramTables to an alternative" :
        replace.find((r) => !f.tables.some((t) => t.file === r.from)) ? `"${replace.find((r) => !f.tables.some((t) => t.file === r.from))!.from}" is not one of the scenario's paramTables` :
        replace.find((r) => !r.to.startsWith(`${SENSITIVITY_DIR}/`)) ? `alternative tables must lie under sim/params/${SENSITIVITY_DIR}/` :
        replace.find((r) => !existsSync(join(ctx.paramDir, r.to))) ? `alternative table sim/params/${replace.find((r) => !existsSync(join(ctx.paramDir, r.to)))!.to} does not exist (yet)` :
        f.fileErrors.length ? `baseline files: ${f.fileErrors.join("; ")}` : null;
      if (problem) {
        rows.push(blank(sid, id, basis, replace, problem));
        continue;
      }
      let alt: ParamTable[];
      try {
        alt = f.tables.map((t) => {
          const r = replace.find((x) => x.from === t.file);
          return r ? readParamTable(ctx.paramDir, r.to) : t;
        });
      } catch (e) {
        rows.push(blank(sid, id, basis, replace, `alternative table: ${(e as Error).message}`));
        continue;
      }
      // what the alternative changes, by id
      const missing: string[] = [], extra: string[] = [], changed: SensitivityRow["changed"] = [];
      for (const r of replace) {
        const a = entriesOf(f.tables.find((t) => t.file === r.from) as ParamTable);
        const b = entriesOf(alt.find((t) => t.file === r.to) as ParamTable);
        for (const k of Object.keys(a).sort()) {
          if (!(k in b)) missing.push(k);
          else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) changed.push({ id: k, base: a[k], alt: b[k] });
        }
        for (const k of Object.keys(b).sort()) if (!(k in a)) extra.push(k);
      }
      if (baseReports === null && baseError === null) {
        const r = runAll(f.scenario, f.tables, ctx.seeds);
        if ("error" in r) baseError = r.error;
        else baseReports = r.reports;
      }
      const ar = runAll(f.scenario, alt, ctx.seeds);
      if ("error" in ar || baseReports === null) {
        rows.push({ ...blank(sid, id, basis, replace, "error" in ar ? `with the alternative tables the scenario does not load: ${ar.error}` : `baseline does not load: ${baseError}`), idDiff: { missing, extra }, changed });
        continue;
      }
      const kpis = SENSITIVITY_KPIS.map(({ kpi, label }) => {
        const t = targets.find((x) => x.scenario === sid && x.kpi === kpi) ?? null;
        const base = stat((baseReports as KpiReport[]).map((k) => getPath(k, kpi)));
        const altS = stat(ar.reports.map((k) => getPath(k, kpi)));
        const dev = (m: number | null) => (t === null || m === null ? null : relDev(m, t.value));
        return { kpi, label, base, alt: altS, target: t ? t.value : null, unit: t ? t.unit : null, baseDev: dev(base.mean), altDev: dev(altS.mean) };
      });
      rows.push({ scenario: sid, id, basis, replace, ran: true, reason: null, idDiff: { missing, extra }, changed, kpis });
    }
  }
  return rows;
}

function blank(scenario: string, id: string, basis: string | null, replace: { from: string; to: string }[], reason: string): SensitivityRow {
  return { scenario, id, basis, replace, ran: false, reason, idDiff: { missing: [], extra: [] }, changed: [], kpis: [] };
}

/** The round report's sensitivity section (information only). */
export function renderSensitivity(rows: SensitivityRow[], seeds: number[]): string[] {
  const L: string[] = ["## Sensitivity (information only, not scored)", ""];
  if (rows.length === 0) {
    L.push("No scenario in scope declares a sensitivity.", "");
    return L;
  }
  L.push(`Declared alternatives (scenario field \`sensitivity\`, tables under sim/params/${SENSITIVITY_DIR}/), run with the check-1 protocol (seeds ${seeds.join(", ")}; warm-up shift, one measured shift). Never part of any score; the baseline is what check 1 scores.`, "");
  const f = (x: number | null, d = 2) => (x === null || !Number.isFinite(x) ? "n/a" : x.toFixed(d));
  const pc = (x: number | null) => (x === null || !Number.isFinite(x) ? "n/a" : `${(100 * x).toFixed(1)} %`);
  for (const r of rows) {
    L.push(`### ${r.scenario}: ${r.id}`, "");
    if (r.basis) L.push(`Basis: ${r.basis}`, "");
    L.push(`Tables replaced: ${r.replace.map((x) => `\`${x.from}\` -> \`${x.to}\``).join(", ") || "none"}.`, "");
    if (!r.ran) {
      L.push(`Not run: ${r.reason}.`, "");
      continue;
    }
    const ch = r.changed.map((c) => `\`${c.id}\` ${JSON.stringify(c.base)} -> ${JSON.stringify(c.alt)}`);
    L.push(`Entries changed: ${r.changed.length}${ch.length ? ` (${ch.slice(0, 20).join("; ")}${ch.length > 20 ? `; ... ${ch.length - 20} more` : ""})` : ""}.`);
    if (r.idDiff.missing.length || r.idDiff.extra.length) L.push(`Id differences: missing in the alternative ${r.idDiff.missing.join(", ") || "none"}; only in the alternative ${r.idDiff.extra.join(", ") || "none"}.`);
    L.push("", "| KPI | Baseline mean (min..max) | Sensitivity mean (min..max) | Target | Baseline deviation | Sensitivity deviation |", "|---|---|---|---|---|---|");
    for (const k of r.kpis) {
      L.push(`| ${k.label} | ${f(k.base.mean)} (${f(k.base.min)}..${f(k.base.max)}) | ${f(k.alt.mean)} (${f(k.alt.min)}..${f(k.alt.max)}) | ${k.target === null ? "no target" : `${k.target} ${k.unit}`} | ${pc(k.baseDev)} | ${pc(k.altDev)} |`);
    }
    L.push("");
  }
  return L;
}
