// Shapes of the parts men hold, for the clips: head, neck and trunk must stay out of them (world/blender/stage/men/solid.py).
//   npx tsx tools/men_solids.ts
import { writeFileSync } from "node:fs";
import { parts } from "../world/stage/cars/test/parts";
const out: Record<string, { pos: number[]; idx: number[] }> = {}, WHAT: Record<string, string[]> = { wheel: ["wheel_f"], radiator: ["radiator"], tank: ["tank"], dash: ["dash"], motor: ["motor"], front_axle: ["front_axle"], rear_axle: ["rear_axle"], frame: ["frame"], car: ["frame", "motor", "dash", "tank", "radiator"] };
for (const [name, all] of Object.entries(WHAT)) { const pos: number[] = [], idx: number[] = []; for (const p of all) { const g = parts.get(p)!.lods[1]!, n = pos.length / 3, a = g.getAttribute("position").array; for (const v of a) pos.push(Math.round(v * 1e4) / 1e4); const ix = g.index ? [...g.index.array] : [...Array(a.length / 3).keys()]; for (const i of ix) idx.push(i + n); } out[name] = { pos, idx }; console.log(name, pos.length / 3, idx.length / 3); }
writeFileSync("build/men/cache/solids.json", JSON.stringify(out));
