// What moves the wheel (D442 to D444): 1913 a man's hands, 1914 the chain and no hand; the eye stands still while the row is seen, both years in the same picture; the wheel stays in it and the eye keeps off the men. WHEEL_LOG=<file> writes the worst values.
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
import { ABOVE, NEAR, NOBODY, PACE, RISE, Steady, TRIP, viewOf as view, WHEEL_SECONDS } from "./wheel";

const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), say = (...a: unknown[]): void => { if (process.env.WHEEL_LOG) appendFileSync(process.env.WHEEL_LOG, a.join(" ") + "\n"); };
let crowd: Crowd; beforeAll(async () => { const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real; }, 60000);
const shopOf = (y: "1913" | "1914"): Shop => { const s = y === "1913" ? "A" : "B"; return new Shop(s, ends(unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${s}.json`), "utf8"))))); };
/** Half thickness of a man round his joints (m): trunk, head, arm. */
const THICK = { trunk: 0.17, head: 0.13, arm: 0.055 };

/** Where the line begins and ends (index.ts, build). */
const lineOf = (s: Shop): { from: number; to: number } => { const n = s.x.length; return s.state === "A" ? { from: s.x[0] - (FEED * PLAN.A.gap) / 2 + 0.225, to: s.at(2 * n - 2 + OUT) - 0.225 } : { from: 0, to: 60 * 0.3048 }; };
const viewOf = (s: Shop, y: "1913" | "1914", t: number) => view(lineOf(s), y, t);
/** Whose hands are at the wheel at t (within `more` of its rim). */
const hands = (shop: Shop, unit: number, t: number, more = 0.02): number[] => shop.x.map((_, k) => k).filter((k) => (["L", "R"] as const).some((h) => { const a = shop.aim(k, h, t).p, x = shop.place(k, t) - shop.facing(k) * a[0], z = shop.facing(k) * (PLAN[shop.state].stand - a[2]); return Math.hypot(x - shop.wheelX(unit, t), z) < WHEEL.r + more && Math.abs(a[1] - PLAN[shop.state].rail) < 0.12; }));

describe.each(["1913", "1914"] as const)("the row of %s", (y) => {
  const shop = shopOf(y), { unit, from } = TRIP[y], P = PLAN[shop.state], up = NEAR + RISE;
  it("only seconds the room shows, time never goes back, and one even pace while the row is seen from above", () => { let p = -1; for (let s = 0; s <= WHEEL_SECONDS; s += 0.05) { const v = viewOf(shop, y, s); expect(v.plant).toBeGreaterThan(p); p = v.plant; if (s > up) expect(v.rate).toBeCloseTo(PACE, 6); } expect(from).toBeGreaterThan(SHOWN[shop.state][0]); expect(p).toBeLessThan(SHOWN[shop.state][1] - 3); });
  it("the eye stands still whenever the wheel is to be seen moving: near, and from above", () => { const at = (s: number) => { const v = viewOf(shop, y, s); return [...v.eye, ...v.look, v.fov]; }; for (let s = 0; s <= WHEEL_SECONDS; s += 0.1) { const o = s <= NEAR ? at(0) : s >= up ? at(WHEEL_SECONDS) : null; if (o) at(s).forEach((v, i) => expect(v).toBeCloseTo(o[i], 6)); } expect(ABOVE).toBeGreaterThanOrEqual(10); });
  if (y === "1913") it("it lies, and goes on only in a man's push; the first one near and at the pace of life with his hand on the wheel, then three at least from above", () => {
    const a = from, b = viewOf(shop, y, WHEEL_SECONDS).plant, rise = viewOf(shop, y, up).plant, mine = shop.shoves.flatMap((l, k) => l.filter((g) => (g.out === unit || g.come === unit) && g.t1 > a && g.t0 < b).map((g) => ({ ...g, k }))).sort((p, q) => p.t0 - q.t0), first = mine[0];
    expect(first.t0).toBeGreaterThan(a + 1); expect(first.t1).toBeLessThan(a + NEAR - 1); expect(viewOf(shop, y, first.t1 - a).rate).toBeCloseTo(1, 6); for (let t = first.t0; t < first.t1; t += 1 / 30) expect(hands(shop, unit, t), `push at ${t.toFixed(2)}`).toContain(first.k);
    const times = [...new Set(mine.filter((g) => g.t0 > rise).map((g) => g.t0.toFixed(1)))]; say(y, "pushes from above at", times.join(" ")); expect(times.length).toBeGreaterThanOrEqual(3);
    for (let t = a; t < b; t += 0.05) if (Math.abs(shop.wheelX(unit, t + 0.05) - shop.wheelX(unit, t)) > 1e-4) expect(mine.some((g) => t + 0.05 >= g.t0 - 1e-6 && t <= g.t1 + 1e-6), `moves at ${t.toFixed(2)}`).toBe(true);
  });
  else {
    it("it never stops", () => { let x = -1e9; for (let s = 0; s <= WHEEL_SECONDS; s += 1 / 30) { const n = shop.wheelX(unit, viewOf(shop, y, s).plant); if (x > -1e8) expect(n - x).toBeGreaterThan(0.0005); x = n; } });
    it("near: a bare piece of the chain in the middle of the picture, and no hand at the wheel behind it nor at the one before it", () => { for (let s = 0; s <= NEAR; s += 0.05) { const v = viewOf(shop, y, s), x = shop.wheelX(unit, v.plant), next = Math.min(...shop.units.map((u) => shop.wheelX(u, v.plant)).filter((q) => q > x + 0.01)), u = shop.units.find((q) => shop.wheelX(q, v.plant) === next)!; expect(next - x - 2 * WHEEL.r).toBeGreaterThan(0.2); expect(Math.abs((x + next) / 2 - v.look[0])).toBeLessThan(0.25); expect(hands(shop, unit, v.plant, 0.06)).toEqual([]); expect(hands(shop, u, v.plant, 0.06)).toEqual([]); } });
    it("no hand is at the wheel with the light when the scene ends", () => { for (let s = WHEEL_SECONDS - 2; s <= WHEEL_SECONDS; s += 0.05) expect(hands(shop, unit, viewOf(shop, y, s).plant), `at ${s.toFixed(2)}`).toEqual([]); });
    it("from above: at every moment most wheels in the picture have no hand at them, and go on", () => { let least = 1; for (let s = up; s <= WHEEL_SECONDS; s += 0.1) { const v = viewOf(shop, y, s), l = shop.units.filter((u) => Math.abs(shop.wheelX(u, v.plant) - v.look[0]) < 2); least = Math.min(least, l.filter((u) => !hands(shop, u, v.plant).length).length / l.length); } say(y, "wheels without a hand, least share", least.toFixed(2)); expect(least).toBeGreaterThan(0.6); });
  }
  it("it is always in the picture, near never behind a man and from above hidden for a third of the time at most; the eye keeps 0.35 m off the men; no back fills a fifth", () => {
    const crew = new Crew(crowd, shop, shop.state), D = crowd.data, cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 50), q = new THREE.Vector3(), W = 80, H = 45, worst = { edge: 0, near: 9, back: 0, hidden: 0 }, covered: number[] = [], at = { near: "", back: "", hidden: "" };
    for (let s = 0; s <= WHEEL_SECONDS; s += 0.2) {
      const v = viewOf(shop, y, s), rail = P.rail; expect(v.eye[1]).toBeGreaterThan(1.2); expect(v.eye[1]).toBeLessThan(3.4); cam.fov = v.fov; cam.position.set(...v.eye); cam.lookAt(...v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const x = shop.wheelX(unit, v.plant), rim: THREE.Vector3[] = [];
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
    const share = covered.filter((c) => c > 0.5).length / covered.length; say(y, "more than half hidden from above, share of the time", share.toFixed(2)); say(y, JSON.stringify(worst), JSON.stringify(at)); expect(worst.edge).toBeLessThan(1.05); expect(worst.near, at.near).toBeGreaterThan(0.35); expect(worst.back, at.back).toBeLessThan(0.2); expect(worst.hidden, at.hidden).toBeLessThan(0.15); expect(share).toBeLessThan(0.34);
  }, 300000);
});
it("both rows are seen in the same picture for as long: only one bay of the building lies between", () => {
  const A = shopOf("1913"), B = shopOf("1914"), a = lineOf(A), b = lineOf(B); for (let s = NEAR + RISE; s <= WHEEL_SECONDS; s += 0.5) { const p = view(a, "1913", s), q = view(b, "1914", s); expect(q.fov).toBe(p.fov); expect(q.eye[0] - (b.from + b.to) / 2 - (p.eye[0] - (a.from + a.to) / 2)).toBeCloseTo(6.096, 6); for (const i of [1, 2]) { expect(q.eye[i]).toBeCloseTo(p.eye[i], 6); expect(q.look[i]).toBeCloseTo(p.look[i], 6); } }
});
it("the clock of the crew is set without a man, and steps are even out of uneven pictures", () => {
  const shop = shopOf("1914"), crew = new Crew(crowd, shop, "B", { x: 0, z: 0, yaw: 0 }); crew.pose(200, { x: 0, z: 0 }, NOBODY); expect(crew.men.filter(Boolean).length).toBe(0);
  const e = new Steady(); let sum = 0, all = 0; for (let i = 0; i < 600; i++) { const d = i % 50 === 0 ? 0.08 : 0.0167, s = e.step(d); sum += s; all += d; if (i > 100) { expect(s).toBeLessThan(0.0167 * 2); expect(s).toBeGreaterThan(0.008); } } expect(Math.abs(sum - all)).toBeLessThan(0.12);
});
