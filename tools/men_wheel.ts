// What the hands and feet of a man really do while he puts a wheel on: the real men module without a renderer, every corner of the car, some men of every build.
//   npx tsx tools/men_wheel.ts [men per corner, default 8]
// Palm: distance from the skin of the palm to the surface of the tyre (m) while the table says he holds it. Feet: speed over the floor of the heel or ball that bears him, the slowest of those on the floor.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { ManPose, StageFrame } from "../world/stage/contract";
import { footing, holding, hubOf, rollWay, ROLL, STEPS, WHEEL, workPoint, type Job } from "../world/stage/handling";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";
import { palmOf } from "../world/stage/men/reach";

const file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")), real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const load = async () => { const t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); return Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1); };
const men = createModule(load); await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); globalThis.fetch = real; men.dev.all = true;
/** The bare foot stands 26 mm above the floor on its sole; up to 12 mm more counts as standing. */
const DOWN = 0.038;
/** Heel and ball of the sole in the rest pose, from the joints of figure A; the other builds differ by under 2 cm, which moves with the foot. */
const SOLE = { L: { heel: [15, [0.195, 0.0, -0.03]], ball: [16, [0.191, 0.0, 0.17]] }, R: { heel: [39, [-0.195, 0.0, -0.03]], ball: [40, [-0.191, 0.0, 0.17]] } } as const;
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) * p)] : NaN; }, cm = (a: number[]) => [0.5, 0.9, 0.99, 1].map((p) => (q(a, p) * 100).toFixed(1).padStart(6)).join("");
const N = Number(process.argv[2] ?? 8), palms = new Map<string, number[]>(), feet = new Map<string, number[]>(), fix = new Map<string, number[]>(), wrist = new Map<string, number[]>(), worst: { v: number; s: string }[] = [], put = (m: Map<string, number[]>, k: string, v: number) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
let phase = "", who = "", low = 9; men.dev.done = (_p, side, w, d) => { if (w > 0.99) { put(fix, `${phase} ${side}`, d.far); put(wrist, `${phase} ${side}`, d.wrist / 100); worst.push({ v: d.far, s: `${who} ${phase} ${side} short ${(d.short * 100).toFixed(1)} cm wrist ${d.wrist.toFixed(0)}` }); } };
const car = { id: 1, x: 0, y: 0.3295, z: 0, heading: Math.PI }, builds = new Set<string>(); let t0 = 0;
for (const at of ["fr", "fl", "rr", "rl"]) for (let n = 0; n < N; n++) {
  // hub heights of the hall: lines 1 and 3 low, line 2 high (choreoB, carYOnRail)
  car.y = 0; const high = at[0] === "f" ? (n % 2 ? 0.741 : 0.683) : n % 2 ? 0.714 : 0.657; for (let i = 0; i < 30; i++) car.y += high - hubOf(car, at)[1];
  const hub = hubOf(car, at), out = Math.sign(hub[0]), job: Job = { at, heading: car.heading, hub: { x: hub[0], z: hub[2] }, nut: { x: hub[0], z: hub[2] }, row: { x: hub[0] + out * 1.3, z: hub[2] - 1.9 } }, id = `w${n * 7 + 3}`, dt = 1 / 60; men.setYear("1914"); t0 += 1e6;
  let t = 0, px = 0, pz = 0, first = true; const old = new Map<string, THREE.Vector3>();
  for (const s of STEPS.wheel) { const len = s.phase === "roll" ? rollWay(job) / ROLL : s.s;
    for (let k = 0; k < Math.round(len / dt); k++) {
      const u = (k * dt) / len, f = footing(job, s.phase, u), h = holding({ phase: s.phase, u, at }, f, car), hand = { part: `wheel_${at[0]}`, at, slot: 0, crew: 1, phase: s.phase, u, ms: len * 1000, carId: 1 };
      const p: ManPose = { id, x: f.x, y: 0, z: f.z, heading: f.heading, action: "work", reach: "low", op: "chassis.B.op33", progress: 0.5, speed: s.phase === "roll" ? Math.hypot(f.x - px, f.z - pz) / dt : 0, target: workPoint(h, s.phase), carrying: null, handling: hand }; px = f.x; pz = f.z; phase = s.phase; who = `${id} ${at} hub ${high} u ${u.toFixed(2)}`;
      men.update({ year: "1914", t: t0 + t * 1000, speed: 1, paused: false, dt, men: [p], cars: [car as never], trucks: [], piles: [], chains: [], events: [], finished: 0 } as StageFrame); t += dt;
      const m = men.dev.slotOf(id)!, D = men.dev.crowd.data, row = m.slot * men.dev.crowd.stride * 4; builds.add(m.body);
      let slow = 9; for (const side of ["L", "R"] as const) {
        const g = side === "L" ? h.left : h.right; if (g && g.w > 0.99 && h.on !== "car") { const P = palmOf(D, row, m.body, side), dx = P[0] + f.x - h.x, dy = P[1] - h.y, dz = P[2] + f.z - h.z, ax = dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw), az = dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw); put(palms, `${s.phase} ${side}`, Math.hypot(Math.hypot(az, dy) - (WHEEL.r - WHEEL.tyre / 2), ax) - WHEEL.tyre / 2); }
        for (const [name, [b, v]] of Object.entries(SOLE[side])) { const o = row + b * 12, w = new THREE.Vector3(D[o] * v[0] + D[o + 1] * v[1] + D[o + 2] * v[2] + D[o + 3] + f.x, D[o + 4] * v[0] + D[o + 5] * v[1] + D[o + 6] * v[2] + D[o + 7], D[o + 8] * v[0] + D[o + 9] * v[1] + D[o + 10] * v[2] + D[o + 11] + f.z), key = side + name, l = old.get(key); low = Math.min(low, w.y); if (l && !first && w.y < DOWN && l.y < DOWN) slow = Math.min(slow, Math.hypot(w.x - l.x, w.z - l.z) / dt); old.set(key, w); }
      } if (slow < 9) put(feet, s.phase, slow); else if (!first) put(feet, s.phase + " in the air", 0); first = false;
    } }
}
console.log(`${N * 4} wheels, builds ${[...builds].sort().join("")}\npalm to the tyre's surface, cm: p50 p90 p99 max`); for (const [k, l] of palms) console.log(" ", k.padEnd(11), cm(l), l.length);
console.log("way the arm was moved from the clip, cm"); for (const [k, l] of fix) console.log(" ", k.padEnd(11), cm(l)); console.log("bend of the wrist, degrees"); for (const [k, l] of wrist) console.log(" ", k.padEnd(11), cm(l));
console.log("lowest", low.toFixed(3)); console.log("standing heel or ball over the floor, cm/s"); for (const [k, l] of feet) console.log(" ", k.padEnd(11), cm(l), l.length); worst.sort((a, b) => b.v - a.v); console.log(worst.slice(0, 5).map((w) => (w.v * 100).toFixed(1) + " cm " + w.s).join("\n"));
