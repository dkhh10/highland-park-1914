// The lamplight is reckoned from a grid (lamps.ts); it must be that of the lamps that hang there, each and no other.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { hangs, ROWS } from "../lamps";

it("lights where the lamps of the layout hang and nowhere else", () => {
  const S = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")).sets["1914"], key = (r: number, i: number) => `${r}/${i}`, there = new Set<string>(), said = new Set<string>();
  for (const [set, cord] of [["lamp", 1], ["lamp_high", 0.14]] as const) for (const q of S[set] as number[][]) {
    const r = Math.round((ROWS.x - q[0]) / ROWS.dx), i = Math.round((q[1] - ROWS.y) / ROWS.dy); there.add(key(r, i));
    expect(Math.hypot(ROWS.x - r * ROWS.dx - q[0], ROWS.y + i * ROWS.dy - q[1])).toBeLessThan(0.02);
    expect(Math.abs(q[2] - (cord + 0.152) * q[5] - (r ? ROWS.low : ROWS.high))).toBeLessThan(0.2);
  }
  for (let r = -1; r < 4; r++) for (let i = -2; i < ROWS.n + 2; i++) if (hangs(r, i)) said.add(key(r, i));
  expect([...said].sort()).toEqual([...there].sort());
});
