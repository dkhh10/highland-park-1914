// fe-first-view-5mb: the dressing loads in two parts (envBuild.ts dressingPartOf). The hung part
// (geometry starting 1 m or more above the floor: shafting, belts, pipes, cords over the line) comes
// with the first view; the floor part after it. Every dressing asset is in exactly one part, and the
// split follows the manifest's bounding boxes, not a list.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

const REPO = resolve(__dirname, "..", "..");
vi.mock("virtual:hp-background-layout", () => ({ default: JSON.parse(readFileSync(resolve(REPO, "world", "layout", "background_se.json"), "utf8")), lateUrl: "" }));
const SRC = "../src/";
const E = (await import(/* @vite-ignore */ `${SRC}envBuild`)) as {
  dressingAssetIds: (part?: "all" | "hung" | "floor") => string[];
  dressingPartOf: (id: string) => "hung" | "floor";
  HUNG_MIN_Y_M: number;
};
const manifest = JSON.parse(readFileSync(resolve(REPO, "assets", "manifest.json"), "utf8")) as { assets: { id: string; bbox_m?: { min: number[] } | number[] }[] };
const minY = (id: string) => {
  const b = manifest.assets.find((a) => a.id === id)?.bbox_m;
  return !b ? NaN : Array.isArray(b) ? b[1] : b.min[1];
};

describe("dressing parts", () => {
  it("hung and floor partition the dressing's assets", () => {
    const all = E.dressingAssetIds("all").sort();
    const hung = E.dressingAssetIds("hung");
    const floor = E.dressingAssetIds("floor");
    expect([...hung, ...floor].sort()).toEqual(all);
    expect(hung.filter((id) => floor.includes(id))).toEqual([]);
    expect(hung.length).toBeGreaterThan(0);
    expect(floor.length).toBeGreaterThan(0);
  });

  it("the part follows the manifest bounding box", () => {
    for (const id of E.dressingAssetIds("all")) expect(E.dressingPartOf(id), id).toBe(minY(id) >= E.HUNG_MIN_Y_M ? "hung" : "floor");
  });

  it("the line's overhead drive is hung, floor machines are not", () => {
    expect(E.dressingPartOf("mach.shafting.countershaft")).toBe("hung");
    expect(E.dressingPartOf("mach.bg.lathe")).toBe("floor");
  });
});
