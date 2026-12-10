// Scorer v0.5, phone result path for check 6 (QA round 06 N6, N9.1): code parsing, checksum,
// stale builds and the pass logic. The figures are owner-reported; these tests cover what the
// scorer can verify (form, checksum, device CRC, consistency, build commit), not the phone.

import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { crc32 } from "node:zlib";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildRecord, buildRelation, consistencyProblems, crc32Hex, evaluatePhoneRecords, formatPhoneCode, parseDevice, parsePhoneCode, phoneBudgets,
  qualifiesForLoads, recheckRecord, type BuildRelation, type PhoneRecordEval,
} from "../lib/phone";
import { scorePerfResult } from "../checks/check6_perf";

const REPO = join(__dirname, "..", "..");
const IPHONE = "390x844@3; Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
const CHROME_IOS = "390x844@3; Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1";
const git = (...a: string[]) => execFileSync("git", a, { cwd: REPO, encoding: "utf8" }).trim();
const HEAD = git("rev-parse", "HEAD");

const base = {
  commitShort: HEAD.slice(0, 7), dirtyBuild: false, durationS: 60.0, requestedS: 60, frames: 2400, medianFps: 41.3, low1Fps: 24.6, p99Fps: 27.0,
  maxFrameMs: 58, longFrames: 0, readyS: 1.4, builtS: 3.2, completeS: 11.8 as number | null, tier: "low", backend: "webgl2", canvas: "1170x2532",
};
const code = (o: Partial<typeof base> = {}, dev = IPHONE) => formatPhoneCode({ ...base, ...o }, dev);

describe("phone code: CRC-32 and parsing", () => {
  it("CRC-32 is the IEEE/zlib checksum (check value 123456789 -> CBF43926)", () => {
    expect(crc32Hex("123456789")).toBe("CBF43926");
    for (const s of ["", "HP6/2|c abc", "ünïcødé | 1170x2532"]) expect(crc32Hex(s)).toBe((crc32(Buffer.from(s, "utf8")) >>> 0).toString(16).toUpperCase().padStart(8, "0"));
  });

  it("parses a code the reference encoder made, tolerant of spacing and case", () => {
    const c = code();
    const p = parsePhoneCode(c);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.code).toMatchObject({ commitShort: HEAD.slice(0, 7), durationS: 60, requestedS: 60, frames: 2400, medianFps: 41.3, low1Fps: 24.6, tier: "low", backend: "webgl2", canvas: "1170x2532", completeS: 11.8 });
    expect(parsePhoneCode(c.replace(/ \| /g, "|").replace("max 58ms", "max 58 ms").toLowerCase()).ok).toBe(true);
  });

  it("a misread digit fails the checksum", () => {
    const c = code();
    const bad = c.replace("med 41.3", "med 47.3");
    const p = parsePhoneCode(bad);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.problems[0]).toMatch(/checksum k .* does not match/);
    expect(parsePhoneCode(c.replace(`c ${base.commitShort}`, `c ${base.commitShort.slice(0, 6)}0`)).ok).toBe(base.commitShort.endsWith("0"));
  });

  it("refuses a version-1 code (no commit, no checksum) and says what the page must add", () => {
    const p = parsePhoneCode("HP6 | med 59.9 | low1 41.2 | p99 45.0 | max 83ms | long 0 | n 3580 | ready 1.2s | built 2.9s | complete 9.8s | low/webgl2 | 1170x2532");
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.problems[0]).toMatch(/version-1 code.*HP6\/2/);
  });

  it("refuses wrong field counts and malformed fields", () => {
    expect(parsePhoneCode(code().split(" | ").slice(0, -2).join(" | ")).ok).toBe(false);
    const p = parsePhoneCode(code().replace("n 2400", "n many"));
    expect(p.ok).toBe(false);
  });

  it("refuses figures that cannot come from one run, even with a valid checksum", () => {
    expect(consistencyProblems({ ...parsed(), low1Fps: 50, p99Fps: 45 }).join()).toMatch(/1 % low .* exceeds the 99th/);
    expect(consistencyProblems({ ...parsed(), p99Fps: 50, medianFps: 41.3 }).join()).toMatch(/exceeds the median/);
    expect(consistencyProblems({ ...parsed(), longFrames: 3, maxFrameMs: 58 }).join()).toMatch(/over 100 ms but the longest/);
    expect(consistencyProblems({ ...parsed(), frames: 300 }).join()).toMatch(/mean rate .* below the 1 % low/);
    expect(consistencyProblems({ ...parsed(), completeS: 2.0 }).join()).toMatch(/precedes ready\/built/);
    const p = parsePhoneCode(code({ frames: 300 }));
    expect(p.ok).toBe(false);
  });
});

function parsed() {
  const p = parsePhoneCode(code());
  if (!p.ok) throw new Error(p.problems.join());
  return p.code;
}

describe("phone record", () => {
  it("device text must match the code's device CRC; the browser is identified from the user agent", () => {
    const ok = buildRecord({ rawCode: code(), rawDevice: `Device: ${IPHONE}`, enteredBy: "owner", enteredAt: "2026-12-10T10:00:00Z", round: 7, commit: HEAD });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.record.device).toMatchObject({ iPhone: true, safari: true, safariVersion: "26.1", screen: "390x844@3" });
      expect(ok.record.tourComplete).toBe(true);
    }
    const wrong = buildRecord({ rawCode: code(), rawDevice: IPHONE.replace("390x844", "393x852"), enteredBy: "owner", enteredAt: "x", round: 7, commit: HEAD });
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.problems.join()).toMatch(/device text does not match/);
    expect(parseDevice(CHROME_IOS)).toMatchObject({ iPhone: true, safari: false });
    expect(buildRecord({ rawCode: code(), rawDevice: IPHONE, enteredBy: " ", enteredAt: "x", round: 7, commit: HEAD }).ok).toBe(false);
  });

  it("a stored record edited after entry is invalid; the rebuilt record is what counts", () => {
    const b = buildRecord({ rawCode: code(), rawDevice: IPHONE, enteredBy: "owner", enteredAt: "t", round: 7, commit: HEAD });
    if (!b.ok) throw new Error();
    expect(recheckRecord(JSON.parse(JSON.stringify(b.record))).problems).toEqual([]);
    const edited = { ...JSON.parse(JSON.stringify(b.record)), medianFps: 45 };
    expect(recheckRecord(edited).problems.join()).toMatch(/stored fields differ.*medianFps/);
  });

  it("qualifies for 'loads' only as iPhone Safari, reduced tier, completed load and a full tour of >= 60 s", () => {
    const rec = (o: Partial<typeof base>, dev = IPHONE) => {
      const b = buildRecord({ rawCode: code(o, dev), rawDevice: dev, enteredBy: "owner", enteredAt: "t", round: 7, commit: HEAD });
      if (!b.ok) throw new Error(b.problems.join());
      return b.record;
    };
    expect(qualifiesForLoads(rec({})).loads).toBe(true);
    expect(qualifiesForLoads(rec({ tier: "high" })).why).toMatch(/not a reduced tier/);
    expect(qualifiesForLoads(rec({ completeS: null })).why).toMatch(/never reached/);
    expect(qualifiesForLoads(rec({ requestedS: 30, durationS: 30, frames: 1200 })).why).toMatch(/requested tour 30 s < 60 s/);
    expect(qualifiesForLoads(rec({ durationS: 40, frames: 1600 })).why).toMatch(/tour not complete/);
    expect(qualifiesForLoads(rec({}, CHROME_IOS)).why).toMatch(/not Safari/);
  });
});

describe("phone records against the scored build", () => {
  it("same commit is current; an ancestor with only docs/renders changes is build-identical; build changes or a non-ancestor are stale", () => {
    // 996700c -> ef33ac8 (QA round 06) changed docs/ and renders/ only; beb55af -> 996700c changed world/cameras/.
    const full = (c: string) => git("rev-parse", c);
    expect(buildRelation(REPO, full("ef33ac8"), full("ef33ac8")).status).toBe("current");
    expect(buildRelation(REPO, full("996700c"), full("ef33ac8")).status).toBe("build-identical");
    const st = buildRelation(REPO, full("beb55af"), full("996700c"));
    expect(st.status).toBe("stale");
    expect(st.detail).toMatch(/world\/cameras\/R001.json/);
    expect(buildRelation(REPO, full("ef33ac8"), full("996700c")).status).toBe("stale");
  });

  function rootWith(records: { name: string; o?: Partial<typeof base>; dev?: string; edit?: (r: Record<string, unknown>) => void }[]): string {
    const root = mkdtempSync(join(tmpdir(), "hp-phone-"));
    mkdirSync(join(root, "docs", "qa", "phone"), { recursive: true });
    for (const r of records) {
      const b = buildRecord({ rawCode: code(r.o ?? {}, r.dev ?? IPHONE), rawDevice: r.dev ?? IPHONE, enteredBy: "owner", enteredAt: "t", round: 7, commit: HEAD });
      if (!b.ok) throw new Error(b.problems.join());
      const j = JSON.parse(JSON.stringify(b.record));
      r.edit?.(j);
      writeFileSync(join(root, "docs", "qa", "phone", r.name), JSON.stringify(j));
    }
    return root;
  }
  const rel = (s: BuildRelation["status"]) => () => ({ status: s, detail: s });

  it("pass logic: loads and fps met for a current record; a stale record is not counted", () => {
    const root = rootWith([{ name: "round-07.phone.json" }]);
    const cur = evaluatePhoneRecords(root, HEAD, rel("current"));
    expect(cur.loads.met).toBe(true);
    expect(cur.fps.met).toBe(true);
    expect(cur.fps.detail).toMatch(/FLAG: 1 % low 24.6 fps is below 30/);
    expect(cur.loads.detail).toMatch(/OWNER-REPORTED, not machine-verified/);
    const stale = evaluatePhoneRecords(root, HEAD, rel("stale"));
    expect(stale.loads).toMatchObject({ met: false, measured: false });
    expect(stale.loads.detail).toMatch(/no record counts.*stale/);
    expect(evaluatePhoneRecords(root, HEAD, rel("build-identical")).loads.met).toBe(true);
  });

  it("fps is judged on the lowest median of the qualifying records (no best of N); a dirty build never counts", () => {
    const root = rootWith([{ name: "round-07.phone.json" }, { name: "round-07-2.phone.json", o: { medianFps: 28.4, p99Fps: 22.0, low1Fps: 19.5, frames: 1700, maxFrameMs: 70 } }, { name: "round-07-3.phone.json", o: { dirtyBuild: true, medianFps: 59.9, p99Fps: 55, low1Fps: 50, frames: 3590, maxFrameMs: 21 } }]);
    const e = evaluatePhoneRecords(root, HEAD, rel("current"));
    expect(e.loads.met).toBe(true);
    expect(e.fps.met).toBe(false);
    expect(e.fps.value).toBe("28.4 fps median");
    expect(e.records.find((x) => x.file.endsWith("-3.phone.json"))?.counted).toBe(false);
  });

  it("an edited record is invalid and listed; check 6 budgets carry the evaluation", () => {
    const root = rootWith([{ name: "round-07.phone.json", edit: (j) => (j.medianFps = 60) }]);
    const e = evaluatePhoneRecords(root, HEAD, rel("current"));
    expect(e.records[0].valid).toBe(false);
    expect(e.loads.met).toBe(false);
    const ok = evaluatePhoneRecords(rootWith([{ name: "round-07.phone.json" }]), HEAD, rel("current"));
    const s = scorePerfResult({ runs: [], viewport: "2560x1440 @1x", load: [] }, ok);
    expect(s.budgets.find((b) => b.id === "phone.loads")).toMatchObject({ met: true, measured: true });
    expect(s.budgets.find((b) => b.id === "phone.fps")).toMatchObject({ met: true });
    expect(s.pass).toBe(false); // desktop not measured in this stub
    const none = scorePerfResult({ runs: [], viewport: "2560x1440 @1x", load: [] });
    expect(none.budgets.find((b) => b.id === "phone.loads")).toMatchObject({ met: false, measured: false, value: "not measured" });
  });

  it("phone.fps is never met without phone.loads", () => {
    const evals: PhoneRecordEval[] = [];
    const p = phoneBudgets(evals);
    expect(p.loads.met).toBe(false);
    expect(p.fps.met).toBe(false);
    expect(p.loads.detail).toMatch(/no phone record/);
  });
});
