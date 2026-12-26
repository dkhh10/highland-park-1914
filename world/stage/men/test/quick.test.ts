// Nobody near moves faster than a person can: hips up and down, as drawn.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLIPS } from "../clipdata";
import { FILE, module_, quickest } from "./quick";

/**
 * Hips up and down (m/s). A man who lets himself fall from standing into a deep crouch (0.45 m) reaches 3 m/s at the very end, one who goes down
 * under control stays near 1; a quick stand-up from a chair peaks at about 1 as well. 1.3 leaves room for the frame step (estimate).
 */
const MOST = 1.3;
describe.skipIf(!existsSync(FILE))("as fast as a person", async () => {
  const men = await module_();
  it("holds the last picture of a movement done once, and does not go over into its first", () => {
    for (const [name, b] of men.crowd.bodies) for (const [clip, c] of Object.entries(b.h.clips)) {
      if (!(CLIPS as Record<string, { phases?: unknown }>)[clip]?.phases) continue; expect(c.once, clip).toBe(true);
      const outfit = men.crowd.parts.findIndex((p) => p.kind === "outfit" && p.body === name); men.crowd.begin();
      const slot = men.crowd.put(name, outfit, { x: 0, y: 0, z: 0, heading: 0, scale: 1 } as never, [{ clip, phase: 0.999, w: 1 }], null, [], true), st = men.crowd.h.bones * 12, o = slot * men.crowd.stride * 4, last = (c.at + c.frames - 1) * st;
      let off = 0; for (let j = 0; j < st; j++) off = Math.max(off, Math.abs(men.crowd.data[o + j] - b.rows[last + j])); expect(off, `${name} ${clip}`).toBeLessThan(1e-4);
    }
  });
  it("lets the drivers of 1914 get on, sit down and stay down", async () => {
    const seen = new Set<string>(), l = await quickest("1914", 200, (p) => { const d = p.op === "stage.drive" && (!!p.handling || p.action === "rest"); if (d) seen.add(p.id); return d || !!p.handling; }, { men, from: 150 });
    expect(seen.size).toBeGreaterThan(1); expect(l.filter((q) => q.what === "height" && q.rate > MOST).slice(0, 5)).toEqual([]);
  }, 120_000);
  // F73: crew.ts gives them 0.36 s to go down for the axle, the frame and the motor; the clip takes 0.81 s for it. Stays red-marked until the time or the movement is changed.
  it.fails("lets the crews of 1913 go down at the pace of men who lift", async () => {
    const l = await quickest("1913", 60, (p) => !!p.handling, { men }); expect(l.filter((q) => q.what === "height" && q.rate > MOST).slice(0, 5)).toEqual([]);
  }, 120_000);
});
