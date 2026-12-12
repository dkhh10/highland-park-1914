// Light pass 13, task 4: light reaching the men's faces at R001 by source, from path-traced variants
// (pt.py tokens): share of the full path-traced radiance per surface group of the near men (d <= 7 m).
//   npx tsx build/pass13/split.ts --cam R001 --full nohaze_cls --labels nohaze_cls
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { REPO } from "../../scorer/ui/harness";
const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const cam = arg("cam", "R001"), full = arg("full", "nohaze_cls"), lab = arg("labels", "nohaze_cls"), DMAX = Number(arg("dmax", "7"));
const D = resolve(REPO, "build/pass13");
const f32 = (f: string) => new Float32Array(readFileSync(resolve(D, f)).buffer.slice(0));
const m = JSON.parse(readFileSync(resolve(D, `${cam}_pt_${lab}.json`), "utf8"));
const W = m.width, H = m.height;
const ob = f32(`${cam}_pt_${lab}.ObjectIndex.f32`), ma = f32(`${cam}_pt_${lab}.MaterialIndex.f32`);
const men = JSON.parse(readFileSync(resolve(D, `${cam}_pt_men.json`), "utf8")) as Record<string, string>;
const cmp = JSON.parse(readFileSync(resolve(D, `${cam}_cmp_base_vs_nohaze.json`), "utf8")).rows as { man: string; d_m: number }[];
const near = new Set(cmp.filter((r) => r.d_m <= DMAX).map((r) => r.man));
const REG: string[] = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.anim.json"), "utf8")).regions;
const groups: Record<string, string[]> = { face: ["skin_head"], hands: ["skin_hands"], shirt: ["torso_upper", "sleeve_upper"], cap: ["cap"], apron: ["apron"] };
const ORTHO: number[] = JSON.parse(readFileSync(resolve(REPO, "world/src/photo1914.params.json"), "utf8")).orthochromaticResponse.weights_linearRGB;
const lab3 = new Int32Array(W * H);
for (let p = 0; p < W * H; p++) lab3[p] = Math.round(ob[p]) * 1000 + Math.round(ma[p]);
const sel: Record<string, number[]> = {};
for (let y = 1; y < H - 1; y++)
  for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    const o = Math.round(ob[p]);
    if (o < 1000 || !near.has(men[String(o)])) continue;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (lab3[p + dy * W + dx] !== lab3[p]) { ok = false; break; }
    if (!ok) continue;
    const reg = REG[Math.round(ma[p]) - 100];
    for (const [g, l] of Object.entries(groups)) if (l.includes(reg)) (sel[g] ??= []).push(p);
  }
const sum = (v: string, g: string, w: number[]) => {
  const a = f32(`${cam}_pt_${v}.Combined.f32`);
  let s = 0;
  for (const p of sel[g]) s += a[p * 3] * w[0] + a[p * 3 + 1] * w[1] + a[p * 3 + 2] * w[2];
  return s / sel[g].length;
};
const V = ["nolamps", "nosash", "noroof", "db0", "nbfloor", "nbline", "nbmen", "nbenv", "nbshell", "nbinst", "nbdress"].map((t) => `nohaze-${t}`).filter((v) => existsSync(resolve(D, `${cam}_pt_${v}.Combined.f32`)));
const out: Record<string, Record<string, number>> = {};
for (const g of Object.keys(groups)) {
  if (!sel[g]) continue;
  const F = sum(full, g, [0.2126, 0.7152, 0.0722]);
  const r: Record<string, number> = { n: sel[g].length, full: +F.toExponential(3), fullOrtho: +sum(full, g, ORTHO).toExponential(3) };
  for (const v of V) {
    const s = sum(v, g, [0.2126, 0.7152, 0.0722]);
    const t = v.replace("nohaze-", "");
    r[t === "db0" ? "share direct (no diffuse bounce)" : `share removed by ${t}`] = +((t === "db0" ? s : F - s) / F).toFixed(3);
  }
  out[g] = r;
}
writeFileSync(resolve(D, `${cam}_split.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
