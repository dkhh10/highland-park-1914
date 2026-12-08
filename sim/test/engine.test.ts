import { describe, expect, it } from "vitest";
import { newQueue, qPop, qPush } from "../src/engine/queue";
import { nextU32, nextUnit, streamState } from "../src/engine/prng";
import { sample, triangularInv } from "../src/engine/dist";
import { hashValue } from "../src/engine/hash";

describe("event queue", () => {
  it("orders by (time, priority, insertion sequence)", () => {
    const q = newQueue();
    qPush(q, { t: 10, p: 1, type: "a" });
    qPush(q, { t: 5, p: 2, type: "b" });
    qPush(q, { t: 10, p: 0, type: "c" });
    qPush(q, { t: 5, p: 2, type: "d" });
    qPush(q, { t: 10, p: 1, type: "e" });
    const out: string[] = [];
    for (let it = qPop(q); it; it = qPop(q)) out.push(it.type);
    expect(out).toEqual(["b", "d", "c", "a", "e"]);
  });

  it("is stable for many equal keys and sorted for random keys", () => {
    const q = newQueue();
    const rng = streamState(7, "queue-test");
    for (let i = 0; i < 2000; i++) qPush(q, { t: nextU32(rng) % 50, p: nextU32(rng) % 3, type: "x", i });
    let prev = { t: -1, p: -1, q: -1 };
    for (let it = qPop(q); it; it = qPop(q)) {
      const ok = it.t > prev.t || (it.t === prev.t && (it.p > prev.p || (it.p === prev.p && it.q > prev.q)));
      expect(ok).toBe(true);
      prev = it;
    }
  });

  it("rejects non-integer times", () => {
    expect(() => qPush(newQueue(), { t: 1.5, p: 0, type: "x" })).toThrow(/integer/);
  });
});

describe("PRNG", () => {
  it("is deterministic per (seed, stream) and streams are independent", () => {
    const a = streamState(1, "op:st1"), b = streamState(1, "op:st1");
    const xs = Array.from({ length: 5 }, () => nextU32(a));
    expect(Array.from({ length: 5 }, () => nextU32(b))).toEqual(xs);
    // drawing from another stream does not shift this one
    const c = streamState(1, "op:st1"), other = streamState(1, "op:st2");
    nextU32(other);
    nextU32(other);
    expect(Array.from({ length: 5 }, () => nextU32(c))).toEqual(xs);
    expect(streamState(2, "op:st1")).not.toEqual(streamState(1, "op:st1"));
    expect(streamState(1, "op:st2")).not.toEqual(streamState(1, "op:st1"));
  });

  it("golden values (catch any change of algorithm or engine)", () => {
    const s = streamState(1, "golden");
    expect(Array.from({ length: 4 }, () => nextU32(s))).toEqual(GOLDEN);
  });

  it("uniform in [0, 1) with a plausible mean", () => {
    const s = streamState(3, "u");
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const u = nextUnit(s);
      expect(u >= 0 && u < 1).toBe(true);
      sum += u;
    }
    expect(Math.abs(sum / 20000 - 0.5)).toBeLessThan(0.01);
  });
});

describe("distributions", () => {
  it("triangular inverse CDF: ends, mode and symmetric mean", () => {
    expect(triangularInv(0.8, 1, 1.2, 0)).toBeCloseTo(0.8, 12);
    expect(triangularInv(0.8, 1, 1.2, 0.5)).toBeCloseTo(1, 12);
    expect(triangularInv(0.8, 1, 1.2, 1)).toBeCloseTo(1.2, 12);
    expect(triangularInv(1, 1, 1, 0.3)).toBe(1);
    const s = streamState(5, "tri");
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const x = sample({ kind: "triangular", min: 0.8, mode: 1, max: 1.2 }, s);
      expect(x >= 0.8 && x <= 1.2).toBe(true);
      sum += x;
    }
    expect(Math.abs(sum / 20000 - 1)).toBeLessThan(0.005);
  });

  it("constant, uniform and discrete", () => {
    const s = streamState(9, "d");
    expect(sample({ kind: "constant", value: 4 }, s)).toBe(4);
    const u = sample({ kind: "uniform", min: 2, max: 3 }, s);
    expect(u >= 2 && u < 3).toBe(true);
    const counts = [0, 0, 0];
    for (let i = 0; i < 9000; i++) counts[sample({ kind: "discrete", values: [0, 1, 2], weights: [1, 2, 0] }, s)]++;
    expect(counts[2]).toBe(0);
    expect(Math.abs(counts[1] / 9000 - 2 / 3)).toBeLessThan(0.02);
  });
});

describe("hash", () => {
  it("is stable and sensitive", () => {
    expect(hashValue({ a: 1, b: [1, 2] })).toBe(hashValue({ a: 1, b: [1, 2] }));
    expect(hashValue({ a: 1, b: [1, 2] })).not.toBe(hashValue({ a: 1, b: [2, 1] }));
    expect(hashValue({ a: 1 })).toMatch(/^[0-9a-f]{16}$/);
  });
});

// Recorded on Node 26 / V8 at the first commit of the engine. Must hold in every JS engine.
const GOLDEN = [1224732738, 1794253295, 3265829931, 3106000668];
