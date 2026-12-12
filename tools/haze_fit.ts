// Lighting fit (light pass 11, task 1): one haze density multiplier shared by every matched view.
// Reads captures written by tools/light_zone_variants.ts --out DIR --variants '{"hazeScale":h};...'
// (file <cam>_hazeScale<digits>.png; R001 carries its shop_se.json perCamera densityScale 3 inside h,
// so R001's files are named by 3 x the shared scale) and reports, per shared scale, log2(render/plate)
// of the tone zones (world/materials/tone_regions.json): FIT = roof and far window of every view;
// HOLDOUT = far floor, men zone and bottom third, never used in the choice. Values are printed
// medians, each capture keyed on its own near field (the exposure), so they are near-field relative.
//
//   HAZE_DIR=build/light11/haze HAZE_SCALES=1,0.6,0.35,0.2,0.1,0 npx tsx tools/haze_fit.ts
//
// Diagnostic for the lighting owner; not a scorer input.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { measureImage, plateValues } from "./flash_fit";

const REPO = resolve(import.meta.dirname, "..");
const dir = resolve(REPO, process.env.HAZE_DIR ?? "build/light11/haze");
const scales = (process.env.HAZE_SCALES ?? "1,0.6,0.35,0.2,0.1,0").split(",").map(Number);
const cams = (process.env.HAZE_CAMS ?? "R001,R002,R003,R004,R108,R110,R111,R112").split(",");
const perCam: Record<string, number> = { R001: 3 };
const FIT = ["zone.roof", "zone.farWindow"], HOLD = ["zone.farFloor", "zone.menMid", "bottom"];
const fileOf = (cam: string, h: number) => resolve(dir, `${cam}_hazeScale${String(+(h * (perCam[cam] ?? 1)).toFixed(4)).replace(/[^0-9]/g, "")}.png`);
const rms = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / Math.max(1, a.length));
const lines: string[] = [];
for (const h of scales) {
  const fitAll: number[] = [], holdAll: number[] = [];
  const per: string[] = [];
  for (const cam of cams) {
    const f = fileOf(cam, h);
    if (!existsSync(f)) { per.push(`${cam} -`); continue; }
    const r = await measureImage(f, cam, "render"), p = await plateValues(cam);
    const e = (k: string) => Math.log2(Math.max(r[k], 1e-4) / Math.max(p[k], 1e-4));
    const ef = FIT.map(e), eh = HOLD.map(e);
    fitAll.push(...ef); holdAll.push(...eh);
    per.push(`${cam} roof ${ef[0].toFixed(2)} win ${ef[1].toFixed(2)} | ff ${eh[0].toFixed(2)} men ${eh[1].toFixed(2)} bot ${eh[2].toFixed(2)} | top/plate ${(r.top / p.top).toFixed(2)}`);
  }
  lines.push(`hazeScale ${h}: fit rms ${rms(fitAll).toFixed(3)} (n ${fitAll.length}), holdout rms ${rms(holdAll).toFixed(3)}`);
  for (const s of per) lines.push(`   ${s}`);
}
console.log(lines.join("\n"));
