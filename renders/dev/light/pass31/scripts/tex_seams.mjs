// Light pass 31, A1: seam texels against plank texels in the shipped wood_plank maps.
import sharp from "sharp";
const T = "assets/tex/mat.env.wood_plank.";
const ld = async (k) => { const { data, info } = await sharp(T + k + ".webp").raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height, c: info.channels }; };
const A = await ld("albedo"), N = await ld("normal"), O = await ld("orm");
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const W = A.w, H = A.h;
console.log("size", W, H, N.w, O.w, "channels", A.c, N.c, O.c);
const rows = [];
for (let y = 0; y < H; y++) {
  let a = 0, r = 0, cav = 0, ng = 0, ngs = 0;
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    a += 0.2126 * lin(A.d[i * A.c]) + 0.7152 * lin(A.d[i * A.c + 1]) + 0.0722 * lin(A.d[i * A.c + 2]);
    cav += O.d[i * O.c] / 255; r += O.d[i * O.c + 1] / 255;
    const g = (N.d[i * N.c + 1] / 255) * 2 - 1; ng += g; ngs += Math.abs(g);
  }
  rows.push({ y, a: a / W, r: r / W, cav: cav / W, ng: ng / W, nga: ngs / W });
}
const nv = 26, per = H / nv;
const near = (y) => { const f = ((y + 0.5) / per) % 1; return Math.min(f, 1 - f) * per; };
const bins = {};
for (const R of rows) { const d = near(R.y); const b = d < 1 ? "0 seam(<1px)" : d < 2 ? "1 (1-2px)" : d < 4 ? "2 (2-4px)" : d < 8 ? "3 (4-8px)" : "4 interior(>8px)"; (bins[b] ??= []).push(R); }
for (const [b, a] of Object.entries(bins).sort()) {
  const m = (k) => (a.reduce((s, r) => s + r[k], 0) / a.length).toFixed(4);
  console.log(b.padEnd(18), "n", String(a.length).padStart(4), "albedoY", m("a"), "rough", m("r"), "cavity", m("cav"), "normal.y mean", m("ng"), "|normal.y|", m("nga"));
}
for (const k of [5, 12, 20]) {
  const c = Math.round(k * per);
  console.log("seam", k, "rows", c - 4, "..", c + 3, "(albedoY rough cavity n.y |n.y|)");
  for (let y = c - 4; y <= c + 3; y++) { const R = rows[y]; console.log("  ", y, R.a.toFixed(4), R.r.toFixed(3), R.cav.toFixed(3), R.ng.toFixed(3), R.nga.toFixed(3)); }
}
