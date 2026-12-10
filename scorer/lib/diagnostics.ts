// Diagnostics for the round report. INFORMATION ONLY: nothing here enters a check score or
// the overall (they are written outside `checks` in round-NN.scores.json).
//
// 1. Input consistency of paced lines, from inputs only (no simulation, no target):
//    total nominal work content per unit / men assigned, against the slot time
//    (pitch / speed), and the largest station time against the slot.
// 2. Incomplete-work policies side by side (QA review 02, M3): the scenario is run with each
//    policy the scenario's own data supports, with the check-1 protocol. A policy that would
//    need structure the scenario does not declare (pass_on needs a repair station, follow
//    needs a tolerance) is listed as not available, never invented.
// 3. Fitted values whose calibration is flagged "not converged" (a bound hit noted by the
//    calibration script, or a D-entry saying so; D008).
// 4. Declared sensitivities (D010 b; scorer/lib/sensitivity.ts), rendered as their own section.
// 5. Share of estimated values in world/layout/*.json (scorer/lib/layout_share.ts).

import { readFileSync, existsSync } from "node:fs";
import type { KpiReport, Model } from "../../sim/src/index";
import { listParamTables, listScenarioIds } from "../../sim/node/files";
import { mean } from "./formula";
import { loadModel, runShift } from "./runner";
import { inScope, type ScorerContext } from "./types";
import { join } from "node:path";
import { sensitivity, type SensitivityRow } from "./sensitivity";
import { layoutShares, photoIdsOf, type LayoutShare } from "./layout_share";
import { parseSourceIds } from "../checks/check7_sourcing";
import { neutralPace, type NeutralPace } from "./neutral_pace";

export interface PacedLineConsistency {
  scenario: string;
  transport: string;
  pitchM: number;
  speedMps: number;
  slotS: number; // pitch / speed: time between units presented by the chain
  stations: number;
  menAssigned: number;
  workContentS: number; // sum of nominal operation times of the line's work stations (pace 1)
  perManS: number | null;
  perManRatio: number | null; // perManS / slotS
  maxStation: { id: string; men: number; effectiveMen: number; timeS: number | null; ratio: number | null };
  pace: number; // scenario's worker pace factor (an input; fitted or neutral)
  perManAtPaceRatio: number | null;
  maxStationAtPaceRatio: number | null;
}

export function inputConsistency(model: Model): PacedLineConsistency[] {
  const out: PacedLineConsistency[] = [];
  for (const t of model.transports) {
    if (t.kind !== "paced_chain") continue;
    const slotS = t.pitchM / t.speedMps;
    let work = 0, men = 0;
    let max: PacedLineConsistency["maxStation"] = { id: "", men: 0, effectiveMen: 0, timeS: null, ratio: null };
    for (const si of t.stations) {
      const d = model.stations[si];
      let st = 0;
      for (const o of d.ops) st += model.ops[o].baseS;
      work += st;
      men += d.workers;
      const eff = Math.min(d.workers, d.maxMen);
      const time = eff > 0 ? st / eff : null; // null: nobody at the station (unbounded)
      const cur = max.id === "" ? -1 : (max.timeS ?? Infinity);
      if ((time ?? Infinity) > cur) max = { id: d.id, men: d.workers, effectiveMen: eff, timeS: time, ratio: time === null ? null : time / slotS };
    }
    const perManS = men > 0 ? work / men : null;
    const pace = model.perf.pace;
    out.push({
      scenario: model.id, transport: t.id, pitchM: t.pitchM, speedMps: t.speedMps, slotS,
      stations: t.stations.length, menAssigned: men, workContentS: work,
      perManS, perManRatio: perManS === null ? null : perManS / slotS,
      maxStation: max, pace,
      perManAtPaceRatio: perManS === null ? null : (perManS * pace) / slotS,
      maxStationAtPaceRatio: max.ratio === null ? null : max.ratio * pace,
    });
  }
  return out;
}

export interface PolicyRow {
  policy: string;
  scenarioSetting: boolean;
  available: boolean;
  reason?: string;
  units?: number;
  labourMinPerUnit?: number | null;
  stoppedShare?: number;
  stops?: number;
  follows?: number;
  incompletes?: number;
  unitsRepaired?: number;
}

type Variant = { name: string; policy: "line_stop" | "pass_on" | "follow"; fallback: "line_stop" | "pass_on" | null };
const VARIANTS: Variant[] = [
  { name: "line_stop", policy: "line_stop", fallback: null },
  { name: "follow, then line_stop", policy: "follow", fallback: "line_stop" },
  { name: "pass_on", policy: "pass_on", fallback: null },
  { name: "follow, then pass_on", policy: "follow", fallback: "pass_on" },
];

/** Every paced chain of the scenario gets the same variant; tolerance stays the scenario's. */
export function policyComparison(model: Model, seeds: number[]): PolicyRow[] {
  const chains = model.transports.filter((t) => t.kind === "paced_chain");
  if (chains.length === 0) return [];
  const rows: PolicyRow[] = [];
  for (const v of VARIANTS) {
    const own = chains.every((t) => t.policy === v.policy && (v.policy !== "follow" || t.fallback === v.fallback));
    const needsRepair = v.policy === "pass_on" || v.fallback === "pass_on";
    const noRepair = chains.filter((t) => t.repair < 0).map((t) => t.id);
    const noTol = chains.filter((t) => t.policy !== "follow").map((t) => t.id);
    if (needsRepair && noRepair.length) {
      rows.push({ policy: v.name, scenarioSetting: own, available: false, reason: `no repair station on ${noRepair.join(", ")} (adding one would add an unsourced worker)` });
      continue;
    }
    if (v.policy === "follow" && noTol.length) {
      rows.push({ policy: v.name, scenarioSetting: own, available: false, reason: `no follow tolerance declared on ${noTol.join(", ")}` });
      continue;
    }
    const m = JSON.parse(JSON.stringify(model)) as Model;
    for (const t of m.transports) {
      if (t.kind !== "paced_chain") continue;
      t.policy = v.policy;
      t.fallback = v.fallback;
      if (v.policy !== "follow") t.toleranceM = 0;
    }
    const ks: KpiReport[] = seeds.map((s) => runShift(m, s).kpis);
    const sum = (f: (k: KpiReport) => number) => mean(ks.map(f));
    const labour = ks.map((k) => k.labourMinPerUnit).filter((x): x is number => x !== null);
    rows.push({
      policy: v.name, scenarioSetting: own, available: true,
      units: sum((k) => k.throughput.units),
      labourMinPerUnit: labour.length === ks.length ? mean(labour) : null,
      stoppedShare: sum((k) => k.transports.reduce((a, t) => a + t.stoppedShare, 0) / Math.max(1, chains.length)),
      stops: sum((k) => k.transports.reduce((a, t) => a + t.stops, 0)),
      follows: sum((k) => k.transports.reduce((a, t) => a + t.follows, 0)),
      incompletes: sum((k) => k.transports.reduce((a, t) => a + t.incompletes, 0)),
      unitsRepaired: sum((k) => k.incomplete.unitsRepaired),
    });
  }
  return rows;
}

export interface FittedFlag {
  id: string;
  value: unknown;
  source: string;
  file: string;
  notConverged: boolean;
  reasons: string[];
  usedBy: string[];
}

/** Fitted parameter entries and whether their calibration run is flagged as not converged. */
export function fittedFlags(paramDir: string, decisionsPath: string, usedBy: Record<string, string[]> = {}): FittedFlag[] {
  const decisions = existsSync(decisionsPath) ? readFileSync(decisionsPath, "utf8") : "";
  const entries = decisions.split(/\n(?=- \*\*D\d{3})/).filter((p) => /^- \*\*D\d{3}/.test(p.trimStart()));
  const out: FittedFlag[] = [];
  for (const t of listParamTables(paramDir)) {
    for (const p of t.params ?? []) {
      if (p.kind !== "fitted") continue;
      const src = String(p.source ?? "");
      const reasons: string[] = [];
      const notes = String(p.notes ?? "");
      const bound = /BOUND HIT:.*?(?=\.\s+[A-Z]|\.?$)/.exec(notes);
      if (bound) reasons.push(`calibration notes: "${bound[0].trim()}"`);
      for (const e of entries) {
        if (src && e.includes(src) && /not converged/i.test(e)) reasons.push(`${/^- \*\*(D\d{3})/.exec(e.trimStart())![1]} marks ${src} "not converged"`);
      }
      out.push({ id: p.id, value: p.value, source: src, file: t.file ?? "", notConverged: reasons.length > 0, reasons, usedBy: usedBy[p.id] ?? [] });
    }
  }
  return out;
}

export interface Diagnostics {
  consistency: PacedLineConsistency[];
  policies: { scenario: string; rows: PolicyRow[] }[];
  fitted: FittedFlag[];
  sensitivity: SensitivityRow[];
  layout: { files: LayoutShare[]; total: LayoutShare };
  /** Check 1 at neutral pace (information only, QA round 04). */
  neutralPace: NeutralPace;
}

export function diagnostics(ctx: ScorerContext): Diagnostics {
  const consistency: PacedLineConsistency[] = [];
  const policies: Diagnostics["policies"] = [];
  const usedBy: Record<string, string[]> = {};
  for (const id of listScenarioIds(ctx.scenarioDir).filter((x) => inScope(ctx, x))) {
    const l = loadModel(id, ctx.scenarioDir, ctx.paramDir);
    if (!l.ok) continue;
    for (const r of l.model.paramRefs) (usedBy[r] ??= []).push(id);
    consistency.push(...inputConsistency(l.model));
    const rows = policyComparison(l.model, ctx.seeds);
    if (rows.length) policies.push({ scenario: id, rows });
  }
  return {
    consistency, policies, fitted: fittedFlags(ctx.paramDir, ctx.decisionsPath, usedBy),
    sensitivity: sensitivity(ctx),
    layout: layoutShares(join(ctx.root, "world", "layout"), { sourceIds: existsSync(ctx.sourcesPath) ? parseSourceIds(readFileSync(ctx.sourcesPath, "utf8")) : [], photoIds: photoIdsOf(ctx.root) }),
    neutralPace: neutralPace(ctx),
  };
}
