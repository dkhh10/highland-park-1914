// The men of the line: who they are, and their bodies in every picture.
import { castOf } from "../men/cast";
import { CLIPS } from "../men/clipdata";
import { KF, lodAt, type Crowd } from "../men/crowd";
import { faceOf } from "../men/face";
import { wardrobeOf } from "../men/index";
import { grasp, heading, posture, work, type Solved, type Stand } from "./body";
import { hold, HOLDS, type V } from "./hand";
import type { Shop } from "./jobs";
import { PLAN, STOOP, type State } from "./plan";

/** How far (rad) the back may bend against the clip. */
const LIMITS: Record<State, [number, number]> = { A: [-0.1, 0.7], B: [-0.1, 0.4] };
/** World place (m) of the middle of the line, and the turn of its axes about the vertical (rad). */
export interface Place { x: number; z: number; yaw: number }
export const toWorld = (p: Place, x: number, z: number): [number, number] => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + c * x + s * z, p.z - s * x + c * z]; };
export interface Man { solved: Solved; rows: number; body: string }
/** Seconds between two postures of the trunk; a cubic B-spline goes through their neighbourhood. */
const EVEN = 0.2;
interface Kept { roll: { L: number; R: number }; m: Float32Array }
/** A man further off goes evenly from one solved posture (at second a) to the next (at second b). */
interface Between { ta: number; tb: number; a: Kept; b: Kept }
/** So many men get a new posture in one picture, at most; whoever has to wait stands a moment longer as he is, his hands stay at their work (estimate, D441). With fast time a posture costs a quarter. */
const MOST = { life: 7, fast: 14 };
export class Crew {
  readonly men: Man[] = []; private readonly cast: { n: number; c: ReturnType<typeof castOf> }[] = []; private readonly slots: number[] = []; private readonly face = new Float32Array(KF); private readonly outs; private readonly heads;
  /** Where the middle of the line lies in the world and how its axes are turned there; not given: the test page, where they are the world's own. */
  constructor(private readonly crowd: Crowd, private readonly shop: Shop, private readonly state: State, private readonly place: Place | null = null) {
    const w = wardrobeOf(crowd); this.outs = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "outfit"); this.heads = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "head");
    // no man like one of his neighbours, and nobody twice as long as the wardrobe allows it
    for (let n = 11, tries = 0; this.cast.length < shop.jobs.length; n++, tries++) { const c = castOf(n, w), p = this.outs[c.outfit][0], near = tries > 600 ? this.cast.slice(-3) : tries > 150 ? this.cast.slice(-8) : this.cast; if (p.foreman || near.some((x) => x.c.head === c.head || this.outs[x.c.outfit][0].name === p.name)) continue; this.cast.push({ n, c }); this.slots.push(-1); }
  }
  private readonly kept = new Map<number, Between>(); /** Whose arm was too short for his work in the last picture, because his back lagged behind: he comes first, and for a short stretch. */ private readonly strained = new Set<number>(); /** Postures solved for men further off in the last picture (tests). */ solves = 0; private readonly trunks: Map<number, Stand>[] = []; private last = 0; private pace = 0;
  /** Seconds from one solved posture to the next at this distance; 0: solved for every picture. More when time runs fast. The test page solves all. */
  private step(d: number): number { if (!this.place || d < 3.2) return 0; const s = d < 9 ? 0.1 : 0.2; return s * 2 ** Math.max(0, Math.ceil(Math.log2((2.5 * this.pace) / s))); }
  /** After a jump of the clock: nobody comes from where he was. */
  /** The picture jumps, but what was worked out for this moment stays good (Cast, wheel.ts). */
  anew(): void { this.slots.fill(-1); }
  cut(): void { this.anew(); this.kept.clear(); this.strained.clear(); }
  /** Who is left out of the picture: his head is where the visitor's is. */
  hidden: (k: number) => boolean = () => false;
  /** Works out ahead what the first picture at t needs, in small pieces with `rest` between them: how the hands lie round every tool and part, and how each man stands. */
  async prepare(t: number, eye: { x: number; z: number }, rest: () => Promise<void>): Promise<void> {
    const seen = new Set<string>(); for (const { c } of this.cast) { const b = this.outs[c.outfit][0].body; if (seen.has(b)) continue; seen.add(b); for (const s of ["L", "R"] as const) for (const n of HOLDS) { hold(b, s, n); await rest(); } }
    for (let k = 0; k < this.cast.length; k++) { this.pose(t, eye, k); await rest(); }
  }
  /** Time runs several times faster: between two pictures lies more than EVEN evens out, so the trunk is taken as it is at that moment, at a quarter of the cost. */
  fast = false;
  /** `only`: one man alone, for prepare(). */
  pose(t: number, eye: { x: number; z: number }, only = -1): void {
    const { crowd, shop, state, place } = this, plan = PLAN[state]; if (t !== this.last) this.pace = Math.min(1, Math.max(0, t - this.last)); this.last = t; crowd.begin(); this.solves = 0;
    // whose posture is used up: those who wait longest come first, and no picture has to solve them all, also when the pace of time has just changed (D441)
    const far = (k: number): number => { const z = shop.facing(k) * plan.stand, [X, Z] = place ? toWorld(place, shop.place(k, t), z) : [shop.place(k, t), z]; return Math.hypot(X - eye.x, Z - eye.z); }, due = new Set<number>(), fresh = only >= 0 ? 1 : shop.jobs.reduce((n, _, k) => n + (this.step(far(k)) && !this.kept.has(k) ? 1 : 0), 0);
    { const l: [number, number][] = []; shop.jobs.forEach((_, k) => { if (only >= 0 && k !== only) return; const s = this.step(far(k)), q = this.kept.get(k); if (!s || !q) return; const late = this.strained.has(k) && t > q.ta + 1e-6 ? 99 : t >= q.tb ? (t - q.tb) / s + 1 : t < q.ta - 1e-6 || q.tb - t > 2 * s ? 0.5 : 0; if (late) l.push([late, k]); }); l.sort((a, b) => b[0] - a[0]).slice(0, this.fast ? MOST.fast : MOST.life).forEach(([, k]) => due.add(k)); }
    shop.jobs.forEach((_, k) => {
      if (only >= 0 && k !== only) return; const { n, c } = this.cast[k], out = this.outs[c.outfit], body = out[0].body, clip = plan.body as "line_low", ph = t / CLIPS[clip].seconds + n * 0.137, z = shop.facing(k) * plan.stand, [X, Z] = place ? toWorld(place, shop.place(k, t), z) : [shop.place(k, t), z], d = Math.hypot(X - eye.x, Z - eye.z), turn = (shop.facing(k) > 0 ? Math.PI : 0) + (place?.yaw ?? 0);
      const slot = crowd.put(body, out[1], { x: X, y: 0, z: Z, heading: 0, scale: 1, lx: 0, lz: 0 }, [{ clip, phase: ph, w: 1 }], faceOf(n, t, clip, this.face), c.tints, d < 14), rows = slot * crowd.stride * 4;
      const aims = (at: number) => ({ L: shop.aim(k, "L", at), R: shop.aim(k, "R", at) }), calmAt = (at: number): V => { let calm: V = [0, 0, 0]; for (let j = -4; j <= 4; j++) for (const s of ["L", "R"] as const) { const p = shop.aim(k, s, at + j * 0.16).p; calm = [calm[0] + p[0] / 18, calm[1] + p[1] / 18, calm[2] + p[2] / 18]; } return calm; };
      const step = this.step(d), pose = (at: number): Solved => {
        const lean = (n: number): Stand => posture(crowd.data, rows, body, aims(n), calmAt(n), shop.jobs[k].tool ? STOOP[state].tool : STOOP[state].set, LIMITS[state]);
        const u = at / EVEN, i = Math.floor(u), f = u - i, w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6], stand: Stand = this.fast ? lean(at) : [0, 0, 0, 0, 0, 0], q = (this.trunks[k] ??= new Map()); for (const j of q.keys()) if (j < i - 3 || j > i + 4) q.delete(j);
        if (!this.fast) for (let j = 0; j < 4; j++) { const n = i - 1 + j; let v = q.get(n); if (!v) q.set(n, (v = lean(n * EVEN))); for (let e = 0; e < 6; e++) stand[e] += w[j] * v[e]; }
        const r = work(crowd.data, rows, body, aims(at), calmAt(at), stand); if (turn) heading(crowd.data, rows, crowd.h.bones, turn); return r;
      };
      let solved: Solved; if (!step) { solved = pose(t); this.kept.delete(k); const now = aims(t); if ((["L", "R"] as const).some((s) => Math.hypot(...solved[s].tcp.map((x, i) => x - now[s].p[i])) > 0.002)) solved = { ...grasp(crowd.data, rows, body, now, { L: solved.L.roll, R: solved.R.roll }, turn), pitch: solved.pitch }; } else {
        // further away a posture is solved some times a second and the picture goes evenly from one to the next: the solving is what costs. His hands are put on their work in every picture (D439)
        const size = crowd.h.bones * 12, own = crowd.data.slice(rows, rows + size), make = (at: number): Kept => { this.solves++; crowd.data.set(own, rows); const s = pose(at); return { roll: { L: s.L.roll, R: s.R.roll }, m: crowd.data.slice(rows, rows + size) }; };
        const show = (q: Between): { L: number; R: number } => { const u = q.tb > q.ta ? Math.max(0, Math.min(1, (t - q.ta) / (q.tb - q.ta))) : 1; for (let j = 0; j < size; j++) crowd.data[rows + j] = q.a.m[j] + (q.b.m[j] - q.a.m[j]) * u; return { L: q.a.roll.L + (q.b.roll.L - q.a.roll.L) * u, R: q.a.roll.R + (q.b.roll.R - q.a.roll.R) * u }; };
        let q = this.kept.get(k); if (!q) { const a = make(t); q = fresh > 2 ? { ta: t, tb: t + step * (0.2 + 0.8 * ((k * 0.618) % 1)), a, b: a } : { ta: t, tb: t + step, a, b: make(t + step) }; this.kept.set(k, q); }
        else if (due.has(k)) { const roll = show(q), a = { roll, m: crowd.data.slice(rows, rows + size) }; const n = this.strained.has(k) ? Math.min(step, 0.05) : step; q = { ta: t, tb: t + n, a, b: make(t + n) }; this.kept.set(k, q); }
        const roll = show(q); const now = aims(t); solved = grasp(crowd.data, rows, body, now, roll, turn);
        if (!this.fast && (["L", "R"] as const).some((s) => Math.hypot(...solved[s].tcp.map((x, i) => x - now[s].p[i])) > 0.004)) this.strained.add(k); else this.strained.delete(k);
      }
      this.men[k] = { solved, rows, body }; const l = place ? lodAt(d * 0.7) : d < 4.5 ? 0 : 1, was = this.slots[k] < 0 ? slot : this.slots[k]; if (!this.hidden(k)) for (const p of [out[1], this.heads[c.head][1]]) { crowd.draw(p, l, slot, was); if (d < 16) crowd.draw(p, Math.max(1, l), slot, slot, true); } this.slots[k] = slot;
    });
    crowd.end();
  }
}
