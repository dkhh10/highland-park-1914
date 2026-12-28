// How the men walk as drawn (F144, D285): knee, held foot, and in every clip the leg that passes while the gait stands on the left foot.
import { beforeAll, describe, expect, it } from "vitest";
import type { StageFrame, Year } from "../../contract";
import { Plant } from "../../core/test/helpers";
import { LEGS, LEG_BONES, type V3 } from "../palm";
import { at, dot, len, sub } from "../reach";
import { PASS } from "../timing";
import { module_ } from "./quick";

let men: Awaited<ReturnType<typeof module_>>; beforeAll(async () => { men = await module_(); });
const share = (l: number[], k: number): number => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * k)];

/** Everybody who goes faster than 0.8 m/s: bend of the bearing knee as the hips pass over the foot (degrees), and how fast the bearing foot goes over the floor (m/s). */
function gaits(year: Year, from: number, secs: number, of: RegExp): { mid: number[]; slide: number[] } {
  const { crowd } = men, plant = new Plant(year), dt = 1 / 30, was = new Map<string, { i: number; sole: number[][] }>(), mid: number[] = [], slide: number[] = []; men.men.setYear!(year); plant.seek(from);
  for (let i = 0; i < secs * 30; i++) {
    const f = plant.step(dt); men.men.update({ ...f, dt, speed: 1, paused: false } as StageFrame); const D = crowd.data;
    for (const p of f.men) {
      const m = men.men.dev.slotOf(p.id); if (!m || !of.test(m.clip) || p.speed < 0.8) continue; const o = m.slot * crowd.stride * 4, t = o + crowd.h.bones * 12 + 44, P = (b: number, v: V3) => at(D, o + b * 12, v);
      const legs = (["L", "R"] as const).map((k) => { const g = LEGS[m.body][k], B = LEG_BONES[k], hip = P(B.thigh, g.hip), knee = P(B.thigh, g.knee), ankle = P(B.foot, g.ankle), heel = P(B.foot, g.heel), ball = P(B.toe, g.ball), a = sub(knee, hip), b = sub(ankle, knee); return { hip, ankle, bend: (Math.acos(Math.min(1, dot(a, b) / len(a) / len(b))) * 180) / Math.PI, sole: [heel[0] + D[t], heel[2] + D[t + 2], ball[0] + D[t], ball[2] + D[t + 2]] }; });
      const w = was.get(p.id); was.set(p.id, { i, sole: legs.map((l) => l.sole) }); if (!w || w.i !== i - 1) continue;
      const v = legs.map((l, k) => Math.min(Math.hypot(l.sole[0] - w.sole[k][0], l.sole[1] - w.sole[k][1]), Math.hypot(l.sole[2] - w.sole[k][2], l.sole[3] - w.sole[k][3])) / dt), b = v[0] < v[1] ? 0 : 1; slide.push(v[b]);
      const x = (legs[0].hip[0] + legs[1].hip[0]) / 2 - legs[b].ankle[0], z = (legs[0].hip[2] + legs[1].hip[2]) / 2 - legs[b].ankle[2]; if (Math.abs(x * Math.sin(p.heading) + z * Math.cos(p.heading)) < 0.06) mid.push(legs[b].bend);
    }
  }
  return { mid, slide };
}

describe("walking", () => {
  // people: 4 to 8 degrees there, 15 to 20 at most under load (facts_men.md); the recorded clips had 29 to 32 and 60. Limits between the two, measured 2026-12-27: 21 and 29
  it.each([["1913", /^walk/, 26, 34], ["1914", /^walk/, 26, 34], ["1913", /^push$/, 34, 45]] as const)("%s, %s: over the foot the knee is nearly straight, and the foot stays where it stands", (year, of, half, most) => {
    const g = gaits(year, 60, 20, of); expect(g.mid.length).toBeGreaterThan(200);
    expect(share(g.mid, 0.5)).toBeLessThan(half); expect(share(g.mid, 0.9)).toBeLessThan(most); expect(share(g.slide, 0.9)).toBeLessThan(0.15);
  }, 170_000);
  // walk_fast stood on the other foot there: whoever got faster than its threshold changed legs in the middle of a step
  it("passes the right leg by the standing left one in every walking clip", () => {
    const { crowd } = men, [body, b] = [...crowd.bodies][0], n = crowd.h.bones;
    for (const clip of ["walk", "walk_fast", "push", "crew_walk"] as const) {
      const q = (b as unknown as { h: { clips: Record<string, { at: number; frames: number }> }; rows: Float32Array }), c = q.h.clips[clip], z = (u: number, k: "L" | "R") => at(q.rows, (c.at + Math.floor((((u % 1) + 1) % 1) * c.frames)) * n * 12 + LEG_BONES[k].foot * 12, LEGS[body][k].ankle)[2], p = PASS[clip]!;
      expect(z(p + 0.05, "R") - z(p - 0.05, "R"), `${clip}, right foot forward`).toBeGreaterThan(0.05); expect(z(p + 0.05, "L") - z(p - 0.05, "L"), `${clip}, left foot back`).toBeLessThan(0);
    }
  });
  // F158: prints were planned straight on while he turned off, so the foot stayed behind on the old way: 4.5 % of the pictures here at 371a1b09, 0.4 % now
  it("keeps the feet under him round bends", () => {
    const { crowd } = men, plant = new Plant("1913"), dt = 1 / 60; let n = 0, wide = 0; men.men.setYear!("1913"); plant.seek(111.5);
    for (let i = 0; i < 8 * 60; i++) {
      const f = plant.step(dt); men.men.update({ ...f, dt, speed: 1, paused: false } as StageFrame); if (!i) continue;
      for (const p of f.men) {
        const m = men.men.dev.slotOf(p.id); if (!m || !/walk|carry|push/.test(m.clip) || p.speed < 0.25 || Math.hypot(p.x - 238.5, p.z + 107) > 14) continue; n++;
        const o = m.slot * crowd.stride * 4, c = Math.cos(m.st.h), s = Math.sin(m.st.h);
        if (Math.max(...(["L", "R"] as const).map((k) => { const g = LEGS[m.body][k], B = LEG_BONES[k], H = at(crowd.data, o + B.thigh * 12, g.hip), K = at(crowd.data, o + B.thigh * 12, g.knee), A = at(crowd.data, o + B.foot * 12, g.ankle); return Math.abs((A[0] - H[0]) * c - (A[2] - H[2]) * s) / (len(sub(K, H)) + len(sub(A, K))); })) > 0.45) wide++;
      }
    }
    expect(n).toBeGreaterThan(5000); expect(wide / n).toBeLessThan(0.007); // 0.8 % where the legs do not know the way before them
  }, 170_000);
});
