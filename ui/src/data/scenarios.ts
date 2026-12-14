// Scenario registry of the viewer. The scenario and parameter JSON are the same files the scorer
// reads (sim/scenarios, sim/params); the UI never keeps a copy of any value.

import type { ParamTable } from "../../../sim/src/index";

// Slice 2 scenarios live in sim/scenarios/slice2/ (sim_api v0.6); only State B's chassis_B is run by
// the viewer (the John R area, ui/src/area.ts), the slice registry below stays the magneto line's.
const scenarioFiles = import.meta.glob(["../../../sim/scenarios/*.json", "../../../sim/scenarios/slice2/chassis_B.json"], { eager: true, import: "default" }) as Record<string, unknown>;
const paramFiles = import.meta.glob("../../../sim/params/*.json", { eager: true, import: "default" }) as Record<string, ParamTable>;

export interface ScenarioJson {
  id: string;
  line: string;
  state: string;
  unit: string;
  paramTables: string[];
  transport: { id: string; kind: string }[];
  stations: { id: string; ops: string[] }[];
  buffers: { id: string; kind: string; part?: string }[];
  /** kind (sim v0.5): periodic (default), reorder (lot, reorderPoint, deliveryDelay), removal (interval, batch). */
  supply?: { id: string; buffer: string; kind?: "periodic" | "reorder" | "removal"; interval?: { param: string }; batch?: { param: string }; lot?: { param: string }; reorderPoint?: { param: string }; deliveryDelay?: { param: string } }[];
  notes?: string[];
}

const base = (p: string) => p.split("/").pop() ?? p;

export const SCENARIOS: Record<string, ScenarioJson> = {};
for (const [path, json] of Object.entries(scenarioFiles)) {
  const s = json as ScenarioJson;
  SCENARIOS[s.id ?? base(path).replace(/\.json$/, "")] = s;
}

export const PARAM_TABLES: Record<string, ParamTable> = {};
for (const [path, json] of Object.entries(paramFiles)) PARAM_TABLES[base(path)] = json;

/** Slice definitions: which scenario is State A and B, and extra dev scenarios. */
export const SLICES: Record<string, { A: string; B: string; dev: string[] }> = {
  magneto: { A: "magneto_A", B: "magneto_B", dev: ["magneto_B_early"] },
};

export function scenarioFor(slice: string, state: "A" | "B"): string {
  const s = SLICES[slice];
  if (!s) throw new Error(`unknown slice ${slice}`);
  return s[state];
}

export function scenarioInputs(id: string): { scenario: ScenarioJson; params: ParamTable[] } {
  const scenario = SCENARIOS[id];
  if (!scenario) throw new Error(`unknown scenario ${id}`);
  const params = scenario.paramTables.map((f) => {
    const t = PARAM_TABLES[f];
    if (!t) throw new Error(`scenario ${id}: parameter table ${f} not found`);
    return t;
  });
  return { scenario, params };
}
