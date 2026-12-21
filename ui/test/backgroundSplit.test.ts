// D171 second part B: the bundled background layout carries no placement of a late asset, no group
// only those use and no entry of a late asset; the late part carries exactly those, and together they
// are the layout file.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { bgLayoutSha, splitBackground } from "../build/background_split_plugin";
import { layoutLines, layoutText } from "../../world/src/lit/layoutDigest";
import { BG_LATE_ASSETS } from "../../world/src/bgLate";

const file = resolve(__dirname, "../../world/layout/background_se.json");
const layout = JSON.parse(readFileSync(file, "utf8"));
const ids = (xs: { id?: string }[]) => xs.map((x) => x.id);

describe("background layout split", () => {
  const { early, late } = splitBackground(layout, BG_LATE_ASSETS);
  it("early holds no late asset, late holds only late assets", () => {
    expect(early.placements.some((p) => BG_LATE_ASSETS.has(p.asset))).toBe(false);
    expect(late.placements.every((p) => BG_LATE_ASSETS.has(p.asset))).toBe(true);
    expect(late.placements.length).toBeGreaterThan(0);
    expect(early.assets.some((a) => BG_LATE_ASSETS.has(a.id))).toBe(false);
  });
  it("together they are the file's placements, groups and assets, in order", () => {
    expect(ids(early.placements)).toEqual(ids(layout.placements.filter((p: { asset: string }) => !BG_LATE_ASSETS.has(p.asset))));
    expect(ids(late.placements)).toEqual(ids(layout.placements.filter((p: { asset: string }) => BG_LATE_ASSETS.has(p.asset))));
    expect(new Set([...ids(early.groups), ...ids(late.groups)])).toEqual(new Set(ids(layout.groups)));
    expect(early.groups.length + late.groups.length).toBe(layout.groups.length);
    expect(early.assets.length + late.assets.length).toBe(layout.assets.length);
  });
  it("every early placement and man finds its group in the early part; every late placement finds it in one of them", () => {
    const eg = new Set(ids(early.groups));
    for (const p of [...early.placements, ...layout.men]) expect(eg.has(p.group), p.group).toBe(true);
    const all = new Set([...eg, ...ids(late.groups)]);
    for (const p of late.placements) expect(all.has(p.group), p.group).toBe(true);
  });
  it("the men and the file's other fields are kept", () => {
    expect(early.men).toEqual(layout.men);
    for (const k of Object.keys(layout)) if (!["placements", "groups", "assets"].includes(k)) expect(early[k], k).toEqual(layout[k]);
  });
  it("light pass 46: bgLayoutSha is the background part of the bake's layout digest, over the whole file", () => {
    const want = createHash("sha256").update(layoutText(layoutLines({}, {}, layout.placements)), "utf8").digest("hex");
    expect(bgLayoutSha(layout)).toBe(want);
    // the early part alone would differ (the late placements are in it)
    expect(bgLayoutSha({ placements: early.placements })).not.toBe(want);
  });
  it("light pass 47 (D206 ruling 1): bgLayoutSha holds only the fields the bake reads (no men, no metadata)", () => {
    const want = bgLayoutSha(layout);
    const copy = () => JSON.parse(JSON.stringify(layout));
    // men: clip only, then every field; placements: metadata only
    const clip = copy();
    clip.men[0].clip = clip.men[0].clip === "idle.stand" ? "work.generic.h35" : "idle.stand";
    expect(bgLayoutSha(clip)).toBe(want);
    const men = copy();
    for (const m of men.men) Object.assign(m, { clip: "idle.stand", body: "b1", rotZ: m.rotZ + 90, at: { ...m.at, X: m.at.X + 1 }, photo: [], confidence: "high" });
    for (const p of men.placements) Object.assign(p, { photo: [], confidence: "high", group: "x", note: "edited", simulated: true });
    expect(bgLayoutSha(men)).toBe(want);
    // a placement moved, turned, re-tagged or given another asset changes it
    const edits: ((p: { at: { X: number }; rotZ: number; state: string; asset: string }) => void)[] = [
      (p) => (p.at.X += 0.01), (p) => (p.rotZ += 1), (p) => (p.state = p.state === "AB" ? "B" : "AB"), (p) => (p.asset = `${p.asset}.x`),
    ];
    for (const e of edits) {
      const c = copy();
      e(c.placements[3]);
      expect(bgLayoutSha(c)).not.toBe(want);
    }
  });
});
