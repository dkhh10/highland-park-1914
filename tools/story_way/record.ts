// Writes down where the men, cars and trucks round the man of 1913 are in every picture of the scene "walk" (nobody makes room for the visitor), for plan.ts.
//   npx tsx tools/story_way/record.ts
import { mkdirSync, writeFileSync } from "node:fs"; import { Plant } from "../../world/stage/core/test/helpers"; import { headOf } from "../../world/stage/core/near"; import { Beats } from "../../world/stage/core/beat"; import { BEATS, SCENES } from "../../world/stage/story/scenes"; import { clocksOf } from "../../world/stage/story/story";
const C = clocksOf(SCENES), p = new Plant("1913"), out: any[] = []; p.seek(706.4, 30, 0.1); p.beats(new Beats(BEATS, p.origin));
for (let i = 0; i < 2; i++) for (let q = 0; q < SCENES[i].seconds; q += 1 / 30) { const f = p.toBeat(C[i].at(q).plant); if (!i) continue; const h = f.men.find((m) => m.id === "w38")!;
 out.push({ h: [h.x, h.z], c: f.cars.filter((c) => Math.hypot(c.x - h.x, c.z - h.z) < 12).map((c) => [c.x, c.z, c.heading]), k: f.trucks.filter((c) => Math.hypot(c.x - h.x, c.z - h.z) < 9).map((c) => [c.x, c.z]), m: f.men.filter((m) => m.id !== "w38" && Math.hypot(m.x - h.x, m.z - h.z) < 11).map((m) => { const e = headOf(m, "1913", f.t); return [m.id, m.x, m.z, e[0], e[1], e[2]]; }) }); }
mkdirSync("build/st", { recursive: true }); writeFileSync("build/st/rec.json", JSON.stringify(out)); console.log(out.length);
