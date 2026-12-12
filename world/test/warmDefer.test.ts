// Warm-up node build cap (world/src/warmDefer.ts) against a stand-in for the three r187 renderer
// internals it relies on: which draws are let through (and so built in the real frame) and which
// are skipped, the forced build on a busy machine, and that nothing is capped without an owner,
// with a scene override material, or when the node state is built or cached.

import { describe, expect, it } from "vitest";
import { BUILD_BEFORE_MS, FORCE_AFTER_FRAMES, WarmBuildBudget } from "../src/warmDefer";

function fakeRenderer() {
  const data = new Map<object, { nodeBuilderState?: unknown }>();
  const ros = new Map<string, { key: string; drawRange: unknown; group: unknown }>();
  const log: string[] = [];
  const r = {
    _currentRenderContext: "ctx",
    _renderObjectDirect(object: { name: string }, material: { name: string }) {
      log.push(`draw ${object.name}`);
      const ro = r._objects.get(object, material);
      r._nodes.get(ro).nodeBuilderState = {}; // the real draw builds the state
      r._nodes.nodeBuilderCache.set(ro.key, true);
    },
    _objects: {
      get: (object: { name: string }, material: { name: string }) => {
        const k = `${object.name}|${material.name}`;
        if (!ros.has(k)) ros.set(k, { key: k, drawRange: null, group: null });
        return ros.get(k)!;
      },
    },
    _nodes: {
      nodeBuilderCache: new Map<unknown, unknown>(),
      get: (ro: object) => {
        if (!data.has(ro)) data.set(ro, {});
        return data.get(ro)!;
      },
      getForRenderCacheKey: (ro: { key: string }) => ro.key,
    },
  };
  return { r, log, draw: (o: unknown, m: unknown, scene: unknown) => (r as unknown as { _renderObjectDirect: (...x: unknown[]) => void })._renderObjectDirect(o, m, scene, {}, {}, null, {}, undefined) };
}

const obj = (name: string) => ({ name, geometry: { drawRange: {} } });
const scene = { overrideMaterial: null as unknown };

describe("warm-up node build cap", () => {
  it("lets a build through in a young frame and skips it in an old one", () => {
    const { r, log, draw } = fakeRenderer();
    const b = new WarmBuildBudget(r as never);
    expect(b.install()).toBe(true);
    const a = obj("a");
    const c = obj("c");
    b.owner.set(a as never, a as never);
    b.owner.set(c as never, c as never);
    const now = performance.now();
    b.beginFrame(now); // young
    draw(a, { name: "m1" }, scene);
    b.beginFrame(now - BUILD_BEFORE_MS - 5); // old frame
    draw(c, { name: "m2" }, scene);
    expect(log).toEqual(["draw a"]);
    expect([...b.skipped]).toEqual([c]);
    expect(b.stats).toMatchObject({ built: 1, skipped: 1, forced: 0 });
    // built or cached: drawn whatever the frame's age
    draw(a, { name: "m1" }, scene);
    expect(log).toEqual(["draw a", "draw a"]);
  });

  it("forces one build after FORCE_AFTER_FRAMES warm-up frames without one", () => {
    const { r, log, draw } = fakeRenderer();
    const b = new WarmBuildBudget(r as never);
    b.install();
    const c = obj("c");
    for (let f = 0; f < FORCE_AFTER_FRAMES; f++) {
      b.owner.set(c as never, c as never);
      b.beginFrame(performance.now() - 100);
      draw(c, { name: "m" }, scene);
      b.endWarmFrame();
      b.skipped.clear();
      b.owner.clear();
    }
    expect(log).toEqual([]);
    b.owner.set(c as never, c as never);
    b.beginFrame(performance.now() - 100);
    draw(c, { name: "m" }, scene);
    expect(log).toEqual(["draw c"]);
    expect(b.stats.forced).toBe(1);
  });

  it("never caps without an owner or with a scene override material", () => {
    const { r, log, draw } = fakeRenderer();
    const b = new WarmBuildBudget(r as never);
    b.install();
    const a = obj("a");
    b.beginFrame(performance.now() - 100);
    draw(a, { name: "m" }, scene); // no owner
    b.owner.set(a as never, a as never);
    draw(a, { name: "shadow" }, { overrideMaterial: {} });
    expect(log).toEqual(["draw a", "draw a"]);
    expect(b.skipped.size).toBe(0);
  });

  it("refuses to install without the renderer internals", () => {
    expect(new WarmBuildBudget({} as never).install()).toBe(false);
  });
});
