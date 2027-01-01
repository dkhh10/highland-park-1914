// Where a man's eyes and forehead are, for the visitor's own eyes, which keep away from them (F162): the middle of a man says little, for at his work his head is up to 0.7 m ahead of it.
import { hyp, hyp3 } from "./hyp";
import type { ManPose, StageFrame, Year } from "../contract";
import { numberOf, playOf, sizeOf } from "../men/timing";
import { HEADS } from "./heads";

const UPRIGHT = [0, 1.66, 0.15] as const;
/** The middle of his head (world, m), after the clip he plays (heads.ts); good to about 0.1 m. */
export function headOf(m: ManPose, year: Year, t: number, speed = 1): [number, number, number] {
  const p = playOf(m, year, t, speed), q = HEADS[p.clip], u = p.phase * 4 - 0.5 + 4, i = Math.floor(u), g = u - i, a = q?.[i % 4] ?? UPRIGHT, b = q?.[(i + 1) % 4] ?? UPRIGHT, h = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * g), k = sizeOf(numberOf(m.id)), c = Math.cos(m.heading), s = Math.sin(m.heading);
  return [m.x + (c * h[0] + s * h[2]) * k, m.y + h[1] * k, m.z + (c * h[2] - s * h[0]) * k];
}
/** What a visitor on foot keeps away from: the middle of every man near him, his head where it is about as high as the visitor's eyes, and both ends of a truck. */
export interface Point { id: string; x: number; z: number; /** It goes as fast as this one: a head that nods is not a man who comes. */ of?: string }
const REACH = 5, LEVEL = 0.4, AXLE = 0.45;
export function points(f: StageFrame, v: { x: number; y: number; z: number }): Point[] {
  const out: Point[] = [];
  for (const m of f.men) { if (Math.abs(m.x - v.x) > REACH || Math.abs(m.z - v.z) > REACH) continue; out.push(m); const h = headOf(m, f.year, f.t, f.speed); if (Math.abs(h[1] - v.y) < LEVEL) out.push({ id: `${m.id}/head`, x: h[0], z: h[2], of: m.id }); }
  for (const t of f.trucks) if (Math.abs(t.x - v.x) < REACH && Math.abs(t.z - v.z) < REACH) for (const k of [-1, 1]) out.push({ id: `${t.id}/${k}`, x: t.x + k * AXLE * Math.sin(t.heading), z: t.z + k * AXLE * Math.cos(t.heading) });
  return out;
}
/** Nearer than this to his eye (m, to the middle of the head) the picture cuts into it; so near no man is drawn at all. Only where nobody could make room: this is the last resort. Estimate. */
export const INSIDE = 0.25;
export const tooNear = (m: ManPose, f: StageFrame, e: { x: number; y: number; z: number }): boolean => { if (Math.abs(m.x - e.x) > 1.3 || Math.abs(m.z - e.z) > 1.3) return false; const h = headOf(m, f.year, f.t, f.speed); return hyp3(h[0] - e.x, h[1] - e.y, h[2] - e.z) < INSIDE || (hyp(m.x - e.x, m.z - e.z) < 0.2 && e.y > m.y && e.y < h[1]); };
