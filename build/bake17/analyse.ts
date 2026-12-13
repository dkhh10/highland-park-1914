// Light pass 13: runtime / path-trace comparison on linear radiance per man and surface.
//   npx tsx build/bake17/analyse.ts --cam R001 --rt base --pt nohaze [--sheet]
// Inputs: build/bake17/<cam>_<rt>.f32 (capture.ts) and <cam>_pt_<pt>.*.f32 (pt.py), same size.
// Regions per man (path-trace ID passes, eroded 1 px so a pixel's 3x3 neighbourhood is one label):
// face (skin_head), hands, shirt/coat (torso_upper + sleeve_upper), waistcoat, cap, apron; floor
// (shell floor) and flywheel units within 1.5 m / 1.2 m (plan) of the man's centre.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { REPO } from "../../scorer/ui/harness";

const arg = (n: string, d: string | null = null) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const cam = arg("cam", "R001")!;
const rtName = arg("rt", "base")!;
const ptName = arg("pt", "nohaze")!;
const D = resolve(REPO, process.env.B17OUT ?? "build/bake17");
const ptMeta = JSON.parse(readFileSync(resolve(D, `${cam}_pt_${ptName}.json`), "utf8"));
const W = ptMeta.width, H = ptMeta.height;
const f32 = (f: string) => new Float32Array(readFileSync(resolve(D, f)).buffer.slice(0));
const rt = f32(`${cam}_${rtName}.f32`);
const pt = f32(`${cam}_pt_${ptName}.Combined.f32`);
const labName = arg("labels", ptName)!;
const ob = f32(`${cam}_pt_${labName}.ObjectIndex.f32`);
const ma = f32(`${cam}_pt_${labName}.MaterialIndex.f32`);
const ps = f32(`${cam}_pt_${labName}.Position.f32`);
const dc = f32(`${cam}_pt_${labName}.DiffuseColor.f32`);
// bake 17: bench tops = up-facing pixels (PT normal z > 0.9, Blender Z up) of the camera's magneto line (object index 4)
const nrm = f32(`${cam}_pt_${labName}.Normal.f32`);
if (rt.length !== W * H * 3) throw new Error(`runtime capture ${rt.length / 3} px, path trace ${W * H}`);
const menMap = JSON.parse(readFileSync(resolve(D, `${cam}_pt_men${arg("men", "")}.json`), "utf8")) as Record<string, string>;
const EX = JSON.parse(readFileSync(resolve(D, `${cam}_export.json`), "utf8"));
const pos = f32(`${cam}_export.pos.f32`);
const idx = new Uint32Array(readFileSync(resolve(D, `${cam}_export.idx.u32`)).buffer.slice(0));
const REG: string[] = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.anim.json"), "utf8")).regions;
const P = JSON.parse(readFileSync(resolve(REPO, "world/src/photo1914.params.json"), "utf8"));
const ORTHO: number[] = P.orthochromaticResponse.weights_linearRGB;
const LUM = [0.2126, 0.7152, 0.0722];
const camPos = EX.cam as number[]; // three world

// man centre (Blender plan X, Y) and distance from the camera. Pass 14: from the path trace's own
// Position pass (mean of the man's visible pixels), so the analysis does not depend on the export
// file (a later capture with --export rewrites it); --excentre restores the exported-vertex centre.
const centre: Record<string, { X: number; Y: number; d: number }> = {};
if (process.argv.includes("--excentre")) {
  for (const o of EX.objs) {
    if (o.kind !== "near" && o.kind !== "far") continue;
    let sx = 0, sz = 0, n = 0, sy = 0;
    for (let t = o.ioff; t < o.ioff + o.nt * 3; t++) {
      const v = idx[t];
      sx += pos[v * 3]; sy += pos[v * 3 + 1]; sz += pos[v * 3 + 2]; n++;
    }
    const x = sx / n, y = sy / n, z = sz / n;
    centre[o.man] = { X: x, Y: -z, d: Math.hypot(x - camPos[0], y - camPos[1], z - camPos[2]) };
  }
} else {
  const acc: Record<string, number[]> = {};
  const cb = [camPos[0], -camPos[2], camPos[1]];
  for (let p = 0; p < W * H; p++) {
    const man = menMap[String(Math.round(ob[p]))];
    if (!man) continue;
    const a = (acc[man] ??= [0, 0, 0, 0]);
    a[0] += ps[p * 3]; a[1] += ps[p * 3 + 1]; a[2] += Math.hypot(ps[p * 3] - cb[0], ps[p * 3 + 1] - cb[1], ps[p * 3 + 2] - cb[2]); a[3]++;
  }
  for (const [man, a] of Object.entries(acc)) centre[man] = { X: a[0] / a[3], Y: a[1] / a[3], d: a[2] / a[3] };
}

const lab = new Int32Array(W * H);
for (let p = 0; p < W * H; p++) lab[p] = Math.round(ob[p]) * 1000 + Math.round(ma[p]);
const interior = (p: number) => {
  const x = p % W, y = (p / W) | 0;
  if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
  const l = lab[p];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (lab[p + dy * W + dx] !== l) return false;
  return true;
};
const groups: Record<string, string[]> = { face: ["skin_head"], hands: ["skin_hands"], shirt: ["torso_upper", "sleeve_upper"], waistcoat: ["waistcoat"], cap: ["cap"], apron: ["apron"] };
interface Acc { rt: number[]; pt: number[]; rtO: number[]; ptO: number[]; alb: number[]; n: number }
const mk = (): Acc => ({ rt: [], pt: [], rtO: [], ptO: [], alb: [], n: 0 });
const per: Record<string, Record<string, Acc>> = {};
const dot = (a: Float32Array, p: number, w: number[]) => a[p * 3] * w[0] + a[p * 3 + 1] * w[1] + a[p * 3 + 2] * w[2];
const add = (acc: Acc, p: number) => {
  const r = dot(rt, p, LUM), q = dot(pt, p, LUM);
  if (!Number.isFinite(r)) return;
  acc.rt.push(r); acc.pt.push(q); acc.rtO.push(dot(rt, p, ORTHO)); acc.ptO.push(dot(pt, p, ORTHO)); acc.alb.push(dot(dc, p, LUM)); acc.n++;
};
const menIds = Object.keys(menMap).map(Number);
const manOfObj = (o: number) => menMap[String(o)];
for (let p = 0; p < W * H; p++) {
  if (!interior(p)) continue;
  const o = Math.round(ob[p]);
  const m = Math.round(ma[p]);
  if (o >= 1000) {
    const man = manOfObj(o);
    if (!man) continue;
    const reg = REG[m - 100];
    for (const [g, list] of Object.entries(groups)) if (list.includes(reg)) add(((per[man] ??= {})[g] ??= mk()), p);
  } else if (o === 1 || o === 2 || (o === 4 && nrm[p * 3 + 2] > 0.9)) {
    const X = ps[p * 3], Y = ps[p * 3 + 1];
    let best: string | null = null, bd = o === 2 ? 1.2 : 1.5;
    for (const mid of menIds) {
      const man = menMap[String(mid)];
      const c = centre[man];
      if (!c) continue;
      const d = Math.hypot(X - c.X, Y - c.Y);
      if (d < bd) { bd = d; best = man; }
    }
    if (best) add(((per[best] ??= {})[o === 1 ? "floor" : o === 2 ? "flywheel" : "bench"] ??= mk()), p);
  }
}
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const med = (a: number[]) => {
  if (!a.length) return NaN;
  const b = [...a].sort((x, y) => x - y);
  return b[Math.floor(b.length / 2)];
};
const rows: Record<string, unknown>[] = [];
for (const [man, gs] of Object.entries(per)) {
  const faceN = gs.face?.n ?? 0;
  const row: Record<string, unknown> = { man, d_m: +centre[man]?.d.toFixed(2), facePx: faceN };
  for (const g of [...Object.keys(groups), "floor", "flywheel", "bench"]) {
    const a = gs[g];
    if (!a || a.n < 12) continue;
    row[g] = { n: a.n, rt: +mean(a.rt).toExponential(3), pt: +mean(a.pt).toExponential(3), ratio: +(mean(a.rt) / mean(a.pt)).toFixed(3), ratioMed: +(med(a.rt) / med(a.pt)).toFixed(3), ratioOrtho: +(mean(a.rtO) / mean(a.ptO)).toFixed(3), albLum: +mean(a.alb).toFixed(3), ptOrtho: +mean(a.ptO).toExponential(3), rtOrtho: +mean(a.rtO).toExponential(3) };
  }
  rows.push(row);
}
rows.sort((a, b) => (a.d_m as number) - (b.d_m as number));
const out = { cam, rt: rtName, pt: ptName, width: W, height: H, rows };
writeFileSync(resolve(D, `${cam}_cmp_${rtName}_vs_${ptName}.json`), JSON.stringify(out, null, 1));
// compact table
const show = ["face", "hands", "shirt", "waistcoat", "cap", "apron", "floor", "flywheel", "bench"];
console.log(`${cam} runtime ${rtName} / path trace ${ptName} (mean Rec.709 luminance ratio; n px)`);
console.log(["man", "d m", ...show].join("\t"));
for (const r of rows) {
  if (((r.facePx as number) ?? 0) < 12 && !r.shirt) continue;
  console.log([String(r.man).replace(/crowd\./, ""), r.d_m, ...show.map((g) => (r[g] ? `${(r[g] as { ratio: number }).ratio} (${(r[g] as { n: number }).n})` : "-"))].join("\t"));
}

// aggregate over the near men (d <= DMAX m): ratio of pixel sums per surface; and per object class
const DMAX = Number(arg("dmax", "7"));
const agg: Record<string, [number, number, number]> = {};
for (const [man, gs] of Object.entries(per)) {
  if (!(centre[man]?.d <= DMAX)) continue;
  for (const [g, a] of Object.entries(gs)) {
    const e = (agg[g] ??= [0, 0, 0]);
    e[0] += a.rt.reduce((x, y) => x + y, 0); e[1] += a.pt.reduce((x, y) => x + y, 0); e[2] += a.n;
  }
}
const cls: Record<number, [number, number, number]> = {};
const clsPx: Record<number, [number[], number[]]> = {};
for (let p = 0; p < W * H; p++) {
  if (!interior(p)) continue;
  const o = Math.round(ob[p]);
  const c = o >= 1000 ? 1000 : o;
  const r = dot(rt, p, LUM), q = dot(pt, p, LUM);
  if (!Number.isFinite(r)) continue;
  const e = (cls[c] ??= [0, 0, 0]);
  e[0] += r; e[1] += q; e[2]++;
  const px = (clsPx[c] ??= [[], []]);
  px[0].push(r); px[1].push(q);
}
const aggOut = Object.fromEntries(Object.entries(agg).map(([g, e]) => [g, { ratio: +(e[0] / e[1]).toFixed(3), rt: +(e[0] / e[2]).toExponential(3), pt: +(e[1] / e[2]).toExponential(3), n: e[2] }]));
const clsOut = Object.fromEntries(Object.entries(cls).map(([g, e]) => [g, { ratio: +(e[0] / e[1]).toFixed(3), ratioMedian: +(med(clsPx[Number(g)][0]) / med(clsPx[Number(g)][1])).toFixed(3), n: e[2] }]));
console.log(`aggregate near men d <= ${DMAX} m:`, JSON.stringify(aggOut));
console.log("classes (0 other, 1 floor, 2 flywheel units, 3 other flow, 4 line, 5 env inst, 6 shell rest, 7 dressing/bg, 1000 men):", JSON.stringify(clsOut));
writeFileSync(resolve(D, `${cam}_agg_${rtName}_vs_${ptName}.json`), JSON.stringify({ aggOut, clsOut }, null, 1));

// comparison sheet: runtime | path trace, same fixed exposure (colour map), plus a men-id overlay
if (process.argv.includes("--sheet")) {
  const E = Number(arg("exposure", "90"));
  const enc = (x: number) => {
    const m = Math.min(1, (1.25 * x) / (1 + x / 4));
    return Math.round(255 * (m <= 0.0031308 ? 12.92 * m : 1.055 * Math.pow(m, 1 / 2.4) - 0.055));
  };
  const img = Buffer.alloc(W * 3 * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      for (let c = 0; c < 3; c++) {
        img[(y * W * 3 + x) * 3 + c] = enc((rt[p * 3 + c] || 0) * E);
        img[(y * W * 3 + W + x) * 3 + c] = enc(pt[p * 3 + c] * E);
      }
      const o = Math.round(ob[p]);
      const col = o >= 1000 ? [(o * 97) % 255, (o * 57) % 255, (o * 31) % 255] : o === 1 ? [60, 60, 60] : o === 2 ? [200, 200, 0] : [0, 0, 0];
      for (let c = 0; c < 3; c++) img[(y * W * 3 + 2 * W + x) * 3 + c] = Math.round(0.5 * col[c] + 0.5 * enc(pt[p * 3 + c] * E));
    }
  await sharp(img, { raw: { width: W * 3, height: H, channels: 3 } }).resize(Math.round(W * 1.5)).jpeg({ quality: 85 }).toFile(resolve(D, `${cam}_sheet_${rtName}_vs_${ptName}.jpg`));
  console.log("sheet written");
}
void existsSync;
