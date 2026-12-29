// The list of what goes through what in the story, most visible first: tools/test_lock.sh solid npx tsx world/stage/story/test/solid.cli.ts [scenes, comma; or all] [rows] [out.json]
import { writeFileSync } from "node:fs";
import { line, solid } from "./solid";
const [only = "all", rows = "60", out] = process.argv.slice(2), R = await solid(only === "all" ? {} : { only: new Set(only.split(",")) });
for (const r of R.slice(0, Number(rows))) console.log(line(r));
const sum = new Map<string, { n: number; secs: number; much: number }>(); for (const r of R) { const k = `${r.scene} ${r.kind}`, s = sum.get(k) ?? { n: 0, secs: 0, much: 0 }; s.n++; s.secs += r.secs; s.much += r.much; sum.set(k, s); }
for (const [k, s] of sum) console.log(k.padEnd(18), `${s.n} cases, ${s.secs.toFixed(1)} s, much ${s.much.toFixed(0)}`); if (out) writeFileSync(out, JSON.stringify(R));
