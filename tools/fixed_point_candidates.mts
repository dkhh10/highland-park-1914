// Fixed-point candidates by the pick rule of scorer/ui/fixed_points.json (R003/R004 "pickRule"):
// known geometry only, no ratios. Re-written from the rule text in light pass 7, committed in 7c.
//   npx tsx tools/fixed_point_candidates.mts R001 build/cand_R001.json
//   npx tsx scorer/ui/fixed_points.ts --probe R001 build/cand_R001.json > build/probe_R001.jsonl
//   python3 tools/fixed_point_pick.py R001 build/probe_R001.jsonl
import { readFileSync, writeFileSync } from "node:fs";
const id = process.argv[2], out = process.argv[3];
const cam = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8"));
const FT = 0.3048;
const W = (X: number, Y: number, h_m: number): [number, number, number] => [+(X * FT).toFixed(4), +h_m.toFixed(4), +(-Y * FT).toFixed(4)];
const floorY = -0.0015;
const c: { id: string; world: [number, number, number] }[] = [];
// horizontal lens axis in plant ft
const px = cam.position.X, py = cam.position.Y;
let ax = cam.target.X - px, ay = cam.target.Y - py;
const L = Math.hypot(ax, ay); ax /= L; ay /= L;
const rx = ay, ry = -ax; // to the right of the axis
// floor points 4-7 m (1 m steps, -3..3 m across) and 15-25 m (2.5 m steps, -4..4 m across) along the axis
for (const [kind, ds, os] of [["floor_near", [4, 5, 6, 7], [-3, -2, -1, 0, 1, 2, 3]], ["floor_far", [15, 17.5, 20, 22.5, 25], [-4, -3, -2, -1, 0, 1, 2, 3, 4]]] as const) {
  for (const d of ds) for (const o of os) {
    const X = px + (ax * d + rx * o) / FT, Y = py + (ay * d + ry * o) / FT;
    c.push({ id: `${kind}.d${d}.o${o}`, world: [+(X * FT).toFixed(4), floorY, +(-Y * FT).toFixed(4)] });
  }
}
// floor on the magneto line axis Y 151.5 ft, X 505-625 ft every 2.5 ft
for (let X = 505; X <= 625.001; X += 2.5) c.push({ id: `floor_line.X${X}`, world: [+(X * FT).toFixed(4), floorY, +(-151.5 * FT).toFixed(4)] });
// lens-facing point (r 0.1016 m) of the grid columns X = 483 + 19.85 n (n 1-7), Y = 41.5 + 20 m (rows 121.5-181.5)
const r = 0.1016;
for (let n = 1; n <= 7; n++) for (let m = 4; m <= 7; m++) {
  const X = 483 + 19.85 * n, Y = 41.5 + 20 * m;
  const cx = X * FT, cz = -Y * FT;
  const camx = px * FT, camz = -py * FT;
  const dx = camx - cx, dz = camz - cz, dl = Math.hypot(dx, dz);
  const fx = cx + (dx / dl) * r, fz = cz + (dz / dl) * r;
  for (const h of [1.0, 1.2, 1.4, 1.6]) c.push({ id: `column_near.n${n}.m${m}.h${h}`, world: [+fx.toFixed(4), h, +fz.toFixed(4)] });
  for (const h of [1.95, 2.06, 2.17]) c.push({ id: `whitewash.n${n}.m${m}.h${h}`, world: [+fx.toFixed(4), h, +fz.toFixed(4)] });
}
// hung tarpaulin plane Y 163.25 ft, X 505-625 ft every 1.5 ft at 2.0, 2.2, 2.4 m
for (let X = 505; X <= 625.001; X += 1.5) for (const h of [2.0, 2.2, 2.4]) c.push({ id: `tarp.X${X}.h${h}`, world: W(X, 163.25, h) });
// dark hanging plane Y 159.75 ft, X 554-597 ft at 1.6, 1.9, 2.2 m
for (let X = 554; X <= 597.001; X += 1.5) for (const h of [1.6, 1.9, 2.2]) c.push({ id: `hanging_dark.X${X}.h${h}`, world: W(X, 159.75, h) });
writeFileSync(out, JSON.stringify(c));
console.log(id, c.length, "candidates");
