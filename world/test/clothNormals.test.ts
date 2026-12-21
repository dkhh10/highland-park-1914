// Crowd r39 (D233 item 2): shirt and jacket normals relaxed off the body's anatomy (world/src/clothNormals.ts).
import { describe, expect, it } from "vitest";
import { relaxClothNormals } from "../src/clothNormals";
import { clothRelaxReport } from "../tools/cloth_relax_report";

// a 20 x 20 grid (1 m, 5 cm cells) with a "pectoral" bump; vertices x >= 0.5 are not selected
function grid() {
  const n = 21, pos: number[] = [], nrm: number[] = [], idx: number[] = [];
  const h = (x: number, y: number) => 0.03 * Math.exp(-((x - 0.3) ** 2 + (y - 0.5) ** 2) / 0.01);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / (n - 1), y = j / (n - 1), e = 1e-4;
    pos.push(x, y, h(x, y));
    const dx = (h(x + e, y) - h(x - e, y)) / (2 * e), dy = (h(x, y + e) - h(x, y - e)) / (2 * e);
    const l = Math.hypot(dx, dy, 1);
    nrm.push(-dx / l, -dy / l, 1 / l);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i;
    idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx, count: n * n };
}

describe("cloth normal relaxation (crowd r39)", () => {
  it("flattens the mid-scale modelling of the selected cloth and leaves the rest alone", () => {
    const g = grid();
    const before = g.nrm.slice();
    const st = relaxClothNormals(g.pos, g.nrm, g.idx, g.count, (i) => g.pos[i * 3] < 0.5);
    expect(st.ringDevAfter).toBeLessThan(st.ringDevBefore * 0.7);
    for (let i = 0; i < g.count; i++) {
      if (g.pos[i * 3] >= 0.5) for (let a = 0; a < 3; a++) expect(g.nrm[i * 3 + a]).toBe(before[i * 3 + a]);
      expect(Math.hypot(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2])).toBeCloseTo(1, 5);
    }
  });
  it("does not weld a fold: coincident vertices facing opposite ways keep their sides (r39 black collars)", () => {
    // two copies of one quad at the same positions, normals +z (outer) and -z (lip turned in)
    const q = [0, 0, 0, 0.02, 0, 0, 0.02, 0.02, 0, 0, 0.02, 0];
    const pos = new Float32Array([...q, ...q]);
    const nrm = new Float32Array([...Array(4).fill([0, 0, 1]).flat(), ...Array(4).fill([0, 0, -1]).flat()]);
    const index = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6];
    relaxClothNormals(pos, nrm, index, 8, () => true);
    for (let v = 0; v < 8; v++) expect(nrm[v * 3 + 2]).toBeCloseTo(v < 4 ? 1 : -1, 5);
  });
  it("is deterministic", () => {
    const a = grid(), b = grid();
    relaxClothNormals(a.pos, a.nrm, a.idx, a.count, () => true);
    relaxClothNormals(b.pos, b.nrm, b.idx, b.count, () => true);
    expect(Array.from(a.nrm)).toEqual(Array.from(b.nrm));
  });
  it("on the shipped bodies, every LOD's shirts lose at least a quarter of their ring deviation", async () => {
    const r = await clothRelaxReport();
    expect(Object.keys(r).length).toBe(15);
    for (const s of Object.values(r)) {
      expect(s.vertices).toBeGreaterThan(200);
      expect(s.ringDevAfter).toBeLessThan(s.ringDevBefore * 0.75);
    }
  }, 60_000);
});
