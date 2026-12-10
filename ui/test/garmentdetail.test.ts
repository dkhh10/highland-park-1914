// Which garment pieces and regions take which weave (world/src/garmentDetail.ts), against the
// crowd builder's own piece and region lists.
import { describe, expect, it } from "vitest";
import variants from "../../assets/char/char.worker.variants.json";
import { detailKinds, PIECE_DETAIL } from "../../world/src/garmentDetail";

describe("garment detail binding", () => {
  const k = detailKinds(variants.pieces, variants.regions);
  const kindOf = (p: string) => k.piece[variants.pieces.indexOf(p)];
  it("names only pieces the crowd builder ships", () => {
    for (const p of Object.keys(PIECE_DETAIL)) expect(variants.pieces).toContain(p);
  });
  it("woven on coats, shirts and cloth caps; canvas on aprons and overalls; none on the knitted cap, bowler and body", () => {
    expect(kindOf("jacket")).toBe(1);
    expect(kindOf("cap_flat")).toBe(1);
    expect(kindOf("apron_long")).toBe(2);
    expect(kindOf("overalls")).toBe(2);
    expect(kindOf("cap_knit")).toBe(0);
    expect(kindOf("hat_bowler")).toBe(0);
    expect(kindOf("body")).toBe(0);
  });
  it("skin, hair and boots regions are bare", () => {
    for (const r of ["skin_head", "skin_hands", "forearm_lower", "hair", "boots"]) expect(k.region[variants.regions.indexOf(r)]).toBe(0);
    expect(k.region[variants.regions.indexOf("trousers")]).toBe(1);
  });
});
