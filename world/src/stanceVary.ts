/**
 * Crowd r22 (QA round 12, the critic's first finding: "every man in a row takes the same stance": W02 the same crouch,
 * R001 the same lean, R003 the same crossed braces; men through men at R108 and W04). A per-man variation of the
 * clip's pose on the near (skeletal) men, drawn deterministically from the worker id, applied after the clip is
 * sampled and before skinning. View only: the simulation, the clip, its timing and its work point are untouched.
 *
 * What varies (character frame: L his left, U up, F forward; all amplitudes are estimates, a visual rule with no
 * source, kept small so the posture stays the clip's):
 *  1. Trunk: a turn of the spine1 subtree about the spine1 joint: flex +-4 deg, side bend +-3 deg, twist +-5 deg.
 *  2. Arms: both hands stay where the clip puts them (orientation exactly; position exactly whenever the clip's
 *     wrist is within 0.9995 of the arm's length from the moved shoulder, which the trunk scaling below ensures): after the trunk turn each arm is re-solved by two-bone IK from the moved shoulder to the
 *     clip's wrist, its elbow swung about the shoulder-wrist axis by a per-man tuck of 5 to 14 deg toward his own
 *     midline (elbows in: at the 21 to 27 in pitch the elbows are what reaches into the neighbour, D113). When a
 *     wrist is out of reach of the moved shoulder the trunk turn is scaled down until both are in reach.
 *  3. Head: the neck subtree turned about the neck joint: yaw +-8 deg, nod +-4 deg, tilt +-4 deg. Crowd r23 (D124
 *     ruling 3, the leading man at R001 looked out at the camera): when his hands are at a work point (their mid point
 *     at least GAZE.minWork m from the head, level), the yaw is clamped so that his level gaze ends within GAZE.maxOff
 *     deg of the level direction from the neck joint (the turn's pivot) to that point; the yaw can only turn him toward the work, never more than GAZE.maxOff away
 *     from it; when his hands are not at a work point (waiting), the yaw is held within GAZE.maxOff of the clip's
 *     own gaze. Gaze: the head bone's forward axis (headF: glTF bone-local +Y, measured on b1 to b5 within 2 deg).
 *  4. Feet: toe-out -2 to 3 deg per foot (the leg turned about the vertical through its hip), then each foot moved
 *     level by two-bone leg IK: stance width -2 to +0.5 cm per foot (both in, rarely out), stagger +-4 cm (one forward,
 *     the other back); each foot keeps the clip's orientation plus its toe-out, and its height.
 *  0. Crowd r23 (D124 ruling 3, "the crouch repeated" at W02): before 1, the pelvis (hips subtree) moves per man:
 *     down by PELVIS.dropLo..dropHi m (knees bent more or less: hip height differs), sideways toward one leg by
 *     PELVIS.shiftLo..shiftHi m and rolled by PELVIS.rollLo..rollHi deg so the hip over that leg rises (weight on one leg,
 *     the other knee looser); the spine counter-rolls by PELVIS.counter of it so the shoulders stay near level. The
 *     feet are then put back by the leg IK of 4 (flat, the clip's orientation and height), the hands by the arm IK of 2;
 *     the whole move and the trunk turn are scaled down together until both wrists and both feet are in reach.
 *     Widths and stagger of 4 widened in r23 (width -2..+3 cm per foot, stagger +-8 cm). Estimates (no source), the
 *     ranges checked on the man-against-man measure (D113) and on check_men_work --varied.
 *  5. Crowd r32 (QA round 17, R001 and R108: "all men at the same forward lean, shoulder to shoulder"): three more
 *     per-man terms, appended (no earlier pick changes), all estimates with the reasoning in STANCE_VARY:
 *     a. lean: an extra forward (or back) flex of the whole trunk at the lower spine joint (spine), LEAN.lo..hi deg,
 *        on top of step 1's flex at spine1 (so the row's trunks differ by up to about 20 deg, not 8);
 *     b. shoulders: each clavicle subtree raised or dropped about the forward axis through its joint, by a common
 *        SHOULDER.common term (hunched to dropped) plus +-SHOULDER.diff of his own per side (one shoulder higher);
 *     c. weight shift in time: the pelvis roll of step 0 swings by +-SWAY.amp deg on a slow sine of SWAY.period s
 *        with his own phase (the time is the simulated time, so a paused frame is deterministic); the spine counter-
 *        rolls by PELVIS.counter of it, the feet go back by step 4.
 *     a and b ride in step 0/1's move (scaled down with it until both wrists and feet are in reach); the arms are then
 *     re-solved by step 2, so the hands keep the clip's transforms. The head's nod and tilt ranges widened (step 3).
 *  The ranges of 4 and the tuck of 2 were set on the man-against-man measure (check_workers.py --crowding with
 *  HP_R22_STANCE=1, D113): a toe-out of 2 to 9 deg alone took it from 14.2 to 25.7 %, the boots reaching into the
 *  neighbour at the 21 to 27 in pitch; the elbow tuck alone took it to 11.9 %.
 * Not for walking or carrying (the clip's feet and hands move on their own) and not in the far crowd (VAT rows are
 * shared by every instance; the root-level STANCE_YAW_DEG turn of crowd.ts still applies to both).
 *
 * The same rule in Python (world/blender/char_stance.py) feeds the man-against-man measure of check_workers.py
 * (HP_R22_STANCE=1), so the overlap figure is measured on the poses the runtime draws.
 */
import * as THREE from "three/webgpu";

export const STANCE_VARY = {
  spine: { flex: 4, side: 3, twist: 5 },
  // crowd r32: nod 4 -> 7, tilt 4 -> 6 deg (estimate: men bent over the same bench hold the head anywhere from looking
  // down the line to chin on chest; the plates' heads are not measurable, D163, so the range is a visual rule)
  head: { yaw: 8, nod: 7, tilt: 6 },
  legs: { widthLo: -0.02, widthHi: 0.005, toeMin: -2, toeMax: 3, stagger: 0.06 },
  tuck: { min: 5, max: 14 },
  reach: 0.995,
  // crowd r23: the pelvis move (step 0) and the gaze rule (step 3). Pelvis raise only (drop -0.04 .. 0 m: the
  // knees straighten; a drop splayed them into the neighbour, man-against-man overlap 11.1 -> 22.4 % with drop
  // -0.03 .. 0.06, side shift 0.005 .. 0.035, width to 0.03, stagger 0.08), no side shift, roll 1 .. 3 deg; width
  // as r22, stagger 0.06 (fore-aft). Measured with world/blender/check_workers.py --crowding, HP_R22_STANCE=1.
  pelvis: { dropLo: -0.04, dropHi: 0, shiftLo: 0, shiftHi: 0, rollLo: 1, rollHi: 3, counter: 0.8 },
  gaze: { maxOff: 3, minWork: 0.12 },
  // crowd r32 (estimates; no source measures posture at these benches; D163 found lean not measurable on the plates):
  //  lean: extra trunk flex at the lower spine, -4 (more upright) to +8 deg (more stooped). Men of different stature at
  //    one bench height (27 to 35 in) reach the same work point with trunks differing by roughly 10 to 20 deg: a short
  //    man stands nearly upright, a tall one stoops (the bench is fixed, the man is not). Skewed forward because the
  //    clip already has the work posture and a stoop is commoner than leaning back from the work.
  //  shoulder: clavicle elevation, common -4 (dropped, relaxed) to +6 deg (hunched, shoulders up at fine work), plus
  //    +-3 deg per side: about +-1 to 2 cm at the shoulder joint, the size of habitual asymmetry seen on any row of men.
  //  sway: weight shift while standing at work, +-0.6 to 1.6 deg of pelvis roll, a period of 7 to 15 s: a man shifts
  //    his weight from foot to foot every several seconds; small so the work point never moves (arm IK) and the feet
  //    stay planted (leg IK).
  lean: { lo: -4, hi: 8 },
  shoulder: { commonLo: -4, commonHi: 6, diff: 3 },
  sway: { ampLo: 0.6, ampHi: 1.6, periodLo: 7, periodHi: 15 },
} as const;

function fnv1a32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i) & 0xff;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
function fmix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}
/** u in [0, 1) for (id, k): fmix32(fnv1a32(id) ^ (0x9e3779b9 * (k + 1))) / 2^32 (ASCII ids). */
export function stanceU(id: string, k: number): number {
  return fmix32((fnv1a32(id) ^ Math.imul(0x9e3779b9, k + 1)) >>> 0) / 4294967296;
}
const sym = (id: string, k: number, a: number) => (2 * stanceU(id, k) - 1) * a;
const rng = (id: string, k: number, lo: number, hi: number) => lo + (hi - lo) * stanceU(id, k);

export interface StanceParams {
  spine: [number, number, number]; head: [number, number, number]; width: number; toe: [number, number]; stagger: number; tuck: [number, number]; pelvis: { drop: number; shift: number; roll: number };
  /** crowd r32: trunk lean at the lower spine (deg, + forward); clavicle elevation L, R (deg, + up); weight-shift sway (deg amplitude, s period, rad phase). Absent: none. */
  lean?: number; shoulder?: [number, number]; sway?: { amp: number; period: number; phase: number };
}
/** Degrees: spine [flex, side, twist], head [yaw, nod, tilt], toe [L, R], tuck [L, R], pelvis.roll; metres: width,
 * stagger, pelvis.drop (down), pelvis.shift (toward his left when > 0; the roll has the same sign: that hip up). */
export function stanceParams(id: string): StanceParams {
  const V = STANCE_VARY;
  return {
    spine: [sym(id, 0, V.spine.flex), sym(id, 1, V.spine.side), sym(id, 2, V.spine.twist)],
    head: [sym(id, 3, V.head.yaw), sym(id, 4, V.head.nod), sym(id, 5, V.head.tilt)],
    width: rng(id, 6, V.legs.widthLo, V.legs.widthHi),
    toe: [rng(id, 7, V.legs.toeMin, V.legs.toeMax), rng(id, 8, V.legs.toeMin, V.legs.toeMax)],
    stagger: sym(id, 9, V.legs.stagger),
    tuck: [rng(id, 10, V.tuck.min, V.tuck.max), rng(id, 11, V.tuck.min, V.tuck.max)],
    // crowd r23 (appended keys: no earlier pick changes)
    pelvis: (() => {
      const side = stanceU(id, 13) < 0.5 ? 1 : -1;
      return { drop: rng(id, 12, V.pelvis.dropLo, V.pelvis.dropHi), shift: side * rng(id, 14, V.pelvis.shiftLo, V.pelvis.shiftHi), roll: side * rng(id, 15, V.pelvis.rollLo, V.pelvis.rollHi) };
    })(),
    // crowd r32 (appended keys 16..21)
    lean: rng(id, 16, V.lean.lo, V.lean.hi),
    shoulder: (() => {
      const c = rng(id, 17, V.shoulder.commonLo, V.shoulder.commonHi);
      return [c + sym(id, 18, V.shoulder.diff), c + sym(id, 19, V.shoulder.diff)] as [number, number];
    })(),
    sway: { amp: rng(id, 20, V.sway.ampLo, V.sway.ampHi), period: rng(id, 21, V.sway.periodLo, V.sway.periodHi), phase: 2 * Math.PI * stanceU(id, 22) },
  };
}

export const STANCE_PARENT: Record<string, string | null> = { root: null, hips: "root", spine: "hips", spine1: "spine", chest: "spine1", neck: "chest", head: "neck", prop: "root" };
for (const s of ["L", "R"]) {
  Object.assign(STANCE_PARENT, {
    [`clavicle_${s}`]: "chest", [`upperarm_${s}`]: `clavicle_${s}`, [`forearm_${s}`]: `upperarm_${s}`, [`hand_${s}`]: `forearm_${s}`,
    [`fingers_${s}`]: `hand_${s}`, [`fingers2_${s}`]: `fingers_${s}`, [`thumb_${s}`]: `hand_${s}`,
    [`thigh_${s}`]: "hips", [`shin_${s}`]: `thigh_${s}`, [`foot_${s}`]: `shin_${s}`, [`toe_${s}`]: `foot_${s}`,
  });
}
const CHILDREN: Record<string, string[]> = {};
for (const [c, p] of Object.entries(STANCE_PARENT)) if (p) (CHILDREN[p] ??= []).push(c);
function subtree(b: string): string[] {
  const out = [b];
  for (let i = 0; i < out.length; i++) out.push(...(CHILDREN[out[i]] ?? []));
  return out;
}
const SUB: Record<string, string[]> = {};
const sub = (b: string) => (SUB[b] ??= subtree(b));

/** Model-space bone matrices (joint at the translation), by bone name. */
export type Pose = Record<string, THREE.Matrix4>;
/** headF: the head bone's forward axis in its own frame (crowd r23 gaze rule; absent: no gaze rule). */
export interface Axes { L: THREE.Vector3; U: THREE.Vector3; F: THREE.Vector3; headF?: THREE.Vector3 }
/** glTF model space of the worker assets: +X his left, +Y up, +Z forward; the head bone's forward is its local +Y
 * (crowd r23: measured on the rest pose of b1 to b5, within 2 deg of it). */
export const GLTF_AXES: Axes = { L: new THREE.Vector3(1, 0, 0), U: new THREE.Vector3(0, 1, 0), F: new THREE.Vector3(0, 0, 1), headF: new THREE.Vector3(0, 1, 0) };

const D2R = Math.PI / 180;
const _t = new THREE.Matrix4(), _r = new THREE.Matrix4(), _ti = new THREE.Matrix4(), _m = new THREE.Matrix4();
const at = (P: Pose, b: string) => new THREE.Vector3().setFromMatrixPosition(P[b]);
/** Turns bone b's subtree by rotation matrix R (model space) about point p. */
function turn(P: Pose, b: string, R: THREE.Matrix4, p: THREE.Vector3): void {
  _t.makeTranslation(p.x, p.y, p.z);
  _ti.makeTranslation(-p.x, -p.y, -p.z);
  _m.multiplyMatrices(_t, R).multiply(_ti);
  for (const n of sub(b)) if (P[n]) P[n].premultiply(_m);
}
function rot(axis: THREE.Vector3, deg: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationAxis(axis, deg * D2R);
}
/** R = Rot(a1, d1) Rot(a2, d2) Rot(a3, d3). */
function rot3(a1: THREE.Vector3, d1: number, a2: THREE.Vector3, d2: number, a3: THREE.Vector3, d3: number): THREE.Matrix4 {
  return rot(a1, d1).multiply(rot(a2, d2)).multiply(rot(a3, d3));
}
function aimTurn(P: Pose, b: string, pivot: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3): void {
  const q = new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  turn(P, b, _r.makeRotationFromQuaternion(q).clone(), pivot);
}
/** Sets bone b's subtree so that b's rotation equals target's rotation (about b's own joint). */
function restoreRot(P: Pose, b: string, target: THREE.Matrix4): void {
  const cur = new THREE.Matrix4().extractRotation(P[b]);
  const want = new THREE.Matrix4().extractRotation(target);
  turn(P, b, want.multiply(cur.transpose()), at(P, b));
}

/**
 * Applies the man's variation to a sampled pose in place. Returns the trunk scale actually used (1 = full; less when a
 * wrist would be out of reach). The hands' joints keep their position and rotation exactly.
 */
/** Step 0 and 1 at scale k: the pelvis move (drop, shift, roll and the spine's counter-roll), then the trunk turn. */
/** crowd r32: the weight-shift roll (deg) at time tS (s). */
export function swayRoll(sp: StanceParams, tS: number): number {
  const s = sp.sway;
  return s ? s.amp * Math.sin((2 * Math.PI * tS) / s.period + s.phase) : 0;
}
function moveBody(P: Pose, sp: StanceParams, ax: Axes, k: number, tS: number): void {
  const { L, U, F } = ax;
  const pv = sp.pelvis;
  if (pv) {
    const roll = pv.roll + swayRoll(sp, tS);
    const d = U.clone().multiplyScalar(-pv.drop * k).addScaledVector(L, pv.shift * k);
    _m.makeTranslation(d.x, d.y, d.z);
    for (const n of sub("hips")) if (P[n]) P[n].premultiply(_m);
    turn(P, "hips", rot(F, roll * k), at(P, "hips"));
    turn(P, "spine", rot(F, -roll * k * STANCE_VARY.pelvis.counter), at(P, "spine"));
  }
  // crowd r32: the trunk lean at the lower spine, then the clavicles (hunched or dropped, one higher)
  if (sp.lean) turn(P, "spine", rot(L, sp.lean * k), at(P, "spine"));
  turn(P, "spine1", rot3(U, sp.spine[2] * k, L, sp.spine[0] * k, F, sp.spine[1] * k), at(P, "spine1"));
  if (sp.shoulder) for (const [i, s] of (["L", "R"] as const).entries()) {
    const c = `clavicle_${s}`;
    if (P[c]) turn(P, c, rot(F, (s === "L" ? 1 : -1) * sp.shoulder[i] * k), at(P, c));
  }
}

export function applyStance(P: Pose, sp: StanceParams, ax: Axes = GLTF_AXES, tS = 0): number {
  const { L, U, F } = ax;
  const hands = ["L", "R"].map((s) => ({ s, sign: s === "L" ? 1 : -1, W: at(P, `hand_${s}`), M: P[`hand_${s}`].clone(), a: at(P, `upperarm_${s}`).distanceTo(at(P, `forearm_${s}`)), b: at(P, `forearm_${s}`).distanceTo(at(P, `hand_${s}`)) }));
  // the clip's feet (crowd r23: the pelvis move takes them along; step 4 puts them back)
  const feet = ["L", "R"].map((s) => ({ A: at(P, `foot_${s}`), M: P[`foot_${s}`].clone(), a: at(P, `thigh_${s}`).distanceTo(at(P, `shin_${s}`)), b: at(P, `shin_${s}`).distanceTo(at(P, `foot_${s}`)) }));
  // 0 and 1. pelvis and trunk, scaled down together until both wrists are in reach of the moved shoulders and both
  // clip feet in reach of the moved hips
  let k = 1;
  for (let it = 0; it < 6; it++) {
    const Q: Pose = {};
    for (const n of Object.keys(P)) Q[n] = P[n].clone();
    moveBody(Q, sp, ax, k, tS);
    const ok = hands.every((h) => at(Q, `upperarm_${h.s}`).distanceTo(h.W) <= STANCE_VARY.reach * (h.a + h.b)) &&
      feet.every((f, i) => at(Q, `thigh_${i ? "R" : "L"}`).distanceTo(f.A) <= STANCE_VARY.reach * (f.a + f.b));
    if (ok) break;
    k = it === 4 ? 0 : k * 0.5;
  }
  if (k > 0) moveBody(P, sp, ax, k, tS);
  // 2. arms: two-bone IK to the clip's wrist, elbow swung toward his midline by the tuck
  const mid = at(P, "chest");
  for (const h of hands) {
    const S = at(P, `upperarm_${h.s}`);
    const E0 = at(P, `forearm_${h.s}`);
    const axis = h.W.clone().sub(S);
    const d = Math.min(Math.max(axis.length(), Math.abs(h.a - h.b) + 1e-4), (h.a + h.b) * 0.9995);
    axis.normalize();
    // the pole: the current elbow, swung about the shoulder-wrist axis by +-tuck; the side nearer his midline
    const tuck = sp.tuck[h.s === "L" ? 0 : 1];
    const lat = (p: THREE.Vector3) => Math.abs(p.clone().sub(mid).dot(L));
    const c1 = E0.clone().sub(S).applyAxisAngle(axis, tuck * D2R).add(S);
    const c2 = E0.clone().sub(S).applyAxisAngle(axis, -tuck * D2R).add(S);
    const pole = lat(c1) <= lat(c2) ? c1 : c2;
    const cosA = Math.max(-1, Math.min(1, (h.a * h.a + d * d - h.b * h.b) / (2 * h.a * d)));
    const perp = pole.clone().sub(S);
    perp.sub(axis.clone().multiplyScalar(perp.dot(axis)));
    if (perp.length() < 1e-6) continue;
    perp.normalize();
    const E = S.clone().addScaledVector(axis, h.a * cosA).addScaledVector(perp, h.a * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    aimTurn(P, `upperarm_${h.s}`, S, E0.clone().sub(S), E.clone().sub(S));
    const Wc = at(P, `hand_${h.s}`);
    aimTurn(P, `forearm_${h.s}`, E, Wc.sub(E), h.W.clone().sub(E));
    // the hand (and fingers) back to the clip's exact transform
    restoreRot(P, `hand_${h.s}`, h.M);
  }
  // 3. head: tilt and nod, then the yaw (outermost, as rot3(U, yaw, L, nod, F, tilt) before r23), clamped so that the
  // level gaze ends within GAZE.maxOff of the hands' work point when the hands are at one
  const neck = at(P, "neck");
  turn(P, "neck", rot(L, sp.head[1]).multiply(rot(F, sp.head[2])), neck);
  let yaw = sp.head[0];
  if (ax.headF) {
    const G = STANCE_VARY.gaze;
    const lev = (v: THREE.Vector3) => v.addScaledVector(U, -v.dot(U));
    const g = lev(ax.headF.clone().applyMatrix4(new THREE.Matrix4().extractRotation(P.head)));
    const w = lev(hands[0].W.clone().add(hands[1].W).multiplyScalar(0.5).sub(neck));
    if (g.length() > 1e-6 && w.length() >= G.minWork) {
      const tw = Math.atan2(g.clone().cross(w).dot(U), g.dot(w)) / D2R;
      yaw = Math.max(-STANCE_VARY.head.yaw, Math.min(STANCE_VARY.head.yaw, Math.max(tw - G.maxOff, Math.min(tw + G.maxOff, yaw))));
    } else yaw = Math.max(-G.maxOff, Math.min(G.maxOff, yaw)); // hands not at a work point (waiting): the clip's own gaze, +-maxOff
  }
  turn(P, "neck", rot(U, yaw), neck);
  // 4. legs: toe-out (the leg turned about the vertical through the hip: the foot keeps its height), then the foot
  // moved level by width (out or in) and stagger (forward or back) by two-bone IK from the hip, the knee kept on its
  // side; the foot turned back to the clip's orientation plus its toe-out. Offsets scaled down if out of the leg's reach.
  for (const s of ["L", "R"] as const) {
    const sg = s === "L" ? 1 : -1;
    const foot = feet[s === "L" ? 0 : 1].M;
    const toe = sp.toe[s === "L" ? 0 : 1] * sg;
    const H = at(P, `thigh_${s}`);
    turn(P, `thigh_${s}`, rot(U, toe), H);
    // crowd r23: the target is the clip's foot (before the pelvis move), not where the move took it
    const K0 = at(P, `shin_${s}`), A0 = feet[s === "L" ? 0 : 1].A.clone();
    const { a, b } = feet[s === "L" ? 0 : 1];
    const off = L.clone().multiplyScalar(sp.width * sg).addScaledVector(F, sp.stagger * sg);
    let T = A0.clone().add(off);
    for (let it = 0; it < 4 && T.distanceTo(H) > 0.999 * (a + b); it++) T = A0.clone().addScaledVector(off, 0.5 ** (it + 1));
    if (T.distanceTo(H) > 0.999 * (a + b)) T = A0.clone();
    const axis = T.clone().sub(H);
    const d = Math.min(Math.max(axis.length(), Math.abs(a - b) + 1e-4), (a + b) * 0.9995);
    axis.normalize();
    const perp = K0.clone().sub(H);
    perp.sub(axis.clone().multiplyScalar(perp.dot(axis)));
    if (perp.length() > 1e-6) {
      perp.normalize();
      const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
      const K = H.clone().addScaledVector(axis, a * cosA).addScaledVector(perp, a * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
      aimTurn(P, `thigh_${s}`, H, K0.clone().sub(H), K.clone().sub(H));
      const Ac = at(P, `foot_${s}`);
      aimTurn(P, `shin_${s}`, K, Ac.sub(K), T.clone().sub(K));
    }
    restoreRot(P, `foot_${s}`, rot(U, toe).multiply(new THREE.Matrix4().extractRotation(foot)));
  }
  return k;
}

/** Clips the variation is not applied to (their feet and hands move on their own). */
export const STANCE_SKIP = /^(walk|carry)\./;
