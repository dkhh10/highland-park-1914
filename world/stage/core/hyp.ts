// Length of (x, z), the same to the last bit as Math.hypot gives it in V8, but in a third of the time and without making an object: the choreography asks for it some hundred thousand times a
// second. x * x + z * z under a root is quicker still, but differs in the last bit now and then, and then some man goes another way a minute later (hyp.test.ts).
export function hyp(x: number, z: number): number { let a = Math.abs(x), b = Math.abs(z); if (a < b) { const c = a; a = b; b = c; } if (!(a > 0)) return a + b; const r = b / a; return Math.sqrt(1 + r * r) * a; }
/** The same of three; V8 adds the squares with their rounding errors kept (Kahan). */
export function hyp3(x: number, y: number, z: number): number {
  const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); let m = a > b ? a : b; if (c > m) m = c; if (!(m > 0)) return a + b + c;
  const p = a / m, q = b / m, r = c / m, s = p * p, t = s + q * q, k = t - s - q * q, u = r * r - k; return Math.sqrt(t + u) * m;
}
