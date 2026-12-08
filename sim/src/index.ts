// Public entry point of the simulation core. Runs unchanged in Node and in a Web Worker:
// nothing under sim/src uses a Node-only or DOM-only API (checked by sim/tsconfig.json and
// sim/test/lint.test.ts).

import { compileScenario } from "./load/scenario";
import { createSimFromModel } from "./model/sim";
import type { ParamTable } from "./load/params";
import type { Sim } from "./types";

export function createSim(scenario: unknown, params: ParamTable[], opts: { seed: number }): Sim {
  return createSimFromModel(compileScenario(scenario, params), opts);
}

export { compileScenario, collectParamRefs, collectOpRefs, LoadError } from "./load/scenario";
export { createSimFromModel } from "./model/sim";
export { indexTables } from "./load/params";
export type { ParamTable, ParamEntry, OperationEntry, IndexedParam } from "./load/params";
export type { Model } from "./model/types";
export type { Sim, SimEvent, Command, KpiReport, StationKpi, Snapshot } from "./types";
export { NOT_IMPLEMENTED_COMMANDS } from "./types";
export { toSI, unitInfo } from "./load/units";
export { SLICE2_KINDS } from "./model/slice2";
