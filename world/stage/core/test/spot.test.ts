// Nobody walks on the spot: up to 90 s in one corner before free.ts (24 December), two men at a time, in 1913 3.5 % of all walking. Played at 1/30 s from the start of the walk.
import { expect, it } from "vitest";
import type { Agent } from "../agent";
import { OPENING } from "../tour";
import { Plant } from "./helpers";

/** A man may be held up by others for so long (s); a second of it passes before he looks for another way (estimate). */
const LONGEST = 4;
for (const year of ["1914", "1913"] as const) it(`lets nobody of ${year} march on the spot`, { timeout: 600_000 }, () => {
  const P = new Plant(year), at = new Map<string, { x: number; z: number; t: number }>(), bad = new Map<string, number>(); P.seek(OPENING[year]); const men = (P.director.choreo as unknown as { agents: Map<string, Agent> }).agents; let longest = 0;
  for (let t = 0; t < 240; t += 1 / 30) { P.step(1 / 30); for (const a of men.values()) {
    const q = at.get(a.id); if (!q || !a.moving || a.left < 0.4 || a.goal?.led || a.goal?.fixed || Math.hypot(q.x - a.x, q.z - a.z) > 0.25) { at.set(a.id, { x: a.x, z: a.z, t }); continue; }
    longest = Math.max(longest, t - q.t); if (t - q.t > LONGEST) bad.set(`${a.id} ${a.goal?.key} at ${q.x.toFixed(1)} ${q.z.toFixed(1)}`, t - q.t); } }
  console.log(`${year}: longest on the spot ${longest.toFixed(1)} s`); expect([...bad].map(([k, s]) => `${k}: ${s.toFixed(1)} s`)).toEqual([]);
});
