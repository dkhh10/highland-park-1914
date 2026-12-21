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
  // r39 GPU phase: only vertices whose normals agree (dot > 0.5) weld: at a collar or cuff the outer surface and the
  // turned-in lip share positions but face opposite ways, and welded they summed to a near-zero normal (the black
  // collar bands of the first r39 plates)
  const weld = new Int32Array(count).fill(-1);
  const ids = new Map<string, number[]>();
  let nW = 0;
  for (let i = 0; i < count; i++) {
    if (!selected(i)) continue;
    const k = key(i);
    let list = ids.get(k);
    if (!list) ids.set(k, (list = []));
    let w = -1;
    for (const j of list) {
      if (nrm[i * 3] * nrm[j * 3] + nrm[i * 3 + 1] * nrm[j * 3 + 1] + nrm[i * 3 + 2] * nrm[j * 3 + 2] > 0.5) { w = weld[j]; break; }
    }
    if (w < 0) { w = nW++; list.push(i); }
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

/**
 * Crowd r39 (D233 item 4: "jagged vest armhole and chest bands", "sawtooth white edges where the waistcoat meets the
 * shirt"). Measured on the shipped lod0 meshes (world/tools/cloth_edges_report.ts): the waistcoat's armhole and front
 * edge loops turn 15-20 deg per vertex on average and its facing (lip) loops 28-35 deg, against 5-8 deg on the shirt's
 * own neck and hem loops: the decimated edge follows the triangles, so the shirt shows through in teeth. The
 * waistcoat's open-edge loops can be smoothed along themselves (Taubin lambda/mu, so the loop does not shrink), in
 * bind space, corners pinned, moves capped at EDGE_MAX_MOVE_M; every other vertex stays. Deterministic.
 * NOT WIRED into crowd.ts (r39): on the shipped lod0 it lowers the mean turn only from 19-20 to 15-16.5 deg, and a
 * 6 mm move of the edge towards the body may let the shirt poke over it (the waistcoat sits a few mm off the shirt);
 * neither can be judged without a render. Kept with world/tools/cloth_edges_report.ts as the measurement; the proposed
 * fix is in the garment build (char_garment_lod.py: the facing loops keep the outer edge's vertex count).
 */
export const EDGE_SMOOTH_PIECES = ["waistcoat"] as const;
export const EDGE_SMOOTH = { iterations: 6, lambda: 0.5, mu: -0.53 } as const;
/** Corner test (estimates): turning over +-EDGE_CORNER_SPAN loop vertices above EDGE_CORNER_DEG pins the vertex. */
export const EDGE_CORNER_SPAN = 3;
export const EDGE_CORNER_DEG = 50;
/** Largest move of an edge vertex (m; estimate: the teeth measured are a few mm deep on 2-4 cm edges). */
export const EDGE_MAX_MOVE_M = 0.006;

export interface EdgeStats { loops: number; vertices: number; turnBefore: number; turnAfter: number; maxMoveMm: number }

/** Boundary loops of the selected vertices' triangles, as welded-vertex index chains (closed loops repeat no vertex). */
export function boundaryLoops(pos: ArrayLike<number>, index: ArrayLike<number>, count: number, selected: (i: number) => boolean): { weld: Int32Array; loops: number[][]; wpos: Float64Array } {
  const key = (i: number) => `${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`;
  const weld = new Int32Array(count).fill(-1);
  const ids = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    if (!selected(i)) continue;
    const k = key(i);
    let w = ids.get(k);
    if (w === undefined) ids.set(k, (w = ids.size));
    weld[i] = w;
  }
  const wpos = new Float64Array(ids.size * 3);
  for (let i = 0; i < count; i++) if (weld[i] >= 0) for (let a = 0; a < 3; a++) wpos[weld[i] * 3 + a] = pos[i * 3 + a];
  const ec = new Map<string, number>();
  for (let t = 0; t + 2 < index.length; t += 3) {
    const w = [weld[index[t]], weld[index[t + 1]], weld[index[t + 2]]];
    if (w.some((x) => x < 0)) continue;
    for (let a = 0; a < 3; a++) {
      const u = w[a], v = w[(a + 1) % 3];
      if (u === v) continue;
      const k = u < v ? `${u}_${v}` : `${v}_${u}`;
      ec.set(k, (ec.get(k) ?? 0) + 1);
    }
  }
  const adj = new Map<number, number[]>();
  for (const [k, c] of ec) {
    if (c !== 1) continue;
    const [u, v] = k.split("_").map(Number);
    (adj.get(u) ?? adj.set(u, []).get(u)!).push(v);
    (adj.get(v) ?? adj.set(v, []).get(v)!).push(u);
  }
  const seen = new Set<number>();
  const loops: number[][] = [];
  for (const s of [...adj.keys()].sort((a, b) => a - b)) {
    if (seen.has(s) || adj.get(s)!.length !== 2) continue;
    const L = [s];
    seen.add(s);
    let prev = -1, cur = s;
    for (;;) {
      const nx = adj.get(cur)!.find((x) => x !== prev && !seen.has(x) && adj.get(x)!.length === 2);
      if (nx === undefined) break;
      L.push(nx);
      seen.add(nx);
      prev = cur;
      cur = nx;
    }
    loops.push(L);
  }
  return { weld, loops, wpos };
}

function meanTurn(loops: number[][], P: Float64Array): number {
  let s = 0, m = 0;
  for (const L of loops) {
    if (L.length < 9) continue;
    for (let i = 0; i < L.length; i++) {
      const a = L[(i - 1 + L.length) % L.length], b = L[i], c = L[(i + 1) % L.length];
      const d1 = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), d2 = [0, 1, 2].map((k) => P[c * 3 + k] - P[b * 3 + k]);
      const l = Math.hypot(...d1) * Math.hypot(...d2) || 1;
      s += Math.acos(Math.max(-1, Math.min(1, (d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2]) / l)));
      m++;
    }
  }
  return m ? (s / m) * (180 / Math.PI) : 0;
}

/** Smooths the open-edge loops (9 vertices or more, closed) of the selected vertices in place; positions xyz per vertex. */
export function smoothEdgeLoops(pos: Float32Array, index: ArrayLike<number>, count: number, selected: (i: number) => boolean, opts: { iterations: number; lambda: number; mu: number } = EDGE_SMOOTH): EdgeStats {
  const { weld, loops, wpos } = boundaryLoops(pos, index, count, selected);
  const closed = loops.filter((L) => L.length >= 9);
  const before = meanTurn(closed, wpos);
  const P = wpos.slice();
  // corners of the cut (the waistcoat's front points, the V of the neck) stay: a vertex whose loop turns more than
  // EDGE_CORNER_DEG between its neighbours EDGE_CORNER_SPAN away is pinned
  const pinned = new Set<number>();
  for (const L of closed) for (let i = 0; i < L.length; i++) {
    const k = EDGE_CORNER_SPAN, a = L[(i - k + L.length) % L.length], b = L[i], c = L[(i + k) % L.length];
    const d1 = [0, 1, 2].map((j) => wpos[b * 3 + j] - wpos[a * 3 + j]), d2 = [0, 1, 2].map((j) => wpos[c * 3 + j] - wpos[b * 3 + j]);
    const cs = (d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2]) / (Math.hypot(...d1) * Math.hypot(...d2) || 1);
    if (Math.acos(Math.max(-1, Math.min(1, cs))) * (180 / Math.PI) > EDGE_CORNER_DEG) pinned.add(b);
  }
  for (let it = 0; it < opts.iterations; it++) for (const f of [opts.lambda, opts.mu]) {
    const Q = P.slice();
    for (const L of closed) for (let i = 0; i < L.length; i++) {
      const a = L[(i - 1 + L.length) % L.length], b = L[i], c = L[(i + 1) % L.length];
      if (pinned.has(b)) continue;
      for (let k = 0; k < 3; k++) Q[b * 3 + k] = P[b * 3 + k] + f * (0.5 * (P[a * 3 + k] + P[c * 3 + k]) - P[b * 3 + k]);
    }
    P.set(Q);
  }
  // the teeth are a few millimetres; no vertex moves more than EDGE_MAX_MOVE_M
  for (let w = 0; w < P.length / 3; w++) {
    const d = [0, 1, 2].map((k) => P[w * 3 + k] - wpos[w * 3 + k]);
    const l = Math.hypot(...d);
    if (l > EDGE_MAX_MOVE_M) for (let k = 0; k < 3; k++) P[w * 3 + k] = wpos[w * 3 + k] + (d[k] * EDGE_MAX_MOVE_M) / l;
  }
  let maxMove = 0, v = 0;
  for (let i = 0; i < count; i++) {
    const w = weld[i];
    if (w < 0) continue;
    const d = Math.hypot(P[w * 3] - wpos[w * 3], P[w * 3 + 1] - wpos[w * 3 + 1], P[w * 3 + 2] - wpos[w * 3 + 2]);
    if (d > 0) v++;
    maxMove = Math.max(maxMove, d);
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = P[w * 3 + k];
  }
  return { loops: closed.length, vertices: v, turnBefore: +before.toFixed(1), turnAfter: +meanTurn(closed, P).toFixed(1), maxMoveMm: +(maxMove * 1000).toFixed(1) };
}

/** smoothEdgeLoops on a worker geometry (crowd.ts), the waistcoat piece. */
export function smoothGeometryEdges(g: THREE.BufferGeometry, pieces: readonly string[]): EdgeStats | null {
  const P = g.getAttribute("position"), U1 = g.getAttribute("uv1"), idx = g.getIndex();
  if (!P || !U1 || !idx) return null;
  const pcs = new Set(EDGE_SMOOTH_PIECES.map((p) => pieces.indexOf(p)).filter((i) => i >= 0));
  const n = P.count;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
  const st = smoothEdgeLoops(pos, idx.array as ArrayLike<number>, n, (i) => pcs.has(Math.round(U1.getY(i))));
  for (let i = 0; i < n; i++) P.setXYZ(i, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  P.needsUpdate = true;
  return st;
}
