// How far men and their limbs go from picture to picture while the ride's time runs fast (core/ride.ts), measured on the bones as they are drawn.
//   npx tsx tools/stage_fast.ts [metres, default 7] [--old: without core/fast.ts] [--who: every man of every passage]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageContext } from "../world/stage/contract";
import { Fast } from "../world/stage/core/fast";
import { RIDE } from "../world/stage/core/ride";
import { ridden } from "../world/stage/core/test/ridden";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { calm } from "../world/stage/men/timing";
import { looksFor } from "../world/stage/men/looks";

const FAR = Number(process.argv[2]?.startsWith("--") ? 7 : process.argv[2] ?? 7), old = process.argv.includes("--old"), who = process.argv.includes("--who");
const file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")); globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const t0 = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), load = async () => Crowd.load("crowd.bin", { head: t0(), headN: t0(), arm: t0(), armN: t0(), mac: t0(), mac2: t0(), fabrics: t0() } as never, looksFor, 620, 1);
const men = createModule(load), camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.05, 400);
await men.init({ camera, scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p } as unknown as StageContext);
const C = men.dev.crowd, bones = C.h.bones, JOINTS = { body: [0, [0, 0.95, 0]], "foot": [15, [0.17, 0.072, 0]], "hand": [C.h.arms[C.h.arms.length - 1], [0.6, 1.1, 0]] } as const;
type P = Record<string, THREE.Vector3>;
const last = new Map<string, { t: number; at: P; clip: string }>(), all: Record<string, number[]> = {}, real: Record<string, number[]> = {}, notes: string[] = [];
const fast_ = new Fast();
let year = "", turned = 0, shown = 0;
ridden((s) => {
  if (s.f.year !== year) { men.setYear((year = s.f.year) as never); last.clear(); fast_.clear(); }
  if (s.skipped) { last.clear(); fast_.clear(); }
  const [ex, ey, ez, h, pitch] = s.at, look = new THREE.Vector3(-Math.sin(h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(h) * Math.cos(pitch));
  camera.position.set(ex, ey, ez); camera.lookAt(camera.position.clone().add(look)); camera.updateMatrixWorld();
  const raw = { ...s.f, speed: s.rate, dt: 1 / 60 }, f = old ? raw : fast_.view(raw, RIDE[s.f.year].car); calm.behind = old ? null : s.ride.behind * 1000; men.update(f);
  if (s.changing) return;
  const fast = s.rate > 1.5; if (fast) shown++;
  for (const m of f.men) {
    const dx = m.x - ex, dz = m.z - ez, d = Math.hypot(dx, dz); if (d > FAR || (dx * look.x + dz * look.z) / d < 0.6) { last.delete(m.id); continue; }
    const q = men.dev.slotOf(m.id); if (!q) continue; const o = q.slot * C.stride * 4, D = C.data, R = o + (bones * 3 + 32 / 4 + 8 / 4) * 4, at: P = {};
    for (const [k, [b, r]] of Object.entries(JOINTS)) { const j = o + b * 12; at[k] = new THREE.Vector3(...([0, 4, 8].map((c, i) => D[j + c] * r[0] + D[j + c + 1] * r[1] + D[j + c + 2] * r[2] + D[j + c + 3] + D[R + i]) as [number, number, number])); }
    at.pose = at.hand.clone().sub(at.body);
    const l = last.get(m.id);
    if (l && s.t - l.t < 0.02) for (const k of Object.keys(at)) { const v = at[k].distanceTo(l.at[k]); ((fast ? all : real)[k] ??= []).push(v); if (who && fast && k === "body" && v > 0.15) notes.push(`${year} ${s.t.toFixed(2)} s plant ${s.plant.toFixed(1)} ${m.id} ${l.clip}>${q.clip} ${m.action} body ${v.toFixed(2)} m at ${d.toFixed(1)} m`); }
    if (fast && l && l.clip !== q.clip) turned++;
    last.set(m.id, { t: s.t, at, clip: q.clip });
  }
});
const line = (v: number[]) => { v.sort((a, b) => a - b); const g = (p: number) => v[Math.floor((v.length - 1) * p)].toFixed(3); return `median ${g(0.5)}  p90 ${g(0.9)}  p99 ${g(0.99)}  most ${g(1)}  over 0.15 m: ${v.filter((x) => x > 0.15).length} of ${v.length}`; };
console.log(`${old ? "old" : "new"}: metres per picture at 60 a second, men within ${FAR} m in view; ${shown} fast pictures, ${turned} changes of clip`);
for (const [n, r] of [["fast", all], ["real", real]] as const) for (const k of Object.keys(r)) console.log(`  ${n} ${k.padEnd(5)} ${line(r[k])}`);
notes.forEach((n) => console.log(n));
