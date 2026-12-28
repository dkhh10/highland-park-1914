// The finished cars of 1913 on their way out: how long are trucks, loads or men in them (out13.ts)?   npx tsx world/stage/core/test/out13.cli.ts 0 900 [--what]      from this second of the plant, for so many
import { line, pushed } from "./out13";
const [from, sec] = process.argv.slice(2).map(Number), l = pushed(from, sec); for (const r of l) { console.log(line(r)); if (process.argv.includes("--what")) console.log(`   ${r.what.join("; ")}`); }
console.log(`${l.length} cars, ${(l.reduce((s, r) => s + r.tm, 0) / l.length).toFixed(1)} s a car with a truck or a man in it`);
