// Build-time packing of the crowd's bone-matrix textures (assets/char/vat/*.bones.bin, RGBA16F,
// row = frame; world/src/crowd.ts). Lossless: each 16-bit value minus the same value one row (one
// frame) earlier, modulo 2^16; then the low bytes of all values followed by the high bytes; then
// zlib deflate. The page inflates with the browser's DecompressionStream("deflate") and undoes
// the two steps (world/src/bonesPack.ts). Measured on b1: 3.45 MB raw, 2.17 MB deflated as is,
// 1.48 MB packed. The source files and the bytes the shader sees are unchanged.
//
// Only the production build packs: `import x from "...bones.bin?url"` then resolves to a
// "<name>.bones.hpz" asset. The dev server serves the raw file (crowd.ts decodes by suffix).

import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { basename } from "node:path";
import type { Plugin } from "vite";

/** Packs RGBA16 rows of `rowHalfs` 16-bit values (see header). */
export function packBones(raw: Uint8Array, rowHalfs: number): Uint8Array {
  const a = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const n = a.length;
  const lo = new Uint8Array(n);
  const hi = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const d = i >= rowHalfs ? (a[i] - a[i - rowHalfs]) & 0xffff : a[i];
    lo[i] = d & 0xff;
    hi[i] = d >>> 8;
  }
  const planes = new Uint8Array(2 * n + 8);
  const dv = new DataView(planes.buffer);
  dv.setUint32(0, 0x5a504248, true); // "HBPZ" magic
  dv.setUint32(4, rowHalfs, true);
  planes.set(lo, 8);
  planes.set(hi, 8 + n);
  return deflateSync(planes, { level: 9 });
}

/** Row length in 16-bit values for a body, from char.worker.anim.json bodies.<b>.bones.width (x 4 channels). */
function rowHalfsFor(animJson: string, file: string): number {
  const m = /char\.worker\.(b\d+)\.bones\.bin$/.exec(file);
  const cat = JSON.parse(readFileSync(animJson, "utf8")) as { bodies: Record<string, { bones: { width: number } }> };
  const w = m ? cat.bodies[m[1]]?.bones?.width : undefined;
  if (!w) throw new Error(`bones plugin: no bones.width for ${file}`);
  return w * 4;
}

export function bonesPlugin(animJson: string): Plugin {
  let build = false;
  return {
    name: "hp-bones-pack",
    enforce: "pre",
    configResolved(c) {
      build = c.command === "build";
    },
    load(id) {
      if (!build || !/\.bones\.bin\?url$/.test(id)) return null;
      const file = id.replace(/\?url$/, "");
      const packed = packBones(readFileSync(file), rowHalfsFor(animJson, file));
      const ref = this.emitFile({ type: "asset", name: basename(file).replace(/\.bin$/, ".hpz"), source: packed });
      return `export default import.meta.ROLLUP_FILE_URL_${ref};`;
    },
  };
}
