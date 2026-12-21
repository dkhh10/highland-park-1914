// Crowd r39 (D233 item 4): waistcoat edge-loop measurement (clothNormals.ts smoothEdgeLoops; not wired at runtime).
import { describe, expect, it } from "vitest";
import { boundaryLoops, EDGE_MAX_MOVE_M, smoothEdgeLoops } from "../src/clothNormals";

// a ring strip (two loops of 40) with a sawtooth on the outer loop
function strip(tooth: number) {
  const pos: number[] = [], idx: number[] = [];
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    pos.push(0.2 * Math.cos(a), 0.2 * Math.sin(a), 0);
    const r = 0.25 + (i % 2 ? tooth : -tooth);
    pos.push(r * Math.cos(a), r * Math.sin(a), 0);
  }
  for (let i = 0; i < n; i++) {
    const a = 2 * i, b = 2 * i + 1, c = 2 * ((i + 1) % n), d = 2 * ((i + 1) % n) + 1;
    idx.push(a, b, c, b, d, c);
  }
  return { pos: new Float32Array(pos), idx, count: 2 * n };
}

describe("waistcoat edge loops (crowd r39, measurement)", () => {
  it("finds both loops of a strip", () => {
    const s = strip(0);
    expect(boundaryLoops(s.pos, s.idx, s.count, () => true).loops.map((l) => l.length).sort()).toEqual([40, 40]);
  });
  it("takes the teeth out of a sawtooth edge, within the move cap", () => {
    const s = strip(0.004);
    const st = smoothEdgeLoops(s.pos, s.idx, s.count, () => true);
    // a smooth 40-vertex loop turns 360/40 = 9 deg per vertex; the teeth add to that
    expect(st.turnBefore).toBeGreaterThan(15);
    expect(st.turnAfter).toBeLessThan(9.5);
    expect(st.maxMoveMm).toBeLessThanOrEqual(EDGE_MAX_MOVE_M * 1000 + 1e-6);
  });
});

describe("waistcoat lip teeth (crowd r39, lipGap)", () => {
  it("is zero when the lip takes the surface's own edge, positive when resampled", async () => {
    const { lipGap } = await import("../tools/cloth_edges_report");
    // a disc ring with an outer edge of 40 vertices (surface) and a separate lip ring of 12 or 40 on the same circle
    const make = (nLip: number) => {
      const pos: number[] = [], idx: number[] = [];
      const ring = (r: number, n: number) => { const o = pos.length / 3; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; pos.push(r * Math.cos(a), r * Math.sin(a), 0); } return o; };
      const strip = (a0: number, b0: number, n: number) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a0 + i, b0 + i, a0 + j, b0 + i, b0 + j, a0 + j); } };
      const s0 = ring(0.15, 40), s1 = ring(0.2, 40); strip(s0, s1, 40);
      const l0 = ring(0.2, nLip), l1 = ring(0.21, nLip); strip(l0, l1, nLip);
      return { pos: new Float32Array(pos), idx };
    };
    const a = make(12), b = make(40);
    const ga = lipGap(a.pos, a.idx, a.pos.length / 3, () => true), gb = lipGap(b.pos, b.idx, b.pos.length / 3, () => true);
    expect(Math.max(...gb)).toBeLessThan(1e-6);
    expect(Math.max(...ga)).toBeGreaterThan(0.001);
  });
});
