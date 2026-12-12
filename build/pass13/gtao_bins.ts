// Light pass 13, task 3: does GTAO double the occlusion that the lightmaps already hold?
//   npx tsx build/pass13/gtao_bins.ts --cam R001 --on base+nocrowd --off base+nocrowd+nogtao --pt nohaze_nomen --labels nohaze_cls
// Per object class, pixels are binned by the runtime's own GTAO factor g = on / off (same view, GTAO
// the only difference). Per bin: runtime-without-GTAO / path trace and runtime-with-GTAO / path trace
// (ratio of pixel sums, Rec.709 luminance). If the lightmap already holds the occlusion GTAO finds,
// the "off" ratio stays flat across bins and the "on" ratio falls with g.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { REPO } from "../../scorer/ui/harness";
const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const cam = arg("cam", "R001"), onN = arg("on", "base+nocrowd"), offN = arg("off", "base+nocrowd+nogtao"), ptN = arg("pt", "nohaze_nomen"), labN = arg("labels", "nohaze_cls");
const D = resolve(REPO, "build/pass13");
const f32 = (f: string) => new Float32Array(readFileSync(resolve(D, f)).buffer.slice(0));
const meta = JSON.parse(readFileSync(resolve(D, `${cam}_pt_${ptN}.json`), "utf8"));
const W = meta.width, H = meta.height;
const on = f32(`${cam}_${onN}.f32`), off = f32(`${cam}_${offN}.f32`), pt = f32(`${cam}_pt_${ptN}.Combined.f32`);
const ob = f32(`${cam}_pt_${labN}.ObjectIndex.f32`), ps = f32(`${cam}_pt_${labN}.Position.f32`);
const L = (a: Float32Array, p: number) => 0.2126 * a[p * 3] + 0.7152 * a[p * 3 + 1] + 0.0722 * a[p * 3 + 2];
const names: Record<number, string> = { 1: "floor (lightmap)", 5: "env instances (lightmap)", 4: "magneto line (probe-lit)", 2: "flywheel units (probe)", 3: "other flow (probe)", 7: "dressing/bg", 0: "other" };
const edges = [0, 0.7, 0.8, 0.9, 0.95, 0.98, 1.01];
const out: Record<string, unknown[]> = {};
for (const c of [1, 5, 4, 2]) {
  const acc = edges.slice(1).map(() => ({ on: 0, off: 0, pt: 0, n: 0 }));
  const accLow = { on: 0, off: 0, pt: 0, n: 0 }; // env instances below 0.6 m (bases) / floor: all
  for (let p = 0; p < W * H; p++) {
    if (Math.round(ob[p]) !== c) continue;
    const a = L(on, p), b = L(off, p), q = L(pt, p);
    if (!(b > 0) || !Number.isFinite(a)) continue;
    const g = a / b;
    const k = edges.findIndex((e, i) => i > 0 && g < e) - 1;
    if (k < 0) continue;
    const e = acc[k];
    e.on += a; e.off += b; e.pt += q; e.n++;
    if (c === 5 && ps[p * 3 + 2] < 0.6) { accLow.on += a; accLow.off += b; accLow.pt += q; accLow.n++; }
  }
  out[names[c]] = acc.map((e, i) => ({ g: `${edges[i]}-${edges[i + 1]}`, n: e.n, offOverPT: +(e.off / e.pt).toFixed(3), onOverPT: +(e.on / e.pt).toFixed(3), gMean: +(e.on / e.off).toFixed(3) }));
  if (c === 5) out["env instances below 0.6 m (bases)"] = [{ n: accLow.n, offOverPT: +(accLow.off / accLow.pt).toFixed(3), onOverPT: +(accLow.on / accLow.pt).toFixed(3), gMean: +(accLow.on / accLow.off).toFixed(3) }];
}
writeFileSync(resolve(D, `${cam}_gtao_bins_${onN}.json`), JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) {
  console.log(k);
  for (const r of v as Record<string, unknown>[]) console.log("  ", JSON.stringify(r));
}
