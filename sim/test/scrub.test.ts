// Scrub determinism (frontend report, 2026-12-09): "scrubbing forward to the end gives a
// different state hash than the first pass". This replays exactly the sequence of the UI's sim
// driver (ui_state.md section 4): a first pass that steps to irregular, wall-clock-like targets
// but always stops at every 5-simulated-minute boundary (snapshot there, BEFORE any command at
// that time) and at every recorded command time; view() and kpis() polled in between; then a
// scrub back (restore the nearest earlier snapshot, step to the scrub time re-applying the
// recorded commands), then a scrub forward to the furthest time. The hash at the end must equal
// the first pass. Run directly in Node and through the worker host over the loopback port
// (structured clone, the same host code as the browser worker).

import { describe, expect, it } from "vitest";
import { createSim, type Command, type ParamTable, type Snapshot } from "../src/index";
import { SimClient } from "../worker/client";
import { loopbackWorker } from "../worker/loopback";
import { loadScenarioFiles, PARAM_DIR, SCENARIO_DIR } from "../node/files";

const MIN = 60_000;
const EVERY = 5 * MIN;

interface Port {
  step(t: number): Promise<void>;
  apply(c: Command): Promise<void>;
  snapshot(): Promise<Snapshot>;
  restore(s: Snapshot): Promise<void>;
  hash(): Promise<string>;
  poll(now: number): Promise<void>; // view() and kpis() as the UI polls them
}

function direct(scenario: unknown, params: ParamTable[], seed: number): Port {
  const sim = createSim(scenario, params, { seed });
  return {
    step: async (t) => sim.step(t),
    apply: async (c) => sim.apply(c),
    snapshot: async () => sim.snapshot(),
    restore: async (s) => sim.restore(s),
    hash: async () => sim.stateHash(),
    poll: async (now) => {
      sim.view();
      if (now > 0) {
        sim.kpis();
        sim.kpis({ fromMs: Math.max(0, now - 10 * MIN), toMs: now });
      }
    },
  };
}

async function loopback(scenario: unknown, params: ParamTable[], seed: number): Promise<Port> {
  const c = new SimClient(loopbackWorker());
  await c.load(scenario, params, seed, { events: { enabled: true, types: ["op.start", "op.end"] } });
  c.onEvents(() => undefined);
  return {
    step: async (t) => void (await c.step(t)),
    apply: async (cmd) => void (await c.apply(cmd)),
    snapshot: () => c.snapshot(),
    restore: async (s) => void (await c.restore(s)),
    hash: async () => (await c.stateHash()).hash,
    poll: async (now) => {
      await c.view();
      if (now > 0) {
        await c.kpis();
        await c.kpis({ fromMs: Math.max(0, now - 10 * MIN), toMs: now });
      }
    },
  };
}

/** The UI driver's time logic (ui/src/simdriver.ts on the frontend branch), reduced to what touches the sim. */
class Driver {
  now = 0;
  furthest = 0;
  snaps: { t: number; snap: Snapshot }[] = [];
  nextCmd = 0;
  constructor(readonly p: Port, readonly commands: (Command & { atMs: number })[]) {}

  async init(): Promise<void> {
    this.snaps = [{ t: 0, snap: await this.p.snapshot() }];
  }
  private async atTime(): Promise<void> {
    if (this.now > 0 && this.now % EVERY === 0 && !this.snaps.some((s) => s.t === this.now)) {
      this.snaps.push({ t: this.now, snap: await this.p.snapshot() });
      this.snaps.sort((a, b) => a.t - b.t);
    }
    while (this.nextCmd < this.commands.length && this.commands[this.nextCmd].atMs <= this.now) {
      const { atMs: _a, ...cmd } = this.commands[this.nextCmd++];
      await this.p.apply(cmd as Command);
    }
  }
  async advance(target: number): Promise<void> {
    while (this.now < target) {
      const boundary = (Math.floor(this.now / EVERY) + 1) * EVERY;
      const cmdAt = this.nextCmd < this.commands.length ? this.commands[this.nextCmd].atMs : Infinity;
      const stop = Math.max(this.now, Math.min(target, boundary, cmdAt));
      if (stop > this.now) {
        await this.p.step(stop);
        this.now = stop;
      }
      await this.atTime();
    }
    await this.atTime();
    await this.p.poll(this.now);
    this.furthest = Math.max(this.furthest, this.now);
  }
  async scrubTo(ms: number): Promise<void> {
    const t = Math.round(Math.min(ms, this.furthest));
    if (t < this.now) {
      const s = [...this.snaps].reverse().find((x) => x.t <= t) ?? this.snaps[0];
      await this.p.restore(s.snap);
      this.now = s.t;
      this.nextCmd = this.commands.findIndex((c) => c.atMs >= s.t);
      if (this.nextCmd < 0) this.nextCmd = this.commands.length;
    }
    await this.advance(t);
  }
}

function inputs(id: string) {
  const f = loadScenarioFiles(id, SCENARIO_DIR, PARAM_DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  return f;
}

/** Wall-clock-like targets: 60 fps at 1000x with jitter (deterministic), up to `end`. */
function targets(end: number): number[] {
  const out: number[] = [];
  let t = 0, k = 0;
  while (t < end) {
    k = (k * 1103515245 + 12345) % 2147483648;
    t = Math.min(end, t + 9_000 + (k % 25_000)); // 9 to 34 simulated s per frame
    out.push(t);
  }
  return out;
}

const CASES: { id: string; cmds: (Command & { atMs: number })[] }[] = [
  {
    id: "magneto_B",
    cmds: [
      { type: "setWorkers", stationId: "magneto.B.s05", n: 2, atMs: 23 * MIN + 17_000 },
      { type: "setSpeed", transportId: "magneto.B.line", value: 50, unit: "in/min", atMs: 40 * MIN }, // on a boundary
      { type: "addSegment", transport: "magneto.B.line", after: "magneto.B.s03", length: 2, unit: "ft", id: "seg.x", atMs: 52 * MIN + 1 },
      { type: "removeSegment", id: "seg.x", atMs: 75 * MIN + 3_333 },
      { type: "setOpTimeFactor", opId: "magneto.B.st07", factor: 1.3, atMs: 90 * MIN },
    ],
  },
  {
    id: "magneto_A",
    cmds: [
      { type: "setWorkers", stationId: "magneto.A.st10", n: 2, atMs: 12 * MIN + 1 },
      { type: "addSegment", transport: "magneto.A.line", after: "magneto.A.st04", places: 2, id: "seg.y", atMs: 35 * MIN },
      { type: "setBufferCapacity", bufferId: "magneto.A.wip20_21", n: 3, atMs: 61 * MIN + 59_999 },
      { type: "removeSegment", id: "seg.y", atMs: 80 * MIN + 1 },
    ],
  },
];

describe("scrub back and forward reproduces the first pass (frontend report)", () => {
  for (const c of CASES) {
    for (const kind of ["node", "loopback"] as const) {
      it(`${c.id} (${kind})`, async () => {
        const f = inputs(c.id);
        const port = kind === "node" ? direct(f.scenario, f.tables, 1) : await loopback(f.scenario, f.tables, 1);
        const d = new Driver(port, c.cmds);
        await d.init();
        const end = 2 * 60 * MIN;
        for (const t of targets(end)) await d.advance(t);
        const first = await port.hash();
        expect(d.now).toBe(end);
        // scrub back to an arbitrary time (inside a 5-min interval, after some commands), then to the end
        for (const back of [37 * MIN + 12_345, 3 * MIN, 77 * MIN + 1, 110 * MIN]) {
          await d.scrubTo(back);
          expect(d.now).toBe(back);
          await d.scrubTo(end);
          expect(await port.hash(), `scrub back to ${back} ms and forward`).toBe(first);
        }
        // forward in irregular frames again after a scrub back
        await d.scrubTo(20 * MIN + 7);
        for (const t of targets(end)) if (t > d.now) await d.advance(t);
        expect(await port.hash()).toBe(first);
      }, 60_000);
    }
  }

  it("node and loopback reach the same hash", async () => {
    for (const c of CASES) {
      const f = inputs(c.id);
      const a = direct(f.scenario, f.tables, 1), b = await loopback(f.scenario, f.tables, 1);
      const da = new Driver(a, c.cmds), db = new Driver(b, c.cmds);
      await da.init();
      await db.init();
      for (const t of targets(60 * MIN)) await da.advance(t);
      await db.advance(60 * MIN);
      expect(await b.hash()).toBe(await a.hash());
    }
  }, 60_000);
});
