// Check 3, causal plausibility. Subtests per scenario (scorer.md):
//   bottleneck     each station +50 % op time; the detector must move there iff its utilisation
//                  then exceeds the old bottleneck's (operationalisation in bottleneckSubtest);
//                  plus the causal arm (QA round 04 C7): relieving the named bottleneck must raise
//                  throughput on a line that is not transport-capped (counted as one more
//                  prediction); capped lines are reported separately, not counted
//   little         WIP = throughput x lead time within +-5 %, every seed, over a long window
//                  (LITTLE_SHIFTS measured shifts after the warm-up) so that units straddling
//                  the window edges do not bias the comparison (Phase 2; was one shift)
//   conservation   units, parts and workers ledgers balance, every seed
//   monotonicity   +1 worker at the bottleneck never lowers throughput (every seed, common
//                  random numbers); cutting every parts delivery starves the line; and (v0.4)
//                  predicted what-if arms on stocks: a station stock at capacity 0, longer
//                  reorder lead times, slower removal of finished units (supplySubtest)
//   determinism    same seed -> same stateHash and KPIs in Node, also across snapshot/restore;
//                  browser parity: the same plan in Node and in a real browser Web Worker must
//                  give identical hashes at every checkpoint, KPI report, event stream and
//                  snapshot replay (scorer/lib/browser_parity.ts; asynchronous, so it is run
//                  by `npm run score` before this check and passed in; 0 with a reason when
//                  it was not run or no browser could be launched)
// Pass: every subtest >= 90.

import { createSimFromModel, type Command, type KpiReport, type Model, type Sim } from "../../sim/src/index";
import { listScenarioIds } from "../../sim/node/files";
import { mean } from "../lib/formula";
import { pairedT, type PairedT } from "../lib/paired";
import { loadModel, runShift, runShifts, WARMUP_SHIFTS } from "../lib/runner";
import { inScope, type CheckResult, type ScorerContext } from "../lib/types";

export interface Subtest {
  score: number;
  detail: unknown;
  failures: string[];
}

export const LITTLE_TOL = 0.05;
/** Measured shifts for the Little's-law window: edge bias about lead time / window. */
export const LITTLE_SHIFTS = 10;

// ---------------------------------------------------------------- pure ledger tests
export function conservationLedger(k: KpiReport): { ok: boolean; problems: string[] } {
  const c = k.conservation;
  const problems: string[] = [];
  if (c.unitsCreated !== c.unitsCompleted + c.unitsInProcess) {
    problems.push(`units: created ${c.unitsCreated} != completed ${c.unitsCompleted} + in process ${c.unitsInProcess}`);
  }
  for (const p of c.parts) {
    // sim v0.5: parts sent back when a capacity is lowered are counted (returned), never dropped
    const returned = p.returned;
    if (typeof returned !== "number" || returned < 0) problems.push(`part ${p.part} (${p.buffer}): ledger has no returned count (${JSON.stringify(returned)})`);
    else if (p.arrived !== p.consumed + returned + p.inBuffers) problems.push(`part ${p.part} (${p.buffer}): arrived ${p.arrived} != consumed ${p.consumed} + returned ${returned} + in buffer ${p.inBuffers}`);
    if (p.inBuffers < 0) problems.push(`part ${p.part} (${p.buffer}): negative stock ${p.inBuffers}`);
  }
  const w = c.workers;
  if (w.created !== w.assigned + w.reserve) problems.push(`workers: created ${w.created} != assigned ${w.assigned} + reserve ${w.reserve}`);
  return { ok: problems.length === 0, problems };
}

export function littleRel(k: KpiReport): { L: number; lambdaW: number; rel: number | null } {
  const winMin = (k.windowMs[1] - k.windowMs[0]) / 60000;
  const L = k.wip.mean;
  const lambdaW = k.leadTimeMin.mean === null ? 0 : (k.throughput.units / winMin) * k.leadTimeMin.mean;
  const rel = L > 0 ? Math.abs(L - lambdaW) / L : null;
  return { L, lambdaW, rel };
}

// ---------------------------------------------------------------- subtests
export function littleSubtest(reports: { seed: number; k: KpiReport }[]): Subtest {
  const rows = reports.map(({ seed, k }) => ({ seed, ...littleRel(k) }));
  const ok = rows.filter((r) => r.rel !== null && r.rel <= LITTLE_TOL);
  const failures = rows.filter((r) => !(r.rel !== null && r.rel <= LITTLE_TOL)).map((r) => `seed ${r.seed}: WIP ${r.L.toFixed(3)} vs throughput x lead time ${r.lambdaW.toFixed(3)} (${r.rel === null ? "no WIP" : (100 * r.rel).toFixed(2) + " %"})`);
  return { score: (100 * ok.length) / Math.max(1, rows.length), detail: rows, failures };
}

export function conservationSubtest(reports: { seed: number; k: KpiReport }[]): Subtest {
  const rows = reports.map(({ seed, k }) => ({ seed, ...conservationLedger(k) }));
  const failures = rows.flatMap((r) => r.problems.map((p) => `seed ${r.seed}: ${p}`));
  return { score: (100 * rows.filter((r) => r.ok).length) / Math.max(1, rows.length), detail: rows, failures };
}

function opFactorCommands(model: Model, stationId: string, factor: number): Command[] {
  const st = model.stations.find((s) => s.id === stationId);
  return (st?.ops ?? []).map((opId) => ({ type: "setOpTimeFactor" as const, opId, factor }));
}

/**
 * For every work station s: all its operations x1.5 from t = 0 (seed fixed).
 * Prediction: the bottleneck moves to s iff util(s) in the perturbed run exceeds the reference,
 * where the reference is the old bottleneck's utilisation in the perturbed run; if the old
 * bottleneck is a transport (paced line, no station qualifies), the reference is the highest
 * station utilisation of the baseline run. For s = old bottleneck the detector must stay.
 * Correct iff (detector names s) == (predicted move).
 */
/** A paced line is transport-capped when its mean output reaches this share of the chain's slot rate. */
export const CAP_SHARE = 0.99;
/** Relief of the named bottleneck: its operations at 1 / 1.5 of their time, or the chain 1.5 x faster. */
export const RELIEF = 1.5;

export interface CausalArm {
  named: string | null;
  kind: string;
  relief: string;
  capped: boolean;
  capUnitsPerShift: number | null;
  capTransport: string | null;
  baseUnitsMean: number;
  relievedUnitsMean: number | null;
  /** relieved - base mean units per shift. */
  gain: number | null;
  /** The gain must exceed this: max(seed SD of base units, seed SD of relieved units) (v0.4). */
  noiseThreshold: number;
  sdBase: number;
  sdRelieved: number;
  raised: boolean | null;
  counted: boolean;
  seeds: number[];
  /** v0.5 (QA round 06 N9.7): units per shift per seed, same order as seeds. */
  baseUnits: number[];
  relievedUnits: number[] | null;
  /** relieved - base per seed (common random numbers). */
  diffs: number[] | null;
  /** Paired t over diffs, reported beside the noise rule; information only, the noise rule is the gate. */
  paired: PairedT | null;
}

/** Units per shift a paced chain can carry at most (one unit per pitch slot), or null for other lines. */
export function chainCap(model: Model): { transport: string; units: number } | null {
  const t = model.transports.find((x) => x.kind === "paced_chain" && x.pitchM > 0 && x.speedMps > 0);
  return t ? { transport: t.id, units: ((model.shiftMs / 1000) * t.speedMps) / t.pitchM } : null;
}

/**
 * Causal arm: relieve the bottleneck the detector names (seed = seeds[0]) and compare mean
 * throughput over the seeds (common random numbers). On a line whose mean output is at least
 * CAP_SHARE of the chain's slot rate the transport caps output: reported, not counted.
 */
export function causalArm(model: Model, seeds: number[]): CausalArm {
  const base = seeds.map((seed) => runShift(model, seed).kpis);
  const baseMean = mean(base.map((k) => k.throughput.units));
  const bn = base[0].bottleneck;
  const cap = chainCap(model);
  const capped = cap !== null && baseMean >= CAP_SHARE * cap.units;
  let commands: Command[] | null = null;
  let relief = "nothing to relieve (no named bottleneck)";
  if (bn.kind === "station" && bn.stationId) {
    commands = opFactorCommands(model, bn.stationId, 1 / RELIEF);
    relief = `operations of ${bn.stationId} at 1/${RELIEF} of their time`;
  } else if (bn.kind === "transport" && bn.transportId) {
    const t = model.transports.find((x) => x.id === bn.transportId);
    if (t) {
      commands = [{ type: "setSpeed", transportId: t.id, value: t.speedMps * RELIEF, unit: "m/s" }];
      relief = `${t.id} ${RELIEF} x faster`;
    }
  }
  const relievedUnits = commands ? seeds.map((seed) => runShift(model, seed, commands!).kpis.throughput.units) : null;
  const relievedMean = relievedUnits ? mean(relievedUnits) : null;
  // v0.4 (QA round 05 N4.7): a gain counts only above run-to-run noise, the larger seed-to-seed
  // standard deviation of units per shift of the base and the relieved runs (what two single
  // runs of the same line typically differ by).
  const sdBase = sampleSd(base.map((k) => k.throughput.units));
  const sdRelieved = relievedUnits ? sampleSd(relievedUnits) : 0;
  const noise = Math.max(sdBase, sdRelieved);
  const gain = relievedMean === null ? null : relievedMean - baseMean;
  const raised = gain === null ? null : gain > noise;
  const baseUnits = base.map((k) => k.throughput.units);
  const diffs = relievedUnits ? relievedUnits.map((u, i) => u - baseUnits[i]) : null;
  return {
    named: bn.stationId ?? bn.transportId, kind: bn.kind, relief, capped, capUnitsPerShift: cap?.units ?? null, capTransport: cap?.transport ?? null,
    baseUnitsMean: baseMean, relievedUnitsMean: relievedMean, gain, noiseThreshold: noise, sdBase, sdRelieved, raised, counted: !capped && commands !== null, seeds,
    baseUnits, relievedUnits, diffs, paired: diffs ? pairedT(diffs) : null,
  };
}

/** Sample standard deviation (n - 1); 0 for fewer than two values. */
export function sampleSd(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export function bottleneckSubtest(model: Model, seed: number, armSeeds: number[] = [seed]): Subtest {
  const base = runShift(model, seed).kpis;
  const b0 = base.bottleneck.stationId; // null when the paced chain (or nothing) sets the rate
  const b0IsStation = b0 !== null && base.stations.some((s) => s.id === b0);
  const baseMax = Math.max(...base.stations.map((s) => s.utilisation));
  const rows: unknown[] = [];
  const failures: string[] = [];
  let correct = 0, n = 0;
  for (const st of model.stations) {
    if (st.role !== "work" || st.ops.length === 0) continue;
    const k = runShift(model, seed, opFactorCommands(model, st.id, 1.5)).kpis;
    const us = k.stations.find((x) => x.id === st.id)?.utilisation ?? 0;
    const ref = b0IsStation ? (k.stations.find((x) => x.id === b0)?.utilisation ?? 0) : baseMax;
    const detector = k.bottleneck.stationId;
    const detectorName = detector ?? k.bottleneck.transportId;
    let ok: boolean, predicted: string;
    if (st.id === b0) {
      predicted = `stays at ${b0}`;
      ok = detector === b0;
    } else {
      const move = us > ref;
      predicted = move ? `moves to ${st.id}` : `does not move to ${st.id}`;
      ok = (detector === st.id) === move;
    }
    n++;
    if (ok) correct++;
    else failures.push(`slowing ${st.id}: predicted ${predicted} (util ${us.toFixed(3)} vs ref ${ref.toFixed(3)}), detector says ${detectorName}`);
    rows.push({ station: st.id, utilisation: us, reference: ref, detector: detectorName, predicted, ok, throughput: k.throughput.units });
  }
  const arm = causalArm(model, armSeeds);
  if (arm.counted) {
    n++;
    if (arm.raised) correct++;
    else failures.push(`causal arm: relieving the named bottleneck ${arm.named} (${arm.relief}) did not raise throughput above run-to-run noise: ${arm.baseUnitsMean.toFixed(2)} -> ${arm.relievedUnitsMean?.toFixed(2)} units per shift (gain ${arm.gain?.toFixed(2)}, noise threshold ${arm.noiseThreshold.toFixed(2)} = larger seed SD; mean of seeds ${arm.seeds.join(",")}); the named bottleneck is not what limits the line${arm.paired ? `; paired view (information only): mean per-seed difference ${arm.paired.meanDiff?.toFixed(2)}, ${arm.paired.t === null ? (arm.paired.degenerate ?? "t undefined") : `paired t ${arm.paired.t.toFixed(2)} (df ${arm.paired.df})`}, one-sided p ${arm.paired.pOneSided === null ? "n/a" : arm.paired.pOneSided.toPrecision(2)}` : ""}`);
  }
  return { score: n === 0 ? 0 : (100 * correct) / n, detail: { seed, baselineBottleneck: b0 ?? base.bottleneck.transportId, rows, causalArm: arm }, failures: n === 0 ? ["no work station"] : failures };
}

export function workerMonotonicitySubtest(model: Model, seeds: number[]): Subtest {
  const rows: unknown[] = [];
  const failures: string[] = [];
  let ok = 0;
  for (const seed of seeds) {
    const base = runShift(model, seed).kpis;
    let target = base.bottleneck.stationId;
    if (!base.stations.some((s) => s.id === target)) {
      // paced line: no station bottleneck; use the busiest station
      target = [...base.stations].sort((a, b) => b.utilisation - a.utilisation)[0]?.id ?? null;
    }
    if (target === null) {
      failures.push(`seed ${seed}: no station to add a worker to`);
      continue;
    }
    const st = model.stations.find((s) => s.id === target)!;
    const before = st.workers;
    const plus = runShift(model, seed, [{ type: "setWorkers", stationId: st.id, n: st.workers + 1 }]).kpis;
    const good = plus.throughput.units >= base.throughput.units;
    if (good) ok++;
    else failures.push(`seed ${seed}: +1 worker at ${st.id} lowered throughput ${base.throughput.units} -> ${plus.throughput.units}`);
    rows.push({ seed, station: st.id, workersBefore: before, throughputBefore: base.throughput.units, throughputAfter: plus.throughput.units, ok: good });
  }
  return { score: (100 * ok) / Math.max(1, seeds.length), detail: rows, failures };
}

/** Arms of the supply subtest whose prediction is within this factor of the threshold are reported as borderline, not counted. */
export const SUPPLY_MARGIN = 1.25;
export const SUPPLY_LEAD_FACTOR = 4;
export const REMOVAL_INTERVAL_FACTOR = 10;

export interface SupplyArm {
  arm: string;
  what: string;
  predicted: "lower" | "unchanged" | "borderline";
  basis: string;
  baseUnits: number;
  units: number;
  baseWaitPartMin: number;
  waitPartMin: number;
  heldMin: number | null; // line-exit buffer: minutes the line waited for a place
  counted: boolean;
  ok: boolean | null;
}

/**
 * Supply subtest (v0.4, sim v0.5 stocks): the cut arm (every delivery cut at the start of the
 * measured shift starves the line within two shifts; removals of finished units are not cut, so
 * the line must stop for want of parts, not by blocking) and, where the scenario has them,
 * three what-if arms whose direction is predicted from inputs and the base run, then checked on
 * the measured shift with the same seed (stocks draw no random numbers, so an arm predicted
 * "unchanged" must give exactly the base throughput):
 *   C4d  a station stock's capacity set to 0 at t = 0: its station cannot get the part, so
 *        throughput must fall and wait-for-parts time must rise;
 *   C4e  every reorder lead time x SUPPLY_LEAD_FACTOR: throughput falls iff the base demand
 *        during the new lead time exceeds the reorder point of some stock;
 *   C4e' the removal interval of a line-exit buffer x REMOVAL_INTERVAL_FACTOR: throughput falls
 *        iff the new removal rate is below the base throughput rate.
 * Score = share of counted arms that hold (the cut arm always counts).
 */
export function supplySubtest(model: Model, seed: number): Subtest {
  const deliveries = model.supplies.filter((sp) => sp.kind !== "removal");
  if (deliveries.length === 0) {
    return { score: 0, detail: { seed }, failures: ["scenario declares no finite parts supply: starvation cannot be tested"] };
  }
  const failures: string[] = [];
  // ---- cut arm
  const sim = createSimFromModel(model, { seed });
  const cutAt = WARMUP_SHIFTS * sim.shiftMs;
  sim.step(cutAt);
  for (const sp of deliveries) sim.apply({ type: "setSupply", supplyId: sp.id, batch: 0 });
  const end = cutAt + 2 * sim.shiftMs;
  sim.step(end);
  const lastHour = sim.kpis({ fromMs: end - 3600000, toMs: end });
  const firstHour = sim.kpis({ fromMs: cutAt, toMs: cutAt + 3600000 });
  const starved = lastHour.throughput.units === 0;
  if (!starved) failures.push(`after cutting every delivery, the line still made ${lastHour.throughput.units} units in the last hour of two shifts`);

  // ---- what-if arms
  const base = runShift(model, seed).kpis;
  const ratePerMs = base.throughput.units / (base.windowMs[1] - base.windowMs[0]);
  const arms: SupplyArm[] = [];
  const arm = (name: string, what: string, cmds: Command[], ratio: number | null, basis: string, exitBuf: string | null): void => {
    const k = runShift(model, seed, cmds).kpis;
    const predicted: SupplyArm["predicted"] = ratio === null ? "lower" : ratio > SUPPLY_MARGIN ? "lower" : ratio < 1 / SUPPLY_MARGIN ? "unchanged" : "borderline";
    const held = exitBuf ? k.stocks.find((x) => x.buffer === exitBuf)?.waitMin ?? 0 : null;
    let ok: boolean | null = null;
    if (predicted === "lower") ok = k.throughput.units < base.throughput.units && (exitBuf ? (held as number) > 0 : k.waitPartMin > base.waitPartMin);
    else if (predicted === "unchanged") ok = k.throughput.units === base.throughput.units;
    const row: SupplyArm = { arm: name, what, predicted, basis, baseUnits: base.throughput.units, units: k.throughput.units, baseWaitPartMin: base.waitPartMin, waitPartMin: k.waitPartMin, heldMin: held, counted: predicted !== "borderline", ok };
    arms.push(row);
    if (ok === false) failures.push(`${name} (${what}): predicted ${predicted} (${basis}); throughput ${base.throughput.units} -> ${k.throughput.units}, wait for parts ${base.waitPartMin.toFixed(1)} -> ${k.waitPartMin.toFixed(1)} min${held !== null ? `, held at the exit ${held.toFixed(1)} min` : ""}`);
  };
  const stock = model.buffers.find((b) => b.role === "station_stock");
  if (stock) arm("C4d", `capacity of ${stock.id} set to 0`, [{ type: "setBufferCapacity", bufferId: stock.id, n: 0 }], null, "a station stock that holds nothing starves its station", null);
  const reorders = model.supplies.filter((sp) => sp.kind === "reorder");
  if (reorders.length > 0) {
    const ratio = Math.max(...reorders.map((sp) => (ratePerMs * sp.delayMs * SUPPLY_LEAD_FACTOR) / Math.max(1, sp.reorderPoint)));
    arm("C4e", `every reorder lead time x${SUPPLY_LEAD_FACTOR}`, reorders.map((sp) => ({ type: "setSupply" as const, supplyId: sp.id, deliveryDelayS: (sp.delayMs * SUPPLY_LEAD_FACTOR) / 1000 })), ratio,
      `base demand during the new lead time / reorder point, largest over the stocks = ${ratio.toFixed(2)}`, null);
  }
  for (const sp of model.supplies.filter((x) => x.kind === "removal")) {
    const removalPerMs = sp.batch / (sp.intervalMs * REMOVAL_INTERVAL_FACTOR);
    const ratio = removalPerMs > 0 ? ratePerMs / removalPerMs : Infinity;
    arm("C4e-removal", `removal ${sp.id} every ${(sp.intervalMs * REMOVAL_INTERVAL_FACTOR) / 60000} min`, [{ type: "setSupply", supplyId: sp.id, intervalS: (sp.intervalMs * REMOVAL_INTERVAL_FACTOR) / 1000 }], ratio,
      `base throughput rate / new removal rate = ${ratio.toFixed(2)}`, model.buffers[sp.buf].id);
  }
  const counted = arms.filter((a) => a.counted);
  const good = (starved ? 1 : 0) + counted.filter((a) => a.ok).length;
  return {
    score: (100 * good) / (1 + counted.length),
    detail: { seed, unitsFirstHourAfterCut: firstHour.throughput.units, unitsLastHour: lastHour.throughput.units, arms },
    failures,
  };
}

/** Same seed twice, and once with snapshot/restore into a fresh sim mid-run: hashes and KPIs must agree. */
export function determinismSubtest(factory: (seed: number) => Sim, seed: number): Subtest {
  const a = factory(seed);
  const until = 2 * a.shiftMs;
  a.step(until);
  const b = factory(seed);
  b.step(until);
  const c1 = factory(seed);
  c1.step(Math.floor(until / 3));
  const snap = c1.snapshot();
  const c2 = factory(seed);
  c2.restore(snap);
  c2.step(until);
  const win = { fromMs: a.shiftMs, toMs: until };
  const ka = JSON.stringify(a.kpis(win)), kb = JSON.stringify(b.kpis(win)), kc = JSON.stringify(c2.kpis(win));
  const ha = a.stateHash(), hb = b.stateHash(), hc = c2.stateHash();
  const failures: string[] = [];
  if (ha !== hb) failures.push(`same seed ${seed}, two runs: stateHash ${ha} != ${hb}`);
  if (ha !== hc) failures.push(`seed ${seed}: run with snapshot/restore at ${Math.floor(until / 3)} ms ends at hash ${hc}, uninterrupted run ${ha}`);
  if (ka !== kb || ka !== kc) failures.push(`seed ${seed}: KPI reports differ between identical runs`);
  return { score: failures.length === 0 ? 100 : 0, detail: { seed, hashes: [ha, hb, hc] }, failures };
}

// ---------------------------------------------------------------- check
const SUBTESTS = ["bottleneck", "little", "conservation", "monotonicity_worker", "monotonicity_supply", "determinism_node", "determinism_browser"] as const;

/** Browser-parity results per scenario id, from scorer/lib/browser_parity.ts. */
export type BrowserParityResults = { info: unknown; perScenario: Record<string, Subtest>; webkit?: unknown };

export function check3(ctx: ScorerContext, parity?: BrowserParityResults): CheckResult {
  const ids = listScenarioIds(ctx.scenarioDir).filter((id) => inScope(ctx, id));
  const perScenario: Record<string, Record<string, Subtest>> = {};
  const failures: string[] = [];
  const notRun: Subtest = { score: 0, detail: null, failures: ["browser parity not run in this invocation (it needs a browser; `npm run score` runs it)"] };
  const browserOf = (id: string): Subtest => parity?.perScenario[id] ?? (parity ? { score: 0, detail: null, failures: [`browser parity has no result for ${id}`] } : notRun);
  for (const id of ids) {
    const browser = browserOf(id);
    const loaded = loadModel(id, ctx.scenarioDir, ctx.paramDir);
    if (!loaded.ok) {
      const no: Subtest = { score: 0, detail: { errors: loaded.errors }, failures: [`${id} does not load`] };
      perScenario[id] = Object.fromEntries(SUBTESTS.map((s) => [s, s === "determinism_browser" ? browser : no]));
      failures.push(`${id}: does not load, every subtest scores 0`);
      continue;
    }
    const model = loaded.model;
    const reports = ctx.seeds.map((seed) => ({ seed, k: runShift(model, seed).kpis }));
    const longReports = ctx.seeds.map((seed) => ({ seed, k: runShifts(model, seed, LITTLE_SHIFTS).kpis }));
    const sub: Record<string, Subtest> = {
      bottleneck: bottleneckSubtest(model, ctx.seeds[0], ctx.seeds),
      little: littleSubtest(longReports),
      conservation: conservationSubtest(reports),
      monotonicity_worker: workerMonotonicitySubtest(model, ctx.seeds),
      monotonicity_supply: supplySubtest(model, ctx.seeds[0]),
      determinism_node: determinismSubtest((seed) => createSimFromModel(model, { seed }), ctx.seeds[0]),
      determinism_browser: browser,
    };
    perScenario[id] = sub;
    for (const [name, st] of Object.entries(sub)) for (const f of st.failures) failures.push(`${id} ${name}: ${f}`);
  }
  if (ids.length === 0) failures.push("no scenario files in scope");
  const subScores: Record<string, number> = {};
  for (const s of SUBTESTS) subScores[s] = ids.length === 0 ? 0 : mean(ids.map((id) => perScenario[id][s].score));
  const minPerScenario = ids.length === 0 ? 0 : Math.min(...ids.flatMap((id) => SUBTESTS.map((s) => perScenario[id][s].score)));
  const score = mean(Object.values(subScores));
  return {
    check: 3,
    name: "Causal plausibility",
    score,
    pass: ids.length > 0 && minPerScenario >= 90,
    status: "scored",
    failures: [...new Set(failures)],
    details: { scenarios: ids, subScores, browser: parity ? parity.info : null, webkit: parity?.webkit ? { ...(parity.webkit as object), perScenario: undefined } : null, perScenario: Object.fromEntries(ids.map((id) => [id, Object.fromEntries(SUBTESTS.map((s) => [s, { score: perScenario[id][s].score, detail: perScenario[id][s].detail }]))])) },
  };
}
