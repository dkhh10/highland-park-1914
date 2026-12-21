// Light cleanse 52 (D224 ruling 3): the second-pass cleanse. Runtime values (haze g and colour,
// print tone) change on the branch; bake-side values (floor aisle, band, stain, strands, brass,
// painted-pipe chips, column paint) wait as a patch in world/lighting/rebake_queue.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import shop from "../lighting/shop_se.json";

const REPO = resolve(fileURLToPath(new URL("../..", import.meta.url)));

describe("haze g and colour (audit L7)", () => {
  const h = shop.haze;
  it("take g from the Mie computation and a neutral colour; the old values are kept", () => {
    expect(h.anisotropy_g).toBe(0.68);
    expect(h.anisotropy_g_withdrawn52).toBe(0.35);
    expect(h.anisotropy_g_src52.range[0]).toBeLessThanOrEqual(h.anisotropy_g);
    expect(h.anisotropy_g_src52.range[1]).toBeGreaterThanOrEqual(h.anisotropy_g);
    expect(h.color_linear).toEqual([1, 1, 1]);
    expect(h.color_linear_withdrawn52).toEqual([0.96, 0.95, 0.92]);
    for (const s of [h.anisotropy_g_src52.reason, h.color_linear_src52.reason]) expect(s).toMatch(/mie_g\.py/);
  });
  it("the Mie script reproduces the recorded mixture g at 550 nm", () => {
    const out = execFileSync("python3", ["-I", join(REPO, "docs/research/cleanse52_scripts/mie_g.py")], { encoding: "utf8" });
    const g550 = Number(/lambda 0\.55 um:.*mix g ([0-9.]+)/.exec(out)![1]);
    expect(Math.abs(g550 - h.anisotropy_g)).toBeLessThan(0.006); // 0.675 recorded as 0.68
  });
});

describe("print tone (audit P7)", () => {
  it("is neutral, with the unsourced warm tint kept as a withdrawn record", () => {
    expect(params.printTone.rgb).toEqual([1, 1, 1]);
    expect(params.printTone.rgb_withdrawn52).toEqual([1.0, 0.985, 0.95]);
  });
});

describe("bake-side second pass waits as a patch (D212)", () => {
  const p = readFileSync(join(REPO, "world/lighting/rebake_queue/light-cleanse52_materials.patch"), "utf8");
  it("carries every queued item with its withdrawn value", () => {
    expect(p).toMatch(/"aisle": \{"wear": 0\.5, "from_m": 0\.6, "to_m": 1\.5, "soft_m": 0\.3, "withdrawn52": \{"wear": 0\.9, "from_m": 1\.0, "to_m": 2\.0\}\}/);
    expect(p).toMatch(/"band": \{"oil": 0\.6, "oil_withdrawn52": 0\.55/);
    expect(p).toMatch(/"near": 0\.5, "strength": 0\.5, "withdrawn52": \{"near": 0\.85, "strength": 0\.8\}/);
    expect(p).toMatch(/"low": 0\.5, "amp": 1\.0, "withdrawn52": \{"low": 0\.45, "amp": 1\.1\}/);
    expect(p).toMatch(/"color": \[0\.951, 0\.901, 0\.69\]/);
    expect(p).toMatch(/"source": "S381"/);
    expect(p).toMatch(/"bareChips": 0, "oilRuns": 0\.5/);
    expect(p).toMatch(/\+    S = "mat\.env\.steel_roof_light"/);
    expect(p).toMatch(/"paint_withdrawn52": "dark \(graphite or black\)"/);
  });
  it("the branch's bake inputs are untouched (pinned pre-bake values; update after the re-bake)", () => {
    const lib = JSON.parse(readFileSync(join(REPO, "world/materials/library.json"), "utf8"));
    const fm = lib.grimeModel.floorMask;
    expect(fm.pattern.aisle.from_m).toBe(1.0);
    expect(fm.pattern.band.oil).toBe(0.55);
    expect(fm.stain.near).toBe(0.85);
    expect(lib.slots.find((s: { id: string }) => s.id === "mat.mach.brass").params.color).toEqual([0.6, 0.47, 0.27]);
    const env = readFileSync(join(REPO, "world/blender/build_env.py"), "utf8");
    expect(/def column\(lod\):[\s\S]{0,600}S = "mat\.env\.steel_dark"/.test(env)).toBe(true);
  });
  it("names S381, which resolves in the sources ledger", () => {
    expect(readFileSync(join(REPO, "docs/sources.md"), "utf8")).toMatch(/^- \*\*S381 Querry/m);
  });
});
