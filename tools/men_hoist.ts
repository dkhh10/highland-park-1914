// The motor of 1914 on its hoist (world/stage/hoist.ts) as the man at its tail sees it, picture by picture, for the clip (world/blender/stage/men/hoistclips.py).
//   npx tsx tools/men_hoist.ts [out.json]
import { writeFileSync } from "node:fs";
import type { CarPose, HandlingPhase } from "../world/stage/contract";
import { B, carYOnRail, NORTH, ZONES } from "../world/stage/core/plan";
import { holding, type Palm } from "../world/stage/handling";
import { DROP, dropPhase, handChain, hoistSpot } from "../world/stage/hoist";
import { poseIn } from "./men_pose";
type V3 = [number, number, number];
/** Seconds of the clip for each phase: the long lowering is told in fewer pictures and stretched again when it plays. */
const LEN: [HandlingPhase, number, number, number][] = [["reach", 0.7, 0, DROP.reach], ["move", 2.6, DROP.reach, DROP.across], ["seat", 3.4, DROP.across, DROP.down], ["release", 0.7, DROP.down, DROP.unhook]], FPS = 30, line = 0;
const carAt = (a: number) => ({ id: 1, x: B.lineX[line], y: carYOnRail(line), z: B.southZ - ZONES[10].startM - a, heading: NORTH, stage: "motor", rolled: 0 }) as unknown as CarPose;
const seenBy = (man: { x: number; z: number; heading: number }) => { const s = Math.sin(man.heading), c = Math.cos(man.heading), turn = (v: readonly number[]): V3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; return { turn, point: (p: readonly number[]): V3 => turn([p[0] - man.x, p[1], p[2] - man.z]) }; };
const total = LEN.reduce((a, q) => a + q[1], 0), at: Record<string, [number, number]> = {}; let t0 = 0; for (const [p, s] of LEN) { at[p] = [t0, t0 + s]; t0 += s; }
const way = (t: number): number => { for (const [p, s, a, b] of LEN) if (t < at[p][1]) return a + (b - a) * Math.min(1 - 1e-6, (t - at[p][0]) / s); return DROP.unhook - 1e-6; };
const first = hoistSpot(0, carAt(0), 0), from = seenBy(first), frames = Array.from({ length: Math.round(total * FPS) + 1 }, (_, i) => {
  const a = way(Math.min(total - 1e-6, i / FPS)), car = carAt(a), man = hoistSpot(0, car, a), q = dropPhase(a)!, e = seenBy(man), h = holding({ part: "hoist_motor", at: "", slot: 0, phase: q.phase, u: q.u }, man, car), palm = (p: Palm | null) => p && { p: e.point(p.p), out: e.turn(p.out), fingers: e.turn(p.fingers), w: p.w };
  return { phase: q.phase, left: palm(h.left), right: palm(h.right), m: poseIn(h, man), mid: e.point([h.x, h.y + 0.6, h.z]), man: { p: from.point([man.x, 0, man.z]), yaw: man.heading - first.heading } };
});
// the man at the chain: height and distance of his hands, middle of their way
let lo = 9, hi = -9, ahead = 0; for (let a = DROP.lower; a < DROP.down; a += 0.0005) { const car = carAt(a), man = hoistSpot(1, car, a), e = seenBy(man); for (const p of handChain(car).hands) { const q = e.point(p); lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); if (a > DROP.seat) ahead = q[2]; } }
const f = (p: V3) => p.map((x) => x.toFixed(2)).join(" "); for (let i = 0; i < frames.length; i += 24) { const q = frames[i]; console.log((i / FPS).toFixed(1), q.phase, "man", f(q.man.p), (q.man.yaw * 57.3).toFixed(0), "L", f(q.left!.p), "out", f(q.left!.out), "R", f(q.right!.p), "w", q.left!.w.toFixed(2)); } console.log("chain", { lo, hi, ahead });
writeFileSync(process.argv[2] ?? "build/men/cache/handle_hoist.json", JSON.stringify({ lead: { seconds: total, phases: at, frames }, chain: { lo, hi, ahead } }));
