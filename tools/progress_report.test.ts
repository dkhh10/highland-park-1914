import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildModel, parseAmount, parseDecisions, render, ROOT } from "./progress_report";

describe("progress report generator", () => {
  const model = buildModel();

  it("parses every QA round with seven checks and an overall score", () => {
    const nums = model.rounds.map((r) => r.round);
    for (let n = 1; n <= 11; n++) expect(nums).toContain(n);
    for (const r of model.rounds) {
      expect(r.checks).toHaveLength(7);
      expect(Number.isFinite(r.overall)).toBe(true);
    }
    // Round 10 is the recorded drop; its check 6 note comes from the scores file.
    const r10 = model.rounds.find((r) => r.round === 10)!;
    expect(r10.checks.find((c) => c.check === 6)!.reason).toMatch(/untrustworthy/);
    expect(model.rounds.find((r) => r.round === 11)!.neutral).not.toBeNull();
  });

  it("parses every timeline entry", () => {
    const lines = readFileSync(join(ROOT, "docs/progress/timeline.jsonl"), "utf8").split("\n").filter((l) => l.trim());
    expect(lines.length).toBeGreaterThanOrEqual(50);
    expect(model.timeline).toHaveLength(lines.length);
    for (const t of model.timeline) {
      expect(t.date).toMatch(/^\d{4}-\d{2}-\d{2}/);
      expect(t.commit).toMatch(/^[0-9a-f]{7}/);
    }
  });

  it("finds a heading for every decision id from D000 on, in all three formats", () => {
    const ids = model.decisions.map((d) => d.num);
    const max = Math.max(...ids);
    expect(max).toBeGreaterThanOrEqual(100);
    for (let n = 0; n <= max; n++) expect(ids).toContain(n);
    const sample = parseDecisions(
      "- **D001 (2026-12-08, lead): First title.**\n## D011 (2026-12-09): Second title\n## D056: Third title (2026-12-12)\n",
    );
    expect(sample.map((d) => [d.id, d.date, d.title])).toEqual([
      ["D001", "2026-12-08", "First title"],
      ["D011", "2026-12-09", "Second title"],
      ["D056", "2026-12-12", "Third title"],
    ]);
  });

  it("reads token amounts as recorded, ranges kept", () => {
    expect(parseAmount("216k, 12 min")).toEqual({ lo: 216e3, hi: 216e3 });
    expect(parseAmount("300-400k (agent's estimate)")).toEqual({ lo: 300e3, hi: 400e3 });
    expect(parseAmount("crowd r08 1.2 to 1.5M")).toEqual({ lo: 1.2e6, hi: 1.5e6 });
    expect(parseAmount("190k + about 143k sub-agent, 23 min")).toEqual({ lo: 333e3, hi: 333e3 });
    expect(parseAmount("Opus, about 260k (352k reported)")).toEqual({ lo: 260e3, hi: 260e3 });
    expect(parseAmount("not recorded")).toBeNull();
    expect(model.costs.some((c) => c.low != null)).toBe(true);
    expect(model.costs.some((c) => c.basis === "missing")).toBe(true);
  });

  it("renders a self-contained page without the owner's name or external requests", async () => {
    const { html } = await render(model, { thumbs: false });
    expect(html).not.toMatch(/Dennis|dkhh10/);
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).not.toMatch(/docs\/reference\/|eval_private\//);
    expect(html).toContain("QA round 11");
  });
});
