// Scratch (machinery pass 29): every man in the tools/who.ts dumps (world feet position "pos", metres) against the new
// pieces: plan distance from the drop's axis at (583.284, 150.781) and from the cap at (589.96, 141.309).
//   node build/pass29/men_clear.mjs <whoDir>
import { readFileSync, readdirSync } from "node:fs";
const dir = process.argv[2];
const FT = 0.3048;
const rows = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith(".who.json"))) {
  const j = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  for (const m of j.men) {
    const X = m.pos[0] / FT, Y = -m.pos[2] / FT;
    rows.push({ view: f.replace(".who.json", ""), id: m.id, X, Y, dDrop: Math.hypot(X - 583.284, Y - 150.781), dCap: Math.hypot(X - 589.96, Y - 141.309) });
  }
}
rows.sort((a, b) => a.dDrop - b.dDrop);
console.log(`${rows.length} man records`);
for (const r of rows.slice(0, 8)) console.log(`${r.view} ${r.id} at (${r.X.toFixed(2)}, ${r.Y.toFixed(2)}): drop axis ${r.dDrop.toFixed(2)} ft (surface ${(r.dDrop - 0.342).toFixed(2)}), cap ${r.dCap.toFixed(2)} ft`);
