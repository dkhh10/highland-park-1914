import { describe, expect, it } from "vitest";
import { castOf, type Wardrobe } from "../cast";
import { CLIPS, type ClipName } from "../clipdata";
import { faceOf } from "../face";

// the shape of the shipped wardrobe: nine ordinary outfits (two for the stout body), one foreman's; nine heads and three stout ones
const dyes = { shirt: [[.5, .5, .5], [.2, .2, .3], [.1, .1, .1]], trousers: [[.06, .05, .05], [.1, .09, .08]], outer: [[.3, .3, .2], [.1, .1, .1]] };
const W: Wardrobe = { outfits: [..."ADCCDBABD"].map((body) => ({ body, dyes })).concat([{ body: "B", foreman: true, dyes } as any]), heads: [..."AAAAAAAAACCC"].map((body) => ({ body, tone: [.45, .28, .2] })) };

describe("who a man is", () => {
  it("never gives men who stand together the same outfit or the same head", () => {
    for (let n = 0; n < 1100; n++) for (const d of [1, 2, 3]) { const a = castOf(n, W), b = castOf(n + d, W); if (a.outfit === b.outfit) throw new Error(`outfit of ${n} and ${n + d}`); if (a.head === b.head) throw new Error(`head of ${n} and ${n + d}`); }
  });
  it("puts the stout heads on the stout body only", () => { for (let n = 0; n < 800; n++) { const c = castOf(n, W); expect(W.heads[c.head].body === "C").toBe(W.outfits[c.outfit].body === "C"); } });
  it("uses all outfits and heads about evenly and few foremen", () => {
    const o = new Array(10).fill(0), h = new Array(12).fill(0), pairs = new Set<string>(); for (let n = 0; n < 600; n++) { const c = castOf(n, W); o[c.outfit]++; h[c.head]++; pairs.add(`${c.outfit}/${c.head}`); }
    expect(o[9]).toBeLessThan(20); expect(Math.min(...o.slice(0, 9))).toBeGreaterThan(45); expect(Math.min(...h)).toBeGreaterThan(30); expect(pairs.size).toBeGreaterThan(50);
  });
  it("deals the cuts by their shares", () => {
    const share = [1.5, 1, .7, 1.7, 2, 1, 1.8, 1, 1.5, 0], w: Wardrobe = { ...W, outfits: W.outfits.map((o, i) => ({ ...o, body: "ADCCDBABDB"[i], share: share[i] })) }, o = new Array(10).fill(0), all = share.reduce((a, b) => a + b);
    for (let n = 0; n < 600; n++) o[castOf(n, w).outfit]++;
    for (let i = 0; i < 9; i++) expect(Math.abs(o[i] / 588 - share[i] / all)).toBeLessThan(0.02);
    for (let n = 0; n < 1100; n++) for (const d of [1, 2, 3]) if (castOf(n, w).outfit === castOf(n + d, w).outfit) throw new Error(`outfit of ${n} and ${n + d}`);
  });
  it("is the same man every time", () => { expect(castOf(217, W)).toEqual(castOf(217, W)); });
});

describe("faces", () => {
  it("keeps every weight in range, blinks now and then, and is pure", () => {
    const a = new Float32Array(12), b = new Float32Array(12);
    for (const n of [0, 7, 211]) { let blinks = 0, was = 0; for (let t = 0; t < 60; t += 1 / 60) { faceOf(n, t, "stand_rest" as ClipName, a); for (let k = 0; k < 8; k++) if (!(a[k] >= -1.3 && a[k] <= 1.3)) throw new Error(`weight ${k} = ${a[k]}`); if (a[0] > .5 && was <= .5) blinks++; was = a[0]; } expect(blinks).toBeGreaterThan(8); expect(blinks).toBeLessThan(45); expect([...faceOf(n, 12.3, "walk", a)]).toEqual([...faceOf(n, 12.3, "walk", b)]); }
  });
  it("knows every clip", () => { for (const c of Object.keys(CLIPS) as ClipName[]) expect(faceOf(3, 1, c, new Float32Array(12)).every(Number.isFinite)).toBe(true); });
});
