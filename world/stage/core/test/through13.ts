// Who and what of the deliveries of 1913 goes through whom, in the whole hall and not only where a camera stands (F140 to F142). From the places of the choreography, with simple bodies:
// a man is an upright 0.15 m round, a truck its deck with the bar, a part the points of its own surface. Counted in pictures (dt s each) and in cases (the same two, without a break of 0.5 s).
import * as THREE from "three/webgpu";
import type { StageFrame } from "../../contract";
import { carried, course, deckMatrix, mineOf, onTruck, places } from "../../deliver";
import { parts } from "../../cars/test/parts";
import { CAR } from "../plan";
import { Plant } from "./helpers";

/** A man's trunk and legs without arms (m), two men middle to middle, deck of a truck with its bar: half width, behind and ahead of its middle. */
export const MAN = 0.15, TWO = 0.36, DECK = { w: 0.29, back: 1.0, front: 0.95 } as const;
export interface Case { kind: string; a: string; b: string; from: number; to: number; s: number; deep: number; x: number; z: number; what: string }
const cloud = new Map<string, THREE.Vector3[]>();
const points = (n: string): THREE.Vector3[] => { let l = cloud.get(n); if (!l) { const p = parts.get(n); l = []; if (p) { const g = p.lods[Math.min(2, p.lods.length - 1)].getAttribute("position"), k = Math.max(1, Math.floor(g.count / 160)); for (let i = 0; i < g.count; i += k) l.push(new THREE.Vector3().fromBufferAttribute(g as THREE.BufferAttribute, i)); } cloud.set(n, l); } return l; };
/** How deep a point lies in the outline of a truck, 0 outside (m). */
const inTruck = (t: { x: number; z: number; heading: number }, x: number, z: number, r: number): number => { const s = Math.sin(t.heading), c = Math.cos(t.heading), dx = x - t.x, dz = z - t.z, a = dx * s + dz * c, l = dx * c - dz * s; return Math.max(0, Math.min(DECK.w + r - Math.abs(l), DECK.front + r - a, a + DECK.back + r)); };
export function through13(seconds: number, o: { from?: number; dt?: number; plant?: Plant; each?: (f: StageFrame, t: number) => void } = {}): Case[] {
  const P = o.plant ?? new Plant("1913"), dt = o.dt ?? 0.1, from = o.from ?? 0, open = new Map<string, Case>(), done: Case[] = [], v = new THREE.Vector3(); P.seek(Math.max(0.1, from));
  const A = (P.director as unknown as { choreo: { agents: Map<string, { goal: { key: string; handling?: unknown } | null; moving: boolean }> } }).choreo;
  for (let t = 0; t < seconds; t += dt) {
    let f!: StageFrame; for (let left = dt; left > 1e-6; left -= 1 / 30) f = P.step(Math.min(1 / 30, left)); o.each?.(f, t + from);
    const note = (kind: string, a: string, b: string, deep: number, x: number, z: number): void => { const k = `${kind}|${a}|${b}`; let c = open.get(k); if (c && t + from - c.to > 0.5) { done.push(c); c = undefined; } if (!c) { const g = (id: string): string => A.agents.get(id)?.goal?.key ?? ""; open.set(k, (c = { kind, a, b, from: t + from, to: t + from, s: 0, deep: 0, x, z, what: `${g(a)}${A.agents.get(a)?.moving ? "~" : ""} / ${g(b)}${A.agents.get(b)?.moving ? "~" : ""}` })); } c.to = t + from; c.s += dt; c.deep = Math.max(c.deep, deep); };
    const grid = new Map<number, (typeof f.men)[number][]>(), cell = (x: number, z: number): number => Math.floor(x) * 4096 + Math.floor(z); for (const m of f.men) { const k = cell(m.x, m.z), l = grid.get(k); if (l) l.push(m); else grid.set(k, [m]); }
    const near = (x: number, z: number, r = 1): (typeof f.men)[number][] => { const l: (typeof f.men)[number][] = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) l.push(...(grid.get(cell(x + i, z + j)) ?? [])); return l; };
    for (const m of f.men) for (const n of near(m.x, m.z)) if (m.id < n.id) { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < TWO) note(m.handling?.load || n.handling?.load ? "men, one with a part" : /carriers/.test(`${m.op} ${n.op}`) ? "men, one of a truck" : "men", m.id, n.id, TWO - d, m.x, m.z); }
    f.trucks.forEach((q, i) => {
      for (const m of near(q.x, q.z, 2)) { const d = inTruck(q, m.x, m.z, MAN - 0.03); if (d > 0.03) note("man in truck", m.id, q.id, d, m.x, m.z); }
      for (const r of f.trucks.slice(i + 1)) { if (Math.hypot(r.x - q.x, r.z - q.z) > 2.2) continue; let d = 0; for (const [T, U] of [[q, r], [r, q]] as const) for (const a of [-DECK.back, -0.5, 0, 0.5, DECK.front]) for (const l of [-DECK.w, 0, DECK.w]) d = Math.max(d, inTruck(U, T.x + a * Math.sin(T.heading) + l * Math.cos(T.heading), T.z + a * Math.cos(T.heading) - l * Math.sin(T.heading), 0)); if (d > 0.03) note("truck in truck", q.id, r.id, d, q.x, q.z); }
      // what lies on it, against men
      if (q.units?.length) { const D = deckMatrix({ x: q.x, y: 0.4318, z: q.z, heading: q.heading + ((q.nose ?? 1) < 0 ? Math.PI : 0), nose: (q.nose ?? 1) as 1 | -1 }), m2 = near(q.x, q.z, 2).filter((m) => !m.handling?.load); if (m2.length) { const deep = new Map<string, number>(); for (const u of q.units.slice(-2)) for (const [n, M] of onTruck(q.component, u, (q.nose ?? 1) as 1 | -1)) for (const p of points(n)) { v.copy(p).applyMatrix4(M).applyMatrix4(D); if (v.y > 1.65) continue; for (const m of m2) { const d = MAN - Math.hypot(v.x - m.x, v.z - m.z); if (d > (deep.get(m.id) ?? 0.03)) deep.set(m.id, d); } } for (const [id, d] of deep) { const m = f.men.find((e) => e.id === id)!; note("man in load", id, q.id, d, m.x, m.z); } } }
    });
    for (const m of f.men) {
      const h = m.handling; if (!h?.load) continue; const L = course(h.load).load, others = near(m.x, m.z, 2).filter((n) => !(n.handling?.load && n.handling.load.comp === h.load!.comp && Math.hypot(n.handling.load.from.x - h.load!.from.x, n.handling.load.from.z - h.load!.from.z) < 0.01 && n.handling.load.unit === h.load!.unit && n.handling.load.to === h.load!.to));
      if (mineOf(L, h.slot).first && !(h.load.down && (h.phase === "reach" || h.phase === "grip"))) {
        const c = carried(h, m), names = onTruck(h.load.comp, h.load.unit, h.load.from.nose), deep = new Map<string, number>(); c.items.forEach((M, k) => { for (const p of points(names[c.mine[k]][0])) { v.copy(p).applyMatrix4(M); if (v.y > 1.65) continue; for (const n of others) { const d = MAN - Math.hypot(v.x - n.x, v.z - n.z); if (d > (deep.get(n.id) ?? 0.03)) deep.set(n.id, d); } } });
        for (const [id, d] of deep) note("part through man", id, m.id, d, m.x, m.z);
      }
      // his legs in a wheel of a car
      for (const c of f.cars) { if (Math.hypot(c.x - m.x, c.z - m.z) > 2.2) continue; if (c.stage !== "driven_off" && !/wheel|4|motor|body|finish/i.test(`${c.stage} ${(c.fitted ?? []).join()}`)) continue; const s = Math.sin(c.heading), o_ = Math.cos(c.heading), dx = m.x - c.x, dz = m.z - c.z, a = dx * s + dz * o_, l = dx * o_ - dz * s, d = Math.min(0.32 + 0.1 - Math.abs(Math.abs(a) - CAR.axle), 0.04 + 0.1 - Math.abs(Math.abs(l) - 0.711)); if (d > 0.03) note("man in wheel of a car", m.id, `car ${c.id}`, d, m.x, m.z); }
    }
    void places;
  }
  return [...done, ...open.values()];
}
export function said(l: Case[]): string { const by = new Map<string, Case[]>(); for (const c of l) by.set(c.kind, [...(by.get(c.kind) ?? []), c]); return [...by].sort().map(([k, q]) => `${k}: ${q.length} cases, ${q.reduce((a, c) => a + c.s, 0).toFixed(0)} s`).join("\n"); }
