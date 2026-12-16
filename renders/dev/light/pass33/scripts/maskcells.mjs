// Light pass 33 step G1: floor-mask texels that changed by more than 8 levels, binned in 5 ft cells
// (image row 0 = north edge Y 906 ft, column 0 = X 252 ft, 504/1728 ft per texel).
//   node build/p33/maskcells.mjs <old.webp> <new.webp>
import sharp from "sharp";
const [a, b] = process.argv.slice(2);
const A = await sharp(a).raw().toBuffer({ resolveWithObject: true }), B = await sharp(b).raw().toBuffer();
const { width: W, height: H, channels: C } = A.info;
const s = 504 / W, cells = {};
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < C; c++) {
  const i = (y * W + x) * C + c, d = B[i] - A.data[i];
  if (Math.abs(d) > 8) {
    const X = 252 + x * s, Y = 906 - y * s, k = `X ${Math.floor(X / 5) * 5} Y ${Math.floor(Y / 5) * 5} c${c}`;
    cells[k] = cells[k] || [0, 0]; cells[k][0]++; cells[k][1] += d;
  }
}
for (const [k, v] of Object.entries(cells).sort((p, q) => q[1][0] - p[1][0]).slice(0, 30)) console.log(k, "texels", v[0], "mean change", (v[1] / v[0]).toFixed(1));
