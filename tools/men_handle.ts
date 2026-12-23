// Samples the table of parts in a man's hands (world/stage/handling.ts) for the clips of the men: npx tsx tools/men_handle.ts [out.json]
// Everything is seen from the place where he stands while he lifts: x to his left, y up, z ahead (m); 30 frames a second.
import { writeFileSync } from "node:fs";
import type { HandlingPhase } from "../world/stage/contract";
import { facing, footing, holding, hubOf, STEPS, WHEEL, type Job, type Palm, type Spot, type V3 } from "../world/stage/handling";

// made for the lowest hub in the hall (rear, lines 1 and 3): for a higher one the arms only bend more, a longer reach they do not have
const at = "fr", LOWEST = 0.657, car = { x: 0, y: 0, z: 0, heading: Math.PI }; for (let i = 0; i < 30; i++) car.y += LOWEST - hubOf(car, at)[1];
const hub = hubOf(car, at), job: Job = { at, heading: car.heading, hub: { x: hub[0], z: hub[2] }, nut: { x: hub[0], z: hub[2] }, row: { x: hub[0] + (hub[0] > 0 ? 1.2 : -1.2), z: hub[2] - 2 } };
import { poseIn } from "./men_pose";
const home = footing(job, "lift", 0.5), s0 = Math.sin(home.heading), c0 = Math.cos(home.heading);
const turn = (v: readonly number[]): V3 => [v[0] * c0 - v[2] * s0, v[1], v[0] * s0 + v[2] * c0], seen = (p: readonly number[]): V3 => turn([p[0] - home.x, p[1], p[2] - home.z]);
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), palm = (p: Palm | null) => p && { p: seen(p.p), out: turn(p.out), fingers: turn(p.fingers), w: p.w };
const phases: Record<string, [number, number]> = {}, frames: object[] = []; let t0 = 0;
for (const s of STEPS.wheel) if (["regrip", "lift", "seat", "release"].includes(s.phase)) { phases[s.phase] = [t0, t0 + s.s]; t0 += s.s; }
for (let i = 0; i <= Math.round(t0 * 30); i++) {
  const t = Math.min(t0 - 1e-6, i / 30), [phase, [a, b]] = Object.entries(phases).find(([, [, e]]) => t < e)!, u = (t - a) / (b - a), man: Spot = footing(job, phase as HandlingPhase, u), h = holding({ phase: phase as HandlingPhase, u, at }, man, car);
  frames.push({ t: i / 30, phase, u, man: { p: seen([man.x, 0, man.z]), yaw: wrap(man.heading - home.heading) }, hub: seen([h.x, h.y, h.z]), left: palm(h.left), right: palm(h.right), m: poseIn(h, man) });
}
writeFileSync(process.argv[2] ?? "build/men/cache/handle_wheel.json", JSON.stringify({ at, seconds: t0, phases, hub: seen(hub), facing: facing(at), r: WHEEL.r, frames }));
const f = frames as any[]; for (const i of [0, 8, 16, 24, 28, 36, 48, 60, 80, 95]) if (f[i]) console.log(f[i].phase, f[i].u.toFixed(2), "man", f[i].man.p.map((x: number) => x.toFixed(2)).join(" "), ((f[i].man.yaw * 180) / Math.PI).toFixed(0), "hub", f[i].hub.map((x: number) => x.toFixed(2)).join(" "), "L", f[i].left?.w.toFixed(2), f[i].left?.p.map((x: number) => x.toFixed(2)).join(" "), "R", f[i].right?.w.toFixed(2), f[i].right?.p.map((x: number) => x.toFixed(2)).join(" "));
