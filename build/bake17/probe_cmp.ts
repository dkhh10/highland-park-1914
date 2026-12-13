// Bake 17 diagnosis: coarse grid vs line grid at points of the line rect (plant ft), face by face (luminance).
//   npx tsx build/bake17/probe_cmp.ts
import { readFileSync } from "node:fs";
import { sampleAmbientCube, type ProbeGrid } from "../../world/src/lighting/probes";
import { decodeLineProbes, sampleLineProbes } from "../../world/src/lighting/lineProbes";
const FT = 0.3048;
const coarse = JSON.parse(readFileSync("assets/light/shop_se.probes.json", "utf8")) as ProbeGrid;
const lm = JSON.parse(readFileSync("assets/light/shop_se.lightmap.json", "utf8"));
const Y = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
for (const st of ["A", "B"]) {
  const rec = lm.lineProbes[st];
  const b = readFileSync(rec.file);
  const g = decodeLineProbes(rec, b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  console.log(`state ${st}: faces +x -x +y(up) -y(down) +z -z; ratio line/coarse`);
  for (const [X, Yp, Z] of [[510, 138, 5], [510, 168, 5], [560, 140, 5], [560, 152, 5], [560, 153, 1], [560, 156, 5], [600, 152, 5], [560, 152, 7.5], [530, 145, 2.5]]) {
    const w: [number, number, number] = [X * FT, Z * FT, -Yp * FT];
    const c = sampleAmbientCube(coarse, w), f = sampleLineProbes(g, w);
    console.log(`  X ${X} Y ${Yp} Z ${Z}:`, c.map((cf, i) => (Y(f[i]) / Y(cf)).toFixed(2)).join(" "), " coarse lum", c.map((cf) => Y(cf).toExponential(2)).join(" "));
  }
}
