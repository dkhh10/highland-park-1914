// The legs of a man who walks (D285). His trunk, arms and head come from a clip; his legs do not: each foot is set down on a print on the floor and stays there
// until it is lifted, the next print lies where his body will be, and hip and knee follow from that. Before, one recorded walk served every pace, curve and
// load: its knees were bent by 29 degrees at mid stance (60 when pushing) where people have 5 to 10, and whoever went slowly, sideways or round a bend was held by
// his planted foot while the recorded leg pulled ahead, until he lunged. Pure sums on his own rows, no three.js.
import type { ManPose } from "../contract";
import type { Feet } from "./feet";
import { manner } from "./timing";
import { LEG_BONES, LEGS, type Leg, type V3 } from "./palm";

/** Pitch of a foot against the floor (degrees, toes up +) and bend of the knee (degrees) over one round from heel strike to heel strike, every 5 %, for three paces (m/s): means of 24 legs of 12 adults, public data set of
 *  Fukuchi, Fukuchi and Duarte 2018 (PeerJ 6:e4640), whole degrees. */
const PACES = [0.67, 1.22, 1.59] as const;
const PITCH = [[15, 5, 2, 1, 1, 0, 0, -1, -1, -3, -5, -11, -24, -43, -52, -44, -28, -10, 4, 14, 15], [21, 9, 2, 1, 0, 0, -1, -3, -4, -8, -14, -25, -47, -66, -64, -51, -34, -15, 3, 17, 21], [24, 10, 2, 0, 0, -1, -2, -3, -6, -10, -18, -34, -59, -72, -65, -50, -32, -13, 6, 20, 24]] as const;
const KNEE = [[2, 4, 7, 6, 5, 4, 4, 4, 3, 4, 6, 10, 19, 35], [1, 6, 13, 15, 13, 10, 7, 5, 4, 4, 8, 16, 29, 47], [1, 8, 18, 20, 17, 12, 8, 4, 3, 4, 9, 18, 33, 51]] as const;
/** Share of the round in which a foot is on the floor, for the same paces (the foot is steepest where it leaves the floor; same data). */
const DUTY = [0.67, 0.635, 0.615] as const;
const RAD = Math.PI / 180, wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), ease = (u: number): number => u * u * (3 - 2 * u), clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
/** Curve at share c of the round and pace v. */
function curve(t: readonly (readonly number[])[], c: number, v: number): number {
  const k = v < PACES[1] ? 0 : 1, w = clamp((v - PACES[k]) / (PACES[k + 1] - PACES[k]), 0, 1.3), n = t[0].length - 1, f = Math.min(n - 1e-6, c * 20), i = Math.floor(f), u = f - i, at = (r: readonly number[]): number => r[i] + (r[i + 1] - r[i]) * u; return at(t[k]) + (at(t[k + 1]) - at(t[k])) * w;
}
const duty = (v: number): number => { const k = v < PACES[1] ? 0 : 1; return DUTY[k] + (DUTY[k + 1] - DUTY[k]) * clamp((v - PACES[k]) / (PACES[k + 1] - PACES[k]), 0, 1); };

/** One foot: the print it stands on (place of the ankle over the floor, way it points, height of what is under it), where it comes from while it is in the air and where it goes. */
interface Sole { x: number; z: number; yaw: number; y: number; air: boolean; /** Share of the round at which it was lifted. */ c0: number; fx: number; fz: number; fy: number; fyaw: number; /** Pitch as drawn (rad); extra heel lift because the leg is too short. */ pitch: number; more: number; /** It was lifted flat, not off the toes: he sets off. */ flat: boolean; /** So far beside him was it when he lifted it (0..1) that he draws it in at once. */ late: number }
export interface Stride { L: Sole; R: Sole; on: boolean; /** Height of his hips in the hall as drawn (m), and quickness of his turn (rad/s). */ hips: number; turn: number; h: number; /** So much quicker and shorter are his steps just now, because he turns and his feet lie beside his way (1: as on a straight way). */ quick: number; /** Direction of his way in the last picture (rad) and how quickly it bends (rad/s). */ way: number; bend: number }
const sole = (): Sole => ({ x: 0, z: 0, yaw: 0, y: 0, air: false, c0: 0, fx: 0, fz: 0, fy: 0, fyaw: 0, pitch: 0, more: 0, flat: false, late: 0 });
export const strideOf = (): Stride => ({ L: sole(), R: sole(), on: false, hips: 0, turn: 0, h: 0, quick: 1, way: 0, bend: 0 });

export interface Walker { x: number; y: number; z: number; heading: number; /** Way he really goes (m/s). */ vx: number; vz: number; /** Pace the gait counts with, share of the round (0: he stands on the left foot and the right one passes it) and length of a step (m). */ v: number; u: number; step: number; size: number; broad: number; clip: string; dt: number; /** How far his trunk may rise (m) for his arms to reach what they hold; Infinity: free hands. */ top: number; /** The way before him, and where the choreography has him now (he himself is drawn a little beside it). */ way?: ManPose["way"]; /** He does not turn with his way: he carries something with others. */ keeps?: boolean; px: number; pz: number; /** So far he was down in his knees as he stood (m): from there he sets off. */ down?: number }
/** Left foot comes down so long (share of a round) after the right one has passed... mid stance lies here in the round of a foot. */
const MID = 0.3;
/** Bare sole over the floor (m): the boot. Lift of the foot over the floor in the air (m; toes clear it by 1 to 3 cm in people). */
const BOOT = 0.028, CLEAR = 0.03;
/** Toes bend up to so far against the foot (rad); a bearing foot is turned out by so much; farthest the hips turn over a foot on the floor before it turns with them (rad). Estimates. */
const TOES = 38 * RAD, OUT = 7 * RAD, TWIST = 48 * RAD;
/** Least bend of a leg (degrees). */
const STRAIGHT = 4;
/** Time constant of the hips' height (s, estimate). */
const SOFT = 0.045, /** and quickest he comes up or goes down (m/s) */ RISE = 0.9, /** so far below the height of the clip he goes at most for his arms to reach (m) */ DOWN = 0.05;
/** Round a bend his steps are at most so much shorter and quicker than on a straight way, and never more than so many a second (estimates). */
const HASTE = 2, STEPS = 4;
/** Where he is `d` metres on along his way, and which way he goes there (x, z, rad); the last bit of a way that ends before gives only its end. */
const P3: [number, number, number] = [0, 0, 0];
function along(w: Walker, d: number): typeof P3 {
  let x = w.px, z = w.pz, a = NaN, r = d; for (const [px, pz] of w.way!) { const L = Math.hypot(px - x, pz - z); if (L < 1e-3) continue; a = Math.atan2(px - x, pz - z); if (L >= r) { x += ((px - x) * r) / L; z += ((pz - z) * r) / L; break; } r -= L; x = px; z = pz; }
  P3[0] = x; P3[1] = z; P3[2] = a; return P3;
}
/** Quickest turn of a walking body (rad/s; core/agent.ts TURN). */
const TURNS = 3.2, /** farthest he sets a foot down beside his middle in a bend (m, estimate) */ ASIDE = 0.24;
type Ground = { y: number; at(x: number, z: number, within: number): number } | null;

const A: [number, number, number, number][] = [[0, 0, 0, 0], [0, 0, 0, 0]], H: number[][] = [[0, 0, 0], [0, 0, 0]], R9 = new Float64Array(9);
/** Ankle seen from its print: ahead and up (m, figure), for this pitch, the foot lying with its lowest point on the floor; `b`: pitch of the toes. */
function roll(G: Leg, pitch: number, out: { f: number; y: number; toe: number; lift: number }, lift: number): void {
  const b = G.ball[2] - G.ankle[2], h = G.ankle[1], heel = G.ankle[2] - G.heel[2], tip = 0.07, c = Math.cos(pitch), s = Math.sin(pitch);
  if (pitch >= 0) { out.toe = pitch; out.f = -heel + heel * c - h * s; out.y = heel * s + h * c + lift; }   // about the heel
  else { const t = Math.min(0, pitch + TOES), ct = Math.cos(t), st = Math.sin(t), bf = b + tip - tip * ct, by = -tip * st; out.toe = t; out.f = bf - b * c - h * s; out.y = by - b * s + h * c + lift; }   // about the ball, then about the tip of the toes
}
const O = { f: 0, y: 0, toe: 0, lift: 0 }, tilt = [0, 0], toes = [0, 0], away = [0, 0];

/** Sets the legs of a walking man in his rows (`o`: his first number; `tail`: his place in the hall) and his hips at the height the bearing leg gives them. Returns by how much his root was raised (m). */
export function stride(D: Float32Array, o: number, tail: number, body: string, s: Stride, feet: Feet, w: Walker, fresh: boolean, ground: Ground): number {
  const G = LEGS[body], kx = w.broad, ky = w.size, how = manner(w.clip), v = w.v, vl = Math.hypot(w.vx, w.vz), on = duty(v), T = v > 0.05 ? (2 * w.step) / v : 2, start = fresh || !s.on, h = w.heading;
  const spin = w.dt > 0 && !start ? clamp(wrap(h - s.h) / w.dt, -4, 4) : 0; s.turn = start ? 0 : s.turn + (spin - s.turn) * Math.min(1, w.dt / 0.1); s.h = h;
  const way = vl > 0.2 ? Math.atan2(w.vx, w.vz) : h, bow = w.dt > 0 && !start ? clamp(wrap(way - s.way) / w.dt, -6, 6) : 0; s.bend = start || vl <= 0.2 ? 0 : s.bend + (bow - s.bend) * Math.min(1, w.dt / 0.05); s.way = way;
  const dx = vl > 0.05 ? w.vx / vl : Math.sin(h), dz = vl > 0.05 ? w.vz / vl : Math.cos(h), side = how.wide + 0.04 * clamp(1 - v / 0.9, 0, 1);
  const own = (k: number): number => { const c = w.u + MID + (k ? 0.5 : 0); return c - Math.floor(c); };
  /** Where foot k belongs `q` seconds from now if it comes down then. */
  const under = (f: Sole): number => { if (!ground) return w.y; const a = Math.sin(f.yaw) * w.broad, b = Math.cos(f.yaw) * w.broad; return Math.max(ground.at(f.x, f.z, 0.02), ground.at(f.x + 0.16 * a, f.z + 0.16 * b, 0.02), ground.at(f.x - 0.05 * a, f.z - 0.05 * b, 0.02)); };
  const land = (k: number, q: number, f: Sole, other: Sole): [number, number, number] => {
    const t = clamp(s.turn * q, -1, 1), half = clamp(s.bend * q, -1.4, 1.4) / 2, ch = Math.cos(half), sh = Math.sin(half), ex = dx * ch + dz * sh, ez = dz * ch - dx * sh, e2 = ex * ch + ez * sh, f2 = ez * ch - ex * sh, far = Math.min(vl, 2.3), sg = k ? -1 : 1;
    let hl = h + t, X = w.x + ex * far * q + e2 * ahead * w.step, Z = w.z + ez * far * q + f2 * ahead * w.step;
    // he knows where he goes: the print lies on his way behind the bend, not straight on (F158). What he is beside it now he makes up on the way
    let sway = side; if (w.keeps && w.way?.length) { // to where they put it down and no farther: his last foot came down a step ahead of his place, the thigh in the frame of the car
      const keep = Math.exp(-2.5 * q), b = along(w, far * q + ahead * w.step); X = b[0] + (w.x - w.px) * keep; Z = b[1] + (w.z - w.pz) * keep;
    } else if (w.way?.length && vl > 0.2) {
      const keep = Math.exp(-2.5 * q), a = along(w, far * q), hx = a[0] + (w.x - w.px) * keep, hz = a[1] + (w.z - w.pz) * keep, b = along(w, far * q + ahead * w.step);
      if (b[2] === b[2]) { // seen from his hips as they will stand then: ahead, and to the outside or inside no farther than a leg goes without crossing the other
        hl = h + clamp(wrap(b[2] - h), -TURNS * q - 0.2, TURNS * q + 0.2); const fx = b[0] + (w.x - w.px) * keep - hx, fz = b[1] + (w.z - w.pz) * keep - hz, c = Math.cos(hl), n = Math.sin(hl), on_ = Math.max(0, fx * n + fz * c); sway = clamp(side + sg * (fx * c - fz * n), 0.03, ASIDE * w.size); X = hx + on_ * n; Z = hz + on_ * c; }
    }
    const c = Math.cos(hl), n = Math.sin(hl); let px = X + sg * sway * w.broad * c, pz = Z - sg * sway * w.broad * n;
    // never across the other foot
    if (!other.air) { const gap = sg * ((px - other.x) * c - (pz - other.z) * n), least = 0.09 * w.broad; if (gap < least) { px += sg * (least - gap) * c; pz -= sg * (least - gap) * n; } }
    return [px, pz, hl + sg * OUT];
  };
  /* beside a platform his steps are shorter */ const ahead = ground ? 0.7 * how.ahead : how.ahead, F = [s.L, s.R], C = [own(0), own(1)];
  if (start) for (const k of [0, 1]) { const f = F[k], old = k ? feet.R : feet.L; { f.more = 0; f.air = false; f.pitch = 0;
      if (!fresh && feet.on) { f.x = old.at[0]; f.z = old.at[1]; f.yaw = old.at[2]; f.y = ground ? old.high : w.y; } // from where he stood
      else { const c = C[k], sg = k ? -1 : 1, a = (how.ahead - (c < on ? 2 * c : 2 * on * (1 - c) / (1 - on))) * w.step; f.x = w.x + dx * a + sg * side * w.broad * Math.cos(h); f.z = w.z + dz * a - sg * side * w.broad * Math.sin(h); f.yaw = h + sg * OUT; f.y = under(f); }
    } }
  for (const k of [0, 1]) { const f = F[k], q = F[1 - k], c = C[k], beside = Math.abs((f.x - w.x) * Math.cos(h) - (f.z - w.z) * Math.sin(h)) / w.size,
      /* a foot that has got too far beside him he lifts as soon as the other one stands */ flies = c >= on || f.air && c >= f.c0 || beside > 0.28 && c > 0.5 && !q.air;
    if (flies && !f.air && !q.air) { f.air = true; f.c0 = c; f.fx = f.x; f.fz = f.z; f.fy = f.y; f.fyaw = f.yaw; f.flat = f.pitch - f.more > -12 * RAD; f.late = clamp((beside - 0.2) / 0.12, 0, 1); }
    else if (!flies && f.air && c < 0.5) { const p = land(k, 0, f, q); if (Math.hypot(p[0] - f.x, p[1] - f.z) > 0.5) { f.x = p[0]; f.z = p[1]; } f.air = false; f.more = 0; f.y = under(f); }
    let lift = 0, base = f.y, X = f.x, Z = f.z, yaw = f.yaw, pitch = curve(PITCH, c, v) * RAD;
    if (f.air) {
      const g = clamp((c - f.c0) / Math.max(0.05, 1 - f.c0), 0, 1), rest = Math.max(0, 1 - c) * T, p = land(k, rest, f, q), m = g === 0 || w.dt === 0 ? 1 : Math.min(1, w.dt / 0.07) * (1 - g * g);
      if (g < 1e-6 || f.x === f.fx && f.z === f.fz) { f.x = p[0]; f.z = p[1]; f.yaw = p[2]; } else { f.x += (p[0] - f.x) * m; f.z += (p[1] - f.z) * m; f.yaw += wrap(p[2] - f.yaw) * m; }
      const e = ease(f.y > f.fy + 0.05 ? clamp((g - 0.22) / 0.78, 0, 1) : g) * (1 - f.late) + g * (2 - g) * f.late; X = f.fx + (f.x - f.fx) * e; Z = f.fz + (f.z - f.fz) * e; yaw = f.fyaw + wrap(f.yaw - f.fyaw) * e; f.y = under(f); base = f.fy + (f.y - f.fy) * (f.y > f.fy ? ease(clamp(g / 0.28, 0, 1)) : ease(clamp((g - 0.45) / 0.5, 0, 1)));
      lift = CLEAR * Math.sin(Math.PI * g); if (f.flat) pitch *= ease(clamp((c - f.c0) / 0.12, 0, 1)); f.more *= Math.exp(-w.dt / 0.06);
      // short steps need no high heel
      if (pitch > 0) pitch *= clamp((dx * Math.sin(yaw) + dz * Math.cos(yaw)) * 1.3, 0, 1) * clamp(v / 0.6, 0, 1);
      pitch *= clamp(Math.hypot(f.x - f.fx, f.z - f.fz) / (0.9 * w.size), 0.25, 1);
      if (pitch < 0) pitch *= 1 - 0.8 * f.late; // nor does a foot that he draws in from the side roll off its toes: that would push it out still farther
    } else {
      const t = wrap(yaw - h); if (Math.abs(t) > TWIST) { const by = Math.sign(t) * TWIST - t, bl = (G.L.ball[2] - G.L.ankle[2]) * w.broad; f.x += (Math.sin(yaw) - Math.sin(yaw + by)) * bl; f.z += (Math.cos(yaw) - Math.cos(yaw + by)) * bl; f.yaw = yaw += by; X = f.x; Z = f.z; }
      // the heel comes up as far as the body has really left this foot behind, not by the clock alone
      const behind = ((w.x - X) * Math.sin(yaw) + (w.z - Z) * Math.cos(yaw)) / w.step; pitch *= pitch < 0 ? clamp(behind / Math.max(0.1, 2 * c - how.ahead), 0, 1) : clamp(-behind * 4, 0, 1);
    }
    f.pitch = f.pitch + clamp(pitch - f.pitch, -14 * w.dt - (start ? 9 : 0), 14 * w.dt + (start ? 9 : 0)); // no quicker than a foot turns: 800 degrees a second
    away[k] = lift; tilt[k] = f.pitch; A[k][0] = X; A[k][1] = Z; A[k][2] = yaw; A[k][3] = base;
  }
  // hips as the clip has them, freed from his size: here a leg is as long as in the figure
  for (const k of [0, 1]) { const g = k ? G.R : G.L, r = o + (k ? LEG_BONES.R.thigh : LEG_BONES.L.thigh) * 12, p = g.hip; H[k][0] = (D[r] * p[0] + D[r + 1] * p[1] + D[r + 2] * p[2] + D[r + 3]) / kx; H[k][1] = (D[r + 4] * p[0] + D[r + 5] * p[1] + D[r + 6] * p[2] + D[r + 7]) / ky; H[k][2] = (D[r + 8] * p[0] + D[r + 9] * p[1] + D[r + 10] * p[2] + D[r + 11]) / kx; }
  const la = Math.hypot(G.L.knee[0] - G.L.hip[0], G.L.knee[1] - G.L.hip[1], G.L.knee[2] - G.L.hip[2]), lb = Math.hypot(G.L.ankle[0] - G.L.knee[0], G.L.ankle[1] - G.L.knee[1], G.L.ankle[2] - G.L.knee[2]), long = (deg: number): number => Math.sqrt(la * la + lb * lb + 2 * la * lb * Math.cos(deg * RAD));
  const ankle = (k: number, out: number[]): void => { roll(k ? G.R : G.L, tilt[k] - F[k].more, O, away[k] / ky); toes[k] = O.toe; const a = A[k]; out[0] = (a[0] - w.x) / kx + O.f * Math.sin(a[2]); out[1] = (a[3] - w.y) / ky + BOOT + O.y; out[2] = (a[1] - w.z) / kx + O.f * Math.cos(a[2]); };
  /** Height of the root at which leg k is bent by `deg`. */
  const root = (k: number, deg: number, p: number[]): number => { const l = long(deg), a = H[k][0] - p[0], b = H[k][2] - p[2], d2 = a * a + b * b; return p[1] + Math.sqrt(Math.max(0.3, l * l - d2)) - H[k][1]; };
  // long steps are taken with softer knees, or he would bob by more than people do (4 to 7 cm)
  const low = 7 * clamp(w.step / w.size - 0.66, 0, 0.3) / 0.3; let up = 0, sum = 0; const P = [[0, 0, 0], [0, 0, 0]], Q = [0, 0, 0];
  for (const k of [0, 1]) { const f = F[k], c = C[k], c1 = c > 0.8 ? c - 1 : c; ankle(k, P[k]); if (f.air && c1 > 0) continue;
    // the foot that comes takes over before it is down: his hips are already as high as it needs them
    const m = ease(clamp((c1 + 0.14) / 0.15, 0, 1)) * ease(clamp((on - 0.11 - c1) / 0.14, 0, 1)); if (m <= 0) { if (!f.air) { up += 1e-3 * root(k, 20, P[k]); sum += 1e-3; } continue; }
    let q = P[k]; if (f.air) { roll(k ? G.R : G.L, 20 * RAD * clamp(v / 0.8, 0, 1), O, 0); Q[0] = (f.x - w.x) / kx + O.f * Math.sin(f.yaw); Q[1] = (f.y - w.y) / ky + BOOT + O.y; Q[2] = (f.z - w.z) / kx + O.f * Math.cos(f.yaw); q = Q; }
    // where his middle will be when it is down: he goes on meanwhile
    const go = c1 < 0 ? -c1 * T : 0, x = q[0] - (w.vx * go) / kx, z = q[2] - (w.vz * go) / kx; Q[1] = q[1]; Q[0] = x; Q[2] = z; up += m * root(k, curve(KNEE, clamp(c1, 0, 0.5), v) + STRAIGHT + how.bend + low, Q); sum += m; }
  // his hips go there softly, whatever the clip does with them; they never hang higher than the bearing leg reaches
  const mid = ((H[0][1] + H[1][1]) / 2) * ky, /* who has hold of something stands no taller than his arms reach, as in the clip */ held = w.y + Math.max(-DOWN, w.top) + mid, want = Math.min(sum > 0 ? w.y + (up / sum) * ky + mid : s.hips, held), was = start ? w.y + mid - (w.down ?? 0) : s.hips; let y = (fresh ? want : was + clamp((want - was) * (1 - Math.exp(-w.dt / SOFT)), -RISE * w.dt, RISE * w.dt)) - mid;
  y = Math.min(y, Math.max(held, was - RISE * w.dt) - mid); // at once, not softly: while his hips came after, his palm hung a centimetre over the wheel and then came down on it as it already rolled
  for (const k of [0, 1]) { const f = F[k]; if (f.air) continue;
    // a leg that is too short lifts its heel, by just so much as it must; the one that bears lets the hips down instead
    const lead = C[k] < 0.3 || F[1 - k].air, most = Math.max(0, 72 * RAD + tilt[k]), top = (more: number): number => { f.more = more; ankle(k, P[k]); return w.y + root(k, STRAIGHT, P[k]) * ky; }, had = Math.min(most, Math.max(0, f.more - 2 * w.dt));
    if (top(had) < y) { let lo = had, hi = most; if (top(hi) < y) lo = hi; else for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (top(m) < y) lo = m; else hi = m; } const t = top(hi); if (lead && y > t) y = Math.max(t, Math.min(y, start ? y : was - mid) - RISE * w.dt, w.y - 0.16); }
  }
  // round a bend his feet lie beside his way or too far behind: by so much shorter and quicker are his next steps
  let lack = 0; const wx = vl > 0.2 ? w.vx / vl : Math.sin(h), wz = vl > 0.2 ? w.vz / vl : Math.cos(h);
  for (const k of [0, 1]) if (!F[k].air) { const c = C[k], x = F[k].x - w.x, z = F[k].z - w.z, sg = k ? -1 : 1, on_ = x * wx + z * wz, by = x * wz - z * wx - sg * side * w.broad; lack = Math.max(lack, Math.hypot(by, Math.min(0, on_ - (ahead - 2 * c) * w.step))); }
  s.quick += (1 + (clamp((STEPS * w.step * s.quick) / Math.max(v, 0.3), 1, HASTE) - 1) * clamp((lack / w.size - 0.07) / 0.2, 0, 1) - s.quick) * Math.min(1, w.dt / 0.05);
  s.hips = y + mid; const rise = (y - w.y) / ky; D[tail + 1] = y; s.on = true;
  for (const k of [0, 1]) { const g = k ? G.R : G.L, B = k ? LEG_BONES.R : LEG_BONES.L, f = F[k], old = k ? feet.R : feet.L, p = P[k], hx = H[k][0], hy = H[k][1], hz = H[k][2], yaw = A[k][2], fx = Math.sin(yaw), fz = Math.cos(yaw), pitch = tilt[k] - f.more; f.pitch = tilt[k];
    let ax = p[0] - hx, ay = p[1] - rise - hy, az = p[2] - hz; const full = Math.hypot(ax, ay, az), d = clamp(full, 0.35, long(1)); ax /= full; ay /= full; az /= full; const wx = hx + ax * d, wy = hy + ay * d, wz = hz + az * d;
    // the knee goes the way between hips and foot
    let nx = fx + Math.sin(h), nz = fz + Math.cos(h); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; const nd = nx * ax + nz * az; let ox = nx - ax * nd, oy = -ay * nd, oz = nz - az * nd; const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
    const e = (la * la + d * d - lb * lb) / (2 * d), q = Math.sqrt(Math.max(0, la * la - e * e)), ex = hx + ax * e + ox * q, ey = hy + ay * e + oy * q, ez = hz + az * e + oz * q;
    // hinge of the knee: across leg and pole, to his left
    const jx = oy * az - oz * ay, jy = oz * ax - ox * az, jz = ox * ay - oy * ax;
    bone(D, o + B.thigh * 12, g.hip, g.knee, hx, hy, hz, ex, ey, ez, jx, jy, jz, kx, ky); bone(D, o + B.shin * 12, g.knee, g.ankle, ex, ey, ez, wx, wy, wz, jx, jy, jz, kx, ky);
    turned(yaw, pitch); rows(D, o + B.foot * 12, g.ankle, wx, wy, wz, kx, ky); const J: V3 = [g.ball[0], 0.02, g.ball[2] - 0.015], bx = J[0] - g.ankle[0], by = J[1] - g.ankle[1], bz = J[2] - g.ankle[2], tx = wx + R9[0] * bx + R9[1] * by + R9[2] * bz, ty = wy + R9[3] * bx + R9[4] * by + R9[5] * bz, tz = wz + R9[6] * bx + R9[7] * by + R9[8] * bz;
    turned(yaw, toes[k]); rows(D, o + B.toe * 12, J, tx, ty, tz, kx, ky);
    // what the stand (feet.ts) goes on from
    old.at[0] = A[k][0]; old.at[1] = A[k][1]; old.at[2] = yaw; old.raw = yaw; old.yaw = 0; old.hang = away[k]; old.down = !f.air; old.high = A[k][3]; old.up = 0; old.flies = false; old.rest = null; old.tilt = pitch;
    for (const [to, bn, pt] of [[old.heel, B.foot, g.heel], [old.ball, B.toe, g.ball]] as const) { const r = o + bn * 12; to[0] = D[r] * pt[0] + D[r + 2] * pt[2] + D[r + 3] + w.x; to[1] = D[r + 8] * pt[0] + D[r + 10] * pt[2] + D[r + 11] + w.z; }
  }
  feet.on = true; feet.air = s.L.air ? 1 : s.R.air ? 2 : 0; feet.short = 0; feet.drop = w.y - y; return y - w.y;
}
/** Turn of a foot: yaw about the upright, pitch about its own cross axis, toes up +. */
function turned(yaw: number, pitch: number): void { const c = Math.cos(yaw), s = Math.sin(yaw), C = Math.cos(pitch), S = Math.sin(pitch); R9[0] = c; R9[1] = -s * S; R9[2] = s * C; R9[3] = 0; R9[4] = C; R9[5] = S; R9[6] = -s; R9[7] = -c * S; R9[8] = c * C; }
/** Writes a bone turned by R9 whose rest point J lies at x, y, z. */
function rows(D: Float32Array, r: number, J: V3, x: number, y: number, z: number, kx: number, ky: number): void {
  for (let i = 0; i < 3; i++) { const k = i === 1 ? ky : kx, a = R9[3 * i], b = R9[3 * i + 1], c = R9[3 * i + 2]; D[r + 4 * i] = a * k; D[r + 4 * i + 1] = b * k; D[r + 4 * i + 2] = c * k; D[r + 4 * i + 3] = ((i === 0 ? x : i === 1 ? y : z) - a * J[0] - b * J[1] - c * J[2]) * k; }
}
/** A bone from rest points J0, J1 to p, q, its cross axis (his left in the rest pose) along the hinge j. */
function bone(D: Float32Array, r: number, J0: V3, J1: V3, px: number, py: number, pz: number, qx: number, qy: number, qz: number, jx: number, jy: number, jz: number, kx: number, ky: number): void {
  let ax = J1[0] - J0[0], ay = J1[1] - J0[1], az = J1[2] - J0[2]; let l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l; // rest frame: along the bone, x, and what is square to both
  let bx = 1 - ax * ax, by = -ax * ay, bz = -ax * az; l = Math.hypot(bx, by, bz); bx /= l; by /= l; bz /= l; const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  let ux = qx - px, uy = qy - py, uz = qz - pz; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const n = jx * ux + jy * uy + jz * uz; let vx = jx - ux * n, vy = jy - uy * n, vz = jz - uz * n; l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l; const wx = uy * vz - uz * vy, wy = uz * vx - ux * vz, wz = ux * vy - uy * vx;
  R9[0] = ux * ax + vx * bx + wx * cx; R9[1] = ux * ay + vx * by + wx * cy; R9[2] = ux * az + vx * bz + wx * cz; R9[3] = uy * ax + vy * bx + wy * cx; R9[4] = uy * ay + vy * by + wy * cy; R9[5] = uy * az + vy * bz + wy * cz; R9[6] = uz * ax + vz * bx + wz * cx; R9[7] = uz * ay + vz * by + wz * cy; R9[8] = uz * az + vz * bz + wz * cz;
  rows(D, r, J0, px, py, pz, kx, ky);
}
