/**
 * Per-state line probes (bake 17, D077 item 2): a dense ambient-cube grid over the magneto line,
 * baked per state with the line, its furniture, the state-tagged dressing and proxy men at the
 * default staffed stations present (world/blender/light_pass.py bake_line_probes). Record:
 * assets/light/shop_se.lightmap.json `lineProbes.<state>`; data: assets/light/shop_se.probes_line_<state>.bin,
 * uint32 rgb9e5 per probe face, faces +x, -x, +y, -y, +z, -z (world), probes x fastest, then plant
 * Y, then height (Z_ft); same unit as the coarse grid (lighting/probes.ts).
 *
 * The runtime takes the coarse grid outside the rect and blends to this grid over blend_ft inside the
 * rect's edge and over topBlend_ft above its top level (lineProbeWeight), in lit.ts. Both grids are
 * packed as one 3D texture each: the six faces stacked along the depth axis (packFaces), so the probe
 * light costs two texture bindings instead of six (the shell material is at WebGPU's 16-texture limit).
 */
import type { AmbientCube } from './probes';

const FT = 0.3048;

export interface LineProbeRecord {
  file: string;
  origin_ft: { X: number; Y: number };
  step_ft: number;
  Z_ft: number[];
  dims: [number, number, number];
  sha256?: string;
}

export interface LineProbeGrid extends LineProbeRecord {
  /** nx * ny * nz * 18 floats: per probe the six faces' rgb (E/pi). */
  data: Float32Array;
}

/** Decodes one rgb9e5 word (9-bit mantissas, shared 5-bit exponent, bias 15). */
export function decodeRgb9e5(u: number, out: number[] = [0, 0, 0]): number[] {
  const e = u >>> 27;
  const s = Math.pow(2, e - 15 - 9);
  out[0] = (u & 511) * s;
  out[1] = ((u >>> 9) & 511) * s;
  out[2] = ((u >>> 18) & 511) * s;
  return out;
}

/** The record's grid from the file bytes; throws when the size does not match the record. */
export function decodeLineProbes(rec: LineProbeRecord, buf: ArrayBuffer): LineProbeGrid {
  const [nx, ny, nz] = rec.dims;
  const n = nx * ny * nz * 6;
  if (buf.byteLength !== n * 4) throw new Error(`${rec.file}: ${buf.byteLength} bytes, expected ${n * 4}`);
  const dv = new DataView(buf);
  const data = new Float32Array(n * 3);
  const c = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    decodeRgb9e5(dv.getUint32(i * 4, true), c);
    data[i * 3] = c[0];
    data[i * 3 + 1] = c[1];
    data[i * 3 + 2] = c[2];
  }
  return { ...rec, data };
}

/**
 * Six faces stacked along the depth axis: texel (i, j, f * nz + k) = face f of probe (i, j, k), RGBA
 * (a = 1). Sampling face f at level index c in [0, nz - 1] reads depth (f * nz + c + 0.5) / (6 nz):
 * with c clamped to [0, nz - 1] the linear filter never reaches the neighbouring face's slices.
 */
export function packFaces(dims: [number, number, number], data: ArrayLike<number>, toHalf: (v: number) => number): Uint16Array {
  const [nx, ny, nz] = dims;
  const out = new Uint16Array(nx * ny * nz * 6 * 4);
  const one = toHalf(1);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const p = (k * ny + j) * nx + i;
        for (let f = 0; f < 6; f++) {
          const t = (((f * nz + k) * ny + j) * nx + i) * 4;
          for (let ch = 0; ch < 3; ch++) out[t + ch] = toHalf(data[p * 18 + f * 3 + ch]);
          out[t + 3] = one;
        }
      }
  return out;
}

/**
 * Weight of the line grid at a plant point (ft): 0 outside the rect, rising linearly to 1 over
 * blend_ft inside its edges, and falling to 0 over topBlend_ft above its top level. The shader twin
 * is in lit.ts (probeFaces).
 */
export function lineProbeWeight(rec: LineProbeRecord, X: number, Y: number, Z: number, blendFt: number, topBlendFt: number): number {
  const [nx, ny, nz] = rec.dims;
  const x0 = rec.origin_ft.X, x1 = x0 + (nx - 1) * rec.step_ft;
  const y0 = rec.origin_ft.Y, y1 = y0 + (ny - 1) * rec.step_ft;
  const d = Math.min(X - x0, x1 - X, Y - y0, y1 - Y);
  const wxy = Math.max(0, Math.min(1, d / blendFt));
  const wz = Math.max(0, Math.min(1, (rec.Z_ft[nz - 1] + topBlendFt - Z) / topBlendFt));
  return wxy * wz;
}

/** Trilinear ambient cube of the line grid at a world point (m), clamped at the edges (CPU twin of the shader). */
export function sampleLineProbes(g: LineProbeGrid, worldPos: [number, number, number]): AmbientCube {
  const X = worldPos[0] / FT, Y = -worldPos[2] / FT, Z = worldPos[1] / FT;
  const [nx, ny, nz] = g.dims;
  const loc = (v: number, n: number): [number, number, number] => {
    const c = Math.max(0, Math.min(n - 1, v));
    const i0 = Math.min(Math.floor(c), Math.max(n - 2, 0));
    return [i0, Math.min(i0 + 1, n - 1), n > 1 ? c - i0 : 0];
  };
  let idx = 0;
  for (let k = 0; k + 1 < nz; k++) idx += Math.max(0, Math.min(1, (Z - g.Z_ft[k]) / (g.Z_ft[k + 1] - g.Z_ft[k])));
  const [i0, i1, fx] = loc((X - g.origin_ft.X) / g.step_ft, nx);
  const [j0, j1, fy] = loc((Y - g.origin_ft.Y) / g.step_ft, ny);
  const [k0, k1, fz] = loc(idx, nz);
  const out = new Array(18).fill(0);
  for (const [ii, wx] of [[i0, 1 - fx], [i1, fx]] as const)
    for (const [jj, wy] of [[j0, 1 - fy], [j1, fy]] as const)
      for (const [kk, wz] of [[k0, 1 - fz], [k1, fz]] as const) {
        const w = wx * wy * wz;
        if (w === 0) continue;
        const o = ((kk * ny + jj) * nx + ii) * 18;
        for (let t = 0; t < 18; t++) out[t] += w * g.data[o + t];
      }
  return [0, 1, 2, 3, 4, 5].map((f) => [out[f * 3], out[f * 3 + 1], out[f * 3 + 2]]) as AmbientCube;
}
