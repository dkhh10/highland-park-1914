// How a man waits (F74): which of the ways, where he leans, whom he talks with and what he looks at. It follows from the simulated clock, his number, who
// stands beside him, what he can lean on (leans.ts) and how long he has been waiting; never from the rate of the pictures. No three.js.
// All of it is an estimate (D253): waiting men wait, nothing of it is work, and nothing is said about breaks or rules.
import { hyp } from "../core/hyp";
import type { ManPose, StageFrame, Year } from "../contract";
import { CLIPS, type ClipName } from "./clipdata";
import { LEANS } from "./leans";
import { APART_MAX, scatter } from "./stance";
import { STILL, numberOf, spread } from "./timing";

/** What the rest of the module needs to know: the clip and where in it he is; the place and the facing if he goes to something or turns to somebody; what he looks at (m, world), null = ahead. */
export interface Way { clip: ClipName; phase: number; at: { x: number; z: number } | null; h: number | null; gaze: readonly [number, number, number] | null; /** His spot beside the drawn-up place when another man stands close (m), null = the lot. */ off: readonly [number, number] | null }
/** Ways for a short wait; for a long one: arms folded, the post, the sill, on his heels. The wrench in the hand only where the line comes to the man. */
const SHORT = { "1913": ["wait_shift", "wait_hips", "wait_wipe", "stand_pocket", "wait_shift"], "1914": ["wait_shift", "stand_tool", "wait_hips", "wait_wipe", "stand_pocket"] } as const, LONG = ["wait_fold", "wait_shift", "wait_hips", "wait_fold", "wait_wipe", "wait_hear"] as const;
/** The clips that stand for "he waits"; the others of timing.ts are work or walking. */
export const IDLE: ReadonlySet<string> = new Set(["stand_rest", "stand_look", "stand_hips", "stand_fold", "stand_watch", "stand_wipe", "stand_tool", "stand_pocket"]);
/** The face he leans on, behind his place in the clip (m at the figure's size; waitclips.py, WALL). */
export const WALL = 0.15;
/** The sill has one height: only men within 2 per cent of this size put their hands on it, or the palms would hang over it or sink in (2 % = 18 mm; waitclips.py). */
const SILL = { size: 0.985, within: 0.02 } as const;
/** Seconds: he settles down (folds his arms, leans, squats, talks) only after so long; how long he keeps to one way (from, to); how long a talk goes on, and one man's turn in it. */
export const TIME = { settle: 4, squat: 14, bout: [24, 44], talk: 26, turn: 11 } as const;
/** Metres: farthest a man goes to a post or to the sill; nearest and farthest a man he talks with; within this no two men wait in the same way. */
export const REACH = { lean: 0.8, near: 0.55, talk: 1.75, same: 3.2 } as const;
/** Share of the talks among the times two men could; of the men with nothing to lean on who squat (1913: spare men wait for minutes). */
const TALKS = 0.55, SQUATS = 0.13;
/** Farthest he turns his body to the other man (rad); the head does the rest. */
const TURNS = 1.15, ROUND = 2.3;

/** Middle to middle two men who stand need so much (m): shoulders 0.47 and an elbow. Until 26 December the lot drew each man up to 0.26 m from his place without looking at the others: places 0.62 m apart became 0.4 m, and one forearm lay in the other's thigh (F122). */
export const ROOM = 0.74;
/** Ways with the elbows out: not where the next man is nearer than ROOM. */
const BROAD: ReadonlySet<ClipName> = new Set<ClipName>(["wait_hips", "wait_fold", "wait_talk"]);

const frac = (x: number): number => x - Math.floor(x), wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const hash = (a: number, b: number, c = 0): number => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 3, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

interface Mind { since: number; frame: number; slot: number; clip: ClipName; at: { x: number; z: number } | null; h: number | null; way: Way }
/** Where in a loop he is: his own pace, his own beginning. */
export const phaseOf = (clip: ClipName, n: number, t: number): number => frac(t / 1000 / (CLIPS[clip].seconds * (0.88 + 0.34 * spread(n, 4))) + spread(n, 0) + 0.37 * spread(n, 7));

export const waitsNow = (p: ManPose): boolean => (p.action === "wait" || p.action === "rest") && p.op !== "stage.drive" && !p.carrying && !p.handling && p.speed <= STILL;

export class Waits {
  /** Who does not wait, in this picture: whom one who waits may look at. */
  private readonly busy: ManPose[] = [];
  private readonly minds = new Map<string, Mind>(); private count = 0; private last = NaN;
  clear(): void { this.minds.clear(); this.last = NaN; }
  of(id: string): Way | null { const m = this.minds.get(id); return m && m.frame === this.count ? m.way : null; }
  /** `size`: his height and breadth against the figure; `apron`: he does not squat. */
  plan(f: Pick<StageFrame, "t" | "year" | "men" | "cars">, who: (id: string) => { broad: number; tall: number; apron: boolean }): void {
    const { t, year } = f, first = Number.isNaN(this.last); this.count++; this.last = t;
    const idle: ManPose[] = [], busy = this.busy; busy.length = 0; for (const p of f.men) (waitsNow(p) ? idle : busy).push(p); const grid = new Map<number, ManPose[]>(), key = (x: number, z: number) => Math.floor(x / 2) * 4096 + Math.floor(z / 2) + 2048;
    for (const p of idle) { const k = key(p.x, p.z), l = grid.get(k); if (l) l.push(p); else grid.set(k, [p]); }
    const about = (p: ManPose, r: number): { q: ManPose; d: number }[] => { const out: { q: ManPose; d: number }[] = [], n = Math.ceil(r / 2); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const q of grid.get(key(p.x + 2 * i, p.z + 2 * j)) ?? []) if (q !== p) { const d = hyp(q.x - p.x, q.z - p.z); if (d <= r) out.push({ q, d }); } return out.sort((a, b) => a.d - b.d || numberOf(a.q.id) - numberOf(b.q.id)); };
    for (const p of idle) { const m = this.minds.get(p.id); if (!m) this.minds.set(p.id, { since: first ? t - 1e6 * spread(numberOf(p.id), 3) : t, frame: this.count, slot: NaN, clip: "wait_shift", at: null, h: null, way: { clip: "wait_shift", phase: 0, at: null, h: null, gaze: null, off: null } }); else { if (m.frame !== this.count - 1 || m.since > t) { m.since = t; m.slot = NaN; } m.frame = this.count; } }
    // two men who are each other's nearest
    const near = new Map<ManPose, ManPose>(); for (const p of idle) {
      let best: ManPose | null = null, least = Infinity; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get(key(p.x + 2 * i, p.z + 2 * j)); if (l) for (const q of l) { const dx = q.x - p.x, dz = q.z - p.z; if (q === p || dx > REACH.talk || dx < -REACH.talk || dz > REACH.talk || dz < -REACH.talk) continue; const d = hyp(dx, dz); if (d <= REACH.talk && d >= REACH.near && (d < least || (d === least && numberOf(q.id) < numberOf(best!.id)))) { least = d; best = q; } } }
      if (best) near.set(p, best);
    }
    const taken: { x: number; z: number }[] = [], spot = this.spots(f.men, idle);
    for (const p of [...idle].sort((a, b) => numberOf(a.id) - numberOf(b.id))) {
      const n = numberOf(p.id), m = this.minds.get(p.id)!, own = spot.get(p.id), tight = !!own && own.gap < ROOM - 0.02, e = (t - m.since) / 1000, w = m.way, bout = TIME.bout[0] + (TIME.bout[1] - TIME.bout[0]) * spread(n, 1), long = e > TIME.settle, turnOf = t / 1000 / bout + spread(n, 2), slot = Math.floor(turnOf) * 4 + (long ? 1 : 0) + (e > TIME.squat ? 2 : 0);
      const q = near.get(p), pal = q && near.get(q) === p && long && t - this.minds.get(q.id)!.since > TIME.settle * 1000 ? talk(p, q, t) : null;
      if (m.slot !== slot) {
        // a new bout, or he has now waited long enough to settle down: what stands beside him decides first, then the lot
        const k = Math.floor(turnOf), lot = hash(n, k, 1), g = who(p.id), lean = long && lot < 0.72 ? leanAt(p, year, g.broad, taken, Math.abs(g.tall - SILL.size) < SILL.within) : null, kept = m.slot === m.slot && Math.floor(m.slot / 4) === k && m.at !== null; m.slot = slot;
        if (!kept) {
          m.at = lean && { x: lean.x, z: lean.z }; m.h = lean ? lean.h : null;
          if (lean) m.clip = lean.clip;
          else if (year === "1913" && e > TIME.squat && !g.apron && lot > 1 - SQUATS) m.clip = "wait_squat";
          else { const l: readonly ClipName[] = long ? LONG : SHORT[year], has = new Set(about(p, REACH.same).slice(0, 5).map((o) => this.minds.get(o.q.id)!.clip)), i = Math.floor(hash(n, k, 2) * l.length); m.clip = l[i]; for (let j = 0; j < l.length; j++) { const c = l[(i + j) % l.length]; if (!has.has(c) && !(tight && BROAD.has(c))) { m.clip = c; break; } } }
        }
      }
      // his hands are free for a few seconds in the middle of his operation (the second man at the wheels of 1913, D420): hands down, his eyes on the stack, no leaning, no talk
      const next = year === "1913" && p.action === "wait" && p.reach === "low" && p.op !== null; if (next) m.at = null;
      if (m.at) taken.push(m.at);
      if (next) { w.clip = "wait_shift"; w.at = null; w.h = null; w.gaze = [p.x + 1.7 * Math.sin(p.heading), p.y + 0.5, p.z + 1.7 * Math.cos(p.heading)]; }
      else if (pal && !m.at && m.clip !== "wait_squat" && !this.minds.get(q!.id)!.at && this.minds.get(q!.id)!.clip !== "wait_squat") { w.clip = pal.speaks ? "wait_talk" : "wait_hear"; w.at = null; w.h = pal.h; w.gaze = [q!.x, p.y + 1.55, q!.z]; }
      else { w.clip = m.clip; w.at = m.at; w.h = m.h; w.gaze = look(p, n, t, f.cars, busy, q); }
      w.off = own ? own.off : null; if (tight && !w.at && BROAD.has(w.clip)) w.clip = w.clip === "wait_talk" ? "wait_hear" : "wait_shift";
      w.phase = phaseOf(w.clip, n, t);
    }
    if (this.count % 512 === 0) for (const [id, m] of this.minds) if (m.frame !== this.count) this.minds.delete(id);
  }
  /** Who stands close to another man, waiting or at work: his spot is the lot's if that leaves room, else the one near his place, never ahead of it, that leaves the most. In the order of their numbers, so every picture says the same. */
  private stood = { sum: NaN, n: 0, spots: new Map<string, { off: [number, number]; gap: number }>() };
  /** Where those stand who are near him: x, z, x, z ... */
  private readonly around: number[] = [];
  private spots(all: readonly ManPose[], idle: readonly ManPose[]): Map<string, { off: [number, number]; gap: number }> {
    // only who stands counts: as long as nobody comes, goes or turns, the spots stay as they are
    let sum = idle.length, n = 0; for (const q of all) if (q.speed <= STILL) { n++; sum = (sum * 1.000003 + q.x * 3.17 + q.z * 7.31 + q.y * 1.9 + q.heading) % 1e6; } for (const q of idle) sum = (sum * 1.000003 + numberOf(q.id)) % 1e6;
    if (sum === this.stood.sum && n === this.stood.n) return this.stood.spots;
    const out = new Map<string, { off: [number, number]; gap: number }>(), far = ROOM + 2 * APART_MAX, grid = new Map<number, ManPose[]>(), key = (x: number, z: number): number => Math.floor(x / far) * 4096 + Math.floor(z / far) + 2048;
    for (const q of all) if (q.speed <= STILL) { const k = key(q.x, q.z), l = grid.get(k); if (l) l.push(q); else grid.set(k, [q]); }
    const waits = new Set(idle);
    for (const p of [...idle].sort((a, b) => numberOf(a.id) - numberOf(b.id))) {
      const near = this.around; near.length = 0; let first = scatter(numberOf(p.id), p.heading);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get(key(p.x + i * far, p.z + j * far)); if (l) for (const q of l) if (q !== p && Math.abs(q.y - p.y) < 0.5 && hyp(q.x - p.x, q.z - p.z) < far) { const o = out.get(q.id); if (o) near.push(q.x + o.off[0], q.z + o.off[1]); else if (waits.has(q)) near.push(q.x - 0.06 * Math.sin(q.heading), q.z - 0.06 * Math.cos(q.heading)); else near.push(q.x, q.z); } }
      if (!near.length) continue;
      const gap = (x: number, z: number): number => { let d = 9; for (let i = 0; i < near.length; i += 2) d = Math.min(d, hyp(p.x + x - near[i], p.z + z - near[i + 1])); return d; };
      let best = gap(first[0], first[1]); if (best < ROOM) { const c = Math.cos(p.heading), q = Math.sin(p.heading); for (const back of [0.06, 0.15, APART_MAX]) for (const side of [0, 0.09, -0.09, 0.18, -0.18, 0.25, -0.25]) { if (hyp(back, side) > APART_MAX + 1e-9) continue; const x = side * c - back * q, z = -side * q - back * c, g = Math.min(ROOM, gap(x, z)); if (g > best + 0.015) { best = g; first = [x, z]; } } }
      out.set(p.id, { off: first, gap: best });
    }
    this.stood = { sum, n, spots: out }; return out;
  }
}

/** Do these two talk now, who speaks, and which way does `p` turn? The same answer from both sides. */
function talk(p: ManPose, q: ManPose, t: number): { speaks: boolean; h: number } | null {
  const a = numberOf(p.id), b = numberOf(q.id), lo = Math.min(a, b), hi = Math.max(a, b), own = hash(lo, hi, 5), s = t / 1000 / TIME.talk + own, k = Math.floor(s); if (hash(lo, hi, k) > TALKS) return null;
  const d = (u: ManPose, v: ManPose): number => wrap(Math.atan2(v.x - u.x, v.z - u.z) - u.heading), mine = d(p, q); if (Math.abs(mine) > ROUND || Math.abs(d(q, p)) > ROUND) return null;
  const one = (Math.floor(t / 1000 / TIME.turn + own) + (own > 0.5 ? 1 : 0)) % 2 === 0; return { speaks: (a === lo) === one, h: p.heading + Math.max(-TURNS, Math.min(TURNS, 0.8 * mine)) };
}
/** The nearest free thing for his back. */
function leanAt(p: ManPose, year: Year, broad: number, taken: readonly { x: number; z: number }[], sill: boolean): { clip: ClipName; x: number; z: number; h: number } | null {
  if (p.y > 0.05) return null; const L = LEANS[year], off = WALL * broad, free = (x: number, z: number): boolean => !taken.some((q) => hyp(q.x - x, q.z - z) < 0.7);
  if (sill && L.sill.x - p.x > 0 && L.sill.x - off - p.x < REACH.lean) for (const [a, b] of L.sill.z) { const z = Math.max(a, Math.min(b, p.z)), x = L.sill.x - off; if (Math.abs(z - p.z) < 0.4 && free(x, z)) return { clip: "wait_sill", x, z, h: -Math.PI / 2 }; }
  for (const [x, z, way] of L.posts) { const Z = z + way * off, X = Math.max(x - 0.1, Math.min(x + 0.1, p.x)); if (hyp(X - p.x, Z - p.z) < REACH.lean && free(X, Z)) return { clip: "wait_post", x: X, z: Z, h: way > 0 ? 0 : Math.PI }; }
  return null;
}
/** What he looks at for the next few seconds: the car that comes, a man at work, the man beside him, or nothing. */
function look(p: ManPose, n: number, t: number, cars: StageFrame["cars"], busy: readonly ManPose[], beside: ManPose | undefined): readonly [number, number, number] | null {
  const hold = 3.2 + 3.6 * spread(n, 8), k = Math.floor(t / 1000 / hold + spread(n, 5)), lot = hash(n, k, 9); if (lot < 0.24) return null;
  if (lot > 0.88 && beside) return [beside.x, p.y + 1.55, beside.z];
  if (lot < 0.62) { let best: StageFrame["cars"][number] | null = null, d = 9; for (const c of cars) { const dx = c.x - p.x, dz = c.z - p.z; if (dx >= d || dx <= -d || dz >= d || dz <= -d) continue; /* most of the hall is farther off than the nearest so far: no root, no angle for them */ const e = hyp(dx, dz), s = e < 1.2 ? 3 : e; if (s < d && Math.abs(wrap(Math.atan2(dx, dz) - p.heading)) < 1.9) { d = s; best = c; } } if (best) return [best.x, 0.75, best.z]; }
  let best: ManPose | null = null, d = 7; for (const q of busy) { const dx = q.x - p.x, dz = q.z - p.z, far = d * 1.43; /* the lot makes a way at most by 0.7 shorter */ if (dx >= far || dx <= -far || dz >= far || dz <= -far) continue; const e = hyp(dx, dz) * (0.7 + 0.6 * hash(numberOf(q.id), k, n)); if (e < d && Math.abs(wrap(Math.atan2(dx, dz) - p.heading)) < 1.9) { d = e; best = q; } }
  return best && [best.x, best.y + (best.action === "work" ? 1 : 1.5), best.z];
}
