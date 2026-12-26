// The same second must show the same man, however the visitor came to it: at 60, 30 or 10 pictures a second, or by a jump of the clock.
// Two things are told apart: where the choreography has him (place, facing, clip), and how he is drawn there (feet, hips, head).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { ManPose, StageFrame, Year } from "../../contract";
import { limbs } from "../../cars/test/clash";
import type { Picture } from "../../cars/test/contact";
import { Crowd } from "../../men/crowd";
import { createModule } from "../../men/index";
import { looksFor } from "../../men/looks";
import { playOf } from "../../men/timing";
import { OPENING } from "../tour";
import { Plant } from "./helpers";

const FILE = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin");
/** Drawn men are the men module's own, with all its history; the crowd holds 620. */
async function module(): Promise<ReturnType<typeof createModule>> {
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(readFileSync(FILE))) as typeof fetch; const t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  const crowd = await Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1); globalThis.fetch = real;
  const men = createModule(async () => crowd); await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0, 1, 0) }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never);
  men.dev.all = true; return men;
}
export interface Man { pose: ManPose; points: THREE.Vector3[]; /** Seconds he has been at this work and in this clip: a change of what the hands do fades for just under half a second, by the clock. */ since: number }
/** How men stood `seconds` after the opening, come to with pictures of `dt` over the last `run` seconds; dt 0 = by a jump. */
export async function at(year: Year, seconds: number, dt: number, run = 20): Promise<Map<string, Man>> {
  const men = await module(), P = new Plant(year), T = seconds, out = new Map<string, Man>(), key = new Map<string, { k: string; t: number; x: number; z: number; h: number }>(); men.setYear(year); P.seek(OPENING[year]); let t = 0, f: StageFrame;
  // everybody comes to the run by the same way
  while (t < T - run - 1e-6) { f = P.step(0.1); t += 0.1; note(f, t); }
  const N = dt ? Math.round(run / dt) : 0;
  for (let i = 1; i <= N; i++) { f = P.step(run / N); note(f, t + (i * run) / N); men.update({ ...f, dt: run / N }); }
  if (!dt) { for (let i = 0; i < run * 10; i++) { f = P.step(0.1); note(f, t + (i + 1) / 10); } men.update({ ...f!, dt: 1 / 30 }); }
  const C = men.dev.crowd, D = C.data, bone = (id: string, b: number, p: readonly number[], v: THREE.Vector3): THREE.Vector3 | null => {
    const s = men.dev.slotOf(id); if (!s) return null; const o = s.slot * C.stride * 4, q = o + b * 12, e = o + C.h.bones * 12 + 32 + 8, r = (i: number) => D[q + i] * p[0] + D[q + i + 1] * p[1] + D[q + i + 2] * p[2] + D[q + i + 3]; return v.set(r(0) + D[e], r(4) + D[e + 1], r(8) + D[e + 2]); };
  const pic = { body: (id: string) => men.dev.slotOf(id)?.body ?? null, bone } as unknown as Picture;
  for (const m of f!.men) { const L = limbs(pic, m.id); if (!L) continue; const get = (n: string) => L.filter((l) => l.name === n); out.set(m.id, { pose: { ...m }, since: T - (key.get(m.id)?.t ?? 0), points: [...get("foot").flatMap((l) => [l.a, l.b]), ...get("thigh").map((l) => l.a), get("head")[0].b] }); }
  return out;
  function note(f: StageFrame, t: number): void { for (const m of f.men) { const k = `${m.action} ${m.op} ${m.posture ?? ""} ${m.handling?.phase ?? ""} ${playOf(m, f.year, f.t, f.speed).clip}`, e = key.get(m.id); /* going with a car is no walk; who still turns has not arrived */ if (!e || e.k !== k || Math.hypot(m.x - e.x, m.z - e.z) > 0.15 * Math.max(t - e.t, 0.2) + 0.01 || Math.cos(m.heading - e.h) < Math.cos(0.02)) key.set(m.id, { k, t, x: m.x, z: m.z, h: m.heading }); } }
}
export interface Apart { id: string; op: string; /** Places given by the choreography (m), facing (rad). */ place: number; turn: number; other: boolean; feet: number; hips: number; head: number; /** He handles a part and is this much earlier or later in it (s): a crew lifts when its last man is there, and he comes a picture or two sooner or later. */ shift: number }
/** Men who are at their work at least `settled` seconds in both. */
export function apart(a: Map<string, Man>, b: Map<string, Man>, settled = 0.5): Apart[] {
  const out: Apart[] = [];
  for (const [id, p] of a) { const q = b.get(id); if (!q || p.pose.action !== "work" || p.since < settled || q.since < settled) continue; const d = (i: number, j: number) => { let m = 0; for (let k = i; k < j; k++) m = Math.max(m, p.points[k].distanceTo(q.points[k])); return m; }, w = p.pose.heading - q.pose.heading;
    out.push({ id, op: `${p.pose.op}`, place: Math.hypot(p.pose.x - q.pose.x, p.pose.z - q.pose.z), turn: Math.abs(w - 2 * Math.PI * Math.round(w / (2 * Math.PI))), other: q.pose.action !== p.pose.action || q.pose.op !== p.pose.op, feet: d(0, 4), hips: d(4, 6), head: d(6, 7), shift: p.pose.handling && q.pose.handling ? Math.abs(p.since - q.since) : 0 }); }
  return out;
}
