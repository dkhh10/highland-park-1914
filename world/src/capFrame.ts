// Crowd r31: the band frame of each flat-cap piece of a worker mesh, and the per-man cap deformation
// (workerVariant.ts capShape) on the CPU. The runtime does the same arithmetic in the vertex stage (crowd.ts
// capDeformNodes); this module is the reference for the tests and the clearance check
// (world/tools/check_cap_shape.ts). Plain data, no renderer imports.
//
// Frame of one piece, in the mesh's bind space (y up, +z forward):
//   c     centre of the band ring (mean of the piece's cap_band vertices)
//   n     the band plane's normal (least-variance axis of the band ring, pointing up)
//   f     forward in the band plane (+z projected on the plane)
//   rf    the band's front reach along f from c (largest projection of a band vertex)
//   rs    the band's side reach (largest |projection| on the side axis s = n x f)
//   tanS  the peak's fall per metre beyond rf (least squares over the peak's top surface; + = down)
//   top   the crown's top over the band plane (highest cap vertex)

export interface CapFrame { c: [number, number, number]; n: [number, number, number]; f: [number, number, number]; rf: number; rs: number; tanS: number; top: number }
/** hs crown height factor (>= 1), ws crown bulge factor (share of the crown's bulge outside the band ellipse kept), pl peak length factor (>= 1). */
export interface CapShapeParams { hs: number; ws: number; pl: number; fx?: number; sx?: number }

/**
 * Share of the crown's top height over which a vertex turns from fixed (0) to shaped (1). The lower crown wall, the band
 * and the peak stay as built (the head is close under them); only the upper crown, well above the head except at its
 * crown, is raised and drawn in. Raising the upper crown only opens space over the head; drawing in only the part
 * outside the band ellipse keeps the crown over the band.
 */
export const CROWN_RAMP: [number, number] = [0.45, 0.85];
/** Width (m) of the ramp from the band's front reach rf into the peak. */
export const PEAK_RAMP: [number, number] = [-0.005, 0.01];

const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scl = (a: number[], s: number) => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return scl(a, 1 / l); };
export const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smallest-eigenvalue eigenvector of a symmetric 3x3 matrix (inverse power iteration on M + eps I). */
function leastAxis(M: number[][]): number[] {
  const e = 1e-9;
  const A = M.map((r, i) => r.map((v, j) => v + (i === j ? e : 0)));
  const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(A);
  const inv = [0, 1, 2].map((i) => [0, 1, 2].map((j) => {
    const r = [0, 1, 2].filter((k) => k !== j), c = [0, 1, 2].filter((k) => k !== i);
    const m = A[r[0]][c[0]] * A[r[1]][c[1]] - A[r[0]][c[1]] * A[r[1]][c[0]];
    return ((i + j) % 2 ? -1 : 1) * m / d;
  }));
  let v = [0.1, 1, 0.1];
  for (let k = 0; k < 60; k++) v = norm([dot(inv[0], v), dot(inv[1], v), dot(inv[2], v)]);
  return v;
}

/**
 * Frames of the given pieces from a mesh's vertices. pos: xyz per vertex; region(i), piece(i): the vertex's region and
 * piece indices; bandRegion / capRegion: the cap_band and cap region indices. Pieces with no band vertex are left out.
 */
export function capFrames(pos: ArrayLike<number>, count: number, region: (i: number) => number, piece: (i: number) => number, pieces: number[], bandRegion: number, capRegion: number): Map<number, CapFrame> {
  const out = new Map<number, CapFrame>();
  for (const pc of pieces) {
    const band: number[][] = [];
    for (let i = 0; i < count; i++) {
      if (piece(i) !== pc) continue;
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      if (region(i) === bandRegion) band.push(p);
    }
    if (band.length < 3) continue;
    const c = scl(band.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]), 1 / band.length);
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const p of band) { const d = sub(p, c); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) M[a][b] += d[a] * d[b]; }
    let n = leastAxis(M);
    if (n[1] < 0) n = scl(n, -1);
    const f = norm(sub([0, 0, 1], scl(n, n[2])));
    const side = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]];
    let rf = 0, rs = 0, top = 0;
    for (let i = 0; i < count; i++) if (piece(i) === pc && region(i) === capRegion) top = Math.max(top, dot(sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], c), n));
    for (const p of band) { rf = Math.max(rf, dot(sub(p, c), f)); rs = Math.max(rs, Math.abs(dot(sub(p, c), side))); }
    // the peak's top surface: cap vertices in front of the band, low over the band plane; fit h = -tanS (fr - rf) + b
    let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0;
    for (let i = 0; i < count; i++) {
      if (piece(i) !== pc || region(i) !== capRegion) continue;
      const d = sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], c);
      const h = dot(d, n);
      const fr = dot(d, f) - rf;
      if (fr < 0.01 || h > 0.012) continue;
      sx += fr; sy += h; sxx += fr * fr; sxy += fr * h; m++;
    }
    const tanS = m >= 3 ? -(m * sxy - sx * sy) / Math.max(1e-12, m * sxx - sx * sx) : 0;
    out.set(pc, { c: c as [number, number, number], n: n as [number, number, number], f: f as [number, number, number], rf, rs, top, tanS: Math.max(-0.5, Math.min(1.5, tanS)) });
  }
  return out;
}

/**
 * The per-man deformation of one cap vertex (the runtime's capDeformNodes, same arithmetic). Over the band plane the
 * crown is raised by hs (ramped in over CROWN_RAMP, so the band stays on the head) and the part of the crown that
 * bulges outside the band ellipse (front reach rf, side reach rs) keeps the share ws of its bulge: the crown can get
 * narrower, never narrower than the band it sits on. In front of the band and low (the peak) the part beyond rf is
 * stretched by pl along f, falling at the peak's own slope.
 */
export function deformCapPoint(p: number[], fr0: CapFrame, s: CapShapeParams): number[] {
  const d = sub(p, fr0.c);
  const h = dot(d, fr0.n);
  const r = sub(d, scl(fr0.n, h));
  const tC = smoothstep(CROWN_RAMP[0] * fr0.top, CROWN_RAMP[1] * fr0.top, h);
  const kb = 1 + (s.ws - 1) * tC;
  const side = [fr0.n[1] * fr0.f[2] - fr0.n[2] * fr0.f[1], fr0.n[2] * fr0.f[0] - fr0.n[0] * fr0.f[2], fr0.n[0] * fr0.f[1] - fr0.n[1] * fr0.f[0]];
  const fr = dot(r, fr0.f), sr = dot(r, side);
  const rl = Math.hypot(fr, sr);
  // band ellipse radius in this direction; the radial scale keeps rb and shrinks the bulge beyond it
  const e = Math.sqrt((fr / fr0.rf) ** 2 + (sr / fr0.rs) ** 2);
  const rb = e > 1e-6 ? rl / e : 0;
  const k = rl > rb && rl > 1e-6 ? (rb + (rl - rb) * kb) / rl : 1;
  const pk = (1 - smoothstep(0.004, 0.02, h)) * smoothstep(fr0.rf + PEAK_RAMP[0], fr0.rf + PEAK_RAMP[1], fr);
  const ext = Math.max(fr - fr0.rf, 0) * (s.pl - 1) * pk;
  let rn = [r[0] * k + fr0.f[0] * ext, r[1] * k + fr0.f[1] * ext, r[2] * k + fr0.f[2] * ext];
  // crowd r32: the upper crown slumps forward over the peak by up to fx and to one side by up to sx (m), ramped in with
  // tC like the raise. Radial and outward only: each crown point moves out along its own direction from the band axis
  // by the slump's component on that direction where it is positive (the leading side bulges, the trailing side keeps
  // its place), so no part of the crown comes nearer the head. A translation would draw the trailing side in.
  if ((s.fx ?? 0) !== 0 || (s.sx ?? 0) !== 0) {
    const l = Math.hypot(rn[0], rn[1], rn[2]);
    if (l > 1e-6) {
      const dn = scl(rn, 1 / l);
      const pr = Math.max(0, dot(dn, fr0.f) * (s.fx ?? 0) + dot(dn, side) * (s.sx ?? 0));
      rn = scl(dn, l + pr * tC);
    }
  }
  // raise: h above the ramp start moves up by (hs - 1) of its height over the start
  const h0 = CROWN_RAMP[0] * fr0.top;
  const hn = h + (s.hs - 1) * Math.max(h - h0, 0) * (fr0.top / (fr0.top - h0)) * tC - ext * fr0.tanS;
  return [fr0.c[0] + fr0.n[0] * hn + rn[0], fr0.c[1] + fr0.n[1] * hn + rn[1], fr0.c[2] + fr0.n[2] * hn + rn[2]];
}
