// The followed wheel (D434 to D436): it stays in the picture and clear of backs, the eye keeps off the men, hands are seen at the pace of life, and the two years are a pair. WHEEL_LOG=<file> writes the worst values.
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
import { ends } from "./stations";
import { unpack } from "./tracks";
import { BEGINS, LIFE, TRIP, viewOf, WHEEL_SECONDS } from "./wheel";

const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), say = (...a: unknown[]): void => { if (process.env.WHEEL_LOG) appendFileSync(process.env.WHEEL_LOG, a.join(" ") + "\n"); };
let crowd: Crowd; beforeAll(async () => { const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real; }, 60000);
const shopOf = (y: "1913" | "1914"): Shop => { const s = y === "1913" ? "A" : "B"; return new Shop(s, ends(unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${s}.json`), "utf8"))))); };
/** Half thickness of a man round his joints (m): trunk, head, arm. */
const THICK = { trunk: 0.17, head: 0.13, arm: 0.055 };

describe.each(["1913", "1914"] as const)("one wheel of %s", (y) => {
  const shop = shopOf(y), { unit, men, from } = TRIP[y], P = PLAN[shop.state];
  it("only seconds the room shows, and time never goes back", () => { let p = -1; for (let s = 0; s <= WHEEL_SECONDS; s += 0.05) { const v = viewOf(shop, y, s); expect(v.plant).toBeGreaterThan(p); p = v.plant; } expect(from[0]).toBeGreaterThan(SHOWN[shop.state][0]); expect(p).toBeLessThan(SHOWN[shop.state][1] - 3); });
  it("every piece begins at its moment of the plant and runs at the pace of life", () => LIFE.forEach((l, i) => { expect(viewOf(shop, y, BEGINS[i]).plant).toBeCloseTo(from[i], 3); for (let s = BEGINS[i] + 0.01; s < BEGINS[i] + l; s += 0.05) expect(viewOf(shop, y, s).rate).toBeCloseTo(1, 6); }));
  it("three men have their hands on it, one after the other, and are seen so at the pace of life", () => {
    const by = LIFE.map((l, i) => { const m = new Set<number>(); for (let s = BEGINS[i]; s < BEGINS[i] + l; s += 1 / 30) { const t = viewOf(shop, y, s).plant; shop.x.forEach((_, k) => { for (const h of ["L", "R"] as const) { const a = shop.aim(k, h, t).p, x = shop.place(k, t) - shop.facing(k) * a[0], z = shop.facing(k) * (P.stand - a[2]); if (Math.hypot(x - shop.wheelX(unit, t), z) < WHEEL.r + 0.02 && Math.abs(a[1] - P.rail) < 0.09) m.add(k); } }); } return [...m]; });
    say(y, "hands on it", JSON.stringify(by)); expect(by[0]).toContain(men[0]); expect(by[1]).toContain(men[1]); expect(by[2]).toContain(men[1]); expect(by[3]).toContain(men[2]); });
  if (y === "1913") it("it lies, and goes on only when it is pushed or drawn; each time from its start to its stop at the pace of life, two pushes at least", () => {
    let pushes = 0, moves = 0; const a = viewOf(shop, y, 0).plant, b = viewOf(shop, y, WHEEL_SECONDS).plant; for (const l of shop.shoves) for (const g of l) { if ((g.out !== unit && g.come !== unit) || g.t1 < a || g.t0 > b) continue; if (g.out === unit) pushes++; moves++; const i = LIFE.findIndex((q, j) => g.t0 >= from[j] + 0.2 && g.t1 <= from[j] + q - 0.3); expect(i, `push at ${g.t0}`).toBeGreaterThanOrEqual(0); } expect(pushes).toBeGreaterThanOrEqual(2); expect(moves).toBeGreaterThanOrEqual(4); });
  else it("it never stops", () => { let x = -1e9; for (let s = 0; s <= WHEEL_SECONDS; s += 1 / 30) { const n = shop.wheelX(unit, viewOf(shop, y, s).plant); if (x > -1e8) expect(n - x).toBeGreaterThan(0.0005); x = n; } });
  it("it is always in the picture and never behind a man; the eye keeps 0.6 m off the men; no back fills a fifth", () => {
    const crew = new Crew(crowd, shop, shop.state), D = crowd.data, cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 50), q = new THREE.Vector3(), W = 80, H = 45, worst = { edge: 0, near: 9, back: 0, hidden: 0 }, at = { near: "", back: "", hidden: "" };
    for (let s = 0; s <= WHEEL_SECONDS; s += 0.2) {
      const v = viewOf(shop, y, s), rail = P.rail; expect(v.eye[1]).toBeGreaterThan(1.2); expect(v.eye[1]).toBeLessThan(1.75); cam.fov = v.fov; cam.position.set(...v.eye); cam.lookAt(...v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const x = shop.wheelX(unit, v.plant), rim: THREE.Vector3[] = [];
      for (let i = 0; i < 24; i++) { q.set(x + WHEEL.r * Math.cos((i * Math.PI) / 12), rail + 0.04, WHEEL.r * Math.sin((i * Math.PI) / 12)); rim.push(q.clone()); q.project(cam); worst.edge = Math.max(worst.edge, Math.abs(q.x), Math.abs(q.y)); }
      const eye = new THREE.Vector3(...v.eye);
      shop.x.forEach((X, k) => {
        if (Math.abs(X - x) > 3) return; crew.pose(v.plant, { x: v.eye[0], z: v.eye[2] }, k); const { rows, body } = crew.men[k];
        const J = JOINTS[body], p = (b: number, l: readonly number[]): THREE.Vector3 => { const o = rows + b * 12; return new THREE.Vector3(...([0, 4, 8].map((r) => D[o + r] * l[0] + D[o + r + 1] * l[1] + D[o + r + 2] * l[2] + D[o + r + 3]) as V)).add(new THREE.Vector3(shop.place(k, v.plant), 0, shop.facing(k) * P.stand)); };
        const hip = p(0, J[0]), chest = p(4, J[4] ?? J[7]), head = p(7, [0, J[7][1] + 0.08, J[7][2] + 0.05]), balls: [THREE.Vector3, number][] = []; for (let i = 0; i <= 6; i++) balls.push([hip.clone().lerp(chest, i / 6), THICK.trunk]); balls.push([head, THICK.head]); for (let i = 1; i < 5; i++) balls.push([hip.clone().setY(hip.y * (1 - i / 5)), THICK.trunk * 0.9]);
        for (const h of ["L", "R"] as const) { const B = ARM_BONES[h], A = ARMS[body][h], e = p(B.upper, A.elbow), w = p(B.hand, A.wrist); for (let i = 0; i <= 4; i++) balls.push([e.clone().lerp(w, i / 4), THICK.arm]); }
        for (const [c, r] of balls) { const d = c.distanceTo(eye) - r; if (d < worst.near) { worst.near = d; at.near = `man ${k} at ${s.toFixed(1)}`; } }
        if (shop.facing(k) < 0) return; const hit = new Uint8Array(W * H), l = rim.filter((o) => { const dir = o.clone().sub(eye), L = dir.length(); dir.normalize(); return balls.some(([c, r], i) => { if (i > 11) return false; const w = c.clone().sub(eye), a = w.dot(dir); return a > 0 && a < L && w.addScaledVector(dir, -a).length() < r; }); }).length / rim.length;
        for (const [c, r] of balls) { const z = c.clone().applyMatrix4(cam.matrixWorldInverse).z; if (z > -0.1) continue; q.copy(c).project(cam); const ry = (r / -z / Math.tan((v.fov * Math.PI) / 360)) * (H / 2), cx = ((q.x + 1) / 2) * W, cy = ((1 - q.y) / 2) * H; for (let Y = Math.max(0, Math.floor(cy - ry)); Y < Math.min(H, cy + ry); Y++) for (let X = Math.max(0, Math.floor(cx - ry)); X < Math.min(W, cx + ry); X++) if ((X + 0.5 - cx) ** 2 + (Y + 0.5 - cy) ** 2 < ry * ry) hit[Y * W + X] = 1; }
        const share = hit.reduce((a, b) => a + b, 0) / (W * H); if (share > worst.back) { worst.back = share; at.back = `man ${k} at ${s.toFixed(1)}`; } if (l > worst.hidden) { worst.hidden = l; at.hidden = `man ${k} at ${s.toFixed(1)}`; }
      });
    }
    say(y, JSON.stringify(worst), JSON.stringify(at)); expect(worst.edge).toBeLessThan(0.8); expect(worst.near, at.near).toBeGreaterThan(0.6); expect(worst.back, at.back).toBeLessThan(0.2); expect(worst.hidden, at.hidden).toBeLessThan(0.15);
  }, 300000);
});
it("the two years are a pair: same distance, side, height over the rails and angle at every second, and the wheel at the same place at the beginning", () => {
  const A = shopOf("1913"), B = shopOf("1914"), at = (s: Shop, y: "1913" | "1914", t: number) => { const v = viewOf(s, y, t), r = PLAN[s.state].rail; return { e: [v.eye[0] - v.look[0], v.eye[1] - r, v.eye[2], v.look[1] - r, v.look[2], v.fov], w: s.wheelX(TRIP[y].unit, v.plant) - v.look[0] }; };
  for (let s = 0; s <= WHEEL_SECONDS; s += 0.3) { const a = at(A, "1913", s), b = at(B, "1914", s); a.e.forEach((v, i) => expect(b.e[i]).toBeCloseTo(v, 6)); if (s === 0) expect(Math.abs(a.w - b.w)).toBeLessThan(0.1); }
  expect(TRIP["1913"].men.map((k) => A.number[k] - 1)).toEqual(TRIP["1914"].men.map((k) => B.number[k])); // the same three pieces of work: 1913 has one station more before them
});
