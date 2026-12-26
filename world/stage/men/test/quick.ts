// How fast the joints of the men really move as drawn: hips up and down (m/s), hip, knee, shoulder and elbow about themselves (degrees a second, against the bone they hang on).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { ManPose, StageFrame, Year } from "../../contract";
import { run } from "../../core/test/helpers";
import { Crowd } from "../crowd";
import { createModule } from "../index";
import { looksFor } from "../looks";
import { ARMS, ARM_BONES, LEG_BONES, LEGS, NECK, NECK_BONES, type V3 } from "../palm";
import { at } from "../reach";

export const FILE = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin");
export async function module_(camera = new THREE.PerspectiveCamera(55, 1.6, 0.05, 400)) {
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(readFileSync(FILE))) as typeof fetch; const t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  const crowd = await Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1); globalThis.fetch = real;
  const men = createModule(async () => crowd); await men.init({ camera, scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0, 1, 0) }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); men.dev.all = true; return { men, crowd, camera };
}
/** Pairs of bones whose angle is a joint: the bone and the one it hangs on. */
const JOINTS: Record<string, [number, number]> = { "hip.L": [LEG_BONES.L.thigh, 0], "hip.R": [LEG_BONES.R.thigh, 0], "knee.L": [LEG_BONES.L.shin, LEG_BONES.L.thigh], "knee.R": [LEG_BONES.R.shin, LEG_BONES.R.thigh], "shoulder.L": [ARM_BONES.L.upper, 4], "shoulder.R": [ARM_BONES.R.upper, 4], "elbow.L": [ARM_BONES.L.fore, ARM_BONES.L.upper], "elbow.R": [ARM_BONES.R.fore, ARM_BONES.R.upper], trunk: [4, 0], stand: [0, -1] };
type M = number[];
/** The turn in the rows of a bone, freed from scale and shear (Gram-Schmidt over the columns). */
function turnOf(D: Float32Array, r: number): M { const c = [0, 1, 2].map((k) => [D[r + k], D[r + 4 + k], D[r + 8 + k]]), n = (v: M) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, dot = (a: M, b: M) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const y = n(c[1]), z = n(c[2].map((x, i) => x - dot(c[2], y) * y[i])), x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]]; return [...x, ...y, ...z]; }
const rel = (p: M, q: M): M => { const o: M = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(p[3 * i] * q[3 * j] + p[3 * i + 1] * q[3 * j + 1] + p[3 * i + 2] * q[3 * j + 2]); return o; };
const angle = (a: M, b: M): number => { let s = 0; for (let i = 0; i < 9; i++) s += a[i] * b[i]; return (Math.acos(Math.max(-1, Math.min(1, (s - 1) / 2))) * 180) / Math.PI; };
export interface Quick { what: string; rate: number; id: string; t: number; clips: string }
/** Runs a year and gives for every joint the quickest moments; `who` picks the men that are worked out, `from` = seconds left out. */
export async function quickest(year: Year, seconds: number, who: (p: ManPose) => boolean, o: { from?: number; dtMs?: number; warm?: number; men?: Awaited<ReturnType<typeof module_>> } = {}): Promise<Quick[]> {
  const { men, crowd } = o.men ?? (await module_()), dt = (o.dtMs ?? 33) / 1000, was = new Map<string, { i: number; hip: number; q: Record<string, M>; clip: string }>(), out: Quick[] = []; let t0 = NaN; men.setYear!(year);
  run(year, seconds, (f, i) => {
    if (Number.isNaN(t0)) t0 = f.t; if (i * dt < (o.from ?? 0)) return; const some = f.men.filter(who); men.update({ ...f, men: some, dt } as StageFrame); const D = crowd.data;
    for (const p of some) {
      const m = men.dev.slotOf(p.id) as { slot: number; body: string; clip: string; plays: { clip: string; w: number }[] } | null; if (!m) continue; const r = m.slot * crowd.stride * 4, G = LEGS[m.body], hip = (at(D, r, G.L.hip)[1] + at(D, r, G.R.hip)[1]) / 2, T = new Map<number, M>(), of = (b: number) => T.get(b) ?? (T.set(b, turnOf(D, r + b * 12)), T.get(b)!), q: Record<string, M> = {};
      for (const [k, [a, b]] of Object.entries(JOINTS)) q[k] = b < 0 ? of(a) : rel(of(a), of(b)); const w = was.get(p.id);
      if (w && w.i === i - 1) { const clips = m.plays.map((x) => `${x.clip} ${x.w.toFixed(2)}`).join(" + "), t = i * dt, push = (what: string, rate: number, most: number) => { if (rate > most) out.push({ what, rate, id: p.id, t, clips }); }; push("height", Math.abs(hip - w.hip) / dt, 1); for (const k in q) push(k, angle(q[k], w.q[k]) / dt, 400); }
      was.set(p.id, { i, hip, q, clip: m.clip });
    }
  }, { dtMs: o.dtMs ?? 33, warm: o.warm });
  return out.sort((a, b) => b.rate - a.rate);
}
export interface Moment { id: string; t: number; clip: string; phase: string; /** Turn of the hips, degrees a second, over 0.1 s. */ turn: number; /** How far the knee lies ahead of the line from hip to ankle, along the way the foot points (m), where the leg is bent by more than 15 degrees; the worse leg. */ knee: number; /** Turn of the foot against the hips (degrees), the worse one. */ toes: number; /** Turn of a foot in the hall, degrees a second, the quicker one. */ swing: number; /** Shin out of the upright over a foot that stands flat (degrees). */ shin: number; /** With one foot on its way through the air: how far the middle of the body (hips and shoulders) is from the middle of the other foot, level (m); 0 with both feet down. */ over: number; /** Seconds the foot has been in the air. */ air: number; /** Way of hips, shoulders and head in the hall over the last second, the longest of the three (m). */ life: number }
/** Hips, knees and feet as drawn, picture by picture (33 ms). */
export async function strides(year: Year, seconds: number, who: (p: ManPose) => boolean, o: { from?: number; men?: Awaited<ReturnType<typeof module_>> } = {}): Promise<Moment[]> {
  const { men, crowd } = o.men ?? (await module_()), dt = 0.033, out: Moment[] = [], deg = 180 / Math.PI, wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180, sub = (a: M, b: M) => a.map((x, k) => x - b[k]), dot = (a: M, b: M) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: M) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, level = (a: M) => Math.hypot(a[0], a[2]);
  type Kept = { i: number; yaw: number; foot: M; ball: M[]; spots: M[]; air: number }; const past = new Map<string, Kept[]>(); men.setYear!(year);
  run(year, seconds, (f, i) => {
    if (i * dt < (o.from ?? 0)) return; const some = f.men.filter(who); men.update({ ...f, men: some, dt } as StageFrame); const D = crowd.data;
    for (const p of some) {
      const m = men.dev.slotOf(p.id) as { slot: number; body: string; clip: string } | null; if (!m) continue; const r = m.slot * crowd.stride * 4, P = (bone: number, v: V3): M => [...at(D, r + bone * 12, v)].map((x, k) => x + (k === 0 ? p.x : k === 2 ? p.z : 0)), S = (["L", "R"] as const).map((s) => { const g = LEGS[m.body][s], b = LEG_BONES[s], a = ARM_BONES[s]; return { hip: P(b.thigh, g.hip), knee: P(b.shin, g.knee), ankle: P(b.foot, g.ankle), heel: P(b.foot, g.heel), ball: P(b.toe, g.ball), shoulder: P(a.upper, ARMS[m.body][s].shoulder) }; });
      const x = sub(S[0].hip, S[1].hip), yaw = Math.atan2(-x[2], x[0]) * deg, feet = S.map((s) => { const v = sub(s.ball, s.heel); return Math.atan2(v[0], v[2]) * deg; }), mid = (...v: M[]) => [0, 1, 2].map((k) => v.reduce((a, q) => a + q[k], 0) / v.length), spots = [mid(S[0].hip, S[1].hip), S[0].shoulder, S[1].shoulder, P(NECK_BONES[2], NECK[m.body][2])];
      let l = past.get(p.id); if (!l || l[l.length - 1].i !== i - 1) past.set(p.id, (l = [])); const w = l[l.length - 3], h = l[l.length - 30];
      const flies = S.map((s, k) => !!w && Math.min(s.heel[1], s.ball[1]) > 0.03 && Math.hypot(...sub(s.ball, w.ball[k])) / (3 * dt) > 0.25), one = flies[0] !== flies[1], down = S[flies[0] ? 1 : 0], air = one ? (l[l.length - 1]?.air ?? 0) + dt : 0;
      let knee = 9, shin = 0; S.forEach((s, k) => { const a = unit(sub(s.ankle, s.hip)), t = sub(s.knee, s.hip), side = t.map((q, j) => q - a[j] * dot(t, a)), up = sub(s.knee, s.ankle), way = [Math.sin(feet[k] / deg), 0, Math.cos(feet[k] / deg)]; if (Math.acos(Math.min(1, dot(unit(t), unit(sub(s.ankle, s.knee))))) * deg > 15) knee = Math.min(knee, dot(side, way)); if (!flies[k] && Math.abs(s.heel[1] - s.ball[1]) < 0.035) shin = Math.max(shin, Math.atan2(level(up), up[1]) * deg); });
      if (w) out.push({ id: p.id, t: i * dt, clip: m.clip, phase: p.handling?.phase ?? p.action, turn: Math.abs(wrap(yaw - w.yaw)) / (3 * dt), knee, toes: Math.max(...feet.map((q) => Math.abs(wrap(q - yaw)))), swing: Math.max(...feet.map((q, k) => Math.abs(wrap(q - w.foot[k])))) / (3 * dt), shin, over: one ? level(sub(mid(...S.flatMap((s) => [s.hip, s.shoulder])), mid(down.heel, down.ball))) : 0, air, life: h ? Math.max(...spots.map((s, k) => { let a = 0; for (let j = l.length - 29; j < l.length; j++) a = Math.max(a, Math.hypot(...sub(l[j].spots[k], h.spots[k]))); return a; })) : 1 });
      l.push({ i, yaw, foot: feet, ball: S.map((s) => s.ball), spots, air }); if (l.length > 31) l.shift();
    }
  });
  return out;
}
/** Ways of the hips over the floor (m) of more than `most` between two pictures (33 ms), as drawn: of the men `who` names, and until a second and a half after. */
export async function leaps(year: Year, seconds: number, who: (p: ManPose) => boolean, most: number, o: { from?: number; men?: Awaited<ReturnType<typeof module_>> } = {}): Promise<{ men: number; far: { id: string; t: number; clip: string; way: number }[] }> {
  const { men, crowd } = o.men ?? (await module_()), dt = 0.033, far: { id: string; t: number; clip: string; way: number }[] = [], last = new Map<string, number>(), old = new Map<string, { i: number; x: number; z: number }>(); men.setYear!(year);
  run(year, seconds, (f, i) => {
    if (i * dt < (o.from ?? 0)) return; for (const p of f.men) if (who(p)) last.set(p.id, i);
    const some = f.men.filter((p) => i - (last.get(p.id) ?? -99) < 45); men.update({ ...f, men: some, dt } as StageFrame);
    for (const p of some) {
      const m = men.dev.slotOf(p.id) as { slot: number; body: string; plays: { clip: string }[] } | null; if (!m) continue; const r = m.slot * crowd.stride * 4, G = LEGS[m.body], a = at(crowd.data, r + LEG_BONES.L.thigh * 12, G.L.hip), b = at(crowd.data, r + LEG_BONES.R.thigh * 12, G.R.hip), o0 = r + crowd.h.bones * 12 + 40, w = { x: crowd.data[o0], z: crowd.data[o0 + 2] }, h = { i, x: (a[0] + b[0]) / 2 + w.x, z: (a[2] + b[2]) / 2 + w.z }, q = old.get(p.id);
      if (q && q.i === i - 1) { const way = Math.hypot(h.x - q.x, h.z - q.z); if (way > most) far.push({ id: p.id, t: i * dt, clip: m.plays.map((x) => x.clip).join("+"), way }); } old.set(p.id, h);
    }
  });
  return { men: last.size, far };
}
