// How far the bearing foot slides on the floor, as drawn: per step the way of the slowest low sole point (F30). Apart: men who go straight, and men whose way and heading differ by more than 30 degrees (corners, setting off).
// The bearing foot = the one of which some point (heel, ball, toe tip) moves least over the floor. No limit of height decides it: a foot that rolls off is up to
// 6 cm high at its tip, and as long as only points under 4.5 cm counted, the other foot, which swings by close over the floor in any walk, was taken for a sliding one.
// "off the floor": seconds in which no point of either sole is under 6 cm.
// "walk" instead of a year: the guided walk, only men within 8 m of the visitor and in his view, at their true speed.
//   npx tsx tools/men_slide.ts [year or walk] [seconds] [men, a regular expression]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageFrame } from "../world/stage/contract";
import { run } from "../world/stage/core/test/helpers";
import { led } from "../world/stage/core/test/led";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";
import { at, palmOf } from "../world/stage/men/reach";
import { LEG_BONES, LEGS } from "../world/stage/men/palm";
const [year = "1914", seconds = "120", part = "."] = process.argv.slice(2), PART = new RegExp(part), file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")), real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const T = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), men = createModule(async () => Crowd.load("crowd.bin", { head: T(), headN: T(), arm: T(), armN: T(), mac: T(), mac2: T(), fabrics: T() } as never, looksFor, 620, 1));
await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); globalThis.fetch = real; men.dev.all = true; const WALK = year === "walk"; let state = WALK ? "" : year; if (!WALK) men.setYear(year as "1913");
const HIGH = 0.06, Y = men.dev.crowd, st = Y.stride * 4, P = Y.h.bones * 12 + 40; type Bout = { s: number; most: number; off: number; from: number; clip: string };
const last = new Map<string, { x: number; z: number; l: number[][]; b: Bout | null; foot: number }>(), done: (Bout & { id: string })[] = []; let t0 = -1, was = 0, off = 0, walked = 0;
const end = (id: string, a: { b: Bout | null }) => { if (a.b && a.b.s > 0.1) done.push({ ...a.b, id }); a.b = null; };
const each = (f: StageFrame, sees: (x: number, z: number) => boolean, at_: number | null) => {
  if (t0 < 0) { t0 = f.t; was = f.t - 1000 / 30; } let dt = (f.t - was) / 1000; was = f.t; if (dt < 0 || dt > 0.2) { last.clear(); dt = 1 / 30; } const clock = at_ ?? (f.t - t0) / 1000; men.update({ ...f, dt, speed: 1 }); const D = Y.data;
  for (const p of f.men) {
    if (!PART.test(p.id)) continue; if (!sees(p.x, p.z)) { const a = last.get(p.id); if (a) { end(p.id, a); last.delete(p.id); } continue; } const m = men.dev.slotOf(p.id); if (!m) continue; const o = m.slot * st, l: number[][] = [];
    for (const side of ["L", "R"] as const) for (const [b, k] of [["foot", "heel"], ["toe", "ball"], ["toe", "tip"]] as const) { const g = LEGS[m.body][side], n = 0.07 / Math.hypot(g.ball[0] - g.heel[0], g.ball[2] - g.heel[2]), q = at(D, o + LEG_BONES[side][b] * 12, k === "tip" ? [g.ball[0] + n * (g.ball[0] - g.heel[0]), 0, g.ball[2] + n * (g.ball[2] - g.heel[2])] : g[k]); l.push([q[0] + D[o + P], q[1] + D[o + P + 1], q[2] + D[o + P + 2]]); }
    const a = last.get(p.id); if (process.env.TRACE && a) console.log(p.id, clock.toFixed(2), m.clip, 'v', p.speed.toFixed(2), 'head', (p.heading * 57.3).toFixed(0), 'way', (Math.atan2(p.x - a.x, p.z - a.z) * 57.3).toFixed(0), 'L', ((l[0][1] - p.y) * 100).toFixed(1), ((l[1][1] - p.y) * 100).toFixed(1), 'R', ((l[3][1] - p.y) * 100).toFixed(1), ((l[4][1] - p.y) * 100).toFixed(1), 'tips', ((l[2][1] - p.y) * 100).toFixed(1), ((l[5][1] - p.y) * 100).toFixed(1), 'cm/frame', ...l.map((v, k) => (Math.hypot(v[0] - a.l[k][0], v[2] - a.l[k][2]) * 100).toFixed(1))); if (a && p.speed > 0.22) {
      let q = Infinity, w = -1; l.forEach((v, k) => { { const e = Math.hypot(v[0] - a.l[k][0], v[2] - a.l[k][2]); if (e < q) { q = e; w = Math.floor(k / 3); } } });
      walked += dt; if (l.every((v) => v[1] - p.y > HIGH)) off += dt; const way = Math.atan2(p.x - a.x, p.z - a.z), d = way - p.heading, apart = Math.abs(d - 2 * Math.PI * Math.round(d / (2 * Math.PI))) * 57.3;
      if (w < 0 || a.b && a.foot !== w) end(p.id, a); if (w >= 0) { a.b ??= { s: 0, most: 0, off: 0, from: clock, clip: m.clip }; a.foot = w; a.b.s += dt; a.b.most += q; a.b.off = Math.max(a.b.off, apart); }
    } else if (a) end(p.id, a);
    last.set(p.id, { x: p.x, z: p.z, l, b: a?.b ?? null, foot: a?.foot ?? 0 });
  }
};
if (!WALK) run(year as "1913", Number(seconds), (f: StageFrame) => each(f, () => true, null), {});
else led((l) => {
  if (l.t > Number(seconds) || l.clock > 1.6) { last.clear(); was = l.f.t; return; } if (l.f.year !== state) { state = l.f.year; men.setYear(state as "1913"); last.clear(); }
  const [ex, , ez, h] = l.at, lx = -Math.sin(h), lz = -Math.cos(h);
  each({ ...l.f, men: l.f.men.filter((m) => Math.hypot(m.x - ex, m.z - ez) < 11) } as StageFrame, (x, z) => { const d = Math.hypot(x - ex, z - ez); return d < 8 && ((x - ex) * lx + (z - ez) * lz) / d > 0.68; }, l.t);
});
const show = (name: string, l: typeof done) => { if (!l.length) return; const v = l.map((b) => b.most * 100).sort((a, b) => a - b), q = (k: number) => v[Math.min(v.length - 1, Math.floor(v.length * k))].toFixed(1); console.log(`${name.padEnd(46)} ${String(l.length).padStart(5)} steps, slide in cm: median ${q(0.5)}, 90 % under ${q(0.9)}, most ${q(1)}`); };
console.log(year, seconds, "s;", walked.toFixed(0), "s of men on the move, off the floor", off.toFixed(2), "s"); show("way and heading together (under 30 degrees)", done.filter((b) => b.off < 30)); show("30 to 60 degrees apart", done.filter((b) => b.off >= 30 && b.off < 60)); show("60 to 126 degrees apart", done.filter((b) => b.off >= 60 && b.off < 126)); show("over 126 degrees apart", done.filter((b) => b.off >= 126));
for (const c of [...new Set(done.map((b) => b.clip))]) { show(`  ${c}, straight`, done.filter((b) => b.clip === c && b.off < 30)); show(`  ${c}, turning`, done.filter((b) => b.clip === c && b.off >= 30)); }
for (const b of done.sort((a, c) => c.most - a.most).slice(0, 12)) console.log(`   ${b.id} at ${b.from.toFixed(1)} s ${b.clip}: ${(b.most * 100).toFixed(0)} cm in ${b.s.toFixed(2)} s, way ${b.off.toFixed(0)} degrees off`);
