// Lighting diagnostic (light pass 7b, D028 item 3): per-view flash fit with two terms.
//
//   npx tsx tools/light_zone_variants.ts --variants 'noflash;{"flashScale":0.15};...;base' --out <dir>
//   npx tsx tools/flash_clip_fit.ts --dir <dir> [--json build/x.json]
//
// For every matched view and every captured flash scale (a multiplier on the view's present
// shop_se.json flash.perCamera strength) it measures, on the 1914-mode capture and on the plate:
//  - zone error: mean |log2(render / plate)| over the tone zones of world/materials/tone_regions.json
//    (roof left out where it is glazing at the print ceiling: R108, R111, R112), each zone a median
//    over its rectangle divided by the image's near-field median (as tone_regions.ts);
//  - clipped share: the share of near-field pixels (photo1914.constants NEAR_FIELD, the lower middle
//    of the frame where the flash-lit near figures stand) at or above 0.95 x the image's own
//    99.9th-percentile level, i.e. printed at the medium's ceiling. Measured the same way on the
//    plate (cropped as the camera file says) and on the capture. The near field stands in for "near
//    figures": the plates carry no figure mask, and in these views the near field is mostly the
//    near men's clothing.
// Fit: s_zone = the scale with the least zone error (interpolated over the captured scales, no
// extrapolation); s_clip = the largest scale whose clipped share does not exceed the plate's, or the
// share the view already has without flash where that is higher (clipping the flash does not cause
// is not the flash's to remove); the fit is min(s_zone, s_clip) (D028 item 3: the lower flash where
// they disagree). R001 and R003: the zone term is not used, because their zone errors are content
// that lighting is not to compensate (D028 item 1: R001 hanging, R003 camera distance); their fit
// is s_clip alone, capped at the present strength.
// Diagnostic only; nothing reads its output.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";

const REPO = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = resolve(REPO, opt("--dir", "build/light7b/cap")!);
const def = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, number[]>>;
const light = JSON.parse(readFileSync(resolve(REPO, "world/lighting/shop_se.json"), "utf8"));
const SCALES: [string, number][] = [["noflash", 0], ["flashScale015", 0.15], ["flashScale03", 0.3], ["flashScale05", 0.5], ["flashScale075", 0.75], ["base", 1]];
const NO_ROOF = new Set(["R108", "R111", "R112"]);
const CLIP = 0.95;
const GEOMETRY_RULED = new Set(["R001", "R003"]);

type L = { w: number; h: number; v: Float32Array };
async function lumaOf(file: string, crop?: number[] | null): Promise<L> {
  let img = sharp(file).removeAlpha();
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, ch = info.channels, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = ch >= 3 ? (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255 : data[i * ch] / 255;
  return { w: info.width, h: info.height, v };
}
function region(img: L, r: number[]): number[] {
  const o: number[] = [];
  for (let y = Math.floor(r[2] * img.h); y < Math.floor(r[3] * img.h); y++) for (let x = Math.floor(r[0] * img.w); x < Math.floor(r[1] * img.w); x++) o.push(img.v[y * img.w + x]);
  return o.sort((a, b) => a - b);
}
const pct = (s: number[], p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
async function measure(file: string, id: string, crop?: number[] | null) {
  const img = await lumaOf(file, crop);
  const nfr = [NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1]];
  const nf = region(img, nfr);
  const nfMed = pct(nf, 0.5);
  const zones: Record<string, number> = {};
  for (const [k, r] of Object.entries(def[id])) zones[k] = pct(region(img, r), 0.5) / nfMed;
  const all = Array.from(img.v).sort((a, b) => a - b);
  const top = pct(all, 0.999);
  const clip = nf.filter((v) => v >= CLIP * top).length / nf.length;
  return { zones, clip };
}
const zoneErr = (id: string, m: Record<string, number>, p: Record<string, number>) => {
  const ks = Object.keys(p).filter((k) => !(k === "roof" && NO_ROOF.has(id)));
  return ks.reduce((a, k) => a + Math.abs(Math.log2(m[k] / p[k])), 0) / ks.length;
};

const out: Record<string, unknown> = {};
console.log("view   strength   s_zone  s_clip  fit -> strength   zoneErr now/fit   clip plate  now  fit   (clip by scale)");
for (const id of Object.keys(def)) {
  const cam = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${id}.json`), "utf8"));
  const plate = await measure(resolve(REPO, cam.photoFile), id, cam.photoCrop);
  const ms: { s: number; err: number; clip: number; zones: Record<string, number> }[] = [];
  for (const [tag, s] of SCALES) {
    const f = resolve(dir, `${id}_${tag}.png`);
    if (!existsSync(f)) continue;
    const m = await measure(f, id);
    ms.push({ s, err: zoneErr(id, m.zones, plate.zones), clip: m.clip, zones: m.zones });
  }
  // interpolation of a series over s (linear in s between captured scales)
  const at = (key: "err" | "clip", s: number) => {
    let i = 0;
    while (i < ms.length - 2 && s > ms[i + 1].s) i++;
    const t = (s - ms[i].s) / (ms[i + 1].s - ms[i].s);
    return ms[i][key] * (1 - t) + ms[i + 1][key] * t;
  };
  let sZone = 0, best = Infinity;
  for (let s = 0; s <= 1.0001; s += 0.01) { const e = at("err", s); if (e < best - 1e-9) { best = e; sZone = +s.toFixed(2); } }
  const allow = Math.max(plate.clip, ms[0].s === 0 ? ms[0].clip : 0);
  let sClip = 0;
  for (let s = 0; s <= 1.0001; s += 0.01) if (at("clip", s) <= allow + 1e-9) sClip = +s.toFixed(2);
  const zoneUsed = !GEOMETRY_RULED.has(id);
  const fit = zoneUsed ? Math.min(sZone, sClip) : sClip;
  const strength = light.flash.perCamera[id]?.flash ? light.flash.rule.charge : 0; // bake 16: the rule's strength
  out[id] = { strengthNow: strength, sZone, sClip, fit, strengthFit: +(fit * strength).toFixed(2), zoneErrNow: +at("err", 1).toFixed(3), zoneErrFit: +at("err", fit).toFixed(3), clipPlate: +plate.clip.toFixed(4), clipNow: +at("clip", 1).toFixed(4), clipFit: +at("clip", fit).toFixed(4), byScale: ms.map((m) => ({ s: m.s, err: +m.err.toFixed(3), clip: +m.clip.toFixed(4) })) };
  const o = out[id] as Record<string, number>;
  console.log(`${id}   ${String(strength).padStart(6)}   ${String(sZone).padStart(5)}  ${String(sClip).padStart(5)}  ${String(fit).padStart(4)} -> ${String(o.strengthFit).padStart(6)}   ${o.zoneErrNow.toFixed(3)}/${o.zoneErrFit.toFixed(3)}   ${o.clipPlate.toFixed(4)} ${o.clipNow.toFixed(4)} ${o.clipFit.toFixed(4)}   ${ms.map((m) => `${m.s}:${m.clip.toFixed(3)}`).join(" ")}`);
}
const j = opt("--json", null);
if (j) writeFileSync(resolve(REPO, j), JSON.stringify(out, null, 2) + "\n");
