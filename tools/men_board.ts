// How the driver of 1914 gets on (world/stage/board.ts) as he sees it, picture by picture, for the clips (world/blender/stage/men/boardclips.py).
//   npx tsx tools/men_board.ts [out.json]
import { writeFileSync } from "node:fs";
import type { HandlingPhase } from "../world/stage/contract";
import { boarding, boardSpot, BOARD_STEPS, onBoard } from "../world/stage/board";
import type { Palm } from "../world/stage/handling";
type V3 = [number, number, number];
const FPS = 30, out: Record<string, unknown> = {}, car = { x: 0, y: 0, z: 0, heading: 0 }, phases = Object.keys(BOARD_STEPS) as HandlingPhase[], len = (p: HandlingPhase) => BOARD_STEPS[p as keyof typeof BOARD_STEPS];
for (const at of ["l", "r"] as const) {
  const total = phases.reduce((a, p) => a + len(p), 0), when: Record<string, [number, number]> = {}; let t0 = 0; for (const p of phases) { when[p] = [t0, t0 + len(p)]; t0 += len(p); }
  const frames = Array.from({ length: Math.round(total * FPS) + 1 }, (_, i) => {
    const t = Math.min(total - 1e-6, i / FPS), [phase, [a, b]] = Object.entries(when).find(([, [, e]]) => t < e)! as [HandlingPhase, [number, number]], u = (t - a) / (b - a), man = boardSpot(at, car, phase, u), q = boarding(at, phase, u), h = onBoard({ phase, u, at }, man, car);
    const s = Math.sin(man.heading), c = Math.cos(man.heading), turn = (v: readonly number[]): V3 => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], seen = (p: readonly number[]): V3 => turn([p[0] - man.x, p[1] - man.y, p[2] - man.z]), palm = (p: Palm | null) => p && { p: seen(p.p), out: turn(p.out), fingers: turn(p.fingers), thick: p.thick, w: p.w };
    return { phase, p: q.p, turn: q.turn, hips: seen(q.hips), first: seen(q.first.p), second: seen(q.second.p), left: palm(h.left), right: palm(h.right) };
  });
  out[at] = { seconds: total, phases: when, frames }; const f = (p: V3) => p.map((x) => x.toFixed(2)).join(" "); for (let i = 0; i < frames.length; i += 14) { const q = frames[i]; console.log(at, (i / FPS).toFixed(1), q.phase, (q.turn * 57.3).toFixed(0), "hips", f(q.hips), "first", f(q.first), "second", f(q.second), "L", f(q.left!.p), q.left!.w.toFixed(1), "R", f(q.right!.p), q.right!.w.toFixed(1)); }
}
writeFileSync(process.argv[2] ?? "build/men/cache/handle_board.json", JSON.stringify(out));
