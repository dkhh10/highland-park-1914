// 02: periodic structure (halftone screen or its moire, JPEG/JP2 artefacts) in each plate (section 3).
//   node docs/research/photo_process_scripts/02_halftone_fft.mjs
// Welch average of Hann-windowed 256 x 256 power spectra (tiles at half overlap inside the
// camera's photoCrop, inset by 4 px; R001, the photographic print, on a central 1024 x 1024
// region as control). The log spectrum is whitened by subtracting its 13 x 13 local mean; peaks are
// 3 x 3 local maxima of the whitened log spectrum in the half plane fy > 0 (or fy = 0, fx > 0).
//  - "off-axis": radius 0.02 to 0.5 cycles/px and more than 2 bins (0.008 c/px) from both axes
//    (a printed screen or its moire; axis lines are dominated by frame edges, scan rows and
//    8 x 8 compression blocks);
//  - "on-axis": within 1 bin of an axis, radius 0.1 to 0.5 (compression-block or resampling
//    artefacts candidates; flagged when on a multiple of 1/8 cycles/px).
// Excess = whitened log10 power (1.0 = ten times the local mean). Sub-bin peak position by a
// parabola through the 3 bins in x and in y. Frequencies in cycles per file pixel; angle in
// degrees from the image x axis (y down).
import { PLATES, plateImage, power2d, f } from "./lib.mjs";

const N = 256;
let top2R108 = null;
for (const id of PLATES) {
  const { img } = await plateImage(id);
  let x0 = 4, y0 = 4, x1 = img.w - 4, y1 = img.h - 4;
  if (id === "R001") { x0 = Math.round(img.w / 2 - 512); y0 = Math.round(img.h / 2 - 512); x1 = x0 + 1024; y1 = y0 + 1024; }
  const S = new Float64Array(N * N);
  let tiles = 0;
  for (let ty = y0; ty + N <= y1; ty += N / 2) for (let tx = x0; tx + N <= x1; tx += N / 2) {
    const P = power2d(img, tx, ty, N); tiles++;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) S[a * N + b] += P[a][b];
  }
  const L = S.map((v) => Math.log10(v + 1e-12));
  const Wt = new Float64Array(N * N);
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    let s = 0, c = 0;
    for (let da = -6; da <= 6; da++) for (let db = -6; db <= 6; db++) { const y = a + da, x = b + db; if (y >= 0 && y < N && x >= 0 && x < N) { s += L[y * N + x]; c++; } }
    Wt[a * N + b] = L[a * N + b] - s / c;
  }
  const off = [], on = [];
  for (let a = N / 2; a < N - 1; a++) for (let b = 1; b < N - 1; b++) {
    const ix = b - N / 2, iy = a - N / 2;
    if (iy === 0 && ix <= 0) continue;
    const v = Wt[a * N + b];
    let isMax = true;
    for (let da = -1; da <= 1 && isMax; da++) for (let db = -1; db <= 1; db++) if ((da || db) && a + da >= 0 && Wt[(a + da) * N + b + db] > v) { isMax = false; break; }
    if (!isMax) continue;
    const sub = (m, z, p) => { const den = m - 2 * z + p; return den !== 0 ? 0.5 * (m - p) / den : 0; };
    const fx = (ix + sub(Wt[a * N + b - 1], v, Wt[a * N + b + 1])) / N;
    const fy = (iy + (a > N / 2 ? sub(Wt[(a - 1) * N + b], v, Wt[(a + 1) * N + b]) : 0)) / N;
    const r = Math.hypot(fx, fy);
    if (Math.abs(ix) > 2 && Math.abs(iy) > 2 && r >= 0.02 && r <= 0.5) off.push({ fx, fy, r, v });
    else if ((Math.abs(ix) <= 1 || Math.abs(iy) <= 1) && r >= 0.1 && r <= 0.5) on.push({ fx, fy, r, v, b8: Math.abs(r * 8 - Math.round(r * 8)) < 0.03 });
  }
  off.sort((p, q) => q.v - p.v); on.sort((p, q) => q.v - p.v);
  // noise reference: distribution of whitened values over all off-axis bins in the same radius range
  const all = [];
  for (let a = N / 2 + 3; a < N; a++) for (let b = 0; b < N; b++) { const ix = b - N / 2, iy = a - N / 2, r = Math.hypot(ix, iy) / N; if (Math.abs(ix) > 2 && r >= 0.02 && r <= 0.5) all.push(Wt[a * N + b]); }
  all.sort((p, q) => p - q);
  const pc = (q) => all[Math.min(all.length - 1, Math.floor(q * all.length))];
  const line = (p) => `f (${f(p.fx, 4)}, ${f(p.fy, 4)})  r ${f(p.r, 4)}  period ${f(1 / p.r, 2)} px  angle ${f((Math.atan2(p.fy, p.fx) * 180) / Math.PI, 1)}  excess ${f(p.v, 2)}${p.b8 ? "  [multiple of 1/8]" : ""}`;
  console.log(`${id}: ${tiles} tiles; whitened noise over ${all.length} off-axis bins: 99th ${f(pc(0.99), 2)}, 99.9th ${f(pc(0.999), 2)}, max ${f(all[all.length - 1], 2)}; off-axis peaks:`);
  for (const p of off.slice(0, 6)) console.log("   " + line(p));
  console.log(`  on-axis peaks:`);
  for (const p of on.slice(0, 3)) console.log("   " + line(p));
  if (id === "R108") {
    top2R108 = off.slice(0, 2);
    // amplitude of the two moire components: a sinusoid A cos(2 pi f x) gives a Hann-windowed peak
    // |F| = (A / 2) (N / 2)^2, so A = 8 sqrt(P) / N^2 (P = tile-averaged power at the nearest bin;
    // scalloping can lower it by up to about 30 % when the peak falls between bins)
    for (const p of top2R108) {
      const b = Math.round(p.fx * N + N / 2), a = Math.round(p.fy * N + N / 2);
      let P = 0; for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) P = Math.max(P, S[(a + da) * N + b + db] / tiles);
      console.log(`  moire component (${f(p.fx, 4)}, ${f(p.fy, 4)}): amplitude ${f((8 * Math.sqrt(P)) / (N * N), 2)} grey levels (of 255), peak to peak ${f((16 * Math.sqrt(P)) / (N * N), 2)}`);
    }
  }
}

// Screen ruling behind R108's moire. The moire vectors a1, a2 (cycles per file px) are the screen's
// two fundamentals g1, g2 folded by sampling: g = a + k, k an integer vector in cycles per px of
// the grid that did the sampling. Sampling grid taken as the JP2 page image (133 ppi nominal; the
// file is the JP2 rescaled by 1.126, script 01), so a_jp2 = 1.126 a_file. A screen has |g1| = |g2|
// and g1 perpendicular to g2. Every k pair with |k| <= 2 is scored; the lowest residuals are listed
// (residual = |cos(g1, g2)| + ||g1| - |g2|| / mean |g|). Ruling = |g| x ppi.
const SCALE = 1.126, PPIS = [125.5, 133];
const [p1, p2] = top2R108;
const a1 = [p1.fx * SCALE, p1.fy * SCALE], a2 = [p2.fx * SCALE, p2.fy * SCALE];
// Families of k pairs: the two folds must be perpendicular and of equal length (|k| = 1 axis,
// sqrt 2 diagonal, 2 axis, sqrt 5, 2 sqrt 2). Within a family every sign and order variant is tried
// and the best residual kept. All families fit (the folding is exactly ambiguous for small a);
// the list shows what each implies.
const fams = { "|k|=1 (screen near 0/90 deg)": [1, 0], "|k|=sqrt2 (near 45 deg)": [1, 1], "|k|=2 (near 0/90 deg)": [2, 0], "|k|=sqrt5": [2, 1], "|k|=2sqrt2 (near 45 deg)": [2, 2] };
console.log(`\nR108 moire a1 (${f(a1[0], 4)}, ${f(a1[1], 4)}), a2 (${f(a2[0], 4)}, ${f(a2[1], 4)}) cycles per JP2 px; |a1| ${f(Math.hypot(...a1), 4)}, |a2| ${f(Math.hypot(...a2), 4)}`);
for (const [name, [p, q]] of Object.entries(fams)) {
  const rots = [[p, q], [-q, p], [-p, -q], [q, -p]];
  let best = null;
  for (const k1 of rots) for (const k2 of rots) {
    if (k1[0] * k2[0] + k1[1] * k2[1] !== 0) continue;
    const g1 = [a1[0] + k1[0], a1[1] + k1[1]], g2 = [a2[0] + k2[0], a2[1] + k2[1]];
    const n1 = Math.hypot(...g1), n2 = Math.hypot(...g2);
    const cos = (g1[0] * g2[0] + g1[1] * g2[1]) / (n1 * n2);
    const res = Math.abs(cos) + Math.abs(n1 - n2) / ((n1 + n2) / 2);
    const ang = ((((Math.atan2(g1[1], g1[0]) * 180) / Math.PI) % 90) + 90) % 90;
    if (!best || res < best.res) best = { res, n: (n1 + n2) / 2, ang, k1, k2, k: `${JSON.stringify(k1)} ${JSON.stringify(k2)}` };
  }
  console.log(`  ${name}: k ${best.k}, |g| ${f(best.n, 3)} c/px -> ${PPIS.map((x) => f(best.n * x, 0)).join(" to ")} lpi (JP2 at ${PPIS.join(" to ")} ppi), screen angle ${f(best.ang, 1)} deg mod 90, residual ${f(best.res, 3)}`);
  // if the folding happened on the file's own grid (149.8 ppi) instead of the JP2 grid
  const g1 = [p1.fx + best.k1[0], p1.fy + best.k1[1]], g2 = [p2.fx + best.k2[0], p2.fy + best.k2[1]];
  const nf = (Math.hypot(...g1) + Math.hypot(...g2)) / 2;
  console.log(`      same family folded on the file grid (149.8 ppi): |g| ${f(nf, 3)} c/px -> ${f(nf * 149.8, 0)} lpi`);
}
