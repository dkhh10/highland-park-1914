// Runs the search for one year and prints for every place what depth is left and why nothing better was found; with --write the table of core/places.ts is written anew.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Year } from "../../contract";
import { ALLOW, search } from "./search";

const year = process.argv[2] as Year, only = process.argv.find((a) => a.startsWith("--op="))?.slice(5).split(",").map(Number), t0 = Date.now(), found = await search(year, { only: only ? (op) => only.includes(op) : undefined }), cm = (x: number): string => (x * 100).toFixed(0);
for (const f of [...found].sort((a, b) => Math.max(b.deep, b.men) - Math.max(a.deep, a.men))) if (!f.choice) console.log(`${f.what}: NO PLACE, ${f.why}`); else
  console.log(`${f.what}: ${f.place.posture}${f.place.side ? (f.place.side > 0 ? " left" : " right") : ""} ${f.place.ahead.toFixed(2)} ahead ${f.place.out.toFixed(2)} out${f.place.at === undefined ? "" : `, hands at ${f.place.at.map((q) => q.toFixed(2)).join("/")} (slid ${cm(f.slid)} cm; at the point itself at least ${cm(f.unslid)} cm deep)`} | things ${cm(f.deep)} cm ${f.blame} | men ${cm(f.men)} cm ${f.other} | eyes ${cm(f.choice.far)} cm from the work${f.choice.hidden > 0.5 ? ", hidden" : ""}, left hand ${f.choice.bare > 0.5 ? "on nothing" : "on something"} |${f.miss > 0.02 ? ` HANDS MISS THE HEIGHT BY ${cm(f.miss)} cm |` : ""} ${f.clear} of ${f.tried} free of things | ${f.why}`);
const good = found.filter((f) => f.choice), ok = good.filter((f) => Math.max(f.deep, f.men) <= ALLOW); console.log(`${year}: ${found.length} places, ${ok.length} clear within ${cm(ALLOW)} cm, ${good.length - ok.length} not, ${found.length - good.length} without any; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (process.argv.includes("--write") && !only) {
  const file = resolve(import.meta.dirname, "../places.ts"), name = `PLACES_${year}`, s = readFileSync(file, "utf8"), i = s.indexOf(`export const ${name}`), a = s.indexOf("= {", i) + 3, b = s.indexOf("\n};", a);
  // a place that stays in something is not better than the rule only when the rule is worse, so every place found is written; the list above says which are not clear
  writeFileSync(file, s.slice(0, a) + good.map((f) => `\n  "${f.key}": { ahead: ${f.place.ahead}, out: ${f.place.out}, posture: "${f.place.posture}"${f.place.side ? `, side: ${f.place.side}` : ""}${f.place.at === undefined ? "" : `, at: [${f.place.at.join(", ")}]`} },`).join("") + s.slice(b)); console.log("written", file);
}
// --write with --op: only these rows are written anew, the others stay as the last whole run left them
if (process.argv.includes("--write") && only) {
  const file = resolve(import.meta.dirname, "../places.ts"); let s = readFileSync(file, "utf8"); const i = s.indexOf(`export const PLACES_${year}`);
  for (const f of good) { const a = s.indexOf(`\n  "${f.key}": {`, i), b = s.indexOf("\n", a + 1); if (a < 0) throw new Error(`${f.key} is not in the table`); s = `${s.slice(0, a)}\n  "${f.key}": { ahead: ${f.place.ahead}, out: ${f.place.out}, posture: "${f.place.posture}"${f.place.side ? `, side: ${f.place.side}` : ""}${f.place.at === undefined ? "" : `, at: [${f.place.at.join(", ")}]`} },${s.slice(b)}`; }
  writeFileSync(file, s); console.log("written", good.length, "rows,", file);
}
