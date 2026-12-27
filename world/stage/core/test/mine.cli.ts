// The visitor's own car on its way out (mine.ts).   npx tsx world/stage/core/test/mine.cli.ts all 0 900        every car, as nobody's
//                                                    npx tsx world/stage/core/test/mine.cli.ts own 2219:380:300 ...   each as the visitor's own: unit, second to set up, seconds
import { line, pushed } from "./mine";
const [how, ...a] = process.argv.slice(2), told = process.argv.includes("--what");
if (how === "all") { const l = pushed(Number(a[0]), Number(a[1])); for (const r of l) { console.log(line(r)); if (told) console.log(`   ${r.what.join("; ")}`); } console.log(`${l.length} cars, ${(l.reduce((s, r) => s + r.any, 0) / l.length).toFixed(1)} s a car`); }
else for (const q of a.filter((e) => /:/.test(e))) { const [unit, from, sec] = q.split(":").map(Number); for (const mine of how === "both" ? [null, unit] : [how === "own" ? unit : null]) { const [r] = pushed(from, sec, { units: [unit], mine }); console.log(`${mine === null ? "before" : "own   "} ${r ? line(r) : `car ${unit} did not reach the door`}`); if (told && r) console.log(`   ${r.what.join("; ")}`); } }
