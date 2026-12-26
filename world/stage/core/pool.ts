// Many different things in few draws. All shapes of a module lie in one vertex and one index buffer,
// all instances of a frame in one instance buffer written once, and one mesh per material issues an
// indirect draw per shape. Three.js then sees a handful of objects instead of hundreds, and there is
// one upload per frame instead of one per shape. WebGL2 has no indirect draws with a first instance:
// there every shape gets its own mesh over the same buffers.
//
// Used by hall, cars and trace. An instance is a fixed number of vec4 rows; the first three are the
// matrix. Decorative differences travel in the other rows.

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";

const { Fn, attribute, dot, normalLocal, positionGeometry, positionPrevious, vec3, vec4 } = TSL as any;

/** Meshes on this layer only throw shadows; the core's shadow cameras see it, the visitor does not. */
export const SHADOW_LAYER = 1;

const TYPES = { position: [Float32Array, 3, false], normal: [Int8Array, 4, true], uv: [Float32Array, 2, false], uv1: [Uint16Array, 2, true], color: [Uint16Array, 4, true], _mask: [Uint8Array, 4, true] } as const;
export type PoolAttribute = keyof typeof TYPES;

export interface Range { first: number; count: number }
interface Command { range: number; n: number; at: number }
/** What was drawn, over all pools (three does not count indirect draws). */
export const poolStats = { pools: new Set<DrawPool>(), triangles(): number { let t = 0; for (const p of this.pools) if (p.shown) t += p.triangles; return t; }, draws(): number { let t = 0; for (const p of this.pools) if (p.shown) t += p.draws; return t; } };

export class PoolLayer {
  readonly commands: Command[] = [];
  readonly mesh: THREE.Mesh;
  /** WebGL2 only: one mesh per shape. */
  readonly singles = new Map<number, { mesh: THREE.Mesh; data: Float32Array; buf: THREE.InstancedInterleavedBuffer }>();
  readonly offsets: number[] = [];
  constructor(readonly pool: DrawPool, readonly name: string, readonly material: THREE.Material, readonly o: { shadow?: boolean; receive?: boolean; order?: number }) {
    this.mesh = this.make(new THREE.InstancedBufferGeometry());
    this.mesh.name = name;
  }
  make(g: THREE.InstancedBufferGeometry): THREE.Mesh {
    const m = new THREE.Mesh(g, this.material);
    m.name = this.name;
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false;
    m.castShadow = !!this.o.shadow; m.receiveShadow = !this.o.shadow && this.o.receive !== false;
    m.renderOrder = this.o.order ?? 0;
    if (this.o.shadow) m.layers.set(SHADOW_LAYER);
    return m;
  }
  /** Draws n instances of a shape; `rows` holds them one after the other. */
  run(range: number, rows: Float32Array, n: number): void { if (n) this.commands.push({ range, n, at: this.pool.put(rows, n) }); }
}

export class DrawPool {
  readonly group = new THREE.Group();
  readonly ranges: Range[] = [];
  readonly layers: PoolLayer[] = [];
  readonly stride: number;
  triangles = 0; draws = 0;
  private readonly attrs: [string, THREE.BufferAttribute][] = [];
  private readonly index: THREE.BufferAttribute;
  private bounds: THREE.Sphere | null = null;
  private data: Float32Array; private buf!: THREE.InstancedInterleavedBuffer; private args!: THREE.IndirectStorageBufferAttribute;
  private used = 0;
  private commands = 256;

  constructor(name: string, shapes: THREE.BufferGeometry[], names: PoolAttribute[], readonly rows: string[], readonly indirect: boolean, private cap = 2048) {
    this.group.name = name;
    this.stride = rows.length * 4;
    this.data = new Float32Array(cap * this.stride);
    const nv = shapes.reduce((a, g) => a + g.getAttribute("position").count, 0), ni = shapes.reduce((a, g) => a + g.index!.count, 0);
    for (const k of names) {
      const [T, size, norm] = TYPES[k], out = new THREE.BufferAttribute(new T(nv * size), size, norm);
      let o = 0;
      for (const g of shapes) {
        const a = g.getAttribute(k) as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, n = g.getAttribute("position").count;
        if (a) for (let i = 0; i < n; i++) for (let c = 0; c < Math.min(size, a.itemSize); c++) out.setComponent(o + i, c, a.getComponent(i, c));
        o += n;
      }
      this.attrs.push([k, out]);
    }
    const idx = new Uint32Array(ni);
    let v = 0, at = 0;
    for (const g of shapes) {
      const s = g.index!.array;
      for (let i = 0; i < s.length; i++) idx[at + i] = s[i] + v;
      this.ranges.push({ first: at, count: s.length });
      at += s.length; v += g.getAttribute("position").count;
    }
    this.index = new THREE.BufferAttribute(idx, 1);
    if (indirect) { this.allocate(); poolStats.pools.add(this); } // WebGL2 draws them one by one, and three counts them itself
  }
  get shown(): boolean { for (let o: THREE.Object3D | null = this.group; o; o = o.parent) { if (!o.visible) return false; if ((o as THREE.Scene).isScene) return true; } return false; }

  layer(name: string, material: THREE.Material, o: { shadow?: boolean; receive?: boolean; order?: number } = {}): PoolLayer {
    const l = new PoolLayer(this, name, material, o);
    this.layers.push(l);
    if (this.indirect) { this.dress(l); this.group.add(l.mesh); }
    return l;
  }
  private geometry(buf: THREE.InstancedInterleavedBuffer): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(this.index);
    for (const [k, a] of this.attrs) g.setAttribute(k, a);
    this.rows.forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    g.instanceCount = 1;
    // three sorts by the middle of the shapes. It is the same for every layer, and whenever the buffers have to grow all layers get new geometry: a tenth of a second when each asked all corners again
    if (!this.bounds) { g.computeBoundingSphere(); this.bounds = g.boundingSphere!; } else g.boundingSphere = this.bounds;
    return g;
  }
  private dress(l: PoolLayer): void {
    const g = this.geometry(this.buf);
    g.setIndirect(this.args, l.offsets as unknown as number);
    l.mesh.geometry = g;
  }
  private allocate(): void {
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1);
    // No DynamicDrawUsage: with it three.js uploads again in every render call (each shadow map, the picture), and from the
    // second on the whole buffer, because the first has used up the ranges. `needsUpdate` alone uploads once a frame.
    this.args = new THREE.IndirectStorageBufferAttribute(new Uint32Array(this.commands * 5), 5);
    for (const l of this.layers) this.dress(l);
  }

  begin(): void { this.used = 0; for (const l of this.layers) l.commands.length = 0; }
  put(rows: Float32Array, n: number): number {
    const at = this.used;
    if (at + n > this.cap) {
      while (at + n > this.cap) this.cap *= 2;
      const d = new Float32Array(this.cap * this.stride);
      d.set(this.data.subarray(0, at * this.stride));
      this.data = d;
      if (this.indirect) this.allocate();
    }
    this.data.set(n * this.stride === rows.length ? rows : rows.subarray(0, n * this.stride), at * this.stride);
    this.used += n;
    return at;
  }
  end(): void {
    this.triangles = 0; this.draws = 0;
    for (const l of this.layers) for (const c of l.commands) { this.draws++; this.triangles += (this.ranges[c.range].count / 3) * c.n; }
    if (!this.indirect) return this.single();
    if (this.draws > this.commands) { while (this.draws > this.commands) this.commands *= 2; this.allocate(); }
    const A = this.args.array as Uint32Array;
    let k = 0;
    for (const l of this.layers) {
      l.offsets.length = 0;
      for (const c of l.commands) {
        const r = this.ranges[c.range], o = k * 5;
        A[o] = r.count; A[o + 1] = c.n; A[o + 2] = r.first; A[o + 3] = 0; A[o + 4] = c.at;
        l.offsets.push(o * 4);
        k++;
      }
    }
    this.args.clearUpdateRanges(); this.args.addUpdateRange(0, k * 5); this.args.needsUpdate = true;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.used * this.stride); this.buf.needsUpdate = true;
  }
  private single(): void {
    for (const l of this.layers) {
      for (const s of l.singles.values()) s.mesh.visible = false;
      for (const c of l.commands) {
        let s = l.singles.get(c.range);
        if (!s || s.data.length < c.n * this.stride) {
          if (s) { s.mesh.removeFromParent(); s.mesh.geometry.dispose(); }
          const data = new Float32Array(Math.ceil(c.n * 1.5 + 2) * this.stride), buf = new THREE.InstancedInterleavedBuffer(data, this.stride, 1), g = this.geometry(buf);
          g.setDrawRange(this.ranges[c.range].first, this.ranges[c.range].count);
          s = { mesh: l.make(g), data, buf };
          this.group.add(s.mesh);
          l.singles.set(c.range, s);
        }
        s.data.set(this.data.subarray(c.at * this.stride, (c.at + c.n) * this.stride));
        s.buf.needsUpdate = true;
        (s.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = c.n;
        s.mesh.visible = true;
      }
    }
  }
  dispose(): void {
    poolStats.pools.delete(this);
    this.group.removeFromParent();
    for (const l of this.layers) { l.mesh.geometry.dispose(); for (const s of l.singles.values()) s.mesh.geometry.dispose(); }
  }
}

/** Position and normal from the first three rows. `before` = names of the rows of a frame ago; none = a thing that never moves, whatever slot it is in. */
export const pooledPosition = (rows: readonly string[], before: readonly string[] | null = null, bend: ((p: any, n: any, old: boolean) => { p: any; n?: any }) | null = null): any => Fn((_: unknown, builder: { needsPreviousData(): boolean }) => {
  const at = (p: any, k: readonly string[]) => { const q = vec4(p, 1); return vec3(dot(attribute(k[0], "vec4"), q), dot(attribute(k[1], "vec4"), q), dot(attribute(k[2], "vec4"), q)); };
  const p = positionGeometry.toVar(), n = normalLocal.toVar();
  if (builder.needsPreviousData()) { const q = at(p, before ?? rows); positionPrevious.assign(bend ? bend(q, null, true).p : q); }
  const w = at(p, rows).toVar(), R = rows.slice(0, 3).map((k) => attribute(k, "vec4").xyz);
  n.divAssign(R[0].mul(R[0]).add(R[1].mul(R[1])).add(R[2].mul(R[2]))); // a stretched part keeps its normals upright
  const m = vec3(dot(R[0], n), dot(R[1], n), dot(R[2], n)).normalize().toVar();
  const b = bend ? bend(w, m, false) : { p: w, n: m };
  normalLocal.assign(b.n ?? m);
  return b.p;
})();
