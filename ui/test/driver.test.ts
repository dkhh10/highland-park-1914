// The UI's sim driver against the real worker host (loopback, Node): its snapshot/replay logic
// must give exactly the state a direct sim run gives with the same commands at the same times.

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createSim, warmupMs, WARMUP_SHIFTS, type Command } from "../../sim/src/index";
import { SimClient } from "../../sim/worker/client";
import { loopbackWorker } from "../../sim/worker/loopback";
import { LOG_RETAIN_MS, SimDriver, type DriverListener } from "../src/simdriver";
import { scenarioInputs } from "../src/data/scenarios";
import { parseSources } from "../build/sources_plugin";
import { ParamIndex } from "../src/data/params";
import { PARAM_TABLES } from "../src/data/scenarios";

const MIN = 60000;
const quiet: DriverListener = { onLoaded() {}, onView() {}, onTime() {}, onKpis() {}, onCommands() {}, onError() {} };

function direct(id: string, until: number, cmds: { atMs: number; command: Command }[]): string {
  const { scenario, params } = scenarioInputs(id);
  const sim = createSim(scenario, params, { seed: 1 });
  for (const c of cmds) {
    sim.step(c.atMs);
    sim.apply(c.command);
  }
  sim.step(until);
  return sim.stateHash();
}

async function driver(id: string): Promise<SimDriver> {
  const d = new SimDriver(new SimClient(loopbackWorker()), quiet);
  await d.load(id, 1);
  return d;
}

describe("SimDriver", () => {
  const cmd: Command = { type: "setWorkers", stationId: "magneto.B.s07", n: 2 };

  it("live run with a command equals a direct run", async () => {
    const d = await driver("magneto_B");
    await d.stepBy(20 * MIN);
    expect((await d.apply(cmd)).ok).toBe(true);
    await d.stepBy(15 * MIN);
    expect((await d.stateHash()).hash).toBe(direct("magneto_B", 35 * MIN, [{ atMs: 20 * MIN, command: cmd }]));
  });

  it("scrub back and forth replays the recorded command identically", async () => {
    const d = await driver("magneto_B");
    await d.stepBy(20 * MIN);
    await d.apply(cmd);
    await d.stepBy(15 * MIN);
    const h35 = (await d.stateHash()).hash;
    await d.scrubTo(17 * MIN + 1234);
    expect(d.now).toBe(17 * MIN + 1234);
    expect((await d.stateHash()).hash).toBe(direct("magneto_B", 17 * MIN + 1234, []));
    await d.scrubTo(35 * MIN);
    expect((await d.stateHash()).hash).toBe(h35);
  });

  it("undo recomputes the run without the command; reset returns to the initial state", async () => {
    const d = await driver("magneto_B");
    const h0 = (await d.stateHash()).hash;
    await d.stepBy(12 * MIN);
    await d.apply(cmd);
    await d.stepBy(8 * MIN);
    await d.rewindWithout(0);
    expect(d.now).toBe(20 * MIN);
    expect((await d.stateHash()).hash).toBe(direct("magneto_B", 20 * MIN, []));
    await d.reset();
    expect(d.now).toBe(0);
    expect((await d.stateHash()).hash).toBe(h0);
  });

  it("a refused command (addSegment) is reported and not recorded", async () => {
    const d = await driver("magneto_A");
    const r = await d.apply({ type: "addSegment", transport: "no.such.line", after: null });
    expect(r.ok).toBe(false);
    expect(d.commands.length).toBe(0);
  });

  it("segments: the driver re-reads layout() on every geometry version and replays the commands exactly", async () => {
    const layouts: number[] = [];
    const segs: string[] = [];
    const d = new SimDriver(new SimClient(loopbackWorker()), {
      ...quiet,
      onGeometry: (l) => layouts.push(l.geometryVersion),
      onSegment: (e) => segs.push(`${e.segment}:${e.status}`),
    });
    await d.load("magneto_B", 1);
    const len0 = d.layout!.transports[0].lengthM!;
    await d.stepBy(10 * MIN);
    const add: Command = { type: "addSegment", transport: "magneto.B.line", after: "magneto.B.s07", length: 3, unit: "ft", stations: [{ id: "magneto.B.new1", ops: ["magneto.B.st07"], from: "magneto.B.s07", workers: 1 }] };
    expect(await d.apply(add)).toEqual({ ok: true });
    // Recorded as sent (no id): the sim generated one, which layout() reports.
    expect((d.commands[0] as { id?: string }).id).toBeUndefined();
    const id = d.layout!.segments.find((s) => s.origin === "added")!.id;
    expect(id).toBe("magneto.B.line.seg1");
    expect(d.layout!.geometryVersion).toBe(1);
    expect(d.layout!.transports[0].lengthM!).toBeCloseTo(len0 + 3 * 0.3048, 6);
    expect(d.layout!.stations.some((s) => s.id === "magneto.B.new1")).toBe(true);
    await d.stepBy(2 * MIN);
    // An original zone with operations is refused without a take-over station: nothing recorded.
    const refused = await d.apply({ type: "removeSegment", id: "magneto.B.s03.seg" });
    expect(refused.ok).toBe(false);
    expect(d.commands.length).toBe(1);
    expect((await d.apply({ type: "removeSegment", id })).ok).toBe(true);
    expect(d.layout!.segments.find((s) => s.id === id)?.status).toBe("closing");
    await d.stepBy(40 * MIN);
    expect(d.layout!.segments.some((s) => s.id === id)).toBe(false);
    expect(d.layout!.transports[0].lengthM!).toBeCloseTo(len0, 6);
    expect(segs).toEqual([`${id}:open`, `${id}:closing`, `${id}:removed`]);
    expect(layouts).toEqual([1, 2, 3]);
    const h = (await d.stateHash()).hash;
    const strip = (c: Command & { atMs?: number }): Command => {
      const { atMs: _a, ...r } = c;
      return r as Command;
    };
    expect(d.commands.map((c) => c.atMs)).toEqual([10 * MIN, 12 * MIN]);
    expect(h).toBe(direct("magneto_B", 52 * MIN, [{ atMs: 10 * MIN, command: strip(d.commands[0]) }, { atMs: 12 * MIN, command: strip(d.commands[1]) }]));
    // Scrub back across the removal and the addition: layout follows the restored state.
    await d.scrubTo(11 * MIN);
    expect(d.layout!.geometryVersion).toBe(1);
    await d.scrubTo(52 * MIN);
    expect((await d.stateHash()).hash).toBe(h);
    expect(d.layout!.geometryVersion).toBe(3);
  }, 60000);
});

describe("SimDriver: warm start (D021)", () => {
  const shift = (id: string) => {
    const { scenario, params } = scenarioInputs(id);
    return createSim(scenario, params, { seed: 1 }).shiftMs;
  };
  // The viewer's sim keeps LOG_RETAIN_MS of KPI history (part of the state hash): the reference
  // run does the same; its model state is the scorer's (same scenario, seed and code).
  const direct = (id: string, until: number, _c: []) => {
    const { scenario, params } = scenarioInputs(id);
    const sim = createSim(scenario, params, { seed: 1, logRetainMs: LOG_RETAIN_MS });
    sim.step(until);
    return sim.stateHash();
  };

  for (const id of ["magneto_A", "magneto_B"]) {
    it(`${id}: opens at the end of the scorer's warm-up with the state of a direct run, and both reset targets work`, async () => {
      const d = new SimDriver(new SimClient(loopbackWorker()), quiet);
      await d.load(id, 1, { start: "warm" });
      const warm = warmupMs(shift(id));
      expect(warm).toBe(WARMUP_SHIFTS * shift(id));
      expect(d.now).toBe(warm);
      expect(d.warmup.mode).toBe("warm");
      expect(d.warmup.originMs).toBe(warm);
      expect(d.scrubMin).toBe(warm);
      const hWarm = (await d.stateHash()).hash;
      expect(hWarm).toBe(direct(id, warm, []));
      // The run goes on from there exactly as a direct run does.
      await d.stepBy(7 * MIN);
      expect((await d.stateHash()).hash).toBe(direct(id, warm + 7 * MIN, []));
      await d.reset();
      expect(d.now).toBe(warm);
      expect((await d.stateHash()).hash).toBe(hWarm);
      // Start of shift (empty line), and back.
      await d.resetTo("cold");
      expect(d.now).toBe(0);
      expect(d.warmup.originMs).toBe(0);
      const fresh = new SimDriver(new SimClient(loopbackWorker()), quiet);
      await fresh.load(id, 1, { start: "cold" });
      expect((await d.stateHash()).hash).toBe((await fresh.stateHash()).hash);
      await d.stepBy(3 * MIN);
      await fresh.stepBy(3 * MIN);
      expect((await d.stateHash()).hash).toBe((await fresh.stateHash()).hash);
      await d.reset();
      expect(d.now).toBe(0);
      await d.resetTo("warm");
      expect(d.now).toBe(warm);
      expect((await d.stateHash()).hash).toBe(hWarm);
    }, 120000);
  }

  it("a URL time before the end of the warm-up opens cold (absolute time keeps its meaning)", async () => {
    const d = new SimDriver(new SimClient(loopbackWorker()), quiet);
    await d.load("magneto_B", 1, { start: "warm", untilMs: 1800 * 1000 });
    expect(d.now).toBe(0);
    expect(d.warmup.mode).toBe("cold");
  });

  it("at the origin of a warm run (load and reset) the rolling KPI window is the warm-up's last window, the long one waits", async () => {
    const got: { report: unknown; window: { windowMs: [number, number]; throughput: { units: number } } | null }[] = [];
    const d = new SimDriver(new SimClient(loopbackWorker()), { ...quiet, onKpis: (report, window) => void got.push({ report, window: window as never }) });
    await d.load("magneto_B", 1, { start: "warm" });
    const warm = warmupMs(shift("magneto_B"));
    const refresh = () => (d as unknown as { refreshKpis(): Promise<void> }).refreshKpis();
    await refresh();
    const atLoad = got.at(-1)!;
    expect(atLoad.report).toBeNull();
    expect(atLoad.window?.windowMs).toEqual([warm - 10 * MIN, warm]);
    expect(atLoad.window!.throughput.units).toBeGreaterThan(0);
    await d.stepBy(30 * 1000);
    await refresh();
    expect(got.at(-1)!.report).not.toBeNull();
    expect(got.at(-1)!.window?.windowMs).toEqual([warm + 30000 - 10 * MIN, warm + 30000]);
    await d.reset();
    await refresh();
    const atReset = got.at(-1)!;
    expect(atReset.report).toBeNull();
    // Same figures as at load: the restored warm snapshot keeps the warm-up's KPI history.
    expect(atReset.window).toEqual(atLoad.window);
  }, 120000);

  it("the cold reset target equals a fresh cold load, warm-up computed on demand", async () => {
    const d = new SimDriver(new SimClient(loopbackWorker()), quiet);
    await d.load("magneto_B", 1);
    expect(d.now).toBe(0);
    await d.resetTo("warm");
    const warm = warmupMs(shift("magneto_B"));
    expect(d.now).toBe(warm);
    expect((await d.stateHash()).hash).toBe(direct("magneto_B", warm, []));
  }, 60000);
});

describe("citations", () => {
  it("every source id cited by the magneto parameters resolves in docs/sources.md", () => {
    const ledger = parseSources(readFileSync("docs/sources.md", "utf8"));
    const idx = new ParamIndex(PARAM_TABLES);
    const ids = new Set<string>();
    for (const p of Object.values(idx.params)) if (p.file.startsWith("magneto") || p.file.startsWith("worker")) ids.add(p.source ?? "(none)");
    for (const o of Object.values(idx.ops)) if (o.file.startsWith("magneto")) for (const f of [o.time, o.workers]) if (f) ids.add(f.source ?? "(none)");
    const missing = [...ids].flatMap((s) => s.split(/[;,]\s*/)).filter((s) => !/^CAL-\d+$/.test(s) && !ledger[s]);
    expect(missing).toEqual([]);
  });
});

describe("SimDriver: scrub sequence of check:ui C5", () => {
  // Regression for the C5 mismatch: driven by tick() at 1000x with fractional frame times, so the
  // end time is an arbitrary millisecond; the driver must return to exactly that state.
  it("scrub back 17 min and forward to the exact end restores the end state", async () => {
    const d = await driver("magneto_B");
    d.speed = 1000;
    d.setRunning(true);
    for (let k = 0; d.now < 31 * MIN; k++) {
      d.tick(0.0166667 + ((k * 7919) % 13) / 1000.37);
      await new Promise((r) => setTimeout(r, 0));
    }
    d.setRunning(false);
    while (!d.idle) {
      d.tick(0);
      await new Promise((r) => setTimeout(r, 1));
    }
    const now = d.now;
    expect(now % 1000).not.toBe(0);
    const hEnd = (await d.stateHash()).hash;
    const tBack = Math.floor((now - 17 * MIN) / 1000) * 1000;
    await d.scrubTo(tBack);
    const hBack = (await d.stateHash()).hash;
    await d.scrubTo(now);
    expect(d.now).toBe(now);
    expect((await d.stateHash()).hash).toBe(hEnd);
    await d.scrubTo(tBack);
    expect((await d.stateHash()).hash).toBe(hBack);
  }, 60000);
});
