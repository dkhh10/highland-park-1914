// How fast men turn and leap, in the choreography (heading, place) and as drawn (hips, from the bones): who is quicker than a man can be, and which of the two does it.
//   npx tsx tools/men_turn.ts [year] [seconds] [men, a regular expression] [trace]
// Limit: healthy adults turning on the spot peak at 190 +- 27 degrees a second (Sensors 2022, 22, 9322, table 2); a jump is more than 20 degrees or 10 cm in one picture (estimate).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageFrame } from "../world/stage/contract";
import { run } from "../world/stage/core/test/helpers";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";
import { at, palmOf } from "../world/stage/men/reach";
const [year = "1914", seconds = "120", part = ".", trace] = process.argv.slice(2), PART = new RegExp(part), file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")), real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const T = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), men = createModule(async () => Crowd.load("crowd.bin", { head: T(), headN: T(), arm: T(), armN: T(), mac: T(), mac2: T(), fabrics: T() } as never, looksFor, 620, 1));
await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); globalThis.fetch = real; men.dev.all = true; men.setYear(year as "1913");

const FPS = 30, JUMP = 20, FAST = 245, Y = men.dev.crowd, st = Y.stride * 4, P = Y.h.bones * 12 + 40, last = new Map<string, { hip: number; own: number; x: number; z: number; clip: string; q: number[] }>(), out = new Map<string, { n: number; most: number; core: number; s: string }>();
const turn = (a: number, b: number): number => { const d = (a - b) * 57.29578; return d - 360 * Math.round(d / 360); }; let t0 = -1, was = 0, jumps = 0, fast = 0, leaps = 0, seen = 0;
run(year as "1913", Number(seconds), (f: StageFrame) => {
  if (t0 < 0) { t0 = f.t; was = f.t - 1000 / FPS; } const dt = (f.t - was) / 1000; was = f.t; const clock = (f.t - t0) / 1000; men.update({ ...f, dt, speed: 1 }); const D = Y.data;
  for (const p of f.men) {
    if (!PART.test(p.id)) continue; const m = men.dev.slotOf(p.id); if (!m) continue; const o = m.slot * st, hip = Math.atan2(D[o + 2], D[o + 10]), c = at(D, o, [0, 0.93, 0]), x = c[0] + D[o + P], z = c[2] + D[o + P + 2], a = last.get(p.id), q = a?.q ?? []; if (a) {
      const d = turn(hip, a.hip), e = turn(p.heading, a.own), l = Math.hypot(x - a.x, z - a.z); q.push(d); if (q.length > 6) q.shift(); const rate = Math.abs(q.reduce((u, v) => u + v, 0)) / (q.length / FPS); seen++;
      if (trace) console.log(clock.toFixed(2), p.id, p.action, p.handling ? `${p.handling.part} ${p.handling.phase} ${p.handling.u.toFixed(2)}` : "-", m.clip, "hips", d.toFixed(1), "core", e.toFixed(1), "leap", (l * 100).toFixed(1), "speed", p.speed.toFixed(2), "heading", (p.heading * 57.3).toFixed(0));
      const what = Math.abs(d) > JUMP ? "jump" : l > 0.1 ? "leap" : q.length > 5 && rate > FAST ? "fast" : ""; if (what === "jump") jumps++; if (what === "leap") leaps++; if (what === "fast") fast++;
      if (what) { const k = `${what.padEnd(5)} ${a.clip} -> ${m.clip}${p.handling ? ` (${p.handling.part.replace(/_.*/, "")} ${p.handling.phase})` : ""}`, v = what === "fast" ? rate : what === "leap" ? l * 100 : Math.abs(d), g = out.get(k) ?? { n: 0, most: 0, core: 0, s: "" }; g.n++; if (v > g.most) { g.most = v; g.core = Math.abs(e); g.s = `${p.id} ${clock.toFixed(2)} s`; } out.set(k, g); }
    }
    last.set(p.id, { hip, own: p.heading, x, z, clip: m.clip, q });
  }
}, {});
console.log(`${year}, ${seen} pictures of men: ${jumps} jumps over ${JUMP} degrees, ${leaps} leaps over 10 cm, ${fast} faster than ${FAST} degrees a second`);
for (const [k, g] of [...out].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log(k.padEnd(62), String(g.n).padStart(5), "most", g.most.toFixed(0).padStart(4), "core in that picture", g.core.toFixed(0).padStart(4), g.s);
