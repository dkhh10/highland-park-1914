// Runtime of the men (SRB format): loads a baked man, keeps one bone palette per drawn instance for this
// frame and the last, draws each LOD as one instanced call. Placement and clip time come from the caller.
import * as THREE from "three/webgpu";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ManMaterial, type ManTextures, type MatLook } from "./manMaterial";

export interface ManHeader { man: string; clip: string; frames: number; fps: number; speed: number; nv: number; nd: number; k: number; bones: number; posR: number; boneR: number; uvR: number[]; uv2R: number[]; basis: number[][]; big: boolean; nut: number[]; rail: number[]; handle: number[]; shaft: number[]; blocks: [string, number, number, number, number, string][] }
/** One drawn man: ground position, heading (contract), scale, clip phase 0..1. */
export interface ManInstance { x: number; y: number; z: number; heading: number; scale: number; phase: number }
/** What the runtime keeps of a man between frames: the palette he was drawn with, for his motion vectors. */
export interface ManMemory { pal: Float32Array | null; type: ManType | null; frame: number }
export const newMemory = (): ManMemory => ({ pal: null, type: null, frame: -9 });

/** Distance limits (m) of the LODs and the basis components each one evaluates. */
export const LOD_DIST = [2.6, 6.5, 14, 30, 1e9];
export const LOD_K = [24, 16, 8, 0, 0];

export const lodAt = (d: number): number => { let l = 0; while (d > LOD_DIST[l]) l++; return l; };

export class ManType {
  readonly group = new THREE.Group();
  readonly meshes: THREE.Mesh[] = [];
  private readonly cur: THREE.StorageBufferAttribute; private readonly prev: THREE.StorageBufferAttribute;
  private readonly slots: THREE.InstancedBufferAttribute[] = [];
  /** Shadow meshes: index = LOD they are made of (null: none). */
  private readonly shade: { mesh: THREE.Mesh; slot: THREE.InstancedBufferAttribute; n: number }[] = [];
  readonly stride: number;
  private readonly cnt = [0, 0, 0, 0, 0];
  private n = 0;
  forceLod = -1;

  /** shadowLods: which LODs also exist as meshes that only throw a shadow (stage); empty: the drawn mesh casts (test scene). */
  private constructor(readonly h: ManHeader, private readonly clip: Int16Array, geo: THREE.BufferGeometry, index: THREE.BufferAttribute[], basis: THREE.StorageBufferAttribute, tex: ManTextures, looks: MatLook[], readonly capacity: number, shadowLods: number[], shadowLayer: number) {
    this.stride = h.bones * 3 + Math.ceil(h.k / 4) + 1;
    this.cur = new THREE.StorageBufferAttribute(new Float32Array(capacity * this.stride * 4), 4); this.prev = new THREE.StorageBufferAttribute(new Float32Array(capacity * this.stride * 4), 4);
    // never DynamicDrawUsage here: three then uploads the whole buffer again for every mesh and pass that binds it (0.187, Attributes.update)
    const bufs = { basis, cur: this.cur, prev: this.prev, nd: h.nd, k: h.k, bones: h.bones, stride: this.stride, posR: h.posR, uvR: h.uvR, uv2R: h.uv2R, scales: h.basis };
    const make = (l: number, k: number, name: string): [THREE.Mesh, THREE.InstancedBufferAttribute] => {
      const g = new THREE.InstancedBufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a as THREE.BufferAttribute); g.setIndex(index[l]);
      const s = new THREE.InstancedBufferAttribute(new Uint32Array(capacity), 1); g.setAttribute("slot", s); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const m = new THREE.Mesh(g, new ManMaterial(bufs, tex, looks, Math.min(h.k, k))); m.frustumCulled = false; m.name = name; m.visible = false; this.group.add(m); return [m, s];
    };
    index.forEach((_, l) => { const [m, s] = make(l, LOD_K[l], `man.${h.man}.lod${l}`); m.receiveShadow = true; m.castShadow = !shadowLods.length; this.meshes.push(m); this.slots.push(s); });
    for (const l of shadowLods) { const [mesh, slot] = make(l, 0, `man.${h.man}.shadow${l}`); mesh.castShadow = true; mesh.receiveShadow = false; mesh.layers.set(shadowLayer); this.shade.push({ mesh, slot, n: 0 }); }
  }

  static async load(url: string, tex: ManTextures, looks: MatLook[], capacity: number, shadowLods: number[] = [], shadowLayer = 1): Promise<ManType> {
    const buf = await (await fetch(url)).arrayBuffer(); await MeshoptDecoder.ready; const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as ManHeader, o0 = 4 + n;
    const block = (name: string): Uint8Array => { const [, o, len, count, stride, kind] = h.blocks.find((b) => b[0] === name)!; const src = new Uint8Array(buf, o0 + o, len); if (kind === "RAW") return src.slice(); const out = new Uint8Array(count * stride); (MeshoptDecoder as any).decodeGltfBuffer(out, count, stride, src, kind); return out; };
    const v = block("vert"), nv = h.nv, pos = new Int16Array(nv * 4), nrm = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), uv2 = new Uint16Array(nv * 2), wi = new Uint8Array(nv * 4), ww = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4), s16 = new Int16Array(v.buffer), u16 = new Uint16Array(v.buffer), s8 = new Int8Array(v.buffer);
    for (let i = 0; i < nv; i++) { for (let q = 0; q < 4; q++) { pos[i * 4 + q] = q < 3 ? s16[i * 16 + q] : 0; nrm[i * 4 + q] = s8[i * 32 + 8 + q]; wi[i * 4 + q] = v[i * 32 + 20 + q]; ww[i * 4 + q] = v[i * 32 + 24 + q]; mat[i * 4 + q] = v[i * 32 + 28 + q]; } for (let q = 0; q < 2; q++) { uv[i * 2 + q] = u16[i * 16 + 6 + q]; uv2[i * 2 + q] = u16[i * 16 + 8 + q]; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("aPos", new THREE.BufferAttribute(pos, 4, true)); g.setAttribute("position", g.getAttribute("aPos")); g.setAttribute("aNrm", new THREE.BufferAttribute(nrm, 4, true)); g.setAttribute("normal", g.getAttribute("aNrm")); g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, true)); g.setAttribute("aUv2", new THREE.BufferAttribute(uv2, 2, true)); g.setAttribute("aWi", new THREE.BufferAttribute(wi, 4)); g.setAttribute("aWw", new THREE.BufferAttribute(ww, 4, true)); g.setAttribute("aMat", new THREE.BufferAttribute(mat, 4));
    const bb = new Uint32Array(h.nd * h.k * 2); for (let k = 0; k < h.k; k++) { const c = new Uint32Array(block("basis" + k).buffer); for (let i = 0; i < h.nd; i++) { bb[(i * h.k + k) * 2] = c[i * 2]; bb[(i * h.k + k) * 2 + 1] = c[i * 2 + 1]; } }
    const idx = [0, 1, 2, 3, 4].map((l) => { const b = block("lod" + l); return new THREE.BufferAttribute(h.big ? new Uint32Array(b.buffer) : new Uint16Array(b.buffer), 1); });
    return new ManType(h, new Int16Array(block("clip").buffer), g, idx, new THREE.StorageBufferAttribute(bb, 1), tex, looks, capacity, shadowLods, shadowLayer);
  }

  begin(): void { this.n = 0; this.cnt.fill(0); for (const s of this.shade) s.n = 0; }
  get full(): boolean { return this.n >= this.capacity; }
  /**
   * Draws a man: lod -1 = not in view, shadow = index into shadowLods or -1. Slots are packed anew every frame; his last
   * palette travels with `mem`, so his motion vectors stay right whatever slot he gets.
   */
  add(m: ManInstance, mem: ManMemory, frame: number, lod: number, shadow = -1): void {
    if (this.n >= this.capacity || (lod < 0 && shadow < 0)) return;
    const { h, stride } = this, nb = h.bones, st = nb * 12 + h.k, size = stride * 4, C = this.cur.array as Float32Array, P = this.prev.array as Float32Array, i = this.n++, o = i * size;
    const f = ((m.phase % 1) + 1) % 1 * h.frames, a = Math.floor(f) % h.frames, b = (a + 1) % h.frames, w = lod > 2 ? 0 : f - Math.floor(f), oa = a * st, ob = b * st, c = Math.cos(m.heading) * m.scale, s = Math.sin(m.heading) * m.scale, k0 = h.boneR / 32767, ka = (1 - w) * k0, kb = w * k0, K = this.clip;
    for (let j = 0; j < nb; j++) {
      const e = j * 12, A = oa + e, B = ob + e, O = o + e;
      for (let q = 0; q < 4; q++) { const x = K[A + q] * ka + K[B + q] * kb, y = K[A + 4 + q] * ka + K[B + 4 + q] * kb, z = K[A + 8 + q] * ka + K[B + 8 + q] * kb; C[O + q] = c * x + s * z; C[O + 4 + q] = y * m.scale; C[O + 8 + q] = -s * x + c * z; }
          }
    for (let k = 0; k < h.k; k++) C[o + nb * 12 + k] = (K[oa + nb * 12 + k] * (1 - w) + K[ob + nb * 12 + k] * w) / 32767;
    // his place stays out of the skinning sum: 8-bit weights add up to 1 within 1/255, which is a metre at 250 m from the origin
    C[o + size - 4] = m.x; C[o + size - 3] = m.y; C[o + size - 2] = m.z;
    const now = C.subarray(o, o + size);
    P.set(mem.pal && mem.type === this && mem.frame === frame - 1 ? mem.pal : now, o);
    if (!mem.pal || mem.pal.length !== size) mem.pal = new Float32Array(size);
    mem.pal.set(now); mem.type = this; mem.frame = frame;
    if (lod >= 0) (this.slots[lod].array as Uint32Array)[this.cnt[lod]++] = i;
    if (shadow >= 0) { const q = this.shade[shadow]; (q.slot.array as Uint32Array)[q.n++] = i; }
  }
  end(): void {
    const up = (a: THREE.BufferAttribute, n: number) => { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n); a.needsUpdate = true; } };
    up(this.cur, this.n * this.stride * 4); up(this.prev, this.n * this.stride * 4);
    const show = (m: THREE.Mesh, s: THREE.InstancedBufferAttribute, n: number) => { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n; m.visible = n > 0; up(s, n); };
    this.meshes.forEach((m, l) => show(m, this.slots[l], this.cnt[l])); for (const q of this.shade) show(q.mesh, q.slot, q.n);
  }
  private frames = 0; private readonly mems: ManMemory[] = [];
  /** Test scene: a fixed list, every man drawn. */
  update(list: readonly ManInstance[], camera: THREE.Vector3): void {
    this.frames++; this.begin();
    list.forEach((m, i) => this.add(m, (this.mems[i] ??= newMemory()), this.frames, this.forceLod >= 0 ? this.forceLod : lodAt(Math.hypot(m.x - camera.x, m.y + 1.2 - camera.y, m.z - camera.z))));
    this.end();
  }
  triangles(): number { return this.meshes.reduce((a, m) => a + (m.visible ? (m.geometry.index!.count / 3) * (m.geometry as THREE.InstancedBufferGeometry).instanceCount : 0), 0); }
}
