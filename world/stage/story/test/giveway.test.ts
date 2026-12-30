import { describe, expect, it } from "vitest";
import type { ManPose } from "../../contract";
import { GiveWay } from "../giveway";
const man = (x: number, z: number, more = {}): ManPose => ({ id: "w1", x, z, y: 0, heading: 0, action: "walk", reach: "waist", op: null, progress: -1, speed: 1.4, target: null, carrying: null, ...more });
/** He walks past the visitor's place, whose distance from his way is `beside`. */
const pass = (beside: number, me: boolean, more = {}) => { const a = new GiveWay(), dt = 1 / 60; let near = 9, quick = 0, was: { x: number; z: number } | null = null, end = 0; for (let t = 0; t < 6; t += dt) { const z = -4 + 1.4 * t, q = a.step([man(0, z, more)], me ? { x: beside, z: 0 } : null, dt)[0]; near = Math.min(near, Math.hypot(q.x - beside, q.z)); if (was) quick = Math.max(quick, Math.hypot(q.x - was.x, q.z - was.z) / dt); was = q; end = Math.abs(q.x); } return { near, quick, end }; };
describe("men and the visitor who walks by himself in the story", () => {
  it.each([0, 0.1, 0.3, -0.4])("a man whose way leads past him at %s m goes round him, at a walk, and back to his way", (b) => { const p = pass(b, true); expect(p.near).toBeGreaterThan(0.6); expect(p.quick).toBeLessThan(2.2); expect(p.end).toBeLessThan(0.01); });
  it("nobody moves for a visitor who is only led along, and nobody leaves a part for him", () => { expect(pass(0, false).near).toBeLessThan(0.02 + Math.hypot(0, 0.02)); expect(pass(0.2, true, { handling: { part: "motor" } }).near).toBeLessThan(0.22); });
});
