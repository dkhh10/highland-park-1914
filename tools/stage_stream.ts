// Chooses the pictures of the man's day (world/stage/story/scenes.ts, "shift" and "scored"; D620, D663, D681) and writes them to world/stage/story/stream.json: seconds of the plant, nothing else.
//
//   npx tsx tools/stage_stream.ts            plays the whole shift once (some ten minutes) into build/stream/, then chooses
//
// The chain never stands still: a car's place comes back every ROUND seconds. The pictures run on thirty a second, and the line with them; now and then they leap by whole rounds to a later
// hour (D640), so the line goes on evenly through the leap. The way with the fewest and least visible leaps is taken: near the clock, the men standing most nearly as before (our man first),
// nobody between the eye and him. No pose, time, crew or order is changed.
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Plant } from "../world/stage/core/test/helpers";
import { DAY, line, onward, ROUND, SHIFT, sweep, turning, TURNS } from "../world/stage/story/day";
import { along } from "../world/stage/story/scene";
import { HERO, SCENES } from "../world/stage/story/scenes";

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

/** How unlike two pictures are to the eye at (x, y, z): each man by how large he is in it, our man most. */
type Eye = readonly [number, number, number]; const US = HERO["1914"];
function unlike(a: Seen, b: Seen, e: Eye): number {
  let sum = 0; for (const [id, m] of b.men) {
    const d2 = (m[1] - e[0]) ** 2 + (m[2] - e[2]) ** 2 + (e[1] - 1) ** 2, w = (id === US ? 8 : 1) * Math.min(3, 20 / d2), q = a.men.get(id); if (!q) { sum += w; continue; }
    sum += w * (Math.min(1, Math.hypot(m[1] - q[1], m[2] - q[2]) / 0.8) + 0.3 * Math.abs(Math.sin((m[3] - q[3]) / 2)) + (m[4] === q[4] ? 0 : 0.5) + (m[5] === q[5] ? 0 : 0.25) + (m[7] === q[7] ? 0 : 0.25));
  }
  return sum;
}
/** Another man stands between the eye and him. */
const covered = (s: Seen, e: Eye): boolean => { const m = s.men.get(US)!, dx = m[1] - e[0], dz = m[2] - e[2], d2 = dx * dx + dz * dz; for (const [id, o] of s.men) { if (id === US) continue; const u = ((o[1] - e[0]) * dx + (o[2] - e[2]) * dz) / d2; if (u > 0.1 && u < 0.9 && e[1] + (1.1 - e[1]) * u < 1.85 /* not over his head */ && Math.hypot(o[1] - e[0] - u * dx, o[2] - e[2] - u * dz) < 0.25) return true; } return false; };
const idle = (s: Seen): boolean => { const m = s.men.get(US)!; return m[4] === "wait" && !m[6]; };

if (!existsSync(SEEN)) await play(SHIFT.from, Math.ceil(SHIFT.from + (SHIFT.ends - SHIFT.starts) * 3600) + 1);
const LAST = SHIFT.from + (SHIFT.ends - SHIFT.starts) * 3600, key = (t: number): number => Math.round(t / GRID);
interface Run { id: "shift" | "scored"; n: number; /** So many of them show men. */ men: number; from: number; /** The line: seconds it has gone on. */ on: number[]; /** Rounds the clock would have leapt by then. */ want: number[]; /** So far from that it may be. */ loose: (k: number) => number; eye: (k: number) => Eye; /** The last one is so many rounds on. */ end?: number }
const sec = (k: number): number => k * DAY.each, eyeOf = (id: string) => (k: number): Eye => along(SCENES.find((q) => q.id === id)!.camera as never, sec(k)) as unknown as Eye;
const N = Math.round(DAY.alone / DAY.each), M = Math.round(TURNS.runs / DAY.each), to = (n: number, f: (s: number) => number): number[] => Array.from({ length: n }, (_, k) => f(sec(k)));
const scored: Run = { id: "scored", n: N, men: Math.round(DAY.men / DAY.each), from: DAY.from, on: to(N, line), want: to(N, (s) => (sweep(s) - DAY.from - line(s)) / ROUND), loose: (k) => Math.min(12, 0.5 + 0.35 * scored.want[k]), eye: eyeOf("scored") };
const A = TURNS.from + TURNS.life, shift: Run = { id: "shift", n: M, men: M, from: A, on: to(M, onward), want: to(M, (s) => (SHIFT.from + (turning(s) - SHIFT.starts) * 3600 - A - onward(s)) / ROUND), loose: () => 12, eye: eyeOf("shift"), end: TURNS.leapt };
const at = (r: Run, k: number, c: number): number => r.from + r.on[k] + c * ROUND;
const cand = (r: Run, k: number): number[] => { if (!k) return [0]; if (k === r.n - 1 && r.end !== undefined) return [r.end]; const c: number[] = []; for (let i = Math.max(0, Math.round(r.want[k] - r.loose(k))); i <= Math.min(r.end ?? Infinity, Math.round(r.want[k] + r.loose(k))); i++) if (at(r, k, i) < LAST) c.push(i); return c; };
const need = new Map<number, Seen | null>(); for (const r of [shift, scored]) for (let k = 0; k < r.n; k++) for (const c of cand(r, k)) need.set(key(at(r, k, c)), null);
/** His way, for knot.ts: a step for every six centimetres he has gone: quarters of a second, and centimetres along x and z. */
const steps: number[] = []; let from: number[] | null = null, l: number[] = [];
for await (const row of createInterface({ input: createReadStream(SEEN) })) {
  const [t, men, cars] = JSON.parse(row) as [number, Man[], [number, number][]], k = key(t); if (need.has(k)) need.set(k, { t, men: new Map(men.map((m) => [m[0], m])), cars });
  const m = men.find((q) => q[0] === US); if (!m || t > LAST) continue; const q = [Math.round(t * 4), Math.round(m[1] * 100), Math.round(m[2] * 100)]; if (!from) { from = l = q; continue; }
  while (q[0] - l[0] >= 250) { steps.push(250, 0, 0); l = [l[0] + 250, l[1], l[2]]; } if (Math.hypot(q[1] - l[1], q[2] - l[2]) >= 6) { steps.push(q[0] - l[0], (q[1] - l[1]) & 255, (q[2] - l[2]) & 255); l = q; }
}
writeFileSync(join(REPO, "world/stage/story/way14.json"), `${JSON.stringify({ from, steps: Buffer.from(steps).toString("base64") })}\n`);
const seen = (r: Run, k: number, c: number): Seen => { const s = need.get(key(at(r, k, c))); if (!s) throw new Error(`nothing seen at ${at(r, k, c)}`); return s; };
// the cheapest way through all pictures. To go on in the same minutes costs nothing: that is how he and the others move. A leap costs what the eye sees of it
const LEAP = Number(process.env.LEAP ?? 2);
function choose(r: Run): number[] {
  let best = new Map<number, { cost: number; way: number[] }>([[0, { cost: 0, way: [0] }]]);
  for (let k = 1; k < r.n; k++) {
    const now = new Map<number, { cost: number; way: number[] }>(); for (const c of cand(r, k)) { const own = 0.5 * ((c - r.want[k]) / 12) ** 2 + (covered(seen(r, k, c), r.eye(k)) ? 1 : 0); for (const [b, w] of best) { if (c < b) continue; const cost = w.cost + own + (c === b ? 0 : LEAP + (idle(seen(r, k - 1, b)) && idle(seen(r, k, c)) ? 0 : 6) /* not while he works */ + unlike(seen(r, k - 1, b), seen(r, k, c), r.eye(k))), old = now.get(c); if (!old || cost < old.cost) now.set(c, { cost, way: [...w.way, c] }); } }
    if (!now.size) throw new Error(`${r.id}: no way on at picture ${k}`); best = now;
  }
  const way = [...best.values()].reduce((a, b) => (b.cost < a.cost ? b : a)).way, leaps = way.flatMap((c, k) => (k && c !== way[k - 1] ? [`${sec(k).toFixed(2)} s: ${c - way[k - 1]}${idle(seen(r, k - 1, way[k - 1])) && idle(seen(r, k, c)) ? "" : " at work"}`] : [])), waits = way.slice(0, r.men).filter((c, k) => idle(seen(r, k, c))).length;
  console.log(`${r.id}: ${r.n} pictures, ${r.men} with men, ${(r.on[r.men - 1] / ROUND).toFixed(1)} rounds of the line; he waits in ${((100 * waits) / r.men).toFixed(0)} %; farthest from the clock ${Math.max(...way.slice(0, r.men).map((c, k) => (Math.abs(c - r.want[k]) * ROUND) / 60)).toFixed(0)} minutes; leaps, in rounds: ${leaps.join(", ")}`);
  return way.map((c, k) => +at(r, k, c).toFixed(3));
}
writeFileSync(join(REPO, "world/stage/story/stream.json"), `${JSON.stringify({ shift: choose(shift), scored: choose(scored) })}\n`);
