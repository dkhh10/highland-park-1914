// Probe grid of the hall: L1 irradiance per colour channel and the share of each axis (docs/showpiece/hall_light.md section 4).

import * as THREE from "three/webgpu";

export interface ProbeGrid {
  n: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
  /** One RGBA half-float volume per colour channel: (c, gx, gy, gz). */
  data: [Uint16Array, Uint16Array, Uint16Array];
  /** One more volume: (qx, qy, qz, 0), what the two sides across each axis get together, as a share above c. */
  axes: Uint16Array;
  /** Two grids one behind the other (along z): of the sky, and of the lamps. `n` is that of one. */
  two?: boolean;
}

export function parseProbes(buf: ArrayBuffer, meta: { n: [number, number, number]; min: [number, number, number]; max: [number, number, number] }): ProbeGrid {
  const len = meta.n[0] * meta.n[1] * meta.n[2] * 4;
  const all = new Uint16Array(buf);
  if (all.length !== len * 4) throw new Error(`probes: ${all.length} values, expected ${len * 4}`);
  return { ...meta, data: [all.slice(0, len), all.slice(len, 2 * len), all.slice(2 * len, 3 * len)], axes: all.slice(3 * len) };
}

/** Two grids in the same volumes. */
export function bothProbes(a: ProbeGrid, b: ProbeGrid): ProbeGrid {
  const join = (p: Uint16Array, q: Uint16Array): Uint16Array => { const o = new Uint16Array(p.length + q.length); o.set(p); o.set(q, p.length); return o; };
  return { ...a, data: [0, 1, 2].map((k) => join(a.data[k], b.data[k])) as ProbeGrid["data"], axes: join(a.axes, b.axes), two: true };
}

/** Uniform grid used until a bake exists. */
export function flatProbes(min: [number, number, number], max: [number, number, number], e: [number, number, number], g: [number, number, number]): ProbeGrid {
  const h = THREE.DataUtils.toHalfFloat;
  const mk = (v: number) => { const a = new Uint16Array(8 * 4); for (let i = 0; i < 8; i++) a.set([h(v), h(v * g[0]), h(v * g[1]), h(v * g[2])], i * 4); return a; };
  return { n: [2, 2, 2], min, max, data: [mk(e[0]), mk(e[1]), mk(e[2])], axes: new Uint16Array(8 * 4) };
}

export function probeTextures(p: ProbeGrid): THREE.Data3DTexture[] {
  return [...p.data, p.axes].map((d) => {
    const t = new THREE.Data3DTexture(d as Uint16Array<ArrayBuffer>, p.n[0], p.n[1], p.n[2] * (p.two ? 2 : 1));
    t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
    t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  });
}

/** CPU lookup: [r, g, b][c, gx, gy, gz] at a world point (trilinear). */
export function sampleProbes(p: ProbeGrid, x: number, y: number, z: number): number[][] {
  const f = THREE.DataUtils.fromHalfFloat, q = [x, y, z];
  const g = q.map((v, i) => Math.max(0, Math.min(p.n[i] - 1, ((v - p.min[i]) / (p.max[i] - p.min[i])) * (p.n[i] - 1))));
  const i0 = g.map((v, i) => Math.min(p.n[i] - 2, Math.floor(v))), t = g.map((v, i) => v - i0[i]);
  return p.data.map((d) => {
    const out = [0, 0, 0, 0];
    for (let c = 0; c < 8; c++) {
      const o = [c & 1, (c >> 1) & 1, (c >> 2) & 1];
      const w = o.reduce((a, b, i) => a * (b ? t[i] : 1 - t[i]), 1);
      const k = (((i0[2] + o[2]) * p.n[1] + i0[1] + o[1]) * p.n[0] + i0[0] + o[0]) * 4;
      for (let j = 0; j < 4; j++) out[j] += w * f(d[k + j]);
    }
    return out;
  });
}
