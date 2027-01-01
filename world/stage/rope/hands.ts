// Hands that lie on what moves: the crank of the windlass, the edge of the dash board, the tank. The clip gives the man's stand; his trunk leans and his arms go to the grip, as with every other hold in the hall (men/reach.ts).
import type { StageFrame } from "../contract";
import type { createModule } from "../men/index";
import { lean, reach, type Aim } from "../men/reach";
import { carZ, CRANKER, crankAt, LINE, WALKERS, type V3 } from "./place";
type Dev = ReturnType<typeof createModule>["dev"];
/** Half the way between his hands on the grip (m). */
const APART = 0.085, THICK = 0.0165;
/** Farthest a palm stayed from its hold in this picture (m), by man. */
export const short = new Map<string, number>();
export function hands(dev: Dev, f: StageFrame, s: number): void {
  const root = (o: number): V3 => { const r = o + dev.crowd.h.bones * 12 + 40; return [dev.crowd.data[r], dev.crowd.data[r + 1], dev.crowd.data[r + 2]]; };
  for (const w of WALKERS) { const h = w.hold, m = h && dev.slotOf(w.id); if (!h || !m) continue; const o = m.slot * dev.crowd.stride * 4, r = root(o), g: Aim = { p: [LINE - h.p[0] - r[0], h.p[1] - r[1], carZ(s) - h.p[2] - r[2]], out: [-h.out[0], h.out[1], -h.out[2]], fingers: [-h.fingers[0], h.fingers[1], -h.fingers[2]], w: 1 }; short.set(w.id, reach(dev.crowd.data, o, m.body, h.side, g).short); }
  const at = dev.slotOf(CRANKER), man = f.men.find((m) => m.id === CRANKER); if (!at || !man) return;
  const D = dev.crowd.data, o = at.slot * dev.crowd.stride * 4, bones = dev.crowd.h.bones, r = root(o), g = crankAt(s).grip, a = [g[0] - r[0], g[1] - r[1], g[2] - r[2]];
  // palms from above and behind, the fingers over the grip
  const out: V3 = [0, -0.82, 0.57], fingers: V3 = [0, 0.57, 0.82], aim = (x: number): Aim => ({ p: [a[0] + x, a[1] - out[1] * THICK, a[2] - out[2] * THICK], out, fingers, w: 1 }), L = aim(APART), R = aim(-APART);
  lean(D, o, bones, at.body, { L, R }); short.set(CRANKER, Math.max(reach(D, o, at.body, "L", L).short, reach(D, o, at.body, "R", R, bones - 1).short));
}
