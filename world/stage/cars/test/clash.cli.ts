// npx tsx world/stage/cars/test/clash.cli.ts [from s] [until s]: what goes through something else in the guided walk, as a table.
// First the finish line (D260): within 8 m of the visitor and in view, clashes of 0.3 s or longer, every jump of a man, every empty hand; nearest first. Then everything.
import { clash, unasked, type Clash } from "./clash";
export const NEAR = 8, LONG = 0.3;
const [from, until] = process.argv.slice(2).map(Number); let said = 0;
const { rows: all, left } = await clash({ from: from || 0, until: until || undefined, each: (t) => { if (t - said > 10) { said = t; console.error(`${t.toFixed(0)} s of the walk`); } } });
const most = (e: Clash): string => (/skid|turn|leap|frozen|empty/.test(e.kind) ? e.most.toFixed(e.kind === "turn" ? 0 : 2) : `${(e.most * 100).toFixed(e.rule ? 1 : 0)} cm deep`);
const who = (e: Clash): string => `${e.a}${e.walks ? " walking" : ""}${e.limbs ? `: ${Object.entries(e.limbs).sort((a, b) => b[1] - a[1]).map(([l, d]) => `${l} ${(d * 100).toFixed(0)}`).join(", ")}` : ""}`;
const row = (e: Clash): string => `${e.nearest.toFixed(1).padStart(5)} m  ${e.from.toFixed(1).padStart(6)}-${e.to.toFixed(1).padEnd(6)} ${e.year} ${who(e).padEnd(48)} ${`${e.b}${e.moves ? ", moving" : ""}`.padEnd(48)} ${most(e).padEnd(12)} at ${e.at}`;
const counts = (e: Clash): boolean => e.nearest <= NEAR && (/turn|leap|empty/.test(e.kind) || e.to - e.from >= LONG - 1e-6);
const KINDS = [["prop", "THROUGH THINGS OF THE HALL"], ["part", "WHEEL THROUGH ANOTHER PART"], ["held", "HELD PART THROUGH ANOTHER PART"], ["man", "MAN THROUGH A PART"], ["men", "MEN THROUGH ONE ANOTHER"], ["skid", "WHEELS THAT DO NOT ROLL"], ["turn", "MEN WHO SNAP ROUND"], ["leap", "MEN WHO LEAP"], ["frozen", "FROZEN IN MID-STRIDE"], ["empty", "WORKING WITH EMPTY HANDS"]] as const;
for (const [title, l] of [[`FINISH LINE: within ${NEAR} m, ${LONG} s or longer (turns, leaps and empty hands: all)`, all.filter(counts)], ["EVERYTHING IN VIEW WITHIN 15 m", all]] as const) {
  // who sits is measured by the body he is drawn in (clash.ts, SEATED); the count without that rule stands beside it, always
  const per = (k: string, not: Clash["rule"]): string => (["1913", "1914"] as const).map((y) => l.filter((e) => e.kind === k && e.year === y && e.rule !== not).length).join(" / "), ruled = l.filter((e) => e.rule !== "without");
  console.log(`\n######## ${title}: ${ruled.length} (without the rule for who sits ${l.filter((e) => e.rule !== "with").length})`); console.log(KINDS.map(([k, t]) => `${t.toLowerCase()} ${per(k, "without")}${k === "man" ? ` (without the rule for who sits ${per(k, "with")})` : ""}`).join("\n"));
  for (const [k, t] of KINDS) { const q = ruled.filter((e) => e.kind === k).sort((a, b) => a.nearest - b.nearest); if (q.length) console.log(`\n${t}: ${q.length}`); for (const e of q) console.log(row(e)); }
}
// what the rules leave out, and why
const off = all.filter((e) => e.rule !== "without" && !counts(e));
console.log(`\n######## LEFT OUT\nof the finish line: ${off.filter((e) => e.nearest > NEAR).length} rows farther than ${NEAR} m, ${off.filter((e) => e.nearest <= NEAR).length} rows within ${NEAR} m but shorter than ${LONG} s (all in the list above)`);
for (const l of left) console.log(`${String(l.cases).padStart(7)} cases  ${l.why}${l.most ? `, deepest ${(l.most * 100).toFixed(1)} cm` : ""}: ${[...l.who].slice(0, 6).join("; ")}${l.who.size > 6 ? `; ... (${l.who.size})` : ""}`);
console.log("never asked: hands and the last third of the forearm (contact.ts looks at the palms); parts of a moving car other than its wheels against another car; a car on the line as a rolling car; speeds on the first picture after a cut; what is outside the picture or farther than 15 m");
for (const [y, n] of Object.entries(unasked())) console.log(`things of the hall not asked about, ${y}: ${n.join(", ")}`);
