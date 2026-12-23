// The way of the heavy parts of 1913 (world/stage/crew.ts) as each of its men sees it, frame by frame, for the clips (world/blender/stage/men/crewclips.py).
//   npx tsx tools/men_crew.ts [out.json]
import { writeFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import type { HandlingPhase } from "../world/stage/contract";
import { aside, crewSpot, CREW_STEPS, CREWED, type CrewPart } from "../world/stage/crew";
import { holding, type Palm } from "../world/stage/handling";
import { poseIn } from "./men_pose";
type V3 = [number, number, number];
const out: Record<string, unknown> = {}, FPS = 30, car = { id: 1, x: 0, y: 0, z: 0, heading: 0 } as never, JOBS: [CrewPart, number][] = [["motor", 0], ["motor", 1], ["motor", 2], ["motor", 3], ["front_axle", 0], ["rear_axle", 0], ["rear_axle", 1], ["frame", 0], ["frame", 1], ["frame", 2]];
for (const [part, slot] of JOBS) for (const [clip, phases, way] of [["lift", ["reach", "grip", "lift"], 0], ["move", ["move"], 0.5], ["seat", ["seat", "release"], 1]] as [string, HandlingPhase[], number][]) {
  if (part === "motor" && slot === 3 && clip !== "seat") continue;
  const man = crewSpot(part, slot, car, way); if (clip === "move") { const [ahead, left] = aside(part, slot, way), S = Math.sin(car.heading), C = Math.cos(car.heading); man.x -= ahead * S + left * C; man.z -= ahead * C - left * S; }   // the clip is the plain hold; a step aside on the way is for the arms at run time
  const s = Math.sin(man.heading), c = Math.cos(man.heading), turn = (v: readonly number[]): V3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], seen = (p: readonly number[]): V3 => turn([p[0] - man.x, p[1], p[2] - man.z]), palm = (p: Palm | null) => p && { p: seen(p.p), out: turn(p.out), fingers: turn(p.fingers), w: p.w };
  const len = (p: HandlingPhase) => (p === "move" ? 1 / FPS : CREW_STEPS[p as keyof typeof CREW_STEPS]), total = phases.reduce((a, p) => a + len(p), 0), at: Record<string, [number, number]> = {}; let t0 = 0; for (const p of phases) { at[p] = [t0, t0 + len(p)]; t0 += len(p); }
  const frames = Array.from({ length: Math.round(total * FPS) + 1 }, (_, i) => { const t = Math.min(total - 1e-6, i / FPS), [phase, [a, b]] = Object.entries(at).find(([, [, e]]) => t < e)! as [HandlingPhase, [number, number]], h = holding({ phase, u: phase === "move" ? 0.5 : (t - a) / (b - a), at: "", part, slot }, man, car); return { phase, left: palm(h.left), right: palm(h.right), m: poseIn(h, man), mid: seen(new THREE.Vector3(...CREWED[part].mid).applyMatrix4(h.m!).toArray()) }; });
  out[`${part === "motor" ? "" : `${part}_`}${slot}_${clip}`] = { seconds: total, phases: at, frames }; const f = (p: V3) => p.map((x) => x.toFixed(2)).join(" "); for (const i of [0, frames.length - 1]) { const q = frames[i]; console.log(part, slot, clip, q.phase, "L", q.left && f(q.left.p), "out", q.left && f(q.left.out), "fin", q.left && f(q.left.fingers), "| R", q.right && f(q.right.p), "out", q.right && f(q.right.out)); }
}
writeFileSync(process.argv[2] ?? "build/men/cache/handle_crew.json", JSON.stringify(out));
