// Decoder of the packed bone-matrix textures (ui/build/bones_plugin.ts): inflate, then interleave
// the low and high byte planes, then add each value to the one a row earlier (mod 2^16). Returns
// the same RGBA16F halfs as the raw assets/char/vat/*.bones.bin.

export async function unpackBones(packed: ArrayBuffer): Promise<Uint16Array> {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate"));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.byteLength < 8 || dv.getUint32(0, true) !== 0x5a504248) throw new Error("bones.hpz: bad header");
  const row = dv.getUint32(4, true);
  const n = (buf.byteLength - 8) / 2;
  const lo = buf.subarray(8, 8 + n);
  const hi = buf.subarray(8 + n, 8 + 2 * n);
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const d = lo[i] | (hi[i] << 8);
    out[i] = i >= row ? (d + out[i - row]) & 0xffff : d;
  }
  return out;
}
