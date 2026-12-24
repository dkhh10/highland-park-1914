// How a man stands: the choreography gives a place, a facing and the point his hands work at; feet stay where they are
// until they have to move. While the car drifts past, he leans after it with his hands on the work, then takes a step; a
// turn on the spot is made with the feet, too. Men also stand a little apart from the drawn-up row, each in his own way.
// Pure sums on one small record per man, no three.js. All limits and offsets are estimates.
import type { ManPose } from "../contract";
import { FREE } from "../handling";
import { CLIPS } from "./clipdata";
import { spread, type ClipName } from "./timing";

/** `x, z, h`: feet and facing as drawn; `lx, lz`: lean, metres sideways per metre of height; `step`: 0..1 how far a step has gone, -1 none. */
export interface Stance {
  x: number; z: number; h: number; lx: number; lz: number; step: number; dur: number; foot: number; halves: number;
  x0: number; z0: number; h0: number; x1: number; z1: number; h1: number; px: number; pz: number; vx: number; vz: number; hand: [number, number, number]; /** Arms turned up (rad), so that the hands meet the height of the work. */ lift: number; walked: boolean; /** The choreography's facing in the last picture; share of the turn to his work he has begun while he still walks; was he bound to a part. */ ph: number; arrive: number; tied: boolean; set: boolean;
}
export const stance = (): Stance => ({ x: 0, z: 0, h: 0, lx: 0, lz: 0, step: -1, dur: 1, foot: 0, halves: 1, x0: 0, z0: 0, h0: 0, x1: 0, z1: 0, h1: 0, px: 0, pz: 0, vx: 0, vz: 0, hand: [0, 1, 0.5], lift: 0, walked: false, ph: 0, arrive: 0, tied: false, set: false });

/** How far (m, rad) a man lets his work or his place drift before he moves his feet. */
export const DRIFT = { work: 0.11, wait: 0.3 } as const, TWIST = { work: 0.2, wait: 0.5 } as const;
/** Farthest he is drawn from the place the choreography gives him (m), and how far his facing differs (rad). */
export const APART_MAX = 0.26, FACING = { work: 0.24, wait: 0.42 } as const;
/** Farthest the arms are turned up or down to the work (rad): about 20 cm at the hands. */
export const LIFT = 0.4;
/** Push bar of the truck: 37 in above the floor (world/blender/stage/cars/plant.py, truck). Hands of both pushing clips lie at 1.05 m. */
export const BAR = 0.94;
const PUSHING: Partial<Record<ClipName, readonly [number, number]>> = { push: [1.2, 0.25], push_stand: [1.29, 0.32] }, PUSH_HAND = [1.05, 0.71] as const;
/** Line through both shoulders about which the arms of a clip turn: height and distance ahead (m, at the figure's size). */
export const pivotOf = (clip: ClipName): readonly [number, number] => CLIPS[clip].pivot ?? PUSHING[clip] ?? [1.4, 0];
/** Way against facing (rad) up to which a walking man is turned into his way; beyond it he steps back. */
export const ABOUT = 2.1;
/** Quickest turn of the body (rad/s): 240 degrees. Healthy adults turning on the spot peak at 190 +- 27 degrees a second (Sensors 2022, 22, 9322, table 2): the mean and two deviations. */
export const TURN = 4.2;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const both = (n: number, k: number): number => 2 * spread(n, k) - 1;
const ease = (u: number): number => u * u * (3 - 2 * u);

type Pose = Pick<ManPose, "x" | "y" | "z" | "heading" | "action" | "target" | "carrying" | "op" | "handling">;
/** What he carries or pushes, and the car he drives, are drawn at the place of the choreography, so there he must be exactly there. */
export const bound = (p: Pose): boolean => p.carrying !== null || !!p.handling && !FREE.has(p.handling.phase) || p.action === "push_truck" || p.action === "rest" && (p.target !== null || p.op === "stage.drive");

/** Where the feet belong for facing h: under the work, or beside the drawn-up place. */
function place(s: Stance, p: Pose, clip: ClipName, n: number, h: number): [number, number] {
  let x: number, z: number;
  if (p.action === "work" && p.target && CLIPS[clip].hand) { const c = Math.cos(h), q = Math.sin(h), [a, , b] = s.hand; x = p.target[0] - (c * a + q * b) - p.x; z = p.target[2] - (c * b - q * a) - p.z; }
  else { x = 0.17 * both(n, 1); z = 0.17 * both(n, 2); }
  const d = Math.hypot(x, z), k = d > APART_MAX ? APART_MAX / d : 1; return [p.x + x * k, p.z + z * k];
}

/** Moves the stance on by dt seconds of wall clock (0 when paused). `size` = his height against the figure, `wide` = his breadth against his height. */
export function stand(s: Stance, p: Pose, clip: ClipName, n: number, dt: number, size: number, wide = 1): Stance {
  const gone = Math.hypot(p.x - s.px, p.z - s.pz), walks = CLIPS[clip].speed > 0, tied = bound(p), works = p.action === "work" && !tied && !walks, goes = !walks && !tied && Math.hypot(s.vx, s.vz) > 0.15 && gone < 1.2, hand = CLIPS[clip].hand;
  // who has just come into the picture, or has jumped with the clock, has no way behind him: counted from there it gave thousands of metres a second, and for a second he faced wherever that pointed
  if (!s.set || gone > 1.2) s.vx = s.vz = 0; else if (dt > 0) { const k = Math.min(1, dt / (walks ? 0.12 : 0.4)); s.vx += ((p.x - s.px) / dt - s.vx) * k; s.vz += ((p.z - s.pz) / dt - s.vz) * k; }
  s.px = p.x; s.pz = p.z;
  if (hand && !walks) { const k = s.set && !s.walked ? Math.min(1, dt / 0.25) : 1; // the clip has its work at one height; the arms make up the difference to the work he really has
    const [sy, sz] = pivotOf(clip), b = hand[2] - sz, a = hand[1] - sy, r = Math.hypot(a, b), at = Math.atan2(a, b), up = (works || p.handling) && p.target ? Math.max(-LIFT, Math.min(LIFT, Math.asin(Math.max(-1, Math.min(1, ((p.target[1] - p.y) / size - sy) / r))) - at)) : 0;
    const to = [hand[0], sy + r * Math.sin(at + up), sz + r * Math.cos(at + up)]; s.lift += (up - s.lift) * k; for (let i = 0; i < 3; i++) s.hand[i] += (to[i] * size * (i === 1 ? 1 : wide) - s.hand[i]) * k; } else if (PUSHING[clip]) {
    const [sy, sz] = pivotOf(clip), a = PUSH_HAND[0] - sy, b = PUSH_HAND[1] - sz, up = Math.asin(Math.max(-1, Math.min(1, (BAR / size - sy) / Math.hypot(a, b)))) - Math.atan2(a, b); s.lift += (Math.max(-LIFT, Math.min(LIFT, up)) - s.lift) * (s.set ? Math.min(1, dt / 0.25) : 1);
  } else if (s.lift) s.lift *= Math.max(0, 1 - dt / 0.12);
  // who walks freely looks where he goes, not where the plan already has him facing; else his feet would slide sideways
  const v2 = Math.hypot(s.vx, s.vz), off = walks && !tied && v2 > 0.35 ? wrap(Math.atan2(s.vx, s.vz) - p.heading) : 0;
  // coming to his place he turns to the work while he still walks: seen by the choreography's facing leaving his way
  const from = wrap(p.heading - s.ph); s.ph = p.heading;
  if (off === 0 || Math.abs(off) < 0.12) s.arrive = 0; else if (s.set && dt > 0 && Math.abs(from) > 0.6 * dt && from * off < 0) s.arrive = Math.min(1, s.arrive + dt / 0.12);
  const want = p.heading + (Math.abs(off) < ABOUT ? off * (1 - s.arrive) : 0) + (tied || walks ? 0 : works ? FACING.work * both(n, 4) : FACING.wait * both(n, 5));
  if (!s.set || gone > 1.2 || (!tied && !walks && Math.hypot(p.x - s.x, p.z - s.z) > 1.2)) {
    // the first time, and after a jump of the clock
    s.h = want; s.tied = tied; [s.x, s.z] = tied || walks ? [p.x, p.z] : place(s, p, clip, n, want); s.lx = s.lz = 0; s.step = -1; s.set = true; s.walked = walks; s.x0 = s.z0 = 0; return s;
  }
  // no quicker than a man can turn, whatever the choreography says
  const face = (): void => { const e = wrap(want - s.h), most = TURN * dt; s.h += Math.abs(e) < most ? e : Math.sign(e) * most; };
  if (tied) { // exactly where the choreography has him; what was left of his own place and facing goes in the first steps
    if (!s.tied) { s.x0 = s.x - p.x; s.z0 = s.z - p.z; }
    // his own pace included no quicker than 2.2 m/s; who walks on with it takes up to half a second for a quarter of a metre
    const l = Math.hypot(s.x0, s.z0), off_ = Math.min(Math.max(l * (1 - Math.exp(-dt / 0.12)), 0.3 * dt), Math.max(0.65 * dt, 2.2 * dt - gone)), k = l > 0.002 ? Math.max(0, 1 - off_ / l) : 0; s.x0 *= k; s.z0 *= k;
    s.x = p.x + s.x0; s.z = p.z + s.z0; face(); s.lx = s.lz = 0; s.step = -1; s.walked = walks; s.tied = true; return s;
  }
  if (s.tied) { s.tied = false; s.walked = false; }
  const lean = (x: number, z: number, y: number) => { const k = Math.min(1, dt / 0.12), l = Math.hypot(x, z), m = l > 0.17 ? 0.17 / l : 1; s.lx += (x * m / y - s.lx) * k; s.lz += (z * m / y - s.lz) * k; };
  if (walks) {
    const k = Math.exp(-gone / 0.45), dx = s.walked ? s.x0 : s.x - p.x, dz = s.walked ? s.z0 : s.z - p.z; s.x0 = dx * k; s.z0 = dz * k; s.x = p.x + s.x0; s.z = p.z + s.z0;
    face(); s.walked = true; s.step = -1; lean(0, 0, 1); return s;
  }
  s.walked = false;
  if (s.step >= 0) {
    s.step += dt / s.dur; const u = ease(Math.min(1, s.step)); s.x = s.x0 + (s.x1 - s.x0) * u; s.z = s.z0 + (s.z1 - s.z0) * u; s.h = s.h0 + wrap(s.h1 - s.h0) * u; if (s.step >= 1) s.step = -1;
  }
  const [x, z] = place(s, p, clip, n, s.h), dx = x - s.x, dz = z - s.z, turn = wrap(want - s.h);
  if (s.step < 0 && dt > 0 && (Math.hypot(dx, dz) > (works || goes ? DRIFT.work : DRIFT.wait) || Math.abs(turn) > (works ? TWIST.work : TWIST.wait))) {
    // the step goes as far ahead of a drifting car as he let it get away
    const v = Math.hypot(s.vx, s.vz), a = goes && !works ? Math.min(0.25, 0.5 * v) / v : works && v > 0.01 ? 0.8 * DRIFT.work / v : 0, [gx, gz] = place(s, p, clip, n, want);
    s.x0 = s.x; s.z0 = s.z; s.h0 = s.h; s.x1 = gx + s.vx * a; s.z1 = gz + s.vz * a; s.h1 = want; if (goes) { const o = Math.hypot(s.x1 - p.x, s.z1 - p.z), k = o > APART_MAX + 0.03 ? (APART_MAX + 0.03) / o : 1; s.x1 = p.x + (s.x1 - p.x) * k; s.z1 = p.z + (s.z1 - p.z) * k; } const far = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
    s.halves = Math.max(1, Math.round(Math.max(far / 0.45, Math.abs(turn) / 1.1))); s.dur = Math.max(0.55 * s.halves, Math.abs(turn) * 1.5 / TURN); s.foot ^= 1; s.step = 0;
  }
  if (works) lean(dx, dz, Math.max(0.45, s.hand[1])); else lean(0, 0, 1);
  return s;
}
/** Most of the walking clip that shows in a step: a man who waits steps freely; one who works keeps his hands and his back at the work, and bent low he only shuffles, else the upright walk would pull him up. */
export const STEP = { wait: 0.62, work: 0.36, low: 0.16 } as const;
/** How much of the walking clip shows during a step, and its phase: one half of the clip per step, left and right in turn. */
export function stepping(s: Stance, clip: ClipName = "stand_look"): { w: number; phase: number } | null {
  if (s.step < 0) return null; const u = Math.min(1, s.step), e = Math.sin(Math.PI * u), hand = CLIPS[clip].hand, most = !hand ? STEP.wait : hand[1] < 0.85 ? STEP.low : STEP.work;
  return { w: most * ease(Math.min(1, e * 1.2)), phase: (s.foot * 0.5 + 0.02 + u * 0.5 * s.halves) % 1 };
}

/** Where a man's root is while he climbs into the seat or out of it: `left` is the share of the place he comes from. */
export interface Spot { x: number; y: number; z: number; heading: number }
export function climb(from: Spot, to: Spot, left: number, out: Spot): void {
  const turn = Math.atan2(Math.sin(from.heading - to.heading), Math.cos(from.heading - to.heading));
  out.x = to.x + (from.x - to.x) * left; out.y = to.y + (from.y - to.y) * left; out.z = to.z + (from.z - to.z) * left; out.heading = to.heading + turn * left;
}
