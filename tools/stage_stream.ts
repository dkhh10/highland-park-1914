// Chooses the pictures of the man's day (world/stage/story/scenes.ts, row 11; D620) and writes them to world/stage/story/stream.json: seconds of the plant, nothing else.
//
//   npx tsx tools/stage_stream.ts            plays the whole shift once (some ten minutes) into build/stream/, then chooses
//
// The chain never stands still: a car's place comes back every ROUND seconds. The pictures run on thirty a second, and the line with them; now and then they leap by whole rounds to a later
// hour (D640), so the line goes on evenly through the leap. The way with the fewest and least visible leaps is taken: near the clock, the men standing most nearly as before (our man first),
// nobody between the eye and him. While his wife speaks, pictures in which he waits are avoided; what that leaves out is said in STORY_NOTE. No pose, time, crew or order is changed.
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Plant } from "../world/stage/core/test/helpers";
import { DAY, line, PACE, ROUND, SHIFT, sweep } from "../world/stage/story/day";
import { along } from "../world/stage/story/scene";
import { DAYEYE, HERO, SCENES } from "../world/stage/story/scenes";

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

if (!existsSync(SEEN)) await play(Math.floor(DAY.from) - 1, Math.ceil(SHIFT.from + (SHIFT.ends - SHIFT.starts) * 3600) + 1);
// picture k: second of both takes, place of the line (s of a round, going on), and how many rounds the clock would have leapt by then
const nA = Math.round(DAY.flows / DAY.each), nB = Math.round(DAY.alone / DAY.each), N = nA + nB, sec = (k: number): number => k * DAY.each, on = Array.from({ length: N }, (_, k) => line(sec(k))), want = (k: number): number => (sweep(sec(k)) - DAY.from - on[k]) / ROUND;
const LAST = SHIFT.from + (SHIFT.ends - SHIFT.starts) * 3600, loose = (k: number): number => (k < nA ? 3 : 12), eye = (k: number): Eye => (k < nA ? DAYEYE : (along(SCENES.find((q) => q.id === "scored")!.camera as never, sec(k - nA)) as unknown as Eye));
const at = (k: number, c: number): number => DAY.from + on[k] + c * ROUND, key = (t: number): number => Math.round(t / GRID);
const cand = (k: number): number[] => { if (sec(k) < DAY.open) return [0]; const c: number[] = []; for (let i = Math.max(0, Math.round(want(k) - loose(k))); i <= Math.round(want(k) + loose(k)); i++) if (at(k, i) < LAST) c.push(i); return c; };
const need = new Map<number, Seen | null>(); for (let k = 0; k < N; k++) for (const c of cand(k)) need.set(key(at(k, c)), null);
/** His way, for knot.ts: a step for every six centimetres he has gone: quarters of a second, and centimetres along x and z. */
const steps: number[] = []; let from: number[] | null = null, l: number[] = [];
for await (const row of createInterface({ input: createReadStream(SEEN) })) {
  const [t, men, cars] = JSON.parse(row) as [number, Man[], [number, number][]], k = key(t); if (need.has(k)) need.set(k, { t, men: new Map(men.map((m) => [m[0], m])), cars });
  const m = men.find((q) => q[0] === US); if (!m || t > LAST) continue; const q = [Math.round(t * 4), Math.round(m[1] * 100), Math.round(m[2] * 100)]; if (!from) { from = l = q; continue; }
  while (q[0] - l[0] >= 250) { steps.push(250, 0, 0); l = [l[0] + 250, l[1], l[2]]; } if (Math.hypot(q[1] - l[1], q[2] - l[2]) >= 6) { steps.push(q[0] - l[0], (q[1] - l[1]) & 255, (q[2] - l[2]) & 255); l = q; }
}
writeFileSync(join(REPO, "world/stage/story/way14.json"), `${JSON.stringify({ from, steps: Buffer.from(steps).toString("base64") })}\n`);
const seen = (k: number, c: number): Seen => { const s = need.get(key(at(k, c))); if (!s) throw new Error(`nothing seen at ${at(k, c)}`); return s; };
// the cheapest way through all pictures. To go on in the same minutes costs nothing: that is how he and the others move. A leap costs what the eye sees of it
const LEAP = Number(process.env.LEAP ?? 2), says = (k: number): boolean => sec(k) >= DAY.says[0] && sec(k) <= DAY.says[1];
let best = new Map<number, { cost: number; way: number[] }>([[0, { cost: 0, way: [0] }]]);
for (let k = 1; k < N; k++) {
  const now = new Map<number, { cost: number; way: number[] }>(); for (const c of cand(k)) { const own = 0.5 * ((c - want(k)) / loose(k)) ** 2 + (says(k) && idle(seen(k, c)) ? 6 : says(k) && seen(k, c).men.get(US)![4] === "wait" ? 1.5 : 0) /* he stands and holds a wheel */ + (covered(seen(k, c), eye(k)) ? 1 : 0) + (k >= nA && sec(k - nA) < DAY.once && c !== Math.round(want(nA)) ? 99 : 0); for (const [b, w] of best) { if (c < b) continue; const cost = w.cost + own + (c === b ? 0 : LEAP + unlike(seen(k - 1, b), seen(k, c), eye(k))), old = now.get(c); if (!old || cost < old.cost) now.set(c, { cost, way: [...w.way, c] }); } }
  if (!now.size) throw new Error(`no way on at picture ${k}`); best = now;
}
const way = [...best.values()].reduce((a, b) => (b.cost < a.cost ? b : a)).way, out = way.map((c, k) => +at(k, c).toFixed(2)), cuts = way.filter((c, k) => k && c !== way[k - 1]).length, waits = way.map((c, k) => idle(seen(k, c)));
writeFileSync(join(REPO, "world/stage/story/stream.json"), `${JSON.stringify({ flows: out.slice(0, nA), scored: out.slice(nA) })}\n`);
const share = (a: number, b: number): string => `${((100 * waits.slice(a, b).filter(Boolean).length) / (b - a)).toFixed(0)} %`;
console.log(`${nA} + ${nB} pictures, pace ${PACE.toFixed(1)}, ${cuts} leaps (${way.filter((c, k) => k && k < nA && c !== way[k - 1]).length} in the first take), ${(on[nA - 1] / ROUND).toFixed(1)} and ${((on[N - 1] - on[nA]) / ROUND).toFixed(1)} rounds of the line; he waits in ${share(0, nA)} of the first take, ${share(240, 330)} while she speaks, ${share(0, 240)} before; farthest from the clock ${Math.max(...way.map((c, k) => (k < nA ? Math.abs(c - want(k)) * ROUND / 60 : 0))).toFixed(0)} and ${Math.max(...way.map((c, k) => (k >= nA && k < nA + 144 ? Math.abs(c - want(k)) * ROUND / 60 : 0))).toFixed(0)} minutes`);
