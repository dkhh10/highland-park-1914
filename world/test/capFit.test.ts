// Crowd r39 (D233 item 1): the flat caps' fit limits (capFrame.ts capFit, fitShape), synthetic and on the built bodies.
import { describe, expect, it } from "vitest";
import { capFit, capFrames, CAP_OVER_MAX_M, CROWN_CLEAR_M, deformCapPoint, fitShape, PEAK_MAX_M, type CapFrame } from "../src/capFrame";
import { CAP_SHAPE } from "../src/workerVariant";
import { measureCaps } from "../tools/cap_dims";

describe("cap fit limits (synthetic)", () => {
  // band radius 0.09 at y 0; a crown bulging to 0.15 at y 0.04, top 0.09; a head dome to 0.06; a 5 cm peak
  const pos: number[] = [], reg: number[] = [], pc: number[] = [];
  const BAND = 1, CAP = 2, HEAD = 3;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 2 * Math.PI;
    pos.push(0.09 * Math.sin(a), 0, 0.09 * Math.cos(a)); reg.push(BAND); pc.push(7);
    for (const [h, r] of [[0.02, 0.12], [0.04, 0.15], [0.07, 0.1], [0.09, 0.02]]) { pos.push(r * Math.sin(a), h, r * Math.cos(a)); reg.push(CAP); pc.push(7); }
    for (const [h, r] of [[0, 0.085], [0.03, 0.07], [0.06, 0.0]]) { pos.push(r * Math.sin(a), h, r * Math.cos(a)); reg.push(HEAD); pc.push(0); }
  }
  for (let k = 0; k < 6; k++) { pos.push(-0.05 + k * 0.02, -0.004, 0.14); reg.push(CAP); pc.push(7); }
  const n = pos.length / 3;
  const fr = capFrames(pos, n, (i) => reg[i], (i) => pc[i], [7], BAND, CAP, (i) => reg[i] === HEAD).get(7) as CapFrame;

  it("finds the head top, the bulge and the peak, and sets the limits from them", () => {
    const f = capFit(pos, n, (i) => pc[i] === 7, (i) => pc[i] === 7 && reg[i] === CAP, (i) => reg[i] === HEAD, fr);
    expect(f.headTop).toBeCloseTo(0.06, 6);
    expect(f.bulge).toBeCloseTo(0.06, 2);
    expect(f.peak).toBeCloseTo(0.05, 2);
    expect(fr.hsMax).toBeCloseTo((0.06 + CROWN_CLEAR_M) / 0.09, 6);
    expect(fr.wsMax).toBeCloseTo(CAP_OVER_MAX_M / f.bulge, 6);
    expect(fr.plMax).toBeCloseTo(PEAK_MAX_M / f.peak, 6);
  });
  it("clamps the per-man shape on the near meshes, not on the far ones", () => {
    const s = { ws: 1, hs: 1.28, pl: 1.75 };
    const near = fitShape(s, fr);
    expect(near.hs).toBeCloseTo(fr.hsMax!, 9);
    expect(near.ws).toBeCloseTo(fr.wsMax!, 9);
    expect(near.pl).toBeCloseTo(Math.min(1.75, fr.plMax!), 9);
    expect(fitShape(s, fr, CAP_SHAPE.wsFarMin, true)).toEqual({ ...s, ws: 1 });
  });
  it("the crown top lands at the head top plus the clearance, whatever the man's raise", () => {
    for (const hs of [1, 1.1, 1.28]) expect(deformCapPoint([0, 0.09, 0], fr, { ws: 1, hs, pl: 1 })[1]).toBeCloseTo(0.06 + CROWN_CLEAR_M, 6);
  });
  it("a frame without a head keeps the r32 behaviour (no limits)", () => {
    const f0 = capFrames(pos, n, (i) => reg[i], (i) => pc[i], [7], BAND, CAP).get(7) as CapFrame;
    expect(f0.hsMax).toBeUndefined();
    expect(fitShape({ ws: 1, hs: 1.28, pl: 1.75 }, f0)).toEqual({ ws: 1, hs: 1.28, pl: 1.75 });
  });
});

describe("cap fit on the built bodies (cap_dims.ts)", () => {
  it("near flat caps: crown within 2 cm of the head top, peak within PEAK_MAX_M, crown narrower than the cloth lying flat", async () => {
    const lerp = (r: readonly number[], x: number) => r[0] + (r[1] - r[0]) * x;
    const at = (t: number) => ({ ws: lerp(CAP_SHAPE.ws, t), hs: lerp(CAP_SHAPE.hs, t * t), pl: lerp(CAP_SHAPE.pl, t), fx: CAP_SHAPE.slump.fx * (0.4 + 0.6 * t), sx: CAP_SHAPE.slump.sx });
    const res = await measureCaps({ t0: at(0), t05: at(0.5), t1: at(1) });
    let n = 0;
    for (const [mesh, ps] of Object.entries(res)) {
      if (!mesh.endsWith("_lod0")) continue;
      for (const p of ["cap_flat", "cap_flat_low", "cap_flat_back"]) for (const d of Object.values(ps[p] ?? {})) {
        n++;
        expect(d.clear).toBeLessThanOrEqual(CROWN_CLEAR_M * 100 + 0.05);
        expect(d.peak).toBeLessThanOrEqual(PEAK_MAX_M * 100 + 0.05);
        expect(d.crownW).toBeLessThanOrEqual(26.7); // 10.5 in lying flat (capFrame.ts CROWN_CLEAR_M note)
      }
    }
    expect(n).toBe(5 * 3 * 3);
  }, 60_000);
});

describe("cap width floor from the head (crowd r39 GPU phase)", () => {
  it("packs wsMax and wsLo into one float and back", async () => {
    const { capWsPack, capWsUnpack } = await import("../src/capFrame");
    for (const [m, lo] of [[1, 0], [0.42, 0.73], [0.999, 1], [0.2, 0.5]]) {
      const t = Math.fround(capWsPack(m, lo));
      const u = capWsUnpack(t);
      expect(u.wsMax).toBeCloseTo(m, 3);
      expect(u.wsLo).toBeCloseTo(Math.round(lo * 1024) / 1024, 6);
    }
  });
  it("keeps the narrowed crown outside a head that bulges past the band", () => {
    // band radius 0.09; crown bulging to 0.15 at h 0.04; a head reaching 0.125 at h 0.04 (past the band ellipse)
    const pos: number[] = [], reg: number[] = [], pc: number[] = [];
    const BAND = 1, CAP = 2, HEAD = 3;
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * 2 * Math.PI;
      pos.push(0.09 * Math.sin(a), 0, 0.09 * Math.cos(a)); reg.push(BAND); pc.push(7);
      for (const [h, r] of [[0.02, 0.12], [0.04, 0.15], [0.07, 0.1], [0.09, 0.02]]) { pos.push(r * Math.sin(a), h, r * Math.cos(a)); reg.push(CAP); pc.push(7); }
      for (const [h, r] of [[0.04, 0.125], [0.06, 0.0]]) { pos.push(r * Math.sin(a), h, r * Math.cos(a)); reg.push(HEAD); pc.push(0); }
    }
    const n = pos.length / 3;
    const fr = capFrames(pos, n, (i) => reg[i], (i) => pc[i], [7], BAND, CAP, (i) => reg[i] === HEAD).get(7) as CapFrame;
    expect(fr.wsLo).toBeGreaterThan(0);
    const s = fitShape({ hs: 1, ws: 0, pl: 1 }, fr);
    expect(s.ws).toBeGreaterThanOrEqual(fr.wsLo as number);
    // the crown point at h 0.04 stays outside the head point beside it by at least the clearance
    const q = deformCapPoint([0, 0.04, 0.15], fr, { hs: 1, ws: 0, pl: 1 });
    expect(Math.hypot(q[0], q[2])).toBeGreaterThanOrEqual(0.125 + 0.0019);
  });
});
