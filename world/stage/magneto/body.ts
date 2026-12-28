// The trunk of a man at the magneto line and his arms to his hands. Own postures (docs/decisions.md D394): the legs come from a clip of the pool, the back keeps
// the stoop of the job and leaves it only as far as an arm would be too short or folded up; elbow and grip then go to where shoulder, elbow and wrist of a
// man can be, outside his own trunk and above the wheels (D415).
import { ARM_BONES, ARMS } from "../men/palm";
import { reach, type Done } from "../men/reach";
import { JOINTS, PARENT } from "./joints";
import { about, add, bendFingers, cross, dot, hold, len, mix, mm, mul, palmFor, restPoint, sub, unit, mv, wristAt, N, type Bends, type M, type Side, type V } from "./hand";
import type { Aim } from "./jobs";

const under = (root: number): number[] => { const o = [root]; for (let i = root + 1; i < PARENT.length; i++) if (o.includes(PARENT[i])) o.push(i); return o; };
/** What turns with each joint of the trunk: the pelvis on the hips (the legs stay), then the four of the spine; and its share of the bend. */
const HIPS = under(0).filter((b) => !under(13).includes(b) && !under(37).includes(b)), TRUNK = [HIPS, ...[1, 2, 3, 4].map(under)], SHARE = [0.36, 0.16, 0.16, 0.16, 0.16], NECK = [5, 6, 7].map(under), LEGS = [...under(13), ...under(37)];
const at = (D: Float32Array, r: number, v: readonly number[]): V => [D[r] * v[0] + D[r + 1] * v[1] + D[r + 2] * v[2] + D[r + 3], D[r + 4] * v[0] + D[r + 5] * v[1] + D[r + 6] * v[2] + D[r + 7], D[r + 8] * v[0] + D[r + 9] * v[1] + D[r + 10] * v[2] + D[r + 11]];
function rotate(D: Float32Array, rows: number, bones: number[], R: M, c: V): void { for (const b of bones) { const r = rows + b * 12; for (let i = 0; i < 4; i++) { const v = mv(R, [D[r + i] - (i === 3 ? c[0] : 0), D[r + 4 + i] - (i === 3 ? c[1] : 0), D[r + 8 + i] - (i === 3 ? c[2] : 0)]); D[r + i] = v[0] + (i === 3 ? c[0] : 0); D[r + 4 + i] = v[1] + (i === 3 ? c[1] : 0); D[r + 8 + i] = v[2] + (i === 3 ? c[2] : 0); } } }

/** Bends between two holds. */
export function bends(body: string, side: Side, a: Aim): { b: Bends; at: V } { const h = hold(body, side, a.hold); if (a.k >= 1) return h; const g = hold(body, side, a.was), b: Bends = []; for (let i = 0; i < N; i++) b.push(g.b[i] + (h.b[i] - g.b[i]) * a.k); return { b, at: mix(g.at, h.at, a.k) }; }
/** How much of the way to his hands the head turns; the eyes do the rest (estimate). */
const GAZE = 0.4;
/** What the joints of an arm may do, in degrees: the elbow bends to about 140 on a bare arm, sleeve against sleeve ends it sooner; the wrist goes to about 70 either way (common ranges of motion; the limits here are estimates below them). */
export const JOINT = { elbow: 128, wrist: 65 };
/** The trunk in the axes of its rest pose (m): half width and half depth with his clothes on, and where its middle lies (read off the ten outfits). An arm is so thick round its bone. */
export const CHEST = { x: 0.185, z: 0.145, mid: 0.045 }, ARM = 0.045;
/** How far a point lies outside the trunk (m, below 0: inside), `c` being in the axes of the chest at rest. */
export const outside = (c: V): number => (Math.hypot(c[0] / CHEST.x, (c[2] - CHEST.mid) / CHEST.z) - 1) * 0.165;
type Arm = Done & { tcp: V; /** The ways fingers and palm point. */ f: V; n: V; /** How far he has rolled his hand round what he holds (rad). */ roll: number };
export interface Solved { L: Arm; R: Arm; pitch: number }

/** Shoulders, head and chest of a man; the chest as its rest origin and three axes, so that all of it can be turned as points. */
interface Frame { s: Record<Side, V>; head: V; o: V; e: V[] }
const inChest = (F: Frame, p: V): V => { const d = sub(p, F.o); return [dot(d, sub(F.e[0], F.o)), dot(d, sub(F.e[1], F.o)), dot(d, sub(F.e[2], F.o))]; };
/** Bend, turn and side bend (rad), the hips to his left and ahead (m), and how far they go down as he bends his knees (m; not solved but given). */
export type Stand = number[];
/** Who steps up to reach over the slide goes down in his knees by this much of the step (estimate). */
const KNEES = 1.4;
const turnOf = (v: Stand, i: number): M => mm(about([0, 1, 0], v[1] * SHARE[i]), mm(about([0, 0, 1], v[2] * SHARE[i]), about([1, 0, 0], v[0] * SHARE[i])));
const hinge = (n: number, x: (i: number, j: number) => number, g: number[]): number[] => {   // solves the small symmetric system x * d = g
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j < n ? x(i, j) : g[i]))); for (let i = 0; i < n; i++) for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let j = i; j <= n; j++) A[r][j] -= f * A[i][j]; }
  const d = new Array<number>(n).fill(0); for (let i = n - 1; i >= 0; i--) { let v = A[i][n]; for (let j = i + 1; j < n; j++) v -= A[i][j] * d[j]; d[i] = v / A[i][i]; } return d;
};
function moved(F: Frame, joints: V[], v: Stand): Frame {
  const by: V = [v[3], -(v[5] ?? 0), v[4]]; let j = joints.map((p) => add(p, by)), s = [F.s.L, F.s.R, F.head, F.o, ...F.e].map((p) => add(p, by));
  for (let i = 0; i < j.length; i++) { const R = turnOf(v, i), c = j[i], go = (p: V): V => add(mv(R, sub(p, c)), c); j = j.map((p, n) => (n > i ? go(p) : p)); s = s.map(go); }
  return { s: { L: s[0], R: s[1] }, head: s[2], o: s[3], e: s.slice(4) };
}
/** The trunk that brings both shoulders to where the arms are neither too short nor folded up (with the hands close to his belt he straightens up; leaning aside is dear, or he tips from one side to the other), keeps the head away from hands and tool, and otherwise leaves the back at `stoop`, turned to the
 *  calm middle of the hands. A fixed number of steps from one start, so that it changes as smoothly as the hands do. */
function trunk(F: Frame, joints: V[], wrists: Record<Side, V>, hands: V[], long: number, calm: V, stoop: number, sway: number, fore: number, limits: [number, number]): Stand {
  const most = long * 0.95 + 0.045, least = long * 0.56, over = (e: number): number => (e > 0.03 ? e : e < -0.03 ? 0 : ((e + 0.03) ** 2) / 0.12), beyond = (x: number, m: number): number => Math.max(0, Math.abs(x) - m);
  const rest = (v: Stand): number[] => {
    const f = moved(F, joints, v), l = len(sub(f.s.L, wrists.L)), r = len(sub(f.s.R, wrists.R));
    return [6 * over(l - most), 6 * over(r - most), 5 * over(least - l), 5 * over(least - r), ...hands.map((h) => 4 * over(0.32 - len(sub(f.head, h)))), 0.25 * (v[0] - stoop), 0.2 * (v[1] - calm[0] * 0.7), 0.9 * v[2], 1.5 * Math.max(0, v[0] - limits[1]), 1.5 * Math.min(0, v[0] - limits[0]), 1.5 * beyond(v[1], 0.5), 1.5 * beyond(v[2], 0.25), 1.1 * (v[3] - sway), 1.6 * (v[4] - fore), 6 * beyond(v[3], 0.07), 6 * beyond(v[4] - fore, 0.05)];
  };
  const v: Stand = [stoop, 0, 0, sway, fore, fore * KNEES]; for (let n = 0; n < 9; n++) {
    const r = rest(v), J = v.slice(0, 5).map((_, i) => { const w = [...v]; w[i] += 1e-3; return rest(w).map((x, q) => (x - r[q]) / 1e-3); }), d = hinge(5, (i, j) => J[i].reduce((z, q, m) => z + q * J[j][m], 0) + (i === j ? 2e-3 : 0), J.map((x) => x.reduce((z, q, m) => z + q * r[m], 0)));
    for (let i = 0; i < 5; i++) { const most = i < 3 ? 0.35 : 0.05; v[i] -= Math.max(-most, Math.min(most, d[i])); }
  }
  return v;
}

/** One arm: how far the hand is rolled within its grip and how far the elbow is swung about the line from shoulder to wrist. */
interface Way { f: V; n: V; w: V; roll: number; elbow: V }
const soft = (x: number): number => (x > 0 ? x * x : 0);
/** `bones`: length of upper arm and forearm. Every pair of roll and swing is weighed and the soft best taken, so that nothing flips from one picture to the next. */
function way(F: Frame, s: Side, a: Aim, off: V, bones: [number, number]): Way {
  const S = F.s[s], sg = s === "L" ? 1 : -1, [la, lb] = bones, f0 = a.f, n0 = unit(add(a.n, a.f, -dot(a.n, a.f))), ex = sub(F.e[0], F.o), ez = sub(F.e[2], F.o), hang = unit(add(add(mul(ex, sg * 0.62), [0, 1, 0], -0.6), ez, -0.4));
  const at = (r: number): { f: V; n: V; w: V } => { const R = about(a.turn, r), f = r ? mv(R, f0) : f0, n = r ? mv(R, n0) : n0; return { f, n, w: palmFor(s, off, a.p, f, n) }; };
  const ring = (w: V): ((q: number) => V) => { const sw = sub(w, S), d = Math.max(Math.abs(la - lb) + 0.01, Math.min((la + lb) * 0.998, len(sw))), n = unit(sw), x = (d * d + la * la - lb * lb) / (2 * d), y = Math.sqrt(Math.max(0, la * la - x * x)), u = unit(add(hang, n, -dot(hang, n))), v = cross(n, u), c = add(S, n, x); return (q) => add(add(c, u, y * Math.cos(q)), v, y * Math.sin(q)); };
  const cost = (g: { f: V; w: V }, E: V, r: number, q: number): number => {
    const fore = unit(sub(g.w, E)), bend = Math.acos(Math.max(-1, Math.min(1, dot(fore, g.f)))), e = inChest(F, E), m = inChest(F, mix(S, E, 0.65)), h = inChest(F, mix(E, g.w, 0.5)), half = mix(E, g.w, 0.4);
    const lying = (p: V): number => soft((a.low + 0.05 - p[1]) / 0.03) * Math.max(0, Math.min(1, (p[2] - 0.12) / 0.1));
    return soft((bend - 0.45) / 0.3) + (r / 1.1) ** 2 + 0.35 * q * q + soft((ARM + 0.015 - outside(e)) / 0.018) + soft((ARM + 0.018 - outside(m)) / 0.018) + soft((ARM + 0.015 - outside(h)) / 0.018) + soft((E[1] - S[1] + 0.09) / 0.065) + soft((0.02 - sg * e[0] + 0.1) / 0.05) + soft((0.19 - len(sub(half, F.head))) / 0.03) + lying(E) + lying(half) + lying(add(mix(E, g.w, 0.8), [0, 1, 0], 0.02));
  };
  let sum = 1e-300, R = 0, Q = 0; const rolls = a.free > 0.02 ? 6 : 0, all: [number, number, number][] = []; let low = Infinity;
  for (let i = -rolls; i <= rolls; i++) { const r = rolls ? (a.free * i) / rolls : 0, g = at(r), E = ring(g.w); for (let q = -1.8; q <= 1.81; q += 0.2) { const c = cost(g, E(q), r, q); all.push([c, r, q]); low = Math.min(low, c); } }
  for (const [c, r, q] of all) { const k = Math.exp(-(c - low) * 1.6); sum += k; R += k * r; Q += k * q; }
  const g = at(R / sum); return { ...g, roll: R / sum, elbow: ring(g.w)(Q / sum) };
}
/** Turns the whole arm about its shoulder so that the wrist lies on its line and the elbow on its side; `reach` then does the length. The elbow stays a hinge. */
function swing(D: Float32Array, rows: number, body: string, s: Side, w: V, elbow: V): void {
  const B = ARM_BONES[s], A = ARMS[body][s], S = at(D, rows + B.upper * 12, A.shoulder), E = at(D, rows + B.upper * 12, A.elbow), W = at(D, rows + B.hand * 12, A.wrist);
  const axes = (e: V, h: V): V[] => { const n = unit(sub(h, S)), d = sub(e, S), p = unit(add(d, n, -dot(d, n))); return [n, p, cross(n, p)]; }, a = axes(E, W), b = axes(elbow, w), R: M = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.push(b[0][i] * a[0][j] + b[1][i] * a[1][j] + b[2][i] * a[2][j]); rotate(D, rows, under(B.upper), R, S);
}
/** The upper arm is one bone: turned far about its own length it wrings the sleeve at the shoulder. What goes beyond EASY (rad, against the rest pose) is mostly left to the elbow, where the turn shows less. */
const EASY = 0.8, LEFT = 0.35;
function unwring(D: Float32Array, rows: number, body: string, s: Side): void {
  const B = ARM_BONES[s], A = ARMS[body][s], dir = (b: number, v: V): V => sub(at(D, rows + b * 12, v), at(D, rows + b * 12, [0, 0, 0])), S = at(D, rows + B.upper * 12, A.shoulder);
  const a0 = unit(sub([...A.elbow] as V, [...A.shoulder] as V)), side = unit(cross(a0, [0, 1, 0])), a1 = unit(dir(B.upper, a0)), was = unit(dir(4, a0)), ax = cross(was, a1), l = len(ax), from = dir(4, side), r = l > 1e-6 ? mv(about(mul(ax, 1 / l), Math.atan2(l, dot(was, a1))), from) : from, now = dir(B.upper, side), t = Math.atan2(dot(cross(r, now), a1), dot(r, now)), more = Math.abs(t) - EASY;
  if (more > 0) rotate(D, rows, [B.upper], about(a1, -Math.sign(t) * more * (1 - LEFT)), S);
}
/** The hip goes down and the sole stays: thigh and shank are turned at hip and knee, the knee goes further ahead. */
function kneel(D: Float32Array, row: (b: number) => number, J: readonly (readonly number[])[], hip: number, knee: number, ankle: number, drop: number): void {
  const H = at(D, row(hip), J[hip]), K = at(D, row(knee), J[knee]), A = at(D, row(ankle), J[ankle]), a = len(sub(K, H)), b = len(sub(A, K)), leg = under(hip), h = add(H, [0, 1, 0], -drop), n0 = sub(A, h), d = Math.min(len(n0), a + b - 1e-4), n = unit(n0), x = (d * d + a * a - b * b) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), k0 = sub(add(K, [0, 0, 1], 0.02), h), k = add(add(h, n, x), unit(add(k0, n, -dot(k0, n))), y);
  const turn = (l: number[], from: V, to: V, c: V): void => { const u = unit(from), w = unit(to), e = cross(u, w), s = len(e); if (s > 1e-6) rotate(D, 0, l.map((q) => row(q) / 12), about(mul(e, 1 / s), Math.atan2(s, dot(u, w))), c); };
  const foot = under(ankle), sole = foot.map((q) => D.slice(row(q), row(q) + 12));
  for (const q of leg) D[row(q) + 7] -= drop; turn(leg, sub(K, H), sub(k, h), h); const K1 = at(D, row(knee), J[knee]), A1 = at(D, row(ankle), J[ankle]); turn(under(knee), sub(A1, K1), sub(A, K1), K1);
  foot.forEach((q, i) => D.set(sole[i], row(q)));
}
/** What the clip gives before the trunk is bent: read once, for posture() and work(). */
function base(D: Float32Array, rows: number, body: string, aims: Record<Side, Aim>, stoop: number, limits: [number, number]) {
  const J = JOINTS[body], A = ARMS[body].L, bones: [number, number] = [len(sub([...A.elbow] as V, [...A.shoulder] as V)), len(sub([...A.wrist] as V, [...A.elbow] as V))], { back, wait, leg, hip } = aims.L; if (Number.isFinite(back)) { stoop = back; limits = [Math.min(limits[0], back - 0.45), limits[1]]; }
  const row = (b: number): number => rows + b * 12, holds = { L: bends(body, "L", aims.L), R: bends(body, "R", aims.R) }, off = { L: sub(holds.L.at, wristAt(body, "L")), R: sub(holds.R.at, wristAt(body, "R")) };
  const eye: V = [J[7][0], J[7][1] + 0.08, J[7][2] + 0.05], frame = (): Frame => ({ s: { L: at(D, row(ARM_BONES.L.upper), ARMS[body].L.shoulder), R: at(D, row(ARM_BONES.R.upper), ARMS[body].R.shoulder) }, head: at(D, row(7), eye), o: at(D, row(4), [0, 0, 0]), e: [at(D, row(4), [1, 0, 0]), at(D, row(4), [0, 1, 0]), at(D, row(4), [0, 0, 1])] });
  const hips = mix([...at(D, row(13), J[13])] as V, at(D, row(37), J[37]), 0.5), joints = [hips, ...[1, 2, 3, 4].map((i) => at(D, row(i), J[i]))];
  return { J, bones, long: bones[0] + bones[1], stoop, limits, wait, row, holds, off, frame, hips, joints, sway: (0.01 + 0.05 * wait) * leg + hip };
}
/** How the trunk would stand for these hands alone. `calm`: the middle of both hands over the last and next half second, which the back follows. `stoop` and `limits` hold where the aims do not say how he stands. */
export function posture(D: Float32Array, rows: number, body: string, aims: Record<Side, Aim>, calm: V, stoop0: number, limits0: [number, number]): Stand {
  const { bones, long, stoop, limits, wait, off, frame, joints, sway } = base(D, rows, body, aims, stoop0, limits0), F = frame(), hands = [aims.L.p, aims.R.p];
  // where the wrists are depends on how the hands lie in their grips, that on the shoulders, and those on the wrists: three rounds
  let v: Stand = [stoop, 0, 0, sway, aims.L.fore, aims.L.fore * KNEES]; for (let n = 0; n < 3; n++) { const G = n ? moved(F, joints, v) : null, w = {} as Record<Side, V>; for (const s of ["L", "R"] as const) w[s] = G ? way(G, s, aims[s], off[s], bones).w : palmFor(s, off[s], aims[s].p, aims[s].f, unit(add(aims[s].n, aims[s].f, -dot(aims[s].n, aims[s].f)))); v = trunk(F, joints, w, hands, long, mix(calm, [aims.L.look[0] === 0 ? 0 : (0.4 * Math.atan2(aims.L.look[0], Math.max(0.1, aims.L.look[2]))) / 0.7, 0, 0], wait), stoop, sway, aims.L.fore, limits); }
  return v;
}
/** Bends a man to his hands. `stand`: his trunk now, from posture(), but evened out over a third of a second (crew.ts): a back is heavy and sets out before the hand does. All in the man's own axes, heading 0. */
export function work(D: Float32Array, rows: number, body: string, aims: Record<Side, Aim>, calm: V, stand: Stand): Solved {
  const sides = ["L", "R"] as const, { J, bones, long, wait, row, holds, off, frame, hips } = base(D, rows, body, aims, 0, [0, 0]), { look: there, leg, roll } = aims.L, v = [...stand];
  const pitch = v[0]; v[2] += roll - 0.055 * wait * leg;   // over the leg that bears him, the trunk leans back to the other side
  // hips to the side and ahead: the legs lean from their soles, all above goes along
  for (const [s, hip] of [["L", 13], ["R", 37]] as const) { const [x, y, z] = aims.L.feet[s]; if (x || y || z) for (const b of under(hip)) for (let e = row(b); e < row(b) + 4; e++) { const one = e === row(b) + 3 ? 1 : 0, h = one - D[e + 4] / hips[1]; D[e] += x * h; D[e + 4] += y * h; D[e + 8] += z * h; } }   // a step: the sole goes, the hip stays
  for (const b of LEGS) for (let e = row(b); e < row(b) + 4; e++) { D[e] += (v[3] / hips[1]) * D[e + 4]; D[e + 8] += (v[4] / hips[1]) * D[e + 4]; } const drop = v[5] ?? 0; for (const b of HIPS) { D[row(b) + 3] += v[3]; D[row(b) + 7] -= drop; D[row(b) + 11] += v[4]; } if (drop > 1e-4) for (const [hip, knee, ankle] of [[13, 14, 15], [37, 38, 39]]) kneel(D, row, J, hip, knee, ankle, drop);
  TRUNK.forEach((l, i) => rotate(D, rows, l, turnOf(v, i), i ? at(D, row(i), J[i]) : add(hips, [v[3], -drop, v[4]])));
  // he looks at his hands, and along the line while he waits
  const goal = mix(calm, there, wait), much = GAZE + 0.35 * wait;
  for (let i = 0; i < 3; i++) { const r = row(7), eyes = at(D, r, [J[7][0], J[7][1] + 0.08, J[7][2] + 0.09]), look = unit([D[r + 2], D[r + 6], D[r + 10]]), want = unit(sub(goal, eyes)), to = unit(mix(look, want, much)), ax = cross(look, to), l = len(ax); if (l < 1e-4) break; const ang = Math.min(0.5, Math.atan2(l, dot(look, to)) * [0.33, 0.5, 1][i]); rotate(D, rows, NECK[i], about(mul(ax, 1 / l), ang), at(D, row(5 + i), J[5 + i])); }
  const out = { pitch } as Solved, G = frame();
  for (const s of sides) {
    const first = way(G, s, aims[s], off[s], bones), sh = G.s[s], far = len(sub(first.w, sh)), max = long * 0.95; let go = first;
    // shoulders go with a far hand
    if (far > max) { const by = mul(unit(sub(first.w, sh)), Math.min(0.07, far - max)), c = at(D, row(ARM_BONES[s].clav), J[ARM_BONES[s].clav]), was = sub(sh, c), now = sub(add(sh, by), c), x = cross(was, now), l = len(x); if (l > 1e-6) rotate(D, rows, under(ARM_BONES[s].clav), about(mul(x, 1 / l), Math.asin(Math.min(1, l / len(was) / len(now)))), c); go = way({ ...G, s: { ...G.s, [s]: at(D, row(ARM_BONES[s].upper), ARMS[body][s].shoulder) } }, s, aims[s], off[s], bones); }
    swing(D, rows, body, s, go.w, go.elbow);
    const d = reach(D, rows, body, s, { p: palmFor(s, holds[s].at, aims[s].p, go.f, go.n), out: go.n, fingers: go.f, w: 1 }); unwring(D, rows, body, s); bendFingers(D, rows, body, s, holds[s].b); out[s] = { ...d, tcp: at(D, row(ARM_BONES[s].hand), restPoint(body, s, holds[s].at)), f: go.f, n: go.n, roll: go.roll };
  }
  return out;
}
/** Hands of a man whose posture lies between two solved ones: each is put back on its work of this very moment, so that a handle and its fist never part (D439). `turn`: how far his rows are turned about the vertical (rad). */
export function grasp(D: Float32Array, rows: number, body: string, aims: Record<Side, Aim>, roll: Record<Side, number>, turn: number): Solved {
  const out = { pitch: 0 } as Solved, R = turn ? about([0, 1, 0], turn) : null, w = (v: V): V => (R ? mv(R, v) : v);
  for (const s of ["L", "R"] as const) {
    const a = aims[s], h = bends(body, s, a), n0 = unit(add(a.n, a.f, -dot(a.n, a.f))), M = roll[s] ? about(a.turn, roll[s]) : null, f = M ? mv(M, a.f) : a.f, n = M ? mv(M, n0) : n0;
    const goal = { p: w(palmFor(s, h.at, a.p, f, n)), out: w(n), fingers: w(f), w: 1 }, B = ARM_BONES[s], tip = (): V => at(D, rows + B.hand * 12, restPoint(body, s, h.at)); let d = reach(D, rows, body, s, goal);
    // his back lags behind and the arm is too short: the shoulder goes with the hand, as in work()
    for (let i = 0; i < 3; i++) { const off = sub(w(a.p), tip()), l = len(off); if (l < 0.003) break; const c = at(D, rows + B.clav * 12, JOINTS[body][B.clav]), was = sub(at(D, rows + B.upper * 12, ARMS[body][s].shoulder), c), now = add(was, off, Math.min(1.2, 0.06 / l)), x = cross(was, now), q = len(x); if (q > 1e-6) rotate(D, rows, under(B.clav), about(mul(x, 1 / q), Math.min(0.35, Math.asin(Math.min(1, q / len(was) / len(now))))), c); d = reach(D, rows, body, s, goal); }
    bendFingers(D, rows, body, s, h.b); const p = at(D, rows + ARM_BONES[s].hand * 12, restPoint(body, s, h.at)), c = Math.cos(turn), q = Math.sin(turn);
    out[s] = { ...d, tcp: [c * p[0] - q * p[2], p[1], q * p[0] + c * p[2]], f, n, roll: roll[s] };
  }
  return out;
}
/** Turns a man's rows about the vertical through his place. */
export function heading(D: Float32Array, rows: number, bones: number, a: number): void { rotate(D, rows, Array.from({ length: bones }, (_, i) => i), about([0, 1, 0], a), [0, 0, 0]); }
