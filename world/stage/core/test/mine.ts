// The visitor's own car of 1913 on its way out, in the drawn plant (F149, F169): for how long is a truck, its load or a man in it, from the push-off to the door? Outlines from above: the car its
// frame and four wheels (way.ts), a truck its deck with the bar, a load the points of its own surface below 1.4 m, a man an upright 0.15 m round. More than 3 cm counts.
import * as THREE from "three/webgpu";
import type { StageFrame } from "../../contract";
import { carried, deckMatrix, onTruck } from "../../deliver";
import { parts } from "../../cars/test/parts";
import { HALL, standAt } from "../plan";
import { carRects } from "../way";
import { Plant } from "./helpers";
import { DECK, MAN } from "./through13";

export interface Out { unit: number; stand: number; /** Seconds: from ready to the push-off, from there to the door, stood on the way. */ wait: number; way: number; stood: number; truck: number; load: number; man: number; any: number; deep: number; /** What, from second to second after the push-off. */ what: string[]; at: number }
type R = ReturnType<typeof carRects>[number];
const cloud = new Map<string, THREE.Vector3[]>(), v = new THREE.Vector3();
const points = (n: string): THREE.Vector3[] => { let l = cloud.get(n); if (!l) { const g = parts.get(n)?.lods.at(-1)?.getAttribute("position"); l = []; if (g) { const k = Math.max(1, Math.floor(g.count / 160)); for (let i = 0; i < g.count; i += k) l.push(new THREE.Vector3().fromBufferAttribute(g as THREE.BufferAttribute, i)); } cloud.set(n, l); } return l; };
/** How deep two rectangles lie in one another (m, separating axes), 0: apart. */
function into(a: R, b: R): number {
  let w = Infinity; for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) { const x = Math.sin(h), z = Math.cos(h), half = (r: R): number => r.hz * Math.abs(Math.sin(r.h) * x + Math.cos(r.h) * z) + r.hx * Math.abs(Math.cos(r.h) * x - Math.sin(r.h) * z); w = Math.min(w, half(a) + half(b) - Math.abs((b.x - a.x) * x + (b.z - a.z) * z)); } return Math.max(0, w);
}
const inside = (r: R, x: number, z: number, m: number): number => { const s = Math.sin(r.h), c = Math.cos(r.h), a = Math.abs((x - r.x) * s + (z - r.z) * c), l = Math.abs((x - r.x) * c - (z - r.z) * s); return Math.max(0, Math.min(r.hz + m - a, r.hx + m - l)); };
/** What is in the car at (x, z, heading) now. */
export function inCar(f: StageFrame, c: { x: number; z: number; heading: number; id: number }): { kind: "truck" | "load" | "man"; id: string; deep: number }[] {
  const out: { kind: "truck" | "load" | "man"; id: string; deep: number }[] = [], rects = carRects(c.x, c.z, c.heading), most = (g: (r: R) => number): number => Math.max(...rects.map(g)), add = (kind: "truck" | "load" | "man", id: string, deep: number): void => { if (deep > 0.03) out.push({ kind, id, deep }); }, near = (q: { x: number; z: number }): boolean => Math.hypot(q.x - c.x, q.z - c.z) < 4.5;
  for (const q of f.trucks) { if (!near(q)) continue; const m = (DECK.front - DECK.back) / 2; add("truck", q.id, most((r) => into(r, { x: q.x + m * Math.sin(q.heading), z: q.z + m * Math.cos(q.heading), hx: DECK.w, hz: (DECK.front + DECK.back) / 2, h: q.heading })));
    if (q.units?.length) { const nose = (q.nose ?? 1) as 1 | -1, D = deckMatrix({ x: q.x, y: 0.4318, z: q.z, heading: q.heading + (nose < 0 ? Math.PI : 0), nose }); let d = 0; for (const u of q.units) for (const [n, M] of onTruck(q.component, u, nose)) for (const p of points(n)) { v.copy(p).applyMatrix4(M).applyMatrix4(D); if (v.y < 1.4) d = Math.max(d, most((r) => inside(r, v.x, v.z, 0))); } add("load", q.id, d); } }
  for (const m of f.men) { if (!near(m)) continue; if (!(m.handling?.part === "car" && m.handling.carId === c.id)) add("man", m.id, most((r) => inside(r, m.x, m.z, MAN)));
    if (m.handling?.load && !m.handling.load.down) { const k = carried(m.handling, m), names = onTruck(m.handling.load.comp, m.handling.load.unit, m.handling.load.from.nose); let d = 0; k.items.forEach((M, i) => { for (const p of points(names[k.mine[i]][0])) { v.copy(p).applyMatrix4(M); if (v.y < 1.4) d = Math.max(d, most((r) => inside(r, v.x, v.z, 0))); } }); add("load", m.id, d); } }
  return out;
}
type Inner = { agents: Map<string, { goal: { key: string } | null; moving: boolean }>; leaving: { unit: number; stand: number; s: number }[]; mine?: number | null };
/** Looks at every car of `units` (null: all) that is pushed out between these seconds. `mine`: that one is the visitor's. */
export function pushed(from: number, seconds: number, o: { units?: number[] | null; mine?: number | null; dt?: number; plant?: Plant; each?: (f: StageFrame, P: Plant) => void } = {}): Out[] {
  const P = o.plant ?? new Plant("1913"), dt = o.dt ?? 1 / 30, A = (): Inner => P.director.choreo as unknown as Inner, open = new Map<number, Out & { x: number; z: number; since: number; run: Map<string, [number, number, number]> }>(), done: Out[] = []; A().mine = o.mine ?? null; P.seek(Math.max(0.1, from));
  for (let t = 0; t < seconds; t += dt) {
    const f = P.step(dt); o.each?.(f, P);
    for (const c of A().leaving) {
      if (o.units && !o.units.includes(c.unit)) continue; const q = f.cars.find((e) => e.id === c.unit); if (!q) continue; let r = open.get(c.unit);
      if (!r) { if (c.s > 0.02 || done.some((d) => d.unit === c.unit)) continue; open.set(c.unit, (r = { unit: c.unit, stand: c.stand, wait: 0, way: 0, stood: 0, truck: 0, load: 0, man: 0, any: 0, deep: 0, what: [], at: P.t, x: q.x, z: q.z, since: P.t, run: new Map() })); }
      if (c.s <= 0.02) { r.wait += dt; continue; } if (!r.way) r.at = P.t; r.way += dt; if (Math.hypot(q.x - r.x, q.z - r.z) < 0.05 * dt) r.stood += dt; r.x = q.x; r.z = q.z;
      const l = inCar(f, q); for (const k of ["truck", "load", "man"] as const) if (l.some((e) => e.kind === k)) r[k] += dt; if (l.length) r.any += dt; for (const e of l) { r.deep = Math.max(r.deep, e.deep); const G = A().agents.get(e.id), k = `${e.kind} ${e.id}${G ? ` ${G.goal?.key}${G.moving ? "~" : ""}` : ""}`, w = r.run.get(k); if (w && r.way - w[1] < 0.5) { w[1] = r.way; w[2] = Math.max(w[2], e.deep); } else { if (w) r.what.push(`${k} ${w[0].toFixed(1)}-${w[1].toFixed(1)} (${(w[2] * 100).toFixed(0)} cm)`); r.run.set(k, [r.way, r.way, e.deep]); } }
      if (q.x > HALL.door.x + 1.5) { for (const [k, w] of r.run) r.what.push(`${k} ${w[0].toFixed(1)}-${w[1].toFixed(1)} (${(w[2] * 100).toFixed(0)} cm)`); done.push(r); open.delete(c.unit); if (o.units && done.length === o.units.length) return done; }
    }
  }
  return done;
}
export const line = (r: Out): string => `car ${r.unit} stand ${r.stand} (${standAt(r.stand).row ? "west" : "east"}) at ${r.at.toFixed(0)} s: waits ${r.wait.toFixed(0)}, way ${r.way.toFixed(0)}, stood ${r.stood.toFixed(0)}; in it ${r.any.toFixed(1)} s (truck ${r.truck.toFixed(1)}, load ${r.load.toFixed(1)}, man ${r.man.toFixed(1)}), deepest ${(r.deep * 100).toFixed(0)} cm`;
