// Crowd r13: which pieces and regions take the cloth atlas (normal + tone) on the near men.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { atlasKinds } from "../src/garmentKinds";

const VAR = JSON.parse(readFileSync(resolve(__dirname, "../../assets/char/char.worker.variants.json"), "utf8")) as {
  pieces: string[];
  regions: string[];
  outfits: { id: string; pieces: string[]; shirt: string }[];
};

describe("cloth atlas binding", () => {
  const k = atlasKinds(VAR.pieces, VAR.regions);
  it("covers every garment the outfits wear except braces, and never bare skin, hair or eyes", () => {
    for (const o of VAR.outfits)
      for (const p of o.pieces) {
        const i = VAR.pieces.indexOf(p);
        expect(i, p).toBeGreaterThanOrEqual(0);
        expect(k.piece[i], p).toBe(p === "braces" ? 0 : 1);
      }
    for (const r of ["skin_head", "skin_hands", "hair", "eyes", "neck"]) {
      const i = VAR.regions.indexOf(r);
      if (i >= 0) expect(k.region[i], r).toBe(0);
    }
    for (const r of ["torso_upper", "trousers", "apron"]) {
      const i = VAR.regions.indexOf(r);
      if (i >= 0) expect(k.region[i], r).toBe(1);
    }
  });
  it("puts braces on every shirt-sleeved outfit without waistcoat, jacket or overalls", () => {
    for (const o of VAR.outfits) {
      const covered = o.pieces.some((p) => p === "waistcoat" || p === "jacket" || p === "overalls");
      expect(o.pieces.includes("braces"), o.id).toBe(!covered);
    }
  });
});
