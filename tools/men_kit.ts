// The dash of 1913 from the floor to the car (world/stage/kit.ts) as the man sees it, frame by frame, for the clips (world/blender/stage/men/kitclips.py).
//   npx tsx tools/men_kit.ts [out.json]
import { writeFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import type { CarPose, HandlingPhase } from "../world/stage/contract";
import { NORTH } from "../world/stage/core/plan";
import { FETCH } from "../world/stage/fetch";
import { holding, type Palm, type Spot } from "../world/stage/handling";
import { atKit, KIT_STEPS, PUTS, TAKES } from "../world/stage/kit";
import { poseIn } from "./men_pose";
type V3 = [number, number, number];
const out: Record<string, unknown> = {}, FPS = 30, car = { id: 1, x: 0, y: 0, z: 0, heading: NORTH, stage: "wheels", rolled: 0 } as unknown as CarPose;
for (const [clip, phases, man] of [["lift", ["reach", "grip", "lift"], atKit(car, TAKES)], ["seat", ["seat", "release"], atKit(car, PUTS)]] as [string, (keyof typeof KIT_STEPS)[], Spot][]) {
  const s = Math.sin(man.heading), c = Math.cos(man.heading), turn = (v: readonly number[]): V3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], seen = (p: readonly number[]): V3 => turn([p[0] - man.x, p[1], p[2] - man.z]), palm = (p: Palm | null) => p && { p: seen(p.p), out: turn(p.out), fingers: turn(p.fingers), w: p.w };
  const total = phases.reduce((a, p) => a + KIT_STEPS[p], 0), at: Record<string, [number, number]> = {}; let t0 = 0; for (const p of phases) { at[p] = [t0, t0 + KIT_STEPS[p]]; t0 += KIT_STEPS[p]; }
  const frames = Array.from({ length: Math.round(total * FPS) + 1 }, (_, i) => {
    const t = Math.min(total - 1e-6, i / FPS), [phase, [a, b]] = Object.entries(at).find(([, [, e]]) => t < e)! as [HandlingPhase, [number, number]], h = holding({ phase, u: (t - a) / (b - a), at: "kit", part: "dash" }, man, car), m = h.m!, M = FETCH.dash.mid, corner = (x: number, y: number) => seen(new THREE.Vector3(M[0] + x, M[1] + y, M[2]).applyMatrix4(m).toArray());
    return { phase, left: palm(h.left), right: palm(h.right), m: poseIn(h, man), mid: corner(0, 0), box: [corner(-0.35, -0.3), corner(0.35, -0.3), corner(0.35, 0.22), corner(-0.35, 0.22)] };
  });
  out[clip] = { seconds: total, phases: at, frames };
  const f = (p: V3) => p.map((x) => x.toFixed(2)).join(" "); for (let i = 0; i < frames.length; i += 9) { const q = frames[i]; console.log(clip, q.phase, "mid", f(q.mid), "| left", f(q.left!.p), "out", f(q.left!.out), "| right", f(q.right!.p), "out", f(q.right!.out), "fingers", f(q.right!.fingers)); }
}
writeFileSync(process.argv[2] ?? "build/men/cache/handle_kit.json", JSON.stringify(out));
