// The file of his face from near (D630): whole, long enough for its scene, and inside the picture.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { SCENES } from "../scenes";
it("his face lasts as long as its scene", () => {
  const b = readFileSync(resolve(import.meta.dirname, "../../../../assets/stage/face/caught.bin")), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()) as { fps: number; count: number; rect: number[]; sizes: number[] };
  expect(h.sizes).toHaveLength(h.count); expect(4 + n + h.sizes.reduce((a, s) => a + s, 0)).toBe(b.length);
  expect(h.count / h.fps).toBeGreaterThanOrEqual(SCENES.find((s) => s.id === "caught")!.seconds);
  expect(h.rect[0]).toBeGreaterThan(-8 / 9); expect(h.rect[1] + h.rect[3]).toBeGreaterThanOrEqual(0.5); // he goes down to the lower edge
  let o = 4 + n; for (const s of h.sizes) { expect(b.subarray(o, o + 4).toString()).toBe("RIFF"); o += s; }
});
