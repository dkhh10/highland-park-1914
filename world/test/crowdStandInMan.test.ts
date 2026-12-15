// fe-held-standins (D133 ruling 1): the stand-in man drawn for line men whose body has not arrived
// (world/src/crowdStandIn.ts standInManGeometry). Built in code from the body files' region and
// piece tables; checked here for the conventions the crowd's look nodes read.
import { describe, expect, it } from "vitest";
import { standInManGeometry, STANDIN_STATURE_M } from "../src/crowdStandIn";
import animCat from "../../assets/char/char.worker.anim.json";
import variants from "../../assets/char/char.worker.variants.json";

describe("stand-in man", () => {
  const g = standInManGeometry(animCat.regions, variants.pieces, 16);
  it("has position, normal, uv (region, AO) and uv1 (wear, piece), Uint16 index", () => {
    expect(Object.keys(g.attributes).sort()).toEqual(["normal", "position", "uv", "uv1"]);
    expect(g.index?.array).toBeInstanceOf(Uint16Array);
    expect(g.getAttribute("position").count).toBeLessThan(65536);
  });
  it("uses only known regions and pieces, wear 1, AO in (0, 1]", () => {
    const uv = g.getAttribute("uv");
    const uv1 = g.getAttribute("uv1");
    const regions = new Set<string>();
    for (let i = 0; i < uv.count; i++) {
      const r = Math.floor(uv.getX(i) * 16);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(animCat.regions.length);
      regions.add(animCat.regions[r]);
      expect(uv.getY(i)).toBeGreaterThan(0);
      expect(uv.getY(i)).toBeLessThanOrEqual(1);
      expect(uv1.getX(i)).toBe(1);
      expect(variants.pieces[uv1.getY(i)]).toBeDefined();
    }
    for (const r of ["skin_head", "skin_hands", "torso_upper", "trousers", "boots", "cap"]) expect(regions.has(r)).toBe(true);
  });
  it("stands on the floor, below the modelled stature, facing +Z (hands in front)", () => {
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(b.max.y).toBeGreaterThan(1.3);
    expect(b.max.y).toBeLessThanOrEqual(STANDIN_STATURE_M + 0.05);
    expect(b.max.z).toBeGreaterThan(0.4);
  });
});
