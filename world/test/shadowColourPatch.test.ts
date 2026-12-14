// Shadow-pass colour patch (world/src/shadowColourPatch.ts, fe-first-draws): the colour node of the
// shadow pass is dropped only where it cannot change the depth written, and the depth and position
// nodes are passed through as three computed them.
import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { patchShadowColour, shadowColourIsInert, shadowColourStats } from "../src/shadowColourPatch";

function fakeRenderer(type: number = THREE.PCFShadowMap, transmitted = false) {
  const entries = new Map<unknown, { colorNode: unknown; depthNode: unknown; positionNode: unknown }>();
  return {
    shadowMap: { type, transmitted },
    _getShadowNodes(m: unknown) {
      let e = entries.get(m);
      if (!e) entries.set(m, (e = { colorNode: { isNode: true, tag: "colour" }, depthNode: "depth", positionNode: "pos" }));
      return e;
    },
  };
}

describe("shadow colour patch", () => {
  it("judges which materials have an inert shadow colour", () => {
    expect(shadowColourIsInert({})).toBe(true);
    expect(shadowColourIsInert({ alphaTest: 0.5 })).toBe(false);
    expect(shadowColourIsInert({ transparent: true })).toBe(false);
    expect(shadowColourIsInert({ alphaMap: {} })).toBe(false);
    expect(shadowColourIsInert({ castShadowNode: { isNode: true } })).toBe(false);
    expect(shadowColourIsInert({ maskNode: { isNode: true } })).toBe(false);
    expect(shadowColourIsInert({ maskShadowNode: { isNode: true } })).toBe(false);
  });

  it("drops the colour node of an opaque caster, keeps depth and position, and reuses the copy", () => {
    const r = fakeRenderer();
    expect(patchShadowColour(r as unknown as THREE.WebGPURenderer)).toBe(true);
    const m = { alphaTest: 0 };
    const a = r._getShadowNodes(m);
    expect(a.colorNode).toBeNull();
    expect(a.depthNode).toBe("depth");
    expect(a.positionNode).toBe("pos");
    expect(r._getShadowNodes(m)).toBe(a); // same object each draw (no garbage per draw)
    expect(shadowColourStats.dropped).toBeGreaterThan(0);
  });

  it("keeps the colour node where it can matter", () => {
    const r = fakeRenderer();
    patchShadowColour(r as unknown as THREE.WebGPURenderer);
    expect(r._getShadowNodes({ alphaTest: 0.5 }).colorNode).not.toBeNull();
    expect(r._getShadowNodes({ transparent: true }).colorNode).not.toBeNull();
    const vsm = fakeRenderer(THREE.VSMShadowMap);
    patchShadowColour(vsm as unknown as THREE.WebGPURenderer);
    expect(vsm._getShadowNodes({}).colorNode).not.toBeNull();
    const tr = fakeRenderer(THREE.PCFShadowMap, true);
    patchShadowColour(tr as unknown as THREE.WebGPURenderer);
    expect(tr._getShadowNodes({}).colorNode).not.toBeNull();
  });

  it("returns false when three's internals are missing", () => {
    expect(patchShadowColour({ shadowMap: {} } as unknown as THREE.WebGPURenderer)).toBe(false);
  });
});
