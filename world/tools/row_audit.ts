// crowd w02 (D175 open item, "W02's dark merged row"): audits a row of men in a who record (tools/who.ts) against the
// model, not the picture. For the simulated men in view, nearest first: pitch between neighbours on the same row (world
// XZ, compare magneto.A.station.spacing), clip and clip phase (t / clip duration), per-man stance yaw (crowd.ts
// stanceYaw, re-derived here because crowd.ts needs Vite), body, outfit, torso colour, coat-tone factor and headwear
// from the same draw as the runtime (decodeWorker, plant state of the record). Then the draw itself over ids w1..wN:
// Kolmogorov-Smirnov distance of the outfit unit from uniform, its lag-1 autocorrelation over consecutive ids, the
// realised dark-jacket share against the state's weights, and the longest run of consecutive dark jackets.
// A diagnostic: never part of a score.
//   npx tsx world/tools/row_audit.ts build/w02/main/who/W02_A_t1800.who.json [--n 12] [--ids 5000]
import { readFileSync } from "node:fs";
import { coatTone, decodeWorker, type VariantTables } from "../src/workerVariant";

interface WhoMan { id: string; bg: boolean; body: string; clip: string; t: number; pos: [number, number, number]; d: number }
const file = process.argv[2];
if (!file) throw new Error("usage: row_audit.ts <who.json> [--n 12] [--ids 5000]");
const arg = (k: string, def: number): number => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? Number(process.argv[i + 1]) : def; };
const who = JSON.parse(readFileSync(file, "utf8")) as { state: string; men: WhoMan[] };
const V = JSON.parse(readFileSync("assets/char/char.worker.variants.json", "utf8")) as VariantTables;
const A = JSON.parse(readFileSync("assets/char/char.worker.anim.json", "utf8")) as { clips: Record<string, { duration_s: number }> };

const fnv = (s: string): number => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
const fm = (h: number): number => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16; return h >>> 0; };
/** crowd.ts stanceYaw (STANCE_YAW_DEG 4), degrees. */
const stanceYawDeg = (id: string): number => (2 * (fm((fnv(id) ^ 0x5bd1e995) >>> 0) / 4294967296) - 1) * 4;
const dark = (outfit: string): boolean => outfit === "jacket" || outfit === "jacket_apron";

const men = who.men.filter((m) => !m.bg).sort((a, b) => a.d - b.d).slice(0, arg("n", 12));
console.log(`state ${who.state}; ${men.length} nearest simulated men`);
console.log("id    pitch_m  body clip                          phase  yaw_deg outfit           torso    coat  head");
let prev: WhoMan | null = null;
for (const m of men) {
  const l = decodeWorker(m.id, V, who.state);
  const dur = A.clips[m.clip]?.duration_s ?? NaN;
  const pitch = prev ? Math.hypot(m.pos[0] - prev.pos[0], m.pos[2] - prev.pos[2]).toFixed(4) : "-";
  console.log([m.id.padEnd(5), String(pitch).padEnd(8), m.body.padEnd(4), m.clip.padEnd(29), (m.t / dur).toFixed(2).padEnd(6),
    stanceYawDeg(m.id).toFixed(1).padStart(6) + " ", l.outfit.padEnd(16), l.colours.torso_upper, dark(l.outfit) ? coatTone(m.id).toFixed(2) : "  - ", l.headwear].join(" "));
  prev = m;
}
const N = arg("ids", 5000);
const fi = V.fields.indexOf("outfit");
const us = Array.from({ length: N }, (_, k) => fm((fnv(`w${k + 1}`) ^ (Math.imul(fi + 1, 0x9e3779b9) >>> 0)) >>> 0) / 4294967296);
const s = [...us].sort((a, b) => a - b);
let D = 0;
s.forEach((x, i) => { D = Math.max(D, Math.abs(x - (i + 1) / N), Math.abs(x - i / N)); });
const mean = us.reduce((a, b) => a + b, 0) / N;
let cov = 0, vr = 0;
for (let i = 0; i < N; i++) { vr += (us[i] - mean) ** 2; if (i) cov += (us[i] - mean) * (us[i - 1] - mean); }
const w = V.outfitWeightsByState?.[who.state] ?? {};
const tot = Object.values(w).reduce((a, b) => a + b, 0);
const want = ((w.jacket ?? 0) + (w.jacket_apron ?? 0)) / (tot || 1);
let nd = 0, run = 0, maxRun = 0;
for (let k = 1; k <= N; k++) { if (dark(decodeWorker(`w${k}`, V, who.state).outfit)) { nd++; run++; maxRun = Math.max(maxRun, run); } else run = 0; }
console.log(`outfit unit over w1..w${N}: KS D ${D.toFixed(4)} (5 % critical ${(1.36 / Math.sqrt(N)).toFixed(4)}), lag-1 autocorrelation ${(cov / vr).toFixed(4)}`);
console.log(`dark jacket share over w1..w${N}: ${((100 * nd) / N).toFixed(1)} % (weights ${(100 * want).toFixed(1)} %), longest run of consecutive ids ${maxRun}`);
