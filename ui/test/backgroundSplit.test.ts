// D171 second part B: the bundled background layout carries no placement of a late asset; the late
// file carries exactly those, and together they are the layout file.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { splitBackground } from "../build/background_split_plugin";
import { BG_LATE_ASSETS } from "../../world/src/bgLate";

const file = resolve(__dirname, "../../world/layout/background_se.json");
const layout = JSON.parse(readFileSync(file, "utf8"));

describe("background layout split", () => {
  const { early, late } = splitBackground(layout, BG_LATE_ASSETS);
  it("early holds no late asset, late holds only late assets", () => {
    expect(early.placements.some((p) => BG_LATE_ASSETS.has(p.asset))).toBe(false);
    expect(late.every((p) => BG_LATE_ASSETS.has(p.asset))).toBe(true);
    expect(late.length).toBeGreaterThan(0);
  });
  it("together they are the file's placements, in order", () => {
    const ids = (ps: { id?: string }[]) => ps.map((p) => p.id);
    expect(early.placements.length + late.length).toBe(layout.placements.length);
    const merged = new Set([...ids(early.placements), ...ids(late)]);
    expect(merged.size).toBe(layout.placements.length);
    expect(ids(early.placements)).toEqual(ids(layout.placements.filter((p: { asset: string }) => !BG_LATE_ASSETS.has(p.asset))));
  });
  it("everything else in the file is kept", () => {
    expect(early.men).toEqual(layout.men);
    expect(early.groups).toEqual(layout.groups);
    expect(early.assets).toEqual(layout.assets);
  });
});
