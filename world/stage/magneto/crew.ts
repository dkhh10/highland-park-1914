// The seven men of the stretch: who they are, and their bodies in every picture.
import { castOf } from "../men/cast";
import { CLIPS } from "../men/clipdata";
import type { Crowd } from "../men/crowd";
import { faceOf } from "../men/face";
import { wardrobeOf } from "../men/index";
import { heading, work, type Solved } from "./body";
import type { V } from "./hand";
import type { Shop } from "./jobs";
import { PLAN, STOOP, type State } from "./plan";

/** How far (rad) the back may bend against the clip. */
const LIMITS: Record<State, [number, number]> = { A: [-0.1, 0.7], B: [-0.1, 0.4] };
export interface Man { solved: Solved; rows: number; body: string }
export class Crew {
  readonly men: Man[] = []; private readonly cast: { n: number; c: ReturnType<typeof castOf> }[] = []; private readonly slots: number[] = []; private readonly face = new Float32Array(8); private readonly outs; private readonly heads;
  constructor(private readonly crowd: Crowd, private readonly shop: Shop, private readonly state: State) {
    const w = wardrobeOf(crowd); this.outs = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "outfit"); this.heads = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "head");
    const seen = new Set<string>(); for (let n = 11; this.cast.length < shop.jobs.length; n++) { const c = castOf(n, w), p = this.outs[c.outfit][0]; if (p.foreman || seen.has(p.name) || this.cast.some((x) => x.c.head === c.head)) continue; seen.add(p.name); this.cast.push({ n, c }); this.slots.push(-1); }
  }
  pose(t: number, eye: { x: number; z: number }): void {
    const { crowd, shop, state } = this, plan = PLAN[state]; crowd.begin();
    shop.jobs.forEach((_, k) => {
      const { n, c } = this.cast[k], out = this.outs[c.outfit], body = out[0].body, clip = plan.body as "line_low", ph = t / CLIPS[clip].seconds + n * 0.137, z = shop.facing(k) * plan.stand;
      const slot = crowd.put(body, out[1], { x: shop.x[k], y: 0, z, heading: 0, scale: 1, lx: 0, lz: 0 }, [{ clip, phase: ph, w: 1 }], faceOf(n, t, clip, this.face), c.tints, true), rows = slot * crowd.stride * 4;
      let calm: V = [0, 0, 0]; for (let j = -4; j <= 4; j++) for (const s of ["L", "R"] as const) { const p = shop.aim(k, s, t + j * 0.16).p; calm = [calm[0] + p[0] / 18, calm[1] + p[1] / 18, calm[2] + p[2] / 18]; }
      const solved = work(crowd.data, rows, body, { L: shop.aim(k, "L", t), R: shop.aim(k, "R", t) }, calm, shop.jobs[k].tool ? STOOP[state].tool : STOOP[state].set, LIMITS[state]); if (shop.facing(k) > 0) heading(crowd.data, rows, crowd.h.bones, Math.PI);
      this.men[k] = { solved, rows, body }; const l = Math.hypot(shop.x[k] - eye.x, z - eye.z) < 4.5 ? 0 : 1, was = this.slots[k] < 0 ? slot : this.slots[k]; for (const p of [out[1], this.heads[c.head][1]]) { crowd.draw(p, l, slot, was); crowd.draw(p, 1, slot, slot, true); } this.slots[k] = slot;
    });
    crowd.end();
  }
}
