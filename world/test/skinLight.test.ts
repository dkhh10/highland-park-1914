// Crowd r39 (D235 ruling 3): the skin wrap term and the relief cap.
import * as THREE from "three/webgpu";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SKIN_WRAP, SkinWrapLightingModel, wrapDiffuse } from "../src/skinLight";
import { SKIN_VARY, skinVary } from "../src/workerVariant";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("skin wrap lighting (crowd r39)", () => {
  it("is Lambert facing the light and soft past the terminator", () => {
    expect(wrapDiffuse(1)).toBeCloseTo(1, 9);
    expect(wrapDiffuse(0)).toBeCloseTo(SKIN_WRAP / (1 + SKIN_WRAP), 9);
    expect(wrapDiffuse(-SKIN_WRAP)).toBe(0);
    expect(wrapDiffuse(-0.9)).toBe(0);
    // never darker than Lambert on the lit side, and the extra is largest at the terminator
    for (const n of [0, 0.25, 0.5, 0.75]) expect(wrapDiffuse(n)).toBeGreaterThanOrEqual(n - 1e-12);
    expect(wrapDiffuse(0) - 0).toBeGreaterThan(wrapDiffuse(0.75) - 0.75);
  });
  it("the value is a modest wrap (estimate, sources.md)", () => {
    expect(SKIN_WRAP).toBeGreaterThan(0);
    expect(SKIN_WRAP).toBeLessThanOrEqual(0.5);
    const src = readFileSync(resolve(REPO, "docs/sources.md"), "utf8");
    expect(src).toMatch(/crowd-r39\.skinWrap = 0\.25/);
  });
  it("is a physical lighting model (specular and indirect unchanged)", () => {
    expect(new SkinWrapLightingModel(null)).toBeInstanceOf(THREE.PhysicalLightingModel);
  });
  it("only the near crowd material uses it, masked to skin", () => {
    const src = readFileSync(resolve(REPO, "world/src/crowd.ts"), "utf8");
    expect(src.match(/new SkinWrapLightingModel\(/g)?.length).toBe(1);
    expect(src).toMatch(/wrapMask: flag\.mul\(L\.float\(1\)\.sub\(eye\)\)\.mul\(L\.float\(1\)\.sub\(hairMix\)\)/);
  });
});

describe("per-man skin relief cap (crowd r39)", () => {
  it("never exceeds 1.3", () => {
    expect(SKIN_VARY.relief[1]).toBeLessThanOrEqual(1.3);
    for (let i = 0; i < 500; i++) expect(skinVary(`w${i}`).relief).toBeLessThanOrEqual(1.3);
  });
});
