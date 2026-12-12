// Light pass 12: the haze in-scatter source of an ambient cube (world/src/lighting/hazeSource.ts).
import { describe, expect, it } from "vitest";
import { hazeSourceOfCube, hg4pi } from "../src/lighting/hazeSource";
import probes from "../../assets/light/shop_se.probes.json";

/** Quadrature over the sphere: n x 2n cells (theta, phi). */
function sphere(n: number, f: (d: [number, number, number], w: number) => void) {
  for (let i = 0; i < n; i++) {
    const t0 = (i * Math.PI) / n, t1 = ((i + 1) * Math.PI) / n, t = (t0 + t1) / 2;
    for (let j = 0; j < 2 * n; j++) {
      const p = ((j + 0.5) * Math.PI) / n;
      const w = (Math.cos(t0) - Math.cos(t1)) * (Math.PI / n);
      f([Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)], w);
    }
  }
}
const AXES: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Ambient cube (E/pi per face, grey) of a radiance field L(direction towards the light). */
function cubeOf(L: (d: [number, number, number]) => number) {
  const faces = AXES.map(() => 0);
  sphere(200, (d, w) => AXES.forEach((n, k) => (faces[k] += (L(d) * Math.max(0, dot(n, d)) * w) / Math.PI)));
  return faces.map((v) => [v, v, v]);
}
/** Exact single-scattering source towards the camera for a view direction (ray from the camera). */
function exactSource(L: (d: [number, number, number]) => number, g: number, view: [number, number, number]) {
  let s = 0;
  sphere(200, (d, w) => (s += (L(d) * hg4pi(g, dot(d, view)) * w) / (4 * Math.PI)));
  return s;
}

describe("haze source from an ambient cube", () => {
  it("an isotropic field gives its radiance and no direction", () => {
    const s = hazeSourceOfCube(cubeOf(() => 0.01));
    expect(s.c0[0]).toBeCloseTo(0.01, 5);
    expect(s.gs).toBeLessThan(1e-3);
  });

  it("an HG-shaped field is recovered: level, direction, spread, and the exact source", () => {
    const d0: [number, number, number] = [0.8, 0.3, -0.52];
    const n = Math.hypot(...d0);
    const dir = d0.map((x) => x / n) as [number, number, number];
    const gs = 0.6, g = 0.35, c0 = 0.008;
    const L = (d: [number, number, number]) => c0 * hg4pi(gs, dot(d, dir));
    const s = hazeSourceOfCube(cubeOf(L));
    expect(s.c0[0] / c0).toBeGreaterThan(0.95);
    expect(s.c0[0] / c0).toBeLessThan(1.05);
    expect(s.gs).toBeGreaterThan(0.55);
    expect(s.gs).toBeLessThan(0.65);
    expect(dot(s.dir, dir)).toBeGreaterThan(0.999);
    for (const view of [dir, [0, 1, 0], [-dir[0], -dir[1], -dir[2]], [1, 0, 0]] as [number, number, number][]) {
      const model = s.c0[0] * hg4pi(g * s.gs, dot(s.dir, view));
      const exact = exactSource(L, g, view);
      expect(Math.abs(model / exact - 1)).toBeLessThan(0.06);
    }
  });

  it("HG with a sphere mean of 1", () => {
    let m = 0;
    sphere(200, (d, w) => (m += (hg4pi(0.3, d[1]) * w) / (4 * Math.PI)));
    expect(m).toBeCloseTo(1, 3);
  });

  it("the shipped probes give asymmetries inside (0, 0.95) and a sawtooth-level light near the horizontal", () => {
    const p = probes as unknown as { dims: number[]; data: number[]; Z_ft: number[] };
    const [nx, ny, nz] = p.dims;
    const elev: number[][] = p.Z_ft.map(() => []);
    for (let iz = 0; iz < nz; iz++)
      for (let i = 0; i < nx * ny; i++) {
        const b = ((iz * nx * ny) + i) * 18;
        const cube = [0, 1, 2, 3, 4, 5].map((k) => p.data.slice(b + 3 * k, b + 3 * k + 3));
        const s = hazeSourceOfCube(cube);
        expect(s.gs).toBeGreaterThan(0);
        expect(s.gs).toBeLessThanOrEqual(0.95);
        elev[iz].push((Math.asin(s.dir[1]) * 180) / Math.PI);
      }
    const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    // 15 ft (inside the sawtooth): the light comes from the glazing beside the probe, not from the 48-deg key.
    const k15 = p.Z_ft.indexOf(15);
    expect(k15).toBeGreaterThanOrEqual(0);
    expect(med(elev[k15])).toBeLessThan(25);
  });
});
