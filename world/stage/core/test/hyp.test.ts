import { expect, it } from "vitest";
import { hyp, hyp3 } from "../hyp";

it("is Math.hypot to the last bit, for all lengths the hall knows", () => {
  let s = 1; const r = (): number => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; s ^= s >>> 13; return (s >>> 0) / 4294967296 - 0.5; };
  let two = 0, three = 0; for (let i = 0; i < 1_000_000; i++) { const e = 10 ** ((i % 12) - 8), x = r() * e, y = r() * (i % 3 ? e : 1), z = r() * e; if (hyp(x, y) !== Math.hypot(x, y)) two++; if (hyp3(x, y, z) !== Math.hypot(x, y, z)) three++; }
  expect([two, three]).toEqual([0, 0]);
  for (const [a, b] of [[0, 0], [-0, 0], [3, 4], [0, -2], [-5, 0], [1e-320, 1e-320], [NaN, 1], [1, NaN]]) expect(hyp(a, b)).toBe(Math.hypot(a, b));
  expect(hyp3(0, 0, 0)).toBe(0); expect(hyp3(0, 0, -2)).toBe(2);
});
