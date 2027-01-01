// Which code the baked plates of the story were played with (tools/stage_bake.ts, D580): everything the plant's worker is made of, simulation and choreography, and what the simulation is given.
// Imports of types alone do not count, nor do the scenes: the page itself sees whether the plates are of its scenes (world/stage/core/plates.ts, keyOf).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Where the plates are written, and where they lie in the built site. */
export const BAKED = "build/story", SHIPPED = "files/stage/story";
export const isBaked = (p: string): boolean => /^stage\/story\/story_\d+\.(plates|states)$/.test(p);
const GIVEN = ["chassis_A_sep1913", "chassis_B"];

export function sourceHash(repo: string): string {
  const seen = new Set<string>(), todo = [join(repo, "world/stage/core/plant.worker.ts"), join(repo, "world/stage/core/record.ts")], h = createHash("sha256");
  for (const s of GIVEN) { const f = join(repo, "sim/scenarios/slice2", `${s}.json`); todo.push(f, ...(JSON.parse(readFileSync(f, "utf8")) as { paramTables: string[] }).paramTables.map((t) => join(repo, "sim/params", t))); }
  while (todo.length) {
    const f = todo.pop()!; if (seen.has(f)) continue; seen.add(f); if (f.endsWith(".json")) continue;
    for (const m of readFileSync(f, "utf8").matchAll(/^\s*(?:import|export)\s(?!type\b)[^;]*?from\s*"(\.[^"]+)"|import\(\s*"(\.[^"]+)"\s*\)/gm)) { const p = resolve(dirname(f), m[1] ?? m[2]), hit = [p, `${p}.ts`, join(p, "index.ts")].find((q) => existsSync(q) && statSync(q).isFile()); if (!hit) throw new Error(`${f}: ${p} is not there`); todo.push(hit); }
  }
  for (const f of [...seen].sort()) { h.update(f.slice(repo.length)); h.update(readFileSync(f)); } return h.digest("hex").slice(0, 16);
}
let looked = 0, fits = false;
/** The plates that lie there were played with the code as it is now; asked at most every two seconds. */
export function bakedFits(repo: string): boolean { if (Date.now() - looked > 2000) { looked = Date.now(); const f = join(repo, BAKED, "source.txt"); fits = existsSync(f) && readFileSync(f, "utf8") === sourceHash(repo); } return fits; }
