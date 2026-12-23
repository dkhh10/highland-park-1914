// Feet on the floor: a clip knows nothing of the curve a man walks, of the moment he sets off or of a change of clip, so his bearing foot would
// slide. After the clip has set his bones, the foot that bears him is held where it stood in the last frame and the leg is bent to it (two bones,
// solved from the rows of the palette like the arms in reach.ts); in the air the rest is given back. Works on his own rows only, no three.js.
import { CLIPS, type ClipName } from "./clipdata";
import { LEG_BONES, LEGS, type Leg, type V3 } from "./palm";
import { add, arc, at, dot, move, sub, turn, unit } from "./reach";

/** What is kept of one foot between two frames; positions in the world (m), `fx`.. = where heel and ball were drawn, `off` and `yaw` = how far the drawn foot is from the clip's. */
interface Foot { yaw: number; off: [number, number]; heel: [number, number]; ball: [number, number]; raw: number; /** Lift off the floor because the leg is too short (m). */ up: number; down: boolean; /** 0..1 of the step with which it goes back to the clip's place, -1 none; held off by so much when it began. */ step: number; from: [number, number, number] }
export interface Feet { L: Foot; R: Foot; on: boolean; /** By how much the bearing leg fell short of the floor in the last frame (m), and how far his hips are let down because of it. */ short: number; drop: number }
const foot = (): Foot => ({ yaw: 0, off: [0, 0], heel: [0, 0], ball: [0, 0], raw: 0, up: 0, down: false, step: -1, from: [0, 0, 0] });
export const feet = (): Feet => ({ L: foot(), R: foot(), on: false, short: 0, drop: 0 });

/** The bare sole of a standing foot is up to this high (m): 26 mm of boot and what the clips have in them. */
const LOW = 0.045;
/** Slower than this over the floor (m/s) a low foot stands, faster it swings by. */
const STILL = 0.45, REST = 0.25;
/** Time constant (s) in which the foot in the air gives back what it was held off by; longest hold (m) and turn (rad) before it slips after all (estimates). */
const GIVE = 0.1, FAR = 0.42, TURN = 0.8;
/** Who has come to a stand in mid-stride sets his feet right, one after the other: from so far off (m, turn counted as 0.3 m a radian), in so many seconds, lifted so high (estimates). */
const OFF = 0.06, SET = 0.42, UP = 0.045;
/** In a sharp turn the bearing foot stays behind farther than the leg reaches; it then came off the floor by up to 6 cm and was dragged along. So his hips go down (index.ts) and both feet up against them by as much (plant), as knees do it; at most so far, with these time constants (estimates). */
const DOWN = 0.12, SINK = 0.04, RISE = 0.2;
export function sink(s: Feet, walks: boolean, dt: number): number {
  s.drop = walks && s.on && s.short > 1e-3 ? Math.min(DOWN, s.drop + s.short * Math.min(1, dt / SINK)) : s.drop * Math.exp(-dt / RISE); if (s.drop < 5e-4) s.drop = 0; return s.drop;
}
interface Rows { rows: Float32Array; h: { clips: Record<string, { at: number; frames: number }> } }
const seen = new WeakMap<Rows, Map<string, Uint8Array>>();
/** For every frame of a clip: does the left (1), the right (2) foot stand? Read from the clip itself: low, and going back as fast as the man goes on. */
export function standing(b: Rows, body: string, bones: number, clip: string): Uint8Array {
  let m = seen.get(b); if (!m) seen.set(b, (m = new Map())); let f = m.get(clip); if (f) return f;
  const { at: from, frames: n } = b.h.clips[clip], c = CLIPS[clip as ClipName] as { speed: number; phases?: unknown; seconds: number }, fps = n / c.seconds; f = new Uint8Array(n);
  type Point = "heel" | "ball" | "tip";
  const tip = (g: Leg): V3 => { const k = 0.07 / Math.hypot(g.ball[0] - g.heel[0], g.ball[2] - g.heel[2]); return [g.ball[0] + k * (g.ball[0] - g.heel[0]), 0, g.ball[2] + k * (g.ball[2] - g.heel[2])]; };   // he pushes off with it: without it the foot was let go while it still bore him
  const p = (i: number, s: "L" | "R", k: Point) => at(b.rows, (from + (i % n)) * bones * 12 + LEG_BONES[s][k === "heel" ? "foot" : "toe"] * 12, k === "tip" ? tip(LEGS[body][s]) : LEGS[body][s][k]);
  const slip = (i: number, s: "L" | "R", k: Point, vx: number, vz: number) => { const a = p(i, s, k), q = p(i + 1, s, k); return Math.hypot((q[0] - a[0]) * fps + vx, (q[2] - a[2]) * fps + vz); };
  // which way does this clip go? ahead for nearly all, to the side for the sidestep: the way in which its feet slide least
  let best = [0, 0], least = Infinity; if (c.speed > 0) for (const [x, z] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { let q = 0; for (let i = 0; i < n; i++) q += Math.min(...(["L", "R"] as const).flatMap((s) => (["heel", "ball"] as const).map((k) => slip(i, s, k, x * c.speed, z * c.speed)))); if (q < least) { least = q; best = [x * c.speed, z * c.speed]; } }
  for (let i = 0; i < n; i++) (["L", "R"] as const).forEach((s, j) => { for (const k of ["heel", "ball", "tip"] as const) if (p(i, s, k)[1] < LOW && (c.phases || slip(i, s, k, best[0], best[1]) < (c.speed > 0 ? STILL : REST))) f![i] |= 1 << j; });
  m.set(clip, f); return f;
}

/** Keeps the bearing feet of one man. `rows`: his first number in the palette; x, z: where he is drawn; `down`: 1 left, 2 right foot stands. Returns the metres the legs were too short. Called for every near man in every frame: no garbage unless a leg must be bent. */
export function plant(D: Float32Array, rows: number, body: string, s: Feet, x: number, z: number, down: number, dt: number, fresh: boolean, still = false): number {
  if (!down && !still && s.on && s.L.down !== s.R.down) down = s.L.down ? 1 : 2;   // nobody walks on air: the last foot bears until the next one does
  if (!still || fresh) s.L.step = s.R.step = -1; else if (s.on && dt > 0 && s.L.step < 0 && s.R.step < 0) { const l = far(s.L), r = far(s.R), f = l > r ? s.L : s.R; if (Math.max(l, r) > OFF) { f.step = 0; f.from = [f.off[0], f.off[1], f.yaw]; } }
  const G = LEGS[body], a = one(D, rows, s.L, G.L, LEG_BONES.L, s.drop, x, z, (down & 1) !== 0, dt, s.on && !fresh), b = one(D, rows, s.R, G.R, LEG_BONES.R, s.drop, x, z, (down & 2) !== 0, dt, s.on && !fresh);
  s.on = true; s.short = Math.min(down & 1 ? s.L.up : Infinity, down & 2 ? s.R.up : Infinity); if (s.short === Infinity) s.short = 0; return a > b ? a : b;
}
const far = (f: Foot): number => Math.hypot(f.off[0], f.off[1]) + 0.3 * Math.abs(f.yaw);
function one(D: Float32Array, rows: number, f: Foot, G: Leg, B: { thigh: number; shin: number; foot: number; toe: number }, drop: number, x: number, z: number, stands: boolean, dt: number, goes: boolean): number {
  const o = rows + B.foot * 12, q = rows + B.toe * 12, H = G.heel, T = G.ball, A = G.ankle;   // heel and ball lie on y = 0 in the rest pose
  const hx = D[o] * H[0] + D[o + 2] * H[2] + D[o + 3], hy = D[o + 4] * H[0] + D[o + 6] * H[2] + D[o + 7], hz = D[o + 8] * H[0] + D[o + 10] * H[2] + D[o + 11];
  const bx = D[q] * T[0] + D[q + 2] * T[2] + D[q + 3], by = D[q + 4] * T[0] + D[q + 6] * T[2] + D[q + 7], bz = D[q + 8] * T[0] + D[q + 10] * T[2] + D[q + 11];
  const ax = D[o] * A[0] + D[o + 1] * A[1] + D[o + 2] * A[2] + D[o + 3], az = D[o + 8] * A[0] + D[o + 9] * A[1] + D[o + 10] * A[2] + D[o + 11];
  const raw = Math.atan2(bx - hx, bz - hz), onHeel = hy < by, px = onHeel ? hx : bx, pz = onHeel ? hz : bz, was = onHeel ? f.heel : f.ball; let sx = 0, sz = 0, yaw = 0, cx = ax, cz = az, up = drop;
  const ex = was[0] - px - x, ez = was[1] - pz - z;
  if (f.step >= 0) { f.step = Math.min(1, f.step + dt / SET); const u = f.step, k = 1 - u * u * (3 - 2 * u); sx = f.from[0] * k; sz = f.from[1] * k; yaw = f.from[2] * k; up += UP * Math.sin(Math.PI * u); if (u >= 1) f.step = -1; }
  else if (goes && ex * ex + ez * ez < 0.36) {
    if (stands) {
      let d = raw - f.raw; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      yaw = Math.max(-TURN, Math.min(TURN, f.yaw - d)); cx = px; cz = pz; const l = Math.hypot(ex, ez), k = l > FAR ? FAR / l : 1; sx = ex * k; sz = ez * k;
    } else { const k = Math.exp(-dt / GIVE); yaw = f.yaw * k; sx = f.off[0] * k; sz = f.off[1] * k; }
  }
  const c = Math.cos(yaw), n = Math.sin(yaw), wx = cx + sx + c * (ax - cx) + n * (az - cz), wz = cz + sz + c * (az - cz) - n * (ax - cx); f.yaw = yaw; f.off[0] = wx - ax; f.off[1] = wz - az; f.raw = raw; f.down = stands;
  let lx = 0, lz = 0, short = 0, ly = 0;
  if (Math.abs(f.off[0]) + Math.abs(f.off[1]) > 6e-4 || Math.abs(yaw) > 2e-3 || up > 0) {
    const r = (b: number): number => rows + b * 12, S = at(D, r(B.thigh), G.hip), E = at(D, r(B.thigh), G.knee), W = at(D, o, G.ankle), want: V3 = [wx, W[1] + up, wz], la = Math.hypot(...sub(E, S)), lb = Math.hypot(...sub(W, E)), sw = sub(want, S), full = Math.hypot(...sw), d = Math.min((la + lb) * 0.9985, full), dir = unit(sw), W1 = add(S, dir, d);
    short = full - d; lx = W1[0] - wx; lz = W1[2] - wz; ly = W1[1] - want[1];
    const k = (d * d + la * la - lb * lb) / (2 * d), y = Math.sqrt(Math.max(0, la * la - k * k)), e = turn(arc(unit(sub(W, S)), dir), sub(E, S)); let pole = add(e, dir, -dot(e, dir)); if (Math.hypot(...pole) < 0.01) pole = [bx - hx, 0, bz - hz];
    const E1 = add(add(S, dir, k), unit(pole), y); move(D, r(B.thigh), arc(unit(sub(E, S)), unit(sub(E1, S))), S, S); move(D, r(B.shin), arc(unit(sub(W, E)), unit(sub(W1, E1))), E, E1);
    const t: [number, number, number, number] = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; move(D, o, t, W, W1); move(D, q, t, W, W1);
  }
  f.up = ly;
  f.heel[0] = cx + sx + c * (hx - cx) + n * (hz - cz) + lx + x; f.heel[1] = cz + sz + c * (hz - cz) - n * (hx - cx) + lz + z;
  f.ball[0] = cx + sx + c * (bx - cx) + n * (bz - cz) + lx + x; f.ball[1] = cz + sz + c * (bz - cz) - n * (bx - cx) + lz + z; return short;
}
