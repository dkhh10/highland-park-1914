// npx tsx world/stage/cars/test/clash.cli.ts [from s] [until s]: what goes through something else in the guided walk, as a table.
import { clash, type Clash } from "./clash";
const [from, until] = process.argv.slice(2).map(Number); let said = 0;
const all = await clash({ from: from || 0, until: until || undefined, each: (t) => { if (t - said > 10) { said = t; console.error(`${t.toFixed(0)} s of the walk`); } } });
for (const [k, title] of [["prop", "THROUGH THINGS OF THE HALL"], ["part", "WHEEL THROUGH ANOTHER PART"], ["man", "MAN THROUGH A PART"], ["men", "MEN THROUGH ONE ANOTHER"], ["skid", "WHEELS THAT DO NOT ROLL"], ["turn", "MEN WHO SNAP ROUND"], ["leap", "MEN WHO LEAP"], ["frozen", "FROZEN IN MID-STRIDE"], ["empty", "WORKING WITH EMPTY HANDS"]] as const) {
  const l = all.filter((e) => e.kind === k); console.log(`\n${title}: ${l.length}, longer than 0.3 s: ${l.filter((e) => e.to - e.from >= 0.3).length}`);
  const most = (e: Clash): string => (/skid|turn|leap|frozen|empty/.test(k) ? e.most.toFixed(k === "turn" ? 0 : 2) : `${(e.most * 100).toFixed(0)} cm deep`);
  for (const e of l) console.log(`${e.from.toFixed(1).padStart(6)}-${e.to.toFixed(1).padEnd(6)} ${e.year} ${e.a.padEnd(34)} ${e.b.padEnd(44)} ${most(e).padEnd(12)} ${e.nearest.toFixed(1)} m away  at ${e.at}`);
}
