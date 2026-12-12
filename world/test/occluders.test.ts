// Light pass 14: the occluder sphere fit and the per-cell lists.
import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { assetSpheres, eigenSym3, Occluders } from "../src/lighting/occluders";

describe("eigenSym3", () => {
  it("returns the eigenvalues of a diagonal matrix, largest first", () => {
    const { values } = eigenSym3([[1, 0, 0], [0, 3, 0], [0, 0, 2]]);
    expect(values.map((v) => +v.toFixed(6))).toEqual([3, 2, 1]);
  });
  it("diagonalises a rotated matrix (A v = l v)", () => {
    const m = [[2, 1, 0], [1, 2, 0], [0, 0, 1]];
    const { values, vectors } = eigenSym3(m);
    for (let k = 0; k < 3; k++) {
      const v = vectors[k];
      for (let i = 0; i < 3; i++) expect(m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2]).toBeCloseTo(values[k] * v[i], 6);
    }
  });
});

describe("assetSpheres", () => {
  it("fits one sphere to a small box and several along a long one", () => {
    const small = assetSpheres([{ geometry: new THREE.BoxGeometry(0.5, 0.5, 0.5), local: new THREE.Matrix4() }]);
    expect(small.length).toBe(1);
    expect(small[0].r).toBeGreaterThan(0.2);
    expect(small[0].r).toBeLessThan(0.5);
    const long = assetSpheres([{ geometry: new THREE.BoxGeometry(4, 0.8, 0.8, 16, 4, 4), local: new THREE.Matrix4() }]);
    expect(long.length).toBeGreaterThan(2);
    for (const s of long) expect(Math.abs(s.c.y)).toBeLessThan(0.05);
  });
});

describe("Occluders", () => {
  it("lists a sphere in the cells around it and none far away", () => {
    const o = new Occluders({ cells: 16, cellM: 0.5, perCell: 4, maxSpheres: 8 });
    o.begin();
    o.add(0.25, 1, 0.25, 0.2, 0.3, 5);
    o.end(0, 0);
    const N = 16, K = 4;
    const cellOf = (x: number, z: number) => Math.floor((z - o.origin.y) / 0.5) * N + Math.floor((x - o.origin.x) / 0.5);
    const d = (o as unknown as { cellData: Float32Array }).cellData;
    expect(d[cellOf(0.25, 0.25) * K]).toBe(0);
    expect(d[cellOf(3.6, 3.6) * K]).toBe(-1);
  });
  it("drops spheres beyond its capacity and counts them", () => {
    const o = new Occluders({ cells: 8, cellM: 0.5, perCell: 4, maxSpheres: 2 });
    o.begin();
    for (let i = 0; i < 3; i++) o.add(i, 1, 0, 0.1, 0.2, -1);
    expect(o.n).toBe(2);
    expect(o.dropped).toBe(1);
  });
});
