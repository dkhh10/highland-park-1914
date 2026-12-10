// "Why is he waiting?" (D021 decision 2): when a selected man is starved, blocked or waiting for
// a part, the inspector says so in plain words, with the cause read from the simulation's own
// view (which station holds the next unit, which station holds the place he needs, which part
// buffer is empty) and his share of time working, waiting and blocked from the sim's KPI report
// since the run's origin (the end of the warm-up shift, or t = 0). Nothing here is a KPI: the
// shares and cycle times are KpiReport fields, the rest is where things are in view().

import type { KpiReport, Layout, ViewState, WorkerView } from "../../sim/src/index";

export interface WaitShare {
  key: string;
  label: string;
  value: string;
}

export interface WaitReason {
  /** The sim's worker state (view()). */
  state: string;
  /** One line: what he is doing. */
  headline: string;
  /** The cause, in plain words, from the sim's view. */
  cause: string;
  /** Line balance note (sim figures compared, not computed), when it applies. */
  balance: string | null;
  /** His time shares since the origin (the station's KPI row: one man per station in both states). */
  shares: WaitShare[];
  sharesLabel: string;
}

const pct = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : `${(x * 100).toFixed(0)} %`);
const sec = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

type LStation = Layout["stations"][number];

/** "station 7" (line order, 1-based), the way the floor counted them. */
function stationName(ls: LStation | undefined): string {
  if (!ls) return "an unknown station";
  return ls.ordinal >= 0 ? `station ${ls.ordinal + 1}` : `the repair station`;
}

export interface WaitInput {
  worker: WorkerView;
  layout: Layout;
  view: ViewState;
  /** KPI report since the run's origin (driver: the long window). */
  report: KpiReport | null;
  /** Label of that window (kpidefs.longWindowLabel). */
  reportLabel: string;
  /** Operation names (params index), for "he is still working on ...". */
  opName?: (opId: string) => string | null;
}

/** The reason a man is not working, or null when he is working (or off). */
export function waitReason(x: WaitInput): WaitReason | null {
  const { worker: w, layout, view } = x;
  if (!w.station || w.state === "working" || w.state === "off" || w.state === "walking") return null;
  const ls = layout.stations.find((s) => s.id === w.station);
  const lt = ls ? layout.transports.find((t) => t.id === ls.transport) : undefined;
  if (!ls || !lt) return null;
  const order = lt.stations.map((id) => layout.stations.find((s) => s.id === id)).filter((s): s is LStation => !!s);
  const k = order.findIndex((s) => s.id === ls.id);
  const sv = (id: string) => view.stations.find((s) => s.id === id);
  const busyWith = (id: string): string => {
    const v = sv(id);
    if (!v || !v.op) return "";
    const name = x.opName?.(v.op.id) ?? v.op.id;
    return ` (${name}, until t = ${sec(v.op.endT)})`;
  };
  const unitKind = layout.unitKind || "unit";
  const word = /flywheel/.test(unitKind) ? "flywheel" : "unit";
  let headline = "";
  let cause = "";
  let balance: string | null = null;
  const all = x.report?.stations.find((s) => s.id === ls.id);

  if (w.state === "starved") {
    headline = `Waiting: nothing to work on (starved)`;
    if (lt.kind === "paced_chain" && ls.zone) {
      const tv = view.transports.find((t) => t.id === lt.id);
      const z0 = ls.zone.startM;
      let next: { id: number; d: number } | null = null;
      for (const u of view.units) {
        if (u.place.kind !== "transport" || u.place.transport !== lt.id) continue;
        if (u.place.distanceM < z0 - 1e-6 && (!next || u.place.distanceM > next.d)) next = { id: u.id, d: u.place.distanceM };
      }
      if (next) {
        const inZone = order.find((s) => s.zone && next!.d >= s.zone.startM - 1e-6 && next!.d < s.zone.endM - 1e-6);
        // Zones need not tile the chain: a unit outside every zone is either before the first man or in a gap between two zones.
        const firstStart = Math.min(...order.filter((s) => s.zone).map((s) => s.zone!.startM));
        const where = inZone
          ? `in ${stationName(inZone)}'s zone`
          : next.d < firstStart - 1e-6
            ? "at the head of the line, before the first man"
            : "on the chain between two men's zones";
        const gap = z0 - next.d;
        cause = `Waiting for the next ${word} on the chain: unit ${next.id} is ${where}, ${gap.toFixed(2)} m before his zone${tv && tv.running === false ? "; the chain is stopped" : ""}.`;
      } else cause = `No ${word} on the chain before his zone: the next one has not entered the line yet.`;
      if (all && all.cycleMeanS !== null && x.report?.intervalS !== null && x.report?.intervalS !== undefined && all.cycleMeanS < x.report.intervalS) {
        balance = `Line balance: his mean work per ${word} (${all.cycleMeanS.toFixed(1)} s, sim) is shorter than the interval between ${word}s off the line (${x.report.intervalS.toFixed(1)} s, sim), so at this chain speed he waits between units. Nothing is tuned to hide it.`;
      }
    } else {
      // Hand slide (or bench line): look upstream for the first place that holds a unit.
      let found: string | null = null;
      for (let j = k - 1; j >= 0 && !found; j--) {
        const between = layout.buffers.find((b) => b.kind === "wip" && b.between && b.between[1] === order[j + 1].id);
        const bv = between ? view.buffers.find((b) => b.id === between.id) : undefined;
        if (bv && bv.level > 0) {
          found = j === k - 1
            ? `A ${word} waits on the slide before him; it is being passed on.`
            : `The line is empty back to the slide before ${stationName(order[j + 1])}, where ${bv.level} ${word}${bv.level > 1 ? "s wait" : " waits"}.`;
          break;
        }
        const v = sv(order[j].id);
        if (v && v.unit !== null) {
          const s = order[j];
          if (j === k - 1) found = v.phase === "done" ? `Waiting for the next ${word} from ${stationName(s)}: it is finished there and about to be pushed on.` : `Waiting for the next ${word} from ${stationName(s)}: that man is still working on it${busyWith(s.id)}.`;
          else found = `Waiting for the next ${word}: the line is empty back to ${stationName(s)}, which is working on it${busyWith(s.id)}.`;
        }
      }
      if (!found) {
        const entry = lt.entryBuffer ? view.buffers.find((b) => b.id === lt.entryBuffer) : undefined;
        found = k === 0
          ? entry && entry.level === 0 ? `Waiting for ${word}s: the stock at the head of the line is empty.` : `Waiting for the next ${word} to be taken from the stock.`
          : `The line before him is empty back to the entry: no ${word} is in work upstream.`;
      }
      cause = found;
    }
  } else if (w.state === "blocked") {
    headline = `Waiting: his work is done, but the ${word} cannot move on (blocked)`;
    if (k === order.length - 1) {
      const exit = layout.buffers.find((b) => b.role === "line_exit" && b.transport === lt.id);
      const bv = exit ? view.buffers.find((b) => b.id === exit.id) : undefined;
      cause = bv ? `Blocked at the end of the line: the place for finished ${word}s is full (${bv.level} of ${bv.capacity}).` : `Blocked at the end of the line.`;
    } else if (lt.kind === "paced_chain") {
      const tv = view.transports.find((t) => t.id === lt.id);
      const by = tv?.stoppedBy[0];
      cause = by ? (by.station ? `The chain is held by ${stationName(layout.stations.find((s) => s.id === by.station))} (line stop).` : `The chain is held at the exit: the place for finished ${word}s is full.`) : `The ${word} cannot move on.`;
    } else {
      const wip = layout.buffers.find((b) => b.kind === "wip" && b.between && b.between[0] === ls.id);
      const wv = wip ? view.buffers.find((b) => b.id === wip.id) : undefined;
      if (wv && wv.level >= wv.capacity) cause = `Blocked: the slide after him is full (${wv.level} of ${wv.capacity} places).`;
      else {
        // Walk downstream until the station that is still working.
        const nextSt = order[k + 1];
        let m = k + 1;
        while (m < order.length && sv(order[m].id)?.phase === "done") m++;
        const holder = m < order.length ? order[m] : null;
        if (m === k + 1) cause = `Blocked by ${stationName(nextSt)}: it is still working on the ${word} before his${busyWith(nextSt.id)}, so his ${word} has nowhere to go.`;
        else if (holder) cause = `Blocked by ${stationName(nextSt)}, which is itself waiting to pass its ${word} on; the queue goes down to ${stationName(holder)}, still working${busyWith(holder.id)}.`;
        else cause = `Blocked by ${stationName(nextSt)}: every station after him is waiting to pass its ${word} on, down to the end of the line.`;
      }
    }
  } else if (w.state === "waiting_part") {
    headline = "Waiting for a part";
    const stocks = layout.buffers.filter((b) => b.role === "station_stock" && b.stations.includes(ls.id));
    const empty = stocks.map((b) => view.buffers.find((v) => v.id === b.id)).filter((b) => b && b.level === 0);
    cause = empty.length
      ? empty.map((b) => `the ${b!.part} stock at his station is empty${b!.supply ? ` (${b!.supply.onOrder} on order)` : ""}`).join("; ") + "."
      : "A part his operation needs is not at his station.";
  } else if (w.state === "resting") {
    headline = "Resting (personal allowance)";
    cause = "He takes his personal allowance while no work is waiting for him (sim rule).";
  } else if (w.state === "idle") {
    headline = "Standing by";
    cause = "More men are at this station than can work on one unit at once; he adds no speed until another man leaves (maxEffectiveMen).";
  } else return null;

  const shares: WaitShare[] = all
    ? [
        { key: "working", label: "working", value: pct(all.utilisation) },
        { key: "starved", label: "waiting for work (starved)", value: pct(all.starvedShare) },
        { key: "blocked", label: "blocked", value: pct(all.blockedShare) },
        { key: "waitPart", label: "waiting for parts", value: pct(all.waitPartShare) },
        { key: "allowance", label: "personal allowance", value: pct(all.allowanceShare) },
      ]
    : [];
  const crew = view.stations.find((s) => s.id === ls.id)?.workers.length ?? 1;
  return {
    state: w.state, headline, cause, balance, shares,
    sharesLabel: `${crew > 1 ? "his crew's" : "his"} time, ${x.reportLabel} (sim KPI report, ${stationName(ls)})`,
  };
}
