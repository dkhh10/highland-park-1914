// What a visitor half a metre from the men sees over the whole line and minutes of it (D430 to D433): how fast hands and heads go, whether a hand is closed round its
// handle, whether the free tool goes through a sleeve or a wheel, whether wheels move with hands, and whether waiting men live. NEAR_LOG=<file> writes the worst values.
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { beforeAll, describe, expect, it } from "vitest";
import { Crowd } from "../men/crowd";
import { looksFor } from "../men/looks";
import { ARM_BONES, ARMS } from "../men/palm";
import { Crew } from "./crew";
import { add, gripOf, len, mix, mv, sub, WHEEL, type V } from "./hand";
import { SHOWN, Shop } from "./jobs";
import { JOINTS } from "./joints";
import { BRACE, DRIVER, PLAN, type State } from "./plan";
import { ends, OUT } from "./stations";
import { layers } from "./stuff";
import { unpack } from "./tracks";

const file = readFileSync(resolve(import.meta.dirname, "../../../assets/stage/men/crowd.bin")), tex = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), say = (...a: unknown[]): void => { if (process.env.NEAR_LOG) appendFileSync(process.env.NEAR_LOG, a.join(" ") + "\n"); };
let crowd: Crowd; beforeAll(async () => { const real = globalThis.fetch; globalThis.fetch = (async () => new Response(file)) as typeof fetch; crowd = await Crowd.load("crowd.bin", { head: tex(), headN: tex(), arm: tex(), armN: tex(), mac: tex(), mac2: tex(), fabrics: tex() } as never, looksFor, 620, 1); globalThis.fetch = real; }, 60000);
/** Least distance (m) between two stretches. */
function apart(a: V, b: V, c: V, d: V): number { let m = Infinity; for (let i = 0; i <= 10; i++) { const p = mix(a, b, i / 10), n = sub(d, c), q = n[0] * n[0] + n[1] * n[1] + n[2] * n[2] || 1, w = sub(p, c), k = Math.max(0, Math.min(1, (w[0] * n[0] + w[1] * n[1] + w[2] * n[2]) / q)); m = Math.min(m, len(sub(p, add(c, n, k)))); } return m; }
/** Seconds of the plant looked at body by body, in ten times a second; hands and wheels are looked at over all that is shown. */
const WINDOW: Record<State, [number, number]> = { A: [40, 80], B: [138, 188] };

describe.each(["A", "B"] as const)("half a metre from the men, state %s", (state: State) => {
  const shop = new Shop(state, ends(unpack(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../assets/stage/magneto/track_${state}.json`), "utf8"))))), P = PLAN[state], [A0, A1] = SHOWN[state];
  it("no hand goes faster than 3.2 m/s, on any man, in all the time shown; the hands of one operation go over into the next", () => {
    const fast: string[] = []; shop.jobs.forEach((_, k) => { for (const s of ["L", "R"] as const) { let p = shop.aim(k, s, A0 + 1).p, top = 0, at = 0; for (let t = A0 + 1; t < A1 - 1; t += 1 / 30) { const n = shop.aim(k, s, t).p, v = len(sub(n, p)) * 30; if (v > top) { top = v; at = t; } p = n; } if (top > 3.2) fast.push(`station ${shop.number[k]} ${s} ${top.toFixed(1)} m/s at ${at.toFixed(1)} s`); } }); say(state, "hands too fast", fast.length, fast.slice(0, 6).join("; ")); expect(fast).toEqual([]);
  }, 300000);

  const worst: Record<string, [number, string]> = {}, most = (n: string, v: number, w: string): void => { if (!worst[n] || v > worst[n][0]) worst[n] = [v, w]; }, still: string[] = [], bents: number[][] = [], seen = { waits: 0, looks: 0 };
  it("is measured", () => {
    const crew = new Crew(crowd, shop, state), D = crowd.data, last: { h: V; b: number }[] = [], DT = 0.1, quiet = shop.jobs.map(() => ({ lo: [9, 9, 9] as V, hi: [-9, -9, -9] as V, since: -1 }));
    for (let t = WINDOW[state][0]; t < WINDOW[state][1]; t += DT) {
      crew.pose(t, { x: 0, z: 0 }); crew.men.forEach(({ rows, body, solved }, k) => {
        const f = shop.facing(k), J = JOINTS[body], who = `station ${shop.number[k]} at ${t.toFixed(1)} s`, at = (b: number, v: readonly number[]): V => { const o = rows + b * 12, p = [0, 4, 8].map((r) => D[o + r] * v[0] + D[o + r + 1] * v[1] + D[o + r + 2] * v[2] + D[o + r + 3]); return [p[0] * -f, p[1], p[2] * -f]; };
        const head = at(7, [0, J[7][1] + 0.08, J[7][2] + 0.05]), low = at(4, [0, 0, 0]), up = at(4, [0, 1, 0]), bend = Math.acos(Math.max(-1, Math.min(1, up[1] - low[1]))) * 57.3, wait = shop.standing(k, t).wait, l = last[k]; last[k] = { h: head, b: bend };
        if (l) { if (wait < 0.01) most("head", len(sub(head, l.h)) / DT, who); most("bending", Math.abs(bend - l.b) / DT, who); } if (wait < 0.01) { most("bent", bend, who); (bents[k] ??= []).push(bend); }
        // alive while he waits: his head goes at least 1 cm about within any 3 s
        const q = quiet[k]; if (wait > 0.99) { if (q.since < 0) { q.since = t; q.lo = [...head]; q.hi = [...head]; } for (let i = 0; i < 3; i++) { q.lo[i] = Math.min(q.lo[i], head[i]); q.hi[i] = Math.max(q.hi[i], head[i]); } if (t - q.since > 3) { seen.waits++; if (len(sub(q.hi, q.lo)) < 0.01) still.push(who); q.since = -1; } } else q.since = -1;
        const T = shop.jobs[k].tool; if (!T) return; const o = T(t), upw = mv(o.q, [0, 1, 0]), c = Math.cos(o.crank), s1 = Math.sin(o.crank), pt = (x: number, y: number, z: number): V => add(o.p, mv(o.q, [x, y, z]));
        const parts: [V, V][] = state === "A" ? [[pt(BRACE.crank * c, 0.066, -BRACE.crank * s1), pt(BRACE.crank * c, 0.163, -BRACE.crank * s1)], [pt(0, 0.198, 0), pt(0, 0.23, 0)], [pt(0, -0.06, 0), pt(0, 0.02, 0)]] : [[pt(-0.0635, DRIVER.at + DRIVER.crank * s1, -DRIVER.crank * c), pt(-0.152, DRIVER.at + DRIVER.crank * s1, -DRIVER.crank * c)], [pt(-0.0635, DRIVER.at, 0), pt(-0.0635, DRIVER.at + DRIVER.crank * s1, -DRIVER.crank * c)], [pt(0, -0.03, 0), pt(0, 0.1, 0)]];
        // the tool and the wheels: every part of it but its point keeps off the rim (m inside: more than 0)
        for (const u of shop.units) { const x = (shop.wheelX(u, t) - shop.place(k, t)) * -f; if (!(Math.abs(x - o.p[0]) < 0.6)) continue; for (const [a, b] of [...parts, [pt(0, state === "A" ? -0.09 : -0.055, 0), pt(0, 0, 0)] as [V, V]]) for (let i = 0; i <= 8; i++) { const p = mix(a, b, i / 8), r = Math.hypot(p[0] - x, p[2] - P.stand) - WHEEL.r, y = p[1] - P.rail - WHEEL.magnets; if (p[1] > P.rail - 0.02) most("tool in wheel", Math.min(-r, -y), who); } }
        // the crank and a hand that does not hold it, with its cuff
        for (const s of ["L", "R"] as const) { const g = shop.aim(k, s, t); if (s === "R" && /bar|crank|spindle/.test(g.hold + g.was)) continue; const B = ARM_BONES[s], A = ARMS[body][s], E = at(B.upper, A.elbow), W = at(B.hand, A.wrist), H = solved[s].tcp; for (const [a, b] of parts.slice(0, state === "A" ? 1 : 2)) most("crank in arm", 0.045 - Math.min(apart(mix(E, W, 0.5), W, a, b), apart(W, mix(W, H, 0.6), a, b)), `${s} ${who}`); }
      });
    }
    say(state, Object.entries(worst).map(([n, v]) => `${n} ${v[0].toFixed(3)} (${v[1]})`).join("; "), "waits", seen.waits, "still", still.length);
  }, 300000);
  it("a tool is never in the air by itself: from the moment it leaves its place until it lies there again two hands are on it, the right one always at its crank (1913: but for the turn of the wheel)", () => {
    const bare: string[] = []; shop.jobs.forEach((j, k) => { if (!j.tool) return; for (let t = A0 + 1; t < A1 - 1; t += 0.05) { if (Math.abs(j.tool(t).p[1] - P.rest[1]) < 1e-4) continue; const l = shop.aim(k, "L", t), r = shop.aim(k, "R", t), on = (g: { hold: string; was: string }): boolean => /^(bar|crank|knob)$/.test(g.hold) && /^(bar|crank|knob)$/.test(g.was); if (!on(l) || (!on(r) && !(state === "A" && /rim/.test(r.hold + r.was)))) bare.push(`station ${shop.number[k]} at ${t.toFixed(2)}`); } }); say(state, "bare", bare.length, bare.slice(0, 5).join("; ")); expect(bare).toEqual([]); });
  it("from any distance a hand stays on its handle, and a change of pace is spread over the pictures (D439, D441)", () => {
    const crew = new Crew(crowd, shop, state, { x: 0, z: 0, yaw: 0.4 }), mid = shop.jobs.findIndex((j) => j.tool), e = { x: shop.x[mid], z: 7 }, solves: number[] = []; let off = 0, at = "", t = WINDOW[state][0];
    for (let i = 0; i < 260; i++) { const rate = i < 120 ? 1 : i < 190 ? 12 : 1; crew.fast = rate > 1.5; t += rate / 30; crew.pose(t, e); if (i) solves.push(crew.solves); if (rate > 1 || (i >= 190 && i < 200)) continue; crew.men.forEach((m, k) => { for (const s of ["L", "R"] as const) { const g = shop.aim(k, s, t); if (!/^(bar|crank|knob)$/.test(g.hold) || g.k < 1) continue; const d = len(sub(m.solved[s].tcp, g.p)); if (d > off) { off = d; at = `station ${shop.number[k]} ${s} at ${t.toFixed(1)}`; } } }); }
    say(state, "hand off handle, far", (off * 1000).toFixed(1), "mm", at, "postures a picture at most", Math.max(...solves)); expect(off, at).toBeLessThan(0.02); expect(Math.max(...solves)).toBeLessThanOrEqual(14);
  }, 120000);
  it("no box of magnets fills by itself: what lies in it only gets less while the room is shown", () => { const deep = layers(shop); shop.jobs.forEach((j, k) => { const n = j.taken.filter((q) => q.t < SHOWN[state][1] - 3).length; expect(16 * (j.first + deep) - n, `station ${shop.number[k]}`).toBeGreaterThanOrEqual(0); }); });
  it("a head at work goes at most 0.9 m/s", () => expect(worst.head[0], worst.head[1]).toBeLessThan(0.9));
  it("a back bends and straightens at most 100 degrees a second", () => expect(worst.bending[0], worst.bending[1]).toBeLessThan(100));
  it("no man folds up over his work", () => expect(worst.bent[0], worst.bent[1]).toBeLessThan(state === "A" ? 62 : 50)); // 88 before D438
  if (state === "A") it("1913: he works with a light bend: half of the time less than 50 degrees, also where he reaches over the slide", () => bents.forEach((l, k) => { if (l.length < 40) return; l.sort((a, b) => a - b); expect(l[l.length >> 1], `station ${shop.number[k]}`).toBeLessThan(50); }));
  it("the tool does not go through a wheel", () => expect(worst["tool in wheel"][0], worst["tool in wheel"][1]).toBeLessThan(0.004));
  it("the free crank does not touch hand or sleeve", () => expect(worst["crank in arm"][0], worst["crank in arm"][1]).toBeLessThan(0));
  it("whoever waits lives: never stiff for three seconds", () => { expect(seen.waits).toBeGreaterThan(5); expect(still).toEqual([]); });
  if (state === "A") it("1913: every wheel that moves or turns has a hand on its rim, from its start to its stop, and no wheel runs into another", () => {
    const loose: string[] = [], hit: string[] = [], before = new Map<number, [number, number]>(), n = shop.x.length; for (let t = A0 + 5; t < A1 - 5; t += 1 / 10) {
      const row = shop.units.map((u): [number, number] => [shop.wheelX(u, t), u]).filter(([x]) => x > shop.x[0] - 0.8).sort((a, b) => a[0] - b[0]);
      row.forEach(([x, u], i) => { if (i && row[i - 1][0] > shop.x[0] - 0.02 && x < shop.at(2 * n - 2 + OUT) - 0.4 /* beyond, and before the first man, they lie on each other in the crates */ && x - row[i - 1][0] < 2 * WHEEL.r - 0.002) hit.push(`${u} ${t.toFixed(1)} s ${(x - row[i - 1][0]).toFixed(3)}`); const a = shop.wheelYaw(u, t), b = before.get(u); before.set(u, [x, a]); if (!b || (Math.abs(x - b[0]) < 1e-3 && Math.abs(a - b[1]) < 5e-3)) return;
        const held = shop.x.some((X, k) => Math.abs(X - x) < 0.9 && (["L", "R"] as const).some((s) => [t, t - 0.1, t - 0.05].some((h) => { const g = shop.aim(k, s, h), w = [shop.place(k, h) + g.p[0], g.p[2]]; return Math.abs(Math.hypot(w[0] - shop.wheelX(u, h), w[1] - P.stand) - WHEEL.r) < 0.03; }))); /* or it is pushed by the wheel behind it, which it touches */ const by = i > 0 && x > shop.x[n - 1] + 0.2 && x - row[i - 1][0] < 2 * WHEEL.r + 0.03; if (!held && !by) loose.push(`${u} ${t.toFixed(1)} s`); });
    }
    say(state, "wheels without a hand", loose.length, loose.slice(0, 5).join("; "), "in each other", hit.length, hit.slice(0, 5).join("; ")); expect(loose).toEqual([]); expect(hit).toEqual([]);
  }, 300000);
});
it("a hand closes round its handle: all four pads within 4 mm of it (7.5 on the thin spindle), every finger bent by at least 80 degrees", () => {
  for (const b of ["A", "B", "C", "D"]) for (const s of ["L", "R"] as const) for (const n of ["bar", "crank", "spindle"] as const) { const g = gripOf(b, s, n); say("grip", b, s, n, g.gap.map((x) => (x * 1000).toFixed(1)).join(" "), g.bent.map((x) => x.toFixed(0)).join(" ")); for (const x of g.gap) expect(Math.abs(x), `${b} ${s} ${n}`).toBeLessThan(n === "spindle" ? 0.0075 : 0.004); for (const x of g.bent) expect(x, `${b} ${s} ${n}`).toBeGreaterThan(80); }
}, 60000);
