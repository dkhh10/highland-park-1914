// The per-medium exposure key of the 1914 mode (photo1914.params.json exposure.keyValueByMedium)
// is the inverse of the curve and print stage at the medium's measured near-field median
// (the photographs' values recorded in keyValueByMediumReasoning).
import { describe, expect, it } from "vitest";
import { characteristicCurve, printStage } from "../../world/src/lighting/photo1914ref";
import { photoConstants } from "../../world/src/photo1914.constants";

const measured = { photographicPrint: 0.078, halftonePage: 0.153 } as const;

describe("exposure key per print medium", () => {
  const C = photoConstants();
  for (const m of Object.keys(measured) as (keyof typeof measured)[]) {
    it(`${m}: the key prints the measured near-field median`, () => {
      expect(printStage(characteristicCurve(C.keyValueByMedium[m]), m)).toBeCloseTo(measured[m], 3);
    });
  }
});
