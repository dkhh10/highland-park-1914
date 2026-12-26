// Clothes that suit the work: read from the packed crowd and the real choreography.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { StageFrame } from "../../contract";
import { run } from "../../core/test/helpers";
import { castOf } from "../cast";
import { wardrobeOf } from "../index";
import { numberOf } from "../timing";
const b = readFileSync(resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin")), h = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()), w = wardrobeOf({ parts: h.parts } as never);
describe("clothes", () => {
  it.each([["1913", 400, 40], ["1914", 400, 15]] as const)("gives no apron to the men of %s who take the big parts in their arms", (year, seconds, least) => {
    const men = new Set<string>(); run(year, seconds, (f: StageFrame) => { for (const m of f.men) if (m.handling && !/^(driver|car)$/.test(m.handling.part)) men.add(m.id); }, { dtMs: 400, viewMs: 400 });
    expect(men.size).toBeGreaterThan(least); expect(w.outfits.some((o) => o.apron)).toBe(true); for (const id of men) expect(w.outfits[castOf(numberOf(id), w, year).outfit].apron, id).toBeFalsy();
  }, 240_000);
  it("gives no apron to the men who drive the cars off", () => { for (const n of [82, 146, 210]) expect(w.outfits[castOf(n, w, "1914").outfit].apron).toBeFalsy(); });
});
