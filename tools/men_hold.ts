// Every man of the hall who handles a part, in the real choreography and the real men module without a renderer: how far his palm is from the grip on the part
// (the grips themselves are tested against the parts' surfaces in world/stage/cars/test), how far his arm was moved from the clip, his wrist, his standing foot.
//   npx tsx tools/men_hold.ts [year] [seconds] [part, a regular expression]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageFrame } from "../world/stage/contract";
import { run } from "../world/stage/core/test/helpers";
import { holding } from "../world/stage/handling";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";
import { LEG_BONES, LEGS } from "../world/stage/men/palm";
import { at, palmOf } from "../world/stage/men/reach";
const [year = "1913", seconds = "120", part = "."] = process.argv.slice(2), PART = new RegExp(part), file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")), real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const T = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), men = createModule(async () => Crowd.load("crowd.bin", { head: T(), headN: T(), arm: T(), armN: T(), mac: T(), mac2: T(), fabrics: T() } as never, looksFor, 620, 1));
await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); globalThis.fetch = real; men.dev.all = true; men.setYear(year as "1913");
const S = new Map<string, Record<"palm" | "arm" | "short" | "wrist" | "foot", number[]>>(), of = (k: string) => { let s = S.get(k); if (!s) S.set(k, (s = { palm: [], arm: [], short: [], wrist: [], foot: [] })); return s; }, now = new Map<string, string>(), seen = new Map<string, { t: number; x: number; z: number; l: string[] }>(), feet = new Map<string, number[][]>(), worst: { v: number; s: string }[] = [];
let clock = 0; men.dev.done = (p, side, w, d) => { const k = now.get(p.id); if (!k || w < 0.99) return; const s = of(`${k} ${side}`); s.arm.push(d.far * 100); s.short.push(d.short * 100); s.wrist.push(d.wrist); worst.push({ v: Math.max(d.far, 5 * d.short) * 100, s: `${p.id} ${k} ${side} at ${clock.toFixed(1)} s wrist ${d.wrist.toFixed(0)} short ${(d.short * 100).toFixed(1)}` }); };
let t0 = -1, was = 0;
run(year as "1913", Number(seconds), (f: StageFrame) => {
  if (t0 < 0) { t0 = f.t; was = f.t - 16; } const dt = (f.t - was) / 1000; was = f.t; clock = (f.t - t0) / 1000; now.clear();
  for (const p of f.men) { const h = p.handling; if (h && PART.test(h.part)) { const k = `${h.part}${/^wheel/.test(h.part) ? "" : ` ${h.slot}`} ${h.phase}`; now.set(p.id, k); const q = `${p.id} ${h.part} ${h.at} slot ${h.slot} car ${h.carId}`; let o = seen.get(q); if (!o) seen.set(q, (o = { t: clock, x: p.x, z: p.z, l: [] })); if (!o.l.at(-1)?.startsWith(h.phase)) o.l.push(`${h.phase}@${clock.toFixed(1)}`); } }
  men.update({ ...f, dt, speed: 1 }); const D = men.dev.crowd.data, st = men.dev.crowd.stride * 4, P = men.dev.crowd.h.bones * 12 + 40;
  for (const p of f.men) {
    const k = now.get(p.id), m = k ? men.dev.slotOf(p.id) : null; if (!m || !k) { feet.delete(p.id); continue; }
    const o = m.slot * st, X = D[o + P], Z = D[o + P + 2], h = p.handling!, H = holding(h, p, f.cars.find((c) => c.id === h.carId) ?? null);
    for (const side of ["L", "R"] as const) { const g = side === "L" ? H.left : H.right; if (g && g.w > 0.99) { const q = palmOf(D, o, m.body, side); of(`${k} ${side}`).palm.push(Math.hypot(q[0] + X - g.p[0], q[1] + p.y - g.p[1], q[2] + Z - g.p[2]) * 100); } }
    const l: number[][] = []; for (const s of ["L", "R"] as const) for (const [b, q] of [["foot", "heel"], ["toe", "ball"]] as const) { const v = at(D, o + LEG_BONES[s][b] * 12, LEGS[m.body][s][q]); l.push([v[0] + X, v[1], v[2] + Z]); }
    const a = feet.get(p.id); feet.set(p.id, l); if (!a || dt <= 0) continue; let slow = 9; l.forEach((v, i) => { if (v[1] < 0.045 && a[i][1] < 0.045) slow = Math.min(slow, Math.hypot(v[0] - a[i][0], v[2] - a[i][2]) / dt); }); if (slow < 9) of(k).foot.push(slow * 100);
  }
}, {});
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; }, c = (a: number[]) => (a.length ? [0.5, 0.9, 1].map((p) => q(a, p).toFixed(1).padStart(6)).join("") : "     -     -     -");
console.log("p50 p90 max".padEnd(24), "palm to grip, cm  ", "arm moved, cm     ", "arm too short, cm ", "wrist, degrees    ", "standing foot, cm/s"); for (const [k, s] of [...S].sort((a, b) => a[0].localeCompare(b[0]))) console.log(k.padEnd(24), c(s.palm), "", c(s.arm), "", c(s.short), "", c(s.wrist), "", c(s.foot));
worst.sort((a, b) => b.v - a.v); console.log(worst.filter((w, i) => worst.findIndex((q) => q.s.slice(0, 22) === w.s.slice(0, 22)) === i).slice(0, 12).map((w) => `${w.v.toFixed(1)} cm ${w.s}`).join("\n")); for (const [k, o] of [...seen].slice(0, 12)) console.log(k, o.x.toFixed(1), o.z.toFixed(1), o.l.join(" "));
