// Runs scenarios headless for the checks. Measurement protocol (D006): one warm-up shift
// (the line starts empty), then one measured shift of the state's sourced length. The time
// axis of the sim is working time, so the warm-up shift plays the role of the WIP the line
// carried over from the previous day. The warm-up length is a scorer method choice, not a
// model input.

import { compileScenario, createSimFromModel, LoadError, type Command, type KpiReport, type Model, type Sim } from "../../sim/src/index";
import { loadScenarioFiles } from "../../sim/node/files";

export type Loaded = { ok: true; model: Model } | { ok: false; errors: string[] };

export function loadModel(id: string, scenarioDir: string, paramDir: string): Loaded {
  const f = loadScenarioFiles(id, scenarioDir, paramDir);
  if (f.scenario === null) return { ok: false, errors: f.fileErrors };
  try {
    const model = compileScenario(f.scenario, f.tables);
    if (f.fileErrors.length > 0) return { ok: false, errors: f.fileErrors };
    return { ok: true, model };
  } catch (e) {
    if (e instanceof LoadError) return { ok: false, errors: [...f.fileErrors, ...e.errors] };
    return { ok: false, errors: [...f.fileErrors, (e as Error).message] };
  }
}

export interface RunResult {
  sim: Sim;
  kpis: KpiReport; // measured shift
}

// The warm-up length lives in sim/src/protocol.ts so the viewer's warm start (D021) reads the
// same parameter without importing the scorer.
export { WARMUP_SHIFTS } from "../../sim/src/protocol";
import { WARMUP_SHIFTS } from "../../sim/src/protocol";

/** Warm-up shift, then one measured shift. Commands are applied at t = 0. */
export function runShift(model: Model, seed: number, commands: Command[] = []): RunResult {
  const sim = createSimFromModel(model, { seed });
  for (const c of commands) sim.apply(c);
  const from = WARMUP_SHIFTS * sim.shiftMs;
  const to = from + sim.shiftMs;
  sim.step(to);
  return { sim, kpis: sim.kpis({ fromMs: from, toMs: to }) };
}

/**
 * Warm-up shift, then `shifts` measured shifts as one window. Used by the Little's-law
 * subtest: over a long window the edge terms (units already in the line when the window
 * opens, units still in it when it closes) shrink to about lead time / window, so the
 * law can be tested on independent quantities (the WIP integral and the per-unit boundary
 * times) without the edge bias of a one-shift window.
 */
export function runShifts(model: Model, seed: number, shifts: number, commands: Command[] = []): RunResult {
  const sim = createSimFromModel(model, { seed });
  for (const c of commands) sim.apply(c);
  const from = WARMUP_SHIFTS * sim.shiftMs;
  const to = from + shifts * sim.shiftMs;
  sim.step(to);
  return { sim, kpis: sim.kpis({ fromMs: from, toMs: to }) };
}
