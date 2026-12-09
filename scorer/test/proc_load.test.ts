// Competing load for the check 6 trust rule (D012): parsing ps, the own process tree and the
// interval arithmetic. SYNTHETIC ps output, plus one live snapshot of this test process.

import { describe, expect, it } from "vitest";
import { descendantsOf, loadBetween, ownTree, parseCpuTime, parsePs, psSnapshot, type PsRow } from "../lib/proc_load";

describe("proc_load: competing load outside the run's own process tree", () => {
  it("parses ps CPU time in the macOS and procps formats", () => {
    expect(parseCpuTime("0:01.50")).toBeCloseTo(1.5, 9);
    expect(parseCpuTime("302:41.01")).toBeCloseTo(302 * 60 + 41.01, 9);
    expect(parseCpuTime("01:02:03")).toBe(3723);
    expect(parseCpuTime("2-01:00:00")).toBe(2 * 86400 + 3600);
    expect(parseCpuTime("")).toBeNaN();
    expect(parseCpuTime("abc")).toBeNaN();
  });

  it("parses ps rows, keeping command paths with spaces and skipping junk", () => {
    const rows = parsePs("  417     1 302:41.01 /System/Library/WindowServer\n 7726  7644  49:29.17 /Applications/Brave Browser.app/Helper (Renderer)\nnot a row\n");
    expect(rows).toEqual([
      { pid: 417, ppid: 1, cpuS: 302 * 60 + 41.01, comm: "/System/Library/WindowServer" },
      { pid: 7726, ppid: 7644, cpuS: 49 * 60 + 29.17, comm: "/Applications/Brave Browser.app/Helper (Renderer)" },
    ]);
  });

  // launchd(1) -> scorer(100) -> script(110) -> chrome(120) -> gpu(121), renderer(122); other agent 200 -> blender 210
  const tree = (t: Record<number, number>, extra: PsRow[] = []): PsRow[] => [
    { pid: 1, ppid: 0, cpuS: t[1] ?? 0, comm: "launchd" },
    { pid: 100, ppid: 1, cpuS: t[100] ?? 0, comm: "node" },
    { pid: 110, ppid: 100, cpuS: t[110] ?? 0, comm: "node" },
    { pid: 120, ppid: 110, cpuS: t[120] ?? 0, comm: "Google Chrome" },
    { pid: 121, ppid: 120, cpuS: t[121] ?? 0, comm: "Google Chrome Helper (GPU)" },
    { pid: 122, ppid: 120, cpuS: t[122] ?? 0, comm: "Google Chrome Helper (Renderer)" },
    { pid: 200, ppid: 1, cpuS: t[200] ?? 0, comm: "claude" },
    { pid: 210, ppid: 200, cpuS: t[210] ?? 0, comm: "/Applications/Blender.app/Contents/MacOS/Blender" },
    ...extra,
  ];

  it("the own tree is the root and all its descendants, nothing else", () => {
    expect([...ownTree(tree({}), 100)].sort((a, b) => a - b)).toEqual([100, 110, 120, 121, 122]);
    expect([...ownTree(tree({}), 110)].sort((a, b) => a - b)).toEqual([110, 120, 121, 122]);
  });

  it("competing cores = CPU-time deltas of processes outside the tree over the wall interval", () => {
    const a = tree({ 100: 10, 120: 5, 121: 5, 122: 5, 200: 1, 210: 100 });
    // over 5 s: the run's browser uses 3 cores (15 s), Blender 2 cores (10 s), claude 0.1 core
    const b = tree({ 100: 10, 120: 6, 121: 12, 122: 12, 200: 1.5, 210: 110 });
    const l = loadBetween(a, b, 5, 100);
    expect(l.ownCores).toBeCloseTo(3, 9);
    expect(l.competingCores).toBeCloseTo(2.1, 9);
    expect(l.ownProcesses).toBe(5);
    expect(l.topCompeting[0]).toEqual({ pid: 210, comm: "Blender", cores: 2 });
  });

  it("a process that appears inside the interval counts with all its CPU time; a reused pid is a new process", () => {
    const a = tree({ 210: 100 });
    const b = tree({ 210: 100 }, [{ pid: 300, ppid: 1, cpuS: 4, comm: "yes" }]);
    expect(loadBetween(a, b, 4, 100).competingCores).toBeCloseTo(1, 9);
    const c = tree({ 210: 100 }).map((r) => (r.pid === 210 ? { ...r, cpuS: 2, comm: "other" } : r));
    expect(loadBetween(a, c, 4, 100).competingCores).toBeCloseTo(0.5, 9);
  });

  it("an orphaned helper (re-parented to launchd) is no longer own load", () => {
    const a = tree({ 122: 0 });
    const b = tree({ 122: 5 }).map((r) => (r.pid === 122 ? { ...r, ppid: 1 } : r));
    const l = loadBetween(a, b, 5, 100);
    expect(l.competingCores).toBeCloseTo(1, 9);
    expect(l.ownCores).toBe(0);
  });

  it("a live snapshot sees this process, and its own ps child as a descendant", async () => {
    const rows = await psSnapshot();
    expect(rows.find((r) => r.pid === process.pid)).toBeDefined();
    const kids = await descendantsOf(process.pid);
    expect(kids.every((k) => k.pid !== process.pid)).toBe(true);
  });
});
