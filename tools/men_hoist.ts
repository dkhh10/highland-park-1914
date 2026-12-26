// The motor of 1914 on its hoist (world/stage/hoist.ts) as its two men see it, picture by picture, for the clips (world/blender/stage/men/hoistclips.py):
// `lead` the first man at its front end from the pile to the frame, a foot on the rail at last; `gear` the other on the platform.
//   npx tsx tools/men_hoist.ts [out.json]
import { writeFileSync } from "node:fs";
import type { CarPose, HandlingPhase } from "../world/stage/contract";
import { B, carYOnRail, NORTH, ZONES } from "../world/stage/core/plan";
import { holding, type Palm, type Spot } from "../world/stage/handling";
import { CLEAR_OF_HOIST, DROP, dropPhase, FEET, hoistSpot, plankAt } from "../world/stage/hoist";
import { poseIn } from "./men_pose";
type V3 = [number, number, number];
/** Seconds of the clips for each phase. While he lowers they run at two thirds of the pictures: hand and chain stay together, for both go by the way of the car. */
const FPS = 30, V = 0.03, line = 0, z0 = B.southZ - ZONES[10].startM, long = (a: number, b: number): number => ((b - a) / V) * 0.667, D = DROP;
const PARTS: Record<"lead" | "gear", { slot: 0 | 1; len: [HandlingPhase, number, number, number][] }> = {
  lead: { slot: 0, len: [["reach", 0.7, 0, D.reach], ["move", 3, D.reach, D.across], ["regrip", long(D.across, D.lower), D.across, D.lower], ["seat", long(D.lower, D.down), D.lower, D.down], ["release", (D.free - D.down) / V, D.down, D.free]] },
  gear: { slot: 1, len: [["grip", 0.67, D.take, D.across], ["seat", long(D.across, D.down), D.across, D.down], ["release", (D.unhook - D.down) / V, D.down, D.unhook], ["start", long(D.unhook, CLEAR_OF_HOIST), D.unhook, CLEAR_OF_HOIST]] },
};
const carAt = (a: number) => ({ id: 1, x: B.lineX[line], y: carYOnRail(line), z: z0 - a, heading: NORTH, stage: "motor", rolled: 0 }) as unknown as CarPose;
const seenBy = (man: Spot & { y: number }) => { const s = Math.sin(man.heading), c = Math.cos(man.heading), turn = (v: readonly number[]): V3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; return { turn, point: (p: readonly number[]): V3 => turn([p[0] - man.x, p[1] - man.y, p[2] - man.z]) }; };
function sample(name: keyof typeof PARTS) {
  const { slot, len } = PARTS[name], total = len.reduce((a, q) => a + q[1], 0), at: Record<string, [number, number]> = {}; let t0 = 0; for (const [p, s] of len) { at[p] = [t0, t0 + s]; t0 += s; }
  const way = (t: number): number => { for (const [p, s, a, b] of len) if (t < at[p][1]) return a + (b - a) * Math.min(1 - 1e-6, (t - at[p][0]) / s); return len[len.length - 1][3] - 1e-6; };
  const spot = (a: number): Spot & { y: number } => { const m = hoistSpot(slot, carAt(a), a); return { ...m, y: slot ? plankAt(m.x, m.z) : 0 }; };
  const first = spot(way(0)), from = seenBy(first), frames = Array.from({ length: Math.round(total * FPS) + 1 }, (_, i) => {
    const a = way(Math.min(total - 1e-6, i / FPS)), car = carAt(a), man = spot(a), q = dropPhase(a, slot)!, e = seenBy(man), h = holding({ part: "hoist_motor", at: q.at, slot, phase: q.phase, u: q.u }, man, car), palm = (p: Palm | null) => p && { p: e.point(p.p), out: e.turn(p.out), fingers: e.turn(p.fingers), thick: p.thick, w: p.w };
    return { a, phase: q.phase, left: palm(h.left), right: palm(h.right), m: poseIn(h, man), mid: e.point([h.x, h.y + 0.6, h.z]), man: { p: from.point([man.x, man.y, man.z]), yaw: man.heading - first.heading } };
  });
  const foot = (q: readonly number[], y: number): V3 => from.point([carAt(0).x - q[0], y, z0 - q[1]]);
  const f = (p: V3) => p.map((x) => x.toFixed(2)).join(" "); console.log(name, total.toFixed(2), "s"); for (let i = 0; i < frames.length; i += 12) { const q = frames[i]; console.log((i / FPS).toFixed(1), q.phase, "man", f(q.man.p), (q.man.yaw * 57.3).toFixed(0), "L", f(q.left!.p), "out", f(q.left!.out), "fingers", f(q.left!.fingers), "R", f(q.right!.p), "out", f(q.right!.out), "w", q.left!.w.toFixed(2)); }
  return { seconds: total, phases: at, frames, feet: { rail: foot(FEET.rail, B.railTop?.[line] ?? 0.62), floor: foot(FEET.floor, 0) } };
}
const out = { lead: sample("lead"), gear: sample("gear") }; console.log(out.lead.feet, "car y", carYOnRail(line));
writeFileSync(process.argv[2] ?? "build/men/cache/handle_hoist.json", JSON.stringify(out));
