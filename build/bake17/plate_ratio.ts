// Light pass 14: plate ratios of runtime 1914-mode renders against the photographs: median luma
// (tone_stats.ts measure) runtime / plate for the frame, top third and bottom third, and the
// clipped share (pixels at display luma >= 254/255) of the runtime render and of the plate.
//   npx tsx build/bake17/plate_ratio.ts DIR [DIR2 ...]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { lumaOf, regionMedian } from "../../scorer/ui/tone_stats";
const CAMS = ["R001:A", "R002:B", "R003:B", "R004:B", "R108:A", "R110:B", "R111:B", "R112:B"];
const clip = (L: { v: Float32Array }) => L.v.reduce((n, x) => n + (x >= 254 / 255 ? 1 : 0), 0) / L.v.length;
for (const dir of process.argv.slice(2)) {
  console.log(`== ${dir}`);
  console.log("cam   frame  top    bottom  clip_rt  clip_plate");
  for (const c of CAMS) {
    const [id, st] = c.split(":");
    const cam = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8"));
    const ph = await lumaOf(cam.photoFile, cam.photoCrop ?? null);
    let rt;
    try { rt = await lumaOf(resolve(dir, `${id}_${st}_t1800_photo1914.png`)); } catch { console.log(id, "missing"); continue; }
    const r = (a: number, b: number) => (a / b).toFixed(2).padEnd(6);
    const m = (L: typeof ph, y0: number, y1: number) => regionMedian(L, 0, 1, y0, y1);
    console.log(id.padEnd(5), r(m(rt, 0, 1), m(ph, 0, 1)), r(m(rt, 0, 1 / 3), m(ph, 0, 1 / 3)), r(m(rt, 2 / 3, 1), m(ph, 2 / 3, 1)), " ", (100 * clip(rt)).toFixed(2).padEnd(7), (100 * clip(ph)).toFixed(2));
  }
}
