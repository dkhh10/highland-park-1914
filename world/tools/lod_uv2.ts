// Lower-LOD lightmap UV (TEXCOORD_1) against the full-detail UV (environment pass 10, D062 item 3).
//
// The lightmap atlas is baked through lod0's TEXCOORD_1; lod1 and lod2 get theirs from
// build_env.lightmap_transfer, so that one lightmapST rect serves every LOD of an instance. A
// lower-LOD triangle must therefore read the same texels as lod0 does at the same surface point.
// Up to environment pass 9 the transfer picked the lod0 face nearest the lod1 face's centre,
// whatever its facing and whether it had texels of its own; on env.wall.bay_4storey that was the
// back face of a floor band coplanar with the pier front, and the 11 m piers read one texel
// (baked AO 0.13 through lod1 against 0.84 through lod0, renders/dev/light/bake14/pier_uv_ao.txt).
//
// What this measures, per lower-LOD triangle with real area (>= MIN_TEXELS texels at the asset's
// packing density from the manifest, lightmapUV2.texelsPerMetre):
//   - 'degenerate': its lightmap-UV density (UV texels per m2) is below DEGENERATE_FRACTION of the
//     asset's packing density (texelsPerMetre^2). Counted for the audit whatever lod0 does there.
//   - 'mismatch': at SAMPLES points of the triangle, the lod0 triangle that lies in the same plane
//     (normal within ~25 deg, plane distance <= PLANE_TOL_M) and contains the point is found. If
//     that lod0 triangle has texels of its own (density >= DEGENERATE_FRACTION of the packing
//     density; lod0 'borrowing' faces of build_env.lightmap_pack are left out, they share the
//     texels of a neighbour by design), the lower-LOD triangle must not be degenerate and its UV at
//     the point must lie within TOL_TEXELS texels of lod0's UV there.
// Points with no coplanar lod0 triangle (a lower LOD that leaves out or simplifies the surface)
// are counted as 'unmatched' and not judged.
import type { Document, Node } from '@gltf-transform/core';

export const MIN_TEXELS = 1;              // a triangle covering at least one texel has 'real area'
export const DEGENERATE_FRACTION = 0.1;   // UV density below 10 % of the packing density = degenerate
export const TOL_TEXELS = 1.5;            // UV distance allowed between a LOD and lod0 at one surface point
export const PLANE_TOL_M = 0.01;
export const NORMAL_DOT = 0.9;
// The gate (gateFailures): a coarse lower-LOD face over several lod0 parts can fall onto a thin
// part and compress its UV; a few such slivers are tolerated, a surface reading one texel is not.
// Fails if any (material, facing axis) group of at least GATE_GROUP_M2 has more than
// GATE_GROUP_FRACTION of its area degenerate where lod0 has texels of its own, or if any single
// such triangle is at least GATE_TRI_M2. Measured (environment pass 10, all 70 assets with a
// TEXCOORD_1): before the fix the John R pier fronts were 95 % of their group (21.9 m2, triangles
// of 5.5 m2), the 2-storey wall 52 %, the tarpaulins 87 %; after it the largest group fraction over
// 0.25 m2 is 16.7 % (prop.bg.rack_flywheel lod2 shaft facets, 0.18 of 1.08 m2) and the largest
// such triangle under 0.1 m2.
export const GATE_GROUP_M2 = 0.25;
export const GATE_GROUP_FRACTION = 0.25;
export const GATE_TRI_M2 = 1.0;
// barycentric sample points per triangle: centroid and three points towards the corners
const SAMPLES: [number, number, number][] = [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]];

export interface Tri {
  p: [number[], number[], number[]];   // asset frame, metres
  uv: [number[], number[], number[]];  // TEXCOORD_1, glTF convention
  n: number[];                          // unit normal
  area: number;                         // m2
  uvArea: number;                       // UV units^2
  mat: string;
}

export interface LodAudit {
  lod: number;
  tris: number;
  realTris: number;
  realArea_m2: number;
  degenerateTris: number;
  degenerateArea_m2: number;
  samples: number;
  unmatched: number;
  mismatches: number;
  mismatchArea_m2: number;
  /** degenerate triangles at a point where lod0 has texels of its own: the D062 fault class */
  degenerateOwn: number;
  degenerateOwnArea_m2: number;
  /** per material and facing axis ('mat x+'): real area and degenerate-where-lod0-has-texels area */
  groups: Record<string, { area_m2: number; degenerateOwn_m2: number }>;
  /** largest degenerateOwn_m2 / area_m2 over the groups */
  worstGroupFraction: number;
  worstGroup: string;
  /** largest single degenerate-where-lod0-has-texels triangle */
  maxDegenerateOwnTri_m2: number;
  worstTexels: number;
  examples: string[];
}

const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Triangles of one node's mesh in the asset frame (the node's world matrix applied). */
export function nodeTris(node: Node): Tri[] {
  const mesh = node.getMesh();
  if (!mesh) return [];
  const M = node.getWorldMatrix();
  const xf = (p: number[]) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
  const out: Tri[] = [];
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), uv1 = prim.getAttribute('TEXCOORD_1');
    if (!pos || !uv1) continue;
    const mat = prim.getMaterial()?.getName() ?? '?';
    const idx = prim.getIndices();
    const n = idx ? idx.getCount() : pos.getCount();
    const I = (k: number) => (idx ? idx.getScalar(k) : k);
    for (let t = 0; t + 2 < n; t += 3) {
      const ii = [I(t), I(t + 1), I(t + 2)];
      const P = ii.map((i) => xf(pos.getElement(i, [0, 0, 0]) as number[])) as Tri['p'];
      const U = ii.map((i) => uv1.getElement(i, [0, 0]) as number[]) as Tri['uv'];
      const c = cross(sub(P[1], P[0]), sub(P[2], P[0]));
      const a2 = Math.hypot(c[0], c[1], c[2]);
      const uvArea = Math.abs((U[1][0] - U[0][0]) * (U[2][1] - U[0][1]) - (U[2][0] - U[0][0]) * (U[1][1] - U[0][1])) / 2;
      out.push({ p: P, uv: U, n: a2 > 0 ? c.map((v) => v / a2) : [0, 0, 0], area: a2 / 2, uvArea, mat });
    }
  }
  return out;
}

/** The LOD nodes of an asset document: lod -> node (names '<id>_lod<k>'). */
export function lodNodes(doc: Document): Map<number, Node> {
  const out = new Map<number, Node>();
  for (const n of doc.getRoot().listNodes()) {
    const m = /_lod(\d+)$/.exec(n.getName());
    if (m && n.getMesh()) out.set(+m[1], n);
  }
  return out;
}

/** Barycentric weights of point q in triangle t's plane, or null if q is off the plane. */
function bary(t: Tri, q: number[]): number[] | null {
  const d = dot(sub(q, t.p[0]), t.n);
  if (Math.abs(d) > PLANE_TOL_M) return null;
  const v0 = sub(t.p[1], t.p[0]), v1 = sub(t.p[2], t.p[0]), v2 = sub(q, t.p[0]);
  const d00 = dot(v0, v0), d01 = dot(v0, v1), d11 = dot(v1, v1), d20 = dot(v2, v0), d21 = dot(v2, v1);
  const den = d00 * d11 - d01 * d01;
  if (Math.abs(den) < 1e-18) return null;
  const v = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den;
  return [1 - v - w, v, w];
}

const uvAt = (t: Tri, w: number[]) => [0, 1].map((k) => w[0] * t.uv[0][k] + w[1] * t.uv[1][k] + w[2] * t.uv[2][k]);

/** Audit of the lower LODs of one asset against its lod0 (atlasPx and texelsPerMetre from the manifest). */
export function auditLods(lods: Map<number, Tri[]>, atlasPx: number, texelsPerMetre: number): LodAudit[] {
  const ref = lods.get(0) ?? [];
  const dens0 = texelsPerMetre * texelsPerMetre;              // texels per m2 at the packing density
  const density = (t: Tri) => (t.area > 0 ? (t.uvArea * atlasPx * atlasPx) / t.area : 0);
  const own = (t: Tri) => density(t) >= DEGENERATE_FRACTION * dens0;
  const EPS = 1e-4;
  const out: LodAudit[] = [];
  for (const [lod, tris] of [...lods.entries()].sort((a, b) => a[0] - b[0])) {
    if (lod === 0) continue;
    const a: LodAudit = { lod, tris: tris.length, realTris: 0, realArea_m2: 0, degenerateTris: 0, degenerateArea_m2: 0,
      samples: 0, unmatched: 0, mismatches: 0, mismatchArea_m2: 0, degenerateOwn: 0, degenerateOwnArea_m2: 0, groups: {}, worstGroupFraction: 0, worstGroup: '', maxDegenerateOwnTri_m2: 0, worstTexels: 0, examples: [] };
    for (const t of tris) {
      if (t.area * dens0 < MIN_TEXELS) continue;
      a.realTris++; a.realArea_m2 += t.area;
      const ax = t.n.map(Math.abs), k = ax.indexOf(Math.max(...ax));
      const g = (a.groups[`${t.mat} ${'xyz'[k]}${t.n[k] >= 0 ? '+' : '-'}`] ??= { area_m2: 0, degenerateOwn_m2: 0 });
      g.area_m2 += t.area;
      const degenerate = !own(t);
      if (degenerate) { a.degenerateTris++; a.degenerateArea_m2 += t.area; }
      let bad = false, ownHit = false;
      for (const s of SAMPLES) {
        const q = [0, 1, 2].map((k) => s[0] * t.p[0][k] + s[1] * t.p[1][k] + s[2] * t.p[2][k]);
        a.samples++;
        // every lod0 triangle in the same plane that holds the point (coincident coplanar faces
        // can overlap: the LOD may follow any of them that has texels of its own)
        let found = false;
        let best: { u0: number[]; d: number } | null = null;
        const u1 = uvAt(t, s);
        for (const r of ref) {
          if (dot(r.n, t.n) < NORMAL_DOT) continue;
          const w = bary(r, q);
          if (!w || w[0] < -EPS || w[1] < -EPS || w[2] < -EPS) continue;
          found = true;
          if (!own(r)) continue;                              // lod0 borrows here: not judged
          const u0 = uvAt(r, w);
          const d = Math.hypot(u1[0] - u0[0], u1[1] - u0[1]) * atlasPx;
          if (!best || d < best.d) best = { u0, d };
        }
        if (!found) { a.unmatched++; continue; }
        if (!best) continue;
        ownHit = true;
        const u0 = best.u0, dTex = best.d;
        a.worstTexels = Math.max(a.worstTexels, degenerate ? Infinity : dTex);
        if (degenerate || dTex > TOL_TEXELS) {
          bad = true;
          if (a.examples.length < 4) a.examples.push(`${t.mat} n ${t.n.map((v) => v.toFixed(2)).join(',')} area ${t.area.toFixed(2)} m2 at ${q.map((v) => v.toFixed(2)).join(',')}: lod${lod} UV ${u1.map((v) => (v * atlasPx).toFixed(1)).join(',')} (${(density(t) / dens0).toFixed(3)} of packing density) vs lod0 ${u0.map((v) => (v * atlasPx).toFixed(1)).join(',')} texels`);
        }
      }
      if (bad) { a.mismatches++; a.mismatchArea_m2 += t.area; }
      if (degenerate && ownHit) { a.degenerateOwn++; a.degenerateOwnArea_m2 += t.area; g.degenerateOwn_m2 += t.area; a.maxDegenerateOwnTri_m2 = Math.max(a.maxDegenerateOwnTri_m2, t.area); }
    }
    for (const [k, g] of Object.entries(a.groups)) {
      if (g.area_m2 < GATE_GROUP_M2) continue;
      const f = g.degenerateOwn_m2 / g.area_m2;
      if (f > a.worstGroupFraction) { a.worstGroupFraction = f; a.worstGroup = `${k} (${g.degenerateOwn_m2.toFixed(2)} of ${g.area_m2.toFixed(2)} m2)`; }
    }
    out.push(a);
  }
  return out;
}

/** Why an audited LOD fails the gate (empty = passes). */
export function gateFailures(a: LodAudit): string[] {
  const out: string[] = [];
  if (a.worstGroupFraction > GATE_GROUP_FRACTION)
    out.push(`lod${a.lod}: ${(100 * a.worstGroupFraction).toFixed(1)} % of ${a.worstGroup} degenerate where lod0 has texels (limit ${100 * GATE_GROUP_FRACTION} % of a group >= ${GATE_GROUP_M2} m2)`);
  if (a.maxDegenerateOwnTri_m2 >= GATE_TRI_M2)
    out.push(`lod${a.lod}: a ${a.maxDegenerateOwnTri_m2.toFixed(2)} m2 triangle degenerate where lod0 has texels (limit ${GATE_TRI_M2} m2)`);
  return out;
}
