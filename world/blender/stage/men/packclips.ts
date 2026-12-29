// Puts the bones of some clips anew into the finished crowd file and leaves everything else in it as it is, byte for byte: for a change of a movement in which the cloth keeps its old folds.
//   npx tsx world/blender/stage/men/packclips.ts wheel_lift_r,wheel_lift_l,wheel_carry        after `crew.py bodies` (build/men/raw/body_*.bin)
// The clip must have as many pictures as before. The parts' weights (folds) stay those of the old movement.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { MeshoptDecoder as D, MeshoptEncoder as E } from "meshoptimizer";
const REPO = resolve(import.meta.dirname, "../../../.."), OUT = resolve(REPO, "assets/stage/men/crowd.bin"), RAW = resolve(REPO, "build/men/raw"), names = (process.argv[2] ?? "").split(",").filter(Boolean);
await D.ready; await E.ready; const f = readFileSync(OUT), n = f.readUInt32LE(0), h = JSON.parse(f.subarray(4, 4 + n).toString()), bones: number = h.bones;
type Block = [string, number, number, number, number, string];
const data = new Map<string, Uint8Array>(h.blocks.map((b: Block) => [b[0], f.subarray(4 + n + b[1], 4 + n + b[1] + b[2])]));
for (const b of h.bodies) {
  const man = JSON.parse(readFileSync(resolve(RAW, `body_${b.name}.json`), "utf8")), buf = readFileSync(resolve(RAW, `body_${b.name}.bin`)), rows = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)); let R = b.rowR; if (JSON.stringify(man.clips) !== JSON.stringify(b.clips)) throw new Error(`body ${b.name}: other clips or lengths than in the file`);
  const st = b.stride / 2, q = new Int16Array(b.frames * st), all = new Uint8Array(q.buffer), blocks = (h.blocks as Block[]).filter((x) => x[0].startsWith(b.name + ".rows.")); let at = 0;
  for (const [name, , , count, w, kind] of blocks) { const o = new Uint8Array(count * w); (D as any).decodeGltfBuffer(o, count, w, data.get(name)!, kind); for (let i = 0; i < count; i++) all.set(o.subarray(i * w, (i + 1) * w), i * b.stride + at); at += w; }
  let most = 0;
  for (const c of names) { const k = b.clips[c]; if (!k) throw new Error(`no clip ${c}`); for (let i = k.at; i < k.at + k.frames; i++) for (let j = 0; j < bones; j++) {
    const m = rows.subarray((i * bones + j) * 12, (i * bones + j) * 12 + 12), t = m[0] + m[5] + m[10]; let v: number[];
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; v = [(m[9] - m[6]) / s, (m[2] - m[8]) / s, (m[4] - m[1]) / s, s / 4]; }
    else if (m[0] > m[5] && m[0] > m[10]) { const s = Math.sqrt(1 + m[0] - m[5] - m[10]) * 2; v = [s / 4, (m[1] + m[4]) / s, (m[2] + m[8]) / s, (m[9] - m[6]) / s]; }
    else if (m[5] > m[10]) { const s = Math.sqrt(1 + m[5] - m[0] - m[10]) * 2; v = [(m[1] + m[4]) / s, s / 4, (m[6] + m[9]) / s, (m[2] - m[8]) / s]; }
    else { const s = Math.sqrt(1 + m[10] - m[0] - m[5]) * 2; v = [(m[2] + m[8]) / s, (m[6] + m[9]) / s, s / 4, (m[4] - m[1]) / s]; }
    // the same way round as in the picture before, or a man halfway between two pictures would turn the long way
    const l = Math.hypot(...v), o = i * st + j * 7, near = i ? o - st : o, sg = [0, 1, 2, 3].reduce((a, e) => a + q[near + e] * v[e], 0) < 0 ? -1 : 1;
    for (let e = 0; e < 4; e++) q[o + e] = Math.round((v[e] / l) * sg * 32767); for (let e = 0; e < 3; e++) { const x = m[e * 4 + 3]; if (Math.abs(x) > R) throw new Error(`shift ${x} beyond the range ${R} of the file`); const y = Math.round((x / R) * 32767); most = Math.max(most, Math.abs(y - q[o + 4 + e])); q[o + 4 + e] = y; }
  } }
  at = 0; for (const [name, , , count, w] of blocks) { const o = new Uint8Array(count * w); for (let i = 0; i < count; i++) o.set(all.subarray(i * b.stride + at, i * b.stride + at + w), i * w); data.set(name, E.encodeVertexBuffer(o, count, w)); at += w; }
  console.log(`body ${b.name}: farthest shift changed by ${((most * R) / 32767).toFixed(3)} m`);
}
let o = 0; h.blocks = h.blocks.map((b: Block) => { const l = data.get(b[0])!.length, r = [b[0], o, l, b[3], b[4], b[5]]; o += (l + 3) & ~3; return r; });
const head = Buffer.from(JSON.stringify(h)), pad = (4 - (head.length % 4)) % 4, g = Buffer.alloc(4 + head.length + pad + o, 32); g.writeUInt32LE(head.length + pad, 0); head.copy(g, 4); for (const b of h.blocks as Block[]) g.set(data.get(b[0])!, 4 + head.length + pad + b[1]);
if (g.readUInt16LE(0) === 0x8b1f) throw new Error("crowd.bin begins like a gzip file"); writeFileSync(OUT, g); writeFileSync(OUT + ".gz", gzipSync(g, { level: 9 })); console.log(`file ${f.length} -> ${g.length} bytes`);
