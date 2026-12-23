// npx tsx world/stage/cars/test/clash.cli.ts [from s] [until s]: what goes through something else in the guided walk, as a table.
// First the finish line (D260): within 8 m of the visitor and in view, clashes of 0.3 s or longer, every jump of a man, every empty hand; nearest first. Then everything.
import { clash, type Clash } from "./clash";
export const NEAR = 8, LONG = 0.3;
const [from, until] = process.argv.slice(2).map(Number); let said = 0;
const all = await clash({ from: from || 0, until: until || undefined, each: (t) => { if (t - said > 10) { said = t; console.error(`${t.toFixed(0)} s of the walk`); } } });
const most = (e: Clash): string => (/skid|turn|leap|frozen|empty/.test(e.kind) ? e.most.toFixed(e.kind === "turn" ? 0 : 2) : `${(e.most * 100).toFixed(0)} cm deep`);
const row = (e: Clash): string => `${e.nearest.toFixed(1).padStart(5)} m  ${e.from.toFixed(1).padStart(6)}-${e.to.toFixed(1).padEnd(6)} ${e.year} ${e.a.padEnd(34)} ${e.b.padEnd(52)} ${most(e).padEnd(12)} at ${e.at}`;
const counts = (e: Clash): boolean => e.nearest <= NEAR && (/turn|leap|empty/.test(e.kind) || e.to - e.from >= LONG - 1e-6);
const KINDS = [["prop", "THROUGH THINGS OF THE HALL"], ["part", "WHEEL THROUGH ANOTHER PART"], ["held", "HELD PART THROUGH ANOTHER PART"], ["man", "MAN THROUGH A PART"], ["men", "MEN THROUGH ONE ANOTHER"], ["skid", "WHEELS THAT DO NOT ROLL"], ["turn", "MEN WHO SNAP ROUND"], ["leap", "MEN WHO LEAP"], ["frozen", "FROZEN IN MID-STRIDE"], ["empty", "WORKING WITH EMPTY HANDS"]] as const;
for (const [title, l] of [[`FINISH LINE: within ${NEAR} m, ${LONG} s or longer (turns, leaps and empty hands: all)`, all.filter(counts)], ["EVERYTHING IN VIEW WITHIN 15 m", all]] as const) {
  console.log(`\n######## ${title}: ${l.length}`); console.log(KINDS.map(([k, t]) => `${t.toLowerCase()} ${(["1913", "1914"] as const).map((y) => l.filter((e) => e.kind === k && e.year === y).length).join(" / ")}`).join("\n"));
  for (const [k, t] of KINDS) { const q = l.filter((e) => e.kind === k).sort((a, b) => a.nearest - b.nearest); if (q.length) console.log(`\n${t}: ${q.length}`); for (const e of q) console.log(row(e)); }
}
