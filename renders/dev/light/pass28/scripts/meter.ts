// light pass 28, D146 open item a (report only): emulate the photo1914 exposure meter on the COLOUR renders
// (their exposure is incident-keyed, identical on both sides, so pixel differences are scene differences).
// Meter (world/src/photo1914.ts keyQuad/measure): orthochromatic luminance (weights [0, 0.024, 0.976]) after
// GTAO and vignette, whole frame point-sampled into 64 x 36, P5 (sample index floor(0.05 n)) -> exposure =
// threshold / P5. Here: invert sRGB and the colour map per channel, divide by the colour exposure.
//   npx tsx build/lp28/meter.ts <before colour png> <before json> <after colour png> <after json>
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { COLOUR_MAP, PHOTO_PARAMS } from "../../world/src/photo1914.constants";

const [pa, ja, pb, jb] = process.argv.slice(2);
const GW = 64, GH = 36;
const W8 = PHOTO_PARAMS.orthochromaticResponse.weights_linearRGB as number[];
const vs = PHOTO_PARAMS.vignette.strength, vp = PHOTO_PARAMS.vignette.power;
const lin = (s: number) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));
const unmap = (m: number) => m / (COLOUR_MAP.gain - m / COLOUR_MAP.shoulder);

async function grid(png: string, json: string) {
  const side = JSON.parse(readFileSync(json, "utf8"));
  const E = side.lighting.exposure as number;
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const asp = w / h;
  const out: number[] = [];
  let clipped = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const u = (i + 0.5) / GW, v = (j + 0.5) / GH;
    // bilinear-ish: mean of the 2 x 2 pixels around the sample point
    const x0 = Math.min(w - 2, Math.max(0, Math.floor(u * w - 0.5))), y0 = Math.min(h - 2, Math.max(0, Math.floor(v * h - 0.5)));
    const ch = [0, 0, 0];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const k = ((y0 + dy) * w + x0 + dx) * 3;
      for (let c = 0; c < 3; c++) {
        const s = data[k + c] / 255;
        if (data[k + c] === 255) clipped++;
        ch[c] += unmap(Math.min(lin(s), 0.999 * COLOUR_MAP.gain * COLOUR_MAP.shoulder)) / E / 4;
      }
    }
    // screenUV y: the key quad's screenUV has y down like the image rows (vignette is symmetric anyway)
    const dx = (u - 0.5) * asp, dy = v - 0.5;
    const rr = Math.hypot(dx, dy) / Math.hypot(asp * 0.5, 0.5);
    const vig = 1 - Math.pow(rr, vp) * vs;
    out.push((W8[0] * ch[0] + W8[1] * ch[1] + W8[2] * ch[2]) * vig);
  }
  return { g: out, side, clipped };
}
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))]; };

const A = await grid(pa, ja), B = await grid(pb, jb);
const [qLo, qHi] = PHOTO_PARAMS.paper.fitPercentiles as number[];
const n = A.g.length;
const pA = A.side.lighting.photo ? A.side.lighting.photo : null;
console.log(`grid ${GW}x${GH} = ${n} samples; P5 index ${Math.floor(0.05 * n)}`);
for (const [tag, X] of [["before", A], ["after", B]] as const) {
  console.log(`${tag}: emulated P${qLo} ${pct(X.g, qLo).toExponential(4)}  P5 ${pct(X.g, 5).toExponential(4)}  P${qHi} ${pct(X.g, qHi).toExponential(4)}  (sidecar ortho key of the photo render: ${X.side.lighting.key.ortho.toExponential(4)})`);
}
const r = (x: number) => x.toFixed(4);
console.log(`ratio after/before: emulated P5 ${r(pct(B.g, 5) / pct(A.g, 5))}, P${qLo} ${r(pct(B.g, qLo) / pct(A.g, qLo))}, P${qHi} ${r(pct(B.g, qHi) / pct(A.g, qHi))}`);
// changed cells
const thr = 0.15; // |log2| over 0.15 (about 11 %): above the 8-bit step in the shadows
const p5A = pct(A.g, 5);
const changed: { i: number; j: number; a: number; b: number }[] = [];
for (let k = 0; k < n; k++) if (Math.abs(Math.log2(Math.max(B.g[k], 1e-9) / Math.max(A.g[k], 1e-9))) > thr) changed.push({ i: k % GW, j: Math.floor(k / GW), a: A.g[k], b: B.g[k] });
const darker = changed.filter((c) => c.b > c.a), lighter = changed.filter((c) => c.b < c.a);
console.log(`cells changed by more than ${thr} log2: ${changed.length} (brighter after: ${darker.length}, darker after: ${lighter.length}); rows ${Math.min(...changed.map((c) => c.j))}-${Math.max(...changed.map((c) => c.j))} of ${GH}`);
console.log(`  of those, at or below the before frame's P5 (${p5A.toExponential(3)}) before: ${changed.filter((c) => c.a <= p5A).length}; at or below it after: ${changed.filter((c) => c.b <= p5A).length}`);
// counterfactuals: apply only the brightening changes / only the darkening changes to the before grid
const apply = (set: typeof changed) => { const g = [...A.g]; for (const c of set) g[c.j * GW + c.i] = c.b; return g; };
console.log(`counterfactual P5 / before P5: only the cells that got brighter ${r(pct(apply(darker), 5) / p5A)}; only the cells that got darker ${r(pct(apply(lighter), 5) / p5A)}; all changed cells ${r(pct(apply(changed), 5) / p5A)}`);
const unchanged = A.g.map((_, k) => k).filter((k) => !changed.some((c) => c.j * GW + c.i === k));
const medRatio = pct(unchanged.map((k) => B.g[k] / Math.max(A.g[k], 1e-12)), 50);
console.log(`unchanged cells: median after/before ${r(medRatio)}`);
console.log("brightened cells in the before frame's darkest 5 % (i, j, before, after):");
for (const c of darker.filter((c) => c.a <= p5A).sort((x, y) => x.j - y.j || x.i - y.i)) console.log(`  ${c.i},${c.j}  ${c.a.toExponential(3)} -> ${c.b.toExponential(3)}`);
console.log(`photo exposure in the photo sidecars is threshold / P5: the ratio of exposures equals 1 / ratio of P5 (sidecar ${pA ? "" : "n/a"})`);
