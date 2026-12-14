// InspectorModel (ui_state.md §3): what the inspector shows for the selected entity. Every
// number is a sim input with its kind and resolved source, or a live figure from the sim
// (view(), kpis() or the sim's own op events). Nothing is computed here that the sim does not
// report (since sim_api v0.4 the per-station units done and cycle times are KpiReport fields too,
// so the inspector does no arithmetic on sim figures; it only formats them).

import type { KpiReport, Layout, ViewState } from "../../sim/src/index";
import type { ParamIndex, ParamKind, ParamRecord } from "./data/params";
import type { ScenarioJson } from "./data/scenarios";
import { resolveSource, type ResolvedSource } from "./data/sources";
import { longWindowLabel as longLabel0 } from "./kpidefs";
import { waitReason, type WaitReason } from "./waitcause";

// The long window starts at the run's origin (D021); the label says so.
let originMs = 0;
const longWindowLabel = (r: KpiReport | null | undefined) => longLabel0(r, originMs);
import { backgroundItem } from "../../world/src/background";
import type { UiState } from "./store";

export interface InspectorParam {
  id: string;
  label: string;
  value: string;
  unit: string;
  kind: ParamKind | "missing";
  source: ResolvedSource;
  locator: string | null;
  quote: string | null;
  confidence: string | null;
  notes: string | null;
}

export interface InspectorOperation {
  id: string;
  name: string;
  description: string | null;
  time: InspectorParam | null;
  workers: InspectorParam | null;
}

export interface LiveStat {
  key: string;
  label: string;
  value: string;
}

export interface InspectorModel {
  kind: "station" | "worker" | "unit" | "transport" | "buffer" | "background";
  id: string;
  title: string;
  subtitle: string;
  operations: InspectorOperation[];
  params: InspectorParam[];
  live: LiveStat[];
  gaps: string[];
  /** Background layer item (D014): provenance instead of parameters and live figures. */
  provenance?: { label: string; value: string }[];
  /** Worker not working (D021): why, from the sim's view, and his time shares since the origin. */
  why?: WaitReason | null;
}

export interface InspectorContext {
  selection: NonNullable<UiState["selection"]>;
  layout: Layout;
  view: ViewState | null;
  report: KpiReport | null;
  window: KpiReport | null;
  windowMin: number;
  scenario: ScenarioJson;
  params: ParamIndex;
  /** Start of the long KPI window (D021: end of the warm-up shift, or 0). */
  originMs?: number;
}

const pct = (x: number | undefined | null) => (x === undefined || x === null || !Number.isFinite(x) ? "n/a" : `${(x * 100).toFixed(1)} %`);
const secs = (ms: number | null | undefined) => (ms === null || ms === undefined ? "n/a" : `${(ms / 1000).toFixed(1)} s`);
const secsS = (s: number | null | undefined) => (s === null || s === undefined ? "n/a" : `${s.toFixed(1)} s`);
const fmtVal = (v: unknown) => (typeof v === "number" ? String(+v.toFixed(4)) : Array.isArray(v) ? JSON.stringify(v) : String(v));

export function paramView(p: ParamRecord | null, id: string, label: string): InspectorParam {
  if (!p) {
    return { id, label, value: "missing", unit: "", kind: "missing", source: resolveSource(null), locator: null, quote: null, confidence: null, notes: `parameter ${id} not found in sim/params` };
  }
  return { id: p.id, label, value: fmtVal(p.value), unit: p.unit, kind: p.kind, source: resolveSource(p.source), locator: p.locator, quote: p.quote, confidence: p.confidence, notes: p.notes };
}

/** All {"param": id} references inside a scenario object, labelled with their JSON path. */
export function paramRefs(obj: unknown, path = ""): { label: string; id: string }[] {
  const out: { label: string; id: string }[] = [];
  if (Array.isArray(obj)) obj.forEach((x, i) => out.push(...paramRefs(x, `${path}[${i}]`)));
  else if (obj && typeof obj === "object") {
    const o = obj as Record<string, unknown>;
    if (typeof o.param === "string" && Object.keys(o).length === 1) out.push({ label: path || "value", id: o.param });
    else for (const [k, v] of Object.entries(o)) out.push(...paramRefs(v, path ? `${path}.${k}` : k));
  }
  return out;
}

function opsView(ops: string[], params: ParamIndex): InspectorOperation[] {
  return ops.map((id) => {
    const o = params.op(id);
    if (!o) return { id, name: id, description: null, time: paramView(null, `${id}.time_s`, "time"), workers: null };
    return {
      id, name: o.name, description: o.description,
      time: o.time ? paramView(o.time, o.time.id, "operation time") : paramView(null, `${id}.time_s`, "operation time"),
      workers: o.workers ? paramView(o.workers, o.workers.id, "men on this operation") : null,
    };
  });
}

function stationLive(ctx: InspectorContext, stationId: string): LiveStat[] {
  const all = ctx.report?.stations.find((s) => s.id === stationId);
  const win = ctx.window?.stations.find((s) => s.id === stationId);
  const sv = ctx.view?.stations.find((s) => s.id === stationId);
  const ls = ctx.layout.stations.find((s) => s.id === stationId);
  const seg = ls?.segment ? ctx.view?.segments.find((x) => x.id === ls.segment) : undefined;
  const both = (a: string, b: string) => `${a} / ${b}`;
  const out: LiveStat[] = [
    { key: "workers", label: "men at station (now / target)", value: sv ? `${sv.workers.length} / ${sv.target}` : "n/a" },
    { key: "utilisation", label: `utilisation (last ${ctx.windowMin} min / ${longWindowLabel(ctx.report)})`, value: `${pct(win?.utilisation)} / ${pct(all?.utilisation)}` },
    { key: "blocked", label: "blocked share", value: `${pct(win?.blockedShare)} / ${pct(all?.blockedShare)}` },
    { key: "starved", label: "starved share", value: `${pct(win?.starvedShare)} / ${pct(all?.starvedShare)}` },
    { key: "waitPart", label: "waiting for parts", value: `${pct(win?.waitPartShare)} / ${pct(all?.waitPartShare)}` },
    { key: "allowance", label: "personal allowance taken", value: `${pct(win?.allowanceShare)} / ${pct(all?.allowanceShare)}` },
    // sim_api v0.4 StationKpi: units done, mean and last station cycle (first op start to last op end), computed by the sim.
    { key: "done", label: `units done here (last ${ctx.windowMin} min / ${longWindowLabel(ctx.report)})`, value: both(win ? String(win.unitsDone) : "n/a", all ? String(all.unitsDone) : "n/a") },
    { key: "cycleMean", label: "mean station cycle per unit", value: both(secsS(win?.cycleMeanS), secsS(all?.cycleMeanS)) },
    { key: "cycleLast", label: "last unit's station cycle", value: secsS(win?.cycleLastS ?? all?.cycleLastS) },
  ];
  if (all && !all.active) out.push({ key: "active", label: "station", value: "removed with its segment (its worker-minutes still count)" });
  if (ls) {
    out.push({ key: "side", label: "side of the line (sides parameter)", value: ls.side === null ? "not stated" : `${ls.side}${ls.sideParam ? ` (${ls.sideParam})` : ""}` });
    if (ls.segment) out.push({ key: "segment", label: "segment", value: `${ls.segment}${seg ? `, ${seg.origin}, ${seg.status}` : ""}` });
    if (ls.zone) out.push({ key: "zone", label: "work zone on the chain (live)", value: `${ls.zone.startM.toFixed(2)} m to ${ls.zone.endM.toFixed(2)} m` });
  }
  if (sv) {
    out.push({ key: "current", label: "current operation", value: sv.op ? `${sv.op.id} on unit ${sv.unit ?? "-"}, ${secs(sv.op.startT)} → ${secs(sv.op.endT)}` : "none" });
    if (sv.holdingChain) out.push({ key: "holding", label: "holding the chain", value: "yes" });
  }
  // rule v0.2: a station in a binding set of several is a co-bottleneck; relieving it alone cannot lift output past the others
  const bnText = (b: NonNullable<InspectorContext["report"]>["bottleneck"]): string | null => {
    const set = b.stations ?? [];
    if (b.stationId !== stationId && !set.includes(stationId)) return null;
    return set.length > 1 ? `yes, with ${set.filter((x) => x !== stationId).join(", ")} (co-bottlenecks: relieve them together)` : "yes";
  };
  const bnR = ctx.report ? bnText(ctx.report.bottleneck) : null;
  const bnW = ctx.window ? bnText(ctx.window.bottleneck) : null;
  if (bnR) out.push({ key: "bottleneck", label: `bottleneck (${longWindowLabel(ctx.report)}, sim rule)`, value: bnR });
  if (bnW) out.push({ key: "bottleneckWin", label: `bottleneck (last ${ctx.windowMin} min)`, value: bnW });
  return out;
}

function stationParams(ctx: InspectorContext, stationId: string): InspectorParam[] {
  const st = ctx.scenario.stations.find((s) => s.id === stationId);
  const ls = ctx.layout.stations.find((s) => s.id === stationId);
  const tr = ctx.scenario.transport.find((t) => t.id === ls?.transport);
  const refs = [
    ...paramRefs(st ? { ...st, ops: undefined } : {}).map((r) => ({ ...r, label: `station ${r.label}` })),
    ...paramRefs(tr ? { maxEffectiveMen: (tr as Record<string, unknown>).maxEffectiveMen, push: (tr as Record<string, unknown>).push } : {}).map((r) => ({ ...r, label: `line ${r.label}` })),
    ...paramRefs((ctx.scenario as unknown as Record<string, unknown>).workerPerformance).map((r) => ({ ...r, label: `worker performance: ${r.label} (every operation)` })),
  ];
  return refs.map((r) => paramView(ctx.params.get(r.id), r.id, r.label));
}

/**
 * An item of the background layer (D014): what it is, that it is not simulated, and the
 * photographs and confidence it comes from. No parameter and no live figure: it has no link to
 * the simulation, so the inspector shows no station stats for it.
 */
export function backgroundInspector(id: string): InspectorModel | null {
  const b = backgroundItem(id);
  if (!b) return null;
  const g = b.group;
  const prov: { label: string; value: string }[] = [
    { label: "simulated", value: "no: not yet simulated (background layer, decision D014); no effect on any KPI" },
    { label: "photograph", value: b.photo.join(", ") },
    { label: "confidence", value: b.confidence },
    { label: "shown in", value: b.state === "AB" ? "both states" : `State ${b.state} only` },
  ];
  if (b.asset) prov.push({ label: "asset", value: b.asset });
  if (b.clip) prov.push({ label: "motion", value: `${b.clip} (illustrative loop, not linked to the simulation)` });
  if (g) {
    prov.push({ label: "group", value: `${g.id}: ${g.what}` });
    prov.push({ label: "why here", value: g.why });
    if (g.period) prov.push({ label: "period", value: g.period });
  }
  if (b.note) prov.push({ label: "note", value: b.note });
  return { kind: "background", id, title: b.name, subtitle: "Not yet simulated: background layer from the period photographs", operations: [], params: [], live: [], gaps: [], provenance: prov };
}

export function buildInspector(ctx: InspectorContext): InspectorModel | null {
  const { selection: sel, layout, view } = ctx;
  originMs = ctx.originMs ?? 0;
  if (sel.kind === "background") return backgroundInspector(sel.id);
  if (sel.kind === "station") {
    const ls = layout.stations.find((s) => s.id === sel.id);
    if (!ls) return null;
    const pushOp = layout.transports.find((t) => t.id === ls.transport)?.pushOp;
    const ops = [...ls.ops];
    if (pushOp && ls.ordinal >= 0 && ls.ordinal < (layout.transports.find((t) => t.id === ls.transport)?.stations.length ?? 0) - 1) ops.push(pushOp);
    const operations = opsView(ls.ops, ctx.params);
    const gaps: string[] = [];
    if (ops.length > ls.ops.length) gaps.push(`${pushOp}: synthetic push operation (sim_api §10.7); its time is the line's push parameter below`);
    return {
      kind: "station", id: sel.id,
      title: `Station ${ls.ordinal >= 0 ? ls.ordinal + 1 : "repair"}: ${sel.id}`,
      subtitle: `${ls.role}, ${ls.mode === "team" ? "team (men share one unit)" : "parallel (each man builds a whole unit)"}, on ${ls.transport}`,
      operations, params: stationParams(ctx, sel.id), live: stationLive(ctx, sel.id), gaps,
    };
  }
  if (sel.kind === "worker") {
    const w = view?.workers.find((x) => x.id === sel.id);
    if (!w) return { kind: "worker", id: sel.id, title: `Worker ${sel.id}`, subtitle: "not in the current view", operations: [], params: [], live: [], gaps: [] };
    const ls = w.station ? layout.stations.find((s) => s.id === w.station) : null;
    const curOp = w.op ? opsView([w.op.id], ctx.params) : [];
    const live: LiveStat[] = [
      { key: "station", label: "station", value: w.station ?? "reserve pool" },
      { key: "state", label: "state (sim view)", value: w.state + (w.following ? ", following his unit" : "") },
      { key: "unit", label: "unit", value: w.unit === null ? "none" : String(w.unit) },
      { key: "opStart", label: "operation started", value: w.op ? secs(w.op.startT) : "n/a" },
      { key: "opEnd", label: "operation expected end (scheduled)", value: w.op ? secs(w.op.endT) : "n/a" },
    ];
    return {
      kind: "worker", id: w.id, title: `Worker ${w.id}`, subtitle: w.station ? `at ${w.station}` : "reserve pool",
      operations: curOp.length ? curOp : ls ? opsView(ls.ops, ctx.params) : [],
      params: ls ? stationParams(ctx, ls.id) : [],
      live: [...live, ...(ls ? stationLive(ctx, ls.id).map((s) => ({ ...s, key: `station.${s.key}`, label: `station: ${s.label}` })) : [])],
      gaps: [],
      why: view ? waitReason({ worker: w, layout, view, report: ctx.report, reportLabel: longWindowLabel(ctx.report), opName: (id) => ctx.params.op(id)?.name ?? null }) : null,
    };
  }
  if (sel.kind === "unit") {
    const u = view?.units.find((x) => String(x.id) === sel.id);
    const live: LiveStat[] = u
      ? [
          { key: "place", label: "place", value: u.place.kind === "transport" ? `${u.place.transport} at ${u.place.distanceM.toFixed(2)} m` : u.place.kind === "station" ? `${u.place.station} (${u.place.state})` : `${u.place.buffer} #${u.place.index}` },
          { key: "created", label: "created at", value: secs(u.createdT) },
          { key: "incomplete", label: "incomplete operations", value: String(u.incompleteOps) },
        ]
      : [{ key: "place", label: "place", value: "completed or not in view" }];
    if (u && u.stage !== undefined) {
      // sim v0.6 (scenarios with milestones, the chassis): its stage, and the station whose work zone
      // (paced chain) or position it is at, with that station's operations, sources and live stats.
      const p = u.place;
      const st = p.kind === "station"
        ? layout.stations.find((s) => s.id === p.station)
        : p.kind === "transport"
          ? layout.stations.find((s) => s.transport === p.transport && s.zone && p.distanceM >= s.zone.startM && p.distanceM < s.zone.endM)
          : undefined;
      live.unshift({ key: "stage", label: "stage reached (last milestone)", value: u.stage ?? "bare frame (no milestone yet)" });
      if (st) live.push({ key: "station", label: "at station", value: st.id }, ...stationLive(ctx, st.id).map((s) => ({ ...s, key: `station.${s.key}`, label: `station: ${s.label}` })));
      return {
        kind: "unit", id: sel.id, title: `Unit ${sel.id} (${layout.unitKind})`, subtitle: `${layout.unitKind} in process${st ? `, at ${st.id}` : ""}`,
        operations: st ? opsView(st.ops, ctx.params) : [], params: st ? stationParams(ctx, st.id) : [], live,
        gaps: st || p.kind === "buffer" ? [] : ["between work zones: no station's operations apply here"],
      };
    }
    return { kind: "unit", id: sel.id, title: `Unit ${sel.id} (${layout.unitKind})`, subtitle: "flywheel magneto in process", operations: [], params: [], live, gaps: [] };
  }
  if (sel.kind === "transport") {
    const lt = layout.transports.find((t) => t.id === sel.id);
    const tv = view?.transports.find((t) => t.id === sel.id);
    const sj = ctx.scenario.transport.find((t) => t.id === sel.id);
    const tk = ctx.window?.transports.find((t) => t.id === sel.id);
    const live: LiveStat[] = [
      { key: "kind", label: "kind", value: lt?.kind ?? "n/a" },
      { key: "running", label: "running", value: tv?.running === null || tv?.running === undefined ? "n/a (not a chain)" : tv.running ? "yes" : "stopped" },
      { key: "speed", label: "speed (sim, m/s)", value: tv?.speedMps === null || tv?.speedMps === undefined ? "n/a" : tv.speedMps.toFixed(5) },
      { key: "units", label: "units on the line", value: tv ? String(tv.units.length) : "n/a" },
      { key: "stops", label: `stops (last ${ctx.windowMin} min)`, value: tk ? String(tk.stops) : "n/a" },
      { key: "stopped", label: `stopped share (last ${ctx.windowMin} min)`, value: tk ? pct(tk.stoppedShare) : "n/a" },
    ];
    // sim_api v0.3: when no station qualifies, the paced chain itself is the bottleneck (kind "transport").
    if (ctx.report?.bottleneck.kind === "transport" && ctx.report.bottleneck.transportId === sel.id) live.push({ key: "bottleneck", label: `bottleneck (${longWindowLabel(ctx.report)}, sim rule)`, value: "yes: the chain sets the rate" });
    if (ctx.window?.bottleneck.kind === "transport" && ctx.window.bottleneck.transportId === sel.id) live.push({ key: "bottleneckWin", label: `bottleneck (last ${ctx.windowMin} min)`, value: "yes: the chain sets the rate" });
    return { kind: "transport", id: sel.id, title: `Line ${sel.id}`, subtitle: lt?.kind ?? "", operations: [], params: paramRefs(sj).map((r) => paramView(ctx.params.get(r.id), r.id, r.label)), live, gaps: [] };
  }
  const lb = layout.buffers.find((b) => b.id === sel.id);
  const bv = view?.buffers.find((b) => b.id === sel.id);
  const sj = ctx.scenario.buffers.find((b) => b.id === sel.id);
  const sup = (ctx.scenario.supply ?? []).filter((s) => s.buffer === sel.id);
  return {
    kind: "buffer", id: sel.id, title: `Buffer ${sel.id}`, subtitle: lb ? `${lb.kind}${lb.part ? `, ${lb.part}` : ""}` : "",
    operations: [],
    params: [...paramRefs(sj), ...sup.flatMap((s) => paramRefs(s).map((r) => ({ ...r, label: `supply ${s.id}: ${r.label}` })))].map((r) => paramView(ctx.params.get(r.id), r.id, r.label)),
    live: [
      { key: "level", label: "level", value: bv ? String(bv.level) : "n/a" },
      { key: "capacity", label: "capacity (live)", value: bv ? String(bv.capacity) : "n/a" },
      ...(bv && bv.kind === "parts"
        ? [
            { key: "fill", label: "fill", value: `${(bv.fill * 100).toFixed(0)} %` },
            { key: "waiting", label: "men waiting for this part", value: String(bv.waiting) },
            ...(bv.supply ? [{ key: "onOrder", label: `on order (${bv.supply.kind} supply ${bv.supply.id})`, value: String(bv.supply.onOrder) }] : []),
          ]
        : []),
      ...((): LiveStat[] => {
        const sk = ctx.window?.stocks?.find((x) => x.buffer === sel.id);
        if (!sk) return [];
        return [
          { key: "levelMean", label: `mean level (last ${ctx.windowMin} min)`, value: sk.levelMean.toFixed(1) },
          { key: "emptyShare", label: `empty share (last ${ctx.windowMin} min)`, value: `${(sk.emptyShare * 100).toFixed(1)} %` },
          { key: "waitMin", label: `worker-minutes waiting for it (last ${ctx.windowMin} min)`, value: sk.waitMin.toFixed(1) },
        ];
      })(),
    ],
    gaps: [],
  };
}
