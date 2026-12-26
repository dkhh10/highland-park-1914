// The check of what goes through what, and of what moves without a hand (clash.test.ts, contact.test.ts), over the path and the clock of the ride. Limits are those of the guided walk.
import { expect, it } from "vitest";
import { rideLooks } from "../../core/test/ridden";
import { clash, counts, type Clash } from "./clash";
import { contact, type Event } from "./contact";

const row = (e: Clash): string => `${e.year} ${e.from.toFixed(1)} to ${e.to.toFixed(1)} s, ${e.kind}: ${e.a}${e.limbs ? ` (${Object.entries(e.limbs).sort((a, b) => b[1] - a[1]).map(([l, d]) => `${l} ${(d * 100).toFixed(0)} cm`).join(", ")})` : ""} | ${e.b}, ${e.nearest.toFixed(1)} m away`;
it("nobody and nothing near the lens of the ride goes through anything", async () => {
  const r = await clash({ play: rideLooks });
  for (const y of ["1913", "1914"] as const) expect.soft(r.rows.filter((e) => e.year === y && counts(e)).map(row), y).toEqual([]);
}, 1_200_000);
it("on the ride nothing moves without a hand, and nothing comes out of nothing", async () => {
  const r = await contact({ play: rideLooks }), say = (e: Event): string => `${e.year} ${e.part} ${e.key} ${e.from.toFixed(1)} to ${e.to.toFixed(1)} s, ${e.way.toFixed(2)} m, ${e.nearest.toFixed(1)} m away`;
  expect.soft(r.bad.filter((e) => e.view).map(say)).toEqual([]);
  expect.soft(r.popped.filter((e) => e.view && !e.behind && !e.fingers).map(say)).toEqual([]);
}, 1_200_000);
