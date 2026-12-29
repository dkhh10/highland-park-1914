// Packs build/gate/raw (world/blender/stage/gate/men.py) into assets/stage/gate/men.bin: one vertex and one index buffer for all men and levels, Meshopt compressed.
//   npx tsx tools/gate/pack.ts        format: u32 length of the header, header (JSON), blocks
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { MeshoptEncoder as E } from "meshoptimizer";
await E.ready; const REPO = resolve(import.meta.dirname, "../.."), RAW = resolve(REPO, "build/gate/raw"), OUT = resolve(REPO, "assets/stage/gate"); mkdirSync(OUT, { recursive: true });
/** Metres that the largest number stands for. */ const SCALE = 2.2, STRIDE = 20;
const names = (JSON.parse(readFileSync(resolve(import.meta.dirname, "men.json"), "utf8")) as { name: string }[]).map((m) => m.name), men: object[] = [], blocks: { b: Uint8Array; count: number; stride: number; kind: string }[] = []; let V = 0, I = 0;
for (const n of names) {
  const j = JSON.parse(readFileSync(resolve(RAW, n + ".json"), "utf8")), raw = readFileSync(resolve(RAW, n + ".bin")), lods: number[][] = [];
  for (const l of j.levels) {
    const f = (k: string): Float32Array => new Float32Array(raw.buffer.slice(raw.byteOffset + l[k][0], raw.byteOffset + l[k][0] + 4 * l[k][1])), pos = f("pos"), nrm = f("nrm"), uv = f("uv"), mat = f("mat"), ao = f("ao"), idx0 = new Uint32Array(raw.buffer.slice(raw.byteOffset + l.idx[0], raw.byteOffset + l.idx[0] + 4 * l.idx[1])), nv = pos.length / 3;
    const v = new Uint8Array(nv * STRIDE), d = new DataView(v.buffer); for (let i = 0; i < nv; i++) { const o = i * STRIDE; for (let q = 0; q < 3; q++) { d.setInt16(o + 2 * q, Math.round((pos[i * 3 + q] / SCALE) * 32767), true); d.setInt8(o + 8 + q, Math.round(nrm[i * 3 + q] * 127)); } d.setInt8(o + 11, Math.round(ao[i] * 127)); for (let q = 0; q < 2; q++) d.setUint16(o + 12 + 2 * q, Math.round(Math.max(0, Math.min(1, uv[i * 2 + q])) * 65535), true); d.setUint8(o + 16, mat[i]); }
    const [map, unique] = E.reorderMesh(idx0, true, true), w = new Uint8Array(unique * STRIDE); for (let i = 0; i < nv; i++) if (map[i] !== 0xffffffff) w.set(v.subarray(i * STRIDE, (i + 1) * STRIDE), map[i] * STRIDE);
    blocks.push({ b: E.encodeVertexBuffer(w, unique, STRIDE), count: unique, stride: STRIDE, kind: "ATTRIBUTES" }, { b: E.encodeIndexBuffer(new Uint8Array(idx0.buffer), idx0.length, 4), count: idx0.length, stride: 4, kind: "TRIANGLES" }); lods.push([V, unique, I, idx0.length]); V += unique; I += idx0.length;
  }
  men.push({ name: n, layer: j.layer, neck: j.neck.map((x: number) => +x.toFixed(4)), low: +j.low.toFixed(4), lods });
}
let at = 0; const dir = blocks.map((b) => { const o = at; at += b.b.length; return [o, b.b.length, b.count, b.stride, b.kind]; }), head = Buffer.from(JSON.stringify({ scale: SCALE, nv: V, ni: I, men, blocks: dir })), n4 = Buffer.alloc(4); n4.writeUInt32LE(head.length);
const all = Buffer.concat([n4, head, ...blocks.map((b) => b.b)]); writeFileSync(resolve(OUT, "men.bin"), all); console.log("men.bin", (all.length / 1024).toFixed(0), "KB", V, "vertices", I / 3, "triangles");
