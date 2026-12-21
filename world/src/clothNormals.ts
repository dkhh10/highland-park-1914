// Crowd r39 (D233 item 2: shirts read as skin under braces, pale sleeves read as bare arms; dev_crowd_r38b "smooth,
// unwrinkled pale tops with braces over them, on muscled torsos"). Diagnosis: the shirt and sleeve pieces are an offset
// of the MakeHuman body (char_mh_build.py cage transfer, 8-10 mm clearance), so their vertex normals carry the body's
// anatomy (pectorals, the furrow between them, the abdominal and scapular forms, the deltoid). A shaded pale shirt then
// prints as modelled skin. A worn 1914 work shirt of loose cotton or flannel hangs from the shoulders and the yoke,
// straight over the chest hollows and bloused at the waist; it bridges the hollows instead of following them.
//
// Fix, in shading only (tones untouched, D227): the normals of the shirt and jacket pieces over the torso and the
// upper sleeve are relaxed towards their neighbourhood mean (Laplacian smoothing of the normals over the piece's own
// surface, vertices welded by position so the uv seams do not stop it). That removes the mid-scale anatomical modelling
// (a few cm to about 10 cm) and keeps the large forms (chest to side, shoulder to arm) and the silhouette; the cloth
// atlas (gen_char_cloth.py: seams, yoke, placket, pocket, folds, blousing) then lies on a cloth-like base. Done once per
// geometry at load, the same for the near (lod0) and the far (lod2) mesh; deterministic; no sim input.
import * as THREE from "three/webgpu";

/** Pieces whose normals are relaxed (shirts and the jacket; never skin, aprons, waistcoat, overalls). */
export const CLOTH_RELAX_PIECES = ["shirt_long", "shirt_rolled", "jacket"] as const;
/** Regions of those pieces relaxed (the torso and the upper sleeve; a long sleeve's forearm too). */
export const CLOTH_RELAX_REGIONS = ["torso_upper", "sleeve_upper", "forearm_lower"] as const;
/** Iterations of the normal Laplacian and the share of the relaxed normal kept (estimates: about 10 cm of reach on the lod0 shirts' 3-5 cm edges; some form kept so the shirt is not a flat card). */
export const CLOTH_RELAX = { iterations: 6, lambda: 0.6, keep: 0.85 } as const;

export interface RelaxStats {
  vertices: number;
  /** Mean angle (deg) between each relaxed vertex's normal and the mean normal of its 1-ring, before and after: the mid-scale shading modulation left on the cloth. */
  ringDevBefore: number;
  ringDevAfter: number;
}

/**
 * Relaxes the normals of the given pieces and regions in place. region(i) and piece(i) are the vertex's region and
 * piece indices (crowd.ts: uv.x x 16 and uv1.y).
 */
export function relaxClothNormals(pos: ArrayLike<number>, nrm: Float32Array, index: ArrayLike<number>, count: number, selected: (i: number) => boolean, group: (i: number) => number = () => 0, opts: { iterations: number; lambda: number; keep: number } = CLOTH_RELAX): RelaxStats {
  // weld by position within a piece (uv seams split vertices; alternative garments never merge)
  const key = (i: number) => `${group(i)}:${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`;
  const weld = new Int32Array(count).fill(-1);
  const ids = new Map<string, number>();
  let nW = 0;
  for (let i = 0; i < count; i++) {
    if (!selected(i)) continue;
    const k = key(i);
    let w = ids.get(k);
    if (w === undefined) ids.set(k, (w = nW++));
    weld[i] = w;
  }
  const nb: Set<number>[] = Array.from({ length: nW }, () => new Set<number>());
  for (let t = 0; t + 2 < index.length; t += 3) {
    const a = weld[index[t]], b = weld[index[t + 1]], c = weld[index[t + 2]];
    if (a < 0 || b < 0 || c < 0) continue;
    nb[a].add(b).add(c);
    nb[b].add(a).add(c);
    nb[c].add(a).add(b);
  }
  let N = new Float64Array(nW * 3);
  const cnt = new Float64Array(nW);
  for (let i = 0; i < count; i++) {
    const w = weld[i];
    if (w < 0) continue;
    N[w * 3] += nrm[i * 3]; N[w * 3 + 1] += nrm[i * 3 + 1]; N[w * 3 + 2] += nrm[i * 3 + 2];
    cnt[w]++;
  }
  const norm = (A: Float64Array) => {
    for (let w = 0; w < nW; w++) {
      const l = Math.hypot(A[w * 3], A[w * 3 + 1], A[w * 3 + 2]) || 1;
      A[w * 3] /= l; A[w * 3 + 1] /= l; A[w * 3 + 2] /= l;
    }
  };
  norm(N);
  const ringDev = (A: Float64Array) => {
    let s = 0, m = 0;
    for (let w = 0; w < nW; w++) {
      if (!nb[w].size) continue;
      let x = 0, y = 0, z = 0;
      for (const o of nb[w]) { x += A[o * 3]; y += A[o * 3 + 1]; z += A[o * 3 + 2]; }
      const l = Math.hypot(x, y, z) || 1;
      s += Math.acos(Math.max(-1, Math.min(1, (A[w * 3] * x + A[w * 3 + 1] * y + A[w * 3 + 2] * z) / l)));
      m++;
    }
    return m ? (s / m) * (180 / Math.PI) : 0;
  };
  const before = ringDev(N);
  const N0 = N.slice();
  for (let it = 0; it < opts.iterations; it++) {
    const M = N.slice();
    for (let w = 0; w < nW; w++) {
      if (!nb[w].size) continue;
      let x = 0, y = 0, z = 0;
      for (const o of nb[w]) { x += N[o * 3]; y += N[o * 3 + 1]; z += N[o * 3 + 2]; }
      const k = nb[w].size;
      M[w * 3] = N[w * 3] + opts.lambda * (x / k - N[w * 3]);
      M[w * 3 + 1] = N[w * 3 + 1] + opts.lambda * (y / k - N[w * 3 + 1]);
      M[w * 3 + 2] = N[w * 3 + 2] + opts.lambda * (z / k - N[w * 3 + 2]);
    }
    norm(M);
    N = M;
  }
  for (let w = 0; w < nW; w++) for (let a = 0; a < 3; a++) N[w * 3 + a] = N0[w * 3 + a] * (1 - opts.keep) + N[w * 3 + a] * opts.keep;
  norm(N);
  const after = ringDev(N);
  let v = 0;
  for (let i = 0; i < count; i++) {
    const w = weld[i];
    if (w < 0) continue;
    nrm[i * 3] = N[w * 3]; nrm[i * 3 + 1] = N[w * 3 + 1]; nrm[i * 3 + 2] = N[w * 3 + 2];
    v++;
  }
  return { vertices: v, ringDevBefore: +before.toFixed(2), ringDevAfter: +after.toFixed(2) };
}

/** relaxClothNormals on a worker geometry (crowd.ts): pieces and regions by name, the normal attribute rewritten as float. */
export function relaxGeometryCloth(g: THREE.BufferGeometry, pieces: readonly string[], regions: readonly string[], nRegions: number): RelaxStats | null {
  const P = g.getAttribute("position"), Nn = g.getAttribute("normal"), U0 = g.getAttribute("uv"), U1 = g.getAttribute("uv1");
  const idx = g.getIndex();
  if (!P || !Nn || !U0 || !U1 || !idx) return null;
  const pcs = new Set(CLOTH_RELAX_PIECES.map((p) => pieces.indexOf(p)).filter((i) => i >= 0));
  const rgs = new Set(CLOTH_RELAX_REGIONS.map((r) => regions.indexOf(r)).filter((i) => i >= 0));
  const n = P.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i);
    nrm[i * 3] = Nn.getX(i); nrm[i * 3 + 1] = Nn.getY(i); nrm[i * 3 + 2] = Nn.getZ(i);
  }
  const sel = (i: number) => pcs.has(Math.round(U1.getY(i))) && rgs.has(Math.min(nRegions - 1, Math.floor(U0.getX(i) * nRegions)));
  const st = relaxClothNormals(pos, nrm, idx.array as ArrayLike<number>, n, sel, (i) => Math.round(U1.getY(i)));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  return st;
}
