// Chooses the pictures of the man's day (world/stage/story/scenes.ts, row 11; D620) and writes them to world/stage/story/stream.json: seconds of the plant, nothing else.
//
//   npx tsx tools/stage_stream.ts            plays the whole shift once (some ten minutes) into build/stream/, then chooses
//
// The chain never stands still: a car's place comes back every ROUND seconds. Picture k shows the line STEP seconds of its round further on than picture k-1, but as it was one or more cars
// later. So the cars go by in one even movement while the hours leap. For every picture several cars would do; that one is taken in which the men stand most nearly as in the picture before
// (our man first, the near before the far). No pose, time, crew or order is changed, and no picture is taken for what he does in it: he waits as large a share of them as he waits in the shift.
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Plant } from "../world/stage/core/test/helpers";
import { DAYEYE, HERO, STREAM as S } from "../world/stage/story/scenes";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), DIR = join(REPO, "build/stream"), SEEN = join(DIR, "shift.jsonl"), GRID = 0.25, LINE = 247.79;
type Man = [id: string, x: number, z: number, heading: number, action: string, part: string, phase: string, carries: string];
interface Seen { t: number; men: Map<string, Man>; cars: [number, number][] }

async function play(from: number, to: number): Promise<void> {
  mkdirSync(DIR, { recursive: true }); const p = new Plant("1914"), w = createWriteStream(`${SEEN}.part`); p.seek(from, 30, 0.1); let n = 0;
  for (let t = from; t <= to; t += GRID) {
    const f = p.to(t), men = f.men.filter((m) => m.x > 235 && m.x < 256 && m.z > -136 && m.z < -95).map((m) => [m.id, +m.x.toFixed(2), +m.z.toFixed(2), +m.heading.toFixed(2), m.action, m.handling?.part ?? "", m.handling?.phase ?? "", m.carrying ?? ""]);
    w.write(`${JSON.stringify([t, men, f.cars.filter((c) => Math.abs(c.x - LINE) < 0.6 && c.z < -95).map((c) => [c.id, +c.z.toFixed(3)])])}\n`); if (++n % 1000 === 0) await new Promise((r) => setImmediate(r));
  }
  await new Promise<void>((r) => w.end(r)); renameSync(`${SEEN}.part`, SEEN);
}

/** How unlike two pictures are to the eye: each man by how large he is in it, our man most. */
function unlike(a: Seen, b: Seen): number {
  let sum = 0; for (const [id, m] of b.men) {
    const d2 = (m[1] - DAYEYE[0]) ** 2 + (m[2] - DAYEYE[2]) ** 2 + 1.5, w = (id === HERO["1914"] ? 8 : 1) * Math.min(3, 12 / d2) /* who stands close before the eye fills a tenth of the picture */, q = a.men.get(id); if (!q) { sum += w; continue; }
    sum += w * (Math.min(1, Math.hypot(m[1] - q[1], m[2] - q[2]) / 0.8) + 0.3 * Math.abs(Math.sin((m[3] - q[3]) / 2)) + (m[4] === q[4] ? 0 : 0.5) + (m[5] === q[5] ? 0 : 0.25) + (m[7] === q[7] ? 0 : 0.25));
  }
  for (const m of b.men.values()) { const x = m[1] - DAYEYE[0], z = m[2] - DAYEYE[2], off = Math.atan2(x, z) - Math.atan2(DAYEYE[3] - DAYEYE[0], DAYEYE[5] - DAYEYE[2]); if (Math.hypot(x, z) < 1.8 && Math.abs(off) < 0.8 && m[0] !== HERO["1914"]) sum += 6; } // somebody crosses close before the eye: a wall of cloth for a tenth of a second
  return sum;
}

const first = S.from, last = S.to, n = S.pictures, steps = S.steps; // of the plan in scenes.ts
if (!existsSync(SEEN)) await play(Math.floor(first) - 1, Math.ceil(last) + 1);
// round of the line at each picture, without the leaps
const on = steps(), all = on[n - 1], rounds = Math.round((last - first - all) / S.round); if (Math.abs(first + all + rounds * S.round - last) > 0.3) throw new Error(`the last picture would miss its place on the line by ${(first + all + rounds * S.round - last).toFixed(2)} s: change a step`);
const want = (k: number): number => rounds * S.leapt(k), cand = (k: number): number[] => { const c: number[] = []; if (k < S.open) return [0]; if (k === n - 1) return [rounds]; for (let i = Math.max(0, Math.round(want(k) - S.loose)); i <= Math.min(rounds, Math.round(want(k) + S.loose)); i++) c.push(i); return c; };
const need = new Map<number, Seen | null>(), at = (k: number, c: number): number => first + on[k] + c * S.round, key = (t: number): number => Math.round(t / GRID); for (let k = 0; k < n; k++) for (const c of cand(k)) need.set(key(at(k, c)), null);
for await (const l of createInterface({ input: createReadStream(SEEN) })) { const i = l.indexOf(","), k = key(Number(l.slice(1, i))); if (!need.has(k)) continue; const [t, men, cars] = JSON.parse(l) as [number, Man[], [number, number][]]; need.set(k, { t, men: new Map(men.map((m) => [m[0], m])), cars }); }
const seen = (k: number, c: number): Seen => { const s = need.get(key(at(k, c))); if (!s) throw new Error(`nothing seen at ${at(k, c)}`); return s; };
let best = new Map<number, { cost: number; way: number[] }>([[0, { cost: 0, way: [0] }]]);
for (let k = 1; k < n; k++) {
  const now = new Map<number, { cost: number; way: number[] }>(); for (const c of cand(k)) for (const [b, w] of best) { const leap = c - b; if (leap < (k > S.open + 2 ? 1 : 0) || leap > S.most) continue; const cost = w.cost + unlike(seen(k - 1, b), seen(k, c)) + 0.02 * (c - want(k)) ** 2, old = now.get(c); if (!old || cost < old.cost) now.set(c, { cost, way: [...w.way, c] }); }
  if (!now.size) throw new Error(`no way on at picture ${k}`); best = now;
}
const way = best.get(rounds)!, out = way.way.map((c, k) => +at(k, c).toFixed(2));
const sum = (w: number[]): number => w.reduce((a, c, k) => (k ? a + unlike(seen(k - 1, w[k - 1]), seen(k, c)) : 0), 0), plain = on.map((_, k) => (k < S.open ? 0 : Math.round(want(k)))), did: Record<string, number> = {}; for (const [k, c] of way.way.entries()) { const m = seen(k, c).men.get(HERO["1914"])!; const d = m[6] || m[4]; did[d] = (did[d] ?? 0) + 1; }
writeFileSync(join(REPO, "world/stage/story/stream.json"), `${JSON.stringify(out)}\n`);
console.log(`${n} pictures of ${new Set(way.way).size} rounds, ${(all / S.round).toFixed(1)} rounds of the line to be seen; unlike: ${sum(way.way).toFixed(0)}, by the clock alone ${sum(plain).toFixed(0)}; he: ${JSON.stringify(did)}`);
