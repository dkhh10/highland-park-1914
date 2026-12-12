// Light bake 14, item 4: runtime / Blender final albedo after the bake.
// Runtime: World.lightTest({ bakedOnly, albedo }) = lit.ts debug output 7 (final albedo after every
// grime term, encoded albedo^(1/2.2)). Blender: light_pass.py --preview with HP_PREVIEW_DEBUG=albedo
// -> build/light/debug_<id>_albedo.png (same encoding). A 60 x 40 grid of screen points is ray-picked
// in the runtime; at each hit the 5 x 5 px block mean of linear albedo (Rec.709 luminance) is read in
// both pictures; the ratio runtime / Blender is reported per material and, on the floor, per distance
// band (<8, 8-15, >15 m from the camera). Hits on the John R facade (X 739-743 ft) and the belt
// leather hits are also listed by height, for items 2 and 3.
//   npx tsx build/bake14/albedo_ratio.ts [--skip-build] [--cams R001,R003,R108] [--out build/bake14/albedo]
declare const window: any;
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { openMatched } from "../../scorer/ui/fixed_points";

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const cams = opt("--cams", "R001,R003,R108").split(",");
const out = resolve(REPO, opt("--out", "build/bake14/albedo"));
mkdirSync(out, { recursive: true });
const FT = 0.3048;
const FLOOR = new Set(["mat.env.wood_plank", "mat.env.wood_block", "mat.env.concrete"]);
const SHOW = ["mat.env.concrete", "mat.env.interior_dark", "mat.env.steel_dark", "mat.mach.belt_leather", "mat.env.belt_leather"];
type Im = { w: number; h: number; v: Float32Array };
async function lin(src: string | Buffer): Promise<Im> {
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, v = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = [0, 1, 2].map((k) => Math.pow(data[i * info.channels + k] / 255, 2.2));
    v[i] = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  return { w: info.width, h: info.height, v };
}
function block(im: Im, f: [number, number]): number {
  const r = Math.max(1, Math.round((2 * im.w) / 1200));
  const cx = Math.round(f[0] * im.w - 0.5), cy = Math.round(f[1] * im.h - 0.5);
  let s = 0, n = 0;
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
    s += im.v[y * im.w + x]; n++;
  }
  return n ? s / n : NaN;
}
/** Blender's unquantised linear albedo (light_pass.py writes debug_<id>_albedo.npy beside the png):
 * the 8-bit png is not usable at near-black albedo (interior_dark 0.0015 reads 2-3 x too high). */
function npy(file: string): Im {
  const buf = readFileSync(file);
  const hlen = buf.readUInt16LE(8);
  const header = buf.subarray(10, 10 + hlen).toString();
  const [h, w, c] = header.match(/\(([^)]*)\)/)![1].split(",").map((x) => x.trim()).filter(Boolean).map(Number);
  const off = 10 + hlen, v = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = buf.readFloatLE(off + 4 * (i * c)), g = buf.readFloatLE(off + 4 * (i * c + 1)), b = buf.readFloatLE(off + 4 * (i * c + 2));
    v[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return { w, h, v };
}
const USE_NPY = args.includes("--npy");
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);
const med = (a: number[]) => { const b = sorted(a); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const q = (a: number[], p: number) => { const b = sorted(a); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : NaN; };
const fmt = (v: number[]) => `n ${String(v.length).padStart(4)}  median ${med(v).toFixed(3)}  p25 ${q(v, 0.25).toFixed(3)}  p75 ${q(v, 0.75).toFixed(3)}`;

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const report: Record<string, unknown> = {};
const lines: string[] = [];
try {
  for (const id of cams) {
    const blFile = resolve(REPO, "build/light", `debug_${id}_albedo.png`);
    if (!existsSync(blFile)) { lines.push(`${id}: no Blender albedo picture ${blFile}`); continue; }
    const { page } = await openMatched(browser, served.url, id, 1200);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, albedo: true }));
    await page.evaluate(`new Promise((ok) => { let k = 0; const f = () => (++k >= 30 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
    const png = await page.locator("canvas#world").screenshot({ type: "png" });
    writeFileSync(resolve(out, `${id}_runtime_albedo.png`), png);
    const rt = await lin(png), bl = USE_NPY ? npy(blFile.replace(/\.png$/, ".npy")) : await lin(blFile);
    const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${id}.json`), "utf8"));
    const cam = [cf.position.X * FT, cf.position.Z * FT, -cf.position.Y * FT];
    const picks: [number, number][] = [];
    for (let j = 0; j < 40; j++) for (let i = 0; i < 60; i++) picks.push([0.02 + (0.96 * (i + 0.5)) / 60, 0.02 + (0.96 * (j + 0.5)) / 40]);
    const hits = (await page.evaluate((p: [number, number][]) => window.__hp.lightPoints({ pick: p }), picks)) as { point?: [number, number, number]; material: string | null }[];
    // Item 3: for the listed materials, is the 5 x 5 block wholly on that material? Its four
    // corners (+-2 px at 1200 px width) are ray-picked as well; 'interior' = all five on it.
    const W1 = 1200, H1 = Math.round((W1 * rt.h) / rt.w);
    const cornerOf: number[] = [], corners: [number, number][] = [];
    hits.forEach((h, k) => {
      if (!h.material || !SHOW.includes(h.material)) return;
      for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { cornerOf.push(k); corners.push([picks[k][0] + dx / W1, picks[k][1] + dy / H1]); }
    });
    const ch = corners.length ? ((await page.evaluate((p: [number, number][]) => window.__hp.lightPoints({ pick: p }), corners)) as { material: string | null }[]) : [];
    const interior = new Set<number>(hits.map((_, k) => k));
    ch.forEach((c, i) => { if (c.material !== hits[cornerOf[i]].material) interior.delete(cornerOf[i]); });
    await page.close();
    const byMat: Record<string, number[]> = {};
    const bands: Record<string, number[]> = { "floor <8 m": [], "floor 8-15 m": [], "floor >15 m": [] };
    const detail: Record<string, number[]> = {};
    const floorRt: number[] = [], floorBl: number[] = [];
    const rows: unknown[] = [];
    hits.forEach((h, k) => {
      if (!h.point || !h.material) return;
      const a = block(rt, picks[k]), b = block(bl, picks[k]);
      if (!(a > 0) || !(b > 0.0005)) return;
      (byMat[h.material] ??= []).push(a / b);
      const X = h.point[0] / FT, Z = h.point[1] / FT, Y = -h.point[2] / FT;
      if (SHOW.includes(h.material)) rows.push({ m: h.material, interior: interior.has(k), X: +X.toFixed(1), Y: +Y.toFixed(1), Z: +Z.toFixed(1), rt: +a.toFixed(4), bl: +b.toFixed(4), ratio: +(a / b).toFixed(3) });
      if (h.material === "mat.env.concrete" && X > 739 && X < 743) (detail[`concrete, John R facade X~741${Z < 0.3 ? " (floor edge)" : ""}`] ??= []).push(a / b);
      else if (h.material === "mat.env.concrete" && Z > 0.3) (detail["concrete, other non-floor"] ??= []).push(a / b);
      if (h.material.includes("belt_leather")) (detail[`belt leather, Z ${Z < 6 ? "<6" : Z < 12 ? "6-12" : ">=12"} ft`] ??= []).push(a / b);
      if (SHOW.includes(h.material)) (detail[`${h.material} ${interior.has(k) ? "block wholly on it" : "block straddles an edge"}`] ??= []).push(a / b);
      if (FLOOR.has(h.material) && Math.abs(h.point[1]) < 0.15) {
        const d = Math.hypot(h.point[0] - cam[0], h.point[1] - cam[1], h.point[2] - cam[2]);
        bands[d < 8 ? "floor <8 m" : d < 15 ? "floor 8-15 m" : "floor >15 m"].push(a / b);
        floorRt.push(a); floorBl.push(b);
      }
    });
    const row: Record<string, unknown> = { points: rows };
    lines.push(`${id}  runtime / Blender final albedo (luminance), 5x5 px blocks at ray-picked grid points`);
    for (const [k, v] of Object.entries(bands)) {
      row[k] = { n: v.length, median: +med(v).toFixed(3), p25: +q(v, 0.25).toFixed(3), p75: +q(v, 0.75).toFixed(3) };
      lines.push(`  ${k.padEnd(34)} ${fmt(v)}`);
    }
    row.floorAlbedo = { runtimeMedian: +med(floorRt).toFixed(4), blenderMedian: +med(floorBl).toFixed(4), ratioOfMedians: +(med(floorRt) / med(floorBl)).toFixed(3) };
    lines.push(`  floor albedo median: runtime ${med(floorRt).toFixed(4)}  Blender ${med(floorBl).toFixed(4)}  ratio of medians ${(med(floorRt) / med(floorBl)).toFixed(3)}`);
    for (const [m, v] of Object.entries(byMat).sort((x, y) => y[1].length - x[1].length)) {
      if (v.length < 8 && !SHOW.includes(m)) continue;
      row[m] = { n: v.length, median: +med(v).toFixed(3), p25: +q(v, 0.25).toFixed(3), p75: +q(v, 0.75).toFixed(3) };
      lines.push(`  ${m.padEnd(34)} ${fmt(v)}`);
    }
    for (const [k, v] of Object.entries(detail).sort()) {
      row[k] = { n: v.length, median: +med(v).toFixed(3) };
      lines.push(`    ${k.padEnd(32)} ${fmt(v)}`);
    }
    report[id] = row;
  }
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(out, USE_NPY ? "albedo_ratio_npy.json" : "albedo_ratio.json"), JSON.stringify(report, null, 1) + "\n");
writeFileSync(resolve(out, USE_NPY ? "albedo_ratio_npy.txt" : "albedo_ratio.txt"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
