// The build-time packing of the bone textures (ui/build/bones_plugin.ts) must be lossless: the
// page's decoder (world/src/bonesPack.ts) returns exactly the halfs of the source file.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packBones } from "../build/bones_plugin";
import { unpackBones } from "../../world/src/bonesPack";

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
