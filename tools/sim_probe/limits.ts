// npx tsx tools/sim_probe/limits.ts [scenario] [--pace <x>] [--seeds 1,2,...]
//
// Headless diagnostic (not scored, reads no target): what limits a line's throughput.
// Protocol = the check-1 protocol (runner.runShift: one warm-up shift, one measured shift),
// seeds 1..10 by default, common random numbers between base and every relief.
//
// 1. Decomposition per station in the measured shift: men, nominal time per unit at the
//    scenario's pace (sum of op times x pace / min(men, maxEffectiveMen)), that time / chain slot,
//    utilisation, starved, blocked, waiting for parts, allowance, units done, follow events and
//    line stops the station caused, and the chain stopped time attributed to the stations whose
//    unfinished work held it (split equally when several held it at once; "exit" = the finished
//    rack was full).
// 2. One relief at a time, mean units per shift against the base: each station's operations at
//    1/1.5 of their time; +1 man at each station; chain 1.5x and 1.1x faster; chain pitch -10 %;
//    work zones 1.5x longer; follow tolerance 2x; finished rack 2x and removal 2x as often;
//    every line-side stock 2x and reorder lead times / 4; flywheel stock 2x and deliveries 2x as
//    often; plus joint reliefs of the tied stations. Each row: gain, seed SD (check 3's noise
//    rule), paired t of the per-seed differences.
//
// --pace overrides worker.both.pace.factor for this probe only (a what-if on the compiled model;
// nothing is written). Nothing here feeds the sim or the scorer.

import { createSimFromModel, type Command, type KpiReport, type Model, type SimEvent } from "../../sim/src/index";
import { loadModel } from "../../scorer/lib/runner";
import { WARMUP_SHIFTS } from "../../sim/src/protocol";
import { pairedT } from "../../scorer/lib/paired";
import { REPO_ROOT, loadScenarioFiles } from "../../sim/node/files";
import { join } from "node:path";

const args = process.argv.slice(2);
const scenario = args.find((a) => !a.startsWith("--") && !/^[\d.,]+$/.test(a)) ?? "magneto_B";
const opt = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const seeds = (opt("--seeds") ?? "1,2,3,4,5,6,7,8,9,10").split(",").map(Number);
const loaded = loadModel(scenario, join(REPO_ROOT, "sim", "scenarios"), join(REPO_ROOT, "sim", "params"));
if (!loaded.ok) throw new Error(loaded.errors.join("; "));
const base: Model = loaded.model;
if (opt("--pace")) base.perf = { ...base.perf, pace: Number(opt("--pace")) };

const clone = (m: Model): Model => JSON.parse(JSON.stringify(m)) as Model;
const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
const sd = (xs: number[]) => (xs.length < 2 ? 0 : Math.sqrt(xs.reduce((a, x) => a + (x - mean(xs)) ** 2, 0) / (xs.length - 1)));
const f = (x: number | null | undefined, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : x.toFixed(d));
const pct = (x: number) => `${(100 * x).toFixed(1)} %`;

interface Run {
  k: KpiReport;
  stopMsBy: Record<string, number>;
  stopsBy: Record<string, number>;
  followsBy: Record<string, number>;
}

/** Warm-up + measured shift; event listener attributes chain stopped time to the holding stations. */
function run(model: Model, seed: number, cmds: Command[] = []): Run {
  const sim = createSimFromModel(model, { seed });
  for (const c of cmds) sim.apply(c);
  const from = WARMUP_SHIFTS * sim.shiftMs, to = from + sim.shiftMs;
  const holds = new Map<string, string>(); // "<station>:<unit>" -> station id
  const stopMsBy: Record<string, number> = {}, stopsBy: Record<string, number> = {}, followsBy: Record<string, number> = {};
  let stopped = false, exitHeld = 0, lastT = 0;
  const lastOp: Record<string, string> = {};
  for (const s of model.stations) if (s.ops.length) lastOp[s.id] = s.ops[s.ops.length - 1];
  const tick = (t: number) => {
    const a = Math.max(from, lastT), b = Math.min(to, t);
    if (stopped && b > a) {
      const who = [...new Set(holds.values())];
      if (exitHeld > 0) who.push("exit");
      const share = (b - a) / Math.max(1, who.length);
      for (const w of who.length ? who : ["unattributed"]) stopMsBy[w] = (stopMsBy[w] ?? 0) + share;
    }
    lastT = t;
  };
  sim.on((e: SimEvent) => {
    tick(e.t);
    const inWin = e.t >= from && e.t < to;
    if (e.type === "op.incomplete" && e.policy === "line_stop") {
      holds.set(`${e.station}:${e.unit}`, e.station as string);
      if (inWin) stopsBy[e.station as string] = (stopsBy[e.station as string] ?? 0) + 1;
    } else if (e.type === "op.end") {
      if (lastOp[e.station as string] === e.op) holds.delete(`${e.station}:${e.unit}`);
    } else if (e.type === "op.follow") {
      if (inWin) followsBy[e.station as string] = (followsBy[e.station as string] ?? 0) + 1;
    } else if (e.type === "transport.state") {
      stopped = e.state === "stopped";
      const rs = (e.reasons as string[] | undefined) ?? [];
      exitHeld = rs.filter((r) => r.startsWith("exit:")).length;
      if (!stopped) holds.clear();
    }
  });
  sim.step(to);
  tick(to);
  return { k: sim.kpis({ fromMs: from, toMs: to }), stopMsBy, stopsBy, followsBy };
}

const baseRuns = seeds.map((s) => run(base, s));
const baseUnits = baseRuns.map((r) => r.k.throughput.units);
const chain = base.transports.find((t) => t.kind === "paced_chain");
const slotS = chain ? chain.pitchM / chain.speedMps : null;
const ceiling = chain ? (base.shiftMs / 1000) * chain.speedMps / chain.pitchM : null;

console.log(`# Limits of ${scenario}: pace ${base.perf.pace}, spread ${base.perf.spread}, allowance ${base.perf.allowance}; seeds ${seeds.join(",")}`);
console.log(`base units per shift ${f(mean(baseUnits), 2)} (SD ${f(sd(baseUnits), 2)}; ${baseUnits.join(", ")})`);
if (chain) {
  const st = mean(baseRuns.map((r) => r.k.transports.find((t) => t.id === chain.id)!.stoppedShare));
  console.log(`chain ${chain.id}: slot ${f(slotS, 2)} s (pitch ${f(chain.pitchM / 0.0254, 2)} in at ${f(chain.speedMps / (0.0254 / 60), 1)} in/min), ceiling ${f(ceiling, 1)} units per shift; stopped ${pct(st)}; ceiling x running share = ${f(ceiling! * (1 - st), 1)}`);
}
console.log(`bottleneck named by the KPI report (seed ${seeds[0]}): ${baseRuns[0].k.bottleneck.stationId ?? baseRuns[0].k.bottleneck.transportId} (${baseRuns[0].k.bottleneck.kind}); rule: ${baseRuns[0].k.bottleneck.rule}`);
const named = baseRuns.map((r) => r.k.bottleneck.stationId ?? r.k.bottleneck.transportId);
console.log(`primary named per seed: ${named.join(", ")}`);
const sets = baseRuns.map((r) => `{${(r.k.bottleneck.stations ?? []).map((x) => x.split(".").pop()).join(" ")}} next ${f(r.k.bottleneck.nextCapacityPerShift, 0)}`);
console.log(`binding set (rule v0.2) per seed: ${sets.join("; ")}`);
console.log("");

// ---- 1. decomposition
const shiftS = base.shiftMs / 1000;
console.log("| Station | Men | Nominal s/unit at pace | / slot | Capacity units/shift | Working | Starved | Blocked | Wait parts | Allowance | Units done | Cycle mean s | Follows | Line stops caused | Chain stopped held (min) |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const d of base.stations) {
  if (d.role !== "work") continue;
  const n = Math.min(d.workers, d.maxMen || d.workers) || 1;
  const nominal = (d.ops.reduce((a, o) => a + base.ops[o].baseS, 0) * base.perf.pace) / n;
  const ks = baseRuns.map((r) => r.k.stations.find((s) => s.id === d.id)!);
  const m = (g: (s: KpiReport["stations"][number]) => number) => mean(ks.map(g));
  console.log(`| ${d.id} | ${d.workers} | ${f(nominal, 2)} | ${slotS ? f(nominal / slotS, 3) : "-"} | ${f(shiftS / nominal, 0)} | ${pct(m((s) => s.utilisation))} | ${pct(m((s) => s.starvedShare))} | ${pct(m((s) => s.blockedShare))} | ${pct(m((s) => s.waitPartShare))} | ${pct(m((s) => s.allowanceShare))} | ${f(m((s) => s.unitsDone), 1)} | ${f(m((s) => s.cycleMeanS ?? NaN), 2)} | ${f(mean(baseRuns.map((r) => r.followsBy[d.id] ?? 0)), 1)} | ${f(mean(baseRuns.map((r) => r.stopsBy[d.id] ?? 0)), 1)} | ${f(mean(baseRuns.map((r) => (r.stopMsBy[d.id] ?? 0) / 60000)), 2)} |`);
}
const other = ["exit", "unattributed"].map((w) => `${w} ${f(mean(baseRuns.map((r) => (r.stopMsBy[w] ?? 0) / 60000)), 2)} min`).join("; ");
console.log(`\nchain stopped time not held by a station: ${other}`);
console.log("");

// ---- 2. reliefs one at a time
interface Relief { name: string; model?: Model; cmds?: Command[] }
const reliefs: Relief[] = [];
const work = base.stations.filter((d) => d.role === "work" && d.ops.length > 0);
const opCmds = (ids: string[], factor: number): Command[] => work.filter((d) => ids.includes(d.id)).flatMap((d) => d.ops.map((opId) => ({ type: "setOpTimeFactor" as const, opId, factor })));
for (const d of work) reliefs.push({ name: `${d.id} ops at 1/1.5`, cmds: opCmds([d.id], 1 / 1.5) });
// Hand slide: every station but the last carries the transport's push operation, one op id shared
// by all stations, so "its operations at 1/1.5" also speeds every other station's push. These rows
// relieve the station's own operations only.
const pushOps = new Set(base.transports.map((t) => t.pushOp).filter((x): x is string => !!x));
if (pushOps.size) {
  for (const d of work) {
    const own = d.ops.filter((o) => !pushOps.has(o));
    if (own.length < d.ops.length) reliefs.push({ name: `${d.id} own ops at 1/1.5 (shared push excluded)`, cmds: own.map((opId) => ({ type: "setOpTimeFactor" as const, opId, factor: 1 / 1.5 })) });
  }
  reliefs.push({ name: `shared push op(s) ${[...pushOps].join(", ")} at 1/1.5 alone`, cmds: [...pushOps].map((opId) => ({ type: "setOpTimeFactor" as const, opId, factor: 1 / 1.5 })) });
}
for (const d of work) reliefs.push({ name: `${d.id} +1 man`, cmds: [{ type: "setWorkers", stationId: d.id, n: d.workers + 1 }] });
if (chain) {
  reliefs.push({ name: "chain 1.5x faster", cmds: [{ type: "setSpeed", transportId: chain.id, value: chain.speedMps * 1.5, unit: "m/s" }] });
  reliefs.push({ name: "chain 1.1x faster", cmds: [{ type: "setSpeed", transportId: chain.id, value: chain.speedMps * 1.1, unit: "m/s" }] });
  reliefs.push({ name: "chain 0.9x (slower)", cmds: [{ type: "setSpeed", transportId: chain.id, value: chain.speedMps * 0.9, unit: "m/s" }] });
  const p = clone(base);
  p.transports[chain.idx].pitchM *= 0.9;
  reliefs.push({ name: "chain pitch -10 % (model variant)", model: p });
  const z = clone(base);
  for (const s of z.stations) if (s.line === chain.idx) s.zoneM *= 1.5;
  reliefs.push({ name: "work zones 1.5x longer (model variant)", model: z });
  const tol = clone(base);
  tol.transports[chain.idx].toleranceM *= 2;
  reliefs.push({ name: "follow tolerance 2x (model variant)", model: tol });
}
for (const b of base.buffers.filter((x) => x.role === "line_exit")) reliefs.push({ name: `${b.id} capacity 2x`, cmds: [{ type: "setBufferCapacity", bufferId: b.id, n: b.capacity * 2 }] });
for (const s of base.supplies.filter((x) => x.kind === "removal")) reliefs.push({ name: `${s.id} removal 2x as often`, cmds: [{ type: "setSupply", supplyId: s.id, intervalS: s.intervalMs / 2000 }] });
const stocks = base.buffers.filter((x) => x.role === "station_stock");
if (stocks.length) reliefs.push({ name: `all ${stocks.length} line-side stocks capacity 2x`, cmds: stocks.map((b) => ({ type: "setBufferCapacity" as const, bufferId: b.id, n: b.capacity * 2 })) });
const reorders = base.supplies.filter((x) => x.kind === "reorder");
if (reorders.length) reliefs.push({ name: `all ${reorders.length} reorder lead times / 4`, cmds: reorders.map((s) => ({ type: "setSupply" as const, supplyId: s.id, deliveryDelayS: s.delayMs / 4000 })) });
for (const b of base.buffers.filter((x) => x.role === "line_entry")) reliefs.push({ name: `${b.id} capacity 2x`, cmds: [{ type: "setBufferCapacity", bufferId: b.id, n: b.capacity * 2 }] });
for (const s of base.supplies.filter((x) => x.kind === "periodic")) reliefs.push({ name: `${s.id} deliveries 2x as often`, cmds: [{ type: "setSupply", supplyId: s.id, intervalS: s.intervalMs / 2000 }] });
// walking and tool pick-up (State B tables: per station cycle, already inside the station times)
{
  const files = loadScenarioFiles(scenario, join(REPO_ROOT, "sim", "scenarios"), join(REPO_ROOT, "sim", "params"));
  const all = files.tables.flatMap((t) => t.params);
  const walk = all.find((p) => /\.transfer\.return_walk_s$/.test(p.id));
  const pick = all.find((p) => /\.station\.tool_pickup_s$/.test(p.id));
  if (walk && pick && typeof walk.value === "number" && typeof pick.value === "number") {
    const x = walk.value + pick.value;
    const cmds = work.flatMap((d) => {
      const T = d.ops.reduce((a, o) => a + base.ops[o].baseS, 0);
      return d.ops.map((opId) => ({ type: "setOpTimeFactor" as const, opId, factor: (T - x) / T }));
    });
    reliefs.push({ name: `every station without one return walk and one tool pick-up (-${x.toFixed(2)} s, ${walk.id} + ${pick.id})`, cmds });
  }
}
// joint reliefs: stations whose nominal time is within 2 % of the largest, then all above the slot
const nominalOf = (d: Model["stations"][number]) => (d.ops.reduce((a, o) => a + base.ops[o].baseS, 0) * base.perf.pace) / (Math.min(d.workers, d.maxMen || d.workers) || 1);
const top = Math.max(...work.map(nominalOf));
const tied = work.filter((d) => nominalOf(d) >= 0.98 * top).map((d) => d.id);
if (tied.length > 1) reliefs.push({ name: `joint: ${tied.join(" + ")} ops at 1/1.5`, cmds: opCmds(tied, 1 / 1.5) });
if (slotS) {
  const over = work.filter((d) => nominalOf(d) > slotS).map((d) => d.id);
  if (over.length > tied.length) reliefs.push({ name: `joint: every station above the slot (${over.length}) ops at 1/1.5`, cmds: opCmds(over, 1 / 1.5) });
}

console.log("| Relief (one at a time) | Units/shift | Gain | Gain % | Noise (larger seed SD) | Beyond noise | Paired t | Stopped share |");
console.log("|---|---|---|---|---|---|---|---|");
const rows: { name: string; gain: number }[] = [];
for (const r of reliefs) {
  const m = r.model ?? base;
  const ks = seeds.map((s) => run(m, s, r.cmds ?? []).k);
  const u = ks.map((k) => k.throughput.units);
  const gain = mean(u) - mean(baseUnits);
  const noise = Math.max(sd(u), sd(baseUnits));
  const pt = pairedT(u.map((x, i) => x - baseUnits[i]));
  const st = chain ? mean(ks.map((k) => k.transports.find((t) => t.id === chain.id)!.stoppedShare)) : 0;
  rows.push({ name: r.name, gain });
  console.log(`| ${r.name} | ${f(mean(u), 1)} | ${f(gain, 1)} | ${f((100 * gain) / mean(baseUnits), 2)} % | ${f(noise, 2)} | ${gain > noise ? "yes" : "no"} | ${pt.t === null ? (pt.degenerate ?? "n/a") : f(pt.t, 2)} | ${chain ? pct(st) : "-"} |`);
}
const single = rows.filter((r) => !r.name.startsWith("joint"));
const best = single.reduce((a, b) => (b.gain > a.gain ? b : a));
console.log(`\nlargest single relief: ${best.name} (+${f(best.gain, 1)} units per shift)`);
