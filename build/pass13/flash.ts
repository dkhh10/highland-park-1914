// Light pass 13, task 5: the flash alone, runtime against path trace, by surface and distance.
//   npx tsx build/pass13/flash.ts --cam R112
// Runtime flash light = (base+nogtao) - (base+noflash+nogtao); path trace = nohaze - nohaze-noflash.
// Ratios of pixel sums (Rec.709 luminance) per group and distance-from-the-flash bin; plus the totals
// with the flash and the daylight separately.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { REPO } from "../../scorer/ui/harness";
const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const cam = arg("cam", "R112");
const D = resolve(REPO, "build/pass13");
const f32 = (f: string) => new Float32Array(readFileSync(resolve(D, f)).buffer.slice(0));
const m = JSON.parse(readFileSync(resolve(D, `${cam}_pt_nohaze.json`), "utf8"));
const W = m.width, H = m.height;
const rOn = f32(`${cam}_base+nogtao.f32`), rOff = f32(`${cam}_base+noflash+nogtao.f32`);
const pOn = f32(`${cam}_pt_nohaze.Combined.f32`), pOff = f32(`${cam}_pt_nohaze-noflash.Combined.f32`);
const ob = f32(`${cam}_pt_nohaze.ObjectIndex.f32`), ma = f32(`${cam}_pt_nohaze.MaterialIndex.f32`), ps = f32(`${cam}_pt_nohaze.Position.f32`), nr = f32(`${cam}_pt_nohaze.Normal.f32`);
const EX = JSON.parse(readFileSync(resolve(D, `${cam}_export.json`), "utf8"));
const c3 = EX.cam as number[];
// flash: camera + 0.5 m up (shop_se.json flash.pan.up_m), Blender frame
const fl = [c3[0], -c3[2], c3[1] + 0.5];
const REG: string[] = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.anim.json"), "utf8")).regions;
const L = (a: Float32Array, p: number) => 0.2126 * a[p * 3] + 0.7152 * a[p * 3 + 1] + 0.0722 * a[p * 3 + 2];
const bins = [0, 1.5, 2.5, 3.5, 5, 7, 10, 15, 40];
type Acc = { rf: number; pf: number; rd: number; pd: number; n: number; cosSum: number };
const acc: Record<string, Acc[]> = {};
const lab = new Int32Array(W * H);
for (let p = 0; p < W * H; p++) lab[p] = Math.round(ob[p]) * 1000 + Math.round(ma[p]);
for (let y = 1; y < H - 1; y++)
  for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (lab[p + dy * W + dx] !== lab[p]) { ok = false; break; }
    if (!ok) continue;
    const o = Math.round(ob[p]);
    const reg = o >= 1000 ? REG[Math.round(ma[p]) - 100] : "";
    const g = o >= 1000 ? (reg === "skin_head" ? "men: face" : reg === "torso_upper" || reg === "sleeve_upper" ? "men: shirt/coat" : "men: other") : o === 1 ? "floor" : o === 5 ? "env instances (bench tops etc.)" : o === 4 ? "magneto line" : o === 0 ? "other static" : o === 7 ? "dressing/bg" : "flow";
    const d = Math.hypot(ps[p * 3] - fl[0], ps[p * 3 + 1] - fl[1], ps[p * 3 + 2] - fl[2]);
    const k = bins.findIndex((b, i) => i > 0 && d < b) - 1;
    if (k < 0) continue;
    const a = ((acc[g] ??= bins.slice(1).map(() => ({ rf: 0, pf: 0, rd: 0, pd: 0, n: 0, cosSum: 0 })))[k]);
    const rf = L(rOn, p) - L(rOff, p), pf = L(pOn, p) - L(pOff, p);
    if (!Number.isFinite(rf)) continue;
    a.rf += rf; a.pf += pf; a.rd += L(rOff, p); a.pd += L(pOff, p); a.n++;
    // facing: normal . direction to the flash
    const vx = fl[0] - ps[p * 3], vy = fl[1] - ps[p * 3 + 1], vz = fl[2] - ps[p * 3 + 2];
    a.cosSum += (nr[p * 3] * vx + nr[p * 3 + 1] * vy + nr[p * 3 + 2] * vz) / d;
  }
const out: Record<string, unknown[]> = {};
for (const [g, list] of Object.entries(acc)) {
  out[g] = list.map((a, i) => (a.n < 30 ? null : { d: `${bins[i]}-${bins[i + 1]} m`, n: a.n, flashRtOverPt: +(a.rf / a.pf).toFixed(3), dayRtOverPt: +(a.rd / a.pd).toFixed(3), flashShareRt: +(a.rf / (a.rf + a.rd)).toFixed(3), flashSharePt: +(a.pf / (a.pf + a.pd)).toFixed(3), meanCos: +(a.cosSum / a.n).toFixed(2) })).filter(Boolean);
}
writeFileSync(resolve(D, `${cam}_flash_cmp.json`), JSON.stringify(out, null, 1));
for (const [g, v] of Object.entries(out)) {
  console.log(g);
  for (const r of v) console.log("  ", JSON.stringify(r));
}
