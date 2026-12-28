// The men of the line: who they are, and their bodies in every picture.
import { castOf } from "../men/cast";
import { CLIPS } from "../men/clipdata";
import { lodAt, type Crowd } from "../men/crowd";
import { faceOf } from "../men/face";
import { wardrobeOf } from "../men/index";
import { heading, work, type Solved } from "./body";
import type { V } from "./hand";
import type { Shop } from "./jobs";
import { PLAN, STOOP, type State } from "./plan";

/** How far (rad) the back may bend against the clip. */
const LIMITS: Record<State, [number, number]> = { A: [-0.1, 0.7], B: [-0.1, 0.4] };
/** World place (m) of the middle of the line, and the turn of its axes about the vertical (rad). */
export interface Place { x: number; z: number; yaw: number }
export const toWorld = (p: Place, x: number, z: number): [number, number] => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + c * x + s * z, p.z - s * x + c * z]; };
export interface Man { solved: Solved; rows: number; body: string }
export class Crew {
  readonly men: Man[] = []; private readonly cast: { n: number; c: ReturnType<typeof castOf> }[] = []; private readonly slots: number[] = []; private readonly face = new Float32Array(8); private readonly outs; private readonly heads;
  /** Where the middle of the line lies in the world and how its axes are turned there; not given: the test page, where they are the world's own. */
  constructor(private readonly crowd: Crowd, private readonly shop: Shop, private readonly state: State, private readonly place: Place | null = null) {
    const w = wardrobeOf(crowd); this.outs = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "outfit"); this.heads = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "head");
    // no man like one of his neighbours, and nobody twice as long as the wardrobe allows it
    for (let n = 11, tries = 0; this.cast.length < shop.jobs.length; n++, tries++) { const c = castOf(n, w), p = this.outs[c.outfit][0], near = tries > 600 ? this.cast.slice(-3) : tries > 150 ? this.cast.slice(-8) : this.cast; if (p.foreman || near.some((x) => x.c.head === c.head || this.outs[x.c.outfit][0].name === p.name)) continue; this.cast.push({ n, c }); this.slots.push(-1); }
  }
  /** After a jump of the clock: nobody comes from where he was. */
  cut(): void { this.slots.fill(-1); }
  /** Who is left out of the picture: his head is where the visitor's is. */
  hidden: (k: number) => boolean = () => false;
  pose(t: number, eye: { x: number; z: number }): void {
    const { crowd, shop, state, place } = this, plan = PLAN[state]; crowd.begin();
    shop.jobs.forEach((_, k) => {
      const { n, c } = this.cast[k], out = this.outs[c.outfit], body = out[0].body, clip = plan.body as "line_low", ph = t / CLIPS[clip].seconds + n * 0.137, z = shop.facing(k) * plan.stand, [X, Z] = place ? toWorld(place, shop.x[k], z) : [shop.x[k], z], d = Math.hypot(X - eye.x, Z - eye.z), turn = (shop.facing(k) > 0 ? Math.PI : 0) + (place?.yaw ?? 0);
      const slot = crowd.put(body, out[1], { x: X, y: 0, z: Z, heading: 0, scale: 1, lx: 0, lz: 0 }, [{ clip, phase: ph, w: 1 }], faceOf(n, t, clip, this.face), c.tints, d < 14), rows = slot * crowd.stride * 4;
      let calm: V = [0, 0, 0]; for (let j = -4; j <= 4; j++) for (const s of ["L", "R"] as const) { const p = shop.aim(k, s, t + j * 0.16).p; calm = [calm[0] + p[0] / 18, calm[1] + p[1] / 18, calm[2] + p[2] / 18]; }
      const solved = work(crowd.data, rows, body, { L: shop.aim(k, "L", t), R: shop.aim(k, "R", t) }, calm, shop.jobs[k].tool ? STOOP[state].tool : STOOP[state].set, LIMITS[state]); if (turn) heading(crowd.data, rows, crowd.h.bones, turn);
      this.men[k] = { solved, rows, body }; const l = place ? lodAt(d * 0.7) : d < 4.5 ? 0 : 1, was = this.slots[k] < 0 ? slot : this.slots[k]; if (!this.hidden(k)) for (const p of [out[1], this.heads[c.head][1]]) { crowd.draw(p, l, slot, was); if (d < 16) crowd.draw(p, Math.max(1, l), slot, slot, true); } this.slots[k] = slot;
    });
    crowd.end();
  }
}
