// Slice 3 KPI sweep: each scenario of sim/scenarios/slice3 for seeds 1-10, 3 warm-up shifts, then
// an 8-hour measured window (D213 ruling 3). Seeds run one after another (machine-load rule). Prints JSON to
// stdout; nothing is written under sim/ (results are outputs, not inputs).
//   npx tsx sim/node/run_slice3.ts [scenarioId,...] > somewhere-outside-sim/slice3_kpis.json

import { join } from "node:path";
import { loadScenarioFiles, SCENARIO_DIR } from "./files";
import { createSim, NET_WARMUP_SHIFTS, NET_WINDOW_MS, type NetKpiReport } from "../src/index";

const ids = (process.argv[2] ?? "motor_B,motor_B_op59_photo,motor_A,motor_B_chain,motor_A_walk0").split(",");
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const WINDOW_MS = NET_WINDOW_MS;

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / Math.max(1, a.length - 1));
};
const stat = (a: number[]) => ({ mean: mean(a), sd: sd(a), min: Math.min(...a), max: Math.max(...a) });

const out: Record<string, unknown> = {};
for (const id of ids) {
  const f = loadScenarioFiles(id, join(SCENARIO_DIR, "slice3"));
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  const runs: NetKpiReport[] = [];
  for (const seed of SEEDS) {
    const sim = createSim(f.scenario, f.tables, { seed });
    const from = NET_WARMUP_SHIFTS * sim.shiftMs;
    sim.step(from + WINDOW_MS);
    runs.push(sim.kpis({ fromMs: from, toMs: from + WINDOW_MS }) as NetKpiReport);
  }
  const st = runs[0].stations.map((s, i) => ({
    id: s.id,
    utilisation: mean(runs.map((r) => r.stations[i].utilisation)),
    blocked: mean(runs.map((r) => r.stations[i].blockedShare)),
    starved: mean(runs.map((r) => r.stations[i].starvedShare)),
    cycleMeanS: mean(runs.map((r) => r.stations[i].cycleMeanS ?? 0)),
  }));
  const primary: Record<string, number> = {};
  const binding: Record<string, number> = {};
  for (const r of runs) {
    const p = r.bottleneck.stationId ?? "none";
    primary[p] = (primary[p] ?? 0) + 1;
    for (const b of r.bottleneck.stations) binding[b] = (binding[b] ?? 0) + 1;
  }
  out[id] = {
    seeds: SEEDS,
    warmupShifts: NET_WARMUP_SHIFTS,
    windowHours: WINDOW_MS / 3600000,
    motorsPerHour: stat(runs.map((r) => r.throughput.perHour)),
    motorsInWindow: stat(runs.map((r) => r.throughput.units)),
    labourMinPerMotor: stat(runs.map((r) => r.labourMinPerUnit ?? NaN)),
    wipMean: stat(runs.map((r) => r.wip.mean)),
    leadTimeMin: stat(runs.map((r) => r.leadTimeMin.mean ?? NaN)),
    leadTimeP90Min: stat(runs.map((r) => r.leadTimeMin.p90 ?? NaN)),
    failedTrials: stat(runs.map((r) => r.net.failedTrials)),
    headcount: runs[0].net.headcount,
    groups: runs[0].net.groups.map((g, i) => ({ group: g.group, workers: g.workers, labourMinPerMotor: mean(runs.map((r) => r.net.groups[i].labourMinPerUnit ?? NaN)) })),
    bottleneckPrimary: primary,
    bottleneckBindingSet: binding,
    stationsByUtilisation: [...st].sort((a, b) => b.utilisation - a.utilisation),
  };
}
console.log(JSON.stringify(out, null, 1));
