// A box of space with the distance to the nearest solid thing in every cell, and which thing that is: so a search can ask thousands of times how deep a body is in something.
// Exact squared distances on the grid in three passes (Felzenszwalb and Huttenlocher 2012); good to about half a cell.
import * as THREE from "three/webgpu";

export const CELL = 0.03;
export class Field {
  readonly n: [number, number, number]; readonly d: Float32Array; readonly id: Uint16Array; readonly names: string[] = ["nothing"]; private done = false;
  /** `lo`, `hi`: corners of the box (m). */
  constructor(readonly lo: [number, number, number], hi: [number, number, number]) { this.n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / CELL) + 1) as [number, number, number]; const N = this.n[0] * this.n[1] * this.n[2]; this.d = new Float32Array(N).fill(1e6); this.id = new Uint16Array(N); }
  name(s: string): number { let i = this.names.indexOf(s); if (i < 0) i = this.names.push(s) - 1; return i; }
  mark(x: number, y: number, z: number, id: number): void { const [a, b, c] = this.n, i = Math.round((x - this.lo[0]) / CELL), j = Math.round((y - this.lo[1]) / CELL), k = Math.round((z - this.lo[2]) / CELL); if (i < 0 || j < 0 || k < 0 || i >= a || j >= b || k >= c) return; const q = i + a * (j + b * k); this.d[q] = 0; this.id[q] = id; }
  /** The surface of a mesh, its points taken by `m` into the box. */
  mesh(g: THREE.BufferGeometry, m: THREE.Matrix4, id: number): void {
    const p = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : p.count, v = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < n; i += 3) {
      for (let e = 0; e < 3; e++) v[e].fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i + e) : i + e).applyMatrix4(m);
      const s = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / (CELL * 0.7)));
      for (let a = 0; a <= s; a++) for (let b = 0; b <= s - a; b++) { const c = s - a - b; this.mark((v[0].x * c + v[1].x * a + v[2].x * b) / s, (v[0].y * c + v[1].y * a + v[2].y * b) / s, (v[0].z * c + v[1].z * a + v[2].z * b) / s, id); }
    }
  }
  /** A wheel is a full disc: nobody works through its spokes. Axis along its own x. */
  disc(m: THREE.Matrix4, r: number, half: number, id: number): void { const v = new THREE.Vector3(), h = CELL * 0.7; for (let x = -half; x <= half + 1e-6; x += h) for (let y = -r; y <= r; y += h) for (let z = -r; z <= r; z += h) if (y * y + z * z <= r * r) { v.set(x, y, z).applyMatrix4(m); this.mark(v.x, v.y, v.z, id); } }
  /** Distances from here on; below 0 inside a solid: what the air outside cannot reach in steps from cell to cell lies inside. */
  finish(): this {
    if (this.done) return this; this.done = true; const [nx, ny, nz] = this.n, D = this.d, I = this.id, N = D.length, air = new Uint8Array(N), todo = new Int32Array(N); let n = 0;
    const go = (q: number): void => { if (!air[q] && D[q] > 0) { air[q] = 1; todo[n++] = q; } };
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i === 0 || k === 0 || i === nx - 1 || k === nz - 1 || j === ny - 1) go(i + nx * (j + ny * k));
    while (n) { const q = todo[--n], i = q % nx, r = (q - i) / nx, j = r % ny, k = (r - j) / ny; if (i) go(q - 1); if (i < nx - 1) go(q + 1); if (j) go(q - nx); if (j < ny - 1) go(q + nx); if (k) go(q - nx * ny); if (k < nz - 1) go(q + nx * ny); }
    const deep = new Float32Array(N); for (let q = 0; q < N; q++) deep[q] = air[q] ? 0 : D[q] === 0 ? 0 : 1e6; const what = new Uint16Array(N); let some = false; for (let q = 0; q < N && !some; q++) some = deep[q] > 0;
    this.spread(D, I); if (!some) return this; const shell = deep; this.spread(shell, what); for (let q = 0; q < N; q++) if (!air[q] && shell[q] > 0 && shell[q] < 9) D[q] = -shell[q]; return this;
  }
  private spread(D: Float32Array, I: Uint16Array): void {
    const [nx, ny, nz] = this.n;
    const pass = (count: number, stride: number, starts: () => Generator<number>): void => {
      const f = new Float64Array(count), l = new Uint16Array(count), v = new Int32Array(count), z = new Float64Array(count + 1);
      for (const s of starts()) {
        let any = false; for (let q = 0; q < count; q++) { f[q] = D[s + q * stride]; l[q] = I[s + q * stride]; any ||= f[q] < 1e6; } if (!any) continue;
        let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
        for (let q = 1; q < count; q++) { let t = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (t <= z[k]) { k--; t = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = t; z[k + 1] = 1e20; }
        k = 0; for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; D[s + q * stride] = (q - v[k]) ** 2 + f[v[k]]; I[s + q * stride] = l[v[k]]; }
      }
    };
    pass(nx, 1, function* () { for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) yield nx * (j + ny * k); });
    pass(ny, nx, function* () { for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) yield i + nx * ny * k; });
    pass(nz, nx * ny, function* () { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) yield i + nx * j; });
    for (let i = 0; i < D.length; i++) D[i] = D[i] > 9e5 ? 9 : Math.sqrt(D[i]) * CELL;
  }
  /** Cell of a point, -1 outside the box: there is nothing known there. */
  at(x: number, y: number, z: number): number { const [a, b, c] = this.n, i = Math.round((x - this.lo[0]) / CELL), j = Math.round((y - this.lo[1]) / CELL), k = Math.round((z - this.lo[2]) / CELL); return i < 0 || j < 0 || k < 0 || i >= a || j >= b || k >= c ? -1 : i + a * (j + b * k); }
}
