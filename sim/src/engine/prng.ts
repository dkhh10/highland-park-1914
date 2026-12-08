// Deterministic PRNG: sfc32 (32-bit integer state), one named stream per random purpose.
// Stream seed = hash(seed, streamName), so adding a consumer never shifts the others.
// Only integer ops, Math.imul and division by 2^32 are used: bit-identical on every JS engine.

export type RngState = [number, number, number, number];

/** FNV-1a 32-bit over the UTF-16 code units of a string. */
export function fnv1a(str: string, basis = 0x811c9dc5): number {
  let h = basis >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** splitmix32 step, used to expand one 32-bit value into the sfc32 state. */
function splitmix32(x: number): number {
  x = (x + 0x9e3779b9) >>> 0;
  let z = x;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  return (z ^ (z >>> 16)) >>> 0;
}

export function streamState(seed: number, name: string): RngState {
  if (!Number.isInteger(seed)) throw new Error(`seed must be an integer, got ${seed}`);
  let x = fnv1a(name, fnv1a(String(seed >>> 0)));
  const st: number[] = [];
  for (let i = 0; i < 4; i++) {
    x = splitmix32(x + i);
    st.push(x);
  }
  const s = st as RngState;
  // Warm up so that similar names decorrelate.
  for (let i = 0; i < 12; i++) nextU32(s);
  return s;
}

/** sfc32: returns an unsigned 32-bit integer and advances the state in place. */
export function nextU32(s: RngState): number {
  const a = s[0], b = s[1], c = s[2], d = s[3];
  const t = (((a + b) >>> 0) + d) >>> 0;
  s[3] = (d + 1) >>> 0;
  s[0] = (b ^ (b >>> 9)) >>> 0;
  s[1] = (c + (c << 3)) >>> 0;
  const cr = ((c << 21) | (c >>> 11)) >>> 0;
  s[2] = (cr + t) >>> 0;
  return t;
}

/** Uniform double in [0, 1). */
export function nextUnit(s: RngState): number {
  return nextU32(s) / 4294967296;
}
