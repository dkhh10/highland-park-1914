// Occlusion of the probe light by the men (light pass 14, D075 ruling 1).
//
// The probe grid (shop_se.probes.json, 20 ft steps) is baked without the men and without the line,
// so a face or a flywheel between neighbours took the light of an empty bay (pass 13: faces 3.0x,
// shirts 2.0x, flywheels 1.9x the path trace at R001). A bake cannot carry this: the men are placed
// by the simulation, staffing is the visitor's to change and the grid is 6 m coarse. The men are
// therefore occluders at run time: each drawn man is a set of spheres fitted to his own body (one
// per joint group, two along a long segment), posed every frame from the same bone texture that
// skins the far crowd. Every probe-lit fragment (men, flow units, machines, props) loses the light
// those spheres hide, weighted by the probe radiance in the direction they hide it from:
//
//   E'(n) = E(n) x prod_i (1 - a_i),  a_i = F_i (L(l_i) - rho_i L(-l_i)) / L(n)
//
// F_i: the cosine-weighted share of the hemisphere covered by sphere i (Quilez, with the horizon
// case of Lagarde and de Rousiers: exact for one sphere); L(): the ambient cube at the fragment
// as radiance per direction (Rec.709 luminance); l_i: unit vector to the sphere; rho_i: albedo of
// the garment region the sphere sits on (the man's own look row), so a white shirt next to a face
// returns part of what it hides. A man's own spheres are skipped (his self-occlusion is the
// baked per-vertex AO). An empty station has no man and so no spheres: nothing to degrade.
//
// Spatial lookup: a plan grid of CELL_M cells around the camera; each cell lists the K spheres of
// largest influence at the cell (sentinel -1 ends a list). Data textures (texelFetch) so the same
// node graph runs on WebGPU and WebGL2.

import * as THREE from "three/webgpu";

/** Joint groups of a sphere set: joint names of char.worker.anim.json `joints`. */
export const SPHERE_GROUPS: { name: string; joints: string[]; split: boolean }[] = [
  { name: "head", joints: ["head", "neck"], split: false },
  { name: "chest", joints: ["chest", "spine1", "clavicle_L", "clavicle_R"], split: false },
  { name: "belly", joints: ["spine", "hips"], split: false },
  { name: "upperarm_L", joints: ["upperarm_L"], split: false },
  { name: "forearm_L", joints: ["forearm_L", "hand_L", "fingers_L", "fingers2_L", "thumb_L"], split: false },
  { name: "upperarm_R", joints: ["upperarm_R"], split: false },
  { name: "forearm_R", joints: ["forearm_R", "hand_R", "fingers_R", "fingers2_R", "thumb_R"], split: false },
  { name: "thigh_L", joints: ["thigh_L"], split: true },
  { name: "shin_L", joints: ["shin_L", "foot_L", "toe_L"], split: true },
  { name: "thigh_R", joints: ["thigh_R"], split: true },
  { name: "shin_R", joints: ["shin_R", "foot_R", "toe_R"], split: true },
];

/** A sphere (or disc) of a body's set in the rest (bind) pose, carried by one joint. */
export interface SphereTemplate {
  joint: number;
  c: [number, number, number];
  r: number;
  /** Look region whose colour is this sphere's albedo (most vertices of the group). */
  region: number;
  /**
   * Headwear (light pass 14): a disc, not a sphere, of radius r and rest-pose normal `m`, cast on
   * the man's own face too (the baked per-vertex AO is taken per garment piece against the bare
   * body, so no cap ever shaded its own face). Drawn only when the man wears `piece`.
   */
  disc?: { m: [number, number, number]; piece: number };
}

/** Regions whose vertices form the headwear disc (whatever joint carries them). */
export const HEADWEAR_REGIONS = ["cap", "cap_band"];

/** Symmetric 3x3 eigen decomposition (Jacobi): eigenvalues descending, with unit eigenvectors. */
export function eigenSym3(m: number[][]): { values: number[]; vectors: number[][] } {
  const a = m.map((r) => r.slice());
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 32; sweep++) {
    const off = a[0][1] ** 2 + a[0][2] ** 2 + a[1][2] ** 2;
    if (off < 1e-18) break;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-15) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = a[k][p], akq = a[k][q];
        a[k][p] = c * akp - s * akq;
        a[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p][k], aqk = a[q][k];
        a[p][k] = c * apk - s * aqk;
        a[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k][p], vkq = v[k][q];
        v[k][p] = c * vkp - s * vkq;
        v[k][q] = s * vkp + c * vkq;
      }
    }
  }
  const idx = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]);
  return { values: idx.map((i) => Math.max(0, a[i][i])), vectors: idx.map((i) => [v[0][i], v[1][i], v[2][i]]) };
}

/**
 * The sphere set of a body from its rest-pose mesh (the far LOD the bone texture skins): per joint
 * group the vertices whose largest skin weight is on one of its joints; centre = their mean;
 * radius from the spread across the group's long axis (points on a cylinder of radius a have
 * a^2 / 2 of variance on each cross axis: a = sqrt(l2 + l3)); a long group (split, l1 > 3 l2) is
 * two spheres at +-sqrt(3 l1) / 2 along the axis (the quarter points of a uniform segment), a
 * compact one a single sphere of radius sqrt(l1 + l2 + l3) (points on a sphere: R^2 / 3 per axis).
 * Vertices of every garment piece count (worn or not); a piece the man does not wear adds a few
 * mm to a radius. Each sphere hangs on the group's most frequent joint.
 */
export function bodySphereTemplates(geom: THREE.BufferGeometry, joints: readonly string[], nRegions: number, regions: readonly string[] = []): SphereTemplate[] {
  const P = geom.getAttribute("position");
  const SI = geom.getAttribute("skinIndex");
  const SW = geom.getAttribute("skinWeight");
  const UV = geom.getAttribute("uv");
  const U1 = geom.getAttribute("uv1");
  if (!P || !SI || !SW) return [];
  const hwRegion = new Set(HEADWEAR_REGIONS.map((r) => regions.indexOf(r)).filter((i) => i >= 0));
  // Headwear: one disc per alternative piece (cap_flat, cap_knit, hat_bowler ...).
  const hw = new Map<number, { n: number; s: number[]; ss: number[]; joint: Map<number, number>; region: Map<number, number> }>();
  const groupOf = new Int16Array(joints.length).fill(-1);
  SPHERE_GROUPS.forEach((g, gi) => g.joints.forEach((j) => {
    const k = joints.indexOf(j);
    if (k >= 0) groupOf[k] = gi;
  }));
  const acc = SPHERE_GROUPS.map(() => ({ n: 0, s: [0, 0, 0], ss: [0, 0, 0, 0, 0, 0], joint: new Map<number, number>(), region: new Map<number, number>() }));
  for (let i = 0; i < P.count; i++) {
    let best = 0, bw = -1;
    for (let c = 0; c < 4; c++) {
      const w = SW.getComponent(i, c);
      if (w > bw) {
        bw = w;
        best = SI.getComponent(i, c);
      }
    }
    const reg = UV ? Math.min(nRegions - 1, Math.floor(UV.getX(i) * nRegions)) : -1;
    const piece = U1 ? Math.round(U1.getY(i)) : -1;
    const isHw = hwRegion.has(reg);
    const g = groupOf[best];
    if (g < 0 && !isHw) continue;
    let a = acc[g];
    if (isHw) {
      a = hw.get(piece) ?? { n: 0, s: [0, 0, 0], ss: [0, 0, 0, 0, 0, 0], joint: new Map(), region: new Map() };
      hw.set(piece, a);
    }
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    a.n++;
    a.s[0] += x; a.s[1] += y; a.s[2] += z;
    a.ss[0] += x * x; a.ss[1] += y * y; a.ss[2] += z * z; a.ss[3] += x * y; a.ss[4] += x * z; a.ss[5] += y * z;
    a.joint.set(best, (a.joint.get(best) ?? 0) + 1);
    if (reg >= 0) a.region.set(reg, (a.region.get(reg) ?? 0) + 1);
  }
  const out: SphereTemplate[] = [];
  const argmax = (m: Map<number, number>) => [...m.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] ?? 0;
  type Acc = (typeof acc)[number];
  const stats = (a: Acc) => {
    const c = a.s.map((v) => v / a.n) as [number, number, number];
    const cov = [
      [a.ss[0] / a.n - c[0] * c[0], a.ss[3] / a.n - c[0] * c[1], a.ss[4] / a.n - c[0] * c[2]],
      [a.ss[3] / a.n - c[0] * c[1], a.ss[1] / a.n - c[1] * c[1], a.ss[5] / a.n - c[1] * c[2]],
      [a.ss[4] / a.n - c[0] * c[2], a.ss[5] / a.n - c[1] * c[2], a.ss[2] / a.n - c[2] * c[2]],
    ];
    return { c, ...eigenSym3(cov) };
  };
  // Headwear discs: centre = mean of the piece's vertices, normal = the axis of least spread
  // (pointing up in the rest pose), radius from the in-plane spread (a uniform disc of radius R
  // has R^2 / 4 on each in-plane axis: R = sqrt(2 (l1 + l2))).
  for (const [piece, a] of hw) {
    if (a.n < 8) continue;
    const { c, values: l, vectors: e } = stats(a);
    const m = (e[2][1] < 0 ? e[2].map((v) => -v) : e[2]) as [number, number, number];
    out.push({ joint: argmax(a.joint), c, r: Math.sqrt(2 * (l[0] + l[1])), region: argmax(a.region), disc: { m, piece } });
  }
  SPHERE_GROUPS.forEach((g, gi) => {
    const a = acc[gi];
    if (a.n < 8) return;
    const { c, values: l, vectors: e } = stats(a);
    const joint = argmax(a.joint);
    const region = argmax(a.region);
    if (g.split && l[0] > 3 * l[1]) {
      const r = Math.sqrt(l[1] + l[2]);
      const h = Math.sqrt(3 * l[0]) / 2;
      for (const s of [-1, 1]) out.push({ joint, c: [c[0] + s * h * e[0][0], c[1] + s * h * e[0][1], c[2] + s * h * e[0][2]], r, region });
    } else out.push({ joint, c, r: Math.sqrt(l[0] + l[1] + l[2]), region });
  });
  return out;
}

/** A static occluder sphere in the asset's own space. */
export interface AssetSphere {
  c: THREE.Vector3;
  r: number;
  albedo: number;
}

/**
 * Light pass 14 (line occlusion): a few spheres standing in for a static asset (bench, machine,
 * rack), from its own vertices at load (no download): k-means in the asset's space, k from the
 * largest extent (one sphere per `stepM`, 1 to maxK), radius = rms distance of the cluster's
 * vertices to its centre (a sphere of the same second moment as a filled ball: sqrt(5/3) x rms;
 * the vertices sample the surface, so rms alone, smaller, is kept: an under-sized proxy errs to
 * less occlusion). Albedo: luminance of the pieces' material colour (0.2 when none).
 */
export function assetSpheres(pieces: readonly { geometry: THREE.BufferGeometry; local: THREE.Matrix4; material?: THREE.Material }[], stepM = 0.9, maxK = 6): AssetSphere[] {
  const pts: THREE.Vector3[] = [];
  let albSum = 0, albN = 0;
  const v = new THREE.Vector3();
  for (const p of pieces) {
    const P = p.geometry.getAttribute("position");
    if (!P) continue;
    const stride = Math.max(1, Math.floor(P.count / 400));
    for (let i = 0; i < P.count; i += stride) pts.push(v.fromBufferAttribute(P, i).applyMatrix4(p.local).clone());
    const col = (p.material as THREE.MeshStandardMaterial | undefined)?.color;
    if (col) {
      albSum += 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
      albN++;
    }
  }
  if (pts.length < 4) return [];
  const box = new THREE.Box3().setFromPoints(pts);
  const ext = box.getSize(new THREE.Vector3());
  const k = Math.max(1, Math.min(maxK, Math.round(Math.max(ext.x, ext.y, ext.z) / stepM)));
  // initial centres along the longest axis
  const ax = ext.x >= ext.y && ext.x >= ext.z ? "x" : ext.y >= ext.z ? "y" : "z";
  const cs = Array.from({ length: k }, (_, j) => {
    const c = box.getCenter(new THREE.Vector3());
    c[ax] = box.min[ax] + ((j + 0.5) / k) * ext[ax];
    return c;
  });
  const lab = new Int32Array(pts.length);
  for (let it = 0; it < 12; it++) {
    pts.forEach((p, i) => {
      let b = 0, bd = Infinity;
      cs.forEach((c, j) => {
        const d = p.distanceToSquared(c);
        if (d < bd) { bd = d; b = j; }
      });
      lab[i] = b;
    });
    const sum = cs.map(() => new THREE.Vector3()), n = cs.map(() => 0);
    pts.forEach((p, i) => { sum[lab[i]].add(p); n[lab[i]]++; });
    cs.forEach((c, j) => { if (n[j]) c.copy(sum[j].divideScalar(n[j])); });
  }
  const albedo = albN ? albSum / albN : 0.2;
  const out: AssetSphere[] = [];
  cs.forEach((c, j) => {
    let s = 0, n = 0;
    pts.forEach((p, i) => { if (lab[i] === j) { s += p.distanceToSquared(c); n++; } });
    if (n >= 4) out.push({ c, r: Math.sqrt(s / n), albedo });
  });
  return out;
}

/** Influence cut-off: a sphere of radius r is listed for cells within REACH x r (F < 1 / REACH^2 = 6 % beyond). */
export const REACH = 4;

export interface OccluderOptions {
  /** Grid cells per side (square grid centred on the camera) and cell size (m). */
  cells: number;
  cellM: number;
  /** Spheres listed per cell (multiple of 4). */
  perCell: number;
  /** Most spheres held (texture width). */
  maxSpheres: number;
}

export const OCCLUDER_TIERS: Record<"high" | "medium" | "low", OccluderOptions | null> = {
  high: { cells: 64, cellM: 0.5, perCell: 8, maxSpheres: 2048 },
  medium: { cells: 48, cellM: 0.5, perCell: 4, maxSpheres: 1024 },
  low: null,
};

/**
 * CPU side: spheres added per frame (begin, add, end), binned into the cell lists, written to two
 * float data textures. `sph` (maxSpheres x 2): texel (i, 0) = centre xyz, radius; (i, 1) = albedo,
 * owner look row (-1 none). `cells` (perCell / 4 x cells^2): four sphere indices per texel, -1
 * ends the list.
 */
export class Occluders {
  readonly opt: OccluderOptions;
  readonly sph: THREE.DataTexture;
  readonly cellTex: THREE.DataTexture;
  private readonly sphData: Float32Array;
  private readonly cellData: Float32Array;
  private readonly prevCell: Float32Array;
  /** Grid origin (world x, z of the cell (0, 0) corner), set each frame. */
  readonly origin = new THREE.Vector2();
  n = 0;
  /** Spheres dropped this frame (texture full) and cell entries dropped (list full). */
  dropped = 0;
  overflow = 0;
  /** Entries per cell, scratch (candidate index, influence). */
  private readonly cand: { i: number; w: number }[][];

  constructor(opt: OccluderOptions) {
    this.opt = opt;
    this.sphData = new Float32Array(opt.maxSpheres * 3 * 4);
    this.sph = new THREE.DataTexture(this.sphData, opt.maxSpheres, 3, THREE.RGBAFormat, THREE.FloatType);
    this.sph.magFilter = this.sph.minFilter = THREE.NearestFilter;
    this.sph.needsUpdate = true;
    const nCells = opt.cells * opt.cells;
    this.cellData = new Float32Array(nCells * opt.perCell).fill(-1);
    this.prevCell = new Float32Array(this.cellData.length).fill(-2);
    this.cellTex = new THREE.DataTexture(this.cellData, opt.perCell / 4, nCells, THREE.RGBAFormat, THREE.FloatType);
    this.cellTex.magFilter = this.cellTex.minFilter = THREE.NearestFilter;
    this.cellTex.needsUpdate = true;
    this.cand = Array.from({ length: nCells }, () => []);
  }

  begin(): void {
    this.n = 0;
    this.dropped = 0;
  }

  /** A sphere (disc null) or a disc of unit world normal `disc`. owner: look row, -1 = none. */
  add(x: number, y: number, z: number, r: number, albedo: number, owner: number, disc: [number, number, number] | null = null): void {
    if (this.n >= this.opt.maxSpheres) {
      this.dropped++;
      return;
    }
    const o = this.n * 4;
    const o2 = (this.opt.maxSpheres + this.n) * 4;
    const o3 = (2 * this.opt.maxSpheres + this.n) * 4;
    this.sphData[o] = x; this.sphData[o + 1] = y; this.sphData[o + 2] = z; this.sphData[o + 3] = r;
    this.sphData[o2] = albedo; this.sphData[o2 + 1] = owner; this.sphData[o2 + 2] = disc ? 1 : 0; this.sphData[o2 + 3] = 0;
    this.sphData[o3] = disc ? disc[0] : 0; this.sphData[o3 + 1] = disc ? disc[1] : 1; this.sphData[o3 + 2] = disc ? disc[2] : 0; this.sphData[o3 + 3] = 0;
    this.n++;
  }

  /** Bins the frame's spheres around the camera (world x, z) and flags the textures for upload. */
  end(camX: number, camZ: number): void {
    const { cells: N, cellM: S, perCell: K } = this.opt;
    const ox = Math.round(camX / S) * S - (N / 2) * S;
    const oz = Math.round(camZ / S) * S - (N / 2) * S;
    this.origin.set(ox, oz);
    for (const c of this.cand) c.length = 0;
    const d = this.sphData;
    for (let i = 0; i < this.n; i++) {
      const x = d[i * 4], z = d[i * 4 + 2], r = d[i * 4 + 3];
      const R = REACH * r;
      const i0 = Math.max(0, Math.floor((x - R - ox) / S)), i1 = Math.min(N - 1, Math.floor((x + R - ox) / S));
      const k0 = Math.max(0, Math.floor((z - R - oz) / S)), k1 = Math.min(N - 1, Math.floor((z + R - oz) / S));
      for (let k = k0; k <= k1; k++)
        for (let j = i0; j <= i1; j++) {
          // influence at the nearest point of the cell (plan distance), (r / max(dist, r))^2
          const cx = Math.max(ox + j * S, Math.min(x, ox + (j + 1) * S));
          const cz = Math.max(oz + k * S, Math.min(z, oz + (k + 1) * S));
          const dist = Math.hypot(cx - x, cz - z);
          if (dist > R) continue;
          const q = r / Math.max(dist, r);
          this.cand[k * N + j].push({ i, w: q * q });
        }
    }
    this.overflow = 0;
    this.cellData.fill(-1);
    for (let c = 0; c < this.cand.length; c++) {
      const list = this.cand[c];
      if (!list.length) continue;
      if (list.length > K) {
        list.sort((a, b) => b.w - a.w);
        this.overflow += list.length - K;
      }
      const m = Math.min(K, list.length);
      for (let e = 0; e < m; e++) this.cellData[c * K + e] = list[e].i;
    }
    this.sph.needsUpdate = true;
    // The cell lists change only when a sphere crosses a cell edge or the grid moves: upload then.
    let same = true;
    for (let i = 0; i < this.cellData.length; i++) if (this.cellData[i] !== this.prevCell[i]) { same = false; break; }
    if (!same) {
      this.prevCell.set(this.cellData);
      this.cellTex.needsUpdate = true;
    }
  }
}
