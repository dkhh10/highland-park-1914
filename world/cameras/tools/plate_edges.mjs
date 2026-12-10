// Edge map and straight-line extraction for a plate or a render (camera registration aid).
//   node world/cameras/tools/plate_edges.mjs <img> <x> <y> <w> <h> <blurSigma> <outPrefix> [--resize W] [--lines N]
// Writes <outPrefix>_edges.png (white edges on black, crop size, or resized to W wide) and
// <outPrefix>_lines.json: the N strongest straight segments (Hough on the thinned edge map),
// each {u1,v1,u2,v2,len,angleDeg,votes} in crop pixels (before any resize). Halftone screens are
// suppressed by the Gaussian blur; edges are non-maximum-suppressed gradient maxima above an
// adaptive threshold (85th percentile of the gradient magnitude).
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const a = process.argv.slice(2);
const opt = (n, d) => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : d; };
const [img, x, y, w, h, sig, prefix] = a;
// --scale k: process at k times the crop size (k < 1 for large photographs); every coordinate
// written to _lines.json is converted back to crop pixels.
const K = +opt("scale", "1");
const X = +x, Y = +y, W0 = +w, H0 = +h, SIG = +sig;
const W = Math.round(W0 * K), H = Math.round(H0 * K);
const resizeW = opt("resize", null) ? +opt("resize") : null;
const nLines = +opt("lines", "40");

let pipe = sharp(img).extract({ left: X, top: Y, width: W0, height: H0 }).resize(W, H, { kernel: "lanczos3" }).greyscale();
if (SIG > 0.3) pipe = pipe.blur(SIG);
const { data } = await pipe.raw().toBuffer({ resolveWithObject: true });
const g = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) g[i] = data[i];
const gx = new Float32Array(W * H), gy = new Float32Array(W * H), mag = new Float32Array(W * H);
for (let v = 1; v < H - 1; v++)
  for (let u = 1; u < W - 1; u++) {
    const i = v * W + u;
    const sx = g[i - W + 1] + 2 * g[i + 1] + g[i + W + 1] - g[i - W - 1] - 2 * g[i - 1] - g[i + W - 1];
    const sy = g[i + W - 1] + 2 * g[i + W] + g[i + W + 1] - g[i - W - 1] - 2 * g[i - W] - g[i - W + 1];
    gx[i] = sx; gy[i] = sy; mag[i] = Math.hypot(sx, sy);
  }
const sorted = Array.from(mag).sort((p, q) => p - q);
const thr = sorted[Math.floor(sorted.length * 0.85)];
const edge = new Uint8Array(W * H);
for (let v = 2; v < H - 2; v++)
  for (let u = 2; u < W - 2; u++) {
    const i = v * W + u, m = mag[i];
    if (m < thr) continue;
    const ang = Math.atan2(gy[i], gx[i]);
    const du = Math.round(Math.cos(ang)), dv = Math.round(Math.sin(ang));
    if (m >= mag[i + dv * W + du] && m >= mag[i - dv * W - du]) edge[i] = 1;
  }
// Edge image
const out = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) out[i] = edge[i] ? 255 : 0;
let ep = sharp(out, { raw: { width: W, height: H, channels: 1 } });
if (resizeW) ep = ep.resize(resizeW, Math.round((H * resizeW) / W), { kernel: "nearest" });
await ep.png().toFile(`${prefix}_edges.png`);

// Hough: theta 0..180 step 0.5 deg, rho step 1 px; votes weighted by gradient direction agreement.
const NT = 360, diag = Math.ceil(Math.hypot(W, H)), NR = 2 * diag + 1;
const acc = new Float32Array(NT * NR);
const cosT = new Float32Array(NT), sinT = new Float32Array(NT);
for (let t = 0; t < NT; t++) { const th = (t * Math.PI) / NT; cosT[t] = Math.cos(th); sinT[t] = Math.sin(th); }
const pts = [];
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) if (edge[v * W + u]) pts.push(v * W + u);
for (const i of pts) {
  const u = i % W, v = (i / W) | 0, ga = Math.atan2(gy[i], gx[i]);
  for (let t = 0; t < NT; t++) {
    // the line normal must agree with the gradient within 10 deg
    const th = (t * Math.PI) / NT;
    let d = Math.abs(((ga - th) % Math.PI + Math.PI) % Math.PI);
    d = Math.min(d, Math.PI - d);
    if (d > 0.1745) continue;
    const r = Math.round(u * cosT[t] + v * sinT[t]) + diag;
    acc[t * NR + r] += 1;
  }
}
const lines = [];
const used = new Uint8Array(NT * NR);
for (let k = 0; k < nLines * 4 && lines.length < nLines; k++) {
  let best = -1, bi = -1;
  for (let i = 0; i < acc.length; i++) if (!used[i] && acc[i] > best) { best = acc[i]; bi = i; }
  if (best < 15) break;
  const t = Math.floor(bi / NR), r = (bi % NR) - diag;
  // suppress neighbourhood
  for (let dt = -6; dt <= 6; dt++) for (let dr = -6; dr <= 6; dr++) {
    const tt = (t + dt + NT) % NT, rr = r + diag + dr;
    if (rr >= 0 && rr < NR) used[tt * NR + rr] = 1;
  }
  // collect supporting points within 1.2 px, find the longest run with gaps <= 6 px
  const c = cosT[t], s = sinT[t];
  const sup = [];
  for (const i of pts) {
    const u = i % W, v = (i / W) | 0;
    if (Math.abs(u * c + v * s - r) <= 1.2) sup.push([u, v, -u * s + v * c]);
  }
  sup.sort((p, q) => p[2] - q[2]);
  let bestRun = null, start = 0;
  for (let j = 1; j <= sup.length; j++) {
    if (j === sup.length || sup[j][2] - sup[j - 1][2] > 6) {
      const run = sup.slice(start, j);
      if (!bestRun || run.length > bestRun.length) bestRun = run;
      start = j;
    }
  }
  if (!bestRun || bestRun.length < 20) continue;
  // least-squares refit of the run
  const n = bestRun.length;
  const mu = bestRun.reduce((p, q) => p + q[0], 0) / n, mv = bestRun.reduce((p, q) => p + q[1], 0) / n;
  let suu = 0, svv = 0, suv = 0;
  for (const [u, v] of bestRun) { suu += (u - mu) ** 2; svv += (v - mv) ** 2; suv += (u - mu) * (v - mv); }
  const ang = 0.5 * Math.atan2(2 * suv, suu - svv);
  const du = Math.cos(ang), dv = Math.sin(ang);
  let tmin = Infinity, tmax = -Infinity;
  for (const [u, v] of bestRun) { const tt = (u - mu) * du + (v - mv) * dv; tmin = Math.min(tmin, tt); tmax = Math.max(tmax, tt); }
  const seg = { u1: +((mu + tmin * du) / K).toFixed(1), v1: +((mv + tmin * dv) / K).toFixed(1), u2: +((mu + tmax * du) / K).toFixed(1), v2: +((mv + tmax * dv) / K).toFixed(1), len: +((tmax - tmin) / K).toFixed(1), angleDeg: +((ang * 180) / Math.PI).toFixed(2), votes: n };
  if (seg.u1 > seg.u2) [seg.u1, seg.v1, seg.u2, seg.v2] = [seg.u2, seg.v2, seg.u1, seg.v1];
  lines.push(seg);
}
lines.sort((p, q) => q.len - p.len);
writeFileSync(`${prefix}_lines.json`, JSON.stringify(lines, null, 1));
console.log(`${prefix}_edges.png, ${lines.length} lines (edge threshold ${thr.toFixed(1)}, ${pts.length} edge px)`);
for (const l of lines.slice(0, nLines)) console.log(JSON.stringify(l));
