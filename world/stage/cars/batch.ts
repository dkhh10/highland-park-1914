// Instanced drawing with levels of detail. Every instance carries its matrix of this frame and of the frame
// before, so motion vectors stay right when it changes level or slot. Shadows are drawn apart, one level
// coarser. All parts share one DrawPool (core/pool.ts): three meshes and one upload for the whole module.
import * as THREE from "three/webgpu";
import { DrawPool, type PoolLayer } from "../core/pool";
import { ROWS, STRIDE, type SurfaceSet } from "./surface";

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

/** The three draws of the module: near and far material, shadow. */
export class CarPool {
  readonly draw: DrawPool; readonly near: PoolLayer; readonly far: PoolLayer; readonly shadow: PoolLayer;
  private readonly first = new Map<Part, number>();
  constructor(parts: Iterable<Part>, mats: SurfaceSet, indirect: boolean) {
    const shapes: THREE.BufferGeometry[] = [];
    for (const p of parts) { this.first.set(p, shapes.length); shapes.push(...p.lods); }
    this.draw = new DrawPool("cars", shapes, ["position", "normal", "uv", "color"], ROWS, indirect, 4096);
    this.near = this.draw.layer("cars.near", mats.near); this.far = this.draw.layer("cars.far", mats.far); this.shadow = this.draw.layer("cars.shadow", mats.shadow, { shadow: true });
  }
  range(p: Part, lod: number): number { return this.first.get(p)! + lod; }
}
class Slot {
  data = new Float32Array(4 * STRIDE);
  n = 0;
  constructor(readonly tris: number, readonly range: number, readonly layer: PoolLayer, readonly cap: number) {}
  room(): void { if ((this.n + 1) * STRIDE > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; } }
  flush(): void { this.layer.run(this.range, this.data, this.n); }
}

export interface View { frustum: THREE.Frustum; eye: THREE.Vector3; /** Screen height in pixels per metre at 1 m. */ focal: number; /** Largest shadow distance (m). */ shadowFar: number; /** The sun comes through the east windows and reaches no further west than this x. */ shadowX: number; bias: number }
const S = new THREE.Sphere();

export class Batch {
  private readonly main: Slot[]; private readonly shad: Slot[];
  private readonly err: number[];
  /** Matrix a frame ago per key; written with the current one at every put. */
  private readonly prev = new Map<string | number, { m: Float32Array; f: number }>();
  constructor(readonly part: Part, pool: CarPool, cap: number) {
    this.err = KEEP.test(part.name) ? FINE : ERR;
    const tris = (i: number) => part.lods[i].index!.count / 3;
    this.main = part.lods.map((_, i) => new Slot(tris(i), pool.range(part, i), i < 2 ? pool.near : pool.far, i === 0 ? Math.min(cap, 24) : i === 1 ? Math.min(cap, 90) : cap));
    this.shad = part.lods.slice(1).map((_, i) => new Slot(tris(i + 1), pool.range(part, i + 1), pool.shadow, cap));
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
    // the level whose modelling error (geo.py EPS) stays under about a pixel at the nearest point of the part.
    const q = Math.max(0.25, d - S.radius * 0.8) / (v.focal * v.bias);
    const E = this.part.name === "motor" && typeof key === "string" && /^op\/|\/hang/.test(key) ? DROP : this.err, last = this.main.length - 1; let lod = 0;
    while (lod < last && q >= E[lod]) lod++;
    if (seen) {
      while (lod < last && this.main[lod].n >= this.main[lod].cap) lod++;
      const s = this.main[lod];
      if (s.n < s.cap) write(s, cur, old, seed, dirt);
    }
    if (casts) {
      const s = this.shad[Math.min(this.shad.length - 1, near < 1.2 ? 0 : near < 6 ? 1 : near < 25 ? 2 : 3)];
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
    const t = (l: Slot[]) => l.reduce((a, s) => a + s.n * s.tris, 0), d = (l: Slot[]) => l.filter((s) => s.n).length;
    return [t(this.main), t(this.shad), d(this.main), d(this.shad)];
  }
  forget(): void { this.prev.clear(); }
}
// Up to which half pixel (m) a level is good enough, for bias 2: the next one comes in where its own error (geo.py EPS:
// 1.1, 4.3, 15 mm; level 4, pack.mts: 18 mm) is about one screen pixel. The picture is drawn at 0.55 of that. Straps of the tank and the round
// rollers of the chain are lost in the next level, so these keep theirs twice as long; the motor on the hoist, which people watch, three times
const ERR = [0.00057, 0.0021, 0.0072, 0.0105], FINE = [0.00115, 0.0043, 0.0152, 0.018], KEEP = /^(tank|chain|rail|slide|drive|idler)/, DROP = [0.0018, 0.0043, 0.0152, 0.018];
const scratch = new Float32Array(12), scratch2 = new Float32Array(12);
function write(s: Slot, cur: Float32Array, old: Float32Array, seed: number, dirt: number): void {
  s.room();
  const o = s.n++ * STRIDE;
  s.data.set(cur, o); s.data.set(old, o + 12);
  s.data[o + 24] = seed; s.data[o + 25] = dirt; s.data[o + 26] = 0; s.data[o + 27] = 0;
}
