// 01: scan resolution of the reference copies (photo_process_plates.md section 1).
//   node docs/research/photo_process_scripts/01_scan_scale.mjs
// Prints: (a) the printed plate frames (edges refined from each camera's photoCrop) in file px;
// (b) the page trim of leaf 133 (a JP2-sized file: the page darker than the white scan surround);
// (c) if the S001 JP2 archive is present in the main checkout and macOS `sips` exists: for the
//     PDF-derived files (970 x 1452; leaves 40, 128, 130) the scale against the JP2 page images
//     (943 x 1458, archive.org ppi 133), from the same printed plate frame found in both.
// Nothing is written except JP2 conversions in build/photo_process/ (git-ignored scratch).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { ROOT, PLATES, camera, loadGrey, f } from "./lib.mjs";

/**
 * Refine the four edges of a printed plate frame near an approximate box [x, y, w, h]: walking
 * inward from `search` px outside each approximate edge, the first crossing of the level halfway
 * between the paper (start of the walk) and the plate interior (median of the central 60 % of the
 * box along that profile). Profiles are means over the central 60 % of the other axis.
 */
function refineFrame(img, box, search = 14) {
  const [x, y, w, h] = box.map(Math.round);
  const colMean = (u, v0, v1) => { let s = 0; for (let v = v0; v < v1; v++) s += img.d[v * img.w + u]; return s / (v1 - v0); };
  const rowMean = (v, u0, u1) => { let s = 0; for (let u = u0; u < u1; u++) s += img.d[v * img.w + u]; return s / (u1 - u0); };
  const walk = (fn, c, dir, len) => {
    const start = c - search * dir, paper = fn(start), inner = [];
    for (let k = 0.2; k <= 0.8; k += 0.01) inner.push(fn(Math.round(c + dir * k * len)));
    inner.sort((p, q) => p - q);
    const lvl = (paper + inner[Math.floor(inner.length / 2)]) / 2;
    for (let i = start; Math.abs(i - start) <= 2 * search + 2; i += dir) {
      const a = fn(i), b = fn(i + dir);
      if (a >= lvl && b < lvl) return i + dir * ((a - lvl) / (a - b));
    }
    return NaN;
  };
  const v0 = Math.round(y + h * 0.2), v1 = Math.round(y + h * 0.8), u0 = Math.round(x + w * 0.2), u1 = Math.round(x + w * 0.8);
  const L = walk((u) => colMean(u, v0, v1), x, +1, w), R = walk((u) => colMean(u, v0, v1), x + w - 1, -1, w);
  const T = walk((v) => rowMean(v, u0, u1), y, +1, h), B = walk((v) => rowMean(v, u0, u1), y + h - 1, -1, h);
  return { L, R, T, B, W: R - L, H: B - T };
}

/** Page trim: the page (about 180-200) inside a white (255) scan surround; level halfway. */
function pageTrim(img) {
  const rows = [Math.round(img.h * 0.4), Math.round(img.h * 0.5), Math.round(img.h * 0.6)];
  const cols = [Math.round(img.w * 0.3), Math.round(img.w * 0.5), Math.round(img.w * 0.7)];
  const cp = (u) => rows.reduce((s, v) => s + img.d[v * img.w + u], 0) / rows.length;
  const rp = (v) => cols.reduce((s, u) => s + img.d[v * img.w + u], 0) / cols.length;
  const lvl = (255 + 180) / 2;
  const first = (fn, from, to) => { const d = to > from ? 1 : -1; for (let i = from; i !== to; i += d) { const a = fn(i), b = fn(i + d); if (a >= lvl && b < lvl) return i + d * ((a - lvl) / (a - b)); } return NaN; };
  const L = first(cp, 0, Math.round(img.w / 3)), R = first(cp, img.w - 1, Math.round((2 * img.w) / 3));
  const T = first(rp, 0, Math.round(img.h / 3)), B = first(rp, img.h - 1, Math.round((2 * img.h) / 3));
  return { L, R, T, B, W: R - L, H: B - T, paper: cp(Math.round(L + 25)) };
}

const files = {};
for (const id of PLATES) { const c = camera(id); (files[c.photoFile] ??= []).push([id, c.photoCrop]); }

console.log("(a) printed plate frames, refined from photoCrop (file px)");
const frames = {};
for (const [file, list] of Object.entries(files)) {
  const img = await loadGrey(file);
  for (const [id, crop] of list) {
    if (id === "R001") { console.log(`  R001 ${path.basename(file)}: ${img.w} x ${img.h}, photographic print, no printed frame (whole scan)`); continue; }
    const fr = refineFrame(img, crop);
    frames[id] = fr;
    console.log(`  ${id} ${path.basename(file)} (${img.w} x ${img.h}): frame ${f(fr.W, 1)} x ${f(fr.H, 1)} px (L ${f(fr.L, 1)} R ${f(fr.R, 1)} T ${f(fr.T, 1)} B ${f(fr.B, 1)}), aspect ${f(fr.W / fr.H, 3)}`);
  }
}

console.log("\n(b) page trim of leaf 133 (JP2-sized file)");
{
  const img = await loadGrey("docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg");
  const t = pageTrim(img);
  console.log(`  bare page ${f(t.paper, 0)}; trim L ${f(t.L, 1)} R ${f(t.R, 1)} T ${f(t.T, 1)} B ${f(t.B, 1)}: ${f(t.W, 1)} x ${f(t.H, 1)} px`);
  console.log(`  at 133 ppi (archive.org scandata <dpi> and item metadata 'ppi'): page ${f(t.W / 133, 2)} x ${f(t.H / 133, 2)} in = ${f((t.W / 133) * 2.54, 1)} x ${f((t.H / 133) * 2.54, 1)} cm`);
  console.log(`  ppi implied by a leaf 24.5 / 25.0 / 26.0 cm tall (LoC record, MARC 300 $c '26 cm', is the binding height rounded up to the cm): ${f(t.H / (24.5 / 2.54), 1)} / ${f(t.H / (25.0 / 2.54), 1)} / ${f(t.H / (26.0 / 2.54), 1)}`);
  console.log(`  full-measure plates on leaf 133: R003 ${f(frames.R003.W, 1)} px, R004 ${f(frames.R004.W, 1)} px = ${f(frames.R004.W / 133, 2)} in printed at 133 ppi`);
}

console.log("\n(c) PDF-derived files against the JP2 page images (same printed plate frame)");
const zip = path.join(ROOT.replace(/\/\.claude\/worktrees\/[^/]+$/, ""), "docs/reference/S001/raw/fordmethodsandf00faurgoog_jp2.zip");
let sips = false; try { execFileSync("which", ["sips"]); sips = true; } catch {}
if (!existsSync(zip) || !sips) console.log(`  skipped (${existsSync(zip) ? "" : "no JP2 archive at " + zip + " "}${sips ? "" : "no sips"})`);
else {
  const out = path.join(ROOT, "build/photo_process"); mkdirSync(out, { recursive: true });
  for (const [leaf, id] of [[40, "R108"], [128, "R110"], [130, "R111"], [130, "R112"], [132, "R002"], [133, "R004"]]) {
    const name = `fordmethodsandf00faurgoog_${String(leaf - 1).padStart(4, "0")}.jp2`, png = path.join(out, `jp2_leaf${leaf}.png`);
    if (!existsSync(png)) {
      execFileSync("unzip", ["-o", "-q", "-j", zip, `fordmethodsandf00faurgoog_jp2/${name}`, "-d", out]);
      execFileSync("sips", ["-s", "format", "png", path.join(out, name), "--out", png], { stdio: "ignore" });
    }
    const jimg = await loadGrey(png), c = camera(id), fileFr = frames[id];
    const fimg = await loadGrey(c.photoFile);
    let approx = c.photoCrop;
    if (fimg.w !== jimg.w) {
      // the PDF-derived file is the JP2 page cropped near its trim and rescaled: map the box with the trim
      const t = pageTrim(jimg), s0 = fimg.w / t.W;
      approx = [c.photoCrop[0] / s0 + t.L, c.photoCrop[1] / s0 + t.T, c.photoCrop[2] / s0, c.photoCrop[3] / s0];
    }
    const fr = refineFrame(jimg, approx, 30);
    console.log(`  leaf ${leaf} ${id}: JP2 frame ${f(fr.W, 1)} x ${f(fr.H, 1)} (L ${f(fr.L, 1)} T ${f(fr.T, 1)}); file frame ${f(fileFr.W, 1)} x ${f(fileFr.H, 1)}; file / JP2 ${f(fileFr.W / fr.W, 3)} (W) ${f(fileFr.H / fr.H, 3)} (H); file ppi = 133 x ${f(fileFr.W / fr.W, 3)} = ${f((133 * fileFr.W) / fr.W, 1)}`);
  }
}
