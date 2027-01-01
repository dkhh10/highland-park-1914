// The rope trial, measured on the bodies as they are drawn: no foot slides, nobody goes through anybody or the car, the wheels turn as far as the car goes, the rope is taut and lies on axle and drum.
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { contact } from "../../cars/test/contact";
import { between, limbs, limbsIn } from "../../cars/test/clash";
import { parts } from "../../cars/test/parts";
import { LEGS } from "../../men/palm";
import { BEAM, hitch, laid } from "../gear";
import { AXLE, carZ, DRUM, drumTurn, frameAt, LINE, PACE, REST, ROPE_R, ROPE_Y, SECONDS, SHAFT, WALKERS, way, WOUND } from "../place";
import { eyeAt } from "../view";

const V = THREE.Vector3, FPS = 30, WALK = new Set(WALKERS.map((w) => w.id));
describe("rope and wheels", () => {
  it("are plain sums of the way", () => {
    expect(carZ(SECONDS) - carZ(0)).toBeCloseTo(-PACE * SECONDS, 9); expect(drumTurn(3) * WOUND).toBeCloseTo(way(3), 9); expect(SHAFT - WOUND).toBeCloseTo(ROPE_Y, 9);
    expect(carZ(SECONDS + REST) - AXLE - DRUM).toBeGreaterThan(0.5); // the car never reaches the windlass
  });
  it("the hitch lies on the axle beam and not in it", () => {
    let inside = 0, touch = Infinity; const g = laid(hitch().map((p) => new V(...p)), ROPE_R), P = g.getAttribute("position"); for (let i = 0; i < P.count; i++) { const y = Math.abs(P.getY(i) - BEAM.y) - BEAM.up, z = Math.abs(P.getZ(i) - BEAM.z) - BEAM.deep, d = Math.max(y, z); inside = Math.max(inside, -d); if (d > 0) touch = Math.min(touch, d); } expect(touch).toBeLessThan(0.004); expect(inside).toBeLessThan(0.012);
  });
});
describe("the men and the car", async () => {
  const slides: Record<string, number[]> = {}, old = new Map<string, THREE.Vector3[]>(), men = new Map<string, number>(), car = new Map<string, number>(), v = new V(), I = new THREE.Matrix4(); /** When each was deepest (s). */ const slipped: string[] = [], when = new Map<string, number>(); let rolled = 0, went = 0, spin: number | null = null, z = 0;
  const report = await contact({ from: 1, play: (each) => { for (let i = 0; i <= (SECONDS + 2) * FPS; i++) { const s = i / FPS - 2, e = eyeAt("side", Math.max(0, s)); each({ t: i / FPS, shot: 0, year: "1913", at: [e.at[0], e.at[1], e.at[2], e.yaw, e.pitch], f: frameAt(s, 1 / FPS), clock: 1, lines: false, plant: 600 + s }); } }, look: (P) => {
    if (P.t < 2) return; /* before second 0 nothing is seen */ const L = P.f.men.map((m) => ({ id: m.id, l: limbs(P, m.id) })).filter((q) => q.l);
    for (const m of P.f.men) { const b = P.body(m.id); if (!b || !WALK.has(m.id)) continue; const now = (["L", "R"] as const).flatMap((s) => { const G = LEGS[b][s], f = s === "L" ? [15, 16] : [39, 40]; return [P.bone(m.id, f[0], G.heel, new V())!, P.bone(m.id, f[1], G.ball, new V())!]; }), was = old.get(m.id); old.set(m.id, now); if (!was) continue; let q = Infinity; now.forEach((a, k) => { if (a.y < 0.045 && was[k].y < 0.045) q = Math.min(q, Math.hypot(a.x - was[k].x, a.z - was[k].z) * FPS); }); if (q < Infinity) { (slides[m.id] ??= []).push(q); if (q > 0.05) slipped.push(`${m.id} ${(P.t - 2).toFixed(2)} ${q.toFixed(2)}`); } }
    const worst = (M: Map<string, number>, k: string, d: number): void => { if (d > (M.get(k) ?? 0)) { M.set(k, d); when.set(k, P.t - 2); } };
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) for (const a of L[i].l!) for (const b of L[j].l!) worst(men, `${L[i].id} ${a.name} / ${L[j].id} ${b.name}`, a.r + b.r - between(a, b));
    for (const s of P.now.values()) for (const m of L) { if (WALKERS.some((w) => w.id === m.id && w.fit && s.part.startsWith(w.fit.part)) /* what he carries himself */ || s.c.distanceTo(v.set(P.f.men.find((q) => q.id === m.id)!.x, 0.8, P.f.men.find((q) => q.id === m.id)!.z)) > parts.get(s.part)!.radius + 1.2) continue; I.copy(s.m).invert(); for (const [n, d] of limbsIn(m.l!, s, I)) if (!(m.id === "w101" && /hand|fore|finger/.test(n))) worst(car, `${m.id} ${n} / ${s.part}`, d); }
    const w = [...P.now.values()].find((s) => s.part === "wheel_f"); if (w) { const e = w.m.elements, a = Math.atan2(e[5], e[6]); if (spin !== null) { let d = Math.abs(a - spin); if (d > Math.PI) d = 2 * Math.PI - d; rolled += d * 0.381; went += Math.abs(P.f.cars[0].z - z); } spin = a; z = P.f.cars[0].z; }
  } });
  it("holds every bearing foot", () => { if (slipped.length) console.log("slips", slipped.join(", ")); for (const [id, l] of Object.entries(slides)) { l.sort((a, b) => a - b); const p = l[Math.floor(l.length * 0.95)]; console.log(id, "bearing foot", p.toFixed(3), "m/s in 95 of 100 pictures, most", l.at(-1)!.toFixed(3)); expect(p, id).toBeLessThan(0.05); } expect(Object.keys(slides).length).toBe(WALKERS.length); });
  it("nobody goes through anybody", () => { const l = [...men].filter(([, d]) => d > 0.02).sort((a, b) => b[1] - a[1]); if (l.length) console.log(l.slice(0, 12).map(([k, d]) => `${k} ${d.toFixed(3)} at ${when.get(k)!.toFixed(1)}`).join("\n")); expect(l.filter(([, d]) => d > 0.03)).toEqual([]); });
  it("nobody goes through the car", () => { const l = [...car].filter(([, d]) => d > 0.01).sort((a, b) => b[1] - a[1]); if (l.length) console.log(l.slice(0, 12).map(([k, d]) => `${k} ${d.toFixed(3)} at ${when.get(k)!.toFixed(1)}`).join("\n")); expect(l.filter(([, d]) => d > 0.03)).toEqual([]); });
  it("wheels turn as far as the car goes", () => { console.log("rolled", rolled.toFixed(3), "went", went.toFixed(3)); expect(went).toBeGreaterThan(1.9); expect(rolled / went).toBeGreaterThan(0.99); expect(rolled / went).toBeLessThan(1.01); });
  it("what moves is held or rolls", () => { console.log(JSON.stringify(report.bad.slice(0, 6)), JSON.stringify(report.push)); expect(report.bad.filter((b) => !(b.frames === 1 && b.near < 0.002)) /* the picture in which the radiator passes from his hands to the car; a hand still lies on it */).toEqual([]); for (const p of report.push) expect(p.ok / p.frames).toBeGreaterThan(0.98); });
}, 300000);
