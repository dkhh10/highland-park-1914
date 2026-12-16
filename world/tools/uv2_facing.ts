// Lightmap texels shared by faces that face different ways (environment pass dado-uv2, D169 fault 1).
//
// A lightmap texel holds the light arriving at ONE surface. build_env.lightmap_pack lets small
// faces ('borrowers') take the lightmap UV of a packed island instead of texels of their own. Up
// to this pass a borrower's corners each took the UV of the nearest point on ANY packed face, so
// one borrowing triangle could span several islands in UV and cover texels baked for surfaces
// facing elsewhere: on env.wall.bay_4storey, 681 of 2,549 texels (light pass 33 step F), and the
// shop-side dado (Z 0-3 ft) read sky-lit window-head texels, 45.7 times the path trace at R111.
// check_lod_uv2.ts did not see it: it leaves borrowers out by design.
//
// What this measures, per asset, on lod0's TEXCOORD_1 rasterised at the packing resolution
// (manifest lightmapUV2.atlasPx; the bake rect of an instance is this size to within a few texels):
//   - every triangle claims the texels whose centres it covers; a triangle covering no texel centre
//     claims the texel under its UV centroid, which is what it reads at run time;
//   - a texel is 'shared across facings' when two triangles claiming it have normals more than
//     FACING_DEG apart, and at least one of the two claims it by covering its centre or has a
//     degenerate lightmap UV (density under DEGENERATE_FRACTION of the packing density: a borrower
//     squashed onto a point or a line). Borrowers are NOT skipped.
//   - not gated, reported as 'sliver reads': a triangle with its own UV at the packing density that
//     is too thin to cover any texel centre (an edge strip inside a packed island) and whose centroid
//     texel belongs to its neighbour across a fold. That is the same blending across a fold that
//     bilinear filtering does along every island seam, not a borrowed texel; --strict gates it too.
//     A strip under THIN_TEXELS texels across whose longest edge keeps its length in UV (within
//     25 % of length x packing density) is such a sliver even when the file's quantised UV makes
//     its area zero (env.johnR.bay.east_closed: a 6.1 m x 3 cm strip, 0.05 texels across).
// Lower LODs (lod1, lod2) read the same rect as lod0: each of their texel claims is compared with
// the normals of the lod0 triangles that claim that texel ('lower-LOD cross-facing' texels). Texels
// no lod0 triangle claims (padding, filled by dilation) are not judged.
import { DEGENERATE_FRACTION, type Tri } from './lod_uv2';

export const FACING_DEG = 30;
const COS = Math.cos((FACING_DEG * Math.PI) / 180);
// a texel centre exactly on a shared edge (a fold inside an island) is claimed by neither side
const EDGE_EPS = 1e-7;
// a triangle under 1 % of a texel at the packing density (a zero-area sliver of the mesh) does not
// claim texels through a degenerate UV
const TINY_TEXELS = 0.01;
const THIN_TEXELS = 0.5;

/** A strip thinner than THIN_TEXELS whose longest edge keeps its length in UV: its own UV at the
 * packing density, not a borrower squashed onto a line or a point. */
function thinOwnStrip(t: Tri, px: number, tpm: number): boolean {
  let best = -1, L = 0;
  for (let j = 0; j < 3; j++) {
    const a = t.p[j], b = t.p[(j + 1) % 3];
    const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    if (l > L) { L = l; best = j; }
  }
  if (L <= 0 || ((2 * t.area) / L) * tpm >= THIN_TEXELS) return false;
  const u = t.uv[best], v = t.uv[(best + 1) % 3];
  const Luv = Math.hypot(u[0] - v[0], u[1] - v[1]) * px;
  return Math.abs(Luv - L * tpm) <= 0.25 * L * tpm;
}

export interface FacingAudit {
  lod: number;
  tris: number;
  texelsClaimed: number;
  /** lod0: texels claimed by triangles whose normals differ by more than FACING_DEG; lower LODs:
   * texels where this LOD's triangle differs by more than FACING_DEG from a lod0 triangle there */
  sharedTexels: number;
  /** texels reached only by full-density slivers through their centroid (not gated unless strict) */
  sliverTexels: number;
  /** triangles involved in at least one such texel */
  trisInvolved: number;
  examples: string[];
}

/** Texel indices (y * px + x) whose centres lie inside triangle uv (glTF UV, scaled by px); if none,
 * the texel under the UV centroid, and covered = false. */
export function texelsOf(uv: number[][], px: number): number[] {
  return claimOf(uv, px).texels;
}

export function claimOf(uv: number[][], px: number): { texels: number[]; covered: boolean } {
  const P = uv.map((q) => [q[0] * px, q[1] * px]);
  const out: number[] = [];
  const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(px - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(px - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
  const d = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
  if (Math.abs(d) > 1e-12) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5, cy = y + 0.5;
        const w1 = ((cx - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (cy - P[0][1])) / d;
        const w2 = ((P[1][0] - P[0][0]) * (cy - P[0][1]) - (cx - P[0][0]) * (P[1][1] - P[0][1])) / d;
        if (w1 > EDGE_EPS && w2 > EDGE_EPS && w1 + w2 < 1 - EDGE_EPS) out.push(y * px + x);
      }
    }
  }
  if (!out.length) {
    const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3;
    const x = Math.min(px - 1, Math.max(0, Math.floor(cx))), y = Math.min(px - 1, Math.max(0, Math.floor(cy)));
    out.push(y * px + x);
    return { texels: out, covered: false };
  }
  return { texels: out, covered: true };
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fmtN = (n: number[]) => `(${n.map((v) => v.toFixed(2)).join(', ')})`;
const real = (t: Tri) => t.area > 1e-10 && Math.hypot(t.n[0], t.n[1], t.n[2]) > 0.5;

/** Audit of every LOD of one asset (lods: lod -> triangles) at px x px; texelsPerMetre = packing
 * density (manifest), for the degenerate test. strict: slivers count as sharing. */
export function auditFacing(lods: Map<number, Tri[]>, px: number, texelsPerMetre: number, strict = false): FacingAudit[] {
  const dens0 = texelsPerMetre * texelsPerMetre;
  const degenerate = (t: Tri) => t.area * dens0 >= TINY_TEXELS && (t.uvArea * px * px) / t.area < DEGENERATE_FRACTION * dens0 && !thinOwnStrip(t, px, texelsPerMetre);
  const ref = (lods.get(0) ?? []).filter(real);
  // a claim is 'strong' when it covers the texel centre or comes from a degenerate (borrowing) UV
  const claims = new Map<number, { i: number; strong: boolean }[]>();
  for (let i = 0; i < ref.length; i++) {
    const c = claimOf(ref[i].uv, px);
    const strong = c.covered || degenerate(ref[i]);
    for (const k of c.texels) {
      const e = claims.get(k);
      if (e) e.push({ i, strong });
      else claims.set(k, [{ i, strong }]);
    }
  }
  const out: FacingAudit[] = [];
  {
    const a: FacingAudit = { lod: 0, tris: ref.length, texelsClaimed: claims.size, sharedTexels: 0, sliverTexels: 0, trisInvolved: 0, examples: [] };
    const inv = new Set<number>();
    for (const [k, c] of claims) {
      let hard = false, soft = false, ex: [number, number] | null = null;
      for (let i = 0; i < c.length; i++) {
        for (let j = i + 1; j < c.length; j++) {
          if (dot(ref[c[i].i].n, ref[c[j].i].n) >= COS) continue;
          // two centroid-only claims of full-density slivers, or a sliver on a covered texel: soft
          const isHard = (c[i].strong && c[j].strong) || (c[i].strong && degenerate(ref[c[j].i])) || (c[j].strong && degenerate(ref[c[i].i]));
          if (isHard || strict) { hard = true; inv.add(c[i].i); inv.add(c[j].i); ex ??= [c[i].i, c[j].i]; }
          else soft = true;
        }
      }
      if (hard) {
        a.sharedTexels++;
        if (ex && a.examples.length < 4) {
          const [p, q] = ex;
          a.examples.push(`texel (${k % px}, ${Math.floor(k / px)}): ${ref[p].mat} n ${fmtN(ref[p].n)} ${ref[p].area.toFixed(3)} m2 and ${ref[q].mat} n ${fmtN(ref[q].n)} ${ref[q].area.toFixed(3)} m2`);
        }
      } else if (soft) a.sliverTexels++;
    }
    a.trisInvolved = inv.size;
    out.push(a);
  }
  for (const [lod, trisAll] of [...lods.entries()].sort((x, y) => x[0] - y[0])) {
    if (lod === 0) continue;
    const tris = trisAll.filter(real);
    const a: FacingAudit = { lod, tris: tris.length, texelsClaimed: 0, sharedTexels: 0, sliverTexels: 0, trisInvolved: 0, examples: [] };
    const seen = new Set<number>(), bad = new Set<number>(), soft = new Set<number>();
    for (let i = 0; i < tris.length; i++) {
      const c = claimOf(tris[i].uv, px);
      const strong = c.covered || degenerate(tris[i]);
      let involved = false;
      for (const k of c.texels) {
        seen.add(k);
        const e = claims.get(k);
        if (!e) continue;
        // against the lod0 triangles that own this texel (covering its centre or borrowing it)
        const j = e.find((r) => (r.strong || strict) && dot(ref[r.i].n, tris[i].n) < COS);
        if (j === undefined) continue;
        if (!strong && !strict) { soft.add(k); continue; }
        involved = true;
        if (!bad.has(k) && a.examples.length < 4) a.examples.push(`texel (${k % px}, ${Math.floor(k / px)}): lod${lod} ${tris[i].mat} n ${fmtN(tris[i].n)} ${tris[i].area.toFixed(3)} m2 on lod0 ${ref[j.i].mat} n ${fmtN(ref[j.i].n)}`);
        bad.add(k);
      }
      if (involved) a.trisInvolved++;
    }
    a.texelsClaimed = seen.size;
    a.sharedTexels = bad.size;
    a.sliverTexels = [...soft].filter((k) => !bad.has(k)).length;
    out.push(a);
  }
  return out;
}
