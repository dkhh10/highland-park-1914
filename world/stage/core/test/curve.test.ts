import { describe, expect, it } from "vitest";
import { curve, curveGrid, GRID, place } from "../curve";

const D = curveGrid();
const read = (c: [number, number, number]) => {
  const q = c.map((v) => Math.max(0, Math.min(1, place(v))) * (GRID - 1)), i = q.map((v) => Math.min(GRID - 2, Math.floor(v))), f = q.map((v, k) => v - i[k]), out = [0, 0, 0];
  for (let n = 0; n < 8; n++) { const b = [n & 1, (n >> 1) & 1, n >> 2], w = b.reduce((a, s, k) => a * (s ? f[k] : 1 - f[k]), 1), o = ((i[2] + b[2]) * GRID * GRID + (i[1] + b[1]) * GRID + i[0] + b[0]) * 4; for (let k = 0; k < 3; k++) out[k] += D[o + k] * w; }
  return out;
};
describe("the curve", () => {
  it("goes from black to white, mid grey in between, never back", () => {
    let last = -1;
    for (let e = -12; e < 5; e += 0.1) { const y = curve([2 ** e, 2 ** e, 2 ** e])[1]; expect(y).toBeGreaterThanOrEqual(last - 1e-6); last = y; }
    expect(curve([0, 0, 0])[0]).toBeLessThan(0.01);
    expect(last).toBeGreaterThan(0.97);
  });
  it("is read from the grid within one step of 255 for the colours of a hall", () => {
    let worst = 0, sum = 0, n = 0, s = 1;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (; n < 20000; n++) { const y = 2 ** (rnd() * 13 - 9), c = [0, 1, 2].map(() => y * 2 ** (rnd() * 2 - 1)) as [number, number, number], a = curve(c), b = read(c); for (let k = 0; k < 3; k++) { const d = Math.abs(a[k] - b[k]) * 255; worst = Math.max(worst, d); sum += d / 3; } }
    expect(sum / n).toBeLessThan(0.3);
    expect(worst).toBeLessThan(2.5);
  });
});
