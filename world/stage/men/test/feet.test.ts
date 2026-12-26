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
import { stance, stand } from "../stance";
import { B } from "../../core/plan";
import { PLANK, plankAt, underFoot } from "../../hoist";
import { PASS, shuffles } from "../timing";

const FILE = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin");
describe("a cut", () => {
  it("is a jump of the clock, not a time lapse, a slow picture or a pause", () => {
    const f = (t: number, speed: number, dt: number) => ({ t, speed, dt });
    expect(isCut(NaN, f(0, 1, 0))).toBe(false); expect(isCut(1000, f(1033, 1, 1 / 30))).toBe(false); expect(isCut(1000, f(1400, 1, 0.4))).toBe(false); expect(isCut(1000, f(1000, 1, 0))).toBe(false); expect(isCut(0, f(6000, 180, 1 / 30))).toBe(false);
    expect(isCut(1000, f(40500, 1, 1 / 30))).toBe(true); expect(isCut(1000, f(900, 1, 1 / 30))).toBe(true);
  });
});
describe("where he faces", () => {
  const p = { x: 247, y: 0, z: -84, heading: 0, action: "walk", op: null, target: null, carrying: null } as unknown as ManPose;
  it("looks where he goes from his first pictures on, wherever in the hall he appears or jumps to", () => {
    const s = stance(); for (const jump of [0, 30]) { p.z += jump; for (let i = 0; i < 20; i++) { stand(s, p, "walk", 24, 1 / 30, 1); expect(Math.abs(s.h)).toBeLessThan(0.05); p.z += 1.8 / 30; } }
  });
  it("steps back from the work with his face to it, and turns when he really goes away", () => {
    const go = (dx: number, dz: number, speed: number, over: object = {}) => { const s = { on: false, x: 0, z: 0 }; let r = false; for (let i = 0; i < 20; i++) r = shuffles(s, { action: "wait", carrying: null, speed, op: null, ...over }, dx * speed / 30, dz * speed / 30, 0, 1 / 30); return r; };
    expect(go(0, -1, 0.5)).toBe(true); expect(go(1, 0, 0.5)).toBe(true); expect(go(0, 1, 0.5)).toBe(false); expect(go(0, -1, 1.2)).toBe(false); expect(go(0, -1, 0.5, { action: "walk" })).toBe(false); expect(go(0, -1, 0.5, { carrying: "dash" })).toBe(false);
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
  it.each(Object.entries(PASS))("one foot passes the other in %s at phase %f and half a round later", (clip, phase) => {
    for (const [body, b] of crowd.bodies) { const q = b.h.clips[clip]; if (!q) continue; const N = crowd.h.bones; let wide = 0; const gap = (u: number) => { const o = (q.at + Math.floor((((u % 1) + 1) % 1) * q.frames)) * N * 12, f = (s: "L" | "R") => at(b.rows, o + LEG_BONES[s].foot * 12, LEGS[body][s].ankle), l = f("L"), r = f("R"); return clip === "carry_side" ? 0 : clip === "crew_side" ? l[0] - r[0] - mid : l[2] - r[2]; }; let mid = 0; if (clip === "crew_side") mid = Array.from({ length: q.frames }, (_, i) => gap(i / q.frames)).reduce((a, b) => a + b, 0) / q.frames; /* steps to the side: the feet do not pass, they come together and go apart; half way between counts */
      for (let i = 0; i < 20; i++) wide = Math.max(wide, Math.abs(gap(i / 20))); if (wide) for (const u of [phase!, phase! + 0.5]) expect(Math.abs(gap(u)), `${body} ${u}`).toBeLessThan(0.4 * wide); }
  });
  it("steps down from the platform of the hoist and up to it with each foot on what is under it", () => {
    // straight across the outer edge, at walking pace and slowly; how deep heel or ball of either foot is in the platform (m), and how high the lower foot hangs over what is under it
    for (const [v, dir] of [[1.1, 1], [0.6, 1], [1.1, -1]] as const) {
      const id = "w33", dt = 1 / 60, edge = B.lineX[0] + PLANK.far, zc = B.southZ - (PLANK.from + PLANK.to) / 2, h = (dir * Math.PI) / 2; let x = dir > 0 ? edge - 0.3 : edge + 0.9, deep = 0, over = 0, i = 0, when = ""; men.setYear("1914");
      while (dir > 0 ? x < edge + 0.9 : x > edge - 0.25) {
        x += dir * v * dt; i++; const p = { id, x, y: plankAt(x, zc), z: zc, heading: h, action: "walk", reach: "waist", op: null, progress: 0, speed: v, target: null, carrying: null } as ManPose;
        men.update({ year: "1914", t: 9e6 + i * 1000 * dt, speed: 1, paused: false, dt, men: [p], cars: [], trucks: [], piles: [], chains: [], events: [], finished: 0 } as StageFrame);
        const m = men.dev.slotOf(id)!, D = crowd.data, o = m.slot * crowd.stride * 4, w = o + crowd.h.bones * 12 + 40; let low = Infinity;
        for (const s of ["L", "R"] as const) for (const [b, k] of [["foot", "heel"], ["toe", "ball"]] as const) { const q = at(D, o + LEG_BONES[s][b] * 12, LEGS[m.body][s][k]), X = q[0] + D[w], Y = q[1] + D[w + 1], Z = q[2] + D[w + 2]; if (underFoot(X, Z, -0.02) && Y > 0.02 && PLANK.top - Y > deep) { deep = PLANK.top - Y; when = `${s} ${k} ${(X - edge).toFixed(2)}`; } low = Math.min(low, Y - underFoot(X, Z)); }
        if (process.env.TELL) console.log((x - edge).toFixed(2), "body", p.y.toFixed(3), ...(["L", "R"] as const).flatMap((s) => (["heel", "ball"] as const).map((k) => { const q = at(D, o + LEG_BONES[s][k === "heel" ? "foot" : "toe"] * 12, LEGS[m.body][s][k]); return `${s}${k} ${(q[0] + D[w] - edge).toFixed(2)}/${(q[1] + D[w + 1]).toFixed(3)}`; })));
        over = Math.max(over, low);
      }
      console.log(v, dir, "deep", deep.toFixed(3), when, "over", over.toFixed(3)); if (!process.env.TELL) expect(deep, `${v} ${dir}`).toBeLessThan(0.03); if (!process.env.TELL) expect(over, `${v} ${dir}`).toBeLessThan(0.1);
    }
  });
  it("forgets a step he broke off: at the next stop his foot starts from where it is, not from the last stop", () => {
    const dt = 1 / 30, id = "w58"; let z = 0, most = 0, old: number[][] = [], i = 0; const put = (action: string, v: number, heading: number): void => { z += v * dt; i++;
      const p = { id, x: 0, y: 0, z, heading, action, reach: "waist", op: null, progress: 0, speed: v, target: null, carrying: null } as ManPose; men.update({ year: "1914", t: 7e6 + i * 1000 * dt, speed: 1, paused: false, dt, men: [p], cars: [], trucks: [], piles: [], chains: [], events: [], finished: 0 } as StageFrame);
      const m = men.dev.slotOf(id)!, D = crowd.data, o = m.slot * crowd.stride * 4, w = o + crowd.h.bones * 12 + 40, l = (["L", "R"] as const).map((k) => { const q = at(D, o + LEG_BONES[k].foot * 12, LEGS[m.body][k].ankle); return [q[0] + D[w], q[1], q[2] + D[w + 2]]; });
      if (old.length) l.forEach((q, k) => (most = Math.max(most, Math.hypot(q[0] - old[k][0], q[1] - old[k][1], q[2] - old[k][2])))); old = l; };
    men.setYear("1914"); for (const stop of [6, 9, 12, 40]) { for (let k = 0; k < 45; k++) put("walk", 1.2, 0); for (let k = 0; k < stop; k++) put("wait", 0, 0.5); }
    expect(most).toBeLessThan(0.3);
  });
});
