// Nobody walks through the eyes of whoever stands in the hall (F138): he is stood where men come by, and left to himself.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { OPENING } from "../tour";
import { START } from "../plan";
import { Yield } from "../yield";
import { Plant } from "./helpers";

/** So near (m) the middle of a man may come to his eye. A head is 0.1 m, a shoulder 0.25 m off the middle. */
const NEAR = 0.4;
for (const year of ["1913", "1914"] as const) it(`${year}: who stands in their way steps aside`, { timeout: 600_000 }, () => {
  const lay = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<string, number[][]> }, hall = lay.blockers[year].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ })), P = new Plant(year); let f = P.seek(OPENING[year]); const visits = { with: 0, without: 0 }; let least = 9, far = 0, tries = 0;
  // the places: where men walk now, a little ahead of them
  for (let k = 0; k < 12; k++) {
    const w = f.men.filter((m) => m.action === "walk" && m.x < 254 && !hall.some((b) => m.x > b.minX - 0.3 && m.x < b.maxX + 0.3 && m.z > b.minZ - 0.3 && m.z < b.maxZ + 0.3)), m = w[(k * 7) % Math.max(1, w.length)]; if (!m) { f = P.step(3); continue; }
    if (f.men.some((q) => q !== m && Math.hypot(q.x - m.x - Math.sin(m.heading) * 1.6, q.z - m.z - Math.cos(m.heading) * 1.6) < 1)) { f = P.step(3); k -= tries++ < 40 ? 1 : 0; continue; }
    const v = { x: m.x + Math.sin(m.heading) * 1.6, z: m.z + Math.cos(m.heading) * 1.6 }, fixed = { ...v }, Y = new Yield(); let near = 9, bare = 9, who = "";
    for (let t = 0; t < 12; t += 1 / 30) { P.director.guest = v; f = P.step(1 / 30); const d = Y.step(v, f.men, 1 / 30, () => hall); if (d) { v.x += d[0]; v.z += d[1]; } for (const q of f.men) { { const e = Math.hypot(q.x - v.x, q.z - v.z); if (e < near) { near = e; who = `${q.id} ${q.action} ${q.handling?.part ?? q.carrying ?? ""} after ${t.toFixed(1)} s, he at ${v.x.toFixed(1)} ${v.z.toFixed(1)}`; } } bare = Math.min(bare, Math.hypot(q.x - fixed.x, q.z - fixed.z)); } }
    if (near < NEAR) { visits.with++; console.log(`${year}: ${near.toFixed(2)} m, ${who}`); } if (bare < NEAR) visits.without++; least = Math.min(least, near); { const g = Math.hypot(v.x - fixed.x, v.z - fixed.z); if (g > 3) console.log(`${year}: went ${g.toFixed(1)} m, last ${who}`); far = Math.max(far, g); }
  }
  console.log(`${year}: nearer than ${NEAR} m at ${visits.with} of 12 places, had he stood still at ${visits.without}; nearest ${least.toFixed(2)} m, gone aside at most ${far.toFixed(1)} m`); void START; expect(visits.with).toBe(0);
});
