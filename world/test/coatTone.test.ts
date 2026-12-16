import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COAT_TONE_MAX, coatRegions, coatTone, decodeWorker, type VariantTables } from "../src/workerVariant";

const V = JSON.parse(readFileSync(resolve(__dirname, "../../assets/char/char.worker.variants.json"), "utf8")) as VariantTables;

describe("crowd r29 coat tone", () => {
  it("is deterministic per id and inside [1/max, max]", () => {
    const ids = Array.from({ length: 400 }, (_, i) => `w${i}`);
    for (const id of ids) {
      const t = coatTone(id);
      expect(coatTone(id)).toBe(t);
      expect(t).toBeGreaterThanOrEqual(1 / COAT_TONE_MAX - 1e-12);
      expect(t).toBeLessThanOrEqual(COAT_TONE_MAX + 1e-12);
    }
    // spread over the range, not stuck at one end
    const ts = ids.map(coatTone);
    expect(Math.min(...ts)).toBeLessThan(0.85);
    expect(Math.max(...ts)).toBeGreaterThan(1.17);
  });
  it("applies to jacket outfits only, on the regions decodeWorker gives the jacket colour", () => {
    let jackets = 0;
    for (let i = 0; i < 300; i++) {
      const l = decodeWorker(`w${i}`, V, "A");
      const r = coatRegions(l, V.outfits);
      const o = V.outfits.find((x) => x.id === l.outfit)!;
      if (o.shirt !== "jacket") expect(r).toEqual([]);
      else {
        jackets++;
        for (const n of r) expect(l.colours[n]).toBe(l.colours.torso_upper);
      }
    }
    expect(jackets).toBeGreaterThan(0);
  });
});
