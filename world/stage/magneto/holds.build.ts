// Writes holds.json: how the hand of every body lies round every tool and part (hand.ts). After a change of hand.ts, joints.ts or a size:   npx tsx world/stage/magneto/holds.build.ts
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { HOLDS, solve, type Hold } from "./hand";
import { JOINTS } from "./joints";
const out: Record<string, Hold> = {}, short = (v: number): number => +v.toFixed(6);
for (const body of Object.keys(JOINTS)) for (const s of ["L", "R"] as const) for (const n of HOLDS) { const h = solve(body, s, n); out[body + s + n] = { b: h.b.map(short), at: h.at.map(short) as Hold["at"], miss: short(h.miss) }; }
writeFileSync(resolve(import.meta.dirname, "holds.json"), JSON.stringify(out) + "\n"); console.log(Object.keys(out).length, "holds");
