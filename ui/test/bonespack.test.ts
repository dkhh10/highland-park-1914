// The build-time packing of the bone textures (ui/build/bones_plugin.ts) must be lossless: the
// page's decoder (world/src/bonesPack.ts) returns exactly the halfs of the source file.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packBones } from "../build/bones_plugin";
import { decodeBonesHalfHere, decodeBonesHere, halfTable, halfToFloat, halfsToFloats, unpackBones } from "../../world/src/bonesPack";

const root = new URL("../../", import.meta.url);
const cat = JSON.parse(readFileSync(new URL("assets/char/char.worker.anim.json", root), "utf8")) as { bodies: Record<string, { bones: { width: number } }> };

describe("bone texture packing", () => {
  for (const b of ["b1", "b3"]) {
    it(`round-trips ${b} bit-exactly and is smaller`, async () => {
      const raw = readFileSync(new URL(`assets/char/vat/char.worker.${b}.bones.bin`, root));
      const packed = packBones(raw, cat.bodies[b].bones.width * 4);
      const out = await unpackBones(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer);
      const src = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      expect(out.length).toBe(src.length);
      expect(Buffer.from(out.buffer).equals(Buffer.from(src.buffer))).toBe(true);
      expect(packed.byteLength).toBeLessThan(raw.byteLength * 0.5);
    }, 60_000); // packs a multi-megabyte texture; the 5 s default times out when Blender bakes load the machine
  }
});

describe("bone texture floats (fe-long-frames: decoded in a worker through a table)", () => {
  it("the table gives halfToFloat's value for every half", () => {
    const all = new Uint16Array(65536).map((_, i) => i);
    const f = halfsToFloats(all);
    for (let i = 0; i < 65536; i++) {
      const want = Math.fround(halfToFloat(i));
      if (Number.isNaN(want)) expect(Number.isNaN(f[i])).toBe(true);
      else expect(f[i]).toBe(want);
    }
  });
  it("decodes a packed file to the floats of its raw halfs (the worker's path, on this thread)", async () => {
    const raw = readFileSync(new URL("assets/char/vat/char.worker.b2.bones.bin", root));
    const packed = packBones(raw, cat.bodies.b2.bones.width * 4);
    const f = await decodeBonesHere(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer, true);
    const src = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    expect(f.length).toBe(src.length);
    for (let i = 0; i < src.length; i += 997) expect(f[i]).toBe(Math.fround(halfToFloat(src[i])));
  }, 60_000);
  it("fe-crowd: the half path returns the file's halfs exactly (the RGBA16F bone texture), and the table reads them", async () => {
    const raw = readFileSync(new URL("assets/char/vat/char.worker.b4.bones.bin", root));
    const packed = packBones(raw, cat.bodies.b4.bones.width * 4);
    const h = await decodeBonesHalfHere(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer, true);
    const src = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    expect(Buffer.from(h.buffer, h.byteOffset, h.byteLength).equals(Buffer.from(src.buffer, src.byteOffset, src.byteLength))).toBe(true);
    const T = halfTable();
    for (let i = 0; i < src.length; i += 991) expect(T[h[i]]).toBe(Math.fround(halfToFloat(src[i])));
  }, 60_000);
});
