// What the page says about one car from its first part until it is out, with the seconds each text stands and what really goes on:
//   npx tsx world/stage/core/test/words.cli.ts 1914 --at 2000 --line 2
import { readFileSync } from "node:fs";
import type { Year } from "../../contract";
import type { Need } from "../need";
import { B } from "../plan";
import { Guest } from "./own";
const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, year = process.argv[2] as Year, line = Number(arg("line", "1"));
const lay = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> }, g = new Guest(year, Number(arg("at", year === "1913" ? "300" : "2000")), lay.blockers[year].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ })));
const F = g.follow as unknown as { h: { about(u: number): Need | null }; adopt(u: number): void; toCar(): void }, E = ["axles", "front_axle", "tank", "frame", "wheels"], c = g.frame.cars.filter((q) => (year === "1914" ? Math.abs(q.x - B.lineX[line - 1]) < 0.3 : (q.x > 241) === (line === 1))).map((q) => ({ q, n: F.h.about(q.id) })).filter((e) => e.n && E.includes(e.n.part)).sort((a, b) => E.indexOf(a.n!.part) * 1000 + (a.n!.soon ?? 999) - E.indexOf(b.n!.part) * 1000 - (b.n!.soon ?? 999))[0];
F.adopt(c.q.id); F.toCar(); let was = "", from = 0, since = 0, info = "", rate = 0;
for (let i = 0; i < 15 * 500; i++) { const l = g.step(1 / 15), t = `${l.words.now} | ${l.words.next} | ${l.words.run}`; since = g.follow.running ? 0 : since + 1 / 15; if (since > 1.5) g.key("N"); rate = Math.max(rate, l.rate);
  if (t !== was) { if (was) console.log(`${from.toFixed(1).padStart(6)} ${(l.t - from).toFixed(1).padStart(5)} s ${rate > 4.2 ? "fast" : "    "} ${info} ${was}`); was = t; from = l.t; rate = l.rate; } const n = l.need; info = n ? `[${n.part} ${n.going ? "going" : n.busy ? "busy" : "-"} op${n.op} ${n.place} ${n.out ?? ""}]` : "[-]"; if (!n || n.out === "parked") break; }
process.exit(0);
