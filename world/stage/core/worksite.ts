// Where to stand to see the work itself (F136): the hands, the part, the men and his car, over the whole of the action and not at one moment. What a place shows was tried
// beforehand with everything that is drawn (test/worksite.cli.ts, worksite.data.ts), for he is put there before the men have come. Here only what differs from car to car is
// added: columns, other cars, trucks and men who stand about. All weights and distances are estimates.
import type { StageFrame, WalkBlocker } from "../contract";
import type { P2, P3 } from "./journey";
import { spoken, stepOf, type Need } from "./need";
import { B, HALL, local, START, toLocal } from "./plan";
import { sight, TIMBER, type Block } from "./sight";
import { WORK, type Work } from "./worksite.data";

/** What a place is worth: the hands first, then the car as a whole, the men, the part; and least of all something right before the lens. */
const worth = ([, , hands, part, men, car, close]: readonly number[]): number => 4 * Math.max(0, hands) + 1.4 * Math.max(0, part) + 1.4 * Math.max(0, men) + 2 * Math.max(0, car) - 5 * close;
export class Worksite {
  readonly aim: P3; private readonly solids: Block[] = []; private readonly marks: P3[]; /** Others who stand about. */ private readonly idle: P2[] = []; private readonly x: number; private readonly z: number;
  /** Null when this work is not known: he is then placed for the car alone. `ahead`: so many metres farther on his car will be when hands are laid on; below 0, when they were. */
  static at(n: Need, f: StageFrame, ahead = 0): Worksite | null {
    const p = spoken(n); if (n.missing || n.part === "out" || p === "small_parts") return null; const row = n.year === "1914" ? B.lineX.findIndex((x) => Math.abs(x - n.x) < 0.5) + 1 : n.heading > 0 ? 1 : 2, w = WORK[`${n.year}.${n.finish || p === "fluids" ? "water" : p}.${row}`] ?? WORK[`${n.year}.${stepOf(p)}.${row}`];
    return w?.places.length ? new Worksite(n, f, ahead, w) : null;
  }
  private constructor(private readonly n: Need, private readonly f: StageFrame, ahead: number, private readonly w: Work) {
    [this.x, this.z] = local(n.x, n.z, n.heading, ahead, 0); const at = (a: number, l: number, h: number): P3 => { const [x, z] = local(this.x, this.z, n.heading, a, l); return [x, h, z]; };
    this.aim = at(w.aim[0], w.aim[1], 0.8); this.marks = [...w.hands.map(([a, l, h]) => at(a, l, h)), at(w.way / 2 - 1, 0, 0.75), at(w.way / 2 + 1, 0, 0.75)];
    const near = (x: number, z: number, r = 6.5): boolean => Math.hypot(x - this.aim[0], z - this.aim[2]) < r, crew = new Set([...n.fit, ...n.bring]), side = Math.abs(Math.sin(n.heading)) > 0.7;
    if (n.year === "1913") { // of 1914 the timber, the racks and the next cars were there when the places were tried
      this.solids.push(...TIMBER["1913"].filter((b) => near((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)));
      for (const c of f.cars) if (c.id !== n.unit && near(c.x, c.z)) { const a = side ? 1.5 : 0.5, l = side ? 0.5 : 1.5; this.solids.push({ x0: c.x - a, x1: c.x + a, z0: c.z - l, z1: c.z + l, top: c.y + 0.9 }); }
      for (const c of f.trucks) if (near(c.x, c.z)) this.solids.push({ x0: c.x - 0.5, x1: c.x + 0.5, z0: c.z - 0.8, z1: c.z + 0.8, top: c.load ? 1.2 : 0.5 });
    }
    for (const m of f.men) if (!crew.has(m.id) && (m.action !== "walk" || m.speed < 0.2) && near(m.x, m.z)) {
      const low = /bend|kneel|lean/.test(m.posture ?? ""), b = (d: number, r: number, top: number): void => { const x = m.x + Math.sin(m.heading) * d, z = m.z + Math.cos(m.heading) * d; this.solids.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, top: m.y + top }); }; b(0, 0.22, low ? 1.2 : 1.7); if (low || m.action === "work") b(0.4, 0.22, low ? 1.25 : 1.4); this.idle.push([m.x, m.z]);
    }
  }
  /** What one of the places is worth today. */
  private today(p: readonly number[], eye: P3): number { let v = worth(p); for (const m of this.marks) if (this.solids.some((b) => cuts(b, eye, m))) v -= 5 / this.marks.length; const ax = this.aim[0] - eye[0], az = this.aim[2] - eye[2], L = Math.hypot(ax, az) || 1; for (const [x, z] of this.idle) { const d = Math.hypot(x - eye[0], z - eye[2]); if (d < 1.9 && (x - eye[0]) * ax + (z - eye[2]) * az > 0.72 * d * L) v -= 1.5 * (1.9 - d) + 0.3; } /* a broad back in front of him */ return v; }
  /** What this place is worth, by the nearest one that was tried; 0 where none is near. */
  here(eye: P2): number { const [a, l] = toLocal(this.x, this.z, this.n.heading, eye[0], eye[1]); let best = 0, least = 0.55; for (const p of this.w.places) { const d = Math.hypot(p[0] - a, p[1] - l); if (d < least) { least = d; best = this.today(p, [eye[0], START.eye, eye[1]]); } } return best; }
  /** The best place on the floor; `from`: where he stands, a nearer one is a little better. `now`: his car stands there already, and must be plain to see at once. */
  place(blockers: readonly WalkBlocker[], from: P2, now: boolean): { at: P3; worth: number } | null {
    const R = 0.34, n = this.n; let best: P3 | null = null, most = -Infinity, value = 0;
    const free = (x: number, z: number): boolean => x > HALL.minX + 0.6 && x < HALL.maxX - 0.6 && z > HALL.northZ + 1 && z < HALL.southZ - 1 && !blockers.some((b) => x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R) && !this.f.men.some((m) => m.action !== "walk" && Math.hypot(m.x - x, m.z - z) < 0.75) && !this.f.trucks.some((m) => Math.hypot(m.x - x, m.z - z) < 1.2);
    const all = this.w.places.map((p) => { const [x, z] = local(this.x, this.z, n.heading, p[0], p[1]); return { p, eye: [x, START.eye, z] as P3, v: worth(p) - Math.min(0.5, Math.hypot(x - from[0], z - from[1]) / 14) }; }).sort((a, b) => b.v - a.v);
    for (const q of all) { if (q.v <= most) break; if (!free(q.eye[0], q.eye[2])) continue; const w = this.today(q.p, q.eye); let v = q.v + w - worth(q.p); if (now) { const s = sight(q.eye, n, n.unit, this.f); v -= 5 * Math.max(0, s.hidden - 0.3) + (s.face ? 4 : 0) + Math.max(0, s.far - 5.5); } if (v > most) { most = v; best = q.eye; value = w; } }
    return best && { at: best, worth: value };
  }
}
/** Does the line from the eye to the point go through the box, short of the point itself? */
function cuts(b: Block, e: P3, p: P3): boolean {
  let t0 = 0, t1 = 0.94; for (const [o, d, lo, hi] of [[e[0], p[0] - e[0], b.x0, b.x1], [e[1], p[1] - e[1], 0, b.top], [e[2], p[2] - e[2], b.z0, b.z1]] as const) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; } const a = (lo - o) / d, c = (hi - o) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
  return t0 < t1;
}
