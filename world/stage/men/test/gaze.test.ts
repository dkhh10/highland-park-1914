import { describe, expect, it } from "vitest";
import type { ClipName } from "../clipdata";
import { faceOf } from "../face";
import { glance } from "../gaze";

const me = { id: "w1", x: 0, y: 0, z: 0, heading: 0 }, pal = { id: "w2", x: 1.2, y: 0, z: 1.6 }, car = { x: -2.5, z: 2 };
describe("where a man looks", () => {
  it("glances up from his work now and then, never for long, and sees something that is there", () => {
    for (const n of [3, 38, 66, 131]) {
      let up = 0, run = 0, longest = 0, times = 0; const dt = 0.05;
      for (let t = 0; t < 300; t += dt) { const g = glance(n, t, me, [me, pal], [car], { x: 0, z: -3 }); if (g) { if (!run) times++; run += dt; up += dt; longest = Math.max(longest, run); expect([pal.x, car.x]).toContain(g[0]); } else run = 0; }
      expect(times).toBeGreaterThan(12); expect(times).toBeLessThan(45); expect(longest).toBeLessThan(1.8); expect(up / 300).toBeLessThan(0.2);
    }
  });
  it("never looks up towards the visitor", () => {
    const eye = { x: 2.4, z: 3.2 }; for (let t = 0; t < 300; t += 0.05) { const g = glance(7, t, me, [me, pal], [], eye); expect(g).toBeNull(); }
  });
  it("drops the eyes where they would meet the visitor's, and blinks when he looks somewhere else", () => {
    const f = new Float32Array(8), clip = "stand_rest" as ClipName; let least = 9, shut = 0;
    for (let t = 0; t < 60; t += 0.02) { faceOf(11, t, clip, f, { eye: 0, dip: 0, to: 0, far: 1.5, since: 9 }); if (Math.abs(f[1] * 0.35) < 0.12) least = Math.min(least, f[2]); }
    expect(least).toBeGreaterThan(0.5);
    for (let s = 0; s < 0.4; s += 0.02) shut = Math.max(shut, faceOf(11, 1, clip, f, { eye: 0.4, dip: 0, to: 3, far: 9, since: s })[0]);
    expect(shut).toBeGreaterThan(0.6);
  });
});
