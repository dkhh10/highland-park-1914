import { describe, expect, it } from "vitest";
import { floorLinePlan } from "../src/lit/floorLine";

const S = ["A", "B"] as const;
describe("floor-line atlas plan (light pass 35e)", () => {
  it("first view: only the active state's low file, nothing bound until it arrives", () => {
    const p = floorLinePlan({ state: "B", states: S, have: {}, want: "low", lowOnly: false, bakedOnly: false });
    expect(p.bind).toBeNull();
    expect(p.fetch).toEqual([{ state: "B", stage: "low" }]);
  });
  it("low arrived: bound; no second request while the full set is not yet due", () => {
    const p = floorLinePlan({ state: "B", states: S, have: { B: { low: "ready" } }, want: "low", lowOnly: false, bakedOnly: false });
    expect(p.bind).toBe("low");
    expect(p.fetch).toEqual([]);
  });
  it("full set due: the active state's full file and the other state's low file", () => {
    const p = floorLinePlan({ state: "B", states: S, have: { B: { low: "ready" } }, want: "full", lowOnly: false, bakedOnly: false });
    expect(p.bind).toBe("low");
    expect(p.fetch).toEqual([{ state: "B", stage: "full" }, { state: "A", stage: "low" }]);
  });
  it("full arrived: full bound", () => {
    const p = floorLinePlan({ state: "B", states: S, have: { B: { low: "ready", full: "ready" }, A: { low: "requested" } }, want: "full", lowOnly: false, bakedOnly: false });
    expect(p.bind).toBe("full");
    expect(p.fetch).toEqual([]);
  });
  it("state switch to A: its low (prefetched) bound at once, its full requested; B's atlas is not bound", () => {
    const p = floorLinePlan({ state: "A", states: S, have: { B: { low: "ready", full: "ready" }, A: { low: "ready" } }, want: "full", lowOnly: false, bakedOnly: false });
    expect(p.bind).toBe("low");
    expect(p.fetch).toEqual([{ state: "A", stage: "full" }]);
  });
  it("switch before anything of A arrived: nothing bound (floor atlas alone), A's low requested", () => {
    const p = floorLinePlan({ state: "A", states: S, have: { B: { low: "ready" } }, want: "low", lowOnly: false, bakedOnly: false });
    expect(p.bind).toBeNull();
    expect(p.fetch).toEqual([{ state: "A", stage: "low" }]);
  });
  it("low tier: never the full file", () => {
    const p = floorLinePlan({ state: "B", states: S, have: { B: { low: "ready" } }, want: "full", lowOnly: true, bakedOnly: false });
    expect(p.fetch).toEqual([{ state: "A", stage: "low" }]);
  });
  it("baked-preview configuration: nothing bound (the Blender reference draws the floor atlas alone)", () => {
    const p = floorLinePlan({ state: "B", states: S, have: { B: { low: "ready", full: "ready" } }, want: "full", lowOnly: false, bakedOnly: true });
    expect(p.bind).toBeNull();
  });
  it("a state without a floor-line atlas: nothing requested for it", () => {
    const p = floorLinePlan({ state: "C", states: S, have: {}, want: "low", lowOnly: false, bakedOnly: false });
    expect(p).toEqual({ bind: null, fetch: [] });
  });
});
