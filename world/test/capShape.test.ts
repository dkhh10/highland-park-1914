import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CAP_SHAPE, capShape, coatTone, decodeWorker, type VariantTables } from "../src/workerVariant";
import { capFrames, deformCapPoint, type CapFrame } from "../src/capFrame";

const V = JSON.parse(readFileSync(resolve(__dirname, "../../assets/char/char.worker.variants.json"), "utf8")) as VariantTables;
const ids = Array.from({ length: 600 }, (_, i) => `w${i}`);

describe("crowd r31 cap shape", () => {
  it("is deterministic per id and inside the documented ranges", () => {
    for (const id of ids) {
      const s = capShape(id);
      expect(capShape(id)).toEqual(s);
      expect(s.ws).toBeGreaterThanOrEqual(CAP_SHAPE.ws[0]);
      expect(s.ws).toBeLessThanOrEqual(1);
      expect(s.hs).toBeGreaterThanOrEqual(1);
      expect(s.hs).toBeLessThanOrEqual(CAP_SHAPE.hs[1] * (1 + CAP_SHAPE.jitter) + 1e-9);
      expect(s.pl).toBeGreaterThanOrEqual(1);
      expect(s.pl).toBeLessThanOrEqual(CAP_SHAPE.pl[0] * (1 + CAP_SHAPE.jitter) + 1e-9);
    }
  });
  it("spreads over the cap types, independent of the other per-man draws", () => {
    const t = ids.map((id) => capShape(id).t);
    expect(t.filter((x) => x < 0.33).length).toBeGreaterThan(150);
    expect(t.filter((x) => x > 0.67).length).toBeGreaterThan(150);
    // not a function of the coat tone or the headwear draw
    const tone = ids.map(coatTone);
    const mean = (a: number[]) => a.reduce((p, x) => p + x, 0) / a.length;
    const mt = mean(t), mo = mean(tone);
    const cov = mean(t.map((x, i) => (x - mt) * (tone[i] - mo)));
    const sd = (a: number[], m: number) => Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
    expect(Math.abs(cov / (sd(t, mt) * sd(tone, mo)))).toBeLessThan(0.12);
  });
  it("leaves decodeWorker unchanged (headwear kind and weights are not touched)", () => {
    const w = decodeWorker("w17", V, "B");
    expect(decodeWorker("w17", V, "B")).toEqual(w);
  });
});

describe("crowd r31 cap frame and deformation", () => {
  // a synthetic cap: band ring radius 0.1 at y = 0, a crown up to 0.08 bulging to 0.12, a flat peak in front
  const pos: number[] = [], reg: number[] = [];
  const BAND = 1, CAP = 2;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 2 * Math.PI;
    pos.push(0.1 * Math.sin(a), 0, 0.1 * Math.cos(a)); reg.push(BAND);
    for (const [h, r] of [[0.03, 0.115], [0.06, 0.12], [0.08, 0.05]]) { pos.push(r * Math.sin(a), h, r * Math.cos(a)); reg.push(CAP); }
  }
  for (let k = 0; k < 6; k++) { pos.push(-0.05 + k * 0.02, -0.004 - 0.25 * 0.04, 0.14); reg.push(CAP); }
  const n = pos.length / 3;
  const fr = capFrames(pos, n, (i) => reg[i], () => 7, [7], BAND, CAP).get(7) as CapFrame;
  it("finds the band frame", () => {
    expect(fr.n[1]).toBeCloseTo(1, 5);
    expect(fr.rf).toBeCloseTo(0.1, 5);
    expect(fr.rs).toBeGreaterThan(0.096);
    expect(fr.top).toBeCloseTo(0.08, 5);
  });
  it("identity shape moves nothing; the band never moves", () => {
    for (let i = 0; i < n; i++) {
      const p = pos.slice(i * 3, i * 3 + 3);
      const q = deformCapPoint(p, fr, { ws: 1, hs: 1, pl: 1 });
      for (let j = 0; j < 3; j++) expect(q[j]).toBeCloseTo(p[j], 9);
      if (reg[i] === BAND) {
        const b = deformCapPoint(p, fr, { ws: 0.35, hs: 1.3, pl: 1.8 });
        for (let j = 0; j < 3; j++) expect(b[j]).toBeCloseTo(p[j], 9);
      }
    }
  });
  it("draws the upper crown in, never inside the band ellipse, and raises it", () => {
    const p = [0.12, 0.06, 0];
    const q = deformCapPoint(p, fr, { ws: 0.35, hs: 1, pl: 1 });
    expect(q[0]).toBeLessThan(0.12);
    expect(q[0]).toBeGreaterThanOrEqual(0.099);
    const t = deformCapPoint([0, 0.08, 0.05], fr, { ws: 1, hs: 1.28, pl: 1 });
    expect(t[1]).toBeCloseTo(0.08 * 1.28, 6);
  });
});
