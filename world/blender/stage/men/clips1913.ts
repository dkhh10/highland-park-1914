// Gives 1913 the old way of lifting and carrying a wheel back, by the spokes (D487): bones and folds are taken as they are from the crowd file of an earlier commit. `wheel_carry`, which only 1913 uses, goes back
// into its place; the two lifts, which 1914 needs too, are added as wheel_lift_r13 and wheel_lift_l13. Nothing else in the file changes. After a new build of the whole file (pack.ts) this has to be run again.
//   git show da4aa617:assets/stage/men/crowd.bin > build/men/crowd_da4aa617.bin; npx tsx world/blender/stage/men/clips1913.ts build/men/crowd_da4aa617.bin
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { MeshoptDecoder as D, MeshoptEncoder as E } from "meshoptimizer";
type Block = [string, number, number, number, number, string]; interface Clip { at: number; frames: number; fps: number }
const OUT = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin"), ADD = { wheel_lift_r: "wheel_lift_r13", wheel_lift_l: "wheel_lift_l13" } as Record<string, string>, BACK = ["wheel_carry"];
await D.ready; await E.ready;
const open = (path: string) => { const f = readFileSync(path), n = f.readUInt32LE(0), h = JSON.parse(f.subarray(4, 4 + n).toString()); return { h, size: f.length, data: new Map<string, Uint8Array>(h.blocks.map((b: Block) => [b[0], f.subarray(4 + n + b[1], 4 + n + b[1] + b[2])])), dir: new Map<string, Block>(h.blocks.map((b: Block) => [b[0], b])) }; };
const now = open(OUT), was = open(resolve(process.argv[2])), plain = (s: typeof now, name: string): Uint8Array => { const [, , , count, w, kind] = s.dir.get(name)!, o = new Uint8Array(count * w); (D as any).decodeGltfBuffer(o, count, w, s.data.get(name)!, kind); return o; };
/** One block with a record per picture: the pictures of BACK overwritten, those of ADD put behind the last one. */
function change(name: string, clips: Record<string, Clip>, old: Record<string, Clip>): void {
  const b = now.dir.get(name)!, w = b[4], a = plain(now, name), o = plain(was, name); if (was.dir.get(name)![4] !== w) throw new Error(`${name}: other width`);
  for (const c of BACK) { if (clips[c].frames !== old[c].frames) throw new Error(`${c}: other length`); a.set(o.subarray(old[c].at * w, (old[c].at + old[c].frames) * w), clips[c].at * w); }
  const all = Buffer.concat([a, ...Object.keys(ADD).map((c) => o.subarray(old[c].at * w, (old[c].at + old[c].frames) * w))]); b[3] = all.length / w; now.data.set(name, E.encodeVertexBuffer(new Uint8Array(all), b[3], w));
}
/** The list of clips with the new ones at its end. */
const listed = (clips: Record<string, Clip>, old: Record<string, Clip>, end: number): number => { for (const [c, name] of Object.entries(ADD)) { clips[name] = { ...old[c], at: end }; end += old[c].frames; } return end; };
for (const b of now.h.bodies) {
  const o = was.h.bodies.find((q: any) => q.name === b.name); if (b.clips.wheel_lift_r13) throw new Error("has them already"); if (o.rowR !== b.rowR || o.stride !== b.stride) throw new Error(`body ${b.name}: other scale`);
  for (const q of now.h.blocks as Block[]) if (q[0].startsWith(b.name + ".rows.")) change(q[0], b.clips, o.clips); b.frames = listed(b.clips, o.clips, b.frames);
}
for (const p of now.h.parts) {
  const q = was.h.parts.find((e: any) => e.name === p.name), end = Object.values<Clip>(p.clips ?? {}).reduce((a, c) => Math.max(a, c.at + c.frames), 0); if (!end) continue; if (JSON.stringify(q.basis) !== JSON.stringify(p.basis)) throw new Error(`${p.name}: other folds`);
  if (now.dir.has(p.name + ".w")) { if (now.dir.get(p.name + ".w")![3] !== end) throw new Error(`${p.name}: pictures beyond its clips`); change(p.name + ".w", p.clips, q.clips); } listed(p.clips, q.clips, end);
}
let o = 0; now.h.blocks = now.h.blocks.map((b: Block) => { const l = now.data.get(b[0])!.length, r = [b[0], o, l, b[3], b[4], b[5]]; o += (l + 3) & ~3; return r; });
const head = Buffer.from(JSON.stringify(now.h)), pad = (4 - (head.length % 4)) % 4, g = Buffer.alloc(4 + head.length + pad + o, 32); g.writeUInt32LE(head.length + pad, 0); head.copy(g, 4); for (const b of now.h.blocks as Block[]) g.set(now.data.get(b[0])!, 4 + head.length + pad + b[1]);
if (g.readUInt16LE(0) === 0x8b1f) throw new Error("crowd.bin begins like a gzip file"); writeFileSync(OUT, g); writeFileSync(OUT + ".gz", gzipSync(g, { level: 9 })); console.log(`file ${now.size} -> ${g.length} bytes`);
