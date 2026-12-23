import { describe, expect, it } from "vitest";
import { compileScenario } from "../../../../sim/src/index";
import { inputs } from "../simhost";

// D010 (d), D013 F5, D253: nothing that was fitted on the magneto line may run the chassis lines
describe.each(["1913", "1914"] as const)("worker values in the viewer, %s", (year) => {
  const { scenario, params } = inputs(year);
  it("loads no fitted value", () => {
    const fitted = params.flatMap((t) => [...(t.params ?? []), ...(t.operations ?? []).flatMap((o) => [o.time_s, o.workers])]).filter((p) => p && (p.kind === "fitted" || /^CAL-/.test(p.source ?? "")));
    expect(fitted).toEqual([]);
  });
  it("runs the set of record", () => {
    expect(compileScenario(scenario, params).perf).toEqual({ pace: 1.0, spread: 0.49, allowance: 0.083 });
  });
});
