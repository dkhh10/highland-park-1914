// Light pass 31, B1: lamps' direct contribution to the baked floor light at R004's floor points,
// against the bake's total floor E/pi there (assets/light/shop_se.floor.lm.webp, decoded as lit.ts).
// Lamp model as light_pass.py add_lamps: Cycles POINT light, energy power_rel (relative units),
// at (X, Y, bottomHeight + 0.25 ft + dZ), lit:false skipped. Direct E/pi on a horizontal floor
// point = sum P/(4 pi) cos(theta) / d^2 / pi, unoccluded (upper bound for the bare-bulb share;
// the dome's enamel sends upward light down, so a second figure x2 bounds the reflector).
//   npx tsx build/p31/lamp_share.ts
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { loadPlant } from "../../world/src/layout";
import { expandEnvInstances, ENV_ASSETS } from "../../world/src/instances";
import { applyLampVariation, lampVariationOf } from "../../world/src/lampVariation";

const FT = 0.3048;
const plant = loadPlant(JSON.parse(readFileSync("world/layout/plant.json", "utf8")));
const L = JSON.parse(readFileSync("world/lighting/shop_se.json", "utf8")).lamps;
const M = JSON.parse(readFileSync("assets/light/shop_se.lightmap.json", "utf8"));
const set = applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
const lamps = (set.assets[ENV_ASSETS.lamp] ?? []) as { X: number; Y: number; lit?: boolean; dZ?: number }[];
const zb = ((plant.structure["bldg.shop"] as any).lighting.bottomHeight.ft + 0.25) * FT;
const lit = lamps.filter((l) => l.lit !== false);
console.log(`lamps ${lamps.length}, lit ${lit.length}, power_rel ${L.power_rel}, on ${L.on}`);

const fl = M.atlases.floor;
const { data, info } = await sharp(fl.file).raw().toBuffer({ resolveWithObject: true });
function bakedEoverPi(X: number, Y: number): number {
  const p = fl.planar;
  const u = (X - p.X0_ft) / p.W_ft, v = (Y - p.Y0_ft) / p.H_ft;
  // flipY true: image row from the top = 1 - v
  const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width)));
  const y = Math.min(info.height - 1, Math.max(0, Math.floor((1 - v) * info.height)));
  const i = (y * info.width + x) * info.channels;
  const c = [0, 1, 2].map((k) => Math.pow(data[i + k] / 255, 2.2) * fl.range);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const Ylum = 0.2126 * L.color_linear[0] + 0.7152 * L.color_linear[1] + 0.0722 * L.color_linear[2];
function lampEoverPi(X: number, Y: number): { all: number; nearest: number } {
  let s = 0, near = 0, best = 1e9;
  for (const l of lit) {
    const dx = (l.X - X) * FT, dy = (l.Y - Y) * FT, dz = zb + (l.dZ ?? 0) * FT;
    const d2 = dx * dx + dy * dy + dz * dz;
    const e = ((L.power_rel / (4 * Math.PI)) * (dz / Math.sqrt(d2))) / d2 / Math.PI;
    s += e;
    if (d2 < best) { best = d2; near = e; }
  }
  return { all: s * Ylum, nearest: near * Ylum };
}
// R004: camera X 608.57, Y 149.85, looking west along the line axis. Floor points in the aisle
// south of the line (the visible floor strip) and on the line's north side.
const pts: [string, number, number][] = [
  ["near floor (X 602, Y 146)", 602, 146],
  ["near floor (X 600, Y 154)", 600, 154],
  ["mid floor (X 590, Y 146)", 590, 146],
  ["mid floor (X 585, Y 152)", 585, 152],
  ["far floor (X 560, Y 147)", 560, 147],
  ["far floor (X 540, Y 150)", 540, 150],
  ["far end (X 510, Y 150)", 510, 150],
];
console.log("point | baked E/pi (lum) | lamps direct E/pi (all lit) | share | x2 reflector share | nearest lamp alone");
for (const [n, X, Y] of pts) {
  const b = bakedEoverPi(X, Y), l = lampEoverPi(X, Y);
  console.log(`${n} | ${b.toExponential(3)} | ${l.all.toExponential(3)} | ${((100 * l.all) / b).toFixed(1)} % | ${((200 * l.all) / b).toFixed(1)} % | ${((100 * l.nearest) / b).toFixed(1)} %`);
}
// lit lamps in R004's view cone (west of the camera, within 30 deg of the axis)
const inView = lamps.filter((l) => l.X < 608 && Math.abs(Math.atan2(l.Y - 149.85, 608.57 - l.X)) < (27.5 * Math.PI) / 180);
console.log(`lamps in R004 hfov cone: ${inView.length}, unlit among them ${inView.filter((l) => l.lit === false).length}`);
