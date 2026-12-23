// How far the bearing foot slides on the floor, as drawn: per step the way of the slowest low sole point (F30). Apart: men who go straight, and men whose way and heading differ by more than 30 degrees (corners, setting off).
//   npx tsx tools/men_slide.ts [year] [seconds] [men, a regular expression]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageFrame } from "../world/stage/contract";
import { run } from "../world/stage/core/test/helpers";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";
import { at, palmOf } from "../world/stage/men/reach";
import { LEG_BONES, LEGS } from "../world/stage/men/palm";
const [year = "1914", seconds = "120", part = "."] = process.argv.slice(2), PART = new RegExp(part), file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")), real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const T = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), men = createModule(async () => Crowd.load("crowd.bin", { head: T(), headN: T(), arm: T(), armN: T(), mac: T(), mac2: T(), fabrics: T() } as never, looksFor, 620, 1));
await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); globalThis.fetch = real; men.dev.all = true; men.setYear(year as "1913");
const LOW = 0.045, Y = men.dev.crowd, st = Y.stride * 4, P = Y.h.bones * 12 + 40; type Bout = { s: number; most: number; off: number; from: number; clip: string };
const last = new Map<string, { x: number; z: number; l: number[][]; b: Bout | null; foot: number }>(), done: (Bout & { id: string })[] = []; let t0 = -1, was = 0;
const end = (id: string, a: { b: Bout | null }) => { if (a.b && a.b.s > 0.1) done.push({ ...a.b, id }); a.b = null; };
run(year as "1913", Number(seconds), (f: StageFrame) => {
  if (t0 < 0) { t0 = f.t; was = f.t - 1000 / 30; } const dt = (f.t - was) / 1000; was = f.t; const clock = (f.t - t0) / 1000; men.update({ ...f, dt, speed: 1 }); const D = Y.data;
  for (const p of f.men) {
    if (!PART.test(p.id)) continue; const m = men.dev.slotOf(p.id); if (!m) continue; const o = m.slot * st, l: number[][] = [];
    for (const side of ["L", "R"] as const) for (const [b, k] of [["foot", "heel"], ["toe", "ball"]] as const) { const q = at(D, o + LEG_BONES[side][b] * 12, LEGS[m.body][side][k]); l.push([q[0] + D[o + P], q[1] + D[o + P + 1], q[2] + D[o + P + 2]]); }
    const a = last.get(p.id); if (a && p.speed > 0.22) {
      let q = Infinity, w = -1; l.forEach((v, k) => { if (v[1] - p.y < LOW && a.l[k][1] - p.y < LOW) { const e = Math.hypot(v[0] - a.l[k][0], v[2] - a.l[k][2]); if (e < q) { q = e; w = k >> 1; } } });
      const way = Math.atan2(p.x - a.x, p.z - a.z), d = way - p.heading, off = Math.abs(d - 2 * Math.PI * Math.round(d / (2 * Math.PI))) * 57.3;
      if (w < 0 || a.b && a.foot !== w) end(p.id, a); if (w >= 0) { a.b ??= { s: 0, most: 0, off: 0, from: clock, clip: m.clip }; a.foot = w; a.b.s += dt; a.b.most += q; a.b.off = Math.max(a.b.off, off); }
    } else if (a) end(p.id, a);
    last.set(p.id, { x: p.x, z: p.z, l, b: a?.b ?? null, foot: a?.foot ?? 0 });
  }
}, {});
const show = (name: string, l: typeof done) => { if (!l.length) return; const v = l.map((b) => b.most * 100).sort((a, b) => a - b), q = (k: number) => v[Math.min(v.length - 1, Math.floor(v.length * k))].toFixed(1); console.log(`${name.padEnd(46)} ${String(l.length).padStart(5)} steps, slide in cm: median ${q(0.5)}, 90 % under ${q(0.9)}, most ${q(1)}`); };
console.log(year, seconds, "s"); show("way and heading together (under 30 degrees)", done.filter((b) => b.off < 30)); show("30 to 60 degrees apart", done.filter((b) => b.off >= 30 && b.off < 60)); show("60 to 126 degrees apart", done.filter((b) => b.off >= 60 && b.off < 126)); show("over 126 degrees apart", done.filter((b) => b.off >= 126));
for (const c of [...new Set(done.map((b) => b.clip))]) { show(`  ${c}, straight`, done.filter((b) => b.clip === c && b.off < 30)); show(`  ${c}, turning`, done.filter((b) => b.clip === c && b.off >= 30)); }
for (const b of done.sort((a, c) => c.most - a.most).slice(0, 12)) console.log(`   ${b.id} at ${b.from.toFixed(1)} s ${b.clip}: ${(b.most * 100).toFixed(0)} cm in ${b.s.toFixed(2)} s, way ${b.off.toFixed(0)} degrees off`);
