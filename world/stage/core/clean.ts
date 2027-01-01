// 1913: what stands or goes inside the visitor's own finished car, or inside the two men who push it, while it is taken out through the window aisle (F149, D305). Outlines from above, read off the
// drawn frame and off nothing else: the car its frame and four wheels (way.ts), a truck its deck, wider and longer by what lies on it, a man an upright. The cut in the way out is chosen by it (follow.ts, away.ts).
import { hyp } from "./hyp";
import type { ManPose, StageFrame } from "../contract";
import { carRects } from "./way";

export type R = { x: number; z: number; hx: number; hz: number; h: number };
/** Half the width and half the length of a truck, empty and with a load (m; deck of cars/truck, the load: estimate); a man (m). */
export const DECK = { hx: 0.3, hz: 0.97 }, LOADED = { hx: 0.45, hz: 1.05 }, MAN = 0.15;
/** Two outlines that lie so deep in one another are inside each other (m); the same measure as in the tests of the trucks. */
const DEEP = 0.03;
/** How deep two rectangles lie in one another (m, separating axes); below zero: how far apart they are at least. */
export function into(a: R, b: R): number {
  let w = Infinity; for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) { const x = Math.sin(h), z = Math.cos(h), half = (r: R): number => r.hz * Math.abs(Math.sin(r.h) * x + Math.cos(r.h) * z) + r.hx * Math.abs(Math.cos(r.h) * x - Math.sin(r.h) * z); w = Math.min(w, half(a) + half(b) - Math.abs((b.x - a.x) * x + (b.z - a.z) * z)); } return w;
}
const inside = (r: R, x: number, z: number): number => { const s = Math.sin(r.h), c = Math.cos(r.h), a = Math.abs((x - r.x) * s + (z - r.z) * c), l = Math.abs((x - r.x) * c - (z - r.z) * s); return Math.min(r.hz + MAN - a, r.hx + MAN - l); };
/** Has he hold of this car, to push or steer it? */
const pushes = (m: ManPose, unit: number): boolean => m.handling?.part === "car" && m.handling.carId === unit;
/** How deep the deepest thing lies in the car or in its two men (m), and what it is; `deep` below zero: so far off is the nearest one, at least. */
export function foul(f: StageFrame, unit: number): { deep: number; what: string } {
  const c = f.cars.find((q) => q.id === unit), out = { deep: -Infinity, what: "" }; if (!c) return out;
  const rects = carRects(c.x, c.z, c.heading), men = f.men.filter((m) => pushes(m, unit)), near = (q: { x: number; z: number }): boolean => hyp(q.x - c.x, q.z - c.z) < 6, note = (deep: number, what: string): void => { if (deep > out.deep) { out.deep = deep; out.what = what; } };
  for (const q of f.trucks) { if (!near(q)) continue; const t = { x: q.x, z: q.z, h: q.heading, ...(q.load ? LOADED : DECK) }; for (const r of rects) note(into(r, t), q.id); for (const m of men) note(inside(t, m.x, m.z), q.id); }
  for (const m of f.men) { if (men.includes(m) || !near(m)) continue; for (const r of rects) note(inside(r, m.x, m.z), m.id); for (const p of men) note(2 * MAN - hyp(p.x - m.x, p.z - m.z), m.id); }
  for (const q of f.cars) if (q !== c && near(q)) for (const r of carRects(q.x, q.z, q.heading)) { for (const o of rects) note(into(o, r), `car ${q.id}`); for (const m of men) note(inside(r, m.x, m.z), `car ${q.id}`); }
  return out;
}
export const isFoul = (f: StageFrame, unit: number): boolean => foul(f, unit).deep > DEEP;
