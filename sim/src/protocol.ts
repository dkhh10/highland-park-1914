// Measurement protocol constants shared by every consumer of the simulation (D006, D021).
// Read-only export: nothing in the model reads these; they say how a run is started and
// where its measured window begins.
//
// Warm-up: a run starts from an empty line (every scenario's initial state), and one shift of
// the scenario's own length is run before anything is measured. The scorer discards that shift
// (scorer/lib/runner.ts) and the viewer opens on the line as it stands at its end (D021), so
// both start from the same state: same scenario, same seed, same simulation code. A method
// choice, not a model input, and no KPI target value.

/** Shifts run from the empty line before the measured window (D006 b). */
export const WARMUP_SHIFTS = 1;

/** Warm-up length in simulated ms for a scenario whose shift lasts `shiftMs` (Sim.shiftMs, Layout.shiftMs). */
export function warmupMs(shiftMs: number): number {
  return WARMUP_SHIFTS * shiftMs;
}
