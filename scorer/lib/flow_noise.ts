// Check 5, C4d (buffer size) and C4e (parts delivery): is the change a FLOW effect or a supply
// effect only? (scorer v0.5, QA round 06 N5 and N9.5)
//
// The capability script (scorer/ui/check_ui.ts) compares the KPI panel after 2 simulated minutes
// with and without the change, from the same state (one seed, so every difference is causal). A
// panel row counts as FLOW only if it is throughput (per hour, per shift, units), WIP, lead time
// (mean, p90), interval or labour minutes per unit, AND it moved by more than seed noise: the
// sample SD (n - 1) over the scorer's seeds of that panel figure in the no-change run of the same
// protocol (the rule check 3 uses for the causal arm). Wait-for-parts, station, bottleneck and
// parts-ledger rows alone are a SUPPLY EFFECT ONLY: the capability still passes (checklist 5: the
// panel reflects the change), "excellent" is withheld, and both are reported.
//
// The noise is computed here, headless, with the same sim code path the browser runs (check 3
// proves the parity). The protocol below is the one check_ui.ts drives through the UI; it imports
// these constants, so the two cannot drift apart. For C4e the drain set-up depends on the seed;
// each seed runs it with exact steps (check_ui v0.6 drives the browser by the same exact steps; its own t0
// is recorded and used for seed 1).

import { createSimFromModel, type Command, type KpiReport, type Model } from "../../sim/src/index";
import { KPI_DEFS } from "../../ui/src/kpidefs";
import { mean } from "./formula";

/** Panel rows that are flow KPIs (D001 definitions 1 to 5): throughput, WIP, lead time, interval, labour per unit. */
export const FLOW_KEYS = ["throughput-hour", "throughput-shift", "units", "wip", "lead-mean", "lead-p90", "interval", "labour"] as const;
export const FLOW_ROW = new RegExp(`^kpi-(${FLOW_KEYS.join("|")})\\.(window|total)$`);
export const isFlowRow = (row: string): boolean => FLOW_ROW.test(row);
export const FLOW_ROWS: string[] = FLOW_KEYS.flatMap((k) => [`kpi-${k}.window`, `kpi-${k}.total`]);

/** The panel's rolling window (ui/src/simdriver.ts windowMin), minutes. */
export const PANEL_WINDOW_MIN = 10;

/** The what-if protocol of check_ui.ts C4d and C4e (scenario magneto_B, seed 1 in the browser). */
export const WHATIF = {
  scenarioId: "magneto_B",
  seed: 1,
  t0Ms: 30 * 60000,
  spanMs: 2 * 60000,
  C4d: { bufferId: "magneto.B.s01.trough.magnet_bolt", n: 0 },
  C4e: {
    tray: "magneto.B.s01.tray.magnets",
    supplyId: "magneto.B.s01.tray.magnets.replenish",
    setupReorderPoint: 0,
    coarse: { above: 12, stepMs: 4 * 60000, max: 40 },
    fine: { above: 3, stepMs: 60000, max: 12 },
    deliveryDelayS: 30,
  },
} as const;

export type FlowCap = "C4d" | "C4e";
export const FLOW_CHECKED: FlowCap[] = ["C4d", "C4e"];

export type Figures = Record<string, number | null>;

/** The flow rows of the panel as the UI computes them (ui/src/kpidefs.ts on the window and since-start reports). */
export function panelFlowFigures(window: KpiReport, total: KpiReport): Figures {
  const out: Figures = {};
  for (const key of FLOW_KEYS) {
    const def = KPI_DEFS.find((d) => d.key === key);
    const num = (r: KpiReport) => {
      const v = def ? def.value(r) : null;
      return typeof v === "number" && Number.isFinite(v) ? v : null;
    };
    out[`kpi-${key}.window`] = num(window);
    out[`kpi-${key}.total`] = num(total);
  }
  return out;
}

export interface ProtocolRun {
  seed: number;
  t0Ms: number;
  base: Figures;
  changed: Figures;
  hashBase: string;
  hashChanged: string;
}

function figuresAt(sim: ReturnType<typeof createSimFromModel>): Figures {
  const now = sim.now;
  return panelFlowFigures(sim.kpis({ fromMs: Math.max(0, now - PANEL_WINDOW_MIN * 60000), toMs: now }), sim.kpis());
}

/** One seed of the C4d or C4e protocol: from the same state at t0, 2 simulated minutes without and with the change. */
export function runProtocol(model: Model, cap: FlowCap, seed: number, t0Override: number | null = null): ProtocolRun {
  const sim = createSimFromModel(model, { seed });
  sim.step(WHATIF.t0Ms);
  let change: Command;
  if (cap === "C4d") {
    change = { type: "setBufferCapacity", bufferId: WHATIF.C4d.bufferId, n: WHATIF.C4d.n };
  } else {
    const e = WHATIF.C4e;
    sim.apply({ type: "setSupply", supplyId: e.supplyId, reorderPoint: e.setupReorderPoint });
    const level = () => (sim.kpis().stocks ?? []).find((s) => s.buffer === e.tray)?.level ?? -1;
    if (t0Override !== null) sim.step(t0Override);
    else {
      for (let i = 0; i < e.coarse.max && level() > e.coarse.above; i++) sim.step(sim.now + e.coarse.stepMs);
      for (let i = 0; i < e.fine.max && level() > e.fine.above; i++) sim.step(sim.now + e.fine.stepMs);
    }
    change = { type: "setSupply", supplyId: e.supplyId, deliveryDelayS: e.deliveryDelayS };
  }
  const t0 = sim.now;
  const snap = sim.snapshot();
  sim.step(t0 + WHATIF.spanMs);
  const base = figuresAt(sim);
  const hashBase = sim.stateHash();
  sim.restore(snap);
  sim.apply(change);
  sim.step(t0 + WHATIF.spanMs);
  return { seed, t0Ms: t0, base, changed: figuresAt(sim), hashBase, hashChanged: sim.stateHash() };
}

function sampleSd(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export interface FlowRowEval {
  row: string;
  before: number | null;
  after: number | null;
  delta: number | null;
  /** Seed SD of the no-change figure (n - 1); null when fewer than two seeds give a value. */
  noise: number | null;
  /** Mean over seeds of (changed - no change), information only. */
  meanEffect: number | null;
  beyondNoise: boolean;
}

export interface FlowEval {
  cap: FlowCap;
  /** true: at least one flow row moved beyond seed noise. */
  flow: boolean;
  /** Where the browser's before/after values came from. */
  evidence: "recorded values" | "Node replay of the browser run (state hashes equal)" | "none";
  evidenceNote: string;
  rows: FlowRowEval[];
  /** Non-flow rows that changed (wait for parts, stations, bottleneck, parts ledger). */
  supplyRows: string[];
  seeds: number[];
  t0s: number[];
}

/**
 * Pure: classify one capability from the browser's before/after figures and the per-seed protocol
 * runs. A row is beyond noise when |after - before| > seed SD and the panel shows the two values
 * differently at its display precision (a figure with no seed variation, SD 0, counts when it
 * visibly moves at all).
 */
export function classifyFlow(cap: FlowCap, browser: { before: Figures; after: Figures } | null, runs: ProtocolRun[], changedRows: string[], evidence: FlowEval["evidence"], evidenceNote: string): FlowEval {
  const rows: FlowRowEval[] = FLOW_ROWS.map((row) => {
    const bases = runs.map((r) => r.base[row]).filter((x): x is number => x !== null);
    const effects = runs.map((r) => (r.base[row] !== null && r.changed[row] !== null ? r.changed[row]! - r.base[row]! : null)).filter((x): x is number => x !== null);
    const noise = sampleSd(bases);
    const before = browser ? browser.before[row] ?? null : null;
    const after = browser ? browser.after[row] ?? null : null;
    const delta = before !== null && after !== null ? after - before : null;
    // and visible: the panel shows the two values differently at its own precision (kpidefs digits)
    const digits = KPI_DEFS.find((d) => `kpi-${d.key}` === row.replace(/\.(window|total)$/, ""))?.digits ?? 2;
    const shown = before !== null && after !== null && before.toFixed(digits) !== after.toFixed(digits);
    const beyondNoise = delta !== null && noise !== null && Math.abs(delta) > noise && shown;
    return { row, before, after, delta, noise, meanEffect: effects.length ? mean(effects) : null, beyondNoise };
  });
  return {
    cap, flow: browser !== null && rows.some((r) => r.beyondNoise), evidence, evidenceNote, rows,
    supplyRows: changedRows.filter((r) => !isFlowRow(r)), seeds: runs.map((r) => r.seed), t0s: runs.map((r) => r.t0Ms),
  };
}

const toNum = (s: unknown): number | null => {
  if (typeof s !== "string" || s.trim() === "") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
};

/**
 * Evaluates C4d or C4e of one check-5 result. info: the capability's `info` from check_ui.ts
 * (v0.5 records flowValues {row: [before, after]}, t0Ms, scenarioId, seed, hashBase, hashAfter;
 * older results only kpiRowsChanged). Without recorded values the browser figures are taken from
 * a Node replay of seed 1 when its state hashes equal the browser's (then they are the same
 * numbers); otherwise flow cannot be shown.
 */
export function evaluateFlow(model: Model, cap: FlowCap, info: Record<string, unknown> | undefined, seeds: number[]): FlowEval {
  const changed = Array.isArray(info?.kpiRowsChanged) ? (info!.kpiRowsChanged as string[]) : [];
  const bt0 = typeof info?.t0Ms === "number" ? (info.t0Ms as number) : null;
  const bseed = typeof info?.seed === "number" ? (info.seed as number) : WHATIF.seed;
  const runs = seeds.map((s) => runProtocol(model, cap, s, s === bseed && cap === "C4e" ? bt0 : null));
  const fv = info?.flowValues as Record<string, [unknown, unknown]> | undefined;
  if (fv && typeof fv === "object") {
    const before: Figures = {}, after: Figures = {};
    for (const row of FLOW_ROWS) {
      before[row] = toNum(fv[row]?.[0]);
      after[row] = toNum(fv[row]?.[1]);
    }
    return classifyFlow(cap, { before, after }, runs, changed, "recorded values", "panel values recorded by the capability script");
  }
  const hb = typeof info?.hashBase === "string" && typeof info?.hashAfter === "string" ? { base: info.hashBase, after: info.hashAfter } : hashesFromChecks(info);
  const r1 = runs.find((r) => r.seed === bseed) ?? runProtocol(model, cap, bseed, cap === "C4e" ? bt0 : null);
  if (hb && hb.base === r1.hashBase && hb.after === r1.hashChanged) {
    return classifyFlow(cap, { before: r1.base, after: r1.changed }, runs, changed, "Node replay of the browser run (state hashes equal)", `seed ${bseed}, t0 ${(r1.t0Ms / 60000).toFixed(3)} min: Node hashes ${r1.hashBase} / ${r1.hashChanged} equal the browser's`);
  }
  const why = hb ? `the result records no panel values and the Node replay does not reproduce the browser run (browser ${hb.base} / ${hb.after}, Node ${r1.hashBase} / ${r1.hashChanged}${cap === "C4e" && bt0 === null ? "; the browser's C4e t0 is not recorded" : ""})` : "the result records neither panel values nor state hashes";
  return classifyFlow(cap, null, runs, changed, "none", why);
}

/** State hashes the caller parsed from the v0.4 check text "simulation state diverges ...: <base> vs <after>" (info.hashes). */
function hashesFromChecks(info: Record<string, unknown> | undefined): { base: string; after: string } | null {
  const h = info?.hashes as { base?: unknown; after?: unknown } | undefined;
  if (h && typeof h.base === "string" && typeof h.after === "string") return { base: h.base, after: h.after };
  return null;
}
