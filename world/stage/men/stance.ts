// How a man stands: the choreography gives a place, a facing and the point his hands work at. Half a second after he has come there, his place, his facing
// and his footprints depend on the man, the work and the clock only, never on the rate of the pictures or on the way he came. While the car drifts past, his body
// goes with the work and his feet follow in short steps, one after the other, whose places on the floor are fixed (a stair over the way of the line).
// Men also stand a little apart from the drawn-up row, each in his own way.
// Pure sums on one small record per man, no three.js. All limits and offsets are estimates.
import type { ManPose } from "../contract";
import { FREE } from "../handling";
import { CLIPS } from "./clipdata";
import { spread, type ClipName } from "./timing";

/** One foot of a man who stands: where it belongs, seen from its place in the clip at his final stand (m; `up` = off the floor); while he comes to stand `swing` says how far it is on its way there (0..1), 0 before it leaves the floor, 1 when it is there. */
export interface Print { x: number; z: number; up: number; /** -1: it stands where it came down and will be moved once more. */ swing: number; /** In a turn of several steps: the share of the way still to go (`ex, ez, eh`) for which this step is meant; 0 = his final stand. */ aim: number }
/** `x, z, h`: place and facing as drawn; `ex, ez, eh`: how far that is from where he belongs, gone in `left` of `dur` seconds; `lift`: arms turned up (rad), so that the hands meet the height of the work; `step`: 0..1 of a turn or a longer way on the spot that is made with steps, -1 none. */
export interface Stance {
  x: number; z: number; h: number; lx: number; lz: number; step: number; dur: number; left: number; foot: number; halves: number; ex: number; ez: number; eh: number; el: number;
  /** His clip takes its steps itself (STEPS_ITSELF): the feet are the clip's. `carried`: he comes into it from the walk or the wait that belongs to it, without taking a stand first. */ own: boolean; carried: boolean;
  x0: number; z0: number; rx: number; rz: number; rh: number; clip: string; px: number; pz: number; vx: number; vz: number; hand: [number, number, number]; lift: number; walked: boolean; /** Pace of his body, how far it swings out beside the way of the choreography, and where that had him last (`glide`; m/s, m, m). */ ux: number; uz: number; gx: number; gz: number; wx: number; wz: number; /** He stands: his feet belong to `print`. */ stands: boolean; print: { L: Print; R: Print };
  /** Does his place move along x and z (-1, 1: which way), told by the choreography's speed, not by the pictures before. */ go: { x: number; z: number };
  /** The choreography's facing in the last picture; share of the turn to his work he has begun while he still walks; was he bound to a part. */ ph: number; arrive: number; tied: boolean; set: boolean; lastX?: number; lastZ?: number; /** The last picture was the first one, or the first after a jump. */ cut?: boolean; /** The walk left this foot in the air (1 left, 2 right): it goes to its print first. */ air?: number;
}
const print = (): Print => ({ x: 0, z: 0, up: 0, swing: 1, aim: 0 });
export const stance = (): Stance => ({ x: 0, z: 0, h: 0, lx: 0, lz: 0, step: -1, dur: 1, left: 0, foot: 0, halves: 1, ex: 0, ez: 0, eh: 0, el: 0, own: false, carried: false, x0: 0, z0: 0, rx: 0, rz: 0, rh: 0, clip: "", px: 0, pz: 0, vx: 0, vz: 0, hand: [0, 1, 0.5], lift: 0, walked: false, ux: 0, uz: 0, gx: 0, gz: 0, wx: 0, wz: 0, stands: false, print: { L: print(), R: print() }, go: { x: 0, z: 0 }, ph: 0, arrive: 0, tied: false, set: false });

/** Seconds in which a man who comes to his place, turns to other work or lets a part go takes his stand (estimate; the work clips fade in no slower, change.ts). */
export const ARRIVE = 0.45;
/** Length of a step after a drifting car (m), and the way of the car during which the foot is in the air: 0.55 s at 0.03 m/s, the speed of the line. */
export const TREAD = 0.22, WAY = 0.016;
/** Slower than this (m/s) his place stands. */
const RESTS = 0.004;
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
/** Quickest turn of the body (rad/s): 172 degrees. Healthy adults turning on the spot peak at 190 +- 27 degrees a second and average 124 +- 21 (Sensors 2022, 22, 9322, table 2); men at work, none in a hurry, stay under that peak (estimate). It was 240: a waiting man went a quarter round in 0.4 s.
 *  FOLLOW: who walks on with a part or a truck turns with it, up to the mean and two deviations of that study: slower, and his palms leave the bar. */
export const TURN = 3, FOLLOW = 4.2;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const both = (n: number, k: number): number => 2 * spread(n, k) - 1;
const ease = (u: number): number => u * u * (3 - 2 * u);

type Pose = Pick<ManPose, "x" | "y" | "z" | "heading" | "action" | "target" | "carrying" | "op" | "handling" | "way"> & { speed?: number };
/** What he carries or pushes, and the car he drives, are drawn at the place of the choreography, so there he must be exactly there. */
export const bound = (p: Pose): boolean => p.carrying !== null || !!p.handling && !FREE.has(p.handling.phase) || p.action === "push_truck" || p.action === "rest" && (p.target !== null || p.op === "stage.drive");

/** Movements made as a whole, steps included, along the way and the facing of the choreography: at the wheel and at the motor on its hoist. Until 26 December the stance began a new stand in every picture in which
 *  the choreography turned such a man: both feet stayed where they were until he had turned by 90 degrees (his shins pointed backwards, F42) and while his foot went up on the rail (F62), then swung round in 0.2 s.
 *  Only while the part binds him: such a clip is still shown for 0.2 s after he has let go, and then his own place, up to 0.24 m off, is reached by a step like any other. */
export const STEPS_ITSELF = /^wheel_lift_|^hoist_lead$/;
const BEFORE = /^wheel_(roll|hold)_/;
/** Where a man who waits goes to lean, and which way he turns (waits.ts); without it his own place and facing. */
export interface Post { at: { x: number; z: number } | null; h: number | null; /** His own spot beside the drawn-up place where another man stands close (waits.ts, m); null: the lot decides. */ off?: readonly [number, number] | null }
/** Beside the row, but never ahead of it: before him lies what he waits for, and with 0.24 m ahead a wheel stood inside his apron (F117). */
export function scatter(n: number, heading: number): [number, number] {
  const x = 0.17 * both(n, 1), z = 0.17 * both(n, 2), c = Math.cos(heading), q = Math.sin(heading), a = x * q + z * c, b = -Math.abs(a) - 0.06 - a, X = x + b * q, Z = z + b * c;   // 6 cm: the clips have his hips and feet so far ahead of the place
  const d = Math.hypot(X, Z), k = d > APART_MAX ? APART_MAX / d : 1; return [X * k, Z * k];
}
/** Where the feet belong for facing h: under the work, or beside the drawn-up place. */
function place(s: Stance, p: Pose, clip: ClipName, n: number, h: number, to: Post | null): [number, number] {
  if (to?.at) return [to.at.x, to.at.z];
  let x: number, z: number;
  if (p.action === "work" && p.target && CLIPS[clip].hand) { const c = Math.cos(h), q = Math.sin(h), [a, , b] = s.hand; x = p.target[0] - (c * a + q * b) - p.x; z = p.target[2] - (c * b - q * a) - p.z; }
  else if (to?.off) return [p.x + to.off[0], p.z + to.off[1]];
  else [x, z] = scatter(n, p.heading);
  const d = Math.hypot(x, z), k = d > APART_MAX ? APART_MAX / d : 1; return [p.x + x * k, p.z + z * k];
}

/** Share of the way still to go when `r` of `dur` seconds are left. */
const share = (r: number, dur: number): number => { const q = Math.max(0, Math.min(1, r / dur)); return 0.5 * q + 0.5 * ease(q); };
/** Where a foot stands on the stair when the place is at `q` along the line and goes the way `way`: distance from q, and how far it is in the air (0..1 of the step, -1 on the floor). */
function stair(q: number, way: number, off: number, long: number): [number, number] {
  const w = q * way + off, i = Math.floor(w / TREAD), r = w - i * TREAD, u = Math.max(0, (r - (TREAD - long)) / long); return [((i + 0.5 + ease(u)) * TREAD - w) * way, u > 0 ? u : -1];
}
/** Highest lift of a foot in a step (m). */
const UP = 0.045;
/** Footprints for the place x, z: under the man when it rests, on the stair when it moves. The feet go half a tread apart, so one of them always stands. */
function prints(s: Stance, n: number, x: number, z: number): void {
  const v = Math.hypot(s.vx, s.vz), long = Math.max(WAY, Math.min(TREAD / 2, v * 0.5)), own = TREAD * spread(n, 6);
  for (const k of ["L", "R"] as const) {
    const f = s.print[k], o = own + (k === "R" ? TREAD / 2 : 0); f.x = f.z = f.up = 0;
    if (s.go.x) { const [d, u] = stair(x, s.go.x, o, long); f.x = d; if (u > 0) f.up = UP * Math.sin(Math.PI * u); }
    if (s.go.z) { const [d, u] = stair(z, s.go.z, o, long); f.z = d; if (u > 0) f.up = Math.max(f.up, UP * Math.sin(Math.PI * u)); }
  }
}
/** He comes to stand: his feet go to their prints one after the other, in as many steps as the turn needs. */
function swings(s: Stance): void {
  const t = s.left > 0 ? 1 - s.left / s.dur : 1, first = s.foot ? "R" : "L", other = s.foot ? "L" : "R", N = s.halves; for (const k of ["L", "R"] as const) { s.print[k].swing = 1; s.print[k].aim = 0; }
  if (t >= 1) return; const i = Math.min(N - 1, Math.floor(t * N)), u = t * N - i, now = i % 2 ? other : first, not = i % 2 ? first : other;
  s.print[now].swing = Math.max(1e-6, u); s.print[now].aim = i + 2 >= N ? 0 : share(s.dur * (1 - (i + 2) / N), s.dur) / Math.max(1e-6, share(s.left, s.dur)); s.print[not].swing = i === 0 ? 0 : i === N - 1 ? 1 : -1;
}

/** A walking body has weight: where the choreography bends off at once or shoves him aside, he swings wide by a few centimetres instead (F158): 2 m/s through a right angle in a quarter of a second is 10 m/s2, and no leg can stand under that. FIRM: how stiffly he follows (1/s), PULL: quickest change of his pace (m/s2), WIDE: farthest he swings out (m), CATCH: so much quicker than his way he goes at most to come back to it (m/s). Estimates. */
const FIRM = 9, PULL = 5, WIDE = 0.2, CATCH = 0.5;
/** So long before a bend he begins to turn into it (s, estimate). */
const SOON = 0.18;
/** Which way (rad) somebody goes `d` metres on along his way; NaN: his way ends before. */
export function onWay(x: number, z: number, way: NonNullable<ManPose["way"]>, d: number): number {
  for (const [px, pz] of way) { const L = Math.hypot(px - x, pz - z); if (L < 1e-3) continue; if (L >= d) return Math.atan2(px - x, pz - z); d -= L; x = px; z = pz; } return NaN;
}
function glide(s: Stance, p: Pose, dt: number): void {
  if (dt <= 0) return; const vx = (p.x - s.wx) / dt, vz = (p.z - s.wz) / dt; let wx = vx, wz = vz;
  // he sees the bend before him and leans into it: half of what he gives goes to the inside, half to the outside
  if (p.way?.length) { const v = Math.min(2.3, Math.hypot(vx, vz)), a = onWay(p.x, p.z, p.way, 0.02), b = onWay(p.x, p.z, p.way, SOON * v); if (a === a && b === b) { wx += v * (Math.sin(b) - Math.sin(a)); wz += v * (Math.cos(b) - Math.cos(a)); } }
  // pace of his own against that of the choreography; it pulls him back to his place
  let ax = 2 * FIRM * (wx - s.ux) - FIRM * FIRM * s.gx, az = 2 * FIRM * (wz - s.uz) - FIRM * FIRM * s.gz; const a = Math.hypot(ax, az), k = a > PULL ? PULL / a : 1; ax *= k; az *= k; const had = Math.hypot(s.ux, s.uz); s.ux += ax * dt; s.uz += az * dt;
  // what he has swung out he makes up in his stride: held at WIDE he was whipped round his place, at 3 m/s when his way was already ending
  const most = Math.max(had - PULL * dt, Math.hypot(vx, vz) + CATCH), calm = (): void => { const u = Math.hypot(s.ux, s.uz); if (u > most) { s.ux *= most / u; s.uz *= most / u; } }; calm();
  s.gx += (s.ux - vx) * dt; s.gz += (s.uz - vz) * dt;
  const d = Math.hypot(s.gx, s.gz); if (d > WIDE) { const q = WIDE / d; s.gx *= q; s.gz *= q; const nx = s.gx / WIDE, nz = s.gz / WIDE, out = (s.ux - vx) * nx + (s.uz - vz) * nz; if (out > 0) { s.ux -= out * nx; s.uz -= out * nz; calm(); } }
  s.wx = p.x; s.wz = p.z;
}

/** Moves the stance on by dt seconds of wall clock (0 when paused). `size` = his height against the figure, `wide` = his breadth against his height. */
export function stand(s: Stance, p: Pose, clip: ClipName, n: number, dt: number, size: number, wide = 1, to: Post | null = null): Stance {
  const gone = Math.hypot(p.x - s.px, p.z - s.pz), walks = CLIPS[clip].speed > 0, tied = bound(p), works = p.action === "work" && !tied && !walks, hand = CLIPS[clip].hand, fresh = !s.set || gone > 1.2;
  // who has just come into the picture, or has jumped with the clock, has no way behind him: counted from there it gave thousands of metres a second, and for a second he faced wherever that pointed
  if (fresh) { s.vx = s.vz = 0; }
  else if (dt > 0) { const k = Math.min(1, dt / (walks ? 0.12 : 0.4)); s.vx += ((p.x - s.px) / dt - s.vx) * k; s.vz += ((p.z - s.pz) / dt - s.vz) * k; }
  // whose work goes with the line; it runs along z, against it. A man who shifts his place otherwise (small steps without a walk) is seen by the way he makes
  const mz = !walks && (p.speed ?? 0) > RESTS ? (fresh || !s.stands || Math.abs(p.z - s.pz) < 0.2 * RESTS * dt ? -1 : Math.sign(p.z - s.pz)) : 0, mx = mz && !fresh && s.stands && Math.abs(p.x - s.px) > 0.02 * dt ? Math.sign(p.x - s.px) : 0, other = !!mz !== !!s.go.z || !!mx !== !!s.go.x; s.go.z = mz; s.go.x = mx;
  s.px = p.x; s.pz = p.z; const own = tied && STEPS_ITSELF.test(clip) && !/^(reach|grip)$/.test(p.handling?.phase ?? ""), goes = own && s.own; if (!goes) s.carried = own && !fresh && (BEFORE.test(s.clip) || s.clip === clip); s.own = own; if (s.carried) s.go.x = s.go.z = 0;
  let up = 0; if (hand && !walks) { // the clip has its work at one height; the arms make up the difference to the work he really has
    const [sy, sz] = pivotOf(clip), b = hand[2] - sz, a = hand[1] - sy, r = Math.hypot(a, b), at = Math.atan2(a, b); if ((works || p.handling) && p.target) up = Math.max(-LIFT, Math.min(LIFT, Math.asin(Math.max(-1, Math.min(1, ((p.target[1] - p.y) / size - sy) / r))) - at));
    s.hand[0] = hand[0] * size * wide; s.hand[1] = (sy + r * Math.sin(at + up)) * size; s.hand[2] = (sz + r * Math.cos(at + up)) * size * wide;
  } else if (PUSHING[clip]) {
    const [sy, sz] = pivotOf(clip), a = PUSH_HAND[0] - sy, b = PUSH_HAND[1] - sz; up = Math.max(-LIFT, Math.min(LIFT, Math.asin(Math.max(-1, Math.min(1, (BAR / size - sy) / Math.hypot(a, b)))) - Math.atan2(a, b)));
  }
  // who walks freely looks where he goes, not where the plan already has him facing; else his feet would slide sideways
  const v2 = Math.hypot(s.vx, s.vz), off = walks && !tied && v2 > 0.35 ? wrap(Math.atan2(s.vx, s.vz) - p.heading) : 0;
  // coming to his place he turns to the work while he still walks: seen by the choreography's facing leaving his way
  const from = wrap(p.heading - s.ph); s.ph = p.heading;
  if (off === 0 || Math.abs(off) < 0.12) s.arrive = 0; else if (s.set && dt > 0 && Math.abs(from) > 0.6 * dt && from * off < 0) s.arrive = Math.min(1, s.arrive + dt / 0.12);
  const want = to && to.h !== null && !tied && !walks ? to.h : p.heading + (Math.abs(off) < ABOUT ? off * (1 - s.arrive) : 0) + (tied || walks ? 0 : works ? FACING.work * both(n, 4) : FACING.wait * both(n, 5));
  const [X, Z] = tied || walks ? [p.x, p.z] : place(s, p, clip, n, want, to), rests = !walks && clip !== "sit"; s.lx = s.lz = 0;
  if (fresh) { // the first time, and after a jump of the clock
    s.h = want; s.x = X; s.z = Z; s.lift = up; s.tied = tied; s.step = -1; s.left = s.ex = s.ez = s.eh = s.el = 0; s.set = true; s.walked = false; s.cut = true; s.lastX = p.x; s.lastZ = p.z; /* `glide` begins anew, at the pace he has: his place before the jump tells none */ s.stands = rests; s.x0 = s.z0 = 0; s.rx = X - p.x; s.rz = Z - p.z; s.rh = want; s.clip = clip; prints(s, n, X, Z); swings(s); return s;
  }
  // no quicker than a man can turn, whatever the choreography says
  const face = (): void => { const e = wrap(want - s.h), most = (tied && walks ? FOLLOW : TURN) * dt; s.h += Math.abs(e) < most ? e : Math.sign(e) * most; };
  // a new stand begins when he has come, when he takes other work or lets go, and as long as his place is still moved about under him
  const rx = X - p.x, rz = Z - p.z, was = s.left, anew = rests && !s.carried && !goes && dt > 0 && (!s.stands || s.clip !== clip || s.tied !== tied || Math.hypot(rx - s.rx, rz - s.rz) > 0.1 * dt + 0.002 || Math.abs(wrap(want - s.rh)) > 0.25 * dt + 0.002 || s.left === 0 && other);
  if (anew) {
    if (tied) { s.eh = wrap(s.h - want); s.ex = s.ez = 0; } else { s.ex = s.x + (p.x - (s.lastX ?? p.x)) - X; s.ez = s.z + (p.z - (s.lastZ ?? p.z)) - Z; s.eh = wrap(s.h - want); }
    s.el = s.lift - up; const t = Math.abs(s.eh); s.halves = 2 + 2 * Math.floor(t / 1.2); s.dur = Math.max(ARRIVE, (1.25 * t) / TURN); if (!was) s.foot = s.air ? s.air - 1 : s.eh > 0 ? 1 : 0; s.left = s.dur; s.clip = clip;
  }
  s.rx = rx; s.rz = rz; s.rh = want;
  if (s.carried) { s.left = 0; s.clip = clip; }
  const before = s.left; if (rests && s.left > 0) { s.left = Math.max(0, s.left - dt); if (s.left < 1e-6) s.left = 0; const k = share(s.left, s.dur) / share(before, s.dur); s.ex *= k; s.ez *= k; s.eh *= k; s.el *= k; }
  if (rests) s.lift = up + s.el; else s.lift += (up - s.lift) * Math.min(1, dt / 0.12);
  s.step = -1;
  if (tied) { // exactly where the choreography has him; what was left of his own place and facing goes in the first steps
    if (!s.tied) { s.x0 = s.x - p.x; s.z0 = s.z - p.z; }
    // his own pace included no quicker than 2.2 m/s; who walks on with it takes up to half a second for a quarter of a metre
    const l = Math.hypot(s.x0, s.z0), off_ = Math.min(Math.max(l * (1 - Math.exp(-dt / 0.12)), 0.3 * dt), Math.max(0.65 * dt, 2.2 * dt - gone)), k = l > 0.002 ? Math.max(0, 1 - off_ / l) : 0; s.x0 *= k; s.z0 *= k;
    s.x = p.x + s.x0; s.z = p.z + s.z0; face(); s.ex = s.x0; s.ez = s.z0; s.eh = wrap(s.h - want); s.walked = walks; s.tied = true;
  } else if (walks) {
    if (s.tied) s.walked = false; s.tied = false;
    if (!s.walked) { s.gx = s.gz = 0; s.wx = s.lastX ?? p.x; s.wz = s.lastZ ?? p.z; const on = s.cut && dt > 0; s.ux = on ? (p.x - s.wx) / dt : s.vx; s.uz = on ? (p.z - s.wz) / dt : s.vz; }
    const k = Math.exp(-gone / 0.45), held = s.walked || s.cut, dx = held ? s.x0 : s.x - p.x, dz = held ? s.z0 : s.z - p.z; s.x0 = dx * k; s.z0 = dz * k; glide(s, p, dt); s.x = p.x + s.x0 + s.gx; s.z = p.z + s.z0 + s.gz;
    face(); s.walked = true;
  } else {
    s.tied = s.walked = false; s.x = X + s.ex; s.z = Z + s.ez; s.h = want + s.eh;
    if (s.left > 0 && (s.halves > 2 || Math.hypot(s.ex, s.ez) / share(s.left, s.dur) > 0.3)) s.step = 1 - s.left / s.dur;
  }
  if (dt > 0) s.cut = false; s.stands = rests; s.lastX = p.x; s.lastZ = p.z; if (rests) { prints(s, n, X, Z); swings(s); } return s;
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
