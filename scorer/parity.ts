// npm run parity [-- --scope slice1|slice2|all] [--fixtures]
// Runs only the browser-parity subtest of check 3 (Node vs a real browser Web Worker) and
// prints the comparison. Writes nothing: it is a diagnostic, not a scored round. --fixtures
// runs it on the synthetic test fixtures instead of sim/scenarios.

import { join } from "node:path";
import { REPO_ROOT, listScenarioIds } from "../sim/node/files";
import { browserParity } from "./lib/browser_parity";
import { inScope, type ScorerContext } from "./lib/types";
import { defaultContext } from "./run";

async function main(argv: string[]): Promise<void> {
  const i = argv.indexOf("--scope");
  const scope = (i >= 0 ? argv[i + 1] : "all") as ScorerContext["scope"];
  const ctx = defaultContext(REPO_ROOT, scope);
  const fixtures = argv.includes("--fixtures");
  const scenarioDir = fixtures ? join(REPO_ROOT, "sim", "test", "fixtures", "scenarios") : ctx.scenarioDir;
  const paramDir = fixtures ? join(REPO_ROOT, "sim", "test", "fixtures") : ctx.paramDir;
  const ids = listScenarioIds(scenarioDir).filter((id) => fixtures || inScope(ctx, id));
  const t0 = performance.now();
  const r = await browserParity(ids, scenarioDir, paramDir, ctx.seeds[0]);
  console.log(`Browser: ${r.info.launched ? `${r.info.how} ${r.info.version}` : `NOT launched: ${r.info.how}`}`);
  if (r.info.userAgent) console.log(`User agent: ${r.info.userAgent}`);
  console.log(`WebKit: ${r.webkit?.available ? `${r.webkit.how} ${r.webkit.version} (${r.webkit.userAgent})` : r.webkit?.how ?? "not tried"}`);
  for (const id of ids) {
    const s = r.perScenario[id];
    const d = s.detail as {
      checkpoints?: { t: number; node: string; browser: string | null; equal: boolean }[];
      events?: { count: number; digest: string };
      eventsBrowser?: { count: number; digest: string };
      kpisEqual?: boolean;
      replayEqual?: boolean;
    };
    console.log(`\n${id}: score ${s.score}`);
    for (const c of d.checkpoints ?? []) console.log(`  t=${c.t} ms  node ${c.node}  browser ${c.browser}  ${c.equal ? "equal" : "DIFFERENT"}`);
    const w = (d as { webkit?: { score: number; detail: { checkpoints?: { equal: boolean }[]; eventsEqual?: boolean; kpisEqual?: boolean; replayEqual?: boolean } } }).webkit;
    if (w) console.log(`  webkit: score ${w.score}; checkpoints equal ${(w.detail.checkpoints ?? []).filter((c) => c.equal).length} of ${(w.detail.checkpoints ?? []).length}; KPI report equal ${w.detail.kpisEqual}; events equal ${w.detail.eventsEqual}; replay equal ${w.detail.replayEqual}`);
    if (d.events) console.log(`  events: node ${d.events.count} (${d.events.digest}), browser ${d.eventsBrowser?.count} (${d.eventsBrowser?.digest})`);
    if (d.kpisEqual !== undefined) console.log(`  final KPI report equal: ${d.kpisEqual}; snapshot/restore replay equal: ${d.replayEqual}`);
    for (const f of s.failures) console.log(`  FAIL: ${f}`);
  }
  console.log(`\n(${((performance.now() - t0) / 1000).toFixed(1)} s; nothing written)`);
}

main(process.argv.slice(2)).catch((e) => {
  console.error(e);
  process.exit(1);
});
