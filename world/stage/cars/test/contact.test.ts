// The rule of D259 for the moments of the guided walk that are done; the numbers of the whole walk come from contact.cli.ts. Limits: contact.ts.
import { describe, expect, it } from "vitest";
import { contact } from "./contact";

/** Moments that must hold: seconds of the walk, and what moves there. Each finished one is added; none is ever taken out. */
const DONE = [{ what: "1914 wheels", from: 74, until: 92, year: "1914", part: /^wheel_/ }] as const;
describe("nothing moves without a carrier", () => {
  for (const d of DONE) it(d.what, async () => {
    const r = await contact({ from: d.from, until: d.until }), mine = [...r.bad, ...r.popped].filter((e) => e.year === d.year && d.part.test(e.part));
    expect(r.seen).toBeGreaterThan(5);
    expect(mine.map((e) => `${e.part} ${e.key} ${e.why} at ${e.from.toFixed(1)} s, ${e.speed.toFixed(2)} m/s, palm ${(e.mid * 100).toFixed(0)} cm`)).toEqual([]);
    expect(Object.entries(r.both).filter(([, b]) => b.over).map(([k, b]) => `${k}: ${b.over} of ${b.n} pictures, up to ${(b.most * 100).toFixed(1)} cm`)).toEqual([]);
  }, 600_000);
});
