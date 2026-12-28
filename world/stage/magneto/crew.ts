// The men of the line: who they are, and their bodies in every picture.
import { castOf } from "../men/cast";
import { CLIPS } from "../men/clipdata";
import { KF, lodAt, type Crowd } from "../men/crowd";
import { faceOf } from "../men/face";
import { wardrobeOf } from "../men/index";
import { heading, posture, work, type Solved, type Stand } from "./body";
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
const EVEN = 0.16;
interface Kept { s: Solved; m: Float32Array }
export class Crew {
  readonly men: Man[] = []; private readonly cast: { n: number; c: ReturnType<typeof castOf> }[] = []; private readonly slots: number[] = []; private readonly face = new Float32Array(KF); private readonly outs; private readonly heads;
  /** Where the middle of the line lies in the world and how its axes are turned there; not given: the test page, where they are the world's own. */
  constructor(private readonly crowd: Crowd, private readonly shop: Shop, private readonly state: State, private readonly place: Place | null = null) {
    const w = wardrobeOf(crowd); this.outs = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "outfit"); this.heads = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "head");
    // no man like one of his neighbours, and nobody twice as long as the wardrobe allows it
    for (let n = 11, tries = 0; this.cast.length < shop.jobs.length; n++, tries++) { const c = castOf(n, w), p = this.outs[c.outfit][0], near = tries > 600 ? this.cast.slice(-3) : tries > 150 ? this.cast.slice(-8) : this.cast; if (p.foreman || near.some((x) => x.c.head === c.head || this.outs[x.c.outfit][0].name === p.name)) continue; this.cast.push({ n, c }); this.slots.push(-1); }
  }
  private readonly kept: Record<number, { step: number; i: number; a: Kept; b: Kept }> = {}; private readonly trunks: Map<number, Stand>[] = []; private last = 0; private pace = 0;
  /** Seconds from one solved posture to the next at this distance; 0: solved for every picture. More when time runs fast. The test page solves all. */
  private step(d: number): number { if (!this.place || d < 3.2) return 0; const s = d < 9 ? 0.1 : 0.2; return s * 2 ** Math.max(0, Math.ceil(Math.log2((2.5 * this.pace) / s))); }
  /** After a jump of the clock: nobody comes from where he was. */
  cut(): void { this.slots.fill(-1); }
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
    const { crowd, shop, state, place } = this, plan = PLAN[state]; if (t !== this.last) this.pace = Math.min(1, Math.max(0, t - this.last)); this.last = t; crowd.begin();
    shop.jobs.forEach((_, k) => {
      if (only >= 0 && k !== only) return; const { n, c } = this.cast[k], out = this.outs[c.outfit], body = out[0].body, clip = plan.body as "line_low", ph = t / CLIPS[clip].seconds + n * 0.137, z = shop.facing(k) * plan.stand, [X, Z] = place ? toWorld(place, shop.place(k, t), z) : [shop.place(k, t), z], d = Math.hypot(X - eye.x, Z - eye.z), turn = (shop.facing(k) > 0 ? Math.PI : 0) + (place?.yaw ?? 0);
      const slot = crowd.put(body, out[1], { x: X, y: 0, z: Z, heading: 0, scale: 1, lx: 0, lz: 0 }, [{ clip, phase: ph, w: 1 }], faceOf(n, t, clip, this.face), c.tints, d < 14), rows = slot * crowd.stride * 4;
      const aims = (at: number) => ({ L: shop.aim(k, "L", at), R: shop.aim(k, "R", at) }), calmAt = (at: number): V => { let calm: V = [0, 0, 0]; for (let j = -4; j <= 4; j++) for (const s of ["L", "R"] as const) { const p = shop.aim(k, s, at + j * 0.16).p; calm = [calm[0] + p[0] / 18, calm[1] + p[1] / 18, calm[2] + p[2] / 18]; } return calm; };
      const step = this.step(d), pose = (at: number): Solved => {
        const lean = (n: number): Stand => posture(crowd.data, rows, body, aims(n), calmAt(n), shop.jobs[k].tool ? STOOP[state].tool : STOOP[state].set, LIMITS[state]);
        const u = at / EVEN, i = Math.floor(u), f = u - i, w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6], stand: Stand = this.fast ? lean(at) : [0, 0, 0, 0, 0], q = (this.trunks[k] ??= new Map()); for (const j of q.keys()) if (j < i - 3 || j > i + 4) q.delete(j);
        if (!this.fast) for (let j = 0; j < 4; j++) { const n = i - 1 + j; let v = q.get(n); if (!v) q.set(n, (v = lean(n * EVEN))); for (let e = 0; e < 5; e++) stand[e] += w[j] * v[e]; }
        const r = work(crowd.data, rows, body, aims(at), calmAt(at), stand); if (turn) heading(crowd.data, rows, crowd.h.bones, turn); return r;
      };
      let solved: Solved; if (!step) { solved = pose(t); delete this.kept[k]; } else {
        // further away a posture is solved some times a second and the picture goes evenly from one to the next: the solving is what costs
        const size = crowd.h.bones * 12, own = crowd.data.slice(rows, rows + size), off = ((k * 0.618) % 1) * step, i = Math.floor((t + off) / step), make = (j: number): Kept => { crowd.data.set(own, rows); const s = pose(j * step - off); return { s, m: crowd.data.slice(rows, rows + size) }; };
        let q = this.kept[k]; if (!q || q.step !== step || q.i !== i) q = this.kept[k] = { step, i, a: q && q.step === step && q.i === i - 1 ? q.b : make(i), b: make(i + 1) };
        const u = (t + off) / step - i; for (let j = 0; j < size; j++) crowd.data[rows + j] = q.a.m[j] + (q.b.m[j] - q.a.m[j]) * u; const side = (s: "L" | "R") => ({ ...q.a.s[s], tcp: q.a.s[s].tcp.map((v, j) => v + (q.b.s[s].tcp[j] - v) * u) as V }); solved = { pitch: q.a.s.pitch, L: side("L"), R: side("R") };
      }
      this.men[k] = { solved, rows, body }; const l = place ? lodAt(d * 0.7) : d < 4.5 ? 0 : 1, was = this.slots[k] < 0 ? slot : this.slots[k]; if (!this.hidden(k)) for (const p of [out[1], this.heads[c.head][1]]) { crowd.draw(p, l, slot, was); if (d < 16) crowd.draw(p, Math.max(1, l), slot, slot, true); } this.slots[k] = slot;
    });
    crowd.end();
  }
}
