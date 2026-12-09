/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import stagger from "../layout/crowd_stagger.json";
import { CLIPS, hashVariant, variantClip } from "../src/crowd";

describe("posture variants (D015, crowd_stagger.json, char.worker.anim.json clipVariants)", () => {
  it("hash rule is stable and spreads over v0..v2", () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < 600; i++) {
      const v = hashVariant(`w${i}`);
      expect(hashVariant(`w${i}`)).toBe(v);
      n[v] = (n[v] ?? 0) + 1;
    }
    expect(Object.keys(n).sort()).toEqual(["v0", "v1", "v2"]);
    for (const k of Object.keys(n)) expect(n[k]).toBeGreaterThan(120);
  });

  it("every stagger pattern entry resolves to a clip every body has", () => {
    for (const b of Object.keys(CLIPS.bodies)) {
      for (const line of Object.values((stagger as { lines: Record<string, { pattern: string[] }> }).lines)) {
        for (const v of line.pattern) {
          const c = variantClip(b, "fasten.brace.bolt.h35", v);
          expect(CLIPS.clips[c]).toBeTruthy();
          expect(CLIPS.bodies[b].bones.clips[c]).toBeTruthy();
        }
      }
    }
  });

  it("a clip with no variants plays itself", () => {
    expect(variantClip("b1", "walk.loop", "v2")).toBe("walk.loop");
  });
});
