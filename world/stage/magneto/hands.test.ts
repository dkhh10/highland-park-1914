import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { beforeAll, describe, expect, it } from "vitest";
import { loadScenarioFiles } from "../../../sim/node/files";
import { Crowd } from "../men/crowd";
import { looksFor } from "../men/looks";
import { Crew } from "./crew";
import { add, hold, HOLDS, mv, pads, solve, WHEEL, type HoldName, type Side, type V } from "./hand";
import { Shop } from "./jobs";
import { BOLT, BRACE, DRIVER, FIRST, MEN, PLAN, SECONDS, type State } from "./plan";
import { record, type Track } from "./timeline";

const say = (...a: unknown[]): void => { if (process.env.ARMS_LOG) appendFileSync(process.env.ARMS_LOG, a.join(" ") + "\n"); };
const FROM = { A: 6, B: 27.6 }, LONG = 14, DT = 1 / 15;
const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
let crowd: Crowd; beforeAll(async () => { const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real; }, 60000);
const far = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

it("the table of holds is what is worked out", { timeout: 120_000 }, () => { for (const b of ["A", "B", "C", "D"]) for (const s of ["L", "R"] as const) for (const n of HOLDS) { const h = hold(b, s, n), w = solve(b, s, n); h.b.forEach((v, i) => expect(v).toBeCloseTo(w.b[i], 4)); h.at.forEach((v, i) => expect(v).toBeCloseTo(w.at[i], 5)); } });
describe.each(["A", "B"] as const)("magneto line, state %s", (state: State) => {
  const q = loadScenarioFiles(`magneto_${state}`), track: Track = record(state, q.scenario, q.tables, FIRST[state], MEN, SECONDS), shop = new Shop(state, track), P = PLAN[state], times = Array.from({ length: Math.round(LONG / DT) }, (_, i) => FROM[state] + i * DT);
  /** From a man's own axes: he stands at his place, a step from its middle now and then (D430, D432). */
  const world = (k: number, p: V, t: number): V => { const f = shop.facing(k); return [shop.place(k, t) - f * p[0], p[1], f * (P.stand - p[2])]; };
  /** Point of his tool, in his own axes. */
  const onBolt = (k: number, t: number): V => { const o = shop.jobs[k].tool!(t); return add(o.p, mv(o.q, [0, state === "A" ? -BRACE.tip : -DRIVER.tip, 0])); };
  it("reads the times off the simulation: every part is let go inside the operation that sets it", () => {
    shop.jobs.forEach((j, k) => { for (const h of j.held) { const o = track.ops[k].find((x) => !x.push && x.unit === h.unit)!; expect(h.t0).toBeGreaterThanOrEqual(o.start); expect(h.t1).toBeLessThanOrEqual(o.end); } });
  });
  it("a hand at work is where the work is (within 3 mm; empty hands on their way are only reported), and no wheel moves or turns without a hand on its rim, the chain, or the driver that stands on one of its bolts with both hands on it", () => {
    const crew = new Crew(crowd, shop, state), miss: string[] = [], loose: string[] = []; let worst = 0; const before = new Map<number, [number, number]>();
    let was: [V, number][] = []; for (const t of times) {
      crew.pose(t, { x: 0, z: 0 }); const on = (): [V, number][] => crew.men.flatMap((m, k) => (["L", "R"] as const).filter((s) => shop.aim(k, s, t).hold === "rim" || shop.aim(k, s, t).was === "rim").map((s): [V, number] => [world(k, m.solved[s].tcp, t), t]));
      crew.men.forEach((m, k) => { for (const s of ["L", "R"] as const) { const e = far(m.solved[s].tcp, shop.aim(k, s, t).p); worst = Math.max(worst, e); const g = shop.aim(k, s, t), empty = g.hold === "open" || (g.was === "open" && g.k < 1); if (e > 0.003 && !empty) miss.push(`${shop.number[k]} ${s} ${t.toFixed(2)} ${(e * 1000).toFixed(0)} mm ${shop.aim(k, s, t).hold}`); } });
      for (const u of shop.units) {
        const x = shop.wheelX(u, t) - (state === "B" ? track.speed * t : 0), y = shop.wheelYaw(u, t), b = before.get(u); before.set(u, [x, y]); if (!b || (Math.abs(x - b[0]) < 1e-4 && Math.abs(y - b[1]) < 1e-3) || !(Math.abs(shop.wheelX(u, t) - shop.x[3]) < (shop.x[6] - shop.x[0]) / 2 - 0.2)) continue;
        if (shop.led.some((l) => l.unit === u && t > l.t0 && t - DT < l.t1 && far(world(l.k, onBolt(l.k, t), t), [shop.wheelX(u, t), P.rail + WHEEL.magnets, 0]) < WHEEL.bolt + 0.02 && (["L", "R"] as const).every((s) => /^(bar|crank)$/.test(shop.aim(l.k, s, t).hold)))) continue;
        const rims = [...was, ...on()]; if (!rims.some(([p, h]) => Math.abs(far(p, [shop.wheelX(u, h), P.rail + WHEEL.rim, 0]) - WHEEL.r) < 0.02)) loose.push(`${u} ${t.toFixed(2)}`);
      }
      was = on();
    }
    console.log(state, "worst hand", (worst * 1000).toFixed(1), "mm;", miss.length, "over 3 mm", miss.slice(0, 12), "wheels", loose.slice(0, 12)); expect(loose).toEqual([]); expect(miss.length).toBe(0);
  });
  it("the back does not bob: while he works it moves at most 30 degrees (45 with a tool that he fetches and lays down), never faster than 160 degrees a second; waiting he stands up", () => {
    const crew = new Crew(crowd, shop, state), lo = shop.jobs.map(() => 9), hi = shop.jobs.map(() => -9); let step = 0, at = ""; const last: number[] = []; for (const t of times) { crew.pose(t, { x: 0, z: 0 }); crew.men.forEach((m, k) => { const p = m.solved.pitch; if (shop.standing(k, t).wait < 0.01) { lo[k] = Math.min(lo[k], p); hi[k] = Math.max(hi[k], p); } if (last[k] !== undefined) { const v = Math.abs(p - last[k]) / DT; if (v > step) { step = v; at = `${shop.number[k]} ${t.toFixed(2)}`; } }; last[k] = p; }); }
    say(state, "back, degrees from/to", lo.map((v, k) => `${shop.number[k]}: ${(v * 57.3).toFixed(0)}/${(hi[k] * 57.3).toFixed(0)}`).join(" "), "fastest", (step * 57.3).toFixed(0), "deg/s", at); shop.jobs.forEach((j, k) => expect((hi[k] - lo[k]) * 57.3, `station ${shop.number[k]}`).toBeLessThan(j.tool ? 45 : 30)); expect(step * 57.3).toBeLessThan(160);
  });
  it("a part lies where the hand left it: no jump over 6 mm when it is let go", () => {
    const crew = new Crew(crowd, shop, state), jumps: string[] = [];
    shop.jobs.forEach((j, k) => { for (const h of j.held) { if (h.t1 < FROM[state] || h.t1 > FROM[state] + LONG) continue; crew.pose(h.t1 - 1e-4, { x: 0, z: 0 }); const p = crew.men[k].solved[h.side].tcp;
      const to = h.kind === "magnet" ? shop.spot(k, h.unit, h.i, 0.1214, WHEEL.seat + 0.009, h.t1) : h.kind === "spool" ? shop.spot(k, h.unit, h.i + 0.5, WHEEL.hole, WHEEL.rim + 0.009, h.t1) : h.kind === "bolt" ? shop.spot(k, h.unit, h.i, WHEEL.bolt, WHEEL.magnets + BOLT.washer + shop.twirl.get(`${h.unit}:${h.i}`)!.high + BOLT.grip - BOLT.shank, h.t1) : null; if (to && far(to, p) > 0.006) jumps.push(`${shop.number[k]} ${h.kind} ${h.t1.toFixed(2)} ${(far(to, p) * 1000).toFixed(0)} mm`); } });
    console.log(state, jumps.slice(0, 10)); expect(jumps).toEqual([]);
  });
  it("hands keep to the pace of hands", () => {
    const fast: string[] = []; for (let k = 0; k < MEN; k++) for (const s of ["L", "R"] as const) { let p = shop.aim(k, s, times[0]).p, top = 0, at = 0; for (let t = times[0]; t < times[times.length - 1]; t += 1 / 60) { const n = shop.aim(k, s, t).p, v = far(n, p) * 60; if (v > top) { top = v; at = t; } p = n; } if (top > 3.5) fast.push(`${shop.number[k]} ${s} ${top.toFixed(1)} m/s at ${at.toFixed(2)}`); } console.log(state, fast); expect(fast).toEqual([]);
  });
});
it("small parts are pinched: thumb and fingers as far apart as the part is thick (within 1.5 mm)", () => {
  for (const b of ["A", "B", "C", "D"]) for (const s of ["L", "R"] as Side[]) for (const [n, w] of [["bolt", 0.0152], ["washer", 0.0222], ["magnet", 0.096]] as [HoldName, number][]) { const h = hold(b, s, n), p = pads(b, s, h.b), mid: V = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2, (p[1][2] + p[2][2]) / 2]; expect(Math.abs(far(p[0], mid) - w)).toBeLessThan(0.0015); }
}, 60000);
