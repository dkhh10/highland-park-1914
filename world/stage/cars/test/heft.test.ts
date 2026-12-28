// One man lifts a radiator or a tank of 1913 from the floor (F187): he is bent down when it leaves the floor, his palms are on it all the way up, and it stays the same one until it is on the car.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { StageFrame } from "../../contract";
import { Plant } from "../../core/test/helpers";
import { OPENING } from "../../core/tour";
import { DOWN, hefted, isHefted } from "../../heft";
import { ARM_BONES, ARMS } from "../../men/palm";
import { at } from "../../men/reach";
import { module_ } from "../../men/test/quick";
import { Show } from "../show";
import { parts } from "./parts";

describe("a radiator or a tank from the floor", () => {
  it("starts on the floor and ends in his hold, without going back", () => {
    for (const part of ["radiator", "tank"] as const) { expect(hefted(part, -DOWN)).toBe(0); expect(hefted(part, 1)).toBeCloseTo(1, 6); for (let u = 0; u < 1; u += 0.05) expect(hefted(part, u + 0.05)).toBeGreaterThanOrEqual(hefted(part, u)); }
  });
  it("rises with the hands of a man who is bent down to it, and never leaps from his hands", async () => {
    const { men, crowd } = await module_(), dt = 1 / 12, plant = new Plant("1913"), v = new THREE.Vector3(); men.setYear!("1913"); plant.seek(OPENING["1913"]);
    let held: { part: string; m: THREE.Matrix4 }[] = []; const show = new Show(parts as never, (part: string, key: unknown, m: THREE.Matrix4) => { if (isHefted(part) && /^h\//.test(String(key))) held.push({ part, m: m.clone() }); });
    const was = new Map<string, THREE.Vector3>(), far: number[] = [], low: number[] = [], leaps: string[] = [];
    for (let t = 0; t < 110; t += dt) {
      const f = plant.step(dt); held = []; show.frame(f, -140, undefined, undefined as never); const some = f.men.filter((m) => isHefted(m.carrying) && !m.handling || m.heft); men.update({ ...f, men: some, dt } as StageFrame); const now = new Map<string, THREE.Vector3>();
      for (const m of some) {
        const part = m.carrying, near = held.filter((q) => q.part === part).map((q) => ({ m: q.m, p: v.copy(parts.get(q.part)!.centre).applyMatrix4(q.m).clone() })).sort((a, b) => Math.hypot(a.p.x - m.x, a.p.z - m.z) - Math.hypot(b.p.x - m.x, b.p.z - m.z))[0]; if (!part || !near) continue;
        const old = was.get(m.id); now.set(m.id, near.p); if (old && old.distanceTo(near.p) > 0.35) leaps.push(`${m.id} ${part} at ${t.toFixed(1)} s`);
        const s = men.dev.slotOf(m.id) as { slot: number; body: string } | null; if (!m.heft || m.heft.u < 0.2 || !s) continue; const r = s.slot * crowd.stride * 4, o = r + crowd.h.bones * 12 + 40, D = crowd.data, g = parts.get(part)!.lods[0].getAttribute("position");
        if (m.heft.u < 0.35) low.push(at(D, r + ARM_BONES.L.hand * 12, ARMS[s.body].L.palm)[1] + D[o + 1]);
        for (const side of ["L", "R"] as const) { const p = at(D, r + ARM_BONES[side].hand * 12, ARMS[s.body][side].palm); let d = 9; for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i).applyMatrix4(near.m); d = Math.min(d, Math.hypot(v.x - p[0] - D[o], v.y - p[1] - D[o + 1], v.z - p[2] - D[o + 2])); } far.push(d); }
      }
      was.clear(); for (const [k, q] of now) was.set(k, q);
    }
    expect(far.length).toBeGreaterThan(100); expect(leaps).toEqual([]); expect(Math.max(...low)).toBeLessThan(0.75); expect(Math.max(...far)).toBeLessThan(0.14);
  }, 600_000);
});
