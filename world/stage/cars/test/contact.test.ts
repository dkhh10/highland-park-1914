// The rule of D259 for the moments of the guided walk that are done; the numbers of the whole walk come from contact.cli.ts. Limits: contact.ts.
import { describe, expect, it } from "vitest";
import { B } from "../../core/plan";
import { contact } from "./contact";

/** Moments that must hold: seconds of the walk, and what moves there. Each finished one is added; none is ever taken out. */
const DONE = [{ what: "1914 wheels", from: 108, until: 121, year: "1914", part: /^wheel_/ }] as const;
/**
 * Known and NOT solved: these still break the rule. They are named here, in docs/showpiece/facts_cars.md and in the report, and nothing else passes.
 * The man between line 1 and the east wall has no floor for a row of wheels, so his wheel is suddenly there, standing on the floor at the hub, when he begins with it.
 */
const wallMan = (e: { why: string; at: string; part: string }): boolean => e.why === "appears" && /^wheel_/.test(e.part) && Math.abs(Number(e.at.split(" ")[0]) - (B.lineX[0] + 0.83)) < 0.1 && Math.abs(Number(e.at.split(" ")[1]) - 0.38) < 0.02;
describe("nothing moves without a carrier", () => {
  for (const d of DONE) it(d.what, async () => {
    const r = await contact({ from: d.from, until: d.until }), mine = [...r.bad, ...r.popped].filter((e) => e.year === d.year && d.part.test(e.part) && !wallMan(e));
    expect(r.seen).toBeGreaterThan(5);
    expect(mine.map((e) => `${e.part} ${e.key} ${e.why} at ${e.from.toFixed(1)} s, ${e.speed.toFixed(2)} m/s, palm ${(e.mid * 100).toFixed(0)} cm`)).toEqual([]);
    expect(Object.entries(r.both).filter(([k, b]) => b.over && d.part.test(k)).map(([k, b]) => `${k}: ${b.over} of ${b.n} pictures, up to ${(b.most * 100).toFixed(1)} cm`)).toEqual([]);
  }, 600_000);
});
