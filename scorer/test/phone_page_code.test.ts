// The ?perf=1 page's result code (ui/src/phonecode.ts) must be accepted by the scorer's own parser
// and record builder (scorer/lib/phone.ts, scorer v0.5); the parser is imported, not duplicated.
// The test lives under scorer/ because ui/ may not import scorer/ (check 7 leakage scan).
import { describe, expect, it } from "vitest";
import { buildRecord, formatPhoneCode as referenceEncoder, parsePhoneCode } from "../lib/phone";
import { deviceLine, formatPhoneCode } from "../../ui/src/phonecode";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const run = {
  commitShort: "1a2b3c4", dirtyBuild: false, durationS: 60.04, requestedS: 60, frames: 3580, medianFps: 59.94, low1Fps: 41.23, p99Fps: 45.01,
  maxFrameMs: 83.4, longFrames: 0, readyS: 1.23, builtS: 2.91, completeS: 9.84, tier: "low", backend: "webgl2", canvas: "1170x2532",
};

describe("perf-run result code HP6/2", () => {
  const dev = deviceLine(390, 844, 3, UA);
  const code = formatPhoneCode(run, dev);

  it("is accepted by the scorer's parser with the figures the page measured", () => {
    const p = parsePhoneCode(code);
    expect(p.ok, JSON.stringify(p)).toBe(true);
    if (!p.ok) return;
    expect(p.code.commitShort).toBe("1a2b3c4");
    expect(p.code.dirtyBuild).toBe(false);
    expect(p.code.frames).toBe(3580);
    expect(p.code.tier).toBe("low");
    expect(p.code.canvas).toBe("1170x2532");
  });

  it("equals the scorer's reference encoder", () => {
    expect(code).toBe(referenceEncoder(run, dev));
  });

  it("its device CRC covers the device line the page shows (record builder accepts code + line)", () => {
    const r = buildRecord({ rawCode: code, rawDevice: dev, enteredBy: "test", enteredAt: "2026-12-10T00:00:00Z", round: 7, commit: `1a2b3c4${"0".repeat(33)}` });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    expect(dev).toBe(`390x844@3; ${UA}`);
  });

  it("marks a build from a modified tree with +", () => {
    const p = parsePhoneCode(formatPhoneCode({ ...run, dirtyBuild: true }, dev));
    expect(p.ok && p.code.dirtyBuild).toBe(true);
  });
});
