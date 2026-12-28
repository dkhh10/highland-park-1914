// What moves the wheel (D447, D448): 1913 a man's hands, at the pace of life, 1914 the chain and no hand; the eye stands still while a wheel moves, the row of both years is seen in the same picture; the wheel stays in it and the eye keeps off the men. WHEEL_LOG=<file> writes the worst values.
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { beforeAll, describe, expect, it } from "vitest";
import { Crowd } from "../men/crowd";
import { looksFor } from "../men/looks";
import { ARM_BONES, ARMS } from "../men/palm";
import { Crew } from "./crew";
import { WHEEL, type V } from "./hand";
import { SHOWN, Shop } from "./jobs";
import { JOINTS } from "./joints";
import { PLAN } from "./plan";
import { ends, FEED, OUT } from "./stations";
import { unpack } from "./tracks";
import { Cast, followWheel, NOBODY, ORDER, SHOTS, Steady, UNIT, viewOf as view, WHEEL_SECONDS, type ShotId } from "./wheel";

const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), say = (...a: unknown[]): void => { if (process.env.WHEEL_LOG) appendFileSync(process.env.WHEEL_LOG, a.join(" ") + "\n"); };
let crowd: Crowd; beforeAll(async () => { const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real; }, 60000);
const shopOf = (y: "1913" | "1914"): Shop => { const s = y === "1913" ? "A" : "B"; return new Shop(s, ends(unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${s}.json`), "utf8"))))); };
/** Half thickness of a man round his joints (m): trunk, head, arm. */
const THICK = { trunk: 0.17, head: 0.13, arm: 0.055 };

/** Where the line begins and ends (index.ts, build). */
const lineOf = (s: Shop): { from: number; to: number } => { const n = s.x.length; return s.state === "A" ? { from: s.x[0] - (FEED * PLAN.A.gap) / 2 + 0.225, to: s.at(2 * n - 2 + OUT) - 0.225 } : { from: 0, to: 60 * 0.3048 }; };
const viewOf = (s: Shop, k: ShotId, t: number) => view(lineOf(s), k, t);
/** Whose hands are at the wheel at t (within `more` of its rim). */
const hands = (shop: Shop, unit: number, t: number, more = 0.02): number[] => shop.x.map((_, k) => k).filter((k) => (["L", "R"] as const).some((h) => { const a = shop.aim(k, h, t).p, x = shop.place(k, t) - shop.facing(k) * a[0], z = shop.facing(k) * (PLAN[shop.state].stand - a[2]); return Math.hypot(x - shop.wheelX(unit, t), z) < WHEEL.r + more && Math.abs(a[1] - PLAN[shop.state].rail) < 0.12; }));

const shops = { "1913": shopOf("1913"), "1914": shopOf("1914") };
describe("the scene", () => {
  it("is short, and shows only seconds the room shows", () => { expect(WHEEL_SECONDS).toBeLessThan(20); for (const k of ORDER) { const q = SHOTS[k], [lo, hi] = SHOWN[shops[q.year].state]; expect(q.from).toBeGreaterThan(lo); expect(q.from + q.seconds * q.pace).toBeLessThan(hi - 3); } });
  it("1913 is seen at the pace of life; when time runs faster the sign says so, all the time; and no shutter is open while a hand pushes (F197, F198)", () => { for (const k of ORDER) for (let s = 0; s <= SHOTS[k].seconds; s += 0.1) { const v = viewOf(shops[SHOTS[k].year], k, s); expect(v.fast).toBe(v.rate !== 1); expect(v.fast).toBe(k === "chain"); if (k !== "chain") expect(v.shutter).toBe(0); } });
  it("the wheel lies in the same part of the picture and about as large when the hand has left it and when the chain has it", () => {
    const at = (k: ShotId, s: number) => { const y = SHOTS[k].year, S = shops[y], v = viewOf(S, k, s), c = new THREE.PerspectiveCamera(v.fov, 16 / 9, 0.05, 50); c.position.set(...v.eye); c.lookAt(...v.look); c.updateMatrixWorld(); const x = S.wheelX(UNIT[y], v.plant), p = (d: number) => new THREE.Vector3(x + d, PLAN[S.state].rail, 0).project(c); return { x: p(0).x, y: p(0).y, w: p(WHEEL.r).x - p(-WHEEL.r).x }; };
    const a = at("push", SHOTS.push.seconds), b = at("chain", 0); expect(Math.abs(a.x - b.x)).toBeLessThan(0.16); expect(Math.abs(a.y - b.y)).toBeLessThan(0.1); expect(b.w / a.w).toBeGreaterThan(0.8); expect(b.w / a.w).toBeLessThan(1.25);
  });
});
describe.each(["row", "push"] as const)("%s, 1913", (k) => {
  const shop = shops["1913"], q = SHOTS[k], unit = UNIT["1913"], mine = shop.shoves.flatMap((l, m) => l.filter((g) => (g.out === unit || g.come === unit) && g.t1 > q.from && g.t0 < q.from + q.seconds).map((g) => ({ ...g, m })));
  it("the wheel lies, goes on once, in a man's push with his hand on it, and lies again; the eye stands still", () => {
    const t0 = Math.min(...mine.map((g) => g.t0)), t1 = Math.max(...mine.map((g) => g.t1)); say(k, "push", (t0 - q.from).toFixed(2), (t1 - q.from).toFixed(2)); expect(t0 - q.from).toBeGreaterThan(1.5); expect(q.from + q.seconds - t1).toBeGreaterThan(0.35); expect(t1 - t0).toBeLessThan(1.2);
    for (let t = t0; t < t1; t += 1 / 30) expect(hands(shop, unit, t).some((m) => mine.some((g) => g.m === m)), `push at ${t.toFixed(2)}`).toBe(true);
    for (let s = 0; s < q.seconds; s += 0.05) { const t = q.from + s; if (Math.abs(shop.wheelX(unit, t + 0.05) - shop.wheelX(unit, t)) > 1e-4) expect(t + 0.05 >= t0 - 1e-6 && t <= t1 + 1e-6, `moves at ${t.toFixed(2)}`).toBe(true); const a = viewOf(shop, k, 0), b = viewOf(shop, k, s); expect([...b.eye, ...b.look, b.fov]).toEqual([...a.eye, ...a.look, a.fov]); }
  });
  if (k === "row") it("all men in the picture push at the same moment", () => { const v = viewOf(shop, k, 0), t = Math.min(...mine.map((g) => g.t0)), seen = shop.x.map((x, m) => [x, m] as const).filter(([x]) => Math.abs(x - v.look[0]) < 1.8); expect(seen.length).toBeGreaterThanOrEqual(4); for (const [, m] of seen) expect(shop.shoves[m].some((g) => Math.abs(g.t0 - t) < 0.15), `man ${m}`).toBe(true); });
});
describe("chain, 1914", () => {
  const shop = shops["1914"], q = SHOTS.chain, unit = UNIT["1914"], [near, up] = q.up!;
  it("the wheel never stops, at one pace; the eye stands still near and from above", () => { let x = -1e9; const at = (s: number) => { const v = viewOf(shop, "chain", s); return [...v.eye, ...v.look, v.fov]; }; for (let s = 0; s <= q.seconds; s += 1 / 30) { const n = shop.wheelX(unit, viewOf(shop, "chain", s).plant); if (x > -1e8) expect(n - x).toBeGreaterThan(0.0025); x = n; const o = s <= near ? at(0) : s >= up ? at(q.seconds) : null; if (o) at(s).forEach((v, i) => expect(v).toBeCloseTo(o[i], 6)); } expect(near).toBeGreaterThan(3); expect(q.seconds - up).toBeGreaterThan(4); });
  it("near: a bare piece of the chain in the picture, and no hand at the wheel behind it nor at the one before it", () => { for (let s = 0; s <= near; s += 0.05) { const v = viewOf(shop, "chain", s), x = shop.wheelX(unit, v.plant), next = Math.min(...shop.units.map((u) => shop.wheelX(u, v.plant)).filter((r) => r > x + 0.01)), u = shop.units.find((r) => shop.wheelX(r, v.plant) === next)!; expect(next - x - 2 * WHEEL.r).toBeGreaterThan(0.2); expect(Math.abs((x + next) / 2 - v.look[0])).toBeLessThan(0.33); expect(hands(shop, unit, v.plant, 0.06), `behind, ${s.toFixed(2)}`).toEqual([]); expect(hands(shop, u, v.plant, 0.06), `before, ${s.toFixed(2)}`).toEqual([]); } });
  it("no hand is at the wheel with the light at any moment of the scene, and at the end it lies before the next man", () => { for (let s = 0; s <= q.seconds; s += 0.05) expect(hands(shop, unit, viewOf(shop, "chain", s).plant), `at ${s.toFixed(2)}`).toEqual([]); const x = shop.wheelX(unit, viewOf(shop, "chain", q.seconds).plant), d = Math.min(...shop.x.map((m) => m - x).filter((m) => m > 0)); say("to the next man", d.toFixed(2)); expect(d).toBeLessThan(0.45); });
  it("from above: at every moment most wheels in the picture have no hand at them, and go on", () => { let least = 1; for (let s = up; s <= q.seconds; s += 0.1) { const v = viewOf(shop, "chain", s), l = shop.units.filter((u) => Math.abs(shop.wheelX(u, v.plant) - v.look[0]) < 2); least = Math.min(least, l.filter((u) => !hands(shop, u, v.plant).length).length / l.length); } say("wheels without a hand, least share", least.toFixed(2)); expect(least).toBeGreaterThan(0.6); });
});
describe.each(ORDER)("the eye, %s", (k) => {
  const y = SHOTS[k].year, shop = shops[y], unit = UNIT[y], P = PLAN[shop.state], NEAR = k === "row" ? -1 : k === "push" ? SHOTS.push.seconds : SHOTS.chain.up![0], up = k === "row" ? -1 : k === "push" ? 1e9 : SHOTS.chain.up![1], END = SHOTS[k].seconds;
  it("it is always in the picture, near never behind a man and from above hidden for a third of the time at most; the eye keeps 0.35 m off the men; no back fills a fifth", () => {
    const crew = new Crew(crowd, shop, shop.state), D = crowd.data, cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 50), q = new THREE.Vector3(), W = 80, H = 45, worst = { edge: 0, near: 9, back: 0, hidden: 0 }, covered: number[] = [], at = { near: "", back: "", hidden: "" };
    for (let s = 0; s <= END; s += 0.2) {
      const v = viewOf(shop, k, s), rail = P.rail; expect(v.eye[1]).toBeGreaterThan(1.2); expect(v.eye[1]).toBeLessThan(3.4); cam.fov = v.fov; cam.position.set(...v.eye); cam.lookAt(...v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const x = shop.wheelX(unit, v.plant), rim: THREE.Vector3[] = [];
      for (let i = 0; i < 24; i++) { q.set(x + WHEEL.r * Math.cos((i * Math.PI) / 12), rail + 0.04, WHEEL.r * Math.sin((i * Math.PI) / 12)); rim.push(q.clone()); q.project(cam); worst.edge = Math.max(worst.edge, Math.abs(q.x), Math.abs(q.y)); }
      const eye = new THREE.Vector3(...v.eye); let gone = 0;
      shop.x.forEach((X, k) => {
        if (Math.abs(X - x) > 3) return; crew.pose(v.plant, { x: v.eye[0], z: v.eye[2] }, k); const { rows, body } = crew.men[k];
        const J = JOINTS[body], p = (b: number, l: readonly number[]): THREE.Vector3 => { const o = rows + b * 12; return new THREE.Vector3(...([0, 4, 8].map((r) => D[o + r] * l[0] + D[o + r + 1] * l[1] + D[o + r + 2] * l[2] + D[o + r + 3]) as V)).add(new THREE.Vector3(shop.place(k, v.plant), 0, shop.facing(k) * P.stand)); };
        const hip = p(0, J[0]), chest = p(4, J[4] ?? J[7]), head = p(7, [0, J[7][1] + 0.08, J[7][2] + 0.05]), balls: [THREE.Vector3, number][] = []; for (let i = 0; i <= 6; i++) balls.push([hip.clone().lerp(chest, i / 6), THICK.trunk]); balls.push([head, THICK.head]); for (let i = 1; i < 5; i++) balls.push([hip.clone().setY(hip.y * (1 - i / 5)), THICK.trunk * 0.9]);
        for (const h of ["L", "R"] as const) { const B = ARM_BONES[h], A = ARMS[body][h], e = p(B.upper, A.elbow), w = p(B.hand, A.wrist); for (let i = 0; i <= 4; i++) balls.push([e.clone().lerp(w, i / 4), THICK.arm]); }
        for (const [c, r] of balls) { const d = c.distanceTo(eye) - r; if (d < worst.near) { worst.near = d; at.near = `man ${k} at ${s.toFixed(1)}`; } }
        if (shop.facing(k) < 0) return; const hit = new Uint8Array(W * H), l = rim.filter((o) => { const dir = o.clone().sub(eye), L = dir.length(); dir.normalize(); return balls.some(([c, r], i) => { if (i > 11) return false; const w = c.clone().sub(eye), a = w.dot(dir); return a > 0 && a < L && w.addScaledVector(dir, -a).length() < r; }); }).length / rim.length;
        for (const [c, r] of balls) { const z = c.clone().applyMatrix4(cam.matrixWorldInverse).z; if (z > -0.1) continue; q.copy(c).project(cam); const ry = (r / -z / Math.tan((v.fov * Math.PI) / 360)) * (H / 2), cx = ((q.x + 1) / 2) * W, cy = ((1 - q.y) / 2) * H; for (let Y = Math.max(0, Math.floor(cy - ry)); Y < Math.min(H, cy + ry); Y++) for (let X = Math.max(0, Math.floor(cx - ry)); X < Math.min(W, cx + ry); X++) if ((X + 0.5 - cx) ** 2 + (Y + 0.5 - cy) ** 2 < ry * ry) hit[Y * W + X] = 1; }
        const share = hit.reduce((a, b) => a + b, 0) / (W * H); if (share > worst.back) { worst.back = share; at.back = `man ${k} at ${s.toFixed(1)}`; } gone += l; if (s <= NEAR && l > worst.hidden) { worst.hidden = l; at.hidden = `man ${k} at ${s.toFixed(1)}`; }
      });
      if (s > up) covered.push(gone);
    }
    const share = covered.filter((c) => c > 0.5).length / Math.max(1, covered.length); if (covered.length) say(k, "more than half hidden from above, share of the time", share.toFixed(2)); say(k, JSON.stringify(worst), JSON.stringify(at)); expect(worst.edge).toBeLessThan(1.05); expect(worst.near, at.near).toBeGreaterThan(0.35); expect(worst.back, at.back).toBeLessThan(0.2); expect(worst.hidden, at.hidden).toBeLessThan(0.15); expect(share).toBeLessThan(0.34);
  }, 300000);
});
it("both rows are seen in the same picture: only one bay of the building lies between", () => {
  const a = lineOf(shops["1913"]), b = lineOf(shops["1914"]), p = view(a, "row", 0), q = view(b, "chain", SHOTS.chain.up![1]); expect(q.fov).toBe(p.fov); expect(q.eye[0] - (b.from + b.to) / 2 - (p.eye[0] - (a.from + a.to) / 2)).toBeCloseTo(6.096, 6); for (const i of [1, 2]) { expect(q.eye[i]).toBeCloseTo(p.eye[i], 6); expect(q.look[i]).toBeCloseTo(p.look[i], 6); }
});
it("the story's men are worked out beforehand without a trace in the crowd that is being shown, and then stand as the line's own men do", async () => {
  const place = { x: 0, z: 0, yaw: Math.PI / 2 }, line = (y: "1913" | "1914") => ({ ...lineOf(shops[y]), place, shop: shops[y] }), room = { men: crowd, lineOf: line, t: { "1913": 0, "1914": 0 }, year: "1913", led: null, line_: line("1913") } as never as import("./index").Room;
  crowd.begin(); crowd.end(); const frame = crowd.frame, data = crowd.data.slice(0, 200000), cast = new Cast(); await cast.prepare(room, async () => undefined); expect(cast.done).toBe(true); expect(crowd.frame).toBe(frame); expect(crowd.data.subarray(0, 200000).every((v, i) => Object.is(v, data[i]))).toBe(true);
  const { v } = cast.lead(room, "push", 0, 0, 1 / 60), c = (room as unknown as { led: { crew: Crew; pace: number; eye: { x: number; z: number } } }).led; c.crew.pose(v.plant - c.pace, c.eye, NOBODY); const t0 = performance.now(); c.crew.pose(v.plant, c.eye); const warm = performance.now() - t0; expect(crowd.frame).toBeGreaterThan(frame);
  const own = new Crew(crowd, shops["1913"], "A", place), w = followWheel(room, "push", 0); own.pose(w.plant - c.pace, w.seen, NOBODY); const t1 = performance.now(); own.pose(w.plant, w.seen); say("first picture, ms", "ready", warm.toFixed(0), "not ready", (performance.now() - t1).toFixed(0)); own.men.forEach((m, i) => { for (const h of ["L", "R"] as const) m.solved[h].tcp.forEach((x, j) => expect(x).toBeCloseTo(c.crew.men[i].solved[h].tcp[j], 6)); });
}, 300000);
it("the clock of the crew is set without a man, and steps are even out of uneven pictures", () => {
  const shop = shops["1914"], crew = new Crew(crowd, shop, "B", { x: 0, z: 0, yaw: 0 }); crew.pose(200, { x: 0, z: 0 }, NOBODY); expect(crew.men.filter(Boolean).length).toBe(0);
  const e = new Steady(); let sum = 0, all = 0; for (let i = 0; i < 600; i++) { const d = i % 50 === 0 ? 0.08 : 0.0167, s = e.step(d); sum += s; all += d; if (i > 100) { expect(s).toBeLessThan(0.0167 * 2); expect(s).toBeGreaterThan(0.008); } } expect(Math.abs(sum - all)).toBeLessThan(0.12);
});
