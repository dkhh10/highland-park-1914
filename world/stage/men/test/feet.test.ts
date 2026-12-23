// The bearing foot: a man who sets off, walks a curve and stops must not slide, and his legs must not come apart.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { ManPose, StageFrame } from "../../contract";
import { Crowd } from "../crowd";
import { createModule, isCut } from "../index";
import { looksFor } from "../looks";
import { LEG_BONES, LEGS } from "../palm";
import { at } from "../reach";

const FILE = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin");
describe("a cut", () => {
  it("is a jump of the clock, not a time lapse, a slow picture or a pause", () => {
    const f = (t: number, speed: number, dt: number) => ({ t, speed, dt });
    expect(isCut(NaN, f(0, 1, 0))).toBe(false); expect(isCut(1000, f(1033, 1, 1 / 30))).toBe(false); expect(isCut(1000, f(1400, 1, 0.4))).toBe(false); expect(isCut(1000, f(1000, 1, 0))).toBe(false); expect(isCut(0, f(6000, 180, 1 / 30))).toBe(false);
    expect(isCut(1000, f(40500, 1, 1 / 30))).toBe(true); expect(isCut(1000, f(900, 1, 1 / 30))).toBe(true);
  });
});
describe.skipIf(!existsSync(FILE))("feet on the floor", async () => {
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(readFileSync(FILE))) as typeof fetch; const t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  const crowd = await Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1); globalThis.fetch = real;
  const men = createModule(async () => crowd); await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0, 1, 0) }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); men.dev.all = true;
  /** Stands a second, walks a curve of 1.6 m radius, stands again. Speeds (m/s) of the slowest sole point near the floor, and thigh and shin lengths. */
  const go = (id: string, speed: number) => {
    men.setYear("1914"); const slow: number[] = [], thigh: number[] = [], shin: number[] = [], dt = 1 / 60; let old: number[][] = [], x = 0, z = 0, h = 0;
    for (let i = 0; i < 360; i++) {
      const s = i / 60, v = 1.25 * Math.max(0, Math.min(1, (s - 1) / 0.4, (5 - s) / 0.4)); h += (v / 1.6) * dt; x += Math.sin(h) * v * dt; z += Math.cos(h) * v * dt;
      const p: ManPose = { id, x, y: 0, z, heading: h, action: v > 0 ? "walk" : "wait", reach: "waist", op: null, progress: 0, speed: v, target: null, carrying: null } as ManPose;
      men.update({ year: "1914", t: 5e6 + s * 1000, speed, paused: false, dt, men: [p], cars: [], trucks: [], piles: [], chains: [], events: [], finished: 0 } as StageFrame);
      const m = men.dev.slotOf(id)!, D = crowd.data, o = m.slot * crowd.stride * 4, w = o + crowd.h.bones * 12 + 40, l: number[][] = [];
      for (const side of ["L", "R"] as const) { const B = LEG_BONES[side], G = LEGS[m.body][side], d = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); for (const [b, k] of [["foot", "heel"], ["toe", "ball"]] as const) { const q = at(D, o + B[b] * 12, G[k]); l.push([q[0] + D[w], q[1], q[2] + D[w + 2]]); } thigh.push(d(at(D, o + B.thigh * 12, G.knee), at(D, o + B.shin * 12, G.knee))); shin.push(d(at(D, o + B.shin * 12, G.ankle), at(D, o + B.foot * 12, G.ankle))); }
      if (old.length) { let q = Infinity; l.forEach((a, k) => { if (a[1] < 0.045 && old[k][1] < 0.045) q = Math.min(q, Math.hypot(a[0] - old[k][0], a[2] - old[k][2]) / dt); }); if (q < Infinity) slow.push(q); } old = l;
    }
    return { p90: slow.sort((a, b) => a - b)[Math.floor(slow.length * 0.9)], gap: Math.max(...thigh, ...shin) };
  };
  for (const id of ["w3", "w10", "w17", "w24"]) it(`holds the foot of ${id} in a curve`, () => { const a = go(id, 1), b = go(id, 3); expect(a.p90).toBeLessThan(0.15); expect(b.p90).toBeGreaterThan(0.3); expect(a.gap).toBeLessThan(0.012); });
});
