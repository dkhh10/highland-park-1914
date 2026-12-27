// Feet on the floor: a clip knows nothing of the curve a man walks, of the moment he sets off or of a change of clip, so his bearing foot would
// slide. After the clip has set his bones, the foot that bears him is held where it stood in the last frame and the leg is bent to it (two bones,
// solved from the rows of the palette like the arms in reach.ts); in the air the rest is given back. Works on his own rows only, no three.js.
import { CLIPS, type ClipName } from "./clipdata";
import { LEG_BONES, LEGS, type Leg, type V3 } from "./palm";
import type { Stance } from "./stance";
import { add, arc, at, dot, move, qmul, sub, turn, unit } from "./reach";

/** What is kept of one foot between two frames; positions in the world (m), `fx`.. = where heel and ball were drawn, `off` and `yaw` = how far the drawn foot is from the clip's. */
interface Foot { yaw: number; off: [number, number]; heel: [number, number]; ball: [number, number]; raw: number; /** Lift off the floor because the leg is too short (m). */ up: number; down: boolean; /** Ankle in the world and way the foot points, as drawn in the last frame; and when it left the floor to go to its print. */ at: [number, number, number]; from: [number, number, number]; flies: boolean; /** Height of what is under this foot (m, world), as drawn. */ high: number; /** In a clip that steps itself: how far the foot still stands from the clip's place (x, z, turn), given back while it is in the air. */ rest: [number, number, number, boolean] | null; /** From the walk (stride.ts): pitch of the foot (rad, toes up +) and how high it hangs (m); both run out as he comes to stand. */ tilt: number; hang: number }
export interface Feet { L: Foot; R: Foot; on: boolean; /** By how much the bearing leg fell short of the floor in the last frame (m), and how far his hips are let down because of it. */ short: number; drop: number; /** Which foot the walk left in the air: 1 left, 2 right. */ air: number }
const foot = (): Foot => ({ yaw: 0, off: [0, 0], heel: [0, 0], ball: [0, 0], raw: 0, up: 0, down: false, at: [0, 0, 0], from: [0, 0, 0], flies: false, high: 0, rest: null, tilt: 0, hang: 0 });
export const feet = (): Feet => ({ L: foot(), R: foot(), on: false, short: 0, drop: 0, air: 0 });

/** The bare sole of a standing foot is up to this high (m): 26 mm of boot and what the clips have in them. */
const LOW = 0.045;
/** Slower than this over the floor (m/s) a low foot stands, faster it swings by. */
const STILL = 0.45, REST = 0.25;
/** Time constant (s) in which the foot in the air gives back what it was held off by; longest hold (m) and turn (rad) before it slips after all (estimates). */
const GIVE = 0.1, FAR = 0.42, TURN = 0.8;
/** Lift of a foot that goes to its print (m; estimate). */
const SWING = 0.045;
/** In a sharp turn the bearing foot stays behind farther than the leg reaches; it then came off the floor by up to 6 cm and was dragged along. So his hips go down (index.ts) and both feet up against them by as much (plant), as knees do it; at most so far, sinking with the one, back in the other (s; estimates). */
const DOWN = 0.12, SINK = 0.04, RISE = 0.4;
export function sink(s: Feet, walks: boolean, dt: number): number {
  s.drop = walks && s.on && s.short > 1e-3 ? Math.min(DOWN, s.drop + s.short * Math.min(1, dt / SINK)) : s.drop > 0 ? Math.max(0, s.drop - (DOWN / RISE) * dt) : Math.min(0, s.drop + (DOWN / RISE) * dt); if (Math.abs(s.drop) < 5e-4) s.drop = 0; return s.drop;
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

/** Where a foot of a clip is and which way it points, from the clip itself, turned and scaled as crowd.put does it: from there he stands on it, whatever is still fading in his body. */
function footOf(b: Rows, body: string, bones: number, clip: string, phase: number, side: Leg3, heading: number, broad: number): [number, number, number, number] {
  const { at: from, frames: n } = b.h.clips[clip], f = (((phase % 1) + 1) % 1) * n, i = Math.floor(f) % n, j = (i + 1) % n, k = f - Math.floor(f), G = LEGS[body][side], B = LEG_BONES[side];
  const p = (g: V3, bone: number): [number, number, number] => { const a = at(b.rows, (from + i) * bones * 12 + bone * 12, g), q = at(b.rows, (from + j) * bones * 12 + bone * 12, g); return [a[0] + (q[0] - a[0]) * k, a[2] + (q[2] - a[2]) * k, a[1] + (q[1] - a[1]) * k]; };
  const a = p(G.ankle, B.foot), h = p(G.heel, B.foot), t = p(G.ball, B.toe), c = Math.cos(heading), s = Math.sin(heading); return [(c * a[0] + s * a[1]) * broad, (c * a[1] - s * a[0]) * broad, Math.atan2(t[0] - h[0], t[1] - h[1]) + heading, a[2] - G.ankle[1]];
}
type Leg3 = "L" | "R";
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), ease = (u: number): number => u * u * (3 - 2 * u);
/** How a man who stands wants his feet: his clip and its phase, breadth against the figure, and his stance (stance.ts). */
export interface Stand { rows: Rows; bones: number; clip: string; phase: number; broad: number; s: Pick<Stance, "x" | "z" | "h" | "ex" | "ez" | "eh" | "left" | "dur" | "print" | "carried"> }
/** What he stands on where the floor has a step (hoist.ts, plankAt): height of the floor under his middle, which his body follows, and how high it is under a foot at (x, z). */
export interface Ground { y: number; at(x: number, z: number, within: number): number }
/** A foot in the air rises for what lies so far ahead of its toes, the way it points (m); it counts as on the edge from so near (m); the quickest it goes up or down (m/s; estimates). */
const AHEAD = 0.4, HALF = 0.02, CLIMB = 2;
/** Ankle this far above its place in the rest pose (m): the boot, 26 mm, and a little: the foot is in the air. Time constant (s) in which it then finds the clip's place (estimates). */
const OFF = 0.04, LAND = 0.08;
/** Time constant (s) in which a foot that the walk left on its heel or its ball comes flat (estimate). */
const FLAT = 0.07;
/** Steepest a foot stands on its ball (rad), the clip's own raised heel counted in: in a crouch both together stood it on its head. */
const UPRIGHT = 1.2;
/** Keeps the feet of one man. Who walks: the bearing foot is held (`down`: 1 left, 2 right foot stands). Who stands: both are on their prints, or on the way there. `rows`: his first number in the palette; x, z: where he is drawn. Returns the metres the legs were too short. Called for every near man in every frame: no garbage unless a leg must be bent. */
export function plant(D: Float32Array, rows: number, body: string, s: Feet, x: number, z: number, down: number, dt: number, fresh: boolean, still: Stand | null = null, ground: Ground | null = null): number {
  if (!down && !still && s.on && s.L.down !== s.R.down) down = s.L.down ? 1 : 2;   // nobody walks on air: the last foot bears until the next one does
  if (!still || fresh || !s.on) { s.L.flies = s.R.flies = false; s.L.rest = s.R.rest = null; }   // a step he broke off to walk on is over: else his next one would begin where this one did
  const G = LEGS[body], goes = s.on && !fresh, a = one(D, rows, s.L, G.L, LEG_BONES.L, s.drop, x, z, still ? true : (down & 1) !== 0, dt, goes, still && goal(still, body, "L", s.L, x, z, goes, dt), ground), b = one(D, rows, s.R, G.R, LEG_BONES.R, s.drop, x, z, still ? true : (down & 2) !== 0, dt, goes, still && goal(still, body, "R", s.R, x, z, goes, dt), ground); if (still) down = 3;
  s.on = true; s.short = Math.min(down & 1 ? s.L.up : Infinity, down & 2 ? s.R.up : Infinity); if (s.short === Infinity) s.short = 0; return a > b ? a : b;
}
/** Ankle seen from the man, way of the foot and lift for this frame; null = it still stands where it is. */
function goal(q: Stand, body: string, k: Leg3, f: Foot, x: number, z: number, goes: boolean, dt: number): [number, number, number, number] | null {
  const { s } = q, p = s.print[k]; if (goes && p.swing <= 0) { f.flies = false; return f.tilt || f.hang ? [f.at[0] - x, f.at[1] - z, f.at[2], 0] : null; }
  const h = s.h - s.eh * (1 - p.aim), g = footOf(q.rows, body, q.bones, q.clip, q.phase, k, h, q.broad), X = s.x - s.ex * (1 - p.aim) + g[0] + p.x, Z = s.z - s.ez * (1 - p.aim) + g[1] + p.z;
  if (s.carried) { // he goes on in one movement: the foot that bears stands where the walk left it until the clip lifts it, the one in the air comes down where the clip has it
    if (!f.rest) f.rest = goes ? [f.at[0] - X, f.at[1] - Z, wrap(f.at[2] - g[2]), !f.down] : [0, 0, 0, false]; if (g[3] > OFF || f.rest[3]) { const k = Math.exp(-dt / LAND), r = f.rest; r[0] *= k; r[1] *= k; r[2] *= k; }
    f.flies = false; return [X + f.rest[0] - x, Z + f.rest[1] - z, g[2] + f.rest[2], p.up];
  }
  f.rest = null;
  if (!goes || p.swing >= 1) { f.flies = false; return [X - x, Z - z, g[2], p.up]; }
  if (!f.flies) { f.flies = true; f.from = [...f.at]; }
  const u = ease(p.swing), d = wrap(g[2] - f.from[2]), far = Math.hypot(X - f.from[0], Z - f.from[1]) + 0.3 * Math.abs(d); return [f.from[0] + (X - f.from[0]) * u - x, f.from[1] + (Z - f.from[1]) * u - z, f.from[2] + d * u, p.up + SWING * Math.min(1, far / 0.08) * Math.sin(Math.PI * p.swing)];
}
function one(D: Float32Array, rows: number, f: Foot, G: Leg, B: { thigh: number; shin: number; foot: number; toe: number }, drop: number, x: number, z: number, stands: boolean, dt: number, goes: boolean, to: [number, number, number, number] | null, ground: Ground | null): number {
  const o = rows + B.foot * 12, q = rows + B.toe * 12, H = G.heel, T = G.ball, A = G.ankle;   // heel and ball lie on y = 0 in the rest pose
  const hx = D[o] * H[0] + D[o + 2] * H[2] + D[o + 3], hy = D[o + 4] * H[0] + D[o + 6] * H[2] + D[o + 7], hz = D[o + 8] * H[0] + D[o + 10] * H[2] + D[o + 11];
  const bx = D[q] * T[0] + D[q + 2] * T[2] + D[q + 3], by = D[q + 4] * T[0] + D[q + 6] * T[2] + D[q + 7], bz = D[q + 8] * T[0] + D[q + 10] * T[2] + D[q + 11];
  const ax = D[o] * A[0] + D[o + 1] * A[1] + D[o + 2] * A[2] + D[o + 3], az = D[o + 8] * A[0] + D[o + 9] * A[1] + D[o + 10] * A[2] + D[o + 11];
  const raw = Math.atan2(bx - hx, bz - hz), onHeel = hy < by, px = onHeel ? hx : bx, pz = onHeel ? hz : bz, was = onHeel ? f.heel : f.ball; let sx = 0, sz = 0, yaw = 0, cx = ax, cz = az, up = drop;
  const ex = was[0] - px - x, ez = was[1] - pz - z;
  if (goes && ex * ex + ez * ez < 0.36) {
    if (stands) {
      let d = raw - f.raw; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      yaw = Math.max(-TURN, Math.min(TURN, f.yaw - d)); cx = px; cz = pz; const l = Math.hypot(ex, ez), k = l > FAR ? FAR / l : 1; sx = ex * k; sz = ez * k;
    } else { const k = Math.exp(-dt / GIVE); yaw = f.yaw * k; sx = f.off[0] * k; sz = f.off[1] * k; }
  }
  if (to) { yaw = wrap(to[2] - raw); up += to[3]; }
  // off a platform and on to it: his body goes down with his middle, but the foot behind still stands on it
  if (ground) { const hX = hx + x + sx, hZ = hz + z + sz, bX = bx + x + sx, bZ = bz + z + sz, k = stands ? 0 : AHEAD / (Math.hypot(bx - hx, bz - hz) || 1), w = Math.max(ground.at(hX, hZ, HALF), ground.at(bX, bZ, HALF), k ? ground.at(bX + (bx - hx) * k, bZ + (bz - hz) * k, HALF) : 0), d = CLIMB * dt; f.high = goes ? f.high + Math.max(-d, Math.min(d, w - f.high)) : w; up += f.high - ground.y; } else f.high = 0;
  const c = Math.cos(yaw), n = Math.sin(yaw); if (to) { cx = ax; cz = az; sx = to[0] - ax; sz = to[1] - az; } const wx = cx + sx + c * (ax - cx) + n * (az - cz), wz = cz + sz + c * (az - cz) - n * (ax - cx); f.yaw = yaw; f.off[0] = wx - ax; f.off[1] = wz - az; f.raw = raw; f.down = stands;
  let lx = 0, lz = 0, short = 0, ly = 0, tx = 0, ty = 0, tz = 0;
  if (f.tilt || f.hang) { // the foot comes flat, about its heel or its ball, as the walk ends
    const k = goes ? Math.exp(-dt / FLAT) : 0; if (f.tilt < 0) f.tilt = Math.min(0, Math.max(f.tilt, Math.max(0, Math.atan2(hy - by, Math.hypot(bx - hx, bz - hz))) - UPRIGHT)); f.tilt = Math.abs(f.tilt * k) < 0.01 ? 0 : f.tilt * k; f.hang = f.hang * k < 1e-3 ? 0 : f.hang * k; const P = Math.cos(f.tilt), S = Math.sin(f.tilt), b = f.tilt < 0 ? T[2] - A[2] : H[2] - A[2], l = b - b * P - A[1] * S; tx = l * Math.sin(raw + yaw); tz = l * Math.cos(raw + yaw); ty = f.hang - b * S + A[1] * P - A[1];
  }
  if (Math.abs(f.off[0]) + Math.abs(f.off[1]) > 6e-4 || Math.abs(yaw) > 2e-3 || Math.abs(up) > 1e-4 || f.tilt || f.hang) {
    const r = (b: number): number => rows + b * 12, S = at(D, r(B.thigh), G.hip), E = at(D, r(B.thigh), G.knee), W = at(D, o, G.ankle), want: V3 = [wx + tx, W[1] + up + ty, wz + tz], la = Math.hypot(...sub(E, S)), lb = Math.hypot(...sub(W, E)), sw = sub(want, S), full = Math.hypot(...sw), d = Math.min((la + lb) * 0.9985, full), dir = unit(sw), W1 = add(S, dir, d);
    short = full - d; lx = W1[0] - want[0]; lz = W1[2] - want[2]; ly = W1[1] - want[1];
    const k = (d * d + la * la - lb * lb) / (2 * d), y = Math.sqrt(Math.max(0, la * la - k * k)), e = turn(arc(unit(sub(W, S)), dir), sub(E, S)); let pole = add(e, dir, -dot(e, dir)); if (Math.hypot(...pole) < 0.01) pole = [bx - hx, 0, bz - hz];
    const E1 = add(add(S, dir, k), unit(pole), y); move(D, r(B.thigh), arc(unit(sub(E, S)), unit(sub(E1, S))), S, S); move(D, r(B.shin), arc(unit(sub(W, E)), unit(sub(W1, E1))), E, E1);
    let t: [number, number, number, number] = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; if (f.tilt) { const h = -f.tilt / 2, n = Math.sin(h); t = qmul([n * Math.cos(raw + yaw), 0, -n * Math.sin(raw + yaw), Math.cos(h)], t); } move(D, o, t, W, W1); move(D, q, t, W, W1);
  }
  f.up = ly; f.at[0] = wx + lx + x; f.at[1] = wz + lz + z; f.at[2] = raw + yaw;
  f.heel[0] = cx + sx + c * (hx - cx) + n * (hz - cz) + lx + x; f.heel[1] = cz + sz + c * (hz - cz) - n * (hx - cx) + lz + z;
  f.ball[0] = cx + sx + c * (bx - cx) + n * (bz - cz) + lx + x; f.ball[1] = cz + sz + c * (bz - cz) - n * (bx - cx) + lz + z; return short;
}
