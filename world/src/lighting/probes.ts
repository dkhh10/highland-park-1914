/**
 * Irradiance probes for dynamic objects (workers, units in motion, turning shafts, machinery).
 * Data: assets/light/shop_se.probes.json (light_pass.py --bake): a regular grid of ambient
 * cubes (6 colours per probe, faces +x, −x, +y, −y, +z, −z in the world frame), value =
 * E/π per direction relative to the overcast zenith radiance (same unit as decoded lightmaps).
 *
 * API
 *   sampleAmbientCube(grid, worldPos)          trilinear ambient cube at a point (clamped)
 *   evalAmbientCube(cube, normal)              RGB for a world normal (E/π)
 *   ambientCubeToThreeSH(cube)                 27 numbers (9 RGB coefficients) for
 *                                              THREE.LightProbe.sh.fromArray(), which then
 *                                              reproduces E for the cube in three's shader
 *   threeSHIrradiance(sh, n)                   three's own irradiance formula (for tests)
 */
const FT = 0.3048;

export type RGB = [number, number, number];
/** six RGB triples: +x, −x, +y, −y, +z, −z (world) */
export type AmbientCube = [RGB, RGB, RGB, RGB, RGB, RGB];

export interface ProbeGrid {
  schema: 'probes/0.1';
  origin_ft: { X: number; Y: number };
  step_ft: number;
  Z_ft: number[];
  /** [nx, ny, nz]: x = plant X, y = plant Y, z = height level */
  dims: [number, number, number];
  data: number[];
}

export function validateProbeGrid(g: ProbeGrid): string[] {
  const e: string[] = [];
  if (g.schema !== 'probes/0.1') e.push('schema');
  const [nx, ny, nz] = g.dims;
  if (g.Z_ft.length !== nz) e.push('Z_ft length != dims[2]');
  if (g.data.length !== nx * ny * nz * 18) e.push(`data length ${g.data.length} != ${nx * ny * nz * 18}`);
  if (g.data.some((v) => !(v >= 0) || !Number.isFinite(v))) e.push('negative or non-finite probe value');
  return e;
}

function cubeAt(g: ProbeGrid, i: number, j: number, k: number): number[] {
  const [nx, ny] = g.dims;
  const o = ((k * ny + j) * nx + i) * 18;
  return g.data.slice(o, o + 18);
}

function locate(v: number, n: number): [number, number, number] {
  const c = Math.max(0, Math.min(n - 1, v));
  const i0 = Math.min(Math.floor(c), Math.max(n - 2, 0));
  const i1 = Math.min(i0 + 1, n - 1);
  return [i0, i1, n > 1 ? c - i0 : 0];
}

/** worldPos in metres (world frame: x = X ft·0.3048, y = Z ft·0.3048, z = −Y ft·0.3048). */
export function sampleAmbientCube(g: ProbeGrid, worldPos: [number, number, number]): AmbientCube {
  const X = worldPos[0] / FT;
  const Y = -worldPos[2] / FT;
  const Z = worldPos[1] / FT;
  const [nx, ny, nz] = g.dims;
  const [i0, i1, fx] = locate((X - g.origin_ft.X) / g.step_ft, nx);
  const [j0, j1, fy] = locate((Y - g.origin_ft.Y) / g.step_ft, ny);
  let kz = 0;
  while (kz < nz - 1 && g.Z_ft[kz + 1] < Z) kz++;
  const z0 = g.Z_ft[kz];
  const z1 = g.Z_ft[Math.min(kz + 1, nz - 1)];
  const fz = z1 > z0 ? Math.max(0, Math.min(1, (Z - z0) / (z1 - z0))) : 0;
  const k0 = kz;
  const k1 = Math.min(kz + 1, nz - 1);
  const out = new Array(18).fill(0);
  for (const [ii, wx] of [[i0, 1 - fx], [i1, fx]] as const)
    for (const [jj, wy] of [[j0, 1 - fy], [j1, fy]] as const)
      for (const [kk, wz] of [[k0, 1 - fz], [k1, fz]] as const) {
        const w = wx * wy * wz;
        if (w === 0) continue;
        const c = cubeAt(g, ii, jj, kk);
        for (let t = 0; t < 18; t++) out[t] += w * c[t];
      }
  return [0, 1, 2, 3, 4, 5].map((f) => [out[f * 3], out[f * 3 + 1], out[f * 3 + 2]]) as AmbientCube;
}

export function evalAmbientCube(c: AmbientCube, n: [number, number, number]): RGB {
  const L = Math.hypot(n[0], n[1], n[2]) || 1;
  const x = n[0] / L, y = n[1] / L, z = n[2] / L;
  const w = [x > 0 ? x * x : 0, x < 0 ? x * x : 0, y > 0 ? y * y : 0, y < 0 ? y * y : 0, z > 0 ? z * z : 0, z < 0 ? z * z : 0];
  const r: RGB = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let ch = 0; ch < 3; ch++) r[ch] += w[f] * c[f][ch];
  return r;
}

/** three.js SphericalHarmonics3 basis (SphericalHarmonics3.getBasisAt). */
function basis(x: number, y: number, z: number): number[] {
  return [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
}

/** three.js shGetIrradianceAt (lightprobe shader chunk), returns irradiance E. */
export function threeSHIrradiance(sh: number[], n: [number, number, number]): RGB {
  const [x, y, z] = n;
  const k = [0.886227, 2 * 0.511664 * y, 2 * 0.511664 * z, 2 * 0.511664 * x, 2 * 0.429043 * x * y, 2 * 0.429043 * y * z, 0.743125 * z * z - 0.247708, 2 * 0.429043 * x * z, 0.429043 * (x * x - y * y)];
  const r: RGB = [0, 0, 0];
  for (let i = 0; i < 9; i++) for (let ch = 0; ch < 3; ch++) r[ch] += sh[i * 3 + ch] * k[i];
  return r;
}

/**
 * Least-squares radiance SH (three.js convention) whose convolved irradiance E(n) matches
 * π × the ambient cube: project f = cube(n) on the basis (Fibonacci sphere quadrature), then
 * deconvolve the cosine lobe per band (×1, ×1.5, ×4).
 */
export function ambientCubeToThreeSH(c: AmbientCube, samples = 2048): number[] {
  const f = new Array(27).fill(0);
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let s = 0; s < samples; s++) {
    const z = 1 - (2 * (s + 0.5)) / samples;
    const r = Math.sqrt(1 - z * z);
    const x = Math.cos(ga * s) * r;
    const y = Math.sin(ga * s) * r;
    const v = evalAmbientCube(c, [x, y, z]);
    const b = basis(x, y, z);
    for (let i = 0; i < 9; i++) for (let ch = 0; ch < 3; ch++) f[i * 3 + ch] += v[ch] * b[i];
  }
  const dw = (4 * Math.PI) / samples;
  const band = [1, 1.5, 1.5, 1.5, 4, 4, 4, 4, 4];
  return f.map((v, idx) => v * dw * band[Math.floor(idx / 3)]);
}
