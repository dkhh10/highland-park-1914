// Who carries it? (D259) The guided walk at 30 pictures a second, with the parts as the cars module places them and the palms as the men module
// draws them. A part that moves must move with a hand on its surface, with the car, a truck or a sling, or roll on the floor under a hand.
// Everything within 15 m of the visitor counts, in his view or not. Limits (D259): palm within 3 cm of the part's surface, no movement without a carrier.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { ManPose, StageContext, StageFrame, Year } from "../../contract";
import { led, type Look } from "../../core/test/led";
import { Plant as Works } from "../../core/test/helpers";
import { OPENING } from "../../core/tour";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Crowd, LOD_K, type CrowdHeader } from "../../men/crowd";
import { createModule as createMen } from "../../men/index";
import { looksFor } from "../../men/looks";
import { ARMS, ARM_BONES } from "../../men/palm";
import { EYESIGHT } from "../../eyes";
import { HUB_Y, stand, standOn } from "../car";
import { CREWED, isCrewed } from "../../crew";
import { DROP, dropAt, handChain, hung, isHoisted } from "../../hoist";
import { BAR, WHEEL, holding } from "../../handling";
import { AXIS, HUB, KING, RATIO, steerOf } from "../../steer";
import { Show } from "../show";
import { B } from "../../core/plan";
import { Supply } from "../supply";
import { parts } from "./parts";

const STOP = new Error("until");
export const PALM = 0.03, FAR = 15;
/** From the middle of a palm to the tips of the fingers that turn a nut on: only for the picture on which the nut goes from his fingers (drawn by the men) to the wheel; listed apart. */
export const FINGER = 0.12;
/** In the lists of the guided walk the axles of 1913 count only where they are in view (lead, 23 December); off the walk they have a test of their own (beside). */
export const AXLE = /^(front|rear)_axle$/;
/** Movement (m in one frame) that counts as none: 1 cm/s at 30 pictures a second. */
const STILL = 0.01 / 30;
/** A running motor shakes its car by half a millimetre (show.ts), and its parts with it. */
const SHAKE = 0.0015;
/** A hand and the place it holds may part by this much in a second (m/s) before the part is not moving with the hand. */
const SLIP = 0.12;
/** Key of what a man or a group carries as one piece: h/frame/<car>/<n>. */
const mate = (key: string): string => (key.startsWith("h/") ? key.slice(0, key.lastIndexOf("/")) : /^\d+$/.test(key) ? key : "");
/** Pieces on a slide, and their quickest speed there (m/s): steel on wood or steel, 27 degrees, one hand's breadth of start (estimate). */
const SLIDES = /^chassis\.B\.stock\.(tanks|radiators|dashes)\//, GLIDE = 0.6;
/** What carries, and what belongs to a machine: they move by themselves. */
const MACHINE = new Set(["chain", "sprocket", "friction", "links", "dog", "saddle", "hoist", "hook", "sling", "truck", "truck_wheel", "truck_rack"]);
const CARRIER = new Set(["truck", "sling"]), BAR_AT = new THREE.Vector3(0, BAR.y, BAR.z);

export interface Event { /** At least 90 % of it was behind men or things as it appeared (D259 allows that; listed apart). */ behind?: true; /** A nut that a man had in his fingers until the last picture. */ fingers?: true; year: Year; part: string; key: string; from: number; to: number; frames: number; /** Fastest it moved (m/s). */ speed: number; /** Metres gone without a carrier. */ way: number; /** Nearest and median distance from a palm to the surface (m). */ near: number; mid: number; view: boolean; nearest: number; at: string; why: string }
/** What a new hold may take (lead, 24 December): seconds, and metres off the part. A step of the part from one picture to the next that is longer than the last by JOLT (m) is a jump (estimate). */
export const REGRIP = { s: 0.5, off: 0.05 } as const, JOLT = 0.02;
export interface Regrip { part: string; man: string; side: string; from: number; to: number; pictures: number; /** Farthest this palm, and the other one, was from the part (m). */ off: number; other: number; /** Quickest turn of the part in this stretch, and in the same lift or way before it (rad/s). */ turn: number; before: number; /** How much longer a step of the part was than the last one, at most (m). */ jolt: number; view: boolean; wrong: string[] }
export interface Report { /** Parts that came on a car within 15 m without hands, because the gang had no time for them (F47). */ missed: { t: number; car: number; part: string; far: number; view: boolean; lapse: boolean }[]; bad: Event[]; popped: Event[]; /** Seconds of the walk that were looked at: without cuts and without time lapse (more than 3 times the clock). */ seen: number; /** Part-seconds of movement seen, by carrier. */ seconds: Record<string, number>; /** Palms of men who hold or push something: share within the limit. */ push: { man: string; from: number; to: number; frames: number; ok: number; mid: number[] }[]; /** Arms on a grip: farthest the hand was from it in the clip, most the arm was too short (m), most the wrist was bent (degrees). */ arms: Record<string, { n: number; far: number; short: number; wrist: number }>; /** Palms on a part that hangs in two hands: pictures, pictures over the limit, farthest (m). */ both: Record<string, { n: number; over: number; most: number }>; /** A hand that takes a new hold while the other one carries, as marked in the grip tables; `wrong`: which of the conditions it breaks. Then its pictures count in `both` as any others, else they are left out there. */ regrips: Regrip[]; /** What a rule leaves out of the lists: why, how many cases (a picture of one man or one part), and who. */ left: Map<string, { cases: number; who: Set<string> }>; end: number }

/** The cloth's own movement per part, as packed (format: docs/showpiece/men_format.md); the crowd keeps it only for the GPU. */
let folds: (part: string, k: number) => Int8Array = () => new Int8Array(0);
/** The points of the outfit drawn in this slot of the palette, as crowdMaterial.ts sets them on the GPU: rest shape, folds, bones. */
export interface Drawn { points: THREE.Vector3[]; /** The bone that has most of the point. */ bones: number[]; tris: number[] }
function drawn(C: Crowd, slot: number): Drawn | null {
  const lists = (C as unknown as { lists: number[][][] }).lists[0], g = (C as unknown as { geo: THREE.BufferGeometry[] }).geo[0], D = C.data, o = slot * C.stride * 4, tail = o + C.h.bones * 12, at = tail + 32 + 8;
  const i = C.parts.findIndex((p, k) => p.kind === "outfit" && [0, 1, 2, 3, 4].some((l) => lists[k * 5 + l].some((q, n) => n % 4 === 0 && q === slot))); if (i < 0) return null;
  const lod = [0, 1, 2, 3, 4].find((l) => lists[i * 5 + l].some((q, n) => n % 4 === 0 && q === slot))!, P = C.parts[i], [first, count] = P.lods[lod], ix = g.index!, A = g.getAttribute("aPos"), J = g.getAttribute("aWi"), W = g.getAttribute("aWw"), K = Math.min(P.k, LOD_K[lod]), F = Array.from({ length: K }, (_, k) => folds(P.name, k)), done = new Map<number, number>(), p = new THREE.Vector3(), out: Drawn = { points: [], bones: [], tris: [] };
  for (let n = first; n < first + count; n++) {
    const e = ix.getX(n); const have = done.get(e); if (have !== undefined) { out.tris.push(have); continue; } done.set(e, out.points.length); out.tris.push(out.points.length); const q = new THREE.Vector3(); p.set(A.getX(e), A.getY(e), A.getZ(e)).multiplyScalar(P.posR); const own = e - P.at.v;
    if (own < P.nd) for (let k = 0; k < K; k++) { const c = P.basis[k][0] * D[tail + k] / 127, f = F[k]; p.x += f[own * 8] * c; p.y += f[own * 8 + 1] * c; p.z += f[own * 8 + 2] * c; }
    let top = 0, bone = 0; for (let k = 0; k < 4; k++) { const w = W.getComponent(e, k); if (!w) continue; const b = J.getComponent(e, k), r = o + b * 12; if (w > top) { top = w; bone = b; } q.x += w * (D[r] * p.x + D[r + 1] * p.y + D[r + 2] * p.z + D[r + 3]); q.y += w * (D[r + 4] * p.x + D[r + 5] * p.y + D[r + 6] * p.z + D[r + 7]); q.z += w * (D[r + 8] * p.x + D[r + 9] * p.y + D[r + 10] * p.z + D[r + 11]); }
    q.x += D[at]; q.y += D[at + 1]; q.z += D[at + 2]; out.points.push(q); out.bones.push(bone);
  }
  return out;
}
async function crowd(): Promise<Crowd> {
  const file = readFileSync(resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin")), real = globalThis.fetch;
  await MeshoptDecoder.ready; const n = file.readUInt32LE(0), dir = new Map((JSON.parse(file.subarray(4, 4 + n).toString()) as CrowdHeader).blocks.map((b) => [b[0], b])), kept = new Map<string, Int8Array>();
  folds = (part, k) => { const name = `${part}.basis${k}`; let a = kept.get(name); if (!a) { const [, o, len, count, stride, kind] = dir.get(name)!, u = new Uint8Array(count * stride); (MeshoptDecoder as unknown as { decodeGltfBuffer: (...a: unknown[]) => void }).decodeGltfBuffer(u, count, stride, new Uint8Array(file.subarray(4 + n + o, 4 + n + o + len)), kind); kept.set(name, (a = new Int8Array(u.buffer))); } return a; };
  globalThis.fetch = (async () => new Response(file)) as typeof fetch;
  try {
    const t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
    return await Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1);
  } finally { globalThis.fetch = real; }
}

/** The part's surface, for the shortest way to a point given in the part's own frame. */
export class Skin {
  private readonly t: Float32Array; private readonly box = new THREE.Box3();
  constructor(g: THREE.BufferGeometry) {
    const a = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : a.count; this.t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = ix ? ix.getX(i) : i; this.t[i * 3] = a.getX(k); this.t[i * 3 + 1] = a.getY(k); this.t[i * 3 + 2] = a.getZ(k); }
    this.box.setFromArray(this.t);
  }
  private static readonly tri = new THREE.Triangle(); private static readonly q = new THREE.Vector3();
  gap(p: THREE.Vector3): number {
    let best = this.box.distanceToPoint(p); if (best > 0.6) return best; best = Infinity; const T = this.t, tri = Skin.tri;
    for (let i = 0; i < T.length; i += 9) {
      // cheap: the triangle's box
      const dx = Math.max(Math.min(T[i], T[i + 3], T[i + 6]) - p.x, 0, p.x - Math.max(T[i], T[i + 3], T[i + 6])), dy = Math.max(Math.min(T[i + 1], T[i + 4], T[i + 7]) - p.y, 0, p.y - Math.max(T[i + 1], T[i + 4], T[i + 7])), dz = Math.max(Math.min(T[i + 2], T[i + 5], T[i + 8]) - p.z, 0, p.z - Math.max(T[i + 2], T[i + 5], T[i + 8]));
      if (dx * dx + dy * dy + dz * dz >= best * best) continue;
      tri.a.fromArray(T, i); tri.b.fromArray(T, i + 3); tri.c.fromArray(T, i + 6); if (tri.getArea() < 1e-10) { best = Math.min(best, tri.a.distanceTo(p)); continue; }
      tri.closestPointToPoint(p, Skin.q); best = Math.min(best, Skin.q.distanceTo(p));
    }
    return best;
  }
  /** How deep a point is in the solid (m), 0 outside: it lies behind the nearest triangle, and well behind it, not beside its edge. */
  depth(p: THREE.Vector3): number {
    if (!this.box.containsPoint(p)) return 0; let best = Infinity, on = false; const T = this.t, tri = Skin.tri, n = Skin.n, d = Skin.d;
    for (let i = 0; i < T.length; i += 9) {
      const dx = Math.max(Math.min(T[i], T[i + 3], T[i + 6]) - p.x, 0, p.x - Math.max(T[i], T[i + 3], T[i + 6])), dy = Math.max(Math.min(T[i + 1], T[i + 4], T[i + 7]) - p.y, 0, p.y - Math.max(T[i + 1], T[i + 4], T[i + 7])), dz = Math.max(Math.min(T[i + 2], T[i + 5], T[i + 8]) - p.z, 0, p.z - Math.max(T[i + 2], T[i + 5], T[i + 8]));
      if (dx * dx + dy * dy + dz * dz >= best * best) continue; tri.a.fromArray(T, i); tri.b.fromArray(T, i + 3); tri.c.fromArray(T, i + 6); if (tri.getArea() < 1e-10) continue;
      tri.closestPointToPoint(p, Skin.q); const g = Skin.q.distanceTo(p); if (g < best) { best = g; tri.getNormal(n); on = d.copy(p).sub(Skin.q).dot(n) < -0.9 * g; }
    }
    return on ? best : 0;
  }
  private static readonly n = new THREE.Vector3(); private static readonly d = new THREE.Vector3();
}
export interface Hand { man: ManPose; side: "L" | "R"; p: THREE.Vector3 }
export interface Seen { part: string; key: string; m: THREE.Matrix4; c: THREE.Vector3 }

/** One picture of the walk, for other questions than who carries what (clash.ts). `bone`: a point of a man's body in the rest pose, where it is drawn now; null when he is not drawn as a body. */
export interface Picture { /** The clock runs faster than the visitor walks. */ lapse: boolean; t: number; year: Year; dt: number; /** First picture after a cut: nothing to compare with. */ jump: boolean; f: StageFrame; eye: THREE.Vector3; look: THREE.Vector3; now: Map<string, Seen>; old: Map<string, Seen>; body: (id: string) => string | null; clip: (id: string) => string | null; /** Where each man's palms are. */ hands: Hand[]; /** The clothes and boots he is drawn in, in the world, cloth's own movement included; null when he is not drawn. */ drawn: (id: string) => Drawn | null; bone: (id: string, bone: number, p: readonly number[], out: THREE.Vector3) => THREE.Vector3 | null }
/** When a man has a part in hand (lift, way, seat) near the visitor: seconds of the guided walk as it is now, so that no test holds seconds that a new cut of the film makes wrong. Time lapse left out; a span ends at a jump of the plant's clock. */
export interface InHand { year: Year; part: string; man: string; from: number; to: number; /** Nearest to the eye (m). */ far: number; shot: number; /** Which of lift, way and seat are in it. */ phases: Set<string> }
export function inHand(): { spans: InHand[]; /** First and last second of each shot, time lapse left out. */ shots: Map<number, [number, number]>; /** Seconds in which hand trucks roll within 15 m, by shot (1913). */ rolls: Map<number, number> } {
  const rolls = new Map<number, number>(), at0 = new Map<string, [number, number]>(), open = new Map<string, InHand>(), spans: InHand[] = [], shots = new Map<number, [number, number]>(); let plant = 0;
  led((l) => {
    const cut = Math.abs(l.f.t - plant) > 10_000; plant = l.f.t; if (l.clock > 1.6) return;
    const s = shots.get(l.shot); if (s) s[1] = l.t; else shots.set(l.shot, [l.t, l.t]);
    for (const q of l.f.trucks) { const p = at0.get(q.id); at0.set(q.id, [q.x, q.z]); if (p && !cut && Math.hypot(q.x - p[0], q.z - p[1]) > 0.003 && Math.hypot(q.x - l.at[0], q.z - l.at[2]) < FAR) rolls.set(l.shot, (rolls.get(l.shot) ?? 0) + 1 / 30); }
    for (const m of l.f.men) {
      const q = m.handling; if (!q || (q.phase !== "lift" && q.phase !== "move" && q.phase !== "seat")) continue;
      const far = Math.hypot(m.x - l.at[0], m.z - l.at[2]); if (far > FAR) continue;
      const k = `${q.part}|${m.id}`; let e = open.get(k); if (e && (cut || l.t - e.to > 0.5 || e.shot !== l.shot || e.year !== l.f.year)) e = undefined;
      if (!e) { e = { year: l.f.year, part: q.part, man: m.id, from: l.t, to: l.t, far, shot: l.shot, phases: new Set() }; open.set(k, e); spans.push(e); }
      e.to = l.t; e.far = Math.min(e.far, far); e.phases.add(q.phase);
    }
  });
  return { spans, shots, rolls };
}
/** Not the guided walk: a visitor who stands 3 m from the first man, at whatever car the part is next in hands, from the reach to letting go, at `cars` cars one after the other.
 *  Returns how many he saw from beginning to end; less than asked for is a failure of the test that uses it. */
export function beside(year: Year, part: string, cars: number, limit = 900): { play: (each: (l: Look) => void) => void; seen: () => number } {
  let n = 0;
  return { seen: () => n, play: (each) => {
    const works = new Works(year), done = new Set<number>(); works.seek(OPENING[year]); let t = 0;
    const at = (f: StageFrame, id?: number): ManPose | undefined => f.men.find((m) => m.handling?.part === part && m.handling.carId !== null && (id === undefined ? m.handling.phase === "reach" && !done.has(m.handling.carId) : m.handling.carId === id));
    for (const end = works.t + limit; n < cars && works.t < end;) {
      const m = at(works.step(0.1)); if (!m) continue;
      const id = m.handling!.carId!, x = m.x - 3 * Math.sin(m.heading + 0.9), z = m.z - 3 * Math.cos(m.heading + 0.9), yaw = Math.atan2(x - m.x, z - m.z); done.add(id); // aslant behind him; the camera looks along -z at yaw 0
      for (;;) { const f = works.step(1 / 30); if (!at(f, id)) break; t += 1 / 30; each({ t, shot: n, year, at: [x, 1.6, z, yaw, 0], f, clock: 1, lines: false, plant: works.t }); }
      n++;
    }
  } };
}
/** `until`: seconds of the walk; `from`: count only from here on. */
export async function contact(o: { /** Something else than the guided walk (beside). */ play?: (each: (l: Look) => void) => void; /** Only these seconds of the walk, first and last. */ spans?: readonly (readonly [number, number])[]; from?: number; until?: number; /** Seconds the men are played before the window begins (else from the start of the walk), and metres round the visitor within which they are played: how a man stands depends on the way he came. With 1 s of run-up 16 of 22 men at work had a foot, knee or hip more than 1 cm elsewhere, up to 36 cm; 5 s were not enough either. */ lead?: number; wide?: number; each?: (t: number) => void; look?: (p: Picture) => void } = {}): Promise<Report> {
  const skins = new Map<string, Skin>(), skin = (n: string): Skin => { let s = skins.get(n); if (!s) skins.set(n, (s = new Skin(parts.get(n)!.lods[0]))); return s; };
  const men = createMen(crowd), camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 400);
  await men.init({ camera, scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p } as unknown as StageContext);
  men.dev.all = true;
  /** What the arms had to do, per man, phase and side (reach.ts). */
  men.dev.done = (m, side, w, d) => { if (w < 0.99 || !m.handling || !counting) return; const k = `${m.handling.phase} ${m.handling.at} ${side}`, a = (rep.arms[k] ??= { n: 0, far: 0, short: 0, wrist: 0 }); a.n++; a.far = Math.max(a.far, d.far); a.short = Math.max(a.short, d.short); a.wrist = Math.max(a.wrist, d.wrist); };
  let counting = false; const from = o.from ?? 0, asked = (t: number, lead = 0): boolean => (o.spans ? o.spans.some(([a, b]) => t >= a - lead && t <= b) : t >= from - lead), until = o.spans ? Math.max(...o.spans.map((q) => q[1])) : o.until;
  const seen0 = new THREE.Vector3(1e9, 0, 0); // where the eye was: a cut of the film shows men and parts that were not looked at before
  let now: Map<string, Seen> = new Map(), old: Map<string, Seen> = new Map(), hands: Hand[] = [], before = new Map<string, THREE.Vector3>(), cars = new Map<number, THREE.Matrix4>(), carsOld = new Map<number, THREE.Matrix4>();
  const show = new Show(parts as never, (part, key, m) => { const p = parts.get(part); if (p) now.set(`${part}|${key}`, { part, key: String(key), m: m.clone(), c: p.centre.clone().applyMatrix4(m) }); });
  let year: Year | null = null, last = 0, first = true; const eye = new THREE.Vector3(), look = new THREE.Vector3(), on = stand(), I = new THREE.Matrix4(), J = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const shakes = new Set<number>(), open = new Map<string, Event & { gaps: number[] }>(), rep: Report = { missed: [], bad: [], popped: [], seconds: {}, seen: 0, push: [], arms: {}, both: {}, regrips: [], left: new Map(), end: 0 }, push = new Map<string, Report["push"][number] & { gaps: number[] }>();
  const close = (k: string) => { const e = open.get(k)!; open.delete(k); e.gaps.sort((a, b) => a - b); e.mid = e.gaps[e.gaps.length >> 1] ?? Infinity; const { gaps: _, ...r } = e; (r.why === "appears" ? rep.popped : rep.bad).push(r); };
  const note = (t: number, s: Seen, speed: number, gap: number, why: string, nearest: number, view: boolean) => {
    const k = `${s.part}|${s.key}|${why}`; let e = open.get(k);
    if (!e) open.set(k, (e = { year: year!, part: s.part, key: s.key, from: t, to: t, frames: 0, speed: 0, way: 0, near: Infinity, mid: 0, view: false, nearest: Infinity, at: `${s.c.x.toFixed(1)} ${s.c.y.toFixed(2)} ${s.c.z.toFixed(1)}`, why, gaps: [] }));
    e.to = t; e.frames++; e.speed = Math.max(e.speed, speed); e.way += speed / 30; e.near = Math.min(e.near, gap); e.gaps.push(gap); e.view ||= view; e.nearest = Math.min(e.nearest, nearest);
  };
  /** What each man carries: the part's quickest turn so far, its last step, and the new hold he is taking. */
  const carried = new Map<string, { part: string; t: number; turn: number; step: number; now: { r: Regrip; late: (() => void)[] } | null }>(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const settle = ({ r, late }: { r: Regrip; late: (() => void)[] }): void => {
    const s = r.to - r.from + 1 / 30, cm = (x: number): string => `${(x * 100).toFixed(1)} cm`;
    if (s > REGRIP.s + 1e-6) r.wrong.push(`takes ${s.toFixed(2)} s`); if (r.off > REGRIP.off) r.wrong.push(`${cm(r.off)} off the part`); if (r.other > PALM) r.wrong.push(`the other palm ${cm(r.other)} off`);
    if (r.turn > r.before * 1.02 + 0.01) r.wrong.push(`the part turns faster than before (${r.turn.toFixed(2)} against ${r.before.toFixed(2)} rad/s)`); if (r.jolt > JOLT) r.wrong.push(`the part jumps (${cm(r.jolt)})`);
    if (r.wrong.length) for (const f of late) f(); rep.regrips.push(r);
  };
  const leave = (why: string, who: string): void => { let e = rep.left.get(why); if (!e) rep.left.set(why, (e = { cases: 0, who: new Set() })); e.cases++; e.who.add(who); };
  const add = (k: string) => { rep.seconds[k] = (rep.seconds[k] ?? 0) + 1 / 30; };
  /** Wheels: their middles only, for they turn; and against the car without its play on the springs, up to 5 mm in a frame.
   *  How far points of a part moved against a carrier (or the world) since the last picture. */
  const drift = (s: Seen, q: Seen, A: THREE.Matrix4 | null, A0: THREE.Matrix4 | null, middle: boolean): number => {
    if (A && A0) { I.copy(A).invert().multiply(s.m); J.copy(A0).invert().multiply(q.m); } else { I.copy(s.m); J.copy(q.m); }
    const p = parts.get(s.part)!; let d = 0;
    for (const e of middle ? [0] : [0, 1, 2]) { v.copy(p.centre); if (e === 1) v.x += p.radius; if (e === 2) v.y += p.radius; w.copy(v).applyMatrix4(J); v.applyMatrix4(I); if (middle && A && Math.abs(v.y - w.y) < 0.005) w.y = v.y; d = Math.max(d, v.distanceTo(w)); }
    return d;
  };
  let steered = new Map<number, number>(), steeredOld = new Map<number, number>();
  const pivot = (part: string, key: string): { at: THREE.Vector3; axis: THREE.Vector3; k: number } | null => part === "steering" ? { at: new THREE.Vector3(...HUB), axis: new THREE.Vector3(...AXIS), k: RATIO }
    : part === "wheel_f" ? { at: new THREE.Vector3(Number(key) % 2 ? -KING : KING, 0, WHEEL.axle), axis: new THREE.Vector3(0, 1, 0), k: 1 } : null;
  /** As drift against a car, with the turn about the axis taken out on both pictures. */
  const pivoted = (t: NonNullable<ReturnType<typeof pivot>>, s: Seen, q: Seen, A: THREE.Matrix4, A0: THREE.Matrix4, a: number, a0: number): number => {
    const back = (M: THREE.Matrix4, X: THREE.Matrix4, turn: number) => M.copy(X).multiply(new THREE.Matrix4().makeTranslation(t.at.x, t.at.y, t.at.z).multiply(new THREE.Matrix4().makeRotationAxis(t.axis, turn * t.k)).multiply(new THREE.Matrix4().makeTranslation(-t.at.x, -t.at.y, -t.at.z)));
    return drift(s, q, back(new THREE.Matrix4(), A, a), back(new THREE.Matrix4(), A0, a0), s.part === "wheel_f");
  };
  /** Lines of sight from the eye to points of the part: how many a man's body stops (upright, 17 cm half wide, up to 1.6 m) or another part that was there before. */
  const ray = new THREE.Raycaster();
  const behind = (s: Seen, men: readonly ManPose[]): boolean => {
    const g = parts.get(s.part)!.lods[2].getAttribute("position"), k = Math.max(1, Math.floor(g.count / 80)); let n = 0, hit = 0;
    const others = [...now.values()].filter((q) => q !== s && mate(q.key) !== mate(s.key) && !(q.key.startsWith("kit.") && q.key.split("/")[0] === s.key.split("/")[0]) && old.has(`${q.part}|${q.key}`) && q.c.distanceTo(eye) < s.c.distanceTo(eye) + 1).map((q) => { const l = parts.get(q.part)!.lods, m = new THREE.Mesh(l[Math.min(2, l.length - 1)]); m.matrixWorld.copy(q.m); return m; });
    for (let i = 0; i < g.count; i += k) {
      v.fromBufferAttribute(g as THREE.BufferAttribute, i).applyMatrix4(s.m); n++; const dx = v.x - eye.x, dz = v.z - eye.z, L = Math.hypot(dx, dz);
      if (men.some((m) => { const a = ((m.x - eye.x) * dx + (m.z - eye.z) * dz) / L; return a > 0.3 && a < L - 0.2 && Math.abs((m.x - eye.x) * dz - (m.z - eye.z) * dx) / L < 0.17 && eye.y + ((v.y - eye.y) * a) / L < m.y + 1.6; })) { hit++; continue; }
      const far = v.distanceTo(eye); ray.set(eye, w.copy(v).sub(eye).normalize()); ray.far = far - 0.05; if (others.some((m) => ray.intersectObject(m, false).length)) hit++;
    }
    return hit >= 0.9 * n;
  };
  let missed = 0, nutters = new Set<string>(); // wheels to which a man was putting the nut on the last picture: until then the men draw it in his fingers
  const runs: Seen[] = Supply.fixed().filter(([n]) => n === "skid" || n === "slide").map(([part, m]) => ({ part, key: "", m, c: parts.get(part)!.centre.clone().applyMatrix4(m) }));
  /** How near the underside of a part comes to the slide it lies on. */
  const lowest = (s: Seen, slide: Seen): number => { const g = parts.get(s.part)!.lods[2].getAttribute("position"), K = new THREE.Matrix4().copy(slide.m).invert().multiply(s.m), low: [number, THREE.Vector3][] = [];
    for (let i = 0; i < g.count; i += 2) { v.fromBufferAttribute(g as THREE.BufferAttribute, i).applyMatrix4(K); low.push([v.y + 0.512 * v.x, v.clone()]); } // square to the runners, which rise 43 in on 84
    low.sort((a, b) => a[0] - b[0]); return Math.min(...low.slice(0, 24).map(([, q]) => skin(slide.part).gap(q))); };
  try { (o.play ?? led)((l) => {
    if (l.f.year !== year) { first = true; year = l.f.year; show.forget(); men.setYear(year); old = new Map(); carsOld = new Map(); before = new Map(); for (const k of [...open.keys()]) close(k); }
    const [ex, ey, ez, h, pitch] = l.at; eye.set(ex, ey, ez); look.set(-Math.sin(h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(h) * Math.cos(pitch)); // the camera's own turn: 0 looks along -z
    const f: StageFrame = l.f; if (!asked(l.t, o.lead ?? Infinity)) { show.frame(f, ez); first = true; return; }
    camera.position.copy(eye); camera.lookAt(v.copy(eye).add(look)); camera.updateMatrixWorld();
    now = new Map(); show.frame(f, ez, (x, z, y = 0.4) => { v.set(x - ex, y - ey, z - ez); return v.length() < EYESIGHT && v.normalize().dot(look) > 0.6; }, eye); counting = asked(l.t);
    men.update({ ...f, men: f.men.filter((m) => Math.hypot(m.x - ex, m.z - ez) < (o.wide ?? FAR + 3)) });
    for (const all = show.carry.missed; missed < all.length; missed++) { const q = all[missed], d = Math.hypot(q.x - ex, q.z - ez); v.set(q.x - ex, 0.5 - ey, q.z - ez).normalize(); if (d < FAR && counting) rep.missed.push({ t: l.t, car: q.car, part: q.comp, far: d, view: v.dot(look) > 0.68, lapse: l.clock > 1.6 }); }
    hands = []; const C = men.dev.crowd, D = C.data;
    for (const m of f.men) {
      const s = Math.hypot(m.x - ex, m.z - ez) < FAR + 3 ? men.dev.slotOf(m.id) : null; if (!s) continue;
      const o0 = s.slot * C.stride * 4, tail = o0 + C.h.bones * 12 + 32 + 8;
      for (const side of ["L", "R"] as const) { const b = o0 + ARM_BONES[side].hand * 12, q = ARMS[s.body][side].palm, at = (r: number) => D[b + r] * q[0] + D[b + r + 1] * q[1] + D[b + r + 2] * q[2] + D[b + r + 3]; hands.push({ man: m, side, p: new THREE.Vector3(at(0) + D[tail], at(4) + D[tail + 1], at(8) + D[tail + 2]) }); }
    }
    for (const c of f.cars) if (c.stage === "started") shakes.add(c.id);
    steered = new Map(f.cars.map((c) => [c.id, steerOf(c)])); cars = new Map(f.cars.map((c) => [c.id, standOn(c, f.year, true, on).m.clone()]));
    const count = counting && f.dt > 0, dt = l.plant - last, cut = seen0.distanceTo(eye) > 1, jump = first || !carsOld.size || dt <= 1e-4 || dt > 0.1 || cut; seen0.copy(eye); last = l.plant; first = false; if (count && !jump) rep.seen += 1 / 30; rep.end = l.t; o.each?.(l.t);
    if (count) o.look?.({ lapse: l.clock > 1.6, t: l.t, year: year!, dt, jump, f, eye, look, now, old, body: (id) => men.dev.slotOf(id)?.body ?? null, clip: (id) => men.dev.slotOf(id)?.clip ?? null, hands, drawn: (id) => { const s = men.dev.slotOf(id); return s ? drawn(C, s.slot) : null; }, bone: (id, b, p, out) => { const s = men.dev.slotOf(id); if (!s) return null; const o0 = s.slot * C.stride * 4, q = o0 + b * 12, tail = o0 + C.h.bones * 12 + 32 + 8, at = (r: number) => D[q + r] * p[0] + D[q + r + 1] * p[1] + D[q + r + 2] * p[2] + D[q + r + 3]; return out.set(at(0) + D[tail], at(4) + D[tail + 1], at(8) + D[tail + 2]); } });
    if (count && jump) leave("first picture after a cut, or more than 0.1 s after the last one: nothing is judged", year!);
    if (!jump && count) {
      const machines = [...now.values()].filter((s) => CARRIER.has(s.part)), was = new Map<string, Seen[]>(); for (const q of old.values()) { const l = was.get(q.part); if (l) l.push(q); else was.set(q.part, [q]); }
      const same = 0.12 * Math.max(1, dt * 30); // a part may have come so far between two pictures: 3.6 m/s, also where the time lapse sets in and the pictures lie further apart
      // a whole car: the chain or the rollers behind it (1914, on a line), a driver on the tank, or a palm of a man who goes with it
      for (const c of f.cars) {
        const m = cars.get(c.id), m0 = carsOld.get(c.id); if (!m || !m0) continue;
        const way = Math.hypot(m.elements[12] - m0.elements[12], m.elements[14] - m0.elements[14]), far = Math.hypot(c.x - ex, c.z - ez); if (way < STILL * Math.max(1, dt * 30) || far > FAR) continue;
        if (year === "1914" && B.lineX.some((x) => Math.abs(x - c.x) < 0.05) && B.southZ - c.z < B.starterM + 0.5) { add("chain"); continue; }
        if (f.men.some((q) => q.y > 0.85 && Math.hypot(q.x - c.x, q.z - c.z) < 1)) { add("driver"); continue; }
        I.copy(m).invert(); J.copy(m0).invert(); let gap = Infinity, held = false;
        for (const k of hands) if (Math.hypot(k.p.x - c.x, k.p.z - c.z) < 2.4) for (const part of ["frame", "dash", "tank", "steering"]) {
          const g = skin(part).gap(v.copy(k.p).applyMatrix4(I)); gap = Math.min(gap, g); if (g > PALM) continue;
          const b = before.get(k.man.id + k.side); if (b && v.copy(k.p).applyMatrix4(I).distanceTo(w.copy(b).applyMatrix4(J)) / dt < SLIP) held = true;
        }
        if (held) add("pushed by hand"); else { const o: Seen = { part: "car", key: `${c.id}/whole`, m, c: new THREE.Vector3(c.x, 0.7, c.z) }; add("nobody"); note(l.t, o, way / dt, gap, "moves", far, v.copy(o.c).sub(eye).normalize().dot(look) > 0.68); }
      }
      // a hand truck is a carrier for what lies on it, but not for itself: it rolls with a palm on its bar that goes with it
      for (const s of now.values()) {
        if (s.part !== "truck") continue; const q = old.get(`${s.part}|${s.key}`), far = s.c.distanceTo(eye); if (!q || far > FAR) continue; if (q.c.distanceTo(s.c) > same) { leave("hand truck that is suddenly elsewhere", s.key); continue; }
        const moved = drift(s, q, null, null, false); if (moved < STILL * Math.max(1, dt * 30)) continue; I.copy(s.m).invert(); J.copy(q.m).invert(); let gap = Infinity, held = false;
        for (const k of hands) { if (v.copy(k.p).applyMatrix4(I).distanceTo(BAR_AT) > 0.8) continue; const g = v.y > BAR.y - 0.1 ? skin("truck").gap(v) : Infinity; gap = Math.min(gap, g); const b = before.get(k.man.id + k.side); if (g <= PALM && b && v.distanceTo(w.copy(b).applyMatrix4(J)) / dt < SLIP) held = true; }
        if (held) add("truck under a hand"); else { add("truck by itself"); note(l.t, s, moved / dt, gap, "moves", far, v.copy(s.c).sub(eye).normalize().dot(look) > 0.68); }
      }
      for (const s of now.values()) {
        if (MACHINE.has(s.part)) continue;
        const far = s.c.distanceTo(eye); if (far > FAR) continue;
        const wheel = s.part.startsWith("wheel_") && s.part !== "wheel_rack", view = v.copy(s.c).sub(eye).normalize().dot(look) > 0.68;
        let q = old.get(`${s.part}|${s.key}`);
        // piles count their parts anew when one is taken: then the part that was nearest to this place is the same one
        if (!q || q.c.distanceTo(s.c) > same) {
          q = undefined; let d = same; for (const g of was.get(s.part) ?? []) { const e = g.c.distanceTo(s.c); if (e < d) [d, q] = [e, g]; }
          if (!q) { let g = Infinity; for (const k of hands) if (k.p.distanceTo(s.c) < 1.6) g = Math.min(g, skin(s.part).gap(w.copy(k.p).applyMatrix4(I.copy(s.m).invert()))); note(l.t, s, 0, g, "appears", far, view); if (behind(s, f.men)) open.get(`${s.part}|${s.key}|appears`)!.behind = true; if (s.part === "nut" && nutters.has(s.key) && g < FINGER) open.get(`${s.part}|${s.key}|appears`)!.fingers = true; add("appears"); continue; }
        }
        const moved = drift(s, q, null, null, wheel); if (moved < STILL * Math.max(1, dt * 30)) { if (moved > STILL / 5) leave("part that moves with 0.2 to 1 cm/s", `${s.part} ${s.key}`); continue; }
        const near = [...cars].filter(([, m]) => v.setFromMatrixPosition(m).distanceTo(s.c) < 3.2);
        if (near.some(([id, m]) => carsOld.has(id) && drift(s, q!, m, carsOld.get(id)!, wheel) < (shakes.has(id) ? SHAKE : STILL))) { add("car"); continue; }
        // what turns on the car: the steering wheel about its column, a front wheel about its king bolt by as much as the car is steered, a nut with its wheel. Nothing but that turn is allowed for
        const turns = pivot(s.part, s.key); if (turns && near.some(([id, m]) => carsOld.has(id) && pivoted(turns, s, q!, m, carsOld.get(id)!, steered.get(id) ?? 0, steeredOld.get(id) ?? 0) < (shakes.has(id) ? SHAKE : STILL))) { add("car"); continue; }
        if (s.part === "nut") { const k = now.get(`wheel_f|${s.key}`) ?? now.get(`wheel_r|${s.key}`), a = k && old.get(`${k.part}|${k.key}`); if (k && a && drift(s, q, k.m, a.m, false) < STILL) { add("on its wheel"); continue; } }
        if (machines.some((k) => { const a = old.get(`${k.part}|${k.key}`); return a && k.c.distanceTo(s.c) < 2 && drift(s, q!, k.m, a.m, false) < STILL; })) { add("truck or sling"); continue; }
        // down a slide by its own weight: it touches the slide, goes downhill as the slide does, and no faster than friction lets it; on the level nothing moves by itself
        if (SLIDES.test(s.key)) {
          const own = now.get(`${s.key.split("/")[0].includes("tank") ? "tank" : s.key.includes("radiator") ? "radiator" : "dash"}|${s.key.split("/").slice(0, 3).join("/")}`), own0 = own && old.get(`${own.part}|${own.key}`);
          if (own && own0 && own !== s && drift(s, q, own.m, own0.m, false) < 0.0005) { add("slide"); continue; } // hoses and pipe hang on their radiator or tank, which is judged itself
          const d = v.copy(s.c).sub(q.c), way = Math.hypot(d.x, d.z), slide = runs.find((k) => Math.abs(k.c.x - s.c.x) < 0.3 && Math.abs(k.c.z - s.c.z) < 2);
          if (slide && way > 0 && -d.y / way > 0.3 && -d.y / way < 0.7 && moved / dt < GLIDE && lowest(s, slide) < 0.03) { add("slide"); continue; }
        }
        const grip = (s: Seen, q: Seen): [number, boolean] => {
          let gap = Infinity, held = false; I.copy(s.m).invert(); J.copy(q.m).invert();
          for (const k of hands) {
            if (k.p.distanceTo(s.c) > parts.get(s.part)!.radius + 0.7) continue;
            const g = skin(s.part).gap(v.copy(k.p).applyMatrix4(I)); gap = Math.min(gap, g); if (g > PALM) continue;
            const b = before.get(k.man.id + k.side); if (!b) continue;
            const slip = wheel ? Math.abs(k.p.distanceTo(s.c) - b.distanceTo(q.c)) : v.copy(k.p).applyMatrix4(I).distanceTo(w.copy(b).applyMatrix4(J)); if (slip / dt < SLIP) held = true;
          }
          return [gap, held];
        };
        let [gap, held] = grip(s, q);
        // bolted to a part that is held (frame with its springs and brackets): it must not move against that part at all
        if (!held && mate(s.key)) for (const k of now.values()) {
          if (k === s || mate(k.key) !== mate(s.key) || k.c.distanceTo(s.c) > 2) continue;
          const o = old.get(`${k.part}|${k.key}`) ?? was.get(k.part)?.find((g) => g.c.distanceTo(k.c) < same); // out of the hands and onto the car it gets another name
          if (o && drift(s, q, k.m, o.m, false) < 0.0005 && grip(k, o)[1]) { held = true; break; }
        }
        const floor = wheel && Math.abs(s.c.y - HUB_Y) < 0.012;
        if (held) { add(floor ? "floor and hand" : "hand"); continue; }
        add("nobody"); note(l.t, s, moved / dt, gap, "moves", far, view);
      }
      for (const [k, e] of open) if (l.t - e.to > 0.25) close(k);
      // both hands on a part that hangs in them: each palm within the limit, not only the nearer one
      for (const m of f.men) {
        const q = m.handling; if (!q || (q.phase !== "lift" && q.phase !== "seat" && (q.phase !== "move" || q.part === "car" || q.part.startsWith("wheel"))) || Math.hypot(m.x - ex, m.z - ez) > FAR) continue;
        if (isCrewed(q.part) && CREWED[q.part].men[q.slot].ready && q.u < 0.15) { leave("man at a part of a crew, his hands still on their way to it", `${m.id} ${q.part}`); continue; } // his hands are on their way to it; the others hold it
        if (!o.play && AXLE.test(q.part) && v.set(m.x - ex, 1 - ey, m.z - ez).normalize().dot(look) <= 0.68) { leave("man with an axle of 1913 out of view", m.id); continue; }
        const pair = (side: string, g: number): void => { const e = (rep.both[`${q.part}${isHoisted(q.part) ? ` ${q.at}` : q.slot ? ` man ${q.slot + 1}` : ""} ${q.phase} ${side}`] ??= { n: 0, over: 0, most: 0 }); e.n++; if (g > PALM) e.over++; e.most = Math.max(e.most, g); };
        if (isHoisted(q.part)) { // the first man has both hands on the front end while the motor comes over the line; from the lowering on each man has his left hand on the motor and the right one round the hand chain of his block
          const c = f.cars.find((k) => k.id === q.carId); if (!c) continue;
          const lowers = q.slot === 1 || dropAt(c) >= DROP.lower; if (lowers) { const a = dropAt(c); if (a > DROP.down) continue; const path = handChain(c, q.slot).path; for (const k of hands) if (k.man.id === m.id && k.side === "R") { let g = Infinity; for (let i = 1; i < path.length; i++) g = Math.min(g, new THREE.Line3(new THREE.Vector3(...path[i - 1]), new THREE.Vector3(...path[i])).closestPointToPoint(k.p, true, v).distanceTo(k.p)); pair(k.side, g); } }
          const at = parts.get("motor")!.centre.clone().applyMatrix4(hung(c).m); let motor: Seen | undefined; for (const k of now.values()) if (k.part === "motor" && k.c.distanceTo(at) < (motor ? motor.c.distanceTo(at) : 0.3)) motor = k; // the one that hangs there, not one on the floor
          for (const k of hands) if (k.man.id === m.id && !(lowers && k.side === "R")) pair(k.side, motor ? skin("motor").gap(v.copy(k.p).applyMatrix4(I.copy(motor.m).invert())) : 1); continue;
        }
        const own = isCrewed(q.part) ? `h/${q.part}/${q.carId}/` : `h/${q.part}/${m.id}/`, held = q.part.startsWith("wheel") ? [now.get(`${q.part}|${(q.carId ?? 0) * 4 + ["fl", "fr", "rl", "rr"].indexOf(q.at)}`)] : [...now.values()].filter((k) => k.key.startsWith(own));
        if (!held[0]) { leave("man with a part in hand that is not drawn in his hand", `${m.id} ${q.part}, ${q.phase}`); continue; }
        if (!hands.some((k) => k.man.id === m.id)) leave("man with a part in hand who is not drawn with a body", `${m.id} ${q.part}`);
        const gaps = hands.filter((k) => k.man.id === m.id).map((k) => ({ side: k.side, g: Math.min(...held.map((s) => skin(s!.part).gap(v.copy(k.p).applyMatrix4(I.copy(s!.m).invert())))) }));
        // a hand that takes a new hold, as its table says
        const table = holding(q, m, q.carId === null ? null : f.cars.find((c) => c.id === q.carId) ?? null), was0 = old.get(`${held[0].part}|${held[0].key}`);
        let c = carried.get(m.id); if (!c || c.part !== q.part || l.t - c.t > 0.1) { if (c?.now) settle(c.now); carried.set(m.id, (c = { part: q.part, t: l.t, turn: 0, step: NaN, now: null })); } c.t = l.t;
        const turn = was0 ? qa.setFromRotationMatrix(held[0].m).angleTo(qb.setFromRotationMatrix(was0.m)) / dt : 0, step = was0 ? held[0].c.distanceTo(was0.c) : NaN, jolt = step - c.step; c.step = step;
        const free = table.left?.regrip ? "L" : table.right?.regrip ? "R" : null;
        if (c.now && c.now.r.side !== free) { settle(c.now); c.now = null; }
        if (!free) { c.turn = Math.max(c.turn, turn); for (const k of gaps) pair(k.side, k.g); continue; }
        if (!c.now) c.now = { r: { part: q.part, man: m.id, side: free, from: l.t, to: l.t, pictures: 0, off: 0, other: 0, turn: 0, before: c.turn, jolt: 0, view: false, wrong: [] }, late: [] };
        const r = c.now.r; r.to = l.t; r.pictures++; r.turn = Math.max(r.turn, turn); if (jolt > r.jolt) r.jolt = jolt; r.view ||= v.set(m.x - ex, 1 - ey, m.z - ez).normalize().dot(look) > 0.68;
        for (const k of gaps) if (k.side === free) { r.off = Math.max(r.off, k.g); c.now.late.push(() => pair(k.side, k.g)); } else { r.other = Math.max(r.other, k.g); pair(k.side, k.g); }
      }
      // men who push a car or a truck, or have a part in hand: where are their palms?
      for (const m of f.men) {
        const pushes = m.action === "push_truck", far = Math.hypot(m.x - ex, m.z - ez); if (!pushes || far > FAR) continue; if (m.speed < 0.05) { leave("man at a car or truck that he does not push faster than 5 cm/s", m.id); continue; }
        const h = m.handling?.part === "car" && m.handling.carId !== null ? holding(m.handling, m, f.cars.find((k) => k.id === m.handling!.carId) ?? null) : null; // who steers has one hand on the rim, the other free: the table of grips says so
        const mine = hands.filter((k) => k.man.id === m.id && !(h && !(k.side === "L" ? h.left : h.right) && (h.left || h.right))), gaps = mine.map((k) => { let g = Infinity; for (const s of now.values()) if (s.part !== "truck_wheel" && s.c.distanceTo(k.p) < parts.get(s.part)!.radius + 0.3) g = Math.min(g, skin(s.part).gap(v.copy(k.p).applyMatrix4(I.copy(s.m).invert()))); return Math.min(g, 1); });
        let e = push.get(m.id); if (!e || l.t - e.to > 0.5) push.set(m.id, (e = { man: m.id, from: l.t, to: l.t, frames: 0, ok: 0, mid: [], gaps: [] })), rep.push.push(e);
        e.to = l.t; e.frames++; if (gaps.every((g) => g <= PALM)) e.ok++; e.gaps.push(Math.max(...gaps));
      }
    }
    nutters = new Set(f.men.filter((m) => m.handling?.phase === "start" && m.handling.carId !== null).map((m) => String(m.handling!.carId! * 4 + ["fl", "fr", "rl", "rr"].indexOf(m.handling!.at))));
    old = now; carsOld = cars; steeredOld = steered; before = new Map(hands.map((k) => [k.man.id + k.side, k.p]));
    if (until && l.t > until) throw STOP;
  }); } catch (e) { if (e !== STOP) throw e; }
  for (const k of [...open.keys()]) close(k); for (const c of carried.values()) if (c.now) settle(c.now);
  for (const e of rep.push as (Report["push"][number] & { gaps?: number[] })[]) { const g = e.gaps!.sort((a, b) => a - b); e.mid = [g[0], g[g.length >> 1], g[g.length - 1]]; delete e.gaps; }
  return rep;
}
