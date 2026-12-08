// Test helpers: load the SYNTHETIC fixtures (sim/test/fixtures). Never used by npm run score.

import { join } from "node:path";
import { loadScenarioFiles, readJson } from "../node/files";
import { compileScenario, createSimFromModel, type Model, type ParamTable, type Sim } from "../src/index";

export const FIXTURES = join(__dirname, "fixtures");
export const FIXTURE_SCENARIOS = join(FIXTURES, "scenarios");
export const FIXTURE_IDS = ["synthetic_bench", "synthetic_slide", "synthetic_chain_stop", "synthetic_chain_passon", "synthetic_chain_follow", "synthetic_unlimited"];

export function fixtureFiles(id: string): { scenario: Record<string, unknown>; tables: ParamTable[] } {
  const f = loadScenarioFiles(id, FIXTURE_SCENARIOS, FIXTURES);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return { scenario: f.scenario as Record<string, unknown>, tables: f.tables };
}

export function fixtureModel(id: string): Model {
  const f = fixtureFiles(id);
  return compileScenario(f.scenario, f.tables);
}

export function fixtureSim(id: string, seed = 1): Sim {
  return createSimFromModel(fixtureModel(id), { seed });
}

export function rawFixtureTable(): ParamTable {
  const t = readJson(join(FIXTURES, "synthetic_params.json")) as ParamTable;
  t.file = "synthetic_params.json";
  return t;
}

/** Warm-up shift then one measured shift. */
export function shiftKpis(sim: Sim) {
  sim.step(2 * sim.shiftMs);
  return sim.kpis({ fromMs: sim.shiftMs, toMs: 2 * sim.shiftMs });
}
