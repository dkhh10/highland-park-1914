// npx tsx tools/sim_probe/whatif_shift.ts [--seeds 1,2,...]
//
// Headless demonstration for check 5's what-ifs C4c (line speed), C4d (buffer size) and C4e
// (parts delivery) on magneto_B (not scored, reads no target). Each what-if is applied exactly as
// scorer/ui/check_ui.ts applies it (same scenario, t0, command and, for C4e, the same drain
// set-up from scorer/lib/flow_noise.ts WHATIF), then the run with and without the change is
// continued from the same snapshot (common random numbers) and compared:
//   - after 2 simulated minutes (what check 5 looks at),
//   - over the rest of the shift from t0 (one shift of the state's length from t = 0),
//   - over the next full shift (the check-1 measured shift).
// Reported per horizon: units completed, WIP mean, chain stopped share, worker-minutes waiting
// for parts, units held at a full exit; mean over seeds and the per-seed differences.

import { createSimFromModel, type Command, type KpiReport, type Model, type Sim } from "../../sim/src/index";
import { loadModel } from "../../scorer/lib/runner";
import { WHATIF } from "../../scorer/lib/flow_noise";
import { REPO_ROOT } from "../../sim/node/files";
import { join } from "node:path";

const args = process.argv.slice(2);
const si = args.indexOf("--seeds");
const seeds = (si >= 0 ? args[si + 1] : "1,2,3,4,5,6,7,8,9,10").split(",").map(Number);
const loaded = loadModel(WHATIF.scenarioId, join(REPO_ROOT, "sim", "scenarios"), join(REPO_ROOT, "sim", "params"));
if (!loaded.ok) throw new Error(loaded.errors.join("; "));
const model: Model = loaded.model;
const chain = model.transports.find((t) => t.kind === "paced_chain")!;
const IN_PER_MIN = 0.0254 / 60;
const T0_C4C = 30 * 60000; // check_ui.ts T0 for C4a to C4c and C4f

const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
const sd = (xs: number[]) => (xs.length < 2 ? 0 : Math.sqrt(xs.reduce((a, x) => a + (x - mean(xs)) ** 2, 0) / (xs.length - 1)));
const f = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "n/a");

interface Fig { units: number; wip: number; stopped: number; waitPartMin: number; exitWaitMin: number }
const fig = (k: KpiReport): Fig => ({
  units: k.throughput.units,
  wip: k.wip.mean,
  stopped: k.transports.find((t) => t.id === chain.id)?.stoppedShare ?? 0,
  waitPartMin: k.waitPartMin,
  exitWaitMin: k.stocks.filter((s) => s.role === "line_exit").reduce((a, s) => a + s.waitMin, 0),
});

type Setup = (sim: Sim) => Command; // runs the set-up, returns the change to apply at sim.now
const cases: { id: string; what: string; setup: Setup }[] = [
  {
    id: "C4c", what: `${chain.id} set to 60 in/min at t0 = 30 min (from ${f(chain.speedMps / IN_PER_MIN, 0)})`,
    setup: (sim) => {
      sim.step(T0_C4C);
      return { type: "setSpeed", transportId: chain.id, value: 60, unit: "in/min" };
    },
  },
  {
    id: "C4d", what: `${WHATIF.C4d.bufferId} capacity ${WHATIF.C4d.n} at t0 = ${WHATIF.t0Ms / 60000} min`,
    setup: (sim) => {
      sim.step(WHATIF.t0Ms);
      return { type: "setBufferCapacity", bufferId: WHATIF.C4d.bufferId, n: WHATIF.C4d.n };
    },
  },
  {
    id: "C4e", what: `${WHATIF.C4e.supplyId} delivery delay ${WHATIF.C4e.deliveryDelayS} s once the tray is nearly empty (reorder point ${WHATIF.C4e.setupReorderPoint} from ${WHATIF.t0Ms / 60000} min)`,
    setup: (sim) => {
      const e = WHATIF.C4e;
      sim.step(WHATIF.t0Ms);
      sim.apply({ type: "setSupply", supplyId: e.supplyId, reorderPoint: e.setupReorderPoint });
      const level = () => (sim.kpis().stocks ?? []).find((s) => s.buffer === e.tray)?.level ?? -1;
      for (let i = 0; i < e.coarse.max && level() > e.coarse.above; i++) sim.step(sim.now + e.coarse.stepMs);
      for (let i = 0; i < e.fine.max && level() > e.fine.above; i++) sim.step(sim.now + e.fine.stepMs);
      return { type: "setSupply", supplyId: e.supplyId, deliveryDelayS: e.deliveryDelayS };
    },
  },
];

for (const c of cases) {
  const rows: { seed: number; t0: number; h: Record<string, [Fig, Fig]> }[] = [];
  for (const seed of seeds) {
    const sim = createSimFromModel(model, { seed });
    const change = c.setup(sim);
    const t0 = sim.now;
    const shift = sim.shiftMs;
    const ends = { "2 min": t0 + WHATIF.spanMs, "rest of shift 1": Math.max(shift, t0 + WHATIF.spanMs), "shift 2 (full)": 2 * shift };
    const snap = sim.snapshot();
    const measure = (apply: boolean): Record<string, Fig> => {
      sim.restore(snap);
      if (apply) sim.apply(change);
      const out: Record<string, Fig> = {};
      sim.step(ends["2 min"]);
      out["2 min"] = fig(sim.kpis({ fromMs: t0, toMs: ends["2 min"] }));
      sim.step(ends["rest of shift 1"]);
      out["rest of shift 1"] = fig(sim.kpis({ fromMs: t0, toMs: ends["rest of shift 1"] }));
      sim.step(ends["shift 2 (full)"]);
      out["shift 2 (full)"] = fig(sim.kpis({ fromMs: shift, toMs: 2 * shift }));
      return out;
    };
    const b = measure(false), a = measure(true);
    rows.push({ seed, t0, h: Object.fromEntries(Object.keys(b).map((k) => [k, [b[k], a[k]]])) });
  }
  console.log(`## ${c.id}: ${c.what}`);
  console.log(`seeds ${seeds.join(",")}; t0 per seed (min): ${rows.map((r) => f(r.t0 / 60000, 1)).join(", ")}\n`);
  console.log("| Horizon | Units before | Units after | Mean diff | Per-seed diff | Seed SD of base units | WIP before / after | Chain stopped before / after | Wait for parts min before / after | Held at full exit min before / after |");
  console.log("|---|---|---|---|---|---|---|---|---|---|");
  for (const hz of Object.keys(rows[0].h)) {
    const B = rows.map((r) => r.h[hz][0]), A = rows.map((r) => r.h[hz][1]);
    const d = rows.map((r) => r.h[hz][1].units - r.h[hz][0].units);
    console.log(`| ${hz} | ${f(mean(B.map((x) => x.units)), 1)} | ${f(mean(A.map((x) => x.units)), 1)} | ${f(mean(d), 1)} | ${d.join(", ")} | ${f(sd(B.map((x) => x.units)), 2)} | ${f(mean(B.map((x) => x.wip)))} / ${f(mean(A.map((x) => x.wip)))} | ${f(100 * mean(B.map((x) => x.stopped)), 1)} % / ${f(100 * mean(A.map((x) => x.stopped)), 1)} % | ${f(mean(B.map((x) => x.waitPartMin)), 1)} / ${f(mean(A.map((x) => x.waitPartMin)), 1)} | ${f(mean(B.map((x) => x.exitWaitMin)), 1)} / ${f(mean(A.map((x) => x.exitWaitMin)), 1)} |`);
  }
  console.log("");
}
