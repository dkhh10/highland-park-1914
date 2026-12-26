// How fast the joints of the men really move as drawn: hips up and down (m/s), hip, knee, shoulder and elbow about themselves (degrees a second, against the bone they hang on).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { ManPose, StageFrame, Year } from "../../contract";
import { run } from "../../core/test/helpers";
import { Crowd } from "../crowd";
import { createModule } from "../index";
import { looksFor } from "../looks";
import { ARM_BONES, LEG_BONES, LEGS } from "../palm";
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
