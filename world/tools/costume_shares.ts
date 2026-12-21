// Crowd r38 (D217): realised costume mix against the census (world/crowd/costume_mix.json), 20,000 synthetic ids per
// plant state and department (world/src/costumeShares.ts).
//   npx tsx world/tools/costume_shares.ts [--n 20000] [--json]
import { readFileSync } from "node:fs";
import { censusTargets, measureCostume } from "../src/costumeShares";
import type { VariantTables } from "../src/workerVariant";

const V = JSON.parse(readFileSync("assets/char/char.worker.variants.json", "utf8")) as VariantTables;
const MIX = JSON.parse(readFileSync("world/crowd/costume_mix.json", "utf8"));
const ni = process.argv.indexOf("--n");
const N = ni > 0 ? Number(process.argv[ni + 1]) : 20000;
const rows: { state: string; dept: string; group: string; key: string; got: number; want: number }[] = [];
for (const state of ["B", "A"]) {
  for (const dept of [undefined, "benches", "machineShop", "chassisLine"]) {
    const m = measureCostume(V, state, dept, N);
    const tg = censusTargets(MIX, dept);
    for (const [g, want] of Object.entries(tg)) for (const [k, w] of Object.entries(want)) rows.push({ state, dept: dept ?? "all", group: g, key: k, got: m.shares[g]?.[k] ?? 0, want: w });
  }
}
if (process.argv.includes("--json")) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
console.log(`costume mix, ${N} ids per (state, department); target = census (State A uses State B's, estimate; A's knitted caps 0, boater left out)`);
console.log("state dept        group             key              got    target  diff");
for (const r of rows) console.log(`${r.state.padEnd(5)} ${r.dept.padEnd(11)} ${r.group.padEnd(17)} ${r.key.padEnd(16)} ${r.got.toFixed(3)}  ${r.want.toFixed(3)}  ${(r.got - r.want >= 0 ? "+" : "") + (r.got - r.want).toFixed(3)}`);
