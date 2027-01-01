// The ways of all men of 1914 before the second at which the story first shows them, over as long a time of the plant as the web of 1913 was drawn: written by tools/stage_ways14.ts (D670).
import ways from "./ways14.json";
/** Length of that time (s), how many men; the second of the plant at which it ends. */
export const { span, men, to } = ways;
/** Pieces [x0, z0, t, x1, z1, one]: m, seconds since the first, and 1 for our man. */
export function ways14(): Float32Array {
  const b = atob(ways.pieces), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const a = new Int16Array(u.buffer), out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 6) { out[i] = a[i] / 100; out[i + 1] = a[i + 1] / 100; out[i + 2] = a[i + 4] / 100; out[i + 3] = a[i + 2] / 100; out[i + 4] = a[i + 3] / 100; out[i + 5] = a[i + 5]; } return out;
}
