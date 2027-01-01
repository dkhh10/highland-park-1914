// The ways of all men of 1914 before the moment at which the story first shows them (rows 7; D670): for as long a time of the plant as the web of 1913 is drawn before it, taken down by the same rule (trace/index.ts, follow).
//   npx tsx tools/stage_ways14.ts      writes world/stage/story/ways14.json; again after every change of LEAVES, FIRST14 or of the length of rows 3 to 5 (story.test.ts holds the two together)
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Plant } from "../world/stage/core/test/helpers";
import { FIRST14, HERO, WEB } from "../world/stage/story/scenes";
const BEAT = 0.4, STEP = 0.08, JUMP = 5, LEAD = 30, from = FIRST14 - WEB, out: number[] = [], lamps = new Map<string, { x: number; z: number; t: number }>();
let p = new Plant("1914"), met = 0; p.seek(from, LEAD, 0.1);
const look = (t: number): void => { for (const m of p.to(t).men) {
  if (m.brings || m.y > 0.4) continue; const l = lamps.get(m.id); if (!l) { lamps.set(m.id, { x: m.x, z: m.z, t }); continue; } const dt = t - l.t, D = Math.hypot(m.x - l.x, m.z - l.z);
  if (D > JUMP * dt + 0.6) { Object.assign(l, { x: m.x, z: m.z, t }); met++; } else if (D >= STEP && dt >= BEAT - 1e-6) { out.push(...[l.x, l.z, m.x, m.z].map((v) => Math.round(v * 100)), Math.round((t - from) * 100), m.id === HERO["1914"] ? 1 : 0); Object.assign(l, { x: m.x, z: m.z, t }); } else if (D < STEP) l.t = Math.max(l.t, t - BEAT);
} };
for (let k = 0; k * 0.1 < WEB - LEAD; k++) look(from + k * 0.1);
p = new Plant("1914"); p.seek(FIRST14 - LEAD, LEAD, 0.1); // the last of it as the film itself comes to this second (simhost.ts, seek), so that every way ends at the feet of its man
for (let t = FIRST14 - LEAD; t < FIRST14 - 1e-6; t += 0.1) look(t); look(FIRST14);
// what is left of each way, to where he stands
for (const m of p.to(FIRST14).men) { const l = lamps.get(m.id); if (l && !m.brings && m.y <= 0.4 && Math.hypot(m.x - l.x, m.z - l.z) > 0.02) out.push(...[l.x, l.z, m.x, m.z].map((v) => Math.round(v * 100)), Math.round(WEB * 100), m.id === HERO["1914"] ? 1 : 0); }
const a = Int16Array.from(out); writeFileSync(join(import.meta.dirname, "../world/stage/story/ways14.json"), `${JSON.stringify({ to: FIRST14, span: +WEB.toFixed(3), men: lamps.size, pieces: Buffer.from(a.buffer).toString("base64") })}\n`);
let far = 0; for (let i = 0; i < out.length; i += 6) far += Math.hypot(out[i + 2] - out[i], out[i + 3] - out[i + 1]) / 100; console.log(`${lamps.size} men, ${out.length / 6} pieces, ${far.toFixed(0)} m, ${WEB.toFixed(1)} s, ${met} new places`);
