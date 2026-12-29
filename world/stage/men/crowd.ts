// The crowd's drawing side (format: docs/showpiece/men_format.md, section 6). All outfits and heads lie in one vertex
// and one index buffer; everything a man needs this frame is one block of rows in one palette buffer; one mesh draws
// all of them with an indirect draw per part and LOD, a second one throws the shadows. More outfits mean more ranges,
// not more objects.
import * as THREE from "three/webgpu";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { CLIPS } from "./clipdata";
import { CrowdMaterial, MATS, TABLE, TEXELS, type CrowdTextures, type MatLook, type Room } from "./crowdMaterial";

export interface ClipRange { at: number; frames: number; fps: number; /** Done once, not a round: it does not go over from its last frame into its first. */ once?: boolean }
/** The movements of one piece of work, from its first moment to its last, and the hand's way to the pocket. */
const isOnce = (clip: string): boolean => clip === "wheel_nut" || clip === "wheel_fetch" || clip === "wheel_draw" || (CLIPS as Record<string, { phases?: unknown }>)[clip]?.phases !== undefined;
export interface PartHeader {
  name: string; kind: "outfit" | "head" | "tool"; body: string; nv: number; nd: number; k: number; posR: number; uvR: number[]; uv2R: number[]; basis: number[][];
  /** Texture layers: outfit map or head map, arm map. */
  layer: number; arm: number; foreman?: boolean; /** How often the cut is dealt against the others. */ share?: number; dyes?: { shirt: number[][]; trousers: number[][]; outer: number[][] | null }; tone?: number[]; bare?: boolean; lods: [number, number][]; looks: Record<string, Partial<MatLook>>; clips: Record<string, ClipRange>; at: { v: number; b: number };
}
export interface BodyHeader { name: string; clips: Record<string, ClipRange>; /** Scale of the shifts (m), bytes per frame. */ rowR: number; frames: number; head: number[]; stride: number }
export interface CrowdHeader { version: number; bones: number; /** Bones of both arms, and the tool. */ arms: number[]; /** Bones that stay when he bends his back. */ legs: number[]; nv: number; ni: number; nb: number; bodies: BodyHeader[]; parts: PartHeader[]; blocks: [string, number, number, number, number, string][] }

/** Cloth and face components the palette has room for. */
export const KC = 32, KF = 12;
/** The first eight face weights stand before the place, the other four behind the tints: tools and tests of other parts find a man's place at bones * 12 + 40. */
const KF0 = 8;
/** vec4 rows after bones and weights: place, head offset, four tints. */
const TAIL = 6;
export const rowsPerMan = (bones: number): number => bones * 3 + KC / 4 + KF / 4 + TAIL;
export const LOD_DIST = [2.8, 6.5, 14, 32, 1e9];
/** Blocks are written one after the other round a ring this many full frames long, so a block stays readable for KEEP frames. */
const RING = 5;
export const KEEP = 3;
/** Rows as a texture for WebGL2; `data` is padded to full lines. */
const lines = (data: Float32Array | Uint32Array, size: number): { data: Float32Array | Uint32Array; tex: THREE.DataTexture } => {
  const h = Math.ceil(data.length / size / TEXELS), all = data instanceof Float32Array ? new Float32Array(h * TEXELS * size) : new Uint32Array(h * TEXELS * size); all.set(data);
  const tex = new THREE.DataTexture(all as Float32Array, TEXELS, h, size === 1 ? THREE.RedIntegerFormat : THREE.RGBAFormat, size === 1 ? THREE.UnsignedIntType : THREE.FloatType); if (size === 1) tex.internalFormat = "R32UI"; tex.needsUpdate = true; return { data: all, tex };
};
/** Residual components evaluated per LOD: cloth, face. */
export const LOD_K = [32, 20, 8, 0, 0], LOD_F = [12, 12, 0, 0, 0];
export const lodAt = (d: number): number => { let l = 0; while (d > LOD_DIST[l]) l++; return l; };

export interface Play { clip: string; phase: number; /** Share of this clip; all shares of a man add up to 1. */ w: number }
/** `lx`, `lz`: lean, metres sideways per metre of height, the feet staying where they are. */
export interface Placed { x: number; y: number; z: number; heading: number; scale: number; lx: number; lz: number; /** 0..1, his own number: where and how his clothes are stained. */ own?: number; /** Build: breadth and depth against his height. */ wide?: number; /** Both arms (or with `back` all above the hips) turned up (rad) about the line `sy, sz`: up and ahead (m). */ lift?: number; back?: boolean; sy?: number; sz?: number }
/** Colour factors of shirt, trousers, outer garment and skin. */
export type Tints = readonly [readonly number[], readonly number[], readonly number[], readonly number[]];

class Body {
  /** 3 x 4 matrices of all bones, frame after frame. */
  readonly rows: Float32Array;
  constructor(readonly h: BodyHeader, raw: Int16Array, bones: number) {
    this.rows = new Float32Array(h.frames * bones * 12); const k = h.rowR / 32767, st = h.stride / 2;
    for (let b = 0, o = 0; o < this.rows.length; b++, o += 12) {
      const i = Math.floor(b / bones) * st + (b % bones) * 7;
      const l = 1 / Math.hypot(raw[i], raw[i + 1], raw[i + 2], raw[i + 3]), x = raw[i] * l, y = raw[i + 1] * l, z = raw[i + 2] * l, w = raw[i + 3] * l, R = this.rows;
      R[o] = 1 - 2 * (y * y + z * z); R[o + 1] = 2 * (x * y - z * w); R[o + 2] = 2 * (x * z + y * w); R[o + 3] = raw[i + 4] * k;
      R[o + 4] = 2 * (x * y + z * w); R[o + 5] = 1 - 2 * (x * x + z * z); R[o + 6] = 2 * (y * z - x * w); R[o + 7] = raw[i + 5] * k;
      R[o + 8] = 2 * (x * z - y * w); R[o + 9] = 2 * (y * z + x * w); R[o + 10] = 1 - 2 * (x * x + y * y); R[o + 11] = raw[i + 6] * k;
    }
  }
}

export class Crowd {
  readonly group = new THREE.Group();
  readonly stride: number;
  private readonly pal: THREE.StorageBufferAttribute; /** Rows of all men, `stride` vec4 each. */ readonly data: Float32Array;
  private readonly geo: THREE.InstancedBufferGeometry[] = []; private readonly offsets: number[][] = [[], []];
  private readonly inst: THREE.InstancedBufferAttribute; private readonly args: THREE.IndirectStorageBufferAttribute;
  /** [layer][part * 5 + lod] -> instance words waiting for end(). */
  private readonly lists: number[][][];
  private readonly upper: number[];
  /** Full frames in the ring, and for how many frames a block can be drawn: 1 on WebGL2, which sends the whole texture every frame. */
  private readonly ring: number; readonly keep: number; private readonly palTex: THREE.DataTexture | null; private readonly single: { mesh: THREE.Mesh; inst: THREE.InstancedBufferAttribute }[][] = [[], []];
  private at = 0; private n = 0; private serial = 0;
  readonly bodies = new Map<string, Body>(); readonly parts: PartHeader[]; readonly weights: Float32Array[] = [];
  triangles = 0; draws = 0;

  private constructor(readonly h: CrowdHeader, geo: THREE.BufferGeometry, basis: THREE.StorageBufferAttribute, tex: CrowdTextures, looks: (p: PartHeader) => MatLook[], readonly capacity: number, shadowLayer: number, readonly gl: boolean) {
    this.parts = h.parts; this.stride = rowsPerMan(h.bones);
    this.upper = Array.from({ length: h.bones }, (_, i) => i).filter((i) => !h.legs.includes(i)); this.ring = gl ? 1 : RING; this.keep = gl ? 1 : KEEP; const palette = gl ? lines(new Float32Array(capacity * this.stride * 4), 4) : null;
    this.data = palette ? (palette.data as Float32Array) : new Float32Array(RING * capacity * this.stride * 4); this.palTex = palette?.tex ?? null; this.pal = new THREE.StorageBufferAttribute(this.data, 4);
    this.inst = new THREE.InstancedBufferAttribute(new Uint32Array(capacity * 8 * 4), 4); this.args = new THREE.IndirectStorageBufferAttribute(new Uint32Array(h.parts.length * 10 * 5), 5);
    this.lists = [0, 1].map(() => Array.from({ length: h.parts.length * 5 }, () => []));
    const table = new Float32Array(h.parts.length * TABLE.stride * 4);
    h.parts.forEach((p, i) => {
      const o = i * TABLE.stride * 4, put = (row: number, v: number[]) => table.set(v, o + row * 4);
      put(0, [p.posR, p.at.v, p.nd, p.at.b]); put(1, p.uvR); put(2, p.uv2R); put(3, [p.k, p.kind === "head" ? KC : 0, p.layer, p.arm]);
      p.basis.forEach((s, k) => put(TABLE.scale + k, [s[0], s[1], s[2], 0]));
      looks(p).forEach((l, k) => { put(TABLE.look + k, [...l.colour, l.rough]); put(TABLE.look + MATS.length + k, [l.sheen, l.wrap, l.layer < 0 ? -1 : l.layer + Math.min(0.98, l.tile), l.gain]); });
    });
    const bufs = { basis, pal: this.pal, table: new THREE.StorageBufferAttribute(table, 4), bones: h.bones, stride: this.stride, gl: palette ? { pal: palette.tex, table: lines(table, 4).tex, basis: lines(basis.array as Uint32Array, 1).tex } : undefined };
    if (gl) { this.singles(geo, bufs, tex, shadowLayer); return; }
    for (const shadow of [false, true]) {
      const g = new THREE.InstancedBufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a as THREE.BufferAttribute); g.setIndex(geo.index); g.setAttribute("inst", this.inst); g.instanceCount = 1; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      g.setIndirect(this.args, this.offsets[shadow ? 1 : 0] as unknown as number);
      const m = new THREE.Mesh(g, this.dress(new CrowdMaterial(bufs, tex, shadow))); m.name = shadow ? "men.shadow" : "men"; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = shadow; m.receiveShadow = !shadow; if (shadow) m.layers.set(shadowLayer); this.geo.push(g); this.group.add(m);
    }
  }

  /** WebGL2 has no draw that begins at an instance of its choice: one mesh per part and level, each with its own short list. */
  private singles(geo: THREE.BufferGeometry, bufs: ConstructorParameters<typeof CrowdMaterial>[0], tex: CrowdTextures, shadowLayer: number): void {
    for (const s of [0, 1]) {
      const mat = this.dress(new CrowdMaterial(bufs, tex, s === 1));
      this.parts.forEach((p) => p.lods.forEach(([first, count]) => {
        const g = new THREE.InstancedBufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a as THREE.BufferAttribute); g.setIndex(geo.index); g.setDrawRange(first, count);
        const inst = new THREE.InstancedBufferAttribute(new Uint32Array(this.capacity * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute("inst", inst); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
        const m = new THREE.Mesh(g, mat); m.name = s ? "men.shadow" : "men"; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = s === 1; m.receiveShadow = !s; m.visible = false; if (s) m.layers.set(shadowLayer); this.geo.push(g); this.group.add(m); this.single[s].push({ mesh: m, inst });
      }));
    }
  }

  private readonly mats: CrowdMaterial[] = [];
  private dress(m: CrowdMaterial): CrowdMaterial { this.mats.push(m); return m; }
  /** The hall's light, before the first picture: men tell the light of the windows apart from the rest. */
  set room(r: Room | null) { for (const m of this.mats) m.room = r; }

  private static readonly files = new Map<string, Promise<ArrayBuffer>>();
  private static file(url: string): Promise<ArrayBuffer> { let f = Crowd.files.get(url); if (!f) Crowd.files.set(url, (f = Crowd.packed(url))); return f; }
  /** The file is stored gzipped beside the raw one, so the visitor loads the small one from any host. A host may unpack it on the way (Content-Encoding): the first two bytes tell. The raw file is for browsers without DecompressionStream and for a missing packed one. */
  private static async packed(url: string): Promise<ArrayBuffer> {
    if (typeof DecompressionStream !== "undefined") { const r = await fetch(url + ".gz").catch(() => null); if (r?.ok && !/html/.test(r.headers.get("content-type") ?? "")) { const b = await r.arrayBuffer(), q = new Uint8Array(b, 0, 2); if (q[0] === 0x1f && q[1] === 0x8b) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); return b; } }
    const r = await fetch(url); if (!r.ok) throw new Error(`men: no file ${url}`); return r.arrayBuffer();
  }
  static async header(url: string): Promise<CrowdHeader> { const b = await Crowd.file(url); return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, new DataView(b).getUint32(0, true)))) as CrowdHeader; }

  static async load(url: string, tex: CrowdTextures, looks: (p: PartHeader) => MatLook[], capacity: number, shadowLayer: number, gl = false): Promise<Crowd> {
    const buf = await Crowd.file(url); Crowd.files.delete(url); await MeshoptDecoder.ready; const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as CrowdHeader, o0 = 4 + n, dir = new Map(h.blocks.map((b) => [b[0], b]));
    const block = (name: string): Uint8Array => { const [, o, len, count, stride, kind] = dir.get(name)!; const out = new Uint8Array(count * stride); (MeshoptDecoder as any).decodeGltfBuffer(out, count, stride, new Uint8Array(buf, o0 + o, len), kind); return out; };
    /** A wide record (more than 256 bytes) is stored in columns of at most 256 bytes. */
    const wide = (name: string, count: number, stride: number): Uint8Array => { const out = new Uint8Array(count * stride); for (let c = 0, at = 0; at < stride; c++) { const b = block(`${name}.${c}`), w = dir.get(`${name}.${c}`)![4]; for (let i = 0; i < count; i++) out.set(b.subarray(i * w, (i + 1) * w), i * stride + at); at += w; } return out; };
    const nv = h.nv, pos = new Int16Array(nv * 4), nrm = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), uv2 = new Uint16Array(nv * 2), wi = new Uint8Array(nv * 4), ww = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4), idx = new Uint32Array(h.ni), basis = new Uint32Array(h.nb);
    for (const p of h.parts) {
      const v = block(p.name + ".vert"), s16 = new Int16Array(v.buffer), u16 = new Uint16Array(v.buffer), s8 = new Int8Array(v.buffer), a = p.at.v;
      for (let i = 0; i < p.nv; i++) { const d = a + i; for (let q = 0; q < 4; q++) { pos[d * 4 + q] = q < 3 ? s16[i * 16 + q] : 0; nrm[d * 4 + q] = s8[i * 32 + 8 + q]; wi[d * 4 + q] = v[i * 32 + 20 + q]; ww[d * 4 + q] = v[i * 32 + 24 + q]; mat[d * 4 + q] = v[i * 32 + 28 + q]; } for (let q = 0; q < 2; q++) { uv[d * 2 + q] = u16[i * 16 + 6 + q]; uv2[d * 2 + q] = u16[i * 16 + 8 + q]; } }
      p.lods.forEach(([first, count], l) => { if (!count) return; const b = block(`${p.name}.lod${l}`), I = dir.get(`${p.name}.lod${l}`)![4] === 4 ? new Uint32Array(b.buffer) : new Uint16Array(b.buffer); for (let i = 0; i < count; i++) idx[first + i] = I[i] + a; });
      for (let k = 0; k < p.k; k++) { const c = new Uint32Array(block(`${p.name}.basis${k}`).buffer); for (let i = 0; i < p.nd; i++) { const o = p.at.b + (i * p.k + k) * 2; basis[o] = c[i * 2]; basis[o + 1] = c[i * 2 + 1]; } }
      if (dir.has(p.name + ".vis")) basis.set(new Uint32Array(block(p.name + ".vis").buffer), p.at.b + p.nd * p.k * 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("aPos", new THREE.BufferAttribute(pos, 4, true)); g.setAttribute("position", g.getAttribute("aPos")); g.setAttribute("aNrm", new THREE.BufferAttribute(nrm, 4, true)); g.setAttribute("normal", g.getAttribute("aNrm")); g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2, true)); g.setAttribute("aUv2", new THREE.BufferAttribute(uv2, 2, true)); g.setAttribute("aWi", new THREE.BufferAttribute(wi, 4)); g.setAttribute("aWw", new THREE.BufferAttribute(ww, 4, true)); g.setAttribute("aMat", new THREE.BufferAttribute(mat, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const c = new Crowd(h, g, new THREE.StorageBufferAttribute(basis, 1), tex, looks, capacity, shadowLayer, gl);
    for (const q of [...h.bodies, ...h.parts]) for (const n in q.clips) if (isOnce(n)) q.clips[n].once = true;
    for (const b of h.bodies) c.bodies.set(b.name, new Body(b, new Int16Array(wide(b.name + ".rows", b.frames, b.stride).buffer), h.bones));
    for (const p of h.parts) { const all = Object.values(p.clips), f = all.reduce((a, q) => Math.max(a, q.at + q.frames), 0); if (!f) { c.weights.push(new Float32Array(0)); continue; } const w = new Int16Array(block(p.name + ".w").buffer), o = new Float32Array(w.length); for (let i = 0; i < w.length; i++) o[i] = w[i] / 32767; c.weights.push(o); }
    return c;
  }

  begin(): void { this.at += this.n; if (this.at + this.capacity > this.ring * this.capacity) this.at = 0; this.n = 0; this.serial++; for (const l of this.lists) for (const a of l) a.length = 0; }
  get frame(): number { return this.serial; }
  get full(): boolean { return this.n >= this.capacity; }

  private readonly blend: { r: Float32Array; o: number; w: number }[] = [];
  private frames(R: Float32Array, st: number, c: ClipRange, phase: number, w: number, fine: boolean): void {
    const last = c.frames - 1, f = c.once ? Math.max(0, Math.min(last, phase * c.frames)) : (((phase % 1) + 1) % 1) * c.frames, a = Math.floor(f) % c.frames, u = fine ? f - Math.floor(f) : 0;   // a movement done once ends in its last frame: between that and its first lies no movement (the driver on the tank was mixed with himself on the floor)
    if (u > 0.01) { this.blend.push({ r: R, o: (c.at + a) * st, w: w * (1 - u) }, { r: R, o: (c.at + ((a + 1) % c.frames)) * st, w: w * u }); } else this.blend.push({ r: R, o: (c.at + a) * st, w });
  }
  /** Writes a man's rows for this frame: `plays` is what he does and what is left of what he did; `face` the twelve weights of his face. Returns the slot for draw(), good until KEEP frames later. */
  put(body: string, outfit: number, m: Placed, plays: readonly Play[], face: ArrayLike<number> | null, tints: Tints, fine: boolean): number {
    const B = this.bodies.get(body)!, nb = this.h.bones, D = this.data, slot = this.at + this.n++, o = slot * this.stride * 4, ca = Math.cos(m.heading), sa = Math.sin(m.heading), wd = m.scale * (m.wide ?? 1), c = ca * wd, s = sa * wd, st = nb * 12, L = this.blend;
    L.length = 0; for (const p of plays) this.frames(B.rows, st, B.h.clips[p.clip], p.phase, p.w, fine);
    // sum of the frames, turned to his heading and scaled in the same pass: this loop is most of what the crowd costs the main thread
    const h = m.scale, n = L.length, A = L[0], a = A.r, wa = A.w, oa = A.o;
    if (n === 1) for (let j = 0; j < st; j += 12) for (let q = 0; q < 4; q++) { const e = j + q, x = a[oa + e], z = a[oa + e + 8]; D[o + e] = c * x + s * z; D[o + e + 4] = a[oa + e + 4] * h; D[o + e + 8] = c * z - s * x; }
    else if (n === 2) { const b = L[1].r, wb = L[1].w, ob = L[1].o; for (let j = 0; j < st; j += 12) for (let q = 0; q < 4; q++) { const e = j + q, x = a[oa + e] * wa + b[ob + e] * wb, z = a[oa + e + 8] * wa + b[ob + e + 8] * wb; D[o + e] = c * x + s * z; D[o + e + 4] = (a[oa + e + 4] * wa + b[ob + e + 4] * wb) * h; D[o + e + 8] = c * z - s * x; } }
    else for (let j = 0; j < st; j += 12) for (let q = 0; q < 4; q++) { const e = j + q; let x = 0, y = 0, z = 0; for (const f of L) { x += f.r[f.o + e] * f.w; y += f.r[f.o + e + 4] * f.w; z += f.r[f.o + e + 8] * f.w; } D[o + e] = c * x + s * z; D[o + e + 4] = y * h; D[o + e + 8] = c * z - s * x; }
    if (m.lift) {   // the work lies higher or lower than the clip has it: the arms go there, wrists and tool with them
      const q = m.lift, C = Math.cos(q), S = Math.sin(q), E = 1 - C, ux = ca, uz = -sa, px = s * m.sz!, py = m.sy! * m.scale, pz = c * m.sz!;   // about the line through both shoulders
      const r0 = C + ux * ux * E, r1 = uz * S, r2 = ux * uz * E, r3 = -uz * S, r4 = C, r5 = ux * S, r7 = -ux * S, r8 = C + uz * uz * E;
      for (const b of m.back ? this.upper : this.h.arms) for (let j = o + b * 12, e = j; e < j + 4; e++) { const w = e === j + 3, x = D[e] - (w ? px : 0), y = D[e + 4] - (w ? py : 0), z = D[e + 8] - (w ? pz : 0); D[e] = r0 * x + r1 * y + r2 * z + (w ? px : 0); D[e + 4] = r3 * x + r4 * y + r5 * z + (w ? py : 0); D[e + 8] = r2 * x + r7 * y + r8 * z + (w ? pz : 0); }
    }
    if (m.lx || m.lz) for (let j = o; j < o + st; j += 12) for (let e = j; e < j + 4; e++) { const y = D[e + 4]; D[e] += m.lx * y; D[e + 8] += m.lz * y; }
    let w = o + nb * 12; const P = this.parts[outfit], W = this.weights[outfit];
    if (fine && W.length) { L.length = 0; for (const p of plays) { const a = P.clips[p.clip] ?? P.clips.line_fit; if (a) this.frames(W, P.k, a, p.phase, p.w, true); } for (let k = 0; k < KC; k++) { let x = 0; if (k < P.k) for (const q of L) x += q.r[q.o + k] * q.w; D[w + k] = x; } } else D.fill(0, w, w + KC);
    w += KC; for (let k = 0; k < KF; k++) D[w + k + (k < KF0 ? 0 : TAIL * 4)] = face && fine ? face[k] : 0;
    w += KF0; D[w] = m.x; D[w + 1] = m.y; D[w + 2] = m.z; D[w + 3] = 1;
    w += 4; const hd = B.h.head; D[w] = hd[0]; D[w + 1] = hd[1]; D[w + 2] = hd[2]; D[w + 3] = m.own ?? 0;
    for (const t of tints) { w += 4; D[w] = t[0]; D[w + 1] = t[1]; D[w + 2] = t[2]; D[w + 3] = t[3] ?? 1; }
    return slot;
  }
  /** Draws a part in a slot; `before` = the slot of the last frame, or the same slot when he was not drawn then. */
  draw(part: number, lod: number, slot: number, before: number, shadow = false): void {
    if (!this.parts[part].lods[lod][1]) return;
    this.lists[shadow ? 1 : 0][part * 5 + lod].push(slot, before, part, shadow ? 0 : this.parts[part].kind === "head" ? LOD_F[lod] : Math.min(this.parts[part].k, LOD_K[lod]));
  }
  end(): void {
    if (this.palTex) {
      this.triangles = this.draws = 0; if (this.n) this.palTex.needsUpdate = true;
      for (const s of [0, 1]) this.lists[s].forEach((l, i) => {
        const { mesh, inst } = this.single[s][i], n = l.length / 4; mesh.visible = n > 0; if (!n) return; (inst.array as Uint32Array).set(l); inst.clearUpdateRanges(); inst.addUpdateRange(0, l.length); inst.needsUpdate = true;
        (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n; this.draws++; if (!s) this.triangles += (this.parts[Math.floor(i / 5)].lods[i % 5][1] / 3) * n;
      });
      return;
    }
    const A = this.args.array as Uint32Array, I = this.inst.array as Uint32Array; let k = 0, at = 0; this.triangles = this.draws = 0;
    for (const s of [0, 1]) { const off = this.offsets[s]; off.length = 0; this.lists[s].forEach((l, i) => { const n = l.length / 4; if (!n || at + n > I.length / 4) return; const [first, count] = this.parts[Math.floor(i / 5)].lods[i % 5]; I.set(l, at * 4); A.set([count, n, first, 0, at], k * 5); off.push(k * 20); at += n; k++; this.draws++; if (!s) this.triangles += (count / 3) * n; }); this.group.children[s].visible = off.length > 0; }
    // blocks that no frame has sent yet stay in the list: three.js empties it once they are on the GPU
    const up = (a: THREE.BufferAttribute, from: number, n: number) => { if (a !== this.pal) a.clearUpdateRanges(); else if (a.updateRanges.length > 7) { a.clearUpdateRanges(); from = 0; n = this.data.length; } if (n) { a.addUpdateRange(from, n); a.needsUpdate = true; } };
    up(this.args, 0, k * 5); up(this.inst, 0, at * 4); up(this.pal, this.at * this.stride * 4, this.n * this.stride * 4);
  }
  dispose(): void { this.group.removeFromParent(); for (const g of this.geo) g.dispose(); }
}
