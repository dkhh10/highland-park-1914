// The packed crowd itself: a bone that turns half round between two frames, or cloth that jumps, throws a man's shirt across the screen.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { describe, expect, it } from "vitest";
import { CLIPS } from "../clipdata";

const FILE = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin");
interface Clip { at: number; frames: number }
describe.skipIf(!existsSync(FILE))("crowd.bin", async () => {
  await MeshoptDecoder.ready;
  const u8 = readFileSync(FILE), n = u8.readUInt32LE(0), h = JSON.parse(u8.subarray(4, 4 + n).toString()), dir = new Map<string, any[]>(h.blocks.map((b: any[]) => [b[0], b]));
  const block = (name: string): Uint8Array => { const [, o, len, count, stride, kind] = dir.get(name)!; const out = new Uint8Array(count * stride); (MeshoptDecoder as any).decodeGltfBuffer(out, count, stride, new Uint8Array(u8.subarray(4 + n + o, 4 + n + o + len)), kind); return out; };
  const wide = (name: string, count: number, stride: number): Int16Array => { const out = new Uint8Array(count * stride); for (let c = 0, at = 0; at < stride; c++) { const b = block(`${name}.${c}`), w = dir.get(`${name}.${c}`)![4]; for (let i = 0; i < count; i++) out.set(b.subarray(i * w, (i + 1) * w), i * stride + at); at += w; } return new Int16Array(out.buffer); };

  it("has every clip the men use, on every body", () => {
    for (const b of h.bodies) expect(Object.keys(CLIPS).filter((c) => !b.clips[c])).toEqual([]);
  });
  it("turns no bone by more than a man can between two frames", () => {
    const bad: string[] = [];
    for (const b of h.bodies) {
      const R = wide(b.name + ".rows", b.frames, b.stride), st = b.stride / 2;
      for (const [c, q] of Object.entries<Clip>(b.clips)) for (let f = 0; f < q.frames; f++) for (let j = 0; j < h.bones; j++) {
        const o = (q.at + f) * st + j * 12, p = (q.at + ((f + 1) % q.frames)) * st + j * 12; let dot = 0, a = 0, d = 0;
        for (const e of [0, 1, 2, 4, 5, 6, 8, 9, 10]) { dot += R[o + e] * R[p + e]; a += R[o + e] ** 2; d += R[p + e] ** 2; }
        const turn = (Math.acos(Math.max(-1, Math.min(1, ((3 * dot) / Math.sqrt(a * d) - 1) / 2))) * 180) / Math.PI;
        if (turn > 70) bad.push(`${b.name} ${c} frame ${f} bone ${j}: ${turn.toFixed(0)} degrees`);
      }
    }
    expect(bad.slice(0, 6)).toEqual([]);
  });
  it("lets no cloth jump between two frames", () => {
    const bad: string[] = [];
    for (const p of h.parts) {
      if (!dir.has(p.name + ".w")) continue;
      const w = new Int16Array(block(p.name + ".w").buffer), st = dir.get(p.name + ".w")![4] / 2;
      for (const [c, q] of Object.entries<Clip>(p.clips)) for (let f = 0; f < q.frames; f++) { let d = 0; for (let j = 0; j < st; j++) d = Math.max(d, Math.abs(w[(q.at + f) * st + j] - w[(q.at + ((f + 1) % q.frames)) * st + j]) / 32767); if (d > 0.75) bad.push(`${p.name} ${c} frame ${f}: ${d.toFixed(2)} of the range`); }
    }
    expect(bad.slice(0, 6)).toEqual([]);
  });
});
