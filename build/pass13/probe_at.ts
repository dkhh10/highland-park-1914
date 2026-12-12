// Probe cube faces (Rec.709 luminance, E/pi relative to zenith) at points near the R001 men.
import { readFileSync } from "node:fs";
import { sampleAmbientCube, type ProbeGrid } from "../../world/src/lighting/probes";
const g = JSON.parse(readFileSync("assets/light/shop_se.probes.json", "utf8")) as ProbeGrid;
const FT = 0.3048;
const names = ["+x east", "-x west", "+y up", "-y down", "+z south", "-z north"];
const pts = process.argv.slice(2).length ? [process.argv.slice(2).map(Number)] : [[540, 153, 5.2], [550, 153, 5.2], [560, 153, 5.2], [540, 153, 3.5], [540, 153, 1]];
for (const [X, Y, Z] of pts) {
  const c = sampleAmbientCube(g, [X * FT, Z * FT, -Y * FT]);
  console.log(`X ${X} Y ${Y} Z ${Z} ft: ` + c.map((v, i) => `${names[i]} ${(0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]).toFixed(5)}`).join(", "));
}
