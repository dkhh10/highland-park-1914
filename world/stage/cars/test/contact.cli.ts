// npx tsx world/stage/cars/test/contact.cli.ts [from s] [until s]: who carries what in the guided walk, as a table.
import { AXLE, contact, type Event } from "./contact";

const [from, until] = process.argv.slice(2).map(Number), t0 = Date.now(); let said = 0;
const r = await contact({ from: from || 0, until: until || undefined, each: (t) => { if (t - said > 10) { said = t; console.error(`${t.toFixed(0)} s of the walk after ${((Date.now() - t0) / 1000).toFixed(0)} s`); } } });
const unseen = (e: Event): boolean => AXLE.test(e.part) && !e.view, left = [...r.bad, ...r.popped].filter(unseen).length; r.bad = r.bad.filter((e) => !unseen(e)); r.popped = r.popped.filter((e) => !unseen(e));
console.log(`axles of 1913 out of view, not in the lists below: ${left} rows`);
const cm = (m: number): string => (m > 9 ? "none near" : (m * 100).toFixed(1) + " cm");
const row = (e: Event): string => `${e.from.toFixed(1).padStart(6)}-${e.to.toFixed(1).padEnd(6)} ${e.year} ${e.part.padEnd(13)} ${e.key.padEnd(34)} ${e.speed.toFixed(2)} m/s ${e.way.toFixed(2)} m  palm: nearest ${cm(e.near)}, median ${cm(e.mid)}  ${e.nearest.toFixed(1)} m away${e.view ? ", in view" : ""}  at ${e.at}`;
console.log(`${r.seen.toFixed(1)} s of ${r.end.toFixed(1)} s looked at (the rest: cuts and time lapse)`);
console.log("part-seconds of movement by carrier:", Object.fromEntries(Object.entries(r.seconds).map(([k, v]) => [k, +v.toFixed(1)])));
for (const [name, l] of [["MOVES WITHOUT A CARRIER", r.bad], ["APPEARS FROM NOTHING", r.popped.filter((e) => !e.behind && !e.fingers)], ["NUTS OUT OF A MAN'S FINGERS (palm within 12 cm)", r.popped.filter((e) => e.fingers)], ["APPEARS UNSEEN, at least 90 % behind men or things (allowed by D259)", r.popped.filter((e) => e.behind && !e.fingers)]] as const) {
  console.log(`\n${name}: ${l.length} (${l.filter((e) => e.view).length} in view)`);
  for (const e of l.sort((a, b) => a.from - b.from)) console.log(row(e));
}
console.log(`\nON THE CAR WITHOUT HANDS, no time in the operation (F47): ${r.missed.length}, of these ${r.missed.filter((q) => q.lapse).length} in the time lapse`);
for (const q of r.missed) console.log(`${q.t.toFixed(1).padStart(6)} car ${q.car} ${q.part.padEnd(12)} ${q.far.toFixed(1)} m${q.view ? ", in view" : ""}${q.lapse ? ", time lapse" : ""}`);
console.log("\nMEN WHO PUSH: both palms within 3 cm of something");
for (const p of r.push) console.log(`${p.from.toFixed(1).padStart(6)}-${p.to.toFixed(1).padEnd(6)} ${p.man.padEnd(28)} ${((100 * p.ok) / p.frames).toFixed(0)} % of ${p.frames} pictures; the farther palm ${p.mid.map(cm).join(" / ")} (least, median, most)`);
console.log("\nARMS ON A GRIP: clip's hand to the grip / arm too short / wrist bent, at most");
for (const [k, a] of Object.entries(r.arms).sort()) console.log(`${k.padEnd(20)} ${String(a.n).padStart(5)} pictures  ${cm(a.far)} / ${cm(a.short)} / ${a.wrist.toFixed(0)} degrees`);
const ok = r.regrips.filter((g) => !g.wrong.length);
console.log(`\nA HAND TAKES A NEW HOLD while the other one carries (marked in the grip table): ${r.regrips.length}, of these against the rule ${r.regrips.length - ok.length}; pictures left out of the list below because of it: ${ok.reduce((n, g) => n + g.pictures, 0)}`);
for (const g of r.regrips) console.log(`${g.from.toFixed(1).padStart(6)}-${g.to.toFixed(1).padEnd(6)} ${g.part} ${g.man} ${g.side}  ${g.pictures} pictures, ${cm(g.off)} off, other palm ${cm(g.other)}, turns ${g.turn.toFixed(2)} (before ${g.before.toFixed(2)}) rad/s, longest jolt ${cm(g.jolt)}${g.view ? ", in view" : ""}${g.wrong.length ? `  AGAINST THE RULE: ${g.wrong.join("; ")}` : ""}`);
console.log("\nTWO HANDS ON A PART: pictures, over 3 cm, farthest");
for (const [k, a] of Object.entries(r.both).sort()) console.log(`${k.padEnd(20)} ${a.n} ${a.over} ${cm(a.most)}`);
console.log("\nLEFT OUT of these lists, and why");
for (const [why, l] of [...r.left].sort((a, b) => b[1].cases - a[1].cases)) console.log(`${String(l.cases).padStart(7)} cases  ${why}: ${[...l.who].slice(0, 6).join("; ")}${l.who.size > 6 ? `; ... (${l.who.size})` : ""}`);
console.log("never asked: chains, hoists, slings, saddles and other machines (they move by themselves); wheels and nuts on their way, but only one palm asked of a wheel that rolls; parts slower than 0.2 cm/s; anything farther than 15 m");
