// Light pass 14 diagnosis: runtime / path trace on the near men's pixels binned by the normal's
// elevation (PT normal pass, Blender Z up) and by surface group.
//   npx tsx build/bake17/normal_bins.ts --cam R001 --rt occ2 --pt nohaze
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const cam = arg("cam", "R001"), rtN = arg("rt", "occ2"), ptN = arg("pt", "nohaze"), DMAX = Number(arg("dmax", "7"));
const D = resolve("build/bake17");
const f32 = (f: string) => new Float32Array(readFileSync(resolve(D, f)).buffer.slice(0));
const meta = JSON.parse(readFileSync(resolve(D, `${cam}_pt_${ptN}.json`), "utf8"));
const W = meta.width, H = meta.height;
const rt = f32(`${cam}_${rtN}.f32`), pt = f32(`${cam}_pt_${ptN}.Combined.f32`);
const ob = f32(`${cam}_pt_${ptN}.ObjectIndex.f32`), ma = f32(`${cam}_pt_${ptN}.MaterialIndex.f32`), nr = f32(`${cam}_pt_${ptN}.Normal.f32`), ps = f32(`${cam}_pt_${ptN}.Position.f32`);
const REG: string[] = JSON.parse(readFileSync("assets/char/char.worker.anim.json", "utf8")).regions;
const EX = JSON.parse(readFileSync(resolve(D, `${cam}_export.json`), "utf8"));
const c3 = EX.cam as number[];
const camB = [c3[0], -c3[2], c3[1]];
const L = (a: Float32Array, p: number) => 0.2126 * a[p * 3] + 0.7152 * a[p * 3 + 1] + 0.0722 * a[p * 3 + 2];
const groups: Record<string, string[]> = { face: ["skin_head"], hands: ["skin_hands"], shirt: ["torso_upper", "sleeve_upper"], cap: ["cap"], trousers: ["trousers"], waistcoat: ["waistcoat"] };
const edges = [-1.01, -0.6, -0.2, 0.2, 0.6, 1.01];
const acc: Record<string, { rt: number; pt: number; n: number }[]> = {};
for (let p = 0; p < W * H; p++) {
  const o = Math.round(ob[p]);
  if (o < 1000) continue;
  const d = Math.hypot(ps[p * 3] - camB[0], ps[p * 3 + 1] - camB[1], ps[p * 3 + 2] - camB[2]);
  if (d > DMAX) continue;
  const reg = REG[Math.round(ma[p]) - 100];
  const g = Object.entries(groups).find(([, l]) => l.includes(reg))?.[0];
  if (!g) continue;
  const nz = nr[p * 3 + 2];
  const k = edges.findIndex((e, i) => i > 0 && nz < e) - 1;
  if (k < 0) continue;
  const r = L(rt, p);
  if (!Number.isFinite(r)) continue;
  const a = ((acc[g] ??= edges.slice(1).map(() => ({ rt: 0, pt: 0, n: 0 })))[k]);
  a.rt += r; a.pt += L(pt, p); a.n++;
}
console.log(`${cam} ${rtN} / ${ptN}: ratio by normal elevation (n_z bins ${edges.join(" ")})`);
for (const [g, v] of Object.entries(acc)) console.log(g.padEnd(10), v.map((a) => (a.n < 50 ? "    -     " : `${(a.rt / a.pt).toFixed(2)} (${a.n})`.padEnd(14))).join(" "));
