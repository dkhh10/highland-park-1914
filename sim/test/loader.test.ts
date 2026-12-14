import { describe, expect, it } from "vitest";
import { compileScenario, LoadError, toSI } from "../src/index";
import { fixtureFiles, rawFixtureTable } from "./helpers";

function loadErrors(scn: unknown, tables = [rawFixtureTable()]): string[] {
  try {
    compileScenario(scn, tables);
  } catch (e) {
    if (e instanceof LoadError) return e.errors;
    throw e;
  }
  return [];
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe("unit conversion to SI", () => {
  it("converts the source units", () => {
    expect(toSI(44, "in/min", "speed")).toBeCloseTo((44 * 0.0254) / 60, 12);
    expect(toSI(5, "ft/min", "speed")).toBeCloseTo((5 * 0.3048) / 60, 12);
    expect(toSI(600, "ft", "length")).toBeCloseTo(182.88, 9);
    expect(toSI(35, "in", "length")).toBeCloseTo(0.889, 9);
    expect(toSI(9, "h", "time")).toBe(32400);
    expect(toSI(13, "min", "time")).toBe(780);
    expect(toSI(20, "s", "time")).toBe(20);
    expect(toSI(35, "lb", "mass")).toBeCloseTo(15.8757, 4);
    expect(toSI(29, "men", "count")).toBe(29);
  });
  it("rejects a wrong dimension and unknown units", () => {
    expect(() => toSI(9, "h", "length")).toThrow(/time, expected a length/);
    expect(() => toSI(1, "furlong", "length")).toThrow(/unknown unit/);
  });
});

describe("scenario loader", () => {
  it("shift.startClock: optional time-of-day parameter, reported by layout(); never a default", () => {
    const f = fixtureFiles("synthetic_slide");
    expect(compileScenario(f.scenario, f.tables).shiftStartClockMs).toBeNull();
    const scn = clone(f.scenario) as { shift: Record<string, unknown> };
    scn.shift.startClock = { param: "synthetic.both.shift.start_clock" };
    expect(compileScenario(scn, f.tables).shiftStartClockMs).toBe(7 * 3_600_000);
    scn.shift.startClock = { param: "synthetic.both.shift.hours" }; // 8 h: a valid time of day
    expect(compileScenario(scn, f.tables).shiftStartClockMs).toBe(8 * 3_600_000);
    scn.shift.startClock = { param: "synthetic.both.chain.length" }; // a length
    expect(loadErrors(scn, f.tables).join(" ")).toMatch(/shift.startClock.*expected a time/);
    scn.shift.startClock = 7;
    expect(loadErrors(scn, f.tables).join(" ")).toMatch(/numeric literal|shift.startClock/);
  });
  it("loads every synthetic fixture", () => {
    for (const id of ["synthetic_bench", "synthetic_slide", "synthetic_chain_stop", "synthetic_chain_passon", "synthetic_chain_follow", "synthetic_unlimited"]) {
      const f = fixtureFiles(id);
      expect(() => compileScenario(f.scenario, f.tables)).not.toThrow();
    }
  });

  it("converts parameter values to SI in the compiled model", () => {
    const f = fixtureFiles("synthetic_chain_stop");
    const m = compileScenario(f.scenario, f.tables);
    expect(m.shiftMs).toBe(8 * 3600 * 1000);
    expect(m.transports[0].speedMps).toBeCloseTo((30 * 0.0254) / 60, 12);
    expect(m.transports[0].pitchM).toBeCloseTo(24 * 0.0254, 12);
    expect(m.transports[0].lengthM).toBeCloseTo(20 * 0.3048, 12);
    expect(m.ops["synthetic.op2"].baseS).toBe(30);
    expect(m.paramRefs).toContain("synthetic.both.chain.speed");
  });

  it("rejects numeric literals, naming the path", () => {
    const f = fixtureFiles("synthetic_slide");
    const s = clone(f.scenario) as any;
    s.stations[0].workers = 3;
    const errs = loadErrors(s);
    expect(errs.some((e) => e.includes("numeric literal at $.stations[0].workers"))).toBe(true);
  });

  it("names a gap parameter used by a scenario", () => {
    const f = fixtureFiles("synthetic_slide");
    const s = clone(f.scenario) as any;
    s.shift.hours = { param: "synthetic.both.gap_example" };
    s.stations[0].ops = ["synthetic.op_gap"];
    const errs = loadErrors(s);
    expect(errs.some((e) => e.includes('"synthetic.both.gap_example" is kind "gap"'))).toBe(true);
    expect(errs.some((e) => e.includes('"synthetic.op_gap.time_s" is kind "gap"'))).toBe(true);
  });

  it("names unknown ids, and reports repeated bad ids once with a count", () => {
    const f = fixtureFiles("synthetic_slide");
    const s = clone(f.scenario) as any;
    for (const st of s.stations) st.workers = { param: "synthetic.both.nope" };
    const errs = loadErrors(s);
    const hit = errs.filter((e) => e.includes('unknown parameter id "synthetic.both.nope"'));
    expect(hit.length).toBe(1);
    expect(hit[0]).toContain("[referenced in 3 places]");
  });

  it("has no defaults: a missing quantity is an error", () => {
    const f = fixtureFiles("synthetic_chain_stop");
    const s = clone(f.scenario) as any;
    delete s.workerPerformance;
    delete s.transport[0].pitch;
    const errs = loadErrors(s);
    expect(errs.some((e) => e.startsWith("workerPerformance"))).toBe(true);
    expect(errs.some((e) => e.startsWith("transport[0].pitch"))).toBe(true);
  });

  it("rejects a wrong unit dimension for a slot", () => {
    const f = fixtureFiles("synthetic_chain_stop");
    const s = clone(f.scenario) as any;
    s.transport[0].speed = { param: "synthetic.both.chain.pitch" };
    expect(loadErrors(s).some((e) => e.includes('unit "in" is a length, expected a speed'))).toBe(true);
  });

  it("rejects a slice-2 kind still designed but not implemented (carrier transport), and a pending policy", () => {
    const f = fixtureFiles("synthetic_chain_stop");
    const s = clone(f.scenario) as any;
    s.transport[0].incompletePolicy = "pending";
    expect(loadErrors(s).some((e) => e.includes('"pending": a decision is needed'))).toBe(true);
    // stationary_gang is implemented since sim v0.6 (slice 2); the carrier transport kind is not
    s.transport[0].kind = "carrier";
    expect(loadErrors(s).some((e) => e.includes("designed but not implemented"))).toBe(true);
  });

  it("checks that work zones fit on the line and pass_on has a repair station", () => {
    const f = fixtureFiles("synthetic_chain_stop");
    const s = clone(f.scenario) as any;
    s.stations[2].position.at = { param: "synthetic.both.chain.length" };
    s.transport[0].incompletePolicy = { kind: "pass_on" };
    const errs = loadErrors(s);
    expect(errs.some((e) => e.includes("beyond the line length"))).toBe(true);
    expect(errs.some((e) => e.includes("pass_on needs a station"))).toBe(true);
  });

  it("lists all problems in one error", () => {
    const f = fixtureFiles("synthetic_slide");
    const s = clone(f.scenario) as any;
    s.unit = 7;
    s.stations[1].workers = { param: "x.y" };
    s.buffers[0].capacity = { param: "synthetic.both.gap_example" };
    expect(loadErrors(s).length).toBeGreaterThanOrEqual(3);
  });
});
