// Feet on the floor: a clip knows nothing of the curve a man walks, of the moment he sets off or of a change of clip, so his bearing foot would
// slide. After the clip has set his bones, the foot that bears him is held where it stood in the last frame and the leg is bent to it (two bones,
// solved from the rows of the palette like the arms in reach.ts); in the air the rest is given back. Works on his own rows only, no three.js.
import { CLIPS, type ClipName } from "./clipdata";
import { LEG_BONES, LEGS, type V3 } from "./palm";
import { add, arc, at, dot, move, sub, turn, unit } from "./reach";

/** What is kept of one foot between two frames; positions in the world (m), `fx`.. = where heel and ball were drawn, `off` and `yaw` = how far the drawn foot is from the clip's. */
interface Foot { yaw: number; off: [number, number]; heel: [number, number]; ball: [number, number]; raw: number; down: boolean }
export interface Feet { L: Foot; R: Foot; on: boolean }
const foot = (): Foot => ({ yaw: 0, off: [0, 0], heel: [0, 0], ball: [0, 0], raw: 0, down: false });
export const feet = (): Feet => ({ L: foot(), R: foot(), on: false });

/** The bare sole of a standing foot is up to this high (m): 26 mm of boot and what the clips have in them. */
const LOW = 0.045;
/** Slower than this over the floor (m/s) a low foot stands, faster it swings by. */
const STILL = 0.45, REST = 0.25;
/** Time constant (s) in which the foot in the air gives back what it was held off by; longest hold (m) and turn (rad) before it slips after all (estimates). */
const GIVE = 0.1, FAR = 0.42, TURN = 0.8;
interface Rows { rows: Float32Array; h: { clips: Record<string, { at: number; frames: number }> } }
const seen = new WeakMap<Rows, Map<string, Uint8Array>>();
/** For every frame of a clip: does the left (1), the right (2) foot stand? Read from the clip itself: low, and going back as fast as the man goes on. */
export function standing(b: Rows, body: string, bones: number, clip: string): Uint8Array {
  let m = seen.get(b); if (!m) seen.set(b, (m = new Map())); let f = m.get(clip); if (f) return f;
  const { at: from, frames: n } = b.h.clips[clip], c = CLIPS[clip as ClipName] as { speed: number; phases?: unknown; seconds: number }, fps = n / c.seconds; f = new Uint8Array(n);
  const p = (i: number, s: "L" | "R", k: "heel" | "ball") => at(b.rows, (from + (i % n)) * bones * 12 + LEG_BONES[s][k === "heel" ? "foot" : "toe"] * 12, LEGS[body][s][k]);
  const slip = (i: number, s: "L" | "R", k: "heel" | "ball", vx: number, vz: number) => { const a = p(i, s, k), q = p(i + 1, s, k); return Math.hypot((q[0] - a[0]) * fps + vx, (q[2] - a[2]) * fps + vz); };
  // which way does this clip go? ahead for nearly all, to the side for the sidestep: the way in which its feet slide least
  let best = [0, 0], least = Infinity; if (c.speed > 0) for (const [x, z] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { let q = 0; for (let i = 0; i < n; i++) q += Math.min(...(["L", "R"] as const).flatMap((s) => (["heel", "ball"] as const).map((k) => slip(i, s, k, x * c.speed, z * c.speed)))); if (q < least) { least = q; best = [x * c.speed, z * c.speed]; } }
  for (let i = 0; i < n; i++) (["L", "R"] as const).forEach((s, j) => { for (const k of ["heel", "ball"] as const) if (p(i, s, k)[1] < LOW && (c.phases || slip(i, s, k, best[0], best[1]) < (c.speed > 0 ? STILL : REST))) f![i] |= 1 << j; });
  m.set(clip, f); return f;
}

/** Keeps the bearing feet of one man. `rows`: his first number in the palette; x, z: where he is drawn; `down`: 1 left, 2 right foot stands. Returns the metres the legs were too short. */
export function plant(D: Float32Array, rows: number, body: string, s: Feet, x: number, z: number, down: number, dt: number, fresh: boolean): number {
  let short = 0;
  (["L", "R"] as const).forEach((side, j) => {
    const f = s[side], G = LEGS[body][side], B = LEG_BONES[side], r = (b: number): number => rows + b * 12, h = at(D, r(B.foot), G.heel), b = at(D, r(B.toe), G.ball), a = at(D, r(B.foot), G.ankle);
    const raw = Math.atan2(b[0] - h[0], b[2] - h[2]), stands = (down >> j) & 1, onHeel = h[1] < b[1], p = onHeel ? h : b, was = onHeel ? f.heel : f.ball;
    let shift: [number, number] = [0, 0], yaw = 0, pivot: V3 = a;
    if (s.on && !fresh && Math.hypot(p[0] + x - was[0], p[2] + z - was[1]) < 0.6) {
      if (stands) {
        yaw = f.yaw - Math.atan2(Math.sin(raw - f.raw), Math.cos(raw - f.raw)); yaw = Math.max(-TURN, Math.min(TURN, yaw)); pivot = p; shift = [was[0] - p[0] - x, was[1] - p[2] - z];
        const l = Math.hypot(...shift); if (l > FAR) shift = [(shift[0] * FAR) / l, (shift[1] * FAR) / l];
      } else { const k = Math.exp(-dt / GIVE); yaw = f.yaw * k; shift = [f.off[0] * k, f.off[1] * k]; }
    }
    const c = Math.cos(yaw), n = Math.sin(yaw), put = (q: V3): [number, number, number] => { const dx = q[0] - pivot[0], dz = q[2] - pivot[2]; return [pivot[0] + shift[0] + c * dx + n * dz, q[1], pivot[2] + shift[1] + c * dz - n * dx]; };
    const want = put(a); f.yaw = yaw; f.off = [want[0] - a[0], want[2] - a[2]]; f.raw = raw; f.down = !!stands;
    let slid: V3 = [0, 0, 0];
    if (Math.hypot(...f.off) > 5e-4 || Math.abs(yaw) > 2e-3) {
      const S = at(D, r(B.thigh), G.hip), E = at(D, r(B.thigh), G.knee), W = at(D, r(B.foot), G.ankle), la = Math.hypot(...sub(E, S)), lb = Math.hypot(...sub(W, E)), sw = sub(want, S), full = Math.hypot(...sw), d = Math.min((la + lb) * 0.9985, full), dir = unit(sw), W1 = add(S, dir, d);
      short = Math.max(short, full - d); slid = sub(W1, want);
      const k = (d * d + la * la - lb * lb) / (2 * d), y = Math.sqrt(Math.max(0, la * la - k * k)), e = turn(arc(unit(sub(W, S)), dir), sub(E, S)); let pole = add(e, dir, -dot(e, dir)); if (Math.hypot(...pole) < 0.01) pole = [b[0] - h[0], 0, b[2] - h[2]];
      const E1 = add(add(S, dir, k), unit(pole), y); move(D, r(B.thigh), arc(unit(sub(E, S)), unit(sub(E1, S))), S, S); move(D, r(B.shin), arc(unit(sub(W, E)), unit(sub(W1, E1))), E, E1);
      const q: [number, number, number, number] = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; move(D, r(B.foot), q, W, W1); move(D, r(B.toe), q, W, W1);
    }
    const H = put(h), T = put(b); f.heel = [H[0] + slid[0] + x, H[2] + slid[2] + z]; f.ball = [T[0] + slid[0] + x, T[2] + slid[2] + z];
  });
  s.on = true; return short;
}
