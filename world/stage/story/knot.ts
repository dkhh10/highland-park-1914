// The way of our man through the whole of his shift of 1914, for the line that is scored into the floor at the end of his day (D641): written by tools/stage_stream.ts, a step for every
// time he had gone six centimetres or more. Where he walks in the simulation, every car of the shift, nothing left out.
import way from "./way14.json";

/** Pieces [x0, z0, t0, x1, z1, t1]: m, and seconds of the plant; t0 is when he left. */
export function knot(): Float32Array {
  const b = atob(way.steps), n = b.length / 3, out = new Float32Array(n * 6), near = (v: number): number => (v > 127 ? v - 256 : v); let [t, x, z] = way.from, k = 0;
  for (let i = 0; i < n; i++) { const dt = b.charCodeAt(i * 3), dx = near(b.charCodeAt(i * 3 + 1)), dz = near(b.charCodeAt(i * 3 + 2)), t1 = t + dt, x1 = x + dx, z1 = z + dz; if (dx || dz) out.set([x / 100, z / 100, t1 / 4, x1 / 100, z1 / 100, t1 / 4], 6 * k++); t = t1; x = x1; z = z1; }
  return out.subarray(0, 6 * k);
}
/** Only from this second of the plant on. */
export function wayFrom(plant: number): Float32Array { const w = knot(); let i = 0; while (i < w.length && w[i + 2] < plant) i += 6; return w.subarray(i); }
