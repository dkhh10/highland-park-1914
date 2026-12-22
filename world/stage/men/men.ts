// Runtime of the men (SRB format): loads a baked man, keeps one bone palette per drawn instance for this
// frame and the last, draws each LOD as one instanced call. Placement and clip time come from the caller.
import * as THREE from "three/webgpu";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ManMaterial, type ManTextures, type MatLook } from "./manMaterial";

export interface ManHeader { man: string; clip: string; frames: number; fps: number; speed: number; nv: number; nd: number; k: number; bones: number; posR: number; boneR: number; uvR: number[]; uv2R: number[]; basis: number[][]; big: boolean; nut: number[]; rail: number[]; handle: number[]; shaft: number[]; blocks: [string, number, number, number, number, string][] }
/** One drawn man: ground position, heading (contract), scale, clip phase 0..1. */
export interface ManInstance { x: number; y: number; z: number; heading: number; scale: number; phase: number }

/** Distance limits (m) of the LODs and the basis components each one evaluates. */
export const LOD_DIST = [2.6, 6.5, 14, 30, 1e9];
export const LOD_K = [24, 16, 8, 0, 0];

export class ManType {
  readonly group = new THREE.Group();
  readonly meshes: THREE.Mesh[] = [];
  private readonly cur: THREE.StorageBufferAttribute; private readonly prev: THREE.StorageBufferAttribute;
  private readonly slots: THREE.InstancedBufferAttribute[] = [];
  readonly stride: number;
  private started = new Uint8Array(0);
  forceLod = -1;

  private constructor(readonly h: ManHeader, private readonly clip: Int16Array, geo: THREE.BufferGeometry, index: THREE.BufferAttribute[], basis: THREE.StorageBufferAttribute, tex: ManTextures, looks: MatLook[], readonly capacity: number) {
    this.stride = h.bones * 3 + Math.ceil(h.k / 4);
    this.cur = new THREE.StorageBufferAttribute(new Float32Array(capacity * this.stride * 4), 4); this.prev = new THREE.StorageBufferAttribute(new Float32Array(capacity * this.stride * 4), 4); this.started = new Uint8Array(capacity);
    const bufs = { basis, cur: this.cur, prev: this.prev, nd: h.nd, k: h.k, bones: h.bones, stride: this.stride, posR: h.posR, uvR: h.uvR, uv2R: h.uv2R, scales: h.basis };
    index.forEach((ix, l) => {
      const g = new THREE.InstancedBufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a as THREE.BufferAttribute); g.setIndex(ix);
      const s = new THREE.InstancedBufferAttribute(new Uint32Array(capacity), 1); s.setUsage(THREE.DynamicDrawUsage); g.setAttribute("slot", s); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const m = new THREE.Mesh(g, new ManMaterial(bufs, tex, looks, Math.min(h.k, LOD_K[l]))); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = `man.${h.man}.lod${l}`; this.slots.push(s); this.meshes.push(m); this.group.add(m);
    });
  }

  static async load(url: string, tex: ManTextures, looks: MatLook[], capacity: number): Promise<ManType> {
    const buf = await (await fetch(url)).arrayBuffer(); await MeshoptDecoder.ready; const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as ManHeader, o0 = 4 + n;
    const block = (name: string): Uint8Array => { const [, o, len, count, stride, kind] = h.blocks.find((b) => b[0] === name)!; const src = new Uint8Array(buf, o0 + o, len); if (kind === "RAW") return src.slice(); const out = new Uint8Array(count * stride); (MeshoptDecoder as any).decodeGltfBuffer(out, count, stride, src, kind); return out; };
    const v = block("vert"), nv = h.nv, pos = new Int16Array(nv * 4), nrm = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), uv2 = new Uint16Array(nv * 2), wi = new Uint8Array(nv * 4), ww = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4), s16 = new Int16Array(v.buffer), u16 = new Uint16Array(v.buffer), s8 = new Int8Array(v.buffer);
    for (let i = 0; i < nv; i++) { for (let q = 0; q < 4; q++) { pos[i * 4 + q] = q < 3 ? s16[i * 16 + q] : 0; nrm[i * 4 + q] = s8[i * 32 + 8 + q]; wi[i * 4 + q] = v[i * 32 + 20 + q]; ww[i * 4 + q] = v[i * 32 + 24 + q]; mat[i * 4 + q] = v[i * 32 + 28 + q]; } for (let q = 0; q < 2; q++) { uv[i * 2 + q] = u16[i * 16 + 6 + q]; uv2[i * 2 + q] = u16[i * 16 + 8 + q]; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("aPos", new THREE.BufferAttribute(pos, 4, true)); g.setAttribute("position", g.getAttribute("aPos")); g.setAttribute("aNrm", new THREE.BufferAttribute(nrm, 4, true)); g.setAttribute("normal", g.getAttribute("aNrm")); g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, true)); g.setAttribute("aUv2", new THREE.BufferAttribute(uv2, 2, true)); g.setAttribute("aWi", new THREE.BufferAttribute(wi, 4)); g.setAttribute("aWw", new THREE.BufferAttribute(ww, 4, true)); g.setAttribute("aMat", new THREE.BufferAttribute(mat, 4));
    const bb = new Uint32Array(h.nd * h.k * 2); for (let k = 0; k < h.k; k++) { const c = new Uint32Array(block("basis" + k).buffer); for (let i = 0; i < h.nd; i++) { bb[(i * h.k + k) * 2] = c[i * 2]; bb[(i * h.k + k) * 2 + 1] = c[i * 2 + 1]; } }
    const idx = [0, 1, 2, 3, 4].map((l) => { const b = block("lod" + l); return new THREE.BufferAttribute(h.big ? new Uint32Array(b.buffer) : new Uint16Array(b.buffer), 1); });
    return new ManType(h, new Int16Array(block("clip").buffer), g, idx, new THREE.StorageBufferAttribute(bb, 1), tex, looks, capacity);
  }

  /** Writes the palettes and the instance lists. An instance keeps its place in `list` between frames. */
  update(list: readonly ManInstance[], camera: THREE.Vector3): void {
    const { h, stride } = this, nb = h.bones, st = nb * 12 + h.k, C = this.cur.array as Float32Array, P = this.prev.array as Float32Array, n = Math.min(list.length, this.capacity); P.set(C.subarray(0, n * stride * 4)); const cnt = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const m = list[i], f = ((m.phase % 1) + 1) % 1 * h.frames, a = Math.floor(f) % h.frames, b = (a + 1) % h.frames, w = f - Math.floor(f), oa = a * st, ob = b * st, o = i * stride * 4, c = Math.cos(m.heading) * m.scale, s = Math.sin(m.heading) * m.scale, k0 = h.boneR / 32767;
      for (let j = 0; j < nb; j++) for (let q = 0; q < 4; q++) {
        const e = j * 12, r = (z: number) => (this.clip[oa + e + z] * (1 - w) + this.clip[ob + e + z] * w) * k0; const x = r(q), y = r(4 + q), z = r(8 + q); C[o + e + q] = c * x + s * z + (q === 3 ? m.x : 0); C[o + e + 4 + q] = y * m.scale + (q === 3 ? m.y : 0); C[o + e + 8 + q] = -s * x + c * z + (q === 3 ? m.z : 0);
      }
      for (let k = 0; k < h.k; k++) C[o + nb * 12 + k] = (this.clip[oa + nb * 12 + k] * (1 - w) + this.clip[ob + nb * 12 + k] * w) / 32767;
      if (!this.started[i]) { this.started[i] = 1; P.set(C.subarray(o, o + stride * 4), o); }
      const d = Math.hypot(m.x - camera.x, m.y + 1.2 - camera.y, m.z - camera.z); let l = this.forceLod; if (l < 0) { l = 0; while (d > LOD_DIST[l]) l++; } (this.slots[l].array as Uint32Array)[cnt[l]++] = i;
    }
    this.cur.needsUpdate = this.prev.needsUpdate = true;
    this.meshes.forEach((m, l) => { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = cnt[l]; m.visible = cnt[l] > 0; this.slots[l].needsUpdate = true; });
  }
  triangles(): number { return this.meshes.reduce((a, m) => a + (m.visible ? (m.geometry.index!.count / 3) * (m.geometry as THREE.InstancedBufferGeometry).instanceCount : 0), 0); }
}
