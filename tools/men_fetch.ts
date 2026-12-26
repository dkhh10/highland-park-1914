// The way of tank and radiator (world/stage/fetch.ts) as the man sees it, frame by frame, for the clips (world/blender/stage/men/fetch.py).
//   npx tsx tools/men_fetch.ts [out.json]
import { writeFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import type { CarPose, HandlingPhase } from "../world/stage/contract";
import { B, NORTH, carYOnRail } from "../world/stage/core/plan";
import { atCar, atTable, FETCH, FETCH_STEPS, type FetchPart } from "../world/stage/fetch";
import { holding, type Palm, type Spot } from "../world/stage/handling";
import { poseIn } from "./men_pose";
type V3 = [number, number, number];
const out: Record<string, unknown> = {}, FPS = 30, line = 1, car = { id: 1, x: B.lineX[line - 1], y: carYOnRail(line - 1), z: -130, heading: NORTH, stage: "dash", rolled: 0 } as unknown as CarPose;
for (const part of ["radiator", "tank", "dash"] as FetchPart[]) for (const [clip, phases, man] of [["lift", ["reach", "grip", "lift"], atTable(part, line, 1)], ["hold", ["move"], atCar(part, car, 1)], ["seat", ["seat", "release"], atCar(part, car, 1)]] as [string, HandlingPhase[], Spot][]) {
  const s = Math.sin(man.heading), c = Math.cos(man.heading), turn = (v: readonly number[]): V3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], seen = (p: readonly number[]): V3 => turn([p[0] - man.x, p[1], p[2] - man.z]), palm = (p: Palm | null) => p && { p: seen(p.p), out: turn(p.out), fingers: turn(p.fingers), w: p.w };
  const len = (p: HandlingPhase) => (p === "move" ? 1 / FPS : FETCH_STEPS[p as keyof typeof FETCH_STEPS]), total = phases.reduce((a, p) => a + len(p), 0), at: Record<string, [number, number]> = {}; let t0 = 0; for (const p of phases) { at[p] = [t0, t0 + len(p)]; t0 += len(p); }
  const frames = Array.from({ length: Math.round(total * FPS) + 1 }, (_, i) => {
    const t = Math.min(total - 1e-6, i / FPS), [phase, [a, b]] = Object.entries(at).find(([, [, e]]) => t < e)! as [HandlingPhase, [number, number]], h = holding({ phase, u: (t - a) / (b - a), at: "l", part }, man, car), m = h.m!, corner = (x: number, y: number) => seen(new THREE.Vector3(FETCH[part].mid[0] + x, FETCH[part].mid[1] + y, FETCH[part].mid[2]).applyMatrix4(m).toArray());
    return { phase, left: palm(h.left), right: palm(h.right), m: poseIn(h, man), mid: corner(0, 0), box: [corner(-0.3, -0.22), corner(0.3, -0.22), corner(0.3, 0.22), corner(-0.3, 0.22)] };
  });
  out[`${part}_${clip}`] = { seconds: total, phases: at, frames };
  const f = (p: V3) => p.map((x) => x.toFixed(2)).join(" "); for (const i of [0, Math.round(frames.length * 0.5), Math.round(frames.length * 0.8), frames.length - 1]) { const q = frames[i]; if (q) console.log(part, clip, q.phase, "mid", f(q.mid), "| left", q.left && f(q.left.p), "out", q.left && f(q.left.out), "| right", q.right && f(q.right.p), "out", q.right && f(q.right.out)); }
}
writeFileSync(process.argv[2] ?? "build/men/cache/handle_fetch.json", JSON.stringify(out));
