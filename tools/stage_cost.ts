// What one picture of the plant costs the processor, without a browser: the choreography of a year, and the men drawn from it, apart from each other; and a fingerprint of all they give.
//
//   tools/test_lock.sh cost npx tsx tools/stage_cost.ts --out build/cost/before.json      a change of the code that must not change what is seen: run before and after,
//   npx tsx tools/stage_cost.ts --compare build/cost/before.json build/cost/after.json    then every picture of both must be the same to the last bit
//   ... --heap build/cost/a.heapprofile       who allocates in the pictures (not in what leads up to them)
//   ... --only 1913 --what life|fast|beats|jump --men 0 --plain (no fingerprints: times only)
//
// Times are processor time of this thread (load on the machine counts little, but not nothing); allocated bytes are V8's own count.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Session } from "node:inspector/promises";
import { getHeapStatistics } from "node:v8";
import type { StageFrame, Year } from "../world/stage/contract";
import { Beats } from "../world/stage/core/beat";
import { Plant } from "../world/stage/core/test/helpers";
import * as THREE from "three/webgpu";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";

const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
interface Run { year: Year; what: string; pictures: number; choreo: number[]; men: number[]; bytes: [number, number]; prints: string[] }

if (process.argv.includes("--compare")) {
  const i = process.argv.indexOf("--compare"), [a, b] = [1, 2].map((k) => JSON.parse(readFileSync(process.argv[i + k], "utf8")) as Run[]); let bad = 0, n = 0;
  for (const r of a) { const q = b.find((x) => x.year === r.year && x.what === r.what); if (!q || q.prints.length !== r.prints.length || !r.prints.length) { console.log(`${r.year} ${r.what}: not in both`); bad++; continue; }
    const first = r.prints.findIndex((p, k) => p !== q.prints[k]), off = r.prints.filter((p, k) => p !== q.prints[k]).length; n += r.prints.length; bad += off; console.log(`${r.year} ${r.what}: ${r.prints.length} pictures, ${off ? `${off} differ, the first is number ${first}: ${r.prints[first]} against ${q.prints[first]}` : "all the same"}`); }
  console.log(`${n} pictures compared, ${bad} differ`); process.exit(bad ? 1 : 0);
}

/** Pictures of a run: seconds of the plant from, how many, plant seconds in each; how the clock is driven. The ones of the story, about: 1x, sixty times as fast from above, on beats, and jumps. */
/** The eye of the story from above. */
const camera = new THREE.PerspectiveCamera(60, 1.78, 0.05, 400); camera.position.set(244.6, 3.4, -118.6); camera.lookAt(243.1, 0.3, -128.6);
async function module(): Promise<ReturnType<typeof createModule>> {
  const real = globalThis.fetch, file = resolve(import.meta.dirname, "../assets/stage/men/crowd.bin"), t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  globalThis.fetch = (async () => new Response(readFileSync(file))) as typeof fetch; const crowd = await Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1); globalThis.fetch = real;
  const men = createModule(async () => crowd); await men.init({ camera, scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.6, 0.7, 0.2).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never); return men;
}
const RUNS: Record<string, { from: Record<Year, number>; n: number; step: number; /** Every man worked out in full, hands and feet. */ all?: true; /** The visitor walks among them. */ guest?: true }> = {
  life: { from: { "1913": 600, "1914": 330 }, n: 1200, step: 1 / 60 },
  fast: { from: { "1913": 780, "1914": 330 }, n: 420, step: 1 },
  beats: { from: { "1913": 700, "1914": 260 }, n: 900, step: 1 / 30 },
  guest: { from: { "1913": 640, "1914": 400 }, n: 900, step: 1 / 30, guest: true },
  hands: { from: { "1913": 710, "1914": 500 }, n: 300, step: 1 / 15, all: true },
  jump: { from: { "1913": 200, "1914": 900 }, n: 60, step: 25 },
};
const cpu = (): number => { const u = (process as unknown as { threadCpuUsage(): { user: number; system: number } }).threadCpuUsage(); return (u.user + u.system) / 1000; };
const heap = (): number => (getHeapStatistics() as unknown as { total_allocated_bytes?: number }).total_allocated_bytes ?? NaN;
const plain = process.argv.includes("--plain"), out: Run[] = [];
const at = (v: number[], f: number) => [...v].sort((p, q) => p - q)[Math.min(v.length - 1, Math.floor(v.length * f))] ?? 0;

for (const year of ["1913", "1914"] as Year[]) for (const what of Object.keys(RUNS)) {
  if (!arg("only", year).includes(year) || !arg("what", what).includes(what)) continue;
  const { from, n, step, all, guest } = RUNS[what], P = new Plant(year), men = arg("men", "1") === "0" ? null : await module(), r: Run = { year, what, pictures: n, choreo: [], men: [], bytes: [0, 0], prints: [] };
  P.seek(from[year], 20, 0.1);
  if (men) { men.setYear(year); men.dev.all = !!all; }
  if (what === "beats") P.beats(new Beats([{ from: from[year], to: from[year] + 600, step: 1 / 30, state: 0.1 }], P.origin)); else P.director.finest = what === "fast" ? 1.2 : 0;
  // the choreography alone: what the simulation itself costs is spent in its worker
  const d = P.director, spent = { ms: 0, bytes: 0 }, wrap = (k: "frame" | "setView"): void => { const f = (d[k] as (...a: unknown[]) => unknown).bind(d); (d as unknown as Record<string, unknown>)[k] = (...a: unknown[]) => { const h = heap(), t = cpu(), x = f(...a); spent.ms += cpu() - t; spent.bytes += heap() - h; return x; }; };
  if (what !== "beats") { wrap("frame"); wrap("setView"); }
  const heapTo = arg("heap", ""), session = heapTo ? new Session() : null; if (session) { session.connect(); await session.post("HeapProfiler.startSampling", { samplingInterval: 32768, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true } as never); }
  let t = P.t;
  for (let i = 0; i < n; i++) {
    if (guest) P.director.guest = { x: 244.9 + 0.8 * Math.sin(i / 90), z: -96 - i * 0.03 };
    t += step; spent.ms = spent.bytes = 0; const h = heap(), c = cpu(), f: StageFrame = what === "beats" ? P.toBeat(t) : P.to(t); if (what === "beats") { spent.ms = cpu() - c; spent.bytes = heap() - h; }
    r.choreo.push(spent.ms); r.bytes[0] += spent.bytes / n; const g: StageFrame = { ...f, dt: 1 / 60, speed: what === "fast" ? 60 : 1 };
    if (men) { const h2 = heap(), c2 = cpu(); men.update(g); r.men.push(cpu() - c2); r.bytes[1] += (heap() - h2) / n; }
    if (!plain) { const H = createHash("sha1"); H.update(JSON.stringify(f)); const a = H.digest("hex").slice(0, 10); let b = ""; if (men) { const M = men.dev.crowd as unknown as { data: Float32Array }; b = createHash("sha1").update(new Uint8Array(M.data.buffer, M.data.byteOffset, M.data.byteLength)).digest("hex").slice(0, 10); } r.prints.push(`${a} ${b}`); }
  }
  if (session) { writeFileSync(heapTo.replace(/(\.\w+)$/, `_${year}_${what}$1`), JSON.stringify((await session.post("HeapProfiler.stopSampling")).profile)); session.disconnect(); }
  out.push(r); const s = (v: number[]) => (v.length ? `mean ${(v.reduce((p, q) => p + q, 0) / v.length).toFixed(2)}, half ${at(v, 0.5).toFixed(2)}, 95 % ${at(v, 0.95).toFixed(2)}, most ${at(v, 1).toFixed(1)} ms` : "-");
  console.log(`${year} ${what}: choreography ${s(r.choreo)}, ${(r.bytes[0] / 1024).toFixed(0)} KB; men ${s(r.men)}, ${(r.bytes[1] / 1024).toFixed(0)} KB a picture`);
}
if (arg("out", "")) { const f = resolve(arg("out", "")); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(out)); }

