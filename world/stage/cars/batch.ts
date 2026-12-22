// Instanced drawing with levels of detail. Every instance carries its matrix of this frame and of the frame
// before, so motion vectors stay right when it changes level or slot. Shadows come from their own meshes, one
// level coarser, on layer 1: the core's sun must see that layer (index.ts enables it on shadow cameras).
import * as THREE from "three/webgpu";
import { STRIDE, type SurfaceSet } from "./surface";

export const SHADOW_LAYER = 1;
export interface Part { name: string; lods: THREE.BufferGeometry[]; centre: THREE.Vector3; radius: number }

/** Reads <name>.<lod> meshes of a pack.mts file into plain float geometry. */
export function readParts(root: THREE.Object3D): Map<string, Part> {
  const out = new Map<string, Part>();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    let n = mesh.name || mesh.parent?.name || "";
    const m = /^(\w+?)[._]?(\d)$/.exec(n.replace(/\./g, "_").replace(/_(\d)$/, ".$1"));
    if (!m) return;
    n = m[1];
    const src = mesh.geometry, g = new THREE.InstancedBufferGeometry(), nv = src.getAttribute("position").count;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const p = src.getAttribute("position"), q = src.getAttribute("normal"), u = src.getAttribute("uv"), c = src.getAttribute("color");
    const uvs = new Float32Array(nv * 2), col = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3);
      v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
      uvs[i * 2] = u.getX(i); uvs[i * 2 + 1] = u.getY(i);
      for (let k = 0; k < 4; k++) col[i * 4 + k] = Math.round(c.getComponent(i, k) * 255);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    g.setAttribute("color", new THREE.BufferAttribute(col, 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index!.array), 1));
    g.computeBoundingSphere();
    const part = out.get(n) ?? { name: n, lods: [], centre: new THREE.Vector3(), radius: 0 };
    part.lods[Number(m[2])] = g;
    if (m[2] === "0") { part.centre.copy(g.boundingSphere!.center); part.radius = g.boundingSphere!.radius; }
    out.set(n, part);
  });
  return out;
}

class Slot {
  readonly mesh: THREE.Mesh;
  readonly data: Float32Array;
  readonly buf: THREE.InstancedInterleavedBuffer;
  n = 0;
  constructor(readonly src: THREE.BufferGeometry, mat: THREE.Material, readonly cap: number, shadow: boolean) {
    this.data = new Float32Array(cap * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(src.index);
    for (const k of ["position", "normal", "uv", "color"]) if (!shadow || k === "position" || k === "normal") g.setAttribute(k, src.getAttribute(k));
    ["iM0", "iM1", "iM2", "iP0", "iP1", "iP2", "iX"].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = !shadow;
    if (shadow) this.mesh.layers.set(SHADOW_LAYER);
  }
  flush(): void {
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * STRIDE); this.buf.needsUpdate = true; }
  }
}

export interface View { frustum: THREE.Frustum; eye: THREE.Vector3; /** Screen height in pixels per metre at 1 m. */ focal: number; /** Largest shadow distance (m). */ shadowFar: number; /** The sun comes through the east windows and reaches no further west than this x. */ shadowX: number; bias: number }
const S = new THREE.Sphere();

export class Batch {
  private readonly main: Slot[]; private readonly shad: Slot[];
  /** Matrix a frame ago per key; written with the current one at every put. */
  private readonly prev = new Map<string | number, { m: Float32Array; f: number }>();
  readonly group = new THREE.Group();
  constructor(readonly part: Part, mats: SurfaceSet, cap: number, readonly opts: { still?: boolean; noShadow?: boolean } = {}) {
    this.main = part.lods.map((g, i) => new Slot(g, i < 2 ? mats.near : mats.far, i === 0 ? Math.min(cap, 24) : i === 1 ? Math.min(cap, 90) : cap, false));
    this.shad = opts.noShadow ? [] : part.lods.slice(1).map((g) => new Slot(g, mats.shadow, cap, true));
    for (const s of [...this.main, ...this.shad]) { s.mesh.name = `cars.${part.name}`; this.group.add(s.mesh); }
  }
  begin(): void { for (const s of this.main) s.n = 0; for (const s of this.shad) s.n = 0; }
  /** key names the same thing from frame to frame; seed varies its surface; cut = no motion since the last frame. */
  put(key: string | number, M: THREE.Matrix4, v: View, frame: number, seed: number, dirt = 1, cut = false, before?: THREE.Matrix4): void {
    const e = M.elements;
    S.center.copy(this.part.centre).applyMatrix4(M); S.radius = this.part.radius;
    const d = S.center.distanceTo(v.eye), px = (S.radius * v.focal) / Math.max(0.05, d - S.radius);
    const near = Math.max(0, d - S.radius), seen = px > 1.2 && v.frustum.intersectsSphere(S), casts = this.shad.length > 0 && near < v.shadowFar && px > 4 && S.center.x + S.radius > v.shadowX;
    if (!seen && !casts) return;
    let P = this.prev.get(key);
    const cur = scratch;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) cur[r * 4 + c] = e[c * 4 + r];
    if (!P) this.prev.set(key, (P = { m: new Float32Array(cur), f: frame }));
    let old = cut || P.f < frame - 1 ? cur : P.m;
    if (before && !cut) { old = scratch2; const b = before.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) old[r * 4 + c] = b[c * 4 + r]; }
    // the level whose modelling error (geo.py EPS) stays under about a pixel at the nearest point of the part
    const q = Math.max(0.25, d - S.radius * 0.8) / (v.focal * v.bias);
    let lod = q < ERR[0] ? 0 : q < ERR[1] ? 1 : q < ERR[2] ? 2 : 3;
    if (seen) {
      while (lod < 3 && this.main[lod].n >= this.main[lod].cap) lod++;
      const s = this.main[Math.min(lod, this.main.length - 1)];
      if (s.n < s.cap) write(s, cur, old, seed, dirt);
    }
    if (casts) {
      const s = this.shad[Math.min(this.shad.length - 1, near < 1.2 ? 0 : near < 6 ? 1 : 2)];
      if (s.n < s.cap) write(s, cur, cur, seed, dirt);
    }
    P.m.set(cur); P.f = frame;
  }
  end(frame: number): void {
    for (const s of this.main) s.flush();
    for (const s of this.shad) s.flush();
    if (frame % 600 === 0) for (const [k, p] of this.prev) if (p.f < frame - 300) this.prev.delete(k);
  }
  /** Triangles and draws of this frame: [drawn, in the shadow maps, draws, shadow draws]. */
  cost(): [number, number, number, number] {
    const t = (l: Slot[]) => l.reduce((a, s) => a + (s.n * s.src.index!.count) / 3, 0), d = (l: Slot[]) => l.filter((s) => s.n).length;
    return [t(this.main), t(this.shad), d(this.main), d(this.shad)];
  }
  forget(): void { this.prev.clear(); }
  dispose(): void { this.group.removeFromParent(); for (const s of [...this.main, ...this.shad]) s.mesh.geometry.dispose(); }
}
/** Modelling error of levels 1 to 3 (m), geo.py EPS. */
const ERR = [0.00115, 0.0043, 0.0152];
const scratch = new Float32Array(12), scratch2 = new Float32Array(12);
function write(s: Slot, cur: Float32Array, old: Float32Array, seed: number, dirt: number): void {
  const o = s.n++ * STRIDE;
  s.data.set(cur, o); s.data.set(old, o + 12);
  s.data[o + 24] = seed; s.data[o + 25] = dirt; s.data[o + 26] = 0; s.data[o + 27] = 0;
}
