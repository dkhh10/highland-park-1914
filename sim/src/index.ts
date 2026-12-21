// Public entry point of the simulation core. Runs unchanged in Node and in a Web Worker:
// nothing under sim/src uses a Node-only or DOM-only API (checked by sim/tsconfig.json and
// sim/test/lint.test.ts).

import { compileScenario } from "./load/scenario";
import { createSimFromModel, type SimOptions } from "./model/sim";
import type { ParamTable } from "./load/params";
import type { Sim } from "./types";
import { compileNet, isNetScenario } from "./net/model";
import { createNetSim } from "./net/sim";

/**
 * Scenarios of schema "netscenario/0.1" (slice 3, sim/src/net) run on the network model; every
 * other scenario runs on the line engine exactly as before (the branch reads only `schema`).
 */
export function createSim(scenario: unknown, params: ParamTable[], opts: SimOptions): Sim {
  if (isNetScenario(scenario)) return createNetSim(compileNet(scenario, params), opts);
  return createSimFromModel(compileScenario(scenario, params), opts);
}

export { compileNet, isNetScenario, NET_SCHEMA, NET_WARMUP_SHIFTS, NET_WINDOW_MS, type NetModel } from "./net/model";
export { createNetSim, netKpis, NETSTATE_SCHEMA, type NetKpiReport } from "./net/sim";

export { compileScenario, collectParamRefs, collectOpRefs, LoadError } from "./load/scenario";
export { createSimFromModel, type SimOptions } from "./model/sim";
export { indexTables } from "./load/params";
export { hashValue } from "./engine/hash";
export { fnv1a } from "./engine/prng";
export type { ParamTable, ParamEntry, OperationEntry, IndexedParam } from "./load/params";
export type { Model } from "./model/types";
export type {
  Sim, SimEvent, Command, KpiReport, StationKpi, TransportKpi, Snapshot,
  Layout, ViewState, UnitView, UnitPlace, WorkerView, WorkerViewState, StationView, TransportView, BufferView, OpView,
  WorkerStateEvent, CommandAppliedEvent, SegmentView, AddSegmentCommand, NewPosition, SegmentStateEvent,
  FloorLayout, FloorView,
} from "./types";
export { NOT_IMPLEMENTED_COMMANDS } from "./types";
export { toSI, unitInfo } from "./load/units";
export { SLICE2_KINDS } from "./model/slice2";
export { WARMUP_SHIFTS, warmupMs } from "./protocol";
