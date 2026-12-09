// Worker host and typed client (sim_api.md section 8), in Node through the loopback port
// (async, structured-clone, same host code as the browser worker). Browser parity itself is
// tested by the scorer in a real browser (scorer/lib/browser_parity.ts).

import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createSim, type SimEvent } from "../src/index";
import { SimClient, SimWorkerError } from "../worker/client";
import { loopbackWorker } from "../worker/loopback";
import { SimHost } from "../worker/host";
import type { Outgoing } from "../worker/protocol";
import { fixtureFiles } from "./helpers";

function client() {
  return new SimClient(loopbackWorker());
}

describe("worker protocol through the loopback port", () => {
  it("load, step, apply, kpis, stateHash agree with a direct sim run", async () => {
    const f = fixtureFiles("synthetic_chain_follow");
    const direct = createSim(f.scenario, f.tables, { seed: 11 });
    const c = client();
    const loaded = await c.load(f.scenario, f.tables, 11);
    expect(loaded.protocol).toBe("simworker/0.1");
    expect(loaded.scenario).toBe("synthetic_chain_follow");
    expect(loaded.shiftMs).toBe(direct.shiftMs);
    expect(loaded.hash).toBe(direct.stateHash());
    expect(loaded.layout).toEqual(direct.layout());
    for (const t of [1000, 3_600_000, 4 * 3_600_000]) {
      direct.step(t);
      expect((await c.step(t)).now).toBe(t);
      expect((await c.stateHash()).hash).toBe(direct.stateHash());
    }
    const cmd = { type: "setOpTimeFactor" as const, opId: "synthetic.op2", factor: 1.4 };
    direct.apply(cmd);
    await c.apply(cmd);
    direct.step(2 * direct.shiftMs);
    await c.step(2 * direct.shiftMs);
    const win = { fromMs: direct.shiftMs, toMs: 2 * direct.shiftMs };
    expect(await c.kpis(win)).toEqual(direct.kpis(win));
    expect((await c.stateHash()).hash).toBe(direct.stateHash());
    expect(await c.view()).toEqual(direct.view());
    c.terminate();
  });

  it("streams every event in order, before the reply; the stream does not change the state", async () => {
    const f = fixtureFiles("synthetic_slide");
    const direct = createSim(f.scenario, f.tables, { seed: 4 });
    const want: SimEvent[] = [];
    direct.on((e) => want.push(e));
    direct.step(3_600_000);
    const c = client();
    const got: SimEvent[] = [];
    c.onEvents((evs) => got.push(...evs));
    await c.load(f.scenario, f.tables, 4, { events: { enabled: true, batchSize: 97 } });
    const r = await c.step(3_600_000);
    expect(got.length).toBe(want.length); // all delivered before the reply resolved
    expect(got).toEqual(want);
    expect(got.every((e, i) => i === 0 || e.seq > got[i - 1].seq)).toBe(true);
    expect(r.now).toBe(3_600_000);
    expect((await c.stateHash()).hash).toBe(direct.stateHash());
    c.terminate();
  });

  it("filters event types and can switch the stream off", async () => {
    const f = fixtureFiles("synthetic_chain_stop");
    const c = client();
    const got: SimEvent[] = [];
    c.onEvents((evs) => got.push(...evs));
    await c.load(f.scenario, f.tables, 1, { events: { enabled: true, types: ["unit.completed"] } });
    await c.step(3_600_000);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((e) => e.type === "unit.completed")).toBe(true);
    const n = got.length;
    await c.setEvents({ enabled: false });
    await c.step(2 * 3_600_000);
    expect(got.length).toBe(n);
    c.terminate();
  });

  it("snapshot and restore across the port are exact", async () => {
    const f = fixtureFiles("synthetic_chain_passon");
    const c = client();
    await c.load(f.scenario, f.tables, 5);
    await c.step(2_000_000);
    const snap = await c.snapshot();
    await c.step(9_000_000);
    const end = (await c.stateHash()).hash;
    const r = await c.restore(snap);
    expect(r.now).toBe(2_000_000);
    await c.step(9_000_000);
    expect((await c.stateHash()).hash).toBe(end);
    c.terminate();
  });

  it("step with view returns the entity view at the new time", async () => {
    const f = fixtureFiles("synthetic_bench");
    const direct = createSim(f.scenario, f.tables, { seed: 2 });
    direct.step(1_234_567);
    const c = client();
    await c.load(f.scenario, f.tables, 2);
    const r = await c.step(1_234_567, { view: true });
    expect(r.view).toEqual(direct.view());
    c.terminate();
  });

  it("errors are replies, not crashes, and name the operation", async () => {
    const f = fixtureFiles("synthetic_bench");
    const c = client();
    await expect(c.step(10)).rejects.toThrow(/no scenario loaded/);
    await c.load(f.scenario, f.tables, 1);
    await c.step(5000);
    const e = await c.step(10).catch((x) => x);
    expect(e).toBeInstanceOf(SimWorkerError);
    expect(e.op).toBe("step");
    expect(e.message).toMatch(/cannot go back in time/);
    await expect(c.apply({ type: "setWorkers", stationId: "nope", n: 1 })).rejects.toThrow(/unknown station/);
    const bad = { ...f.scenario, schema: "scenario/9" };
    await expect(c.load(bad, f.tables, 1)).rejects.toThrow(/schema/);
    c.terminate();
  });

  it("host: batching depends only on counts and request boundaries", () => {
    const f = fixtureFiles("synthetic_slide");
    const out: Outgoing[] = [];
    const h = new SimHost((m) => out.push(m));
    h.handle({ id: 1, op: "load", scenario: f.scenario, params: f.tables, seed: 3, events: { enabled: true, batchSize: 50 } });
    h.handle({ id: 2, op: "step", untilMs: 600_000 });
    const batches = out.filter((m) => m.kind === "events") as { events: SimEvent[] }[];
    expect(batches.slice(0, -1).every((b) => b.events.length === 50)).toBe(true);
    expect(out[out.length - 1]).toMatchObject({ kind: "reply", id: 2, ok: true });
  });
});

describe("sim/worker lint", () => {
  const dir = join(__dirname, "..", "worker");
  for (const n of readdirSync(dir).filter((x) => x.endsWith(".ts"))) {
    it(n, () => {
      const c = readFileSync(join(dir, n), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
      expect(/\bMath\.random\b|\bDate\b|\bperformance\b/.test(c)).toBe(false);
      expect(/from\s+["']node:/.test(c)).toBe(false);
    });
  }
});
