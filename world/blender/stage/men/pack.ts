// Packs the raw bake (build/men/raw/<man>.bin) into the file the browser loads:
// LOD index lists over one vertex set, quantised attributes, Meshopt compression.
//   npx tsx world/blender/stage/men/pack.ts [A B C]
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { MeshoptSimplifier as S, MeshoptEncoder as E } from "meshoptimizer";

const REPO = resolve(import.meta.dirname, "../../../..");
const RAW = resolve(REPO, "build/men/raw"), OUT = resolve(REPO, "assets/stage/men");
await S.ready; await E.ready; mkdirSync(OUT, { recursive: true });
const TY: Record<string, any> = { f4: Float32Array, u2: Uint16Array, u4: Uint32Array };
const HAIR = new Set(["hair", "brow", "mous", "lash"]);
/** Triangle targets per LOD by part class; hair keeps every n-th strand. */
const LODS = [
  { cloth: 1, head: 14000, boot: 2400, arm: 1, small: 1, strand: 1 },
  { cloth: .55, head: 5200, boot: 900, arm: .5, small: .5, strand: 2 },
  { cloth: .17, head: 1300, boot: 260, arm: .16, small: .12, strand: 0 },
  { cloth: .045, head: 300, boot: 70, arm: .05, small: 0, strand: 0 },
  { cloth: .011, head: 70, boot: 16, arm: .015, small: 0, strand: 0 },
];
let total = 0;
for (const m of process.argv.length > 2 ? process.argv.slice(2) : ["A", "B", "C"]) {
  const man = JSON.parse(readFileSync(resolve(RAW, m + ".json"), "utf8")), buf = readFileSync(resolve(RAW, m + ".bin"));
  const get = (n: string) => { const [o, t, sh] = man.files[n]; const c = sh.reduce((a: number, b: number) => a * b, 1), T = TY[t]; return new T(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + c * T.BYTES_PER_ELEMENT)); };
  const pos = get("pos"), nrm = get("nrm"), uv = get("uv"), uv2 = get("uv2"), mat = get("mat"), part = get("part"), ao = get("ao"), wi = get("wi"), ww = get("ww"), idx: Uint32Array = get("idx");
  const { nv, nd, k: K } = man; const names: string[] = man.parts;
  const by: number[][] = names.map(() => []);
  for (let i = 0; i < idx.length; i += 3) by[part[idx[i]]].push(idx[i], idx[i + 1], idx[i + 2]);
  const at = new Float32Array(nv * 6);
  for (let i = 0; i < nv; i++) { for (let q = 0; q < 3; q++) at[i * 6 + q] = nrm[i * 3 + q]; at[i * 6 + 3] = uv2[i * 2]; at[i * 6 + 4] = uv2[i * 2 + 1]; at[i * 6 + 5] = mat[i]; }
  const lods = LODS.map((L, li) => {
    const out: number[] = [];
    by.forEach((tri, p) => {
      const n = names[p]; let I = Uint32Array.from(tri);
      if (HAIR.has(n)) {
        if (!L.strand) return;
        // strands are ribbons of equal length: group faces by their first vertex block
        const verts = new Map<number, number>(); let c = 0; const seg = n === "hair" ? 0 : 0; void seg;
        const root = new Uint32Array(nv); for (let i = 0; i < nv; i++) root[i] = i;
        const f = (x: number): number => { while (root[x] !== x) x = root[x] = root[root[x]]; return x; };
        for (let i = 0; i < I.length; i += 3) for (const q of [1, 2]) { const a = f(I[i]), b = f(I[i + q]); if (a !== b) root[Math.max(a, b)] = Math.min(a, b); }
        for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); let id = verts.get(r); if (id === undefined) verts.set(r, id = c++); if (id % (n === "brow" ? Math.min(2, L.strand) : L.strand) === 0) out.push(I[i], I[i + 1], I[i + 2]); }
        return;
      }
      const cls = n === "head" ? L.head : n.startsWith("boot") ? L.boot : n === "arm" ? L.arm : ["trousers", "shirt", "waistcoat", "apron", "braces", "cap", "peak"].includes(n) ? L.cloth : L.small;
      const target = Math.floor((cls > 1 ? cls : cls * I.length / 3)) * 3;
      if (target <= 0) return;
      if (target < I.length) [I] = S.simplifyWithAttributes(I, pos, 3, at, 6, [.35, .35, .35, .6, .6, 2], null, target, li === 0 ? .01 : 1, li < 2 ? [] : ["Prune"]);
      for (const x of I) out.push(x);
    });
    return Uint32Array.from(out);
  });
  // vertices in use; simulated ones first, both groups kept in order
  const used = new Uint8Array(nv); for (const l of lods) for (const x of l) used[x] = 1;
  const map = new Int32Array(nv).fill(-1); let n = 0, d = 0; for (let i = 0; i < nv; i++) if (used[i]) { map[i] = n++; if (i < nd) d++; }
  const keep = [...Array(nv).keys()].filter((i) => used[i]);
  let R = 0; for (const i of keep) for (let q = 0; q < 3; q++) R = Math.max(R, Math.abs(pos[i * 3 + q]));
  const rng = (a: Float32Array) => { const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const i of keep) for (let q = 0; q < 2; q++) { lo[q] = Math.min(lo[q], a[i * 2 + q]); hi[q] = Math.max(hi[q], a[i * 2 + q]); } return [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]]; };
  const ru = rng(uv), ru2 = rng(uv2); const c8 = (x: number) => Math.max(-127, Math.min(127, Math.round(x * 127)));
  const vb = new ArrayBuffer(n * 32), i16 = new Int16Array(vb), i8 = new Int8Array(vb), u16 = new Uint16Array(vb), u8 = new Uint8Array(vb);
  keep.forEach((i, j) => {
    for (let q = 0; q < 3; q++) { i16[j * 16 + q] = Math.round(pos[i * 3 + q] / R * 32767); i8[j * 32 + 8 + q] = c8(nrm[i * 3 + q]); } i8[j * 32 + 11] = c8(ao[i]);
    for (let q = 0; q < 2; q++) { u16[j * 16 + 6 + q] = Math.round((uv[i * 2 + q] - ru[q]) / (ru[q + 2] || 1) * 65535); u16[j * 16 + 8 + q] = Math.round((uv2[i * 2 + q] - ru2[q]) / (ru2[q + 2] || 1) * 65535); }
    let s = 0; for (let q = 0; q < 4; q++) { u8[j * 32 + 20 + q] = wi[i * 4 + q]; const w = q < 3 ? Math.round(ww[i * 4 + q] * 255) : 255 - s; u8[j * 32 + 24 + q] = Math.max(0, w); s += w; } u8[j * 32 + 28] = mat[i];
  });
  // residual basis: per component one scale for positions, normals and AO
  const bp = get("bp"), bn = get("bn"), ba = get("ba"), sc: number[][] = [], bb = new Int8Array(d * K * 8);
  for (let k = 0; k < K; k++) {
    let a = 0, b = 0, c = 0; for (let i = 0; i < d; i++) { const v = keep[i]; for (let q = 0; q < 3; q++) { a = Math.max(a, Math.abs(bp[(k * nd + v) * 3 + q])); b = Math.max(b, Math.abs(bn[(k * nd + v) * 3 + q])); } c = Math.max(c, Math.abs(ba[k * nd + v])); }
    // normals clip at a high quantile, a few outliers would waste the range
    b = Math.min(b, 1); sc.push([a, b, c]);
    for (let i = 0; i < d; i++) { const v = keep[i], o = (i * K + k) * 8; for (let q = 0; q < 3; q++) { bb[o + q] = c8(bp[(k * nd + v) * 3 + q] / a); bb[o + 4 + q] = c8(bn[(k * nd + v) * 3 + q] / b); } bb[o + 3] = c8(ba[k * nd + v] / c); }
  }
  const bytes = (a: ArrayBufferView) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  // file: one block per stream, each Meshopt-coded; basis stored component by component
  const blocks: { n: string; b: Uint8Array; count: number; stride: number; kind: string }[] = [];
  blocks.push({ n: "vert", b: E.encodeVertexBuffer(new Uint8Array(vb), n, 32), count: n, stride: 32, kind: "ATTRIBUTES" });
  for (let k = 0; k < K; k++) { const c = new Uint8Array(d * 8); for (let i = 0; i < d; i++) c.set(bytes(bb).subarray((i * K + k) * 8, (i * K + k) * 8 + 8), i * 8); blocks.push({ n: "basis" + k, b: E.encodeVertexBuffer(c, d, 8), count: d, stride: 8, kind: "ATTRIBUTES" }); }
  const big = n > 65535; lods.forEach((l, i) => { const I = l.map((x) => map[x]); const raw = big ? bytes(I) : bytes(Uint16Array.from(I)); blocks.push({ n: "lod" + i, b: E.encodeIndexBuffer(raw, I.length, big ? 4 : 2), count: I.length, stride: big ? 4 : 2, kind: "TRIANGLES" }); });
  // clip: rotation+offset rows, 16 bit; weights 16 bit
  const bones: Float32Array = get("bones"), w: Float32Array = get("w"); let BR = 1; for (const x of bones) BR = Math.max(BR, Math.abs(x)); const T = man.frames, nb = man.bones, cw = new Int16Array(T * (nb * 12 + K)); const st = nb * 12 + K;
  for (let t = 0; t < T; t++) { for (let q = 0; q < nb * 12; q++) cw[t * st + q] = Math.round(bones[t * nb * 12 + q] / BR * 32767); for (let k = 0; k < K; k++) cw[t * st + nb * 12 + k] = Math.round(w[t * K + k] * 32767); }
  blocks.push({ n: "clip", b: bytes(cw), count: T, stride: st * 2, kind: "RAW" });
  let o = 0; const dir = blocks.map((b) => { const r = [b.n, o, b.b.length, b.count, b.stride, b.kind]; o += (b.b.length + 3) & ~3; return r; });
  const head = Buffer.from(JSON.stringify({ man: m, clip: man.clip, frames: T, fps: man.fps, speed: man.speed, nv: n, nd: d, k: K, bones: nb, mats: man.mats, posR: R, boneR: BR, uvR: ru, uv2R: ru2, basis: sc, big, nut: man.nut, rail: man.rail, handle: man.handle, shaft: [...(get("shaft") as Float32Array)].map((x) => +x.toFixed(4)), blocks: dir }));
  const pad = (4 - (head.length % 4)) % 4, f = Buffer.alloc(4 + head.length + pad + o, 32); f.writeUInt32LE(head.length + pad, 0); head.copy(f, 4); blocks.forEach((b, i) => f.set(b.b, 4 + head.length + pad + (dir[i][1] as number)));
  const p = resolve(OUT, `man_${m}.bin`); writeFileSync(p, f); const gz = gzipSync(f).length; total += gz;
  const size = (re: RegExp) => blocks.filter((b) => re.test(b.n)).reduce((a, b) => a + b.b.length, 0);
  console.log(m, man.clip, `verts ${n} (sim ${d}) tris/LOD ${lods.map((l) => l.length / 3).join(" ")} | file ${(statSync(p).size / 1e6).toFixed(2)} MB gz ${(gz / 1e6).toFixed(2)} | vert ${(size(/vert/) / 1e3).toFixed(0)} basis ${(size(/basis/) / 1e3).toFixed(0)} (first 16: ${(size(/basis([0-9]|1[0-5])$/) / 1e3).toFixed(0)}) index ${(size(/lod/) / 1e3).toFixed(0)} clip ${(size(/clip/) / 1e3).toFixed(0)} kB`);
}
console.log("total gz MB", (total / 1e6).toFixed(2));
