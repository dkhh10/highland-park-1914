// The kit parts of the hall, drawn through one DrawPool per year (core/pool.ts): one mesh per material.
// What is in view and how fine it is drawn is chosen again whenever the camera has moved.

import * as THREE from "three/webgpu";
import { DrawPool, type PoolAttribute, type PoolLayer } from "../core/pool";
import { HALL_ROWS } from "./materials";

export interface PartMeta { cls: "masonry" | "floor" | "object" | "glass" | "glow" | "decal" | "ext"; dist: number[]; shadow?: boolean }
interface Part { meta: PartMeta; name: string; casts: boolean; over: boolean; order: number; first: number; lods: number; tris: number[]; n: number; pos: Float32Array; rows: Float32Array[]; r: number; near: number[]; soft: boolean; layer: PoolLayer; shade: PoolLayer | null; out: Float32Array[]; dark: Float32Array[] }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), PV = new THREE.Matrix4();
const STRIDE = HALL_ROWS.length * 4;
/** Seen from above the soffit the hall opens like a model: the slab and what hangs from it are not drawn (they still throw their shadows). */
const OVERHEAD = /^(ceiling|backing|pipe|conduit|lamp)/;
export const SOFFIT = 3.7;
/** Small things on floor and sills: their fine mesh is for the visitor who bends over them. */
const SMALL = /^(litter|spill|sweep|sill_junk|tin_box|coat)/;
/** From this distance (m) loose things throw the shadow of the next coarser mesh. Not the building and its sash, whose shadow is the picture on the floor. */
const SHADE = 5;
const ATTRIBUTES: PoolAttribute[] = ["position", "normal", "uv", "uv1", "color", "_mask"];

export class PartField {
  readonly group = new THREE.Group();
  private parts: Part[] = [];
  private todo: { name: string; meta: PartMeta; nodes: THREE.Mesh[]; rows: number[][]; material: THREE.Material; rects: [number, number, number, number][]; px: number }[] = [];
  private pool!: DrawPool;
  private readonly last = new THREE.Matrix4();
  private readonly frustum = new THREE.Frustum();
  constructor(readonly name: string) { this.group.name = name; }

  add(name: string, meta: PartMeta, nodes: THREE.Mesh[], rows: number[][], material: THREE.Material, rects: [number, number, number, number][], px: number): void {
    this.todo.push({ name, meta, nodes, rows, material, rects, px });
  }
  /** Puts everything that was added into the common buffers. */
  build(indirect: boolean): void {
    const shapes: THREE.BufferGeometry[] = [], at = new Map<THREE.BufferGeometry, number>();
    for (const t of this.todo) for (const n of t.nodes) if (!at.has(n.geometry)) { at.set(n.geometry, shapes.length); shapes.push(n.geometry); }
    this.pool = new DrawPool(this.name, shapes, ATTRIBUTES, HALL_ROWS, indirect);
    this.group.add(this.pool.group);
    const layers = new Map<string, PoolLayer>();
    // near and solid things first, floor and soffit last: instances carry no depth order of their own
    const orderOf = (t: { name: string; meta: PartMeta }) => t.meta.cls === "decal" ? 5 : t.meta.cls === "glass" ? 10 : t.meta.cls === "ext" ? 2 /* after the walls, which hide most of it */ : t.name.startsWith("column") ? -4 : t.meta.cls === "floor" || t.name === "ceiling" ? 1 : t.meta.cls === "masonry" ? -2 : -3;
    const layer = (material: THREE.Material, order: number, shadow: boolean, receive: boolean): PoolLayer => {
      const k = `${material.uuid}/${order}/${shadow}`;
      let l = layers.get(k);
      if (!l) layers.set(k, (l = this.pool.layer(`${this.name}.${material.name.replace("hall_", "")}${shadow ? ".shadow" : ""}`, material, { shadow, receive, order })));
      return l;
    };
    for (const { name, meta, nodes, rows, material, rects, px } of this.todo) {
      const n = rows.length, order = orderOf({ name, meta });
      const casts = meta.cls !== "glass" && meta.cls !== "glow" && meta.cls !== "floor" && meta.cls !== "decal" && meta.cls !== "ext" && meta.shadow !== false;
      const p: Part = {
        meta, name, casts, near: SMALL.test(name) ? meta.dist.map((v, i, a) => (i < a.length - 1 ? v * 0.6 : v)) : meta.dist, soft: meta.cls === "object" && !/^(sash|column|beam)/.test(name), over: OVERHEAD.test(name), order, first: 0, lods: nodes.length, tris: nodes.map((q) => (q.geometry.index?.count ?? 0) / 3), n, pos: new Float32Array(n * 3), rows: nodes.map(() => new Float32Array(n * STRIDE)), r: 0,
        layer: layer(material, order, false, meta.cls !== "glass" && meta.cls !== "ext"), shade: casts ? layer(material, 0, true, false) : null, out: nodes.map(() => new Float32Array(n * STRIDE)), dark: casts ? nodes.map(() => new Float32Array(n * STRIDE)) : [],
      };
      rows.forEach((r, i) => {
        V.set(r[0], r[2], -r[1]); Q.setFromAxisAngle(UP, (r[3] * Math.PI) / 180); S.set(r[4], r[5], r[4]);
        M.compose(V, Q, S);
        const q = r[6] >= 0 ? rects[r[6]] : [0, 0, 1, 1];
        nodes.forEach((node, l) => {
          node.updateMatrix();
          const e = new THREE.Matrix4().multiplyMatrices(M, node.matrix).elements, d = p.rows[l], o = i * STRIDE;
          for (let a = 0; a < 3; a++) for (let c = 0; c < 4; c++) d[o + a * 4 + c] = e[c * 4 + a];
          d.set([q[0] / px, q[1] / px, q[2] / px, q[3] / px], o + 12);
          d[o + 16] = r[7];
        });
        p.pos.set([V.x, V.y, V.z], i * 3);
      });
      // reference point: middle of the part, so 20-ft pieces switch by their centre
      const bb = new THREE.Box3().setFromBufferAttribute(nodes[0].geometry.getAttribute("position") as THREE.BufferAttribute).applyMatrix4(nodes[0].matrix);
      const c = bb.getCenter(new THREE.Vector3()); p.r = bb.getSize(new THREE.Vector3()).length() / 2;
      rows.forEach((r, i) => { V.copy(c).applyAxisAngle(UP, (r[3] * Math.PI) / 180); p.pos[i * 3] += V.x; p.pos[i * 3 + 1] += V.y; p.pos[i * 3 + 2] += V.z; });
      p.first = this.parts.length;
      this.ranges.set(p, nodes.map((q) => at.get(q.geometry)!));
      this.parts.push(p);
    }
    this.parts.sort((a, b) => a.order - b.order || a.first - b.first);
    this.todo = [];
  }
  private readonly ranges = new Map<Part, number[]>();

  /** Chooses again what is drawn, if the camera has moved at all. */
  update(cam: THREE.Camera, force = false): void {
    cam.updateMatrixWorld();
    PV.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse);
    if (!force && PV.equals(this.last)) return;
    this.last.copy(PV);
    this.frustum.setFromProjectionMatrix(PV, cam.coordinateSystem, cam.reversedDepth);
    const F = this.frustum.planes.map((q) => [q.normal.x, q.normal.y, q.normal.z, q.constant]), PL = F.length;
    const e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], len = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / len, fz = -e[10] / len;
    const open = cy > SOFFIT;
    this.pool.begin();
    for (const p of this.parts) {
      const cnt = p.tris.map(() => 0), dk = p.tris.map(() => 0), dist = p.near;
      for (let i = 0; i < p.n; i++) {
        const X = p.pos[i * 3], Y = p.pos[i * 3 + 1], Z = p.pos[i * 3 + 2], x = X - cx, z = Z - cz, d = Math.max(0, Math.hypot(x, Y - cy, z) - p.r);
        let l = 0;
        while (l < dist.length && d > dist[l]) l++;
        if (l >= dist.length) continue;
        l = Math.min(l, p.lods - 1);
        const o = i * STRIDE;
        // behind the visitor only what can throw a shadow into view (sun low from the south-east)
        if (p.casts && x * fx + z * fz >= -p.r - 14) { const s = p.soft && d > SHADE ? Math.min(l + 1, p.lods - 1) : l; copy(p.rows[s], o, p.dark[s], dk[s]++ * STRIDE); }
        let seen = !(open && p.over);
        for (let k = 0; k < PL && seen; k++) { const f = F[k]; seen = f[0] * X + f[1] * Y + f[2] * Z + f[3] >= -p.r - 0.05; }
        if (seen) copy(p.rows[l], o, p.out[l], cnt[l]++ * STRIDE);
      }
      const R = this.ranges.get(p)!;
      for (let l = 0; l < p.lods; l++) { p.layer.run(R[l], p.out[l], cnt[l]); p.shade?.run(R[l], p.dark[l], dk[l]); }
    }
    this.pool.end();
  }
  stats(): { draws: number; tris: number } { return { draws: this.pool.draws, tris: this.pool.triangles }; }
  dispose(): void { this.pool?.dispose(); this.group.removeFromParent(); }
}
function copy(a: Float32Array, i: number, b: Float32Array, o: number): void { for (let k = 0; k < STRIDE; k++) b[o + k] = a[i + k]; }
