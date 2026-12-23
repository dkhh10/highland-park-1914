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
  it("gives no apron to the men who squat with a wheel", () => {
    const men = new Set<string>(); run("1914", 130, (f: StageFrame) => { for (const m of f.men) if (/^wheel/.test(m.handling?.part ?? "")) men.add(m.id); }, { dtMs: 200, viewMs: 200 });
    expect(men.size).toBeGreaterThan(3); expect(w.outfits.some((o) => o.apron)).toBe(true); for (const id of men) expect(w.outfits[castOf(numberOf(id), w).outfit].apron, id).toBeFalsy();
  }, 120_000);
});
